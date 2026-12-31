'use strict';
/* Spielerakte (Version 5.12): Beobachten, acht Wochen im Blick, Reise, Feldkarte, Rückblick. Alles nur Trainerteam, nichts davon auf der Spieler-Seite.
   beob:<id> { player, date, k: Merkmal | Kopf-Verhalten 'kv…' | 'scan', v: 'u' | 'd', n, von, t }   einzelne Beobachtung nach Training oder Spiel.
     Pfeile zählen in devMarks() mit (zwei in eine Richtung = Vorschlag), eine Runde der „Themen der Woche“ ersetzen sie nicht.
   idp: stauf = Auftrag zur Stärke, l1–l3 = Messlatte (knapp, Ziel, stark), latteE = '1' | '2' | '3' erreicht, hilfe [{ id, d, v }] v: 1 gezeigt, 2 erinnert, 3 allein,
     halt [{ id, d, v }] = Nachfrage nach geschafftem Plan (HALT Tage), vorb/vorf = Vorbild-Link und Frage, sz { vor, nach } je { g: Spiel, s: Szene }
   devp.hist[].warum = Satz zu einer Level-Änderung · player.wieder / scout.wieder { t, d } = in einem halben Jahr noch einmal ansehen */
window.AX = window.AX || {};
const AK_TAGE = 56, HALT = [14, 42, 84], WIEDER = 182;
const KOPF = { kvball: 'Fordert nach einem Fehler sofort wieder den Ball', kvhilf: 'Baut einen Mitspieler auf', kvruhe: 'Bleibt nach einem Gegentor bei der Sache', kvweg: 'Läuft den Weg zurück, auch wenn es wehtut', kvtipp: 'Setzt einen Hinweis sofort um', kvfrag: 'Fragt nach oder bringt eine eigene Idee' };
const BEO = { i: null, t: 0, leer() { this.i = null; }, get() { const n = performance.now(); if (!this.i || n - this.t > 80 || n < this.t) { this.t = n; this.i = {}; for (const x of Store.all('beob')) (this.i[x.player] ||= []).push(x); } return this.i; } };
const beoVon = pid => (BEO.get()[pid] || []).slice().sort((a, b) => b.date.localeCompare(a.date));
const beoMarks = (pid, a, since) => (BEO.get()[pid] || []).filter(x => x.k === a && x.date > since).map(x => ({ d: x.date, v: x.v }));
const akL = k => (DEVA[k] || {}).l || KOPF[k] || k;
const akVor = d => { const n = D.diff(d, D.today()); return n < 1 ? 'heute' : n < 14 ? `vor ${cap(n, 'Tag', 'Tagen')}` : n < 70 ? `vor ${Math.round(n / 7)} Wochen` : `vor ${Math.round(n / 30)} Monaten`; };

// ── Beobachten: Spieler, Merkmal, Pfeil. Nach dem Training, nie am Platz ──
function beoSheet() {
  const S = UI.beo, p = S.p && Store.get(S.p), x = p && ipAkt(p.id);
  if (!p) return Sheet.open('Beobachtung', `<p class="small mute" style="margin:0 0 10px">Wer ist dir aufgefallen? Nach dem Training oder Spiel, ein bis drei Namen reichen.</p><div class="att-chips">${players().map(q => `<button class="attc pk" data-a="beoP" data-id="${esc(q.id)}">${esc(q.short || q.name)}</button>`).join('')}</div>`, '<button class="btn primary" data-a="closeSheet">Fertig</button>');
  const ks = [...new Set([x && x.ba, x && x.st, S.k && DEVA[S.k] && S.k].filter(Boolean))], heut = beoVon(p.id).filter(b => b.date === D.today());
  Sheet.open('Beobachtung', `<div class="row" style="margin-bottom:10px"><b class="grow" style="font-size:18px">${esc(p.short || p.name)}</b><button class="btn sm" data-a="beoP" data-id="">Anderer Spieler</button></div>
    <div class="sub">Was hast du gesehen?</div><div class="att-chips">${ks.map(k => `<button class="attc pk ${S.k === k ? 'on' : ''}" data-a="beoK" data-k="${k}">${esc(akL(k))}</button>`).join('')}<select class="akse" data-beok="1" aria-label="Anderes Merkmal"><option value="">Anderes …</option>${devK(p.id).map(k => `<option value="${k}">${esc(akL(k))}</option>`).join('')}</select></div>
    ${S.k && DEVA[S.k] ? `<p class="tpn">${esc(BEOB[S.k] || '')}</p><div class="akud"><button data-a="beoV" data-v="u">↑ Besser als sonst</button><button data-a="beoV" data-v="d">↓ Schwächer als sonst</button></div>` : ''}
    <div class="sub">Kopf: Was hat er getan?</div><div class="akko">${Object.entries(KOPF).map(([k, l]) => { const an = heut.some(b => b.k === k); return `<button class="${an ? 'on' : ''}" data-a="beoKopf" data-k="${k}" aria-pressed="${an}">${an ? '✓ ' : ''}${esc(l)}</button>`; }).join('')}</div>
    ${mehr('scan', 'Schulterblick zählen', `<p class="small mute" style="margin:0 0 8px">Einer schaut zwei Minuten nur ihn an und macht Striche: Wie oft kam der Ball, wie oft hat er vorher geschaut?</p><div class="two"><div class="f"><label for="sc-n">Ball bekommen</label><input id="sc-n" type="number" inputmode="numeric" min="1" max="99"></div><div class="f"><label for="sc-v">Vorher geschaut</label><input id="sc-v" type="number" inputmode="numeric" min="0" max="99"></div></div><button class="btn sm" data-a="beoScan">Eintragen</button>`)}
    ${heut.length ? `<div class="sub">Heute eingetragen</div>${heut.map(b => `<div class="sog"><div class="grow"><b>${esc(b.k === 'scan' ? `${b.v} von ${b.n} mal geschaut` : (b.v === 'u' && DEVA[b.k] ? '↑ ' : b.v === 'd' ? '↓ ' : '') + akL(b.k))}</b></div><button class="iconbtn" data-a="beoDel" data-id="${esc(b.id)}" aria-label="Zurücknehmen">${icon('trash')}</button></div>`).join('')}` : ''}`, '<button class="btn primary" data-a="closeSheet">Fertig</button>');
}
const beoPut = part => { const r = Store.put(uid('beob'), 'beob', { player: UI.beo.p, date: D.today(), ...part }); BEO.leer(); return r !== false; };

// ── Alles, was in acht Wochen beobachtet wurde, ohne Vergleich mit anderen ──
function akMarks(pid, tage = AK_TAGE) {
  const von = D.add(D.today(), -tage), o = []; for (const k of devK(pid)) for (const m of [...rdMarks(pid, k, von), ...devChecks(pid).filter(c => c.period > von).map(c => ({ d: c.period, v: (c.t || {})[k] || 's' }))]) o.push({ k, ...m }); return o;
}
// Wann wurde ein Merkmal zuletzt angeschaut?
function akGeprueft(pid) {
  const dp = devP(pid) || {}, o = {}, set = (k, d) => { if (d && d > (o[k] || '')) o[k] = d; };
  for (const k of devK(pid)) { set(k, dp.start); for (const m of rdMarks(pid, k, '')) set(k, m.d); } for (const c of devChecks(pid)) for (const k of devK(pid)) set(k, c.period); for (const h of dp.hist || []) set(h.a, h.date); return o;
}
const ECKEN = [['tt', 'Technik und Taktik'], ['kor', 'Körper'], ['kopf', 'Kopf'], ['mit', 'Miteinander']];
const eckeVon = k => ['acc', 'spd', 'end', 'str', 'mob', 'react'].includes(k) ? 'kor' : ['lead', 'com', 'kvhilf', 'kvfrag'].includes(k) ? 'mit' : KOPF[k] || ['mut', 'nerv', 'conc', 'eff', 'learn'].includes(k) ? 'kopf' : 'tt';
function akWochen(pid) {
  const M = akMarks(pid), von = D.add(D.today(), -AK_TAGE), B = beoVon(pid).filter(b => b.date > von), G = akGeprueft(pid), dp = devP(pid) || {}, net = {}; for (const m of M) net[m.k] = (net[m.k] || 0) + (m.v === 'u' ? 1 : m.v === 'd' ? -1 : 0);
  const auf = Object.keys(net).filter(k => net[k] > 0), ab = Object.keys(net).filter(k => net[k] < 0), gl = Object.keys(net).filter(k => !net[k]), z = (l, i, c) => l.length ? `<p class="akz" style="--c:${c}"><b>${i}</b>${l.map(k => esc(akL(k))).join(', ')}</p>` : '';
  const e = {}; for (const m of [...M, ...B.filter(b => KOPF[b.k])]) e[eckeVon(m.k)] = (e[eckeVon(m.k)] || 0) + 1; const mx = Math.max(1, ...Object.values(e)), leer = ECKEN.filter(([k]) => !e[k]);
  const v4 = D.add(D.today(), -28), lob = M.filter(m => m.v === 'u' && m.d > v4).length + Store.all('game').filter(g => g.date > v4 && (g.lob || {})[pid]).length + akBest(pid, v4), krit = M.filter(m => m.v === 'd' && m.d > v4).length;
  const alt = devK(pid).filter(k => (dp.lv || {})[k] && (!G[k] || D.diff(G[k], D.today()) > AK_TAGE)), kf = {}; for (const b of B) if (KOPF[b.k]) kf[b.k] = (kf[b.k] || 0) + 1; const sc = beoVon(pid).filter(b => b.k === 'scan').slice(0, 3);
  return `${Object.keys(net).length ? `${z(auf, '↑', '#15803d')}${z(gl, '→', '#5b6475')}${z(ab, '↓', '#b45309')}` : '<p class="small mute">In den letzten acht Wochen noch nichts beobachtet.</p>'}
    <div class="ake">${ECKEN.map(([k, l]) => `<div><span>${l}</span><i><b style="width:${Math.round((e[k] || 0) / mx * 100)}%"></b></i></div>`).join('')}</div>${leer.length && leer.length < 4 ? `<p class="tpn">Noch nichts zu ${leer.map(x => x[1]).join(' und ')}. Achte beim nächsten Training darauf.</p>` : ''}
    <p class="tpn"><b>Vier Wochen:</b> ${lob}× Lob, ${krit}× Kritik notiert.${krit >= 3 && krit > lob * 2 ? ' Such beim nächsten Training etwas Gutes.' : ''}</p>${Object.keys(kf).length ? `<p class="tpn"><b>Kopf:</b> ${Object.entries(kf).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(KOPF[k])}${n > 1 ? ` (${n}×)` : ''}`).join(' · ')}</p>` : ''}${sc.length ? `<p class="tpn"><b>Schulterblick:</b> ${sc.map(b => `${b.v} von ${b.n} (${D.short(b.date)})`).join(', ')}</p>` : ''}
    ${alt.length ? `<p class="tpn"><b>Lange nicht geprüft:</b> ${alt.slice(0, 6).map(k => `${esc(akL(k))}${G[k] ? ` (${akVor(G[k])})` : ''}`).join(', ')}${alt.length > 6 ? ` und ${alt.length - 6} weitere` : ''}</p>` : ''}${akWarum(pid)}`;
}
const akBest = (pid, von) => { let n = 0; for (const w of Store.all('week')) { const k = w.id.replace(/^.*week:/, ''); if (!/^\d{4}-W\d\d$/.test(k)) continue; for (const [d, x] of Object.entries(w.days || {})) if (x && (x.best || []).includes(pid) && D.add(D.fromKey(k), d - 1) > von) n++; } return n; };
// Zu jeder Level-Änderung darf ein Satz stehen
const akWarum = pid => { const l = ((devP(pid) || {}).hist || []).map((h, i) => ({ ...h, i })).filter(h => h.a && h.date).slice(-3).reverse(); return l.length ? `<div class="sub">Zuletzt geändert</div>${l.map(h => `<div class="sog"><div class="grow"><b>${esc(akL(h.a))} ${h.to > h.from ? '↑' : '↓'}</b><small>${D.short(h.date)}${h.warum ? ` · ${esc(h.warum)}` : ''}</small></div>${ROLE === 'viewer' ? '' : `<button class="btn sm" data-a="akWarum" data-id="${esc(pid)}" data-i="${h.i}">${h.warum ? 'Ändern' : 'Warum?'}</button>`}</div>`).join('')}` : ''; };

// ── Reise: alles in der richtigen Reihenfolge, füllt sich von selbst ──
const RE_ART = { alles: 'Alles', spiel: 'Spiele', ziel: 'Ziele', lob: 'Lob', gespr: 'Gespräche' };
function akReise(pid) {
  const o = [], add = (d, a, i, t) => d && d <= D.today() && o.push({ d, a, i, t });
  for (const g of Store.all('game').filter(g => !g.cancelled && g.date <= D.today())) {
    const st = (g.start11 || []).includes(pid), sq = (g.squad || []).includes(pid), tore = (g.tl || []).filter(e => e.t === 'goal' && e.side === 'f' && e.who === pid).length, m = minDa(g) ? minutesOf(g).mins[pid] : null;
    if (st || sq) add(g.date, 'spiel', 'trophy', `${shortOpp(g.opponent)}${hasRes(g) ? ' ' + resText(g) : ''}: ${st ? 'Startelf' : 'im Kader'}${m ? `, ${Math.round(m)} Minuten` : ''}${tore ? `, ${cap(tore, 'Tor', 'Tore')}` : ''}`); if ((g.lob || {})[pid]) add(g.date, 'lob', 'star', g.lob[pid]);
  }
  for (const x of ipOf(pid)) { add(x.date, 'ziel', 'flag', `Neuer Plan: ${akL(x.ba)}${x.ziel ? `. „${x.ziel}“` : ''}`); if (x.fazit) add(x.ende, 'ziel', 'flag', `${akL(x.ba)}: ${(FOK[x.fazit] || [''])[0]}`); for (const h of x.halt || []) add(h.d, 'ziel', 'flag', `Hält ${akL(x.ba)} noch? ${(FOK[h.v] || [''])[0]}`); }
  for (const t of gsOf(pid)) add(t.date, 'gespr', 'chat', t.kurz ? 'Kurz gesprochen' : `Gespräch${t.ziel ? `: ${t.ziel}` : ''}`);
  for (const b of beoVon(pid)) if (KOPF[b.k] || b.v === 'u' && b.k !== 'scan') add(b.date, 'lob', 'star', KOPF[b.k] || `${akL(b.k)}: besser als sonst`);
  for (const h of (devP(pid) || {}).hist || []) if (h.a && h.to > h.from) add(h.date, 'ziel', 'star', `${akL(h.a)} ist besser geworden${h.warum ? `. ${h.warum}` : ''}`);
  for (const w of Store.all('week')) { const k = w.id.replace(/^.*week:/, ''); if (!/^\d{4}-W\d\d$/.test(k)) continue; for (const [d, x] of Object.entries(w.days || {})) if (x && (x.best || []).includes(pid)) add(D.add(D.fromKey(k), d - 1), 'lob', 'star', 'Stark im Training'); }
  return o.sort((a, b) => b.d.localeCompare(a.d));
}
function reiseHtml(pid) {
  const f = RE_ART[UI.reF] ? UI.reF : 'alles', a = akReise(pid), l = a.filter(x => f === 'alles' || x.a === f), n = UI.reN === pid ? 400 : 12; let mon = '';
  return `<div class="chips">${Object.entries(RE_ART).map(([k, t]) => `<button class="chip ${f === k ? 'on' : ''}" data-a="reF" data-v="${k}" data-id="${esc(pid)}">${t}</button>`).join('')}</div><div class="akr">${l.slice(0, n).map(x => { const m = `${MONTHS[+x.d.slice(5, 7) - 1]} ${x.d.slice(0, 4)}`, k = m === mon ? '' : `<h4>${m}</h4>`; mon = m; return `${k}<p><span>${D.short(x.d)}</span>${icon(x.i)}<b>${esc(x.t)}</b></p>`; }).join('') || '<p class="small mute">Noch nichts eingetragen.</p>'}</div>${l.length > n ? `<button class="btn sm block" data-a="reN" data-id="${esc(pid)}">Alle ${l.length} zeigen</button>` : ''}`;
}

// ── Feldkarte: wo hat er gespielt? 3 Spalten, 5 Reihen, aus Aufstellung und Minuten ──
function akRaum(pid) {
  const Z = Array(15).fill(0), idx = q => Math.min(4, Math.max(0, Math.floor(q.y / 20))) * 3 + Math.min(2, Math.max(0, Math.floor(q.x / 33.34))); let n = 0;
  for (const g of Store.all('game')) {
    if (g.cancelled || g.date > D.today() || !hasRes(g) || !zaehlt(g.date) || !Object.keys(g.lineup || {}).length) continue; const lu = lineupOf(g), M = minutesOf(g), sub = (g.subs || []).find(s => s.in === pid), pos = lu[pid] || (sub && lu[sub.out]), m = M.mins[pid] ?? (lu[pid] ? M.len : 0); if (!pos || !m) continue; Z[idx(pos)] += m; n++;
  }
  return { Z, n };
}
function raumHtml(pid) {
  const { Z, n } = akRaum(pid), mx = Math.max(1, ...Z); if (!n) return ''; const s = Z.reduce((a, b) => a + b, 0), i = Z.indexOf(Math.max(...Z)), wo = `${['ganz vorn', 'vorn', 'in der Mitte', 'hinten', 'ganz hinten'][Math.floor(i / 3)]}${['  links', '', ' rechts'][i % 3].replace('  ', ' ')}`;
  return mehr('raum', 'Wo er gespielt hat', `<svg class="akf" viewBox="0 0 90 120" role="img" aria-label="Feldkarte, am meisten ${wo}"><rect width="90" height="120" rx="4" fill="#1f7a47"/>${Z.map((v, k) => `<rect x="${k % 3 * 30}" y="${Math.floor(k / 3) * 24}" width="30" height="24" fill="#ffd166" opacity="${(v / mx * .85).toFixed(2)}"/>${v ? `<text x="${k % 3 * 30 + 15}" y="${Math.floor(k / 3) * 24 + 15}" text-anchor="middle" font-size="7" font-weight="800" fill="${v / mx > .45 ? '#2b2100' : '#fff'}">${Math.round(v / s * 100)} %</text>` : ''}`).join('')}<g fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".6"><rect x="1" y="1" width="88" height="118" rx="3"/><path d="M1 60H89M24 1v15h42V1M24 119v-15h42v15"/><circle cx="45" cy="60" r="11"/></g></svg><p class="tpn">Aus ${cap(n, 'Aufstellung', 'Aufstellungen')}. Oben ist das gegnerische Tor. Am meisten war er ${wo}. Ein leerer Raum ist ein guter Rollen-Test fürs nächste Testspiel.</p>`, `Am meisten ${wo}`);
}

// ── Rückblick zum Aufdecken, im Gespräch: erst rät er, dann tippt ihr ──
function akWrap(pid, von) {
  const p = Store.get(pid), t = D.today(), n = p.short || p.name, G = Store.all('game').filter(g => !g.cancelled && g.date >= von && g.date <= t && hasRes(g)), k = [], add = (f, a, s) => k.push({ f, a, s });
  const tr = beteiligungData().tr.filter(x => x.date >= von), da = tr.filter(x => !x.ab.has(pid)).length; if (tr.length) add('Wie oft warst du im Training?', `${da} von ${tr.length}`, da === tr.length ? 'Kein einziges verpasst.' : 'Jedes davon hat dich weitergebracht.');
  const mit = G.filter(g => minDa(g) && (minutesOf(g).mins[pid] || 0) > 0), min = Math.round(mit.reduce((s, g) => s + minutesOf(g).mins[pid], 0)); if (mit.length) add('Wie viele Minuten hast du gespielt?', `${min} Minuten`, `in ${cap(mit.length, 'Spiel', 'Spielen')}`);
  const to = G.reduce((s, g) => s + (g.tl || []).filter(e => e.t === 'goal' && e.side === 'f' && e.who === pid).length, 0); if (to) add('Wie viele Tore hast du gemacht?', cap(to, 'Tor', 'Tore'), '');
  const hoch = [...new Set(((devP(pid) || {}).hist || []).filter(h => h.date >= von && h.to > h.from).map(h => akL(h.a)))], ok = ipOf(pid).filter(x => x.fazit === 'ja' && x.ende >= von).map(x => akL(x.ba)), bes = [...new Set([...ok, ...hoch])].slice(0, 4); if (bes.length) add('Was kannst du heute besser als damals?', bes.join(', '), 'Das haben wir gesehen und aufgeschrieben.');
  const lob = [...G.filter(g => (g.lob || {})[pid]).map(g => g.lob[pid]), ...beoVon(pid).filter(b => b.date >= von && KOPF[b.k]).map(b => KOPF[b.k])][0], bst = akBest(pid, D.add(von, -1)); if (lob || bst) add('Was fanden wir Trainer stark?', lob || `${bst}× stark im Training`, lob && bst ? `Und ${bst}× stark im Training.` : '');
  const x = ipAkt(pid); add('Und dein Satz fürs nächste Stück?', x && x.ziel ? `„${x.ziel}“` : 'Den schreibst du jetzt.', x ? `Daran arbeitest du gerade: ${akL(x.ba)}` : ''); return { n, k };
}
function wrapSheet() {
  const S = UI.wrap, W = akWrap(S.p, S.von); Sheet.open(`Rückblick mit ${W.n}`, `<p class="small mute" style="margin:0 0 10px">Lass ihn zuerst raten, dann tippt er selbst auf die Karte.</p>${chips(S.w.map(([v, l]) => [v, l]), S.von, 'wrapVon')}<div class="akw">${W.k.map((x, i) => S.auf.includes(i) ? `<div class="auf"><small>${esc(x.f)}</small><b>${esc(x.a)}</b><span>${esc(x.s)}</span></div>` : `<button data-a="wrapAuf" data-i="${i}"><small>Karte ${i + 1}</small><b>${esc(x.f)}</b><span>Antippen zum Aufdecken</span></button>`).join('')}</div>`, `<button class="btn" data-a="wrapText">Als Text</button><button class="btn primary" data-a="closeSheet">Fertig</button>`);
}

// ── Blöcke in der Akte ──
function akMehr(pid) {
  const p = Store.get(pid), ro = ROLE === 'viewer', id = `data-id="${esc(pid)}"`, w = p.wieder;
  return `<div class="akm">${ro ? '' : `<button class="btn block" data-a="beoOpen" ${id}>${icon('eye')} Beobachtung eintragen</button>`}${devP(pid) ? mehr('ak8', 'Die letzten acht Wochen', akWochen(pid), 'Nur mit sich selbst verglichen') : ''}${mehr('akre', 'Seine Reise', reiseHtml(pid), 'Spiele, Ziele, Lob und Gespräche')}
    ${ro ? '' : mehr('akwz', 'Werkzeuge', `<div class="akb"><button class="btn" data-a="wrapOpen" ${id}>Rückblick zum Aufdecken</button><button class="btn" data-a="akMut" ${id}>Seine besten Szenen schicken</button><button class="btn" data-a="akWieder" ${id}>${w ? `Wieder ansehen ab ${D.short(D.add(w.d, WIEDER))}` : 'In einem halben Jahr neu ansehen'}</button><button class="btn" data-a="akAb" ${id}>Guter Abschied</button></div>`, 'Rückblick, Szenen, Abschied')}</div>`;
}

// ── Im Entwicklungsplan ──
const HILFE = { 1: 'Gezeigt', 2: 'Erinnert', 3: 'Allein' };
const akSzenen = pid => vidGames().flatMap(g => (vidOf(g).scenes || []).filter(s => (s.players || []).includes(pid)).map(s => ({ g, s, l: webUrl(s.url) || webUrl(vidOf(g).url) })));
const akSz = q => { const g = q && Store.get(q.g), s = g && (vidOf(g).scenes || []).find(x => x.id === q.s); return s ? { g, s, l: webUrl(s.url) || webUrl(vidOf(g).url) } : null; };
function akPlan(p, x) {
  const id = `data-id="${esc(x.id)}"`, ro = ROLE === 'viewer' || !!x.fazit, h = (x.hilfe || []).slice(-6), lat = [['1', x.l1, 'Knapp'], ['2', x.l2, 'Ziel'], ['3', x.l3, 'Stark']].filter(q => q[1]), sz = [['vor', 'Anfang'], ['nach', 'Heute']].map(([k, l]) => [k, l, akSz((x.sz || {})[k])]), hat = akSzenen(p.id).length;
  return `${x.stauf ? ipZeile('star', `Seine Stärke zeigen: ${akL(x.st)}`, x.stauf) : ''}
    ${ro && !h.length ? '' : `<div class="sub">Wie viel Hilfe braucht er noch?</div>${ro ? '' : `<div class="ipq">${Object.entries(HILFE).map(([v, l]) => `<button style="--c:${['', '#d2544a', '#ca8a04', '#15803d'][v]}" class="${h.some(q => q.d === D.today() && String(q.v) === v) ? 'on' : ''}" data-a="akHilfe" ${id} data-v="${v}">${l}</button>`).join('')}</div>`}${h.length ? `<p class="tpn">Bisher: ${h.map(q => `${HILFE[q.v].toLowerCase()} (${D.short(q.d)})`).join(', ')}</p>` : ''}`}
    ${lat.length ? `<div class="sub">Daran messen wir es</div><div class="akl">${lat.map(([v, t, l]) => `<button class="${x.latteE === v ? 'on' : ''}" ${ro ? 'disabled' : `data-a="akLatte" ${id} data-v="${v}"`} aria-pressed="${x.latteE === v}"><small>${l}</small>${esc(t)}</button>`).join('')}</div>` : ''}
    ${webUrl(x.vorb) ? `<div class="sub">Sein Vorbild</div><p class="tpn"><a class="link" href="${esc(webUrl(x.vorb))}" target="_blank" rel="noopener">Szene ansehen</a>${x.vorf ? ` · Frage: ${esc(x.vorf)}` : ''}</p>` : ''}
    ${sz.some(q => q[2]) || (hat && !ro) ? `<div class="sub"><span class="grow">Szenen: Anfang und heute</span>${ro ? '' : `<button class="link" data-a="akSzW" ${id}>Wählen</button>`}</div>${sz.map(([, l, q]) => q ? `<p class="tpn"><b>${l}:</b> ${q.l ? `<a class="link" href="${esc(q.l)}" target="_blank" rel="noopener">${esc(q.s.title)}</a>` : esc(q.s.title)} (${esc(shortOpp(q.g.opponent))}${q.s.at ? `, ${esc(q.s.at)}` : ''})</p>` : '').join('')}` : ''}`;
}
// Ein Ziel braucht eine Lage und etwas, das man sehen kann. Die Frist sind die sechs Wochen
const zsFehlt = t => { t = String(t || '').trim(); if (!t) return ''; if (!/\b(wenn|sobald|bei|beim|nach|vor|unter|im|in|gegen|jede[rsmn]?|pro)\b/i.test(t)) return 'Es fehlt, wann das passieren soll. Zum Beispiel: „wenn ich den Ball bekomme …“'; if (/\b(besser|mehr|gut|schneller|stärker)\b/i.test(t) && !/\d|\b(zwei|drei|vier|fünf|zehn)/i.test(t)) return 'Was sieht man dann? „Besser“ kann man nicht zählen. Zum Beispiel: „dreimal“ oder „mit links“.'; return t.split(/\s+/).length < 4 ? 'Noch etwas genauer: Was tut er dann?' : 'ok'; };
const zsHin = t => { const f = zsFehlt(t); return f === 'ok' ? '<span class="ok">✓ Klar: Das kann man sehen. Frist sind die sechs Wochen.</span>' : f ? esc(f) : 'Frag ihn erst selbst. Ein gutes Ziel sagt, wann und was man sieht.'; };
const akForm = S => `<p class="tpn" id="zs-hin">${zsHin(S.ziel)}</p>${mehr('akipf', 'Stärke, Messlatte, Vorbild', `<div class="f"><label for="ip-stauf">Seine Stärke „${esc(akL(S.st))}“ im Spiel zeigen</label><textarea id="ip-stauf" data-ip="stauf" rows="2" placeholder="${esc((AUFTRAG[S.st] || [])[2] || '')}">${esc(S.stauf || '')}</textarea></div>
    <div class="sub"><span class="grow">Woran messen wir es?</span><button class="link" data-a="akLatV">Vorschlag</button></div>${[['l1', 'Knapp'], ['l2', 'Ziel'], ['l3', 'Stark']].map(([k, l]) => `<div class="f"><label for="ip-${k}">${l}</label><input type="text" id="ip-${k}" data-ip="${k}" value="${esc(S[k] || '')}"></div>`).join('')}
    <div class="f"><label for="ip-vorb">Vorbild: Link zu einer Szene</label><input type="url" id="ip-vorb" data-ip="vorb" value="${esc(S.vorb || '')}" placeholder="https://"></div><div class="f"><label for="ip-vorf">Eine Frage dazu</label><input type="text" id="ip-vorf" data-ip="vorf" value="${esc(S.vorf || '')}" placeholder="Was macht er, bevor der Ball kommt?"></div>`, 'Freiwillig')}`;
// Ursache testen statt raten: ein Versuch von zwei Minuten
const VERSUCH = { vis: 'Nimm den Gegner weg. Klappt es jetzt, fehlt der Blick, nicht die Technik.', ctrl: 'Spiel ihm den Ball ganz ruhig zu. Klappt es dann, liegt es am ersten Kontakt.', posb: 'Stell ihn einmal richtig hin. Klappt es dann, liegt es am Stellungsspiel.', posn: 'Zeig ihm vorher seinen Platz. Klappt es dann, steht er sonst falsch.', mut: 'Lass ihn dasselbe ohne Zuschauer und Punkte versuchen. Klappt es dann, fehlt der Mut.', nerv: 'Einmal ohne Druck, einmal mit Countdown. Der Unterschied zeigt es dir.', fs: 'Lass ihn mit ruhendem Ball schießen oder passen. Geht das auch nicht, ist es die Technik.', acc: 'Ein Rennen über fünf Meter ohne Ball. Verliert er schon da, ist es der Antritt.', conc: 'Frag ihn mittendrin, was gerade ansteht. Weiß er es nicht, ist es die Konzentration.', dec: 'Sag ihm vorher die Lösung. Klappt es dann, liegt es an der Entscheidung.', mob: 'Tiefe Kniebeuge, Fersen am Boden. Kommt er nicht runter, fehlt Beweglichkeit.', str: 'Schulter an Schulter ohne Ball. Kippt er, fehlt Kraft.', react: 'Lass einen Ball fallen, er fängt ihn. Kommt er zu spät, ist es die Reaktion.', d1: 'Lass ihn nur stellen, nicht zugreifen. Bleibt er dran, war es Ungeduld.', com: 'Gib ihm ein einziges Kommando als Aufgabe. Klappt es dann, fehlte nur der Anlass.', end: 'Schau auf die ersten und die letzten zehn Minuten. Fällt es nur am Ende ab, ist es die Ausdauer.', eff: 'Mach einen kleinen Wettkampf daraus. Klappt es dann, fehlte der Reiz.', anti: 'Sag ihm vorher, wohin der Ball kommt. Klappt es dann, liest er es sonst zu spät.' };
const akVersuch = l => { const v = l.filter(k => VERSUCH[k]); return v.length ? `<details class="aks"><summary>Zwei-Minuten-Test: Was ist es wirklich?</summary>${v.map(k => `<p><b>${esc(akL(k))}:</b> ${esc(VERSUCH[k])}</p>`).join('')}</details>` : ''; };

// ── Hält es noch? Geschaffte Ziele kommen nach 2, 6 und 12 Wochen einmal zurück ──
const haltOffen = () => { const t = D.today(), l = []; for (const p of players()) { const x = ipOf(p.id).filter(q => q.fazit === 'ja' && q.ende)[0]; if (!x) continue; const n = (x.halt || []).length; if (n < HALT.length && !(x.halt || []).some(h => h.v === 'nein') && D.diff(x.ende, t) >= HALT[n]) l.push({ p, x, n }); } return l.sort((a, b) => a.x.ende.localeCompare(b.x.ende)).slice(0, 2); };
const haltHtml = () => haltOffen().map(({ p, x }) => `<div class="akh"><b>${esc(p.short || p.name)}: ${esc(akL(x.ba))}</b><small>Geschafft am ${D.short(x.ende)} Erinnere ihn vorher nicht, schau nur hin.</small><div class="ipq">${Object.entries(FOK).map(([k, [, c]]) => `<button style="--c:${c}" data-a="haltSet" data-id="${esc(x.id)}" data-v="${k}">${{ ja: 'Hält', teils: 'Teilweise', nein: 'Weg' }[k]}</button>`).join('')}</div></div>`).join('');

// ── Fürs ganze Team, unter Entwicklung ──
function akTeam() {
  const ps = players(), mitM = ps.filter(p => p.bmonth), T = imTrain(), null0 = ps.filter(p => { const m = imMinuten(p.id, T); return m && m.sicher && !m.n; }), wi = akWiederDa(); let h = '';
  if (mitM.length >= ps.length * .8 && ps.length >= 12) { const q = l => l.length ? Math.round(l.filter(p => ['top', 'good'].includes(p.tier)).length / l.length * 100) : 0, a = mitM.filter(p => p.bmonth <= 6), b = mitM.filter(p => p.bmonth > 6), x = q(a), y = q(b); if (a.length >= 4 && b.length >= 4) h += mehr('akbf', 'Schaut ihr fair auf die Jüngeren?', `<p class="tpn">Im ersten Halbjahr geboren: ${a.length} Jungs, ${x} % davon sind hoch eingestuft. Im zweiten Halbjahr: ${b.length} Jungs, ${y} %.</p><p class="tpn">${x - y >= 20 ? 'Der Abstand ist groß. Oft sind die Älteren nur körperlich weiter. Schau dir die Jüngeren beim nächsten Training gezielt noch einmal an.' : 'Kein auffälliger Abstand.'}</p>`, x - y >= 20 ? 'Es lohnt sich, noch einmal hinzusehen' : 'Kein auffälliger Abstand'); }
  if (null0.length) h += mehr('ak0', 'Kamen zuletzt kaum an ihr Ziel', `<p class="tpn">In den letzten zwei Wochen war keine Übung dabei, die zu ihrer Baustelle passt. Plant ein Individualfenster ein.</p><div class="att-chips">${null0.map(p => `<button class="attc" data-a="ipOpen" data-id="${esc(p.id)}">${esc(p.short || p.name)}</button>`).join('')}</div>`, `${cap(null0.length, 'Spieler', 'Spieler')} ohne passende Übung`);
  if (wi.length) h += mehr('akwi', 'Wieder ansehen', wi.map(x => `<div class="sog"><div class="grow"><b>${esc(x.x.short || x.x.name)}</b><small>${esc(x.x.wieder.t || 'Noch einmal genau hinschauen')}</small></div><button class="btn sm" data-a="akWiederOk" data-id="${esc(x.x.id)}" data-k="${x.k}">Angesehen</button></div>`).join(''), cap(wi.length, 'Spieler', 'Spieler'));
  return h ? sec('Fürs ganze Team') + h : '';
}
const akWiederDa = () => [...players().map(x => ({ x, k: 'player' })), ...Store.all('scout').map(x => ({ x, k: 'scout' }))].filter(q => q.x.wieder && q.x.wieder.d && D.diff(q.x.wieder.d, D.today()) >= WIEDER);
const akJetzt = add => { if (ROLE === 'viewer') return; const w = akWiederDa()[0]; if (w) add(6, 'eye', `Wieder ansehen: ${w.x.short || w.x.name}`, w.x.wieder.t || 'Ein halbes Jahr ist um', 'data-a="open" data-h="#/mehr/weg"', 'Ansehen'); };

const wrapWahl = () => { const s = statVon(), ph = phaseAt(D.today()), hr = `${seasonY()}-07-01`; return [...new Map([[ph ? ph.start : '', 'Dieser Zyklus'], [s || '', 'Seit Januar'], [hr, 'Ganze Saison']].filter(x => x[0] && x[0] <= D.today())).entries()]; };
Object.assign(window.AX, {
  beoOpen: el => { UI.beo = { p: el.dataset.id || '', k: '' }; const x = UI.beo.p && ipAkt(UI.beo.p); if (x) UI.beo.k = x.ba; beoSheet(); },
  beoP: el => { const x = el.dataset.id && ipAkt(el.dataset.id); UI.beo = { p: el.dataset.id, k: x ? x.ba : '' }; beoSheet(); },
  beoK: el => { UI.beo.k = el.dataset.k; beoSheet(); },
  beoV: el => { if (!beoPut({ k: UI.beo.k, v: el.dataset.v })) return; if (navigator.vibrate) navigator.vibrate(12); toast('Notiert'); beoSheet(); },
  beoKopf: el => { const k = el.dataset.k, da = beoVon(UI.beo.p).find(b => b.k === k && b.date === D.today()); if (da) { Store.remove(da.id); BEO.leer(); } else if (!beoPut({ k, v: 'u' })) return; beoSheet(); },
  beoScan: () => { const n = +$('#sc-n').value, v = +$('#sc-v').value; if (!n || v > n || v < 0) return toast('Bitte beide Zahlen eintragen'); if (beoPut({ k: 'scan', n, v })) { toast('Notiert'); beoSheet(); } },
  beoDel: el => { Store.remove(el.dataset.id); BEO.leer(); beoSheet(); },
  reF: el => { UI.reF = el.dataset.v; mehrAuf('akre', true); devPlayerView(el.dataset.id, 'entw'); }, reN: el => { UI.reN = el.dataset.id; mehrAuf('akre', true); devPlayerView(el.dataset.id, 'entw'); },
  akWarum: el => { const { id, i } = el.dataset, h = ((devP(id) || {}).hist || [])[i]; if (!h) return; openForm({ title: `${akL(h.a)}: Warum geändert?`, value: { t: h.warum || '' }, fields: [{ k: 't', l: 'Ein Satz reicht', auto: true }], onSave: async v => { const p = { ...devP(id) }; p.hist = p.hist.map((x, j) => j === +i ? { ...x, warum: v.t } : x); Store.put('devp:' + id, 'devp', p); await Sheet.close(); devPlayerView(id, 'entw'); } }); },
  wrapOpen: el => { const w = wrapWahl(); UI.wrap = { p: el.dataset.id, von: (w.find(x => x[1] === 'Seit Januar') || w[0])[0], w, auf: [] }; wrapSheet(); },
  wrapVon: el => { UI.wrap.von = el.dataset.v; UI.wrap.auf = []; wrapSheet(); }, wrapAuf: el => { UI.wrap.auf.push(+el.dataset.i); if (navigator.vibrate) navigator.vibrate(12); wrapSheet(); },
  wrapText: () => { const W = akWrap(UI.wrap.p, UI.wrap.von); textSheet('Rückblick', `${W.n}, dein Rückblick:\n\n${W.k.map(x => `${x.f}\n${x.a}${x.s ? ` ${x.s}` : ''}`).join('\n\n')}`, 'Lies ihn einmal durch, bevor du ihn schickst.'); },
  akMut: el => { const p = Store.get(el.dataset.id), l = akSzenen(p.id).filter(q => q.s.kind === 'gut').slice(0, 5); if (!l.length) return toast('Noch keine Szene mit „Gut gemacht“ und seinem Namen in der Videoanalyse', 3200); textSheet('Seine besten Szenen', `Hi ${p.short || p.name}, schau mal, was du kannst:\n\n${l.map(q => `⭐ ${q.s.title}, gegen ${shortOpp(q.g.opponent)}${q.s.at ? ` bei ${q.s.at}` : ''}${q.l ? `\n${q.l}` : ''}`).join('\n\n')}\n\nGenau das wollen wir wieder sehen.`, 'Gut nach einer Pause oder einer schwachen Phase. Drei reichen, den Rest einfach löschen.'); },
  akWieder: el => { const id = el.dataset.id, k = Store.items.get(id).kind, w = Store.data(id).wieder || {}; openForm({ title: 'In einem halben Jahr neu ansehen', value: { t: w.t || '' }, fields: [{ k: 't', l: 'Worauf willst du dann schauen?', auto: true, ph: 'z. B. noch klein, aber sehr clever' }], onSave: async v => { Store.patch(id, k, { wieder: { t: v.t, d: D.today() } }); await Sheet.close(); toast('Kommt von selbst wieder'); render(); }, onDelete: w.d ? async () => { Store.patch(id, k, { wieder: null }); await Sheet.close(); render(); } : null }); },
  akWiederOk: el => { const { id, k } = el.dataset; Store.patch(id, k, { wieder: { ...(Store.data(id).wieder || {}), d: D.today() } }); toast('In einem halben Jahr wieder'); render(); },
  akAb: el => { const p = Store.get(el.dataset.id), W = akWrap(p.id, `${seasonY()}-07-01`), dp = devP(p.id), st = dp ? devK(p.id).filter(k => (dp.lv || {})[k]).sort((a, b) => dp.lv[b] - dp.lv[a]).slice(0, 3).map(akL) : [], tr = W.k.find(x => /Training/.test(x.f));
    textSheet('Guter Abschied', `Lieber ${p.short || p.name},\n\ndanke für die Zeit mit dir in unserer Mannschaft.${tr ? ` Du warst ${tr.a} Mal im Training dabei.` : ''}\n\n${st.length ? `Das nimmst du mit: ${st.join(', ')}. Das kannst du, und das kann dir keiner nehmen.\n\n` : ''}Wir helfen dir gern beim nächsten Verein. Ruf uns an, wenn du etwas brauchst.\n\nDein Trainerteam`, '<b>So läuft das Gespräch:</b> Sag es ihm selbst und zuerst, vor allen anderen. Sag die Entscheidung im ersten Satz. Nenne einen ehrlichen Grund, kein Vergleich mit anderen. Hör zu. Frag, wie ihr beim nächsten Verein helft. Den Brief gibst du ihm danach, bitte vorher anpassen.'); },
  akHilfe: el => { const x = Store.data(el.dataset.id), v = +el.dataset.v, t = D.today(), da = (x.hilfe || []).find(h => h.d === t); Store.patch(el.dataset.id, 'idp', { hilfe: [...(x.hilfe || []).filter(h => h.d !== t), ...(da && da.v === v ? [] : [{ id: lvId(), d: t, v }])] }); ipSheet(x.player); },
  akLatte: el => { const x = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'idp', { latteE: x.latteE === el.dataset.v ? '' : el.dataset.v }); ipSheet(x.player); },
  akLatV: () => { const S = UI.ip, a = AUFTRAG[S.ba] || []; mehrAuf('akipf', true); Object.assign(S, { l1: `Im Training sehe ich es ab und zu: ${akL(S.ba)}`, l2: S.spiel || a[2] || '', l3: 'Dasselbe auch, wenn wir hinten liegen oder es eng wird' }); ipSheet(S.player, true); },
  akSzW: el => { const x = Store.get(el.dataset.id), l = akSzenen(x.player).slice(0, 20); Sheet.open('Szenen am Ziel', `<p class="small mute" style="margin:0 0 8px">Eine vom Anfang, eine nach sechs Wochen. Im Gespräch schaut ihr beide nebeneinander an.</p>${l.map(q => `<div class="sog"><div class="grow"><b>${esc(q.s.title)}</b><small>${esc(shortOpp(q.g.opponent))}, ${D.short(q.g.date)}</small></div>${[['vor', 'Anfang'], ['nach', 'Heute']].map(([k, t]) => { const a = (x.sz || {})[k], an = a && a.s === q.s.id; return `<button class="btn sm ${an ? 'primary' : ''}" data-a="akSzSet" data-id="${esc(x.id)}" data-k="${k}" data-g="${esc(q.g.id)}" data-s="${esc(q.s.id)}">${t}</button>`; }).join('')}</div>`).join('')}`, `<button class="btn primary" data-a="ipOpen" data-id="${esc(x.player)}">Zurück zum Plan</button>`); },
  akSzSet: el => { const { id, k, g, s } = el.dataset, x = Store.data(id); Store.patch(id, 'idp', { sz: { ...(x.sz || {}), [k]: ((x.sz || {})[k] || {}).s === s ? null : { g, s } } }); AX.akSzW(el); },
  haltSet: el => { const { id, v } = el.dataset, x = Store.data(id); Store.patch(id, 'idp', { halt: [...(x.halt || []), { id: lvId(), d: D.today(), v }] }); render(); if (v === 'nein' && !ipAkt(x.player)) { UI.ip = ipNeu(x.player); UI.ip.ba = x.ba; ['train', 'heim', 'spiel', 'satz'].forEach(f => UI.ip[f] = x[f] || UI.ip[f]); toast('Kein Vorwurf. Wir nehmen es noch einmal auf'); ipSheet(x.player, true); } else toast(v === 'nein' ? 'Notiert. Nimm es in den nächsten Plan' : 'Notiert'); },
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.beok && e.target.value) { UI.beo.k = e.target.value; beoSheet(); } });
document.addEventListener('input', e => { if (e.target.id === 'ip-ziel') { const h = $('#zs-hin'); if (h) h.innerHTML = zsHin(e.target.value); } });
