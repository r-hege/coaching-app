'use strict';
/* Weniger ist mehr: Der Normalfall braucht einen Blick, alles Weitere steht hinter „Mehr“. Gelöscht wird dabei nichts.
     mehr(k, titel, html)     aufklappbarer Rest, bleibt beim Neuzeichnen so offen oder zu, wie der Trainer ihn gelassen hat
     jzOffen()                „Jetzt dran“ ohne Doppeltes und ohne das, was er für heute weggetippt hat (nur auf dem Gerät: …_jzweg)
     attPause()               Trainings ohne Eintrag nach einer Pause, bis sechs Wochen zurück
     week.days[d].attweg      Datum, an dem der Trainer das Nachtragen übersprungen hat. Zählt dann nirgends, Nachtragen geht weiter */
window.AX = window.AX || {};

// ── „Mehr“ ──
const mehrAuf = (k, an) => { const S = UI.mehr || (UI.mehr = new Set()); if (an === true) S.add(k); else if (an === false) S.delete(k); return S.has(k); };
const mehr = (k, l, h, s = '') => h ? `<details class="gtd mehr" data-mehr="${esc(k)}" ${mehrAuf(k) ? 'open' : ''}><summary><span class="grow"><b>${esc(l)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span>${icon('chev', 'chev')}</summary><div class="mehr-b">${h}</div></details>` : '';
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.mehr; if (k) mehrAuf(k, e.target.open); }, true);

// ── Jetzt dran: nichts doppelt, alles ignorierbar ──
const jzEK = () => Store.key() + '_jzweg';
const jzWegL = () => { try { return JSON.parse(localStorage.getItem(jzEK())) || {}; } catch (_) { return {}; } };
const jzKey = x => x.a + (x.a.includes('todoSheet') ? x.l : '');
function jzOffen() {
  const t = D.today(), weg = jzWegL(); let l = jetztListe().filter(x => weg[jzKey(x)] !== t);
  // Der Sonntag-Durchlauf enthält Rückblick, Nachtragen und Planen schon
  if (l.some(x => x.a.includes('soOpen'))) l = l.filter(x => !/"(attGo|attPause|quickResult|goalsEdit|werOpen)"|#\/training\/plan/.test(x.a));
  // Am Spieltag wartet alles Alte bis morgen, am Abend davor geht das Spiel vor
  if (dayGames(t).some(g => !g.cancelled && !hasRes(g))) l = l.filter(x => !/"(attGo|attPause|gsTag|gsPrep)"/.test(x.a));
  const ng = nextGame(D.add(t, 1)), spiel = x => ng && D.diff(t, ng.date) <= 1 && /"(kvOpen|pickStart|mpOpen)"/.test(x.a) ? 2 : 0;
  l = l.map((x, i) => [x, x.p - spiel(x), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
  // Nach den Toren fragt die App ohnehin, wer gespielt hat
  const id = x => (x.a.match(/data-id="([^"]*)"/) || [])[1], tore = l.filter(x => x.a.includes('"goalsEdit"')).map(id);
  return l.filter(x => !(x.a.includes('"werOpen"') && tore.includes(id(x))));
}
// Was auf der Liste steht und nicht schon hier zu sehen ist
function jzRest(da) { const { groups, n } = todoData(), h = groups.map(g => g.html).join(''); return Math.max(0, n - da.filter(x => x.a.includes('todoSheet') || h.includes(x.a)).length); }

// ── Nach einer Pause: nachtragen oder überspringen ──
const ATT_ZURUECK = 42;
const attNeun = tr => tr.dd.att || tr.dd.attweg;
function attAlt() {
  const o = [], t = D.today(), von = setupCfg().since || '';
  for (let i = 8; i <= ATT_ZURUECK; i++) { const d = D.add(t, -i); if (d < ATT_FROM || d < von) break; const tr = trainingOn(d); if (!tr || tr.dd.cancelled || attNeun(tr) || !phaseAt(d) || (isHoliday(d) && !trainingPlanned(tr.dd))) continue; o.push(tr); }
  return o;
}
function attPause() { const a = attAlt(), n = attOpen(); return a.length || n.length > 2 ? [...n, ...a] : []; }
const attPauseL = n => `${cap(n, 'Training', 'Trainings')} ohne Eintrag`;
function attPauseSheet() {
  const l = attPause(); if (!l.length) return Sheet.close();
  Sheet.open('Trainings ohne Eintrag', `<p class="tiny mute">Antippen zum Nachtragen. Übersprungene zählen bei der Beteiligung nicht mit.</p><div class="card list">${l.map(x => `<div class="li" data-a="attGo" data-week="${x.key}" data-day="${x.wd}"><div class="grow"><div class="t">${WD[x.wd]}, ${D.short(x.date)}</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>`,
    `<button class="btn attwa" data-a="attWegAlle">${l.length > 1 ? `Alle ${l.length} überspringen` : 'Überspringen'}</button>`);
}
// Von selbst fragt die App nach jedem Training genau einmal, danach steht es nur noch unter „Jetzt dran“
const attEK = () => Store.key() + '_attfrage';
const attGefragt = k => { try { return (localStorage.getItem(attEK()) || '') >= k; } catch (_) { return false; } };
const attMerk = k => { try { localStorage.setItem(attEK(), k); } catch (_) { } };

Object.assign(window.AX, {
  jzWeg: el => { const t = D.today(), o = Object.fromEntries(Object.entries(jzWegL()).filter(([, d]) => d === t)), x = jzOffen()[0]; if (x) o[jzKey(x)] = t; try { localStorage.setItem(jzEK(), JSON.stringify(o)); } catch (_) { } render(); },
  attPause: async () => { await Modal.close(); attPauseSheet(); },
  attWegAlle: async () => { for (const x of attPause()) setDay(x.key, x.wd, { attweg: D.today() }); await Sheet.close(); toast('Übersprungen'); render(); },
});
