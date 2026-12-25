/* To-Do-App: Partner-Bereich. Eine Gruppe mit Code (wie bei der Kochbuch-App), eine gemeinsame Liste.
   Jedes Ziel liegt zuerst im Pool; per Tipp wird es Heute, Woche oder Monat zugeordnet (oder zurück in den Pool).
   Die Ziele liegen in Supabase („Privat“, Schema td, Funktionen td_*).
   Der Gruppencode ist das Geheimnis der Gruppe. Die Gruppe liegt auf diesem Gerät unter „ziele.partner.v1“. */
(() => {
  'use strict';

  const SB = 'https://xgutbeabqmyvmvlgqlwu.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhndXRiZWFicW15dm12bGdxbHd1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0NTU4NzQsImV4cCI6MjExMTAzMTg3NH0.7xUAuYSlz3t0sr4G76weo1ACmIJxr2Y1sZAoR5Ya9-E';
  const KEY = 'ziele.partner.v1';
  const PLATZ = { pool: 'Pool', tag: 'Heute', woche: 'Diese Woche', monat: 'Diesen Monat' };
  const REIHE = ['pool', 'tag', 'woche', 'monat'];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const uid = () => Math.random().toString(36).slice(2, 10);

  /* ---------- Zeiträume (gleiche Regeln wie in app.js) ---------- */
  const tagKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const monatKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  function wochenKey(d = new Date()) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const tag = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - tag);
    const j = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    const kw = Math.ceil(((t - j) / 86400000 + 1) / 7);
    return `${t.getUTCFullYear()}-KW${pad(kw)}`;
  }
  const PERIODE = { tag: tagKey, woche: wochenKey, monat: monatKey };

  /* ---------- Zustand ---------- */
  let gruppe = null;
  try { gruppe = JSON.parse(localStorage.getItem(KEY)); } catch (e) { gruppe = null; }
  if (gruppe && !Array.isArray(gruppe.ziele)) gruppe.ziele = [];
  // basis = Liste, wie sie zuletzt in der Cloud stand. Damit bleiben beim Senden die Änderungen beider Seiten erhalten
  if (gruppe && !gruppe.dirty && !gruppe.basis) gruppe.basis = JSON.stringify(gruppe.ziele);
  let waehlen = null; // Ziel, dessen Platzwahl gerade offen ist
  let poll = null;

  const speichern = () => { if (gruppe) localStorage.setItem(KEY, JSON.stringify(gruppe)); else localStorage.removeItem(KEY); };
  const fmtCode = (c) => { const s = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4) : s; };
  // Ohne Gruppe ist #p-sync versteckt, dann steht die Meldung unter den beiden Karten
  const meldung = (t) => { $(gruppe ? 'p-sync' : 'p-meld').textContent = t; if (gruppe) $('p-meld').textContent = ''; };

  /* ---------- Netz ---------- */
  async function rpc(fn, body) {
    const r = await fetch(SB + '/rest/v1/rpc/' + fn, {
      method: 'POST', body: JSON.stringify(body),
      headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' }
    });
    let j = null; try { j = await r.json(); } catch (e) { /* leer */ }
    if (!r.ok) throw new Error('http ' + r.status);
    if (j && j.error) throw new Error(j.error);
    return j || {};
  }
  const fehler = (e) => {
    if (e.message === 'code') return 'Der Gruppencode stimmt nicht (mehr).';
    if (e.message === 'name') return 'Der Name braucht 1 bis 40 Zeichen.';
    if (e instanceof TypeError) /* Chrome „Failed to fetch“, Safari „Load failed“ */ return 'Keine Verbindung. Zum Anlegen und Beitreten braucht es Internet.';
    return 'Das hat nicht geklappt (' + e.message + ').';
  };

  /* ---------- Abgleich ---------- */
  let timer = null, busy = false;
  async function push() {
    if (!gruppe || !gruppe.dirty || busy) return;
    busy = true;
    const g = gruppe;
    try {
      // Erst nachsehen, ob die andere Seite inzwischen gespeichert hat, dann zusammenführen. Warum: td_push ersetzt die ganze Liste
      const da = await rpc('td_pull', { p_id: g.id, p_code: g.code });
      if (gruppe !== g) { busy = false; return; } // inzwischen verlassen
      if (da.updated_at !== g.at && da.data && Array.isArray(da.data.ziele) && window.gruppeMischen) {
        g.ziele = JSON.parse(window.gruppeMischen(g.basis ? '{"ziele":' + g.basis + '}' : null, JSON.stringify({ ziele: g.ziele }), JSON.stringify({ ziele: da.data.ziele }))).ziele;
        g.basis = JSON.stringify(da.data.ziele); g.at = da.updated_at;
        speichern(); render();
      }
      const gesendet = JSON.stringify(g.ziele);
      const r = await rpc('td_push', { p_id: gruppe.id, p_code: gruppe.code, p_data: { ziele: gruppe.ziele } });
      if (gruppe !== g) { busy = false; return; }
      gruppe.at = r.updated_at; gruppe.basis = gesendet;
      gruppe.dirty = JSON.stringify(gruppe.ziele) !== gesendet;
      speichern();
      meldung(gruppe.dirty ? 'Wird gespeichert …' : 'Gemeinsam gespeichert.');
      if (gruppe.dirty) { clearTimeout(timer); timer = setTimeout(push, 800); }
    } catch (e) {
      if (e.message === 'code') gruppeWeg();
      else { meldung('Noch nicht gespeichert, wird es erneut versucht.'); clearTimeout(timer); timer = setTimeout(push, 5000); }
    }
    busy = false;
  }
  function geaendert() {
    gruppe.dirty = true; speichern();
    clearTimeout(timer); timer = setTimeout(push, 800);
  }
  async function holen() {
    if (!gruppe || busy) return;
    try {
      if (gruppe.dirty) await push();
      if (!gruppe || gruppe.dirty) return;
      const r = await rpc('td_pull', { p_id: gruppe.id, p_code: gruppe.code });
      // Während des Holens geändert oder verlassen: eigenen Stand nicht überschreiben
      if (!gruppe || gruppe.dirty) return;
      if (r.updated_at !== gruppe.at) {
        gruppe.ziele = (r.data && r.data.ziele) || [];
        gruppe.at = r.updated_at; gruppe.basis = JSON.stringify(gruppe.ziele);
        if (r.name) gruppe.name = r.name;
        speichern(); render();
      }
      meldung('Gemeinsam aktuell.');
    } catch (e) {
      if (e.message === 'code') gruppeWeg();
      else meldung(fehler(e));
    }
  }
  function gruppeWeg() {
    gruppe = null; speichern(); render();
    meldung('Die Gruppe gibt es in der Cloud nicht mehr. Bitte neu anlegen oder beitreten.');
  }

  /* ---------- Anzeige ---------- */
  // Ist der Zeitraum eines Ziels vorbei, wandert es zurück in den Pool. Erledigte fallen weg.
  function aufraeumen() {
    if (!gruppe) return;
    let geaendert = false;
    gruppe.ziele = gruppe.ziele.filter((z) => {
      if (!z.bereich || z.periode === PERIODE[z.bereich]()) return true;
      geaendert = true;
      if (z.erledigt) return false;
      z.bereich = null; z.periode = null;
      return true;
    });
    if (geaendert) { gruppe.dirty = true; speichern(); clearTimeout(timer); timer = setTimeout(push, 800); }
  }
  function punkt(z) {
    const platz = z.bereich || 'pool';
    const offen = waehlen === z.id;
    const id = esc(z.id);
    return `<div class="p-punkt${z.erledigt ? ' fertig' : ''}">
      <button class="p-haken" data-act="haken" data-id="${id}" aria-label="Erledigt umschalten"></button>
      <span class="p-text">${esc(z.text)}</span>
      <button class="p-chip${platz !== 'pool' ? ' gesetzt' : ''}" data-act="platz" data-id="${id}" aria-expanded="${offen}" aria-label="Platz ändern: ${esc(z.text)}">${PLATZ[platz]}</button>
      <button class="p-weg" data-act="weg" data-id="${id}" aria-label="Löschen: ${esc(z.text)}">✕</button>
      ${offen ? `<div class="p-wahl" role="group" aria-label="Platz wählen">${REIHE.map((w) =>
        `<button data-act="setze" data-id="${id}" data-wert="${w}" class="${w === platz ? 'an' : ''}">${w === 'pool' ? 'Zurück in den Pool' : PLATZ[w]}</button>`).join('')}</div>` : ''}
    </div>`;
  }
  function render() {
    const hat = !!gruppe;
    $('p-ohne').hidden = hat;
    $('p-mit').hidden = !hat;
    if (!hat) return;
    aufraeumen();
    $('p-name').textContent = gruppe.name;
    $('p-code').textContent = gruppe.code;
    // Eine Liste: offene zuerst, im Pool ganz vorn, dann nach Platz, dann nach Anlage. Erledigte unten.
    const liste = gruppe.ziele.slice().sort((a, c) =>
      (a.erledigt - c.erledigt) || (REIHE.indexOf(a.bereich || 'pool') - REIHE.indexOf(c.bereich || 'pool')) || (a.erstellt - c.erstellt));
    $('p-listen').innerHTML = liste.length
      ? `<div class="p-liste">${liste.map(punkt).join('')}</div>`
      : '<p class="p-leer">Noch nichts gemeinsam. Oben eintippen, dann landet es im Pool.</p>';
  }

  /* ---------- Ansicht ein/aus ---------- */
  function ansicht(an) {
    $('partner-view').hidden = !an;
    document.querySelector('main').classList.toggle('partner-an', an);
    // Beim Verlassen setzt app.js die Markierung der übrigen Reiter selbst neu (render).
    document.querySelectorAll('.seg button').forEach((b) => {
      const ist = b.dataset.bereich === 'partner' ? an : (an ? false : b.classList.contains('an'));
      b.classList.toggle('an', ist);
      b.setAttribute('aria-selected', String(ist));
    });
    clearInterval(poll);
    waehlen = null;
    if (an) {
      render(); holen();
      poll = setInterval(() => { if (!document.hidden) holen(); }, 30000);
    }
  }
  window.todoPartnerAktiv = () => !$('partner-view').hidden;
  window.todoPartnerZu = () => ansicht(false);

  /* ---------- Eingaben ---------- */
  document.querySelector('.seg button[data-bereich="partner"]').addEventListener('click', () => ansicht(true));

  // Neue Ziele landen immer im Pool; der Platz wird danach per Tipp gewählt.
  function hinzufuegen() {
    const t = $('p-neu').value.replace(/\s+/g, ' ').trim();
    if (!t || !gruppe) return;
    gruppe.ziele.push({ id: uid(), text: t.slice(0, 200), bereich: null, periode: null, erledigt: false, erstellt: Date.now() });
    $('p-neu').value = '';
    geaendert(); render();
    $('p-neu').focus();
  }
  $('p-hinzu').addEventListener('click', hinzufuegen);
  $('p-neu').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); hinzufuegen(); } });

  $('p-listen').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !gruppe) return;
    const z = gruppe.ziele.find((x) => x.id === b.dataset.id);
    if (!z) return;
    if (b.dataset.act === 'platz') { waehlen = waehlen === z.id ? null : z.id; render(); return; }
    if (b.dataset.act === 'setze') {
      const wert = b.dataset.wert;
      if (wert === 'pool') { z.bereich = null; z.periode = null; }
      else { z.bereich = wert; z.periode = PERIODE[wert](); }
      waehlen = null;
    }
    if (b.dataset.act === 'haken') { z.erledigt = !z.erledigt; }
    if (b.dataset.act === 'weg') {
      if (!confirm('„' + z.text + '“ löschen?')) return;
      gruppe.ziele = gruppe.ziele.filter((x) => x.id !== z.id);
    }
    geaendert(); render();
  });

  $('p-erstellen').addEventListener('click', async () => {
    const name = $('p-neu-name').value.replace(/\s+/g, ' ').trim();
    if (!name) { meldung('Bitte einen Namen eingeben.'); return; }
    meldung('Gruppe wird angelegt …');
    try {
      const r = await rpc('td_create', { p_name: name, p_data: { ziele: [] } });
      gruppe = { id: r.id, name: r.name, code: r.code, ziele: [], basis: '[]', at: null, dirty: false };
      speichern(); render();
      meldung('Gruppe angelegt. Den Code an deine Partnerin oder deinen Partner schicken.');
    } catch (e) { meldung(fehler(e)); }
  });

  $('p-beitreten').addEventListener('click', async () => {
    const code = fmtCode($('p-code-in').value);
    if (code.length !== 9) { meldung('Der Code hat 8 Zeichen, z. B. ABCD-EFGH.'); return; }
    meldung('Beitreten …');
    try {
      const r = await rpc('td_join', { p_code: code });
      gruppe = { id: r.id, name: r.name, code, ziele: (r.data && r.data.ziele) || [], at: r.updated_at, dirty: false };
      gruppe.basis = JSON.stringify(gruppe.ziele);
      speichern(); render();
      meldung('Beigetreten. Gemeinsame Ziele sind geladen.');
    } catch (e) { meldung(fehler(e)); }
  });

  $('p-verlassen').addEventListener('click', () => {
    if (!confirm(gruppe && gruppe.dirty ? 'Es gibt Änderungen, die noch nicht gesendet sind. Wenn du jetzt verlässt, gehen sie verloren. Trotzdem verlassen?'
      : 'Gruppe auf diesem Gerät verlassen? Die gemeinsamen Ziele bleiben in der Cloud.')) return;
    gruppe = null; speichern(); render();
    meldung('');
  });

  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('partner-view').hidden) holen(); });
})();
