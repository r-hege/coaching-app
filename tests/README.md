# Tests „Daten absichern“

Nur erfundene Daten. Keine Verbindung zu Supabase: Ein lokaler Server liefert die App aus und spielt die
Datenbank-Schnittstelle nach, dahinter ein Postgres im Arbeitsspeicher mit den Zugriffsregeln aus der Einrichtungsdoku.
`config.js` wird nicht angefasst, nur bei der Auslieferung im Test ersetzt.

    cd tests
    npm install
    npx playwright install chromium
    npm test

- Einzelner Test: `NUR=4 npm test`
- Anderer Stand der App: `node run.mjs /pfad/zur/kopie`
- Update von einer älteren Version (Test 16): `ALT=/pfad/zur/alten/kopie npm test`
- Zugriffsregeln der Kalender-Ablage: `node kalender-sql.mjs`
- Spieler-Seite (Zugriffsregeln mit erfundenen Konten, dann beide Seiten im Browser): `node spieler.mjs`
- Namensprüfung: `TESTNAMEN="Name1,Name2" npm test` (Namen nie in Dateien eintragen)

Tests 11–15b gehören zu den Korrekturen aus Prüfbericht 01A (Importkonflikte, Sicherung ohne Team, zwei Fenster,
erneutes Senden, Reihenfolge der Startdaten).

Nicht abgedeckt: Safari/iPhone, echte Geräte, die tatsächlich in Supabase eingerichteten Regeln, Bilddateien der Übungen.

Zufallstest für das Zusammenführen, ohne Browser, wenige Sekunden: `node merge.mjs [Anzahl] [Startzahl]`. Bei jeder Änderung an `misch()` mit mehreren Startzahlen laufen lassen.

Tests 23–23o: Härteprüfung (Wege, auf denen das Zusammenführen selbst Daten verlieren, vermischen oder verdoppeln könnte).

Tests 20–20n: zwei Geräte gleichzeitig (mit `ALT=/pfad/zur/bisherigen/version` auch alte und neue App nebeneinander). 21: schwaches Netz. 22: Sicherung auf dem Gerät.

`node sturm.mjs [Läufe] [erste Startzahl]` lässt den echten Speicher aus `app.js` ohne Browser auf zwei bis drei Geräten gegen einen nachgebauten Server laufen: Eingaben wie in der App, Funklöcher, verlorene Antworten, doppelte Zustellung, Neustart, falsche Uhren, Co-Trainer. Danach müssen alle Geräte gleich sein, jede Eingabe da oder aufgehoben, nichts doppelt. Fehlerfälle verkleinert er selbst. 5000 Läufe dauern unter einer Minute. Nach jeder Änderung an `Store` oder `misch()` ausführen, zusätzlich einmal mit `ALT=/pfad/zur/bisherigen/version` (Update mit offenen Eingaben).
Bekannte Ausnahmen: `FENSTER=1` (zwei Fenster auf einem Gerät mit gleichzeitig offenen Formularen) und `VOLL=9000` (Gerätespeicher voll) finden noch Fehler, deutlich weniger als vor dem Zusammenführen.

`node zettel-zwei.mjs` (mit `CHROMIUM=…`): Trainingszettel auf zwei Geräten. Drucken und „gesehen“ übertragen, während das andere Fehlende und eine Notiz einträgt.
