'use strict';
/* Papiere (Version 5.4): Wochenzettel, Monatsplan, Einschätzungsbogen und Entwicklungsplan als PDF im Stil der App.
   Ein Blatt ist eine Liste von Zeichenbefehlen (Text, Linie, runde Fläche, Vieleck, Bild). Dieselbe Liste wird als Vorschau gemalt und als PDF geschrieben,
   ohne fremde Bibliothek und ohne Internet. Kein Blatt enthält Level oder Einstufungen. Spielzeiten stehen nur im Steckbrief für den nächsten Trainer (steckbrief.js).
   Einschätzungsbogen: 'alt' = Vorlage des Trainers, 'neu' = neues Aussehen mit denselben Punkten, 'app' = Merkmale der App mit Skala und Pfeilen
   week:<KW>.zettel { titel } */
window.AX = window.AX || {};

const PA = { W: 595, H: 842, ink: '#1f1b33', grau: '#6b6780', lila: '#3b2b86', akz: '#5a43bd', soft: '#f5f3fb', rand: '#e2ddf2', tuerk: '#0e7f7b', img: {} };
const PA_F = { h: ['Helvetica', '', 'Helvetica,Arial,sans-serif'], hb: ['Helvetica-Bold', 'bold', 'Helvetica,Arial,sans-serif'], hi: ['Helvetica-Oblique', 'italic', 'Helvetica,Arial,sans-serif'], hbi: ['Helvetica-BoldOblique', 'italic bold', 'Helvetica,Arial,sans-serif'] };
const paCss = (f, s) => `${PA_F[f][1]} ${s}px ${PA_F[f][2]}`;
const paCtx = () => PA.ctx || (PA.ctx = document.createElement('canvas').getContext('2d'));
// Zeichen, die Standardschriften im PDF kennen; alles andere (ğ, ş, ć …) auf den Grundbuchstaben zurückführen
const PA_WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, 'Š': 138, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, 'š': 154, 'œ': 156, 'ž': 158, 'Ÿ': 159 };
const PA_ERS = { '−': '–', 'ı': 'i', 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D', '\u00a0': ' ' };
const paTxt = s => [...String(s ?? '')].map(c => { c = PA_ERS[c] || c; if (PA_WIN[c] || c.charCodeAt(0) < 128 || (c.charCodeAt(0) > 159 && c.charCodeAt(0) < 256)) return c; const b = c.normalize('NFD')[0]; return b && b.charCodeAt(0) < 256 ? b : ''; }).join('');
const paBreit = (s, f, g) => { const c = paCtx(); c.font = paCss(f, g); return c.measureText(paTxt(s)).width; };
// Passt ein Text nicht in die Breite, wird er erst etwas kleiner und dann gekürzt
function paPass(s, f, g, b) { while (g > 7.5 && paBreit(s, f, g) > b) g -= .5; if (paBreit(s, f, g) > b) { while (s.length > 1 && paBreit(s + '…', f, g) > b) s = s.slice(0, -1); s = s.trimEnd() + '…'; } return [s, g]; }
function paUmbruch(s, f, g, b, max = 3) { const out = []; let z = ''; for (const w of String(s).split(/\s+/)) { if (z && paBreit(z + ' ' + w, f, g) > b) { out.push(z); z = w; } else z = z ? z + ' ' + w : w; } if (z) out.push(z); return out.slice(0, max); }
const paBlatt = () => { const o = []; return { o,
  t(x, y, s, f = 'h', g = 11, c = PA.ink, al = 'l', b = 0) { if (b) [s, g] = paPass(String(s), f, g, b); const w = paBreit(s, f, g); o.push({ k: 't', x: al === 'c' ? x - w / 2 : al === 'r' ? x - w : x, y, s: paTxt(s), f, g, c }); return this; },
  l(x1, y1, x2, y2, c = PA.rand, w = 1) { o.push({ k: 'l', x1, y1, x2, y2, c, w }); return this; },
  r(x, y, w, h, fill = '', r = 0, c = '', lw = .8) { o.push({ k: 'r', x, y, w, h, fill, r: Math.min(r, w / 2, h / 2), c, lw }); return this; },
  p(pts, fill) { o.push({ k: 'p', pts, fill }); return this; },
  i(n, x, y, w, h) { if (PA.img[n]) o.push({ k: 'i', n, x, y, w, h }); return this; } }; };
// Wappen einmal laden, auf weißem Grund
async function paWappen() { if (PA.img.w) return; const im = new Image(); im.src = 'icons/wappen.png'; try { await im.decode(); } catch (_) { return; } const c = document.createElement('canvas'); c.width = im.naturalWidth * 3; c.height = im.naturalHeight * 3; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); PA.img.w = { c, w: c.width, h: c.height, d: atob(c.toDataURL('image/jpeg', .92).split(',')[1]) }; }
// Pfad einer runden Fläche: [Befehl, Punkte …], für Vorschau und PDF gleich
function paRund(e) { const { x, y, w, h, r } = e, k = r * .4477; return r ? [['m', x + r, y], ['l', x + w - r, y], ['c', x + w - k, y, x + w, y + k, x + w, y + r], ['l', x + w, y + h - r], ['c', x + w, y + h - k, x + w - k, y + h, x + w - r, y + h], ['l', x + r, y + h], ['c', x + k, y + h, x, y + h - k, x, y + h - r], ['l', x, y + r], ['c', x, y + k, x + k, y, x + r, y]] : [['m', x, y], ['l', x + w, y], ['l', x + w, y + h], ['l', x, y + h]]; }
function paMalen(bl, breite) {
  const c = document.createElement('canvas'), q = Math.min(3, (window.devicePixelRatio || 1)) * breite / PA.W; c.width = Math.round(PA.W * q); c.height = Math.round(PA.H * q); const x = c.getContext('2d'); x.scale(q, q); x.fillStyle = '#fff'; x.fillRect(0, 0, PA.W, PA.H);
  const pfad = l => { x.beginPath(); for (const [a, ...p] of l) a === 'm' ? x.moveTo(...p) : a === 'l' ? x.lineTo(...p) : x.bezierCurveTo(...p); x.closePath(); };
  for (const e of bl.o) { if (e.k === 't') { x.font = paCss(e.f, e.g); x.fillStyle = e.c; x.fillText(e.s, e.x, e.y); } else if (e.k === 'l') { x.strokeStyle = e.c; x.lineWidth = e.w; x.beginPath(); x.moveTo(e.x1, e.y1); x.lineTo(e.x2, e.y2); x.stroke(); } else if (e.k === 'i') x.drawImage(PA.img[e.n].c, e.x, e.y, e.w, e.h); else { pfad(e.k === 'p' ? e.pts.map((p, i) => [i ? 'l' : 'm', ...p]) : paRund(e)); if (e.fill) { x.fillStyle = e.fill; x.fill(); } if (e.c) { x.strokeStyle = e.c; x.lineWidth = e.lw; x.stroke(); } } }
  return c;
}
function paPdf(blätter, titel) {
  const fk = Object.keys(PA_F), ik = Object.keys(PA.img), objs = [], n2 = v => (Math.round(v * 100) / 100).toString(), rgb = c => [1, 3, 5].map(i => n2(parseInt(c.slice(i, i + 2), 16) / 255)).join(' '), Y = y => n2(PA.H - y);
  const str = s => '(' + [...s].map(c => { const v = PA_WIN[c] || c.charCodeAt(0); return v < 32 ? ' ' : c === '(' || c === ')' || c === '\\' ? '\\' + c : String.fromCharCode(v); }).join('') + ')', add = s => { objs.push(s); return objs.length; }, pf = l => l.map(([a, ...p]) => p.map((v, i) => i % 2 ? Y(v) : n2(v)).join(' ') + ' ' + a).join(' ') + ' h';
  add(''); add(''); const fo = fk.map(k => add(`<</Type/Font/Subtype/Type1/BaseFont/${PA_F[k][0]}/Encoding/WinAnsiEncoding>>`)), io = ik.map(k => { const m = PA.img[k]; return add(`<</Type/XObject/Subtype/Image/Width ${m.w}/Height ${m.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${m.d.length}>>stream\n${m.d}\nendstream`); });
  const res = `<</Font<<${fk.map((k, i) => `/${k} ${fo[i]} 0 R`).join('')}>>${ik.length ? `/XObject<<${ik.map((k, i) => `/I${k} ${io[i]} 0 R`).join('')}>>` : ''}>>`, pg = [];
  const op = e => e.k === 't' ? `BT /${e.f} ${n2(e.g)} Tf ${rgb(e.c)} rg ${n2(e.x)} ${Y(e.y)} Td ${str(e.s)} Tj ET` : e.k === 'l' ? `${rgb(e.c)} RG ${n2(e.w)} w ${n2(e.x1)} ${Y(e.y1)} m ${n2(e.x2)} ${Y(e.y2)} l S` : e.k === 'i' ? `q ${n2(e.w)} 0 0 ${n2(e.h)} ${n2(e.x)} ${Y(e.y + e.h)} cm /I${e.n} Do Q` : `${e.fill ? rgb(e.fill) + ' rg ' : ''}${e.c ? `${rgb(e.c)} RG ${n2(e.lw)} w ` : ''}${pf(e.k === 'p' ? e.pts.map((p, i) => [i ? 'l' : 'm', ...p]) : paRund(e))} ${e.fill && e.c ? 'B' : e.fill ? 'f' : 'S'}`;
  for (const b of blätter) { const s = b.o.map(op).join('\n'), c = add(`<</Length ${s.length}>>stream\n${s}\nendstream`); pg.push(add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PA.W} ${PA.H}]/Resources ${res}/Contents ${c} 0 R>>`)); }
  objs[0] = '<</Type/Catalog/Pages 2 0 R>>'; objs[1] = `<</Type/Pages/Count ${pg.length}/Kids[${pg.map(p => p + ' 0 R').join(' ')}]>>`; const info = add(`<</Title${str(paTxt(titel))}>>`);
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const off = []; objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; }); const x = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${objs.length + 1}/Root 1 0 R/Info ${info} 0 R>>\nstartxref\n${x}\n%%EOF`;
  const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return new Blob([u], { type: 'application/pdf' });
}

// ── Gemeinsamer Rahmen: lila Kopf mit den Streifen der App, Wappen, Fußzeile ──
const paVerein = () => setting().vereinsname || 'FC Hennef 05';
const paTeam = () => TEAM === 'herren' ? 'Herren' : 'U14';
const paSaison = () => { const y = seasonY(); return `${y}/${String(y + 1).slice(2)}`; };
const paBis = (t, dauer) => { if (!/^\d\d:\d\d$/.test(t || '')) return ''; const [h, m] = t.split(':').map(Number), v = h * 60 + m + dauer; return `${t} – ${String(Math.floor(v / 60) % 24).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
function paKopf(b, titel, unter) {
  b.r(0, 0, PA.W, 100, '#33266f'); for (const [x, w, c] of [[300, 62, '#3b2b86'], [380, 90, '#4a389f'], [488, 46, '#5a46b6'], [552, 120, '#6a56c6']]) b.p([[x + 34, 0], [Math.min(PA.W, x + w + 34), 0], [Math.min(PA.W, x + w), 100], [Math.min(PA.W, x), 100]], c);
  return b.r(40, 20, 48, 60, '#ffffff', 10).i('w', 45, 24, 38, 52).t(104, 50, titel, 'hb', 23, '#ffffff', 'l', 330).t(104, 71, unter, 'h', 12, '#ddd6f7', 'l', 330).t(555, 45, `${paVerein()} · ${paTeam()}`, 'hb', 10.5, '#ffffff', 'r').t(555, 60, `Saison ${paSaison()}`, 'h', 9.5, '#ddd6f7', 'r');
}
const paFuss = (b, s = '') => b.l(40, 812, 555, 812, PA.rand, .8).t(40, 826, s || `${paVerein()} · ${paTeam()}`, 'h', 8.5, PA.grau);
const paSek = (b, x, y, s) => b.p([[x + 4, y - 11], [x + 9, y - 11], [x + 5, y + 2], [x, y + 2]], PA.akz).t(x + 16, y, s, 'hb', 14);
const paDreieck = (b, x, y, auf, c) => b.p(auf ? [[x - 4, y + 3], [x + 4, y + 3], [x, y - 4]] : [[x - 4, y - 3], [x + 4, y - 3], [x, y + 4]], c);

// ── Wochenzettel ──
function paWocheTitel(key) {
  const mon = D.fromKey(key), so = D.add(mon, 6), lg = d => Store.all('game').some(g => !g.cancelled && g.type === 'Liga' && g.date >= d && g.date <= D.add(d, 6)), p = phaseAt(mon) || phaseAt(so), ps = phases();
  if (lg(mon) && ps.length) { let n = 0; for (let m = D.week(ps[0].start).monday; m <= mon; m = D.add(m, 7)) if (lg(m)) n++; return `Meisterschaftswoche ${n}`; }
  return p ? `${p.label}, Woche ${weeksOf(p).findIndex(w => w.key === key) + 1}` : `Kalenderwoche ${+key.slice(6)}`;
}
function paWoche(key) {
  const b = paBlatt(), w = weekData(key), z = w.zettel || {}, P = GP[w.phase], mon = D.fromKey(key), tg = paTage(key), gs = Store.all('game').filter(g => !g.cancelled && !g.tentative && g.date >= mon && g.date <= D.add(mon, 6)).sort(byDate), pr = P ? pzWoche(w.phase).slice(0, 3) : [], tk = talksOf(key), wt = d => WD[(D.parse(d).getDay() + 6) % 7 + 1];
  const sp = n => { const k = Math.max(1, Math.min(3, n)); return { k, b: (515 - (k - 1) * 10) / k, x: i => 40 + (i % k) * ((515 - (k - 1) * 10) / k + 10) }; }, leer = (y, s) => { b.r(40, y, 515, 34, PA.soft, 11).t(56, y + 21, s, 'h', 11, PA.grau); return y + 34; };
  paKopf(b, z.titel || paWocheTitel(key), `${D.short(mon)} bis ${D.short(D.add(mon, 6))}`);
  b.r(40, 118, 515, 46, PA.soft, 13); if (P) b.r(52, 129, 36, 24, P.c, 8).t(70, 145.5, P.s, 'hb', 12.5, '#ffffff', 'c').t(100, 139, 'Schwerpunkt der Woche', 'h', 9.5, PA.grau).t(100, 154, P.l, 'hb', 14); else b.t(56, 146, 'Schwerpunkt noch offen', 'h', 12, PA.grau);
  let y = 196; paSek(b, 40, y, gs.length > 1 ? 'Spiele' : 'Spiel'); y += 12;
  if (!gs.length) y = leer(y, 'Spielfrei'); else { const l = gs.slice(0, 6), S = sp(l.length); l.forEach((g, i) => { const x = S.x(i), yy = y + Math.floor(i / S.k) * 60; b.r(x, yy, S.b, 52, PA.soft, 13).r(x, yy + 12, 4, 28, PA.akz, 2).t(x + 16, yy + 21, wt(g.date) + (g.kickoff && !g.kickoffU ? `, ${g.kickoff} Uhr` : ''), 'h', 10.5, PA.grau, 'l', S.b - 24).t(x + 16, yy + 38, shortOpp(g.opponent) + (g.ha ? ` (${g.ha})` : ''), 'hb', 13, PA.ink, 'l', S.b - 24); }); y += Math.ceil(l.length / S.k) * 60 - 8; }
  y += 32; paSek(b, 40, y, 'Unsere Prinzipien'); y += 12;
  if (!pr.length) y = leer(y, P ? 'Für diesen Schwerpunkt noch keine eingetragen' : 'Kommen mit dem Schwerpunkt'); else { const S = sp(pr.length), t = pr.map(q => paUmbruch(q[1] || '', 'h', 9.5, S.b - 24, 3)), h = 34 + Math.max(...t.map(x => x.length)) * 12 + (pr.some(q => q[2]) ? 20 : 0); pr.forEach((q, i) => { const x = S.x(i); b.r(x, y, S.b, h, PA.soft, 13).t(x + 12, y + 21, q[0], 'hb', 12, PA.ink, 'l', S.b - 24); t[i].forEach((s, j) => b.t(x + 12, y + 36 + j * 12, s, 'h', 9.5, PA.grau)); if (q[2]) b.t(x + 12, y + h - 10, `„${q[2].replace(/[„“"]/g, '')}“`, 'hb', 10.5, PA.akz, 'l', S.b - 24); }); y += h; }
  y += 32; paSek(b, 40, y, 'Training'); y += 12;
  if (!tg.length) y = leer(y, 'Trainingsfrei'); else { const S = sp(tg.length), un = tg.map(x => dayBlocks(x.dd).flatMap(q => q.k === 'video' ? (q.text ? [[q.k, 'Video: ' + q.text]] : []) : (q.items || []).map(it => Store.get(it.id)).filter(Boolean).map(e => [q.k, q.k === 'ath' ? e.name : exName(e)])).slice(0, tg.length > 3 ? 5 : 7)), mx = Math.max(2, ...un.map(u => u.length)), h = 42 + mx * 17; tg.slice(0, 6).forEach((x, i) => { const px = S.x(i), yy = y + Math.floor(i / S.k) * (h + 10), t = trainTime(key, x.d); b.r(px, yy, S.b, h, PA.soft, 13).t(px + 12, yy + 22, WD[x.d], 'hb', 13).t(px + S.b - 12, yy + 22, t || '', 'h', 10.5, PA.grau, 'r'); (un[i].length ? un[i] : [['', 'noch offen']]).forEach(([k, s], j) => { if (k) b.r(px + 12, yy + 35 + j * 17, 6, 6, tphOf(k).c, 3); b.t(px + (k ? 24 : 12), yy + 41 + j * 17, s, 'h', 10.5, k ? PA.ink : PA.grau, 'l', S.b - (k ? 34 : 24)); }); }); y += Math.ceil(Math.min(6, tg.length) / S.k) * (h + 10) - 10; }
  if (tg.length && Object.values(tk).flat().length && y < 720) { y += 32; paSek(b, 40, y, 'Einzelgespräche'); y += 12; const S = sp(tg.length); tg.slice(0, 3).forEach((x, i) => { const n = (tk[x.d] || []).filter(id => Store.items.has(id)).map(playerName), px = S.x(i); b.r(px, y, S.b, 44, PA.soft, 13).t(px + 12, y + 18, WD[x.d], 'h', 9.5, PA.grau).t(px + 12, y + 33, n.join(', ') || '–', 'hb', 11.5, PA.ink, 'l', S.b - 24); }); }
  paFuss(b, [paVerein(), paTeam(), ...coaches().slice(0, 3).map(x => x.name)].join('  ·  ')); return [b];
}

// ── Monatsplan für die Spieler: Trainings, Spiele, Events und freie Tage. Meetings und Gespräche bleiben intern ──
const PA_ART = { Liga: 'Meisterschaft', Test: 'Testspiel', LV: 'Leistungsvergleich', Turnier: 'Turnier', Pokal: 'Pokal' };
function paMonatZeilen(m) {
  const z = [], ende = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
  for (let i = 1; i <= ende; i++) {
    const d = `${m}-${String(i).padStart(2, '0')}`, tr = trainingOn(d), hol = isHoliday(d), l = [], lv = {};
    for (const g of Store.all('game').filter(g => !g.cancelled && !g.tentative && g.date === d).sort(byDate)) { const grp = lvGroup(g); if (grp && lv[d]) continue; if (grp) lv[d] = 1; l.push({ s: 'spiel', was: grp ? `${grp.length} Spiele` : shortOpp(g.opponent), zeit: g.kickoffU ? '?' : g.kickoff || '', rem: (PA_ART[g.type] || g.type || 'Spiel') + (g.ha ? ` (${g.ha})` : '') }); }
    for (const e of allEvents().filter(e => e.date === d && (!e.type || e.type === 'event'))) l.push({ s: 'event', was: termTitle(e), zeit: e.time || '', rem: '' });
    if (tr && phaseAt(d) && !(hol && !trainingPlanned(tr.dd))) l.push(tr.dd.cancelled ? { s: 'frei', was: 'Training entfällt' } : { s: 'tr', was: 'Training', zeit: paBis(trainTime(tr.key, tr.wd), trainingDur(tr.dd)), rem: '' });
    if (!l.length) l.push({ s: 'frei', was: hol ? holName(d) || 'Ferien' : 'frei' }); l.forEach((x, j) => z.push({ ...x, d, erst: !j }));
  }
  return z;
}
function paMonat(m) {
  const b = paBlatt(), z = paMonatZeilen(m), y0 = 122, hh = Math.min(22, 680 / z.length), g = Math.min(11, hh * .52), dt = D.parse(m + '-01'), n = s => z.filter(x => x.s === s).length;
  paKopf(b, `${dt.toLocaleDateString('de-DE', { month: 'long' })} ${m.slice(0, 4)}`, [n('tr') && cap(n('tr'), 'Training', 'Trainings'), n('spiel') && cap(n('spiel'), 'Spieltag', 'Spieltage')].filter(Boolean).join(', ') || 'Frei');
  // Lange freie Strecken bekommen ein gemeinsames Feld
  const lauf = []; for (let i = 0; i < z.length;) { let j = i; while (j < z.length && z[j].s === 'frei' && z[j].was !== 'Training entfällt') j++; if (j - i >= 4) lauf.push([i, j - 1]); i = Math.max(j, i + 1); } const inL = i => lauf.some(([a, e]) => i >= a && i <= e);
  z.forEach((x, i) => { const y = y0 + i * hh, my = y + hh / 2 + g * .35, wd = D.parse(x.d).getDay(), sp = x.s === 'spiel', ev = x.s === 'event'; if (x.erst && wd === 1 && i) b.l(40, y, 555, y, '#cfc7ea', .9); if (sp || ev) b.r(160, y + 1.5, 395, hh - 3, sp ? '#e9e4fa' : '#dff1ef', 7).r(160, y + hh * .24, 3.5, hh * .52, sp ? PA.akz : PA.tuerk, 1.7);
    if (x.erst) b.t(62, my, String(+x.d.slice(8)), 'hb', g + 1.5, [0, 6].includes(wd) ? PA.akz : PA.ink, 'r').t(74, my, WD[(wd + 6) % 7 + 1], 'h', g, [0, 6].includes(wd) ? PA.akz : PA.ink);
    if (x.s === 'tr') b.r(168, y + hh / 2 - 2.5, 5, 5, '#2fb3a3', 2.5); if (x.s === 'frei') { if (!inL(i)) b.t(182, my, x.was, 'hi', g, '#8d88a3'); } else b.t(182, my, x.was, sp || ev ? 'hb' : 'h', g, PA.ink, 'l', 172).t(364, my, x.zeit || '', sp || ev ? 'hb' : 'h', g).t(547, my, x.rem || '', 'h', g - .5, PA.grau, 'r', 110); });
  for (const [a, e] of lauf) { const na = [...new Set(z.slice(a, e + 1).map(x => x.was))].filter(s => s !== 'frei'), y = y0 + a * hh, h = (e - a + 1) * hh; b.r(160, y + 2, 395, h - 4, PA.soft, 13).t(357, y + h / 2 + 5, na.length === 1 && na[0] !== 'Ferien' ? na[0] : na.length ? 'Ferien' : 'Frei', 'hb', 13, PA.grau, 'c', 360); }
  paFuss(b, 'Änderungen kommen in die Gruppe.'); return [b];
}

// ── Einschätzungsbogen ──
// Punkte der alten Vorlage: [Überschrift in der Mitte, links, rechts]
const PA_ALT = tw => [['Technisches', [['Fuß', ['stark'], ['schwach']], ['Pass', ['kurz'], ['lang']], ...(tw ? [['Eröffnung', ['Abschlag'], ['Abwurf']], ['Torverteidigung', ['Hohe Bälle'], ['Reflexe']], ['Mitspielen', ['Eins gg. Eins', 'Andribbeln'], ['erster Kontakt']]] : [['Schuss', ['Abschluss'], ['Distanzschuss']], ['Zweikampfverhalten', ['Deckung'], ['Tackling']], ['Dribbling', ['Eins gg. Eins (def.)', 'Eins gg. Eins (off.)'], ['erster Kontakt']]])]],
  ['Athletisches', [['', ['Antritt'], ['Geschwindigkeit']], ['', ['Ausdauer'], ['Kraft']], ['', ['Beweglichkeit'], []]]],
  ['Mentales', [['Selbstbewusstsein', ['Mut'], ['Nervenstärke']], ['Verantwortungsbewusstsein', ['Führungsqualität', 'Einsatzbereitschaft'], ['Konzentration', 'Kommunikation']], ['Fußballspezifisches', ['Reaktion', 'Stellungsspiel', 'Entscheidungsfindung'], ['Übersicht', tw ? 'Antizipation' : 'Ohne Ball', 'Lernfähigkeit']]]]];
function paBogenAlt(tw, name) {
  const b = paBlatt(), hb = 32; b.r(218, 69, 156, 15, '#dcdce2', 0, PA.ink).t(296, 80, 'Eigeneinschätzung', 'hbi', 10, '#000000', 'c').i('w', 84, 86, 52, 66).i('w', 455, 86, 52, 66).t(297, 119, `Einschätzungsbogen ${paTeam()}`, 'h', 22, '#000000', 'c'); if (name || tw) b.t(297, 138, [name, tw && 'Torwart'].filter(Boolean).join(' · '), 'hb', 11, '#000000', 'c');
  let y = 162; for (const [titel, gr] of PA_ALT(tw)) { b.t(297, y, titel, 'h', 17, '#000000', 'c'); y += 35; for (const [m, li, re] of gr) { const n = Math.max(li.length, re.length), sr = (n - re.length) * hb / 2; if (m) b.t(294, y + (n - 1) * hb / 2, m, 'hi', 11, '#000000', 'c', 132); li.forEach((s, i) => b.t(53, y + i * hb, s, 'h', 9.5, '#000000', 'l', 112).r(170, y + i * hb - 12, 48, 16, '', 0, '#000000', 1)); re.forEach((s, i) => b.r(372, y + sr + i * hb - 12, 48, 16, '', 0, '#000000', 1).t(537, y + sr + i * hb, s, 'h', 9.5, '#000000', 'r', 112)); y += n * hb; } y += 5; }
  return b;
}
const paName = (b, name, y) => { b.r(40, y, 330, 34, PA.soft, 11).t(54, y + 21, 'Name', 'h', 10, PA.grau).r(380, y, 175, 34, PA.soft, 11).t(394, y + 21, 'Datum', 'h', 10, PA.grau); if (name) b.t(92, y + 21.5, name, 'hb', 13, PA.ink, 'l', 260); };
const PA_ERKL = 'Schreib in jedes Feld eine Zahl: 1 heißt „das übe ich noch“, 10 heißt „das kann ich richtig gut“.';
function paBogenNeu(tw, name) {
  const b = paBlatt(), titel = { Technisches: 'Technik', Athletisches: 'Athletik', Mentales: 'Mental' }, F = { Technisches: '#2563eb', Athletisches: '#0e7490', Mentales: '#7c3aed' }; paKopf(b, 'Einschätzungsbogen', `Eigeneinschätzung${tw ? ' · Torwart' : ''}`); paName(b, name, 116); b.t(40, 168, PA_ERKL, 'h', 9.5, PA.grau, 'l', 515);
  let y = 200; for (const [t, gr] of PA_ALT(tw)) { paSek(b, 40, y, titel[t]); y += 12; const K = t === 'Athletisches' ? [['', ['Antritt', 'Geschwindigkeit']], ['', ['Ausdauer', 'Kraft']], ['', ['Beweglichkeit']]] : gr.map(([m, l, r]) => [m, l.length === r.length ? l.flatMap((s, i) => [s, r[i]]) : [...l, ...r]]), B = 165;
    for (let q = 0; q < K.length; q += 3) { const z = K.slice(q, q + 3), h = Math.max(...z.map(([m, l]) => (m ? 25 : 8) + l.length * 23 + 5)); z.forEach(([m, l], c) => { const x = 40 + c * 175; b.r(x, y, B, h, PA.soft, 13); if (m) b.t(x + 13, y + 18, m, 'hb', 11, F[t], 'l', B - 24); l.forEach((s, i) => { const yy = y + (m ? 25 : 8) + i * 23; b.t(x + 13, yy + 14, s[0].toUpperCase() + s.slice(1), 'h', 10.5, PA.ink, 'l', 104).r(x + 121, yy + 1, 34, 18, '#ffffff', 6, '#cfc7ea', 1); }); }); y += h + 10; } y += 22; }
  b.t(40, y + 4, 'Mein Ziel für die nächsten sechs Wochen:', 'hb', 11); for (let i = 0; i < 2 && y + 34 + i * 26 < 804; i++) b.l(40, y + 34 + i * 26, 555, y + 34 + i * 26, '#cfc7ea', 1); return paFuss(b);
}
function paBogenApp(tw, name) {
  const b = paBlatt(); paKopf(b, 'Einschätzungsbogen', `Eigeneinschätzung${tw ? ' · Torwart' : ''}`); paName(b, name, 114);
  b.t(40, 164, 'Kreis ein: 1 = das übe ich noch, 10 = das kann ich richtig gut', 'h', 9, PA.grau).t(445, 164, 'seit dem letzten Mal', 'h', 8.5, PA.grau, 'c').t(531, 164, 'will ich üben', 'h', 8.5, PA.grau, 'c');
  let y = 186; for (const G of tw ? DEVG_TW : DEVG) { b.p([[44, y - 10], [49, y - 10], [45, y + 2], [40, y + 2]], G.c).t(56, y, G.l, 'hb', 12.5); y += 7; G.a.forEach(([, l], i) => { const yy = y + i * 18.6, m = yy + 9.3; if (i % 2 === 0) b.r(40, yy, 515, 18.6, PA.soft, 6); b.t(50, m + 3.5, l, 'h', 10, PA.ink, 'l', 150); for (let n = 1; n <= 10; n++) b.r(204 + (n - 1) * 20, m - 7, 14, 14, '#ffffff', 7, '#bdb3df', .8).t(211 + (n - 1) * 20, m + 2.7, String(n), 'h', 7.5, '#8d88a3', 'c'); for (const [j, x] of [421, 445, 469].entries()) { b.r(x - 9, m - 7, 18, 14, '#ffffff', 5, '#bdb3df', .8); if (j === 1) b.l(x - 3.5, m, x + 3.5, m, '#8d88a3', 1.3); else paDreieck(b, x, m, j === 2, '#8d88a3'); } b.r(524, m - 7, 14, 14, '#ffffff', 4, '#bdb3df', .8); }); y += G.a.length * 18.6 + 22; }
  b.t(40, y + 2, 'Mein Ziel für die nächsten sechs Wochen:', 'hb', 10).l(248, y + 4, 555, y + 4, '#cfc7ea', 1); return paFuss(b, 'Kreuze höchstens zwei Dinge an, die du üben willst.');
}
const PA_BOGEN = { alt: ['Wie früher', paBogenAlt], neu: ['Neu', paBogenNeu], app: ['Neu mit App-Merkmalen', paBogenApp] };

// ── Entwicklungsplan für den Spieler ──
function paPlanBlatt(p, x) {
  const b = paBlatt(), n = p.short || p.name; paKopf(b, `Dein Plan, ${n}`, `${D.long(x.date)} bis ${D.long(D.add(x.date, 42))}`); let y = 122;
  if (x.ziel) { const l = paUmbruch(`„${x.ziel}“`, 'hb', 15, 480, 2); b.r(40, y, 515, 34 + l.length * 19, PA.soft, 14).t(56, y + 20, 'Dein Ziel', 'h', 10, PA.grau); l.forEach((s, i) => b.t(56, y + 40 + i * 19, s, 'hb', 15)); y += 46 + l.length * 19; }
  [['Deine Stärke', DEVA[x.st].l, 'Zeig sie in jedem Training.', '#15803d'], ['Daran arbeiten wir', DEVA[x.ba].l, 'Jede Woche ein bisschen, mit den drei Aufträgen unten.', PA.akz]].forEach(([a, s, t, c], i) => { const px = 40 + i * 262.5; b.r(px, y, 252.5, 84, PA.soft, 14).r(px, y + 18, 4, 48, c, 2).t(px + 18, y + 24, a, 'h', 10, PA.grau).t(px + 18, y + 43, s, 'hb', 15, PA.ink, 'l', 222); paUmbruch(t, 'h', 9.5, 222, 2).forEach((q, j) => b.t(px + 18, y + 59 + j * 12, q, 'h', 9.5, PA.grau)); }); y += 120;
  paSek(b, 40, y, 'Deine drei Aufträge'); y += 14; [['Im Training', x.train], ['Zu Hause, dreimal pro Woche 10 Minuten', x.heim], ['Im Spiel', x.spiel]].forEach(([a, s], i) => { const l = paUmbruch(s, 'hb', 13, 440, 2), h = 34 + l.length * 17; b.r(40, y, 515, h, PA.soft, 14).r(54, y + h / 2 - 13, 26, 26, PA.lila, 13).t(67, y + h / 2 + 5, String(i + 1), 'hb', 13, '#ffffff', 'c').t(94, y + 20, a, 'h', 10, PA.grau); l.forEach((q, j) => b.t(94, y + 38 + j * 17, q, 'hb', 13)); y += h + 9; });
  if (x.satz) { const l = paUmbruch(x.satz, 'hb', 13, 480, 2), h = 34 + l.length * 17; b.r(40, y, 515, h, '#fff3cf', 14).t(56, y + 20, 'Dein Satz fürs Spiel', 'h', 10, PA.grau); l.forEach((q, j) => b.t(56, y + 38 + j * 17, q, 'hb', 13)); y += h + 9; } y += 26;
  paSek(b, 40, y, 'Hake ab, was du zu Hause geschafft hast'); y += 14; for (let w = 0; w < 6; w++) { const px = 40 + w * 87.5; b.r(px, y, 77.5, 58, PA.soft, 12).t(px + 38.7, y + 18, `Woche ${w + 1}`, 'hb', 10, PA.ink, 'c'); for (let i = 0; i < 3; i++) b.r(px + 10 + i * 21, y + 28, 16, 16, '#ffffff', 5, '#bdb3df', 1); }
  return paFuss(b, `Am ${D.long(D.add(x.date, 42))} schauen wir zusammen, was besser geworden ist.`);
}

// ── Seite und Vorschau ──
const PA_ARTEN = { woche: ['Wochenzettel', 'Spiele, Prinzipien, Trainings und Gespräche'], monat: ['Monatsplan', 'Für die Spieler: Trainings, Spiele, Events, freie Tage'], bogen: ['Einschätzungsbogen', 'Drei Versionen, für Feldspieler und Torhüter'], aufbau: ['Trainingszettel', 'Nächstes Training: Ablauf, Teams, Platzplan, Platz zum Schreiben'], steck: ['Steckbrief', 'Eine Seite je Spieler für den nächsten Trainer, Fakten statt Noten'] };
function paBauen() { const S = UI.pa; if (S.k === 'aufbau') return ztPapier(S.v); if (S.k === 'woche') return { bl: paWoche(S.v), t: `Wochenzettel KW ${+S.v.slice(6)}` }; if (S.k === 'monat') return { bl: paMonat(S.v), t: `Monatsplan ${D.parse(S.v + '-01').toLocaleDateString('de-DE', { month: 'long' })} ${S.v.slice(0, 4)}` };
  if (S.k === 'steck') return skPapier(S.v);
  if (S.k === 'plan') { const p = Store.get(S.v); return { bl: [paPlanBlatt(p, ipAkt(p.id))], t: `Entwicklungsplan ${p.short || p.name}` }; }
  const f = (PA_BOGEN[S.art] || PA_BOGEN.app)[1], l = S.v === 'alle' ? players().map(p => f(pgroup(p) === 'TW', p.short || p.name)) : [f(S.v === 'tw', '')]; return { bl: l.length ? l : [f(false, '')], t: `Einschätzungsbogen ${paTeam()}` }; }
async function paSheet() {
  await paWappen(); await ztBilder(UI.pa); const S = UI.pa, { bl, t } = paBauen(), wann = S.k === 'woche' ? `KW ${+S.v.slice(6)} · ${D.short(D.fromKey(S.v))} bis ${D.short(D.add(D.fromKey(S.v), 6))}` : S.k === 'monat' ? D.month(S.v + '-01') : '', ch = (l, cur, a) => `<div class="att-chips">${l.map(([v, n]) => `<button class="attc pk ${cur === v ? 'on' : ''}" data-a="${a}" data-v="${v}">${n}</button>`).join('')}</div>`;
  const nav = wann ? `<div class="pan"><button class="iconbtn" data-a="paNav" data-d="-1" aria-label="Zurück">${icon('left')}</button><b>${esc(wann)}</b><button class="iconbtn" data-a="paNav" data-d="1" aria-label="Weiter">${icon('right')}</button></div>` : S.k === 'steck' ? skNav(S) : S.k === 'plan' || S.k === 'aufbau' ? '' : ch(Object.entries(PA_BOGEN).map(([k, [l]]) => [k, l]), S.art || 'app', 'paBogenA') + ch([['feld', 'Feldspieler'], ['tw', 'Torwart'], ['alle', `Für alle, ${players().length}`]], S.v, 'paBogenV');
  Sheet.open(S.k === 'plan' ? 'Entwicklungsplan' : PA_ARTEN[S.k][0], `${nav}${S.k === 'aufbau' ? ztSchalter(S.v) : ''}${S.k === 'woche' ? `<div class="row" style="gap:8px;margin-bottom:10px"><button class="btn sm grow" data-a="paTitel">Überschrift</button><button class="btn sm grow" data-a="talkEdit" data-week="${S.v}">Gespräche</button></div>` : ''}<div class="pav" id="pa-v"></div>${bl.length > 1 && S.k !== 'aufbau' ? `<div class="tiny mute" style="margin-top:6px">Erste von ${bl.length} Seiten</div>` : ''}`,
    `<button class="btn" data-a="paLaden">Speichern</button><button class="btn primary" data-a="paTeilen">PDF teilen</button>`, () => bl.slice(0, S.k === 'aufbau' ? 9 : 1).forEach((x, i) => { const c = paMalen(x, 420); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Vorschau${i ? `, Seite ${i + 1}` : ''}: ` + t); if (i) c.style.marginTop = '12px'; $('#pa-v').appendChild(c); }));
}
const paDatei = () => { const { bl, t } = paBauen(); return new File([paPdf(bl, t)], t.replace(/[^\wäöüÄÖÜß ]/g, '') + '.pdf', { type: 'application/pdf' }); };
function paSichern() { const f = paDatei(), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
function viewPapiere() {
  const k = soWochen().neu, nm = D.today().slice(8) >= '20' ? D.add(D.today().slice(0, 8) + '28', 7).slice(0, 7) : D.today().slice(0, 7), v = { woche: k, monat: nm, bogen: 'feld', aufbau: ppNaechst(), steck: (msReihe()[0] || {}).id || '' }, c = { steck: '#1d4ed8', woche: '#0e7f7b', monat: '#5a43bd', bogen: '#c2410c', aufbau: '#2c7a4b' };
  return { title: 'Papiere', back: true, html: `<div class="card list">${Object.entries(PA_ARTEN).filter(([a]) => v[a]).map(([a, [t, s]]) => `<div class="li" data-a="paOpen" data-k="${a}" data-v="${v[a]}"><span class="pai" style="--c:${c[a]}">${icon({ woche: 'training', monat: 'cal', bogen: 'users', aufbau: 'feld', steck: 'users' }[a])}</span><div class="grow"><div class="t">${t}</div><div class="s">${s}</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>` };
}
Object.assign(window.AX, {
  paOpen: el => { UI.pa = { k: el.dataset.k, v: el.dataset.v, art: 'app' }; paSheet(); }, paPlan: el => { UI.pa = { k: 'plan', v: el.dataset.id }; paSheet(); },
  paNav: el => { const S = UI.pa, d = +el.dataset.d; if (S.k === 'woche') S.v = D.week(D.add(D.fromKey(S.v), 7 * d)).key; else { const x = D.parse(S.v + '-01'); x.setMonth(x.getMonth() + d); S.v = D.iso(x).slice(0, 7); } paSheet(); },
  paBogenV: el => { UI.pa.v = el.dataset.v; paSheet(); }, paBogenA: el => { UI.pa.art = el.dataset.v; paSheet(); },
  paTitel: () => { const k = UI.pa.v, z = weekData(k).zettel || {}; openForm({ title: 'Überschrift', value: { titel: z.titel || paWocheTitel(k) }, fields: [{ k: 'titel', l: 'Überschrift' }], onSave: async v => { Store.put('week:' + k, 'week', { ...weekData(k), zettel: { titel: v.titel === paWocheTitel(k) ? '' : v.titel } }); await Sheet.close(); paSheet(); } }); },
  paLaden: () => paSichern(),
  paTeilen: async () => { const f = paDatei(); try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return false; } paSichern(); },
});
