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
| `module/` | große Bereiche neben `app.js`: `live.js` (Live-Modus), `kadervorschlag.js`, `training.js` (Reiter Training, Coaching-Karten, Übungs-Import), `kalender.js` (Abo und .ics), `spieltag.js` (Spieltags-Aufgaben, Gegner-Karte, Startelf ↔ Tafel), `team.js` (Meeting-Protokoll), `werkzeuge.js` (Suche, Menü, Feiertage, Einrichtung), `spieler.js` (Spieler-Seite: SQL, Antworten, Absagen, Zugänge), `notizen.js` (Notiz-Eingang, Nachricht an die Sportliche Leitung, Fahrten), `auswertung.js` (Trainingsarchiv, Kurzreflexion, Saisonziele, Übungen zu Baustellen), `grundformen.js` (fertige Übungen mit Skizze), `plan.js` (Wochenplaner), `prinzipien.js` (Prinzipien je Spielphase, Rituale), `platz.js` (Platz-Modus), `schnell.js` (Schnelleingabe), `werkstatt.js` (Ballroll-Uhr, Versprechen, Wechselturnier, Lern-Tandems), `netz.js` (Jetzt dran, roter Faden, Seitenleiste), `nachtrag.js`, `impuls.js`, `tausch.js`, `sterne.js`, `steckbrief.js`, `kabine.js`, `gespraech.js` (Gesprächszettel, Spielergespräche, Gegner-Frage, Zettel zum Falten), `weg.js` (Themen der Woche, Entwicklungspläne, Individualfenster), `uebung.js` (Coaching-Punkte, Stufen und Varianten je Übung, zu leicht/zu schwer), `sonntag.js` (Sonntag-Durchlauf, Zeiten verschieben, Zählung der Nutzung), `papiere.js` (PDFs im Stil der App), `auftrag.js` (Beweis-Treppe, Aufträge im Spiel, Heute im Blick, Ursachen-Kette, Frage des Testspiels, Block-Vorschau), `turnier.js` (Turniertag), `fuenf.js` („Ich habe noch 5 Minuten“: Vorrat als Tabelle `F5`, Merker nur auf dem Gerät in `ca_fuenf`), `standards.js` (Standards: wer macht was) |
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
| `tests/` | `smoke.py` (Klick-Test), `funktionen.py` (ganze Abläufe durchklicken, mit Bildern), `plan.py` (Wochenplaner, Platz-Modus, Schnelleingabe, Laptop-Ansicht), `ideen.py` (Sonntag, Themen, Pläne, Coaching je Übung, Papiere, Verschieben), `neun.py` (Nachtrag, Gespräche mit Grund, Tauschen, Sterne, Steckbrief, Bildschirm), `auftrag.py` (Turniertag, Treppe, Aufträge, Frage), `gespraech.py` (Gesprächszettel), `fuenf.py` („Ich habe noch 5 Minuten“), `standards.py` (Standards), `akte.py` (Spielerakte), `bump.py` (Versionsnummern), `run.mjs` (Datensicherheit, siehe `tests/README.md`) |

`app.js` nie ganz lesen. Abschnitte finden mit `grep -n '^// ─' app.js`, Seiten mit `grep -n '^function view' app.js`, dann nur den passenden Bereich öffnen.

## Aufbau von app.js

- **Daten:** `Store.all(kind)`, `Store.get(id)`, `Store.put(id, kind, data)`, `Store.remove(id)`. Alles liegt in einer Supabase-Tabelle `items` (id, kind, data) und lokal für offline. Bilder liegen im Storage-Bucket `uebungen`.
- **Wichtige Arten (`kind`):** player, game, week, phase, ptask, exercise, athletic, topic, club, contact, slot, goal, devp/devc (Entwicklung), staff, material, reminder, note (Notiz-Eingang), mtask (Beschluss aus dem Meeting), setting.
- **Entwicklung:** `devr:<KW>:<Merkmal>` = Themen der Woche, zählt in `devMarks()` mit; zwei Pfeile in eine Richtung seit `devp.since` sind ein Vorschlag (`devZahl()`, `devSuggest()`), Level ändern sich nur nach Bestätigung. `idp` = Entwicklungsplan je Spieler, liefert die Baustelle (`devManual()`). `week.days[d].indi` = Individualfenster, `week.talks` = geplante Gespräche, `week.rd` = selbst gewählte Themen. Nichts davon auf der Spieler-Seite, in PDFs und Texten nie ein Level.
- **Spielerakte** (`module/akte.js`, Test `tests/akte.py`, Felder stehen dort oben): `beob` = einzelne Beobachtung, zählt über `beoMarks()` in `rdMarks()` und damit in `devMarks()` mit, ersetzt aber keine Runde der Themen der Woche. Nur Trainerteam. Rückblick, Texte und Reise nennen nie ein Level.
- **Beweis-Treppe:** wird nie gespeichert, sondern berechnet (`tpStand()`): Startstufe `idp.start` (je Trainer, niedrigste gilt) plus Belege des Trainers `week.days[d].tp` (Training), `game.auftT` (im Spiel selbst gesehen), `idp.beo` (von Hand). Eine Stufe zählt ab zwei Tagen, zweimal hintereinander „noch nicht“ senkt sie. `game.auft` ist die Antwort des Spielers und verschiebt nichts. `idp.tr` = alte Handstufe.
- **Messen** (`module/messen.js`, Aufbau der Daten steht dort oben, Test `tests/messen.py`): `messung` = Testabend, `setting:tests` = angepasste Tests. Nie eine Liste der Kinder nach Wert, Vergleich nur mit dem eigenen letzten Wert. `game.wer` = „Wer hat gespielt?“, schreibt geschätzte `game.mins`. `minDa(g)` sagt, ob Minuten bekannt sind: ohne sie „keine Daten“, nie 0 und nie ein Haken. `idp.vor` = Vorschlag, noch nicht besprochen. `idp.satz` = Wenn-dann-Satz. `game.frage`/`antw`/`antwT` = Frage des Testspiels.
- **Turniertag:** `lvday:<Datum>.tt` (Aufbau steht oben in `turnier.js`). Minuten kommen nur aus `tt.g[].log`; „Übernehmen“ schreibt `game.mins`/`minsLen`, `minutesOf()` nimmt sie vor der Schätzung. Nicht verwechseln mit dem Wechselturnier im Training (`wtour`).
- **Matchplan** (`module/matchplan.js`, Test `tests/matchplan.py`): drei Schwerpunkte je Spiel in `game.prep.goalMental`/`goalBall`/`goalNoBall`, Zeichen und Rückblick in `game.mp` (`z`, `ph`, `plan`), Leistungsnote in `game.refl.note`. Aufs Kabinenblatt kommt nur, was Spieler sehen dürfen; die Trainerkarte bleibt im Trainerteam. `mpQuer()` stellt die Papiere kurz auf A4 quer um.
- **Standards** (`module/standards.js`, Test `tests/standards.py`): `game.std.<k>` hält nur, was der Trainer selbst gewählt hat (`p` Platz → Spieler, `zw` der Zweite, `gr` „hier ein Großer“), alles andere schlägt `sdtPlan()` jedes Mal neu aus der Startelf vor. `player.gr` = groß, mittel oder klein, nur fürs Trainerteam: nie anzeigen, drucken oder vergleichen, nie auf der Spieler-Seite. `setting:std` = eigene Namen und Sätze. „Passt so“ schreibt die Schützen in `game.prep`.
- **Vom Spiel in die nächste Woche** (`module/mitnehmen.js`, Test `tests/mitnehmen.py`): `game.reviewTrain` und die Antwort auf die Frage des Testspiels stehen in der Trainingswoche danach beim Schwerpunkt (`mnKarte()`), höchstens zwei Spiele. Der Satz setzt nie den Schwerpunkt, er rückt nur Themen in `plThemen()` nach oben. `game.mitOk` = mit „Erledigt“ weggetippt, gilt nur für genau diesen Text. Sätze über einen einzelnen Jungen zeigt `mnOhne()` dort nie, im Vereinsheim (`EMBED`) steht gar kein Text. Ein Thema rückt nur bei Mangel oder Auftrag vor (`mnAuftrag()`), nie bei Lob. Wortschatz `MN_W` klein halten, im Zweifel nichts erkennen.
- **Übungen:** `ckp`, `leiter`, `vari` = angepasste Coaching-Punkte, Stufen, Varianten; ohne sie gilt der Vorschlag aus `uebung.js`. `stNr` = aktuelle Stufe, `stufe` = zuletzt zu leicht/zu schwer.
- **Nur auf dem Gerät:** `ca_nutz` zählt geöffnete Seiten ohne Kennungen, Auswertung Ende April 2027 (`NUTZ_ENDE`).
- **Platzplan:** `module/aufbau.js` (Aufbau der Daten steht dort oben). `setting:platz` = Maße und üblicher Platz je Wochentag, `week.days[d].feld` = Platz, Maße und Lage an diesem Tag, `exercise.mass` = Maße der Übung. Beim Bestätigen wird der ganze Plan in `feld.fest` eingefroren und danach nie neu gerechnet. `ppLoesen()` rechnet ohne App-Daten; jede Änderung daran mit `python3 tests/aufbau.py` prüfen. Nichts davon auf der Spieler-Seite.
- **Trainingszettel:** `module/zettel.js` (Aufbau der Daten steht dort oben). `week.days[d].teams` = Teams je Übung, `setting:leibchen` = Farben. Einstufungen gleichen nur aus und dürfen nie angezeigt, gedruckt oder mitgespeichert werden. Teams älter als acht Wochen werden entfernt. Fehlt jemand, rechnet `ztStand()` aus den gespeicherten Teams mit wenig Änderung neu. `ztRechnen()` ohne App-Daten, jede Änderung daran mit `python3 tests/zettel.py` prüfen. `teams.bl` = die drei Spieler „Im Blick“ (`blickIds()`), `week.days[d].blick.f` = die Namen auf dem gedruckten oder geteilten Zettel, sie gelten fürs Übertragen. Aufs Papier kommt nur der feste Kurzsatz je Merkmal (`ZT_KURZ`), nie der Satz aus dem Plan. „Vom Zettel übertragen“ schreibt für sie `tp`, offen bleibt offen. Es gibt nur dieses eine Papier fürs Training (früher zusätzlich „Aufbauzettel“). Nichts davon auf der Spieler-Seite.
- **Weniger ist mehr** (`module/weniger.js`, Test `tests/weniger.py`): Der Normalfall eines Fensters ist ein Blick und ein bis zwei Tipps, alles Weitere kommt in `mehr(k, titel, html)`. Die Kabine zeigt höchstens drei Bitten: `jzOffen()` zeigt zwei, der Rest steht als Zahl auf der Liste. Keine neue Erinnerung daneben bauen, sondern in `jetztListe()` oder `todoData()` eintragen. Vorschläge heißen „Idee“ und werden nie rot. `week.days[d].attweg` = Nachtragen übersprungen. Spieltags-Aufgaben sind die Ausnahme (Wunsch des Trainers, 31.12.): ab Werk alle an und im Spiel je Zeitpunkt aufgelistet, nur `setting:gtasks.off` schaltet aus. Tippflächen ab 44, Schrift ab 13. Die übrigen Tests starten mit `MEHR` aufgeklappt.
- **Werkstatt:** `promise` (Versprechen an Spieler), `wtour` (Wechselturnier), `week.days[d].ball` (Ballrollzeit). Nur Trainerteam, nie auf der Spieler-Seite.
- **Gespräche:** `talk` (nur Trainerteam, nie auf der Spieler-Seite), Felder oben in `gespraech.js`. Alte Einträge ohne `karten` bleiben lesbar. `promise.talk`/`reminder.talk` = aus einem Gespräch entstanden. `week.gsp` = die eine Sache, die der Trainer anspricht. Auf dem Papierzettel stehen keine Spielzeiten, Level oder Pfeile. Angefangene Einträge liegen nur auf dem Gerät (`…_gsentwurf`), Speichern löscht sie. **Wochentag:** `vorab` = vom Trainer eingetragene Absagen, ohne Grund.
- **Nachtrag, Gespräche mit Grund, Tauschen, Sterne, Steckbrief, Bildschirm:** Felder stehen oben in `nachtrag.js`, `impuls.js`, `tausch.js`, `sterne.js`, `steckbrief.js`, `kabine.js`. „Ergebnis eintragen“ (`quickResult`) führt in den Nachtrag, ein vorhandenes Ergebnis öffnet weiter das kleine Fenster. `game.tl[].min` darf `null` sein (Tor ohne Minute). `talk.kurz` = kurzes Gespräch ohne Zettel, `gsDavor` überspringt es. `blocks[].items[].war` = Übung vor dem Tausch. Jeder neue Grund für ein Gespräch: eine Zeile `add(Gewicht, Satz)` in `imGrund`, ohne Vorwurf formuliert.
- **Seiten im Querformat** (`kabine.js`, `matchplan.js`): `PA.W`/`PA.H` nur innerhalb von `kbQuer`/`mpQuer` umstellen, nie dauerhaft.
- **Felder am Spiel:** `fokus` (Trainiertes im Spiel gesehen?), `live`/`tl`/`subs` (Live-Modus), `subplan` (Wechselplan), `out` (fällt aus), `xtra` (eigene Aufgaben). **Einstellungen:** `setting:gtasks`, `setting:menu` (`{v:2, order, low, kat}`; Kategorien in `MENU_KAT` in `module/werkzeuge.js`, neuer Menüpunkt = dort eintragen), `setting:kalender`, `setting:setup`.
- **Wochen:** Schlüssel `week:2026-W52`, Tage 1 (Mo) bis 7 (So). Datumsfunktionen in `D`.
- **Seiten:** `VIEWS` ordnet die Adresse (`#/kader/feld`) einer `view…`-Funktion zu; sie gibt `{ title, html, back, fab }` zurück. `render()` zeichnet neu.
- **Knöpfe:** `data-a="name"` ruft `A.name(el)` auf.
- **Fenster:** `openForm()` für Formulare und `Sheet` sind mittige Pop-ups mit X; nichts fährt von unten herein. `Modal` = „Zu erledigen“, `Live` = Vollbild im Spiel. Die Zurück-Taste läuft über einen einzigen `popstate`-Handler, keinen zweiten anlegen.
- **Module:** `module/*.js` laden vor `app.js` und teilen sich dessen Namen. Knöpfe tragen sie in `window.AX` ein, `app.js` übernimmt sie in `A`. Neue Datei: in `index.html` und `sw.js` eintragen. Beim Laden selbst noch nichts aus `app.js` benutzen, nur innerhalb von Funktionen.
- **Einmalige Umstellungen:** `migrate…`/`seed…` merken sich in `setting:migr…`, dass sie gelaufen sind. Bestehende Daten nie ohne Rückfrage löschen oder umbenennen. Startdaten nur mit `Store.seed()` anlegen, nie mit `Store.put()`; beides läuft nur über `migrateAll()`, also erst nach vollständigem Laden.
- **Zwei Handys gleichzeitig:** Beim Senden liest `Store._flush()` den Stand vom Server, führt feldweise zusammen (`misch()` in `module/zusammen.js`) und schreibt nur, wenn `updated_at` unverändert ist. Verschiedene Felder bleiben beide, beim selben Feld gilt der Spätere, der andere Wert liegt nur auf dem Gerät (`Store.konf()`, Anzeige im Fenster hinter dem Punkt oben). Ändern schlägt Löschen. Listen werden je Eintrag zusammengeführt, wenn jeder Eintrag `id` oder `k` hat: Neue Listen also immer mit `id` anlegen. Ohne `id` geht es nur mit einem Eintrag in `MI_KENN` (Startstufe, Beobachtung). Testwerte (`messung.w`) werden je Lauf zusammengeführt, geschätzte Minuten folgen `game.wer`. Leer statt fehlend, 0 statt nichts und '60' statt 60 gelten nicht als Änderung (`miFast`), weil Formulare auch Unberührtes speichern. Zahlen, die aus Listen folgen, richtet `miTag()`. Eine 0 unter einem Spieler-Schlüssel zählt als Eingabe. Nach jeder Änderung daran zusätzlich `tests/merge.mjs` und `tests/sturm.mjs`. Felder, die nur zusammen Sinn ergeben, in `MI_FEST` oder `MI_PAAR` eintragen. Solange ein Fenster offen ist, bleibt der angezeigte Stand liegen (`Store._later`).
- **Sicherung auf dem Gerät:** `module/sicherung.js`, wöchentlich, vier Stände, nur beim Trainer, in IndexedDB.
- **`sw.js`:** Dateien mit `?v=` kommen immer aus dem Speicher. Ohne `tests/bump.py` kommt eine Änderung daran auf keinem Handy an.
- **Speichern/Laden/Import geändert?** Dann zusätzlich `tests/run.mjs` ausführen; alle Tests müssen bestehen.

## Rollen und Teams

- `ROLE` ist `owner` (Trainer) oder `viewer` (Co-Trainer). Der Co-Trainer sieht alles, darf aber nur die Arten in `VIEW_EDIT` ändern und nichts löschen. Neue Datenarten sind für ihn gesperrt, bis sie dort stehen.
- Die Sperre in der App ist nur Bedienung. Echten Schutz geben allein die Zeilen-Regeln (RLS) in Supabase; bei neuen Rechten beides anpassen.
- Teams `u14` (ohne Präfix) und `herren` (Präfix `herren|`) haben getrennte Daten.

## Spieler-Seite

- Zugänge, Absagen und Antworten liegen im Datenbank-Bereich `spieler`, nie in `items`. Zugriff nur über die Funktionen in `SP_SQL` (`module/spieler.js`): `sp_…` für Spieler (prüfen den Anmelde-Schlüssel), `spt_…` fürs Trainerteam (prüfen `auth.uid()`). Spieler nie in `team_access` eintragen.
- Was Spieler sehen, stellt nur `spTermine()` zusammen. Nie Notizen, Meetings, Einstufungen, Kader oder Einsatzzeiten hineinnehmen. Übungen nur aus der bestätigten Kopie `week.days[d].conf`.
- `sp_entwurf` = angefangene Antwort des Spielers, nur auf seinem Gerät. Absenden löscht sie.
- Antworten zählen nie für Kader, Startelf oder Kadervorschlag; Absagen dürfen dort „fällt aus“ vorbelegen. Keine Ranglisten.
- Wird `SP_SQL` geändert, muss der Trainer das SQL noch einmal in Supabase ausführen: dazu in der App sagen, dass ein Schritt fehlt.

## Begriffe

- Spielphasen intern → Anzeige: EBB = B+ (eigener Ballbesitz), GBB = B−, UBG = U+ (nach Ballgewinn), UBV = U−, STD = S (Standards), ATH, FUN = SP (Spaß), FREI.
- Positionen intern → Anzeige: LS = LAV, RS = RAV, SECHS = ZDM, ACHT = ZM, ZEHN = ZOM, ACHTFUENF = 8,5, NEUN = ST.
- Saison: Makrozyklus (HR/RR) → Mesozyklus (`phase`: vorb, wettk, nachb) → Mikrozyklus (Woche).
- `???` = offener Testspieltermin (`slot`). LV = Leistungsvergleich, mehrere Spiele an einem Tag.
- Stufen im Kader: top, good, okay, q.
