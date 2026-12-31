'use strict';
/* Bewegte Taktiktafel (Version 5.15): bis zu acht Bilder, die App bewegt die Figuren von Bild zu Bild. Der Ball bewegt sich mit.
   board.film [[Formen], …]   Figuren gehören über f (Kennung) zusammen. Ohne Film bleibt die Tafel wie bisher. Als Vorschaubild gilt das erste Bild. */
window.AX = window.AX || {};
const TF = { max: 8, i: 0, film: null, raf: 0 };
const tfKopie = l => JSON.parse(JSON.stringify(l)), tfId = l => { for (const s of l) if (s.t === 'tok' && !s.f) s.f = lvId(); return l; };
const tfHalt = () => { if (TF.film) TF.film[TF.i] = tfKopie(tfId(TB.shapes)); };
function tfAuf(b) { cancelAnimationFrame(TF.raf); TF.raf = 0; TF.i = 0; TF.film = b && Array.isArray(b.film) && b.film.length > 1 ? tfKopie(b.film) : null; }
function tfZu(i) { tfHalt(); TF.i = Math.max(0, Math.min(TF.film.length - 1, i)); TB.shapes = tfKopie(TF.film[TF.i]); TB.num = { r: 0, b: 0 }; for (const s of TB.shapes) if (s.n && s.k in TB.num) TB.num[s.k] = Math.max(TB.num[s.k], s.n); }
// Zwischenbild: Figuren, die es auf beiden Bildern gibt, gleiten. Pfeile und Linien gehören zum Bild, von dem aus es losgeht
function tfMitte(a, b, q) { const B = new Map(b.filter(s => s.f).map(s => [s.f, s])), k = q < .5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2; return a.map(s => { const z = s.f && B.get(s.f); return z ? { ...s, x: s.x + (z.x - s.x) * k, y: s.y + (z.y - s.y) * k } : s; }); }
function tfSpiel() {
  if (TF.raf) return tfStop(); if (!TF.film || TF.film.length < 2) return; tfHalt(); const F = TF.film, zeit = 1300, pause = 500, start = performance.now(), knopf = $('[data-a=tfPlay]'); if (knopf) knopf.innerHTML = 'Stopp'; TF.start = TF.i;
  const lauf = now => { if (!$('#tbcv')) { TF.raf = 0; return; } const t = Math.max(0, now - start), n = Math.floor(t / (zeit + pause)), q = Math.min(1, t % (zeit + pause) / zeit); if (n >= F.length - 1) { TB.shapes = tfKopie(F[F.length - 1]); tbDraw(); TF.raf = 0; TF.i = F.length - 1; tbUi(); return; } TB.shapes = tfMitte(F[n], F[n + 1], q); tbDraw(); TF.raf = requestAnimationFrame(lauf); };
  TF.raf = requestAnimationFrame(lauf);
}
function tfStop() { cancelAnimationFrame(TF.raf); TF.raf = 0; TB.shapes = tfKopie(TF.film[TF.i]); tbUi(); }
const tfDaten = () => { if (TF.raf) tfStop(); tfHalt(); const jetzt = TB.shapes; if (TF.film) TB.shapes = tfKopie(TF.film[0]); const o = { shapes: TB.shapes, img: tbImage(900).toDataURL('image/jpeg', 0.78), film: TF.film ? tfKopie(TF.film) : null }; TB.shapes = jetzt; return o; };
const tfLeiste = () => { const F = TF.film, n = F ? F.length : 1; return `<div class="tf">${F ? `<button class="btn sm" data-a="tfGeh" data-d="-1" ${TF.i ? '' : 'disabled'} aria-label="Bild davor">‹</button><b>Bild ${TF.i + 1} von ${n}</b><button class="btn sm" data-a="tfGeh" data-d="1" ${TF.i < n - 1 ? '' : 'disabled'} aria-label="Bild danach">›</button>` : ''}<button class="btn sm" data-a="tfNeu" ${n >= TF.max ? 'disabled' : ''}>+ Nächstes Bild</button>${F ? `<button class="btn sm" data-a="tfWeg" aria-label="Dieses Bild löschen">${icon('trash')}</button><button class="btn sm primary" data-a="tfPlay">Abspielen</button>` : ''}</div>`; };
Object.assign(window.AX, {
  tfNeu: () => { if (!TB.shapes.some(s => s.t === 'tok')) return toast('Stell erst Figuren auf'); if (TF.raf) tfStop(); tfId(TB.shapes); if (!TF.film) { TF.film = [tfKopie(TB.shapes)]; TF.i = 0; } tfHalt(); if (TF.film.length >= TF.max) return; TF.film.splice(TF.i + 1, 0, tfKopie(TB.shapes.filter(s => s.t === 'tok'))); tfZu(TF.i + 1); tbUi(); toast('Jetzt die Figuren verschieben'); },
  tfGeh: el => { if (TF.raf) tfStop(); tfZu(TF.i + +el.dataset.d); tbUi(); }, tfPlay: () => tfSpiel(),
  tfWeg: () => { if (TF.raf) tfStop(); TF.film.splice(TF.i, 1); TF.i = Math.max(0, TF.i - 1); TB.shapes = tfKopie(TF.film[TF.i]); if (TF.film.length < 2) TF.film = null; tbUi(); },
});
