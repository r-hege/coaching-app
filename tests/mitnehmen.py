"""Test „Vom Spiel in die nächste Woche“: Satz und Frage aus dem Spiel beim Schwerpunkt, Erledigt, Namen, Erkennen, Reihenfolge der Themen. Nur erfundene Daten.
Aufruf: python3 tests/mitnehmen.py [Ordner für Bilder] [--dunkel] [--breit] [--kontrast]"""
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
extra = [x for x in json.loads(seed) if x['kind'] not in ('game', 'topic', 'week')]
SATZ = 'Restverteidigung bei eigenen Ecken üben'
extra += [dict(id=i, kind=k, data=d) for i, k, d in [
    ('game:a', 'game', dict(opponent='SV Muster U14', date='2027-03-13', type='Liga', ha='H', kickoff='11:00', result='1:2', refl=dict(note=3), reviewTrain=SATZ)),
    ('game:b', 'game', dict(opponent='TuS Probe', date='2027-03-10', type='Test', ha='A', kickoff='18:00', result='2:2', frage='Können wir unter Druck flach von hinten aufbauen?', antw='nein', antwT='Der dritte Mann fehlt')),
    ('game:c', 'game', dict(opponent='SC Demo', date='2027-03-09', type='Liga', result='0:0', reviewTrain='Kopfball')),
    ('game:alt', 'game', dict(opponent='FC Beispiel', date='2027-03-06', type='Liga', result='3:0', reviewTrain='Flanken')),
    ('game:neu', 'game', dict(opponent='FC Fiktiv', date='2027-03-20', type='Liga', ha='H', kickoff='11:00')),
    *[(f'topic:{i}', 'topic', dict(title=t, area=a, phases=p, order=n, cues=['Los'] if n < 3 else [])) for n, (i, t, a, p) in enumerate([
        ('jagd', 'Gegenpressing', 'mt', ['UBV']), ('rueck', 'Rückwärtsbewegung', 'mt', ['UBV']), ('rest', 'Restverteidigung', 'it', ['UBV']), ('auf', 'Spielaufbau', 'tech', ['EBB']), ('kreuz', 'Positionsspiel', 'mt', ['EBB']), ('ecke', 'Ecken verteidigen', 'it', ['STD', 'EBB']), ('raute', 'Fächerlauf', 'it', ['EBB'])])]]]
seed2 = json.dumps(extra); KW, VOR, NACH = '2027-W11', '2027-W10', '2027-W12'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium')); step = ['Start']
    ctx = b.new_context(viewport=dict(width=1440, height=900) if BREIT else dict(width=390, height=844), has_touch=not BREIT, is_mobile=not BREIT, device_scale_factor=1 if BREIT else 2, service_workers='block', color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE')
    ctx.route('**/*', local_only); ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(seed2)}); }}")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if m.type == 'error' and 'Failed to load' not in m.text else None); pg.on('dialog', lambda d: d.accept())
    pg.clock.install(time=datetime(2027, 3, 14, 18, 0)); pg.goto(URL); pg.clock.run_for(1500); pg.evaluate(MEHR)
    if pg.evaluate('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
    n = [0]
    def S(x): step[0] = x
    def ok(c, m): n[0] += 1; (None if c else errors.append(f'{step[0]}: {m}'))
    def ruhe(): pg.clock.run_for(450); pg.wait_for_timeout(80); pg.clock.run_for(100)
    def click(sel, i=0):
        try: pg.locator(sel).nth(i).click(timeout=4000); ruhe()
        except Exception: errors.append(f'{step[0]}: Klick auf {sel} ging nicht')
    J = lambda s: pg.evaluate(s)
    def weg(h): pg.evaluate("h => { location.hash = h }", h); pg.wait_for_timeout(100); pg.clock.run_for(300)
    def zu(): J("(async () => { await Sheet.close(); await Modal.close(); })()"); ruhe()
    def bild(x, full=False):
        pg.clock.run_for(400); pg.wait_for_timeout(250 if OUT else 0); ok(J('document.documentElement.scrollWidth - innerWidth') <= 1, f'{x} ragt über den Rand')
        ok(not J("[...document.querySelectorAll('#sheet .sheet-body, #modal .mdl-b')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length"), f'{x}: Fenster lässt sich seitlich schieben')
        ok(J("[...document.querySelectorAll('.mn button')].filter(e => e.offsetParent).every(e => e.offsetHeight >= 48 && e.getBoundingClientRect().height >= 44)"), f'{x}: Tippfläche zu klein')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({x})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT: pg.screenshot(path=f'{OUT}/{x}.png', full_page=full)
    satz = lambda t, i='game:a': pg.evaluate("([i, t]) => Store.patch(i, 'game', { reviewTrain: t })", [i, t])
    IDS = lambda k=KW: J(f"mnSaetze('{k}').map(x => x.g.id)")
    zu()

    S('Woche'); weg(f'#/training/woche/{KW}'); ok(IDS() == ['game:a', 'game:b'], f'höchstens zwei, jüngstes zuerst: {IDS()}'); t = pg.locator('.weekhead .mn').all_inner_texts(); t = [x.replace('\xa0', ' ') for x in t]
    ok(len(t) == 2 and SATZ in t[0] and 'SV Muster, Sa 13.03.' in t[0], f'{t}'); ok('Noch nicht: Können wir' in t[1] and 'dritte Mann' in t[1], f'Frage fehlt: {t}'); ok(not J(f"weekData('{KW}').phase"), 'Satz setzt den Schwerpunkt'); bild('woche')
    ok('Flanken' in str(J(f"mnSaetze('{VOR}').map(x => x.satz)")) or J("D.today()") > '2027-03-14', 'Woche davor'); ok(IDS(NACH) == [], 'steht zwei Wochen später noch da')
    vor = J(f"JSON.stringify(weekSuggest('{KW}'))"); satz('Pressing Pressing Pressing'); ok(J(f"JSON.stringify(weekSuggest('{KW}'))") == vor, 'Satz ändert den vorgeschlagenen Schwerpunkt'); satz(SATZ)

    S('Fenster Schwerpunkt'); click('.weekhead [data-a=phasePick]'); ok(pg.locator('#sheet .mn').count() == 2 and pg.locator('#sheet .phlist button').count() > 5, 'fehlt im Fenster'); click('#sheet [data-a=mnOk]', 1)
    ok(pg.locator('#sheet .mn').count() == 2 and IDS() == ['game:a', 'game:c'], 'Erledigt rückt nicht nach'); ok(J("Store.data('game:b').antw === 'nein' && Store.data('game:b').antwT === 'Der dritte Mann fehlt'"), 'Antwort im Spiel verändert'); J("Store.patch('game:b', 'game', { mitOk: null })"); zu()

    S('Sonntag'); weg('#/heute'); J("UI.so = 2; soSheet()"); ruhe(); ok(pg.locator('#modal .mn').count() == 2 and SATZ in pg.inner_text('#modal .mdl-b'), 'fehlt auf „Neue Woche“'); bild('sonntag'); z = J('JSON.stringify(soZahl(soTeile()))')
    click('#modal [data-a=mnOk]'); ok(J("Modal.isOpen()") and SATZ not in pg.inner_text('#modal .mdl-b'), 'Erledigt nimmt ihn nicht weg'); ok(J("Store.data('game:a').reviewTrain") == SATZ, 'im Spiel gelöscht'); ok(J('JSON.stringify(soZahl(soTeile()))') == z, 'zählt als offener Punkt'); zu()
    weg('#/spiele/game:a'); ok(J("document.querySelector('[data-f=reviewTrain]').value") == SATZ, 'fehlt auf der Spielseite'); pg.fill('[data-f=reviewTrain]', SATZ + ' und Kontern'); pg.locator('[data-f=reviewTrain]').dispatch_event('change'); ruhe(); ok('game:a' in IDS(), 'geänderter Satz kommt nicht wieder'); satz(SATZ); ok('game:a' not in IDS(), 'Erledigt gilt nicht mehr'); J("Store.patch('game:a', 'game', { mitOk: null })")

    S('Themen'); T = lambda ph: J(f"plThemen('{ph}', {{}}, [], '{KW}').map(x => [x.t.id.slice(6), x.m])"); u = T('UBV'); ok(u[0] == ['rest', 'aus dem Spiel gegen SV Muster'] and not u[1][1] and not u[2][1], f'{u}'); e = T('EBB'); ok(e[0] == ['auf', 'aus dem Spiel gegen TuS Probe'], f'{e}'); ok(all(not m for i, m in e if i in ('kreuz', 'raute')), f'Grund ohne Bezug {e}')
    J("Store.patch('game:b', 'game', { antw: 'ja' })"); ok(not any(m for _, m in T('EBB')), 'beantwortete Frage schiebt weiter'); ok('Ja' in str(J(f"mnKarte('{KW}')")), 'Antwort Ja fehlt'); J("Store.patch('game:b', 'game', { antw: 'nein' })")
    satz('Restverteidigung bei Ecken'); ok(not any(m for _, m in T('UBV')), 'ohne Mangel oder Auftrag rückt etwas vor'); satz('Mehr Mut'); ok(not any(m for _, m in T('UBV')) and T('UBV')[0][0] != 'rest', 'ohne Erkennbares rückt etwas vor'); satz('Umschalten nach Ballverlust und Fächerlauf üben'); ok(dict(T('EBB'))['raute'], 'eigener Titel nicht erkannt'); satz(SATZ)
    weg(f'#/training/plan/{KW}'); J("A.plPh({ dataset: { v: 'UBV' } })"); ruhe(); ok(pg.locator('.plh .mn').count() == 2, 'fehlt im Wochenplaner'); ok('Restverteidigung' in pg.locator('.pltop').first.inner_text() and 'aus dem Spiel gegen SV Muster' in pg.locator('.pltop').first.inner_text(), 'Grund fehlt'); bild('planer')
    if pg.locator('[data-a=plSwap]').count(): click('[data-a=plSwap]')
    i0 = J("UI.pl.days.map(x => x.blocks.map(b => b.i))"); click('.plh [data-a=mnOk]'); ok(J("UI.pl.days.map(x => x.blocks.map(b => b.i))") == i0 and J('UI.pl.F.ph') == 'UBV', 'Erledigt verwirft den Vorschlag'); J("Store.patch('game:a', 'game', { mitOk: null })")

    S('Namen'); J("Store.patch('player:t3', 'player', { name: 'Jérôme Falk', short: '' }); Store.patch('player:t4', 'player', { name: 'Bodolf', short: 'Bodo' })")
    for s, r in {'Jerome muss früher raus': '', 'Bodos erster Kontakt': '', 'bodo links testen': '', 'Mit Falk reden': '', 'Nr. 7 zu weit weg': '', 'Unser Torwart steht zu tief': '', 'Restverteidigung üben. Bodo zu spät. Er schläft': 'Restverteidigung üben.', 'Bodo zu spät. Zu langsam im Umschalten.\nEcken üben': 'Ecken üben', 'Er kam zu spät.\nBodo eben': '',
                 'Pass am 13.03. gut. Mehr davon': 'Pass am 13.03. gut. Mehr davon', 'Den Torwart ins Spiel einbinden': 'Den Torwart ins Spiel einbinden', 'Links z. B. Bodo testen': '', 'Keeper mit starken Paraden': '', '10er bietet sich nicht an': '', 'Die 6 steht zu tief': '', 'Unsere Stürmer müssen früher anlaufen': 'Unsere Stürmer müssen früher anlaufen', 'Ihr Zehner war immer frei': 'Ihr Zehner war immer frei', 'Keiner im 16er': 'Keiner im 16er', 'Rückpass zum Torwart üben': 'Rückpass zum Torwart üben', 'Die 3 Ecken schlecht': 'Die 3 Ecken schlecht'}.items():
        g = pg.evaluate('s => mnOhne(s)', s); ok(g['t'] == r and g['weg'] == (r != s), f'{s!r} → {g}')
    J("Store.patch('game:b', 'game', { antwT: 'Bodo kann das' })"); satz('Bodo zu langsam im Umschalten'); h = J(f"mnKarte('{KW}')"); ok('Bodo' not in h and 'es geht um einen Spieler' in h and 'Der Rest steht nur im Spiel' in h, h); ok(not dict(T('UBV'))['rest'], 'Name schiebt ein Thema')
    ok(J(f"JSON.stringify(paWoche('{KW}').map(x => x.o || x)).includes('Umschalten')") is False, 'steht auf dem Wochenzettel'); satz('<img src=x onerror=alert(1)> Ecken'); ok('<img' not in J(f"mnKarte('{KW}')"), 'nicht maskiert')

    S('Verneinung'); W = lambda s: pg.evaluate("s => ['Gegenpressing', 'Hohes Pressing', 'Spielaufbau', 'Restverteidigung', 'Ecken verteidigen'].filter(t => mnPasst(mnWill(s), { title: t, phases: [] }, 'EBB') === 2)", s)
    for s, r in {'Pressing nicht mehr nötig': [], 'Kein Pressing, lieber Aufbau': ['Spielaufbau'], 'Aufbau statt Pressing': [], 'Pressing brauchen wir nicht, das klappt': [], 'Wir müssen nicht wieder Ecken üben': [], 'Pressing klappt nicht': ['Hohes Pressing'], 'Spielaufbau noch nicht gut': ['Spielaufbau'], 'Restverteidigung nicht vergessen!': ['Restverteidigung'],
                 'Spielaufbau gegen hohes Pressing üben': ['Spielaufbau'], 'Gegenpressing zu langsam': ['Gegenpressing'], 'Nach Ballverlust müssen alle mit': ['Gegenpressing'], 'Zuordnung bei Ecken fehlt': ['Ecken verteidigen'], 'Kein Zugriff im Pressing': ['Hohes Pressing'], 'Umschalten nach Ballverlust, da waren wir zu spät': ['Gegenpressing'], 'Pressing besser machen': ['Hohes Pressing']}.items(): ok(W(s) == r, f'{s!r} → {W(s)}')
    S('Lob'); [ok(W(s) == [], f'{s!r} → {W(s)}') for s in ('Pressing war gut', 'Pressing, das sitzt', 'Pressing. Das hat gut geklappt.', 'Ecken waren mega', 'Aufbau lief', 'Pressing viel besser', 'Restverteidigung nicht schlecht', 'Keine Ecke zugelassen', 'Gegner kam nie durch unser Pressing', 'Pressing nie zu spät', 'Keine Fehler im Aufbau', 'Spielstrecke zu lang', 'Abschlussspiel länger')]

    S('Ferien'); J("setDay('2027-W11', 2, { cancelled: true }); setDay('2027-W11', 4, { cancelled: true }); setDay('2027-W11', 5, { cancelled: true })"); satz(SATZ); ok('game:a' in IDS(NACH), 'geht nach einer Woche ohne Training verloren')
    S('Abgesagt'); J("Store.patch('game:a', 'game', { cancelled: true })"); ok('game:a' not in IDS(), 'abgesagtes Spiel'); J("Store.patch('game:a', 'game', { cancelled: false })")
    S('Lang'); satz('Restverteidigungsabsicherungsverschiebebewegungen ' * 6); weg(f'#/training/woche/{KW}'); hoch = lambda: J("document.querySelector('.mn .mnt span').offsetHeight"); ok(hoch() <= 44, f'mehr als zwei Zeilen: {hoch()}'); bild('lang'); click('.mn .mnt'); ok(hoch() > 60 or BREIT, 'klappt nicht auf'); J('render()'); ruhe(); ok(hoch() > 60 or BREIT, 'klappt beim Neuzeichnen zu'); click('.mn .mnt'); ok(hoch() <= 44, 'klappt nicht zu')
    S('Vereinsheim'); satz(SATZ); pg.goto(URL + ('&' if '?' in URL else '?') + 'embed=1'); pg.clock.run_for(1500); ok(J('EMBED') and len(IDS()) == 2, 'Rahmen oder Sätze fehlen')
    for h in (f'#/training/woche/{KW}', f'#/training/plan/{KW}', '#/mehr/sonntag'):
        weg(h); J("UI.so = 2; render()"); ruhe(); x = J('document.body.innerText'); ok(len(x) > 100 and not pg.locator('.mn').count() and SATZ not in x and 'steht nur im Spiel' not in x and 'aus dem Spiel gegen' not in x, f'{h}: Text im Vereinsheim')
    J(f"A.phasePick({{ dataset: {{ week: '{KW}' }} }})"); ruhe(); ok(pg.locator('#sheet .phlist').count() == 1 and not pg.locator('#sheet .mn').count(), 'Text im Auswahlfenster')
    b.close()
print('\n'.join(errors) or f'alles gut, {n[0]} Prüfungen'); [print('Kontrast:', k, v) for k, v in schwach.items()]; sys.exit(bool(errors))
