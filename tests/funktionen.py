"""Funktions-Test ab Version 3.3: spielt die wichtigsten Abläufe mit erfundenen Daten durch, ohne die echte Datenbank.
Aufruf: python3 tests/funktionen.py [Ordner für Bilder] [--dunkel] [--breit] [--kontrast]
--kontrast meldet Texte, die sich zu wenig vom Hintergrund abheben (unter 3:1).
Alle Namen hier sind erfunden – niemals echte Daten eintragen (Repo ist öffentlich)."""
import json, random, shutil, sys, threading
from datetime import datetime, date, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT, DARK, BREIT = (args[0] if args else None), '--dunkel' in sys.argv, '--breit' in sys.argv
NOW = datetime(2027, 3, 13, 11, 5)  # Samstag, fünf Minuten nach Anstoß
T = NOW.date(); random.seed(4)
day = lambda n: (T + timedelta(days=n)).isoformat()
def wk(d): y, w, _ = d.isocalendar(); return f'{y}-W{w:02d}'
errors = []
POS = ['TW', 'TW', 'LV', 'LV', 'LIV', 'LIV', 'ZIV', 'RIV', 'RIV', 'RV', 'RV', 'LS', 'RS', 'SECHS', 'SECHS', 'ACHT', 'ACHT', 'ZEHN', 'ZEHN', 'LF', 'LF', 'RF', 'RF', 'NEUN', 'NEUN', 'ACHTFUENF']
NAMES = ['Abo', 'Belux', 'Cirano', 'Dorix', 'Elvor', 'Fenno', 'Gorin', 'Hexan', 'Ivoro', 'Jaruk', 'Kelmo', 'Lumir', 'Mavik', 'Nedro', 'Orlix', 'Pavon', 'Quirl', 'Rasmo', 'Selvin', 'Tarik-Test', 'Ulvar', 'Vento', 'Wexel', 'Xandro', 'Yorik', 'Zeno']
pid = lambda i: f'player:t{i}'
items = [(pid(i), 'player', dict(name=n, short=n, number=i + 1, bmonth=i % 12 + 1, foot='R', tier=['top', 'good', 'good', 'okay', 'q'][(i * 7) % 5], posv={p: 1, **({'ACHT': 2} if p == 'SECHS' else {})}, best=p)) for i, (p, n) in enumerate(zip(POS, NAMES))]
items += [(f'devp:{pid(i)}', 'devp', dict(player=pid(i), lv={k: random.randint(4, 9) for k in ('acc', 'spd', 'end', 'fs', 'wf', 'sp', 'mut', 'vis', 'dec')})) for i in range(26)]
items += [('setting:main', 'setting', dict(trainingDays=[2, 4, 5], trainTimes={'2': '17:30', '4': '17:30', '5': '16:45'}, squadMax=17, gameLen=70, exPlayers=16)),
    ('phase:t1', 'phase', dict(makro='HR', type='wettk', label='Wettkampf', start='2026-08-31', end='2026-12-13')), ('phase:t2', 'phase', dict(makro='RR', type='vorb', label='Vorbereitung', start='2027-01-11', end='2027-02-28')),
    ('phase:t3', 'phase', dict(makro='RR', type='wettk', label='Wettkampf', start='2027-03-01', end='2027-06-13')), ('phase:t4', 'phase', dict(makro='RR', type='nachb', label='Nachbereitung', start='2027-06-14', end='2027-06-27')),
    ('staff:a', 'staff', dict(name='Alma Beispiel', role='Cheftrainer', order=1)), ('staff:b', 'staff', dict(name='Bodo Muster', role='Co-Trainer', order=2)),
    ('club:t1', 'club', dict(name='SV Muster', stadt='Musterstadt', verband='FVM', teams={'2013': dict(level='BZL', status='fix')})), ('contact:t1', 'contact', dict(name='Trainer Muster', club='SV Muster', jahrgang='2013', phone='0000 000')),
    ('game:live', 'game', dict(opponent='SV Muster U14', date=day(0), type='Liga', ha='H', kickoff='11:00', meet='10:00', venue='Beispielweg 1, Musterstadt')),
    ('game:next', 'game', dict(opponent='FC Fiktiv', date=day(8), type='Test', ha='A', kickoff='13:00', meet='12:00')),
    ('topic:t1', 'topic', dict(title='Gegenpressing', area='mt', phases=['UBV'], order=1)), ('topic:t2', 'topic', dict(title='Erster Kontakt', area='tech', phases=['EBB'], order=2)),
    ('goal:s08', 'goal', dict(area='spiel', title='Sofort umschalten', text='6-Sekunden-Regel', auto='trans', ord=1)), ('goal:n23', 'goal', dict(area='entw', sub='Trainer', title='Feedback von Spielern & Eltern', measure='Erfüllt, wenn Elterngespräche waren', ord=2)), ('goal:i01', 'goal', dict(area='ideen', sub='Multisportiv', title='Bouldern', ord=1)),
    ('exercise:t1', 'exercise', dict(name='4 gegen 2 Gegenpressing', setup='Feld 12 x 12 m', rules='Nach Ballverlust sofort gegenpressen', fit={'6': 3}, phases=['UBV'], tphases=['akt'], intensity='hoch')),
    ('stopic:t1', 'stopic', dict(title='Aufstellung Rückrunde', by='staff:a', done=False, created=day(-9))), ('reminder:t1', 'reminder', dict(title='Trikots waschen', date=day(0), repeat='', done={}))]
for i in range(1, 11):  # vergangene Spiele mit Kader, Startelf, Ergebnis
    sq = [pid(0)] + random.sample([pid(x) for x in range(2, 26)], 15); r = random.choice(['3:1', '2:2', '0:2', '4:0', '1:2'])
    items.append((f'game:p{i}', 'game', dict(opponent=['SV Muster', 'FC Beispiel', 'TuS Probe', 'SC Demo'][i % 4], date=day(-7 * i), type='Liga' if i % 3 else 'Test', ha='HA'[i % 2], kickoff='11:00', result=r, squad=sq, start11=sq[:11], goals=dict(f={'EBB': int(r[0])}, a={'UBV': int(r[2])}), review='mutig aufgebaut' if i == 4 else '', reviewTrain='Restverteidigung' if i == 4 else '')))
weeks = {}
for i in range(1, 60):
    d = T - timedelta(days=i)
    if d.isoweekday() in (2, 4, 5) and i > 1:
        ab = random.sample([pid(x) for x in range(26)], random.randint(0, 5)); pr = [pid(x) for x in range(26) if pid(x) not in ab]
        weeks.setdefault(wk(d), {})[str(d.isoweekday())] = dict(att=True, absent=ab, rating=random.randint(2, 5), best=random.sample(pr, 3), push=[pid(25)] if pid(25) in pr else [], topics=['topic:t1'])
weeks.setdefault(wk(T), {})
for i, (k, v) in enumerate(weeks.items()): items.append(('week:' + k, 'week', dict(phase=['UBV', 'EBB', 'GBB'][i % 3], days=v, events=[dict(id='ev:m1', d=3, type='trainer', title='Trainermeeting', time='19:00')] if k == wk(T) else [])))
seed = json.dumps([dict(id=i, kind=k, data=d) for i, k, d in items])

KONTRAST = r'''() => { const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); const rgba = c => { cv.clearRect(0,0,1,1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0,0,1,1); const d = cv.getImageData(0,0,1,1).data; return [d[0],d[1],d[2],d[3]/255]; };
  const over = (a, b) => [0,1,2].map(i => a[i]*a[3] + b[i]*(1-a[3])).concat(1), lum = c => { const f = c.slice(0,3).map(v => { v/=255; return v<=.03928 ? v/12.92 : ((v+.055)/1.055)**2.4; }); return .2126*f[0]+.7152*f[1]+.0722*f[2]; };
  const root = document.querySelector('#sheet:not([hidden])') || document.querySelector('#modal:not([hidden])') || document.querySelector('#live:not([hidden])') || document.querySelector('#app'), out = {}, w = document.createTreeWalker(root, 4);
  while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!n.textContent.trim() || !e.getClientRects().length || e.closest('svg,button:disabled,option,.past,.pastw')) continue; const ly = []; let op = 1, skip = false;
    for (let x = e; x; x = x.parentElement) { const st = getComputedStyle(x); op *= +st.opacity; if (st.backgroundImage !== 'none') { const g = st.backgroundImage.match(/(rgba?|oklab|color)\([^)]*\)/); if (!g) { skip = true; break; } ly.push(rgba(g[0])); } else ly.push(rgba(st.backgroundColor)); if (ly[ly.length-1][3] === 1) break; }
    if (skip || op < .7) continue; let bg = rgba(getComputedStyle(document.body).backgroundColor); for (const l of ly.reverse()) bg = over(l, bg); const fg = over(rgba(getComputedStyle(e).color), bg), a = lum(fg), b = lum(bg), r = (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    if (r < 3) out[(e.className || e.parentElement.className + '>' + e.tagName) + ''] = r.toFixed(1) + ' „' + n.textContent.trim().slice(0, 24) + '“'; } return out; }'''
schwach = {}
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'
def local_only(route):
    u = route.request.url
    if u.startswith(URL + 'config.js'): route.fulfill(content_type='text/javascript', body='window.APP_CONFIG = {};')
    elif u.startswith(URL): route.continue_()
    else: route.abort()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
    def neu(data=seed, team=None, breit=BREIT):
        ctx = b.new_context(viewport=dict(width=1440, height=900) if breit else dict(width=390, height=844), has_touch=not breit, is_mobile=not breit, device_scale_factor=1 if breit else 2, service_workers='block', color_scheme='dark' if DARK else 'light', timezone_id='Europe/Berlin', locale='de-DE', accept_downloads=True)
        ctx.route('**/*', local_only)
        ctx.add_init_script(f"if (!localStorage.getItem('t')) {{ localStorage.t = 1; {f'localStorage.ca_team={json.dumps(team)};' if team else ''} localStorage.setItem('ca_cache_local{'_' + team if team else ''}', {json.dumps(data)}); }}")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'{step[0]}: {e}')); pg.on('console', lambda m: errors.append(f'{step[0]}: {m.text}') if m.type == 'error' and 'Failed to load' not in m.text else None); pg.on('dialog', lambda d: d.accept())
        pg.clock.install(time=NOW); pg.goto(URL); pg.clock.run_for(1500); return pg
    step = ['Start']; pg = neu()
    if pg.evaluate('REMOTE'): sys.exit('Abbruch: Test wäre mit der echten Datenbank verbunden')
    def S(name): step[0] = name
    def ok(cond, msg): (None if cond else errors.append(f'{step[0]}: {msg}'))
    def bild(n):
        pg.clock.run_for(400); pg.wait_for_timeout(260 if OUT else 0)
        w = pg.evaluate('document.documentElement.scrollWidth - innerWidth'); ok(w <= 1, f'{n} ragt {w}px über den Rand')
        x = pg.evaluate("[...document.querySelectorAll('#sheet .sheet-body, #modal .mdl-b, #live .lv-b')].filter(e => e.offsetParent !== null || e.getClientRects().length).map(e => e.scrollWidth - e.clientWidth)"); ok(all(v <= 1 for v in x), f'{n}: Inhalt im Fenster ragt seitlich heraus {x}')
        if '--kontrast' in sys.argv: [schwach.setdefault(k, f'{v} ({n})') for k, v in pg.evaluate(KONTRAST).items()]
        if OUT: pg.screenshot(path=f'{OUT}/{n}.png')
    def click(sel, n=0): pg.locator(sel).nth(n).click(timeout=4000); pg.clock.run_for(450)
    def zu():
        pg.evaluate('Sheet.close()'); pg.wait_for_timeout(120); pg.clock.run_for(150)
    def weg(h): pg.evaluate("h => { location.hash = h }", h); pg.wait_for_timeout(100); pg.clock.run_for(200)
    G = lambda i='game:live': pg.evaluate('i => Store.data(i)', i)

    S('Live öffnet von selbst'); ok(pg.is_visible('#live'), 'Live-Modus ist nicht aufgegangen'); bild('live-0-start')
    S('Live schließen → Kachel'); click('[data-a=liveHide]'); pg.wait_for_timeout(100); ok(not pg.is_visible('#live'), 'lässt sich nicht schließen'); ok(pg.is_visible('.livetile'), 'Kachel fehlt in der Kabine'); pg.clock.run_for(25000); ok(not pg.is_visible('#live'), 'geht ungefragt wieder auf'); bild('kabine-live')
    S('Kadervorschlag'); click('.livetile'); click('[data-a=kvOpen]'); bild('kv-best')
    r = {}
    for m in ('fair', 'train', 'fresh', 'dev', 'best'):
        S('Kadervorschlag ' + m); click(f'[data-a=kvMode][data-v={m}]'); q = pg.evaluate('(() => { const r = UI.kv.r; return { xi: r.xi.map(x => x.id), bench: r.bench, plan: r.plan, form: r.form, fit: r.xi.map(x => x.fit) } })()'); r[m] = q
        ok(len(set(q['xi'])) == 11 and None not in q['xi'], 'keine vollständige Elf'); ok(len(q['bench']) == 6, 'Bank nicht voll'); ok(not set(q['xi']) & set(q['bench']), 'Spieler doppelt'); ok(q['xi'][0] in (pid(0), pid(1)), 'kein Torwart im Tor')
        if m in ('fair', 'dev'): ok(q['plan'], 'Wechselplan fehlt'); bild('kv-' + m)
    ok(r['best']['xi'] != r['fresh']['xi'], 'Kriterien ergeben dieselbe Elf')
    S('Ausfall + Tausch'); click('[data-a=kvOutOpen]'); raus = r['best']['xi'][3]; click(f'[data-a=kvOut][data-id="{raus}"]'); ok(raus not in pg.evaluate('[...UI.kv.r.xi.map(x => x.id), ...UI.kv.r.bench]'), 'Ausfall steht trotzdem im Kader'); click('[data-a=kvOutOpen]')
    click('[data-a=kvPick]', 4); bild('kv-tausch'); neuer = pg.locator('[data-a=kvSwap]').first.get_attribute('data-id'); click('[data-a=kvSwap]'); ok(neuer in pg.evaluate('UI.kv.r.xi.map(x => x.id)'), 'Tausch nicht übernommen')
    click('[data-a=kvMode][data-v=fair]'); click('[data-a=kvTake]'); pg.wait_for_timeout(150); pg.clock.run_for(300); g = G(); ok(len(g['start11']) == 11 and len(g['squad']) == 17 and len(g['lineup']) == 11 and g['subplan'], 'nicht ins Spiel übernommen')
    S('Anpfiff und Uhr'); ok(pg.is_visible('#live'), 'Live-Modus nach Übernahme weg'); click('[data-a=liveStart]'); pg.clock.run_for(12 * 60000 + 2000); ok(pg.inner_text('.lv-time')[:2] in ('11', '12'), 'Uhr falsch: ' + pg.inner_text('.lv-time'))
    S('Tor'); click('[data-a=liveGoal][data-side=f]'); bild('live-tor'); click(f'[data-f=who][data-v="{g["start11"][9]}"]'); click('[data-f=ph][data-v=UBG]'); zu(); click('[data-a=liveGoal][data-side=a]'); click('[data-f=ph][data-v=UBV]'); zu(); click('[data-a=liveGoal][data-side=f]'); zu()
    e = G()['tl']; ok([x['min'] for x in e] == [13, 13, 13] and e[0]['ph'] == 'UBG' and e[0]['who'] == g['start11'][9], f'Tor falsch gespeichert {e}')
    S('Wechsel'); out, inn = g['start11'][8], g['squad'][12]; click(f'.lvp[data-id="{out}"]'); bild('live-wechsel'); click(f'.lvp[data-id="{inn}"]'); s = G()['subs']; ok(len(s) == 1 and s[0]['out'] == out and s[0]['in'] == inn, f'Wechsel falsch {s}')
    S('Neu laden während des Spiels'); pg.clock.run_for(60000); pg.reload(); pg.clock.run_for(1500); ok(pg.is_visible('#live'), 'nach Neustart nicht wieder offen'); ok(pg.inner_text('.lv-time').startswith('13:'), 'Uhr nach Neustart falsch: ' + pg.inner_text('.lv-time'))
    S('Halbzeit'); pg.clock.run_for(24 * 60000); click('[data-a=liveHalf]'); bild('live-halbzeit'); pg.clock.run_for(10 * 60000); click('[data-a=liveSecond]'); ok(pg.inner_text('.lv-time').startswith('35:'), '2. Halbzeit startet nicht bei 35')
    pg.clock.run_for(60000); bild('live-plan'); ok(pg.is_visible('.lv-hint'), 'Wechselplan-Hinweis fehlt'); click('[data-a=livePlanDo]'); ok(len(G()['subs']) == 2, 'geplanter Wechsel nicht ausgeführt'); pg.clock.run_for(34 * 60000); bild('live-ende')
    S('Abpfiff'); click('[data-a=liveEnd]'); bild('live-abpfiff'); click('[data-a=liveEndGo]'); g = G(); ok(g['result'] == '2:1' and g['goals'] == {'f': {'UBG': 1, 'X': 1}, 'a': {'UBV': 1}}, f"Ergebnis falsch {g['result']} {g['goals']}"); mn = pg.evaluate("minutesOf(Store.get('game:live')).mins"); ok(mn[out] == 13 and mn[inn] == 57 and sum(mn.values()) == 770, f'Minuten falsch {mn[out]} {mn[inn]} {sum(mn.values())}')
    click('[data-a=liveFinish]'); pg.wait_for_timeout(200); pg.clock.run_for(300); ok('/spiele/' in pg.url, 'nicht beim Spiel gelandet'); bild('spiel')
    S('Gegner-Karte'); click('[data-a=oppCard]'); bild('gegner'); click('[data-a=oppEdit]'); pg.fill('#f_weak', 'Raum hinter den Außen'); pg.fill('#f_plan', 'früh verlagern'); click('[data-a=formSave]'); pg.wait_for_timeout(200); pg.clock.run_for(200); ok(pg.evaluate("Store.data('club:t1').teams['2013'].scout.weak") == 'Raum hinter den Außen', 'Beobachtung nicht beim Verein'); ok(pg.evaluate("Store.data('club:t1').teams['2013'].level") == 'BZL', 'Niveau überschrieben'); bild('gegner-2'); zu()
    S('Training nachtragen'); weg('#/heute'); pg.clock.run_for(800); ok(pg.is_visible('.att-yn'), 'Abfrage kommt in der Kabine nicht von selbst'); pg.evaluate("attSheet(D.week(D.add(D.today(), -1)).key, 5)"); click('[data-a=attNo]'); click('[data-a=attTog]', 2); click('[data-a=attRate][data-v="4"]')
    for i in range(4): click('[data-a=attPick]', i)
    click('[data-a=attMark][data-v=push]'); click('[data-a=attPick]', 8); bild('training-popup'); click('[data-a=attSave]'); pg.wait_for_timeout(150); pg.clock.run_for(400); dd = pg.evaluate("Store.data('week:' + D.week(D.add(D.today(), -1)).key).days[5]"); ok(len(dd['best']) == 3 and len(dd['push']) == 1 and len(dd['absent']) == 1 and dd['players'] == 25, f'Abfrage falsch {dd}'); zu()
    S('Zu spät'); pg.evaluate("UI.att = null; attSheet(D.week(D.add(D.today(), -1)).key, 5)"); click('[data-a=attTog]', 4); click('[data-a=attTog]', 4); ok(pg.locator('.attc.late').count() == 1, 'zu spät nicht markiert'); bild('zu-spaet'); click('[data-a=attSave]'); pg.wait_for_timeout(150); pg.clock.run_for(400); dd = pg.evaluate("Store.data('week:' + D.week(D.add(D.today(), -1)).key).days[5]"); ok(len(dd['late']) == 1 and len(dd['absent']) == 1 and dd['players'] == 25, f'zu spät falsch {dd}'); zu()
    S('Material: verliehen, defekt, Inventur'); pg.evaluate("Store.put('mat:x1', 'material', { name: 'Ballsack', grp: 'Sonstiges', need: 2, have: 2, order: 1 })"); weg('#/mehr/material'); click('[data-a=editMat][data-id="mat:x1"]'); pg.fill('#f_defect', '1'); pg.fill('#f_lent', 'Betreuer'); click('[data-a=formSave]'); pg.wait_for_timeout(200); pg.clock.run_for(200)
    m = pg.evaluate("({ ...Store.data('mat:x1'), ok: matOk(Store.data('mat:x1')) })"); ok(m['lent'] == 'Betreuer' and m['lentAt'] and not m['ok'], f'Material falsch {m}'); bild('material'); pg.evaluate("Store.patch('mat:x1', 'material', { lentAt: D.add(D.today(), -9) })"); ok('Ballsack zurückholen' in pg.evaluate("todoData().groups.map(g => g.html).join('')"), 'Erinnerung fehlt'); click('[data-a=matBack]'); ok(not pg.evaluate("Store.data('mat:x1').lent"), 'Rückgabe klappt nicht')
    S('Lexikon: lange nicht trainiert'); weg('#/mehr/lexikon/mt'); click('[data-a=topOld]'); ok('vor 2 Tagen' in pg.inner_text('#view') or 'noch nie' in pg.inner_text('#view'), 'Liste fehlt'); bild('lexikon-lange'); click('[data-a=topOld]')
    S('Beteiligung: Wochentag, Zyklus, voll dabei'); weg('#/kader/beteiligung'); x = pg.inner_text('#view'); ok('Nach Zyklus' in x or 'NACH ZYKLUS' in x, 'Zyklus fehlt'); bild('beteiligung'); pg.evaluate("window.scrollTo(0, 99999)"); bild('beteiligung-2')
    S('Wenig Spielzeit'); w = pg.evaluate("""() => { const ps = players(), sq = ps.slice(0, 15).map(p => p.id); const alt = Store.all('game').filter(g => /^game:p/.test(g.id)); alt.forEach(g => Store.patch(g.id, 'game', { cancelled: true })); for (let i = 1; i <= 3; i++) Store.put('game:w' + i, 'game', { date: D.add(D.fromKey(D.week(D.today()).key), -7 * i + 5), type: 'Test', opponent: 'Fiktiv ' + i, squad: sq, start11: sq.slice(0, 11), subs: [], result: '1:0', goals: { f: { UBG: 1 }, a: {} }, out: i === 2 ? [ps[20].id] : [] }); const r = wenigSpielzeit().map(x => x.p.id), erg = [r.includes(sq[0]), r.includes(sq[14]), r.includes(ps[20].id), todoData().groups.map(g => g.html).join('').includes('Wenig Spielzeit')]; alt.forEach(g => Store.patch(g.id, 'game', { cancelled: false })); return erg; }"""); ok(w == [False, True, False, True], f'Warnung falsch {w}'); weg('#/kader/einsatz'); bild('einsatz-wenig'); weg('#/saison/spiele'); ok(pg.is_visible('.gtrend'), 'Tore je Zyklus fehlt'); pg.locator('.gtrend').scroll_into_view_if_needed(); bild('tore-zyklus'); click('[data-a=gsMode]'); ok('Monat' in pg.inner_text('.gtrend'), 'Monat fehlt'); pg.evaluate("[1, 2, 3].forEach(i => Store.remove('game:w' + i))"); pg.clock.run_for(300)
    S('Spielerprofil Training'); weg('#/kader/beteiligung'); click('[data-a=devPlayer]', 20); ok('fehltage' in pg.inner_text('.sheet-body').lower(), 'Reiter Training fehlt'); bild('profil-training'); zu()
    S('Woche: Tagesleiste'); weg('#/saison/woche'); ok(pg.locator('.w7').count() == 7, 'keine 7 Tage'); click('.w7', 1); ok('Dienstag' in pg.inner_text('.dcard'), 'Tag wird nicht gezeigt'); click('.dcard [data-a=tdayOpen]'); ok(pg.is_visible('.pop-top'), 'Planung öffnet nicht'); zu(); weg('#/saison/woche'); click('.w7', 2); click('.dcard[data-a=termEdit]'); zu(); bild('woche')
    S('Formkurve'); weg('#/saison/spiele'); pg.locator('#formcard .hit').nth(3).click(); ok(pg.is_visible('#fbubble') and 'öffnen' in pg.inner_text('#fbubble'), 'Sprechblase fehlt'); bild('formkurve')
    S('Coaching-Karte'); weg('#/mehr/lexikon/mt'); click('[data-a=topicOpen]'); bild('karte-vorschlag'); click('[data-a=cueTake]'); ok(len(pg.evaluate("Store.data('topic:t1').cues")) == 3, 'Karte nicht gespeichert'); bild('karte'); click('[data-a=editTopic]'); pg.fill('#f_c0', 'Jagen'); click('[data-a=formSave]'); pg.wait_for_timeout(150); t = pg.evaluate("Store.data('topic:t1')"); ok(t['cues'][0] == 'Jagen' and 'c0' not in t, 'Stichwort nicht geändert'); zu()
    S('Spieltags-Aufgaben'); weg('#/mehr/spieltag'); bild('spieltag'); click('[data-a=gtType][data-v=Test]'); pg.locator('.ksw:has([data-k=teampunkt])').click(); click('[data-a=gtIdea]'); l = pg.evaluate("gtList(Store.get('game:next')).map(x => x.k)"); ok('teampunkt' not in l and any(x.startswith('c:') for x in l), f'Vorlage greift nicht {l}'); ok('teampunkt' in pg.evaluate("gtList(Store.get('game:live')).map(x => x.k)"), 'Liga-Vorlage mitgeändert'); weg('#/spiele/game:next'); click('[data-a=gtX]'); pg.fill('#f_l', 'Musikbox'); click('[data-a=formSave]'); pg.wait_for_timeout(150); pg.clock.run_for(200); ok('Musikbox' in pg.inner_text('#view'), 'einmalige Aufgabe fehlt'); bild('spiel-kommend')
    S('Live-Probe speichert nichts'); vor = G('game:next'); click('[data-a=liveDemo]'); click('[data-a=liveStart]'); click('[data-a=liveGoal][data-side=f]'); zu(); bild('live-probe'); click('[data-a=liveHide]'); pg.wait_for_timeout(100); ok(G('game:next') == vor, 'Probe hat gespeichert')
    S('Startelf ↔ Taktiktafel'); pg.evaluate("Store.patch('game:next', 'game', { squad: Store.data('game:live').squad, start11: Store.data('game:live').start11, lineup: Store.data('game:live').lineup })"); vor = G('game:next')['lineup']; pg.evaluate("lineupSheet('game:next')"); bild('startelf'); click('[data-a=luBoard]'); pg.wait_for_timeout(200); bild('tafel'); click('[data-a=tbToGame]'); nach = G('game:next')['lineup']; ok(all(abs(vor[k]['x'] - nach[k]['x']) <= 6 and abs(vor[k]['y'] - nach[k]['y']) <= 3 for k in vor), 'Positionen verschoben'); pg.evaluate('A.tbClose()'); pg.wait_for_timeout(100)
    S('Protokoll'); weg('#/mehr/team/meetings'); bild('meetings'); click('[data-a=protOpen]'); pg.locator('.check:has([data-a=prTopic])').click(); pg.clock.run_for(200); pg.fill('#pr-t', 'Hütchen bestellen'); click('[data-a=prWho]', 1); click('[data-a=prDue][data-v=w1]'); ok(pg.input_value('#pr-t') == 'Hütchen bestellen', 'Text geht verloren'); click('[data-a=prAdd]'); pg.fill('#pr-n', 'Gute Stimmung'); bild('protokoll'); click('[data-a=prDone]'); pg.wait_for_timeout(150); pg.clock.run_for(200); m = pg.evaluate("Store.all('mtask')"); ok(len(m) == 1 and m[0]['who'] == 'staff:b' and m[0]['due'] == day(7), f'Beschluss falsch {m}'); ok(pg.evaluate("Store.data('stopic:t1').done"), 'Thema nicht abgehakt'); weg('#/heute'); click('[data-a=todoSheet]'); ok('Hütchen bestellen' in pg.inner_text('#modal'), 'fehlt in Zu erledigen'); bild('zu-erledigen'); pg.evaluate('Modal.close()'); pg.wait_for_timeout(100)
    S('Suche'); click('[data-a=gSearch]'); pg.fill('#gs-q', 'gegenpress'); pg.clock.run_for(300); x = pg.inner_text('#gs-r'); ok('Gegenpressing' in x and '4 gegen 2' in x, 'Treffer fehlen'); bild('suche'); pg.fill('#gs-q', 'tarik'); pg.clock.run_for(300); click('[data-a=gsGo]'); ok('Tarik' in pg.inner_text('.sheet-head'), 'Spieler geht nicht auf'); zu()
    S('Menü'); weg('#/mehr'); bild('menue'); click('[data-a=menuEdit]'); click('[data-a=menuMove][data-k=team][data-d="-1"]'); click('[data-a=menuLow][data-k=scouting]'); c = pg.evaluate("Store.data('setting:menu')"); ok(c['low'] == ['scouting'] and c['order'].index('team') < c['order'].index('kalender'), f'Reihenfolge falsch {c}'); bild('menue-ordnen')
    a, z = pg.locator('[data-mk=material] [data-grip]').bounding_box(), pg.locator('[data-mk=erinnerungen]').bounding_box(); pg.mouse.move(a['x'] + 8, a['y'] + 8); pg.mouse.down(); pg.mouse.move(a['x'] + 8, z['y'] + 2, steps=8); pg.mouse.up(); pg.clock.run_for(100); ok(pg.evaluate("Store.data('setting:menu').order[0]") == 'material', 'Ziehen klappt nicht'); click('[data-a=menuEdit]')
    S('Kalender'); weg('#/mehr/kalender'); bild('kalender'); ics = pg.evaluate("icsFile(kalEvents(kalSet()), icsNow())"); Path('/tmp/test.ics').write_text(ics, newline=''); ok(not any(n in ics for n in NAMES), 'Spielername in der Kalenderdatei'); ok('Trainermeeting' in ics and 'SUMMARY:Training' in ics and 'FC Fiktiv' in ics, 'Termine fehlen'); ok(all(len(l.encode()) <= 75 for l in ics.split('\r\n')), 'Zeile zu lang')
    S('Periodisierung'); weg('#/saison/periodisierung'); o = pg.locator('.pwg[data-id="game:p1"]'); o.scroll_into_view_if_needed(); o.click(); pg.clock.run_for(100)
    if not BREIT: ok(pg.is_visible('#calpop.tapp'), 'Sprechblase fehlt'); bild('oval'); o.click(); pg.wait_for_timeout(100); pg.clock.run_for(100)
    ok('/spiele/' in pg.url, 'Spiel öffnet nicht'); weg('#/saison/periodisierung'); click('[data-a=ferienMode]'); click('[data-a=feierNRW]'); ok(pg.evaluate("holDays()['2027-05-27']") == 'Fronleichnam' and pg.evaluate("isHoliday('2027-03-29')"), 'Feiertage falsch'); click('.pw-days button', 10); bild('ferien'); click('[data-a=ferienMode]')
    S('Ziele ↔ Training'); weg('#/training/woche'); bild('trainingswoche'); weg('#/mehr/ziele/spiel'); ok('zuletzt KW' in pg.inner_text('#view'), 'Wochen fehlen beim Ziel'); bild('ziele'); weg('#/mehr/ziele/ideen'); click('[data-a=ideaPlan]'); bild('idee'); click('.slotgrid [data-a=ideaPlanGo]'); pg.wait_for_timeout(100); pg.clock.run_for(100); ok(pg.evaluate("allEvents().filter(e => e.idea === 'goal:i01').length") == 1, 'Event fehlt'); ok('geplant' in pg.inner_text('#view'), 'Idee zeigt Termin nicht')
    S('Feedback-Ziel'); ok(pg.evaluate('feedbackGoal().ok') is False, 'zu früh erfüllt'); pg.evaluate("(() => { const k = 'week:' + D.week(D.add(D.today(), -7)).key, w = Store.data(k); Store.put(k, 'week', { ...w, events: [{ id: 'ev:e', d: 2, type: 'eltern' }] }); })()"); ok(pg.evaluate('feedbackGoal().ok') is True, 'nicht erfüllt trotz Elterngespräch')
    S('Übungen aus Notizen'); weg('#/training/uebungen'); click('[data-a=mdImport]'); bild('import'); pg.fill('#md-txt', "---\nspieler: 10-14\ntags: [spielform]\n---\n# Umschaltspiele\n## 6 gegen 4 auf zwei Tore\n**Aufbau:** Halbes Feld, [[Minitore|zwei Minitore]]\n### Ablauf\n- Ballgewinn → sofort in die Tiefe\n- 6 Sekunden Zeit\n### Coachingpunkte\n1. Erster Blick nach vorne\n## 4 gegen 2 Gegenpressing\nRegeln: neu\n"); click('[data-a=mdText]'); bild('import-liste'); L = pg.evaluate('MDI.list'); ok([x['name'] for x in L] == ['4 gegen 2 Gegenpressing', '6 gegen 4 auf zwei Tore'] and L[1]['setup'].startswith('Halbes Feld, zwei Minitore') and L[1]['coach'] == 'Erster Blick nach vorne' and len(L[1]['fit']) == 5, f'falsch gelesen {L}'); click('[data-a=mdGo]'); pg.wait_for_timeout(100); ok(pg.evaluate("Store.all('exercise').length") == 7 and pg.evaluate("Store.data('exercise:t1').rules").startswith('Nach'), 'Übernahme falsch')
    S('Einstellungen'); weg('#/mehr/einstellungen'); bild('einstellungen'); weg('#/training/woche'); click('[data-a=tdayOpen]'); bild('training-tag'); zu()
    if '--kontrast' in sys.argv:
        for h in ('heute', 'saison/zyklen', 'saison/woche', 'saison/spiele', 'saison/spiele/tests', 'saison/spiele/tests/pool', 'saison/phase/phase:t3', 'kader/tiers', 'kader/feld', 'kader/beteiligung', 'kader/einsatz', 'kader/spieler', 'kader/positionen', 'training/uebungen', 'mehr/erinnerungen', 'mehr/team', 'mehr/team/aufgaben', 'mehr/team/themen', 'mehr/ziele/entw', 'mehr/ziele/alle', 'mehr/kontakte', 'mehr/vereine', 'mehr/material', 'mehr/scouting', 'mehr/einrichtung'):
            weg('#/' + h); zu(); bild('seite-' + h.replace('/', '-').replace(':', ''))
        for js in ("subsSheet('game:live')", "goalsForm('game:live')", "waSheet('game:next')", "agendaSheet()", "devPlayerView('player:t3', 'entw')", "devPlayerView('player:t3', 'einsatz')", "clubDetail('club:t1')", "termForm(D.week(D.today()).key)", "playerForm(Store.get('player:t3'))", "exerciseDetail('exercise:t1')", "A.devStart()", "A.zReview()", "posSheet('LV')", "A.teamPick()", "syncSheet()"):
            S(js); pg.evaluate(js); bild('fenster-' + js.split('(')[0]); zu()
    pg.context.close()

    S('Einrichtung neues Team'); pg = neu('[]', 'herren'); bild('leer'); click('[data-a=setupStart]'); bild('einrichtung-1'); click('[data-a=suSave]'); ok(pg.evaluate('phases().length') == 6, f"Phasen: {pg.evaluate('phases().length')}"); ok(pg.evaluate('phases().every((p, i, a) => !i || D.add(a[i - 1].end, 1) === p.start)'), 'Lücke zwischen den Phasen')
    click('[data-a=suDay][data-d="1"]') if pg.locator('[data-a=suDay][data-d="1"][aria-pressed=false]').count() else None; bild('einrichtung-2'); click('[data-a=suSave]'); pg.fill('#su-pl', 'Abo, 1, TW\n7 Belux\nCirano, Sturm\n' + '\n'.join(NAMES[3:14])); bild('einrichtung-3'); click('[data-a=suSave]'); ps = pg.evaluate('players()'); ok(len(ps) == 14 and any(x['name'] == 'Belux' and x['number'] == 7 for x in ps) and any(x['name'] == 'Cirano' and x['group'] == 'Sturm' for x in ps), 'Spieler falsch gelesen')
    pg.fill('#su-gm', 'Sa 20.03. 15:00 H SV Muster Liga\n27.03.2027 A FC Fiktiv II Testspiel'); bild('einrichtung-4'); click('[data-a=suSave]'); pg.wait_for_timeout(150); pg.clock.run_for(200); gs = pg.evaluate("Store.all('game').sort(byDate)"); ok([(x['opponent'], x['date'], x['kickoff'], x['ha'], x['type']) for x in gs] == [('SV Muster', '2027-03-20', '15:00', 'H', 'Liga'), ('FC Fiktiv II', '2027-03-27', '', 'A', 'Test')], f'Spiele falsch {gs}'); bild('einrichtung'); weg('#/heute'); bild('herren-kabine'); click('[data-a=todoSheet]'); ok('Einrichtung' in pg.inner_text('#modal'), 'Einrichtung fehlt in Zu erledigen'); bild('herren-todo'); pg.context.close()
    b.close()
if schwach: print('Schwacher Kontrast:\n' + '\n'.join(f'  {v}  .{k}' for k, v in schwach.items()))
print('\n'.join(dict.fromkeys(errors)) or 'OK – alle Abläufe')
sys.exit(bool(errors))
