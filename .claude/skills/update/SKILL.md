---
name: update
description: Änderungen an der Coaching-App testen und veröffentlichen. Vor jedem Push auf main verwenden und wenn der Nutzer „Update“, „live stellen“ oder „veröffentlichen“ sagt.
---

# Update veröffentlichen

1. `git pull --rebase`, damit nichts aus einem anderen Chat überschrieben wird.
2. Wurden `app.js`, `styles.css`, `sw.js`, `config.js`, `index.html`, `module/`, `spieler.*` oder `vereinsheim.*` geändert: `python3 tests/bump.py <neue Version>`. Kleine Korrektur 3.2 → 3.2.1, neue Funktionen 3.2 → 3.3. Die aktuelle Version steht in `app.js` bei `const VERSION`.
3. Neue Seite gebaut? In `tests/smoke.py` bei `PAGES` eintragen, wenn nötig mit erfundenen Beispieldaten.
4. `python3 tests/smoke.py` muss mit „OK“ enden. Fehler erst beheben, nie den Test abschwächen. Bei neuen Funktionen oder Fenstern zusätzlich `python3 tests/funktionen.py`. Wurde an der Spieler-Seite (`spieler.*`, `module/spieler.js`) oder an Trainingstagen, Spielen und Terminen etwas geändert: `node tests/spieler.mjs`.
5. `git diff` durchlesen: keine echten Namen, Bewertungen, Nummern oder Mails (das Repo ist öffentlich).
6. Commit „Version X.Y: was sich geändert hat“ auf Deutsch, dann Push auf `main`.
7. Dem Nutzer kurz sagen, was neu ist. GitHub Pages braucht meist ein bis zwei Minuten; danach die App einmal schließen und neu öffnen.
