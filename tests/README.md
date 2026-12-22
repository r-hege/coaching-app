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
