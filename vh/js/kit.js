// Baukasten: Materialien, Texturen und Bauteile. Alle Maße in Metern, y = Unterkante.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STRUKTUR, WOLKEN } from './struktur.js';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------- gemeinsame Shader-Werte: Fokus auf einen Raum (alles andere wird dunkel) und Auflösen ganzer Bauteile
export const FOCUS = { uBmin: { value: V(-1e4, -1e4, -1e4) }, uBmax: { value: V(1e4, 1e4, 1e4) }, uDim: { value: 0 }, uSnow: { value: 0 } };
// Raumlicht (js/raumlicht.js): uRE = gemessenes Licht des Raums, uRm = wie stark, uRa/uRb = Raumkasten, uRp = Messpunkt, uAuf = erste Messung, uRi = Stärke, uHe = Rest-Himmelslicht drinnen
const RAUMF = 'vec3 rf(vec3 c) { return mix(vec3(dot(c, vec3(.3, .55, .15))), c, .52); }';
export const RL = { uRE: { value: null }, uRm: { value: 0 }, uRa: { value: V() }, uRb: { value: V() }, uRp: { value: V() }, uAuf: { value: 0 }, uRi: { value: 1 }, uHe: { value: .16 } };
const ENVCH = THREE.ShaderChunk.envmap_physical_pars_fragment
  .replace('return PI * envMapColor.rgb * envMapIntensity;', `vec3 e_ = envMapColor.rgb * hausK(); if (rIn * uRm > .001) e_ = mix(e_, rf(textureCubeUV(uRE, worldNormal, 1.0).rgb) * uRi, rIn * uRm); return PI * e_ * envMapIntensity;`)
  .replace('return envMapColor.rgb * envMapIntensity;', `vec3 e_ = envMapColor.rgb * hausK(); if (rIn * uRm > .001) { vec3 s_ = (mix(uRa, uRb, step(0., reflectVec)) - vWp) / (abs(reflectVec) + 1e-4) * sign(reflectVec); float t_ = max(0., min(min(abs(s_.x), abs(s_.y)), abs(s_.z)));
      vec3 b_ = mix(vWp + reflectVec * t_ - uRp, reflectVec * 8., roughness * roughness); e_ = mix(e_, mix(rf(textureCubeUV(uRE, normalize(b_), roughness).rgb), textureCubeUV(uRE, normalize(b_), roughness).rgb, .4) * uRi, rIn * uRm); } return e_ * envMapIntensity;`);
const LICHTCH = THREE.ShaderChunk.lights_fragment_begin.replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal ) * hemiK();').replace(/defined\( RE_Direct \)/g, 'defined( RE_Direct ) && ! defined( USE_LIGHTMAP )');   // mit Lichtkarte rechnet keine Lampe mehr live
const LICHTW = LICHTCH.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
  #ifndef USE_LIGHTMAP
    if (uWt.w > .01) directLight.color *= 1. - uWt.w * (1. - hIn) * smoothstep(.4, .68, texture2D(uWo, vWp.xz * uWt.z + uWt.xy).r);
  #endif`);
const NEBEL = `#ifdef USE_FOG
    float ff_ = smoothstep(fogNear, fogFar, vFogDepth); ff_ *= ff_ * (1.6 - .6 * ff_) ; vec3 fc_ = fogColor;
    if (uNeb > .01) { float nb_ = uNeb * (1. - hIn) * (1. - exp(-max(vFogDepth - 14., 0.) * .0105)) * exp(-max(vWp.y - .6, 0.) * .15); fc_ = mix(fogColor, uNebC, clamp(nb_ * 1.4, 0., 1.)); ff_ = max(ff_, nb_); }
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fc_, ff_);
  #endif`;
if (LICHTW === LICHTCH) console.error('Wolkenschatten: Shader-Stelle nicht gefunden');
if (ENVCH.split('hausK').length !== 3 || !LICHTCH.includes('hemiK')) console.error('Raumlicht: Shader-Stelle nicht gefunden');
// Wetter: uWo = Wolkenkarte, uWt = Versatz x/z, Größe, Stärke · uNeb = Bodennebel am Morgen, uNebC = seine Farbe
export const WETTER = { uWo: { value: WOLKEN }, uWt: { value: new THREE.Vector4(0, 0, 1 / 420, 0) }, uNeb: { value: 0 }, uNebC: { value: new THREE.Color('#dfe6ea') } };
// Spiegelbild des Foyers für den polierten Terrazzo (gezeichnet in app.js): uSF = Bild, uSN = Blickmatrix, uSB = Stärke
export const SPIEGEL = { uSF: { value: null }, uSN: { value: new THREE.Matrix4() }, uSB: { value: 0 } };
export function patch(mat, fade, opt = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, FOCUS, RL, WETTER, { uFade: fade }); if (opt.glanz) Object.assign(sh.uniforms, SPIEGEL);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying float vUp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp_ = vec4(transformed, 1.); vec3 wn_ = normal;
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix * wp_; wn_ = mat3(instanceMatrix) * wn_;
        #endif
        vWp = (modelMatrix * wp_).xyz; vUp = normalize(mat3(modelMatrix) * wn_).y;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp; varying float vUp; uniform vec3 uBmin, uBmax; uniform float uDim, uFade, uSnow; uniform sampler2D uRE; uniform float uRm, uAuf, uRi, uHe; uniform vec3 uRa, uRb, uRp; uniform sampler2D uWo; uniform vec4 uWt; uniform float uNeb; uniform vec3 uNebC; float rIn = 0., hIn = 0.; ${opt.glanz ? 'uniform sampler2D uSF; uniform mat4 uSN; uniform float uSB;' : ''} ${RAUMF}
        float imKasten(vec3 a, vec3 b, float r) { vec3 d = max(a - vWp, vWp - b); return 1. - smoothstep(r * .5, r, max(max(d.x, d.y), d.z)); }
        float hausK() { return 1. - max(rIn * uAuf * .8, hIn * (1. - rIn) * .6 * uRm); } float hemiK() { return 1. - max(rIn * max(uAuf * .8, uRm * (1. - uHe)), hIn * (1. - rIn) * .6 * uRm); }`)
      .replace('#include <envmap_physical_pars_fragment>', ENVCH).replace('#include <lights_fragment_begin>', LICHTW).replace('#include <fog_fragment>', NEBEL).replace('#include <lights_fragment_maps>', KARTENCH).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n#ifdef USE_LIGHTMAP\n reflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular *= .35;\n#endif`)
      .replace('void main() {', `void main() {
        if (uFade > .001) { float h_ = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453); if (h_ < uFade) discard; }
        rIn = imKasten(uRa, uRb, .3); hIn = imKasten(vec3(-9.4, -.3, -8.5), vec3(28.6, 10.8, 8.5), .2);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${opt.snow ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.89,.94), uSnow * smoothstep(.35,.8,vUp) * ' + opt.snow.toFixed(2) + ');' : ''}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        ${opt.glanz ? `if (uSB > .01 && vUp > .9 && vWp.x < 14.3) { vec4 q_ = uSN * vec4(vWp, 1.); vec2 p_ = q_.xy / q_.w; float en_ = length(vWp - cameraPosition), k_ = .0016 + .02 / (1. + en_); vec3 s_ = (textureLod(uSF, p_, 1.6).rgb * 2. + textureLod(uSF, p_ + vec2(k_, k_ * 1.6), 2.).rgb + textureLod(uSF, p_ + vec2(-k_, k_ * 1.4), 2.).rgb + textureLod(uSF, p_ + vec2(k_ * .8, -k_), 2.).rgb + textureLod(uSF, p_ - vec2(k_, k_), 2.).rgb) / 6.; float f_ = .05 + .6 * pow(1. - max(dot(normalize(cameraPosition - vWp), vec3(0., 1., 0.)), 0.), 3.2); gl_FragColor.rgb = mix(gl_FragColor.rgb, min(s_, vec3(4.)), f_ * uSB); }` : ''}
        { vec3 d_ = max(uBmin - vWp, vWp - uBmax); float o_ = smoothstep(0., .35, max(max(d_.x, d_.y), d_.z)) * uDim;
          float l_ = dot(gl_FragColor.rgb, vec3(.3, .59, .11)); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(l_) * vec3(.9,.95,1.08), gl_FragColor.rgb, .45) * .2, o_); }`);
  };
  mat.customProgramCacheKey = () => 'vh' + (opt.snow || 0) + (opt.glanz || '');
  return mat;
}

// ---------- Lichtkarten (js/licht.js): fertig gerechnetes Licht ersetzt alles weiche Licht. Gespeichert als Wurzel, darum hier quadriert
const KARTENCH = THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += lightMapIrradiance;', `irradiance = lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity;
    #if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_BUMPMAP )
      irradiance *= clamp(1. + dot(normal - nonPerturbedNormal, (viewMatrix * vec4(-.36, .82, .44, 0.)).xyz) * 1.15, .3, 1.9);   // Relief: das gerechnete Licht kennt nur glatte Flächen, hier kommt die Struktur dazu
    #endif`).replace('iblIrradiance += getIBLIrradiance( geometryNormal );', `
  #ifndef USE_LIGHTMAP
    iblIrradiance += getIBLIrradiance( geometryNormal );
  #endif
  `);
if (!KARTENCH.includes('lightMapTexel.rgb * lightMapTexel.rgb') || !KARTENCH.includes('ifndef USE_LIGHTMAP')) console.error('Lichtkarten: Shader-Stelle nicht gefunden');
// ---------- Texturen aus Blender (vh/tex), erzeugt mit werkzeug/licht/textur.py
const WARTE = []; export const TEXDA = () => Promise.all(WARTE);
function bildTex(name, srgb = true) { const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; WARTE.push(new Promise(ok => { const i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; ok(); }; i.onerror = () => { console.error('Textur fehlt: ' + name); ok(); }; i.src = (window.VH_PFAD || '') + 'tex/' + name; })); return t; }
// ---------- Texturen (im Code gezeichnet)
const R = rng(77);
function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
const grain = (g, x, y, w, h, base, n = 26) => { // Holzmaserung entlang x
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = base; g.fillRect(x, y, w, h);
  for (let i = 0; i < n; i++) { const yy = y + R() * h, a = R() * 5, k = 1 + R() * 2; g.strokeStyle = R() < .6 ? `rgba(60,30,8,${.04 + R() * .1})` : `rgba(255,235,205,${.04 + R() * .08})`; g.lineWidth = .6 + R() * 2.2;
    g.beginPath(); for (let s = 0; s <= 12; s++) { const px = x + w * s / 12; g[s ? 'lineTo' : 'moveTo'](px, yy + Math.sin(s / 12 * 6.283 * k + a) * h * .06); } g.stroke(); }
  g.restore(); };
const noise = (g, w, h, n, a, dark = '0,0,0', light = '255,255,255', s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .5 ? dark : light},${R() * a})`; const q = .5 + R() * s; g.fillRect(R() * w, R() * h, q, q); } };
const T = {
  wood: bildTex('altholz.webp'), woodH: bildTex('altholz_h.webp', false), terrazzo: bildTex('terrazzo.webp'),
  concrete: tex(canvas(512, 512, (g, w, h) => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * h, r = 40 + R() * 90, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},.06)`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } noise(g, w, h, 9000, .1); })),
  rubber: tex(canvas(512, 512, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = ['#ddd', '#c33', '#777', '#555'][R() * 4 | 0]; g.globalAlpha = .4; g.fillRect(R() * w, R() * h, 2.5, 2.5); } g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); })),
  brick: tex(canvas(1024, 512, (g, w, h) => { g.fillStyle = '#b9ada0'; g.fillRect(0, 0, w, h); const bh = 32, bw = 128; for (let r = 0; r < h / bh; r++) for (let c = -1; c < w / bw + 1; c++) { const l = .82 + R() * .36; g.fillStyle = `rgb(${156 * l | 0},${70 * l | 0},${56 * l | 0})`; g.fillRect(c * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 5, bh - 5); } noise(g, w, h, 22000, .14); })),
  grass: tex(canvas(512, 512, (g, w, h) => { g.fillStyle = '#c9d6b0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { g.fillStyle = R() < .5 ? `rgba(40,70,10,${R() * .22})` : `rgba(240,255,190,${R() * .2})`; g.fillRect(R() * w, R() * h, 1.4, 2 + R() * 4); } })),
  asphalt: tex(canvas(256, 256, (g, w, h) => { g.fillStyle = '#ccc'; g.fillRect(0, 0, w, h); noise(g, w, h, 14000, .28); })),
  paving: tex(canvas(512, 512, (g, w, h) => { g.fillStyle = '#9c9488'; g.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { const l = 214 + R() * 30 | 0; g.fillStyle = `rgb(${l},${l - 6},${l - 16})`; g.fillRect(c * 128 + (r % 2) * 64 + 1.5, r * 64 + 1.5, 125, 61); } noise(g, w, h, 9000, .08); })),
  ziegel: tex(canvas(512, 512, (g, w, h) => { g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, w, h); const n = 16, z = 12; for (let r = 0; r < z; r++) for (let c = -1; c <= n; c++) { const x = c * w / n + (r % 2) * w / n / 2, y = r * h / z, l = 205 + R() * 50 | 0, q = g.createLinearGradient(x, 0, x + w / n, 0); q.addColorStop(0, `rgb(${l * .72 | 0},${l * .72 | 0},${l * .72 | 0})`); q.addColorStop(.5, `rgb(${l},${l},${l})`); q.addColorStop(1, `rgb(${l * .66 | 0},${l * .66 | 0},${l * .66 | 0})`); g.fillStyle = q; g.fillRect(x + .5, y, w / n - 1, h / z - 5); } })),
  plaster: STRUKTUR.putz.map, carpet: STRUKTUR.teppich.map, fabric: STRUKTUR.stoff.map, leder: STRUKTUR.leder.map, beton: STRUKTUR.beton.map, schlaemme: STRUKTUR.schlaemme.map,
};
// Material-Rezepte: [Farbe, Textur, Kacheln je Meter, roughness, metalness, extra]
const NOR = { plaster: [STRUKTUR.putz.nor, .55], carpet: [STRUKTUR.teppich.nor, .8], fabric: [STRUKTUR.stoff.nor, .75], leder: [STRUKTUR.leder.nor, .6], beton: [STRUKTUR.beton.nor, .8], schlaemme: [STRUKTUR.schlaemme.nor, .9] };
const MAT = {
  paint: ['#ffffff', 'plaster', .5, .9, 0], beton: ['#ffffff', 'beton', .25, .72, 0], schlaemme: ['#ffffff', 'schlaemme', .5, .82, 0], satin: ['#ffffff', null, 1, .45, 0], leder: ['#ffffff', 'leder', 3.3, .46, 0], gloss: ['#ffffff', null, 1, .18, 0], metal: ['#ffffff', null, 1, .35, .85], spiegel: ['#ffffff', null, 1, .04, 1],
  oakfloor: [.9, 'wood', .4, .42, 0], wood: ['#ffffff', 'wood', .4, .58, 0], terrazzo: ['#ffffff', 'terrazzo', .3333, .14, 0, { glanz: 1 }], concrete: ['#ffffff', 'concrete', .35, .85, 0],
  carpet: ['#ffffff', 'carpet', 2.5, 1, 0], fabric: ['#ffffff', 'fabric', 4.2, .95, 0], rubber: ['#ffffff', 'rubber', 1, .62, 0], brick: ['#ffffff', 'brick', .5, .92, 0, { snow: .0 }],
  grass: ['#ffffff', 'grass', .12, 1, 0, { snow: .92 }], turf: ['#ffffff', 'grass', .5, 1, 0], asphalt: ['#f3e8d8', 'asphalt', .3, .95, 0, { snow: .55 }], paving: ['#ffffff', 'paving', .4, .85, 0, { snow: .5 }],
  ziegel: ['#ffffff', 'ziegel', .26, .8, 0, { snow: .95 }], leaf: ['#ffffff', 'grass', .5, .95, 0, { snow: .75 }], roof: ['#ffffff', 'concrete', .3, .9, 0, { snow: .95 }], out: ['#ffffff', 'plaster', 1, .85, 0, { snow: .9 }],
};
const FADE0 = { value: 0 };
export function makeMat(name, fade = FADE0) {
  if (name.startsWith('glow')) { const m = patch(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }), fade), alt = m.onBeforeCompile;
    // Lichtkanten aus der Ferne: nie dünner als ein Bildpunkt und dafür matter, sonst flimmern sie als Punktreihe
    if (name === 'glowW') { m.onBeforeCompile = s => { alt(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFe;').replace('#include <project_vertex>', `vFe = distance((modelMatrix * vec4(transformed, 1.)).xyz, cameraPosition); transformed += normal * clamp(vFe * .0009 - .022, 0., .09);\n#include <project_vertex>`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFe;').replace('#include <opaque_fragment>', 'outgoingLight *= mix(1., .3, smoothstep(24., 95., vFe));\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'glowW'; }
    return m; }
  if (name.startsWith('glass')) { const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: name === 'glassD' ? .34 : name === 'glassT' ? .2 : .13, roughness: .04, metalness: .1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: name === 'glassT' ? 2.6 : 1.5 }), fade); return m; }
  const [c, t, s, r, me, o] = MAT[name];
  const m = new THREE.MeshStandardMaterial({ color: typeof c === 'number' ? 0xffffff : c, vertexColors: true, roughness: r, metalness: me }); if (typeof c === 'number') m.color.setScalar(c); if (t) { m.map = T[t]; const bu = { wood: 1.4, brick: 5, paving: 3, concrete: .8, asphalt: 1, rubber: 1, ziegel: 5 }[t]; if (bu) { m.bumpMap = T[t + 'H'] || T[t]; m.bumpScale = bu; } if (NOR[t]) { m.normalMap = NOR[t][0]; m.normalScale.setScalar(NOR[t][1]); } }
  m.userData.opt = o || {}; return patch(m, fade, o);
}
const uvS = n => (MAT[n] && MAT[n][2]) || 1;

// ---------- Bauteil: sammelt Geometrie je Material und backt sie zu wenigen Meshes
export const HOTS = {};
const HELL = new THREE.Color('#ffffff'), _c = new THREE.Color(), _v = V(), _n = V(), _nm = new THREE.Matrix3();
const boxCache = new Map(), rnd = rng(4242);
export class Part {
  constructor(scene, name) { this.name = name; this.g = new THREE.Group(); this.g.name = name; scene.add(this.g); this.b = new Map(); this.m = [new THREE.Matrix4()]; this.fade = { value: 0 }; this.mats = {}; this.hot = null; this.y = 0; }
  at(x, y, z, ry, fn) { this.m.push(this.m[this.m.length - 1].clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationY(ry || 0))); fn(this); this.m.pop(); return this; }
  as(hot, fn) { const o = this.hot; this.hot = hot; fn(this); this.hot = o; return this; }
  geo(mat, geo, M, col = '#ffffff', o = {}) {
    const key = mat + '|' + (this.hot || ''); let B = this.b.get(key); if (!B) this.b.set(key, B = { p: [], n: [], u: [], c: [], mat, hot: this.hot });
    const W = this.m[this.m.length - 1].clone().multiply(M), P = geo.attributes.position, N = geo.attributes.normal, I = geo.index; _nm.getNormalMatrix(W); _c.set(col); if (mat === 'wood' || mat === 'oakfloor') _c.lerp(HELL, .45); if (mat === 'fabric') _c.multiplyScalar(.86);   // Altholz-Textur ist selbst dunkel, die Farbe tönt nur noch
    const s = (o.uv || 1) * uvS(mat), ou = o.fix || o.welt ? 0 : rnd() * 4, ov = o.fix || o.welt ? 0 : rnd() * 4, cnt = I ? I.count : P.count, la = o.long ?? 0;
    for (let i = 0; i < cnt; i++) { const k = I ? I.getX(i) : i; _v.fromBufferAttribute(P, k); _n.fromBufferAttribute(N, k); if (o.welt) { _v.applyMatrix4(W); _n.applyMatrix3(_nm); } const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
      // Maserung läuft immer entlang der längsten Seite (la: 0=x, 1=y, 2=z)
      let a, b; if (ax >= ay && ax >= az) [a, b] = la === 1 ? [_v.y, _v.z] : [_v.z, _v.y]; else if (ay >= az) [a, b] = la === 2 ? [_v.z, _v.x] : [_v.x, _v.z]; else [a, b] = la === 1 ? [_v.y, _v.x] : [_v.x, _v.y];
      B.u.push(a * s + ou, b * s + ov); if (!o.welt) { _v.applyMatrix4(W); _n.applyMatrix3(_nm); } _n.normalize(); B.p.push(_v.x, _v.y, _v.z); B.n.push(_n.x, _n.y, _n.z); B.c.push(_c.r, _c.g, _c.b); }
    return this;
  }
  // Blatt: gewölbt, mit Mittelrippe, zur Spitze hin hängend. Stiel bei 0, Spitze Richtung +z (l = Länge, b = Breite, n = Feinheit, hang = Biegung)
  blatt(l, b, M, col, n = 5, hang = .22) { const P = [], N = [], I = [], pr = t => Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), .8), mi = t => [0, -l * hang * t * t, l * t * (1 - hang * .25 * t)], zeile = s => { const o = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, w = i === n ? 0 : i ? b / 2 * pr(t) : b * .03, [, y, z] = mi(t), st = -2 * hang * t; for (const u of [-1, 0, 1]) { P.push(u * w, y + Math.abs(u) * w * .34, z); const q = V(-u * .5, 1, -st).normalize().multiplyScalar(s); N.push(q.x, q.y, q.z); } } for (let i = 0; i < n; i++) for (const k of [0, 1]) { const a = o + i * 3 + k, c = a + 3; s > 0 ? I.push(a, c, a + 1, a + 1, c, c + 1) : I.push(a, a + 1, c, a + 1, c + 1, c); } }; zeile(1); zeile(-1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return this.geo('leaf', g, M, col); }
  // Schlauch durch Punkte: Nähte, Keder, Kabel
  schnur(mat, pts, r, col, o = {}) { const k = new THREE.CatmullRomCurve3(pts, !!o.zu, 'centripetal'); return this.geo(mat, new THREE.TubeGeometry(k, o.n || pts.length * 3, r, o.seg || 5, !!o.zu), new THREE.Matrix4(), col); }
  // Quader. r = Rundung der Kanten
  box(mat, w, h, d, x, y, z, col, o = {}) {
    const r = o.r ?? 0, key = `${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r}`; let g = boxCache.get(key);
    if (!g) { const rr = Math.min(r, w / 2.05, h / 2.05, d / 2.05); g = rr > .002 ? new RoundedBoxGeometry(w, h, d, rr > .035 ? 3 : 1, rr) : new THREE.BoxGeometry(w, h, d); if (boxCache.size < 900) boxCache.set(key, g); }
    const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')).setPosition(x, y + h / 2, z);
    return this.geo(mat, g, M, col, { long: w >= h && w >= d ? 0 : h >= d ? 1 : 2, ...o });
  }
  cyl(mat, rt, rb, h, x, y, z, col, o = {}) { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')).setPosition(x, y + h / 2, z); return this.geo(mat, new THREE.CylinderGeometry(rt, rb, h, o.seg || 20, 1, !!o.open, o.a0 || 0, o.al || Math.PI * 2), M, col, { long: 1, ...o }); }
  ball(mat, r, x, y, z, col, o = {}) { const M = new THREE.Matrix4().makeScale(o.sx || 1, o.sy || 1, o.sz || 1).setPosition(x, y, z); return this.geo(mat, new THREE.SphereGeometry(r, o.seg || 14, (o.seg || 14) * .7 | 0), M, col, o); }
  torus(mat, R0, r, x, y, z, col, o = {}) { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx ?? Math.PI / 2, o.ry || 0, o.rz || 0, 'YXZ')).setPosition(x, y, z); return this.geo(mat, new THREE.TorusGeometry(R0, r, o.ts || 6, o.seg || 40, o.arc || Math.PI * 2), M, col, o); }
  // Strebe zwischen zwei Punkten
  bar(mat, a, b, t, col, o = {}) { const d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); const M = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, V(1, 1, 1)); return this.geo(mat, o.round ? new THREE.CylinderGeometry(t / 2, t / 2, L, 8) : new THREE.BoxGeometry(t, L, o.t2 || t), M, col, { long: 1 }); }
  // Fläche aus Umriss (Blick von oben, x/z), mit Dicke nach unten
  slab(mat, pts, holes, y, t, col, o = {}) { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))); (holes || []).forEach(h => sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], -p[1]))))); const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 48 }); g.rotateX(-Math.PI / 2); return this.geo(mat, g, new THREE.Matrix4().makeTranslation(0, y - t, 0), col, { fix: true, ...o }); }
  // Tafel / Bildschirm / Bild: eigene gezeichnete Textur
  panel(w, h, draw, x, y, z, ry, o = {}) {
    const px = o.px || 220, c = canvas(Math.min(2048, w * px | 0), Math.min(1400, h * px | 0), (g, W, H) => draw(g, W, H)); const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const m = patch(o.glow ? new THREE.MeshBasicMaterial({ map: t, transparent: !!o.alpha }) : new THREE.MeshStandardMaterial({ map: t, roughness: o.rough ?? .55, transparent: !!o.alpha, alphaTest: o.alpha ? .02 : 0 }), this.fade);
    if (o.glow) m.color.setScalar(o.glow); if (o.two) m.side = THREE.DoubleSide;
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.receiveShadow = true; me.applyMatrix4(this.m[this.m.length - 1].clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, ry || 0, 0, 'YXZ')).setPosition(x, y, z)));
    me.userData.canvas = c; me.userData.draw = draw; me.userData.tex = t; if (this.hot) { me.userData.hot = this.hot; (HOTS[this.hot] ||= { meshes: [] }).meshes.push(me); } this.g.add(me); return me;
  }
  bake() {
    for (const B of this.b.values()) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
      const m = this.mats[B.mat] ||= makeMat(B.mat, this.fade), me = new THREE.Mesh(g, m), tr = B.mat.startsWith('gl') && B.mat !== 'gloss';
      me.castShadow = !tr; me.receiveShadow = !B.mat.startsWith('glow'); if (B.mat.startsWith('glass')) me.renderOrder = 3; me.userData.mat = B.mat;
      if (B.hot) { me.userData.hot = B.hot; (HOTS[B.hot] ||= { meshes: [] }).meshes.push(me); }
      this.g.add(me);
    }
    this.b.clear(); return this;
  }
  setFade(f) { this.fade.value = f; this.g.visible = f < .995; }
}
export { canvas, tex, T };
