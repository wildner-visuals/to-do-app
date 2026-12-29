## 29.12.2026: Anmelden und Netzausfall ohne Datenverlust
- Erstes Anmelden mit Code fragt nach, wenn auf dem Gerät schon eigene Daten liegen; dann wird zusammengeführt. Warum: sie wurden still ersetzt.
- Bricht beim ersten Erstellen das Netz weg, bleiben die Daten als ungesendet gemerkt. Warum: Abmelden konnte sie löschen.
- Geprüft in headless Chrome mit nachgebauter Datenbank und erfundenen Daten. Nicht geprüft: iPhone.

## 29.12.2026: Design-Runde (todo-v32)
- Dauer, Hinweise und „Hinzufügen“ erscheinen erst beim Tippen ins Eingabefeld. Warum: die Ziele standen auf dem Handy erst unter der Bildschirmmitte.
- „Fertig um“ groß im Plan, „x von y erledigt“ direkt am Balken, Früheres mit „seit TT.MM.“. Warum: die wichtigste Antwort zuerst, Dringendes in Worten.
- Nur noch Mint als Akzent, Reiter ruhig. Warum: vier Farben stritten um Aufmerksamkeit.
- „Alles für heute geschafft“ als eigene Karte mit gezeichnetem Haken und Serie; Punkt fliegt beim Abhaken zum Zähler. Warum: schöner Abschluss.
- `feinschliff.js` (gemeinsamer Baustein) und Link-Vorschau eingebaut.
- Geprüft am Mac (390 px, erfundene Daten, ohne Netz). Nicht geprüft: iPhone, Partner-Bereich mit echter Gruppe.

## 25.12.2026: Optik-Prüfrunde (todo-v30)
- Hinter der Uhr liegt beim Scrollen ein ruhiger Verlauf in Hintergrundfarbe (nur als Home-Bildschirm-App sichtbar). Warum: Inhalt lief unter die Uhrzeit und war dort schwer lesbar.
- Geprüft am Mac in Handybreite mit nachgebauter Statusleiste, ohne Netz. Nicht geprüft: iPhone, angemeldet mit echten Daten.

## 22.12.2026 abends: Lebender Hintergrund
- Neu: `szene.js` (gemeinsamer Baustein aus `_gemeinsam`), Motiv: Tagesbogen, Sonne steht auf der aktuellen Uhrzeit. Warum: Julius wollte alle Apps und Websites schöner, mit Animation im Hintergrund; jede soll ein eigenes, passendes Motiv haben.
- 30 Bilder pro Sekunde, Pause beim Scrollen und im Hintergrund, Standbild bei „Bewegung reduzieren“. Warum: Akku und Lesbarkeit.
- Geprüft am Mac (headless, hell und dunkel, erfundene Daten). Nicht geprüft: iPhone, Akkuverbrauch, angemeldete Ansicht mit echten Daten.

# To-Do-App, Stand 17. Dezember 2026

## 22. Dezember 2026, Gruppenname in der Überschrift (todo-v25)
- Oben steht „To-Do-Liste von“ und darunter der Name der aktiven Gruppe (beim Anlegen vergeben); lange Namen werden kleiner und brechen um. Warum: Julius wollte die eigene Liste persönlich erkennbar machen.
- Gemeint ist die Gruppe vom Start (Code-Knopf), nicht die Gruppe im Reiter „Partner“.

## 22. Dezember 2026, tiefe Prüfung (todo-v23)
- Behoben: Partner-Abgleich konnte eine laufende Änderung mit dem Cloud-Stand überschreiben; nach Änderungen während des Speicherns kam kein neuer Versuch; die Offline-Meldung erkannte Safari nicht; kaputte Einträge im Speicher oder in der Sicherungsdatei ließen die App abstürzen. Tippflächen auf 44 px.
- Ergänzt: Hinweis, wenn der Tagesplan bis nach 22 Uhr reicht, und „noch X Tage“ bei Woche und Monat. Warum: Überplanung früh sehen.
- Offen: feste Uhrzeiten lassen davor eine Lücke im Plan (Reihenfolge bleibt wie von dir sortiert). Nicht am iPhone getestet.

## 18. Dezember 2026 (todo-v15)
- Serie mit Abzeichen (Tage in Folge mit erledigtem Tagesziel). Warum: Motivation ohne Druck.
- Offen: nicht auf dem echten iPhone getestet.

Version todo-v14, live: https://wildner-visuals.github.io/to-do-app/

## Änderung 17. Dezember 2026, Partner als Pool (todo-v14)
- Im Partner-Bereich gibt es keine Reiter Heute/Woche/Monat mehr. Eine gemeinsame Liste: neue Ziele landen im Pool. Tippe auf den Platz am Ziel und wähle Heute, Diese Woche, Diesen Monat oder „Zurück in den Pool“.
- Warum: Julius wollte alle gemeinsamen To-Dos in einem Topf sehen und selbst einsortieren, statt sie beim Eintragen schon einem Zeitraum zuzuordnen.
- Entschieden: Drag and Drop zwischen Heute, Woche und Monat ist nicht umgesetzt. Julius hatte den Tipp-Weg als Alternative genannt. Der Tipp-Weg funktioniert auf dem Handy zuverlässiger als Ziehen.
- Entschieden: Ist der Zeitraum eines Ziels vorbei, wandert ein offenes Ziel zurück in den Pool (geht nicht verloren). Erledigte Ziele aus vergangenen Zeiträumen fallen weg, wie bisher.
- Daten: gleiche Struktur in Supabase (td_push/td_pull unverändert). Alte Einträge bleiben gültig; kein Datenbank-Eingriff nötig.
- Offen: Nicht auf dem echten iPhone getestet. Im Browser mit Testgruppe geprüft (Platz wählen, Zurückwandern, Mobilansicht).

## Neu: Partner-Bereich (todo-v13)
- Reiter „Partner“ neben Heute, Woche, Monat. Eine Gruppe anlegen (Name) oder mit Code beitreten, der Code wird angezeigt zum Teilen.
- Gemeinsame Ziele für Heute, Woche und Monat (nur je eine Ebene, kein Zeitplan). Abhaken, löschen, eintragen wie bei den eigenen Zielen.
- Warum: Julius und Partnerin wollen gemeinsame Vorhaben sehen, ohne die eigenen Ziele zu vermischen.
- Cloud: Supabase „Privat“, eigenes Schema `td`, Tabelle `td.groups`, Funktionen `td_create`, `td_join`, `td_pull`, `td_push`, `td_rename`, `td_delete`. Gleiches Muster wie Kochbuch (Gruppencode statt Konten). Test: anlegen, beitreten, speichern, laden, falscher Code abgewiesen; Browser-Test mit zwei Ansichten bestanden.
- Abgleich: Änderungen gehen nach 0,8 s in die Cloud, alle 30 s und beim Öffnen des Reiters wird geholt. Bei gleichzeitigem Ändern gewinnt der zuletzt gespeicherte Stand (kein Feinabgleich einzelner Zeilen). Für zwei Personen vertretbar.
- Eigene Ziele bleiben nur auf dem Gerät. Nur die Partner-Ziele liegen in der Cloud.
- Offen: Verlassen entfernt die Gruppe nur auf diesem Gerät, die Cloud-Gruppe bleibt. Löschen in der Cloud ist nicht drin.
- Offen: Nicht auf dem echten iPhone getestet.

## Änderung 17. Dezember 2026 (vorher)
## Neu und warum
- „→ morgen“ an jedem offenen Tagesziel, „Alle offenen auf morgen“ ab zwei Zielen. Warum: Verschieben soll ein Tipp sein, mit „Rückgängig“ gegen Fehltipps.
- „Für morgen geplant“ mit „doch heute“. Warum: Verschobenes wäre sonst bis zum nächsten Tag unsichtbar.
- Einstellung „Offenes automatisch mitnehmen“ (`db.autoMorgen`), standardmäßig aus. Warum: Wer das nicht will, behält die Liste „Offen aus früher“.
- Wiederkehrende Ziele bleiben stehen, wenn sie morgen ohnehin fällig sind. Beim Mitnehmen zählt nur der jüngste Eintrag je Wiederholung. Warum: keine doppelten Ziele, kein Berg verpasster Termine.
- Blau statt Gelb, Violett statt Rosa, Knöpfe in einer Reihe. Warum: ruhiger und flachere Karten.
- Behoben: Eine laufende Textänderung wurde nach einer Minute unterbrochen. Ins Heute geholte Ziele erinnerten nicht noch einmal.

## Offen
- Nicht auf dem echten iPhone getestet.
- Eine schon im Kalender eingetragene Erinnerung wandert beim Verschieben nicht mit, weil die App keinen Zugriff auf den Kalender hat.

## Gruppenschutz und Heute-Einträge, 19.12.2026 (SW v19)
- `gruppe.js` eingebaut (data-app=todo, Schlüssel ziele.v1): Gruppencode wie bei den anderen Apps. Der Stand auf dem Gerät kommt beim Anlegen der ersten Gruppe in die Gruppe. Der Paar-Bereich (partner.js, td_*) bleibt unverändert.
- Die Gruppe bekommt Heute-Einträge fürs Cockpit: offene Ziele für heute, die Woche und den Monat. Grund: Das Cockpit liest nur die allgemeine Gruppe.
- Nur Syntax-Check, nicht im Browser geprüft.

## 21.12.2026 Feinschliff-Durchgang
- Knöpfe reagieren beim Antippen, sauberere Überschriften, sichtbarer Tastaturfokus; wo vorhanden: Support/Account scrollen mit statt zu verdecken, Anmelde-Tor in App-Farbe mit Symbol. Warum: Julius wollte alle Apps schöner und feiner. Geprüft: Mac (headless, erfundene Daten), nicht am iPhone.
