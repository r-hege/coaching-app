/* Trainingsarchiv, Kurzreflexion nach dem Spiel, Saisonziele, Übungen zu Baustellen (Version 4.11)
   Foto vom Training: week.days[d].pic = { p, t, w, h, b } im Bilder-Speicher der Übungen
   Kurzreflexion: game.refl { auf, ko, zk, dr } je 1–5 */

// ── Foto pro Training ──
const picBox = (key, d, dd) => `<div class="sub"><span class="grow">Foto vom Training</span></div>${dd.pic ? `<div class="tpic"><button data-a="dayPicOpen" data-week="${key}" data-day="${d}" aria-label="Foto groß anzeigen">${Img.tag(dd.pic.t || dd.pic.p, '', 'Foto vom Training')}</button><button class="iconbtn" data-a="dayPicDel" data-week="${key}" data-day="${d}" aria-label="Foto löschen">${icon('trash')}</button></div>`
  : `<label class="addbox tpadd">${icon('plus')}<span><b>Foto hinzufügen</b><small>Am besten nur Aufbau oder Tafel. Spieler nur mit Einwilligung der Eltern.</small></span><input type="file" accept="image/*" hidden data-a="dayPic" data-week="${key}" data-day="${d}"></label>`}`;
async function dayPicAdd(el) {
  const f = el.files[0], { week: k, day: d } = el.dataset; el.value = ''; if (!f) return; toast('Foto wird gespeichert …');
  try { const im = await Img.store('training-' + D.add(D.fromKey(k), d - 1), await Img.shrink(f)); setDay(k, +d, { pic: im }); toast('Foto gespeichert'); render(); } catch (err) { alert(imgErr(err)); }
}
function trainingPics() { const l = []; for (const w of Store.all('week')) { const key = w.id.slice(5); if (!/^\d{4}-W\d\d$/.test(key)) continue; for (const [d, dd] of Object.entries(w.days || {})) if (dd && dd.pic) l.push({ key, d: +d, dd, date: D.add(D.fromKey(key), d - 1), ph: w.phase || '' }); } return l.sort((a, b) => b.date.localeCompare(a.date)); }
function viewArchiv() {
  const all = trainingPics(), f = UI.archiv || '', ph = [...new Set(all.map(x => x.ph).filter(p => GP[p]))], l = f ? all.filter(x => x.ph === f) : all;
  let h = ph.length > 1 ? chips([['', 'Alle'], ...ph.map(k => [k, gpS(k)])], f, 'archivPh') : '';
  h += l.length ? `<div class="tarch">${l.map(x => `<button data-a="dayPicOpen" data-week="${x.key}" data-day="${x.d}">${Img.tag(x.dd.pic.t || x.dd.pic.p, '', 'Training ' + D.short(x.date))}<b>${WD[x.d].slice(0, 2)} ${D.short(x.date)}</b><small>${esc([GP[x.ph] ? gpS(x.ph) : '', (x.dd.topics || []).map(i => (Store.data(i) || {}).title).filter(Boolean)[0] || ''].filter(Boolean).join(' · ') || 'ohne Schwerpunkt')}</small></button>`).join('')}</div>` : '<div class="empty">Noch keine Fotos. Du fügst sie im Trainingstag hinzu: Training → Trainingswoche → Tag antippen.</div>';
  return { title: 'Archiv', back: true, html: h };
}

// ── Kurzreflexion: vier Fragen, passend zu den Zielen mit „Kurzbewertung nach dem Spiel“ ──
const REFLQ = [['auf', 'Aufbau mit dem Torwart', 'EBB', /torwart ins spiel/i], ['ko', 'Kommandos und Coaching untereinander', '', /kommunikation auf dem platz/i], ['zk', 'Zweikämpfe, Reaktion nach Gegentoren', 'GBB', /zweikampfst/i], ['dr', 'Durchschlagskraft im letzten Drittel', 'EBB', /letztes drittel/i]];
const reflRows = (g, id) => REFLQ.map(([k, l]) => `<div class="rfq"><span>${l}</span><div class="rate">${[1, 2, 3, 4, 5].map(n => `<button class="${(g.refl || {})[k] === n ? 'on' : ''}" style="--rc:${RATE[n].c}" data-a="reflSet" data-id="${esc(id)}" data-k="${k}" data-v="${n}" aria-label="${l}: ${n} von 5">${n}</button>`).join('')}</div></div>`).join('');
const reflAvg = k => { const l = Store.all('game').filter(g => !g.cancelled && (g.refl || {})[k]).sort(byDate).slice(-5).map(g => g.refl[k]); return l.length ? { n: l.length, q: l.reduce((a, b) => a + b, 0) / l.length } : null; };
function reflSheet(id) { const g = Store.get(id); if (!g) return; Sheet.open('Kurz zum Spiel', `<div class="att-top"><b>${esc(shortOpp(g.opponent))}</b><span>${esc(resText(g))}</span></div><div class="tiny mute" style="margin-bottom:4px">1 = schwach, 5 = stark. Alles freiwillig.</div>${reflRows(g, id)}`, `<button class="btn primary" data-a="reflDone" data-id="${esc(id)}">Fertig</button>`); Sheet.kind = 'refl'; }
// Schwächster Punkt (höchstens 2) → Vorschlag für den Wochenschwerpunkt
function reflSuggest(mon) { const g = Store.all('game').filter(x => x.refl && !x.cancelled && x.date < mon && D.diff(x.date, mon) <= 10).sort(byDate).pop(); if (!g) return null;
  const s = REFLQ.filter(q => q[2] && g.refl[q[0]] && g.refl[q[0]] <= 2).sort((a, b) => g.refl[a[0]] - g.refl[b[0]])[0]; return s ? { ph: s[2], why: `${s[1]}: ${g.refl[s[0]]} von 5 gegen ${shortOpp(g.opponent)}` } : null; }
const reflGoal = g => { const q = REFLQ.find(x => x[3].test(g.title || '')); if (!q) return null; const a = reflAvg(q[0]); return a ? `${a.q.toFixed(1).replace('.', ',')} von 5 in ${a.n === 1 ? 'einem Spiel' : `den letzten ${a.n} Spielen`}` : null; };

// ── Saisonziele in der Kabine ──
function saisonZiele() {
  const ps = phases(); if (!ps.length) return ''; const t = D.today(), hol = holidays(), wk = [...new Set(ps.flatMap(p => weeksOf(p).map(w => w.key)))].filter(k => !hol[k] && D.fromKey(k) <= t && weekData(k).phase && weekData(k).phase !== 'FREI'), Z = [];
  if (wk.length >= 4) { const c = {}; wk.forEach(k => { const p = weekData(k).phase; c[p] = (c[p] || 0) + 1; }); const ok = GP_MAIN.filter(k => (c[k] || 0) / wk.length >= GP_TARGET), low = GP_MAIN.filter(k => !ok.includes(k));
    Z.push(['Schwerpunkte über 18 %', `${ok.length} von ${GP_MAIN.length}`, ok.length / GP_MAIN.length, low.length ? 'fehlt: ' + low.map(gpS).join(', ') : 'alle im Plan', '#/saison/periodisierung']); Z.push(['Spaßwochen', `${c.FUN || 0} von ${FUN_TARGET}`, Math.min(1, (c.FUN || 0) / FUN_TARGET), '', '#/saison/periodisierung']); }
  const b = beteiligungData(); if (b.tr.length >= 3) Z.push(['Trainingsbeteiligung', Math.round(b.avg * 100) + ' %', Math.min(1, b.avg / .85), b.avg >= .85 ? 'Ziel 85 % erreicht' : 'Ziel 85 %', '#/kader/beteiligung']);
  const lg = Store.all('game').filter(g => g.type === 'Liga' && !g.cancelled && !noRate(g) && g.date <= t && parseResult(g.result)); if (lg.length) { const q = lg.reduce((s, x) => s + ({ S: 3, U: 1, N: 0 })[outcome(x)], 0) / lg.length; Z.push(['Punkte pro Ligaspiel', q.toFixed(2).replace('.', ','), q / 3, cap(lg.length, 'Spiel', 'Spiele'), '#/saison/spiele']); }
  return Z.length ? sec('Saisonziele', `<button class="link" data-a="open" data-h="#/mehr/ziele">Alle Ziele</button>`) + `<div class="card szi">${Z.map(([l, v, q, s, href]) => `<button data-a="open" data-h="${href}"><span class="szl"><span>${l}</span><b>${v}</b></span><span class="prog"><i style="width:${Math.round(q * 100)}%"></i></span>${s ? `<small>${esc(s)}</small>` : ''}</button>`).join('')}</div>` : '';
}

// ── Übungen zu Baustellen: zuerst von Hand zugeordnete, sonst Treffer im Text ──
const BAUWORT = { wf: 'schwach|beidfüß', vis: 'übersicht|umblick|vororient', dec: 'entscheid', posb: 'freilauf|positionsspiel', posn: 'stellungsspiel|verschieb' };
function bauUebungen(k) { const L = DEVA[k]; if (!L) return []; const all = Store.all('exercise'), hand = all.filter(e => (e.bau || []).includes(k)), rx = new RegExp(BAUWORT[k] || L.l.toLowerCase().replace(/[^a-zäöüß ]/g, '').split(' ').filter(w => w.length > 4).map(w => w.slice(0, 9)).join('|') || '$^', 'i');
  const text = all.filter(e => !hand.includes(e) && rx.test([e.name, e.focusTxt, e.expl, e.coach, e.cat].filter(Boolean).join(' '))); return [...hand, ...text].slice(0, 6); }
const bauUebList = k => { const l = bauUebungen(k); return l.length ? `<div class="att-sub">Aus deinen Übungen</div><div class="list einrows">${l.map(e => `<div class="li" data-a="exOpen" data-id="${esc(e.id)}"><div class="grow"><div class="t">${esc(exName(e))}</div><div class="s">${(e.bau || []).includes(k) ? 'von dir zugeordnet' : 'passt vom Text her'}</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>` : ''; };
// ── Lexikon ↔ Übungen ↔ Entwicklungsbogen: welche Merkmale gehören zu einem Thema? ──
const THEMA_BAU = { wf: /schwach|beidfüß/i, sp: /pass/i, lp: /verlager|diagonal|langer? (ball|pass)|flugball/i, fin: /abschluss|torschuss/i, dist: /distanz|fernschuss/i, mark: /deckung/i, tack: /zweikampf|tackling/i, d1: /1 ?(gegen|v|vs\.?) ?1.*(def|vert)|(def|vert).*1 ?(gegen|v|vs\.?) ?1/i, o1: /1 ?(gegen|v|vs\.?) ?1.*off|off.*1 ?(gegen|v|vs\.?) ?1|dribbl|finte/i, ctrl: /erster kontakt|mitnahme|annahme|ballkontrolle/i,
  vis: /übersicht|umblick|vororient|schulterblick/i, posb: /freilauf|positionsspiel/i, posn: /stellungsspiel|verschieb|kompakt/i, dec: /entscheid/i, com: /kommunik|coachen/i, react: /gegenpress|umschalt|reaktion/i, acc: /antritt/i, spd: /sprint|schnellig/i };
const themaBau = t => Object.keys(THEMA_BAU).filter(k => DEVA[k] && THEMA_BAU[k].test(t.title || ''));
function themaSpieler(t) { const ks = themaBau(t); if (!ks.length) return ''; const l = players().map(p => ({ p, k: devFocus(p.id).filter(k => ks.includes(k)) })).filter(x => x.k.length); return l.length ? `<div class="sub">Baustelle bei ${cap(l.length, 'Spieler', 'Spielern')}</div><div class="att-chips">${l.map(x => `<button class="attc" data-a="devPlayer" data-tab="entw" data-id="${esc(x.p.id)}" title="${esc(x.k.map(k => DEVA[k].l).join(', '))}">${esc(x.p.short || x.p.name)}</button>`).join('')}</div>` : ''; }
function uebThemen(id) { const l = Store.all('topic').filter(t => topicExercises(t).some(e => e.id === id)); return l.length ? `<div class="sub" style="margin-top:14px">Passt zu diesen Lexikon-Themen</div><div>${l.slice(0, 6).map(t => `<button class="topicchip" data-a="topicOpen" data-id="${esc(t.id)}">${esc(t.title)}</button>`).join('')}</div>` : ''; }
// Wie liefen Trainings mit dieser Übung?
const exTrainings = id => { const r = []; for (const w of Store.all('week')) for (const d of Object.values(w.days || {})) if (d && !d.cancelled && +d.rating && (d.exercises || []).includes(id)) r.push(+d.rating); return r.length ? `Trainings mit dieser Übung: ⌀ ${(r.reduce((a, b) => a + b, 0) / r.length).toFixed(1).replace('.', ',')} von 5 (${r.length}×)` : ''; };

// ── Formkurve nach Gegnerstärke: Siege gegen Starke zählen mehr, Niederlagen gegen Starke kosten kaum etwas ──
const STARK = { NLZ: 1, Regio: .85, VL: .7, BZL: .5, SDL: .3 };
const gegnerStaerke = g => { const c = findClub(g.opponent), l = c && teamOf(c, gameJg(g)).level; return STARK[l] ?? .5; };
const formPunkte = g => { const s = gegnerStaerke(g); return { S: 1.6 + 1.4 * s, U: .4 + 1.6 * s, N: 1.2 * s * s }[outcome(g)] || 0; };
const formNachGegner = () => { try { return localStorage.getItem('ca_form') === 'g'; } catch (_) { return !!UI.formG; } };

// ── Trainer am Trainingstag: feste Tage im Trainerteam, je Training änderbar ──
const trainerDa = (d, dd) => coaches().filter(x => { const o = (dd.da || {})[x.id]; return o === undefined ? (x.days || []).map(Number).includes(+d) : o; });
const trainerZahl = (d, dd) => +dd.coaches || Math.min(2, trainerDa(d, dd).length) || 1;
const trainerRow = (key, d, dd) => { const cs = coaches(); if (!cs.length) return ''; const da = new Set(trainerDa(d, dd).map(x => x.id)); return `<div class="sub"><span class="grow">Trainer da</span><span class="tiny mute">${da.size || ''}</span></div><div class="att-chips">${cs.map(x => `<button class="attc pk ${da.has(x.id) ? 'on' : ''}" data-a="dayTr" data-week="${key}" data-day="${d}" data-id="${esc(x.id)}">${esc(firstName(x.id))}</button>`).join('')}</div>`; };

// ── Was muss mit? Material aus den geplanten Übungen, abgeglichen mit der Materialliste ──
function dayMaterial(dd) {
  const need = new Map(), stamm = s => s.toLowerCase().replace(/[^a-zäöüß ]/g, '').trim();
  for (const b of dayBlocks(dd)) for (const it of b.items || []) { const e = Store.data(it.id); if (!e || !e.material) continue;
    for (const teil of String(e.material).split(/[,;\n·•+]| und /)) { const m = teil.trim().match(/^(?:ca\.? ?)?(\d+)?\s*[x×]?\s*(.+)$/); if (!m || !stamm(m[2])) continue; const k = stamm(m[2]), n = +m[1] || 0, o = need.get(k); if (!o || n > o.n) need.set(k, { l: m[2].trim().replace(/^[-–]\s*/, ''), n }); } }
  const all = Store.all('material'); return [...need].map(([k, x]) => { const w = k.split(' ')[0].slice(0, 7), ms = all.filter(m => stamm(m.name).includes(w)); return { ...x, have: ms.length ? ms.reduce((s, m) => s + matUse(m), 0) : null }; });
}
const materialRow = dd => { const l = dayMaterial(dd); return l.length ? `<div class="sub"><span class="grow">Material</span></div><div class="mday">${l.map(x => `<span class="${x.have !== null && x.have < x.n ? 'fehlt' : ''}">${x.n ? `<b>${x.n}</b> ` : ''}${esc(x.l)}${x.have !== null && x.have < x.n ? x.have ? ` · nur ${x.have} da` : ' · fehlt' : ''}</span>`).join('')}</div>` : ''; };

// ── Übungen einordnen: eine nach der anderen, Vorschlag aus dem Text (gespeichert wird erst nach dem Tippen auf „Speichern“) ──
const EO_T = { akt: /aktivier|rondo|aufwärm|fangspiel|eckchen/g, uebung: /übungsform|passform|passfolge|passübung|parcours|torschuss|stationen|dummy|ohne gegner/g, spiel: /spielform|umschaltspiel|positionsspiel|überzahl|unterzahl|minitor|auf (zwei|2|vier|4) tore/g, abschluss: /abschlussspiel|freies spiel|turnierform/g };
const EO_P = { EBB: /ballbesitz|spielaufbau|aufbauspiel|positionsspiel|freilauf|anschlusspass|spielverlagerung|passspiel|torabschluss|torschuss/g, GBB: /verschieb|angriffspressing|mittelfeldpressing|abwehrkette|verteidig|kompakt|zustellen/g, UBG: /nach ballgewinn|ballgewinn|konter|umschalten nach vorne|tiefer erster pass/g, UBV: /nach ballverlust|gegenpress|rückeroberung|umschalten nach hinten/g, STD: /eckb[aä]ll|\becken\b|freist[oö]ß|einw[uü]rf|standardsituation/g, ATH: /sprint|sprungkraft|athletik|koordination|ausdauer|kräftigung/g };
const eoTop = (t, M) => { const l = Object.entries(M).map(([k, r]) => [k, (t.match(r) || []).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); return l.length ? [l[0][0]] : []; };
const eoOk = (t, p) => !!(t || []).length && (!!(p || []).length || t.includes('abschluss'));   // Abschlussspiele brauchen keinen Schwerpunkt
const eoOffen = () => Store.all('exercise').filter(e => !eoOk(e.tphases, e.phases)).sort(byName);
const eoVorschlag = e => { const t = exText(e), g = t.match(/(\d+) ?(?:gegen|vs?\.?|:) ?(\d+)/); let tp = eoTop(t, EO_T); if (!tp.length && g && +g[1] > 2 && +g[2] > 1) tp = ['spiel']; return { t: (e.tphases || []).length ? e.tphases : tp, p: (e.phases || []).length ? e.phases : eoTop(t, EO_P) }; };
function eoSheet(id) {
  const l = eoOffen(), da = (UI.eoSkip || []).filter(x => l.some(e => e.id === x)), e = id ? Store.get(id) && l.find(x => x.id === id) : l.find(x => !da.includes(x.id));
  if (!e) { UI.eoSkip = []; return Sheet.open('Übungen einordnen', `<div class="empty">${l.length ? `Durch. ${cap(l.length, 'übersprungene Übung bleibt', 'übersprungene Übungen bleiben')} offen.` : 'Alle Übungen sind eingeordnet.'}</div>`); }
  if (!UI.eo || UI.eo.id !== e.id) { const v = eoVorschlag(e); UI.eo = { id: e.id, t: [...v.t], p: [...v.p], auto: (!(e.tphases || []).length && v.t.length) || (!(e.phases || []).length && v.p.length) }; }
  const im = (e.imgs || [])[0], txt = [e.setup, e.expl, e.rules, e.focusTxt].filter(Boolean).join(' · ').replace(/\s+/g, ' ');
  const ch = (f, o) => `<div class="fgrp">${o.map(([k, n]) => `<button class="chip ${UI.eo[f].includes(k) ? 'on' : ''}" data-a="eoTog" data-f="${f}" data-k="${k}">${esc(n)}</button>`).join('')}</div>`;
  Sheet.open('Übungen einordnen', `<div class="tiny mute">Noch ${cap(l.length - da.length, 'Übung', 'Übungen')}${UI.eo.auto ? ' · Vorschlag aus dem Text, bitte prüfen' : ''}</div><div class="eoh">${im ? Img.tag(im.t || im.p, '', 'Übungsbild') : ''}<div><b>${esc(exName(e))}</b><p>${esc(txt.length > 190 ? txt.slice(0, 190).replace(/\s\S*$/, '') + ' …' : txt || 'Keine Beschreibung hinterlegt.')}</p></div></div>
    <div class="fl">Trainingsphase</div>${ch('t', TPH.map(t => [t.k, t.l]))}<div class="fl">Schwerpunkt</div>${ch('p', Object.entries(FOCUS).filter(([k]) => k !== 'AKT').map(([k, v]) => [k, v.s]))}`,
    `<button class="btn" data-a="eoWeiter">Überspringen</button><button class="btn primary" data-a="eoSave" ${eoOk(UI.eo.t, UI.eo.p) ? '' : 'disabled'}>Speichern</button>`);
}
const eoKarte = () => { const n = eoOffen().length; return n ? `<button class="addbox" data-a="${eoSicher().length > 2 ? 'eoAlle' : 'eoStart'}">${icon('filter')}<span><b>${cap(n, 'Übung', 'Übungen')} einordnen</b><small>Trainingsphase oder Schwerpunkt fehlt – klare Fälle alle auf einmal</small></span></button>` : ''; };

// ── Neu in der App: Liste zum Ausprobieren. Angetippt = gesehen (merkt sich nur dieses Gerät) ──
const NEU = [
  ['Version 5', [['prinz', '#/mehr/prinzipien', 'flag', 'Unsere Prinzipien', 'Eure „Immer“-Sätze mit Zuruf: im Wochenplaner, im Platz-Modus und nach dem Spiel'], ['vault', '#/training/uebungen', 'box', 'Übungen aus dem Vault', 'Übungen aus Notizen → ganzen Ordner wählen. Portfolios und Sammlungen werden jetzt erkannt'], ['plan', '#/training/plan', 'star', 'Woche vorschlagen lassen', 'Schwerpunkt, Themen, Übungen und Minuten für die ganze Woche, jede Wahl begründet und tauschbar'], ['schnell', '#/heute', 'bolt', 'Schnelleingabe', 'Oben in der Kabine: wer fehlt, Erinnerungen oder „Samstag 3:1 gewonnen“ einfach hinschreiben oder diktieren'], ['platz', '#/training/platz', 'play', 'Platz-Modus', 'Am Trainingstag: Uhr, Skizze und Coaching-Punkte Block für Block, Anwesenheit gleich mit'], ['gf', '#/training/grundformen', 'board', 'Grundformen', 'Fertige Übungen mit Skizze, Regeln und drei Coaching-Punkten'], ['jetzt', '#/heute', 'flag', 'Jetzt dran', 'Die Kabine zeigt den einen nächsten Schritt statt nur einer langen Liste'], ['faden', '#/training/woche', 'link', 'Roter Faden', 'Letztes Spiel, Schwerpunkt, nächstes Spiel. Im Spiel: Hat man das Trainierte gesehen?'], ['gespr', '#/mehr/gespraeche', 'chat', 'Spielergespräche', 'Vorbereitet aus Training, Spielzeit, Lob und Baustellen, mit Vereinbarung und Erinnerung'], ['eoalle', '#/training/uebungen', 'filter', 'Übungen auf einmal einordnen', 'Alle klaren Vorschläge mit einem Tipp übernehmen'], ['laptop', '#/heute', 'grip', 'Laptop-Ansicht', 'Seitenleiste und Spalten, sobald der Bildschirm breit genug ist'], ['period', '#/saison/periodisierung', 'saison', 'Periodisierung', 'Liegt jetzt nur noch in der Saison']]],
  ['Training', [['archiv', '#/mehr/archiv', 'cal', 'Foto pro Training', 'Im Trainings-Pop-up Foto anhängen, hier sammeln sich alle'], ['ordnen', '#/training/uebungen', 'filter', 'Übungen einordnen', 'Karte oben in der Liste, mit Vorschlag aus dem Text'], ['spaet', '#/training', 'clock', 'Zu spät', 'Beim Nachtragen: einmal tippen = gefehlt, zweimal = zu spät'], ['lex', '#/mehr/lexikon', 'search', 'Lange nicht trainiert', 'Im Lexikon, mit Abdeckung der Saison und passenden Übungen']]],
  ['Spiel', [['kabine', '#/heute', 'bolt', 'Spieltags-Ansicht', 'Am Spieltag steht in der Kabine alles für heute auf einer Kachel'], ['refl', '#/saison/spiele', 'edit', 'Kurz zum Spiel', 'Vier Fragen nach dem Ergebnis, dazu Lob für einzelne Spieler'], ['form', '#/saison/spiele', 'star', 'Formkurve nach Gegnerstärke', 'Umschalter an der Formkurve'], ['fahrt', '#/spiele/naechstes', 'users', 'Fahrten', 'Bei Auswärtsspielen: wer fährt, wer sitzt wo']]],
  ['Kader', [['einsatz', '#/kader/einsatz', 'clock', 'Wenig Spielzeit', 'Hinweis nach drei Spielwochen mit wenig Minuten'], ['bet', '#/kader/beteiligung', 'users', 'Voll dabei', 'Beteiligung je Wochentag und Zyklus, Text zum Teilen'], ['scout', '#/mehr/scouting', 'eye', 'Gäste mit Namen', 'Wer beim Training als Gast eingetragen wird, landet im Scouting']]],
  ['Organisation', [['notiz', '#/mehr/notizen', 'edit', 'Notiz-Eingang', 'Schnell aufschreiben, später Spieler, Spiel oder Thema zuordnen'], ['ziele', '#/mehr/ziele/entw', 'star', 'Baustellen im Team', 'Häufigste Themen aus den Entwicklungsbögen, mit passenden Übungen'], ['sl', '#/mehr/team/meetings', 'chat', 'Text für die Sportliche Leitung', 'Trainerteam → Meetings, fertig zum Teilen'], ['mat', '#/mehr/material', 'box', 'Material verliehen oder defekt', 'Mit Erinnerung und Inventur zur Hin- und Rückrunde']]],
];
const neuGesehen = () => { try { return JSON.parse(localStorage.getItem('ca_neu') || '[]'); } catch (_) { return []; } };
const neuOffen = () => { const g = neuGesehen(); return NEU.reduce((n, [, l]) => n + l.filter(x => !g.includes(x[0])).length, 0); };
function neuLink() { const n = neuOffen(); return `<div class="card list"><div class="li" data-a="open" data-h="#/mehr/neu"><span class="actions"><a>${icon('star')}</a></span><div class="grow"><div class="t">Neu in der App</div><div class="s">${n ? cap(n, 'Funktion', 'Funktionen') + ' zum Ausprobieren' : 'Alles angesehen'}</div></div>${icon('chev', 'chev')}</div></div>`; }
function viewNeu() { const g = neuGesehen(), n = neuOffen(); return { title: 'Neu in der App', back: true, html: `<div class="tiny mute" style="margin:0 4px 8px">Antippen öffnet die Stelle. ${n ? `Noch ${n} offen.` : 'Alles angesehen.'}</div>` + NEU.map(([t, l]) => `<div class="sub">${t}</div><div class="card list">${l.map(([k, r, ic, a, b]) => `<div class="li neu ${g.includes(k) ? 'weg' : ''}" data-a="neuGo" data-k="${k}" data-r="${r}"><span class="actions"><a>${icon(ic)}</a></span><div class="grow"><div class="t">${a}</div><div class="s">${b}</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>`).join('') }; }

window.AX = Object.assign(window.AX || {}, {
  neuGo: el => { const g = neuGesehen(); if (!g.includes(el.dataset.k)) try { localStorage.setItem('ca_neu', JSON.stringify([...g, el.dataset.k])); } catch (_) {} location.hash = el.dataset.r; },
  eoStart: () => { UI.eoSkip = []; UI.eo = null; eoSheet(); },
  eoTog: el => { const f = el.dataset.f, k = el.dataset.k, l = UI.eo[f]; UI.eo[f] = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; eoSheet(UI.eo.id); },
  eoWeiter: () => { UI.eoSkip = [...(UI.eoSkip || []), UI.eo.id]; UI.eo = null; eoSheet(); },
  eoSave: () => { const o = UI.eo; if (!eoOk(o.t, o.p)) return; Store.patch(o.id, 'exercise', { tphases: o.t, phases: o.p }); UI.eo = null; render(); eoSheet(); },
  dayPicOpen: el => { const dd = (weekData(el.dataset.week).days || {})[el.dataset.day]; if (!dd || !dd.pic) return; const s = Img.src(dd.pic.p) || el.querySelector('img')?.src; if (s) lightbox(s); },
  dayPicDel: el => { const { week: k, day: d } = el.dataset, dd = (weekData(k).days || {})[d]; if (!dd || !dd.pic || !confirmDel('Foto')) return; Img.remove([dd.pic.p, dd.pic.t]); setDay(k, +d, { pic: null }); render(); },
  formG: () => { const g = !formNachGegner(); UI.formG = g; try { localStorage.setItem('ca_form', g ? 'g' : ''); } catch (_) { } render(); },
  dayTr: el => { const { week: k, day: d, id } = el.dataset, dd = (weekData(k).days || {})[d] || {}, an = trainerDa(d, dd).some(x => x.id === id); setDay(k, +d, { da: { ...(dd.da || {}), [id]: !an }, coaches: 0 }); render(); },
  archivPh: el => { UI.archiv = el.dataset.v; render(); },
  reflSet: el => { const { id, k, v } = el.dataset, r = { ...((Store.data(id) || {}).refl || {}) }; if (r[k] === +v) delete r[k]; else r[k] = +v; Store.patch(id, 'game', { refl: r }); render(); if (!$('#sheet').hidden && Sheet.kind === 'refl') reflSheet(id); },
  reflDone: async el => { const g = Store.data(el.dataset.id); await Sheet.close(); if (g && (g.squad || []).length && !(g.subs || []).length && !g.live) subsSheet(el.dataset.id); },
});
