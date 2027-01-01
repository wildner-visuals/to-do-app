/* To-Do-App: Ziele für Heute, diese Woche und diesen Monat. Eintippen oder einsprechen.
   Heute ist ein Zeitplan: jedes offene Ziel bekommt eine ungefähre Dauer, der Plan startet
   beim Tagesbeginn (oder jetzt, falls es schon später ist). Erledigtes fällt aus dem Plan,
   alles danach rückt nach vorn.
   Alle Daten bleiben lokal auf dem Gerät (localStorage). */
(() => {
  'use strict';

  const KEY = 'ziele.v1';
  const NEWS_ID = '2027-01-01-fluessig';
  const NEWS_KEY = 'ziele.news';
  const NEWS = [
    'Flüssiger: Der Hintergrund läuft beim Scrollen und Tippen weiter, ohne zu stocken.',
    'Aufgeräumt: Deine Ziele stehen jetzt weiter oben. Dauer und Hinweise erscheinen erst, wenn du ins Eingabefeld tippst.',
    'Du siehst groß, wann du heute fertig bist.',
    'Hast du alles geschafft, bekommst du einen schönen Abschluss mit deiner Serie.',
  ];
  const BEREICHE = {
    tag: { titel: 'Heute', platzhalter: 'Ziel für heute …', leer: 'Heute noch nichts vorgenommen.' },
    woche: { titel: 'Woche', platzhalter: 'Ziel für diese Woche …', leer: 'Diese Woche noch nichts vorgenommen.' },
    monat: { titel: 'Monat', platzhalter: 'Ziel für diesen Monat …', leer: 'Diesen Monat noch nichts vorgenommen.' },
  };
  const BEGINN_STANDARD = '08:00';
  const DAUER_WAHL = [15, 30, 45, 60, 90, 120];          // Auswahl bei der Eingabe
  const DAUER_STUFEN = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180]; // Schritte beim Antippen
  // Vorschläge: Wortlaut → ungefähre Dauer in Minuten (Standard 30)
  const VORSCHLAG = [
    [/mail|nachricht|antwort|anruf|telefon|whatsapp|überweis/i, 15],
    [/einkauf|einkaufen|besorg|apotheke|paket|post\b/i, 45],
    [/putz|aufräum|wasch|wäsche|spül|saug|müll/i, 30],
    [/sport|workout|training|jogg|laufen|yoga|dehn/i, 45],
    [/koch|essen|mittag|frühstück|abendbrot/i, 45],
    [/schnitt|render|video|reel|aufnahme|dreh/i, 90],
    [/foto|shoot|bearbeit|lightroom|sortier/i, 60],
    [/lern|lesen|übung|hausaufgab|schreib|sol\b/i, 60],
    [/app|code|programm|entwick|website|bauen/i, 90],
    [/meeting|besprech|gespräch|treffen/i, 60],
  ];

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
    if (b === 'woche') return `Kalenderwoche ${aktuell.woche().slice(-2)}`;
    return d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  }
  // Wie viel Zeit bleibt (heute mitgezählt), für Woche und Monat
  function restText(b) {
    const d = new Date();
    if (b === 'tag') return '';
    const n = b === 'woche' ? 8 - (d.getDay() || 7) : new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
    return n === 1 ? ' · letzter Tag' : ` · noch ${n} Tage`;
  }

  /* ---------- Zeit-Hilfen ---------- */
  // "08:00" → Minuten seit Mitternacht
  function minuten(hhmm) {
    const [h, m] = String(hhmm || '').split(':').map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : 8 * 60;
  }
  // Minuten → "09:30"; ab Mitternacht mit Hinweis
  function fmtUhr(min) {
    const m = ((min % 1440) + 1440) % 1440;
    return `${pad(Math.floor(m / 60))}:${pad(m % 60)}${min >= 1440 ? ' (morgen)' : ''}`;
  }
  // Minuten → "45 Min", "1 Std 30 Min", "2 Std"
  function fmtDauer(min) {
    if (min < 60) return `${min} Min`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h} Std ${m} Min` : `${h} Std`;
  }
  // Vorschlag anhand des Wortlauts
  function vorschlag(text) {
    const regel = VORSCHLAG.find(([re]) => re.test(text || ''));
    return regel ? regel[1] : 30;
  }
  // Dauer eines Ziels: eigene Angabe, sonst Vorschlag
  const dauerVon = (z) => (Number.isFinite(z.dauer) ? z.dauer : vorschlag(z.text));

  /* ---------- Daten ---------- */
  // Form: { ziele: [{ id, text, bereich, periode, erledigt, erstellt, dauer? }], beginn: "08:00" }
  const brauchbar = (z) => !!z && typeof z === 'object' && typeof z.text === 'string';
  function laden() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.ziele)) return { ...d, ziele: d.ziele.filter((z) => brauchbar(z) && !(Array.isArray(d.weg) && d.weg.includes(z.id))), beginn: d.beginn || BEGINN_STANDARD, routinen: Array.isArray(d.routinen) ? d.routinen.filter(brauchbar) : [] };
    } catch (e) { /* kaputte Daten: neu anfangen */ }
    return { ziele: [], v: 1, beginn: BEGINN_STANDARD, routinen: [] };
  }
  let db = laden();
  // Gelöschte Wiederholungen merken (db.weg). Warum: Ein anderes Gerät kann dasselbe Ziel noch offen angelegt haben, es käme sonst zurück.
  function entfernen(ziele) {
    const raus = new Set(ziele.map((z) => z.id));
    const fest = [...raus].filter((id) => /^r-/.test(id));
    if (fest.length) db.weg = [...new Set([...(db.weg || []), ...fest])].slice(-100);
    db.ziele = db.ziele.filter((z) => !raus.has(z.id));
  }
  const speichern = () => localStorage.setItem(KEY, JSON.stringify(db));

  let bereich = 'tag';
  let dauerWahl = null; // null = Auto (Vorschlag), sonst Minuten

  const laufend = (z) => z.bereich === bereich && z.periode === aktuell[bereich]();
  const geplant = (z) => z.bereich === 'tag' && z.periode > aktuell.tag();
  const frueher = (z) => z.bereich === bereich && z.periode < aktuell[bereich]() && !z.erledigt && !z.routine;

  function hinzufuegen(text, b = bereich) {
    const t = text.trim().slice(0, 200);
    if (!t) return false;
    const z = { id: uid(), text: t, bereich: b, periode: aktuell[b](), erledigt: false, erstellt: Date.now() };
    if (b === 'tag') z.dauer = dauerWahl ?? vorschlag(t);
    db.ziele.push(z);
    neuIds.add(z.id);
    return true;
  }

  /* ---------- Wiederholungen ---------- */
  // Form: { id, text, bereich, regel, dauer?, uhr?, zuletzt }. „zuletzt“ = Zeitraum, für den schon ein Ziel angelegt wurde.
  // Verpasste Wiederholungen sammeln sich bewusst nicht unter „Offen aus früher“.
  const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const ICAL = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  function regelText(r) {
    if (r === 'taeglich') return 'Jeden Tag';
    if (r === 'werktags') return 'Montag bis Freitag';
    if (r === 'woche') return 'Jede Woche';
    if (r === 'monat') return 'Jeden Monat';
    if (/^wt\d$/.test(r)) return `Jeden ${TAGE[r[2]]}`;
    if (/^mt\d+$/.test(r)) return `Jeden Monat am ${r.slice(2)}.`;
    return 'Nicht wiederholen';
  }
  function faelligHeute(r, d = new Date()) {
    if (r === 'werktags') return d.getDay() >= 1 && d.getDay() <= 5;
    if (/^wt/.test(r)) return d.getDay() === Number(r[2]);
    if (/^mt/.test(r)) { // der 31. fällt in kurzen Monaten auf den letzten Tag
      const letzter = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      return d.getDate() === Math.min(Number(r.slice(2)), letzter);
    }
    return true;
  }
  function routinenAnlegen() {
    let neu = false;
    for (const r of db.routinen) {
      const p = aktuell[r.bereich]();
      if (r.zuletzt === p || (r.bereich === 'tag' && !faelligHeute(r.regel))) continue;
      // Feste ID: Legen zwei Geräte dieselbe Wiederholung an, bleibt sie beim Zusammenführen ein Ziel (gleich in Jarvis/heute-apps.js)
      const fest = `r-${r.id}-${p}`;
      // Schon angelegt oder schon gelöscht (auch auf einem anderen Gerät): nicht noch einmal offen anlegen
      if (db.ziele.some((x) => x.id === fest) || (db.weg || []).includes(fest)) { r.zuletzt = p; neu = true; continue; }
      const z = { id: fest, text: r.text, bereich: r.bereich, periode: p, erledigt: false, erstellt: Date.now() + db.ziele.length, routine: r.id };
      if (r.bereich === 'tag') z.dauer = r.dauer ?? vorschlag(r.text);
      if (r.uhr) z.uhr = r.uhr;
      db.ziele.push(z);
      r.zuletzt = p; neu = true;
    }
    if (neu) speichern();
  }

  /* ---------- Auf morgen verschieben ---------- */
  function morgenDatum() { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + 1); return d; }
  // Wiederholt sich das Ziel morgen ohnehin, stünde es nach dem Verschieben doppelt da
  function kommtMorgen(z) {
    const r = db.routinen.find((x) => x.id === z.routine);
    return !!r && faelligHeute(r.regel, morgenDatum());
  }
  function umplanen(z, periode) {
    z.periode = periode;
    z.verschoben = (z.verschoben || 0) + 1;
    delete z.erinnert; // am neuen Tag wieder erinnern
  }
  function aufMorgen(liste) {
    const weg = liste.filter((z) => !kommtMorgen(z));
    const bleibt = liste.length - weg.length;
    if (!weg.length) { toast(liste.length === 1 ? 'Kommt morgen von selbst wieder' : 'Kommen morgen von selbst wieder'); return; }
    const vorher = weg.map((z) => ({ ...z }));
    const ziel = dkey(morgenDatum());
    weg.forEach((z) => umplanen(z, ziel));
    speichern(); render();
    toast((weg.length === 1 ? 'Auf morgen verschoben' : `${weg.length} auf morgen verschoben`) + (bleibt ? `, ${bleibt} wiederholt sich` : ''), () => {
      db.ziele = db.ziele.map((z) => vorher.find((v) => v.id === z.id) || z);
      speichern(); render();
    });
  }
  // Einstellung: Offenes von früheren Tagen landet beim ersten Öffnen im heutigen Plan.
  // Bei Wiederholungen zählt nur der jüngste Eintrag, sonst kämen alle verpassten auf einmal.
  function offenesNachholen() {
    if (!db.autoMorgen) return;
    const heute = aktuell.tag();
    const juengste = new Map();
    for (const z of db.ziele) {
      if (z.routine && z.bereich === 'tag' && (!juengste.has(z.routine) || juengste.get(z.routine).periode < z.periode)) juengste.set(z.routine, z);
    }
    const dran = db.ziele.filter((z) => z.bereich === 'tag' && !z.erledigt && z.periode < heute
      && (!z.routine || (juengste.get(z.routine) === z && db.routinen.some((r) => r.id === z.routine))));
    if (!dran.length) return;
    dran.forEach((z) => umplanen(z, heute));
    speichern();
    setTimeout(() => toast(dran.length === 1 ? '1 offenes Ziel auf heute geholt' : `${dran.length} offene Ziele auf heute geholt`), 400);
  }

  const neuIds = new Set();   // frisch eingetragen: gleiten in die Liste
  let zuletzt = null;         // gerade abgehakt: kurze Animation
  let letzterBereich = null;  // Wechsel: Liste blendet gestaffelt ein

  /* ---------- Zeitplan (nur Heute) ---------- */
  // Offene Ziele in Reihenfolge (Pfeile ▲ ▼ ändern sie), eins nach dem anderen ab Startzeit.
  // Startzeit: Tagesbeginn, oder jetzt, wenn es schon später ist.
  function berechnePlan() {
    const offen = db.ziele
      .filter((z) => laufend(z) && !z.erledigt)
      .sort((a, b) => a.erstellt - b.erstellt);
    const jetzt = new Date();
    const nun = jetzt.getHours() * 60 + jetzt.getMinutes();
    let start = minuten(db.beginn);
    if (nun > start) start = Math.ceil(nun / 5) * 5;
    const zeiten = new Map();
    let t = start;
    for (const z of offen) {
      const d = dauerVon(z);
      if (z.uhr && minuten(z.uhr) > t) t = minuten(z.uhr); // feste Uhrzeit: Plan wartet bis dahin
      zeiten.set(z.id, { von: t, bis: t + d });
      t += d;
    }
    return { offen, zeiten, start, ende: t };
  }

  /* ---------- Anzeige ---------- */
  // Serie: Tage in Folge mit mindestens einem erledigten Tagesziel. Heute zählt erst, wenn etwas erledigt ist.
  function serieLaenge() {
    const tage = new Set(db.tage || []);
    db.ziele.forEach((z) => { if (z.bereich === 'tag' && z.erledigt) tage.add(z.periode); });
    const d = new Date(); d.setHours(12);
    if (!tage.has(dkey(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (tage.has(dkey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  // Merkt den Tag dauerhaft, damit „Erledigte entfernen“ die Serie nicht löscht.
  function serieMerken(z) {
    if (z.bereich !== 'tag') return;
    const tage = new Set(db.tage || []);
    if (z.erledigt || db.ziele.some((x) => x.bereich === 'tag' && x.periode === z.periode && x.erledigt)) tage.add(z.periode);
    else tage.delete(z.periode);
    db.tage = [...tage].sort().slice(-400);
  }

  function render() {
    routinenAnlegen();
    offenesNachholen();
    const pa = !!(window.todoPartnerAktiv && window.todoPartnerAktiv());
    document.querySelectorAll('.seg button').forEach((b) => {
      const an = b.dataset.bereich === 'partner' ? pa : (!pa && b.dataset.bereich === bereich);
      b.classList.toggle('an', an);
      b.setAttribute('aria-selected', String(an));
    });
    $('datum').textContent = zeitraumText(bereich) + restText(bereich);
    $('neu').placeholder = BEREICHE[bereich].platzhalter;

    const heute = db.ziele.filter(laufend).sort((a, b) => (a.erledigt - b.erledigt) || (a.erstellt - b.erstellt));
    const offen = heute.filter((z) => !z.erledigt).length;
    $('stand').textContent = heute.length ? `${heute.length - offen} von ${heute.length} erledigt` : '';
    $('stand').classList.toggle('voll', heute.length > 0 && offen === 0);
    $('fort-bar').style.width = heute.length ? `${Math.round(((heute.length - offen) / heute.length) * 100)}%` : '0%';

    const plan = bereich === 'tag' ? berechnePlan() : null;
    $('liste').innerHTML = heute.map((z) => punkt(z, false, plan && plan.zeiten.get(z.id))).join('');
    $('liste').querySelectorAll('.punkt').forEach((el, n) => el.style.setProperty('--i', Math.min(n, 10)));
    $('liste').classList.toggle('rein', letzterBereich !== bereich);
    letzterBereich = bereich; neuIds.clear(); zuletzt = null;
    $('leer').hidden = heute.length > 0;
    $('leer-text').textContent = BEREICHE[bereich].leer;

    // Plan-Kopf und Tagesbeginn
    const geschafft = heute.length > 0 && offen === 0;
    $('geschafft').hidden = !geschafft;
    if (geschafft) {
      const s = bereich === 'tag' ? serieLaenge() : 0;
      $('geschafft-titel').textContent = { tag: 'Alles für heute geschafft', woche: 'Die Woche ist geschafft', monat: 'Der Monat ist geschafft' }[bereich];
      $('geschafft-text').textContent = `${heute.length} ${heute.length === 1 ? 'Ziel' : 'Ziele'} erledigt${s > 1 ? `, ${s} Tage in Folge` : ''}.`;
    }
    $('plan').hidden = !plan || geschafft;
    if (plan) {
      if (plan.offen.length) {
        $('plan-text').innerHTML = `<span>Fertig um</span><b>${fmtUhr(plan.ende)}</b><span>ab ${fmtUhr(plan.start)}, ${fmtDauer(plan.ende - plan.start)}</span>`;
      } else {
        $('plan-text').textContent = heute.length ? 'Alles für heute erledigt.' : 'Noch nichts geplant.';
      }
      if (document.activeElement !== $('beginn')) $('beginn').value = db.beginn;
    }
    const zuViel = !!plan && plan.offen.length > 0 && plan.ende > 22 * 60;
    $('zuviel').hidden = !zuViel;
    $('zuviel').textContent = zuViel ? `Das wird viel: Dein Plan reicht bis ${fmtUhr(plan.ende)}. Schieb etwas auf morgen oder kürze eine Dauer.` : '';
    // Wochenrückblick: erledigte Tagesziele je Tag der letzten 7 Tage
    const wochen = $('wochen');
    if (bereich === 'tag' && !pa) {
      const tage = [];
      for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); tage.push(dkey(d)); }
      const zahlen = tage.map((k) => db.ziele.filter((z) => z.bereich === 'tag' && z.periode === k && z.erledigt).length);
      const max = Math.max(1, ...zahlen);
      const namen = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
      wochen.innerHTML = tage.map((k, i) => `<div><i style="height:calc((100% - 20px) * ${zahlen[i] / max})"></i><span>${namen[new Date(k + 'T12:00').getDay()]}${zahlen[i] ? ' · ' + zahlen[i] : ''}</span></div>`).join('');
      wochen.hidden = zahlen.every((x) => x === 0);
      // Erinnerung ab 17 Uhr: offene Tagesziele
      const offenHeute = db.ziele.filter((z) => z.bereich === 'tag' && z.periode === dkey() && !z.erledigt).length;
      $('abend').hidden = !(new Date().getHours() >= 17 && offenHeute > 0) || zuViel;
      $('abend').textContent = `Es ist Abend: noch ${offenHeute} ${offenHeute === 1 ? 'Ziel' : 'Ziele'} offen. Schaff eins, oder schieb es auf morgen.`;
    } else { wochen.hidden = true; $('abend').hidden = true; }
    const n = bereich === 'tag' && !pa ? serieLaenge() : 0;
    $('serie').hidden = n < 1;
    $('serie').textContent = `${n >= 30 ? '🏆' : n >= 7 ? '🔥' : n >= 3 ? '🌱' : '✨'} ${n} ${n === 1 ? 'Tag' : 'Tage'} in Folge`;
    renderDauerWahl();
    $('alle-morgen').hidden = !plan || plan.offen.length < 2;

    const morgen = plan ? db.ziele.filter((z) => geplant(z) && !z.erledigt).sort((a, b) => a.periode.localeCompare(b.periode) || (a.erstellt - b.erstellt)) : [];
    $('morgen').hidden = morgen.length === 0;
    $('morgen-titel').textContent = `Für morgen geplant (${morgen.length})`;
    $('morgen-liste').innerHTML = morgen.map((z) => punkt(z, 'morgen')).join('');
    $('auto-morgen').checked = !!db.autoMorgen;

    const rs = db.routinen.filter((r) => r.bereich === bereich);
    $('routinen').hidden = rs.length === 0;
    $('routinen-liste').innerHTML = rs.map((r) => `<div class="punkt routine" data-rid="${esc(r.id)}">
      <span class="r-symbol" aria-hidden="true">🔁</span>
      <div class="inhalt"><span class="text">${esc(r.text)}</span><div class="unter"><span class="meta">${esc(regelText(r.regel))}${r.uhr ? ` · ${esc(r.uhr)} Uhr` : ''}</span></div></div>
      <button class="weg" data-rweg aria-label="Wiederholung beenden: ${esc(r.text)}">✕</button></div>`).join('');

    // Offen aus früheren Zeiträumen
    const alt = db.ziele.filter(frueher).sort((a, b) => a.periode.localeCompare(b.periode) || (a.erstellt - b.erstellt));
    $('frueher').hidden = alt.length === 0;
    $('frueher-titel').textContent = `Offen aus früher (${alt.length})`;
    $('frueher-liste').innerHTML = alt.map((z) => punkt(z, true)).join('');
  }

  // Reihenfolge per Hand: der offene Nachbar tauscht seinen Eintrag-Zeitpunkt (erstellt) mit dem Ziel.
  function verschiebe(z, richtung) {
    const offen = db.ziele.filter((x) => laufend(x) && !x.erledigt).sort((a, b) => a.erstellt - b.erstellt);
    const i = offen.indexOf(z);
    const j = i + richtung;
    if (i < 0 || j < 0 || j >= offen.length) return;
    const a = offen[i];
    const b = offen[j];
    const alt = a.erstellt;
    a.erstellt = b.erstellt;
    b.erstellt = alt;
    if (a.erstellt === b.erstellt) a.erstellt = b.erstellt + richtung; // gleiche Zeit: trotzdem umsortieren
  }

  function punkt(z, alt = false, zeit = null) {
    const heuteModus = bereich === 'tag' && !alt;
    const pfeile = !alt && !z.erledigt
      ? '<div class="pfeile"><button class="pfeil" data-act="hoch" aria-label="Nach oben">▲</button><button class="pfeil" data-act="runter" aria-label="Nach unten">▼</button></div>'
      : '';
    const meta = heuteModus && zeit && !z.erledigt
      ? `<span class="meta">${fmtUhr(zeit.von % 1440)} – ${fmtUhr(zeit.bis % 1440)}${zeit.von >= 1440 ? ' morgen' : ''}</span>`
      : '';
    const dauerKnopf = heuteModus && !z.erledigt
      ? `<button class="dauer" data-act="dauer" aria-label="Dauer ändern">⏱ ${dauerVon(z)} Min</button>`
      : '';
    const unter = alt
      ? `<button class="schieben" data-act="holen">${alt === 'morgen' ? '← doch heute' : '→ ' + (bereich === 'tag' ? 'heute' : bereich === 'woche' ? 'diese Woche' : 'diesen Monat')}</button>${alt === true && z.bereich === 'tag' ? `<span class="meta seit">seit ${esc(String(z.periode).slice(8))}.${esc(String(z.periode).slice(5, 7))}.</span>` : ''}${alt === 'morgen' && z.uhr ? `<span class="meta">${esc(z.uhr)} Uhr</span>` : ''}<button class="weg klein" data-act="weg" aria-label="Löschen: ${esc(z.text)}">✕</button>`
      : z.erledigt ? '' : `${meta || z.verschoben > 1 ? `<div class="zeit">${meta}${z.verschoben > 1 ? `<span class="oft">${esc(z.verschoben)}× verschoben</span>` : ''}</div>` : ''}${dauerKnopf}<button class="dauer uhr${z.uhr || z.routine ? ' gesetzt' : ''}" data-act="einst" aria-label="Uhrzeit und Wiederholung einstellen">${z.routine ? '🔁' : '⏰'}${z.uhr ? ' ' + esc(z.uhr) : ''}</button>${heuteModus ? `<button class="dauer morgen" data-act="morgen" aria-label="Auf morgen verschieben: ${esc(z.text)}">→ morgen</button>` : ''}<button class="weg klein" data-act="weg" aria-label="Löschen">✕</button>`;
    const klassen = ['punkt', z.erledigt && 'fertig', alt && 'alt', alt === 'morgen' && 'geplant', neuIds.has(z.id) && 'neu', zuletzt === z.id && 'pop'].filter(Boolean).join(' ');
    return `<div class="${klassen}" data-id="${esc(z.id)}">
      ${alt ? '' : `<button class="haken" data-act="haken" aria-pressed="${z.erledigt}" aria-label="${z.erledigt ? 'Wieder öffnen' : 'Erledigt'}: ${esc(z.text)}">${z.erledigt ? '✓' : ''}</button>`}
      <div class="inhalt">
        <span class="text" ${alt ? '' : 'data-act="edit" title="Antippen zum Ändern"'}>${esc(z.text)}</span>
        ${unter ? `<div class="unter">${unter}</div>` : ''}
      </div>
      ${alt ? '' : z.erledigt ? '<button class="weg" data-act="weg" aria-label="Löschen">✕</button>' : pfeile}
    </div>`;
  }

  // Dauer-Auswahl unter der Eingabe (nur Heute)
  function renderDauerWahl() {
    const heuteModus = bereich === 'tag';
    $('dauer-wahl').hidden = !heuteModus;
    if (!heuteModus) return;
    const erste = $('neu').value.split('\n')[0] || '';
    const vor = vorschlag(erste);
    const optionen = ['auto', ...DAUER_WAHL];
    $('chips').innerHTML = optionen.map((o) => {
      const an = o === 'auto' ? dauerWahl === null : dauerWahl === o;
      return `<button class="chip ${an ? 'an' : ''}" data-d="${o}" aria-pressed="${an}">${o === 'auto' ? 'Auto' : fmtDauer(o)}</button>`;
    }).join('');
    $('dauer-hinweis').textContent = dauerWahl === null
      ? `Auto: ${fmtDauer(vor)}${erste.trim() ? '' : ' (Vorschlag, sobald du etwas schreibst)'}`
      : `Gewählt: ${fmtDauer(dauerWahl)}`;
  }

  /* ---------- Eingabe ---------- */
  function neuHinzu() {
    const zeilen = $('neu').value.split('\n');
    let n = 0;
    for (const z of zeilen) if (hinzufuegen(z)) n++;
    if (!n) return;
    $('neu').value = '';
    const ab = $('hinzu').getBoundingClientRect();
    toast(n === 1 ? 'Ziel eingetragen' : `${n} Ziele eingetragen`);
    speichern();
    render();
    fliegen(ab, [...$('liste').querySelectorAll('.punkt.neu')].pop());
    schreibt(document.activeElement === $('neu'));
  }
  // Ein Punkt fliegt dorthin, wo sich etwas getan hat (feinschliff.js); nur, wenn das Ziel zu sehen ist
  function fliegen(ab, ziel) {
    const r = ziel && ziel.getBoundingClientRect();
    if (window.Feinschliff && r && r.height && r.top > 40 && r.bottom < innerHeight) window.Feinschliff.bogen({ getBoundingClientRect: () => ab }, ziel);
  }
  // Dauer, Hinweis und „Hinzufügen“ erst beim Schreiben zeigen, damit die Ziele oben stehen
  function schreibt(an) { document.body.classList.toggle('schreibt', an || !!$('neu').value.trim() || dauerWahl !== null); }
  $('neu').addEventListener('focus', () => schreibt(true));
  $('leer-los').addEventListener('click', () => { schreibt(true); $('neu').focus(); });
  document.addEventListener('click', (e) => { if (e.target.isConnected && !e.target.closest('.eingabe,#dauer-wahl,#leer-los')) schreibt(document.activeElement === $('neu')); });
  $('hinzu').addEventListener('click', neuHinzu);
  $('neu').addEventListener('input', () => { schreibt(true); renderDauerWahl(); });
  $('neu').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); neuHinzu(); } });

  $('chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    dauerWahl = b.dataset.d === 'auto' ? null : Number(b.dataset.d);
    renderDauerWahl();
  });

  $('beginn').addEventListener('change', (e) => {
    db.beginn = /^\d{2}:\d{2}$/.test(e.target.value) ? e.target.value : BEGINN_STANDARD;
    speichern();
    render();
  });

  /* ---------- Liste: Tippen ---------- */
  function listeKlick(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('[data-id]').dataset.id;
    const z = db.ziele.find((x) => x.id === id);
    if (!z) return;
    const act = btn.dataset.act;
    if (act === 'edit') {
      // Text direkt im Ziel bearbeiten; gespeichert wird beim Verlassen des Feldes
      if (btn.isContentEditable) return;
      btn.contentEditable = 'true';
      btn.focus();
      const sel = window.getSelection();
      const r = document.createRange();
      r.selectNodeContents(btn);
      sel.removeAllRanges();
      sel.addRange(r);
      return;
    }
    if (act === 'einst') { einstOeffnen(z); return; }
    if (act === 'haken') {
      z.erledigt = !z.erledigt; zuletzt = z.id;
      serieMerken(z);
      if (z.erledigt && !db.ziele.some((x) => laufend(x) && !x.erledigt)) setTimeout(() => toast('Alles erledigt. Stark!'), 250);
    } else if (act === 'weg') {
      if (!confirm(`„${z.text}“ löschen?`)) return;
      entfernen([z]);
      speichern();
      const el = btn.closest('.punkt');
      el.classList.add('raus');
      setTimeout(render, 200);
      return;
    } else if (act === 'morgen') {
      aufMorgen([z]);
      return;
    } else if (act === 'holen' && geplant(z)) {
      z.periode = aktuell.tag();
      z.verschoben = Math.max(0, (z.verschoben || 0) - 1);
      neuIds.add(z.id);
      toast('Steht wieder für heute');
    } else if (act === 'holen') {
      umplanen(z, aktuell[bereich]());
      z.erstellt = Date.now(); // hinten im heutigen Plan einreihen
      neuIds.add(z.id);
      toast('In den aktuellen Zeitraum geholt');
    } else if (act === 'hoch') verschiebe(z, -1);
    else if (act === 'runter') verschiebe(z, 1);
    else if (act === 'dauer') {
      const jetzt = dauerVon(z);
      z.dauer = DAUER_STUFEN.find((s) => s > jetzt) ?? DAUER_STUFEN[0];
    }
    if (navigator.vibrate && act === 'haken') navigator.vibrate(10);
    const ab = btn.getBoundingClientRect();
    speichern();
    render();
    if (act === 'haken' && z.erledigt) fliegen(ab, $('stand'));
  }
  $('liste').addEventListener('click', listeKlick);
  $('frueher-liste').addEventListener('click', listeKlick);
  $('morgen-liste').addEventListener('click', listeKlick);
  $('alle-morgen').addEventListener('click', () => aufMorgen(db.ziele.filter((z) => laufend(z) && !z.erledigt)));
  $('auto-morgen').addEventListener('change', (e) => {
    db.autoMorgen = e.target.checked;
    speichern();
    render();
  });

  // Textbearbeitung: Enter speichert, Verlassen des Feldes speichert ebenfalls; leer bleibt der alte Text
  $('liste').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.isContentEditable) { e.preventDefault(); e.target.blur(); }
  });
  $('liste').addEventListener('focusout', (e) => {
    const el = e.target;
    if (!el.isContentEditable) return;
    el.contentEditable = 'false';
    const id = el.closest('[data-id]')?.dataset.id;
    const z = db.ziele.find((x) => x.id === id);
    const neu = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!z) return;
    const vorher = z.text;
    if (neu && neu !== z.text) {
      z.text = neu;
      const r = db.routinen.find((x) => x.id === z.routine);
      if (r) r.text = neu;
      speichern();
      toast('Ziel geändert');
    }
    // Nur den Text setzen, nicht neu zeichnen: sonst ginge das Antippen verloren, das das Feld gerade verlassen hat
    el.textContent = z.text;
    // Vorlese-Beschriftungen der Knöpfe in dieser Zeile mit anpassen
    el.closest('[data-id]').querySelectorAll('[aria-label]').forEach((b) => b.setAttribute('aria-label', b.getAttribute('aria-label').replace(': ' + vorher, () => ': ' + z.text)));
    if (z.routine) { const t = $('routinen-liste').querySelector(`[data-rid="${CSS.escape(z.routine)}"] .text`); if (t) t.textContent = z.text; }
  });

  /* ---------- Ziel einstellen: Uhrzeit, Wiederholung, Kalender ---------- */
  let einstZiel = null;
  function regelWahl(b) {
    if (b === 'woche') return ['', 'woche'];
    if (b === 'monat') return ['', 'monat'];
    return ['', 'taeglich', 'werktags', `wt${new Date().getDay()}`, `mt${new Date().getDate()}`];
  }
  function einstOeffnen(z) {
    einstZiel = z;
    const r = db.routinen.find((x) => x.id === z.routine);
    const wahl = regelWahl(z.bereich);
    if (r && !wahl.includes(r.regel)) wahl.push(r.regel);
    $('einst-text').textContent = z.text;
    $('einst-regel').innerHTML = wahl.map((w) => `<option value="${esc(w)}">${esc(regelText(w))}</option>`).join('');
    $('einst-regel').value = r ? r.regel : '';
    $('einst-uhr').value = z.uhr || '';
    const nurTag = z.bereich === 'tag';
    $('einst-uhr-feld').hidden = !nurTag;
    $('einst-kalender').hidden = !nurTag;
    $('einst-hinweis').textContent = nurTag ? 'Die sichere Erinnerung läuft über den Kalender, auch wenn die App zu ist.' : 'Das Ziel erscheint in jedem neuen Zeitraum von selbst.';
    $('einst').hidden = false;
  }
  function einstSchliessen() {
    $('einst').classList.add('zu');
    setTimeout(() => { $('einst').hidden = true; $('einst').classList.remove('zu'); }, 200);
  }
  function einstSpeichern() {
    const z = einstZiel;
    const regel = $('einst-regel').value;
    z.uhr = z.bereich === 'tag' ? $('einst-uhr').value : '';
    let r = db.routinen.find((x) => x.id === z.routine);
    if (regel) {
      if (!r) { r = { id: uid(), bereich: z.bereich }; db.routinen.push(r); }
      Object.assign(r, { text: z.text, regel, uhr: z.uhr, zuletzt: z.periode });
      if (z.bereich === 'tag') r.dauer = dauerVon(z);
      z.routine = r.id;
    } else if (r) {
      db.routinen = db.routinen.filter((x) => x !== r);
      delete z.routine;
    }
    speichern(); render();
  }
  $('einst-ok').addEventListener('click', async () => {
    if ($('einst-ok').querySelector('.fs-ring')) return;
    einstSpeichern();
    await window.Feinschliff?.ring('#einst-ok').haken(150);
    einstSchliessen(); toast('Gespeichert');
  });
  $('einst-zu').addEventListener('click', einstSchliessen);
  $('einst').addEventListener('click', (e) => { if (e.target === $('einst')) einstSchliessen(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('einst').hidden) einstSchliessen(); });
  $('einst-kalender').addEventListener('click', () => {
    if (!$('einst-uhr').value) { toast('Bitte zuerst eine Uhrzeit wählen'); $('einst-uhr').focus(); return; }
    einstSpeichern();
    const z = einstZiel;
    const r = db.routinen.find((x) => x.id === z.routine);
    const start = new Date();
    start.setHours(0, minuten(z.uhr), 0, 0);
    if (start < new Date()) start.setDate(start.getDate() + 1); // Uhrzeit heute schon vorbei: ab morgen
    let regel = '';
    if (r) {
      while (!faelligHeute(r.regel, start)) start.setDate(start.getDate() + 1);
      regel = r.regel === 'taeglich' ? 'FREQ=DAILY' : r.regel === 'werktags' ? 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'
        : /^wt/.test(r.regel) ? `FREQ=WEEKLY;BYDAY=${ICAL[r.regel[2]]}`
        : Number(r.regel.slice(2)) > 28 ? 'FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1' : `FREQ=MONTHLY;BYMONTHDAY=${r.regel.slice(2)}`;
      if (/^mt(29|30)$/.test(r.regel)) regel = `FREQ=MONTHLY;BYMONTHDAY=${[28, 29, 30].filter((n) => n <= Number(r.regel.slice(2))).join(',')};BYSETPOS=-1`;
    }
    window.kalenderTermine([{ titel: z.text, start, minuten: dauerVon(z), alarme: [0], regel }], 'Erinnerung');
    einstSchliessen();
  });
  $('routinen-liste').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rweg]');
    if (!b) return;
    const id = b.closest('[data-rid]').dataset.rid;
    const r = db.routinen.find((x) => x.id === id);
    if (!r || !confirm(`„${r.text}“ nicht mehr wiederholen? Das aktuelle Ziel bleibt stehen.`)) return;
    db.routinen = db.routinen.filter((x) => x.id !== id);
    db.ziele.forEach((z) => { if (z.routine === id) delete z.routine; });
    speichern(); render();
  });

  // Uhrzeit erreicht und App offen: Hinweis in der App, dazu eine Mitteilung, falls erlaubt
  function erinnern() {
    const d = new Date();
    const uhr = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const dran = db.ziele.filter((z) => z.bereich === 'tag' && z.periode === dkey(d) && z.uhr === uhr && !z.erledigt && !z.erinnert);
    if (!dran.length) return;
    dran.forEach((z) => { z.erinnert = true; });
    speichern();
    const text = dran.map((z) => z.text).join(', ');
    toast(`⏰ Jetzt dran: ${text}`);
    if ('Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
      navigator.serviceWorker.getRegistration().then((reg) => reg && reg.showNotification('Jetzt dran', { body: text, data: { url: location.href } })).catch(() => {});
    }
  }
  setInterval(erinnern, 15000);

  // Erledigte aus allen Zeiträumen entfernen
  $('btn-aufraeumen').addEventListener('click', () => {
    const n = db.ziele.filter((z) => z.erledigt).length;
    if (!n) { toast('Nichts Erledigtes zum Entfernen'); return; }
    if (!confirm(`${n} erledigte ${n === 1 ? 'Ziel' : 'Ziele'} entfernen?`)) return;
    entfernen(db.ziele.filter((z) => z.erledigt));
    speichern();
    toast(`${n} entfernt`);
    render();
  });

  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.bereich === 'partner') return; // Partner-Bereich: partner.js
    if (window.todoPartnerZu) window.todoPartnerZu(); // Partner-Ansicht vor dem Neuzeichnen schließen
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
        db = { ziele: d.ziele.filter(brauchbar), v: 1, beginn: d.beginn || BEGINN_STANDARD, routinen: Array.isArray(d.routinen) ? d.routinen.filter(brauchbar) : [], autoMorgen: typeof d.autoMorgen === 'boolean' ? d.autoMorgen : !!db.autoMorgen, tage: Array.isArray(d.tage) ? d.tage : [] };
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
  // Mit „zurueck“ bekommt der Hinweis einen Rückgängig-Knopf und bleibt länger stehen
  function toast(text, zurueck) {
    const t = $('toast');
    t.innerHTML = `<span>${esc(text)}</span>${zurueck ? '<button>Rückgängig</button>' : ''}`;
    if (zurueck) t.querySelector('button').onclick = () => { zurueck(); toast('Rückgängig gemacht'); };
    t.hidden = false;
    t.classList.remove('an'); void t.offsetWidth; t.classList.add('an');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove('an'); toastTimer = setTimeout(() => { t.hidden = true; }, 200); }, zurueck ? 6000 : 2000);
  }

  /* ---------- Neuigkeiten ---------- */
  function zeigeNeuigkeiten() {
    if (localStorage.getItem(NEWS_KEY) === NEWS_ID) return;
    $('news-liste').innerHTML = NEWS.map((t) => `<li>${esc(t)}</li>`).join('');
    $('news').hidden = false;
  }
  $('btn-news').addEventListener('click', () => {
    localStorage.setItem(NEWS_KEY, NEWS_ID);
    $('news').classList.add('zu');
    setTimeout(() => { $('news').hidden = true; $('news').classList.remove('zu'); }, 200);
  });

  // Überschrift mit dem Namen der aktiven Gruppe (gruppe.js)
  function zeigeTitel() {
    let g;
    try { g = JSON.parse(localStorage.getItem('gruppe.todo.liste')).find((x) => x.code === localStorage.getItem('gruppe.todo.aktiv')); } catch (e) { return; }
    const name = g && String(g.name || '').trim();
    if (!name) return;
    const laengstes = Math.max(...name.split(/[\s-]+/).map((w) => w.length));
    $('titel').className = name.length > 24 || laengstes > 16 ? 'lang' : name.length > 14 || laengstes > 11 ? 'mittel' : '';
    $('titel').innerHTML = `<span class="von">To-Do-Liste von</span> <span class="wer">${esc(name)}</span>`;
  }

  /* ---------- Start ---------- */
  zeigeTitel();
  speichern();
  render();
  zeigeNeuigkeiten();
  if ('serviceWorker' in navigator) {
    // Neue Version sofort übernehmen: nach einem Update einmal neu laden, aber nicht mitten in einer Eingabe
    // Beim ersten Öffnen aus Jarvis steuert dessen Service Worker die Seite, das ist kein Update dieser App
    const steuert = navigator.serviceWorker.controller;
    const hatteSchonEine = !!steuert && steuert.scriptURL === new URL('sw.js', document.baseURI).href;
    let neuGeladen = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hatteSchonEine || neuGeladen) return;
      neuGeladen = true;
      const tippt = () => { const a = document.activeElement; return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
      if (!tippt()) return location.reload();
      document.addEventListener('focusout', function warten() {
        setTimeout(() => { if (!tippt()) { document.removeEventListener('focusout', warten); location.reload(); } }, 300);
      });
    });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  // Tages-, Wochen- und Monatswechsel sowie die Uhrzeit (für den Plan, nur Heute): jede Minute prüfen
  function zustand() {
    const d = new Date();
    const uhr = bereich === 'tag' ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '';
    return dkey(d) + wochenKey(d) + monatKey(d) + uhr;
  }
  let letzter = zustand();
  function nachsehen() {
    if (document.activeElement?.isContentEditable) return; // laufende Textänderung nicht unterbrechen
    const jetzt = zustand();
    if (jetzt !== letzter) { letzter = jetzt; render(); }
  }
  setInterval(nachsehen, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) nachsehen(); });
})();
