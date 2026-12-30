"""Statistik-Neustart: nur erfundene Daten aus smoke.py. Aufruf: python3 tests/statistik.py [Bilderordner]"""
import json, sys, threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
src = (Path(__file__).parent / 'smoke.py').read_text(encoding='utf-8')
exec(src[:src.index('class Quiet')])
from http.server import SimpleHTTPRequestHandler
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/index.html'
out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 390, 'height': 844}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/config.js*', lambda r: r.fulfill(body='window.APP_CONFIG = {};', content_type='application/javascript'))
    pg.goto(URL); pg.wait_for_function('typeof Store !== "undefined" && Store.loaded')
    pg.evaluate('(s) => { for (const x of s) Store.put(x.id, x.kind, x.data); }', json.loads(seed))
    zahlen = '() => ({ tr: beteiligungData().tr.length, bew: bewertungStat().n, eins: einsatzData().base.length })'
    print('Startwert:', pg.evaluate("() => Store.data('setting:statab')"))
    pg.evaluate("() => Store.put('setting:statab', 'setting', { from: '', dev: '' })")
    alt = pg.evaluate(zahlen); assert alt == {'tr': 1, 'bew': 1, 'eins': 1}, alt
    pg.evaluate("(d) => Store.put('setting:statab', 'setting', { from: d, dev: d })", day(0))
    neu = pg.evaluate(zahlen); assert neu == {'tr': 0, 'bew': 0, 'eins': 0}, neu
    pg.evaluate("() => Store.put('devp:player:t1', 'devp', { player: 'player:t1', lv: { sp: 6 }, since: {}, start: '2026-08-01', hist: [{ date: '2026-08-02', a: 'sp', from: 4, to: 5 }] })")
    t = pg.evaluate("() => devTimeline('player:t1')"); assert {x['lv']['sp'] for x in t} == {6}, t
    # Level bearbeiten schreibt die Änderung mit
    pg.evaluate("() => { UI.dev = { i: players().findIndex(p => p.id === 'player:t1'), one: true, draft: { lv: { sp: 7 } } }; A.devBaseSave(); }")
    h = pg.evaluate("() => devP('player:t1').hist"); assert any(x.get('a') == 'sp' and x['from'] == 6 and x['to'] == 7 for x in h), h
    # Verlauf: ein Satz an Ort und Stelle, solange Älteres ausgeblendet ist
    assert 'Alles davor ist noch gespeichert' in pg.evaluate("() => devChart('player:t1')"), 'Hinweis am Verlauf fehlt'
    pg.evaluate("() => Store.put('setting:statab', 'setting', { from: '', dev: '' })")
    assert 'gespeichert' not in pg.evaluate("() => devChart('player:t1')"), 'Hinweis ohne Neustart'
    pg.evaluate("(d) => Store.put('setting:statab', 'setting', { from: d, dev: d })", day(0))
    for n, r in [('einstellungen', 'mehr/einstellungen'), ('beteiligung', 'kader/beteiligung'), ('einsatz', 'kader/einsatz'), ('kabine', 'heute'), ('spiele', 'saison/spiele'), ('ziele', 'mehr/ziele')]:
        pg.evaluate('(r) => { location.hash = "#/" + r; }', r); pg.wait_for_timeout(300)
        if out:
            if n == 'einstellungen': pg.locator('[data-a=statAb]').first.scroll_into_view_if_needed()
            pg.screenshot(path=str(out / f'{n}.png'))
    pg.evaluate("() => devPlayerView('player:t2', 'einsatz')"); pg.wait_for_timeout(300)
    assert not errs, errs
    b.close()
srv.shutdown(); print('OK')
