'use strict';
/* Standards: vier feste Varianten, die App besetzt sie aus der Startelf, der Trainer tauscht. Seite #/mehr/standards, Blatt „Wer macht was“ beim Matchplan.
     game.std.<k> { p: { Platz: Spieler }, zw: { Platz: Spieler }, gr: { Platz: true|false } }   nur eigene Entscheidungen, der Rest wird jedes Mal vorgeschlagen
     game.std.ok  Datum von „Passt so“, schreibt zugleich die Schützen in game.prep.cornerL …
     player.gr    'g' | 'm' | 'k'   Größe, nur fürs Trainerteam. Nie anzeigen, drucken oder vergleichen
     setting:std  { auf: { <k>: { Platz: Satz } }, n: { <k>: Name } }   eigene Sätze und Namen
   Nur vor dem Spiel und auf Papier. Alles in Metern: x ab Tormitte (links minus), y ab Torlinie, das Tor ist oben.
   Platz: [Name, x, y, Auftrag, { g: groß gefragt, p: passende Positionen, f: Schussfuß, z: Laufziel, zn: Zielname, o: Schrift über dem Kreis, m: Mauer, gezeigt bei }]
   w = Plätze der beiden Schützen (links, rechts), x0 = linker Bildrand, linie = Abwehrlinie beim Freistoß */
window.AX = window.AX || {};
const SDT_H = 68, SDT_B = 56, SDT_O = 7.5;
const sdtLauf = (a, b, c, d) => [['1. Pfosten', ...a, 'Lauf mit Tempo vor deinen Gegner.', { g: 1, p: ['ST', 'IV'], z: [-4.8, 5.4], zn: [-8.6, 1.7] }], ['Mitte', ...b, 'Starte spät, geh voll zum Ball.', { g: 1, p: ['IV'], z: [.6, 5.8], zn: [0, 1.7] }], ['2. Pfosten', ...c, 'Lauf hinten herum, nimm den Abpraller.', { p: ['FL', 'ST'], z: [5.6, 5.4], zn: [8.6, 1.7] }], ['Elfmeterpunkt', ...d]];
const SDT = [
  { k: 'eins', art: 'Ecke für uns', n: 'Erster Pfosten', c: '#7c5ce0', x0: -36.6, w: [0, 5], ball: [-34, 0], flug: [-5.4, 5], pl: [
    ['Schütze', -31.6, 2.6, 'Hoch auf den ersten Pfosten.', { f: 'R' }], ...sdtLauf([-9, 11], [9.4, 17.8], [12.6, 9.6], [0, 11, 'Bleib hier, nimm den Abpraller.', { g: 1, p: ['IV'] }]),
    ['Rückraum', -9.5, 21.5, 'Hol dir den zweiten Ball.', { f: 'L' }], ['Rückraum', 1.5, 22, 'Hol dir den zweiten Ball.', { p: ['ZM'] }], ['Absicherung', -15, 40, 'Bleib hinten, halte die Mitte zu.', { p: ['AV'] }], ['Absicherung', 7, 40, 'Bleib hinten, schau zum Gegner.', { p: ['AV'] }], ['Absicherung', -4, 33, 'Steh vor den beiden anderen.', { p: ['ZM'] }], ['Torwart', -4, 53, 'Steh weit vorn, fang lange Bälle ab.', { p: ['TW'] }]] },
  { k: 'gegen', art: 'Ecke gegen uns', n: 'Raum und Gegenspieler', c: '#d14a5a', x0: -36.6, ball: [-34, 0], flug: [-5.6, 4.4], pl: [
    ['Torwart', 0, 0, 'Ruf laut, wenn du kommst.', { p: ['TW'], o: 1 }], ['1. Pfosten', -7.6, 5.4, 'Dein Raum. Klär jeden kurzen Ball.', { p: ['ZM', 'AV'] }], ['2. Pfosten', 7.6, 5.4, 'Dein Raum. Schau zum Ball.', { p: ['AV'] }], ['Mitte', 0, 5.4, 'Dein Raum. Geh zuerst zum Ball.', { g: 1, p: ['IV'] }],
    ['Gegenspieler', -13, 15.4, 'Nimm deinen Mann, bleib dran.', { g: 1, p: ['IV'] }], ['Gegenspieler', 13, 15.4, 'Nimm deinen Mann, bleib dran.', { g: 1, p: ['ST'] }], ['Gegenspieler', 0, 15.6, 'Nimm deinen Mann, bleib dran.', { p: ['AV', 'ZM'] }], ['Kurz', -22, 7, 'Geh raus, wenn sie kurz spielen.', { p: ['FL'] }],
    ['Rückraum', -9.4, 26, 'Hol dir den zweiten Ball.', { p: ['ZM'] }], ['Rückraum', 9.4, 26, 'Hol dir den zweiten Ball.', { p: ['FL', 'ZO'] }], ['Vorn bleiben', 0, 42, 'Lauf los, wenn wir den Ball haben.', { p: ['FL', 'ZO'] }]] },
  { k: 'fks', art: 'Freistoß für uns', n: 'Von der Seite', c: '#2f7fb8', x0: -36.6, w: [0, 5], ball: [-26, 24], flug: [-1.5, 7.4], linie: 18, pl: [
    ['Schütze', -28.5, 26, 'Hoch vor den Torwart.', { f: 'R' }], ...sdtLauf([-10.2, 20.6], [-2.5, 20.6], [12.9, 20.6], [5.2, 20.6, 'Lauf nach, nimm den Abpraller.', { g: 1, p: ['IV'], z: [2.6, 12] }]),
    ['Rückraum', -17, 28, 'Hol dir den zweiten Ball.', { f: 'L' }], ['Rückraum', 0, 32, 'Hol dir den zweiten Ball.', { p: ['ZM'] }], ['Absicherung', -17, 46, 'Bleib hinten, halte die Mitte zu.', { p: ['AV'] }], ['Absicherung', 9, 46, 'Bleib hinten, schau zum Gegner.', { p: ['AV'] }], ['Absicherung', -7.6, 37, 'Steh vor den beiden anderen.', { p: ['ZM'] }], ['Torwart', -4, 53, 'Steh weit vorn, fang lange Bälle ab.', { p: ['TW'] }]] },
  { k: 'fkg', art: 'Freistoß gegen uns', n: 'Mit Mauer', c: '#c26a12', x0: -28, mitte: 1, ball: [-2, 26], pl: [
    ['Torwart', 1, 1, 'Stell die Mauer, sag wie viele.', { p: ['TW'], o: 1 }], ['Mauer', -2.8, 16.8, 'Du stehst außen, der Torwart richtet dich.', { g: 1, p: ['ST'], m: [-11.4, 39] }], ['Mauer', -2.2, 16.8, 'Eng stehen, nicht wegdrehen.', { g: 1, p: ['IV'], m: [-3.8, 39] }], ['Mauer', -1.6, 16.8, 'Eng stehen, nicht wegdrehen.', { p: ['ZM'], m: [3.8, 39] }], ['Mauer', -1, 16.8, 'Eng stehen, nicht wegdrehen.', { p: ['FL'], m: [11.4, 39] }],
    ['Gegenspieler', -13, 17, 'Bleib zwischen Mann und Tor.', { p: ['AV'] }], ['Gegenspieler', 7.8, 17, 'Bleib zwischen Mann und Tor.', { p: ['AV'] }], ['Gegenspieler', 21.4, 17, 'Bleib zwischen Mann und Tor.', { g: 1, p: ['IV'] }], ['Rückraum', -11, 28, 'Geh raus, wenn sie kurz spielen.', { p: ['ZM'] }], ['Rückraum', 8, 28, 'Hol dir den zweiten Ball.', { p: ['FL', 'ZO'] }], ['Vorn bleiben', 0, 51, 'Lauf los, wenn wir den Ball haben.', { p: ['ZO', 'FL'] }]] }];
const sdtV = k => SDT.find(v => v.k === k);
const sdtSet = () => Store.data('setting:std') || {}, sdtSatz = (v, i) => ((sdtSet().auf || {})[v.k] || {})[i] || v.pl[i][3], sdtNam = v => (sdtSet().n || {})[v.k] || v.n;

// ── Besetzung: Torwart, Schützen, Große, dann Position. Rechnet nur, speichert nichts ──
const SDT_POS = { TW: 'TW', LIV: 'IV', ZIV: 'IV', RIV: 'IV', LV: 'AV', RV: 'AV', LS: 'AV', RS: 'AV', SECHS: 'ZM', ACHT: 'ZM', ZEHN: 'ZO', ACHTFUENF: 'ZO', LF: 'FL', RF: 'FL', NEUN: 'ST' }, SDT_GRP = { TW: ['TW'], Abwehr: ['IV', 'AV'], Mittelfeld: ['ZM'], Sturm: ['ST'] };
function sdtPos(p) { const pv = p.posv || {}, l = Object.keys(pv).sort((a, b) => (b === p.best) - (a === p.best) || pv[a] - pv[b]).map(k => SDT_POS[k]).filter(Boolean); return l.length ? [...new Set(l)] : SDT_GRP[p.group] || []; }
const sdtTw = p => sdtPos(p)[0] === 'TW';
const sdtElf = g => Object.keys(lineupOf(g)).slice(0, 11), sdtBank = g => { const e = sdtElf(g); return (g.squad || []).filter(i => !e.includes(i) && Store.items.has(i)); };
const sdtGross = (g, v, i) => { const x = (((g.std || {})[v.k] || {}).gr || {})[i]; return x === undefined ? !!v.pl[i][4].g : x; };
function sdtPunkte(p, q, gross) {
  const pos = sdtPos(p), i = pos.length ? Math.min(...pos.map((x, r) => { const j = (q.p || []).indexOf(x); return j < 0 ? 9 : j + r * .5; })) : 9; if ((q.p || []).includes('TW') !== sdtTw(p)) return -99;
  return (gross ? { g: 9, k: 0 }[p.gr] ?? 4 : p.gr === 'g' ? -2 : 0) + (q.f ? (p.foot === q.f ? 8 : p.foot === 'B' ? 7 : 0) + ({ ZO: 3, FL: 2, ZM: 1 }[pos[0]] || -3) : 0) + (i > 8 ? 0 : 3 - i);
}
function sdtPlan(g, v) {
  const elf = sdtElf(g), fest = ((g.std || {})[v.k] || {}).p || {}, b = v.pl.map(() => ''), frei = new Set(elf);
  v.pl.forEach((_, i) => { if (frei.has(fest[i])) { b[i] = fest[i]; frei.delete(fest[i]); } });
  const rang = i => { const q = v.pl[i][4]; return (q.p || []).includes('TW') ? 9 : q.f ? 8 : sdtGross(g, v, i) ? 7 : 1; };
  for (const i of v.pl.map((_, i) => i).filter(i => !b[i]).sort((x, y) => rang(y) - rang(x) || x - y)) { const n = [...frei].sort((x, y) => sdtPunkte(Store.data(y), v.pl[i][4], sdtGross(g, v, i)) - sdtPunkte(Store.data(x), v.pl[i][4], sdtGross(g, v, i)))[0]; if (n) { b[i] = n; frei.delete(n); } }
  return b;
}
// Schützen und Torwart haben einen Zweiten, sonst übernimmt, wer reinkommt
function sdtZweiter(g, v, i, b = sdtPlan(g, v)) {
  const zw = ((g.std || {})[v.k] || {}).zw || {}, q = v.pl[i][4]; if (zw[i] !== undefined && zw[i] !== b[i] && (!zw[i] || Store.items.has(zw[i]))) return zw[i];
  if ((q.p || []).includes('TW')) return sdtBank(g).find(n => sdtTw(Store.data(n))) || ''; if (!q.f) return '';
  return b.filter((x, k) => x && !v.w.includes(k) && !sdtTw(Store.data(x))).sort((x, y) => sdtPunkte(Store.data(y), q) - sdtPunkte(Store.data(x), q))[0] || '';
}
const sdtN = id => { const p = Store.data(id); return p ? mpVorname(p) : 'offen'; }, sdtPl = (v, i) => v.w && v.w.includes(i) ? `Schütze ${i === v.w[0] ? 'links' : 'rechts'}` : v.pl[i][0];

// ── Feld. Von der anderen Seite tauschen nur die beiden Schützen, der Rest wird gespiegelt ──
const sdtS = () => UI.sdt || (UI.sdt = { seite: 'L', sel: -1 });
const sdtR = v => sdtS().seite === 'R' && !v.mitte, sdtIx = (v, i) => sdtR(v) && v.w ? i === v.w[0] ? v.w[1] : i === v.w[1] ? v.w[0] : i : i, sdtX = (v, x) => sdtR(v) ? -x : x, sdtRand = v => sdtR(v) ? -v.x0 - SDT_B : v.x0;
function sdtFeld(v, kl) {
  const m = x => sdtX(v, x), k = (kl ? 'sk' : 'sf') + v.k, d = kl ? 1 : .45, B = [m(v.ball[0]), v.ball[1]], mau = v.pl.some(p => p[4].m);
  const pf = (a, b, art) => { const X = m(a[0]), Z = m(b[0]), l = Math.hypot(Z - X, b[1] - a[1]), t = art === 'l' && !kl ? 3 / l : 0; return `<path d="M${X + (Z - X) * t} ${a[1] + (b[1] - a[1]) * t}L${Z} ${b[1]}" fill="none" stroke="${art === 'l' ? '#fff' : '#ffd166'}" stroke-width="${d}" ${art === 'l' ? '' : `stroke-dasharray="${d * 3} ${d * 2.4}"`} marker-end="url(#${k}${art})"/>`; };
  const mk = (n, c) => `<marker id="${k}${n}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`;
  return `<svg viewBox="${sdtRand(v)} ${-SDT_O} ${SDT_B} ${SDT_H}" preserveAspectRatio="${kl ? 'xMidYMin slice' : 'none'}" aria-hidden="true"><defs>${mk('l', '#fff')}${mk('b', '#ffd166')}<linearGradient id="${k}g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#2f9058"/><stop offset="1" stop-color="#1c6a3c"/></linearGradient></defs><rect x="-60" y="-8" width="120" height="80" fill="url(#${k}g)"/>
    ${[-3, -2, -1, 0, 1, 2, 3].map(i => `<path d="M${i * 17 - 9} 72l16 -80h8l-16 80z" fill="#fff" opacity=".055"/>`).join('')}
    <g fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="${kl ? .5 : .28}"><path d="M-34 72V0H34V72M-34 52.5H34"/><rect x="-20.16" y="0" width="40.32" height="16.5"/><rect x="-9.16" y="0" width="18.32" height="5.5"/><path d="M-7.31 16.5A9.15 9.15 0 0 0 7.31 16.5M-33 0A1 1 0 0 1 -34 1M33 0A1 1 0 0 0 34 1M-9.15 52.5A9.15 9.15 0 0 1 9.15 52.5"/></g>
    <circle cx="0" cy="11" r=".35" fill="#fff" opacity=".7"/><rect x="-3.66" y="-1.8" width="7.32" height="1.8" fill="#fff" opacity=".9"/>${v.linie && !kl ? `<path d="M-20 ${v.linie}H20" stroke="#ff9aa5" stroke-width=".35" stroke-dasharray="1.2 .9"/>` : ''}
    ${mau ? `<rect x="-3.1" y="16.4" width="2.4" height=".9" rx=".3" fill="#fff"/>${kl ? '' : `<path d="M-3.3 17.4Q-6 26 -4.4 34.4" fill="none" stroke="#fff" stroke-width=".22" stroke-dasharray=".9 .7"/><rect x="-15.8" y="34.4" width="31.6" height="11.8" rx="2.4" fill="#0b3f22" opacity=".55"/>`}` : ''}
    ${v.pl.filter(p => p[4].z).map(p => pf([p[1], p[2]], p[4].z, 'l')).join('')}${v.flug ? pf(v.ball, v.flug, 'b') : ''}${kl ? v.pl.filter(p => !p[4].m).map(p => `<circle cx="${m(p[1])}" cy="${p[2]}" r="1.5" fill="#fff"/>`).join('') : ''}<circle cx="${B[0]}" cy="${B[1]}" r="${kl ? 1.1 : .65}" fill="#ffd166"/></svg>`;
}

// ── Seite ──
const sdtG = () => { const g = UI.sdtG && Store.get(UI.sdtG); return g && !g.cancelled ? g : nextGame(D.today()); };
function sdtGrund(g, v, i, id, platz) {
  const q = v.pl[i][4], p = Store.data(id), pos = sdtPos(p); if ((((g.std || {})[v.k] || {}).p || {})[i] === id) return 'von dir gewählt'; if ((q.p || []).includes('TW')) return sdtTw(p) ? 'Torwart' : 'kein Torwart in der Startelf';
  if (q.f) return platz !== 'Schütze' ? `schießt von ${i === v.w[0] ? 'links' : 'rechts'}` : p.foot === q.f ? `${q.f === 'R' ? 'Rechter' : 'Linker'} Fuß, der Ball dreht rein` : p.foot === 'B' ? 'beidfüßig' : p.foot ? 'war noch frei' : 'starker Fuß fehlt im Profil';
  if (sdtGross(g, v, i)) return p.gr === 'g' ? 'hier hilft Größe' : 'kein Großer mehr frei oder Größe fehlt'; return pos.some(x => (q.p || []).includes(x)) ? 'passt zu seiner Position' : 'war noch frei';
}
function sdtGroesse(ids) {
  if (!canEdit('player')) return ''; const L = ids.map(i => Store.get(i)).filter(Boolean).sort(byName), n = L.filter(p => p.gr).length;
  return mehr('sdtg', 'Wer ist groß?', `<p class="small mute" style="margin:0 0 8px">Einmal tippen: groß. Noch einmal: klein. Noch einmal: normal.</p><div class="sdtg">${L.map(p => `<button class="attc ${p.gr === 'g' ? 'on' : ''}" data-a="sdtGr" data-id="${esc(p.id)}">${esc(p.short || p.name)}${p.gr === 'g' ? ' · groß' : p.gr === 'k' ? ' · klein' : ''}</button>`).join('')}</div>`, n ? `${n} von ${L.length} eingetragen, nur ihr Trainer seht das` : 'Einmal antippen, dann passt der Vorschlag besser');
}
function viewStandards(k) {
  const g = sdtG(), v = sdtV(k); if (!g) return { title: 'Standards', back: true, html: '<div class="card small">Lege zuerst ein Spiel an. Dann schlägt die App vor, wer was macht.</div>' };
  const elf = sdtElf(g), kopf = `<div class="sdtk"><div class="grow"><b>${esc(shortOpp(g.opponent))}</b><span>${D.long(g.date)}${g.std && g.std.ok ? ' · steht' : ''}</span></div>${elf.length ? `<button class="btn" data-a="sdtBlatt" data-id="${esc(g.id)}">Wer macht was</button>` : ''}</div>`;
  if (!elf.length) return { title: 'Standards', back: true, html: `${kopf}<div class="card"><b>Erst die Startelf</b><p class="small" style="margin:6px 0 12px">Sobald sie steht, verteilt die App alle Aufgaben. Du tauschst nur noch, was dir nicht passt.</p><button class="btn primary block" data-a="pickStart" data-id="${esc(g.id)}">Aufstellen</button></div>${sdtKarten()}` };
  if (!v) return { title: 'Standards', back: true, html: `${kopf}${elf.length < 11 ? `<div class="ppw">Erst ${elf.length} stehen auf dem Feld, ein paar Plätze bleiben offen. <button class="link" data-a="pickStart" data-id="${esc(g.id)}">Aufstellen</button></div>` : ''}${sdtKarten()}${sdtWechsel(g)}${sdtGroesse([...elf, ...sdtBank(g)])}<button class="btn primary block" style="margin-top:14px" data-a="sdtOk" data-id="${esc(g.id)}">Passt so, Blatt ansehen</button><p class="small mute" style="margin:8px 4px">Die Schützen stehen danach auch im Matchplan und auf dem Kabinen-Bildschirm.</p>` };
  const S = sdtS(), b = sdtPlan(g, v), sel = S.sel, pos = (x, y) => `left:${(x - sdtRand(v)) / SDT_B * 100}%;top:${(y + SDT_O) / SDT_H * 100}%`, eigen = ((g.std || {})[v.k] || {});
  let w = '<p class="sdth">Tippe zwei Jungs an, dann tauschen sie.</p>';
  if (sel >= 0 && v.pl[sel]) { const i = sdtIx(v, sel), id = b[i], tw = v.pl[sel][0] === 'Torwart', z = sdtZweiter(g, v, i, b); w = `<h2>${v.pl[sel][0]}: ${esc(sdtN(id))}</h2>${id ? `<small>${sdtGrund(g, v, i, id, v.pl[sel][0])}</small>` : ''}<p class="sdta">${esc(sdtSatz(v, sel))}</p>
      <label class="z"><span>Der Zweite</span><select data-sdtz="${i}" aria-label="Der Zweite für ${v.pl[sel][0]}"><option value="">wer reinkommt</option>${[...elf, ...sdtBank(g)].filter(x => x !== id && (!tw || sdtTw(Store.data(x)))).map(x => `<option value="${esc(x)}" ${z === x ? 'selected' : ''}>${esc(sdtN(x))}</option>`).join('')}</select></label>
      ${tw ? '' : `<button class="btn sm" data-a="sdtHoch" data-i="${i}" aria-pressed="${sdtGross(g, v, i)}">${sdtGross(g, v, i) ? '✓ Hier soll ein Großer hin' : 'Hier einen Großen hin'}</button>`}${canEdit('setting') ? ` <button class="btn sm" data-a="sdtText" data-k="${v.k}" data-i="${sel}">Satz ändern</button>` : ''}`; }
  const plz = v.pl.map((s, j) => { const id = b[sdtIx(v, j)], p = id && Store.data(id), q = s[4]; return `<button class="sdtp ${s[0] === 'Torwart' ? 'tw' : ''} ${q.o ? 'o' : ''} ${sel === j ? 'on' : ''}" style="${q.m ? pos(...q.m) : pos(sdtX(v, s[1]), s[2])}" data-a="sdtTipp" data-i="${j}" aria-label="${s[0]}: ${esc(sdtN(id))}" aria-pressed="${sel === j}"><em>${p && p.number ? esc(p.number) : '–'}</em><b>${esc(sdtN(id))}</b>${q.zn ? '' : `<span>${s[0]}</span>`}</button>`; }).join('');
  return { title: v.art, back: true, html: `<div class="sdtv" style="--c:${v.c}"><div>${v.mitte ? `<div class="sec"><span class="grow">${esc(sdtNam(v))}</span></div>` : `<div class="chips" role="group" aria-label="Seite">${[['L', 'Von links'], ['R', 'Von rechts']].map(([x, l]) => `<button class="chip ${S.seite === x ? 'on' : ''}" aria-pressed="${S.seite === x}" data-a="sdtSeite" data-v="${x}">${l}</button>`).join('')}</div>`}
    <div class="sdtf">${sdtFeld(v)}${v.linie ? `<span class="zn ab" style="${pos(sdtX(v, -20), v.linie - 1.5)}">Abwehr</span>` : ''}${v.pl.filter(s => s[4].zn).map(s => `<span class="zn" style="${pos(sdtX(v, s[4].zn[0]), s[4].zn[1])}">${s[0]}</span>`).join('')}${plz}</div>
    <div class="card sdtw" aria-live="polite">${w}</div>${Object.keys(eigen.p || {}).length || Object.keys(eigen.zw || {}).length || Object.keys(eigen.gr || {}).length ? `<button class="btn block" data-a="sdtNeu" data-k="${v.k}">Wieder die Idee der App</button>` : ''}</div>
    <div>${sec('Alle Aufträge', canEdit('setting') ? `<button class="link" data-a="sdtName" data-k="${v.k}">Umbenennen</button>` : '')}<div class="card list sdtl">${v.pl.map((s, j) => { const i = sdtIx(v, j), z = sdtZweiter(g, v, i, b); return `<button class="${sel === j ? 'on' : ''}" data-a="sdtTipp" data-i="${j}" data-rauf="1"><b>${esc(sdtN(b[i]))} <span>${s[0]}</span></b><small>${esc(sdtSatz(v, j))}${z ? ` · Der Zweite: ${esc(sdtN(z))}` : ''}</small></button>`; }).join('')}</div></div></div>` };
}
function sdtKarten() { const s = sdtS().seite; sdtS().seite = 'L'; const h = SDT.map(v => `<button class="card sdtc" style="--c:${v.c}" data-a="open" data-h="#/mehr/standards/${v.k}"><span class="sk">${sdtFeld(v, true)}</span><span class="t"><i>${v.art}</i><b>${esc(sdtNam(v))}</b></span>${icon('chev', 'chev')}</button>`).join(''); sdtS().seite = s; return `<div class="sdtks">${h}</div>`; }

// ── Blatt „Wer macht was“: A4 quer, beim Matchplan. Nur Vorname, Nummer, Platz ──
function sdtSeite(g) { return mpQuer(() => {
  const b = paBlatt(), elf = sdtElf(g), P = SDT.map(v => ({ v, b: sdtPlan(g, v) })), X = 28, W = 786, nb = 158, sb = (W - nb) / 4, y0 = 128, zh = Math.min(35, 385 / Math.max(1, elf.length));
  b.r(0, 0, 842, 66, '#2f2268').p([[520, 0], [610, 0], [560, 66], [470, 66]], '#372878').i('w', 28, 10, 32, 45).t(74, 32, 'Wer macht was', 'hb', 21, '#ffffff').t(74, 51, [`gegen ${shortOpp(g.opponent)}`, D.long(g.date), mpAn(g)].filter(Boolean).join(' · '), 'h', 12, '#d5ccf4', 'l', 700);
  P.forEach(({ v }, i) => { const x = X + nb + i * sb; b.t(x + 6, 93, v.art, 'hb', 14, PA.ink, 'l', sb - 12).t(x + 6, 109, sdtNam(v), 'h', 11, PA.grau, 'l', sb - 12).r(x + 4, 117, sb - 10, 4, v.c, 2); });
  const L = elf.map(i => ({ id: i, ...Store.data(i) })).sort((a, c) => (+a.number || 99) - (+c.number || 99));
  L.forEach((p, r) => { const y = y0 + r * zh; if (r % 2 === 0) b.r(X, y, W, zh, '#f3f0fb', 6); b.t(X + 30, y + zh / 2 + 5.5, p.number ? String(p.number) : '–', 'h', 14, PA.grau, 'r').t(X + 40, y + zh / 2 + 5.5, mpVorname(p), 'hb', 15.5, PA.ink, 'l', nb - 46); P.forEach(({ v, b: q }, i) => { const j = q.indexOf(p.id); b.t(X + nb + i * sb + 6, y + zh / 2 + 5, j < 0 ? '–' : sdtPl(v, j), v.w && v.w.includes(j) ? 'hb' : 'h', 13.5, PA.ink, 'l', sb - 12); }); });
  let y = y0 + L.length * zh + 22; const zw = {}; P.forEach(({ v, b: q }) => v.pl.forEach((_, i) => { const z = sdtZweiter(g, v, i, q); if (z && q[i]) { const t = `${sdtPl(v, i)}: ${sdtN(z)}`; (zw[t] = zw[t] || []).push(v.art); } }));
  const teile = Object.entries(zw).map(([t, a]) => t + (a.length < 2 || !/^Schütze|^Torwart/.test(t) ? ` (${a.join(', ')})` : '')), satz = `Der Zweite: ${teile.length ? teile.join(', ') + '. ' : ''}Sonst übernimmt, wer reinkommt.`;
  if ((g.prep || {}).penalty) { b.t(X + 6, y, 'Elfmeter: ' + g.prep.penalty, 'hb', 12.5); y += 17; } paUmbruch(satz, 'h', 11, W - 12, 3).forEach((s, i) => b.t(X + 6, y + i * 14, s, 'h', 11, '#3f3a55'));
  return b; }); }
// Zeile im Spiel, unter dem Matchplan. Nur vor dem Spiel und nur, wo elf gegen elf gespielt wird
const sdtZeile = g => g.cancelled || g.tentative || g.date < D.today() || hasRes(g) || PLACE_TYPES.includes(g.type) || !Object.keys(lineupOf(g)).length ? '' : `<div class="linkrow" data-a="sdtAuf" data-id="${esc(g.id)}"><span class="grow"><b>Standards</b> · ${g.std && g.std.ok ? 'steht, jeder hat seinen Platz' : 'Vorschlag fertig, wer was macht'}</span>${icon('chev', 'chev')}</div>`;
mpArt.std = ['Standards', sdtSeite, 'A4 quer. Zeig es vor dem Spiel und häng es in die Kabine.'];

const sdtPut = (g, k, part) => { const std = { ...(g.std || {}) }; if (part) std[k] = { ...(std[k] || {}), ...part }; else delete std[k]; return Store.patch(g.id, 'game', { std }) !== false; };
Object.assign(window.AX, {
  sdtAuf: el => { UI.sdtG = el.dataset.id; go('#/mehr/standards'); },
  sdtSeite: el => { sdtS().seite = el.dataset.v; sdtS().sel = -1; render(); },
  sdtTipp: el => { const S = sdtS(), j = +el.dataset.i, g = sdtG(), v = sdtV(route().parts[1]); if (!v) return; const rauf = !!el.dataset.rauf;
    if (S.sel === j) S.sel = -1; else if (S.sel < 0 || rauf) S.sel = j;
    else { const a = sdtIx(v, S.sel), c = sdtIx(v, j), b = sdtPlan(g, v), e = (g.std || {})[v.k] || {}, p = { ...(e.p || {}) }, zw = { ...(e.zw || {}) }; S.sel = -1; if (b[c]) p[a] = b[c]; else delete p[a]; if (b[a]) p[c] = b[a]; else delete p[c]; delete zw[a]; delete zw[c]; if (sdtPut(g, v.k, { p, zw })) toast(`${sdtN(b[a])} und ${sdtN(b[c])} getauscht`); }
    render(); if (rauf && S.sel >= 0) { const f = $('.sdtf'); if (f) f.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } },
  sdtHoch: el => { const g = sdtG(), v = sdtV(route().parts[1]), i = +el.dataset.i, e = (g.std || {})[v.k] || {}, p = { ...(e.p || {}) }; delete p[i]; sdtPut(g, v.k, { p, gr: { ...(e.gr || {}), [i]: !sdtGross(g, v, i) } }); render(); },
  sdtNeu: el => { sdtS().sel = -1; if (sdtPut(sdtG(), el.dataset.k, null)) toast('Die Idee der App ist wieder da'); render(); },
  sdtGr: el => { const id = el.dataset.id, x = Store.data(id).gr; mehrAuf('sdtg', true); Store.patch(id, 'player', { gr: x === 'g' ? 'k' : x === 'k' ? '' : 'g' }); render(); },
  sdtText: el => { const v = sdtV(el.dataset.k), i = +el.dataset.i; openForm({ title: v.pl[i][0], value: { t: sdtSatz(v, i) }, fields: [{ k: 't', l: 'Auftrag in einem kurzen Satz', auto: true, hint: 'Leer lassen: Der Satz der App kommt zurück.' }], onSave: async x => { const s = sdtSet(), auf = { ...(s.auf || {}) }, a = { ...(auf[v.k] || {}) }; if (x.t && x.t !== v.pl[i][3]) a[i] = x.t; else delete a[i]; auf[v.k] = a; Store.put('setting:std', 'setting', { ...s, auf }); await Sheet.close(); render(); } }); },
  sdtName: el => { const v = sdtV(el.dataset.k); openForm({ title: v.art, value: { t: sdtNam(v) }, fields: [{ k: 't', l: 'So heißt sie bei uns', auto: true }], onSave: async x => { const s = sdtSet(), n = { ...(s.n || {}) }; if (x.t && x.t !== v.n) n[v.k] = x.t; else delete n[v.k]; Store.put('setting:std', 'setting', { ...s, n }); await Sheet.close(); render(); } }); },
  sdtOk: el => { const g = Store.get(el.dataset.id), prep = { ...(g.prep || {}) }; for (const [k, l, r] of [['eins', 'cornerL', 'cornerR'], ['fks', 'fkL', 'fkR']]) { const v = sdtV(k), b = sdtPlan(g, v); if (b[v.w[0]]) prep[l] = sdtN(b[v.w[0]]); if (b[v.w[1]]) prep[r] = sdtN(b[v.w[1]]); } if (Store.patch(g.id, 'game', { prep, std: { ...(g.std || {}), ok: D.today() } }) === false) return; render(); mpBlatt(g.id, 'std'); },
  sdtBlatt: el => mpBlatt(el.dataset.id, 'std'),
});
document.addEventListener('change', e => { const z = e.target.dataset && e.target.dataset.sdtz; if (z === undefined) return; const g = sdtG(), v = sdtV(route().parts[1]); if (!v) return; sdtPut(g, v.k, { zw: { ...(((g.std || {})[v.k] || {}).zw || {}), [z]: e.target.value } }); render(); });
