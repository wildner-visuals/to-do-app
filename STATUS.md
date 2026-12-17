# To-Do-App, Stand 17. Dezember 2026

Version todo-v13, live: https://wildner-visuals.github.io/to-do-app/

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
