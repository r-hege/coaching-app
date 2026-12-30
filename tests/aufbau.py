"""Test zum Platzplan (module/aufbau.js): Anordnung, Umbau, Zeitabschnitte, Schieben, Bestätigen, Rückseite des Trainingszettels. Nur erfundene Daten.
Aufruf: python3 tests/aufbau.py [Ordner für Bilder] [--dunkel] [--breit] [--kontrast]"""
import base64
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
extra = json.loads(seed) + [dict(id=i, kind='exercise', data=d) for i, d in [
    ('exercise:p1', dict(name='Rondo 5 gegen 2', setup='Quadrat 10 x 10 m je Gruppe', tphases=['akt'], phases=['EBB'])),
    ('exercise:p2', dict(name='Passform mit Abschluss', setup='Feld 25 x 20 m, Tor mit Torwart', material='1 großes Tor, 10 Bälle, 6 Hütchen', tphases=['uebung'])),
    ('exercise:p3', dict(name='6 gegen 6 auf vier Minitore', setup='Feld 40 x 30 m', material='4 Minitore, 8 Bälle, 8 Leibchen', tphases=['spiel'])),
    ('exercise:p4', dict(name='Abschlussspiel', setup='Größtmögliches Feld, zwei Tore mit Torwart', tphases=['abschluss'])),
    ('exercise:p5', dict(name='Riesenfeld', setup='Feld 90 x 60 m', tphases=['spiel'])), ('exercise:p6', dict(name='Ohne alles')),
    ('exercise:p7', dict(name='Durchgänge', setup='Zwei Teams, 4 x 4 Minuten', tphases=['spiel']))]]
seed2 = json.dumps(extra)
# Prüft einen fertigen Plan: nichts überschneidet sich, nichts liegt außerhalb der Fläche, die zu der Zeit da ist
PRUEF = r'''(Q, r) => { const o = [], t = r.teile.filter(x => !x.offen), F = { ganz: [[0, 1]], ho: [[0, .5]], hu: [[.5, 1]], hh: [[0, .5], [.5, 1]], do: [[0, 1/3]], dm: [[1/3, 2/3]], du: [[2/3, 1]], zo: [[0, 2/3]], zu: [[1/3, 1]] };
  for (const a of t) { if (![a.x, a.y, a.w, a.h].every(Number.isInteger)) o.push(a.k + ' nicht auf ganzen Metern'); if (a.x < 0 || a.y < 0 || a.x + a.w > Q.W || a.y + a.h > Q.L) o.push(a.k + ' außerhalb'); if (a.s > a.t0) o.push(a.k + ' steht zu spät');
    for (const z of Q.ab) if (z.s < a.t1 && z.e > a.s && !F[z.z].some(([p, q]) => a.y >= Math.round(p * Q.L) && a.y + a.h <= Math.round(q * Q.L))) o.push(`${a.k} liegt ab ${z.s} nicht in ${z.z}`);
    if (a.w * a.h < a.l * a.b * a.nf) o.push(a.k + ' zu klein'); for (const b of t) if (a.k < b.k && a.s < b.t1 && b.s < a.t1 && a.x < b.x + b.w + 3 && b.x < a.x + a.w + 3 && a.y < b.y + b.h + 3 && b.y < a.y + a.h + 3) o.push(`${a.k} und ${b.k} zu nah`); }
  return o; }'''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium')); step = ['Start']
    ctx = b.new_context(viewport=dict(width=1440, height=900) if BREIT else dict(width=390, height=844), has_touch=not BREIT, is_mobile=not BREIT, device_scale_factor=1 if BREIT else 2, service_workers='block', color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE')
    ctx.route('**/*', local_only); ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(seed2)}); }}")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if m.type == 'error' and 'Failed to load' not in m.text else None); pg.on('dialog', lambda d: d.accept())
    pg.clock.install(time=datetime(2027, 3, 15, 9, 0)); pg.goto(URL); pg.clock.run_for(1500); pg.evaluate(MEHR)
    if pg.evaluate('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
    def S(n): step[0] = n
    def ok(c, m): (None if c else errors.append(f'{step[0]}: {m}'))
    def ruhe(): pg.clock.run_for(450); pg.wait_for_timeout(70); pg.clock.run_for(100)
    def click(sel, n=0):
        try: pg.locator(sel).nth(n).click(timeout=4000); ruhe()
        except Exception: errors.append(f'{step[0]}: Klick auf {sel} ging nicht'); OUT and pg.screenshot(path=f'{OUT}/fehler-{len(errors)}.png')
    J = lambda s: pg.evaluate(s)
    def zu(): J("(async () => { UI.tdayReturn = null; await Sheet.close(); await Modal.close(); })()"); ruhe()
    def bild(n):
        pg.clock.run_for(400); pg.wait_for_timeout(250 if OUT else 0); w = J('document.documentElement.scrollWidth - innerWidth'); ok(w <= 1, f'{n} ragt {w}px über den Rand')
        ok(not J("[...document.querySelectorAll('#sheet .sheet-body')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length"), f'{n}: Fenster lässt sich seitlich schieben')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({n})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT: pg.screenshot(path=f'{OUT}/{n}.png')
    def rollen(y): pg.evaluate("y => { document.querySelector('#sheet .sheet-body').scrollTop = y }", y); ruhe()
    zu()

    # ── Der Anordnungs-Algorithmus für sich ──
    S('Rechnen'); LOES = "Q => { const r = ppLoesen(Q), p = (" + PRUEF + ")(Q, r); return { p, off: r.teile.filter(t => t.offen).map(t => t.k), um: r.teile.filter(t => t.s > 0).map(t => t.k), t: r.teile } }"
    teil = lambda k, t0, t1, l, b, **x: dict(dict(k=k, t0=t0, t1=t1, l=l, b=b, nf=1, je=0, sp=16, g=0, m=0, flex=0, pin=None), **x)
    def lo(ab, teile, **x):
        r = pg.evaluate(LOES, dict(dict(W=64, L=100, dur=90, mob=2, ab=[dict(z=z, s=s, e=e) for z, s, e in ab], teile=teile), **x)); ok(not r['p'], f"{r['p']}"); return r
    G, H = [('ganz', 0, 90)], [('ho', 0, 90)]; VIER = [teil('akt', 0, 15, 10, 10, nf=2), teil('ueb', 15, 35, 25, 20, g=1), teil('spiel', 35, 65, 40, 30, m=4), teil('abs', 65, 90, 60, 40, g=2)]
    r = lo(G, VIER[:3]); ok(not r['off'] and not r['um'], f'drei Teile passen nebeneinander: {r}'); u = r['t'][1]; ok(u['tor']['fix'] == 1 and u['tor']['mob'] == 0, 'festes Tor nicht genutzt')
    r = lo(H, VIER); ok(not r['off'] and r['um'] == ['abs'], f"Wunsch des Trainers: nur der Abschluss wird umgebaut, nicht {r['um']} {r['off']}"); ok(r['t'][3]['s'] in (35, 65), r['t'][3]['s'])
    r = lo(H, [teil('gross', 0, 30, 90, 60)]); ok(r['off'] == ['gross'], 'zu groß nicht gemeldet'); x = J("ppTipp({ W: 64, L: 100, dur: 90, mob: 2, um: 0, of: 1, ab: [{ z: 'ho', s: 0, e: 90 }], teile: [{ k: 'a', t0: 0, t1: 30, l: 90, b: 60, nf: 1, je: 0, sp: 16, g: 0, flex: 0 }] }, 'a', 'offen')"); ok(x and x['l'] <= 64 and x['b'] <= 50, f'Verkleinerung {x}')
    r = lo([('ganz', 0, 30), ('hu', 30, 90)], VIER); ok(not r['off'], f"⅓ ganz, dann Hälfte: {r['off']}"); ok(all(t['y'] >= 50 for t in r['t'] if t['t1'] > 30), 'nach 30 Minuten noch in der abgegebenen Hälfte')
    r = lo([('ho', 0, 60), ('ganz', 60, 90)], [teil('a', 0, 60, 50, 60), teil('b', 60, 90, 90, 60)]); ok(r['um'] == ['b'] and not r['off'], f'Platz wird größer: {r}')
    r = lo([('hh', 0, 90)], [teil('a', 0, 30, 60, 40), teil('b', 30, 90, 45, 60)]); ok(not r['off'], 'zwei Hälften'); r = lo([('hh', 0, 90)], [teil('a', 0, 30, 70, 60)]); ok(r['off'] == ['a'], 'Feld geht über die Mittellinie, obwohl es zwei Hälften sind')
    r = lo(G, [teil('a', 0, 40, 60, 60), teil('b', 0, 40, 30, 60), teil('c', 40, 90, 80, 60)]); ok(not r['off'] and r['um'] == ['c'], f'gleichzeitig: {r}')
    r = lo(G, [teil('a', 0, 20, 30, 20, pin=dict(x=5, y=60, rot=0, cols=1)), teil('b', 20, 60, 40, 30)]); ok((r['t'][0]['x'], r['t'][0]['y']) == (5, 60) and not r['um'], 'von Hand gesetztes Feld verschoben')
    r = lo(G, []); ok(r['t'] == [], 'leer')
    ZUF = "Q => { const t = performance.now(), r = ppLoesen(Q); return { p: (" + PRUEF + ")(Q, r), ms: performance.now() - t, gleich: JSON.stringify(ppLoesen(JSON.parse(JSON.stringify(Q)))) === JSON.stringify(r), off: r.teile.filter(x => x.offen).length, frueh: r.teile.every(x => x.offen || x.s === 0 || x.s <= x.t0) } }"
    lang = []
    for i in range(120):
        n = random.randint(1, 6); t = 0; T2 = []
        for j in range(n): m = random.choice([10, 15, 20, 25]); T2.append(teil(f't{j}', t, t + m, random.randint(8, 60), random.randint(8, 45), nf=random.choice([1, 1, 1, 2, 3]), g=random.choice([0, 0, 1, 2]), m=random.choice([0, 2, 4]), flex=random.choice([0, 0, 1]))); t += m
        s1 = random.choice([15, 30, 45]); ab = random.choice([[('ganz', 0, 200)], [('ho', 0, 200)], [('ganz', 0, s1), ('hu', s1, 200)], [('zo', 0, s1), ('du', s1, 200)], [('hh', 0, 200)], [('do', 0, s1), ('ganz', s1, 200)]])
        q = pg.evaluate(ZUF, dict(W=random.choice([64, 68, 55]), L=random.choice([100, 105, 90]), dur=t, mob=2, ab=[dict(z=z, s=a, e=e) for z, a, e in ab], teile=T2)); ok(not q['p'] and q['gleich'] and q['frueh'], f'Zufall {i}: {q}'); lang.append(q['ms'])
    ok(max(lang) < 1500, f'zu langsam: {max(lang):.0f} ms'); print(f'Zufallsfälle: im Mittel {sum(lang) / len(lang):.0f} ms, höchstens {max(lang):.0f} ms')

    # ── Maße aus den Übungen ──
    S('Maße'); M = lambda i, bk, n=16: J(f"ppMasse(Store.get('{i}'), '{bk}', {n})")
    m = M('exercise:p1', 'akt'); ok((m['l'], m['b'], m['je'], m['nf'], m['q']) == (10, 10, 7, 2, 'text'), m); m = M('exercise:p2', 'uebung'); ok((m['l'], m['b'], m['nf'], m['g'], m['ba']) == (25, 20, 1, 1, 10), m); m = M('exercise:p3', 'spiel'); ok((m['l'], m['b'], m['m'], m['g'], m['nf']) == (40, 30, 4, 0, 1), m)
    m = M('exercise:p4', 'abschluss'); ok(m['flex'] and m['g'] == 2 and 2200 < m['l'] * m['b'] < 2600, m); m = M('exercise:p7', 'spiel'); ok(m['q'] == 'vorschlag' and m['l'] > 20, f'Minuten als Meter gelesen: {m}'); ok(M('exercise:p6', 'uebung')['q'] == 'vorschlag', 'ohne Text')
    T = lambda n, s, f: J(f"(() => {{ const m = ppMasse({json.dumps(dict(name=n, setup=s))}, 'uebung', 16); return [{f}] }})()")
    for n, s, w in [('Turnier', '4 Felder à 10x10', [10, 10, 4]), ('Rondo', 'Drei Quadrate 10 mal 10 Meter', [10, 10, 3]), ('7 gegen 7', 'halbes Großfeld', [50, 50, 1]), ('Spiel', 'von 16er zu 16er', [67, 40, 1]), ('Spiel', 'Feld in Größe 16er', [17, 40, 1]), ('Passen', 'Feld 30 m lang und 20 m breit', [30, 20, 1]), ('Staffel', 'Hütchen in 15 m Abstand, 4 Teams', [18, 12, 1]), ('Rondo 4 gegen 2', '', [10, 10, 3])]:
        x = T(n, s, 'm.l, m.b, m.nf'); ok(x == w, f'{n} / {s}: {x} statt {w}')
    ok(T('Torabschluss', '', 'm.g') == [1], 'Torabschluss ohne Tor')
    s = J("GF.map(g => { const e = { gf: g.k, name: g.n, setup: g.setup, material: g.mat }, m = ppMasse(e, g.t, 16); return [g.k, m.l, m.b, m.nf, m.g, m.m, m.q] })"); ok(all(5 <= x[1] <= 100 and 5 <= x[2] <= 64 for x in s), f'Grundformen: {s}'); ok(all(x[6] == 'text' for x in s if not x[0].startswith('frei')), [x[0] for x in s if x[6] != 'text'])
    # ── Im Training: Zeile, Übersicht, Platz angeben ──
    S('Training'); w = J('D.week(D.today()).key'); IT = lambda *x: json.dumps([dict(k=k, items=[dict(id=i, min=m)]) for k, i, m in x]); dd = lambda d=2: J(f"weekData('{w}').days[{d}]"); P = lambda d=2: J(f"ppPlan('{w}', {d}, weekData('{w}').days[{d}])")
    pr = lambda d=2: pg.evaluate("P => (" + PRUEF + ")(P, P)", P(d))
    J(f"setDay('{w}', 2, {{ blocks: {IT(('akt', 'exercise:p1', 15), ('uebung', 'exercise:p2', 20), ('spiel', 'exercise:p3', 30), ('abschluss', 'exercise:p4', 25))} }})"); J(f"dayPopup('{w}', 2)"); ruhe(); ok(pg.locator('.ppz').count() == 1, 'Zeile fehlt'); ok('Ganzer Platz' in pg.inner_text('.ppz'), 'Platz fehlt'); rollen(700); bild('1-training')
    click('.ppz'); ok(pg.inner_text('#sheet h2') == 'Platzplan' and pg.locator('#pp-svg .ppb').count() >= 3, 'Übersicht'); ok(not pr(), pr()); ok(len(P()['teile']) == 4, 'Teile'); bild('2-ganz')
    click('[data-a=ppAbAuf]'); click('[data-a=ppArt]', 1); ok(J("Store.data('setting:platz').wt[2][0].z") == 'ho' and 'ab' not in (dd().get('feld') or {}), 'beim ersten Mal nicht gemerkt'); ok(not pr() and [t['bk'] for t in P()['teile'] if t.get('s')] == ['abschluss'], f"Hälfte: {[(t['bk'], t.get('s'), t.get('offen')) for t in P()['teile']]}"); bild('3-haelfte'); ok('aufbauen' in pg.inner_text('.ppu'), 'Umbauplan fehlt')
    ok(J(f"ppPlan('{w}', 5, {{ blocks: {IT(('akt', 'exercise:p1', 15))} }}).ab[0].z") == 'ganz', 'anderer Wochentag mitgeändert'); click('[data-a=ppDrittel]'); ok(dd()['feld']['ab'] == [dict(z='ganz', m=30), dict(z='ho', m=0)], dd()['feld']); ok(not pr(), pr()); bild('4-drittel'); click('[data-a=ppMin]', 1); ok(dd()['feld']['ab'][0]['m'] == 35, 'Zeit'); click('[data-a=ppAbWeg]', 1); click('[data-a=ppArt]', 1); ok('ab' not in dd()['feld'], 'wie üblich bleibt gespeichert')
    # ── Schieben, drehen, Überschneidung ──
    S('Schieben'); click('[data-a=ppArt]', 0); click('[data-a=ppAbAuf]'); vor = {t['k']: (t['x'], t['y']) for t in P()['teile'] if not t.get('offen')}
    def zieh(k, dx, dy, los=True):
        x = J(f"(() => {{ const g = document.querySelector('#pp-svg [data-ab=\"{k}\"]'), r = g.getBoundingClientRect(), m = g.ownerSVGElement.getScreenCTM().a; return [r.x + r.width / 2, r.y + r.height / 2, m] }})()"); pg.mouse.move(x[0], x[1]); pg.mouse.down(); pg.mouse.move(x[0] + dx * x[2] / 2, x[1] + dy * x[2] / 2); pg.mouse.move(x[0] + dx * x[2], x[1] + dy * x[2])
        if los: pg.mouse.up(); ruhe()
    J("document.querySelector('#pp-svg').scrollIntoView({ block: 'center' })"); ka, ks, ku = 'akt:exercise:p1', 'spiel:exercise:p3', 'uebung:exercise:p2'; a, z = [next(t for t in P()['teile'] if t['k'] == k) for k in (ka, ks)]
    zieh(ka, z['x'] - a['x'], z['y'] - a['y'], False); ok(pg.locator('#pp-svg .ppb.bad').count() == 2, 'Überschneidung beim Schieben nicht sichtbar'); pg.mouse.up(); ruhe(); ok('überschneiden' in pg.inner_text('#sheet'), 'Meldung fehlt'); n = {t['k']: (t['x'], t['y']) for t in P()['teile']}; ok(n[ka] == (z['x'], z['y']), f'nicht auf 1 m eingerastet: {n[ka]}'); ok(all(n[k] == v for k, v in vor.items() if k != ka), 'andere Felder sind gesprungen'); bild('5-ueberschneidung')
    click('[data-a=ppUm]'); ok(next(t for t in P()['teile'] if t['k'] == ks)['s'] == 15, 'nicht als Umbau eingeplant'); click('[data-a=ppNeu]'); ok('pos' not in dd()['feld'] and not pr(), 'neu anordnen')
    click(f'.ppli .li[data-k="{ku}"]'); click('[data-a=ppMass][data-f=l][data-d="1"]'); ok(next(t for t in P()['teile'] if t['k'] == ku)['l'] == 26, 'Maß'); J("document.querySelector('.ppe').scrollIntoView({ block: 'center' })"); bild('6-masse'); r0 = next(t for t in P()['teile'] if t['k'] == ku); click('[data-a=ppDreh]'); r1 = next(t for t in P()['teile'] if t['k'] == ku); ok((r1['w'], r1['h']) == (r0['h'], r0['w']), 'Drehen')
    click('[data-a=ppImmer]'); ok(J("Store.data('exercise:p2').mass") == dict(l=26, b=20, je=0) and J("Store.data('exercise:p2').setup"), 'für die Übung gemerkt'); click('[data-a=ppNeu]'); click('[data-a=ppStdMass]'); click('[data-a=ppStdMass]'); ok(not J("Store.data('exercise:p2').mass") and next(t for t in P()['teile'] if t['k'] == ku)['l'] == 25, 'zurück auf Vorschlag')
    # Finger: ein nicht gewähltes Feld bleibt beim Wischen liegen, das gewählte geht mit
    if not BREIT:
        S('Finger'); cdp = ctx.new_cdp_session(pg)
        def wisch(k, dx, dy):
            J("document.querySelector('#pp-svg').scrollIntoView({ block: 'center' })"); x = J(f"(() => {{ const g = document.querySelector('#pp-svg [data-ab=\"{k}\"] circle:last-of-type'), r = g.getBoundingClientRect(), m = g.ownerSVGElement.getScreenCTM().a; return [r.x + r.width / 2, r.y + r.height / 2, m] }})()"); pt = lambda q: [dict(x=x[0] + dx * x[2] * q, y=x[1] + dy * x[2] * q)]
            cdp.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=pt(0))); [cdp.send('Input.dispatchTouchEvent', dict(type='touchMove', touchPoints=pt(q))) for q in (.2, .4, .7, 1)]; cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[])); ruhe()
        J("UI.pp.sel = ''; ppSheet(UI.pp.key, UI.pp.d)"); ruhe(); po = lambda k: next((t['x'], t['y']) for t in P()['teile'] if t['k'] == k); v = po(ka); wisch(ka, 0, 8 if v[1] < 50 else -8); ok(po(ka) == v, 'beim Scrollen verrutscht'); pg.locator(f'#pp-svg [data-ab="{ka}"]').tap(); ruhe(); ok(J('UI.pp.sel') == ka, 'antippen wählt nicht'); dy = 6 if v[1] < 50 else -6; wisch(ka, 0, dy); ok(po(ka) == (v[0], v[1] + dy), f'mit dem Finger nicht verschoben: {v} {po(ka)}'); click('[data-a=ppNeu]')
    # ── Passt nie ──
    S('Zu groß'); J(f"setDay('{w}', 4, {{ blocks: {IT(('spiel', 'exercise:p5', 40), ('abschluss', 'exercise:p4', 40))}, feld: {{ ab: [{{ z: 'do', m: 0 }}] }} }})"); J(f"ppSheet('{w}', 4)"); ruhe(); ok('nicht auf den Platz' in pg.inner_text('.ppst'), 'nicht gemeldet'); click('[data-a=ppHalt]'); ok('fest' not in dd(4)['feld'], 'Kaputter Aufbau festgehalten'); bild('7-zu-gross'); click('[data-a=ppTippJa]'); click('[data-a=ppTippJa]'); ok(not [t for t in P(4)['teile'] if t.get('offen')] and not pr(4), 'Verkleinerung hilft nicht')
    # ── Bestätigen friert ein ──
    S('Bestätigen'); zu(); J("Store.put('setting:spieler', 'setting', { on: true })"); ok(J('spOn()'), 'Spieler-Seite im Test nicht an'); J(f"dayPopup('{w}', 2)"); ruhe(); click('#sheet [data-a=tdayConf]'); ok(pg.locator('.ppok').count() == 1, 'Übersicht kommt nicht'); bild('8-bestaetigt'); f = dd()['feld']['fest']; ok(f['d'] == J(f"D.add(D.fromKey('{w}'), 1)") and len(f['p']['teile']) == 4, 'nicht eingefroren')
    vor = json.dumps(P()['teile'], sort_keys=True); J("Store.patch('exercise:p2', 'exercise', { mass: { l: 45, b: 30, je: 0 } })"); J("Store.put('setting:platz', 'setting', { l: 90, b: 55, wt: { 2: [{ z: 'du', m: 0 }] } })"); ok(json.dumps(P()['teile'], sort_keys=True) == vor and P()['alt'], 'bestätigter Aufbau hat sich verändert'); ok(J(f"spConfState(weekData('{w}').days[2], D.add(D.fromKey('{w}'), 1))") == 'ok', 'Bestätigung verloren'); ok(not J("/feld|fest|\"pos\"/.test(JSON.stringify(spTermine(D.today(), D.add(D.today(), 7))))"), 'Aufbau landet auf der Spieler-Seite')
    zieh(ku, 5, 5); ok(json.dumps(P()['teile'], sort_keys=True) == vor, 'eingefroren und doch verschoben'); J(f"(() => {{ const b = blocksCopy('{w}', 2); b[1].items[0].min = 25; saveBlocks('{w}', 2, b) }})()"); ok(P()['alt'] and json.dumps(P()['teile'], sort_keys=True) == vor, 'Änderung nicht gemeldet'); J(f"ppSheet('{w}', 2)"); ruhe(); ok(pg.locator('[data-a=ppNeuFest]').count() == 1, 'Hinweis fehlt'); click('[data-a=ppNeuFest]'); ok(not P()['alt'] and P()['L'] == 90, 'neu rechnen'); click('[data-a=ppLos]'); ok('fest' not in dd()['feld'], 'Ändern'); J("Store.put('setting:platz', 'setting', { oben: 'Kabinen' })"); J("Store.patch('exercise:p2', 'exercise', { mass: null })"); J(f"ppFeld('{w}', 2, {{ mass: null, pos: null }})")
    # ── Zettel ──
    S('Zettel'); J(f"ppFeld('{w}', 2, {{ ab: [{{ z: 'hu', m: 0 }}] }})"); J(f"ppSheet('{w}', 2)"); ruhe(); click('[data-a=ppZettel]'); ok(pg.locator('#pa-v canvas').count() >= 2, 'Vorschau fehlt'); t = J("paBauen().bl.flatMap(b => b.o).filter(o => o.k === 't').map(o => o.s).join(' | ')"); ok(all(x in t for x in ('Mitnehmen', 'Aufbauen', 'Umbau', 'Hütchen gelb', '25 × 20 m', 'Schritt', 'Kabinen', 'Erste Ecke')), t); y = J("Math.max(...paBauen().bl.flatMap(b => b.o).filter(o => o.k === 't').map(o => o.y))"); ok(y <= 830, f'läuft unten raus: {y}'); pdf = J("(async () => { const { bl, t } = paBauen(), a = new Uint8Array(await paPdf(bl, t).arrayBuffer()); let s = ''; a.forEach(x => s += String.fromCharCode(x)); return btoa(s) })()"); ok(len(pdf) > 3000, 'PDF leer')
    if OUT: Path(f'{OUT}/zettel.pdf').write_bytes(base64.b64decode(pdf))
    bild('9-zettel'); zu(); weg = lambda h: (pg.evaluate("h => { location.hash = h }", h), ruhe()); weg('#/mehr/papiere'); ok(pg.locator('[data-k=aufbau]').count() == 1, 'fehlt unter Papiere')
    # ── Übung, Einstellungen, Co-Trainer ──
    S('Übung'); J("A.exOpen({ dataset: { id: 'exercise:p3' } })"); ruhe(); ok('40 × 30 m' in pg.inner_text('.ppue'), 'Maße in der Übung'); click('.ppue'); pg.fill('#f_l', '44'); click('#sheet [data-a=formSave]'); ok(J("Store.data('exercise:p3').mass.l") == 44, 'Maß an der Übung')
    J(f"ppSheet('{w}', 2)"); ruhe(); click('[data-a=ppSet]'); pg.fill('#f_schritt', '18'); click('#sheet [data-a=formSave]'); ok(J("ppSchr(33)") == 36 and pg.inner_text('#sheet h2') == 'Platzplan', 'Schritte'); zu()
    J("ROLE = 'viewer'"); v = J("JSON.stringify(Store.data('setting:platz'))"); J(f"ppSheet('{w}', 2)"); ruhe(); ok(pg.locator('[data-a=ppSet], [data-a=ppStd]').count() == 0, 'Co-Trainer sieht Einstellungen'); click('[data-a=ppAbAuf]'); click('[data-a=ppArt]', 0); ok(dd()['feld']['ab'][0]['z'] == 'ganz' and J("JSON.stringify(Store.data('setting:platz'))") == v, 'Co-Trainer kann den Tag nicht ändern'); J("ROLE = 'owner'"); zu()
    # ── Alte Trainings ohne alles, zwei Gruppen gleichzeitig ──
    S('Alt'); J(f"setDay('{w}', 5, {{ exercises: ['exercise:p1', 'exercise:p6'] }})"); J(f"dayPopup('{w}', 5)"); ruhe(); ok(pg.locator('.ppz').count() == 1 and not pr(5), 'altes Training'); click('.ppz'); click('.ppg'); q = P(5)['teile']; ok(q[0]['t0'] == q[1]['t0'] and q[0]['sp'] == 8 and not pr(5), f'gleichzeitig: {q}'); zu(); J(f"setDay('{w}', 5, {{ exercises: [], blocks: [] }})"); J(f"dayPopup('{w}', 5)"); ruhe(); ok(pg.locator('.ppz').count() == 0, 'leeres Training'); zu()
    b.close()
if schwach: print('Schwacher Kontrast:', *[f'  {k} → {v}' for k, v in list(schwach.items())[:40]], sep='\n')
print('\n'.join(dict.fromkeys(errors)) or 'OK – Platzplan'); sys.exit(bool(errors))
