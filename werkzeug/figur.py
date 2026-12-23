"""Erzeugt vh/js/figur.js: die Figur für alle Menschen auf dem Gelände (1,78 m, Blick nach +z), in zwei Feinheiten.
Jedes Kleidungsstück ist ein eigener weicher Körper (Abstandsfunktion → Netz → vereinfacht).
Aufruf: python3 werkzeug/figur.py   (braucht numpy, scikit-image, fast-simplification)"""
import base64, json, numpy as np
from pathlib import Path
from skimage.measure import marching_cubes
import fast_simplification as fs

H = .0085
X, Y, Z = np.meshgrid(np.arange(-.42, .42, H), np.arange(-.02, 1.86, H), np.arange(-.34, .26, H), indexing='ij')
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def kap(a, b, r0, r1, sx=1, sz=1):   # Kapsel mit zwei Radien, in x/z gestaucht
    px, py, pz = X / sx, Y, Z / sz; ax, ay, az = a[0] / sx, a[1], a[2] / sz; d = np.array([b[0] / sx - ax, b[1] - ay, b[2] / sz - az])
    t = np.clip(((px - ax) * d[0] + (py - ay) * d[1] + (pz - az) * d[2]) / (d @ d), 0, 1); return (np.sqrt((px - ax - t * d[0]) ** 2 + (py - ay - t * d[1]) ** 2 + (pz - az - t * d[2]) ** 2) - (r0 + (r1 - r0) * t)) * min(sx, sz, 1)
def ell(c, r): r = np.array(r); q = np.sqrt(((X - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2); return (q - 1) * r.min()
def kasten(c, h, r): q = [np.abs(P - c[i]) - (h[i] - r) for i, P in enumerate((X, Y, Z))]; return np.sqrt(sum(np.maximum(k, 0) ** 2 for k in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
def falten(a, f=1): return a * (np.sin(Y * 74 * f + X * 31 + 2 * np.sin(Z * 22)) + .6 * np.sin(Y * 121 * f - X * 47 + Z * 38))
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

teile = {}
# 1 Jacke
rumpf = smin(kap((0, .9, 0), (0, 1.16, .002), .163, .138, 1.12, .82), kap((0, 1.16, .002), (0, 1.33, .004), .138, .148, 1.16, .78), .06)
rumpf = smin(rumpf, kap((-.128, 1.405, -.012), (.128, 1.405, -.012), .066, .066), .07)
arme = np.full_like(X, 9.)
for s in (-1, 1): arme = np.minimum(arme, smin(kap((s * .168, 1.4, -.008), (s * .243, 1.12, -.008), .069, .054), kap((s * .243, 1.12, -.008), (s * .268, .865, .022), .053, .043), .03))
arme = arme + falten(.0016) * (1 - ss(.0, .11, np.abs(Y - 1.12)) + .35)
k = .012 + .05 * ss(1.2, 1.36, Y); h = np.clip(.5 + .5 * (arme - rumpf) / k, 0, 1); jacke = arme * (1 - h) + rumpf * h - k * h * (1 - h)
jacke = jacke + falten(.0013, .8) * (1 - ss(.86, 1.06, Y)) - .006 * (1 - ss(.0, .022, np.abs(Y - .868)))      # Falten am Bund, Saum
jacke = smax(jacke, .845 - Y, .012); jacke = np.minimum(jacke, smin(kap((0, 1.452, -.012), (0, 1.492, -.006), .075, .07, 1, .98), jacke, .012))
teile[1] = jacke; DR, DA = rumpf, arme
# 2 Hose
hose = kap((-.035, .89, 0), (.035, .89, 0), .108, .108, 1.04, .88)
bein = np.full_like(X, 9.)
for s in (-1, 1): bein = np.minimum(bein, smin(kap((s * .078, .86, 0), (s * .096, .5, .012), .084, .066), kap((s * .096, .5, .012), (s * .098, .085, -.012), .064, .057), .03))
bein = bein + falten(.0018, .9) * (1 - ss(.02, .13, np.abs(Y - .5)) * ss(.04, .16, np.abs(Y - .1)) + .15); hose = smin(hose, bein, .03); hose = smax(smax(hose, Y - .94, .01), .055 - Y, .008); teile[2] = hose
# 4 Schuhe, 9 Sohle
schuh, sohle = np.full_like(X, 9.), np.full_like(X, 9.)
for s in (-1, 1):
    schuh = np.minimum(schuh, smin(smin(kap((s * .098, .062, -.045), (s * .104, .046, .115), .042, .034, 1, 1), kap((s * .098, .07, -.03), (s * .098, .115, -.018), .044, .045), .03), ell((s * .101, .05, .03), (.046, .042, .11)), .02))
    sohle = np.minimum(sohle, smin(kap((s * .098, .014, -.045), (s * .104, .014, .11), .045, .043), kap((s * .1, .014, .03), (s * .1, .014, .05), .046, .046), .02))
teile[4] = smax(schuh, .022 - Y, .004); teile[9] = smax(smax(sohle, Y - .03, .004), -Y + .002, .004)
# 0 Haut: Kopf, Hals, Hände
kopf = smin(ell((0, 1.665, -.008), (.076, .1, .094)), ell((0, 1.605, .018), (.054, .062, .062)), .035); kopf = smin(kopf, kap((0, 1.672, .082), (0, 1.64, .1), .009, .0125), .014)
for s in (-1, 1): kopf = smin(kopf, ell((s * .077, 1.65, -.01), (.01, .029, .017)), .008); kopf = -smin(-kopf, ell((s * .032, 1.668, .094), (.017, .011, .016)), .012)
kopf = smin(kopf, kap((-.03, 1.69, .078), (.03, 1.69, .078), .009, .009), .014); haut = smin(kopf, kap((0, 1.46, -.014), (0, 1.57, -.01), .053, .05), .025)
hand = np.full_like(X, 9.)
for s in (-1, 1): hand = np.minimum(hand, smin(smin(ell((s * .272, .815, .028), (.019, .048, .037)), kap((s * .272, .785, .032), (s * .262, .725, .046), .026, .017, .62, 1), .014), kap((s * .268, .825, .055), (s * .258, .775, .076), .012, .0095), .01))
teile[0] = np.minimum(haut, hand)
# 3 Haare kurz, 6 Zopf, 7 Mütze, 8 Rucksack, 10 Schal
strich = .0022 * np.sin(X * 210 + 3 * np.sin(Y * 60)) + .0016 * np.sin(Z * 170 + Y * 90)
schale = ell((0, 1.678, -.018), (.086, .102, .1)) + strich
teile[3] = smax(schale, (Y - 1.716) * -.72 + (Z - .034) * .69, .014); teile[3] = smax(teile[3], 1.585 - Y, .01)
teile[6] = smin(kap((0, 1.705, -.105), (0, 1.6, -.142), .028, .036), kap((0, 1.6, -.142), (0, 1.44, -.125), .035, .012), .03) + strich
kappe = smax(ell((0, 1.685, -.013), (.102, .106, .115)), 1.7 - Y, .006); schirm = smax(np.abs(Y - 1.707 + (Z - .08) * .22 + X * X * 1.6) - .005, np.sqrt((X / .078) ** 2 + ((Z - .07) / .098) ** 2) * .08 - .08, .004); teile[7] = np.minimum(kappe, smax(schirm, .06 - Z, .004))
rs = smin(kasten((0, 1.205, -.185), (.13, .205, .072), .05), kasten((0, 1.12, -.262), (.095, .09, .022), .018), .012)
for s in (-1, 1): rs = np.minimum(rs, smin(kap((s * .088, 1.44, -.1), (s * .096, 1.475, .0), .014, .014, 1.4, 1), smin(kap((s * .096, 1.475, .0), (s * .1, 1.37, .102), .013, .013, 1.4, 1), kap((s * .1, 1.37, .102), (s * .118, 1.14, .1), .012, .01, 1.4, 1), .02), .02))
teile[8] = rs
ring = np.sqrt((np.sqrt((X / 1.05) ** 2 + (Z + .008) ** 2) - .072) ** 2 + ((Y - 1.487 + Z * .12) * .8) ** 2) - .031
teile[10] = smin(ring, smin(kap((.03, 1.46, .092), (.05, 1.32, .124), .03, .034, 1.15, .42), kap((.05, 1.32, .124), (.056, 1.1, .118), .034, .036, 1.15, .4), .02), .02)

rauminhalt = lambda v, f: abs(np.einsum('ij,ij->i', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])).sum()) / 6
def einfach(v, f, ziel, genau=.04):   # so stark vereinfachen wie möglich, ohne dass die Form einbricht (Rauminhalt und Umriss bleiben)
    v0, best = rauminhalt(v, f), None
    for z in (ziel, ziel * 1.3, ziel * 1.7, ziel * 2.3, ziel * 3, ziel * 5, ziel * 9):
        for a in (1, 2, 3, 4, 5, 6):
            w, g = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=int(z), agg=a)
            if len(g) < 4 or len(g) > z * 1.15: continue
            k = np.sort(np.concatenate([g[:, [0, 1]], g[:, [1, 2]], g[:, [2, 0]]]), 1); offen = (np.unique(k, axis=0, return_counts=True)[1] != 2).mean()
            fehler = abs(rauminhalt(w, g) / v0 - 1) + np.abs(np.ptp(w, 0) / np.ptp(v, 0) - 1).max() + offen * 4
            if best is None or fehler < best[0]: best = (fehler, w, g)
        if best and best[0] < genau: break
    if best is None: best = (9, *fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=ziel, agg=4))
    print('  leicht:', len(best[2]), 'Dreiecke, Abweichung', round(float(best[0]), 3)); return best[1], best[2]
def netz(d, ziel, viele=False):
    v, f, _, _ = marching_cubes(np.pad(d, 1, constant_values=1).astype(np.float32), 0); v = (v - 1) * H + [X[0, 0, 0], Y[0, 0, 0], Z[0, 0, 0]]
    v2, f2 = einfach(v, f, ziel, .17) if viele else fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=ziel, agg=4)
    if np.einsum('ij,ij->i', v2[f2[:, 0]], np.cross(v2[f2[:, 1]], v2[f2[:, 2]])).sum() < 0: f2 = f2[:, ::-1]   # außen ist vorne
    return v2, f2
def normalen(v, f):
    n = np.zeros_like(v); q = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], q)
    l = np.linalg.norm(n, axis=1, keepdims=True); n = np.where(l < 1e-9, [0, 1, 0], n); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def probe(d, v): i = np.clip(np.round((v - [X[0, 0, 0], Y[0, 0, 0], Z[0, 0, 0]]) / H).astype(int), 0, np.array(d.shape) - 1); return d[i[:, 0], i[:, 1], i[:, 2]]
FEIN = {1: 1150, 2: 720, 4: 280, 9: 100, 0: 1050, 3: 420, 6: 130, 7: 240, 8: 380, 10: 260}; GROB = {1: 230, 2: 170, 4: 60, 9: 24, 0: 190, 3: 80, 6: 30, 7: 50, 8: 60, 10: 50}; FERN = {1: 84, 2: 72, 4: 20, 9: 10, 0: 60, 3: 26, 6: 12, 7: 18, 8: 22, 10: 18}
def paket(ziele):
    P, N, K, I, o = [], [], [], [], 0
    for k, d in teile.items():
        v, f = netz(d, ziele[k], ziele is FERN); n = normalen(v, f); s = np.sign(v[:, 0]); art = np.zeros(len(v)); w = np.zeros(len(v))
        if k == 1: w = ss(-.012, .02, probe(DR, v) - probe(DA, v)) * ss(.12, .19, np.abs(v[:, 0])); art = np.where(w > .004, 2 * s, 0)
        if k == 2: w = (1 - ss(.78, .93, v[:, 1])) * ss(0, .03, np.abs(v[:, 0])); art = np.where(w > .004, s, 0)
        if k in (4, 9): w[:] = 1; art = s
        if k == 0: a = v[:, 1] < 1.2; w[a] = 1; art = np.where(a, 2 * s, 0)
        P.append(v); N.append(n); K.append(np.stack([np.full(len(v), k), art, np.round(w * 127), np.zeros(len(v))], 1)); I.append(f + o); o += len(v)
    P, N, K, I = map(np.concatenate, (P, N, K, I)); assert o < 65536
    b = np.concatenate([np.round(P * 16000).astype('<i2').tobytes() and np.frombuffer(np.round(P * 16000).astype('<i2').tobytes(), 'u1'), np.frombuffer(np.round(N * 127).astype('i1').tobytes(), 'u1'), np.frombuffer(K.astype('i1').tobytes(), 'u1')])
    pad = (2 - len(b) % 2) % 2; b = np.concatenate([b, np.zeros(pad, 'u1'), np.frombuffer(I.astype('<u2').tobytes(), 'u1')]); print(o, 'Punkte', len(I), 'Dreiecke', len(b) // 1024, 'KB'); return dict(n=o, i=int(I.size), d=base64.b64encode(b.tobytes()).decode())
aus = {'fein': paket(FEIN), 'grob': paket(GROB), 'fern': paket(FERN)}   # fern: ab 40 m Abstand

# ---------- Autos: x = nach vorn, Räder auf y = 0. Fenster, Fugen, Lampen und Felgen malt der Shader in leben.js nach der Lage auf der Karosserie
def poly(P, x, y):   # Abstand zu einem Vieleck
    P = np.array(P, float); d = np.full_like(x, 1e9); s = np.ones_like(x); n = len(P)
    for i in range(n):
        a, b = P[i], P[i - 1]; e = b - a; wx, wy = x - a[0], y - a[1]; h = np.clip((wx * e[0] + wy * e[1]) / (e @ e), 0, 1); d = np.minimum(d, (wx - e[0] * h) ** 2 + (wy - e[1] * h) ** 2)
        c1, c2, c3 = y >= a[1], y < b[1], e[0] * wy > e[1] * wx; s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)
WAGEN = [   # Länge, halbe Breite, Radstand vorn/hinten, Unterbau, Kabine
    dict(l=2.06, w=.875, r=(1.27, -1.26), u=[(-1.98, .3), (-2.04, .7), (-1.9, .97), (.95, .98), (1.72, .84), (2.02, .64), (2.0, .3)], k=[(-1.93, .9), (-1.6, 1.4), (-1.35, 1.46), (.02, 1.47), (.28, 1.42), (1.12, .92)]),
    dict(l=2.34, w=.9, r=(1.45, -1.42), u=[(-2.26, .32), (-2.31, .76), (-2.2, .99), (1.05, 1.0), (1.95, .87), (2.29, .66), (2.26, .32)], k=[(-2.24, .92), (-2.02, 1.4), (-1.8, 1.47), (0, 1.5), (.26, 1.45), (1.24, .94)]),
    dict(l=2.46, w=.97, r=(1.5, -1.5), u=[(-2.4, .34), (-2.44, .9), (-2.4, 1.2), (1.5, 1.2), (2.2, 1.0), (2.42, .74), (2.4, .34)], k=[(-2.42, 1.1), (-2.36, 1.88), (-2.2, 1.97), (.75, 1.98), (1.0, 1.92), (1.86, 1.12)])]
def wagen(c, ziel):
    h = .032 if ziel > 1000 else .06; x, y, z = np.meshgrid(np.arange(-c['l'] - .1, c['l'] + .1, h), np.arange(.1, 2.1, h), np.arange(-1.1, 1.1, h), indexing='ij'); az = np.abs(z); hoch = c['u'][2][1]
    ende = np.clip((np.abs(x) - c['l'] + .62) / .62, 0, 1); w = c['w'] - .2 * ende ** 2.4 - .1 * np.clip(.5 - y, 0, 1) + .018 * np.exp(-((y - hoch + .16) / .07) ** 2) - .012 * np.exp(-((y - .52) / .05) ** 2)
    unten = smax(poly(c['u'], x, y) - .05, az - w, .13); wk = c['w'] - .075 - .3 * np.clip(y - hoch, 0, 1) - .1 * np.clip((x - .1) / 1.2, 0, 1) ** 2; oben = smax(poly(c['k'], x, y) - .035, az - wk, .1); d = smin(unten, oben, .045)
    for xr in c['r']: rr = np.hypot(x - xr, y - .335); d = smax(d, -smax(rr - .4, .55 - az, .03), .025)
    v, f, _, _ = marching_cubes(np.pad(d, 1, constant_values=1).astype(np.float32), 0); v = (v - 1) * h + [x[0, 0, 0], y[0, 0, 0], z[0, 0, 0]]; v, f = einfach(v, f, ziel) if ziel < 1000 else fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=ziel, agg=4)
    if np.einsum('ij,ij->i', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])).sum() < 0: f = f[:, ::-1]
    n = normalen(v, f); b = np.concatenate([np.frombuffer(np.round(v * 12000).astype('<i2').tobytes(), 'u1'), np.frombuffer(np.round(n * 127).astype('i1').tobytes(), 'u1')]); b = np.concatenate([b, np.zeros(len(b) % 2, 'u1'), np.frombuffer(f.astype('<u2').tobytes(), 'u1')]); print('Auto', len(v), 'Punkte', len(f), 'Dreiecke')
    return dict(n=len(v), i=int(f.size), d=base64.b64encode(b.tobytes()).decode(), r=c['r'], w=c['w'], l=c['l'], h=hoch)
autos = [{**wagen(c, 1500), 'fern': wagen(c, 420)} for c in WAGEN]
Path(__file__).parent.parent.joinpath('vh/js/figur.js').write_text('// Erzeugt von werkzeug/figur.py – nicht von Hand ändern\nexport const FIGUR = ' + json.dumps(aus) + ';\nexport const WAGEN = ' + json.dumps(autos) + ';\n')
