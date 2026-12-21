# Coaching-App

Web-App für eine Jugendmannschaft (Startbildschirm-Icon auf dem Handy). Kein Build-Schritt: HTML, CSS und JavaScript direkt über GitHub Pages. Jeder Push auf `main` ist sofort live.

Oberfläche, Kommentare und Commit-Texte auf Deutsch.

## Feste Regeln

- **Das Repo ist öffentlich.** Niemals echte Personen- oder Vereinsdaten in Code, Tests, Kommentare, Commit-Texte oder Dateien schreiben: keine Spielernamen, Bewertungen, Notizen, Telefonnummern, Mails, Geburtsdaten. Echte Daten stehen nur in der Datenbank hinter dem Login. Startdaten, die Personen betreffen, trägt der Trainer in der App ein.
- In der App stehen Spieler nur mit Vorname und Rückennummer, vom Geburtsdatum nur der Monat.
- Updates immer nach `.claude/skills/update/SKILL.md` veröffentlichen.
- Texte aus Daten im HTML immer mit `esc()` ausgeben.
- Ganz neue Bereiche kommen zuerst unter das Wappen (`viewMehr`).
- Handy zuerst (390 px breit), nichts darf seitlich überstehen.

## Dateien

| Datei | Inhalt |
|---|---|
| `app.js` | die ganze App (über 4.000 Zeilen) |
| `styles.css` | Gestaltung; spätere Abschnitte („Version 1.x“) überschreiben frühere |
| `sw.js` | Offline-Zwischenspeicher |
| `config.js` | Supabase-Adresse und öffentlicher Schlüssel (darf öffentlich sein) |
| `vereinsheim.*`, `vh/` | Vereinsheim-Modus für den Laptop, bettet die App mit `?embed=1` ein |
| `vendor/` | fremde Bibliotheken, nicht ändern |
| `tests/` | `smoke.py` (Klick-Test), `bump.py` (Versionsnummern), `run.mjs` (Datensicherheit, siehe `tests/README.md`) |

`app.js` nie ganz lesen. Abschnitte finden mit `grep -n '^// ─' app.js`, Seiten mit `grep -n '^function view' app.js`, dann nur den passenden Bereich öffnen.

## Aufbau von app.js

- **Daten:** `Store.all(kind)`, `Store.get(id)`, `Store.put(id, kind, data)`, `Store.remove(id)`. Alles liegt in einer Supabase-Tabelle `items` (id, kind, data) und lokal für offline. Bilder liegen im Storage-Bucket `uebungen`.
- **Wichtige Arten (`kind`):** player, game, week, phase, ptask, exercise, athletic, topic, club, contact, slot, goal, devp/devc (Entwicklung), staff, material, reminder, setting.
- **Wochen:** Schlüssel `week:2026-W52`, Tage 1 (Mo) bis 7 (So). Datumsfunktionen in `D`.
- **Seiten:** `VIEWS` ordnet die Adresse (`#/kader/feld`) einer `view…`-Funktion zu; sie gibt `{ title, html, back, fab }` zurück. `render()` zeichnet neu.
- **Knöpfe:** `data-a="name"` ruft `A.name(el)` auf.
- **Fenster:** `openForm()` für Formulare, `Sheet` von unten, `Modal` mittig.
- **Einmalige Umstellungen:** `migrate…`/`seed…` merken sich in `setting:migr…`, dass sie gelaufen sind. Bestehende Daten nie ohne Rückfrage löschen oder umbenennen. Startdaten nur mit `Store.seed()` anlegen, nie mit `Store.put()`; beides läuft nur über `migrateAll()`, also erst nach vollständigem Laden.
- **Speichern/Laden/Import geändert?** Dann zusätzlich `tests/run.mjs` ausführen; alle Tests müssen bestehen.

## Rollen und Teams

- `ROLE` ist `owner` (Trainer) oder `viewer` (Co-Trainer). Der Co-Trainer sieht alles, darf aber nur die Arten in `VIEW_EDIT` ändern und nichts löschen. Neue Datenarten sind für ihn gesperrt, bis sie dort stehen.
- Die Sperre in der App ist nur Bedienung. Echten Schutz geben allein die Zeilen-Regeln (RLS) in Supabase; bei neuen Rechten beides anpassen.
- Teams `u14` (ohne Präfix) und `herren` (Präfix `herren|`) haben getrennte Daten.

## Begriffe

- Spielphasen intern → Anzeige: EBB = B+ (eigener Ballbesitz), GBB = B−, UBG = U+ (nach Ballgewinn), UBV = U−, STD = S (Standards), ATH, FUN = SP (Spaß), FREI.
- Positionen intern → Anzeige: LS = LAV, RS = RAV, SECHS = ZDM, ACHT = ZM, ZEHN = ZOM, ACHTFUENF = 8,5, NEUN = ST.
- Saison: Makrozyklus (HR/RR) → Mesozyklus (`phase`: vorb, wettk, nachb) → Mikrozyklus (Woche).
- `???` = offener Testspieltermin (`slot`). LV = Leistungsvergleich, mehrere Spiele an einem Tag.
- Stufen im Kader: top, good, okay, q.
