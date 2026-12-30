"""Test zu „Ich habe noch 5 Minuten“ (module/fuenf.js). Nur erfundene Daten.
Prüft: jede Aufgabe erreichbar, Grund passt zu den Daten, jeder Sprung landet, nichts aus „Zu erledigen“, Fertig/Etwas anderes, Co-Trainer, leere App.
Aufruf: python3 tests/fuenf.py [Ordner für Bilder] [--dunkel] [--kontrast]"""
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
base = json.loads(seed); W = lambda n: wk(T + timedelta(days=n))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium')); step = ['Start']
    def neu(daten, now=NOW):
        ctx = b.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True, device_scale_factor=2, service_workers='block', color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE')
        ctx.route('**/*', local_only); ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(json.dumps(daten))}); }}")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if (m.type == 'error' and 'Failed to load' not in m.text) or m.text.startswith('fuenf') else None)
        pg.clock.install(time=now); pg.goto(URL); pg.clock.run_for(1500); return pg
    pg = neu(base)
    if pg.evaluate('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
    def ok(c, m): (None if c else errors.append(f'{step[0]}: {m}'))
    def ruhe(): pg.clock.run_for(450); pg.wait_for_timeout(60); pg.clock.run_for(150)
    J = lambda s: pg.evaluate(s)
    def zu(): J("(async () => { await Sheet.close(); await Modal.close(); })()"); ruhe()
    def click(s):
        try: pg.locator(s).first.click(timeout=4000); ruhe()
        except Exception: errors.append(f'{step[0]}: Klick auf {s} ging nicht')
    def bild(n):
        ok(J('document.documentElement.scrollWidth - innerWidth') <= 1, f'{n} ragt über den Rand'); ok(not J("[...document.querySelectorAll('#sheet .sheet-body')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length"), f'{n} lässt sich seitlich schieben')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({n})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT: pg.wait_for_timeout(300); pg.screenshot(path=f'{OUT}/{n}.png')
    zu()

    # ── Grund aus den Testdaten nachgerechnet, ohne die Rechnung der App zu benutzen ──
    step[0] = 'Gründe'; D_ = {x['id']: x['data'] for x in base}; bau = lambda k: J(f"(() => {{ const x = f5Bau(f5Lage(), F5.find(f => f.k === '{k}')); return x && {{ k: x.k, g: x.g, t: x.t, z: x.z }} }})()")
    l5 = [D_[f'game:p{i}'] for i in range(1, 6)]; ga = sum(g['goals']['a']['UBV'] for g in l5); f = sum(g['goals']['f']['EBB'] for g in l5)
    ok(f'letzten 5 Spielen {ga} Gegentore nach eigenem Ballverlust' in bau('ga-prinzip')['g'], f"Gegentore {ga}: {bau('ga-prinzip')}"); ok(f'{f} von {f} eingeordneten Toren' in bau('gf-schoen')['g'], 'Tore')
    ok(all(n in bau('geburtstag')['g'] for n in [x['data']['short'] for x in base if x['kind'] == 'player' and x['data']['bmonth'] == 3][:4]) and 'März' in bau('geburtstag')['g'], 'Geburtstag')
    ok('heute gegen SV Muster' in bau('gegner-karte')['g'], 'Gegner-Karte'); ok(bau('ansprache') is None, 'Ansprache nach dem Anpfiff'); ok('Gegenpressing' in bau('thema-war')['g'], 'Thema letzte Woche')

    # ── Jede Aufgabe: Lage herstellen, Grund prüfen, ohne die Lage kein Vorschlag, Sprung landet ──
    pj = lambda i, k, d: f"Store.put('{i}', '{k}', {json.dumps(d)});"; P1 = lambda part, i='game:p1': f"Store.patch('{i}', 'game', {json.dumps(part)});"
    tag = lambda n, d: f"setDay('{W(n)}', {(T + timedelta(days=n)).isoweekday()}, {json.dumps(d)});"; ALLE = [pid(i) for i in range(26)]
    ex = dict(name='Probeform', phases=['EBB'], tphases=['spiel']); letzte = sorted((D for D in ((T - timedelta(days=i)) for i in range(2, 60)) if D.isoweekday() in (2, 4, 5)), reverse=True)
    prinz = pj('setting:prinzipien', 'setting', dict(EBB=[['Mutig andribbeln', '', 'Trau dich']])); VEO = 'https://example.org/v'
    LAGE = {  # Aufgabe: (Vorbereitung, muss im Grund stehen, Gegenprobe: danach darf sie nicht mehr kommen)
        'ga-video': (P1(dict(video=dict(url=VEO), goals=dict(f={}, a=dict(UBV=5)))), 'nach eigenem Ballverlust', P1(dict(video={}))), 'ga-prinzip': ('', 'Gegentore', "Store.all('game').forEach(g => g.goals && Store.patch(g.id, 'game', { goals: null }));"), 'ga-uebung': ('', 'Übung genau dazu', "Store.patch('exercise:t1', 'exercise', { phases: ['STD'] });"),
        'gf-schoen': ('', 'aus eigenem Ballbesitz', "Store.all('game').forEach(g => g.goals && Store.patch(g.id, 'game', { goals: null }));"), 'zunull': (P1(dict(result='3:0')), 'zu null', P1(dict(result='3:1'))), 'trotzdem': (P1(dict(result='0:2')), '0:2', P1(dict(result='2:2'))),
        'reflexion': ('', 'keinen kurzen Rückblick', "Store.all('game').forEach(g => Store.patch(g.id, 'game', { refl: { auf: 3 } }));"), 'fokus': ('', 'euer Schwerpunkt war', P1(dict(fokus='ja'))), 'lob': ('', 'noch frisch', P1(dict(lob={pid(3): 'Stark'}))), 'ansprache': (P1(dict(kickoff='14:00'), 'game:live'), 'heute gegen SV Muster', "Store.remove('game:live'); Store.remove('game:next');"),
        'testfrage': ('', 'in 8 Tagen das Testspiel gegen FC Fiktiv', P1(dict(frage='x'), 'game:next')), 'startelf': (''.join(P1(dict(start11=ALLE[:11]), f'game:p{i}') for i in (1, 2, 3)), '11 Spieler', P1(dict(start11=ALLE[11:22]))),
        'gegner-karte': (P1(dict(scout=dict(str='x')), 'game:live') + "for (const c of Store.all('club')) Store.patch(c.id, 'club', { teams: Object.fromEntries(Object.keys(c.teams || {}).map(j => [j, { ...c.teams[j], scout: { str: 'x' } }])) });", 'noch nichts steht', P1(dict(scout=dict(str='Ecken')), 'game:next')), 'gegner-video': ('', 'kein Gegner-Video', P1(dict(video=dict(opp=VEO)), 'game:next')), 'wiedersehen': ('', 'wieder gegen SV Muster', "Store.remove('game:live');"),
        'video-szene': (P1(dict(video=dict(url=VEO))), 'keine Szene markiert', P1(dict(video=dict(url=VEO, scenes=[dict(id='a', title='x')])))), 'video-zeigen': (P1(dict(video=dict(url=VEO, scenes=[dict(id='a', title='x'), dict(id='b', title='y')]))), '2 Szenen', P1(dict(video=dict(url=VEO, done=True, scenes=[dict(id='a', title='x')])))),
        'beob': ("Store.put('devr:x:acc', 'devr', { k: 'acc', date: '%s', u: [], d: [], ids: players().map(p => p.id).filter(i => i !== '%s') });" % (day(-1), pid(7)) + f"Store.all('week').forEach(w => Object.entries(w.days || {{}}).forEach(([d, x]) => setDay(w.id.slice(5), +d, {{ best: [], push: [] }})));" + pj('devc:x', 'devc', dict(player=pid(7), period='2027-01', date=day(-35), t={})), 'zu Hexan 5 Wochen', "Store.put('devr:x:acc', 'devr', { k: 'acc', date: D.today(), ids: players().map(p => p.id) });"),
        'torwart': ("Store.all('week').forEach(w => Object.entries(w.days || {}).forEach(([d, x]) => setDay(w.id.slice(5), +d, { best: [], push: [] })));" + pj('devc:y', 'devc', dict(player=pid(1), period='2027-02', date=day(-28), t={})), 'zu Abo noch keine', pj('devr:x:tw', 'devr', dict(k='acc', date=day(0), ids=[pid(0), pid(1)]))),
        'gespraech': ("players().forEach((p, i) => Store.put('talk:' + i, 'talk', { player: p.id, date: D.add(D.today(), i < 2 ? -50 - i * 7 : -3) }));", 'Belux 8 Wochen her', "players().forEach((p, i) => Store.put('talk:' + i, 'talk', { player: p.id, date: D.today() }));"),
        'plan-ablauf': (f"Store.put('idp:a', 'idp', {{ ...ipNeu('{pid(4)}'), date: '{day(-37)}', fazit: '', vor: false }});", 'Elvor in 5 Tagen', f"Store.patch('idp:a', 'idp', {{ date: '{day(-5)}' }});"), 'plan-vorschlag': (f"Store.put('idp:a', 'idp', {{ ...ipNeu('{pid(4)}'), date: '{day(-2)}', fazit: '', vor: true }});", 'Elvor noch ein Vorschlag', "Store.patch('idp:a', 'idp', { vor: false });"),
        'minuten': (''.join(P1(dict(squad=ALLE[:20], start11=ALLE[:11], mins={x: 70 if j < 11 else 0 for j, x in enumerate(ALLE[:20])}, minsLen=70), f'game:p{i}') for i in (1, 2, 3, 4)) + "window._ws = wenigSpielzeit; wenigSpielzeit = () => [];", 'in den letzten 4 Spielen', "wenigSpielzeit = _ws;"), 'geburtstag': ('', 'März', "players().forEach(p => Store.patch(p.id, 'player', { bmonth: 5 }));"),
        'gefehlt': (''.join(f"setDay('{wk(d)}', {d.isoweekday()}, {{ absent: ['{pid(9)}'] }});" for d in letzte[:3]), 'Jaruk bei den letzten 3', f"setDay('{wk(letzte[1])}', {letzte[1].isoweekday()}, {{ absent: [] }});"), 'position': (f"Store.patch('{pid(2)}', 'player', {{ posv: {{ TW: 1, LV: 1 }} }}); Store.patch('{pid(3)}', 'player', {{ posv: {{ LIV: 1 }} }});", 'eingetragen ist', "players().forEach(p => Store.patch(p.id, 'player', { posv: { TW: 1 } }));"),
        'training-gleich': (tag(2, dict(blocks=[dict(k='spiel', items=[dict(id='exercise:t1', min=20)])])) + f"setDay('{W(1)}', 7, {{ blocks: [{{ k: 'spiel', items: [{{ id: 'exercise:t1', min: 20 }}] }}] }});", 'morgen Training', f"setDay('{W(1)}', 7, {{ blocks: [], cancelled: true }});"), 'thema-war': ('', '„Gegenpressing“ letzte Woche', "Store.remove('topic:t1');"), 'thema-kommt': (tag(3, dict(topics=['topic:t2'])), '„Erster Kontakt“ nächste Woche', tag(3, dict(topics=[]))),
        'gut-gelaufen': (tag(-2, dict(att=True, rating=5)) + tag(-1, dict(rating=0)), '5 von 5', tag(-2, dict(rating=3))), 'zaeh-gelaufen': (tag(-2, dict(att=True, rating=2)) + tag(-1, dict(rating=0)), '2 von 5', tag(-2, dict(rating=3))),
        'prinzip': (prinz + f"setDay('{wk(T - timedelta(days=30))}', 4, {{ att: true, prinz: 'Mutig andribbeln' }});", '„Mutig andribbeln“ vor 4 Wochen', tag(-2, dict(prinz='Mutig andribbeln'))), 'phase-selten': ("Store.all('week').forEach(w => Store.patch(w.id, 'week', { phase: 'EBB' }));", 'Gegnerischer Ballbesitz', "['GBB', 'UBG', 'UBV', 'EBB'].forEach((p, i) => Store.patch('week:' + D.week(D.add(D.today(), -7 * i)).key, 'week', { phase: p }));"),
        'zyklus-ende': (f"Store.patch('phase:t3', 'phase', {{ end: '{day(9)}' }});", 'in 9 Tagen endet', "Store.patch('phase:t3', 'phase', { end: '2027-06-13' });"), 'zyklus-neu': ('', 'am 01.03. begonnen', "Store.patch('phase:t3', 'phase', { start: '2027-02-01' });"),
        'zu-leicht': (pj('exercise:p', 'exercise', dict(ex, stufe=[dict(date=day(-3), r='l')])), 'am 10.03. als zu leicht', pj('exercise:p', 'exercise', ex)), 'zu-schwer': (pj('exercise:p', 'exercise', dict(ex, stufe=[dict(date=day(-3), r='s')])), 'als zu schwer', pj('exercise:p', 'exercise', ex)),
        'oft': (''.join(f"setDay('{wk(d)}', {d.isoweekday()}, {{ exercises: ['exercise:t1'] }});" for d in letzte[:4]), '4-mal', f"setDay('{wk(letzte[0])}', {letzte[0].isoweekday()}, {{ exercises: [] }}); setDay('{wk(letzte[1])}', {letzte[1].isoweekday()}, {{ exercises: [] }});"), 'lange-nicht': (f"setDay('{wk(letzte[22])}', {letzte[22].isoweekday()}, {{ exercises: ['exercise:t1'] }});", 'zuletzt dran', tag(-2, dict(exercises=['exercise:t1']))),
        # Wochenplan: nur, wenn die nächste Woche nicht schon unter „Jetzt dran“ steht
        'i-veo': (P1(dict(video=dict(url=VEO))), 'Durchlaufenlassen', "Store.all('game').forEach(g => Store.patch(g.id, 'game', { video: {} }));"),
        'i-wochenplan': (''.join(tag(n, dict(blocks=[dict(k='spiel', items=[dict(id='exercise:t1', min=20)])])) for n in (3, 5, 6)), 'Ruhe', ''),
        'ohne-coaching': ('', 'keine eigenen Coaching-Punkte', "Store.all('exercise').forEach(e => Store.patch(e.id, 'exercise', { coach: 'Hin da' }));"), 'versprechen': (pj('promise:a', 'promise', dict(player=pid(5), t='Einmal Zehn spielen', on='tag', date=day(20), created=day(-1))), 'Fenno etwas versprochen', "Store.remove('promise:a');"), 'ziel': ('', 'Saisonzielen', "Store.all('goal').forEach(g => Store.remove(g.id));"),
    }
    alle = J("F5.map(f => [f.k, !!f.wann, !!f.tr, f.min])"); print(len(alle), 'Aufgaben, davon', sum(a[1] for a in alle), 'mit datenabhängigem Grund'); step[0] = 'Vorrat'
    ok(len(alle) >= 40 and sum(a[1] for a in alle) >= 25 and len({a[0] for a in alle}) == len(alle), 'Vorrat zu klein'); ok({a[0] for a in alle if a[1]} == set(LAGE) - {'i-wochenplan'}, 'Aufgabe ohne Lage im Test')
    foto = J("JSON.stringify(Store.items instanceof Map ? [...Store.items] : 0)"); ok(foto != '0', 'Datenbestand nicht lesbar')
    setz = lambda: (J("s => { localStorage.removeItem('ca_fuenf'); Store.items.clear(); for (const [k, v] of JSON.parse(s)) Store.items.set(k, v); if (typeof RD !== 'undefined') RD.leer(); go('#/heute'); render(); }") if False else pg.evaluate("s => { localStorage.removeItem('ca_fuenf'); Store.items.clear(); for (const [k, v] of JSON.parse(s)) Store.items.set(k, v); RD.leer(); go('#/heute'); render(); }", foto))
    for k, daten, tr, mn in alle:
        step[0] = k; setz(); ruhe(); vor, muss, gegen = LAGE.get(k, ('', '', '')); J(f"(() => {{ {vor} RD.leer(); }})()"); x = bau(k)
        if not x: errors.append(f'{k}: kommt nicht'); continue
        ok(x['g'].startswith('Weil ') and muss in x['g'], f"Grund passt nicht: {x['g']}"); ok(not any(s in x['g'] + x['t'] for s in ('undefined', 'NaN', '[object')), f"kaputter Text {x}")
        ok(J(f"f5Liste({mn}).some(x => x.F.k === '{k}')"), 'nicht in der Auswahl für ihre Zeit'); ok(J(f"f5Offen().has(zKey({json.dumps(x['z'])}))") is False, 'steht schon unter Zu erledigen')
        J(f"(() => {{ UI.f5 = {{ min: {mn}, i: 0, l: f5Liste({mn}).filter(x => x.F.k === '{k}') }}; f5Sheet(); }})()"); ruhe(); ok(pg.locator('#sheet .f5v h3').inner_text() == x['t'], 'anderer Text im Fenster'); click('#sheet .f5go'); pg.clock.run_for(400)
        if x['z']['a'] == 'open':
            ok(J('location.hash') in (x['z']['h'], x['z']['h'] + '/') or J('decodeURIComponent(location.hash)') == J(f"decodeURIComponent({json.dumps(x['z']['h'])})"), f"Sprung nach {J('location.hash')}"); v = pg.inner_text('#app'); ok(len(v) > 60 and 'existiert nicht mehr' not in v and 'Nicht gefunden' not in v, 'Seite gibt es nicht'); ok(J("document.querySelector('#sheet').hidden"), 'Fenster bleibt offen')
        else: ok(J("!document.querySelector('#sheet').hidden || Modal.isOpen()") and len(J("(document.querySelector('#sheet').innerText || '') + ((document.querySelector('#modal') || {}).innerText || '')")) > 20 and pg.locator('#sheet .f5v').count() == 0, 'Fenster öffnet nicht')
        zu()
        if gegen: J(f"(() => {{ {gegen} RD.leer(); }})()"); y = bau(k); ok(not y or y['k'] != x['k'], f"kommt trotz Gegenprobe: {y and y['g']}")

    # ── Bedienung ──
    step[0] = 'Bedienung'; setz(); J(f"(() => {{ {P1(dict(video=dict(url=VEO)))} render(); }})()"); ruhe(); ok(pg.locator('.f5k .f5z button').count() == 4 and pg.locator('.f5z .on').inner_text().startswith('5'), 'Auswahl'); J("document.querySelector('.f5k').scrollIntoView({ block: 'center' })"); ruhe(); bild('auswahl')
    click('.f5z [data-m="10"]'); key = lambda: pg.locator('.f5v').get_attribute('data-k'); ok(pg.locator('.f5v h3').count() == 1, 'nicht genau ein Vorschlag'); a = key(); bild('vorschlag-1'); click('[data-a=f5Next]'); c = key(); ok(a != c, 'Etwas anderes zeigt dasselbe'); bild('vorschlag-2')
    ok(J("(() => { const l = f5Liste(20).slice(0, 8).map(x => x.b); return l.every((b, i) => !i || b !== l[i - 1]) && new Set(l).size >= 4 })()"), 'zu wenig Abwechslung'); ok(J("f5Liste(2).every(x => x.min === 2)") and J("f5Liste(5).every(x => x.min <= 5)"), 'zu lange Aufgaben'); ok(J("JSON.stringify(f5Liste(10).map(x => x.k)) === JSON.stringify(f5Liste(10).map(x => x.k))"), 'zufällig')
    click('[data-a=f5Fertig]'); ok(J(f"!f5Liste(10).some(x => x.k === {json.dumps(c)}) && !!f5Lade().fertig[{json.dumps(c)}]"), 'Fertig kommt gleich wieder'); ok(pg.locator('.f5z .on').inner_text().startswith('10'), 'letzte Zeit nicht gemerkt')
    click('.f5z .on'); ok(key() not in (a, c), 'Weitergeblättertes kommt sofort wieder'); click('.f5go'); zu(); pg.evaluate("() => { location.hash = '#/heute' }"); ruhe(); ok(pg.locator('.f5a').count() == 1, 'angefangene Aufgabe fehlt'); click('.f5a button'); ok(pg.locator('.f5a').count() == 0, 'bleibt nach Fertig')
    ok(J("!JSON.stringify([...Store.items]).includes('ca_fuenf') && !Store.all('fuenf').length"), 'landet in der Datenbank')
    # Was offen ist, kommt nicht: Rückblick auf das letzte Spiel steht unter „Jetzt dran“
    step[0] = 'Gespräch nicht doppelt'; setz(); J("players().forEach((p, i) => Store.put('talk:' + i, 'talk', { player: p.id, date: D.add(D.today(), i < 3 ? -50 - i * 7 : -9) }))"); j = J("(jetztListe().find(x => x.a.includes('gsPrep')) || {}).a || ''"); ok(j and bau('gespraech')['k'].split(':', 1)[1] not in j, f'steht zweimal da: {j}')
    step[0] = 'Offenes'; setz(); J("Store.patch('game:p1', 'game', { goals: null })"); ok(J("jetztListe().some(x => x.a.includes('goalsEdit'))") and bau('reflexion')['k'] == 'reflexion:game:p2', f"Doppelt: {bau('reflexion')}")

    # ── Co-Trainer ──
    step[0] = 'Co-Trainer'; setz(); J("(() => { ROLE = 'viewer'; render(); })()"); ruhe(); click('.f5z [data-m="20"]'); ok(pg.locator('.f5v h3').count() == 1, 'kein Vorschlag'); l = J("UI.f5.l.map(x => x.F.k)"); ok(len(l) > 15 and not set(l) & {a[0] for a in alle if a[2]}, 'Aufgaben nur für den Trainer'); click('.f5go'); ok(J("!document.querySelector('#sheet').hidden || location.hash !== '#/heute'"), 'Sprung'); zu(); J("ROLE = 'owner'")

    # ── Kaum Daten: trotzdem sinnvolle Vorschläge ──
    step[0] = 'Leer'; pg.context.close(); pg = neu([x for x in base if x['id'] in ('player:t0', 'player:t2', 'phase:t3', 'setting:main')]); zu(); ok(all(J(f'f5Liste({m}).length') >= n for m, n in ((2, 2), (5, 6), (10, 10), (20, 14))), f"zu wenig: {[J(f'f5Liste({m}).length') for m in (2, 5, 10, 20)]}"); click('.f5z .on'); ok(pg.locator('.f5v h3').count() == 1, 'leere Seite')
    b.close()
print('Schwacher Kontrast:', schwach or 'keiner') if '--kontrast' in sys.argv else None
print('\n'.join(errors) if errors else 'Alles in Ordnung'); sys.exit(bool(errors))
