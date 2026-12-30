"""Test zum Gesprächszettel: Fakten, drei Karten, Gegner-Frage, Vereinbarung, Einstiege, Zettel als PDF. Nur erfundene Daten.
Aufruf: python3 tests/gespraech.py [Ordner für Bilder] [--dunkel] [--kontrast]"""
import atexit, base64, re
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
atexit.register(lambda: sys.exc_info and errors and print('Bis dahin:', *errors, sep='\n  '))
A, B, C, E = 'player:t3', 'player:t5', 'player:t7', 'player:t9'
KAD = [f'player:t{i}' for i in range(16)]
LANG = 'Wir schauen nach jedem zweiten Training zusammen zwei Szenen an, in denen der erste Kontakt unter Druck in den freien Raum gegangen ist, und zählen mit, wie oft es klappt'
extra = [x for x in json.loads(seed) if x['kind'] not in ('game', 'talk', 'week')] + [dict(id=i, kind=k, data=d) for i, k, d in [
    ('game:g1', 'game', dict(opponent='SV Probe', date='2027-03-13', type='Liga', result='2:1', squad=KAD, start11=KAD[:11], subs=[{'min': 35, 'out': A, 'in': 'player:t12'}], lob={A: 'Zweimal unter Druck sauber gedreht'}, auft={A: 'ja'})),
    ('game:g2', 'game', dict(opponent='TuS Muster', date='2027-03-06', type='Liga', result='0:0', squad=[x for x in KAD if x != A], start11=[x for x in KAD if x != A][:11], subs=[{'min': 40, 'out': B, 'in': 'player:t13'}])),
    ('game:g3', 'game', dict(opponent='FC Leer', date='2027-02-27', type='Test', result='1:1')),
    ('game:g4', 'game', dict(opponent='SC Halb', date='2027-02-20', type='Test', result='3:1', squad=KAD, start11=KAD[:11])),
    ('week:2027-W10', 'week', dict(days={'2': dict(att=True, absent=[A], best=[]), '4': dict(att=True, absent=[], best=[A], tp={A: 3}), '5': dict(att=True, absent=[], tp={A: 0})})),
    ('week:2027-W11', 'week', dict(talks={'2': [A, B, C], '4': [E]}, days={'2': dict(vorab=[C])})),
    ('idp:a', 'idp', dict(player=A, date='2027-03-01', st='fs', ba='ctrl', ziel='Ruhiger am Ball', train='Erster Kontakt immer in den freien Raum', heim='Wand, 60 Mal', spiel='Fünf Mal nach vorn', satz='Wenn der Ball kommt, dann geht mein erster Kontakt in den freien Raum.', who='', fazit='')),
    ('talk:alt', 'talk', dict(player=A, date='2027-02-02', gut='Der linke Fuß wird besser', ziel='Zweimal pro Woche an die Wand', wunsch='Mehr Abschlüsse')),
    ('talk:lang', 'talk', dict(player=B, date='2027-02-03', gut='', ziel=LANG, wunsch='')),
    *[(f'promise:{i}', 'promise', dict(player=B, t=LANG, on='tag', date='2027-03-01', created='2027-02-10', done='')) for i in range(3)],
]]
seed2 = json.dumps(extra)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium')); step = ['Start']
    def neu(now, s=seed2):
        ctx = b.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True, device_scale_factor=2, service_workers='block', color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE')
        ctx.route('**/*', local_only); ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(s)}); }}")
        pg = ctx.new_page(); pg.set_default_timeout(5000); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if m.type == 'error' and 'Failed to load' not in m.text else None); pg.on('dialog', lambda d: d.accept())
        pg.clock.install(time=now); pg.goto(URL); pg.clock.run_for(1500); pg.evaluate(MEHR); return pg
    pg = neu(datetime(2027, 3, 16, 15, 30))
    if pg.evaluate('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
    def S(n): step[0] = n
    def ok(c, m): (None if c else errors.append(f'{step[0]}: {m}'))
    def ruhe(): pg.clock.run_for(450); pg.wait_for_timeout(70); pg.clock.run_for(100)
    def click(sel, n=0):
        try: pg.locator(sel).nth(n).click(timeout=4000); ruhe()
        except Exception: errors.append(f'{step[0]}: Klick auf {sel} ging nicht'); OUT and pg.screenshot(path=f'{OUT}/fehler-{len(errors)}.png')
    J = lambda s: pg.evaluate(s)
    T = lambda sel='#sheet': pg.inner_text(sel)
    def weg(h): pg.evaluate("h => { location.hash = h }", h); pg.wait_for_timeout(100); pg.clock.run_for(200)
    def zu(): J("(async () => { await Sheet.close(); await Modal.close(); })()"); ruhe()
    def bild(n, voll=False):
        pg.clock.run_for(400); pg.wait_for_timeout(250 if OUT else 0); ok(J('document.documentElement.scrollWidth - innerWidth') <= 1, f'{n} ragt über den Rand')
        ok(not J("[...document.querySelectorAll('#sheet .sheet-body, #modal .mdl-b')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length"), f'{n}: Fenster lässt sich seitlich schieben')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({n})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT:
            if voll: pg.set_viewport_size(dict(width=390, height=2300)); pg.wait_for_timeout(150)
            pg.screenshot(path=f'{OUT}/{n}.png'); voll and pg.set_viewport_size(dict(width=390, height=844))
    zu()

    # ── Einstiege: Jetzt dran, Tag, Akte ──
    S('Jetzt dran'); weg('#/heute'); ok('2 Gespräche heute: Dorix, Fenno' in T('.jz'), T('.jz')); ok('Hexan' not in T('.jz'), 'abwesender Spieler steht drin'); bild('jetzt'); click('.jz [data-a=gsTag]'); ok(pg.locator('#sheet .gst1').count() == 3 and 'fehlt an diesem Tag' in T(), 'Tagesliste'); ok('2 Zettel' in T('#sheet .sheet-foot'), 'druckt auch für Abwesende'); bild('tag')
    click(f'#sheet [data-a=gsSpaeter][data-id="{C}"]'); ok(J("talksOf('2027-W11')") == {'2': [A, B], '4': [E, C]}, f"verschoben: {J('talksOf(`2027-W11`)')}")

    # ── Zettel: nur Fakten, Lücken ehrlich, kein Level ──
    S('Zettel'); click(f'#sheet [data-a=gsPrep][data-id="{A}"]'); t = T(); bild('vorbereiten', True)
    for s in ('35 von 70 Min.', 'nicht im Kader', 'nichts eingetragen', 'Startelf, Wechsel fehlen', '2 von 3', 'Zweimal unter Druck sauber gedreht', 'Zweimal pro Woche an die Wand', 'Ruhiger am Ball', 'Wenn der Ball kommt', 'in der Spielform gesehen', 'noch nicht gesehen', 'Auftrag geklappt', 'Mehr Abschlüsse'): ok(s in t, f'fehlt: {s}')
    ok(not re.search(r'\bLevel\b|\d ?%|Schnitt', t), 'Wertung auf dem Zettel'); ok('Frag nach der letzten Vereinbarung' in T('.gs1.eins b'), 'eine Sache')
    click('.gs1.eins summary'); click('.gs1.eins [data-a=gsWahl][data-v=bau]'); ok('Erster Kontakt' in T('.gs1.eins>b') and J(f"weekData('2027-W11').gsp['{A}'].k") == 'bau', 'andere Sache'); click('.gs1.eins summary'); click('[data-a=gsEigen]'); pg.fill('#sheet textarea', 'Wie geht es dir auf der neuen Position?'); click('#sheet [data-a=formSave]'); ok('neuen Position' in T('.gs1.eins>b'), 'eigener Satz')
    J("gsSheet('player:t20', 'vor')"); ruhe(); t = T(); ok('Eine Szene, die gut war' in t and 'Vereinbart am' not in t and 'Ohne Plan' in t, 'Lücken')
    click('[data-a=gsFragen]'); ok('Worauf bin ich stolz' in pg.input_value('#wa-prev'), 'Fragen'); zu()

    # ── Gespräch: Karten, Gegner-Frage, dann erst die Punkte des Trainers ──
    S('Gespräch'); J(f"gsSheet('{A}', 'im')"); ruhe(); r = J("['#gs-gut','#gs-fehlt','#gs-wunsch','#gs-gegner','#gs-p','#gs-ziel'].map(s => document.querySelector(s).getBoundingClientRect().top)"); ok(r == sorted(r), f'Reihenfolge {r}'); ok(not J("$('#gs-p').open"), 'Punkte schon offen'); bild('im-start')
    pg.fill('#gs-gut', 'Meine Pässe'); pg.fill('#gs-wunsch', 'Einmal extra Torschuss'); pg.locator('#gs-zu').check(); pg.fill('#gs-gegner', 'Mich auf meinen linken Fuß drängen'); ruhe(); ok(pg.locator('#gs-v .attc').first.get_attribute('data-v') == 'wf' and J("document.activeElement.id") == 'gs-gegner', 'Vorschlag')
    pg.locator('#gs-gegner').blur(); ruhe(); ok(J("$('#gs-p').open"), 'Punkte klappen nicht auf'); click('#gs-v [data-v=wf]'); ok('läuft noch bis' in T('#gs-v'), 'laufender Plan'); ok('100 Wandpässe' in T('#gs-i'), 'Vorschläge zur Vereinbarung'); click('#gs-p [data-a=gsErl][data-v=teils]'); ok(pg.input_value('#gs-gut') == 'Meine Pässe', 'Eingabe weg'); bild('im-voll', True)
    zu(); J(f"AX.gsPrep({{ dataset: {{ id: '{A}' }} }})"); ruhe(); ok(pg.input_value('#gs-gegner').startswith('Mich auf'), 'Entwurf verloren')
    S('Neu laden'); pg.reload(); pg.clock.run_for(1500); zu(); weg('#/heute'); ok('noch nicht gespeichert' in J("jetztListe().map(x => x.l).join('|')"), 'Entwurf nicht in Jetzt dran'); J(f"AX.gsPrep({{ dataset: {{ id: '{A}' }} }})"); ruhe(); ok(pg.input_value('#gs-gut') == 'Meine Pässe' and pg.input_value('#gs-gegner').startswith('Mich auf') and pg.locator('#gs-zu').is_checked() and pg.locator('#gs-v [data-v=wf].on').count() == 1 and pg.locator('#gs-p [data-v=teils].on').count() == 1, 'Entwurf nach Neuladen'); ok(pg.locator('#gs-entw').is_visible() and not J("$('[data-mehr=gs]').open"), 'Hinweis oder lange Liste offen'); click('#gs-i button', 1); click('[data-mehr=gswer] > summary'); click('.gse .segf label', 4); click('.gsj label', 1); click('[data-a=gsSave]')
    ok(J("localStorage.getItem(gsEK())") is None, 'Entwurf bleibt nach Speichern'); x = J(f"gsOf('{A}')[0]"); ok((x['ba'], x['wer'], x['bis'], x['karten'], x['wunsch']) == ('wf', 'er', '2027-04-13', 1, 'Einmal extra Torschuss') and x['ziel'] == 'Zweimal pro Woche an die Wand' or 'Im Training' in x['ziel'], f'{x}'); ok(J("Store.data('talk:alt')") == dict(player=A, date='2027-02-02', gut='Der linke Fuß wird besser', ziel='Zweimal pro Woche an die Wand', wunsch='Mehr Abschlüsse', erl='teils'), 'altes Gespräch')
    ok(J(f"Store.all('promise').some(q => q.player === '{A}' && q.t === 'Einmal extra Torschuss' && q.talk)"), 'Zusage'); ok(J("Store.all('reminder').some(q => q.talk && q.date === '2027-04-13')"), 'Erinnerung')
    ok(J("UI.ip.ba") == 'wf' and 'linken Fuß drängen' in T() and pg.input_value('#ip-satz') == J("WENN.wf"), 'Baustelle im Plan'); bild('plan'); ok(J("Store.data('idp:a').ba") == 'ctrl', 'Plan ohne Bestätigung geändert'); click('[data-a=ipSave]'); ok(J("Store.data('idp:a').ba") == 'wf', 'Plan'); zu()

    # ── Nächstes Gespräch zeigt die Vereinbarung, Akte liest alt und neu, ändern ──
    S('Danach'); J(f"gsSheet('{A}', 'vor')"); ruhe(); ok(x['ziel'] in T() and re.search(r'bis [^\n]*13\.', T()), T()[:900]); ok('Einmal extra Torschuss' in T(), 'Versprechen fehlt'); zu()
    J(f"devPlayerView('{A}', 'training')"); ruhe(); t = T(); ok('Der linke Fuß wird besser' in t and 'Meine Pässe' in t and 'Stolz auf' in t, 'Akte'); pg.locator('.gsa').first.scroll_into_view_if_needed(); bild('akte'); n = J("Store.all('talk').length"); click('[data-a=gsEdit]'); ok(pg.locator('.gsm').count() == 0, 'Umschalter beim Ändern'); click('.gse .segf label', 1); click('[data-a=gsSave]'); ok(J("Store.all('talk').length") == n and J(f"gsOf('{A}')[0].bis") == '2027-04-13', 'Ändern'); ok(not J("Store.all('reminder').some(q => q.talk)") and J(f"Store.all('promise').filter(q => q.player === '{A}').length") == 2, 'Wir Trainer wird Versprechen')
    zu(); J(f"Store.put('talk:neuer', 'talk', {{ player: '{A}', date: '2027-03-30', ziel: 'Später' }}); Store.patch(gsOf('{A}')[1].id, 'talk', {{ erl: 'nein' }})"); alt = J(f"gsOf('{A}')[1].id"); J(f"AX.gsEdit({{ dataset: {{ id: '{alt}' }} }})"); ruhe(); click('[data-a=gsSave]'); ok(not J("Store.data('talk:neuer').erl") and J(f"Store.data('{alt}').erl") == 'nein', 'Ändern schreibt die Abfrage auf ein neueres Gespräch'); J("Store.remove('talk:neuer')")
    zu(); J(f"gsSheet('{B}', 'im')"); ruhe(); click('[data-a=gsSave]'); ok(J(f"gsOf('{B}').length") == 1, 'leer gespeichert'); zu()
    S('Merken'); J(f"Store.put('talk:m', 'talk', {{ player: '{A}', date: '2027-03-17', gegner: 'Er läuft mir einfach davon', ba: 'acc' }})"); ok(J(f"ipNeu('{A}').ba") == 'acc', 'nicht für den nächsten Plan gemerkt'); J("Store.remove('talk:m')"); ok(J(f"gsBa('{A}')") == '', 'verbrauchte Antwort bleibt Vorschlag')

    # ── Gegner-Antworten: passendes Merkmal, auch für Torhüter, sonst ehrlich ──
    S('Merkmal'); tw = J("players().find(q => devIsTW(q.id)).id")
    for s, k in (('Mich früh pressen', 'ctrl'), ('Lange Bälle hinter mich spielen', 'posn'), ('Mich einfach umdribbeln', 'd1'), ('mich provozieren bis ich sauer werde', 'nerv'), ('Von hinten kommen, weil ich ihn nicht sehe', 'vis'), ('mit dem Körper wegdrücken', 'str'), ('Mir davonlaufen', 'acc'), ('Mich zu zweit doppeln', 'dec')): ok((J(f"gsMerkmal({json.dumps(s)}, '{A}').l") or ['–'])[0] == k, f"{s}: {J(f'gsMerkmal({json.dumps(s)}, `{A}`).l')}")
    ok(J(f"gsMerkmal('Hohe Flanken in den Fünfer', '{tw}').l[0]") == 'high' and J(f"gsMerkmal('Flach in die Ecke schießen', '{tw}').l").count('refl') == 1, 'Torwart'); ok(J(f"gsMerkmal('Weiß nicht', '{A}').nix"), 'weiß nicht'); ok(not J(f"gsMerkmal('Irgendwas mit Kartoffeln', '{A}').da"), 'erfundener Treffer')
    ok(J("GEGNER.every(r => r[1].concat(r[2]).every(k => DEVA[k] && AUFTRAG[k]))"), 'unbekanntes Merkmal')

    # ── Papier: zwei auf A4, alles auf dem Blatt, nichts Vertrauliches, Schreiblinien ──
    S('Papier'); J("Store.remove('talk:alt')"); J(f"Store.all('talk').filter(q => q.player === '{A}').forEach(q => Store.remove(q.id))"); J("Store.put('talk:alt', 'talk', { player: 'player:t3', date: '2027-02-02', gut: '', ziel: 'Zweimal pro Woche an die Wand', wunsch: '' })")
    J("AX.gsTag({ dataset: { week: '2027-W11', day: 2 } })"); ruhe(); click('#sheet [data-a=gsDruck]'); ok(pg.locator('#gs-pv canvas').count() == 1, 'Vorschau'); bild('papier')
    alle = J("(() => { UI.gsP = [...players().map(p => ({ id: p.id, date: D.today() }))]; return gsBlaetter(UI.gsP).map(b => b.o) })()"); ok(len(alle) == 13, f'{len(alle)} Blätter')
    for o in alle:
        for e in o:
            if e['k'] == 't':
                w = J(f"paBreit({json.dumps(e['s'])}, '{e['f']}', {e['g']})"); y = e['y'] % 421; ok(e['x'] >= 24 and e['x'] + w <= 571, f"ragt raus: {e['s']}"); ok(18 < y < 412, f"zu tief: {e['s']} {y}"); ok(e['x'] > 300 or e['x'] + w < 296, f"über den Falz: {e['s']}"); ok(e['g'] >= 8, f"zu klein: {e['s']}")
    ein = J(f"(() => {{ const f = l => gsBlaetter(l).map(b => b.o)[0]; return f([{{ id: '{B}' }}, {{ id: '{A}' }}]) }})()"); r = [e for e in ein if e['k'] == 't' and e['x'] > 300]
    for h in (0, 421):
        ys = sorted(e['y'] - h for e in r if h <= e['y'] < h + 421); unten = next(e['y'] - h for e in r if e['s'].startswith('Eine Vereinbarung') and h <= e['y'] < h + 421); ok(max(y for y in ys if y < unten) < unten - 10, 'Text läuft in die Vereinbarung')
    txt = ' '.join(e['s'] for o in alle for e in o if e['k'] == 't') + ' '.join(e['s'] for e in ein if e['k'] == 't'); ok(not re.search(r'Level|\d ?%|Stufe|besser geworden|schwächer', txt), 'Vertrauliches auf dem Papier'); ok(sum(e['k'] == 'l' and e['x2'] - e['x1'] > 200 for e in ein) >= 20, 'zu wenige Schreiblinien'); ok('Trainings dabei' in txt and 'Zweimal unter Druck' in txt, 'Fakten fehlen auf dem Papier'); ok(not re.search(r'von \d+ Min|Minuten|Startelf|im Kader|Wechsel fehlen', txt), 'Spielzeit auf dem Papier')
    if OUT:
        for n, s in (('zettel', f"[{{ id: '{A}', date: '2027-03-16' }}, {{ id: '{B}', date: '2027-03-16' }}]"), ('zettel-leer', "[{ id: 'player:t20' }]")): (Path(OUT) / f'{n}.pdf').write_bytes(base64.b64decode(J(f"(async () => {{ await paWappen(); const u = new Uint8Array(await paPdf(gsBlaetter({s}), 'Gesprächszettel').arrayBuffer()); let q = ''; u.forEach(c => q += String.fromCharCode(c)); return btoa(q) }})()")))
    zu()

    # ── Nach dem Training: direkt zum Eintragen, eins nach dem anderen ──
    S('Nachtragen'); pg.context.close(); pg = neu(datetime(2027, 3, 16, 20, 15)); zu(); weg('#/heute'); ok('Gespräch eintragen: Dorix, Fenno' in J("jetztListe().map(x => x.l).join('|')"), 'Jetzt dran'); J("AX.gsTag({ dataset: { week: '2027-W11', day: 2 } })"); ruhe(); click(f'#sheet [data-a=gsPrep][data-id="{A}"]'); ok(pg.locator('#gs-gut').count() == 1, 'öffnet nicht beim Eintragen'); t0 = 0
    pg.fill('#gs-ziel', 'Ich frage jeden Freitag nach einem Extra-Abschluss'); click('[data-a=gsSave]'); ok('✓ Dorix' in T() and 'Fenno' in T(), 'kehrt nicht zur Liste zurück'); zu()
    pg.context.close(); pg = neu(datetime(2027, 3, 17, 9, 0)); zu(); ok('Gespräch eintragen: Dorix, Fenno' in J("jetztListe().map(x => x.l).join('|')"), 'am Tag danach'); J(f"AX.gsPrep({{ dataset: {{ id: '{A}' }} }})"); ruhe(); ok(pg.input_value('#gs-date') == '2027-03-16', 'Datum des Gesprächs'); zu()

    # ── Co-Trainer sieht den Zettel, ändert keine Gespräche; Spieler sehen nichts ──
    S('Co-Trainer'); J("ROLE = 'viewer'"); J(f"AX.gsPrep({{ dataset: {{ id: '{A}' }} }})"); ruhe(); ok(pg.locator('[data-a=gsSave], [data-a=gsTab]').count() == 0 and 'Zweimal pro Woche' in T(), 'Rechte'); J(f"devPlayerView('{A}', 'training')"); ruhe(); ok(pg.locator('[data-a=gsEdit]').count() == 0, 'darf ändern'); zu(); J("ROLE = 'owner'")
    ok(not re.search('talk|gegner|gsp|Wand', J("JSON.stringify(spTermine())")), 'Gespräch auf der Spieler-Seite')
    b.close()
if schwach: print('Schwacher Kontrast:', *[f'{k}: {v}' for k, v in schwach.items()], sep='\n  ')
if errors: print('FEHLER:', *errors, sep='\n  '); sys.exit(1)
print('OK – Zettel, drei Karten, Gegner-Frage, Vereinbarung, Einstiege, Papier, Rechte')
