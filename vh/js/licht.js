// Lichtkarten: das Licht der Räume ist in Blender vorberechnet (werkzeug/licht). Je Zone eine Datei mit den Karten-Koordinaten und je Tageszeit ein Bild.
// Passt eine Zone nicht mehr zum Bau (Ecken geändert), bleibt sie beim live gerechneten Licht, bis neu gebacken wird.
import { THREE, patch } from './kit.js';
export const flaechen = P => { const o = []; for (const n in P) P[n].g.children.forEach((m, i) => { const k = m.userData.mat; if (m.isMesh && k && !k.startsWith('glow') && !k.startsWith('glass')) o.push({ key: n + '/' + i + '/' + k, teil: n, m }); }); return o; };
export function lichtKarten({ P, renderer, pfad, neu }) {
  const zonen = []; let zeit = null, gen = 0; const M = {}; for (const f of flaechen(P)) M[f.key] = f;
  const lade = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const bereit = window.__ohneKarten ? Promise.resolve() : fetch(pfad + 'licht/plan.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(async plan => { if (!plan) return; api.plan = plan;
    await Promise.all(plan.zonen.map(async z => { const passt = z.teile.every(([k, n]) => M[k] && M[k].m.geometry.attributes.position.count === n); if (!passt) { console.warn('Lichtkarte veraltet: ' + z.name); return; }
      const r = await fetch(pfad + 'licht/' + z.name + '.bin?v=' + plan.v); if (!r.ok) return; const uv = new Uint16Array(await r.arrayBuffer()); let o = 0; const mats = new Map(), zone = { name: z.name, mats: [], tex: {} };
      for (const [k, n] of z.teile) { const { m, teil } = M[k]; m.geometry.setAttribute('uv1', new THREE.BufferAttribute(uv.subarray(o, o + n * 2), 2, true)); o += n * 2; const a = m.material; if (!mats.has(a)) { const b = a.clone(); b.color.copy(a.color); patch(b, P[teil].fade, b.userData.opt || {}); mats.set(a, b); zone.mats.push(b); } m.userData.live = a; m.userData.karte = mats.get(a); } zone.teile = z.teile.map(t => M[t[0]].m); zonen.push(zone); }));
    if (zeit) await setze(zeit); }).catch(e => console.warn('Lichtkarten: ' + e.message));
  async function setze(k) { const g = ++gen; await Promise.all(zonen.map(async z => { if (!z.tex[k]) { try { const i = await lade(`${pfad}licht/${z.name}_${k}.webp?v=${api.plan.v}`); const t = z.tex[k] = new THREE.Texture(i); t.channel = 1; t.flipY = false; t.anisotropy = 2; t.needsUpdate = true; renderer.initTexture(t); } catch (_) { return; } } }));
    if (g !== gen) return; for (const z of zonen) if (z.tex[k]) { z.mats.forEach(m => { m.lightMap = z.tex[k]; m.lightMapIntensity = Math.PI * (api.plan.hell[z.name]?.[k] ?? 5) * api.staerke; m.needsUpdate = true; }); z.teile.forEach(m => m.material = m.userData.karte); } neu(); }
  const api = { bereit, plan: null, staerke: 1, zonen, hat: n => zonen.some(z => z.name === n), zeit: k => { zeit = k; if (api.plan) return setze(k); } };
  return api;
}
