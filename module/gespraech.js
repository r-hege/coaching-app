'use strict';
/* Gesprächszettel (Paket SP04): jedes Spielergespräch hat eine fertige Seite und einen Zettel zum Falten.
   Vorbereiten – nur Fakten aus der App, dazu eine Sache, die der Trainer ansprechen will. Kein Level, keine Note.
   Gespräch    – der Spieler eröffnet mit drei Karten, dann die Gegner-Frage, erst danach klappen die Punkte des Trainers auf. Am Ende eine Vereinbarung.
   talk:<id> { player, date, gut, ziel, wunsch } wie bisher, dazu freiwillig:
     karten: 1 (dann ist gut = „darauf bin ich stolz“), fehlt, gegner, ba (Merkmal aus der Gegner-Antwort), wer: 'er' | 'wir' | 'beide', bis (Datum),
     erl: 'ja' | 'teils' | 'nein' (Vereinbarung beim nächsten Gespräch abgefragt)
   promise.talk / reminder.talk = gehört zu diesem Gespräch · week:<KW>.gsp { Spieler: { k } | { t } } = die eine Sache, wenn der Trainer sie selbst gewählt hat
   Nur Trainerteam. Nichts davon steht auf der Spieler-Seite. */
window.AX = window.AX || {};

const GS_K = [['gut', 'Darauf bin ich stolz', '#15803d'], ['fehlt', 'Das fehlt mir', '#b45309'], ['wunsch', 'Das brauche ich von euch', '#0e7490']];
const GS_FRAGE = 'Was würde ein guter Gegner gegen dich tun?';
const GS_WER = { er: 'Er selbst', wir: 'Wir Trainer', beide: 'Beide' };
// Angefangene Einträge bleiben nur auf diesem Gerät, bis sie gespeichert oder verworfen sind (höchstens zwei Wochen)
const gsEK = () => Store.key() + '_gsentwurf';
const gsHat = S => !!S && ['gut', 'fehlt', 'wunsch', 'gegner', 'ziel', 'erl', 'ba', 'zu'].some(k => S[k]);
function gsAlle() { try { const o = JSON.parse(localStorage.getItem(gsEK())) || {}; return Object.fromEntries(Object.entries(o).filter(([, S]) => S && S.at && D.diff(S.at, D.today()) <= 14)); } catch (_) { return {}; } }
const gsEntw = pid => ROLE === 'viewer' ? null : gsAlle()[pid] || null;
function gsMerk(S = UI.gs, weg) { if (!S || S.id) return; const o = gsAlle(); if (!weg && gsHat(S)) o[S.pid] = S; else delete o[S.pid]; try { Object.keys(o).length ? localStorage.setItem(gsEK(), JSON.stringify(o)) : localStorage.removeItem(gsEK()); } catch (_) { } const h = $('#gs-entw'); if (h) h.hidden = weg || !gsHat(S); }
const gsName = pid => playerName(pid);
// Das Gespräch davor: beim Ändern eines alten Eintrags nie ein neueres
const gsDavor = (pid, id) => { const l = gsOf(pid).filter(q => !q.kurz || q.id === id), i = l.findIndex(q => q.id === id); return (i < 0 ? l[0] : l[i + 1]) || null; };

// ── Termine: wer ist wann geplant und noch nicht geführt? ──
function gsPlan() { const t = D.today(), o = []; for (const w of [-7, 0, 7, 14]) { const key = D.week(D.add(t, w)).key; for (const [d, l] of Object.entries(talksOf(key))) { const date = D.add(D.fromKey(key), d - 1), dd = ((weekData(key).days || {})[d]) || {}; if (!dd.cancelled) for (const id of l || []) if (Store.items.has(id)) o.push({ id, key, d: +d, date, ok: talkDone(id, D.fromKey(key)), weg: (dd.att ? dd.absent || [] : dd.vorab || []).includes(id) }); } } return o.sort((a, b) => a.date.localeCompare(b.date)); }
const gsTermin = pid => gsPlan().find(x => x.id === pid && !x.ok && D.diff(x.date, D.today()) <= 4) || null;
const gsKey = pid => (gsTermin(pid) || { key: D.week(D.today()).key }).key;
function gsJetzt(add) {
  const t = D.today(), o = gsPlan().filter(x => !x.ok && !x.weg && x.date <= t && D.diff(x.date, t) <= 4), tr = trainingOn(t), nach = !!tr && new Date() > trainEnd(tr), heute = nach ? [] : o.filter(x => x.date === t), rest = o.filter(x => !heute.includes(x)), n = l => l.map(x => gsName(x.id)).join(', '), a = x => `data-a="gsTag" data-week="${x.key}" data-day="${x.d}"`;
  if (heute.length) add(1.1, 'chat', `${heute.length === 1 ? 'Gespräch' : `${heute.length} Gespräche`} heute: ${n(heute)}`, heute.length === 1 ? 'Der Zettel ist fertig' : 'Die Zettel sind fertig', a(heute[0]), 'Ansehen');
  if (ROLE === 'viewer') return;
  const e = Object.keys(gsAlle()).find(id => Store.items.has(id));
  if (e) add(1.4, 'chat', `Gespräch mit ${gsName(e)} noch nicht gespeichert`, 'Dein Entwurf liegt nur auf diesem Gerät', `data-a="gsPrep" data-id="${esc(e)}"`, 'Öffnen');
  if (rest.length) { const l = rest.filter(x => x.date === rest[rest.length - 1].date); add(1.5, 'chat', `Gespräch eintragen: ${n(l)}`, 'Ein Satz reicht', a(l[0]), 'Eintragen'); }
  if (!o.length && players().length >= 8) { const f = gsFaellig(); const x = imWoche().offen[0]; if (f.length && x) { add(8, 'chat', `Gespräch mit ${x.p.short || x.p.name}`, x.t, `data-a="gsPrep" data-id="${esc(x.p.id)}"`, 'Ansehen'); } }
}

// ── Fakten: alles kommt aus der App, Lücken bleiben sichtbar ──
function gsSpiel(g, pid) {
  const r = minutesOf(g), st = (g.start11 || []).includes(pid), kad = st || (g.squad || []).includes(pid) || pid in r.mins, leer = !(g.squad || []).length && !(g.start11 || []).length && !g.mins;
  if (leer) return { s: 'nichts eingetragen' }; if ((g.out || []).includes(pid)) return { s: 'fiel aus' }; if (!kad) return { s: 'nicht im Kader' };
  if (g.mins || (g.subs || []).length) return { s: `${g.wer ? 'etwa ' : ''}${Math.round(r.mins[pid] || 0)} von ${Math.round(r.len)} Min.`, m: r.mins[pid] || 0, len: r.len };
  return { s: !(g.start11 || []).length ? 'im Kader, Minuten fehlen' : st ? 'Startelf, Wechsel fehlen' : 'Bank, Wechsel fehlen' };
}
// Beobachtungen zur Baustelle seit Planbeginn, neueste zuerst. w = nur in der App, nicht auf Papier
function gsBelege(pid, x) {
  const o = []; if (!x) return o; const bis = x.fazit ? x.ende || D.today() : D.today(), ok = d => d >= x.date && d <= bis;
  for (const w of Store.all('week')) { const k = w.id.replace(/^.*week:/, ''); if (/^\d{4}-W\d\d$/.test(k)) for (const [d, dd] of Object.entries(w.days || {})) if (dd && dd.tp && pid in dd.tp) { const dt = D.add(D.fromKey(k), d - 1); if (ok(dt)) o.push({ d: dt, t: +dd.tp[pid] ? 'Training: in der Spielform gesehen' : 'Training: angeschaut, noch nicht gesehen', g: +dd.tp[pid] > 0 }); } }
  for (const g of Store.all('game')) if (!g.cancelled && g.auft && g.auft[pid] && ok(g.date)) o.push({ d: g.date, t: `Spiel gegen ${shortOpp(g.opponent)}: Auftrag ${FOK[g.auft[pid]][0]}, sagt er selbst`, g: g.auft[pid] === 'ja' });
  for (const g of Store.all('game')) if (!g.cancelled && (g.auftT || {})[pid] && ok(g.date)) o.push({ d: g.date, t: `Spiel gegen ${shortOpp(g.opponent)}: vom Trainer gesehen`, g: true });
  for (const b of (x.beo || []).filter(b => b.ba === x.ba)) if (ok(b.d)) o.push({ d: b.d, t: b.s ? `Gesehen: ${TP[b.s - 1][1]}` : `Nicht gesehen: ${TP[b.n - 1][1]}`, g: b.s > 0 });
  for (const m of rdMarks(pid, x.ba, '')) if (ok(m.d)) o.push({ d: m.d, t: `Thema der Woche: ${{ u: 'besser geworden', d: 'zuletzt schwächer', s: 'gleich geblieben' }[m.v]}`, g: m.v === 'u', w: true });
  return o.sort((a, b) => b.d.localeCompare(a.d));
}
function gsFakten(pid, ohne = '') {
  const t = D.today(), von = D.add(t, -42), tr = beteiligungData().tr.filter(x => x.date >= von && x.date <= t), da = tr.filter(x => !x.ab.has(pid));
  const sp = Store.all('game').filter(g => !g.cancelled && !g.tentative && (g.date < t || (g.date === t && hasRes(g))) && g.date >= D.add(t, -84) && zaehlt(g.date)).sort(byDate).slice(-5).reverse().map(g => ({ g, ...gsSpiel(g, pid) }));
  const x = ipAkt(pid) || ipOf(pid)[0] || null, bel = gsBelege(pid, x), last = gsDavor(pid, ohne), pm = pmOffen().filter(p => p.player === pid && !(last && p.talk === last.id && p.t === last.ziel));
  const lob = [...Store.all('game').filter(g => (g.lob || {})[pid] && g.date >= von && g.date <= t).map(g => ({ d: g.date, t: (typeof g.lob[pid] === 'string' ? g.lob[pid] : (g.lob[pid] || {}).t || '') + ` (gegen ${shortOpp(g.opponent)})` })), ...tr.filter(q => q.best.includes(pid)).map(q => ({ d: q.date, t: 'Im Training als stark notiert' })), ...bel.filter(b => b.g && !b.w).map(b => ({ d: b.d, t: `${DEVA[x.ba]?.l || 'Baustelle'}: ${b.t}` }))].sort((a, b) => b.d.localeCompare(a.d));
  return { pid, tr: tr.length, da: da.length, sp, x, lauf: !!(x && !x.fazit), bel, stufe: x ? tpStufe(pid, x) : 0, last, pm, lob, no: notesAt('pid', pid).slice(0, 2) };
}
// Was der Trainer ansprechen könnte, das Dringendste zuerst. Er nimmt genau eine Sache.
function gsSachen(F) {
  const o = [], x = F.x, ba = x && (DEVA[x.ba] || {}).l || '', add = (k, t) => o.push({ k, t }), m = F.sp.filter(s => s.len), sum = Math.round(m.reduce((a, s) => a + s.m, 0)), all = m.reduce((a, s) => a + s.len, 0);
  if (F.pm.length) add('pm', `Dein Versprechen ist noch offen: „${F.pm[0].t}“. Sprich es selbst an.`);
  if (F.last && F.last.ziel && !F.last.erl) add('ver', `Frag nach der letzten Vereinbarung: „${F.last.ziel}“. Was hat geklappt?`);
  if (m.length >= 2 && sum / all < .4) add('min', `Zuletzt ${sum} Minuten in ${m.length} Spielen. Sprich das selbst an und sag ihm, was er dafür tun kann.`);
  if (F.tr >= 4 && F.da / F.tr <= .6) add('da', `Er war bei ${F.da} von ${F.tr} Trainings da. Frag nach, ohne Vorwurf.`);
  { const m = F.lauf && imMinuten(F.pid); if (m && m.sicher && m.min < IM_WENIG && (!m.n || !m.ohneMin)) add('ueb', `Zu „${ba}“ gab es zuletzt kaum Übungen. Sag ihm, was ihr im Training dafür tut.`); }
  if (F.lauf && ipDue(F.pid)) add('aus', `Die sechs Wochen sind um. Frag: Woran merkst du, dass „${ba}“ besser klappt?`);
  else if (F.lauf && x.vor) add('plan', `Zeig ihm den Vorschlag für seinen Plan: „${ba}“. Passt das für ihn?`);
  else if (F.lauf) add('bau', `Frag: Wo hat „${ba}“ zuletzt geklappt, und was hat dir dabei geholfen?`);
  if (!F.lauf) add('neu', 'Frag: Was möchtest du in sechs Wochen besser können?');
  return o;
}
function gsSache(F) { const l = gsSachen(F), w = (weekData(gsKey(F.pid)).gsp || {})[F.pid]; return w && w.t ? { k: '', t: w.t } : (w && l.find(x => x.k === w.k)) || l[0]; }
const gsWoche = x => { const t = ipTage(x); return x.fazit ? `beendet: ${FOK[x.fazit] ? FOK[x.fazit][0] : ''}` : t >= WEG_W * 7 ? 'Zeit für die Auswertung' : `Woche ${Math.floor(t / 7) + 1} von ${WEG_W}`; };

// ── Gegner-Frage: aus seinem Satz wird ein Merkmal ──
const GEGNER = [ // [Wörter in der Antwort, Merkmale Feldspieler, Merkmale Torwart]
  [/(link|recht|schwach|ander|falsch)\w*\s+(fuß|fuss|bein)|(ab|raus)?dräng|nach (außen|innen) (lenk|leit)/, ['wf', 'o1'], ['wf']],
  [/press|druck|anlauf|läuft mich an|bedräng|stress|drauf ?geh|sofort angreif|stör/, ['ctrl', 'vis', 'dec'], ['drib', 'sp', 'ctrl']],
  [/im rücken|von hinten|hinter mir|nicht seh|überrasch/, ['vis', 'ctrl'], ['vis']],
  [/hinter mich|hinter uns|steil|lange\w* b[aä]ll|tiefe|überlupf|lupf/, ['posn', 'spd'], ['anti', 'gk1']],
  [/schnell|sprint|wegrenn|davon|weglauf|laufduell|überlauf|überhol|tempo/, ['acc', 'spd', 'posn'], ['gk1', 'react']],
  [/körper|kräftig|stärker|größer|rempel|schubs|wegdrück|wegschieb|zweik[aä]mpf/, ['str', 'tack'], ['str', 'high']],
  [/kopfball|kopfbälle|hoch|hohe|flanke|ecke/, ['mark', 'str'], ['high', 'com']],
  [/tunnel|ausspiel|dribbel|umspiel|1 ?(gegen|v|g) ?1|eins gegen eins|(an mir )?vorbei|finte|austrick/, ['d1', 'mob'], ['gk1']],
  [/doppel|zu zweit|zwei (mann|gegner|leute|spieler)|mehrere/, ['dec', 'sp'], ['com', 'dec']],
  [/zustell|passweg|manndeck|deck|nicht anspiel|nicht angespielt/, ['posb', 'vis'], ['posb', 'dec']],
  [/provo|ärger|beleidig|foul|nervös|aufreg|sauer|wütend|labern|zutexten/, ['nerv', 'mut'], ['nerv', 'mut']],
  [/müde|am ende|zum schluss|zweite\w* halbzeit|letzte\w* (minute|viertel)|ausdauer|puste/, ['end', 'conc'], ['conc']],
  [/konter|ballverlust|umschalt|ball verlier/, ['react', 'eff'], ['anti', 'react']],
  [/weglaufen lassen|freilauf|wegschleich|aus den augen|stehen lassen/, ['mark', 'posn'], ['anti', 'com']],
  [/schieß|schiess|schuss|schüsse|flach/, ['fin', 'dist'], ['refl', 'anti']],
  [/pass|abspiel|abfang/, ['sp', 'dec'], ['sp', 'kick']],
  [/angst|trau|mut|verstecken/, ['mut', 'nerv'], ['mut']]];
function gsMerkmal(txt, pid) {
  const s = String(txt || '').toLowerCase().trim(); if (s.length < 4) return null; if (/weiß (ich )?nicht|weiss (ich )?nicht|keine ahnung|^nichts/.test(s)) return { l: [], nix: true };
  const tw = devIsTW(pid), K = devK(pid), l = [...new Set(GEGNER.filter(r => r[0].test(s)).flatMap(r => tw ? r[2] : r[1]))].filter(k => K.includes(k) && AUFTRAG[k]);
  // Je Treffer zählt zuerst das naheliegendste Merkmal
  const erste = GEGNER.filter(r => r[0].test(s)).map(r => (tw ? r[2] : r[1])[0]).filter(k => l.includes(k));
  return l.length ? { l: [...new Set([...erste, ...l])].slice(0, 3), da: true } : { l: ipRang(pid).ba.slice(0, 3) };
}
// Baustelle aus der Gegner-Antwort, die noch in keinen Plan übernommen ist
function gsAntw(pid) { const t = gsOf(pid).find(x => x.gegner && D.diff(x.date, D.today()) <= 60); return t && !ipOf(pid).some(x => x.date > t.date || (x.ba === t.ba && (!x.fazit || x.date === t.date))) ? t : null; }
const gsBa = pid => { const t = gsAntw(pid); return t && AUFTRAG[t.ba] ? t.ba : ''; };
const gsZitat = pid => { const t = gsAntw(pid); return t ? `<div class="gsz"><small>Er sagt, das würde ein guter Gegner tun</small>„${esc(t.gegner)}“</div>` : ''; };

// ── Seite: Vorbereiten und Gespräch ──
const gsH = (l, r = '') => `<div class="sub">${r ? `<span class="grow">${l}</span>${r}` : l}</div>`;
function gsFaktenHtml(F, im) {
  const x = F.x, L = F.last, S = UI.gs || {}, id = esc(F.pid);
  let h = L && L.ziel ? gsH(`Vereinbart am ${D.long(L.date)}`) + `<div class="notq gsv"><b>${esc(L.ziel)}</b>${L.wer || L.bis ? `<small>${[GS_WER[L.wer], L.bis && `bis ${D.long(L.bis)}`].filter(Boolean).join(', ')}</small>` : ''}${im ? `<div class="ipq">${Object.entries(FOK).map(([k, [l]]) => `<button class="${(S.erl || L.erl) === k ? 'on' : ''}" style="--c:${AFC[k]}" data-a="gsErl" data-v="${k}" aria-pressed="${(S.erl || L.erl) === k}">${l}</button>`).join('')}</div>` : L.erl ? `<small>Abgefragt: ${FOK[L.erl][0]}</small>` : ''}</div>`
    : '';
  if (L && (L.wunsch || L.fehlt)) h += `<p class="gsn">${[L.fehlt && `Damals fehlte ihm: „${esc(L.fehlt)}“`, L.wunsch && `Von uns wollte er: „${esc(L.wunsch)}“`].filter(Boolean).join('. ')}</p>`;
  if (F.pm.length) h += gsH('Du hast versprochen') + F.pm.map(p => `<div class="notq gsv">${esc(p.t)}<small>${agoText(p.created)}${p.on === 'tag' && p.date ? `, bis ${D.long(p.date)}` : ''}</small></div>`).join(''); 
  const kurz = h; h = '';
  h += gsH(F.lauf || !x ? 'Sein Plan' : `Letzter Plan, ${esc(gsWoche(x))}`) + ipKarte(F.pid);
  if (x) {
    h += `${x.ziel ? `<p class="gsn">Sein Ziel: „${esc(x.ziel)}“</p>` : ''}${x.satz ? `<div class="satz"><small>Sein Satz fürs Spiel</small>${esc(x.satz)}</div>` : ''}`;
    h += gsH(`Beobachtungen zu „${esc((DEVA[x.ba] || {}).l || '')}“`) + `<div class="gst" aria-label="Schon gesehen: ${F.stufe ? TP[F.stufe - 1][0] : 'noch nichts'}">${TP.map(([l], i) => `<span class="${i < F.stufe ? 'ok' : ''}">${i < F.stufe ? '✓' : i + 1}<em>${l}</em></span>`).join('')}</div>${F.bel.length ? `<ul class="gsl">${F.bel.slice(0, 5).map(b => `<li><b>${D.short(b.d)}</b><span>${esc(b.t)}</span></li>`).join('')}</ul>` : `<p class="gsn">Seit Planbeginn am ${D.long(x.date)} hat noch niemand etwas dazu eingetragen.</p>`}${imZeile(F.pid)}`;
  } else if (!im) h += '<p class="gsn">Ohne Plan gibt es keine Beobachtungen zu einem Ziel.</p>';
  h += gsH('Training, letzte sechs Wochen') + `<p class="gsn">${F.tr ? `<b>${F.da} von ${F.tr}</b> Trainings dabei` : 'Noch keine Anwesenheit eingetragen.'}</p>` + gsH('Letzte Spiele') + (F.sp.length ? `<ul class="gsl">${F.sp.map(s => `<li><b>${D.short(s.g.date)}</b><span>${esc(shortOpp(s.g.opponent))}</span><em>${esc(s.s)}</em></li>`).join('')}</ul>` : '<p class="gsn">Kein Spiel in den letzten zwölf Wochen eingetragen.</p>');
  if (F.no.length) h += gsH('Notizen zu ihm') + `<ul class="gsl">${F.no.map(n => `<li><b>${D.short(n.created)}</b><span>${esc(n.text)}</span></li>`).join('')}</ul>`;
  // Nur das Nötige bleibt offen, der Rest ist einen Tipp entfernt
  return kurz + mehr('gs', 'Plan, Training und Spiele', h);
}
function gsVor(pid, F) {
  const s = gsSache(F), l = gsSachen(F), T = gsTermin(pid), id = esc(pid), g = F.lob[0];
  return `<div class="gsk0"><span class="grow">${T ? `${T.date === D.today() ? 'Heute' : cap1(relDay(T.date))}, ${WD[T.d]}. ` : ''}Er redet mehr als du.</span>${inf('Erst er, dann deine eine Sache, dann eine Vereinbarung. In englischen Leistungszentren gehören die Selbsteinschätzung des Spielers, der Blick auf die letzten Ziele und gemeinsam vereinbarte neue Ziele fest zu jedem Entwicklungsgespräch, bei U12 bis U18 alle sechs Wochen (EFL Youth Development Rules 2024/25, Regeln 1.66 und 45 bis 48). Fünf Minuten und eine Sache sind Trainerwissen, keine Studie.')}</div>
    <div class="gs1"><small>Zum Anfangen</small>${g ? `<b>${esc(g.t)}</b><em>${D.long(g.d)}</em>` : '<b>Eine Szene, die gut war</b>'}</div>
    <div class="gs1 eins"><small>Idee für deine eine Sache</small><b>${esc(s.t)}</b><details class="gtd"><summary><span class="grow">Etwas anderes</span>${icon('chev', 'chev')}</summary>${l.filter(x => x.k !== s.k).map(x => `<button data-a="gsWahl" data-id="${id}" data-v="${x.k}">${esc(x.t)}</button>`).join('')}<button data-a="gsEigen" data-id="${id}">Eigener Satz</button></details></div>
    ${gsFaktenHtml(F, false)}
    <div class="gsbt"><button class="btn" data-a="gsFragen" data-id="${id}">${icon('chat')} Drei Fragen schicken</button><button class="btn" data-a="gsDruck" data-id="${id}">${icon('edit')} Zettel als PDF</button></div>`;
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
function gsVorschlagHtml() {
  const S = UI.gs, M = gsMerkmal(S.gegner, S.pid), x = ipAkt(S.pid); if (!M && !S.ba) return ''; if (M && M.nix && !S.ba) return '<p class="gsn">Hilf ihm mit einem Bild: „Stell dir vor, du spielst gegen dich selbst. Wo greifst du an?“</p>';
  const l = [...new Set([S.ba, ...(M ? M.l : [])])].filter(Boolean), da = M && M.da, w = S.ba && AUFTRAG[S.ba];
  return `<div class="sub">${da || S.ba ? 'Daraus eine Baustelle machen?' : 'Passt eine davon als Baustelle?'}</div><div class="att-chips">${l.map(k => `<button class="attc pk ${S.ba === k ? 'on' : ''}" data-a="gsBaSet" data-v="${k}" aria-pressed="${S.ba === k}">${esc(DEVA[k].l)}</button>`).join('')}<select id="gs-ba" aria-label="Anderes Merkmal"><option value="">Andere …</option>${devK(S.pid).filter(k => AUFTRAG[k]).map(k => `<option value="${k}">${esc(DEVA[k].l)}</option>`).join('')}</select></div>
    ${!w ? '' : S.id ? '' : x && x.ba === S.ba ? '<p class="gsn">Daran arbeitet er schon. Gut, dass er es selbst sagt.</p>' : x && !x.vor && !ipDue(S.pid) ? `<div class="segf gsj">${[['', 'Für den nächsten Plan merken'], ['1', 'Plan jetzt ändern']].map(([v, t]) => `<label><input type="radio" name="gsj" value="${v}" ${(S.jetzt || '') === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div><p class="gsn">Sein Plan zu „${esc((DEVA[x.ba] || {}).l || '')}“ läuft noch bis ${D.long(D.add(x.date, WEG_W * 7))}</p>` : '<p class="gsn">Nach dem Speichern steht das als Vorschlag in seinem Plan.</p>'}`;
}
// Vorschläge für die Vereinbarung: ein Tipp statt tippen
function gsIdeen() { const S = UI.gs, x = ipAkt(S.pid), a = S.ba && AUFTRAG[S.ba] ? AUFTRAG[S.ba] : x ? [x.train, x.heim, x.spiel] : [], L = gsOf(S.pid).find(q => q.id !== S.id), l = [a[0] && `Im Training: ${a[0]}`, a[1] && `Zu Hause: ${a[1]}`, a[2] && `Im Spiel: ${a[2]}`]; if (L && L.ziel && S.erl && S.erl !== 'ja') l.unshift(L.ziel); return [...new Set(l.filter(Boolean))].slice(0, 4); }
const gsIdeenHtml = () => gsIdeen().map(t => `<button data-a="gsIdee" data-v="${esc(t)}">${esc(t)}</button>`).join('');
const GS_BIS = [['14', '2 Wochen'], ['28', '4 Wochen'], ['42', 'Nächstes Gespräch']];
function gsIm(pid, F) {
  const S = UI.gs, neu = !S.id || S.karten, ta = (k, l, c, n) => `<div class="gsc" style="--c:${c}"><label for="gs-${k}"><i>${n}</i>${l}</label><textarea id="gs-${k}" data-gs="${k}" rows="2">${esc(S[k] || '')}</textarea></div>`;
  return `${S.id ? '' : `<p class="gsn gsentw" id="gs-entw" ${gsHat(S) ? '' : 'hidden'}>Noch nicht gespeichert. Bleibt auf diesem Gerät. <button class="link sm" data-a="gsWeg">Verwerfen</button></p>`}<div class="gsk1"><b>Ein Stichwort reicht</b></div>
    ${GS_K.map(([k, l, c], i) => ta(k, k === 'gut' && !neu ? 'Was er selbst sagt' : l, c, i + 1)).join('')}
    <details class="gtd mehr" data-mehr="gsim" ${mehrAuf('gsim') || S.gegner || S.id ? 'open' : ''}><summary><span class="grow"><b>Mehr</b><small>Gegner-Frage, Zusage, deine Punkte</small></span>${icon('chev', 'chev')}</summary><div class="mehr-b">
    ${S.id ? '' : `<label class="toggle gszu"><input type="checkbox" id="gs-zu" ${S.zu ? 'checked' : ''}>Was er von uns braucht, sage ich ihm zu</label>`}
    <div class="gsg"><label for="gs-gegner"><small>Gegner-Frage</small>${GS_FRAGE}</label><textarea id="gs-gegner" data-gs="gegner" rows="2" placeholder="z. B. mich auf meinen linken Fuß drängen">${esc(S.gegner || '')}</textarea><div id="gs-v">${gsVorschlagHtml()}</div></div>
    <details class="gsp" id="gs-p" ${S.offen ? 'open' : ''}><summary><span class="grow"><b>Deine Punkte</b></span>${icon('chev', 'chev')}</summary><div class="gs1 eins"><small>Deine eine Sache</small><b>${esc(gsSache(F).t)}</b></div>${gsFaktenHtml(F, true)}</details></div></details>
    <div class="gse"><label for="gs-ziel">Was habt ihr vereinbart?</label><input type="text" id="gs-ziel" data-gs="ziel" value="${esc(S.ziel || '')}" placeholder="Ein Satz" autocomplete="off"><div class="gsi" id="gs-i">${gsIdeenHtml()}</div>
      <details class="gtd mehr" data-mehr="gswer" ${mehrAuf('gswer') || S.id ? 'open' : ''}><summary><span class="grow" id="gs-wb">${gsWerBis()}</span>${icon('chev', 'chev')}</summary><div class="mehr-b">
      <div class="sub">Wer macht das?</div><div class="segf">${Object.entries(GS_WER).map(([k, l]) => `<label><input type="radio" name="gswer" value="${k}" ${(S.wer || 'er') === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <div class="sub">Bis wann?</div><div class="segf">${GS_BIS.map(([v, l]) => `<label><input type="radio" name="gsbis" value="${v}" ${S.tage === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>${S.id && S.bis ? `<p class="gsn">Eingetragen: bis ${D.long(S.bis)}</p>` : ''}<p class="tiny mute" id="gs-e">${gsErinnern()}</p>
      <div class="f gsd"><label for="gs-date">Gespräch am</label><input type="date" id="gs-date" data-gs="date" value="${esc(S.date)}"></div></div></details></div>${S.id ? `<button class="link sm" data-a="gsDel" data-id="${esc(S.id)}">Gespräch löschen</button>` : ''}`;
}
const gsWerBis = () => { const S = UI.gs, b = GS_BIS.find(x => x[0] === S.tage); return esc([GS_WER[S.wer || 'er'], b ? (b[0] === '42' ? 'bis zum nächsten Gespräch' : b[1]) : S.bis ? `bis ${D.long(S.bis)}` : ''].filter(Boolean).join(', ')); };
const gsErinnern = () => { const S = UI.gs; return (S.wer || 'er') !== 'er' ? 'Steht auch bei deinen Versprechen, damit du daran denkst.' : S.tage === '42' ? 'Beim nächsten Gespräch steht sie wieder oben.' : 'Du bekommst dann eine Erinnerung. Beim nächsten Gespräch steht sie wieder oben.'; };
// Direkt nach dem Training will er eintragen, davor vorbereiten
function gsModus(pid) { if (ROLE === 'viewer') return 'vor'; const S = gsEntw(pid), T = gsTermin(pid), t = D.today(), tr = trainingOn(t); if (S && ['gut', 'fehlt', 'wunsch', 'gegner', 'ziel'].some(k => S[k])) return 'im'; return T && (T.date < t || (T.date === t && tr && new Date() >= new Date(trainEnd(tr) - trainingDur(tr.dd) * 60000))) ? 'im' : 'vor'; }
const gsNeu = pid => { const T = gsTermin(pid), t = D.today(); return { pid, date: T && T.date < t ? T.date : t, wer: 'er', tage: '42', karten: 1, at: t }; };
function gsSheet(pid, modus) {
  const p = Store.get(pid); if (!p) return; if (!UI.gs || UI.gs.pid !== pid || (UI.gs.id && modus !== 'edit') || (!UI.gs.id && !gsHat(UI.gs) && UI.gs.at !== D.today())) UI.gs = gsEntw(pid) || gsNeu(pid); const S = UI.gs; S.modus = modus || S.modus || gsModus(pid);
  const F = gsFakten(pid, S.id), im = S.modus !== 'vor';
  Sheet.open(S.id ? `Gespräch vom ${D.short(S.date)}` : 'Gespräch mit ' + gsName(pid), `<div class="gs">${ROLE === 'viewer' || S.id ? '' : `<div class="seg gsm">${[['vor', 'Vorbereiten'], ['im', 'Gespräch']].map(([v, l]) => `<button class="${S.modus === v ? 'on' : ''}" data-a="gsTab" data-v="${v}">${l}</button>`).join('')}</div>`}${im ? gsIm(pid, F) : gsVor(pid, F)}</div>`,
    ROLE === 'viewer' ? '' : im ? `<button class="btn primary" data-a="gsSave">Speichern</button>` : `<button class="btn primary" data-a="gsTab" data-v="im">Gespräch eintragen</button>`);
}
async function gsSave() {
  const S = UI.gs, pid = S.pid, v = k => String(S[k] || '').trim(); if (!['gut', 'fehlt', 'wunsch', 'gegner', 'ziel'].some(v)) return toast('Bitte mindestens ein Feld ausfüllen');
  const alt = S.id ? Store.data(S.id) || {} : {}, id = S.id || uid('talk'), date = v('date') || D.today(), ziel = v('ziel'), bis = !ziel ? '' : S.tage ? D.add(date, +S.tage) : S.bis || D.add(date, 42), wer = ziel ? S.wer || 'er' : '', L = gsDavor(pid, id);
  if (Store.put(id, 'talk', { ...alt, ...(alt.kurz ? { kurz: 0 } : {}), player: pid, date, gut: v('gut'), fehlt: v('fehlt'), wunsch: v('wunsch'), gegner: v('gegner'), ba: v('gegner') ? S.ba || '' : '', ziel, wer, bis, ...(S.karten ? { karten: 1 } : {}) }) === false) return;
  if (S.erl && L) { Store.patch(L.id, 'talk', { erl: S.erl }); if (S.erl === 'ja') Store.all('promise').filter(q => q.talk === L.id && !q.done && q.t === L.ziel).forEach(q => Store.patch(q.id, 'promise', { done: date })); }
  // Zusage des Trainers wird ein Versprechen, sein eigener Vorsatz höchstens eine Erinnerung. Beim Ändern wird der alte Eintrag angepasst.
  const pm = Store.all('promise').find(q => q.talk === id && q.t === alt.ziel), rm = Store.all('reminder').find(q => q.talk === id), P = ziel && wer !== 'er', R = ziel && wer === 'er' && D.diff(date, bis) < 42;
  if (P) Store.put(pm ? pm.id : uid('promise'), 'promise', { player: pid, on: 'tag', created: date, done: '', ...(pm || {}), t: ziel, date: bis, talk: id }); else if (pm) Store.remove(pm.id);
  if (R) Store.put(rm ? rm.id : uid('reminder'), 'reminder', { repeat: '', done: {}, created: D.today(), ...(rm || {}), title: `Bei ${gsName(pid)} nachfragen: ${ziel}`, date: bis, talk: id }); else if (rm) Store.remove(rm.id);
  if (S.zu && v('wunsch')) Store.put(uid('promise'), 'promise', { player: pid, t: v('wunsch'), on: 'tag', date: bis || D.add(date, 42), created: date, done: '', talk: id });
  gsMerk(S, true); UI.gs = null; const T = UI.gsT, tag = !!UI.tdayReturn; UI.gsT = null; await Sheet.close(); toast(S.id ? 'Geändert' : 'Gespräch gespeichert'); render(); if (S.id) return;
  // Weiter zum Plan: neuer Plan, Vorschlag besprechen, Auswertung oder Baustelle jetzt ändern
  const x = ipAkt(pid), due = ipDue(pid), eig = wer === 'er' ? ziel : '', auf = f => setTimeout(f, 60), ba = v('gegner') ? S.ba : ''; UI.ip = null;
  if (!x && (devP(pid) || ba)) { UI.ip = ipNeu(pid); UI.ip.ziel = eig; return auf(() => ipSheet(pid)); }
  if (x && due) return auf(() => ipSheet(pid));
  if (x && (x.vor || (ba && S.jetzt))) { UI.ip = { ...x, ziel: eig || x.ziel || '' }; if (ba && ba !== x.ba) { if (UI.ip.st === ba) UI.ip.st = ipRang(pid).st.find(k => k !== ba) || 'eff'; return auf(() => window.AX.ipSet({ dataset: { k: 'ba', v: ba } })); } return auf(() => ipSheet(pid, true)); }
  if (T && !tag && gsPlan().some(q => q.key === T.key && q.d === T.d && !q.ok)) auf(() => gsTagSheet(T.key, T.d));
}
// Alte und neue Gespräche in der Akte lesen
const gsZeilen = x => [x.kurz && ['Kurz gesprochen', x.grund || ''], x.gut && [x.karten ? 'Stolz auf' : '', x.gut], x.fehlt && ['Fehlt ihm', x.fehlt], x.wunsch && [x.karten ? 'Braucht von uns' : 'Wunsch', x.wunsch], x.gegner && ['Guter Gegner', x.gegner], x.ziel && ['Vereinbart', x.ziel + (x.wer || x.bis ? ` (${[x.wer && GS_WER[x.wer], x.bis && `bis ${D.short(x.bis)}`].filter(Boolean).join(', ')})` : '') + (x.erl ? ` – ${FOK[x.erl][0]}` : '')]].filter(Boolean);
function gsProfil(pid) {
  const l = gsOf(pid), T = gsTermin(pid), z = x => `<div class="notq gsa"><div class="row"><b class="grow">${D.long(x.date)}</b>${ROLE === 'viewer' ? '' : `<button class="link sm" data-a="gsEdit" data-id="${esc(x.id)}">Ändern</button>`}</div>${gsZeilen(x).map(([a, t]) => `<p>${a ? `<small>${a}</small>` : ''}${esc(t)}</p>`).join('')}</div>`;
  return `<div class="dv-gh" style="margin-top:14px">Gespräche${T ? ` <span class="tiny mute">geplant ${relDay(T.date)}</span>` : ''}</div>${l.slice(0, 3).map(z).join('') || '<p class="gsn">Noch kein Gespräch eingetragen.</p>'}${l.length > 3 ? `<details class="gtd"><summary><span class="grow">${cap(l.length - 3, 'älteres Gespräch', 'ältere Gespräche')}</span>${icon('chev', 'chev')}</summary>${l.slice(3).map(z).join('')}</details>` : ''}<button class="btn sm" data-a="gsPrep" data-id="${esc(pid)}">${icon('chat')} ${ROLE === 'viewer' ? 'Gesprächszettel' : 'Gespräch vorbereiten'}</button>`;
}

// ── Alle Gespräche eines Trainings ──
function gsTagSheet(key, d) {
  const l = gsPlan().filter(x => x.key === key && x.d === +d), date = D.add(D.fromKey(key), d - 1), o = l.filter(x => !x.ok && !x.weg); UI.gsT = { key, d: +d };
  Sheet.open(date === D.today() ? 'Gespräche heute' : `Gespräche ${WD[d]}, ${D.short(date)}`, `<div class="gs">${l.map(x => `<div class="gst1 ${x.ok ? 'ok' : ''}"><button data-a="gsPrep" data-id="${esc(x.id)}"><span class="grow"><b>${x.ok ? '✓ ' : ''}${esc(gsName(x.id))}</b><small>${x.ok ? 'eingetragen' : x.weg ? 'fehlt an diesem Tag' : esc(gsSache(gsFakten(x.id)).t)}</small></span>${icon('chev', 'chev')}</button>${x.ok ? '' : `<button class="link sm" data-a="gsSpaeter" data-week="${key}" data-day="${d}" data-id="${esc(x.id)}">Aufs nächste Training schieben</button>`}</div>`).join('') || '<div class="empty">Für diesen Tag ist kein Gespräch geplant.</div>'}
    ${o.length ? `<div class="gsbt"><button class="btn" data-a="gsFragen">${icon('chat')} Drei Fragen schicken</button></div><p class="tiny mute" style="margin:10px 2px 0">Links ist Platz für ihn, rechts stehen deine Punkte. In der Mitte falten.</p>` : ''}</div>`,
    o.length ? `<button class="btn primary" data-a="gsDruck" data-week="${key}" data-day="${d}">${o.length === 1 ? 'Zettel' : `${o.length} Zettel`} als PDF</button>` : '');
}
const GS_TEXT = n => `Hi${n ? ' ' + n : ''}, beim nächsten Training reden wir kurz, etwa fünf Minuten. Kein Test, du fängst an. Überleg dir vorher drei Sachen:\n\n1. Worauf bin ich stolz?\n2. Was fehlt mir noch?\n3. Was brauche ich von euch Trainern?\n\nEin Satz zu jeder Frage reicht.`;

// ── Zettel zum Falten: zwei auf einem A4-Blatt. Links der Spieler, rechts die Punkte des Trainers ──
function gsU(s, f, g, b, max) { const l = paUmbruch(s, f, g, b, 99); if (l.length <= max) return l; const r = l.slice(0, max); let e = r[max - 1]; while (e.length > 1 && paBreit(e + '…', f, g) > b) e = e.slice(0, -1); r[max - 1] = e.trimEnd() + '…'; return r; }
const gsLin = (b, x, y, w, n, h = 21) => { for (let i = 0; i < n; i++) b.l(x, y + i * h, x + w, y + i * h, '#b9b3cc', .8); };
const gsBox = (b, x, y, l) => { b.r(x, y - 8, 9.5, 9.5, '#ffffff', 2, '#6b6780', .9).t(x + 14, y, l, 'h', 9.5); return x + 14 + paBreit(l, 'h', 9.5) + 12; };
function gsHalb(b, y0, o) {
  const W = 243, L = 28, R = 324, H = 421, F = o.id ? gsFakten(o.id) : null; let y = y0 + 32;
  // Links: der Spieler. Diese Seite darf er sehen.
  b.t(L, y, F ? gsName(o.id) : 'Name:', 'hb', 17, PA.ink, 'l', 150).t(L + W, y, o.date ? `${D.wd(o.date)} ${D.short(o.date)}` : '', 'h', 10, PA.grau, 'r'); if (!F) b.l(L + 54, y + 2, L + W, y + 2, '#b9b3cc', .8); y += 24;
  GS_K.forEach(([, l, c], i) => { b.r(L, y - 9, 12, 12, c, 6).t(L + 6, y, String(i + 1), 'hb', 8.5, '#ffffff', 'c').t(L + 18, y, l, 'hb', 11); gsLin(b, L, y + 24, W, 2, 22); y += 71; });
  b.r(L - 8, y - 14, W + 16, 116, PA.soft, 10).t(L, y + 2, GS_FRAGE, 'hb', 11, PA.ink, 'l', W); gsLin(b, L, y + 28, W, 3, 24);
  b.t(L, y0 + H - 16, 'Er redet zuerst. Danach Zettel umdrehen.', 'h', 8.5, PA.grau);
  // Rechts: nur für den Trainer. Was nicht mehr passt, bleibt weg und steht in der App.
  y = y0 + 32; const U = y0 + H - 126; let weg = false, frei = h => { if (y + h > U) { weg = true; return false; } return true; };
  const abs = (kopf, l, extra = 0) => { if (!frei(11 + l.length * 11 + extra)) return false; b.t(R, y, kopf, 'hb', 9, PA.akz, 'l', W); y += 11; l.forEach(s => { b.t(R, y, s, 'h', 9.5, PA.ink, 'l', W); y += 11; }); return true; };
  if (F) {
    const s = gsSache(F), l = gsU(s.k === 'min' ? 'Sprich seine Einsatzzeit selbst an und sag ihm, was er dafür tun kann.' : s.t, 'hb', 10.5, W - 16, 4), x = F.x, g = F.lob[0], bl = F.bel.filter(q => !q.w).slice(0, 3);
    b.t(R, y, 'Deine eine Sache', 'hb', 12); y += 8; b.r(R, y, W, 11 + l.length * 13, '#fff3cf', 8); l.forEach((q, i) => b.t(R + 8, y + 15 + i * 13, q, 'hb', 10.5, PA.ink, 'l', W - 16)); y += 24 + l.length * 13;
    if (abs('Fang damit an', g ? gsU(`${D.short(g.d)} ${g.t}`, 'h', 9.5, W, 2) : ['Kein Lob eingetragen. Such dir eine gute Szene.'])) y += 4;
    if (F.last && F.last.ziel && abs(`Vereinbart am ${D.short(F.last.date)}`, s.k === 'ver' ? [] : gsU(F.last.ziel, 'h', 9.5, W, 2), 18)) { let q = R; y += 2; for (const [k, t] of [['ja', 'geklappt'], ['teils', 'teilweise'], ['nein', 'noch nicht']]) q = gsBox(b, q, y, t); y += 17; } else if (!F.last && abs('Letzte Vereinbarung', ['Erstes eingetragenes Gespräch.'])) y += 4;
    const pm = F.pm.slice(s.k === 'pm' ? 1 : 0); if (pm.length && abs('Du hast versprochen', pm.slice(0, 2).map(p => gsU(p.t, 'h', 9.5, W, 1)[0]))) y += 4;
    // Lieber ein Teil als gar nichts
    const teil = (kopf, l) => { const n = Math.min(l.length, Math.floor((U - y - 11) / 11)); if (n < l.length) weg = true; if (n > 0 && abs(kopf, l.slice(0, n))) y += 4; };
    if (x) { if (abs(`Plan: ${(DEVA[x.ba] || {}).l || ''}, ${gsWoche(x)}`, [...(x.satz ? gsU(`„${x.satz}“`, 'h', 9.5, W, 2) : []), F.stufe ? `Schon gesehen: ${['allein', 'gegen einen Gegner', 'in der Spielform', 'im Spiel'][F.stufe - 1]}` : 'Schon gesehen: noch nichts eingetragen'])) y += 4; } else if (abs('Plan', ['Noch kein Entwicklungsplan.'])) y += 4;
    // Keine Spielzeiten auf Papier (Regel in papiere.js), sie stehen nur in der App
    if (abs('Training, letzte sechs Wochen', [F.tr ? `${F.da} von ${F.tr} Trainings dabei` : 'Nichts eingetragen'])) y += 4;
    if (bl.length) teil('Beobachtungen', bl.map(q => gsU(`${D.short(q.d)} ${q.t}`, 'h', 9.5, W, 1)[0]));
  } else { b.t(R, y, 'Deine eine Sache', 'hb', 12); gsLin(b, R, y + 28, W, 3, 24); }
  y = U + 14; b.r(R - 8, y - 14, W + 16, 100, PA.soft, 10).t(R, y + 2, 'Eine Vereinbarung, ein Satz', 'hb', 11); gsLin(b, R, y + 22, W, 3, 20); { let q = R; for (const t of ['er', 'wir']) q = gsBox(b, q, y + 79, t); b.t(q + 6, y + 79, 'bis', 'h', 9.5).l(q + 24, y + 81, R + W, y + 81, '#b9b3cc', .8); }
  b.t(R, y0 + H - 16, `Nur Trainerteam. ${weg ? 'Mehr in der App. ' : ''}Danach vernichten.`, 'h', 8.5, PA.grau, 'l', W);
  for (let q = y0 + 14; q < y0 + H - 12; q += 9) b.l(297.5, q, 297.5, q + 4, '#cfc7ea', .7);
}
function gsBlaetter(l) { const o = l.slice(); if (o.length % 2) o.push({}); const s = []; for (let i = 0; i < o.length; i += 2) { const b = paBlatt(); gsHalb(b, 0, o[i]); for (let q = 10; q < PA.W - 10; q += 9) b.l(q, 421, q + 4, 421, '#8d88a3', .7); gsHalb(b, 421, o[i + 1]); s.push(b); } return s; }
function gsPapier() {
  const l = UI.gsP, bl = gsBlaetter(l);
  Sheet.open('Gesprächszettel', `<div class="pav" id="gs-pv"></div><p class="tiny mute" style="margin:8px 2px 0">${bl.length > 1 ? `Erstes von ${bl.length} Blättern. ` : ''}Quer durchschneiden, dann längs falten: vorn der Spieler, hinten du.${l.length % 2 ? ' Der leere Zettel ist für ein Gespräch zwischendurch.' : ''}</p>`,
    '<button class="btn" data-a="gsPLaden">Speichern</button><button class="btn primary" data-a="gsPTeilen">PDF teilen</button>', () => { const c = paMalen(bl[0], 420); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Vorschau der Gesprächszettel'); $('#gs-pv').appendChild(c); });
}
const gsDatei = () => new File([paPdf(gsBlaetter(UI.gsP), 'Gesprächszettel')], 'Gesprächszettel.pdf', { type: 'application/pdf' });
function gsLaden() { const f = gsDatei(), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

Object.assign(window.AX, {
  gsPrep: el => gsSheet(el.dataset.id, gsModus(el.dataset.id)), gsTab: el => { UI.gs.modus = el.dataset.v; gsSheet(UI.gs.pid, el.dataset.v); $('#sheet .sheet-body').scrollTop = 0; }, gsSave: () => gsSave(),
  gsEdit: el => { const x = Store.get(el.dataset.id); if (!x) return; UI.gs = { ...x, pid: x.player, wer: x.wer || 'er', erl: '', offen: false }; gsSheet(x.player, 'edit'); },
  gsDel: async el => { if (!confirmDel('Gespräch')) return; const id = el.dataset.id; [...Store.all('promise'), ...Store.all('reminder')].filter(q => q.talk === id && !q.done).forEach(q => Store.remove(q.id)); Store.all('reminder').filter(q => q.talk === id).forEach(q => Store.remove(q.id)); Store.remove(id); UI.gs = null; await Sheet.close(); render(); },
  gsErl: el => { const S = UI.gs; S.erl = S.erl === el.dataset.v ? '' : el.dataset.v; S.offen = true; gsMerk(); gsSheet(S.pid, S.modus); },
  gsBaSet: el => { const S = UI.gs; S.ba = S.ba === el.dataset.v ? '' : el.dataset.v; gsMerk(); gsFrisch(); }, gsIdee: el => { UI.gs.ziel = el.dataset.v; $('#gs-ziel').value = el.dataset.v; gsMerk(); },
  gsWahl: el => { const { id, v } = el.dataset, k = gsKey(id), w = weekData(k); Store.put('week:' + k, 'week', { ...w, gsp: { ...(w.gsp || {}), [id]: { k: v } } }); gsSheet(id, 'vor'); },
  gsEigen: el => { const id = el.dataset.id, k = gsKey(id), alt = ((weekData(k).gsp || {})[id] || {}).t || ''; openForm({ title: 'Deine eine Sache', value: { t: alt }, fields: [{ k: 't', l: `Was willst du bei ${gsName(id)} ansprechen?`, t: 'textarea', ph: 'Am besten als Frage' }], onSave: async v => { const w = weekData(k), g = { ...(w.gsp || {}) }; if ((v.t || '').trim()) g[id] = { t: v.t.trim() }; else delete g[id]; if (Store.put('week:' + k, 'week', { ...w, gsp: g }) === false) return; gsSheet(id, 'vor'); } }); },
  gsFragen: el => textSheet('Fragen schicken', GS_TEXT(el.dataset.id ? gsName(el.dataset.id) : ''), 'So kann er sich vorbereiten. Du kannst sie ihm auch einfach am Platz sagen.'),
  gsTag: el => gsTagSheet(el.dataset.week, +el.dataset.day),
  gsWeg: async () => { if (!confirm('Angefangenen Eintrag verwerfen?')) return; const S = UI.gs; gsMerk(S, true); UI.gs = null; gsSheet(S.pid, 'im'); },
  gsSpaeter: el => { const { week: k, day: d, id } = el.dataset, von = D.add(D.fromKey(k), d - 1), ab = von >= D.today() ? D.add(von, 1) : D.today(), n = [k, D.week(D.add(D.fromKey(k), 7)).key, D.week(D.add(D.fromKey(k), 14)).key].flatMap(q => paTage(q).map(x => ({ ...x, key: q }))).find(x => x.date >= ab && x.date > von && !(x.dd.vorab || []).includes(id)); if (!n) return toast('In den nächsten zwei Wochen ist kein Training');
    const raus = { ...talksOf(k) }; raus[d] = (raus[d] || []).filter(x => x !== id); if (!raus[d].length) delete raus[d]; if (Store.put('week:' + k, 'week', { ...weekData(k), talks: raus }) === false) return; const T = { ...talksOf(n.key) }; T[n.d] = [...new Set([...(T[n.d] || []), id])]; Store.put('week:' + n.key, 'week', { ...weekData(n.key), talks: T }); toast(`Jetzt am ${WD[n.d]}, ${D.short(n.date)}`); render(); gsTagSheet(k, +d); },
  gsDruck: async el => { const { id, week, day } = el.dataset; await paWappen(); UI.gsP = id ? [{ id, date: (gsTermin(id) || {}).date || '' }] : gsPlan().filter(x => x.key === week && x.d === +day && !x.ok && !x.weg).map(x => ({ id: x.id, date: x.date })); gsPapier(); },
  gsPLaden: () => gsLaden(), gsPTeilen: async () => { const f = gsDatei(); try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; } gsLaden(); },
});
// Nur den Vorschlag neu zeichnen, damit Tastatur und Cursor bleiben
function gsFrisch() { const v = $('#gs-v'), i = $('#gs-i'); if (v) v.innerHTML = gsVorschlagHtml(); if (i) i.innerHTML = gsIdeenHtml(); }
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.gs; if (!k || !UI.gs) return; UI.gs[k] = e.target.value; gsMerk(); if (k === 'gegner') gsFrisch(); });
document.addEventListener('change', e => { const S = UI.gs, t = e.target; if (!S || !t.closest || !t.closest('.gs')) return; if (t.id === 'gs-ba' && t.value) { S.ba = t.value; gsFrisch(); } else if (t.name === 'gsj') S.jetzt = t.value; else if (t.name === 'gswer') S.wer = t.value; else if (t.name === 'gsbis') S.tage = t.value; else if (t.id === 'gs-zu') S.zu = t.checked; else if (t.id === 'gs-gegner' && t.value.trim() && !S.offen) { S.offen = true; const p = $('#gs-p'); if (p) p.open = true; } if (/^gs(wer|bis)$/.test(t.name)) { $('#gs-e').textContent = gsErinnern(); $('#gs-wb').innerHTML = gsWerBis(); } gsMerk(); });
document.addEventListener('toggle', e => { if (e.target.id === 'gs-p' && UI.gs) UI.gs.offen = e.target.open; }, true);
