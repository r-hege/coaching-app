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
- Jede neue Ansicht auch im Dunkelmodus prüfen: `python3 tests/funktionen.py <Bilderordner> --dunkel --kontrast`.
- In die Kalender-Datei kommen nie Spielernamen (sie liegt hinter einer geheimen, aber offenen Adresse).

## Dateien

| Datei | Inhalt |
|---|---|
| `app.js` | die ganze App (über 4.000 Zeilen) |
| `module/` | große Bereiche neben `app.js`: `live.js` (Live-Modus), `kadervorschlag.js`, `training.js` (Reiter Training, Coaching-Karten, Übungs-Import), `kalender.js` (Abo und .ics), `spieltag.js` (Spieltags-Aufgaben, Gegner-Karte, Startelf ↔ Tafel), `team.js` (Meeting-Protokoll), `werkzeuge.js` (Suche, Menü, Feiertage, Einrichtung), `spieler.js` (Spieler-Seite: SQL, Antworten, Absagen, Zugänge), `notizen.js` (Notiz-Eingang, Nachricht an die Sportliche Leitung, Fahrten), `auswertung.js` (Trainingsarchiv, Kurzreflexion, Saisonziele, Übungen zu Baustellen), `grundformen.js` (fertige Übungen mit Skizze), `plan.js` (Wochenplaner), `prinzipien.js` (Prinzipien je Spielphase, Rituale), `platz.js` (Platz-Modus), `schnell.js` (Schnelleingabe), `werkstatt.js` (Ballroll-Uhr, Versprechen, Wechselturnier, Lern-Tandems), `netz.js` (Jetzt dran, roter Faden, Spielergespräche, Seitenleiste), `weg.js` (Themen der Woche, Entwicklungspläne, Individualfenster), `uebung.js` (Coaching-Punkte, Stufen und Varianten je Übung, zu leicht/zu schwer), `sonntag.js` (Sonntag-Durchlauf, Zeiten verschieben, Zählung der Nutzung), `papiere.js` (PDFs im Stil der App), `auftrag.js` (Beweis-Treppe, Aufträge im Spiel, Heute im Blick, Ursachen-Kette, Frage des Testspiels, Block-Vorschau), `turnier.js` (Turniertag) |
| `spieler.html/.js/.css` | eigene kleine Seite für die Spieler mit eigenem Login; lädt nichts aus der Trainer-App |
| `styles.css` | Gestaltung; spätere Abschnitte („Version 1.x“) überschreiben frühere |
| `sw.js` | Offline-Zwischenspeicher |
| `config.js` | Supabase-Adresse und öffentlicher Schlüssel (darf öffentlich sein) |
| `vereinsheim.html`, `vh/` | 3D-Vereinsheim für den Laptop (Three.js, `vh/lib/` ist fremd und wird nicht geändert). Bettet die App mit `?embed=1` ein und holt Zahlen und Tafel-Inhalte alle 5 s über `heimDaten()` aus `app.js` (nur lesen). `vh/js/app.js` = Ablauf und Licht, `haus.js`/`moebel.js`/`gelaende.js` = Bau, `daten.js` = Gegenstände und ihre App-Seiten: wird eine Seite in der App umbenannt, dort anpassen. Neue Datei in `vh/js/`: auch in die Importliste (`importmap`) in `vereinsheim.html`, sonst lädt der Browser nach einem Update alte Stände |
| `vh/js/figur.js` | Menschen auf dem Gelände, erzeugt mit `python3 werkzeug/figur.py`, Bewegung und Farben in `leben.js` |
| `vh/licht/`, `vh/tex/`, `werkzeug/licht/` | Vorberechnetes Licht und Holz-/Terrazzo-Bilder. Ablauf nach jeder Änderung an Form oder Möbeln des Hauses: Seite lokal ausliefern, `holen.py` (Geometrie), `backen.py` (Blender, dauert), `mischen.py`. Eine geänderte Zone ohne neues Licht wird automatisch live beleuchtet (Meldung „Lichtkarte veraltet“) |
| `vh/js/struktur.js` | Oberflächen im Code gerechnet (Putz, Sichtbeton, Schlämmziegel, Stoff, Leder, Teppich, Wolkenschatten): je Farbkarte + Normalenkarte. Eingetragen als Material in `kit.js` (`MAT`, `NOR`); neue Namen auch in `STOFF` (`werkzeug/licht/backen.py`) |
| `vereinsheim-alt.html`, `vh/alt/` | Bisherige Ansicht (4.2) als Ausweichseite, nicht weiterentwickeln |
| `vendor/` | fremde Bibliotheken, nicht ändern |
| `tests/` | `smoke.py` (Klick-Test), `funktionen.py` (ganze Abläufe durchklicken, mit Bildern), `plan.py` (Wochenplaner, Platz-Modus, Schnelleingabe, Laptop-Ansicht), `ideen.py` (Sonntag, Themen, Pläne, Coaching je Übung, Papiere, Verschieben), `auftrag.py` (Turniertag, Treppe, Aufträge, Frage), `bump.py` (Versionsnummern), `run.mjs` (Datensicherheit, siehe `tests/README.md`) |

`app.js` nie ganz lesen. Abschnitte finden mit `grep -n '^// ─' app.js`, Seiten mit `grep -n '^function view' app.js`, dann nur den passenden Bereich öffnen.

## Aufbau von app.js

- **Daten:** `Store.all(kind)`, `Store.get(id)`, `Store.put(id, kind, data)`, `Store.remove(id)`. Alles liegt in einer Supabase-Tabelle `items` (id, kind, data) und lokal für offline. Bilder liegen im Storage-Bucket `uebungen`.
- **Wichtige Arten (`kind`):** player, game, week, phase, ptask, exercise, athletic, topic, club, contact, slot, goal, devp/devc (Entwicklung), staff, material, reminder, note (Notiz-Eingang), mtask (Beschluss aus dem Meeting), setting.
- **Entwicklung:** `devr:<KW>:<Merkmal>` = Themen der Woche, zählt in `devMarks()` mit; zwei Pfeile nach oben seit `devp.since` sind ein Level (`devZahl()`). `idp` = Entwicklungsplan je Spieler, liefert die Baustelle (`devManual()`). `week.days[d].indi` = Individualfenster, `week.talks` = geplante Gespräche, `week.rd` = selbst gewählte Themen. Nichts davon auf der Spieler-Seite, in PDFs und Texten nie ein Level.
- **Beweis-Treppe:** wird nie gespeichert, sondern aus Belegen seit Planbeginn berechnet (`tpStufe()`): `week.days[d].tp` (Training), `game.auft` (Auftrag im Spiel), `idp.tr` (von Hand). `idp.vor` = Vorschlag, noch nicht besprochen. `idp.satz` = Wenn-dann-Satz. `game.frage`/`antw`/`antwT` = Frage des Testspiels.
- **Turniertag:** `lvday:<Datum>.tt` (Aufbau steht oben in `turnier.js`). Minuten kommen nur aus `tt.g[].log`; „Übernehmen“ schreibt `game.mins`/`minsLen`, `minutesOf()` nimmt sie vor der Schätzung. Nicht verwechseln mit dem Wechselturnier im Training (`wtour`).
- **Übungen:** `ckp`, `leiter`, `vari` = angepasste Coaching-Punkte, Stufen, Varianten; ohne sie gilt der Vorschlag aus `uebung.js`. `stNr` = aktuelle Stufe, `stufe` = zuletzt zu leicht/zu schwer.
- **Nur auf dem Gerät:** `ca_nutz` zählt geöffnete Seiten ohne Kennungen, Auswertung Ende April 2027 (`NUTZ_ENDE`).
- **Werkstatt:** `promise` (Versprechen an Spieler), `wtour` (Wechselturnier), `week.days[d].ball` (Ballrollzeit). Nur Trainerteam, nie auf der Spieler-Seite.
- **Gespräche:** `talk` (nur Trainerteam, nie auf der Spieler-Seite). **Wochentag:** `vorab` = vom Trainer eingetragene Absagen, ohne Grund.
- **Felder am Spiel:** `fokus` (Trainiertes im Spiel gesehen?), `live`/`tl`/`subs` (Live-Modus), `subplan` (Wechselplan), `out` (fällt aus), `xtra` (eigene Aufgaben). **Einstellungen:** `setting:gtasks`, `setting:menu`, `setting:kalender`, `setting:setup`.
- **Wochen:** Schlüssel `week:2026-W52`, Tage 1 (Mo) bis 7 (So). Datumsfunktionen in `D`.
- **Seiten:** `VIEWS` ordnet die Adresse (`#/kader/feld`) einer `view…`-Funktion zu; sie gibt `{ title, html, back, fab }` zurück. `render()` zeichnet neu.
- **Knöpfe:** `data-a="name"` ruft `A.name(el)` auf.
- **Fenster:** `openForm()` für Formulare und `Sheet` sind mittige Pop-ups mit X; nichts fährt von unten herein. `Modal` = „Zu erledigen“, `Live` = Vollbild im Spiel. Die Zurück-Taste läuft über einen einzigen `popstate`-Handler, keinen zweiten anlegen.
- **Module:** `module/*.js` laden vor `app.js` und teilen sich dessen Namen. Knöpfe tragen sie in `window.AX` ein, `app.js` übernimmt sie in `A`. Neue Datei: in `index.html` und `sw.js` eintragen. Beim Laden selbst noch nichts aus `app.js` benutzen, nur innerhalb von Funktionen.
- **Einmalige Umstellungen:** `migrate…`/`seed…` merken sich in `setting:migr…`, dass sie gelaufen sind. Bestehende Daten nie ohne Rückfrage löschen oder umbenennen. Startdaten nur mit `Store.seed()` anlegen, nie mit `Store.put()`; beides läuft nur über `migrateAll()`, also erst nach vollständigem Laden.
- **Speichern/Laden/Import geändert?** Dann zusätzlich `tests/run.mjs` ausführen; alle Tests müssen bestehen.

## Rollen und Teams

- `ROLE` ist `owner` (Trainer) oder `viewer` (Co-Trainer). Der Co-Trainer sieht alles, darf aber nur die Arten in `VIEW_EDIT` ändern und nichts löschen. Neue Datenarten sind für ihn gesperrt, bis sie dort stehen.
- Die Sperre in der App ist nur Bedienung. Echten Schutz geben allein die Zeilen-Regeln (RLS) in Supabase; bei neuen Rechten beides anpassen.
- Teams `u14` (ohne Präfix) und `herren` (Präfix `herren|`) haben getrennte Daten.

## Spieler-Seite

- Zugänge, Absagen und Antworten liegen im Datenbank-Bereich `spieler`, nie in `items`. Zugriff nur über die Funktionen in `SP_SQL` (`module/spieler.js`): `sp_…` für Spieler (prüfen den Anmelde-Schlüssel), `spt_…` fürs Trainerteam (prüfen `auth.uid()`). Spieler nie in `team_access` eintragen.
- Was Spieler sehen, stellt nur `spTermine()` zusammen. Nie Notizen, Meetings, Einstufungen, Kader oder Einsatzzeiten hineinnehmen. Übungen nur aus der bestätigten Kopie `week.days[d].conf`.
- Antworten zählen nie für Kader, Startelf oder Kadervorschlag; Absagen dürfen dort „fällt aus“ vorbelegen. Keine Ranglisten.
- Wird `SP_SQL` geändert, muss der Trainer das SQL noch einmal in Supabase ausführen: dazu in der App sagen, dass ein Schritt fehlt.

## Begriffe

- Spielphasen intern → Anzeige: EBB = B+ (eigener Ballbesitz), GBB = B−, UBG = U+ (nach Ballgewinn), UBV = U−, STD = S (Standards), ATH, FUN = SP (Spaß), FREI.
- Positionen intern → Anzeige: LS = LAV, RS = RAV, SECHS = ZDM, ACHT = ZM, ZEHN = ZOM, ACHTFUENF = 8,5, NEUN = ST.
- Saison: Makrozyklus (HR/RR) → Mesozyklus (`phase`: vorb, wettk, nachb) → Mikrozyklus (Woche).
- `???` = offener Testspieltermin (`slot`). LV = Leistungsvergleich, mehrere Spiele an einem Tag.
- Stufen im Kader: top, good, okay, q.
