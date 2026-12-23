// Der Ort südlich vom Gelände (frei erfunden): Straßen, Häuser mit Gärten, Kirche mit Platz.
import { V, THREE, rng } from './kit.js';
import { C } from './moebel.js';
const PI = Math.PI, R = rng(808);
export const HS = -98;                              // Hauptstraße (x), läuft nach Norden zum Kreisel
export const QUER = [128, 192, 256, 320], NS = [28, 142];     // Querstraßen (z) und zwei Nebenstraßen (x)
const X0 = -250, X1 = 236;
export function baueOrt(g, frei) {
  const haeuser = [], gaerten = [], autos = [], str = '#7f8186', Z1 = QUER[QUER.length - 1];
  const flach = (mat, w, d, x, z, y, col) => g.box(mat, w, .05, d, x, y - .05, z, col, { fix: true });
  // Straßen mit Gehweg, Bordstein und Mittelstreifen
  flach('paving', 11.4, 420, HS, 224, -.03, '#d9d3c8'); flach('asphalt', 7, 420, HS, 224, .012, str); for (let i = 0; i < 68; i++) flach('paint', .14, 2.6, HS, 18 + i * 6, .02, '#f2efe8'); for (const s of [-1, 1]) g.box('concrete', .16, .1, 420, HS + s * 3.6, -.03, 224, '#c9c4ba');
  QUER.forEach((z, q) => { const a = q === 0 ? -190 : X0, b = q === 0 ? 62 : X1; flach('paving', b - a, 8.6, (a + b) / 2, z, -.034, '#d9d3c8'); flach('asphalt', b - a, 5.4, (a + b) / 2, z, .008, str); });
  NS.forEach(x => { flach('paving', 8.6, Z1 - QUER[1], x, (Z1 + QUER[1]) / 2, -.036, '#d9d3c8'); flach('asphalt', 5.4, Z1 - QUER[1], x, (Z1 + QUER[1]) / 2, .006, str); });
  const quad = (p, mat, w, h, x, y, z, ry, col) => p.geo(mat, new THREE.PlaneGeometry(w, h), new THREE.Matrix4().makeRotationY(ry).setPosition(x, y + h / 2, z), col, { fix: true });
  const WAND = ['#f4eee2', '#ede3d2', '#f1e9da', '#e6e6e0', '#ecd9bb', '#dfd2be', '#f6f3ec', '#d9c3a6'], DACH = ['#9a4f3b', '#84432f', '#6a5a55', '#a35a42', '#54585e', '#7a3d30'];
  const fenster = (p, w, h, x, y, z, ry) => { const n = [Math.sin(ry), Math.cos(ry)]; quad(p, 'paint', w + .24, h + .24, x + n[0] * .02, y - .12, z + n[1] * .02, ry, '#fbf9f4'); { const an = R() < .36; quad(p, an ? 'glowF' : 'gloss', w, h, x + n[0] * .05, y, z + n[1] * .05, ry, an ? '#ffc46e' : R() < .5 ? '#9fb0bd' : '#7f919f'); }; quad(p, 'paint', .06, h, x + n[0] * .06, y, z + n[1] * .06, ry, '#fbf9f4'); };
  function haus(x, z, ry, w, d, st) { const wand = WAND[R() * WAND.length | 0], dach = DACH[R() * DACH.length | 0], h = .5 + st * 2.75, f = d * (.34 + R() * .12);
    g.at(x, 0, z, ry, p => { p.box('concrete', w + .1, .5, d + .1, 0, -.05, 0, '#a9a297'); p.box('out', w, h, d, 0, 0, 0, wand);
      const gi = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, f)]), eg = new THREE.ExtrudeGeometry(gi, { depth: w, bevelEnabled: false }); eg.translate(0, 0, -w / 2); p.geo('out', eg, new THREE.Matrix4().makeRotationY(PI / 2).setPosition(0, h, 0), wand);
      const L = Math.hypot(d / 2, f) + .55, a = Math.atan2(f, d / 2); for (const s of [-1, 1]) { p.box('ziegel', w + .9, .16, L, 0, h + f / 2 - .13, s * (d / 4 + .2), dach, { rx: s * a, fix: true, long: 0 }); p.box('metal', w + .9, .09, .13, 0, h - .22 - .2 * f / d, s * (d / 2 + .44), '#8b8f92'); }
      p.box('ziegel', w + .95, .12, .3, 0, h + f - .02, 0, dach); p.box('brick', .62, 1.5, .62, w * (R() < .5 ? .24 : -.24), h + f * .62, d * .1, '#d8c6b8');
      for (let e = 0; e < st; e++) { const n = Math.floor(w / 2.5); for (let i = 0; i < n; i++) for (const s of [0, 1]) { const X = -w / 2 + w / n * (i + .5); if (e === 0 && s === 0 && i === (n / 2 | 0)) { quad(p, 'wood', 1.1, 2.15, X, .3, d / 2 + .04, 0, ['#7a4a2c', '#8c2a2a', '#41535f', '#e9e4da'][R() * 4 | 0]); p.box('concrete', 1.7, .3, 1, X, -.02, d / 2 + .5, '#b9b2a6'); p.box('satin', 1.8, .1, 1.1, X, 2.7, d / 2 + .5, '#7b7f85'); continue; } fenster(p, s && e === 0 && i % 2 ? 1.9 : 1.15, s && e === 0 && i % 2 ? 2.1 : 1.3, X, s && e === 0 && i % 2 ? .4 : 1.35 + e * 2.75, (s ? -1 : 1) * d / 2, s ? PI : 0); } }
      for (const s of [-1, 1]) for (let e = 0; e < st; e++) for (const k of [-1, 1]) if (R() < .7) fenster(p, .95, 1.2, s * w / 2, 1.4 + e * 2.75, k * d * .24, s * PI / 2); for (const s of [-1, 1]) fenster(p, .9, 1.1, s * w / 2, h + .5, 0, s * PI / 2);
      if (R() < .45) for (const k of w > 10 ? [-1, 1] : [0]) { const s = 1, y = h + f * .24; p.box('out', 1.7, 1.5, 1.9, k * w * .24, y, s * d * .24, wand); fenster(p, 1.05, .95, k * w * .24, y + .35, s * (d * .24 + .95), 0); p.box('ziegel', 2.1, .12, 2.3, k * w * .24, y + 1.5, s * d * .24, dach, { rx: .12 }); }
      else if (R() < .5) for (let i = 0; i < 4; i++) p.box('gloss', 1.5, .05, 2.4, -w * .28 + i * 1.62, h + f * .5 - .02, d / 4 + .12, '#1a2436', { rx: a, r: 0 });
      if (R() < .5) { const s = R() < .5 ? -1 : 1; p.box('out', 3.2, 2.6, 5.6, s * (w / 2 + 1.9), 0, -.6, wand); p.box('roof', 3.5, .16, 5.9, s * (w / 2 + 1.9), 2.6, -.6, '#8f8b84'); quad(p, 'satin', 2.5, 2.1, s * (w / 2 + 1.9), .02, 2.23, 0, '#cfd2d2'); p.box('paving', 3, .05, 5, s * (w / 2 + 1.9), -.06, 4.6, '#cdc6b9', { fix: true }); if (R() < .6) { const c = Math.cos(ry), q = Math.sin(ry), X = s * (w / 2 + 1.9), Z = 5; autos.push([x + X * c + Z * q, z - X * q + Z * c, ry, R()]); } }
      // Vorgarten: Hecke, Weg, Terrasse hinten
      p.box('paving', 1.4, .05, 4.4, -w / 2 + w / Math.floor(w / 2.5) * (Math.floor(w / 5) + .5), -.055, d / 2 + 2.6, '#d3ccbf', { fix: true }); p.box('paving', 4, .05, 3, 0, -.055, -d / 2 - 1.5, '#cbbfae', { fix: true }); });
    const c = Math.cos(ry), s = Math.sin(ry), W = (X, Z) => [x + X * c + Z * s, z - X * s + Z * c]; gaerten.push([...W(0, 0), W, w, d]); haeuser.push([x, z]); }
  const platz = [150, 225];
  for (const z of QUER) for (const s of [-1, 1]) for (let x = X0 + 10; x < X1 - 8; x += 17 + R() * 5) { const w = 8.6 + R() * 4, d = 8 + R() * 1.8, zz = z + s * (13.4 + R() * 2.4), X = x + R() * 2; if (Math.abs(X - HS) < 19 || (z >= QUER[1] - 1 && NS.some(n => Math.abs(X - n) < 15 && !(z === QUER[1] && s < 0) && !(z === Z1 && s > 0)))) continue; if (z === QUER[0] && (X < -188 || X > 58)) continue; if (Math.hypot(X - platz[0], zz - platz[1]) < 34 || R() < .07 || !frei(X, zz, 9)) continue; haus(X, zz, s > 0 ? PI : 0, w, d, R() < .62 ? 2 : R() < .6 ? 1 : 3); }
  for (const s of [-1, 1]) for (let z = 88; z < 410; z += 19 + R() * 4) { if (QUER.some(q => Math.abs(q - z) < 24)) continue; haus(HS + s * 15, z, -s * PI / 2, 9 + R() * 3, 8.6, 2); }
  // Kirche mit Vorplatz
  g.at(platz[0], 0, platz[1], .1, p => { p.cyl('paving', 24, 24, .06, -4, -.09, 0, '#ddd5c6', { seg: 40, fix: true }); p.box('out', 24, 9, 10.4, 5, 0, 0, '#ede5d6'); const s = new THREE.Shape([new THREE.Vector2(-5.2, 0), new THREE.Vector2(5.2, 0), new THREE.Vector2(0, 6.4)]), q = new THREE.ExtrudeGeometry(s, { depth: 24, bevelEnabled: false }); q.translate(0, 0, -12); p.geo('out', q, new THREE.Matrix4().makeRotationY(PI / 2).setPosition(5, 9, 0), '#ede5d6'); for (const k of [-1, 1]) p.box('ziegel', 25, .2, 8.9, 5, 12, k * 2.8, '#50565c', { rx: k * .888 });
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { quad(p, 'glowF', 1.1, 4.2, -3.6 + i * 4.3, 2.6, k * 5.24, k > 0 ? 0 : PI, '#7d8794'); p.box('concrete', .7, 7.6, .9, -5.7 + i * 4.3, 0, k * 5.4, '#d6ccba'); } p.box('out', 6.4, 21, 6.4, -9, 0, 0, '#ede5d6'); for (const y of [7, 14, 20.6]) p.box('concrete', 6.8, .3, 6.8, -9, y, 0, '#cfc5b2'); for (const [X, Z, a] of [[-12.24, 0, -PI / 2], [-9, 3.24, 0], [-9, -3.24, PI]]) { quad(p, 'gloss', 1.5, 3, X, 16, Z, a, '#3a3f46'); } p.cyl('ziegel', .05, 5, 15, -9, 21, 0, '#4a5f66', { seg: 4, ry: PI / 4 }); p.box('metal', .16, 2.4, .16, -9, 36, 0, C.brass); p.box('metal', 1.2, .16, .16, -9, 37.4, 0, C.brass); p.cyl('gloss', 1.2, 1.2, .1, -12.3, 11, 0, '#f5f1ea', { rz: PI / 2 }); quad(p, 'wood', 1.9, 3.1, -12.26, 0, 0, -PI / 2, '#5e3a22'); });
  haeuser.push([platz[0], platz[1]], [platz[0] + 12, platz[1]], [platz[0] - 9, platz[1]]);
  // Autos am Straßenrand
  for (const z of QUER) for (let x = X0 + 14; x < X1 - 10; x += 9 + R() * 22) { if (Math.abs(x - HS) < 14 || NS.some(n => Math.abs(x - n) < 10) || (z === QUER[0] && (x < -186 || x > 56))) continue; autos.push([x, z + (R() < .5 ? 1.75 : -1.75), PI / 2, R()]); }
  // Laternen
  const lat = (x, z, ry) => g.at(x, 0, z, ry, p => { p.cyl('metal', .05, .09, 6, 0, 0, 0, '#6d7378', { seg: 6 }); p.bar('metal', V(0, 6, 0), V(0, 6.25, 1.2), .07, '#6d7378'); p.box('satin', .24, .1, .6, 0, 6.2, 1.4, '#565b60'); p.box('glowF', .18, .03, .5, 0, 6.17, 1.4, '#ffdca6'); });
  for (let z = 40; z < 420; z += 30) lat(HS + 4.6, z, -PI / 2); for (const z of QUER) for (let x = X0 + 20; x < X1; x += 38) if (Math.abs(x - HS) > 12 && !(z === QUER[0] && (x < -188 || x > 60))) lat(x, z + 3.5, PI);
  return { haeuser, gaerten, autos }; }
