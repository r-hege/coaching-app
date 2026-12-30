"""Test zu „Weniger ist mehr“ (module/weniger.js). Nur erfundene Daten.
Prüft: höchstens drei Bitten in der Kabine, „Heute nicht“, Nachfragen nur einmal, Pause nachtragen oder überspringen, fünf Aufgaben je Spiel ab Werk,
neue Fenster zugeklappt mit Tippflächen ab 44 und Schrift ab 13, Matchplan mit nur einem Satz.
Aufruf: python3 tests/weniger.py [Ordner für Bilder] [--dunkel] [--kontrast]"""
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
base = json.loads(seed); at = lambda n, h, m=0: datetime(T.year, T.month, T.day, h, m) + timedelta(days=n)
KLEIN = r'''() => { const root = document.querySelector('#sheet:not([hidden])') || document.querySelector('.pz') || document.querySelector('#app'), o = new Set(); const zu = e => { for (let d = e.closest('details'); d; d = d.parentElement.closest('details')) if (!d.open && !(e.closest('summary') && e.closest('summary').parentElement === d)) return true; };
  for (const e of root.querySelectorAll('button,a,summary,select,textarea,input')) { if (!e.getClientRects().length || zu(e) || e.closest('.inf,.pzbar,#top,nav')) continue; const b = (e.matches('[type=checkbox],[type=radio]') ? e.closest('label') : e).getBoundingClientRect(); if (b.height < 43.5 || b.width < 43.5) o.add(`${Math.round(b.width)}x${Math.round(b.height)} „${(e.innerText || e.dataset.a || e.id || e.name).slice(0, 20)}“`); }
  const w = document.createTreeWalker(root, 4); while (w.nextNode()) { const e = w.currentNode.parentElement; if (!w.currentNode.textContent.trim() || e.closest('svg,option,.inf,#top,nav') || !e.getClientRects().length || zu(e)) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 13) o.add(`Schrift ${f} „${w.currentNode.textContent.trim().slice(0, 20)}“`); } return [...o]; }'''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium')); step = ['Start']
    def neu(daten, now):
        ctx = b.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True, device_scale_factor=2, service_workers='block', color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE')
        ctx.route('**/*', local_only); ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(json.dumps(daten))}); }}")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('dialog', lambda d: d.accept()); pg.clock.install(time=now); pg.goto(URL); pg.clock.run_for(1500); return pg
    def S(n): step[0] = n
    def ok(c, m): (None if c else errors.append(f'{step[0]}: {m}'))
    def ruhe(): pg.clock.run_for(500); pg.wait_for_timeout(90); pg.clock.run_for(300)
    J = lambda s: pg.evaluate(s); offen = lambda: J("!document.querySelector('#sheet').hidden")
    def zu(): J("(async () => { await Sheet.close(); await Modal.close(); })()"); ruhe()
    def click(s, n=0):
        try: pg.locator(s).nth(n).click(timeout=4000); ruhe()
        except Exception: errors.append(f'{step[0]}: Klick auf {s} ging nicht')
    def bild(n):
        ok(J('document.documentElement.scrollWidth - innerWidth') <= 1, f'{n} ragt über den Rand'); ok(not J("[...document.querySelectorAll('#sheet .sheet-body')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length"), f'{n} lässt sich seitlich schieben')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({n})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT: pg.wait_for_timeout(300); pg.screenshot(path=f'{OUT}/{n}.png')
    def gross(n): k = pg.evaluate(KLEIN); ok(not k, f'{n} zu klein: {k[:25]}'); bild(n)
    bitten = lambda: J("document.querySelectorAll('.jzm,.jzr,.jzl b,.todobig:not(.clean),.ag-due').length")
    fertig = [x for x in base if x['id'] not in ('game:live', 'game:next')] + [dict(id='game:sa', kind='game', data=dict(opponent='TuS Probe', date=day(7), type='Liga', ha='H', kickoff='11:00', meet='10:00'))]

    # ── Nachfragen: von selbst genau einmal ──
    S('Einmal fragen'); pg = neu(fertig, at(1, 18)); ruhe(); ok(offen() and 'Training' in pg.inner_text('#sheet h2'), 'fragt nach dem Training nicht'); gross('w-anwesenheit'); zu(); pg.reload(); pg.clock.run_for(3000); ruhe(); ok(not offen(), 'fragt nach dem Neustart noch einmal')

    # ── Kabine ──
    S('Kabine'); J("go('#/heute')"); ruhe(); ok(1 <= bitten() <= 3, f'{bitten()} Bitten'); t = pg.inner_text('.jz'); ok('Sonntag-Durchlauf' in t and 'planen' not in t and 'nachtragen' not in t, f'doppelt: {t}'); bild('w-kabine')
    a = pg.inner_text('.jzm b'); click('[data-a=jzWeg]'); ok(pg.inner_text('.jzm b') != a, '„Heute nicht“ wirkt nicht'); ok(bitten() <= 3, 'mehr als drei nach „Heute nicht“')
    for _ in range(12):
        if pg.locator('[data-a=jzWeg]').count(): click('[data-a=jzWeg]')
    ok(pg.locator('.jzm').count() == 0 and pg.locator('.jzl').count() == 1, 'lässt sich nicht leer räumen'); ok(J("todoData().n") > 0, 'die Liste ist mit verschwunden'); click('.jzl'); ok(J('Modal.isOpen()'), 'Liste öffnet nicht'); zu()

    # ── Pause: zwei Wochen nichts eingetragen ──
    S('Pause'); alt = [dict(x, data=dict(x['data'], days={d: v for d, v in x['data']['days'].items() if (date.fromisocalendar(int(x['id'][5:9]), int(x['id'][11:]), int(d))) < T - timedelta(days=20)})) if x['kind'] == 'week' else x for x in fertig]
    pg.context.close(); pg = neu(alt, at(4, 12)); ruhe(); ok(not offen(), 'Fenster springt nach der Pause auf'); n = J('attPause().length'); ok(n >= 8, f'nur {n} Trainings'); ok(f'{n} Trainings ohne Eintrag' in pg.inner_text('.jz'), pg.inner_text('.jz')); ok(J("todoData().groups.find(g => g.k === 'training').html.split('ohne Eintrag').length") == 2, 'nicht genau eine Zeile'); v = J("JSON.stringify(Store.all('week').map(w => Object.values(w.days || {}).filter(d => d.att).length))")
    click('.jz [data-a=attPause]'); ok(pg.locator('#sheet .li').count() == n, 'Liste'); gross('w-pause'); click('#sheet .li'); ok(pg.locator('.att-q').count() == 1, 'Nachtragen öffnet nicht'); click('[data-a=attAll]'); click('[data-a=attSave]'); ok(J('attPause().length') == n - 1 and offen(), 'nach dem Nachtragen'); click('[data-a=attWegAlle]'); ok(J('attPause().length') == 0 and J('attOpen().length') == 0, 'Überspringen'); ok('ohne Eintrag' not in pg.inner_text('#app'), 'Zeile bleibt')
    ok(J("Store.all('week').flatMap(w => Object.values(w.days || {})).filter(d => d.att).length") == sum(json.loads(v)) + 1, 'Überspringen trägt Anwesenheit ein'); ok(J("Store.all('week').flatMap(w => Object.values(w.days || {})).filter(d => d.attweg).length") == n - 1, 'Merker')

    # ── Aufgaben je Spiel ──
    S('Aufgaben'); pg.context.close(); eig = [dict(id='setting:gtasks', kind='setting', data=dict(custom=[dict(k='c:musik', t='pre', l='Musikbox mitnehmen', s='', types=[], only='', who='', since='2026-01-01')], off={'Liga': ['zusagen']}))]
    pg = neu(fertig + eig, at(2, 12)); zu(); g = "Store.get('game:sa')"; ks = lambda q=g: J(f'gtAll({q}).map(x => x.k)')
    ok(ks() == ['teampunkt', 'gegner', 'kader', 'ergebnis', 'c:musik'], f'{ks()}'); ok(ks("{ type: 'Test', ha: 'H', date: '2027-03-20' }") == ['teampunkt', 'zusagen', 'gegner', 'kader', 'ergebnis', 'c:musik'], 'Testspiel'); ok('video' in ks("{ type: 'Liga', ha: 'H', date: '2027-03-20', checks: { video: true } }"), 'Abgehaktes verschwindet')
    J("UI.gtT = 'Liga'; go('#/mehr/spieltag')"); ruhe(); click('.ksw:has([data-k=verpfl])'); ok('verpfl' in ks(), 'Einschalten'); click('.ksw:has([data-k=zusagen])'); ok('zusagen' in ks(), 'früher Ausgeschaltetes einschalten'); click('.ksw:has([data-k=verpfl])'); ok('verpfl' not in ks() and 'c:musik' in ks(), 'Ausschalten'); bild('w-aufgaben')
    J("go('#/spiele/game%3Asa')"); ruhe(); ok(pg.locator('.gtcard .gtrow:visible').count() == 6, f"{pg.locator('.gtcard .gtrow:visible').count()} Aufgaben sichtbar"); ok(not pg.locator('[data-a=editPrep]').first.is_visible(), '„Mehr zum Spiel“ steht offen'); click('[data-mehr=gt] > summary'); ok(pg.locator('.gtcard [data-a=gSnacks]:visible').count() == 1, 'Verpflegung nicht erreichbar'); click('.gtcard label.check:has([data-k=video])'); ok(J("(Store.data('game:sa').checks || {}).video") is True, 'Haken im Rest'); ok(pg.locator('[data-mehr=gt]').get_attribute('open') is not None, '„Mehr“ klappt beim Tippen zu'); click('[data-mehr=spiel] > summary'); ok(pg.locator('[data-a=editPrep]').first.is_visible() and pg.locator('[data-a=zvOpen]').is_visible(), 'Rest der Seite fehlt'); gross('w-spiel')

    # ── Neue Fenster: zugeklappt, groß genug, nichts rot ──
    S('Fenster'); w = wk(T + timedelta(days=3)); it = lambda *l: json.dumps([dict(k=k, items=[dict(id='exercise:t1', min=m)]) for k, m in l]); J(f"setDay('{w}', 2, {{ blocks: {it(('akt', 15), ('spiel', 30), ('abschluss', 25))}, vorab: ['{pid(4)}'] }})")
    J(f"ppSheet('{w}', 2)"); ruhe(); ok(not pg.locator('.ppli').is_visible(), 'Maße stehen offen'); gross('w-platz'); click('[data-mehr=pp] > summary'); ok(pg.locator('.ppli').is_visible(), 'Maße fehlen'); gross('w-platz-mehr'); ok(pg.locator('#sheet .warnbox').count() == 0, 'Warnkasten im Platzplan')
    J(f"UI.zt = null; ztSheet('{w}', 2)"); ruhe(); ok(pg.locator('.ztcard.zu').count() >= 2, 'Teams je Übung stehen offen'); gross('w-teams'); click('.ztcard.zu .zth'); gross('w-teams-auf')
    J("Store.put('talk:a', 'talk', { player: '%s', date: '%s', ziel: 'Öfter anbieten' }); gsSheet('%s', 'vor')" % (pid(3), day(-20), pid(3))); ruhe(); ok('Öfter anbieten' in pg.inner_text('#sheet') and not pg.locator('#sheet .ipc').is_visible(), 'Vorbereiten zeigt nicht nur das Nötige'); gross('w-vor'); click('#sheet .sheet-foot [data-a=gsTab]'); ok(not pg.locator('#gs-gegner').is_visible() and pg.locator('#gs-ziel').is_visible(), 'Gespräch'); gross('w-im'); pg.fill('#gs-ziel', 'Nach dem Pass bewegen'); click('[data-mehr=gswer] > summary'); click('.gse .segf label', 1); ok('Wir Trainer' in pg.inner_text('#gs-wb'), 'Zusammenfassung'); J("UI.gs = null"); zu()
    S('Zettel im Blick'); J(f"[0, 1, 2, 3].forEach(i => Store.put('idp:z' + i, 'idp', {{ ...ipNeu(players()[i + 5].id), date: '2026-01-01', fazit: '' }})); ztHalten('{w}', 2); UI.pa = {{ k: 'aufbau', v: '{w}|2' }}; paSheet()"); ruhe(); ok(pg.locator('.ztsw').count() == 1, 'Schalter fehlt'); gross('w-zettel'); J(f"znStart('{w}', 2)"); ruhe(); ok(pg.locator('.znbl section').count() == 3, 'mehr oder weniger als drei'); k = [x for x in pg.evaluate(KLEIN) if 'Gesehen' in x or 'Noch nicht' in x or 'Offen' in x]; ok(not k, f'zu klein: {k}'); ok(J("Math.min(...[...document.querySelectorAll('.znbl p, .znbl b')].map(e => parseFloat(getComputedStyle(e).fontSize)))") >= 13, 'Schrift'); bild('w-uebertragen'); zu(); J("Store.all('idp').forEach(x => Store.remove(x.id))")
    S('Matchplan'); J("mpStart('game:sa')"); ruhe(); ok(not pg.locator('#sheet [data-mp=z]').first.is_visible(), 'Zeichen stehen offen'); gross('w-matchplan'); [pg.fill(f'#sheet [data-mp=s][data-k={k}]', '') for k in 'mg']; click('[data-a=mpSave]'); ok(J("mpHat(Store.get('game:sa'))") and pg.locator('#mp-v canvas').count() == 1, 'ein Satz reicht nicht'); gross('w-blatt'); zu()
    J("Store.patch('game:sa', 'game', { result: '2:1' }); reflSheet('game:sa')"); ruhe(); ok(pg.locator('#sheet [data-a=reflSet]:visible').count() == 5 and pg.locator('#sheet .mpr section').count() == 1, 'Kurz zum Spiel'); gross('w-kurz'); zu(); J("werSheet('game:sa')"); ruhe(); gross('w-wer'); zu(); J("go('#/heute')"); ruhe(); click('.f5z button'); gross('w-idee'); zu()

    S('Platz-Modus'); J(f"AX.pzOpen({{ dataset: {{ week: '{w}', day: '2' }} }})"); ruhe(); ok(pg.locator('.pz').count() == 1, 'öffnet nicht'); gross('w-pz')

    # ── Spieltag: Altes wartet ──
    S('Spieltag'); pg.context.close(); pg = neu(alt, at(7, 9)); ruhe(); ok(not offen() or 'Training' not in pg.inner_text('#sheet h2'), 'fragt am Spieltag nach Trainings'); J("go('#/heute')"); ruhe(); ok(pg.locator('.jz').count() == 0 or 'ohne Eintrag' not in pg.inner_text('.jz'), 'Altes am Spieltag'); ok(bitten() <= 3, f'{bitten()} Bitten'); bild('w-spieltag')
print('\n'.join(dict.fromkeys(errors + [f'Schwach: {k}: {v}' for k, v in schwach.items()])) or 'OK – Kabine, Pause, Aufgaben, neue Fenster'); sys.exit(bool(errors))
