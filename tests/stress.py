"""Platz-Stresstest: lange Namen, 27 Spieler, leere Daten, Jahreswechsel, Sommerzeit, Neuladen, Zurück-Taste, Doppeltipp, offline.
Aufruf: python3 tests/stress.py [Ordner für Bilder] [--nur=breite,leer,datum,spiel,offline]
Alle Namen sind erfunden – niemals echte Daten eintragen (Repo ist öffentlich)."""
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'funktionen.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]
exec(compile(_q, __file__, 'exec'))
_s = (Path(__file__).resolve().parent / 'smoke.py').read_text(encoding='utf-8'); exec('PAGES = ' + _s[_s.index("PAGES = ['heute'") + 8:_s.index('\n\n\nclass Quiet')], {'day': lambda n: '2027-03-20'}, _g := {})
PAGES = _g['PAGES']
NUR = next((a[6:].split(',') for a in sys.argv if a.startswith('--nur=')), ['breite', 'leer', 'datum', 'spiel', 'offline'])

LANG = 'Maximilian-Alexander'
def daten(lang=False, tag=T):
    l = json.loads(seed)
    for it in l:
        d = it['data']
        if lang and it['kind'] == 'player': d['name'] = d['short'] = f"{LANG} {d['number']}"
        if lang and it['kind'] == 'game': d['opponent'] = 'JSG Unterbeispielhausen/Oberbeispielhausen U14 II'
        if lang and it['kind'] in ('exercise', 'topic'): d['name' if it['kind'] == 'exercise' else 'title'] = 'Gegenpressing-Spielform mit Umschaltmomenten und Anschlussaktion'
        if lang and it['id'] == 'staff:a': d['name'] = LANG
    ids = [f'player:t{i}' for i in range(26)] + ['player:t26']
    l.append(dict(id='player:t26', kind='player', data=dict(name=LANG if lang else 'Aaron', short=LANG if lang else 'Aaron', number=99, posv={'TW': 1}, best='TW', tier='q')))
    l += [dict(id='game:tur', kind='game', data=dict(opponent='Hallencup Musterstadt', date='2027-03-20', type='Turnier', kickoff='10:00', squad=ids))]
    return json.dumps(l)

with sync_playwright() as p:
    exe = shutil.which('google-chrome') or shutil.which('chromium')
    b = p.chromium.launch(executable_path=exe); step = ['Start']
    def neu(data, now=NOW, w=390, dark=False, sw=False):
        ctx = b.new_context(viewport=dict(width=w, height=844 if w > 320 else 640), has_touch=True, is_mobile=True, device_scale_factor=2, service_workers='allow' if sw else 'block', color_scheme='dark' if dark else 'light', timezone_id='Europe/Berlin', locale='de-DE')
        if not sw: ctx.route('**/*', local_only)
        else: ctx.route(URL + 'config.js*', lambda r: r.fulfill(content_type='text/javascript', body='window.APP_CONFIG = {};'))
        ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(data)}); }}")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if m.type == 'error' and 'Failed to load' not in m.text else None); pg.on('dialog', lambda d: d.accept())
        pg.clock.install(time=now); pg.goto(URL); pg.clock.run_for(1500); return pg
    def S(n):
        step[0] = n
        if '--laut' in sys.argv: print(n, len(errors), flush=True)
    def ok(c, m): (None if c else errors.append(f'{step[0]}: {m}'))
    def ruhe(): pg.clock.run_for(450); pg.wait_for_timeout(60); pg.clock.run_for(100)
    def weg(h): pg.evaluate("h => { location.hash = h }", h); pg.wait_for_timeout(60); pg.clock.run_for(200)
    def zu(): pg.evaluate("(async () => { await Sheet.close(); await Modal.close(); if (Live.open) await Live.close(); })()"); ruhe()
    def click(sel, n=0):
        try: pg.locator(sel).nth(n).click(timeout=3000); ruhe()
        except Exception: errors.append(f'{step[0]}: Klick auf {sel} ging nicht')
    J = lambda s, a=None: pg.evaluate(s, a)
    # Was steht seitlich über? Waagrecht schiebbare Reihen sind erlaubt
    UEBER = r'''() => { const o = [], W = document.documentElement.clientWidth; const root = document.querySelector('#sheet:not([hidden])') || document.querySelector('#modal:not([hidden])') || document.querySelector('#live:not([hidden])') || document.querySelector('#view');
      for (const e of root.querySelectorAll('*')) { if (e.closest('svg') && e.tagName !== 'svg') continue; const r = e.getBoundingClientRect(); if (!r.width || r.right <= W + 1) continue;
        let x = e.parentElement, frei = false; while (x && x !== document.body) { if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(x).overflowX) && x.getBoundingClientRect().right <= W + 1 && !x.matches('.sheet-body,.mdl-b,.lv-b,#view,main')) { frei = true; break; } x = x.parentElement; }
        if (!frei) o.push((e.className.baseVal ?? e.className) || e.tagName); }
      if (document.documentElement.scrollWidth > W + 1) o.push('SEITE ' + (document.documentElement.scrollWidth - W) + 'px'); return [...new Set(o)].slice(0, 5); }'''
    KLEIN = r'''sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && !e.disabled).map(e => [e.className || e.dataset.a, Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height), (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 18)]).filter(x => x[1] < 40 || x[2] < 40)'''
    def breit(n):
        u = J(UEBER); ok(not u, f'{n} steht über: {u}')
        if OUT: pg.screenshot(path=f'{OUT}/{n.replace("/", "_").replace(":", "-").replace(" ", "-")}.png')
    FENSTER = ["playerForm(Store.get('player:t3'))", "exerciseDetail('exercise:t1')", "dayPopup(D.week(D.today()).key, 5)", "ipSheet('player:t3')", "gsSheet('player:t3')", "devPlayerView('player:t3', 'einsatz')", "attSheet(D.week(D.add(D.today(), -1)).key, 5)", "lineupSheet('game:next')", "todoSheet()", "soSheet()", "UI.pa = { k: 'woche', v: D.week(D.today()).key }, paSheet()", "liveNote"]

    if 'breite' in NUR:
        for w, dark in ((320, False), (390, True)):
            pg = neu(daten(True), w=w, dark=dark); zu()
            for h in PAGES:
                S(f'{w}px {h}'); weg('#/' + h); ok(J("document.querySelector('#title').textContent") != 'Fehler', 'Fehlerseite'); u = J(UEBER); ok(not u, f'steht über: {u}')
            for f in FENSTER[:-1]:
                S(f'{w}px Fenster {f.split("(")[0]}'); weg('#/heute'); zu(); J(f"(() => {{ {f}; }})()"); ruhe(); u = J(UEBER); ok(not u, f'steht über: {u}'); zu()
            S(f'{w}px Live'); J("Live.show('game:live')"); ruhe(); breit(f'{w}-live-vor'); J("Store.patch('game:live', 'game', { start11: players().slice(0, 11).map(p => p.id), squad: players().map(p => p.id) })"); J("Live.draw()"); click('[data-a=liveStart]'); pg.clock.run_for(660000); ruhe(); breit(f'{w}-live'); k = J(KLEIN, '#live button'); ok(not k, f'Knöpfe unter 40 px: {k[:8]}'); click('[data-a=liveGoal][data-side=f]'); breit(f'{w}-live-tor'); zu()
            S(f'{w}px Turnier'); weg('#/spiele/turnier/2027-03-20'); click('[data-a=ttNew]'); zu(); breit(f'{w}-turnier-vor'); click('[data-a=ttStart]'); pg.clock.run_for(125000); ruhe(); breit(f'{w}-turnier'); k = J(KLEIN, '.tt button:not([data-a=ttSet]):not(.btn.sm):not(.link)'); ok(not k, f'Knöpfe unter 40 px: {k[:8]}')
            S(f'{w}px Wechselturnier'); weg('#/mehr/werkstatt/turnier'); click('[data-a=wtNew]'); click('[data-a=formSave]'); breit(f'{w}-wechselturnier'); k = J(KLEIN, '.wts button, .wtnav button, [data-a=wtNext]'); ok(not k, f'Knöpfe unter 40 px: {k[:6]}')
            S(f'{w}px Platz'); J("setDay(D.week(D.today()).key, 6, { blocks: [{ k: 'akt', min: 15, items: [{ id: 'exercise:t1', min: 15 }] }, { k: 'spiel', min: 30, items: [{ id: 'exercise:t1', min: 30 }] }] })"); weg('#/training/platz/' + J('D.week(D.today()).key') + '/6'); click('[data-a=pzPlay]'); breit(f'{w}-platz'); k = J(KLEIN, '.pzctl button, .brb, .pzm button, .pzend, .pznx, .pz .seg button, .blick button'); ok(not k, f'Knöpfe unter 40 px: {k[:8]}'); click('[data-a=pzTab][data-v=leute]'); breit(f'{w}-platz-spieler'); k = J(KLEIN, '.pzm button, .attc.pk'); ok(not k, f'Spielerknöpfe unter 40 px: {k[:5]}')
            pg.context.close()

    if 'leer' in NUR:
        for data, n in (('[]', 'ganz leer'), (json.dumps([dict(id='player:a', kind='player', data=dict(name='A'))]), 'ein Spieler')):
            pg = neu(data); zu()
            for h in PAGES:
                S(f'{n} {h}'); weg('#/' + h); ok(J("document.querySelector('#title').textContent") != 'Fehler', 'Fehlerseite')
            pg.context.close()

    if 'datum' in NUR:
        pg = neu(daten(), now=datetime(2026, 12, 31, 23, 50)); zu(); S('Kalender 2025–2031')
        bad = J("(() => { const o = []; for (let s = '2025-01-01'; s < '2031-12-31'; s = D.add(s, 1)) { const w = D.week(s), wd = (D.parse(s).getDay() + 6) % 7; if (D.add(D.fromKey(w.key), wd) !== s || D.diff(s, D.add(s, 1)) !== 1) o.push(s + ' ' + w.key); } return o.slice(0, 5); })()"); ok(not bad, f'Woche/Tag falsch: {bad}')
        ok(J("D.week('2027-01-01').key") == '2026-W53', 'KW 53'); ok(J("D.week('2027-01-04').key") == '2027-W01', 'KW 1')
        S('Schnelleingabe über den Jahreswechsel')
        for heute, text, soll in (('2026-12-30', 'am 3.1.', '2027-01-03'), ('2027-01-02', 'am 29.12.', '2026-12-29'), ('2027-01-02', 'am 15.3.', '2027-03-15'), ('2027-06-01', 'am 1.12.', '2027-12-01'), ('2027-03-13', 'am 10.3.', '2027-03-10')):
            r = J("([h, t]) => { const a = D.today; D.today = () => h; const r = snDate(t); D.today = a; return r && r.d; }", [heute, text]); ok(r == soll, f'heute {heute}, „{text}“ → {r} statt {soll}')
        for now in (datetime(2026, 12, 31, 23, 50), datetime(2027, 1, 1, 9, 0), datetime(2027, 3, 28, 9, 0), datetime(2027, 10, 31, 9, 0)):
            pg.context.close(); pg = neu(daten(), now=now); zu()
            for h in PAGES:
                S(f'{now:%d.%m.%Y} {h}'); weg('#/' + h); ok(J("document.querySelector('#title').textContent") != 'Fehler', 'Fehlerseite'); ok(not J("/NaN|undefined|Invalid Date|\\[object/.test(document.querySelector('#view').innerText)"), 'NaN/undefined im Text')
        S('Uhr über die Zeitumstellung'); pg.context.close(); pg = neu(daten(), now=datetime(2027, 3, 28, 1, 55)); zu()
        J("Store.patch('game:live', 'game', { date: D.today(), live: { st: 'run', half: 1, halves: 2, acc: 0, since: Date.now() } })"); pg.clock.run_for(600000); ok(abs(J("liveMs(Store.get('game:live'))") - 600000) < 3000, 'Spieluhr springt')
        pg.context.close()

    if 'spiel' in NUR:
        pg = neu(daten(), now=datetime(2027, 3, 20, 9, 55)); zu(); d = '2027-03-20'; T_ = lambda: J(f"ttOf('{d}')")
        def doppel(sel):
            if not pg.locator(sel).count(): return errors.append(f'{step[0]}: {sel} fehlt – ' + pg.inner_text('#view')[:200].replace('\n', ' | '))
            l = pg.locator(sel).first; l.evaluate("e => e.scrollIntoView({ block: 'center' })"); r = l.bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
            pg.touchscreen.tap(x, y); pg.clock.run_for(150); pg.touchscreen.tap(x, y); ruhe()
        S('Turnier: Doppeltipp Anpfiff'); weg(f'#/spiele/turnier/{d}'); click('[data-a=ttNew]'); zu(); doppel('[data-a=ttStart]'); ok(T_()['g'][0]['st'] == 'run' and len(T_()['g'][0]['log']) == 1, f"{T_()['g'][0]}")
        S('Turnier: Doppeltipp Wechsel'); pg.clock.run_for(125000); ruhe(); doppel('[data-a=ttWechsel]'); ok(len(T_()['g'][0]['log']) == 2, f"{len(T_()['g'][0]['log'])} Einträge"); a, z = T_()['g'][0]['log'][0]['on'], T_()['g'][0]['log'][-1]['on']; plan = J(f"(() => {{ const t = JSON.parse(JSON.stringify(ttOf('{d}'))); t.g[0].log.pop(); return ttPlan(t).P[t.g[0].id][0].on }})()"); ok(sorted(z) == sorted(plan), f'zweimal gewechselt: {z} statt {plan}')
        S('Turnier: Doppeltipp Tor'); doppel('[data-a=ttTor][data-s=f]'); ok(T_()['g'][0]['f'] == 1, f"{T_()['g'][0]['f']} Tore")
        S('Turnier: später zweites Tor'); pg.clock.run_for(5000); click('[data-a=ttTor][data-s=f]'); ok(T_()['g'][0]['f'] == 2, 'zweites Tor zählt nicht')
        S('Turnier: Tipp auf anderen Knopf sofort danach'); click('[data-a=ttTor][data-s=a]'); pg.locator('[data-a=ttTorWeg]').click(); ruhe(); ok(T_()['g'][0]['a'] == 0, 'Zurücknehmen geht nicht')
        S('Schnell nacheinander: gewollte Tipps zählen'); pg.clock.run_for(2000); ruhe()
        def tipp(sel, warte=150):
            l = pg.locator(sel).first; l.evaluate("e => e.scrollIntoView({ block: 'center' })"); r = l.bounding_box(); pg.touchscreen.tap(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); pg.clock.run_for(warte)
        f0, a0 = T_()['g'][0]['f'], T_()['g'][0]['a']; tipp('[data-a=ttTor][data-s=f]'); tipp('[data-a=ttTor][data-s=a]'); ruhe(); g = T_()['g'][0]; ok((g['f'], g['a']) == (f0 + 1, a0 + 1), f"Tore beider Teams: {g['f']}:{g['a']}")
        tipp('[data-a=ttTorWeg]', 250); tipp('[data-a=ttTorWeg]'); ruhe(); g = T_()['g'][0]; ok(g['f'] + g['a'] == f0 + a0, f"zweimal zurücknehmen: {g['f']}:{g['a']}")
        # Die Regel selbst an Prüfknöpfen: Wie viele Tipps kommen an?
        J("window.PR = []; document.addEventListener('click', e => { const el = e.target.closest('[data-pr]'); if (el) { PR.push(el.dataset.pr); e.stopImmediatePropagation(); } }, true)")
        def an(*knoepfe):  # (data-a, Zusatz, x) – gleiche Höhe, 100 ms Abstand
            return J("k => { PR.length = 0; tippAlt.t = 0; k.forEach(([a, p, x], i) => { const b = document.createElement('button'); b.dataset.a = a; b.dataset.p = p; b.dataset.pr = a + p; document.body.appendChild(b); b.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: 300 })); b.remove(); }); return PR.length; }", list(knoepfe))
        for name, soll, k in (('derselbe Knopf', 1, [('aufSet', 'ja', 100), ('aufSet', 'ja', 100)]), ('ja, dann teilweise daneben', 2, [('aufSet', 'ja', 100), ('aufSet', 'teils', 120)]), ('nächster Spieler', 2, [('blickSet', 's1', 100), ('blickSet', 's2', 100)]),
                              ('Knopf darunter gewechselt', 1, [('liveStart', '', 100), ('liveHalf', '', 100)]), ('drei Spieler anwesend', 3, [('attTog', '1', 100), ('attTog', '2', 100), ('attTog', '3', 100)]), ('derselbe Spieler zweimal, ohne Sperre', 2, [('attTog', '1', 100), ('attTog', '1', 100)]),
                              ('Blättern', 2, [('pzStep', '1', 100), ('pzStep', '1', 100)]), ('weit auseinander', 2, [('ttPause', '', 60), ('ttEnde', '', 200)])):
            n = an(*k); ok(n == soll, f'{name}: {n} statt {soll}')
        pg.clock.run_for(5000); J("PR.length = 0"); ruhe()
        S('Turnier: Neuladen'); pg.clock.run_for(60000); m = J(f"ttMs(ttOf('{d}').g[0])"); pg.reload(); pg.clock.run_for(1500); zu(); weg(f'#/spiele/turnier/{d}'); ok(J(f"ttMs(ttOf('{d}').g[0])") >= m and T_()['g'][0]['st'] == 'run' and T_()['g'][0]['f'] + T_()['g'][0]['a'] == f0 + a0 and pg.is_visible('#tt-t'), 'Stand weg')
        S('Turnier: Zurück-Taste'); weg('#/heute'); weg(f'#/spiele/turnier/{d}'); pg.go_back(); ruhe(); pg.go_forward(); ruhe(); ok(pg.is_visible('#tt-t') and T_()['g'][0]['st'] == 'run', 'Uhr weg')
        S('Turnier: Doppeltipp Abpfiff'); pg.clock.run_for(400000); ruhe(); doppel('[data-a=ttEnde]'); g = T_()['g']; ok(g[0]['st'] == 'done' and g[1]['st'] == '', f"{[x['st'] for x in g]}")
        S('Live: Doppeltipp'); J("Store.patch('game:live', 'game', { date: D.today(), start11: players().slice(0, 11).map(p => p.id), squad: players().slice(0, 16).map(p => p.id) })"); J("UI.liveAsked = 'game:live'; Live.open || Live.show('game:live')"); ruhe(); doppel('[data-a=liveStart]'); G = lambda: J("Store.data('game:live')"); ok(G()['live']['st'] == 'run', f"nach Doppeltipp Anpfiff: {G()['live']['st']}")
        pg.clock.run_for(60000); ruhe(); doppel('[data-a=liveGoal][data-side=a]'); ok(len([e for e in G().get('tl', []) if e['t'] == 'goal']) == 1, 'Gegentor doppelt'); J('Sheet.close()'); ruhe()
        S('Live: Zurück-Taste'); J("liveGoalSheet(Store.data('game:live').tl[0].id)"); ruhe(); pg.go_back(); ruhe(); ok(J("Live.open && document.querySelector('#sheet').hidden"), 'Zurück schließt nicht nur das Fenster'); pg.go_back(); ruhe(); ok(not J('Live.open'), 'Zurück schließt Live nicht'); ok(G()['live']['st'] == 'run', 'Uhr angehalten')
        S('Platz: Neuladen'); J("setDay(D.week(D.today()).key, 6, { blocks: [{ k: 'akt', min: 15, items: [{ id: 'exercise:t1', min: 15 }] }] })"); k = J('D.week(D.today()).key'); weg(f'#/training/platz/{k}/6'); click('[data-a=pzPlay]'); click('[data-a=pzTab][data-v=leute]'); click('.attc.pk', 2); click('[data-a=brTap]') if pg.locator('[data-a=brTap]').count() else None; pg.clock.run_for(65000); pg.reload(); pg.clock.run_for(1500); zu(); weg(f'#/training/platz/{k}/6'); ms = J('Pz.ms()'); ok(65000 <= ms < 90000 and J('Pz.s.best.length') == 1, f'Platz-Stand weg: {ms}')
        S('Wechselturnier: Doppeltipp'); weg('#/mehr/werkstatt/turnier'); click('[data-a=wtNew]'); doppel('[data-a=formSave]'); n = J("Store.all('wtour').length"); ok(n == 1, f'{n} Turniere'); zu(); weg('#/mehr/werkstatt/turnier'); J("UI.wtId = Store.all('wtour')[0].id"); J('render()'); doppel('[data-a=wtNext]'); n = J("Store.all('wtour')[0].rounds.length"); ok(n == 2, f'{n} Runden nach einem Doppeltipp')
        S('Schnelleingabe: Doppeltipp Speichern'); weg('#/heute'); zu(); click('[data-a=snOpen]'); pg.fill('#sn-t', 'Erinnere mich Donnerstag an die Leibchen'); ruhe(); n0 = J("Store.all('reminder').length"); doppel('[data-a=snGo]'); n = J("Store.all('reminder').length") - n0; ok(n == 1, f'{n} Erinnerungen')
        pg.context.close()

    if 'offline' in NUR:
        # Eigene Kopie mit leerer config.js: der Service Worker lädt an ctx.route vorbei und darf nie die echte Datenbank sehen
        import tempfile
        kopie = Path(tempfile.mkdtemp()) / 'app'; shutil.copytree(ROOT, kopie, ignore=shutil.ignore_patterns('.git', 'vh', 'tests', 'werkzeug')); (kopie / 'config.js').write_text('window.APP_CONFIG = {};')
        srv2 = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(kopie))); threading.Thread(target=srv2.serve_forever, daemon=True).start(); u2 = f'http://127.0.0.1:{srv2.server_port}/'
        S('Offline'); ctx = b.new_context(viewport=dict(width=390, height=844), timezone_id='Europe/Berlin', locale='de-DE')
        ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; localStorage.setItem('ca_cache_local', {json.dumps(daten())}); }}")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.goto(u2); pg.wait_for_timeout(800)
        if J('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
        J("navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => 1)")  # die App meldet ihn nur über https selbst an
        pg.reload(); pg.wait_for_timeout(800); ctx.set_offline(True); srv2.shutdown(); srv2.server_close()
        pg.reload(); pg.wait_for_timeout(1500)
        ok(J("typeof viewTurnier === 'function' && typeof TIPP === 'object' && players().length") == 27, 'App startet offline nicht vollständig')
        for h in ('heute', 'mehr/werkstatt', 'spiele/turnier/2027-03-20', 'training', 'mehr/papiere'):
            J("h => { location.hash = '#/' + h }", h); pg.wait_for_timeout(200); ok(J("document.querySelector('#title').textContent") != 'Fehler' and len(pg.inner_text('#view')) > 15, f'offline leer: {h}')
        J("Store.put('note:off', 'note', { text: 'offline', created: D.today() })"); pg.reload(); pg.wait_for_timeout(1200); ok(J("!!Store.data('note:off')"), 'Eingabe von unterwegs ist nach Neuladen weg'); ctx.close()
    b.close()
print('\n'.join(dict.fromkeys(errors)) or 'OK – Stresstest'); sys.exit(bool(errors))
