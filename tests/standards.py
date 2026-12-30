"""Standards: Vorschlag aus der Startelf, Tauschen, Größe, Zweiter, eigene Sätze, Blatt, Schützen im Matchplan, Rechte. Nur erfundene Daten.
Aufruf: python3 tests/standards.py [Ordner für Bilder] [--dunkel] [--breit] [--kontrast]"""
from pathlib import Path
_q = (Path(__file__).resolve().parent / 'matchplan.py').read_text(encoding='utf-8').split("    S('Vorschlag'); ok(J(")[0]
TEST = '''
    PL = lambda k, i='game:mp': J(f"sdtPlan(Store.get('{i}'), sdtV('{k}'))")
    def voll(k, i='game:mp'): bz = PL(k, i); ok(sorted(bz) == sorted(J(f"sdtElf(Store.get('{i}'))")), f'{k}: nicht jeder genau einmal: {bz}'); return bz
    S('Vorschlag'); weg('#/spiele/game:mp'); ok(pg.locator('[data-a=sdtAuf]').count() == 1, 'Zeile im Spiel fehlt'); click('[data-a=sdtAuf]'); ok('standards' in J('location.hash') and pg.locator('.sdtc').count() == 4, 'Übersicht'); bild('1-liste', True)
    [voll(k) for k in ('eins', 'gegen', 'fks', 'fkg')]; tw = J("sdtElf(Store.get('game:mp')).filter(i => sdtTw(Store.data(i)))"); ok(not tw or PL('gegen')[0] == tw[0], 'Torwart steht nicht im Tor')
    J("(() => { const e = sdtElf(Store.get('game:mp')).filter(i => !sdtTw(Store.data(i))); Store.patch(e[3], 'player', { foot: 'R' }); Store.patch(e[4], 'player', { foot: 'L' }); e.forEach((i, n) => { if (n !== 3 && n !== 4) Store.patch(i, 'player', { foot: '' }); }); window.E = e; })()")
    bz = PL('eins'); ok(bz[0] == J('E[3]') and bz[5] == J('E[4]'), f'Schützen passen nicht zum Fuß: {bz}')
    S('Größe'); J("mehrAuf('sdtg', true); render()"); ruhe(); g1 = J('E[7]'); click(f'[data-a=sdtGr][data-id="{g1}"]'); ok(G(g1)['gr'] == 'g' and g1 in [PL('eins')[i] for i in (1, 2, 4)], 'Großer steht nicht vor dem Tor'); [click(f'[data-a=sdtGr][data-id="{g1}"]') for _ in (1, 2)]; ok(G(g1)['gr'] == '', 'Größe lässt sich nicht zurücknehmen'); click(f'[data-a=sdtGr][data-id="{g1}"]')
    S('Tauschen'); click('.sdtc'); bild('2-feld', True); ok(pg.locator('.sdtp').count() == 11, 'elf Plätze'); alt = PL('eins'); click('.sdtp', 6); ok('Rückraum' in pg.inner_text('.sdtw'), 'Erklärung fehlt'); bild('3-gewaehlt'); click('.sdtp', 7); neu_ = voll('eins'); ok(neu_[6] == alt[7] and neu_[7] == alt[6] and [x for i, x in enumerate(neu_) if i not in (6, 7)] == [x for i, x in enumerate(alt) if i not in (6, 7)], f'Tausch: {alt} {neu_}')
    S('Seite'); click('[data-a=sdtSeite][data-v=R]'); ok(pg.locator('.sdtp').nth(0).inner_text().split()[1] == J(f"sdtN('{neu_[5]}')"), 'von rechts schießt der andere'); bild('4-rechts'); click('.sdtp', 0); click('.sdtp', 6); n3 = voll('eins'); ok(n3[5] == neu_[6] and n3[6] == neu_[5], 'Tausch von rechts trifft die falschen'); click('[data-a=sdtSeite][data-v=L]')
    S('Zweiter'); click('.sdtp', 0); opt = pg.eval_on_selector_all('[data-sdtz] option', 'l => l.map(o => o.value)'); pg.select_option('[data-sdtz]', opt[-1]); ruhe(); ok(J("sdtZweiter(Store.get('game:mp'), sdtV('eins'), 0)") == opt[-1], 'Zweiter nicht gespeichert')
    S('Groß gefragt'); click('.sdtp', 0); click('.sdtp', 6); click('[data-a=sdtHoch]'); ok(G()['std']['eins']['gr']['6'] is True, 'Großer gefragt'); voll('eins')
    S('Satz'); click('[data-a=sdtText]'); pg.locator('#sheet input, #sheet textarea').first.fill('Schuss <b>aufs</b> Tor'); click('[data-a=formSave]'); ok('Schuss <b>aufs</b> Tor' in pg.inner_text('.sdtl') and J("Store.data('setting:std').auf.eins['6']"), 'eigener Satz oder Schutz vor HTML')
    S('Zurück'); click('[data-a=sdtNeu]'); ok('eins' not in G()['std'], 'eigene Wahl bleibt'); voll('eins')
    S('Wechsel der Startelf'); J("Store.patch('game:mp', 'game', { std: { eins: { p: { 6: E[2], 7: E[2], 8: 'player:gibtsnicht' } } } })"); voll('eins'); J("(() => { const g = Store.data('game:mp'), l = { ...g.lineup }; l['player:t20'] = l['player:t19']; delete l['player:t19']; Store.patch('game:mp', 'game', { start11: g.start11.map(i => i === 'player:t19' ? 'player:t20' : i), lineup: l }); })()"); [voll(k) for k in ('eins', 'gegen', 'fks', 'fkg')]
    S('Blatt'); weg('#/mehr/standards'); ruhe(); click('[data-a=sdtOk]'); g = G(); ok(g['std']['ok'] == '2027-03-19' and g['prep']['cornerL'] == J("sdtN(sdtPlan(Store.get('game:mp'), sdtV('eins'))[0])"), 'Schützen fehlen im Matchplan'); ok(pg.locator('#mp-v canvas').count() == 1, 'Blatt fehlt'); bild('5-blatt')
    LG = J("""(() => { const T = sdtSeite(Store.get('game:mp')).o.filter(e => e.k === 't' && e.s.trim()).map(e => ({ s: e.s, x: e.x, r: e.x + paBreit(e.s, e.f, e.g), o: e.y - e.g * .72, u: e.y + e.g * .2 })), r = []; for (const t of T) if (t.x < 10 || t.r > 832 || t.o < 8 || t.u > 589) r.push('am Rand: ' + t.s); for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.u, b.u) - Math.max(a.o, b.o) > 1) r.push(a.s + ' / ' + b.s); } return { r, t: T.map(t => t.s).join(' ') }; })()"""); ok(not LG['r'], f"Blatt: {LG['r']}"); ok(not any(w in LG['t'].lower() for w in ('groß', 'klein', 'top')), 'Größe steht auf dem Blatt')
    if OUT: Path(f'{OUT}/6-blatt.png').write_bytes(base64.b64decode(J("mpQuer(() => paMalen(sdtSeite(Store.get('game:mp')), 1100)).toDataURL('image/png').split(',')[1]")))
    ok(J("kbSpiel(Store.get('game:mp')).length") > 1, 'Kabinen-Bildschirm'); zu()
    S('Ohne Startelf'); J("UI.sdtG = 'game:mp2'"); weg('#/mehr/standards/eins'); J('render()'); ruhe(); ok('Erst die Startelf' in pg.inner_text('main'), 'Hinweis ohne Startelf')
    S('Sieben Spieler'); J("Store.patch('game:mp2', 'game', { start11: sdtElf(Store.get('game:mp')).slice(0, 7) }); render()"); ruhe(); bz = PL('eins', 'game:mp2'); ok(len([x for x in bz if x]) == 7 and 'offen' in pg.inner_text('main'), 'zu wenige Spieler'); J("sdtSeite(Store.get('game:mp2'))")
    S('Co-Trainer'); J("ROLE = 'viewer'; UI.sdtG = 'game:mp'"); weg('#/mehr/standards'); J('render()'); ruhe(); ok(not pg.locator('[data-a=sdtGr]').count(), 'Co-Trainer darf die Größe ändern')
    S('Spieler-Seite'); ok('"gr"' not in J("JSON.stringify(typeof spTermine === 'function' ? spTermine() : [])"), 'Größe auf der Spieler-Seite')
    b.close()
'''
exec(compile(_q + TEST, __file__, 'exec'))
if '--kontrast' in sys.argv and schwach: errors += [f'Kontrast: {v}' for v in schwach.values()]
print('\n'.join(['FEHLER:'] + errors) if errors else 'OK – Standards: Vorschlag, Größe, Tauschen, Zweiter, Blatt, Rechte')
sys.exit(1 if errors else 0)
