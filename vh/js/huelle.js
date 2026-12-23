// Gebäudehülle (Entwurf vom 23.12.2026): weiße Bänder mit Lichtkante, Glas ringsum, Altholz-Lamellen in einer Welle um den Turm.
// Umrisse kommen aus form.js. Maße und Bauteile (P) wie in haus.js.
import { V, THREE } from './kit.js';
import { FORM } from './form.js';
const PI = Math.PI, WEISS = '#f3efe8', WARM = '#ffdcb0';
const flaeche = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
// Umriss um d nach außen schieben (kleine Werte)
export function schieben(p, d) { const s = Math.sign(flaeche(p)), n = p.length; return p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], l1 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, l2 = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1; let x = (q[1] - a[1]) / l1 + (b[1] - q[1]) / l2, z = -(q[0] - a[0]) / l1 - (b[0] - q[0]) / l2; const l = Math.hypot(x, z) || 1; x *= s / l; z *= s / l; return [q[0] + x * d, q[1] + z * d, x, z]; }); }
export const kreisP = (x, z, r, n = 96) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * PI) * r, z + Math.sin(i / n * 2 * PI) * r]);
const geo = (pos, nor) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; };
const EINS = new THREE.Matrix4();
// Platte mit runder Kante: y = Unterkante
export function platte(p, mat, um, loch, y, h, col = WEISS, r = .06) {
  const innen = schieben(um, -r), rand = schieben(um, 0); p.slab(mat, innen, loch ? [loch] : null, y + h, h, col);
  const prof = []; for (let i = 0; i <= 4; i++) { const a = -PI / 2 + i * PI / 8; prof.push([-r + Math.cos(a) * r, r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); } for (let i = 0; i <= 4; i++) { const a = i * PI / 8; prof.push([-r + Math.cos(a) * r, h - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  const pos = [], nor = [], n = rand.length, um2 = flaeche(um) > 0; const pt = (q, k) => [q[0] + q[2] * k[0], y + k[1], q[1] + q[3] * k[0]], no = (q, k) => [q[2] * k[2], k[3], q[3] * k[2]];
  for (let i = 0; i < n; i++) for (let j = 0; j < prof.length - 1; j++) { const a = rand[i], b = rand[(i + 1) % n], k = prof[j], l = prof[j + 1], f = um2 ? [[a, k], [a, l], [b, l], [a, k], [b, l], [b, k]] : [[a, k], [b, l], [a, l], [a, k], [b, k], [b, l]]; for (const [q, w] of f) { pos.push(...pt(q, w)); nor.push(...no(q, w)); } }
  p.geo(mat, geo(pos, nor), EINS, col, { fix: true });
}
const lichtkante = (p, um, y, b = .04) => p.slab('glowW', um, [schieben(um, -b).map(q => [q[0], q[1]])], y, .014, WARM);
// Glasfront entlang eines offenen Linienzugs; teil(x, z) sagt, zu welchem Bauteil ein Stück gehört
function front(teil, weg, y0, y1, o = {}) {
  const G = new Map(); let lauf = o.pf || 1.45;
  for (let i = 0; i < weg.length - 1; i++) { const a = weg[i], b = weg[i + 1], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]), p = teil(mx, mz); if (!p) continue;
    const u = o.tuer && mx < -8 && Math.abs(mz) < o.tuer ? o.sturz : y0; let g = G.get(p); if (!g) G.set(p, g = [[], []]); const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, s = nx * (mx - 6) + nz * mz > 0 ? 1 : -1;
    const q = s > 0 ? [[a, u], [b, u], [b, y1], [a, u], [b, y1], [a, y1]] : [[a, u], [b, y1], [b, u], [a, u], [a, y1], [b, y1]]; for (const [w, y] of q) { g[0].push(w[0], y, w[1]); g[1].push(nx * s, 0, nz * s); }
    for (const y of u === y0 ? [y0, y1 - .05] : [y1 - .05]) p.box('metal', l + .01, .05, .07, mx, y, mz, '#1b1c20', { ry });
    lauf += l; if (lauf >= (o.pf || 1.45)) { lauf = 0; if (u === y0) p.box('metal', .045, y1 - y0, .11, a[0], y0, a[1], '#1b1c20', { ry }); } }
  for (const [p, g] of G) p.geo('glassT', geo(g[0], g[1]), EINS, '#e6f2f4', { fix: true });
}
export function baueHuelle(P, H, bogen) {
  const { TX, TR, TH, L, LR, F2, N, W, B: BK } = H, L1 = L[1], L2 = L[2], t = P.turm, bd = .36;
  // Bänder, von unten gesehen mit warmer Lichtkante
  platte(P.rohbau1, 'satin', FORM.A8, FORM.L0, L1 - bd - .004, bd); lichtkante(P.rohbau1, FORM.A62, L1 - bd - .004);
  platte(P.rohbau2, 'satin', FORM.A8, FORM.L2, L2 - bd - .004, bd); lichtkante(P.rohbau2, FORM.A62, L2 - bd - .004);
  platte(P.dach, 'satin', FORM.U95, FORM.LD, LR - .02, .34); lichtkante(P.dach, FORM.U78, LR - .021);
  P.rohbau0.slab('satin', FORM.A35, null, -.002, .2, '#26272b');
  // Glas: Erdgeschoss, 1. OG, Obergaden
  const vorn = x => x < -1.0, eg = (x, z) => vorn(x) ? t : z < 0 ? P['0L'] : P['0R'], og = x => vorn(x) ? t : P.rohbau1, ob = x => x < -1.9 ? t : P.dach;
  front(eg, FORM.wA, 0, L1 - bd, { tuer: 1.32, sturz: 2.95 }); front(og, FORM.wA, L1, L2 - bd); front(ob, FORM.wU, L2, LR - .02);
  // Turmkopf über dem Hausdach
  { const n = 96, pos = [], nor = [], y0 = LR + .32; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, A = [TX + Math.cos(a) * TR, Math.sin(a) * TR], C = [TX + Math.cos(b) * TR, Math.sin(b) * TR]; for (const [w, y, q] of [[A, y0, a], [C, TH, b], [C, y0, b], [A, y0, a], [A, TH, a], [C, TH, b]]) { pos.push(w[0], y, w[1]); nor.push(Math.cos(q), 0, Math.sin(q)); } } t.geo('glassT', geo(pos, nor), EINS, '#e6f2f4', { fix: true }); }
  platte(t, 'satin', kreisP(TX, 0, TR + .85), kreisP(TX, 0, 3, 64), TH, .3); lichtkante(t, kreisP(TX, 0, TR + .68), TH - .001); t.cyl('glass', 3, 3, .03, TX, TH + .16, 0, '#e6f2f4', { seg: 64 }); for (let i = 0; i < 4; i++) t.box('satin', 6.1, .13, .09, TX, TH + .02, 0, WEISS, { ry: i * PI / 4 });
  // Lamellen: Tiefe läuft als Welle um den Turm
  const nf = 84, tief = (a, z) => .1 + .34 * Math.pow(.5 + .5 * Math.sin(2 * a + z * .42 - 1), 1.35), HOLZ = ['#c9ad92', '#b59a82', '#d3bba2', '#a88d76', '#bfa48a'];
  for (let i = 0; i < nf; i++) { const a = 2 * PI * i / nf, ca = Math.cos(a), sa = Math.sin(a), vor = TX + ca * TR < -1.0, y0 = vor ? (Math.abs(a - PI) < .33 ? L1 - .3 : .02) : LR + .32, n = Math.max(5, Math.round((TH - y0) / .62)), pos = [], nor = [], d = .019;
    const P4 = j => { const y = y0 + (TH - y0) * j / n, r1 = TR + .05, r2 = r1 + tief(-a, y); return [[r1, -d], [r2, -d], [r2, d], [r1, d]].map(([r, s]) => [TX + ca * r - sa * s, y, sa * r + ca * s]); }, NN = [[sa, 0, -ca], [ca, 0, sa], [-sa, 0, ca]];
    for (let j = 0; j < n; j++) { const u = P4(j), o = P4(j + 1); for (let k = 0; k < 3; k++) { for (const q of [u[k], o[k + 1], u[k + 1], u[k], o[k], o[k + 1]]) { pos.push(...q); nor.push(...NN[k]); } } }
    t.geo('wood', geo(pos, nor), EINS, HOLZ[i * 7 % 5], { long: 1 }); }
  // Drei Lichtringe im Turm
  for (const [r, y, dx] of [[3.3, 11.9, 0], [2.35, 10.3, .25], [1.45, 8.8, -.2]]) { t.torus('glowW', r, .045, TX + dx, y, 0, '#ffe6c4', { seg: 120, ts: 8 }); t.torus('metal', r + .05, .03, TX + dx, y + .06, 0, '#a07a50', { seg: 120 }); for (let k = 0; k < 3; k++) { const a = k * 2.094 + .4, c = Math.cos(a), s = Math.sin(a), q = Math.min(r, 2.7); t.bar('metal', V(TX + dx + c * r, y, s * r), V(TX + dx + c * q, TH + .1, s * q), .008, '#1b1c20'); } }
  // Eingang: rotes Portal, Vordach mit Lichtkante, alles folgt der Rundung
  const TA = .245; for (const s of [-1, 1]) t.box('gloss', .46, 2.95, .14, TX - Math.cos(TA) * (TR + .04), 0, s * Math.sin(TA) * (TR + .04), '#c8102e', { ry: s * TA, r: .015 }); bogen(t, 'gloss', TR - .2, TR + .28, -TA - .012, TA + .012, 2.93, .16, '#c8102e'); bogen(t, 'satin', TR + .1, TR + 2.5, -.36, .36, 3.1, .12, WEISS, 40); bogen(t, 'glowW', TR + 2.3, TR + 2.36, -.32, .32, 3.088, .014, WARM, 40);
  t.box('metal', .1, .8, .1, TX - 4.7, TH + .28, 0, '#a07a50');
  // Dach über dem Mittelschiff: Altholz-Balken und Glas
  const d = P.dach; for (let i = 0; i < 13; i++) d.box('wood', .14, .42, 2 * N - .5, .9 + i * 1.55, LR - .4, 0, '#c7ac92'); d.box('glass', F2 - .4, .03, 2 * N - .9, F2 / 2, LR + .1, 0, '#e6f2f4'); d.box('satin', BK - F2 + .6, .06, 2 * N + .3, (F2 + BK) / 2, LR + .3, 0, WEISS);
  for (const s of [-1, 1]) { P.rohbau2.box('satin', F2 + .5, .42, .24, F2 / 2 - .1, L2 - .42, s * (N - .02), WEISS); P.rohbau2.box('glowW', F2 - 1.2, .014, .05, F2 / 2 + .3, L2 - .435, s * (N - .16), WARM); P.rohbau2.box('glowW', 12.8, .014, .05, 7.2, L2 - bd - .02, s * (N + .5), WARM); }
}
