"""Test zum Matchplan: Vorschläge, Hinweise, Kabinenblatt, Trainerkarte, Plan gegen Spiel, Kreislauf zum nächsten Vorschlag. Nur erfundene Daten.
Aufruf: python3 tests/matchplan.py [Ordner für Bilder] [--dunkel] [--breit] [--kontrast]"""
import base64, re
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
extra = json.loads(seed); ELF = [f'player:t{i}' for i in (0, 2, 4, 7, 9, 13, 15, 17, 19, 23, 21)]
POSN = [(50, 92), (14, 70), (37, 76), (63, 76), (86, 70), (50, 56), (30, 44), (70, 44), (16, 22), (50, 14), (84, 22)]
for x in extra:
    if x['id'] == 'club:t1': x['data']['teams']['2013'] = dict(level='NLZ', status='fix', scout=dict(str='schnelle Konter', weak='Raum hinter den Außenverteidigern'))
extra += [dict(id=i, kind=k, data=d) for i, k, d in [
    ('game:mp', 'game', dict(opponent='SV Muster U14', date='2027-03-20', type='Liga', ha='H', kickoff='11:00', meet='10:00', kit='rot', squad=ELF + ['player:t1', 'player:t11', 'player:t20'], start11=ELF, lineup={p: dict(x=x, y=y) for p, (x, y) in zip(ELF, POSN)}, subplan=[dict(min=45, out='player:t19', **{'in': 'player:t20'}), dict(min=55, out='player:t2', **{'in': 'player:t11'})])),
    ('game:mp2', 'game', dict(opponent='TuS Probe', date='2027-03-27', type='Liga', ha='A', kickoff='13:00')),
    ('setting:prinzipien', 'setting', dict(EBB=[['Dritter Mann', 'Wir suchen den freien dritten Mann', 'Klatsch!']], UBV=[['Jagd', 'Fünf Sekunden jagen wir den Ball', 'Jagd!']], GBB=[['Kompakt', 'Nicht aufmachen, immer kompakt bleiben, eng stehen', '']])),
    ('week:2027-W11', 'week', dict(phase='UBV', days={'2': dict(att=True, prinz='Jagd', topics=['topic:t1'])}))]]
extra = list({x['id']: x for x in extra}.values()); seed2 = json.dumps(extra)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium')); step = ['Start']
    def neu(now):
        ctx = b.new_context(viewport=dict(width=1440, height=900) if BREIT else dict(width=390, height=844), has_touch=not BREIT, is_mobile=not BREIT, device_scale_factor=1 if BREIT else 2, service_workers='block', accept_downloads=True, color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE')
        ctx.route('**/*', local_only); ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(seed2)}); }}")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if m.type == 'error' and 'Failed to load' not in m.text else None); pg.on('dialog', lambda d: d.accept())
        pg.clock.install(time=now); pg.goto(URL); pg.clock.run_for(1500); pg.evaluate(MEHR); return pg
    pg = neu(datetime(2027, 3, 19, 19, 0))
    if pg.evaluate('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
    def S(n): step[0] = n
    def ok(c, m): (None if c else errors.append(f'{step[0]}: {m}'))
    def ruhe(): pg.clock.run_for(450); pg.wait_for_timeout(120); pg.clock.run_for(100)
    def click(sel, n=0):
        try: pg.locator(sel).nth(n).click(timeout=4000); ruhe()
        except Exception: errors.append(f'{step[0]}: Klick auf {sel} ging nicht'); OUT and pg.screenshot(path=f'{OUT}/fehler-{len(errors)}.png')
    J = lambda s: pg.evaluate(s)
    def weg(h): pg.evaluate("h => { location.hash = h }", h); pg.wait_for_timeout(100); pg.clock.run_for(200)
    def zu(): J("(async () => { await Sheet.close(); await Modal.close(); })()"); ruhe()
    def bild(n, full=False):
        pg.clock.run_for(400); pg.wait_for_timeout(250 if OUT else 0); w = J('document.documentElement.scrollWidth - innerWidth'); ok(w <= 1, f'{n} ragt {w}px über den Rand')
        ok(not J("[...document.querySelectorAll('#sheet .sheet-body, #modal .mdl-b')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length"), f'{n}: Fenster lässt sich seitlich schieben')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({n})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT: pg.screenshot(path=f'{OUT}/{n}.png', full_page=full)
    G = lambda i='game:mp': J(f"Store.data('{i}')")
    feld = lambda a, t='s': pg.locator(f'#sheet [data-mp={t}][data-k={a}]')
    # Alles auf dem Blatt, nichts übereinander: Texte dürfen den Rand nicht verlassen und sich nicht überdecken
    LAGE = """([id, f]) => { const g = Store.get(id), bl = mpQuer(() => (f === 'k' ? mpKabine : mpTrainer)(g)), T = bl.o.filter(e => e.k === 't' && e.s.trim()).map(e => ({ s: e.s, x: e.x, r: e.x + paBreit(e.s, e.f, e.g), o: e.y - e.g * .72, u: e.y + e.g * .2, g: e.g })), r = [];
      for (const t of T) if (t.x < 10 || t.r > 832 || t.o < 8 || t.u > 589) r.push('am Rand: ' + t.s); for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.u, b.u) - Math.max(a.o, b.o) > 1) r.push(`überdeckt: ${a.s} / ${b.s}`); } return { r, T: T.map(t => [t.s, t.g]) }; }"""
    lage = lambda i, f: pg.evaluate(LAGE, [i, f])
    zu()

    S('Vorschlag'); ok(J("jetztListe().some(x => /Matchplan/.test(x.l))"), 'fehlt unter „Jetzt dran“'); weg('#/spiele/game:mp'); ok(pg.locator('.mpn').count() == 1, 'Einstieg fehlt'); click('.mpn')
    V = J("mpVor(Store.get('game:mp'))"); ok(V['g'][0]['s'] == 'Fünf Sekunden jagen wir den Ball.' and 'diese Woche trainiert' in V['g'][0]['why'], f"gegen den Ball: {V['g'][0]}"); ok(V['b'][0]['s'].startswith('Wir laufen hinter'), f"mit Ball: {V['b'][0]}"); ok(V['m'][0]['s'].startswith('Wir trauen uns'), f"Kopf: {V['m'][0]}")
    ok(feld('g').input_value() == V['g'][0]['s'] and feld('g', 'z').input_value() == 'Ballgewinne in den ersten fünf Sekunden', 'Zeichen passt nicht zum Prinzip'); bild('1-vorbereiten')
    ok(not J("Object.values(MP_V).flat().flatMap(v => [...mpWarn(v[1]), ...mpWarn(v[2], true)]).length"), 'eigener Vorrat löst Hinweise aus: ' + str(J("Object.values(MP_V).flat().filter(v => mpWarn(v[1]).length || mpWarn(v[2], true).length).map(v => v[1])")))
    ok(all(not re.search('nicht|kein', x['s'], re.I) for l in V.values() for x in l), 'verneinter Vorschlag'); a = feld('m').input_value(); click('[data-a=mpNext][data-k=m]'); ok(feld('m').input_value() != a, 'Wechsel des Vorschlags')
    S('Hinweise'); w = lambda s: J(f"mpWarn({json.dumps(s)})")
    for s, t in [('Wir verlieren den Ball nicht.', 'tun sollen'), ('Wir holen den Sieg.', 'Ergebnis'), ('Wir stehen eng. Wir jagen den Ball.', 'zwei Dinge'), ('Wir laufen heute alle zusammen immer sofort nach vorn und nach hinten.', 'zwei Dinge'), ('Dorix sichert hinten ab.', 'Namen'), ('Wir schieben heute alle zusammen immer sofort mit rüber zur Seite.', 'lang')]: ok(any(t in x for x in w(s)), f'{s} → {w(s)}')
    for s in ('Wir gewinnen den Ball zu zweit.', 'Wir laufen hinter ihre Abwehr.', 'Nicole ruft laut.'): ok(not w(s), f'falscher Alarm: {s} {w(s)}')
    feld('b').fill('Wir spielen keine hohen Bälle'); ruhe(); ok('tun sollen' in pg.inner_text('#sheet [data-mpw=b]'), 'Hinweis erscheint nicht'); bild('2-hinweis'); feld('b').fill('Wir laufen hinter ihre Abwehr'); ruhe(); ok(pg.inner_text('#sheet [data-mpw=b]') == '', 'Hinweis bleibt')
    S('Entwurf'); zu(); click('.mpn'); ok(feld('b').input_value() == 'Wir laufen hinter ihre Abwehr', 'Entwurf weg nach dem Schließen')
    [pg.select_option(f'#sheet [data-mps={k}]', v) for k, v in dict(cornerL='Rasmo', cornerR='Rasmo', fkL='Nedro', penalty='Xandro').items()]; pg.fill('#sheet [data-mp=l]', 'Geht raus und habt Spaß'); click('[data-a=mpSave]'); g = G(); ok(g['prep']['goalBall'] == 'Wir laufen hinter ihre Abwehr.' and g['mp']['ok'] == '2027-03-19' and g['mp']['ph']['g'] == 'UBV' and g['prep']['cornerL'] == 'Rasmo', f"{g['prep']} {g['mp']}")

    S('Kabinenblatt'); bild('3-kabinenblatt'); L = lage('game:mp', 'k'); ok(not L['r'], f"{L['r']}"); T = [t[0] for t in L['T']]; alles = ' '.join(T); ok(all(J(f"Store.data('{x}').short") in T for x in ELF), 'Startelf unvollständig'); ok(all(J(f"Store.data('{x}').short") not in T for x in ('player:t1', 'player:t11', 'player:t20')), 'Bank steht auf dem Kabinenblatt'); ok(not re.search('Konter|NLZ|Außenvert|Level|Wechsel', alles), 'internes auf dem Kabinenblatt'); ok('Ecken' in T and len([t for t in T if t == 'Rasmo']) == 2, 'gleiche Eckenschützen nicht zusammengefasst')
    gr = [t[1] for t in L['T'] if t[1] >= 26]; ok(len(gr) >= 3 and min(gr) >= 34, f'Sätze zu klein: {gr}')
    with pg.expect_download() as d: pg.locator('[data-a=mpBild]').click()
    png = Path(d.value.path()).read_bytes(); ok(png[:4] == b'\x89PNG' and int.from_bytes(png[16:20], 'big') == 2526, 'Bild'); OUT and Path(f'{OUT}/kabinenblatt.png').write_bytes(png)
    with pg.expect_download() as d: pg.locator('[data-a=mpPdf]').click()
    pdf = Path(d.value.path()).read_bytes(); ok(pdf[:5] == b'%PDF-' and b'MediaBox[0 0 842 595]' in pdf, 'PDF quer'); OUT and Path(f'{OUT}/kabinenblatt.pdf').write_bytes(pdf); ok(J('[PA.W, PA.H]') == [595, 842], 'andere Papiere wären jetzt quer')
    S('Trainerkarte'); click('[data-a=mpArt][data-v=karte]'); bild('4-karte'); L = lage('game:mp', 'karte'); ok(not L['r'], f"{L['r']}"); T = ' '.join(t[0] for t in L['T']); ok('gegen 11:35 Uhr' in T and '45.' in T and 'Geht raus und habt Spaß' in T and 'Höchstens zwei Punkte' in T, T[:300]); ok(pg.locator('[data-a=mpBild]').count() == 0, 'Trainerkarte als Bild zum Teilen')
    with pg.expect_download() as d: pg.locator('[data-a=mpPdf]').click()
    OUT and Path(f'{OUT}/trainerkarte.pdf').write_bytes(Path(d.value.path()).read_bytes())
    S('Härtefall'); J("""(() => { const g = Store.data('game:mp'); Store.put('game:hart', 'game', { ...g, opponent: 'Spielvereinigung Musterstadt-Beispielhausen 1919', type: 'Test', frage: 'Können wir unter Druck flach von hinten aufbauen, auch gegen hohes Pressing?', subplan: Array.from({ length: 9 }, (_, i) => ({ min: 40 + i, out: 'player:t2', in: 'player:t11' })), prep: { goalMental: 'Wir helfen uns immer und überall ganz besonders laut und deutlich gegenseitig auf dem ganzen Platz.', goalBall: 'Donaudampfschifffahrtsgesellschaft spielt.', goalNoBall: 'Eng.', cornerL: 'Rasmo oder Orlix mit rechts', cornerR: 'Xandro', fkL: 'Orlix', fkR: 'Rasmo', penalty: 'Xandro', motivation: 'Ein sehr langer Satz, der sich über mehr als eine Zeile zieht und trotzdem auf die Karte passen muss, weil es wichtig ist.' }, mp: { z: { m: 'Ein ziemlich langes Zeichen, das in dieser Länge bestimmt nicht in eine Zeile passt', b: '', g: 'Kurz' } } }); Store.put('game:leer', 'game', { opponent: 'FC Leer', date: '2027-03-20', type: 'Turnier', prep: { goalMental: 'Nur einer.' } }); })()""")
    for i in ('game:hart', 'game:leer'):
        for f in ('k', 'karte'): L = lage(i, f); ok(not L['r'], f"{i} {f}: {L['r'][:4]}")
    if OUT: Path(f'{OUT}/hart.png').write_bytes(base64.b64decode(J("mpQuer(() => paMalen(mpTrainer(Store.get('game:hart')), 1000)).toDataURL().split(',')[1]")))
    J("Store.remove('game:hart'); Store.remove('game:leer')"); zu(); bild('5-spiel', True); ok(pg.locator('.mpg').count() == 1 and 'Ziele' not in pg.inner_text('#view'), 'Karte im Spiel oder doppelte Ziele')

    S('Live'); ok('Euer Plan' in J("mpHalb(Store.get('game:mp'))"), 'Halbzeit')
    J("Store.patch('game:mp', 'game', { live: { st: 'half', half: 1, halves: 2, acc: 2100000, since: 0, ht: '' } })"); pg.clock.set_system_time(datetime(2027, 3, 20, 11, 40)); J("AX.liveOpen ? AX.liveOpen({ dataset: { id: 'game:mp' } }) : A.liveOpen({ dataset: { id: 'game:mp' } })"); ruhe(); ok(pg.locator('#live .mph').count() == 1, 'Plan fehlt in der Halbzeit'); J("document.querySelector('#live .mph') && document.querySelector('#live .mph').scrollIntoView()"); bild('7-halbzeit'); J("(async () => { await Live.close(); Store.patch('game:mp', 'game', { live: null }); })()"); ruhe()
    S('Danach'); pg.clock.set_system_time(datetime(2027, 3, 20, 13, 0)); J("Store.patch('game:mp', 'game', { result: '1:4', refl: { ko: 2 } })"); J("reflSheet('game:mp')"); ruhe()
    click('#sheet [data-a=mpAntw][data-k=m][data-v=ja]'); click('#sheet [data-a=mpAntw][data-k=b][data-v=teils]'); click('#sheet [data-a=mpAntw][data-k=g][data-v=nein]'); click('#sheet [data-a=reflSet][data-k=note][data-v="4"]'); g = G(); ok(g['mp']['plan'] == dict(m='ja', b='teils', g='nein') and g['refl'] == dict(ko=2, note=4) and g['mp']['z']['g'], f"{g['mp']} {g['refl']}"); bild('6-danach'); click('#sheet [data-a=mpAntw][data-k=m][data-v=ja]'); ok('m' not in G()['mp']['plan'], 'zurücknehmen'); click('#sheet [data-a=mpAntw][data-k=m][data-v=ja]'); zu()
    S('Kreislauf'); V = J("mpVor(Store.get('game:mp2'))"); ok(V['g'][0]['s'] == 'Fünf Sekunden jagen wir den Ball.' and any('noch nicht zu sehen' in y for y in V['g'][0]['why']), f"bleibt nicht dran: {V['g'][0]}"); m = G()['prep']['goalMental']; ok(V['m'][0]['s'] != m and V['m'][0]['s'].startswith('Wir helfen uns laut'), f"Kopf: {V['m'][0]}"); x = J("weekSuggest('2027-W12')"); ok(x['ph'] == 'UBV' and 'noch nicht zu sehen' in x['why'], f'Wochenvorschlag {x}')
    S('Eigene Zeichen'); ok(J("mpZeichen(['Dritter Mann', 'Wir suchen den freien dritten Mann', 'Klatsch!'], 'b')") == 'Ruf „Klatsch!“, und alle machen es', 'Zuruf-Zeichen'); ok(J("mpZeichen(['Breite', '', ''], 'b')") == 'Wie oft sehen wir „Breite“?', 'Zeichen ohne Zuruf')
    S('Gegner-Wörter'); ok(J("MP_G.filter(([f, rx]) => f === 'sys' && rx.test('3-5-2')).length") == 0 and J("MP_G.filter(([f, rx]) => f === 'plan' && rx.test('Ihr Pressing umspielen')).length") == 0, 'Fehltreffer')
    S('Testfrage'); ok(any('Frage des Testspiels' in x['why'] for x in J("mpVor({ id: 'x', type: 'Test', date: '2027-03-30', opponent: 'X', frage: 'Können wir gegen Pressing flach aufbauen?' }).b")[:1]), 'Frage des Testspiels wirkt nicht')
    S('Vornamen'); J("Store.put('player:d1', 'player', { name: 'Leon Adler' }); Store.put('player:d2', 'player', { name: 'Leon Berg' })"); ok(J("mpVorname(Store.data('player:d2'))") == 'Leon B.', 'gleiche Vornamen'); J("Store.remove('player:d1'); Store.remove('player:d2')")
    S('Rechte'); J("ROLE = 'viewer'"); weg('#/spiele/game:mp2'); click('.mpn'); click('[data-a=mpSave]'); ok(len(G('game:mp2')['prep']['goalBall']) > 5, 'Co-Trainer darf das Spiel ändern, den Plan aber nicht'); zu(); J("ROLE = 'owner'"); ok(not J("JSON.stringify(typeof spTermine === 'function' ? spTermine() : '').match(/goalMental|\"mp\"|refl/)"), 'internes auf der Spieler-Seite')
    b.close()
if schwach: print('Schwacher Kontrast:', *[f'  {k} → {v}' for k, v in list(schwach.items())[:40]], sep='\n')
print('\n'.join(dict.fromkeys(errors)) or 'OK – Matchplan: Vorschläge, Hinweise, Blätter, Plan gegen Spiel'); sys.exit(bool(errors))
