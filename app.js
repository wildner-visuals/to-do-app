/* To-Do-App: Ziele für Heute, diese Woche und diesen Monat. Eintippen oder einsprechen.
   Alle Daten bleiben lokal auf dem Gerät (localStorage). */
(() => {
  'use strict';

  const KEY = 'ziele.v1';
  const NEWS_ID = 'ziele-v1';
  const NEWS_KEY = 'ziele.news';
  const NEWS = [
    'Neu: Ziele für Heute, diese Woche und diesen Monat. Eintippen oder mit dem Mikrofon einsprechen.',
    'Mehrere auf einmal: Zeilen einfügen, dann Hinzufügen. Jede Zeile wird ein eigenes Ziel.',
    'Offene Ziele aus früheren Tagen, Wochen oder Monaten tauchen unten auf. Ein Tipp holt sie in den aktuellen Zeitraum.',
  ];
  const BEREICHE = {
    tag: { titel: 'Heute', platzhalter: 'Ziel für heute …', leer: 'Heute noch nichts vorgenommen.' },
    woche: { titel: 'Woche', platzhalter: 'Ziel für diese Woche …', leer: 'Diese Woche noch nichts vorgenommen.' },
    monat: { titel: 'Monat', platzhalter: 'Ziel für diesen Monat …', leer: 'Diesen Monat noch nichts vorgenommen.' },
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const uid = () => Math.random().toString(36).slice(2, 10);

  /* ---------- Zeiträume ---------- */
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // ISO-Kalenderwoche, z. B. 2026-KW49
  function wochenKey(d = new Date()) {
    const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const tagNr = x.getUTCDay() || 7;
    x.setUTCDate(x.getUTCDate() + 4 - tagNr);
    const jahresstart = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
    const woche = Math.ceil((((x - jahresstart) / 86400000) + 1) / 7);
    return `${x.getUTCFullYear()}-KW${pad(woche)}`;
  }
  const monatKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const aktuell = {
    tag: () => dkey(),
    woche: () => wochenKey(),
    monat: () => monatKey(),
  };
  // Lesbare Angabe zum Zeitraum, oben in der Kopfzeile
  function zeitraumText(b) {
    const d = new Date();
    if (b === 'tag') return d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    if (b === 'woche') return `Kalenderwoche ${aktuell.woche().slice(-2)} · ${d.getFullYear()}`;
    return d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  }

  /* ---------- Daten ---------- */
  // Form: { ziele: [{ id, text, bereich, periode, erledigt, erstellt }] }
  function laden() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.ziele)) return d;
    } catch (e) { /* kaputte Daten: neu anfangen */ }
    return { ziele: [], v: 1 };
  }
  let db = laden();
  const speichern = () => localStorage.setItem(KEY, JSON.stringify(db));

  let bereich = 'tag';

  const laufend = (z) => z.bereich === bereich && z.periode === aktuell[bereich]();
  const frueher = (z) => z.bereich === bereich && z.periode < aktuell[bereich]() && !z.erledigt;

  function hinzufuegen(text, b = bereich) {
    const t = text.trim().slice(0, 200);
    if (!t) return false;
    db.ziele.push({ id: uid(), text: t, bereich: b, periode: aktuell[b](), erledigt: false, erstellt: Date.now() });
    return true;
  }

  /* ---------- Anzeige ---------- */
  function render() {
    document.querySelectorAll('.seg button').forEach((b) => {
      const an = b.dataset.bereich === bereich;
      b.classList.toggle('an', an);
      b.setAttribute('aria-selected', String(an));
    });
    $('datum').textContent = zeitraumText(bereich);
    $('neu').placeholder = BEREICHE[bereich].platzhalter;

    const heute = db.ziele.filter(laufend).sort((a, b) => (a.erledigt - b.erledigt) || (a.erstellt - b.erstellt));
    const offen = heute.filter((z) => !z.erledigt).length;
    $('stand').textContent = heute.length ? `${heute.length - offen} von ${heute.length}` : '';
    $('liste').innerHTML = heute.map((z) => punkt(z)).join('');
    $('leer').hidden = heute.length > 0;
    $('leer-text').textContent = BEREICHE[bereich].leer;

    // Offen aus früheren Zeiträumen
    const alt = db.ziele.filter(frueher).sort((a, b) => a.periode.localeCompare(b.periode) || (a.erstellt - b.erstellt));
    $('frueher').hidden = alt.length === 0;
    $('frueher-titel').textContent = `Offen aus früher (${alt.length})`;
    $('frueher-liste').innerHTML = alt.map((z) => punkt(z, true)).join('');
  }

  function punkt(z, alt = false) {
    return `<div class="punkt ${z.erledigt ? 'fertig' : ''} ${alt ? 'alt' : ''}" data-id="${z.id}">
      ${alt ? '' : `<button class="haken" data-act="haken" aria-label="${z.erledigt ? 'Wieder öffnen' : 'Erledigt'}">${z.erledigt ? '✓' : ''}</button>`}
      <span class="text">${esc(z.text)}</span>
      ${alt
        ? `<button class="schieben" data-act="holen">→ ${bereich === 'tag' ? 'heute' : bereich === 'woche' ? 'diese Woche' : 'diesen Monat'}</button>`
        : `<button class="weg" data-act="weg" aria-label="Löschen">✕</button>`}
    </div>`;
  }

  /* ---------- Eingabe ---------- */
  function neuHinzu() {
    const zeilen = $('neu').value.split('\n');
    let n = 0;
    for (const z of zeilen) if (hinzufuegen(z)) n++;
    if (!n) return;
    $('neu').value = '';
    toast(n === 1 ? 'Ziel eingetragen' : `${n} Ziele eingetragen`);
    speichern();
    render();
  }
  $('hinzu').addEventListener('click', neuHinzu);

  /* ---------- Liste: Tippen ---------- */
  function listeKlick(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('[data-id]').dataset.id;
    const z = db.ziele.find((x) => x.id === id);
    if (!z) return;
    const act = btn.dataset.act;
    if (act === 'haken') z.erledigt = !z.erledigt;
    else if (act === 'weg') {
      if (!confirm(`„${z.text}“ löschen?`)) return;
      db.ziele = db.ziele.filter((x) => x.id !== id);
    } else if (act === 'holen') {
      z.periode = aktuell[bereich]();
      toast('Holt in den aktuellen Zeitraum');
    }
    if (navigator.vibrate && act === 'haken') navigator.vibrate(10);
    speichern();
    render();
  }
  $('liste').addEventListener('click', listeKlick);
  $('frueher-liste').addEventListener('click', listeKlick);

  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
    bereich = b.dataset.bereich;
    render();
  }));

  /* ---------- Einsprechen ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    $('mikro').hidden = false;
    $('mikro').addEventListener('click', () => {
      const r = new SR();
      r.lang = 'de-DE';
      r.interimResults = false;
      r.continuous = false;
      r.maxAlternatives = 1;
      const mikro = $('mikro');
      r.onresult = (e) => {
        const text = Array.from(e.results).map((x) => x[0].transcript).join(' ').trim();
        if (text && hinzufuegen(text)) {
          speichern();
          toast(`Eingetragen: ${text.slice(0, 40)}${text.length > 40 ? '…' : ''}`);
          render();
        }
      };
      r.onerror = () => toast('Konnte nichts verstehen. Nochmal versuchen oder tippen.');
      r.onend = () => mikro.classList.remove('an');
      mikro.classList.add('an');
      try { r.start(); } catch (err) { mikro.classList.remove('an'); }
    });
  }

  /* ---------- Sichern / Laden ---------- */
  $('btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ziele-${dkey()}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });
  $('btn-import').addEventListener('click', () => $('datei-import').click());
  $('datei-import').addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        if (!d || !Array.isArray(d.ziele)) throw new Error('falsch');
        if (!confirm('Die Ziele auf diesem Gerät werden durch die Datei ersetzt. Weiter?')) return;
        db = { ziele: d.ziele, v: 1 };
        speichern();
        toast('Geladen');
        render();
      } catch (err) {
        toast('Die Datei passt nicht');
      }
    };
    reader.readAsText(f);
  });

  /* ---------- Hilfen ---------- */
  let toastTimer;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2000);
  }

  /* ---------- Neuigkeiten ---------- */
  function zeigeNeuigkeiten() {
    if (localStorage.getItem(NEWS_KEY) === NEWS_ID) return;
    $('news-liste').innerHTML = NEWS.map((t) => `<li>${esc(t)}</li>`).join('');
    $('news').hidden = false;
  }
  $('btn-news').addEventListener('click', () => {
    localStorage.setItem(NEWS_KEY, NEWS_ID);
    $('news').hidden = true;
  });

  /* ---------- Start ---------- */
  speichern();
  render();
  zeigeNeuigkeiten();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  // Tageswechsel, Wochen- und Monatswechsel (App über Nacht offen): neu zeichnen
  let letzter = dkey() + wochenKey() + monatKey();
  setInterval(() => {
    const jetzt = dkey() + wochenKey() + monatKey();
    if (jetzt !== letzter) { letzter = jetzt; render(); }
  }, 60000);
})();
