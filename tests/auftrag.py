"""Test zu Version 5.5: Turniertag, Beweis-Treppe, Aufträge im Spiel, Heute im Blick, Pläne für alle, Block-Vorschau. Nur erfundene Daten.
Aufruf: python3 tests/auftrag.py [Ordner für Bilder] [--dunkel] [--breit] [--kontrast]"""
import base64, re
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
extra = json.loads(seed)
KAD = [f'player:t{i}' for i in range(10)]
extra += [dict(id=i, kind=k, data=d) for i, k, d in [
    *[(f'game:lv{i}', 'game', dict(opponent=f'SV Probe {i}', date='2027-04-03', type='LV', kickoff=f'{9 + i}:30', meet='09:45' if i == 1 else '', squad=[f'player:t{x}' for x in range(18)] if i == 1 else [])) for i in (1, 2, 3)],
    ('game:tur', 'game', dict(opponent='Hallencup Musterstadt', date='2027-03-20', type='Turnier', kickoff='10:00', meet='09:15', venue='Halle 1, Musterstadt', squad=KAD)),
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

    # ── Pläne: Vorschläge für alle, Treppe, ändern ──
    S('Pläne'); weg('#/mehr/weg'); ok(pg.locator('.vsc').count() == 1, 'Vorschau fehlt'); n = J('aleIds().length'); click('[data-a=alleOpen]'); bild('a-alle'); click('[data-a=alleSave]'); ok(J("players().filter(p => ipAkt(p.id)).length") == n and J("players().filter(p => (ipAkt(p.id) || {}).vor).length") == n, 'nicht für alle'); ok(J('aleIds().length') == 0 and pg.locator('[data-a=alleOpen]').count() == 0, 'Knopf bleibt'); bild('a-seite', True)
    pid = 'player:t3'; J(f"ipSheet('{pid}')"); ruhe(); ok('besprich' in pg.inner_text('#sheet').lower(), 'Hinweis fehlt'); click('#sheet .warnbox [data-a=ipEdit]'); ba = J(f"ipRang('{pid}').ba[1]"); click(f'[data-a=ipSet][data-k=ba][data-v={ba}]'); ok(pg.input_value('#ip-satz') == J(f"WENN['{ba}']"), 'Satz wechselt nicht mit'); pg.fill('#ip-ziel', 'Ruhiger am Ball'); bild('a-aendern'); nV = J("Store.all('idp').length"); click('[data-a=ipSave]'); x = J(f"ipAkt('{pid}')"); ok(J("Store.all('idp').length") == nV and x['ba'] == ba and not x['vor'] and x['ziel'] == 'Ruhiger am Ball' and x['date'] == '2027-03-14', f'{x}')
    st = lambda i=pid: J(f"tpStufe('{i}', ipAkt('{i}'))"); ok(st() == 0, 'Start'); click('[data-a=tpSet][data-s="2"]'); ok(st() == 0 and len(J(f"ipAkt('{pid}').beo")) == 1, f'einmal gesehen darf nicht zählen: {st()}'); click('[data-a=tpSet][data-s="2"]'); ok(J(f"ipAkt('{pid}').beo.length") == 0, 'zurück'); bild('a-treppe'); ok(J("[...DEVK, ...DEV_TW_ONLY.map(x => x[0])].every(k => WENN[k] && /dann|denn|bin ich|passe/.test(WENN[k]))"), 'Satz fehlt'); ok('Dein Satz' in J(f"ipText(Store.get('{pid}'), ipAkt('{pid}'))"), 'Satz im Text'); J(f"UI.pa = {{ k: 'plan', v: '{pid}' }}"); ho = J("Math.max(...paBauen().bl.flatMap(b => b.o.map(e => e.k === 't' ? e.y : e.k === 'r' ? e.y + e.h : 0)))"); ok(ho <= 842, f'PDF läuft raus ({ho})'); zu()
    J("gsSheet('player:t5')"); ruhe(); click('#sheet .sheet-foot [data-a=gsTab]'); pg.fill('#gs-gut', 'Gut'); click('#sheet [data-a=gsSave]'); ok(J("UI.ip && UI.ip.player === 'player:t5' && !!UI.ip.id"), 'nach dem Gespräch kommt der Vorschlag nicht zum Anpassen'); click('[data-a=ipSave]'); ok(not J("ipAkt('player:t5').vor"), 'bleibt Vorschlag'); zu()

    # ── Im Training: drei im Blick ──
    S('Blick'); pg.context.close(); pg = neu(datetime(2027, 3, 16, 16, 30)); zu(); J("players().filter(p => devP(p.id)).forEach((p, i) => Store.put('idp:x' + i, 'idp', { ...ipNeu(p.id), date: '2027-03-14', fazit: '' }))"); w = J('D.week(D.today()).key'); J(f"setDay('{w}', 2, {{ blocks: [{{ k: 'spiel', items: [{{ id: 'exercise:e1', min: 25 }}] }}] }})"); weg(f'#/training/platz/{w}/2'); b3 = J(f"blickIds('{w}', 2)"); ok(len(b3) == 3 and pg.locator('.blick section').count() == 3, f'{b3}'); click('.blick [data-a=blickSet][data-s="3"]'); click('.blick section:nth-child(2) [data-s="0"]'); ok(st(b3[0]) == 0 and J(f"tpStand('{b3[0]}', ipAkt('{b3[0]}')).off[3]") == 1 and st(b3[1]) == 0, 'einmal im Training gesehen'); ok(J(f"blickIds('{w}', 2)") == b3, 'Auswahl springt beim Antippen'); bild('a-blick', True); ok(not set(J(f"blickIds('{w}', 4)")) & set(b3[:2]), 'Donnerstag kommen dieselben')

    # ── Auf Papier: Der Zettel hält die drei fest, der Platz-Modus zeigt dieselben. Zwei Zettel an zwei Tagen heben die Stufe, einer nicht ──
    S('Zettel'); haupt, pg = pg, neu(datetime(2027, 3, 16, 16, 30)); zu(); J("players().filter(p => devP(p.id)).forEach((p, i) => Store.put('idp:x' + i, 'idp', { ...ipNeu(p.id), date: '2027-03-14', fazit: '' }))"); J(f"setDay('{w}', 4, {{ blocks: [{{ k: 'spiel', items: [{{ id: 'exercise:e1', min: 25 }}] }}] }})"); J(f"ztHalten('{w}', 4)"); bl = J(f"weekData('{w}').days[4].teams.bl"); q = bl[0]; J(f"Store.patch(ipAkt('{q}').id, 'idp', {{ start: undefined, tr: {{ s: 2, d: '2027-03-13' }} }})"); weg('#/heute'); weg(f'#/training/platz/{w}/4'); ok(len(bl) == 3 and pg.evaluate("[...document.querySelectorAll('.blick section [data-s=\"3\"]')].map(x => x.dataset.p)") == bl, f'Platz-Modus zeigt andere: {bl}')
    def ueb(k, d, tag): pg.clock.set_system_time(datetime(2027, 3, tag, 21, 0)); J(f"znStart('{k}', {d})"); ruhe(); click(f'.znbl [data-id="{q}"][data-s="3"]'); click('[data-a=znSave]'); zu()
    ok(st(q) == 2, f'Start {st(q)}'); ueb(w, 4, 18); ok(st(q) == 2 and J(f"tpStand('{q}', ipAkt('{q}')).off[3]") == 1, f'ein Zettel hebt schon: {st(q)}'); ueb(w, 4, 18); ok(J(f"weekData('{w}').days[4].tp['{q}'] ?? null") is None, 'Zurücknehmen'); ueb(w, 4, 18); nw = J(f"D.week(D.add(D.fromKey('{w}'), 7)).key"); J(f"setDay('{nw}', 2, {{ blocks: [{{ k: 'spiel', items: [{{ id: 'exercise:e1', min: 25 }}] }}], teams: {{ bl: ['{q}'] }} }})"); ueb(nw, 2, 23); ok(st(q) == 3, f'zwei Zettel an zwei Tagen: {st(q)}'); ok(q not in J(f"blickIds('{nw}', 4)"), 'gerade gesehen und gleich wieder dran'); pg.context.close(); pg = haupt

    # ── Aufträge im Spiel ──
    S('Auftrag'); g = 'game:auf'; J(f"Store.put('{g}', 'game', {{ opponent: 'SV Auftrag', date: '2027-03-16', kickoff: '18:30', type: 'Liga', squad: players().slice(0, 14).map(p => p.id) }})"); weg(f'#/spiele/{g}'); ok(pg.locator('.aufd').count() == 1, 'fehlt vor dem Spiel'); click('.aufd summary'); ok(pg.locator('.aufd .auf').is_visible(), 'klappt nicht auf'); bild('a-auftrag', True); click('.aufd [data-a=aufTeilen]'); tx = J("(document.querySelector('#sheet textarea') || {}).value || document.querySelector('#sheet').innerText"); ok('Dein Satz' in tx and not re.search(r'Level|\d ?/ ?10|Baustelle', tx), tx); zu()
    J(f"Store.patch('{g}', 'game', {{ result: '2:1' }})"); weg('#/heute'); weg(f'#/spiele/{g}'); ok(pg.locator('.aufd .auf').is_visible(), 'offen gemerkt'); ids = J(f"aufIds(Store.get('{g}')).map(o => o.id)"); click('.aufd [data-a=aufSet][data-v=ja]'); click('.aufd section:nth-child(2) [data-v=nein]'); ok(J(f"Store.data('{g}').auft") == {ids[0]: 'ja', ids[1]: 'nein'} and st(ids[0]) == 0 and J(f"tpSelbst('{ids[0]}', ipAkt('{ids[0]}'))") == 1, 'Antwort des Spielers darf die Stufe nicht heben'); click('.aufd [data-a=aufSelbst]'); ok(J(f"tpStand('{ids[0]}', ipAkt('{ids[0]}')).off[4]") == 1, 'selbst gesehen'); click('.aufd [data-a=aufSelbst]'); bild('a-nachher', True); click('.aufd [data-a=aufSet][data-v=ja]'); ok(ids[0] not in J(f"Store.data('{g}').auft"), 'zurücknehmen'); J("aufSheet('game:auf')"); ruhe(); click('#sheet [data-a=aufSet][data-v=teils]'); ok(offen() and J(f"Store.data('{g}').auft")[ids[0]] == 'teils', 'im Fenster'); bild('a-fenster'); zu()
    J("ROLE = 'viewer'"); weg('#/mehr/weg'); weg(f'#/spiele/{g}'); J(f"ipSheet('{ids[0]}')"); ruhe(); ok(pg.locator('#sheet [data-a=ipEdit], #sheet [data-a=tpSet]').count() == 0, 'Co-Trainer kann Pläne ändern'); zu(); J("ROLE = 'owner'"); ok(not J("JSON.stringify(typeof spTermine === 'function' ? spTermine() : '').match(/auft|idp|\"tp\"|satz/)"), 'internes auf der Spieler-Seite')

    # ── Frage des Testspiels, Ursachen-Kette ──
    S('Frage'); J("Store.put('game:frg', 'game', { opponent: 'SV Labor', date: '2027-03-18', type: 'Test', kickoff: '18:30' })"); weg('#/spiele/game:frg'); bild('a-frage', True); click('.frk [data-a=frSet]'); ok(J("!!Store.data('game:frg').frage"), 'Frage'); J("Store.patch('game:frg', 'game', { result: '0:3' })"); weg('#/heute'); weg('#/spiele/game:frg'); click('.frk [data-a=frAntw][data-v=teils]'); ok(J("Store.data('game:frg').antw") == 'teils', 'Antwort'); click('[data-a=frEdit]'); ok(pg.locator('#sheet textarea').count() == 1, 'Lehre fehlt'); pg.locator('#sheet textarea').fill('Torwart mehr einbinden'); click('#sheet [data-a=formSave]'); ok(J("Store.data('game:frg').antwT") == 'Torwart mehr einbinden', 'Lehre'); bild('a-frage2', True)
    ok(J("Object.entries(KETTE).every(([k, l]) => (DEVA[k] || k) && l.every(x => AUFTRAG[x] && x !== k))"), 'Kette'); J("UI.ip = ipNeu('player:t7'); AX.ipSet({ dataset: { k: 'ba', v: UI.ip.ba === 'sp' ? 'lp' : 'sp' } })"); ruhe(); n = pg.locator('#sheet .ktt button').count(); ok(n >= 1, 'Kette leer'); bild('a-kette'); v = pg.locator('#sheet .ktt button').first.get_attribute('data-v'); click('#sheet .ktt button'); ok(J('UI.ip.ba') == v and pg.input_value('#ip-train') == J(f"AUFTRAG['{v}'][0]"), 'Ursache übernehmen'); zu()

    # ── Ferien: keine Themen, Vorschau auf den nächsten Block ──
    S('Ferien'); J("(() => { Store.put('setting:holidays', 'setting', { days: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [D.add('2027-03-15', i), true])) }); })()"); J("['devr'].flatMap(k => Store.all(k)).length"); ok(J("wegTr(D.week(D.today()).key)") == J("rdWoche().length > 0"), f"{J('rdWoche()')}"); weg('#/heute'); weg('#/mehr/weg'); bild('a-ferien', True)

    pg.context.close(); pg = neu(datetime(2027, 3, 20, 9, 30)); zu()
    # ── Turnier: ein Eintrag, mehrere Spiele ──
    S('Turnier'); d = '2027-03-20'; bild('i-kabine-turnier', True); ok(not pg.locator('[data-h="#/spiele/turnier/2027-03-20"]').count(), 'neuer Turnierplan wird noch angeboten'); weg('#/spiele/turnier/2027-03-20'); click('[data-a=ttNew]'); T = lambda: J(f"ttOf('{d}')")
    ok(len(T()['ids']) == 10 and T()['tw'] == KAD[:2] and len(T()['g']) == 4, f"Plan {T()['tw']}"); bild('i-turnier-vor', True)
    Z = J(f"(() => {{ const M = ttPlan(ttOf('{d}')).M; return Object.fromEntries(ttOf('{d}').ids.map(i => [i, Math.round(((M.feld[i] || 0) + (M.tor[i] || 0)) / 6000) / 10])) }})()")
    f = [v for k, v in Z.items() if k not in KAD[:2]]; ok(max(f) - min(f) <= 2, f'Plan ist unfair: {Z}'); ok(Z[KAD[0]] == Z[KAD[1]] == 20, f'Torhüter wechseln nicht: {Z}'); ok(abs(sum(Z.values()) - 4 * 10 * 5) < .5, f'Summe {sum(Z.values())}')
    v = T()['g'][0]['id']; a, bk = J(f"(() => {{ const s = ttPlan(ttOf('{d}')).P['{v}'][0]; return [s.on[0], ttPool(ttOf('{d}')).find(i => !s.on.includes(i) && i !== s.tw)] }})()"); click(f'.ttn-l [data-id="{a}"]'); click(f'.ttn-l.bank [data-id="{bk}"]'); ok(bk in T()['line']['on'] and a not in T()['line']['on'], 'Tausch vor Anpfiff')
    click('[data-a=ttStart]'); l = T()['g'][0]['log'][0]; ok(bk in l['on'] and len(l['on']) == 4 and l['tw'], f'Anpfiff {l}')
    pg.clock.run_for(125000); ok(pg.inner_text('#tt-w') == 'Jetzt wechseln', 'Wechsel nicht gemeldet: ' + pg.inner_text('#tt-w')); bild('i-turnier-live', True); click('[data-a=ttWechsel]'); lg = T()['g'][0]['log']; ok(len(lg) == 2 and len(set(lg[1]['on']) - set(lg[0]['on'])) >= 3, f'Wechsel {lg}')
    click('[data-a=ttTor][data-s=f]'); click('[data-a=ttTor][data-s=f]'); click('[data-a=ttTor][data-s=a]'); click('[data-a=ttTorWeg]'); ok((T()['g'][0]['f'], T()['g'][0]['a']) == (2, 0), 'Tore')
    raus = lg[1]['on'][0]; click(f'.ttz [data-id="{raus}"]'); x = T(); ok(raus in x['out'] and raus not in x['g'][0]['log'][-1]['on'] and len(x['g'][0]['log'][-1]['on']) == 4, 'Verletzter bleibt drin'); on = x['g'][0]['log'][-1]['on']; bank = J(f"ttPool(ttOf('{d}')).find(i => !{json.dumps(on)}.includes(i) && i !== '{l['tw']}')"); click(f'.ttg [data-id="{on[1]}"]'); click(f'.ttg [data-id="{bank}"]'); ok(bank in T()['g'][0]['log'][-1]['on'], 'Einzelwechsel')
    click('[data-a=ttPause]'); m1 = J(f"ttMs(ttOf('{d}').g[0])"); pg.clock.run_for(60000); ok(J(f"ttMs(ttOf('{d}').g[0])") == m1, 'Pause zählt weiter'); click('[data-a=ttPause]'); pg.clock.run_for(480000); click('[data-a=ttEnde]'); ok(T()['g'][0]['st'] == 'done', 'Abpfiff')
    ok(J("liveGame()") is None, 'zweite Live-Uhr geht auf'); pg.reload(); pg.clock.run_for(1500); weg(f'#/spiele/turnier/{d}'); ok(T()['g'][0]['st'] == 'done', 'Stand nach Neuladen weg')
    for i in range(3):
        click('[data-a=ttStart]')
        for _ in range(5): pg.clock.run_for(120000); (J("!!document.querySelector('[data-a=ttWechsel]')") and click('[data-a=ttWechsel]'))
        click('[data-a=ttEnde]')
    M = J(f"(() => {{ const t = ttOf('{d}'), M = ttMins(t); return t.ids.filter(i => !t.out.includes(i) && !t.tw.includes(i)).map(i => Math.round(M.feld[i] / 60000)) }})()"); ok(max(M) - min(M) <= 4, f'am Ende unfair: {M}'); bild('i-turnier-ende', True); click('[data-a=ttFin]'); g = J("Store.data('game:tur')"); ok(g.get('minsLen', 0) >= 39 and sum(g['mins'].values()) > 190, f"Übernahme {g.get('minsLen')} {sum(g.get('mins', {}).values())}"); ok(not J("minutesOf(Store.get('game:tur')).est"), 'Minuten gelten als geschätzt'); weg('#/kader/einsatz'); ok(len(pg.inner_text('#view')) > 50, 'Einsatz leer')
    S('LV'); weg('#/spiele/lv/2027-04-03'); bild('i-lv', True); weg('#/spiele/turnier/2027-04-03'); click('[data-a=ttNew]'); t = J("ttOf('2027-04-03')"); ok([q['gid'] for q in t['g']] == ['game:lv1', 'game:lv2', 'game:lv3'] and t['cnt'] == 11 and t['len'] == 30, f"{t['cnt']} {t['len']}"); bild('i-lv-plan', True)
    f = J("(() => { const t = ttOf('2027-04-03'), M = ttPlan(t).M; return t.ids.filter(i => !t.tw.includes(i)).map(i => M.feld[i] / 60000) })()"); ok(max(f) - min(f) <= 15, f'LV unfair: {f}')
    click('[data-a=ttStart]'); pg.clock.run_for(1000 * 60 * 30); click('[data-a=ttTor][data-s=f]'); click('[data-a=ttEnde]'); ok(J("Store.data('game:lv1').result") == '1:0', 'Ergebnis nicht im Spiel')
    b.close()
if schwach: print('Schwacher Kontrast:', *[f'  {k} → {v}' for k, v in list(schwach.items())[:40]], sep='\n')
print('\n'.join(dict.fromkeys(errors)) or 'OK – Turniertag, Treppe, Aufträge, Blick, Pläne für alle, Vorschau'); sys.exit(bool(errors))
