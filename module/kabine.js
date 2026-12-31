'use strict';
/* Kabinen-Bildschirm (P36): Seiten im Format 16:9 für Beamer oder Fernseher, laufen von selbst durch. Einmal fürs Spiel, einmal fürs Training.
   Eine Seite ist dieselbe Zeichenliste wie bei den Papieren (papiere.js): Bildschirm und PDF sehen deshalb gleich aus. Heller Grund und dunkle, große Schrift, weil ein Beamer kein Schwarz kann.
   Kommt aus Matchplan, Startelf, Standards, Trainingszettel und Teams. Nichts Persönliches: keine Baustellen, keine Noten, keine Minuten, keine Bank.
   Nur auf dem Gerät: ca_kabine { sek } = Sekunden je Seite, 0 = von Hand */
window.AX = window.AX || {};
const KB = { W: 960, H: 540, ink: '#17132b', grau: '#56516e', lila: '#2f2268', akz: '#5a43bd', rand: '#ddd8ec' }, KB_SEK = [8, 12, 20, 0];
const kbQuer = f => { const a = [PA.W, PA.H]; [PA.W, PA.H] = [KB.W, KB.H]; try { return f(); } finally { [PA.W, PA.H] = a; } };
const kbSek = () => { try { const s = (JSON.parse(localStorage.getItem('ca_kabine')) || {}).sek; return KB_SEK.includes(s) ? s : 12; } catch (_) { return 12; } };
function kbText(b, x, y, s, f, B, max, min, zl, c = KB.ink) { const q = mpSatz(String(s), f, B, max, min, zl); q.l.forEach((z, i) => b.t(x, y + q.g * .8 + i * q.g * 1.14, z, f, q.g, c)); return y + q.l.length * q.g * 1.14; }
const kbHoch = (s, f, B, max, min, zl) => { const q = mpSatz(String(s), f, B, max, min, zl); return q.l.length * q.g * 1.14; };
function kbSeite(titel, c = KB.akz) { const b = paBlatt(); b.r(0, 0, KB.W, 14, KB.lila); mpMarke(b, 48, 76, 26, c); return b.t(84, 76, titel, 'hb', 30, c, 'l', 720).i('w', 866, 32, 46, 63); }
function kbTitel(klein, gross, unter) {
  const b = paBlatt(); b.r(0, 0, KB.W, KB.H, KB.lila).p([[610, 0], [730, 0], [450, 540], [330, 540]], '#372878').p([[850, 0], [960, 0], [960, 60], [710, 540], [570, 540]], '#372878').r(48, 44, 66, 86, '#ffffff', 14).i('w', 56, 51, 50, 72).t(136, 96, klein, 'hb', 30, '#d5ccf4', 'l', 770);
  const h = kbHoch(gross, 'hb', 860, 84, 44, 3), u = unter.filter(Boolean); let y = 300 - h / 2 - (u.length ? 14 : 0); y = kbText(b, 48, y, gross, 'hb', 860, 84, 44, 3, '#ffffff') + 22; u.slice(0, 3).forEach((s, i) => { b.t(48, y + 30 + i * 46, s, i ? 'h' : 'hb', 34, i ? '#d5ccf4' : '#ffd166', 'l', 860); }); return b;
}
// Ein großer Satz, darunter klein, woran man ihn erkennt
function kbSatz(titel, satz, unter, c) { const b = kbSeite(titel, c), h = kbHoch(satz, 'hb', 860, 76, 42, 4), uh = unter ? kbHoch(unter, 'h', 800, 32, 24, 2) + 34 : 0, y = 110 + (400 - h - uh) / 2; const e = kbText(b, 48, y, satz, 'hb', 860, 76, 42, 4); if (unter) { mpZaehl(b, 54, e + 60, 26, c || KB.akz); kbText(b, 108, e + 34, unter, 'h', 800, 32, 24, 2, KB.grau); } return b; }
function kbZeilen(titel, L, c) { const b = kbSeite(titel, c), n = Math.min(8, L.length), h = Math.min(108, 408 / n), g = Math.min(50, h * .5), k = Math.min(300, Math.max(...L.map(([a]) => paBreit(a, 'h', g)))) + 30, y0 = 108 + (408 - n * h) / 2; L.slice(0, n).forEach(([a, s], i) => { const y = y0 + i * h; if (i) b.l(48, y, 912, y, KB.rand, 1.5); b.t(48, y + h / 2 + g * .35, a, 'h', g, KB.grau, 'l', k - 24).t(48 + k, y + h / 2 + g * .35, s, 'hb', g, KB.ink, 'l', 864 - k); }); return b; }
function kbSpiel(g) { return kbQuer(() => {
  const P = g.prep || {}, z = (g.mp || {}).z || {}, S = [], std = mpStdListe(P), st = Object.keys(lineupOf(g)).map(id => Store.data(id)).filter(Boolean).sort((a, b) => (+a.number || 99) - (+b.number || 99));
  S.push(kbTitel(g.date === D.today() ? 'Heute' : D.long(g.date), `Gegen ${shortOpp(g.opponent)}`, [[mpAn(g), g.meet && !g.meetU ? `Treffen ${g.meet}` : ''].filter(Boolean).join('   '), g.kit ? `Trikot: ${g.kit}` : '']));
  if (st.length) { const b = kbSeite('So fangen wir an'); mpFeld(b, g, 48, 100, 236, 418); const sp = st.length > 6 ? 2 : 1, zl = Math.ceil(st.length / sp), h = Math.min(68, 410 / zl); st.forEach((q, i) => { const x = 330 + Math.floor(i / zl) * 300, y = 104 + (i % zl) * h; b.r(x, y + h / 2 - 22, 44, 44, KB.lila, 22).t(x + 22, y + h / 2 + 8.5, q.number ? String(q.number) : '–', 'hb', 24, '#ffffff', 'c').t(x + 60, y + h / 2 + 12, mpVorname(q), 'hb', 34, KB.ink, 'l', 225); }); S.push(b); }
  for (const [a, [f, l, c]] of Object.entries(MP)) if (P[f]) S.push(kbSatz(l, P[f], z[a] || '', c));
  if (std.length) S.push(kbZeilen('Unsere Standards', std));
  if (String(g.frage || '').trim()) S.push(kbSatz('Frage des Spiels', g.frage, ''));
  if (String(P.motivation || '').trim()) S.push(kbTitel('Und jetzt raus', P.motivation, []));
  return S; }); }
function kbTraining(key, d) { return kbQuer(() => {
  const dd = ppDd(key, d), P = ppPlan(key, d, dd), R = ztStand(key, d, dd), ph = GP[weekData(key).phase], S = [], date = D.add(D.fromKey(key), d - 1), top = (dd.topics || []).map(i => (Store.get(i) || {}).title).filter(Boolean)[0], pr = dd.prinz && pzFind(weekData(key).phase, dd.prinz), dur = trainingDur(dd), zeit = paBis(P.start, dur);
  S.push(kbTitel([date === D.today() ? 'Training heute' : `Training ${WD[d]}`, zeit].filter(Boolean).join('   '), pr ? pr[0] : top || (ph && ph.l) || 'Heute wird gespielt', [pr && pr[2] ? `„${pr[2].replace(/[„“"]/g, '')}“` : '', pr ? pr[1] : top && ph ? ph.l : '']));
  for (const k of ktAm(date)) S.push(kbSatz(ktWer(k) ? `${ktWer(k)} erzählt` : 'Einer von euch erzählt', k.t, `${+k.min || 3} Minuten`));
  if (ztBunt(R)) { const b = kbSeite('Teams'); R.s.slice(0, 2).forEach((l, c) => { const x = 48 + c * 442, f = ZT_F[ztFarben()[c]] || KB.lila, hell = ['gelb', 'weiß', 'ohne', 'orange'].includes(ztFarben()[c]), T = hell ? KB.ink : '#ffffff', sp = l.length > 7 ? 2 : 1, zl = Math.ceil(l.length / sp), h = Math.min(50, 340 / zl); b.r(x, 100, 422, 418, f, 22, hell ? KB.ink : '', 2).t(x + 24, 144, ztFN(c), 'hb', 34, T); l.forEach((id, i) => b.t(x + 24 + Math.floor(i / zl) * 196, 158 + (i % zl) * h + h * .7, ztName(id), 'hb', Math.min(31, h * .68), T, 'l', sp > 1 ? 184 : 374)); }); S.push(b); }
  if (P.teile.length) S.push(kbZeilen('Das machen wir', P.teile.map(t => [P.start ? ppUhr(P.start, t.t0) : `${t.t0}′`, t.n])));
  for (const t of P.teile) { if (t.bk === 'ath') continue; const b = kbSeite(t.n), e = Store.get(t.id) || {}, C = zpCoach(key, t).p.slice(0, 2), im = zpBild(t.id), gf = e.gf && gfOf(e.gf); let x = 48, B = 864;
    if (im) { const q = PA.img[im], f = Math.min(400 / q.w, 400 / q.h); b.i(im, 48 + (400 - q.w * f) / 2, 108 + (400 - q.h * f) / 2, q.w * f, q.h * f); x = 486; B = 426; } else if (gf && gf.s) { ztGfBlatt(b, gf, 48, 108, 400, 390); x = 486; B = 426; }
    const v = R.s && R.b[t.k], kl = [v && v.g.length ? ztSatz(R, t) : '', `${t.t1 - t.t0} Minuten`].filter(Boolean).join(' · '), L = C.map(([p, r]) => ({ r, p, h: (r ? 56 : 0) + kbHoch(p, r ? 'h' : 'hb', B, r ? 30 : 38, 24, 3) + 26 })), ges = L.reduce((s, q) => s + q.h, 0); let y = 118 + Math.max(0, (330 - ges) / 2);
    for (const q of L) { if (q.r) { b.t(x, y + 40, q.r, 'hb', 46, KB.akz, 'l', B); y += 56; } y = kbText(b, x, y, q.p, q.r ? 'h' : 'hb', B, q.r ? 30 : 38, 24, 3) + 26; } b.t(x, 508, kl, 'h', 22, KB.grau, 'l', B); S.push(b); }
  if (weekData(key).extra) S.push(kbSatz('Extra-Ball-Zeit: Wer will, bleibt zehn Minuten', weekData(key).extra, 'Einer von euch leitet'));
  return S; }); }
const kbWas = v => { const [k, a, d] = v.split('|'); return k === 'spiel' ? (g => ({ t: `Spiel ${shortOpp(g.opponent)}`, bau: () => kbSpiel(g) }))(Store.get(a)) : { t: `Training ${WD[d]}`, bau: () => kbTraining(a, +d) }; };
async function kbLaden(v) { const [k, a, d] = v.split('|'); await paWappen(); await ztBilder(k === 'spiel' ? { k: 'spiel' } : { k: 'aufbau', v: `${a}|${d}` }); const W = kbWas(v); return { ...W, v, l: W.bau() }; }
async function kbSheet(v) {
  const S = UI.kb = await kbLaden(v), s = kbSek();
  Sheet.open('Kabinen-Bildschirm', `<p class="tiny mute" style="margin-top:0">${esc(S.t)}, ${cap(S.l.length, 'Seite', 'Seiten')}. Am besten vom Laptop am Beamer. Am Handy quer halten.</p><div class="sub">Weiter nach</div><div class="att-chips">${KB_SEK.map(n => `<button class="attc pk ${s === n ? 'on' : ''}" data-a="kbSek" data-v="${n}" aria-pressed="${s === n}">${n ? `${n} Sekunden` : 'Von Hand'}</button>`).join('')}</div><div class="kbv" id="kb-v"></div>`,
    '<button class="btn" data-a="kbPdf">Als PDF</button><button class="btn primary" data-a="kbLos">Zeigen</button>', () => kbQuer(() => S.l.forEach((x, i) => { const c = paMalen(x, 340); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Seite ${i + 1}`); $('#kb-v').appendChild(c); }))); Sheet.kind = 'kb';
}
const Kb = {
  open: false, i: 0, lauf: true, t: 0, pushed: false,
  el() { let e = $('#kb'); if (!e) { e = document.createElement('div'); e.id = 'kb'; e.hidden = true; document.body.appendChild(e); } return e; },
  show() {
    this.i = 0; this.sek = kbSek(); this.lauf = this.sek > 0; this.dreh = false; this.open = true; const e = this.el(); e.hidden = false; document.body.classList.add('noscroll'); history.pushState({ kb: 1 }, ''); this.pushed = true;
    try { const f = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); f && f.catch(() => { }); } catch (_) { }
    try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { this.lock = l; }).catch(() => { }); } catch (_) { }
    this.draw(); this.leise();
  },
  close() { if (!this.open) return; if (this.pushed) { this.pushed = false; history.back(); } else this.hide(); },
  hide() { clearTimeout(this.t); clearTimeout(this.l); this.open = false; this.pushed = false; const e = this.el(); e.hidden = true; e.innerHTML = ''; document.body.classList.remove('noscroll'); try { document.fullscreenElement && document.exitFullscreen().catch(() => { }); this.lock && this.lock.release(); } catch (_) { } this.lock = null; },
  geh(n) { const l = UI.kb.l.length; this.i = (this.i + n + l) % l; this.draw(); },
  // Bedienung blendet sich aus, damit nur die Seite zu sehen ist
  leise() { const e = this.el(); e.classList.remove('leise'); clearTimeout(this.l); this.l = setTimeout(() => e.classList.add('leise'), 3500); },
  draw() {
    const e = this.el(), S = UI.kb, W = innerWidth, H = innerHeight, q = this.dreh && H > W, w = Math.round(Math.min(q ? H : W, (q ? W : H) * 16 / 9)); clearTimeout(this.t);
    e.innerHTML = `<div class="kbs ${q ? 'dreh' : ''}" style="width:${w}px;height:${Math.round(w * 9 / 16)}px"></div><button class="kbz l" data-a="kbGeh" data-d="-1" aria-label="Seite zurück"></button><button class="kbz r" data-a="kbGeh" data-d="1" aria-label="Nächste Seite"></button>
      <div class="kbc"><button data-a="kbZu" aria-label="Beenden">${icon('x')}</button><span>${this.i + 1} von ${S.l.length}</span><button data-a="kbLauf">${this.lauf ? 'Anhalten' : 'Weiterlaufen'}</button>${H > W ? '<button data-a="kbDreh">Drehen</button>' : ''}</div>${this.lauf ? `<i class="kbf" style="animation-duration:${this.sek || 12}s"></i>` : ''}`;
    const c = kbQuer(() => paMalen(S.l[this.i], w)); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Seite ${this.i + 1} von ${S.l.length}`); $('.kbs', e).appendChild(c); if (this.lauf) this.t = setTimeout(() => this.geh(1), (this.sek || 12) * 1000);
  },
};
document.addEventListener('keydown', e => { if (!Kb.open) return; const k = e.key; if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); Kb.geh(1); } else if (['ArrowLeft', 'PageUp'].includes(k)) { e.preventDefault(); Kb.geh(-1); } else if (k === 'Escape') Kb.close(); else if (k === 'p') { Kb.lauf = !Kb.lauf; Kb.draw(); } });
window.addEventListener('resize', () => { if (Kb.open) Kb.draw(); });
document.addEventListener('pointermove', () => { if (Kb.open) Kb.leise(); });
const kbZeile = g => g.cancelled || g.date < D.today() || !(mpHat(g) || (g.start11 || []).length) ? '' : `<div class="linkrow" data-a="kbOpen" data-v="spiel|${esc(g.id)}"><span class="grow"><b>Kabinen-Bildschirm</b> · läuft auf dem Beamer durch</span>${icon('chev', 'chev')}</div>`;
function viewKabine() {
  const t = nextTraining(D.today()), g = upNext(), z = (v, i, a, s) => `<div class="li" ${v ? `data-a="kbOpen" data-v="${esc(v)}"` : 'style="cursor:default"'}><span class="actions"><a>${icon(i)}</a></span><div class="grow"><div class="t">${a}</div><div class="s">${esc(s)}</div></div>${v ? icon('chev', 'chev') : ''}</div>`;
  return { title: 'Bildschirm', back: true, html: `<div class="card list">${t && !t.dd.cancelled ? z(`training|${t.key}|${t.wd}`, 'training', 'Nächstes Training', `${D.long(t.date)}${trainingPlanned(t.dd) ? '' : ', Ablauf fehlt noch'}`) : z('', 'training', 'Nächstes Training', 'Keins eingetragen')}${g ? z(`spiel|${g.id}`, 'trophy', 'Nächstes Spiel', `${shortOpp(g.opponent)}, ${D.long(g.date)}${mpHat(g) ? '' : ', Matchplan fehlt noch'}`) : z('', 'trophy', 'Nächstes Spiel', 'Keins eingetragen')}</div><p class="tiny mute imd">Zeigt nur, was alle Jungs sehen dürfen.</p>` };
}
Object.assign(window.AX, {
  kbOpen: el => kbSheet(el.dataset.v), kbSek: el => { try { localStorage.setItem('ca_kabine', JSON.stringify({ sek: +el.dataset.v })); } catch (_) { } $$('#sheet [data-a=kbSek]').forEach(b => { const an = b === el; b.classList.toggle('on', an); b.setAttribute('aria-pressed', an); }); },
  kbLos: async () => { await Sheet.close(); Kb.show(); }, kbGeh: el => { Kb.leise(); Kb.geh(+el.dataset.d); }, kbZu: () => Kb.close(), kbLauf: () => { Kb.lauf = !Kb.lauf; Kb.leise(); Kb.draw(); }, kbDreh: () => { Kb.dreh = !Kb.dreh; Kb.draw(); },
  kbPdf: () => { const S = UI.kb, n = `Kabine ${S.t}`.replace(/[^\wäöüÄÖÜß ]/g, ''), f = new File([kbQuer(() => paPdf(S.l, n))], n + '.pdf', { type: 'application/pdf' }), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); },
});
