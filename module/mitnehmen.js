'use strict';
/* Vom Spiel in die nächste Woche: Was der Trainer bei „Was nehmen wir mit ins Training?“ schreibt (game.reviewTrain) und die Antwort auf die Frage
   des Testspiels (game.frage, antw, antwT) steht in der Trainingswoche danach neben dem Schwerpunkt. Passende Themen rücken im Wochenplaner nach oben.
   Der Schwerpunkt kommt nie daraus. Nur angezeigt, nichts kopiert.
   game.mitOk = Kennzahl des Textes, den der Trainer mit „Erledigt“ weggetippt hat. Ändert er den Text, steht er wieder da. */
window.AX = window.AX || {};
const MN_A = { ja: 'Ja', teils: 'Teilweise', nein: 'Noch nicht' };

// ── Sätze über einen einzelnen Jungen bleiben im Spiel: Die Woche kann am Laptop in der Kabine offen sein. Im Vereinsheim (EMBED) steht gar kein Text ──
const mnTeile = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').split(/[^\p{L}]+/u).filter(x => x.length > 1);
// „Torwart“, „Sechser“, „10er“ meinen in der Einzahl einen Jungen. Ausnahmen: Mehrzahl, der Gegner und „den Zehner finden“. Spitznamen nur, wenn sie als Kurzname im Kader stehen
const MN_ROLLE = /^(torwart|torhüter|keeper|kapitän|\p{L}*verteidiger|stürmer|sechser|achter|zehner|(6|7|8|9|10)er)$/u, MN_VIELE = /^(die|unsere|alle|beide|mehr|zum|ihr|ihre|ihren|deren|gegner\p{L}*)$/u, MN_SIND = /^(müssen|sollen|haben|sind|waren|stehen)$/;
const mnRolle = s => { const w = s.toLowerCase().match(/[\p{L}\d]+/gu) || []; return w.some((x, i) => (MN_ROLLE.test(x) && !MN_VIELE.test(w[i - 1] || '') && !MN_SIND.test(w[i + 1] || '') && !(w[i - 1] === 'den' && /einbinden|anspielen|finden|suchen/.test(s))) || (/^\d\d?$/.test(x) && /^(der|die)$/.test(w[i - 1]) && /^(hat|ist|war|muss|steht|geht|kommt|soll)$/.test(w[i + 1]))); };
function mnEiner(s) {
  const W = mnTeile(s), klein = W.map(x => x.toLowerCase()), hat = (l, n) => l.some(w => w === n || w === n + 's');
  return /(\bnr\.?|\bnummer|#)\s*\d/i.test(s) || mnRolle(s)
    || Store.all('player').some(p => { const [vor, ...nach] = String(p.name || '').trim().split(/\s+/); return [...mnTeile(p.short), ...mnTeile(vor)].some(n => hat(klein, n.toLowerCase())) || nach.flatMap(mnTeile).some(n => hat(W, n)); });
}
// Ab dem Satz mit dem Namen fällt der Rest der Zeile weg, der nächste Satz meint oft noch denselben Jungen
function mnOhne(s) {
  s = String(s || '').trim(); if (!s || !mnEiner(s)) return { t: s, weg: false };
  const t = s.split('\n').map(z => { let zu = false; return (z.match(/.*?(?:[\p{L}\d]{3,}[.!?]+(?=\s|$)|$)/gu) || []).filter(x => !(zu = zu || mnEiner(x) || /(^|[^\p{L}])(er|ihm|ihn|sein\p{L}*)(?!\p{L})/iu.test(x))).join('').trim(); }).filter(Boolean).join('\n');
  return { t, weg: true };
}

// ── Welche Sätze gehören in diese Woche? ──
const mnSig = g => [...[g.reviewTrain, g.frage, g.antw, g.antwT].join('|')].reduce((h, c) => (h * 31 + c.codePointAt(0)) | 0, 7);
const mnFrage = g => g.type === 'Test' && g.frage && MN_A[g.antw];
// Eine Woche ganz ohne Training (Ferien, alles abgesagt) zählt nicht als „nächste Woche“
const mnFrei = mon => { const key = D.week(mon).key, l = weekDays(key); return l.length && l.every(d => { const dd = (weekData(key).days || {})[d] || {}; return dd.cancelled || (isHoliday(D.add(mon, d - 1)) && !trainingPlanned(dd)); }); };
function mnSaetze(key) {
  const mon = D.fromKey(key); if (D.add(mon, 6) < D.today()) return []; let von = D.add(mon, -7); for (let i = 0; i < 4 && mnFrei(von); i++) von = D.add(von, -7);
  return Store.all('game').filter(g => !g.cancelled && !g.tentative && g.date >= von && g.date < mon && (String(g.reviewTrain || '').trim() || mnFrage(g)) && g.mitOk !== mnSig(g))
    .sort((a, b) => byDate(b, a) || (b.kickoff || '').localeCompare(a.kickoff || '')).slice(0, 2)
    .map(g => { const s = mnOhne(g.reviewTrain), f = mnFrage(g) ? mnOhne(g.frage) : null, l = f ? mnOhne(g.antwT) : null; return { g, satz: s.t, frage: f && f.t, antw: f && f.t ? g.antw : '', lern: l ? l.t : '', weg: s.weg || !!(f && f.weg) || !!(l && l.weg) }; });
}
// Höchstens zwei Zeilen Text, Antippen klappt auf
const mnAuf = id => (UI.mn || (UI.mn = new Set())).has(id);
const mnKarte = key => EMBED ? '' : mnSaetze(key).map(x => { const id = esc(x.g.id), auf = mnAuf(x.g.id), t = [x.satz && esc(x.satz), x.antw && `<b>${MN_A[x.antw]}:</b> ${esc(x.frage)}`, x.lern && esc(x.lern)].filter(Boolean).join('\n');
  return `<div class="mn"><div class="mnk"><small>Gegen ${esc(shortOpp(x.g.opponent))}, ${D.wd(x.g.date)} ${D.short(x.g.date)}</small><button class="link" data-a="mnOk" data-id="${id}" data-week="${key}">Erledigt</button></div>${t ? `<button class="mnt ${auf ? 'auf' : ''}" data-a="mnMehr" data-id="${id}" aria-expanded="${auf}"><span>${t}</span></button>` : ''}${x.weg ? `<small>${t ? 'Der Rest steht nur im Spiel.' : 'Steht nur im Spiel, es geht um einen Spieler.'}</small>` : ''}</div>`; }).join('');

// ── Erkennen: [Muster für Satz und Titel des Themas, Spielphase]. Je Satzteil zählt die erste Zeile, die passt ──
const MN_W = [
  [/restverteid|ab(ge)?sicher/, 'UBV'], [/gegen-?pres+ing|gegen-?press|nachsetz|nach (dem )?ballverlust|\bu[−-](?!\w| und)/, 'UBV'],
  [/nach (dem )?ballgewinn|umschalten nach vorn|\bu\+/, 'UBG'], [/umschalt/, ''],
  [/\beck(en?|b[aä]ll\w*)\b|freist[oö](ß|ss)|einw[uü]rf|\bstandards?\b|standardsituation/, 'STD'],
  [/aufbau|von hinten raus|torabst[oö](ß|ss)|\bb\+/, 'EBB'], [/seitenwechsel|verlager/, 'EBB'], [/freilauf|anbieten|zwischen den linien/, 'EBB'],
  [/verschieb|kompakt|\babst[aä]nd|\bb[−-](?!\w| und)/, 'GBB'], [/zweik[aä]mpf/, 'GBB'], [/(^|[^n-])pres+ing|\bpressen\b|anlaufen/, 'GBB'],
  [/passspiel|passsch[aä]rfe|zuspiel/, ''], [/erste[rn]? kontakt|ballannahme|ballmitnahme/, ''], [/vororient|schulterblick|offene stellung/, ''],
  [/dribb(el|ling)|(1|eins)[ -]?gegen[ -]?(1|eins)/, ''], [/abschluss(?!spiel)|abschlüsse|torsch[uü]ss/, ''], [/flanke/, ''], [/kopfb[aä]ll/, ''], [/kommunik|coachen/, '']];
// Ein Thema rückt nur vor, wenn der Satzteil einen Mangel oder Auftrag nennt. Lob schiebt nie, im Zweifel passiert nichts
const mnRx = t => new RegExp(` (${t})(?= )`, 'u');
const MN_LOB = "gut\\p{L}*|super|top|stark\\p{L}*|klasse|toll|perfekt|überragend|ordentlich|lob\\p{L}*|sitzt|klappt\\p{L}*|geklappt|funktionier\\p{L}*|passt|gewonnen|zufrieden|erledigt", MN_NIE = "nicht|nichts?|nie|niemals|kaum|null|kein\\p{L}*", MN_KEIN = "nicht|nie|kaum|kein\\p{L}*|zu selten|zu wenig";
const MN_M = "fehl(?:t|te|ten|en|er)|schlecht\\p{L}*|schwach|verloren|gegentor\\p{L}*|zu (?:wenig|viele?|selten|spät|früh|langsam|hektisch|ungenau|unsauber|passiv|offen|weit|tief|hoch|groß|gros|lang|kurz)|muss|müssen|müssten|sollten|üben|trainieren|verbessern|arbeiten|lieber|stattdessen|(?<!(?:viel|schon|deutlich|etwas|immer|wieder|heute|war|waren|lief|läuft|klappt) )besser(?! (?:als|geworden))";
const MN_X = { lob: mnRx(MN_LOB), lobNein: mnRx(`(?:${MN_KEIN})(?: \\p{L}+)? (?:${MN_LOB})|(?:${MN_LOB})(?: \\p{L}+)? (?:${MN_KEIN})`), mangel: mnRx(MN_M), nie: mnRx(MN_NIE), doppelt: mnRx(`(?:${MN_NIE})(?: \\p{L}+)? (?:${MN_M})|(?:fehl\\p{L}*|muss|müssen)(?: \\p{L}+)? (?:nicht|nie|kein\\p{L}*)`),
  aus: mnRx("statt|nicht (?:mehr|nur)|kein\\p{L}*(?: \\p{L}+)? mehr|nötig|brauchen(?: wir)? (?:nicht|kein\\p{L}*)"), nieGut: mnRx("gegner\\p{L}*|zugelassen|verloren|gegentor\\p{L}*|fehler\\p{L}*|problem\\p{L}*|lassen|geschlafen|(?:ver)?pennt|gepennt") };
const mnWorte = s => (s.match(/[\p{L}\d]+/gu) || []), mnTeilsaetze = s => s.toLowerCase().replace(/[\s,;]+(?=(?:lieber|sondern|stattdessen)(?!\p{L}))/gu, ' statt\n').split(/[.;!?]+(?=\s|$)|\n+|,(?!\s*(?:das|die|der|den|dem|da|was|weil|denn|dass|wenn)\b)|\baber\b/).map(x => x.trim()).filter(Boolean);
function mnAuftrag(s) {
  const w = ` ${mnWorte(s).join(' ')} `, X = MN_X; if (X.aus.test(w)) return false; if (X.lobNein.test(w)) return true; if (X.lob.test(w) || X.doppelt.test(w)) return false; if (X.mangel.test(w)) return !(X.nie.test(w) && X.nieGut.test(w));
  // „keine Kommunikation“, „Zweikämpfe nicht angenommen“: Verneinung dicht am Thema
  const m = MN_W.map(([rx]) => s.match(rx)).find(Boolean); if (!m || X.nieGut.test(w)) return false;
  return X.nie.test(` ${mnWorte(s.slice(0, m.index)).slice(-3).join(' ')}  ${mnWorte(s.slice(m.index + m[0].length).replace(/^\p{L}+/u, '')).slice(0, 3).join(' ')} `);
}
const mnWill = s => mnTeilsaetze(s).filter(mnAuftrag);
// Was der Satz mit einem Thema zu tun hat: 2 = das Thema selbst, 1 = nur die Spielphase, 0 = nichts Erkennbares
function mnPasst(teile, t, ph) {
  const ti = String(t.title || '').toLowerCase().trim(), z = teile.map(s => MN_W.find(([rx]) => rx.test(s))).filter(Boolean);
  if (z.some(([rx]) => rx.test(ti)) || (ti.length > 4 && teile.some(s => s.includes(ti) && !s.includes('gegen ' + ti)))) return 2;
  return z.some(([, p]) => p && p !== ph && (t.phases || []).includes(p)) ? 1 : 0;
}
// Für den Wochenplaner: Thema → { p: Punkte, y: Grund }. Eine Frage mit „Ja“ ist beantwortet und schiebt nichts
function mnThemen(key, ph) {
  const S = mnSaetze(key).map(x => ({ g: x.g, teile: [...mnWill(x.satz), ...(['nein', 'teils'].includes(x.antw) ? mnTeilsaetze(x.frage) : [])] })).filter(x => x.teile.length);
  return t => { let o = null; S.forEach((x, i) => { const n = mnPasst(x.teile, t, ph), p = n === 2 ? 14 - i : n ? 3 - i : 0; if (p > (o ? o.p : 0)) o = { p, y: EMBED ? '' : `aus dem Spiel gegen ${shortOpp(x.g.opponent)}` }; }); return o; };
}

Object.assign(window.AX, {
  mnMehr: el => { const id = el.dataset.id, auf = !mnAuf(id); UI.mn[auf ? 'add' : 'delete'](id); el.classList.toggle('auf', auf); el.setAttribute('aria-expanded', auf); },
  mnOk: el => {
    const { id, week } = el.dataset, g = Store.data(id), P = UI.pl, frisch = P && P.sig === plSig(P.key); if (Store.patch(id, 'game', { mitOk: mnSig(g) }) === false) return;
    if (frisch) P.sig = plSig(P.key); // der offene Vorschlag bleibt, wie er ist
    toast('Erledigt. Im Spiel steht es weiter'); const wahl = !$('#sheet').hidden && $('#sheet .phlist'); render(); if (wahl) A.phasePick(el);
  },
});
