// Raumlicht: jeder Raum misst sein eigenes Licht (Lichtsonde). Das Ergebnis ersetzt im Raum das Himmelslicht:
// Farben strahlen auf Wände ab, Ecken werden dunkler, glatte Flächen spiegeln Fenster und Möbel an der richtigen Stelle.
import { THREE, V, FOCUS, RL } from './kit.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export function raumLicht({ renderer, scene, pmrem, H, RAUM, P, teile, crest, weg }) {
  const G = 256, rt = new THREE.WebGLCubeRenderTarget(G, { type: THREE.HalfFloatType }), kam = new THREE.CubeCamera(.12, 2600, rt); kam.coordinateSystem = renderer.coordinateSystem; kam.updateCoordinateSystem(); scene.add(kam);
  const fertig = new Map(); let job = null, aktiv = null, ziel = 0;
  const kasten = r => { const R = RAUM[r], b = R.box, y = H.L[R.f]; if (r === 'foyer') return [V(-9.7, 0, -8.6), V(14.2, 11.2, 8.6), V(-2.4, 2.1, 0)];
    const a = V(b[0][0], y, b[0][2]), c = V(b[1][0], y + 3.25, Math.max(b[1][2], R.box2 ? R.box2[1][2] : -99)); return [a, c, V((b[0][0] + b[1][0]) / 2, y + 1.6, (b[0][2] + b[1][2]) / 2)]; };
  const setze = r => { const k = kasten(r); RL.uRa.value.copy(k[0]); RL.uRb.value.copy(k[1]); RL.uRp.value.copy(k[2]); };
  const key = (r, t, g) => r + t + (g ? 'g' : 'o');
  // eine Würfelseite aufnehmen, dabei das Haus kurz vollständig zeigen
  function seite(i) { const alt = teile.map(n => [P[n].fade.value, P[n].g.visible, P[n].g.position.y]), dim = FOCUS.uDim.value, cw = crest.visible; if (job.g) teile.forEach(n => { if (P[n].immerWeg) return; P[n].fade.value = 0; P[n].g.visible = true; P[n].g.position.y = 0; }); FOCUS.uDim.value = 0; crest.visible = false; weg.forEach(o => { o.userData.warDa = o.visible; o.visible = false; });
    const m = [RL.uRm.value, RL.uRE.value, RL.uRa.value.clone(), RL.uRb.value.clone(), RL.uRp.value.clone()]; setze(job.r); RL.uRm.value = job.runde ? 1 : 0; RL.uRE.value = job.tex; RL.uAuf.value = job.runde ? 0 : 1;
    kam.position.copy(RL.uRp.value); kam.updateMatrixWorld(true); const z = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(rt, i); renderer.render(scene, kam.children[i]); renderer.setRenderTarget(z); renderer.autoClear = auto;
    RL.uRm.value = m[0]; RL.uRE.value = m[1]; RL.uRa.value.copy(m[2]); RL.uRb.value.copy(m[3]); RL.uRp.value.copy(m[4]); RL.uAuf.value = 0;
    teile.forEach((n, j) => { P[n].fade.value = alt[j][0]; P[n].g.visible = alt[j][1]; P[n].g.position.y = alt[j][2]; }); FOCUS.uDim.value = dim; crest.visible = cw; weg.forEach(o => o.visible = o.userData.warDa); }
  let bild = 0;
  function weiter() { if (job.i < 6) { seite(job.i++); return; } const t = pmrem.fromCubemap(rt.texture); if (job.runde === 0) { job.erste = t; job.tex = t.texture; job.runde = 1; job.i = 0; } else { job.erste.dispose(); fertig.set(job.k, t); job = null; } }
  return {
    // r = Raum oder null, tod = Tageszeit, g = begehen, still = nichts bewegt sich gerade, sofort = Testbilder
    takt(r, tod, g, still, dt, sofort) {
      const k = r && (fertig.has(key(r, tod, 1)) ? key(r, tod, 1) : key(r, tod, g)); let neu = false;
      if (job && (job.tod !== tod || (job.r !== r && job.g !== g))) { job.erste?.dispose(); job = null; }
      if (still && !job) { let w = r && !fertig.has(k) ? r : null; if (w && (w === r || !sofort)) job = { r: w, tod, g, k: key(w, tod, g), i: 0, runde: 0, tex: null }; }
      if (job && still && (sofort || job.r === r || ++bild % 4 === 0)) { do weiter(); while (sofort && job); if (!job || job.r === r) neu = true; }
      const da = k && fertig.get(k); if (da && aktiv !== k) { if (RL.uRm.value < .02 || sofort) { aktiv = k; setze(r); RL.uRE.value = da.texture; } }
      ziel = da && aktiv === k ? 1 : 0; const m = RL.uRm.value, n = sofort ? ziel : m + Math.sign(ziel - m) * Math.min(Math.abs(ziel - m), dt / (ziel ? .55 : .2)); if (n !== m) { RL.uRm.value = n; neu = true; } return neu || !!(job && job.r === r);
    },
    arbeitet: () => !!job,
    vergiss() { fertig.forEach(t => t.dispose()); fertig.clear(); job?.erste?.dispose(); job = null; aktiv = null; RL.uRm.value = 0; },
  };
}
// Sichtbare Lichtstrahlen: tastet den Sonnenschatten entlang des Blicks ab (nur in Räumen)
export function strahlen() {
  const p = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tT: { value: null }, tS: { value: null }, uS: { value: new THREE.Matrix4() }, uI: { value: new THREE.Matrix4() }, uC: { value: V() }, uSo: { value: V() }, uF: { value: new THREE.Color() }, uK: { value: 0 } },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `#include <packing>
      varying vec2 u; uniform sampler2D tDiffuse, tT, tS; uniform mat4 uS, uI; uniform vec3 uC, uSo, uF; uniform float uK;
      void main() { vec4 c = texture2D(tDiffuse, u); if (uK > .001) { float d = texture2D(tT, u).x; vec4 w = uI * vec4(vec3(u, d) * 2. - 1., 1.); vec3 e = w.xyz / w.w - uC; float L = min(length(e), 26.); vec3 r = normalize(e);
        float o = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0.;
        for (int i = 0; i < 10; i++) { vec3 q = uC + r * L * (float(i) + o) / 10.; vec4 k = uS * vec4(q, 1.); if (k.x > 0. && k.x < 1. && k.y > 0. && k.y < 1.) s += step(k.z - .0004, unpackRGBAToDepth(texture2D(tS, k.xy))); }
        float g = max(dot(r, uSo), 0.); c.rgb += uF * (s / 10.) * (1. - exp(-L * .07)) * uK * (.35 + 1.3 * g * g * g); } gl_FragColor = c; }` });
  return p;
}
