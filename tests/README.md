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
- Namensprüfung: `TESTNAMEN="Name1,Name2" npm test` (Namen nie in Dateien eintragen)

Nicht abgedeckt: Safari/iPhone, die tatsächlich in Supabase eingerichteten Regeln, Bilddateien der Übungen.
