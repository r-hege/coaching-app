"""Test zu „Ehrlich messen“: Testwerte vom Papier, Vergleich nur mit sich selbst, Startstufe, Treppen-Regel, „Wer hat gespielt?“, „noch keine Daten“, Schwerpunkt halten. Nur erfundene Daten.
Aufruf: python3 tests/messen.py [Ordner für Bilder] [--dunkel] [--kontrast]"""
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
NAM = 'Aro Bel Cid Dov Edo Fio Gil Hug Ivo Jon Kai Lio Mio Nio Oke Pio Quo Rio Sam Tao Udo Vik Wim Xan Yan Zed Ole'.split()
basis = [x for x in json.loads(seed) if x['kind'] not in ('player', 'game', 'devp', 'devc', 'devr', 'idp', 'talk', 'staff')]
# Rückennummern laufen gegen das Alphabet: So fällt auf, wenn falsch sortiert wird
basis += [dict(id=f'player:m{i}', kind='player', data=dict(name=n, short=n, number=str(27 - i), group='TW' if i == 0 else 'Mittelfeld', tier='good', bmonth=i % 12 + 1)) for i, n in enumerate(NAM)]
basis += [dict(id=f'staff:{k}', kind='staff', data=dict(name=n, role=r)) for k, n, r in [('a', 'Trainer Eins', 'Cheftrainer'), ('b', 'Kollege Zwei', 'Co-Trainer')]]
seed3 = json.dumps(basis); P = lambda i: f'player:m{i}'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium')); step = ['Start']
    def neu(now):
        ctx = b.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True, device_scale_factor=2, service_workers='block', color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE')
        ctx.route('**/*', local_only); ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(seed3)}); }}")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if m.type == 'error' and 'Failed to load' not in m.text else None); pg.on('dialog', lambda d: d.accept())
        pg.clock.install(time=now); pg.goto(URL); pg.clock.run_for(1500); pg.evaluate(MEHR); return pg
    pg = neu(datetime(2027, 1, 12, 21, 0))
    if pg.evaluate('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
    def S(n): step[0] = n
    def ok(c, m): (None if c else errors.append(f'{step[0]}: {m}'))
    def ruhe(): pg.clock.run_for(450); pg.wait_for_timeout(60); pg.clock.run_for(100)
    def click(sel, n=0):
        try: pg.locator(sel).nth(n).click(timeout=4000); ruhe()
        except Exception: errors.append(f'{step[0]}: Klick auf {sel} ging nicht'); OUT and pg.screenshot(path=f'{OUT}/fehler-{len(errors)}.png')
    J = lambda s: pg.evaluate(s)
    def weg(h): pg.evaluate("h => { location.hash = h }", h); pg.wait_for_timeout(80); pg.clock.run_for(200)
    def zu(): J("(async () => { await Sheet.close(); await Modal.close(); })()"); ruhe()
    def bild(n, full=False):
        pg.clock.run_for(400); pg.wait_for_timeout(250 if OUT else 0); w = J('document.documentElement.scrollWidth - innerWidth'); ok(w <= 1, f'{n} ragt {w}px über den Rand')
        ok(not J("[...document.querySelectorAll('#sheet .sheet-body')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length"), f'{n}: Fenster lässt sich seitlich schieben')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({n})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT: pg.screenshot(path=f'{OUT}/{n}.png', full_page=full)
    zu()

    # ── Ohne Daten: nirgends ein Haken oder eine Zahl ──
    S('Leer'); weg('#/mehr/messen'); t = pg.inner_text('main, #view, body'); ok(t.lower().count('noch keine daten') >= 2 and '%' not in t, f'leer: {t[:300]}'); bild('m-leer', True)
    weg('#/mehr/weg'); z = pg.locator('.wgs', has_text='Spielzeit'); ok('✓' not in z.inner_text() and 'keine Daten' in z.inner_text() and '27/27' not in z.inner_text(), z.inner_text())

    # ── Schnelle Eingabe ──
    S('Eingabe'); weg('#/mehr/athletik'); click('[data-a=msOpen]'); bild('m-test'); click('#sheet [data-a=msAbend]')
    nr = J("[...document.querySelectorAll('.msr i')].map(x => +x.textContent)"); ok(nr == list(range(1, 28)), f'Reihenfolge {nr}'); pg.fill('[data-msd]', '2027-01-11'); ruhe(); pg.locator('.msl input').first.focus(); tasten = 0
    for i in range(27):
        for w in (160 + i, 164 + i): pg.keyboard.type(str(w)); tasten += 3
    ruhe(); ok(J("Object.keys(UI.ms.w).length") == 27, 'nicht alle eingetippt'); ok(tasten == 162 and pg.input_value('.msl input >> nth=0') == '16,0' and pg.input_value('.msl input >> nth=53') == '19,0', 'Komma oder Springen falsch'); ok('27 von 27' in pg.inner_text('.sheet-foot'), 'Zähler'); J("document.querySelector('#sheet .sheet-body').scrollTop = 0"); bild('m-eingabe')
    click('[data-a=msFertig]'); m = J("Store.data('mess:slalom-ball:2027-01-11')"); ok(m['w'][P(26)] == [16, 16.4] and m['w'][P(0)] == [18.6, 19], f"{m['w'][P(26)]}")
    J("msStart('slalom-ball', '2027-01-11')"); ruhe(); pg.locator('.msl input').nth(1).click(); pg.keyboard.type('260'); ruhe(); ok(pg.locator('.msr.weit').count() == 1, 'Ausreißer nicht gelb'); pg.locator('.msl input').nth(1).fill(''); pg.locator('.msl input').nth(4).click(); ruhe(); click('[data-a=msFertig]'); ok(J(f"Store.data('mess:slalom-ball:2027-01-11').w['{P(26)}']") == [16, None], 'Löschen eines Laufs')
    J(f"Store.patch('mess:slalom-ball:2027-01-11', 'messung', {{ w: {{ ...Store.data('mess:slalom-ball:2027-01-11').w, '{P(26)}': [16, 16.4] }} }})")
    S('Datum'); J("msStart('slalom-ball', '2027-01-12')"); ruhe(); pg.locator('.msl input').first.focus(); pg.keyboard.type('171'); pg.clock.run_for(2000); ok(J("!!Store.data('mess:slalom-ball:2027-01-12')"), 'nicht von selbst gesichert'); pg.fill('[data-msd]', '2027-01-09'); ruhe(); ok(J("!Store.items.has('mess:slalom-ball:2027-01-12') && Store.data('mess:slalom-ball:2027-01-09').w['player:m26'][0] === 17.1"), 'Umzug aufs richtige Datum'); pg.fill('[data-msd]', '2027-01-11'); ruhe(); ok(J("!!Store.data('mess:slalom-ball:2027-01-09') && Object.keys(UI.ms.w).length === 27"), 'alter Abend überschrieben'); zu(); J("UI.ms = null; Store.remove('mess:slalom-ball:2027-01-09')")

    S('Tippfehler'); J("msStart('slalom-ball', '2027-01-12')"); ruhe(); pg.locator('.msl input').first.fill('16'); pg.locator('.msl input').nth(1).click(); ruhe(); ok(pg.locator('.msr.weit').count() == 1, '1,6 nicht gelb'); fragen = []; pg.on('dialog', lambda d: fragen.append(d.message)); click('[data-a=msFertig]'); ok(any('Stimmt das' in f and '1,6' in f for f in fragen), f'keine Rückfrage {fragen}'); J("UI.ms = null; Store.remove('mess:slalom-ball:2027-01-12')")

    # ── Vergleich nur mit sich selbst ──
    S('Vergleich'); ok('erst ein Abend' in J("msSatz(msAkt()[0])"), 'ein Abend')
    J("""(() => { const a = Store.data('mess:slalom-ball:2027-01-11').w, f = q => Object.fromEntries(Object.entries(a).map(([k, l], i) => [k, l.map(v => +(v * q(i)).toFixed(1))])); window._f = f;
      Store.put('mess:slalom-ball:2027-01-14', 'messung', { test: 'slalom-ball', date: '2027-01-14', w: f(i => i % 2 ? 1.03 : .97) }); })()""")
    e = J("msEigen(msAkt()[0])"); ok(e and e['n'] == 27 and 5 <= e['v'] <= 8, f'eigene Schwankung {e}'); ok(J("msRunden(msAkt()[0]).length") == 1 and J("msJunge(msAkt()[0], 'player:m3').u") is None and 'Startwert steht' in J("msSatz(msAkt()[0])"), 'zwei Abende sind eine Runde')
    J("""Store.put('mess:slalom-ball:2027-04-26', 'messung', { test: 'slalom-ball', date: '2027-04-26', w: _f(i => i === 0 ? .85 : i === 1 ? 1.2 : i === 2 ? .92 : .9) })""")
    u = J("Object.keys(Store.data('mess:slalom-ball:2027-01-11').w).slice(0, 3).map(id => msJunge(msAkt()[0], id).u)"); ok(u == ['besser', 'schlechter', 'gleich'], f'{u}'); T = J("msTeam(msAkt()[0])"); ok(8 <= T['p'] <= 11, f"{T['p']}"); s = J("msSatz(msAkt()[0])"); ok('mehr als Zufall' in s and 'kein Beweis' in s and 'Alter' in s, s)
    ok(J("msJunge({ ...msAkt()[0], id: 'x' }, 'player:m3', [{ von: 'a', bis: 'a', ab: [{ w: { 'player:m3': [16, 16] } }] }, { von: 'b', bis: 'b', ab: [{ w: { 'player:m3': [14.1, 14.1] } }] }]).u") == 'besser', '16,0 auf 14,1 soll besser sein')
    ok('kann Zufall' in J("msSatz(msAkt()[0], { ...msTeam(msAkt()[0]), p: 3 })") and 'zwei Abende am Anfang' in J("msSatz(msAkt()[0], { ...msTeam(msAkt()[0]), p: 7, ua: 4 })") and 'zu wenig' in J("msSatz(msAkt()[0], { ...msTeam(msAkt()[0]), l: [1, 2] })"), 'Sätze zu mutig')
    ok(J("msJunge(msAkt()[0], 'player:m3', [{ von: 'a', bis: 'a', ab: [{ w: { 'player:m3': [16] } }] }, { von: 'b', bis: 'b', ab: [{ w: { 'player:m3': [13, 13] } }] }]).u") == 'duenn', 'ein Lauf reicht nicht für ein Urteil')
    # Probelauf mit zwei Jungs vorher und ein Nachholer im Februar verstellen die Mannschaft nicht
    vor = J("msTeam(msAkt()[0]).p"); J("Store.put('mess:slalom-ball:2026-12-01', 'messung', { test: 'slalom-ball', date: '2026-12-01', w: { 'player:m0': [15, 15], 'player:m1': [15, 15] } }); Store.put('mess:slalom-ball:2027-05-30', 'messung', { test: 'slalom-ball', date: '2027-05-30', w: { 'player:m4': [15, 15] } })"); x = J("msTeam(msAkt()[0])"); ok(len(x['l']) == 27 and abs(x['p'] - vor) < .01, f"Probelauf/Nachholer: {len(x['l'])} {x['p']}"); J("Store.remove('mess:slalom-ball:2026-12-01'); Store.remove('mess:slalom-ball:2027-05-30')")
    weg('#/heute'); weg('#/mehr/messen'); pg.clock.run_for(5000); bild('m-seite', True); h = J("document.querySelector('.msc').parentElement.innerText"); ok(not any(n in h for n in NAM), 'Namen auf der Mannschaftsseite')
    S('Eigener Test'); J("msTestForm()"); ruhe(); pg.locator('#sheet input').first.fill('Wandpass'); J("document.querySelector('#sheet [data-k=bsp], #sheet [name=bsp], #f-bsp') && (document.querySelector('#sheet [data-k=bsp], #sheet [name=bsp], #f-bsp').value = '24')"); click('#sheet [data-a=formSave]'); ok(J("msTests().length") == 2 and J("msTests()[0].id") == 'slalom-ball' and J("msForm(msTests()[1])") == {'k': 0, 'n': 2}, f"{J('msTests()[1]')}"); J("Store.patch('setting:tests', 'setting', { l: msTests().map((t, i) => i ? { ...t, aus: true } : t) })"); ok(J("msAkt().length") == 1, 'ausblenden')

    # ── Startstufe und Treppe ──
    S('Startstufe'); J(f"[0, 1, 2, 3].forEach(i => Store.put('idp:m' + i, 'idp', {{ ...ipNeu('player:m' + i), ba: 'vis', st: 'eff', date: '2027-01-11', fazit: '' }}))"); st = lambda i=3: J(f"(() => {{ TPC.leer(); return tpStand('player:m{i}', ipAkt('player:m{i}')); }})()")
    J("AX.stOpen({ dataset: {} })"); ruhe(); ok(pg.locator('.stl section').count() == 4, 'nur Spieler mit Plan'); click('[data-a=stWer][data-v="staff:a"]'); click(f'[data-a=stTap][data-id="{P(3)}"][data-s="2"]'); click(f'[data-a=stTap][data-id="{P(1)}"][data-s="1"]'); bild('m-start'); click('[data-a=stSave]'); x = J(f"ipAkt('{P(3)}').start"); ok(x == [dict(ba='vis', s=2, d='2027-01-12', who='staff:a')], f'{x}'); ok(st()['s'] == 2 and st()['start'] == 2, 'Start gilt')
    J(f"AX.stOpen({{ dataset: {{ id: '{P(3)}' }} }})"); ruhe(); click('[data-a=stWer][data-v="staff:b"]'); tx = pg.inner_text('.stl'); ok('anderer Trainer' in tx and pg.locator('.stb .on').count() == 0, 'zweite Einschätzung nicht unabhängig'); click(f'[data-a=stTap][data-id="{P(3)}"][data-s="1"]'); click('[data-a=stSave]'); ok(st()['s'] == 1 and len(st()['st']) == 2, 'die niedrigere gilt'); bild('m-treppe')
    S('Treppe'); tp = lambda d, v: J(f"(() => {{ const k = D.week('{d}').key, n = (D.parse('{d}').getDay() + 6) % 7 + 1; setDay(k, n, {{ tp: {{ '{P(3)}': {v} }} }}); }})()")
    J(f"Store.put('game:t1', 'game', {{ opponent: 'SV Probe', date: '2027-01-16', type: 'Liga', result: '1:1', squad: ['{P(3)}'], auft: {{ '{P(3)}': 'ja' }} }})"); ok(st()['s'] == 1, 'Antwort des Spielers hebt'); tp('2027-01-19', 3); ok(st()['s'] == 1 and st()['off'].get('3') == 1, 'einmal reicht nicht'); tp('2027-01-21', 3); ok(st()['s'] == 3, f'zweimal hebt {st()}')
    tp('2027-01-26', 0); ok(st()['s'] == 3, 'ein Nein senkt noch nicht'); tp('2027-01-28', 0); q = st(); ok(q['s'] == 2 and q['runter']['von'] == 3 and q['runter']['d'] == ['2027-01-26', '2027-01-28'], f'{q}'); tp('2027-02-02', 0); tp('2027-02-04', 0); ok(st()['s'] == 2, 'Nein in der Spielform senkt nur ab Stufe 3'); J(f"ipSheet('{P(3)}')"); ruhe(); ok('nicht mehr zu sehen' in pg.inner_text('#sheet') and 'Er selbst sagt' in pg.inner_text('#sheet'), 'Begründung fehlt'); ok('Bisher' not in pg.inner_text('#sheet'), 'alter Stand trotz Senkung'); bild('m-runter'); zu(); ok(J("stZahl()") == {'n': 2, 'ok': 1}, f"{J('stZahl()')}")
    J(f"Store.patch('idp:m3', 'idp', {{ fazit: 'ja', ende: '2027-02-04' }}); Store.put('idp:n3', 'idp', {{ ...ipNeu('{P(3)}'), ba: 'sp', date: '2027-02-04', fazit: '' }})"); ok(st()['n'] == 0 and st()['start'] is None, 'alter Beleg vom selben Tag zählt im neuen Plan'); ok(J(f"ipOf('{P(3)}').length") == 2 and J("Store.data('idp:m3').start.length") == 2, 'Altes verschwunden')
    J("Store.put('idp:alt', 'idp', { ...ipNeu('player:m9'), ba: 'vis', date: '2027-01-01', fazit: '', tr: { s: 3, d: '2027-01-05' } })"); ok(st(9)['s'] == 3 and st(9)['start'] is None, 'früher gesetzte Stufe verloren')
    S('Bisher'); J("Store.put('game:alt','game',{opponent:'SV Alt',date:'2026-12-12',type:'Liga',auft:{'player:m4':'ja'}})"); J("Store.put('idp:m4', 'idp', { ...ipNeu('player:m4'), ba: 'vis', st: 'eff', date: '2026-12-01', fazit: '' })"); J("TPC.leer(); ipSheet('player:m4')"); ruhe(); t = pg.inner_text('#sheet'); ok('Bisher 4, noch nicht zweimal gesehen' in t and pg.locator('.tps .alt').count() == 4 and st(4)['s'] == 0, f'bisher fehlt: {t[:300]}'); bild('treppe'); click('#sheet button:has-text("Stimmt noch")'); b4 = J("ipAkt('player:m4').beo"); ok(len(b4) == 1 and b4[0]['s'] == 4 and st(4)['s'] == 0 and 'Heute bestätigt' in pg.inner_text('#sheet') and '1 von 2' in pg.inner_text('.tps'), f'Stimmt noch: {b4}'); bild('treppe-bestaetigt'); zu()
    J("Store.patch(ipAkt('player:m4').id,'idp',{beo:[...ipAkt('player:m4').beo,{ba:ipAkt('player:m4').ba,d:'2027-01-05',s:4}]})"); J("TPC.leer()"); ok(st(4)['s'] == 4, 'zweiter Tag zählt nicht'); J("ipSheet('player:m4')"); ruhe(); ok('Bisher' not in pg.inner_text('#sheet'), 'bisher bleibt stehen'); zu()

    S('Von Hand'); J("ipSheet('player:m2')"); ruhe(); click('[data-a=tpSet][data-s="2"]'); ok(st(2)['s'] == 0 and '1 von 2' in pg.inner_text('.tps'), 'einmal von Hand'); click('[data-a=tpSet][data-s="2"]'); ok(J("ipAkt('player:m2').beo.length") == 0, 'zurücknehmen'); zu()

    # ── Wer hat gespielt? ──
    S('Gespielt'); pg.context.close(); pg = neu(datetime(2027, 1, 16, 18, 0)); zu(); ids = [P(i) for i in range(18)]
    J(f"Store.put('game:a', 'game', {{ opponent: 'SV Davor', date: '2027-01-09', type: 'Liga', result: '2:0', goals: {{ f: {{}}, a: {{}} }}, squad: {json.dumps(ids)}, start11: {json.dumps(ids[:11])} }}); Store.put('game:b', 'game', {{ opponent: 'SV Probe', date: '2027-01-16', type: 'Liga', len: 70 }})"); weg('#/heute'); weg('#/spiele/game:b')
    J("resultForm(Store.get('game:b'))"); ruhe(); pg.locator('#sheet input[type=number]').nth(0).fill('3'); pg.locator('#sheet input[type=number]').nth(1).fill('2'); click('#sheet [data-a=formSave]'); click('#sheet [data-a=gfSave]'); ok('Wer hat gespielt' in pg.inner_text('#sheet'), 'kommt nicht nach den Toren'); ok('SV Davor' in pg.inner_text('#sheet') and pg.locator('.wer .wg').count() == 11 and pg.locator('.wer .wo').count() == 7, 'Vorbelegung'); ok(pg.locator('[data-a=werSave]').is_disabled(), 'blind speichern möglich'); pg.clock.run_for(5000); bild('m-gespielt'); tipps = 0
    # Drei Startelf-Spieler gehen in der Halbzeit raus, einer fehlte, zwei kamen nicht rein, einer kam neu dazu, der Rest der Bank spielte
    for i, n in ((0, 1), (1, 1), (2, 1), (3, 2), (16, 1), (17, 1), (20, 1)):
        for _ in range(n): click(f'[data-a=werTap][data-id="{P(i)}"]'); tipps += 1
    click('[data-a=werAlle]'); click('[data-a=werSave]'); tipps += 2; ok(tipps <= 10, f'{tipps} Tipps'); g = J("Store.data('game:b')"); ok(g['minsLen'] == 70 and g['mins'][P(16)] == 0 and P(3) not in g['mins'] and P(3) not in g['squad'] and P(20) in g['squad'] and 0 < g['mins'][P(0)] <= 35 < g['mins'][P(5)] <= 70, f"{g['mins']}"); ok(abs(sum(g['mins'].values()) - (10 + 11) * 35) < 20, f"Summe {sum(g['mins'].values())}"); ok(J("minutesOf(Store.get('game:b')).est") is True, 'muss Schätzung heißen'); ok('Kurz zum Spiel' in pg.inner_text('#sheet'), 'Rückblick kommt nicht danach'); zu(); weg('#/heute'); weg('#/spiele/game:b'); ok('Gespielt haben 16' in pg.inner_text('body'), 'Zeile am Spiel'); bild('m-spiel')
    click('[data-a=werOpen]'); ok(pg.locator('.wer .w1').count() == 3, 'beim Öffnen anders als gespeichert'); zu(); ok(J("werMoeglich({ ...Store.get('game:b'), wer: null }) || werMoeglich({ ...Store.get('game:b'), subs: [{ min: 3 }] })") is False, 'Live-Minuten würden überschrieben'); ok(J("Store.data('game:a').mins === undefined && !spielzeitDa()"), 'altes Spiel verändert')

    # ── Schwerpunkt halten ──
    ok(J("(() => { UI.wer = null; Store.put('game:c', 'game', { opponent: 'X', date: '2027-01-16', type: 'Liga', len: 70, squad: ['player:m0', 'player:m1'] }); const g = Store.get('game:c'), v = werVor({ ...g, date: '2027-01-02' }); Store.remove('game:c'); return !v.st && v.v['player:m0'] === '?'; })()"), 'ohne Startelf alles offen')
    S('Schwerpunkt'); J("Store.patch('game:b', 'game', { goals: { f: { UBG: 3 }, a: { STD: 2 } } }); Store.put('week:2027-W02', 'week', { ...weekData('2027-W02'), phase: 'GBB' })"); x = J("weekSuggest('2027-W03')"); ok(x and x['ph'] == 'GBB' and 'bleibt' in x['why'], f'{x}'); J("Store.patch('game:a', 'game', { goals: { f: {}, a: { STD: 1 } } })"); x = J("weekSuggest('2027-W03')"); ok(x['ph'] == 'STD' and '2 der letzten 2' in x['why'], f'{x}')
    J("[50, 51, 52, 53].forEach(w => Store.put('week:2026-W' + w, 'week', { ...weekData('2026-W' + w), phase: 'GBB' })); Store.put('week:2027-W01', 'week', { ...weekData('2027-W01'), phase: 'GBB' }); Store.patch('game:a', 'game', { goals: { f: {}, a: {} } })"); ok(J("weekSuggest('2027-W03')") is None, 'nach drei Wochen darf gewechselt werden')

    # ── Co-Trainer und Spieler-Seite ──
    S('Rechte'); J("ROLE = 'viewer'"); weg('#/mehr/messen'); weg('#/mehr/athletik'); click('[data-a=msOpen]'); ok(pg.locator('#sheet [data-a=msAbend], #sheet [data-a=msEdit]').count() == 0, 'Co-Trainer kann Werte ändern'); zu(); J("ROLE = 'owner'"); ok(not J("JSON.stringify(typeof spTermine === 'function' ? spTermine() : '').match(/slalom|mins|\"wer\"|beo/)"), 'Internes auf der Spieler-Seite')
    b.close()
if schwach: print('Schwacher Kontrast:', *[f'  {k} → {v}' for k, v in list(schwach.items())[:40]], sep='\n')
print('\n'.join(dict.fromkeys(errors)) or 'OK – Testwerte, Vergleich, Startstufe, Treppe, Wer hat gespielt, Schwerpunkt, Rechte'); sys.exit(bool(errors))
