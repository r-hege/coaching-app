"""Test zu Version 5.4: Zeiten verschieben, Papiere (PDF), Sonntag-Durchlauf, Themen der Woche, Entwicklungspläne, Individualfenster, Coaching je Übung. Nur erfundene Daten.
Aufruf: python3 tests/ideen.py [Ordner für Bilder] [--dunkel] [--breit] [--kontrast]"""
import base64, re
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
extra = json.loads(seed)
extra += [dict(id=i, kind=k, data=d) for i, k, d in [
    *[(f'game:lv{i}', 'game', dict(opponent=f'SV Probe {i}', date='2027-04-03', type='LV', kickoff=f'{9 + i}:30', meet='09:45' if i == 1 else '', squad=[f'player:t{x}' for x in range(18)] if i == 1 else [])) for i in (1, 2, 3)],
    ('exercise:e1', 'exercise', dict(name='6 gegen 6 mit Umschalten', setup='Spielform auf vier Tore', provo='Tor zählt doppelt nach Ballgewinn', fit={'16': 3}, phases=['UBG'], tphases=['spiel'])),
    ('exercise:e2', 'exercise', dict(name='Passraute', coach='Pass scharf in den Fuß\nDanach sofort bewegen', phases=['EBB'], tphases=['uebung'], variations='Mit Doppelpass')),
    ('exercise:e3', 'exercise', dict(name='Ohne alles')),
]]
seed2 = json.dumps(extra)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium')); step = ['Start']
    def neu(now):
        ctx = b.new_context(viewport=dict(width=1440, height=900) if BREIT else dict(width=390, height=844), has_touch=not BREIT, is_mobile=not BREIT, device_scale_factor=1 if BREIT else 2, service_workers='block', color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE')
        ctx.route('**/*', local_only); ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(seed2)}); }}")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if m.type == 'error' and 'Failed to load' not in m.text else None); pg.on('dialog', lambda d: d.accept())
        pg.clock.install(time=now); pg.goto(URL); pg.clock.run_for(1500); pg.evaluate(MEHR); return pg
    pg = neu(datetime(2027, 3, 14, 15, 0))
    if pg.evaluate('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
    def S(n): step[0] = n
    def ok(c, m): (None if c else errors.append(f'{step[0]}: {m}'))
    def ruhe(): pg.clock.run_for(450); pg.wait_for_timeout(70); pg.clock.run_for(100)
    def click(sel, n=0):
        try: pg.locator(sel).nth(n).click(timeout=4000); ruhe()
        except Exception: errors.append(f'{step[0]}: Klick auf {sel} ging nicht'); OUT and pg.screenshot(path=f'{OUT}/fehler-{len(errors)}.png')
    J = lambda s: pg.evaluate(s)
    def weg(h): pg.evaluate("h => { location.hash = h }", h); pg.wait_for_timeout(100); pg.clock.run_for(200)
    def zu(): J("(async () => { await Sheet.close(); await Modal.close(); })()"); ruhe()
    offen = lambda: J("!document.querySelector('#sheet').hidden")
    def bild(n, full=False):
        pg.clock.run_for(400); pg.wait_for_timeout(250 if OUT else 0); w = J('document.documentElement.scrollWidth - innerWidth'); ok(w <= 1, f'{n} ragt {w}px über den Rand')
        ueber = J("[...document.querySelectorAll('#sheet .sheet-body, #modal .mdl-b')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length"); ok(not ueber, f'{n}: Fenster lässt sich seitlich schieben')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({n})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT: pg.screenshot(path=f'{OUT}/{n}.png', full_page=full)
    def rollen(sel, y): pg.evaluate("([s, y]) => { document.querySelector(s).scrollTop = y }", [sel, y]); ruhe()
    zu()

    # ── Zeiten verschieben ──
    S('Verschieben'); weg('#/spiele/lv/2027-04-03'); click('[data-a=zvOpen]'); click('[data-a=zvSet][data-v="30"]'); click('[data-a=zvPlus][data-v="5"]'); ok(J('UI.zv.d') == 35, 'eigene Minuten'); pg.fill('#zv-t', '11:10'); pg.locator('#zv-t').dispatch_event('change'); ruhe(); ok(J('UI.zv.d') == 40, f"eigene Uhrzeit {J('UI.zv.d')}"); bild('v-zeiten'); click('[data-a=zvSave]'); ok(J("['game:lv1','game:lv2','game:lv3'].map(i => Store.data(i).kickoff).join()") == '11:10,12:10,13:10' and J("Store.data('game:lv1').meet") == '10:25', 'Zeiten falsch'); tx = J("(document.querySelector('#sheet textarea') || {}).value || ''"); ok('10:25 Uhr (statt 09:45)' in tx, tx); zu()

    # ── Themen der Woche ──
    S('Themen'); ok(J("THEMEN.flatMap(t => t.a).sort().join() === DEVK.slice().sort().join()"), 'Themen decken nicht alle Merkmale ab'); ok(J("Object.values(TWM).sort().join() === DEV_TW_ONLY.map(x => x[0]).sort().join()"), 'Torwart-Merkmale fehlen'); ok(J("[...DEVK, ...DEV_TW_ONLY.map(x => x[0])].every(k => BEOB[k] && (AUFTRAG[k] || []).length === 3)"), 'Beobachtung oder Auftrag fehlt')
    J("Store.put('setting:main', 'setting', { ...setting(), wegStart: '2027-03-08' }); ['EBB', 'GBB', 'UBG', 'UBV', 'EBB', 'STD'].forEach((p, i) => { const k = D.week(D.add('2027-03-08', i * 7)).key; Store.put('week:' + k, 'week', { ...weekData(k), phase: p }); })")
    F = J('fahrplan()'); al = [k for w in F['w'] for k in w['l']]; ok(len(al) == len(set(al)), f'doppelt: {al}'); ok(all(2 <= len(w['l']) <= 4 for w in F['w'] if w['tr']), f"{[(w['key'], w['l'], w['tr']) for w in F['w']]}"); ok(J("thOf(rdWoche()[0]).ph[0]") == 'EBB', 'passt nicht zum Schwerpunkt'); ok(len(al) + len(F['rest']) == 14, 'Themen gehen verloren')
    # ohne Ferien schafft der Plan alle 14 Themen in sechs Wochen
    ok(J("(() => { Store.put('setting:holidays', 'setting', { days: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [D.add('2027-03-01', i), false])) }); const f = fahrplan(); return f.rest.length === 0 && f.w.every(w => w.l.length >= 2 && w.l.length <= 3); })()"), f"nicht alles dran: {J('fahrplan().w.map(w => w.l.length)')} {J('fahrplan().rest')}")
    weg('#/mehr/ziele/entw'); bild('t-karte'); vor = J('rdWoche()'); click('[data-a=rdOpen]'); T = J('UI.rd'); a = T['a']; ids = J(f"rdIds('{a}')"); erste = J("[...document.querySelectorAll('.rdc [data-a=rdTap]')].slice(0, 3).map(b => b.dataset.id)")
    J(f"Store.put('devr:2027-W09:{a}', 'devr', {{ k: '{a}', date: '2027-03-02', u: ['{erste[0]}'], d: ['{erste[1]}'], ids: {json.dumps(ids)}, lv: {{}} }}); Store.patch('devp:{erste[0]}', 'devp', {{ lv: {{ ...devP('{erste[0]}').lv, {a}: 6 }} }}); RD.leer(); rdSheet()"); l0 = 6
    click(f'[data-a=rdTap][data-id="{erste[0]}"]'); ok(pg.locator(f'[data-id="{erste[0]}"] u').count() == 1, 'Hinweis +1 fehlt'); click(f'[data-a=rdTap][data-id="{erste[1]}"]'); click(f'[data-a=rdTap][data-id="{erste[2]}"]'); click(f'[data-a=rdTap][data-id="{erste[2]}"]'); bild('t-runde'); click('[data-a=rdSave]')
    ok(J(f"devP('{erste[0]}').lv.{a}") == l0, 'Level steigt ohne Bestätigung'); ok(J(f"devSuggest('{erste[0]}').some(x => x.a === '{a}' && x.dir === 1)"), 'Vorschlag für ein Level mehr fehlt'); ok(J(f"devZahl('{erste[1]}', '{a}')") == 0 and J(f"devZahl('{erste[2]}', '{a}')") == -1, 'runter und hoch'); ok(J('UI.rd.i') == 1, 'zweites Merkmal kommt nicht'); r = J(f"rdDa('{a}')"); ok(not r['lv'], f"{r['lv']}")
    J(f"rdStart('{T['th']}', 0)"); ruhe(); click(f'[data-a=rdTap][data-id="{erste[0]}"]'); click(f'[data-a=rdTap][data-id="{erste[0]}"]'); click('[data-a=rdSave]'); ok(J(f"devP('{erste[0]}').lv.{a}") == l0 and J(f"devZahl('{erste[0]}', '{a}')") == 1, f"Korrektur nimmt das Level nicht zurück: {J(f'''devP('{erste[0]}').lv.{a}''')} {J(f'''devMarks('{erste[0]}','{a}')''')}")
    for _ in range(12):
        if not offen(): break
        click('#sheet [data-a=rdSave]')
    ok(J('rdOffen().length') == 0 and J('rdWoche()') == vor, f"Woche nicht fertig oder Auswahl springt: {vor} {J('rdWoche()')}"); (zu() if offen() else None)
    J("Store.put('devr:x1:acc', 'devr', { k: 'acc', date: '2027-02-22', u: [], d: ['player:t5'], ids: ['player:t5'] }); Store.put('devr:x2:acc', 'devr', { k: 'acc', date: '2027-03-01', u: [], d: ['player:t5'], ids: ['player:t5'] }); RD.leer()"); ok(J("devSuggest('player:t5').some(x => x.a === 'acc' && x.dir === -1)"), 'Rückschritt wird nicht als Frage vorgeschlagen')
    weg('#/heute'); weg('#/mehr/ziele/entw'); click('[data-a=rdWahl]'); bild('t-wahl'); frei = J("THEMEN.find(t => !rdWoche().includes(t.k)).k"); click(f'[data-a=rdWTap][data-k={frei}]'); click('[data-a=rdWSave]'); ok(frei in J('rdWoche()') and J("fahrplan().w.slice(2).every(w => !w.l.includes('" + frei + "'))"), 'eigene Wahl'); click('.rdk summary'); bild('t-fahrplan', True); click('[data-a=rdWahl]'); click('[data-a=rdAuto]'); ok(J("weekData(D.week(D.today()).key).rd") is None, 'automatisch')

    # ── Entwicklungsplan ──
    S('Plan'); weg('#/mehr/weg'); bild('p-seite', True); click('.wgp [data-a=ipOpen]'); pid = J('UI.ip.player'); neuB = J(f"ipRang('{pid}').ba[2]"); click(f'[data-a=ipSet][data-k=ba][data-v={neuB}]'); ok(pg.input_value('#ip-heim') == J(f"AUFTRAG['{neuB}'][1]"), 'Aufträge wechseln nicht mit'); pg.fill('#ip-ziel', 'Mutiger nach vorn spielen'); bild('p-neu'); click('[data-a=ipSave]'); x = J(f"ipAkt('{pid}')"); ok(x and x['ba'] == neuB and x['ziel'].startswith('Mutiger') and J(f"devFocus('{pid}')") == [neuB], f'{x}'); bild('p-plan')
    ok(not re.search(r'Level|\d ?/ ?10', J(f"ipText(Store.get('{pid}'), ipAkt('{pid}'))")), 'Level im Text'); click('[data-a=paPlan]'); pg.wait_for_timeout(300); bild('p-pdf'); zu()
    J(f"Store.patch('{x['id']}', 'idp', {{ date: '2027-01-30' }})"); ok(J(f"ipDue('{pid}')"), 'nach sechs Wochen nicht fällig'); J(f"ipSheet('{pid}')"); ruhe(); click('[data-a=ipFazit][data-v=nein]'); ok(J('UI.ip.ba') == neuB, 'nicht geschafft: Baustelle bleibt nicht'); click('[data-a=ipSave]'); ok(J(f"ipOf('{pid}').length") == 2 and J(f"bauCount('{pid}', '{neuB}')") == 2, 'Verlauf'); zu()
    J(f"gsSheet('{J('players()[3].id')}')"); ruhe(); ok(pg.locator('#sheet .ipc').count() == 1, 'Plan fehlt im Gespräch'); click('#sheet .sheet-foot [data-a=gsTab]'); pg.fill('#gs-gut', 'Läuft gut'); click('#sheet [data-a=gsSave]'); ruhe(); ok(J('UI.ip && UI.ip.player') == J('players()[3].id'), 'nach dem Gespräch kommt kein Plan'); click('[data-a=ipSave]'); zu(); J(f"devPlayerView('{pid}', 'entw')"); ruhe(); ok(pg.locator('#sheet .ipc').count() == 1, 'fehlt am Spieler'); bild('p-spieler'); zu()

    # ── Individualfenster ──
    S('Individual'); w = J('soWochen().neu'); J(f"dayPopup('{w}', 2)"); ruhe(); click('[data-a=ivOpen]'); g = J('UI.iv.g'); al = [i for q in g for i in q['ids']]; ok(len(al) == 26 and len(set(al)) == 26 and 2 <= len(g) <= 5 and min(len(q['ids']) for q in g if q['k'] != 'tw') >= 3, f"{[(q['k'], len(q['ids'])) for q in g]}"); bild('i-gruppen'); click('[data-a=ivTap]'); ok(sum(len(q['ids']) for q in J('UI.iv.g')) == 26, 'Spieler verloren'); click('[data-a=ivSave]'); ok(J(f"ivGr(weekData('{w}').days[2]).length") == len(g), 'nicht gespeichert'); bild('i-tag'); zu()

    # ── Sonntag ──
    S('Sonntag'); weg('#/heute'); ok('Sonntag-Durchlauf' in pg.inner_text('.jz'), 'nicht in Jetzt dran'); bild('s-kabine'); click('.jz [data-a=soOpen]'); ok(J("Modal.kind") == 'so' and pg.locator('#modal .sotabs button').count() == 3, 'Pop-up'); bild('s-1'); click('#modal .sow'); bild('s-2'); n0 = J('soZahl(soTeile()).ok'); click('#modal [data-a=soTalks]'); tk = J(f"weekData('{w}').talks"); ok(sorted(len(v) for v in tk.values()) == [2, 2, 2], f'Gespräche {tk}'); ok(J('soZahl(soTeile()).ok') == n0 + 1, 'Haken fehlt')
    click('#modal [data-a=ipOpen]'); ok(offen() and J('Modal.isOpen()'), 'Plan öffnet nicht über dem Pop-up'); J('Sheet.close()'); ruhe(); ok(J("Modal.isOpen() && Modal.kind") == 'so', 'zurück im Pop-up'); click('#modal .sow'); (None if J(f"weekData('{w}').phase") == 'GBB' else click('#modal [data-a=soPh][data-v=GBB]')); ok(J(f"weekData('{w}').phase") == 'GBB' and pg.locator('#modal .soph .on').count() == 1, 'Schwerpunkt'); bild('s-3'); rollen('#modal .mdl-b', 900); bild('s-3b'); click('#modal [data-a=soZettel]'); pg.wait_for_timeout(300); ok(pg.locator('#pa-v canvas').count() == 1, 'Zettel'); J('Sheet.close()'); ruhe(); click('#modal .sow'); ok(not J('Modal.isOpen()') and J(f"weekData('{w}').soOk") == '2027-03-14', 'Abschluss'); ok('Sonntag-Durchlauf' not in (pg.inner_text('.jz') if pg.locator('.jz').count() else ''), 'kommt gleich wieder'); weg('#/mehr/sonntag'); bild('s-seite', True)

    # ── Papiere ──
    S('Papiere'); J(f"setDay('{w}', 2, {{ blocks: [{{ k: 'akt', items: [{{ id: 'exercise:t1', min: 15 }}] }}, {{ k: 'uebung', items: [{{ id: 'exercise:e2', min: 15 }}] }}, {{ k: 'spiel', items: [{{ id: 'exercise:e1', min: 25 }}] }}] }}); Store.put('setting:prinzipien', 'setting', {{ GBB: [['Erst stellen', 'Seitlich, tief, dann erst zupacken', 'Stell!'], ['Zusammen schieben', 'Bewegen, solange der Ball rollt', 'Schieb!'], ['Mitte zu', 'Passwege im Zentrum zuerst schließen', '']] }})"); weg('#/mehr/papiere'); bild('d-seite')
    def pdf(n):
        s = J("(async () => { await paWappen(); const { bl, t } = paBauen(), a = new Uint8Array(await paPdf(bl, t).arrayBuffer()); let s = ''; a.forEach(x => s += String.fromCharCode(x)); return btoa(s); })()"); raw = base64.b64decode(s); ok(raw.startswith(b'%PDF-1.4') and raw.rstrip().endswith(b'%%EOF'), 'kein PDF'); x = int(raw.rsplit(b'startxref\n', 1)[1].split()[0]); ok(raw[x:x + 4] == b'xref', 'Verzeichnis falsch'); ok(all(raw[int(o):].startswith(b'%d 0 obj' % (i + 1)) for i, o in enumerate(re.findall(rb'(\d{10}) 00000 n', raw[x:]))), 'Objekte verschoben'); ok(b'NaN' not in raw and b'undefined' not in raw, 'kaputte Zahlen'); (OUT and Path(f'{OUT}/{n}.pdf').write_bytes(raw))
        ho = J("Math.max(...paBauen().bl.flatMap(b => b.o.map(e => e.k === 't' ? e.y : e.k === 'r' ? e.y + e.h : 0)))"); ok(ho <= 842, f'{n}: läuft unten raus ({ho})'); re_ = J("Math.max(...paBauen().bl.flatMap(b => b.o.filter(e => e.k === 't').map(e => e.x + paBreit(e.s, e.f, e.g))))"); ok(re_ <= 566, f'{n}: läuft rechts raus ({re_})'); return raw
    click('[data-a=paOpen][data-k=woche]'); pg.wait_for_timeout(250); bild('d-woche'); pdf('woche'); zu(); click('[data-a=paOpen][data-k=monat]'); pg.wait_for_timeout(250); bild('d-monat'); pdf('monat'); click('[data-a=paNav][data-d="1"]'); pdf('monat2'); ok('Trainermeeting' not in J("paMonat('2027-03')[0].o.filter(e => e.k === 't').map(e => e.s).join(' ')"), 'Meeting im Monatsplan'); zu()
    click('[data-a=paOpen][data-k=bogen]'); pg.wait_for_timeout(250); bild('d-bogen')
    for art in ('alt', 'neu', 'app'):
        for v in ('feld', 'tw'): J(f"UI.pa = {{ k: 'bogen', v: '{v}', art: '{art}' }}"); pdf(f'bogen-{art}-{v}'); tt = J("paBauen().bl[0].o.filter(e => e.k === 't').map(e => e.s).join('|')"); ok('Level' not in tt, 'Level im Bogen'); ok(J("paBauen().bl[0].o.filter(e => e.k === 'r' && ((e.w === 48 && e.h === 16) || (e.w === 34 && e.h === 18) || (e.w === 14 && e.h === 14 && e.x === 204))).length") == 28, f'{art} {v}: nicht 28 Merkmale')
    J("UI.pa = { k: 'bogen', v: 'alle', art: 'app' }"); ok(J('paBauen().bl.length') == 26, 'Bögen für alle'); zu(); J(f"UI.pa = {{ k: 'plan', v: '{pid}' }}"); pdf('plan'); ok(J("paTxt('Yiğit Šabić − ł 😀')") == 'Yigit Šabic – l ', 'Sonderzeichen')

    # ── Coaching je Übung ──
    S('Coaching'); ok(J("[...Store.all('exercise'), ...GF.map(g => ({ id: gfId(g.k), name: g.n, phases: g.p, tphases: [g.t], setup: g.setup, rules: g.rules, coach: g.coach, provo: g.provo }))].every(e => ucPhasen(e).length && ucPhasen(e).every(k => ucPunkte(e, k).l.length >= 3) && ucLeiter(e).length === 5 && ucVari(e).length >= 4)"), 'nicht jede Übung hat Punkte, Stufen und Varianten')
    ok(J("ucPhasen(Store.get('exercise:e1')).join()") == 'UBG,UBV', 'Gegenseite fehlt'); ok(J("ucPunkte(Store.get('exercise:e2'), 'EBB').l[0][0]") == 'Pass scharf in den Fuß', 'eigener Punkt nicht zuerst'); J("exerciseDetail('exercise:e1')"); ruhe(); ok(pg.locator('#sheet .ucl li').count() >= 4, 'Punkte'); bild('c-uebung'); click('#sheet [data-a=ucPh][data-v=UBV]'); ok('Sechs' in pg.inner_text('#sheet .ucl') or 'Jagen' in pg.inner_text('#sheet .ucl'), 'Ballverlust'); rollen('#sheet .sheet-body', 420); bild('c-uebung2'); click('#sheet [data-a=ucSt][data-i="1"]'); ok(J("Store.data('exercise:e1').stNr") == 1, 'Stufe'); click('#sheet [data-a=ucEdit]'); bild('c-anpassen'); pg.locator('#sheet textarea').first.fill('Nur ein Punkt | Los!'); click('#sheet [data-a=formSave]'); ok(J("ucPunkte(Store.get('exercise:e1'), 'UBG').l") == [['Nur ein Punkt', 'Los!']] and not J("(Store.data('exercise:e1').ckp || {}).UBV") and not J("Store.data('exercise:e1').leiter"), 'Anpassen speichert zu viel oder zu wenig'); zu()
    pg.context.close(); pg = neu(datetime(2027, 3, 16, 16, 30)); zu(); w = J('D.week(D.today()).key'); J(f"setDay('{w}', 2, {{ blocks: [{{ k: 'akt', items: [{{ id: 'exercise:e2', min: 15 }}] }}, {{ k: 'spiel', items: [{{ id: 'exercise:e1', min: 25 }}] }}], indi: {{ min: 12, g: ivVorschlag(players().map(p => p.id)) }} }})"); weg(f'#/training/platz/{w}/2'); bild('c-platz', True); click('[data-a=pzStep][data-d="1"]')
    click('[data-a=stufe][data-r=l]'); ok('Tor zählt doppelt' in pg.inner_text('.stf-v'), 'eigene Provokation nicht zuerst'); ok('Stufe 3 von 5' in pg.inner_text('.stf-v'), 'nächste Stufe fehlt'); bild('c-platz2', True); k_ = pg.locator('.stf-v button:has-text("Stufe 3 von 5")'); neuT = k_.locator('b').inner_text(); k_.click(); ruhe(); e = J("Store.data('exercise:e1')"); ok(e['stufe'][0] == dict(date='2027-03-16', r='l', t=neuT) and e['stNr'] == 2, f"{e.get('stufe')} {e.get('stNr')}"); click('[data-a=stufe][data-r=s]'); ok('Stufe 2 von 5' in pg.inner_text('.stf-v'), 'eine Stufe zurück')

    # ── Nutzung und Rollen ──
    S('Nutzung'); weg('#/mehr/nutzung'); N = J('Nutz.get()'); ok(N['s'].get('mehr/nutzung', 0) >= 1 and not any(re.search(r'\d|:', k) for k in N['s']), f"{N['s']}"); bild('n-nutzung', True); weg('#/mehr'); bild('n-menue', True); ok('Nutzung' not in pg.inner_text('#view'), 'Nutzung soll noch nicht im Menü stehen'); ok(not J('nutzDran()'), 'Auswertung zu früh')
    J("ROLE = 'viewer'"); weg('#/mehr/weg'); weg('#/heute'); ok('Sonntag-Durchlauf' not in pg.inner_text('#view'), 'Co-Trainer sieht den Durchlauf'); J("ROLE = 'owner'"); ok(not J("JSON.stringify(typeof spTermine === 'function' ? spTermine() : '').match(/promise|devr|idp|talks|zettel|indi/)"), 'internes auf der Spieler-Seite')
    pg.context.close(); pg = neu(datetime(2027, 4, 29, 10, 0)); zu(); ok(any('App-Nutzung' in str(x) for x in J("Object.values(todoData()).map(x => JSON.stringify(x))")), 'Ende April fehlt die Erinnerung')
    b.close()
if schwach: print('Schwacher Kontrast:', *[f'  {k} → {v}' for k, v in list(schwach.items())[:40]], sep='\n')
print('\n'.join(dict.fromkeys(errors)) or 'OK – Verschieben, Themen, Pläne, Individualfenster, Sonntag, Papiere, Coaching je Übung, Nutzung'); sys.exit(bool(errors))
