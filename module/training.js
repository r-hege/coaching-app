'use strict';
/* Training (Version 3.3): Reiter „Training“ im Spielerprofil, Coaching-Karten im Lexikon, Ziele beim Wochenschwerpunkt,
   Ideen einplanen, Übungen aus Notizen (Markdown, z. B. Obsidian) übernehmen. */
window.AX = window.AX || {};

// ── Spielerprofil → Training: Beteiligung, Verlauf, Fehltage, Auffälligkeiten ──
function trainPlayer(pid) {
  const tr = beteiligungData().tr, n = tr.length, t = D.today(); if (!n) return `<div class="empty">Noch keine nachgetragenen Trainings.<br>Nach jedem Training fragt die App, wer da war – dann füllt sich diese Seite.</div>`;
  const was = x => !x.ab.has(pid), share = a => a.length ? a.filter(was).length / a.length : null, pct = v => v == null ? '–' : Math.round(v * 100) + '<small>%</small>';
  const last = tr.filter(x => x.date >= D.add(t, -28)), miss = tr.filter(x => !was(x)).reverse(), st = tr.filter(x => x.best.includes(pid)), pu = tr.filter(x => x.push.includes(pid)), team = beteiligungData().avg, lt = tr.filter(x => was(x) && x.late.includes(pid));
  let run = 0; for (let i = n - 1; i >= 0 && was(tr[i]); i--) run++;
  let miss3 = 0; for (let i = n - 1; i >= 0 && !was(tr[i]); i--) miss3++;
  const tiles = [['#55468a', pct(share(tr)), 'Saison'], ['#0e7490', pct(share(last)), 'letzte 4 Wochen'], ['#15803d', run, run === 1 ? 'Training in Folge' : 'Trainings in Folge'], ['#b45309', st.length, '× stark']];
  let b = `<div class="dvp-avg ein">${tiles.map(([c, v, l]) => `<div style="--gc:${c}"><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
  b += `<div class="tiny mute" style="margin:8px 2px 0">${tr.filter(was).length} von ${cap(n, 'Training', 'Trainings')} seit ${D.short(tr[0].date)} · Mannschaft ${Math.round(team * 100)} %${lt.length ? ` · ${lt.length}× zu spät` : ''}</div>`;
  if (miss3 >= 2) b += `<div class="warnbox">Hat zuletzt ${miss3}× in Folge gefehlt – kurz nachfragen?</div>`;
  // Verlauf: gleitender Schnitt der letzten 6 Trainings
  if (n >= 4) { const W = 320, H = 118, px = 30, py = 10, x = i => px + i * (W - px - 8) / Math.max(1, n - 1), y = v => py + (1 - v) * (H - 2 * py - 12), roll = tr.map((_, i) => share(tr.slice(Math.max(0, i - 5), i + 1)));
    const mo = []; let lm = ''; tr.forEach((q, i) => { const m = q.date.slice(0, 7); if (m !== lm) { lm = m; if (!mo.length || x(i) - mo[mo.length - 1].x > 26) mo.push({ x: x(i), l: D.parse(q.date).toLocaleDateString('de-DE', { month: 'short' }) }); } });
    b += `<div class="devchart"><div class="dv-gh" style="margin-top:12px">Verlauf <span class="tiny mute">Schnitt der letzten 6 Trainings</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf der Trainingsbeteiligung">${[0, .5, 1].map(v => `<line x1="${px}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" class="dc-g"/><text x="${px - 5}" y="${y(v) + 3}" class="dc-t" text-anchor="end">${v * 100}%</text>`).join('')}${mo.map(m => `<text x="${m.x}" y="${H - 1}" class="dc-t" text-anchor="middle">${esc(m.l)}</text>`).join('')}
      <line x1="${px}" x2="${W - 8}" y1="${y(team)}" y2="${y(team)}" stroke="var(--mute)" stroke-dasharray="3 3"/><path d="${roll.slice(2).map((v, i) => `${i ? 'L' : 'M'}${x(i + 2).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linejoin="round"/></svg><div class="tiny mute">Gestrichelt = Mannschaftsschnitt</div></div>`; }
  // Jedes Training ein Kästchen
  let m0 = ''; b += `<div class="dv-gh" style="margin-top:14px">Alle Trainings</div><div class="tdots">${tr.map(q => { const m = q.date.slice(0, 7), lab = m !== m0 ? `<em>${esc(D.parse(q.date).toLocaleDateString('de-DE', { month: 'short' }))}</em>` : ''; m0 = m;
    const c = !was(q) ? 'off' : q.best.includes(pid) ? 'star' : q.push.includes(pid) ? 'push' : 'on'; return `${lab}<i class="${c}" title="${D.long(q.date)}: ${{ off: 'gefehlt', star: 'stark', push: 'braucht Impuls', on: 'dabei' }[c]}${lt.includes(q) ? ', zu spät' : ''}">${{ star: '★', push: '↗', off: '', on: '' }[c]}</i>`; }).join('')}</div><div class="legend tdleg"><span><i class="on"></i>dabei</span><span><i class="star">★</i>stark</span><span><i class="push">↗</i>Impuls</span><span><i class="off"></i>gefehlt</span></div>`;
  const wds = [...new Set(tr.map(x => x.d))].sort(); if (wds.length > 1) b += `<div class="dv-gh" style="margin-top:14px">Nach Wochentag</div>${wds.map(d => { const a = tr.filter(x => x.d === d), s = share(a); return `<div class="dt-row"><span>${WD[d]}</span><span class="dt-bar"><i style="width:${s * 100}%;background:var(--accent2)"></i></span><b>${Math.round(s * 100)}%</b></div>`; }).join('')}`;
  b += `<div class="dv-gh" style="margin-top:14px">Fehltage · ${miss.length}</div>${miss.length ? `<div class="fehl">${miss.map(x => `<span>${D.long(x.date)}</span>`).join('')}</div>` : '<div class="small mute">Noch nie gefehlt. 👏</div>'}`;
  if (pu.length) b += `<div class="dv-gh" style="margin-top:14px">Brauchte einen Impuls · ${pu.length}</div><div class="fehl">${pu.slice().reverse().map(x => `<span>${D.long(x.date)}</span>`).join('')}</div>`;
  return b;
}

// ── Coaching-Karten: topic.cues = drei Stichworte ──
// Startvorschläge nach Stichwort im Titel. Sie werden erst gespeichert, wenn der Trainer sie übernimmt.
const CUES = [
  [/gegenpress|ballverlust|6.?sek/i, ['Sofort drauf', 'Passwege zu', 'Sonst hinter den Ball']],
  [/ballgewinn|konter|umschalt.*(off|plus|\+)/i, ['Erster Blick in die Tiefe', 'Weg vom Druck', 'Mitlaufen']],
  [/restvert/i, ['Vor dem Verlust absichern', 'Gleichzahl plus eins', 'Gegner im Blick']],
  [/abseits/i, ['Auf einer Linie', 'Ball frei: fallen', 'Ball zu: rausschieben']],
  [/pressing|anlaufen/i, ['Auslöser erkennen', 'Bogen anlaufen', 'Alle schieben nach']],
  [/kompakt|verschieb|kette|staffel/i, ['Abstände eng', 'Zum Ball schieben', 'Gegenseitig absichern']],
  [/spielaufbau|aufbau|eröffnung/i, ['Breit und tief', 'Offene Stellung', 'Andribbeln, bis einer kommt']],
  [/dritte/i, ['Vorher schauen', 'Klatschen lassen', 'Dritter startet früh']],
  [/spielverlager|seitenwechsel|seite wechseln/i, ['Ballseite locken', 'Schnell raus', 'Andere Seite steht breit']],
  [/scan|vororient|schulterblick|wahrnehm|übersicht/i, ['Schauen vor dem Pass', 'Beide Schultern', 'Plan vor dem Ball']],
  [/offene stellung|offen/i, ['Hüfte auf', 'Hinterer Fuß', 'Feld vor dir']],
  [/freilauf|lösen|anbieten|spiel ?(&|und) ?geh/i, ['Weg vom Gegner', 'Im richtigen Moment', 'Nach dem Pass weiter']],
  [/zwischenr|halbraum/i, ['Zwischen den Linien', 'Halb gedreht', 'Schnell aufdrehen']],
  [/überzahl|2 ?(gegen|vs?\.?|:) ?1/i, ['Gegner binden', 'Tempo halten', 'Pass im letzten Moment']],
  [/hinterlauf|doppelpass/i, ['Anspielen und starten', 'Außen herum mit Tempo', 'Ball in den Lauf']],
  [/tackl|zweikampf|1 ?(gegen|vs?\.?|:) ?1.*def|stellen/i, ['Erst stellen', 'Seitlich und tief', 'Dann den Ball']],
  [/dribb|1 ?(gegen|vs?\.?|:) ?1|finte/i, ['Tempo auf den Gegner', 'Finte früh genug', 'Danach explodieren']],
  [/erster kontakt|annahme|mitnahme|ballan/i, ['Vorher schauen', 'Weg vom Druck', 'Kontakt in die Spielrichtung']],
  [/flachpass|passspiel|kurzpass|pass/i, ['Fester Pass', 'In den richtigen Fuß', 'Blickkontakt']],
  [/flank/i, ['Kopf hoch', 'Hinter die Abwehr', 'Strafraum besetzen']],
  [/abschluss|schuss|torschuss/i, ['Früh abschließen', 'Standbein neben den Ball', 'Nachsetzen']],
  [/kopfball/i, ['Augen auf', 'Stirn zum Ball', 'Früh hoch']],
  [/eck|freisto|standard|einwurf/i, ['Klare Aufgaben', 'Vollgas starten', 'Zweiter Ball']],
  [/schwach.*fuß|beidfüß/i, ['Trau dich', 'Viele Wiederholungen', 'Sauber vor schnell']],
  [/kommun|coach/i, ['Laut', 'Kurz', 'Früh']],
  [/tiefe|tiefenlauf/i, ['Lauf hinter die Kette', 'Im Rücken starten', 'Ball in den Raum']],
  [/ballbesitz|positionsspiel|freier raum/i, ['Feld groß machen', 'Freien Mann finden', 'Geduld, dann Tempo']]];
const cueFor = title => (CUES.find(([re]) => re.test(title || '')) || [])[1] || null;
const topicCues = t => (t.cues || []).filter(Boolean);
// Wann war das Thema zuletzt dran?
function topicLast(id) { let last = '', n = 0; for (const w of Store.all('week')) { const k = w.id.slice(5); if (!/^\d{4}-W\d\d$/.test(k)) continue; for (const [d, x] of Object.entries(w.days || {})) if (!x.cancelled && (x.topics || []).includes(id)) { const dt = D.add(D.fromKey(k), d - 1); n++; if (dt <= D.today() && dt > last) last = dt; } } return { last, n }; }
const agoText = d => { const n = D.diff(d, D.today()); return n === 0 ? 'heute' : n === 1 ? 'gestern' : n < 14 ? `vor ${n} Tagen` : `vor ${Math.round(n / 7)} Wochen`; };
function topicExercises(t) {
  const ws = norm(t.title).split(' ').filter(w => w.length > 4), ph = (t.phases || []).filter(p => p !== 'ALL');
  return Store.all('exercise').map(e => { const tx = norm(exText(e)); return { e, s: ws.filter(w => tx.includes(w.slice(0, Math.max(5, w.length - 2)))).length * 3 + ((e.phases || []).some(p => ph.includes(p)) ? 1 : 0) }; }).filter(x => x.s >= 3).sort((a, b) => b.s - a.s || byName(a.e, b.e)).slice(0, 4).map(x => x.e);
}
function topicCard(id) {
  const t = Store.get(id); if (!t) return; const c = topicCues(t), sug = c.length ? null : cueFor(t.title), show = c.length ? c : sug || [], L = topicLast(id), ex = topicExercises(t), ar = topicArea(t);
  Sheet.open(t.title, `<div class="ccard ${sug ? 'sug' : ''}" style="--cc:${LEXC[ar]}"><div class="cc-h">${esc(LEXL[ar])}${(t.phases || []).filter(p => GP[p]).map(p => ` <span class="phcode" style="--c:${GP[p].c}">${esc(GP[p].s)}</span>`).join('')}</div>
      ${show.length ? `<ol>${show.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : '<p>Noch keine Stichworte. Drei kurze Kommandos, die du am Platz rufst – mehr nicht.</p>'}
      ${sug ? `<div class="cc-s"><span class="grow">Vorschlag – passt das zu euch?</span><button class="btn sm" data-a="cueTake" data-id="${esc(id)}">Übernehmen</button></div>` : ''}</div>
    <div class="cc-meta"><span><b>${L.last ? agoText(L.last) : 'noch nie'}</b>zuletzt trainiert</span><span><b>${L.n}×</b>eingeplant</span></div>
    ${ex.length ? `<div class="sub">Passende Übungen</div><div class="card list">${ex.map(e => `<div class="li" data-a="exOpen" data-id="${esc(e.id)}"><div class="grow"><div class="t">${esc(exName(e))}</div><div class="s">${esc([e.cat, fitRange(e)].filter(Boolean).join(' · '))}</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>` : ''}${themaSpieler(t)}`,
    `<button class="btn primary" data-a="editTopic" data-id="${esc(id)}">${icon('edit')} Stichworte & Thema bearbeiten</button>`);
}

// ── Ziele ↔ Training: welche Ziele gehören zu welchem Wochenschwerpunkt? (goal.phases, sonst aus Messung/Titel abgeleitet) ──
const GOAL_PH = { ubv: ['UBV'], trans: ['UBG', 'UBV'], ga: ['GBB'], std: ['STD'], gpg: ['EBB'], ath: ['ATH'] };
const GOAL_RX = [[/umschalt/i, ['UBG', 'UBV']], [/kompakt|gegen den ball|pressing|zweikampf/i, ['GBB']], [/druck heraus|aufbau|mutig|offensiv|letztes drittel|torwart ins spiel/i, ['EBB']], [/standard/i, ['STD']], [/athletik|kräftig|ausdauer|schnellig|laufstil/i, ['ATH']], [/spaß|abwechslung|multisport/i, ['FUN']]];
const goalPhases = g => (g.phases || []).length ? g.phases : GOAL_PH[g.auto] || (GOAL_RX.find(([re]) => re.test(g.title || '')) || [])[1] || [];
const goalsForPhase = ph => ph && ph !== 'FREI' ? Store.all('goal').filter(g => ['training', 'spiel', 'entw'].includes(g.area) && goalPhases(g).includes(ph)).sort((a, b) => (goalAuto(b) ? 1 : 0) - (goalAuto(a) ? 1 : 0) || (a.ord ?? 99) - (b.ord ?? 99)) : [];
// Streifen unter dem Wochenschwerpunkt in der Trainingswoche
function weekGoals(ph) {
  const gs = goalsForPhase(ph).slice(0, 3); if (!gs.length) return '';
  return `<div class="wgoals"><small>Diese Woche zahlt ein auf</small>${gs.map(g => { const v = goalAuto(g); return `<button data-a="editGoal" data-id="${esc(g.id)}"><b>${esc(g.title)}</b>${v ? `<span>${esc(v)}</span>` : ''}</button>`; }).join('')}</div>`;
}
// Zeile in der Zielkarte: wie oft war das Ziel Wochenschwerpunkt?
function goalWeeks(g) {
  const ph = goalPhases(g); if (!ph.length || g.area === 'ideen') return ''; const now = D.week(D.today()).key, ks = Store.all('week').filter(w => ph.includes(w.phase) && /^week:\d{4}-W\d\d$/.test(w.id)).map(w => w.id.slice(5)).sort(), past = ks.filter(k => k <= now), nx = ks.find(k => k > now);
  return `<div class="gl-w">${icon('training')}<span>${ph.map(gpS).join(' / ')}: ${past.length ? `${cap(past.length, 'Woche', 'Wochen')}, zuletzt KW ${+past[past.length - 1].slice(6)}` : 'noch keine Woche'}${nx ? ` · nächste KW ${+nx.slice(6)}` : ''}</span></div>`;
}
// ── Ideen (Multisport, Teamevents) direkt als Event einplanen: Termin in der Woche mit idea = goal-id ──
const ideaEvents = id => allEvents().filter(e => e.idea === id);
function ideaPlan(id) {
  const g = Store.get(id); if (!g) return; const t = D.today(), opts = [];
  for (let i = 1; i <= 35 && opts.length < 8; i++) { const d = D.add(t, i), tr = trainingOn(d), we = dayIdx(d) >= 6, gm = Store.all('game').some(x => !x.cancelled && x.date === d); if (gm) continue; if ((tr && !tr.dd.cancelled && phaseAt(d)) || we) opts.push([d, tr && !we ? 'Trainingstag' : 'spielfrei']); }
  Sheet.open('Idee einplanen', `<div class="att-top"><b>${esc(g.title)}</b><span>${esc(g.sub || '')}</span></div><div class="att-sub">Wann? <small>Trainingstage und freie Wochenenden</small></div><div class="slotgrid">${opts.map(([d, l]) => `<button data-a="ideaPlanGo" data-id="${esc(id)}" data-d="${d}"><b>${D.long(d)}</b><small>${l}</small></button>`).join('')}</div>
    <div class="two" style="margin-top:14px"><div class="f"><label for="ip-d">Anderer Tag</label><input type="date" id="ip-d" min="${t}"></div><div class="f"><label for="ip-t">Uhrzeit (optional)</label><input type="time" id="ip-t"></div></div>`, `<button class="btn primary" data-a="ideaPlanGo" data-id="${esc(id)}">Anderen Tag eintragen</button>`);
}

// ── Übungen aus Notizen übernehmen (Markdown/Text, z. B. aus Obsidian) ──
const MD_HEADS = [[/^(aufbau|organisation|feld(größe|aufbau)?|spielfeld|setup)\b/, 'setup'], [/^(ablauf|durchführung|beschreibung|erklärung|übungsablauf|idee)\b/, 'expl'], [/^(regeln?|spielregeln|punkte|zählweise|wertung)\b/, 'rules'], [/^(schwerpunkte?|ziele?|trainingsziel|fokus|lernziel)\b/, 'focusTxt'],
  [/^(coaching(punkte|hinweise)?|coachingpunkte|hinweise|worauf achten|kommandos)\b/, 'coach'], [/^(verteidiger|defensive)\b/, 'coachDef'], [/^(provokations?regeln?|provokation)\b/, 'provo'], [/^(varia(tion|nte)(en|n)?|steigerung|progression|erleichterung)\b/, 'variations'],
  [/^(material|ausrüstung)\b/, 'material'], [/^(spieler(zahl|anzahl)?|teilnehmer|gruppengröße)\b/, 'players'], [/^(dauer|zeit|belastung|umfang|serien)\b/, 'dur'], [/^(quellen?|literatur|links?)\b/, 'srcTxt'], [/^(intensität)\b/, 'intTxt']];
const mdClean = s => s.replace(/!\[\[[^\]]*\]\]|!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|==|`)/g, '').replace(/(^|\s)[*_](\S[^*_]*)[*_](?=\s|$)/g, '$1$2').replace(/(^|\s)#[\wäöüß/-]+/gi, '$1').trim();
function mdParse(text, file) {
  const out = [], base = file.replace(/\.[^.]+$/, '').split('/').pop(); let fm = {};
  text = text.replace(/\r/g, '').replace(/^---\n([\s\S]*?)\n---\n?/, (_, y) => { for (const l of y.split('\n')) { const m = /^([\wäöüß -]+):\s*(.+)$/i.exec(l); if (m) fm[m[1].trim().toLowerCase()] = m[2].replace(/^["'[]+|["'\]]+$/g, '').trim(); } return ''; });
  let cur = { name: base, path: '', raw: [] }, key = null, h1 = ''; out.push(cur);
  const set = (k, v) => { v = mdClean(v); if (v) cur[k] = (cur[k] ? cur[k] + '\n' : '') + v; };
  for (const l0 of text.split('\n')) {
    const l = l0.trimEnd(), hd = /^(#{1,6})\s+(.*)$/.exec(l), bold = /^\s*(?:[-*+]\s+)?(?:\*\*|__)([^*_]{2,40}?):?(?:\*\*|__)\s*:?\s*(.*)$/.exec(l), lab = /^\s*(?:[-*+]\s+)?([A-ZÄÖÜ][\wäöüß /-]{2,24}):\s*(.*)$/.exec(l);
    const word = hd ? hd[2] : bold ? bold[1] : lab ? lab[1] : '', hit = word && MD_HEADS.find(([re]) => re.test(mdClean(word).replace(/^[^A-Za-zÄÖÜäöü]+/, '').toLowerCase()));
    if (hit) { key = hit[1]; const rest = hd ? '' : bold ? bold[2] : lab[2]; if (rest) set(key, rest); continue; }
    if (hd) { const nm = mdClean(hd[2]).replace(/^\d+[.)]\s*/, '').replace(/^(übung|spielform|training)\s*\d*\s*[:–-]\s*/i, ''); key = null; if (hd[1].length === 1 && !h1) { h1 = nm; if (out.length === 1 && !cur.setup && !cur.expl) { cur.name = nm || base; continue; } } cur = { name: nm, path: h1, raw: [] }; out.push(cur); continue; }
    const line = mdClean(l.replace(/^\s*([-*+]|\d+[.)])\s+(\[[ x]\]\s*)?/, '').replace(/^>\s?/, '')); if (!line || /^[-|:\s]+$/.test(line)) continue;
    if (key) set(key, line); else cur.raw.push(line);
  }
  return out.filter(e => (e.setup || e.rules || e.expl) && (e.setup || e.rules || e.coach || (e.expl || '').length > 40)).map(e => {
    if (!e.expl && e.raw.length) e.expl = e.raw.join('\n'); const all = [e.name, e.setup, e.expl, e.rules, e.focusTxt, e.players, fm.spieler, fm.schwerpunkt, fm.phase, fm.tags].filter(Boolean).join(' \n '), fit = {};
    const pm = /(\d{1,2})\s*(?:-|–|bis)\s*(\d{1,2})\s*(?:feld)?spieler/i.exec(all) || /(\d{1,2})\s*(?:-|–|bis)\s*(\d{1,2})/.exec(e.players || fm.spieler || ''), one = /(\d{1,2})\s*(?:feld)?spieler/i.exec(e.players || fm.spieler || ''), gg = /(\d{1,2})\s*(?:gegen|vs?\.?|:|v)\s*(\d{1,2})/i.exec(e.name);
    if (pm) for (let n = Math.max(1, +pm[1]); n <= Math.min(21, +pm[2]); n++) fit[n] = 2; else if (one) fit[Math.min(21, +one[1])] = 3; else if (gg) { const s = +gg[1] + +gg[2]; if (s <= 21) fit[s] = 3; if (s + 1 <= 21) fit[s + 1] = 2; if (s > 2) fit[s - 1] = 2; }
    const ph = [[/umschalt\w* (nach|bei) ballgewinn|\bU\+|konter/i, 'UBG'], [/umschalt\w* (nach|bei) ballverlust|\bU[−-]|gegenpress/i, 'UBV'], [/gegnerische?r? ballbesitz|\bB[−-](?!\w)|pressing|verteid/i, 'GBB'], [/eigene?r? ballbesitz|\bB\+|spielaufbau|positionsspiel/i, 'EBB'], [/standard|eckball|freisto/i, 'STD'], [/sprint|athletik|laufschule/i, 'ATH']].filter(([re]) => re.test(all)).map(x => x[1]).slice(0, 2);
    const tph = [[/aufwärm|aktivier|rondo|warm-?up/i, 'akt'], [/spielform|\d+ ?(gegen|vs) ?\d+/i, 'spiel'], [/abschlussspiel/i, 'abschluss'], [/übungsform|passform|technik/i, 'uebung']].filter(([re]) => re.test(e.name + ' ' + (fm.tags || '') + ' ' + (e.path || ''))).map(x => x[1]).slice(0, 2);
    const cat = EXCATS.find(c => all.toLowerCase().includes(c.toLowerCase())) || '';
    return { name: e.name.slice(0, 80), cat, setup: e.setup || '', expl: e.expl || '', rules: e.rules || '', focusTxt: e.focusTxt || '', coach: e.coach || '', coachDef: e.coachDef || '', provo: e.provo || '', variations: e.variations || '', material: e.material || '', players: (e.players || fm.spieler || '').split('\n')[0].slice(0, 60), fit, phases: ph, tphases: tph, intensity: /hoch/i.test(e.intTxt || fm['intensität'] || '') ? 'hoch' : /niedrig|gering/i.test(e.intTxt || '') ? 'niedrig' : '', src: 'Notiz „' + base + '“' };
  });
}
// Sammlungen: jeder Absatz „**12. Name:** Beschreibung“ ist eine Übung. Phase kommt aus dem Ordner bzw. der Einordnung nach Nummern, die Trainingsphase aus der Abschnittsüberschrift
const MD_NEIN = /^(bereits|bestehend|ergänzung|kurzfassung|quelle|herkunft|einordnung|hinweis|vertiefung|direkt nutzbar|einstiegsreihenfolge|kultureller|psychologischer|fokus|spiel$|leitfrage|bewusst|drei weitere|vergleichsstudie|am spieltag|einheit \d|warum|was |woran|heads up|zentrale|länder|belgien|kroatien|argentinien|frankreich|spanien|niederlande|portugal|deutschland|england|internation|brasilien|neu recherchiert|scanning$|ehrlich)/i;
const mdPh = s => /B\+|eigener ballbesitz/i.test(s) ? 'EBB' : /B[-−–](?!\w)|gegnerischer ballbesitz/i.test(s) ? 'GBB' : /U\+|ballgewinn/i.test(s) ? 'UBG' : /U[-−–](?!\w)|ballverlust/i.test(s) ? 'UBV' : /standard/i.test(s) ? 'STD' : '';
function mdAbsatz(text, path) {
  const base = path.replace(/\.[^.]+$/, '').split('/').pop(); if (!/portfolio|sammlung|rondo|challenge|übungen/i.test(base)) return [];
  text = text.replace(/\r/g, '').replace(/^---\n[\s\S]*?\n---\n?/, ''); const nr = {}, out = []; let sec = '', cur = null, ph0 = mdPh(path); const rondo = /rondo/i.test(base);
  for (const m of text.matchAll(/^\*\*(B\+|B-|U\+|U-|Standards)[^\n]*\*\*\n([^\n]+)/gm)) for (const n of m[2].replace(/\([^)]*\)|§\d+|\d+\.\d+\.\d+/g, '').match(/\b\d{1,2}\b/g) || []) nr[n] = mdPh(m[1]);
  const flush = () => { if (cur) out.push(cur); cur = null; };
  for (const l of text.split('\n')) { const h = /^#{2,4}\s+(.*)$/.exec(l); if (h) { flush(); sec = mdClean(h[1]).replace(/^(\d+|[A-Z])\.\s*/, ''); continue; }
    const m = /^\*\*(.+?)\*\*\s*:?\s*(.*)$/.exec(l); if (m) { flush(); let n = mdClean(m[1]).replace(/:$/, ''), z = /^(\d{1,2})\.\s*/.exec(n); n = n.replace(/^\d{1,2}\.\s*/, '').replace(/^(neu|eigene idee|bestehend)(\s*\d+)?(\s*\([^)]*\))?\s*[:–-]\s*/i, '').replace(/^(der|die|das|ein|eine) (?=[A-ZÄÖÜ])/, ''); const q = /\s*\(([^()]{4,70})\)$/.exec(n); n = n.replace(/\s*\([^()]*\)$/, '').replace(/[„“"]/g, '').trim();
      if (n.length < 4 || MD_NEIN.test(mdClean(m[1]).replace(/^\d+\.\s*/, '')) || /^heads up/i.test(n) || /^(quellen|fundstücke|länder)/i.test(sec)) continue; cur = { n: n[0].toUpperCase() + n.slice(1), z: z && z[1], sec, q: q ? q[1] : '', t: [mdClean(m[2])] }; continue; }
    if (cur && l.trim() && !/^[|>*]|^---/.test(l.trim())) cur.t.push(mdClean(l.replace(/^\s*([-*+]|\d+\.)\s+/, ''))); else if (cur && /^---/.test(l)) flush(); }
  flush(); const W = /spieler|feld|meter|\bm\b|ball|verteidiger|angreifer|trainer|gegen|torwart|zone|pass|sprint|partner/gi;
  return out.map(x => ({ ...x, t: x.t.filter(Boolean).join('\n') })).filter(x => x.t.length > 60 && new Set((x.t.match(W) || []).map(w => w.toLowerCase())).size >= 2).map(x => {
    const a = x.n + ' ' + x.t, S = x.sec, g = /(\d{1,2})\s*(?:-?gegen-?|vs?\.?)\s*(\d{1,2})(?:\s*(?:\+|plus)\s*(\d|zwei|drei|einem?))?/i.exec(a), fit = {}; if (g) { const s = +g[1] + +g[2] + (g[3] ? +g[3] || { zwei: 2, drei: 3 }[g[3]] || 1 : 0); if (s > 2 && s < 23) for (let k = 1; k <= 4; k++) { const v = s * k; for (const [d, w] of [[0, 3], [1, 2], [2, 1], [-1, 1]]) if (v + d <= 22 && v + d > 2) fit[v + d] = Math.max(fit[v + d] || 0, k > 2 ? Math.min(w, 2) : w); } }
    const tph = /aufwärm|ritual/i.test(S) ? ['akt'] : /abschlussspiel|freies/i.test(S) ? ['abschluss'] : /rondo/i.test(x.n) || rondo && !/konter|spaziergang/i.test(x.n) ? ['akt'] : /spielform|positionsspiel|\bspiel\b/i.test(x.n + ' ' + (/technik|standard|ecke|einwurf|freist/i.test(S) ? '' : S)) || g && +g[1] > 3 ? ['spiel'] : ['uebung'], p = x.z && nr[x.z] || (Object.keys(nr).length ? /standard/i.test(S) ? 'STD' : /aufwärm/i.test(S) ? 'ATH' : '' : ph0);
    return { name: x.n.slice(0, 80), cat: EXCATS.find(c => a.toLowerCase().includes(c.toLowerCase())) || '', setup: '', expl: x.t, rules: '', focusTxt: ph0 || Object.keys(nr).length ? S.replace(/\s*\(.*$/, '').slice(0, 80) : '', coach: '', coachDef: '', provo: '', variations: '', material: '', players: '', fit, phases: p ? [p] : [], tphases: tph, intensity: '', src: `Notiz „${base}“${x.q ? ' · ' + x.q : ''}` }; });
}
const mdLesen = (text, path) => { const a = mdAbsatz(text, path); return a.length > 2 ? a : mdParse(text, path); };
const MDI = { list: null, sel: new Set(), files: 0, seen: 0 };
function mdSheet(msg = '') {
  const L = MDI.list, T = 'Übungen aus Notizen';
  if (!L) return Sheet.open(T, `<p class="small" style="margin-top:0">Liest Übungen aus deinen Notizen (Obsidian/Markdown oder Text): Jede Notiz oder Überschrift mit <i>Aufbau</i>, <i>Ablauf</i> oder <i>Regeln</i> wird eine Übung. Coachingpunkte, Variationen, Material und Spielerzahl werden erkannt. In Portfolios und Sammlungen zählt jeder Absatz, der mit einem fett geschriebenen Namen beginnt. Du siehst erst eine Liste und wählst aus.</p>
    ${msg ? `<div class="err">${esc(msg)}</div>` : ''}<div class="mdbtns"><label class="btn primary">${icon('box')} Ganzen Ordner wählen<input type="file" webkitdirectory hidden data-a="mdFiles"></label><label class="btn">Einzelne Notizen<input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" multiple hidden data-a="mdFiles"></label></div>
    <div class="tiny mute" style="margin:8px 2px 14px">Am Laptop: den Vault-Ordner auswählen. Die Notizen bleiben auf deinem Gerät, nur die ausgewählten Übungen werden gespeichert.</div>
    <div class="f"><label for="md-txt">Oder Text einfügen</label><textarea id="md-txt" placeholder="# 4 gegen 2&#10;Aufbau: Feld 10 × 10 m …&#10;Regeln: …" style="min-height:110px"></textarea></div>`, `<button class="btn primary" data-a="mdText">Text auswerten</button>`);
  const have = new Set(Store.all('exercise').map(e => catKey(e.name)));
  Sheet.open(T, `<p class="small" style="margin-top:0"><b>${cap(L.length, 'Übung', 'Übungen')}</b> in ${cap(MDI.seen, 'Notiz', 'Notizen')} gefunden. Häkchen = wird übernommen. Übungen, die es schon gibt, sind abgewählt.</p><div class="row" style="gap:8px;margin:6px 0 10px"><button class="chip" data-a="mdAll" data-v="1">Alle</button><button class="chip" data-a="mdAll" data-v="0">Keine</button><button class="chip" data-a="mdAll" data-v="new">Nur neue</button></div>
    <div class="card list pptlist">${L.map((x, i) => `<label class="li pptrow"><input type="checkbox" data-a="mdPick" data-i="${i}" ${MDI.sel.has(i) ? 'checked' : ''}><span class="grow"><span class="t">${esc(x.name)}</span><span class="s">${esc([x.phases.map(gpS).join(' '), x.cat, fitRange(x), x.src].filter(Boolean).join(' · '))}${have.has(catKey(x.name)) ? ' · <b style="color:var(--warn)">schon vorhanden</b>' : ''}</span><span class="s clamp2">${esc((x.setup || x.expl || x.rules).replace(/\n/g, ' · '))}</span></span></label>`).join('')}</div>`,
    `<button class="btn" data-a="mdBack">Zurück</button><button class="btn primary" data-a="mdGo" ${MDI.sel.size ? '' : 'disabled'}>${cap(MDI.sel.size, 'Übung', 'Übungen')} übernehmen</button>`);
}
function mdTake(list, seen) {
  const uniq = new Map(); for (const x of list) if (x.name && !uniq.has(catKey(x.name))) uniq.set(catKey(x.name), x); MDI.list = [...uniq.values()].sort(byName); MDI.seen = seen;
  if (!MDI.list.length) { MDI.list = null; return mdSheet(`In ${cap(seen, 'Notiz', 'Notizen')} keine Übung erkannt. Eine Übung braucht mindestens einen Abschnitt „Aufbau“, „Ablauf“ oder „Regeln“.`); }
  const have = new Set(Store.all('exercise').map(e => catKey(e.name))); MDI.sel = new Set(MDI.list.map((x, i) => have.has(catKey(x.name)) ? -1 : i).filter(i => i >= 0)); mdSheet();
}
Object.assign(window.AX, {
  topicOpen: el => topicCard(el.dataset.id),
  cueTake: el => { const t = Store.data(el.dataset.id); if (Store.patch(el.dataset.id, 'topic', { cues: cueFor(t.title) })) { toast('Karte gespeichert'); render(); topicCard(el.dataset.id); } },
  cueAll: () => { const ts = Store.all('topic').filter(t => !topicCues(t).length && cueFor(t.title)); if (!ts.length) return toast('Keine weiteren Vorschläge'); if (!confirm(`${cap(ts.length, 'Thema bekommt', 'Themen bekommen')} die vorgeschlagenen Stichworte. Du kannst jede Karte danach ändern. Übernehmen?`)) return; ts.forEach(t => Store.patch(t.id, 'topic', { cues: cueFor(t.title) })); toast(`${ts.length} Karten angelegt`); render(); },
  ideaPlan: el => ideaPlan(el.dataset.id),
  ideaPlanGo: async el => { const d = el.dataset.d || $('#ip-d')?.value, time = $('#ip-t')?.value || '', g = Store.get(el.dataset.id); if (!d) return toast('Bitte einen Tag wählen'); const k = D.week(d).key, w = { ...weekData(k) };
    w.events = [...(w.events || []), { id: uid('ev'), d: dayIdx(d), type: 'event', title: g.title, time, note: g.text || '', idea: g.id }]; if (!Store.put('week:' + k, 'week', w)) return; await Sheet.close(); toast(`Eingeplant: ${D.long(d)}`); render(); },
  mdImport: () => { MDI.list = null; mdSheet(); }, mdBack: () => { MDI.list = null; mdSheet(); },
  mdText: () => { const t = $('#md-txt').value; if (!t.trim()) return toast('Bitte Text einfügen'); mdTake(mdParse(t, 'Eingefügter Text'), 1); },
  mdAll: el => { const v = el.dataset.v, have = new Set(Store.all('exercise').map(e => catKey(e.name))); MDI.sel = new Set(MDI.list.map((_, i) => i).filter(i => v === '1' || (v === 'new' && !have.has(catKey(MDI.list[i].name))))); mdSheet(); },
  mdGo: async () => { const have = new Map(Store.all('exercise').map(e => [catKey(e.name), e])); let n = 0; for (const i of MDI.sel) { const x = MDI.list[i], old = have.get(catKey(x.name)); // Vorhandenes nie leeren: nur Felder ergänzen, die noch fehlen
      const d = old ? { ...Store.data(old.id) } : { diff: '', rating: 0, variant: '' }; for (const [k, v] of Object.entries(x)) if (!d[k] || (typeof d[k] === 'object' && !Object.keys(d[k]).length)) d[k] = v; if (Store.put(old ? old.id : uid('ex'), 'exercise', d)) n++; }
    MDI.list = null; await Sheet.close(); UI.ex.sort = 'name'; render(); toast(`${cap(n, 'Übung', 'Übungen')} übernommen`); },
});
document.addEventListener('change', async e => { const el = e.target, a = el.dataset && el.dataset.a;
  if (a === 'mdPick') { const i = +el.dataset.i; el.checked ? MDI.sel.add(i) : MDI.sel.delete(i); const b = $('#sheet [data-a="mdGo"]'); if (b) { b.textContent = cap(MDI.sel.size, 'Übung', 'Übungen') + ' übernehmen'; b.disabled = !MDI.sel.size; } return; }
  if (a !== 'mdFiles') return; const fs = [...el.files].filter(f => /\.(md|markdown|txt)$/i.test(f.name) && !/(^|\/)\.(obsidian|trash)\//.test(f.webkitRelativePath || '') && f.size < 2e6); if (!fs.length) return mdSheet('Keine Notizen (.md oder .txt) gefunden.');
  Sheet.open('Übungen aus Notizen', `<p class="small">Lese ${cap(fs.length, 'Notiz', 'Notizen')} …</p>`); const out = []; for (const f of fs) { try { out.push(...mdLesen(await f.text(), f.webkitRelativePath || f.name)); } catch (err) { console.warn(f.name, err); } } mdTake(out, fs.length); });
