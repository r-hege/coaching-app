// Das Haus. x = Tiefe (Eingang bei −x, Stadion bei +x), z = Breite (links = −z), y = Höhe.
// Querschnitt wie eine Basilika: hohes Mittelschiff (|z| < N) mit Büro hinten, niedrige Seitenschiffe mit Gründach.
import { Part, V, THREE } from './kit.js';
import { B, pitch } from './bilder.js';
import { M, C } from './moebel.js';
import { baueHuelle, platte } from './huelle.js';
// F1 = Ende des Foyers, F2 = Beginn 2. OG, B = Rückwand. KA = Kabine (Quadrat in der Mitte), dahinter quer der Kraftraum
export const H = { W: 8.4, B: 28.5, F1: 14.2, F2: 20.5, N: 5.5, c: 2.1, L: [0, 3.6, 7.2], LR: 10.8, TX: -3.5, TR: 5.85, TH: 14.6, CLR: 3.3, CUT: 2.5 };
const { W, F1, F2, N, c, L, LR, TX, TR, TH, CLR, CUT } = H, BK = H.B;
export const KAB = { x0: 14.32, x1: 22.5, z: 4.2, get x() { return (this.x0 + this.x1) / 2; } };
const OZ = Math.sqrt(H.TR ** 2 - H.TX ** 2);   // halbe Breite der Öffnung zwischen Turm und Foyer
const CAP = '#3a2a24', PI = Math.PI;

// Möbelgruppen im Raum verschieben: f(x, z) → neues x. Nur für die oberste Ebene, in at() gilt wieder das lokale System
const versetzt = (b, f) => { const w = { box: (m, a, h, d, x, y, z, ...o) => b.box(m, a, h, d, f(x, z), y, z, ...o), cyl: (m, a, c2, h, x, y, z, ...o) => b.cyl(m, a, c2, h, f(x, z), y, z, ...o), ball: (m, a, x, y, z, ...o) => b.ball(m, a, f(x, z), y, z, ...o), torus: (m, a, c2, x, y, z, ...o) => b.torus(m, a, c2, f(x, z), y, z, ...o), panel: (a, h, q, x, y, z, ...o) => b.panel(a, h, q, f(x, z), y, z, ...o), at: (x, y, z, ry, fn) => b.at(f(x, z), y, z, ry, fn), as: (h, fn) => b.as(h, () => fn(w)),
  bar: (m, p, q, ...o) => { const d = f((p.x + q.x) / 2, (p.z + q.z) / 2) - (p.x + q.x) / 2; return b.bar(m, V(p.x + d, p.y, p.z), V(q.x + d, q.y, q.z), ...o); } }; return w; };

export function baueHaus(scene) {
  const P = {}, mk = n => P[n] = new Part(scene, n);
  // Etagen-Rohbau, Oberkanten der Wände (h = nur bei geschlossenem Haus sichtbar), Schnittwände, Räume
  ['rohbau0', 'h0', '0F', '0L', '0R', '0M', 'foyer', 'treppen', 'treppeM', 'treppeO', 'gang', 'kabine', 'kraft', 'material', 'technik', 'rohbau1', 'h1', '1F', '1L', '1R', 'trainer', 'scout', 'rohbau2', 'h2', '2F', '2L', '2R', 'buero', 'dach', 'turm', 'vorn'].forEach(mk);
  const G0 = P.rohbau0, G1 = P.rohbau1, G2 = P.rohbau2;

  // Wand von (x0,z0) nach (x1,z1); A = Material auf der linken Seite (Blickrichtung), B = rechts. op = Öffnungen [a, b, y0, y1, 'g'?] entlang der Länge
  function wand(p, ph, y, x0, z0, x1, z1, A, Bm, op = [], t = .24, top = CLR) {
    const len = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
    const cuts = [...new Set([0, len, ...op.flatMap(o => [o[0], o[1]])])].sort((a, b) => a - b);
    p.m.push(new THREE.Matrix4()); ph.m.push(new THREE.Matrix4());
    const put = (a, b, u, v) => { if (v - u < .01) return; for (const [q, lo, hi] of [[p, 0, CUT], [ph, CUT, top]]) { const s = Math.max(u, lo), e = Math.min(v, hi); if (e - s < .01) continue;
      q.at(x0, y, z0, ry, q => { q.box(A[0], b - a, e - s, t / 2, (a + b) / 2, s, -t / 4, A[1]); q.box(Bm[0], b - a, e - s, t / 2, (a + b) / 2, s, t / 4, Bm[1]); if (lo === 0 && e === CUT) q.box('satin', b - a, .012, t - .012, (a + b) / 2, CUT, 0, CAP); if (s < .01 && e > .5) for (const [M0, k] of [[A, -1], [Bm, 1]]) if (M0[0] === 'paint') q.box('satin', b - a, .09, .02, (a + b) / 2, 0, k * (t / 2 + .008), M0[1] === '#efe9de' ? '#fbf8f2' : '#17181c'); }); } };
    for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, o = op.find(o => m > o[0] && m < o[1]); if (!o) put(a, b, 0, top); else { put(a, b, 0, o[2]); put(a, b, o[3], top);
      if (o[4]) p.at(x0, y, z0, ry, q => { q.box('glass', b - a, Math.min(o[3], 9) - o[2], .03, m, o[2], 0, '#cfe6ee'); for (const e of [a + .03, b - .03]) q.box('metal', .06, o[3] - o[2], .1, e, o[2], 0, C.dark); q.box('metal', b - a, .05, .1, m, o[2], 0, C.dark); q.box('metal', b - a, .05, .1, m, o[3] - .05, 0, C.dark); const n = Math.floor((b - a) / 1.5); for (let k = 1; k < n; k++) q.box('metal', .05, o[3] - o[2], .08, a + (b - a) * k / n, o[2], 0, C.dark); }); } }
    p.m.pop(); ph.m.pop();
  }
  // raumhohe Glasfront
  const glas = (p, y, x0, z0, x1, z1, h = CLR, step = 1.5, op = []) => { const len = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), n = Math.max(1, Math.round(len / step));
    p.at(x0, y, z0, ry, q => { for (let i = 0; i < n; i++) { const a = len * i / n, b = len * (i + 1) / n, m = (a + b) / 2; if (op.some(o => m > o[0] && m < o[1])) { q.box('glass', b - a, h - 2.3, .03, m, 2.3, 0, '#cfe6ee'); q.box('metal', b - a, .06, .1, m, 2.26, 0, C.dark); } else q.box('glass', b - a, h, .03, m, 0, 0, '#cfe6ee'); }
      for (let i = 0; i <= n; i++) q.box('metal', .06, h, .12, len * i / n, 0, 0, C.dark); q.box('metal', len, .06, .13, len / 2, 0, 0, C.dark); q.box('metal', len, .07, .13, len / 2, h - .07, 0, C.dark); }); };
  const gelaender = (p, y, x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0); p.at(x0, y, z0, ry, q => { q.box('glass', len, .95, .02, len / 2, .05, 0, '#d9eef2'); q.box('wood', len, .05, .07, len / 2, 1, 0, C.oak, { r: .015 }); const n = Math.ceil(len / 1.6); for (let i = 0; i <= n; i++) q.box('metal', .03, 1, .04, len * i / n, 0, 0, C.brass); }); };
  const lamellen = (p, y, h, x0, z0, x1, z1, out, skip = () => false) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / .32); for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f; if (skip(x, z)) continue; p.box('wood', x0 === x1 ? .16 : .055, h, x0 === x1 ? .055 : .16, x + out[0] * .13, y, z + out[1] * .13, i % 7 === 3 ? '#a97446' : i % 3 ? '#c08a58' : '#b58050'); } };
  const licht = (p, y, x, z, w, d) => { p.box('glowW', w, .03, d, x, y - .032, z, '#fff0d8'); };

  // =============== Rohbau EG
  G0.slab('terrazzo', [[0, -W], [F1, -W], [F1, W], [0, W]], null, 0, .3);
  G0.slab('terrazzo', Array.from({ length: 65 }, (_, i) => { const a = i / 64 * 2 * PI; return [TX + Math.cos(a) * TR, Math.sin(a) * TR]; }), null, .001, .3);
  G0.box('concrete', BK - F1, .3, 2 * W, (F1 + BK) / 2, -.3, 0, '#8b8680');
  G0.box('concrete', BK + .5, .5, 2 * W + .5, BK / 2, -.52, 0, '#57534e');
  const innen = ['paint', '#efe9de'], zieg = ['brick', '#ffffff'], putzD = ['paint', '#2b2d33'], KA = KAB, KR = KA.x1 + .1;   // KR = Wand zwischen Kabine und Kraftraum
  const aussen = ['satin', '#2a2b30'], V0 = 13.6; wand(P['0L'], P.h0, 0, V0, -W, BK, -W, aussen, innen, [[16.4 - V0, 21 - V0, 1.75, 2.4, 'g'], [23.5 - V0, 27.8 - V0, .9, 2.45, 'g']]); lamellen(P['0L'], 0, CUT, V0 + .3, -W, 22.4, -W, [0, -1]); lamellen(P.h0, CUT, CLR - CUT, V0 + .3, -W, 22.4, -W, [0, -1]);
  wand(P['0R'], P.h0, 0, BK, W, V0, W, aussen, innen, [[.7, 5, .9, 2.45, 'g'], [7.5, 12.1, 1.75, 2.4, 'g']]); lamellen(P['0R'], 0, CUT, V0 + .3, W, 22.4, W, [0, 1]); lamellen(P.h0, CUT, CLR - CUT, V0 + .3, W, 22.4, W, [0, 1]);
  wand(G0, P.h0, 0, BK, -W, BK, W, aussen, innen, [[1.2, 6, .9, 2.45, 'g'], [W - 1.1, W + 1.1, 0, 2.6], [2 * W - 6, 2 * W - 1.2, .9, 2.45, 'g']]);
  // Foyerwand: Material und Kabine links, Durchgang zu Kraftraum und Technik rechts
  wand(P['0F'], P.h0, 0, F1, W, F1, -W, ['wood', '#d8ab78'], innen, [[W - 5.55, W - 4.4, 0, 2.35], [W + 2.1, W + 3.4, 0, 2.35], [W + 4.75, W + 5.75, 0, 2.35]]);
  { const tu = [[4.975, 1.15], [-2.75, 1.3], [-5.25, 1]]; for (let z = -8.2; z < 8.2; z += .105) if (!tu.some(([c, w]) => Math.abs(z - c) < w / 2 + .1) && Math.abs(z - 3.05) > 1.35) P['0F'].box('wood', .07, 3.2, .052, F1 - .16, 0, z, ['#c7ac92', '#b59a82', '#d3bba2'][Math.round(z * 9.52 + 90) % 3]); }
  for (const [z, w] of [[4.975, 1.15], [-2.75, 1.3], [-5.25, 1]]) { for (const s of [-1, 1]) P['0F'].box('metal', .46, 2.4, .06, F1, 0, z + s * (w / 2 + .03), C.brass); P['0F'].box('metal', .46, .06, w + .12, F1, 2.36, z, C.brass); P['0F'].box('glowW', .03, .02, w, F1 - .24, 2.44, z, '#ffdcb0'); }
  wand(G0, P.h0, 0, F1, -KA.z - .05, KR, -KA.z - .05, innen, innen, [], .16); wand(G0, P.h0, 0, F1, KA.z + .05, KR, KA.z + .05, innen, innen, [], .16);   // Kabine links/rechts
  wand(P['0M'], P.h0, 0, KR, -W, KR, W, innen, innen, [[W + 2.6, W + 3.8, 0, 2.35], [W + 4.4, W + 5.55, 0, 2.35]], .18);                                  // vor dem Kraftraum
  wand(G0, P.h0, 0, F1, 5.75, KR, 5.75, putzD, innen, [[2.6, 3.7, 0, 2.35]], .14);                                                                        // Flur | Technik
  G0.box('rubber', KR - F1, .02, 1.3, (F1 + KR) / 2, 0, 5, '#4a4b50'); for (const s of [-1, 1]) G0.box('glowR', KR - F1, .015, .04, (F1 + KR) / 2, .02, 5 + s * .62, '#ff2a3c');
  G0.box('satin', 1.8, .12, 3.2, BK + .85, 2.75, 0, C.red, { r: .03 }); for (const s of [-1, 1]) G0.box('metal', .3, 2.7, .1, BK, 0, s * 1.14, C.red);
  // Pflanzkübel und Hecken am Haus
  for (const s of [-1, 1]) { P.vorn.at(TX - TR - 1.5, 0, s * 3, 0, b => M.hedge(b, 1.6, 0, 0, PI / 2, .55)); G0.at((F1 + BK) / 2, 0, s * (W + .7), 0, b => M.hedge(b, 13, 0, 0, 0, .7)); }
  glas(P.vorn, 0, 0, -W, 0, -OZ, 6.9, 1.3); glas(P.vorn, 0, 0, OZ, 0, W, 6.9, 1.3);
  // Säulen Mittelschiff
  if (0) for (const s of [-1, 1]) for (const x of [.35]) { P.foyer.cyl('concrete', .16, .16, 3.3, x, 0, s * 5.5, '#efeae2'); P.dach.cyl('concrete', .16, .16, 7.4, x, 3.3, s * 5.5, '#efeae2'); }

  // =============== Treppen (Holzstufen, Glasbrüstung, Lichtkante)
  function treppe(p, x0, x1, xl, z, w, y0, y1, n, pUp, hot, pTop) { const run = (x1 - x0) / n, rise = (y1 - y0) / n, YT = L[1] + CUT; p.hot = hot; if (pUp) pUp.hot = hot; if (pTop) pTop.hot = hot;
    for (let i = 0; i < n; i++) { const y = y0 + rise * (i + 1), q = pTop && y > YT ? pTop : pUp && y > CLR ? pUp : p; q.box('wood', run + .05, .07, w, x0 + run * (i + .5), y - .07, z, '#d9a873', { r: .012 }); q.box('paint', .025, rise - .06, w - .04, x0 + run * i + .05, y - rise, z, '#f4efe6'); q.box('glowW', .012, .014, w - .3, x0 + run * i + .012, y - .088, z, '#ffd9a0'); }
    const k = (x1 - x0) / (y1 - y0), seg = (q, ya, yb) => { const xa = x0 + (ya - y0) * k, xb = x0 + (yb - y0) * k; for (const s of [-1, 1]) { const Z = z + s * (w / 2 + .03); q.bar('satin', V(xa + .1, ya - .1, Z), V(xb + .1, yb - .1, Z), .4, C.white, { t2: .05 });
      const L2 = Math.hypot(xb - xa, yb - ya), m = new THREE.Matrix4().makeRotationZ(Math.atan2(yb - ya, xb - xa)).setPosition((xa + xb) / 2, (ya + yb) / 2 + .62, Z); q.geo('glass', new THREE.BoxGeometry(L2, .82, .02), m, '#d9eef2'); q.bar('metal', V(xa, ya + 1.08, Z), V(xb, yb + 1.08, Z), .045, C.brass, { round: true }); } };
    if (pUp) { seg(p, y0 + .1, CLR); seg(pUp, CLR, YT); seg(pTop, YT, y1); } else seg(p, y0 + .1, y1);
    const q = pTop || p; if (xl - x1 > .2) { q.box('wood', xl - x1 + .02, .08, w, (x1 + xl) / 2, y1 - .08, z, '#d9a873'); q.box('satin', xl - x1, .2, w, (x1 + xl) / 2, y1 - .28, z, C.dark); q.hot = null; for (const s of [-1, 1]) gelaender(q, y1, x1, z + s * (w / 2 + .02), xl, z + s * (w / 2 + .02)); } q.hot = p.hot = null; if (pUp) pUp.hot = null; }
  const TB = P.TB = {}; const klickBox = (p, id, x0, x1, z, w, y0, y1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), 1.7, w), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })); m.position.set((x0 + x1) / 2, (y0 + y1) / 2 + .55, z); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); m.userData.hot = id; p.g.add(m); TB[id] = m; };
  klickBox(P.treppen, 'tL', 9.1, 14.1, -6.95, 2.2, 0, L[1]); klickBox(P.treppen, 'tR', 9.1, 14.1, 6.95, 2.2, 0, L[1]); klickBox(P.foyer, 'tM', 8.2, 18.9, 0, 3.2, 0, L[2]);
  treppe(P.treppen, 9.1, F1 - .04, F1, -6.95, 2.1, 0, L[1], 18, null, 'tL');
  treppe(P.treppen, 9.1, F1 - .04, F1, 6.95, 2.1, 0, L[1], 18, null, 'tR');
  treppe(P.foyer, 8.2, 18.9, F2, 0, 3.1, 0, L[2], 36, P.treppeM, 'tM', P.treppeO);

  // =============== Foyer + Turm innen
  { const f = P.foyer;
    f.panel(4, 5.1, (g, w, h) => { const im = f.crestImg; if (im && im.width) g.drawImage(im, 0, 0, w, h); }, TX - .3, .012, 0, -PI / 2, { alpha: true, rx: -PI / 2 }); // Wappen im Boden
    f.torus('metal', 3.4, .025, TX, .003, 0, C.brass, { seg: 80 }); f.torus('metal', TR - .5, .025, TX, .003, 0, C.brass, { seg: 80 });
    // heller Läufer aus Messinglinien vom Turm zu den Treppen
    for (const z of [-6.95, 6.95]) { f.bar('metal', V(1.2, .004, Math.sign(z) * 3.6), V(5.2, .004, z), .035, C.brass, { t2: .035 }); f.bar('metal', V(5.2, .004, z), V(9, .004, z), .035, C.brass, { t2: .035 }); } f.bar('metal', V(TX + 3.4, .004, 0), V(8.1, .004, 0), .035, C.brass, { t2: .035 });
    const sektor = (r0, r1, a0, a1, n = 26) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([TX - Math.cos(a) * r1, Math.sin(a) * r1]); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; o.push([TX - Math.cos(a) * r0, Math.sin(a) * r0]); } return o; };
    f.as('empfang', f => { platte(f, 'wood', sektor(4, 4.55, 1.3, 1.95), null, .02, 1.02, '#c7ac92', .02); platte(f, 'satin', sektor(3.9, 4.7, 1.28, 1.97), null, 1.04, .05, C.white, .02); f.slab('glowW', sektor(3.975, 3.99, 1.32, 1.93), null, .13, .025, '#ffd9a0'); f.at(TX + .2, 0, 4.1, PI + .1, f => f.panel(1.7, .34, B.schild('FC HENNEF 05', { c: C.brass }), 0, .62, .16, 0, { alpha: true })); });
    f.at(TX + .2, 0, 4.1, PI + .1, f => { M.laptop(f, -.5, 1.07, -.05, PI); M.cup(f, .3, 1.07, 0); f.box('gloss', .16, .2, .16, 1.05, 1.07, 0, C.white, { r: .04 }); for (let i = 0; i < 7; i++) f.ball('leaf', .06, 1.05 + Math.cos(i) * .08, 1.32 + (i % 3) * .06, Math.sin(i * 2) * .08, i % 2 ? '#e4485a' : '#7aa95c', { seg: 7 }); M.office(f, -.3, -.8, 0); });
    f.as('vitrine', f => f.at(TX + .3, 0, -4.35, .1, f => { platte(f, 'wood', [[-1.5, -.28], [1.5, -.28], [1.5, .28], [-1.5, .28]], null, 0, .5, C.walnut, .02); f.box('glass', 3, 1.7, .55, 0, .5, 0, '#e6f3f5'); f.box('metal', 3.02, .04, .57, 0, 2.2, 0, C.brass); f.box('glowW', 2.8, .02, .1, 0, 2.175, 0, '#fff0d0'); for (const y of [1.02, 1.6]) f.box('glass', 2.9, .02, .45, 0, y, 0, '#e6f3f5');
      const pokal = (x, y, s, k) => { const g = k ? '#cfd3d8' : '#e0b25a'; f.cyl('satin', .08 * s, .09 * s, .08 * s, x, y, 0, C.dark, { seg: 14 }); f.cyl('metal', .02 * s, .035 * s, .12 * s, x, y + .08 * s, 0, g, { seg: 10 }); f.cyl('metal', .12 * s, .05 * s, .2 * s, x, y + .2 * s, 0, g, { seg: 18 }); for (const q of [-1, 1]) f.torus('metal', .06 * s, .012 * s, x + q * .13 * s, y + .3 * s, 0, g, { rx: 0, seg: 14 }); };
      [-1.2, -.6, 0, .6, 1.2].forEach((x, i) => pokal(x, .52, 1.05 + (i % 2) * .25, i % 2)); [-1, -.35, .35, 1].forEach((x, i) => pokal(x, 1.04, 1 + (i % 3) * .15, i === 2)); M.ball(f, -.9, 1.62, 0, .13); pokal(0, 1.62, 1.2, 0); M.ball(f, .9, 1.62, 0, .13); }));
    // Rundbänke im Turm
    for (const s of [-1, 1]) { platte(f, 'fabric', sektor(4.72, 5.22, s > 0 ? .62 : -1.12, s > 0 ? 1.12 : -.62), null, .36, .15, C.red, .05); platte(f, 'wood', sektor(4.8, 5.15, s > 0 ? .65 : -1.09, s > 0 ? 1.09 : -.65), null, .02, .34, C.walnut, .01); }
    M.plant(f, .75, -5.6, 1.35, 0); M.plant(f, .75, 5.6, 1.35, 0); M.plant(f, 13.6, 2.05, 1.25, 1); M.plant(f, 13.6, -4.35, 1.1, 0);
    // Anzeigetafel links, Schwarzes Brett rechts: schräg zum Eingang gedreht, vor den Fenstern, damit alle drei Treppen frei bleiben
    f.as('anzeige', f => f.at(5.4, 0, -6.85, -PI / 2 + .56, f => { for (const s of [-1, 1]) f.box('metal', .07, 1, .07, s * .95, 0, -.05, C.dark); f.box('metal', 2.4, .03, .55, 0, 0, -.05, C.dark); M.screen(f, 2.5, 1.54, B.anzeige, 0, 1.75, 0, 0, { px: 400 }); }));
    f.as('brett', f => f.at(5.4, 0, 6.85, -PI / 2 - .56, f => { for (const s of [-1, 1]) f.box('wood', .08, 2.55, .08, s * 1.3, 0, -.04, C.walnut); M.frame(f, 2.45, 1.5, B.brett, 0, 1.72, 0, 0, C.walnut, { px: 400 }); }));
    // Sitzecke rechts, Bank mit vergessener Tasche links, beide an der Glasseite
    f.box('carpet', 3, .02, 2.4, 2.3, 0, 7, '#7d1220'); M.armchair(f, 1.4, 7.6, PI * .75, C.leather); M.armchair(f, 3.3, 7.6, -PI * .75, C.leather); f.cyl('wood', .42, .42, .04, 2.35, .4, 6.7, C.oak); f.cyl('metal', .02, .02, .4, 2.35, 0, 6.7, C.dark); M.cup(f, 2.45, .44, 6.75); M.papers(f, 2.2, .44, 6.6, 3); M.floorlamp(f, .75, 7.7);
    f.box('wood', 2.2, .42, .5, 10.8, 0, -3.7, C.oak, { r: .03 }); f.box('fabric', 2.1, .08, .46, 10.8, .42, -3.7, C.red, { r: .03 }); f.box('fabric', .3, .32, .2, 10.1, .5, -3.7, '#2f5d8a', { r: .08 }); M.ball(f, 11.5, .5, -3.7);
    f.box('wood', 2.2, .42, .5, 10.8, 0, 3.7, C.oak, { r: .03 }); f.box('fabric', 2.1, .08, .46, 10.8, .42, 3.7, C.red, { r: .03 });
    // Bilder neben der großen Treppe
    f.at(F1 - .14, 0, 3.05, -PI / 2, f => { for (const [i, x] of [[0, -.62], [2, .62]]) M.frame(f, 1.05, .8, B.foto(i), x, 1.62, .02, 0, C.walnut, { px: 260 }); });
    P.h0.at(F1, 0, 0, -PI / 2, q => { for (const [t, z, w] of [['KABINE', -2.75, 2.1], ['MATERIAL', -5.1, 1.7], ['KRAFTRAUM', 4.4, 2.5]]) q.panel(w, .44, B.schild(t, { c: '#4a2e1c', k: .84 }), z, 2.88, .14, 0, { alpha: true }); });
  }
  // Weihnachtsbaum (nur Dezember) – eigenes Bauteil
  mk('baum'); { const b = P.baum, x = 1.9, z = -7.05; b.cyl('wood', .09, .11, .5, x, 0, z, C.walnut); for (let i = 0; i < 6; i++) b.cyl('leaf', .06, 1 - i * .145, .72, x, .4 + i * .42, z, i % 2 ? '#2f6a3c' : '#3a7a46', { seg: 13 }); for (let i = 0; i < 42; i++) { const f = i / 42, a = i * 2.4, r = (1 - f) * .86 + .05; b.ball(i % 3 ? 'glowW' : 'gloss', i % 3 ? .025 : .06, x + Math.cos(a) * r, .62 + f * 2.35, z + Math.sin(a) * r, i % 3 ? '#ffdf9a' : i % 2 ? C.red : '#e0b25a', { seg: 8 }); } b.ball('glowW', .1, x, 3.18, z, '#ffe9b0'); for (let i = 0; i < 5; i++) b.box('gloss', .3, .22, .3, x + Math.cos(i * 1.3) * .95, 0, z + Math.sin(i * 1.3) * .8, [C.red, C.white, C.brass][i % 3], { r: .015, ry: i }); }

  // =============== Kabine (quadratisch, 27 Spinde an vier Wänden, freie Mitte für den Kreis)
  { const k = P.kabine, { x: X, x0, x1, z: Zk } = KAB, hell = ['paint', '#efe9de'];
    k.box('oakfloor', x1 - x0, .03, 2 * Zk - .16, X, 0, 0, '#d8c3a4', { fix: true }); k.cyl('carpet', 2.35, 2.35, .02, X, .03, 0, '#8d1424', { seg: 56 }); k.torus('metal', 2.35, .025, X, .045, 0, C.brass, { seg: 72 }); k.torus('metal', 2.05, .012, X, .05, 0, C.brass, { seg: 72 });
    k.panel(2.5, 3.2, (g, w, h) => { const im = k.crestImg; if (im && im.width) g.drawImage(im, 0, 0, w, h); }, X, .062, 0, -PI / 2, { alpha: true, rx: -PI / 2 });
    // Plätze: links 8, hinten 3 + 1, rechts 8, vorne 7
    const L = [], reihe = (n, w, f) => { for (let i = 0; i < n; i++) L.push([...f((i + .5) * w), w]); }, a = Zk - .1;
    reihe(8, .89, t => [x0 + .58 + t, -a, 0]); reihe(3, .87, t => [x1 - .02, -Zk + .52 + t, -PI / 2]); reihe(1, .87, t => [x1 - .02, 1.42 + t, -PI / 2]); reihe(8, .89, t => [x1 - .5 - t, a, PI]); reihe(7, .82, t => [x0 + .02, Zk - .5 - t, PI / 2]);
    const nums = [23, 7, 14, 3, 18, 10, 5, 26, 9, 1, 12, 21, 4, 16, 8, 27, 2, 19, 11, 6, 24, 13, 20, 17, 22, 15, 25];
    k.as('spinde', k => L.forEach(([x, z, ry, w], i) => { const no = nums[i]; k.at(x, .03, z, ry, k => { k.box('wood', w - .01, 2.1, .03, 0, 0, .03, '#e0b27c'); for (const s of [-1, 1]) k.box('wood', .025, 2.1, .46, s * (w / 2 - .012), 0, .25, '#c99762'); k.box('wood', w, .03, .48, 0, 2.08, .25, '#c99762'); k.box('wood', w - .03, .025, .42, 0, 1.68, .24, '#d6a56f'); k.box('wood', w, .06, .62, 0, .4, .33, '#c08a55', { r: .015 }); k.box('fabric', w - .06, .05, .48, 0, .46, .35, C.red, { r: .02 });
      k.box('glowW', w - .08, .012, .02, 0, 2.06, .44, '#ffdca8'); k.panel(w * .78, .2, B.schild(String(no), { c: '#fff', bg: '#1d1e22', k: .82 }), 0, 1.86, .34, 0, { px: 300 });
      if (no % 5) { k.box('fabric', w * .5, .56, .06, 0, 1.02, .1, no % 2 ? C.red : C.white, { r: .025 }); k.box('fabric', w * .74, .16, .06, 0, 1.42, .1, no % 2 ? C.red : C.white, { r: .025 }); }
      if (no % 3) M.shoes(k, 0, .02, .32, PI, [C.white, C.dark, '#ffb347', '#2f7dd1'][no % 4]); if (no % 4 === 1) k.box('fabric', .36, .22, .26, 0, .52, .3, C.dark, { r: .07 }); if (no % 6 === 2) M.bottle(k, w * .25, .51, .38); if (no % 4 === 2) k.box('fabric', .22, .1, .16, -.05, 1.71, .2, ['#fff', C.red][no % 2], { r: .03 }); }); }));
    k.as('anwesend', k => { [1, 3, 6, 9, 12, 14, 17, 21, 25].forEach((i, n) => { const [x, z, ry] = L[i]; M.jersey(k, x + Math.sin(ry) * .4, .54, z + Math.cos(ry) * .4, ry, n % 2 ? C.white : C.red, true); }); });
    k.as('feld', k => { k.at(x1 - .04, 0, .02, -PI / 2, k => { k.box('wood', 2.5, 2.42, .05, 0, .03, 0, '#7a4a2c'); M.frame(k, 1.55, 2.12, B.aufstellung, 0, 1.3, .06, 0, C.walnut, { px: 420 }); k.box('glowW', 1.7, .015, .04, 0, 2.44, .08, '#ffe2b8'); for (const s of [-1, 1]) k.box('satin', .16, .05, .1, s * 1.02, 1.02, .07, C.dark); }); });
    // Trinkstation vorne neben der Tür, Ballsack
    k.at(x0 + .32, .03, -3.55, PI / 2, k => { k.box('wood', .9, .95, .5, 0, 0, 0, C.walnut, { r: .02 }); k.box('satin', .94, .04, .54, 0, .95, 0, C.white, { r: .01 }); for (let i = 0; i < 6; i++) M.bottle(k, -.3 + (i % 3) * .12, .99, -.08 + (i / 3 | 0) * .13); k.cyl('gloss', .13, .13, .34, .25, .99, 0, '#ffb347', { seg: 18 }); });
    M.ball(k, X, .055, 0, .14); M.ball(k, X + 1.5, .05, 1.9); M.ball(k, X - 1.8, .05, -1.7);
    P.h0.box('paint', x1 - x0 + .2, .04, 2 * Zk, X, 3.3, 0, '#f3eee4'); P.h0.box('satin', x1 - x0, .02, 2 * Zk, X, 3.35, 0, '#2b2d33'); P.h0.cyl('glowW', 1.75, 1.75, .03, X, 3.26, 0, '#fff0d8', { seg: 48 }); P.h0.torus('satin', 1.78, .06, X, 3.26, 0, C.red, { seg: 60 }); for (const s of [-1, 1]) P.h0.box('glowR', x1 - x0 - .3, .03, .04, X, 2.72, s * (Zk - .1), '#ff2a3c'); }

  // =============== Kraftraum (quer über die ganze Breite, Fenster zum Stadion)
  { const k = P.kraft, x0 = KR + .1, xm = (x0 + BK) / 2, y = .03; k.box('rubber', BK - x0 - .1, .03, 2 * W - .3, xm, 0, 0, '#a4a7ad', { fix: true });
    // Sprintbahn vor den Fenstern
    k.box('turf', 1.6, .02, 15.4, 27.25, y, 0, '#5f9d4a'); for (const s of [-1, 1]) k.box('paint', .05, .022, 15.4, 27.25 + s * .8, y + .001, 0, '#fff'); for (let i = 0; i < 15; i++) k.box('paint', .5, .023, .04, 27.25, y + .001, -7 + i, '#fff');
    k.at(27.25, .05, 5.4, 0, k => { k.box('metal', .6, .06, .9, 0, 0, 0, C.red); for (const s of [-1, 1]) k.cyl('metal', .025, .025, 1, s * .22, .05, -.3, C.steel, { seg: 8 }); k.cyl('satin', .2, .2, .12, 0, .06, .1, C.dark); });
    k.as('kraftstation', k => { for (const z of [-6.9, -4.8, -2.7]) k.at(24.05, y, z, PI / 2, k => { for (const [x, d] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) k.box('metal', .08, 2.25, .08, x, 0, d, C.dark); for (const d of [-.6, .6]) k.box('satin', 1.28, .08, .08, 0, 2.2, d, C.red); for (const x of [-.6, .6]) { k.box('metal', .08, .08, 1.2, x, 2.2, 0, C.dark); k.box('metal', .08, .06, 1.2, x, 0, 0, C.dark); }
      k.cyl('metal', .016, .016, 2, 0, .4, .62, C.steel, { rz: PI / 2, seg: 8 }); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.cyl('rubber', .24 - i * .05, .24 - i * .05, .06, s * (.76 + i * .08), 1.37, .62, i ? C.dark : C.red, { rz: PI / 2, seg: 24 }); k.box('fabric', .34, .1, 1.15, 0, .4, 0, C.dark, { r: .03 }); k.box('metal', .06, .4, .8, 0, 0, 0, C.steel); }); });
    k.as('kraftstation', k => k.at(BK - .13, 0, -1.9, -PI / 2, k => M.screen(k, 1.35, .85, B.athletik, 0, 1.75, .02, 0, { px: 420 })));
    // Spiegel + Hantelbank an der Wand zur Kabine
    k.box('satin', .03, 1.72, 3.52, x0 + .012, .69, .3, '#17181c', { r: .01 }); for (let i = 0; i < 3; i++) k.box('spiegel', .02, 1.6, 1.12, x0 + .03, .75, .3 + (i - 1) * 1.14, '#dfe7ea'); k.box('glowW', .02, .02, 3.4, x0 + .05, 2.43, .3, '#fff0d8');
    // Wand hinter den Kraftstationen: dunkle Fläche mit Altholz-Rahmen, Vereinsname und Lichtkante
    k.at(x0 + .015, 0, -4.95, PI / 2, k => { k.box('satin', 6.5, 2.7, .03, 0, .12, 0, '#1d1f25', { r: .01 }); for (const y of [.06, 2.82]) k.box('wood', 6.6, .09, .07, 0, y, .02, C.walnut); for (const s of [-1, 1]) k.box('wood', .09, 2.8, .07, s * 3.28, .08, .02, C.walnut); k.box('paint', 6.4, .1, .034, 0, 1.94, .001, C.red); k.box('paint', 6.4, .03, .034, 0, 1.86, .001, C.white); k.panel(5.6, .62, B.schild('FC HENNEF 05', { c: '#ffffff', k: .86 }), 0, 2.38, .024, 0, { alpha: true, px: 150 }); k.box('glowR', 6.3, .02, .02, 0, 2.77, .05, '#ff2a3c'); }); k.at(x0 + .36, y, .3, PI / 2, k => { for (const h of [.35, .72]) k.box('metal', 3.3, .05, .42, 0, h, 0, C.dark, { rx: .15 }); for (const s of [-1, 1]) k.box('metal', .08, .9, .45, s * 1.6, 0, 0, C.dark); for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) { const s = .07 + i * .006; for (const q of [-1, 1]) k.cyl('rubber', s, s, .09, -1.36 + i * .385, .36 + r * .37 + .045, q * .11, i % 4 === 0 ? C.red : '#4b4d53', { rx: PI / 2, seg: 10 }); k.cyl('metal', .015, .015, .2, -1.36 + i * .385, .39 + r * .37 + .02, 0, C.steel, { rx: PI / 2, seg: 6 }); } });
    for (const [z, col] of [[-.7, C.red], [.4, '#3b5b7a'], [1.5, C.dark], [2.6, C.red]]) k.box('rubber', 1.8, .02, .66, 25.2, y, z, col, { r: .008 });
    // Rechts: Sprungkästen, Kugeln, Bälle, Räder, Sprossenwand
    k.box('wood', .7, .5, .6, 25.6, y, 4.3, '#dcb380', { r: .02 }); k.box('wood', .7, .75, .6, 25.6, y, 5.1, '#dcb380', { r: .02 }); for (let i = 0; i < 6; i++) { const kx = 23.2 + (i % 3) * .3, kz = 6.45 + (i / 3 | 0) * .34, q = .095 + (i % 3) * .012; k.ball('rubber', q, kx, y + q * .92, kz, i % 2 ? C.red : '#2b2d33', { seg: 16 }); k.torus('metal', q * .62, .016, kx, y + q * 2.05, kz, '#3a3c42', { rx: 0, seg: 18 }); }
    // Medizinbälle im Ständer, Faszienrollen, Kabelturm neben der Sprintbahn
    k.at(23.05, y, 7.55, PI / 2, k => { for (const s of [-1, 1]) k.bar('metal', V(s * .42, 0, .12), V(s * .42, 1.5, -.12), .05, C.dark); for (let i = 0; i < 4; i++) { const h = .16 + i * .4, d = .1 - i * .06; for (const q of [-.09, .09]) k.bar('metal', V(-.42, h, d + q), V(.42, h, d + q), .022, C.steel); for (const s of [-1, 1]) k.ball('rubber', .135, s * .2, h + .13, d, [C.red, '#2b2d33', '#d8d4cb', C.red][i], { seg: 16 }); } });
    for (let i = 0; i < 3; i++) k.cyl('rubber', .075, .075, .42, 26.05, y + .075, -7.7 + i * .2, [C.red, C.dark, '#3b5b7a'][i], { rz: PI / 2, seg: 16 });
    k.at(26, y, 7.95, PI, k => { k.box('satin', .5, .12, .6, 0, 0, 0, C.dark, { r: .02 }); for (const s of [-1, 1]) k.box('metal', .06, 2.3, .06, s * .18, .1, -.12, C.dark); k.box('satin', .5, .14, .3, 0, 2.3, -.06, C.red, { r: .02 }); for (let i = 0; i < 12; i++) k.box('metal', .28, .05, .1, 0, .16 + i * .06, -.12, i === 5 ? C.red : '#4b4d53'); k.cyl('metal', .006, .006, 1.35, 0, .95, .08, C.steel, { seg: 6 }); k.box('metal', .44, .03, .03, 0, .92, .08, C.steel); });
    k.ball('gloss', .36, 24.3, .39, 7.7, '#b9c4d0'); k.ball('gloss', .3, 24.95, .33, 7.2, C.red); for (const z of [6.2, 7.2]) k.at(25.4, y, z, -PI / 2, k => { k.box('metal', .12, .08, 1.1, 0, 0, 0, C.dark); k.cyl('satin', .26, .26, .07, 0, .1, .36, C.red, { rz: PI / 2, seg: 26 }); k.bar('metal', V(0, .1, .3), V(0, 1.05, .42), .06, C.dark); k.bar('metal', V(0, .1, -.15), V(0, .85, -.3), .06, C.dark); k.box('fabric', .2, .08, .28, 0, .85, -.32, C.dark, { r: .03 }); k.box('satin', .46, .04, .06, 0, 1.05, .44, C.dark); k.box('glowW', .18, .12, .02, 0, 1.12, .46, '#bcd8ff'); });
    k.at(25, 0, W - .16, PI, k => { for (let i = 0; i < 2; i++) for (let h = 0; h < 13; h++) k.cyl('wood', .018, .018, .86, -.5 + i, .2 + h * .17, .1, C.oak, { rz: PI / 2, seg: 6 }); for (let i = 0; i < 3; i++) k.box('wood', .05, 2.4, .12, -1 + i, 0, .06, C.walnut); });
    M.plant(k, 28, 7.9, 1.05, 0); M.plant(k, 28, -7.9, 1.05, 0); for (const z of [-5.6, 0, 5.6]) licht(P.h0, 3.3, xm, z, .14, 4.4); }

  // =============== Material
  { const BK = 19, x0 = 15.3; P.material.box('concrete', KR - F1, .02, W - KAB.z - .2, (F1 + KR) / 2, 0, -(W + KAB.z) / 2, '#a9a49b'); P.material.at(23.5, 0, 10.7, PI / 2, m => {   // alte Aufteilung, um 90° gedreht
    const kiste = [C.red, C.white, '#2f7dd1', '#ffd166', '#1f9d63', C.dark];
    m.as('regale', m => { for (const z of [-3.1, -5.15, -7.2]) M.shelf(m, 1.9, 2.3, 4, 18.65, z, -PI / 2, '#b98a5a', (b, r, y, w) => { if (r === 0) for (let i = 0; i < 5; i++) M.ball(b, -w / 2 + .18 + i * .36, y, 0, .13); else if (r === 3) for (let i = 0; i < 4; i++) b.box('fabric', .32, .1 + (i % 3) * .05, .24, -w / 2 + .2 + i * .43, y, 0, kiste[(i + Math.round(-z)) % 6], { r: .025 }); else for (let i = 0; i < 3; i++) M.crate(b, -w / 2 + .3 + i * .58, y, 0, kiste[(i + r + Math.round(-z)) % 6], .52, .28, .26); }); });
    m.at(16.2, 0, -1.55, 0, m => { m.cyl('metal', .015, .015, 1.5, 0, 1.55 - .75, .15, C.steel, { rz: PI / 2, seg: 6 }); for (let i = 0; i < 9; i++) m.box('fabric', .035, .62, .42, -.62 + i * .155, .92, .15, i % 2 ? C.red : '#22242a', { r: .015 }); });
    // Ballnetz, Hütchen, Stangen, Minitore, Rasenkreide
    for (let i = 0; i < 11; i++) M.ball(m, 16 + (i % 3) * .25, .02 + (i / 5 | 0) * .19, -6.4 + (i % 5 % 2) * .25 + (i % 3) * .08, .12); m.box('metal', 1, .04, 1, 16.2, 0, -6.3, C.dark); for (const [a, b] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) m.box('metal', .035, .85, .035, 16.2 + a, 0, -6.3 + b, C.steel); for (const y of [.42, .84]) for (const s of [-1, 1]) { m.box('metal', 1, .025, .025, 16.2, y, -6.3 + s * .5, C.steel); m.box('metal', .025, .025, 1, 16.2 + s * .5, y, -6.3, C.steel); }
    ['#ffb347', C.red, '#2f7dd1', '#ffd166'].forEach((q, i) => { for (let k = 0; k < 9; k++) m.cyl('satin', .07, .13, .05, 15.8 + i * .32, .02 + k * .03, -4.9, q, { seg: 14 }); }); for (let i = 0; i < 8; i++) m.bar('satin', V(15.75, .02, -4.5 + i * .1), V(15.5, 1.7, -4.55 + i * .1), .03, i % 2 ? '#ffd166' : C.red, { round: true });
    m.at(16.3, 0, -3.2, .2, m => { for (const s of [-1, 1]) { m.box('metal', .04, .8, .04, s * .6, 0, 0, '#fff'); m.bar('metal', V(s * .6, .8, 0), V(s * .6, .02, -.5), .035, '#fff'); } m.box('metal', 1.24, .04, .04, 0, .8, 0, '#fff'); for (let i = 1; i < 8; i++) m.bar('paint', V(-.6 + i * .15, .8, 0), V(-.6 + i * .15, .02, -.5), .008, '#fff'); });
    });
    // Lichtleisten in den Regalen, gegenüber die Gerätewand: Reifen, Koordinationsleitern, Hürden, Seile, Pumpe, Taktiktafel
    const g = P.material; for (const x of [20.4, 18.35, 16.3]) for (let r = 1; r <= 4; r++) g.box('glowW', 1.76, .012, .02, x, r * 2.27 / 4 - .02, -7.82, '#ffe2b8');
    g.at(18.35, 0, -4.4, PI, w => { w.box('wood', 6.2, 1.95, .035, 0, .72, .02, C.walnut); for (const y of [.68, 2.65]) w.box('satin', 6.3, .05, .08, 0, y, .03, '#1d1f25'); w.box('glowW', 6.1, .015, .025, 0, 2.63, .075, '#ffe2b8'); w.box('paint', 2.3, .3, .02, 0, 2.74, .03, C.red); w.panel(2.1, .2, B.schild('MATERIAL', { c: '#fff', k: .9 }), 0, 2.89, .045, 0, { alpha: true, px: 200 });
      [[-2.75, 1.95, .3, C.red], [-2.45, 1.8, .3, '#f3f0ea'], [-2.6, 1.4, .3, '#2f7dd1'], [-2.2, 1.35, .26, '#ffd166']].forEach(([x, y, q, c], i) => w.torus('satin', q, .014, x, y, .07 + i * .022, c, { rx: 0, seg: 40 }));
      for (let l = 0; l < 2; l++) { const x = -1.45 + l * .62; for (const s of [-1, 1]) w.box('fabric', .035, 1.6, .012, x + s * .2, .86, .06, '#22242a'); for (let i = 0; i < 9; i++) w.box('satin', .42, .03, .014, x, .92 + i * .18, .066, l ? C.red : '#ffd166'); w.cyl('metal', .012, .012, .1, x, 2.42, .08, C.steel, { rx: PI / 2, seg: 8 }); }
      M.frame(w, 1.02, .68, B.taktik, .32, 1.95, .06, 0, '#1b1d22', { px: 420 }); for (let i = 0; i < 4; i++) w.cyl('satin', .012, .012, .13, .02 + i * .09, 1.46, .075, [C.dark, C.red, '#2f7dd1', '#1f9d63'][i], { rz: PI / 2, seg: 8 }); w.box('satin', .5, .03, .06, .15, 1.44, .07, C.steel);
      for (let i = 0; i < 5; i++) { const y = .86 + i * .045, z = .1 + i * .05; for (const s of [-1, 1]) w.bar('satin', V(1.45 + s * .33, y - .02, z), V(1.45 + s * .33, y + .3, z), .025, i % 2 ? '#ffb347' : C.red); w.bar('satin', V(1.12, y + .3, z), V(1.78, y + .3, z), .025, i % 2 ? '#ffb347' : C.red); }
      for (let i = 0; i < 3; i++) { w.torus('fabric', .13, .02, 1.2 + i * .34, 1.98, .08, [C.red, '#f3f0ea', '#2b2d33'][i], { rx: 0, seg: 28 }); w.torus('fabric', .11, .018, 1.2 + i * .34, 1.96, .1, [C.red, '#f3f0ea', '#2b2d33'][i], { rx: 0, seg: 28 }); }
      w.box('satin', .5, .38, .16, 2.6, 1.8, .11, '#1f9d63', { r: .03 }); w.box('paint', .2, .05, .01, 2.6, 1.965, .195, '#fff'); w.box('paint', .05, .2, .01, 2.6, 1.89, .195, '#fff');
      for (let i = 0; i < 2; i++) { w.cyl('metal', .025, .025, .42, 2.35 + i * .3, 1.05, .1, i ? C.red : C.steel, { seg: 12 }); w.box('satin', .16, .025, .03, 2.35 + i * .3, 1.52, .1, C.dark); w.cyl('metal', .006, .006, .06, 2.35 + i * .3, 1.47, .1, C.steel, { seg: 6 }); w.box('metal', .14, .015, .08, 2.35 + i * .3, 1.035, .1, C.dark); } });
    licht(P.h0, 3.3, 18.4, -6.3, 5.4, .14); }

  // =============== Technik & Wäsche
  { const BK = 19; P.technik.box('concrete', KR - F1, .02, W - 5.9, (F1 + KR) / 2, 0, (W + 5.75) / 2, '#8f9398'); P.technik.at(22.9, 0, -10.7, -PI / 2, t => {
    t.as('schaltschrank', t => t.at(BK - .2, 0, 3, -PI / 2, t => { t.box('satin', 1.5, 2.05, .4, 0, 0, .05, '#c9ced3', { r: .02 }); t.panel(1.3, 1.5, B.schrank, 0, 1.2, .26, 0, { px: 300 }); t.box('glowR', .05, .05, .02, .6, 2 - .06, .25, '#ff3040'); }));
    for (let i = 0; i < 2; i++) t.at(BK - .42, 0, 5.1 + i * .85, -PI / 2, t => { t.box('gloss', .75, .95, .65, 0, 0, 0, C.white, { r: .03 }); t.torus('metal', .22, .03, 0, .48, .33, C.steel, { rx: 0, seg: 30 }); t.cyl('gloss', .2, .2, .02, 0, .47, .32, '#3a4a58', { rx: PI / 2, seg: 24 }); t.box('satin', .5, .06, .02, .02, .83, .33, C.dark); }); t.box('wood', .7, .04, 1.75, BK - .42, .96, 5.52, C.oak); for (let i = 0; i < 4; i++) t.box('fabric', .34, .07 + i % 2 * .05, .26, BK - .45, 1, 4.9 + i * .4, [C.red, C.white, C.dark, C.red][i], { r: .02 });
    for (let i = 0; i < 2; i++) t.at(18.55, 0, 7.35 + i * .62, 0, t => { t.cyl('satin', .27, .22, .62, 0, 0, 0, [C.white, C.red][i], { seg: 20 }); for (let k = 0; k < 5; k++) t.ball('fabric', .13, Math.cos(k * 1.26) * .11, .62, Math.sin(k * 1.26) * .11, [C.red, C.white, C.dark][(k + i) % 3], { seg: 8 }); });
    t.at(16.95, 0, 4.2, PI / 2, t => { t.box('wood', 1.7, .06, .65, 0, .86, 0, C.oak); for (const s of [-1, 1]) t.box('wood', .08, .86, .6, s * .75, 0, 0, C.walnut); t.box('satin', .4, .2, .22, -.5, .92, 0, C.red, { r: .02 }); t.cyl('satin', .05, .05, .13, .2, .92, .1, '#ffd166'); t.box('metal', .3, .05, .06, .55, .92, 0, C.steel); }); for (let i = 0; i < 4; i++) t.box('paint', .5, .38, .4, 16.9 + (i % 2) * .05, .02 + (i / 2 | 0) * .38, 6.7 + (i % 2) * .5, '#c79a68', { r: .01, ry: i * .1 });
    t.box('satin', .55, 1.7, .6, 16.95, .02, 1.65, '#23252b', { r: .02 }); for (let i = 0; i < 9; i++) t.box(i % 3 ? 'glowG' : 'glowR', .3, .02, .01, 16.95, .3 + i * .15, 1.955, i % 3 ? '#4be08a' : '#ff4050'); }); // Rohre unter der Decke, Warmwasserspeicher, Werkzeugwand
    { const q = P.technik; [[3.12, 5.98, .05, '#b87350'], [3.0, 5.96, .035, '#b87350'], [3.13, 6.16, .07, '#c3c8cc']].forEach(([y, z, d, c]) => { q.bar('metal', V(14.5, y, z), V(22.45, y, z), d, c, { round: true }); for (let i = 0; i < 6; i++) q.box('metal', .03, .12, d + .05, 15.2 + i * 1.4, y - .02, z, '#6d7378'); });
      q.at(22.1, 0, 6.25, 0, q => { q.cyl('gloss', .3, .3, 1.75, 0, .1, 0, '#eceef0', { seg: 32 }); q.cyl('metal', .31, .31, .04, 0, .1, 0, '#8b9096', { seg: 32 }); q.cyl('metal', .31, .31, .04, 0, 1.82, 0, '#8b9096', { seg: 32 }); q.ball('gloss', .298, 0, 1.86, 0, '#eceef0', { seg: 24, sy: .3 }); for (const [x, z, c] of [[-.12, -.1, '#b87350'], [.12, -.1, '#b87350']]) q.bar('metal', V(x, 1.9, z), V(x, 3.1, z - .16), .035, c, { round: true }); q.cyl('gloss', .06, .06, .02, 0, 1.35, .305, '#fff', { rx: PI / 2, seg: 22 }); q.cyl('metal', .066, .066, .012, 0, 1.35, .3, C.dark, { rx: PI / 2, seg: 22 }); q.box('satin', .05, .008, .008, .012, 1.352, .328, C.red, { rz: .7 }); q.box('satin', .22, .3, .03, 0, .72, .3, C.red, { r: .01 }); });
      q.at(18.7, 0, 5.86, 0, q => { q.box('wood', 1.9, .95, .03, 0, 1.24, .015, C.walnut); q.box('glowW', 1.8, .014, .03, 0, 2.21, .1, '#ffe2b8'); q.box('satin', 1.9, .04, .12, 0, 2.22, .06, '#1d1f25'); for (let i = 0; i < 5; i++) { q.cyl('metal', .011, .011, .24 + i * .02, -.78 + i * .11, 1.62 - i * .01, .05, C.steel, { seg: 8 }); q.torus('metal', .026, .009, -.78 + i * .11, 1.88 + i * .01, .05, C.steel, { rx: 0, seg: 14 }); } for (let i = 0; i < 4; i++) { q.cyl('satin', .015, .013, .1, -.12 + i * .1, 1.75, .05, i % 2 ? C.red : '#ffd166', { seg: 10 }); q.cyl('metal', .005, .005, .14, -.12 + i * .1, 1.61, .05, C.steel, { seg: 6 }); } q.box('wood', .03, .3, .025, .45, 1.58, .05, C.oak); q.box('metal', .14, .05, .04, .45, 1.86, .05, '#5b6066'); q.box('metal', .3, .11, .01, .74, 1.78, .05, C.steel); q.box('wood', .1, .1, .03, .62, 1.78, .055, C.oak); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) q.box('satin', .24, .1, .14, .42 + i * .26, 1.28 + j * .12, .1, j ? C.red : '#2b2d33', { r: .008 }); q.torus('rubber', .12, .02, -.6, 1.4, .06, '#ffb347', { rx: 0, seg: 28 }); q.torus('rubber', .1, .018, -.6, 1.4, .085, '#ffb347', { rx: 0, seg: 28 }); }); }
    licht(P.h0, 3.3, 18.4, 7.1, 5.4, .14); }

  // =============== Spielertunnel unter der Erde (nur beim Einlaufen zu sehen)
  { const g = P.gang; g.g.position.set(0, -40, 0); const Lg = 46; g.box('rubber', Lg, .05, 3, Lg / 2, 0, 0, '#3a3c42'); for (const s of [-1, 1]) { g.box('concrete', Lg, 2.7, .12, Lg / 2, 0, s * 1.55, '#8f8c88'); g.box('glowR', Lg, .04, .05, Lg / 2, .06, s * 1.44, '#ff2a3c'); g.box('paint', Lg, .5, .02, Lg / 2, 1, s * 1.48, C.red); g.box('paint', Lg, .06, .022, Lg / 2, .92, s * 1.48, '#fff'); for (let i = 0; i < 7; i++) g.panel(3.8, .4, B.schild(['FC HENNEF 05', 'ZUSAMMEN', 'MUT AM BALL', 'JEDER FÜR JEDEN'][i % 4], { c: '#ffffff', k: .8 }), 5 + i * 6, 1.26, s * 1.462, s > 0 ? PI : 0, { alpha: true, px: 130 }); }
    g.box('paint', Lg, .1, 3.2, Lg / 2, 2.7, 0, '#1b1c20'); for (let i = 0; i < 15; i++) { g.box('glowW', .12, .03, 2.6, 1.5 + i * 3, 2.67, 0, '#fff4e0'); g.box('satin', .1, 2.7, .06, 1.5 + i * 3, 0, 1.48, '#5d5a58'); g.box('satin', .1, 2.7, .06, 1.5 + i * 3, 0, -1.48, '#5d5a58'); } g.box('glowW', .1, 2.7, 3.1, Lg, 0, 0, '#ffffff'); }

  // =============== Rohbau 1. OG (Boden = Decke EG)
  G1.slab('oakfloor', [[F1, -W], [BK, -W], [BK, W], [F1, W], [F1, c], [F2, c], [F2, -c], [F1, -c]], null, L[1], .06, '#ffffff');
  G1.slab('paint', [[F1, -W - .14], [BK + .14, -W - .14], [BK + .14, W + .14], [F1, W + .14], [F1, c], [F2, c], [F2, -c], [F1, -c]], null, L[1] - .06, .24, '#f7f2ea', { fix: false });
  const L1 = L[1], holz = ['wood', '#c08a58'], dunkel = ['paint', '#41454f'];
  glas(P['1F'], L1, F1 + .06, -W, F1 + .06, -c, CLR, 1.26, [[.7, 1.9]]); glas(P['1F'], L1, F1 + .06, c, F1 + .06, W, CLR, 1.26, [[4.4, 5.6]]);
  glas(P['1L'], L1, F1, -W, BK, -W, CLR, 1.6); // ganze linke Seite Glas: Blick aufs Trainingsgelände
  wand(P['1R'], P.h1, L1, BK, W, F1, W, holz, dunkel, []); lamellen(P['1R'], L1, CUT, F1 + .2, W, BK, W, [0, 1]); lamellen(P.h1, L1 + CUT, CLR - CUT, F1 + .2, W, BK, W, [0, 1]);
  wand(G1, P.h1, L1, BK, -W, BK, W, holz, ['wood', '#d8ab78'], []); lamellen(G1, L1, CUT, BK, -W, BK, W, [1, 0]); lamellen(P.h1, L1 + CUT, CLR - CUT, BK, -W, BK, W, [1, 0]);
  wand(G1, P.h1, L1, F1 + .1, -c, F2, -c, innen, innen, [], .2); wand(G1, P.h1, L1, F1 + .1, c, BK, c, innen, dunkel, [], .2);
  wand(G1, P.h1, L1, F2, -c, F2, c, innen, innen, [], .2);

  // =============== Trainerraum
  { const t = P.trainer; t.at(0, L1, 0, 0, t => { t = versetzt(t, (x, z) => x > 19.4 ? x : z > -1.9 ? (x < 16.6 ? x + 8.5 : x + 9.5) : x < 12.9 ? x + 6.7 : x < 16 ? x + 8.2 : x + 9.5);
    t.as('whiteboard', t => t.at(BK - .13, 0, -5.25, -PI / 2, t => { M.frame(t, 2.4, 1.3, B.woche, 0, 1.55, .04, 0, '#dfe2e5', { px: 420, rough: .25 }); t.box('metal', 1.6, .03, .09, 0, .84, .07, C.steel); for (let i = 0; i < 4; i++) t.box('satin', .12, .02, .02, -.4 + i * .18, .87, .08, [C.red, C.dark, '#2f7dd1', '#1f9d63'][i]); }));
    t.as('uebungen', t => t.at(BK - .13, 0, -5.25, -PI / 2, t => ['B+', 'B−', 'U+', 'U−', 'Standards', 'Aktivierung', 'Spielform', 'Abschluss'].forEach((n, i) => { const s = i % 4 < 2 ? -1 : 1, x = s * (1.72 + (i % 2) * .8), y = 1.95 - (i / 4 | 0) * .8; t.panel(.72, .72, B.uebung(n, i), x, y, .07, 0, { px: 380, rough: .15 }); t.box('glowW', .74, .012, .02, x, y - .375, .07, '#9fe0b8'); })));
    // Fotowand: ein Bild pro Training (Trainingsarchiv)
    P.trainer.at(0, 0, 0, 0, q => q.as('archiv', q => q.at(19.28, 0, -c - .115, PI, q => { q.box('satin', 2.1, .03, .05, 0, 2.36, .02, '#1d1f25'); q.box('glowW', 2, .012, .02, 0, 2.35, .05, '#ffe2b8'); for (let i = 0; i < 4; i++) M.frame(q, .88, .58, B.aufbau([0, 2, 4, 5][i]), i % 2 ? .52 : -.52, i < 2 ? 1.93 : 1.17, .04, 0, i % 3 ? C.walnut : '#1d1f25', { px: 460 }); })));
    // Bücherregal an der Innenwand
    { const A = [['tech', 'INDIVIDUALTECHNIK', ['#8f9f1c', '#a9b73a', '#6f7c14', C.cream]], ['it', 'INDIVIDUALTAKTIK', ['#5f9a2b', '#79b344', '#4a7b20', C.white]], ['gt', 'GRUPPENTAKTIK', ['#2f8a4c', '#46a565', '#226a39', C.cream]], ['mt', 'MANNSCHAFTSTAKTIK', ['#1f5f3a', '#2d7a4d', '#174a2c', C.white]]], hoehe = 2.4, n = 5, w = 3.26;
      t.as('lexikon', t => { M.shelf(t, 3.4, hoehe, n, 9.7, -c - .28, PI, '#8a5a36'); }); t.at(9.7, 0, -c - .28, PI, t => { A.forEach(([k, name, cols], r) => t.as('lexikon:' + k, t => { const y = r * (hoehe - .035) / n + .035; t.box('paint', w, .001, .3, 0, y, 0, '#6d4428'); M.books(t, w * .62, -w * .17, y, 0, 0, { cols }); M.books(t, w * .24, w * .34, y, 0, 0, { cols }); t.panel(1.25, .06, B.schild(name, { c: '#fff', bg: cols[0], k: .74 }), 0, y - .017, .168, 0, { px: 700 }); })); const y = 4 * (hoehe - .035) / n + .035; M.ball(t, 0, y, 0); M.ball(t, .9, y, 0, .09); t.cyl('metal', .06, .04, .2, -.9, y, 0, '#e0b25a'); t.box('satin', .3, .2, .16, -1.3, y, 0, C.red); }); }
    // Leiter + Leseecke
    t.box('carpet', 2.6, .02, 2.2, 9.7, 0, -4.3, '#c9b79c'); M.armchair(t, 9, -4.2, .6, C.leather); M.floorlamp(t, 8.35, -3.4); t.cyl('wood', .28, .28, .04, 10, .42, -3.9, C.oak); t.cyl('metal', .02, .02, .42, 10, 0, -3.9, C.dark); t.box('satin', .2, .03, .15, 10, .46, -3.9, C.red, { ry: .4 });
    // großer Tisch + Taktiktisch-Bildschirm
    t.box('carpet', 4.6, .02, 3, 14.2, 0, -5.5, '#a63342'); M.table(t, 3.2, 1.15, .76, 14.2, -5.5, 0, '#b67a48'); for (let i = 0; i < 4; i++) { M.chair(t, 13 + i * .8, -4.62, PI, i % 2 ? C.white : C.red); M.chair(t, 13 + i * .8, -6.38, 0, i % 2 ? C.red : C.white); }
    t.as('taktik', t => { t.box('satin', 1.15, .04, .78, 14.2, .765, -5.5, '#111317', { r: .015 }); t.panel(1.06, .69, B.taktik, 14.2, .808, -5.5, 0, { rx: -PI / 2, glow: 1.05, px: 480 }); });
    M.papers(t, 13, .765, -5.3); M.cup(t, 13.3, .765, -5.8, C.red); M.cup(t, 15.4, .765, -5.2); M.laptop(t, 15.3, .765, -5.7, .3); t.box('satin', .3, .02, .21, 12.95, .765, -5.75, '#2f5d8a', { ry: .3 }); M.pendant(t, 14.2, -5.5, 2.15, 3.3, 2.6);
    // Sofaecke an der Glasfront
    t.box('carpet', 3, .02, 1.7, 10.6, 0, -7.1, '#3b4048'); M.sofa(t, 2.4, 10.6, -7.55 + .1, 0, '#4b5058'); t.at(10.6, 0, -6.3, 0, t => { t.box('wood', 1.1, .05, .55, 0, .34, 0, C.walnut, { r: .02 }); for (const s of [-1, 1]) t.box('metal', .04, .34, .45, s * .45, 0, 0, C.dark); M.papers(t, .2, .39, 0, 3); M.cup(t, -.3, .39, .1); });
    M.plant(t, 8.1, -7.9, 1.35, 0); M.plant(t, 12.5, -7.95, 1.2, 1, C.dark); M.plant(t, 18.5, -7.9, 1.4, 0, C.red); M.plant(t, 16.2, -7.95, .9, 0);
    for (const x of [7.95, 18.75]) for (let i = 0; i < 5; i++) t.box('fabric', .07, 3.05, .1, x + i * .06 * (x < 10 ? 1 : -1), .05, -W + .2 + (i % 2) * .05, C.red, { r: .03 });
    // Spielphilosophie-Bildschirm an der Küchenrückwand
    t.at(F2 + .14, 0, -.2, PI / 2, t => { M.screen(t, 1.7, .96, B.philosophie, 0, 1.6, .04, 0, { px: 420 }); t.box('satin', 2.4, .55, .36, 0, .1, .22, C.white, { r: .015 }); t.box('wood', 2.44, .04, .4, 0, .65, .22, C.oak); M.ball(t, .9, .69, .22); M.books(t, .7, -.8, .69, .22, 0); });
    // Besprechungsecke hinten rechts: Meetings, Aufgaben, Themen, Trainingsplan
    t.box('carpet', 2.7, .02, 3.3, 17.55, 0, .05, '#c9b79c'); t.cyl('wood', .72, .72, .05, 17.35, .72, .15, '#b67a48', { seg: 32 }); t.cyl('metal', .05, .3, .7, 17.35, .02, .15, C.dark, { seg: 18 });
    for (const [a, col] of [[.6, C.red], [2.2, C.white], [3.8, C.red], [5.3, C.white]]) M.chair(t, 17.35 + Math.cos(a) * 1.02, .15 + Math.sin(a) * 1.02, Math.atan2(-Math.cos(a), -Math.sin(a)), col);
    t.as('meetings', t => { t.box('satin', .3, .016, .21, 17.3, .77, .3, '#16181c', { r: .006, ry: -PI / 2 + .2 }); t.panel(.27, .18, B.agenda, 17.3, .79, .3, -PI / 2 + .2, { rx: -PI / 2, glow: 1.1, px: 900 }); t.cyl('metal', .055, .06, .2, 17.6, .77, 0, C.steel, { seg: 16 }); t.cyl('satin', .02, .055, .05, 17.6, .97, 0, C.dark, { seg: 12 }); for (const [x, z] of [[17.05, 0], [17.65, .4], [17.3, -.25]]) M.cup(t, x, .77, z, C.white); }); M.pendant(t, 17.35, .15, 2.1, 3.3, 1);
    t.as('trainingsplan', t => t.at(BK - .13, 0, .1, -PI / 2, t => M.frame(t, 3.3, 1.05, B.trainingsplan, 0, 1.62, .04, 0, '#dfe2e5', { px: 420, rough: .3 })));
    t.as('aufgaben', t => t.at(17.85, 0, c - .13, PI, t => { M.frame(t, 1.8, 1.15, B.aufgaben, 0, 1.6, .04, 0, C.walnut, { px: 480 }); }));
    t.as('themen', t => t.at(16.25, 0, -1.55, -.95, t => { for (const [x, z] of [[-.34, -.02], [.34, -.02], [0, -.55]]) t.bar('metal', V(x, 0, z), V(x * .5, 1.85, 0), .03, C.dark); t.box('satin', .82, .05, .05, 0, 1.86, 0, C.steel); t.box('paint', .78, 1.08, .02, 0, .78, .03, '#ffffff'); t.panel(.76, 1.05, B.themen, 0, 1.31, .045, 0, { px: 620 }); t.box('metal', .8, .03, .1, 0, .74, .07, C.steel); }));
    // Küche im Kern
    t.box('concrete', 4, .012, 2 * c - .3, 14.15, .002, 0, '#6b6e74'); t.at(14, 0, c - .42, PI, t => { t.box('satin', 3.4, .86, .6, 0, 0, 0, '#2f4a3f', { r: .012 }); t.box('wood', 3.46, .045, .64, 0, .86, 0, C.oak); for (let i = 0; i < 5; i++) t.box('metal', .3, .015, .02, -1.36 + i * .68, .72, .31, C.brass); t.box('gloss', .5, .02, .38, .7, .9, 0, '#7b8088'); t.cyl('metal', .014, .014, .28, .7, .9, -.2, C.steel, { seg: 7 }); t.box('satin', .34, .4, .36, -.9, .905, 0, C.dark, { r: .04 }); t.box('glowR', .1, .02, .01, -.9, 1.2, .185, '#ff4050'); for (let i = 0; i < 6; i++) M.cup(t, -.45 + (i % 3) * .1, .905 + (i / 3 | 0) * .082, .1, i % 2 ? C.red : C.white); t.box('wood', 2.6, .035, .24, .1, 1.62, -.18, C.oak); M.books(t, .5, -.8, 1.655, -.18, 0); for (let i = 0; i < 5; i++) t.cyl('gloss', .05, .05, .15, .1 + i * .15, 1.655, -.18, ['#d8c9a8', C.red, C.white][i % 3], { seg: 10 }); });
    t.as('kuehlschrank', t => t.at(16.12, 0, c - .45, PI, t => { t.box('gloss', .78, 1.95, .68, 0, 0, 0, '#d9dde1', { r: .03 }); t.box('metal', .025, .9, .04, .32, .8, .36, C.steel); t.panel(.56, .95, B.magnete, -.05, 1.32, .345, 0, { px: 620 }); }));
    t.box('wood', 1.7, .06, .6, 13.9, 1, -.35, '#b67a48', { r: .02 }); for (const s of [-1, 1]) t.box('metal', .06, 1, .4, 13.9 + s * .7, 0, -.35, C.dark); for (let i = 0; i < 3; i++) { t.cyl('fabric', .17, .17, .06, 13.4 + i * .5, .68, -.95, C.red); t.cyl('metal', .02, .02, .68, 13.4 + i * .5, 0, -.95, C.dark, { seg: 7 }); t.cyl('metal', .16, .16, .02, 13.4 + i * .5, 0, -.95, C.dark); } t.cyl('gloss', .15, .1, .08, 13.9, 1.06, -.35, C.white); for (let i = 0; i < 5; i++) t.ball('gloss', .045, 13.9 + Math.cos(i * 1.3) * .07, 1.15, -.35 + Math.sin(i * 1.3) * .07, i % 2 ? C.red : '#8bb04a', { seg: 8 });
    // Magnettafel-Wagen zwischen Leseecke und großem Tisch
    t.at(19.9, 0, -2.75, 0, t => { t.box('wood', 1.5, .8, .42, 0, 0, 0, C.walnut, { r: .02 }); M.ball(t, -.45, .8, 0); t.box('satin', .5, .06, .34, .3, .8, 0, C.red, { r: .02 }); M.papers(t, .3, .86, 0, 4); });
  }); licht(P.h1, L1 + 3.3, 17.6, -5.2, 5, .12); licht(P.h1, L1 + 3.3, 25, -5.2, 4, .12); licht(P.h1, L1 + 3.3, 22.8, 0, 2.4, .12); }

  // =============== Scouting & Video
  { const s = P.scout; s.box('carpet', BK - F1 - .3, .012, W - c - .2, (F1 + BK) / 2 + .1, L1, (c + W) / 2, '#4c515d', { fix: true }); s.at(0, L1, 0, 0, s => { s = versetzt(s, x => x > 19.4 ? x : x < 12.6 ? x + 6.7 : x < 16.6 ? x + 8.6 : x + 9.5);
    s.box('fabric', .06, CUT - .1, W - c - .3, BK - .16, .05, (c + W) / 2, '#23262c');
    s.as('video', s => s.at(BK - .2, 0, 5.25, -PI / 2, s => { s.box('satin', 4.3, 2.16, .06, 0, .28, 0, '#0c0d10'); s.panel(4.2, 2.05, B.wand9, 0, 1.36, .035, 0, { glow: 1, px: 400 }); }));
    s.at(BK - .4, 0, 5.25, -PI / 2, s => { s.box('wood', 4.4, .2, .3, 0, .02, 0, C.walnut); });
    // Kinosessel in drei Reihen, nach hinten ansteigend
    for (const [x, h] of [[21.8, .18], [20.1, .36]]) { s.box('carpet', 1.7, h, 4.7, x, 0, 5.4, '#2b2e36'); s.box('glowR', .02, .02, 4.7, x + .86, h - .08, 5.4, '#ff2a3c'); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) s.at(23.6 - r * 1.75, r * .18, 3.7 + i * 1.12, PI / 2, s => { s.box('fabric', .72, .2, .66, 0, .24, .05, '#a8182a', { r: .06 }); s.box('fabric', .7, .75, .17, 0, .4, -.3, '#b51c30', { r: .06, rx: -.16 }); for (const q of [-1, 1]) s.box('fabric', .14, .5, .72, q * .42, .06, 0, '#7d1220', { r: .04 }); if (i % 2) M.cup(s, .42, .56, .2); });
    // Regie-Pult
    s.at(10.5, 0, 5.6, PI / 2, s => { s.box('wood', 3.1, .06, .8, 0, .74, 0, '#5d3a24', { r: .015 }); s.box('satin', 3, .7, .06, 0, .04, .3, '#1b1d22'); for (const q of [-1, 1]) s.box('satin', .06, .74, .7, q * 1.5, 0, 0, '#1b1d22'); [-1, 0, 1].forEach((k, i) => { M.screen(s, .8, .46, B.pult(i), k * .95, 1.12, .12, PI + k * .22 * 1, { px: 460 }); s.cyl('metal', .025, .06, .12, k * .95, .8, .16, C.dark, { seg: 8 }); s.box('satin', .4, .018, .14, k * .95, .8, -.16, '#2a2d33', { r: .006 }); M.office(s, k * .95, -.75, 0, '#33363d'); }); M.cup(s, .5, .8, -.1, C.red); M.papers(s, -.5, .8, -.12, 3); });
    s.as('vereine', s => s.at(9.75, 0, c + .12, 0, s => { M.frame(s, 3.2, 1.55, B.karte, 0, 1.62, .04, 0, '#1b1d22', { px: 360, glow: .95 }); }));
    s.as('pool', s => s.at(9.75, 0, c + .34, 0, s => { s.box('wood', 3.2, .66, .4, 0, 0, 0, '#4a2f1f'); s.box('wood', 2.96, .5, .02, 0, .08, .195, '#2b1b12'); for (let i = 0; i < 30; i++) s.box('satin', .06, .36 + (i * 7 % 4) * .02, .1, -1.4 + i * .0965, .1, .2, [C.leather, '#6e3a20', C.red, '#a4683e'][i % 4]); }));
    s.as('sichtung', s => s.at(14.2, 0, c + .12, 0, s => M.frame(s, 3, 1.6, B.sichtung, 0, 1.5, .04, 0, C.walnut, { px: 380 })));
    s.as('testspiele', s => s.at(17.35, 0, c + .12, 0, s => M.frame(s, 1.8, 1.6, (g, w, h) => { g.fillStyle = '#17191e'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `900 ${h * .1}px Archivo, Arial`; g.fillText('OFFENE TERMINE', w * .06, h * .14, w * .88); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#262a32' : '#2f343e'; g.beginPath(); g.roundRect(w * .06, h * (.22 + i * .15), w * .88, h * .12, 10); g.fill(); g.fillStyle = '#fff'; g.font = `700 ${h * .06}px Archivo, Arial`; g.fillText(['Sa 16.1.', 'So 24.1.', 'Sa 30.1.', 'Sa 6.2.', 'So 14.2.'][i], w * .1, h * (.3 + i * .15)); g.fillStyle = i === 1 ? '#4be08a' : '#ffb347'; g.fillText(i === 1 ? 'Gegner da' : '???', w * .62, h * (.3 + i * .15)); } }, 0, 1.5, .04, 0, C.walnut, { px: 380, glow: .95 })));
    // Tisch für Analyse zu zweit, Akustik-Paneele, Pflanze
    for (let i = 0; i < 9; i++) P['1R'].at(0, L1, 0, 0, p => p.box('fabric', 1.3, 1.9, .06, F1 + 1.1 + i * 1.5, .35, W - .17, i % 3 === 1 ? '#7d1220' : '#3a3e47', { r: .02 }));
    M.plant(s, 8.05, 3, 1.05, 0, '#1b1d22'); M.plant(s, 18.5, 7.95, 1.2, 0, '#1b1d22'); s.at(17.4, 0, 7.6, PI, s => { s.box('wood', 1.2, .8, .4, 0, 0, 0, C.walnut, { r: .02 }); s.cyl('gloss', .1, .08, .24, -.3, .8, 0, C.red); for (let i = 0; i < 4; i++) M.bottle(s, .05 + i * .11, .8, 0); });
    s.cyl('satin', .17, .17, .24, 12, 2.95, 5.3, '#1b1d22', { rz: PI / 2 }); s.cyl('glowW', .08, .08, .02, 12.14, 3.06, 5.3, '#cfe0ff', { rz: PI / 2 });
  }); P.h1.at(0, L1, 0, 0, h => { for (const z of [2.6, 7.9]) h.box('glowW', 12.6, .02, .05, (F1 + BK) / 2, 3.25, z, '#ffb27a'); h.box('fabric', BK - F1 - .3, .03, 5.9, (F1 + BK) / 2, 3.27, 5.25, '#3a3d46'); }); }

  // =============== Rohbau 2. OG: Büro + zwei Dachterrassen + Gründächer
  const L2 = L[2];
  G2.box('oakfloor', BK - F2, .06, 2 * N, (F2 + BK) / 2, L2 - .06, 0, '#d6bfa6', { fix: true, uv: 1 }); G2.box('paint', BK - F2, .24, 2 * N, (F2 + BK) / 2, L2 - .3, 0, '#f7f2ea');
  for (const s of [-1, 1]) { G2.box('wood', BK - F2 + .14, .05, W - N + .14, (F2 + BK) / 2 + .07, L2 - .05, s * (N + W + .14) / 2, '#b98a5f', { uv: 1 }); for (let i = 0; i < 15; i++) G2.box('paint', BK - F2, .004, .012, (F2 + BK) / 2, L2 - .001, s * (N + .2 + i * .19), '#7a5636'); G2.box('paint', BK - F2 + .14, .25, W - N + .14, (F2 + BK) / 2 + .07, L2 - .3, s * (N + W + .14) / 2, '#f7f2ea');
    gelaender(G2, L2, F2, s * W, BK, s * W); gelaender(G2, L2, BK + .05, s * N, BK + .05, s * W); gelaender(G2, L2, F2, s * N, F2, s * W);
    // Terrassen-Lounge
    G2.at(24.6, L2, s * 7, s > 0 ? PI : 0, t => { M.sofa(t, 2, -.6, -.75, 0, '#c9bfae', [C.red, C.white]); t.box('wood', .9, .32, .5, -.6, 0, .25, C.oak, { r: .02 }); M.cup(t, -.5, .32, .25); M.armchair(t, 1.1, -.2, -1.1, '#c9bfae'); }); M.hedge(G2.at ? { box: (...a) => G2.at(0, L2, 0, 0, g => g.box(...a)), ball: (...a) => G2.at(0, L2, 0, 0, g => g.ball(...a)), at: (x, y, z, r, f) => G2.at(x, L2 + y, z, r, f) } : G2, 2.4, 22.6, s * 8, 0); G2.at(27.7, L2, s * 7.7, 0, g => M.plant(g, 0, 0, 1.25, 1, C.dark));
    G2.at(27, L2, s * 7.05, 0, g => { g.cyl('metal', .025, .025, 2.4, 0, 0, 0, C.dark, { seg: 7 }); g.cyl('fabric', .03, 1.15, .42, 0, 2.05, 0, s > 0 ? C.red : C.cream, { seg: 8 }); g.cyl('concrete', .24, .24, .08, 0, 0, 0, '#777'); });
  }
  // Glasoberlichter über den vorderen Teilen des 1. OG (kein Fußboden!)
  for (const s of [-1, 1]) { const z = s * (c + N) / 2; G2.box('glass', F2 - F1, .04, N - c, (F1 + F2) / 2, L2 - .1, z, '#cfe6ee'); for (let i = 0; i <= 4; i++) G2.box('paint', .1, .22, N - c, F1 + .05 + i * (F2 - F1 - .1) / 4, L2 - .3, z, '#f7f2ea'); for (const k of [c + .05, N - .05]) G2.box('paint', F2 - F1, .22, .1, (F1 + F2) / 2, L2 - .3, s * k, '#f7f2ea'); }
  const holzI = ['wood', '#c99b6a'];
  glas(P['2F'], L2, F2 + .06, -N, F2 + .06, N, CLR, 1.22, [[4.8, 6.2]]);
  wand(P['2L'], P.h2, L2, F2, -N, BK, -N, holz, holzI, [[.5, 3, .5, 2.45, 'g'], [3.6, 4.6, 0, 2.35, 'g']]);
  wand(P['2R'], P.h2, L2, BK, N, F2, N, holz, holzI, [[2.9, 3.8, 0, 2.35, 'g']]);
  wand(G2, P.h2, L2, BK, -N, BK, N, holz, holzI, [[2.4, 7.9, .02, 3.15, 'g']]);

  // =============== Büro
  { const b = P.buero; b.at(0, L2, 0, 0, b => { b = versetzt(b, x => x > 19.4 ? x : x >= 16.4 ? x + 9.5 : x + 8.9);
    b.as('kaderwand', b => b.at(17.3, 0, N - .13, PI, b => { M.frame(b, 2.9, 1.65, B.tiers, 0, 1.5, .04, 0, C.walnut, { px: 420 }); b.box('glowW', 2.8, .015, .04, 0, 2.42, .1, '#ffe2b8'); }));
    b.as('periode', b => b.at(13.65, 0, N - .13, PI, b => { M.screen(b, 1.9, 1.08, B.periode, 0, 1.6, .05, 0, { px: 460 }); })); b.at(13.65, 0, N - .4, PI, b => { b.box('wood', 2.3, .5, .42, 0, .12, 0, C.walnut, { r: .015 }); b.at(0, .62, 0, 0, b => M.plant(b, .9, 0, .45, 0)); b.box('satin', .5, .06, .2, -.6, .62, 0, C.dark); });
    b.as('saisonplan', b => b.at(BK - .13, 0, 4, -PI / 2, b => M.frame(b, 2.3, 1.2, B.saison, 0, 1.55, .04, 0, '#dfe2e5', { px: 480, rough: .3 })));
    b.as('team', b => b.at(BK - .13, 0, -4.3, -PI / 2, b => M.frame(b, 1.7, 1.15, B.trainer, 0, 1.55, .04, 0, C.walnut, { px: 420 })));
    // Schreibtisch mit Blick zur Tür
    b.at(17.1, 0, 1.6, -PI / 2, b => { b.box('wood', 2.3, .07, 1, 0, .72, 0, C.walnut, { r: .02 }); b.box('wood', .5, .7, .85, .8, .02, 0, '#6a3f26', { r: .015 }); b.box('wood', .07, .72, .85, -1.05, 0, 0, '#6a3f26'); b.box('wood', 2, .4, .03, 0, .3, .36, '#6a3f26'); M.laptop(b, .1, .79, -.1, PI); M.papers(b, -.45, .79, -.1, 7); M.cup(b, .5, .79, .2, C.red); M.office(b, 0, -.95, 0, C.leather); b.box('gloss', .07, .012, .15, -.2, .79, .22, '#111', { r: .005 }); b.cyl('metal', .09, .09, .02, -.95, .79, -.25, C.brass); b.cyl('metal', .01, .01, .4, -.95, .8, -.25, C.brass, { seg: 6 }); b.cyl('glowW', .07, .15, .16, -.95, 1.18, -.25, '#ffd9a0'); });
    b.as('notizen', b => b.at(16.95, .79, 1.02, -PI / 2 + .25, b => { b.box('satin', .22, .022, .3, 0, 0, 0, '#1d1f25', { r: .006 }); b.box('paint', .2, .01, .28, .004, .022, 0, '#f6f2e8'); for (let i = 0; i < 6; i++) b.box('paint', .15, .0012, .004, 0, .0325, -.1 + i * .035, '#8d9198'); b.box('satin', .02, .002, .31, -.07, .0325, 0, C.red); b.bar('satin', V(.13, .012, -.1), V(.15, .012, .06), .012, C.red, { round: true }); }));
    b.as('telefon', b => b.at(17.35, 0, 2.35, -PI / 2, b => { b.box('satin', .24, .07, .24, 0, .79, 0, C.red, { r: .025, rx: .08 }); b.box('satin', .28, .05, .07, 0, .87, -.03, C.red, { r: .02 }); b.cyl('metal', .055, .055, .015, .02, .858, .06, C.white, { seg: 16 }); b.cyl('satin', .06, .06, .09, .27, .79, 0, C.brass, { rx: 0, seg: 14 }); }));
    // Besprechungstisch mit Spielfeld-Modell
    b.box('carpet', 3.6, .02, 3, 14.6, 0, -.6 + .2, '#3b4048'); M.table(b, 2.5, 1.25, .76, 14.6, -.4, 0, '#8a5a36'); for (const x of [13.9, 15.3]) { M.chair(b, x, .55, PI, C.red); M.chair(b, x, -1.35, 0, C.red); }
    b.as('modell', b => { b.box('wood', 1.7, .06, 1.08, 14.6, .762, -.4, '#5d3820', { r: .015 }); b.panel(1.62, 1.0, (g, w, h) => { pitch(g, 0, 0, w, h, { m: w * .03 }); }, 14.6, .826, -.4, 0, { rx: -PI / 2, px: 500 }); [[.07, .5], [.24, .16], [.21, .38], [.21, .62], [.24, .84], [.4, .5], [.55, .3], [.55, .7], [.75, .16], [.82, .5], [.75, .84]].forEach(([x, y], i) => { const X = 14.6 - .81 + x * 1.62, Z = -.9 + y; b.cyl('gloss', .012, .028, .075, X, .83, Z, i ? C.red : '#ffd166', { seg: 10 }); b.ball('gloss', .02, X, .92, Z, i ? C.red : '#ffd166', { seg: 8 }); }); });
    M.pendant(b, 14.6, -.4, 2.1, 3.3, 1.8);
    // Sofa, Ordner-Sideboard, Ballregal, Pflanzen
    b.box('carpet', 2.4, .02, 1.9, 13.4, 0, -4.2, '#8d1424'); M.sofa(b, 2, 13.4, -4.95, 0, C.leather, [C.cream, C.red]); b.cyl('wood', .38, .38, .05, 13.4, .36, -3.75, C.walnut); b.cyl('metal', .03, .03, .36, 13.4, 0, -3.75, C.dark); M.cup(b, 13.3, .41, -3.7); M.papers(b, 13.55, .41, -3.8, 2);
    b.as('ziele', b => b.at(17.1, 0, -5.12, 0, b => { b.box('wood', 2.3, .72, .42, 0, 0, 0, C.walnut, { r: .015 }); for (let i = 0; i < 3; i++) b.box('wood', .7, .56, .02, -.75 + i * .75, .08, .215, '#8a5a36'); }));
    b.at(17.1, .72, -5.12, 0, b => { [['training', 'TRAINING', '#14918a'], ['spiel', 'SPIEL', '#c8102e'], ['platz', 'UMFELD', '#d99a1c'], ['entw', 'ENTWICKLUNG', '#2f7dd1'], ['ideen', 'IDEEN', '#7a62c9']].forEach(([k, n, col], i) => b.as('ziele:' + k, b => b.at(-.92 + i * .19, 0, 0, 0, b => { b.box('satin', .16, .36, .28, 0, 0, 0, col, { r: .008 }); b.panel(.09, .27, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); g.rotate(-PI / 2); g.fillStyle = col; g.font = `800 ${w * .55}px Archivo, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 0, 0, h * .92); }, 0, .19, .142, 0, { px: 900 }); })));
      b.as('ziele:alle', b => b.at(.55, 0, .02, .3, b => { b.cyl('metal', .17, .18, .05, 0, 0, 0, C.brass, { seg: 32 }); b.cyl('gloss', .15, .15, .006, 0, .05, 0, '#fbf7ee', { seg: 32 }); b.box('metal', .02, .008, .24, 0, .058, 0, C.red, { ry: .5 }); b.torus('metal', .165, .012, 0, .055, 0, C.brass, { seg: 32 }); b.cyl('metal', .015, .015, .015, 0, .06, 0, C.dark); })); });
    M.plant(b, 18.4, -2.6, 1.5, 0); M.plant(b, 12.55, 2.3, 1.2, 1); M.plant(b, 18.5, 2.35, .95, 0, C.dark); M.plant(b, 12.6, -2.3, 1.1, 0, C.red); M.floorlamp(b, 14.9, -4.9);
  }); licht(P.h2, L2 + 3.3, 24.5, 3, 5.6, .12); licht(P.h2, L2 + 3.3, 24.5, -3.6, 5.6, .12); }

  // =============== Dach: Hülle, Glas und Balken stehen in huelle.js
  { const d = P.dach; d.box('paint', BK - F2 + .3, LR - (L2 + CLR - .015), 2 * N + .3, (F2 + BK) / 2 + .1, L2 + CLR - .015, 0, '#f7f2ea');
    // Schriftzug hinten zum Stadion und an der Seite
    for (const [x, z, ry] of [[BK + .42, 0, PI / 2]]) d.panel(8, 1, B.schild('FC HENNEF 05', { c: '#ffffff', k: .8 }), x, LR + 1, z, ry, { alpha: true, glow: 1.2 }); for (let i = 0; i < 5; i++) d.box('metal', .04, .9, .04, BK + .3, LR + .3, -3.4 + i * 1.7, C.dark); }
  P['1R'].at(0, L1, W + .24, 0, p => p.panel(6.4, .95, B.schild('FC HENNEF 05', { c: '#ffffff' }), 21.4, 1.7, 0, 0, { alpha: true, glow: 1.1 }));
  P['1L'].at(0, L1, -W - .1, 0, p => p.panel(6.4, .95, B.schild('FC HENNEF 05', { c: '#ffffff' }), 21.4, 1.7, 0, PI, { alpha: true, glow: 1.1 }));

  // =============== Glasturm: Portal und Rundungen, der Rest in huelle.js
  {
    const bogen = (p, mat, r0, r1, a0, a1, y, h, col, q = 24) => { const sh = new THREE.Shape(); sh.absarc(0, 0, r1, PI + a0, PI + a1, false); sh.absarc(0, 0, r0, PI + a1, PI + a0, true); const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: q }); g.rotateX(-PI / 2); p.geo(mat, g, new THREE.Matrix4().makeTranslation(TX, y, 0), col, { fix: true }); };
    baueHuelle(P, H, bogen);
    P._bogen = bogen; }
  // Schiebetüren: gebogen wie der Turm, laufen beim Öffnen auf der Rundung zur Seite (Drehung um die Turmachse)
  mk('tuerA'); mk('tuerB'); for (const [n, s] of [['tuerA', -1], ['tuerB', 1]]) { const p = P[n], a0 = s < 0 ? -.226 : .004, a1 = s < 0 ? -.004 : .226, bg = P._bogen, TD = TR - .09; 
    const q = p.m[0]; p.m[0] = new THREE.Matrix4().makeTranslation(-TX, 0, 0); { const pos = [], nor = [], N1 = 12; for (let i = 0; i < N1; i++) { const u = a0 + (a1 - a0) * i / N1, v = a0 + (a1 - a0) * (i + 1) / N1, P1 = (t, y) => [TX - Math.cos(t) * TD, y, Math.sin(t) * TD], A = P1(u, .05), B1 = P1(v, .05), C1 = P1(v, 2.82), D = P1(u, 2.82); pos.push(...A, ...B1, ...C1, ...A, ...C1, ...D); for (const t of [u, v, v, u, v, u]) nor.push(-Math.cos(t), 0, Math.sin(t)); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); p.geo('glass', e, new THREE.Matrix4(), '#cfe6ee'); }
    bg(p, 'metal', TD - .03, TD + .03, a0, a1, .02, .06, C.dark, 14); bg(p, 'metal', TD - .03, TD + .03, a0, a1, 2.79, .06, C.dark, 14); for (const a of [a0 + .005, a1 - .005]) p.box('metal', .06, 2.8, .06, TX - Math.cos(a) * TD, .03, Math.sin(a) * TD, C.dark, { ry: a }); { const a = s * .03; p.box('metal', .1, .6, .035, TX - Math.cos(a) * (TD + .05), .8, Math.sin(a) * (TD + .05), C.brass, { ry: a }); } p.m[0] = q; p.g.position.x = TX; }
  delete P._bogen;
  return P;
}
