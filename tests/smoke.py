"""Klick-Test: öffnet alle Seiten mit erfundenen Daten, ohne die echte Datenbank.
Aufruf: python3 tests/smoke.py   (braucht Python-Playwright und Chrome/Chromium)
Alle Namen hier sind erfunden – niemals echte Daten eintragen (Repo ist öffentlich)."""
import json, re, shutil, sys, threading
from datetime import date, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
T = date.today()
day = lambda n: (T + timedelta(days=n)).isoformat()
wk = lambda n: '{0}-W{1:02d}'.format(*(T + timedelta(days=n)).isocalendar()[:2])
errors = []

# 1. Versionsnummern: sw.js muss genau die Dateien vorladen, die index.html einbindet
read = lambda n: (ROOT / n).read_text(encoding='utf-8')
html, sw = read('index.html'), read('sw.js')
for ref in re.findall(r'(?:src|href)="([^"]+\.(?:js|css)(?:\?v=\d+)?)"', html):
    if f"'{ref}'" not in sw:
        errors.append(f'sw.js: {ref} fehlt oder hat eine andere Version als index.html')

# 2. Erfundene Beispieldaten
NAMES = ['Abc', 'Musterli', 'Beispieler', 'Testo', 'Probando', 'Fiktivus', 'Maxterix', 'Demo', 'Platzhalter', 'Xaverto', 'Ypsilon', 'Zett']  # kurz und lang, alle erfunden
POS = ['TW', 'LIV', 'ZIV', 'RIV', 'LS', 'RS', 'SECHS', 'ACHT', 'ZEHN', 'LF', 'RF', 'NEUN']
items = [(f'player:t{i}', 'player', dict(name=n, short=n, number=i + 1, bmonth=i + 1, foot='R',
          tier=['top', 'good', 'okay', 'q'][i % 4], posv={p: 1}, best=p)) for i, (p, n) in enumerate(zip(POS, NAMES))]
squad = [i[0] for i in items]
items += [
    ('phase:t1', 'phase', dict(makro='HR', type='vorb', label='Vorbereitung', start=day(-60), end=day(-31))),
    ('phase:t2', 'phase', dict(makro='HR', type='wettk', label='Wettkampf', start=day(-30), end=day(30))),
    ('phase:t3', 'phase', dict(makro='RR', type='vorb', label='Vorbereitung', start=day(31), end=day(60))),
    ('game:t1', 'game', dict(opponent='FC Beispiel', date=day(-6), type='Liga', ha='H', result='3:1', squad=squad)),
    ('game:t3', 'game', dict(opponent='Hallencup', date=day(10), type='Turnier', kickoff='10:00', squad=squad)),
    (f'lvday:{day(10)}', 'lvday', dict(tt=dict(cnt=5, len=10, shift=2, ids=squad, tw=squad[:1], out=[], g=[dict(id='a', gid='', opp='', t='10:00', f=0, a=0, st='')]))),
    ('game:t2', 'game', dict(opponent='SV Muster', date=day(3), type='Test', ha='A', kickoff='11:00', meet='10:00', squad=squad)),
    ('week:' + wk(0), 'week', dict(phase='EBB')),
    ('week:' + wk(-7), 'week', dict(phase='UBG', days={'2': dict(att=True, absent=squad[:2], rating=4)})),
    ('club:t1', 'club', dict(name='FC Beispiel', stadt='Musterstadt')),
    ('contact:t1', 'contact', dict(name='Trainer Muster', team='FC Beispiel')),
    ('exercise:t1', 'exercise', dict(name='4 gegen 2', fit={'6': 3}, phases=['EBB'], tphases=['akt'], intensity='hoch')),
    ('topic:t1', 'topic', dict(title='Offene Stellung', cat='Grundlagen', area='it')),
    ('scout:t1', 'scout', dict(name='Testspieler', club='SV Muster', prio='hoch')),
    ('checkitem:t1', 'checkitem', dict(title='Trikots', group='Ausrüstung', order=1)),
]
seed = json.dumps([dict(id=i, kind=k, data=d) for i, k, d in items])

# 3. Alle Seiten (neue Seiten hier ergänzen)
PAGES = ['heute', 'saison', 'saison/woche', 'saison/spiele', 'saison/spiele/tests', 'saison/spiele/tests/pool',
         'saison/periodisierung', 'saison/phase/phase:t2', 'spiele/game:t1', 'spiele/game:t2',
         'kader', 'kader/feld', 'kader/beteiligung', 'kader/einsatz', 'kader/spieler', 'kader/positionen',
         'training', 'training/plan', 'training/platz', 'training/grundformen', 'training/uebungen', 'mehr', 'mehr/erinnerungen', 'mehr/notizen', 'mehr/archiv', 'mehr/neu', 'mehr/gespraeche', 'mehr/werkstatt', 'mehr/werkstatt/versprechen', 'mehr/werkstatt/turnier', f'spiele/turnier/{day(10)}', 'mehr/werkstatt/tandems', 'mehr/prinzipien', 'mehr/team',
         'mehr/team/aufgaben', 'mehr/team/themen', 'mehr/lexikon', 'mehr/athletik', 'mehr/ziele', 'mehr/ziele/entw',
         'mehr/ziele/ideen', 'mehr/taktik', 'mehr/kontakte', 'mehr/vereine', 'mehr/material', 'mehr/scouting', 'mehr/video', 'mehr/video/game:t1', 'spiele/naechstes', 'mehr/einstellungen',
         'mehr/kalender', 'mehr/spieltag', 'mehr/einrichtung', 'mehr/spieler', 'mehr/spieler/absagen', 'mehr/spieler/zugaenge', 'mehr/sonntag', 'mehr/weg', 'mehr/standards', 'mehr/standards/eins', 'mehr/turnierplan', 'mehr/raetsel', 'mehr/ich', 'mehr/ich/versuch', 'mehr/ich/saetze', 'mehr/ich/beweis', 'mehr/mitreden', 'mehr/mitreden/profi', 'mehr/papiere', 'mehr/nutzung']


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'


def local_only(route):
    url = route.request.url
    if url.startswith(URL + 'config.js'):  # leere Zugangsdaten = lokaler Testmodus
        route.fulfill(content_type='text/javascript', body='window.APP_CONFIG = {};')
    elif url.startswith(URL):
        route.continue_()
    else:
        route.abort()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
    for role in ('owner', 'viewer'):
        ctx = browser.new_context(viewport=dict(width=390, height=844), service_workers='block')
        ctx.route('**/*', local_only)
        ctx.add_init_script(f"if (!localStorage.getItem('ca_cache_local')) {{ localStorage.setItem('ca_cache_local', {json.dumps(seed)}); localStorage.setItem('ca_role_test', '{role}'); }}")
        page, at = ctx.new_page(), ['Start']
        page.on('pageerror', lambda e: errors.append(f'{role} {at[0]}: {e}'))
        page.on('console', lambda m: errors.append(f'{role} {at[0]}: {m.text}') if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        page.goto(URL)
        page.wait_for_timeout(800)
        if page.evaluate('REMOTE'):
            sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
        page.evaluate('Sheet.close()')
        for at[0] in PAGES:
            page.evaluate("h => { location.hash = '#/' + h; }", at[0])
            page.wait_for_timeout(120)
            text = page.inner_text('#view')
            if page.inner_text('#title') == 'Fehler' or len(text.strip()) < 15:
                errors.append(f'{role} {at[0]}: Seite leer oder fehlerhaft: {text[:120]}')
            wide = page.evaluate('document.documentElement.scrollWidth - innerWidth')
            if wide > 1:
                errors.append(f'{role} {at[0]}: ragt {wide}px über den Handyrand')
        if len(sys.argv) > 1:  # optional: Ordner für Bilder
            for n in ('heute', 'saison', 'kader', 'training'):
                page.evaluate("h => { location.hash = '#/' + h; }", n)
                page.wait_for_timeout(300)
                page.screenshot(path=f'{sys.argv[1]}/{role}-{n}.png')
        ctx.close()
    browser.close()

print('\n'.join(dict.fromkeys(errors)) or f'OK – {len(PAGES)} Seiten als Trainer und Co-Trainer')
sys.exit(bool(errors))
