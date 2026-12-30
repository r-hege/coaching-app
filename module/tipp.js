'use strict';
/* Doppeltipp am Spieltag: Ein zweiter Tipp an dieselbe Stelle innerhalb von 0,4 s zählt nicht, wenn es derselbe Knopf ist
   oder unter dem Finger inzwischen ein Knopf mit anderer Aufgabe liegt (aus „Anpfiff“ wird „Halbzeit“).
   Sonst wird doppelt gewechselt, das Tor doppelt gezählt oder das Spiel gleich beendet.
   Gleiche Aufgabe mit anderem Ziel bleibt frei (Wir/Gegner, nächster Spieler, ja → teilweise). Zurücknehmen und Blättern sind nie gesperrt. */
const TIPP = new Set(['ttStart', 'ttPause', 'ttEnde', 'ttWechsel', 'ttTor', 'liveStart', 'liveToggle', 'liveHalf', 'liveSecond', 'liveGoal', 'liveEnd', 'liveEndGo', 'wtNext', 'pzPlay', 'brTap', 'aufSet', 'blickSet']);
let tippAlt = { t: 0, x: 0, y: 0, a: '', k: '' };
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-a]'); if (!el || (!e.clientX && !e.clientY)) return;
  const t = Date.now(), x = e.clientX, y = e.clientY, a = el.dataset.a, k = JSON.stringify(el.dataset);
  if (TIPP.has(a) && t - tippAlt.t < 400 && Math.hypot(x - tippAlt.x, y - tippAlt.y) < 40 && (k === tippAlt.k || a !== tippAlt.a)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  tippAlt = { t, x, y, a, k };
}, true);
