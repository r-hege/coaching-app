"""Test ab Version 5.0: Wochenplaner, Platz-Modus, Schnelleingabe, Verknüpfungen, Laptop-Ansicht. Nur erfundene Daten.
Aufruf: python3 tests/plan.py [Ordner für Bilder] [--dunkel] [--breit] [--kontrast]"""
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0].replace("ROOT = Path(__file__).resolve().parent.parent", "ROOT = Path(__file__).resolve().parent.parent")
exec(compile(_q, __file__, 'exec'))
NOW = datetime(2027, 3, 15, 10, 0)  # Montag nach dem Spiel, Trainings am Di, Do, Fr
extra = json.loads(seed)
extra += [dict(id=i, kind=k, data=d) for i, k, d in [
    ('exercise:e1', 'exercise', dict(name='6 gegen 6 Verschieben', setup='Spielform auf vier Tore, kompakt verschieben und zustellen', fit={'16': 3, '15': 2}, rating=4)),
    ('exercise:e2', 'exercise', dict(name='Passform Dreieck', setup='Übungsform Passspiel, Freilaufen', fit={'16': 2})),
    ('exercise:e3', 'exercise', dict(name='Konterspiel', setup='Umschaltspiel, Konter nach Ballgewinn auf Minitore', fit={'16': 3})),
    ('exercise:e4', 'exercise', dict(name='Ohne Text')),
    ('topic:t3', 'topic', dict(title='Kompaktheit im Block', area='mt', phases=['GBB'], order=3)), ('topic:t4', 'topic', dict(title='Absichern zu zweit', area='gt', phases=['GBB'], order=4)), ('topic:t5', 'topic', dict(title='1 gegen 1 defensiv', area='it', phases=['GBB'], order=5))]]
seed2 = json.dumps(extra)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium')); step = ['Start']
    def neu(now=NOW):
        ctx = b.new_context(viewport=dict(width=1440, height=900) if BREIT else dict(width=390, height=844), has_touch=not BREIT, is_mobile=not BREIT, device_scale_factor=1 if BREIT else 2, service_workers='block', color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE')
        ctx.route('**/*', local_only); ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(seed2)}); }}")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if m.type == 'error' and 'Failed to load' not in m.text else None); pg.on('dialog', lambda d: d.accept())
        pg.clock.install(time=now); pg.goto(URL); pg.clock.run_for(1500); return pg
    pg = neu()
    if pg.evaluate('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
    def S(n): step[0] = n
    def ok(c, m): (None if c else errors.append(f'{step[0]}: {m}'))
    def click(sel, n=0):
        try: pg.locator(sel).nth(n).click(timeout=4000); pg.clock.run_for(450)
        except Exception as e: errors.append(f'{step[0]}: Klick auf {sel} ging nicht'); OUT and pg.screenshot(path=f'{OUT}/fehler-{len(errors)}.png')
    def weg(h): pg.evaluate("h => { location.hash = h }", h); pg.wait_for_timeout(100); pg.clock.run_for(200)
    def zu(): pg.evaluate('Sheet.close()'); pg.wait_for_timeout(120); pg.clock.run_for(150)
    J = lambda s: pg.evaluate(s)
    def bild(n, full=False):
        pg.clock.run_for(400); pg.wait_for_timeout(200 if OUT else 0); w = J('document.documentElement.scrollWidth - innerWidth'); ok(w <= 1, f'{n} ragt {w}px über den Rand')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({n})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT: pg.screenshot(path=f'{OUT}/{n}.png', full_page=full)
    if J("!document.querySelector('#sheet').hidden"): zu()
    wk = J('D.week(D.today()).key')
    S('Kabine'); ok(pg.is_visible('.snf'), 'Schnelleingabe fehlt'); ok(pg.is_visible('.jzm'), 'Jetzt dran fehlt'); bild('p-kabine', True)
    S('Grundformen'); weg('#/training/grundformen'); ok(J('GF.length') >= 35, 'zu wenige'); ok(J("GF.every(g => g.setup && g.rules && exLines(g.coach).length === 3 && g.mat && g.p.every(x => FOCUS[x] || x === 'FUN'))"), 'unvollständig'); ok(J("GP5.every(k => ['uebung', 'spiel', 'abschluss'].every(t => GF.some(g => g.t === t && g.p.includes(k))))"), 'nicht jede Spielphase hat Übung, Spielform und Abschluss')
    ok(J("GF.every(g => g.s.el.split(' ').every(e => /^[abnkocmgz>~|_-]/.test(e) && (e[0] === '|' || e[0] === '_' || e.slice(1).split(',').length >= 2)) && !/NaN|undefined/.test(gfSvg(g)))"), 'Skizze fehlerhaft'); bild('p-grundformen', True); click('[data-a=gfOpen]', 13); bild('p-grundform'); zu()
    S('Woche'); weg('#/training/woche'); ok(pg.is_visible('.plcard'), 'Kachel fehlt'); bild('p-woche'); n0 = J("Store.all('exercise').length"); click('.plcard'); bild('p-plan', True)
    P = J("UI.pl.days.map(x => ({ d: x.d, k: x.tag.k, top: x.topic && x.topic.id, sum: plSum(x), n: x.blocks.map(b => b.l.length), ids: x.blocks.map(b => b.l[b.i] && b.l[b.i].x.id) }))")
    ok(len(P) == 3, f'{len(P)} Tage statt 3'); ok(all(x['sum'] == 90 for x in P), f"Minuten {[x['sum'] for x in P]}"); ok(all(all(x['ids']) for x in P), 'Block ohne Übung'); al = [i for x in P for i in x['ids'][:-1]]; ok(len(set(al)) == len(al), 'Übung doppelt'); tp = [x['top'] for x in P if x['top']]; ok(len(set(tp)) == len(tp), 'Thema doppelt')
    ok(J("Store.all('exercise').length") == n0, 'schon vor dem Übernehmen gespeichert'); click('[data-a=plPh][data-v=GBB]'); ok(J('UI.pl.F.ph') == 'GBB', 'Schwerpunkt wechselt nicht'); ok('exercise:e1' in J("UI.pl.days.flatMap(x => x.blocks.map(b => b.l[0].x.id))"), 'eigene passende Übung fehlt')
    v = J('UI.pl.days[0].blocks[0].l[1].x.id'); click('[data-a=plSwap]'); ok(J('UI.pl.days[0].blocks[0].l[UI.pl.days[0].blocks[0].i].x.id') == v, 'Tauschen'); click('[data-a=plShow]'); bild('p-plan-detail'); zu(); click('[data-a=plTog]', 1); click('[data-a=plBau]'); ok(J('UI.pl.bau') == 'dfb', 'DFB-Aufbau'); click('[data-a=plBau]'); click('[data-a=plPh][data-v=GBB]')
    click('[data-a=plTake]'); W = J(f"weekData('{wk}')"); ok(W['phase'] == 'GBB', 'Schwerpunkt nicht gesetzt'); ok(all(len([i for q in W['days'][str(d)]['blocks'] for i in q['items']]) >= 4 for d in (2, 4, 5)), 'Blöcke leer'); ok(W['days']['2']['topics'] == ['topic:t3'] or len(W['days']['2']['topics']) == 1, 'Thema fehlt'); ok(J("Store.all('exercise').some(e => e.gf)"), 'Grundform nicht übernommen'); bild('p-woche-geplant', True)
    ok(J("Object.values(weekData('%s').days).filter(d => d.att).length === 0 && Store.all('week').length > 5" % wk), 'andere Daten verändert'); click('#undo'); ok(not J(f"trainingPlanned((weekData('{wk}').days || {{}})[2] || {{}})"), 'Rückgängig nimmt die Woche nicht zurück'); ok(J("Store.all('exercise').length") == n0, 'Rückgängig lässt Übungen stehen')
    S('Einzelner Tag'); weg('#/training/woche'); click('[data-a=tdayOpen]'); click('[data-a=plDay]'); ok(J('UI.pl.days.length') == 1, 'nicht genau ein Tag'); click('[data-a=plTake]'); pg.clock.run_for(300); ok(J("Sheet.kind") == 'tday', 'Pop-up fehlt'); bild('p-tag'); zu()
    S('Periodisierung'); weg('#/training/periodisierung'); pg.clock.run_for(200); ok(J('location.hash') == '#/saison/periodisierung', 'leitet nicht in die Saison'); ok(pg.locator('main > .seg button', has_text='Periodisierung').count() == 0 or 'saison' in J('document.body.dataset.tab'), 'noch im Training')
    S('Schnelleingabe'); weg('#/heute'); click('[data-a=snOpen]'); bild('p-schnell-leer')
    f = lambda t: J(f"snParse({json.dumps(t)}).map(x => [x.l, x.s])")
    for t, l, s in [('Abo und Belux fehlen Freitag', 'Fehlt im Training', 'Abo, Belux · Freitag'), ('Elvor ist krank', 'Fehlt im Training', 'Elvor · Dienstag'), ('Samstag 3:1 gewonnen', 'Ergebnis', 'SV Muster (13.03.) · 3:1'), ('gegen Muster 1:3 verloren', 'Ergebnis', '1:3'), ('Morgen nur 14 Spieler', 'Spielerzahl', '14 Spieler · Dienstag'), ('Erinnere mich Donnerstag an die Trikots', 'Erinnerung', 'Die Trikots · Donnerstag'),
                    ('Trainermeeting Montag um 19 Uhr', 'Trainermeeting', '19:00'), ('Schwerpunkt nächste Woche U-', 'Wochenschwerpunkt', 'U−'), ('Training Donnerstag fällt aus', 'Training absagen', 'Donnerstag'), ('Gorin war Freitag richtig stark', 'Stark im Training', 'Gorin'), ('Dorix kann am Sonntag nicht spielen', 'Fehlt im Spiel', 'Dorix'), ('Neue Ecken-Variante ausprobieren', 'Notiz', 'Neue Ecken'), ('Erinnere mich morgen, Abo anzurufen, weil er fehlt', 'Erinnerung', 'Abo anzurufen'), ('In Freiburg gab es gute Ideen', 'Notiz', 'Freiburg'), ('Elternabend 25.3. 18:30 Uhr', 'Elterngespräch', '18:30')]:
        r = f(t); ok(len(r) == 1 and r[0][0] == l and s in r[0][1], f'„{t}“ → {r}')
    ok(len(f('Abo fehlt Dienstag. Samstag 2:0 gewonnen\nTrikots waschen morgen')) == 3, 'trennt nicht'); pg.fill('#sn-t', 'Abo ist krank Dienstag\nSamstag 3:1 gewonnen\nIdee: neue Ecke'); pg.clock.run_for(100); bild('p-schnell'); click('[data-a=snOff]', 2); click('[data-a=snGo]')
    w = J(f"weekData('{wk}').days[2]"); ok(w.get('vorab') == [pid(0)], 'Absage nicht gespeichert'); ok('krank' not in J("JSON.stringify([...Store.items.values()])"), 'Grund gespeichert'); ok(J("Store.data('game:live').result") == '3:1', 'Ergebnis nicht gespeichert'); ok(J("Store.all('note').length") == 0, 'abgewählte Zeile gespeichert')
    S('Roter Faden'); weg('#/spiele/' + 'game%3Alive'); ok(pg.is_visible('.fkc'), 'Karte fehlt'); click('[data-a=fkSet][data-v=nein]'); ph = J("weekData(D.week('2027-03-13').key).phase"); ok(J(f"weekSuggest('{wk}').ph") == ph, 'Vorschlag folgt nicht'); pg.locator('.fkc').scroll_into_view_if_needed(); bild('p-faden')
    S('Einordnen'); weg('#/training/uebungen'); bild('p-uebungen'); click('[data-a=eoAlle]'); bild('p-einordnen'); click('[data-a=eoAGo]'); ok((J("Store.data('exercise:e1').tphases") or []) == ['spiel'], 'nicht eingeordnet'); ok(not (J("Store.data('exercise:e4').tphases") or []), 'Unklares eingeordnet')
    S('Gespräch'); weg('#/mehr/gespraeche'); bild('p-gespraeche'); click('[data-a=gsPrep]', 2); bild('p-gespraech'); pg.locator('#sheet input[type=text], #sheet input:not([type])').first.fill('Schwacher Fuß'); pg.locator('#sheet .segf label', has_text='4 Wochen').click(); click('[data-a=formSave]'); ok(J("Store.all('talk').length") == 1, 'nicht gespeichert'); ok(J("Store.all('reminder').some(r => /nachfragen/.test(r.title))"), 'Erinnerung fehlt')
    J("devPlayerView(Store.all('talk')[0].player, 'training')"); ok('Schwacher Fuß' in pg.inner_text('#sheet'), 'steht nicht im Profil'); zu()
    S('Platz-Modus'); weg('#/training/woche'); click('.plcard'); click('[data-a=plTake]'); pg.clock.set_system_time(datetime(2027, 3, 16, 17, 20)) if hasattr(pg.clock, 'set_system_time') else None; weg('#/heute'); J('render()'); pg.clock.run_for(800); bild('p-kabine-training')
    ok('Training' in pg.inner_text('.jzm'), 'Jetzt dran zeigt das Training nicht: ' + pg.inner_text('.jzm')); click('.jzm'); pg.wait_for_timeout(250); pg.clock.run_for(300); ok(pg.is_visible('#pz-t'), 'öffnet nicht'); click('[data-a=pzPlay]'); pg.clock.run_for(65000); t = pg.inner_text('#pz-t'); ok(t in ('13:54', '13:55', '13:53'), 'Uhr ' + t); bild('p-platz', True); click('[data-a=pzStep][data-d="1"]'); ok('2 von 4' in pg.inner_text('.pzclock'), 'Block 2')
    click('[data-a=pzTab][data-v=leute]'); ok(pg.locator('.attc.on').count() == 1, 'Absage nicht vorbelegt'); click('[data-a=pzPick]', 5); bild('p-platz-spieler'); pg.reload(); pg.clock.run_for(1500); ok('2 von 4' in pg.inner_text('.pzclock'), 'Stand nach Neuladen weg'); click('[data-a=pzEnd]'); pg.clock.run_for(600); ok('Training nachtragen' in pg.inner_text('#sheet'), 'Abschluss fehlt'); click('[data-a=attRate][data-v="4"]'); click('[data-a=attSave]'); q = J(f"weekData('{wk}').days[2]"); ok(q['att'] and q['absent'] == [pid(0)] and q['best'] == [pid(5)] and q['rating'] == 4, f'falsch gespeichert {q}')
    b.close()
if schwach: print('Schwacher Kontrast:\n' + '\n'.join(f'  {v}  .{k}' for k, v in schwach.items()))
print('\n'.join(dict.fromkeys(errors)) or 'OK – Wochenplaner, Platz-Modus, Schnelleingabe, Verknüpfungen')
sys.exit(bool(errors))
