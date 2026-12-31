'use strict';
/* Platz-Modus (Version 5.0): das geplante Training Block für Block auf dem Platz – große Uhr, Skizze, Coaching-Punkte, Auffälligkeiten.
   Der Stand liegt nur auf diesem Gerät (localStorage ca_platz2, je Team und Tag), bis das Training gespeichert wird:
     { k: Woche + Tag, i: Block, acc: ms, since: Zeitstempel oder 0, ab/best/push: [Spieler], vs: schon berücksichtigte Absagen } */
window.AX = window.AX || {};
const Pz = { s: null, t: 0, lock: null, rang: '',
  alle() { try { return JSON.parse(localStorage.getItem('ca_platz2') || '{}') || {}; } catch (_) { return {}; } },
  save() { try { const a = this.alle(); a[this.s.team + '|' + this.s.k] = this.s; localStorage.setItem('ca_platz2', JSON.stringify(Object.fromEntries(Object.entries(a).slice(-6)))); } catch (_) { } },
  // Je Team und Trainingstag ein eigener Stand: ein Blick auf einen anderen Tag löscht nichts
  open(k) { if (!this.s || this.s.k !== k || this.s.team !== TEAM) this.s = this.alle()[TEAM + '|' + k] || { k, team: TEAM, i: 0, acc: 0, since: 0, ab: [], best: [], push: [], vs: [] }; return this.s; },
  ms() { const s = this.s; return s ? s.acc + (s.since ? Date.now() - s.since : 0) : 0; },
  async wach(an) { try { if (an && !this.lock && navigator.wakeLock) { this.lock = await navigator.wakeLock.request('screen'); this.lock.addEventListener('release', () => { this.lock = null; }); } else if (!an && this.lock) { await this.lock.release(); this.lock = null; } } catch (_) { this.lock = null; } } };
// Ablauf in Schritten: jeder Block mit jeder Übung einzeln
const pzSteps = dd => dayBlocks(dd).flatMap(b => b.k === 'video' ? (b.text ? [{ b, n: b.text, min: +b.min || 0 }] : []) : (b.items || []).map(it => ({ b, it, e: Store.get(it.id), min: +it.min || 0 })).filter(x => x.e).map(x => ({ ...x, n: b.k === 'ath' ? x.e.name : exName(x.e) })));
const pzFmt = ms => { const neg = ms < 0, s = Math.floor(Math.abs(ms) / 1000); return (neg ? '+' : '') + String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const platzKnopf = (key, d, dd, date) => date === D.today() && !dd.att && pzSteps(dd).length ? `<button class="btn primary pzgo" data-a="pzOpen" data-week="${key}" data-day="${d}">${icon('play')} Platz-Modus starten</button>` : '';
function platzView(key, d) {
  if (!/^\d{4}-W\d\d$/.test(key || '')) key = '';
  if (!key) { const tr = trainingOn(D.today()); if (tr && !tr.dd.cancelled) { key = tr.key; d = tr.wd; } }
  d = +d; const dd = ((weekData(key || '').days || {})[d]) || null, st = dd ? pzSteps(dd) : [];
  if (!st.length) return { title: 'Platz-Modus', back: true, html: `<div class="empty">Für ${dd ? 'dieses Training' : 'heute'} ist noch nichts geplant.<br><button class="btn primary" data-a="open" data-h="#/training/plan/${key || D.week(D.today()).key}" style="margin-top:12px">Vorschlag holen</button></div>` };
  const S = Pz.open(key + '|' + d), date = D.add(D.fromKey(key), d - 1); S.i = Math.min(S.i, st.length - 1); { const jetzt = [...new Set([...spAb(spTid(date)), ...(dd.vorab || [])])], neu = jetzt.filter(id => !S.vs.includes(id)), weg = S.vs.filter(id => !jetzt.includes(id)); if (neu.length || weg.length) { S.ab = [...new Set([...S.ab.filter(id => !weg.includes(id)), ...neu])]; for (const k of ['best', 'push']) S[k] = S[k].filter(id => !neu.includes(id)); S.vs = jetzt; Pz.save(); } }
  const x = st[S.i], e = x.e || {}, T = tphOf(x.b.k), nx = st[S.i + 1], im = (e.imgs || [])[0], g = e.gf && gfOf(e.gf), tops = (dd.topics || []).map(id => Store.get(id)).filter(Boolean), cue = tops.length ? topicCues(tops[0]).length ? topicCues(tops[0]) : cueFor(tops[0].title) || [] : [], tab = UI.pzTab || 'ueb';
  clearInterval(Pz.t); Pz.t = setInterval(pzTick, 500); if (S.since) Pz.wach(true);
  let h = `<div class="pz" style="--bc:${T.c}"><div class="pzbar">${st.map((q, i) => `<button class="${i < S.i ? 'done' : i === S.i ? 'now' : ''}" style="flex:${q.min || 10};--c:${tphOf(q.b.k).c}" data-a="pzTo" data-i="${i}" aria-label="${esc(tphOf(q.b.k).l)}: ${esc(q.n)}"></button>`).join('')}</div>
    <div class="pzclock ${S.since ? 'run' : ''}"><small>${esc(T.l)} · ${S.i + 1} von ${st.length}</small><b id="pz-t">${pzFmt(x.min * 60000 - Pz.ms())}</b><div class="pzctl"><button data-a="pzStep" data-d="-1" ${S.i ? '' : 'disabled'} aria-label="Zurück">${icon('left')}</button><button class="go" data-a="pzPlay" aria-label="${S.since ? 'Anhalten' : 'Starten'}">${icon(S.since ? 'pause' : 'play')}</button><button data-a="pzStep" data-d="1" ${nx ? '' : 'disabled'} aria-label="Weiter">${icon('right')}</button></div><button class="pzplus" data-a="pzPlus">+ 2 Min</button></div>
    ${brLeiste(S)}${tcDarf() && tzMein() ? `<p class="pztz"><small>Dein Ziel</small>${esc(tzMein().t)}</p>` : ''}<div class="seg">${[['ueb', 'Übung'], ['leute', `Spieler · ${players().length - S.ab.length}`]].map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-a="pzTab" data-v="${v}">${l}</button>`).join('')}</div>`;
  if (tab === 'ueb') {
    const li = t => `<ul class="exul">${exLines(t).map(q => `<li>${esc(q)}</li>`).join('')}</ul>`;
    h += `${dd.prinz && pzFind('', dd.prinz) ? `<div class="pzruf">${pzZeile(pzFind('', dd.prinz))}</div>` : ''}<h2 class="pzn">${esc(x.n)}</h2>${im ? `<div class="pzpic">${Img.tag(im.p, '', 'Übungsbild')}</div>` : g ? gfSvg(g) : ''}
      ${e.id && x.b.k !== 'ath' ? ucPlatz(x, weekData(key).phase) : exLines(e.coach).length ? `<ol class="pzco">${exLines(e.coach).slice(0, 4).map(q => `<li>${esc(q)}</li>`).join('')}</ol>` : cue.length ? `<ol class="pzco">${cue.map(q => `<li>${esc(q)}</li>`).join('')}</ol>` : ''}
      ${exLines(e.provo).length ? `<div class="pzpr"><b>Provokation</b> ${esc(exLines(e.provo).join(' · '))}</div>` : ''}${stufeBox(x)}
      ${exLines(e.setup).length || exLines(e.rules).length ? `<details class="pzd"><summary>Aufbau und Regeln</summary>${li([e.setup, e.rules].filter(Boolean).join('\n'))}</details>` : ''}
      ${tops.length ? `<div class="pzth"><small>Thema heute</small> ${tops.map(t => `<button class="topicchip" data-a="topicOpen" data-id="${esc(t.id)}">${esc(t.title)}</button>`).join('')}</div>` : ''}
      ${nx ? `<button class="pznx" data-a="pzStep" data-d="1"><small>Danach · ${esc(tphOf(nx.b.k).l)}${nx.min ? ` · ${nx.min}′` : ''}</small><b>${esc(nx.n)}</b>${icon('chev', 'chev')}</button>` : ''}`;
  } else {
    const m = UI.pzM || 'best', L = { ab: 'Fehlt', best: '★ Stark', push: '↗ Impuls' };
    h += `<div class="att-mark pzm">${Object.entries(L).map(([k, l]) => `<button class="${k} ${m === k ? 'on' : ''}" data-a="pzM" data-v="${k}">${l}<i>${S[k].length}</i></button>`).join('')}</div><div class="att-chips marks">${players().map(p => { const c = S.ab.includes(p.id) ? 'on' : S.best.includes(p.id) ? 'best' : S.push.includes(p.id) ? 'push' : ''; return `<button class="attc pk ${c}" data-a="pzPick" data-id="${esc(p.id)}">${c === 'best' ? '<i>★</i>' : c === 'push' ? '<i>↗</i>' : p.number ? `<i>${esc(p.number)}</i>` : ''}${esc(p.short || p.name)}</button>`; }).join('')}</div><div class="tiny mute" style="margin:8px 2px">Erst oben wählen, dann Spieler antippen. Stark und Impuls je höchstens drei.</div>`;
  }
  h += `${ivPlatz(dd)}<button class="btn pzend" data-a="pzEnd">Training beenden und speichern</button></div>`;
  return { title: WD[d], back: true, html: h };
}
function pzTick() {
  const el = $('#pz-t'), S = Pz.s; if (!el || !S) { clearInterval(Pz.t); Pz.wach(false); return; }
  const [k, d] = S.k.split('|'), x = pzSteps(((weekData(k).days || {})[d]) || {})[S.i]; if (!x) return; const r = x.min * 60000 - Pz.ms(); el.textContent = pzFmt(r); el.classList.toggle('over', r < 0 && x.min > 0);
  brTick(S);
  if (S.since && r <= 0 && r > -3000 && x.min && Pz.rang !== S.k + S.i) { Pz.rang = S.k + S.i; pzTon(); }
}
// Drei kurze Töne und Vibration, wenn die Zeit um ist
function pzTon() { try { navigator.vibrate && navigator.vibrate([300, 120, 300]); } catch (_) { } try { const c = pzTon.c || (pzTon.c = new (window.AudioContext || window.webkitAudioContext)()); [0, .28, .56].forEach(t => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1180; g.gain.setValueAtTime(.35, c.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + t + .2); o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + .22); }); } catch (_) { } }
Object.assign(window.AX, {
  pzOpen: async el => { const { week: k, day: d } = el.dataset; await Sheet.close(); await Modal.close(); UI.pzTab = 'ueb'; go(`#/training/platz/${k}/${d}`); },
  pzPlay: () => { const S = Pz.s; if (S.since) { S.acc += Date.now() - S.since; S.since = 0; Br.aus(S); Pz.wach(false); } else { S.since = Date.now(); Br.an(S); Pz.wach(true); try { pzTon.c = pzTon.c || new (window.AudioContext || window.webkitAudioContext)(); pzTon.c.resume(); } catch (_) { } } Pz.save(); render(); },
  pzStep: el => { const S = Pz.s; S.i += +el.dataset.d; S.acc = 0; Br.block(S); if (S.since) S.since = Date.now(); Pz.save(); UI.pzTab = 'ueb'; render(); window.scrollTo(0, 0); },
  pzTo: el => { const S = Pz.s; S.i = +el.dataset.i; S.acc = 0; Br.block(S); if (S.since) S.since = Date.now(); Pz.save(); render(); },
  pzPlus: () => { Pz.s.acc -= 120000; Pz.rang = ''; Pz.save(); render(); },
  pzTab: el => { UI.pzTab = el.dataset.v; render(); }, pzM: el => { UI.pzM = el.dataset.v; render(); },
  pzPick: el => { const S = Pz.s, m = UI.pzM || 'best', id = el.dataset.id, an = S[m].includes(id); if (!an && m !== 'ab' && S[m].length >= 3) return toast('Höchstens drei – erst einen abwählen'); for (const k of ['ab', 'best', 'push']) S[k] = S[k].filter(x => x !== id); if (!an) S[m].push(id); Pz.save(); render(); },
  pzEnd: () => { const S = Pz.s, [k, d] = S.k.split('|'), wd = +d, dd = ((weekData(k).days || {})[wd]) || {}; if (S.since) { S.acc += Date.now() - S.since; S.since = 0; Br.aus(S); Pz.save(); } Pz.wach(false); { const b = Br.fertig(S); if (b) setDay(k, wd, { ball: b }); }
    UI.att = { k: k + wd, key: k, wd, step: S.ab.length ? 'who' : 'all', absent: new Set(S.ab), late: new Set(dd.late || []), guests: +dd.guests || 0, gn: dd.guestNames || '', rating: dd.rating || 0, best: [...S.best], push: [...S.push], mark: 'best' }; go('#/heute'); setTimeout(() => attSheet(k, wd), 80); },
});
