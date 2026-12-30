'use strict';
/* Seite der Spieler. Spricht nur mit den sp_-Funktionen der Datenbank (siehe SP_SQL in module/spieler.js) und kennt keine Trainer-Daten.
   Auf dem Gerät liegen nur der Anmelde-Schlüssel und eine angefangene, noch nicht abgeschickte Antwort (sp_entwurf). Senden und Ausloggen löschen sie. */
(() => {
  const CFG = window.APP_CONFIG || {}, KEY = 'sp_token', ENT = 'sp_entwurf', WARTEN = 10000, $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const mem = { get: () => { try { return localStorage.getItem(KEY) || ''; } catch (_) { return S.tok || ''; } }, set: v => { S.tok = v; try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (_) { } } };
  const S = { tok: '', d: null, err: '', w: 0, day: '', pop: null, q: {}, busy: false, lauf: '', netz: null, n: 0, at: 0, abs: { von: '', bis: '' } };
  // Angefangene Antworten: { Frage-ID: Antwort }
  const ent = {
    lies() { try { const x = JSON.parse(localStorage.getItem(ENT) || '{}') || {}; S.q = Object.fromEntries(Object.entries(x).filter(([, v]) => v && Array.isArray(v.sel) && v.was && typeof v.was === 'object')); } catch (_) { S.q = {}; } },
    merk() { try { Object.keys(S.q).length ? localStorage.setItem(ENT, JSON.stringify(S.q)) : localStorage.removeItem(ENT); } catch (_) { } },
    weg() { S.q = {}; this.merk(); },
  };
  // ── Datum (immer als Text JJJJ-MM-TT) ──
  const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'], MO = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const dt = s => new Date(s + 'T12:00:00Z'), add = (s, n) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }, wd = s => dt(s).getUTCDay(), num = s => +s.slice(8), kurz = s => `${num(s)}.${+s.slice(5, 7)}.`, lang = s => `${WD[wd(s)]}, ${num(s)}. ${MO[+s.slice(5, 7) - 1]}`;
  const montag = s => add(s, -((wd(s) + 6) % 7));
  const frist = f => { const p = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'long', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(f)).map(x => [x.type, x.value])); return `${p.weekday} ${+p.hour} Uhr`; };
  // ── Datenbank ──
  // Nach zehn Sekunden ohne Antwort gilt das Netz als weg
  async function rpc(name, args) {
    const c = new AbortController(), z = setTimeout(() => c.abort(), WARTEN);
    try {
      const r = await fetch(`${CFG.supabaseUrl}/rest/v1/rpc/${name}`, { method: 'POST', cache: 'no-store', credentials: 'omit', signal: c.signal, headers: { 'content-type': 'application/json', apikey: CFG.supabaseKey, authorization: 'Bearer ' + CFG.supabaseKey }, body: JSON.stringify(args) });
      if (!r.ok) throw new Error('Server ' + r.status); return await r.json();
    } finally { clearTimeout(z); }
  }
  // Frische Seite übernehmen. false = Anmeldung gilt nicht mehr
  function nimm(r) {
    if (r.fehler === 'login') { mem.set(''); ent.weg(); Object.assign(S, { d: null, pop: null, netz: null, err: '' }); return false; }
    if (r.seite) { S.d = r.seite; S.at = Date.now(); const da = Object.keys(S.q).filter(id => S.d.offen.some(o => o.id === id)); if (da.length < Object.keys(S.q).length) { S.q = Object.fromEntries(da.map(id => [id, S.q[id]])); ent.merk(); } }
    S.err = ''; return true;
  }
  // Jede Aktion liefert die frische Seite zurück. schon() = steht es schon so auf der Seite? dann() = hat geklappt.
  // Kam keine Antwort, ist offen, ob der Server es noch bekommen hat: „Nochmal“ schaut darum zuerst nach und schickt nur, was fehlt.
  async function tu(name, args, lauf, schon, dann, alt) {
    if (S.busy) return; const n = ++S.n, tok = mem.get(); Object.assign(S, { busy: true, lauf, netz: null }); draw(); let r, da = false;
    try { if (alt) { r = await rpc('sp_laden', { p_token: tok }); if (n !== S.n) return; if (r.seite) { S.d = r.seite; S.at = Date.now(); da = schon(alt); } } if (!da && !(r && r.fehler)) r = await rpc(name, { p_token: tok, ...args }); } catch (_) { r = null; }
    if (n !== S.n) return; S.busy = false; S.lauf = '';
    if (!r) { S.netz = { nochmal: () => tu(name, args, lauf, schon, dann, alt || Date.now()) }; return draw(); }
    if (!da && !r.fehler) da = true;
    const text = r.fehler === 'zu' && cur() ? Q(cur()).text.trim() : '';
    if (nimm(r)) { if (da) dann(); else { toast({ vorbei: 'Das ist schon vorbei', zu: 'Diese Frage ist schon beantwortet oder geschlossen', daten: 'Bitte prüf deine Eingaben' }[r.fehler] || 'Das hat nicht geklappt'); if (r.fehler === 'zu' || r.fehler === 'vorbei') S.pop = text ? { k: 'zuspaet', text } : null; } }
    draw();
  }
  const netz = () => S.netz ? `<div class="netz" role="alert"><span class="grow"><b>Das Netz hängt.</b> ${S.pop && S.pop.k === 'frage' ? 'Deine Antwort ist noch da.' : 'Es kam keine Antwort.'}</span><button data-a="nochmal">Nochmal</button></div>` : '';
  const NETZ = 'Das Netz hängt. Tipp nochmal auf Einloggen';
  let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; }, 3200); };
  // ── Woche ──
  const I = { l: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', z: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>' };
  const COL = { akt: '#4fb3a6', uebung: '#2a9186', spiel: '#176f69', abschluss: '#0f4f4c', ath: '#64748b', extra: '#b45309', fun: '#b5478f', video: '#7c8798' };
  const on = d => S.d.termine.filter(t => t.datum === d), titel = t => t.art === 'T' ? 'Training' : t.d.t || (t.art === 'G' ? 'Spiel' : 'Termin');
  const jetzt = () => new Date(S.d.jetzt).getTime() + (Date.now() - S.at), wann = d => d === S.d.heute ? 'Heute' : d === add(S.d.heute, 1) ? 'Morgen' : lang(d);
  const rest = f => { const m = Math.floor((new Date(f).getTime() - jetzt()) / 6e4); return m < 0 ? '' : m < 60 ? `noch ${Math.max(1, m)} Min.` : m < 1440 ? `noch ${Math.floor(m / 60)} Std.` : m < 2880 ? 'noch 1 Tag' : `noch ${Math.floor(m / 1440)} Tage`; };
  const fristText = f => rest(f) ? `Absagen bis ${frist(f)}${new Date(f).getTime() - jetzt() > 5 * 864e5 ? ' (' + kurz(new Date(f).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })) + ')' : ''}, <b>${rest(f)}</b>` : 'Frist zum Absagen ist vorbei';
  function karte(t) {
    const g = t.art === 'G', d = t.d, x = t.aus; let b = '';
    if (!x && t.art === 'T') { if (d.plan && d.plan.length) { b += d.plan.some(p => p.m) ? `<div class="bar" aria-hidden="true">${d.plan.map(p => `<i style="flex:${+p.m || 5};background:${COL[p.k] || '#7c8798'}"></i>`).join('')}</div>` : ''; b += `<div>${d.plan.map(p => `<div class="ex"><i style="background:${COL[p.k] || '#7c8798'}"></i><span class="grow">${esc(p.n)}</span>${p.m ? `<em class="mute" style="font-style:normal">${+p.m} Min</em>` : ''}</div>`).join('')}</div>`; } else if (!t.vorbei) b += '<div class="mute">Übungen kommen noch</div>'; }
    if (g && !x) { const ort = [d.ha === 'H' ? 'Heim' : d.ha === 'A' ? 'Auswärts' : '', d.ort].filter(Boolean).join(', '); if (d.gegner) b += `<div>${d.gegner.map(q => `<div class="ex"><i style="background:#5a43bd"></i><span>${esc(q)}</span></div>`).join('')}</div>`; if (d.treffen || ort) b += `<div class="two">${d.treffen ? `<div class="box"><small>Treffen</small><b>${esc(d.treffen)}</b></div>` : ''}${ort ? `<div class="box"><small>Ort</small><b>${esc(ort)}</b></div>` : ''}</div>`; }
    if (!x && t.art !== 'E') { const st = t.ab ? (t.spaet ? '<div class="st bad">Zu spät abgesagt</div>' : '<div class="st">Abgesagt</div>') : `<div class="st ok">Dabei${t.vorbei ? '' : `<small>${spaet(t) ? 'Frist vorbei' : 'Absagen bis ' + frist(t.frist)}</small>`}</div>`;
      b += t.vorbei ? st : `<div class="two">${st}<button class="b2" data-a="${t.ab ? 'dabei' : 'absage'}" data-id="${esc(t.id)}">${t.ab ? 'Doch dabei' : 'Absagen'}</button></div>`; }
    return `<section class="card ev ${x ? 'x' : g ? 'g' : t.art === 'E' ? 'e' : ''}"><div class="ev-h"><div class="grow"><small>${lang(t.datum)}</small><h2>${esc(titel(t))}${x ? ' fällt aus' : ''}</h2></div>${t.zeit && !x ? `<b>${esc(t.zeit)}</b>` : ''}</div>${b ? `<div class="ev-b">${b}</div>` : ''}</section>`;
  }
  // Der nächste Termin, groß
  function held() {
    const d = S.d, t = d.termine.find(x => !x.aus && !x.vorbei), so = add(montag(d.heute), 6), frei = !d.termine.some(x => x.datum <= so && !x.aus);
    const aus = d.termine.filter(x => x.aus && !x.vorbei && x.datum <= (t ? t.datum : so)), hin = aus.map(x => `<p class="aus">${esc(titel(x))} ${{ Heute: 'heute', Morgen: 'morgen' }[wann(x.datum)] || 'am ' + lang(x.datum)} fällt aus</p>`).join('');
    const ferien = frei ? `<section class="card frei"><h2>Diese Woche ist frei</h2><p>Erhol dich gut. ${t ? 'Danach geht es hier weiter:' : 'Sobald der nächste Termin steht, siehst du ihn hier.'}</p></section>` : '';
    if (!t) return hin + (ferien || '<section class="card frei"><h2>Gerade steht nichts an</h2><p>Sobald der nächste Termin steht, siehst du ihn hier.</p></section>');
    const x = t.d, ort = [x.ha === 'H' ? 'Heim' : x.ha === 'A' ? 'Auswärts' : '', x.ort].filter(Boolean).join(', '), art = t.art === 'G' && x.t ? 'Spiel' : '', ab = t.art !== 'E';
    const boxen = [x.treffen && ['Treffen', x.treffen], ort && ['Ort', ort]].filter(Boolean);
    return hin + ferien + `<section class="card held ${t.art === 'G' ? 'g' : t.art === 'E' ? 'e' : ''} ${t.ab ? 'ab' : ''}" aria-label="Nächster Termin"><div class="held-h"><div class="grow"><small>${wann(t.datum)}${art ? ' · ' + art : ''}</small><h2>${esc(titel(t))}</h2></div>${t.zeit ? `<b>${esc(t.zeit)}</b>` : ''}</div><div class="held-b">
      ${boxen.length ? `<div class="${boxen.length > 1 ? 'two' : ''}">${boxen.map(b => `<div class="box"><small>${b[0]}</small><b>${esc(b[1])}</b></div>`).join('')}</div>` : ''}
      ${t.art === 'T' && x.plan && x.plan.length ? `<div class="box"><small>Das machen wir</small><b class="pl">${x.plan.map(p => esc(p.n)).join(', ')}</b></div>` : ''}
      ${ab ? `<div><p class="st ${t.ab ? t.spaet ? 'bad' : '' : 'ok'}">${t.ab ? t.spaet ? 'Zu spät abgesagt' : 'Du hast abgesagt' : 'Du bist dabei'}</p>${t.ab ? '' : `<p class="fr-t" data-frist="${esc(t.frist)}">${fristText(t.frist)}</p>`}</div><button class="${t.ab ? 'b1' : 'b2'}" data-a="${t.ab ? 'dabei' : 'absage'}" data-id="${esc(t.id)}">${t.ab ? 'Doch dabei' : 'Absagen'}</button>` : ''}</div></section>`;
  }
  const FT = { T: o => `Wie war das Training am ${WD[wd(o.datum)]}?`, G: o => `Wie war das Spiel am ${WD[wd(o.datum)]}?`, H: () => 'Was hast du letzte Woche zu Hause gemacht?' };
  function offen() {
    const l = S.d.offen, o = l[0]; if (!o) return ''; const v = S.q[o.id], k = v ? stand(o, v) : 0, n = schritte(o, v || Q0()).length;
    return `<button class="open ${o.art}" data-a="offen"><span class="grow"><b>${FT[o.art](o)}</b><small>${k ? `Weiter bei Frage ${k + 1}` : `${n} kurze Fragen`}${l.length > 1 ? `, danach noch ${l.length > 2 ? l.length - 1 + ' Rückmeldungen' : 'eine Rückmeldung'}` : ''}</small></span>${I.r}</button>`;
  }
  function seite() {
    const d = S.d, m = add(montag(d.heute), S.w * 7), so = add(m, 6), tag = S.day ? on(S.day) : [];
    return `<header><div><p>${lang(d.heute)}</p><h1>Hallo ${esc(d.name)}</h1></div></header><main>
      ${held()}
      ${d.ziel ? `<section class="card ziel"><i>${I.z}</i><div class="grow"><small>Mein Ziel diese Woche</small><b>${esc(d.ziel)}</b></div></section>` : ''}
      ${offen()}
      <section class="card wk" aria-label="Woche"><div class="wk-h"><button data-a="woche" data-d="-1" aria-label="Woche davor" ${S.w ? '' : 'disabled'}>${I.l}</button><h2>${S.w ? `${num(m)}.${m.slice(5, 7) === so.slice(5, 7) ? '' : ' ' + MO[+m.slice(5, 7) - 1]} bis ${num(so)}. ${MO[+so.slice(5, 7) - 1]}` : 'Deine Woche'}</h2><button data-a="woche" data-d="1" aria-label="Woche danach" ${S.w < 2 ? '' : 'disabled'}>${I.r}</button></div>
        <div class="days">${[...Array(7).keys()].map(i => { const x = add(m, i), e = on(x), t = e.find(q => q.art === 'G' && !q.aus) || e.find(q => q.art === 'T' && !q.aus) || e.find(q => q.art === 'E') || e[0], out = t && (t.aus || t.ab), c = !t ? '' : t.art === 'G' ? 'g' : t.art === 'T' ? 't' : 'e'; return `<button class="day ${c} ${out ? 'out' : ''} ${x === S.day ? 'on' : ''} ${x === d.heute ? 'now' : ''}" data-a="tag" data-d="${x}" aria-pressed="${x === S.day}" aria-label="${lang(x)}, ${t ? esc(titel(t)) + (t.zeit ? ' ' + esc(t.zeit) : '') + (t.aus ? ', fällt aus' : t.ab ? ', abgesagt' : '') : 'frei'}"><span>${WD[wd(x)].slice(0, 2)}</span><b>${num(x)}</b><span>${t ? esc(t.zeit || '•') : '–'}</span></button>`; }).join('')}</div>${S.day ? '' : '<p class="tip">Tipp auf einen Tag für mehr</p>'}</section>
      ${S.day ? tag.map(karte).join('') || `<section class="card ev f"><div class="ev-h"><div class="grow"><small>${lang(S.day)}</small><h2>Frei</h2></div></div></section>` : ''}
      ${d.abwesend.map(a => `<div class="card abw"><b class="grow">Abwesend ${a.von === a.bis ? 'am ' + kurz(a.von) : kurz(a.von) + ' bis ' + kurz(a.bis)}</b><button data-a="abwWeg" data-id="${esc(a.id)}">Löschen</button></div>`).join('')}
      <div class="two"><button class="card act" data-a="abw">Abwesenheit eintragen</button><button class="card act ${d.signal ? 'done' : ''}" data-a="sig">${d.signal ? 'Trainer wissen Bescheid' : 'Mich beschäftigt etwas'}</button></div>
      <button class="raus" data-a="logout">Ausloggen</button></main>${S.pop ? '' : netz()}`;
  }
  // ── Pop-ups ──
  const TH = ['Athletik', 'Technik', 'Mental', 'Taktik'], HO = { 'Mit dem Ball': '20 Minuten jongliert', Mobilisation: '10 Minuten Hüfte', Kraft: '3 × 15 Liegestütze', Dehnen: 'Beine, 10 Minuten', Laufen: '3 km gelaufen', 'Spiel geschaut': 'Laufwege vom Stürmer' };
  const Q0 = () => ({ sel: [], was: {}, text: '', dabei: null, s: 0 }), Q = o => S.q[o.id] || (S.q[o.id] = Q0());
  const gut = (v, l) => (v.was[l] || '').trim().length > 2;
  // ── Rückmeldung: eine Frage pro Bildschirm ──
  function schritte(o, v) {
    if (o.art === 'T') return ['spass', 'anstr', 'gelernt', 'text'];
    if (o.art === 'G') return v.dabei === false ? ['dabei', 'team', 'text'] : ['dabei', 'ich', 'team', 'anstr', 'ziel', 'text'];
    return [...(o.ziel ? ['geklappt'] : []), 'zuhause', ...v.sel.filter(l => l !== 'Nichts').map(l => 'was:' + l)];
  }
  const da = (v, k) => k === 'dabei' ? v.dabei !== null : k === 'gelernt' || k === 'zuhause' ? !!v.sel.length : k === 'text' ? true : k.startsWith('was:') ? gut(v, k.slice(4)) : !!v[k];
  // Wo weitermachen? Nie hinter einer Frage, die noch fehlt
  const stand = (o, v) => { const l = schritte(o, v), f = l.findIndex(k => !da(v, k)); return Math.max(0, Math.min(+v.s || 0, l.length - 1, f < 0 ? 99 : f)); };
  function fehlt(o, v) {
    if (o.art === 'G' && v.dabei === null) return 'Hast du gespielt';
    if (o.art === 'T') return !v.spass ? 'Spaß' : !v.anstr ? 'Anstrengung' : !v.sel.length ? 'Was gelernt' : '';
    if (o.art === 'G') return v.dabei ? (!v.ich ? 'Zufrieden mit dir' : !v.team ? 'Team' : !v.anstr ? 'Anstrengung' : !v.ziel ? 'Wochenziel' : '') : !v.team ? 'Team' : '';
    if (o.ziel && !v.geklappt) return 'Wochenziel'; if (!v.sel.length) return 'Zu Hause'; return v.sel.find(l => l !== 'Nichts' && !gut(v, l)) || '';
  }
  const daten = (o, v) => o.art === 'T' ? { spass: v.spass, anstr: v.anstr, gelernt: v.sel, text: v.text } : o.art === 'G' ? (v.dabei ? { dabei: true, ich: v.ich, team: v.team, anstr: v.anstr, ziel: v.ziel, text: v.text } : { dabei: false, team: v.team, text: v.text }) : { geklappt: v.geklappt, was: v.sel.map(l => ({ l, t: v.was[l] || '' })) };
  const wahl = (l, an, a, cls, k = '') => `<div class="gr ${cls}">${l.map(x => { const [w, t, s] = Array.isArray(x) ? x : [x, x, '']; return `<button class="pick ${an(w) ? 'on' : ''}" data-a="${a}" data-k="${k}" data-v="${esc(w)}" aria-pressed="${!!an(w)}"${s ? ` aria-label="${s}"` : ''}>${esc(t)}</button>`; }).join('')}</div>`;
  const zahlen = (v, k, n, a, z) => wahl([...Array(n).keys()].map(i => [i + 1, i + 1, `${i + 1} von ${n}`]), x => v[k] === x, 'zahl', 'g5', k) + `<div class="ends"><span>${a}</span><span>${z}</span></div>`;
  const text = (v, p) => `<textarea rows="4" maxlength="300" data-i="text" aria-labelledby="ft" placeholder="${p}">${esc(v.text)}</textarea>`;
  // [Frage, kleiner Zusatz, Felder, geht nach dem Tippen von selbst weiter]
  function bildschirm(o, v, k) {
    if (k === 'spass') return ['Wie viel Spaß hattest du?', '', zahlen(v, k, 5, 'keinen', 'richtig viel'), 1];
    if (k === 'anstr') return ['Wie anstrengend war es?', '', zahlen(v, k, 10, '1 leicht', '10 alles gegeben'), 1];
    if (k === 'gelernt') return ['Was hast du gelernt?', 'Tipp alles an, was passt', wahl(TH, x => v.sel.includes(x), 'wahl', 'g2')];
    if (k === 'dabei') return ['Hast du gespielt?', '', wahl([['ja', 'Ja'], ['nein', 'Nein']], x => v.dabei === (x === 'ja') && v.dabei !== null, 'gespielt', 'g2'), 1];
    if (k === 'ich') return ['Wie zufrieden bist du mit dir?', '', zahlen(v, k, 5, 'gar nicht', 'sehr'), 1];
    if (k === 'team') return ['Wie gut waren wir als Team?', '', zahlen(v, k, 5, 'schwach', 'richtig gut'), 1];
    if (k === 'ziel') return ['Daran arbeite ich diese Woche', '', wahl(TH, x => v.ziel === x, 'ziel', 'g2'), 1];
    if (k === 'geklappt') return [`Wochenziel ${o.ziel}: geklappt?`, '', wahl(['Ja', 'Ein bisschen', 'Noch nicht'], x => v.geklappt === x, 'gek', 'g1'), 1];
    if (k === 'zuhause') return ['Was hast du zu Hause gemacht?', 'Tipp alles an, was passt', wahl([...Object.keys(HO), 'Nichts'], x => v.sel.includes(x), 'wahl', 'g2')];
    if (k === 'text') return o.art === 'T' ? ['Was genau hast du gelernt?', 'Nur wenn du magst', text(v, 'z. B. nach Ballverlust sofort draufgehen')] : v.dabei ? ['Deine beste Szene', 'Nur wenn du magst', text(v, 'z. B. Ball erobert und in die Tiefe gespielt')] : ['Was ist dir von außen aufgefallen?', 'Nur wenn du magst', text(v, 'z. B. links war oft viel Platz')];
    const l = k.slice(4); return [`${l}: Was genau?`, 'Ein paar Wörter reichen', `<input type="text" maxlength="200" data-i="was" data-l="${esc(l)}" aria-labelledby="ft" enterkeyhint="next" value="${esc(v.was[l] || '')}" placeholder="z. B. ${esc(HO[l])}">`];
  }
  function weiterKnopf(o, v) {
    const l = schritte(o, v), i = stand(o, v), k = l[i], letzte = i === l.length - 1, f = !da(v, k); if (f && bildschirm(o, v, k)[3]) return '<div id="send"></div>';
    return `<button class="fb ${f ? 'off' : ''}" id="send" data-a="${letzte && !f ? 'senden' : 'weiter'}" ${f ? 'aria-disabled="true"' : ''}>${f ? k.startsWith('was:') ? 'Schreib kurz, was' : 'Tipp etwas an' : letzte ? 'Abschicken' : 'Weiter'}</button>`;
  }
  function frage(o) {
    const v = Q(o), l = schritte(o, v), i = stand(o, v), b = bildschirm(o, v, l[i]), wo = o.art === 'H' ? `Letzte Woche, ${kurz(o.datum)} bis ${kurz(add(o.datum, 6))}` : `${{ T: 'Training', G: 'Spiel' }[o.art]} am ${WD[wd(o.datum)]}, ${kurz(o.datum)}`;
    return `<div class="fr ${o.art}" role="dialog" aria-modal="true" aria-label="${esc(wo)}"><div class="fr-h">${i ? `<button data-a="zurueck" aria-label="Zurück">${I.l}</button>` : '<span class="platz"></span>'}<p class="grow">${esc(wo)}</p><button data-a="zu" aria-label="Schließen">${I.x}</button></div>
      <div class="balken" role="img" aria-label="Frage ${i + 1} von ${l.length}">${l.map((_, n) => `<i class="${n <= i ? 'an' : ''}"></i>`).join('')}</div>
      <div class="fr-b"><div><h2 id="ft" tabindex="-1">${esc(b[0])}</h2>${b[1] ? `<p>${b[1]}</p>` : ''}</div>${b[2]}</div><div class="fr-f">${netz()}${S.netz ? '' : weiterKnopf(o, v)}</div></div>`;
  }
  function danke() {
    const o = S.d.offen[0]; return `<div class="fr ${S.pop.art}" role="dialog" aria-modal="true" aria-label="Danke"><div class="fr-b"><div><h2 id="ft" tabindex="-1">Danke, ${esc(S.d.name)}!</h2><p>Deine Antwort ist angekommen.</p></div></div><div class="fr-f">${o ? `<button class="fb" data-a="offen">Weiter: ${{ T: 'Training', G: 'Spiel', H: 'Zu Hause' }[o.art]}</button>` : ''}<button class="fb ${o ? 'leise' : ''}" data-a="zu">${o ? 'Später' : 'Fertig'}</button></div></div>`;
  }
  const spaet = t => jetzt() > new Date(t.frist).getTime();
  const abwDa = a => S.d.abwesend.some(x => x.von <= a.von && x.bis >= a.bis);
  // Was die gewählten Tage bedeuten, samt Knopf. Die Datumsfelder selbst bleiben dabei stehen
  function abwInfo() {
    const a = S.abs, voll = a.von && a.bis, tage = voll ? (dt(a.bis) - dt(a.von)) / 864e5 : 0, hit = voll ? S.d.termine.filter(t => t.art !== 'E' && !t.aus && !t.vorbei && t.datum >= a.von && t.datum <= a.bis) : [], late = hit.filter(spaet).length;
    const f = !a.von ? 'Noch: Von' : !a.bis ? 'Noch: Bis' : a.von < S.d.heute ? 'Der Tag ist schon vorbei' : tage < 0 ? 'Bis liegt vor Von' : tage > 90 ? 'Höchstens drei Monate' : abwDa(a) ? 'Das ist schon eingetragen' : '';
    return `${hit.length && !f ? `<b>Damit sagst du ab: ${hit.filter(t => t.art === 'T').length}× Training, ${hit.filter(t => t.art === 'G').length}× Spiel</b>` : ''}${late && !f ? '<div class="err">Die Frist ist teilweise vorbei. Das wird als „zu spät“ markiert.</div>' : ''}${S.netz ? '' : `<button class="b1 ${f ? 'off' : ''}" data-a="abwTun" ${f ? 'aria-disabled="true"' : ''}>${f || 'Eintragen'}</button>`}`;
  }
  function pop() {
    const P = S.pop, d = S.d; if (!P) return null;
    if (P.k === 'absage') { const t = d.termine.find(x => x.id === P.id); return t ? [t.art === 'T' ? 'T' : '', `${t.art === 'T' ? 'Training' : 'Spiel'} absagen?`, `${lang(t.datum)}${t.zeit ? ' · ' + t.zeit : ''}`, (spaet(t) ? '<div class="err">Die Frist ist vorbei. Deine Absage wird als „zu spät“ markiert.</div>' : '') + (S.netz ? '' : `<button class="b1" data-a="absagen" data-id="${esc(t.id)}">Ja, absagen</button><button class="b3" data-a="zu">Ich komme doch</button>`)] : null; }
    if (P.k === 'zuspaet') return ['', 'Die Frage ist schon zu', 'Deine Antwort konnte nicht mehr gespeichert werden', `<div class="box"><small>Das hattest du geschrieben</small><b class="pl">${esc(P.text)}</b></div><button class="b1" data-a="zu">Okay</button>`];
    if (P.k === 'sig') return ['sig', d.signal ? 'Trainer wissen Bescheid' : 'Mich beschäftigt etwas', 'Deine Trainer sehen nur deinen Namen', S.netz ? '' : `<button class="b1" data-a="sigTun">${d.signal ? 'Zurücknehmen' : 'Bescheid geben'}</button>`];
    if (P.k === 'abw') { const a = S.abs; return ['', 'Wann bist du weg?', '', `<div class="two"><label class="f">Von<input type="date" data-i="von" value="${a.von}" min="${d.heute}"></label><label class="f">Bis<input type="date" data-i="bis" value="${a.bis}" min="${a.von || d.heute}"></label></div><div id="abwi">${abwInfo()}</div>`]; }
    return null;
  }
  function login() { return `<div class="login"><div><h1>Mein Team</h1><p>Deine Woche, dein Ziel.</p><form id="lf"><label class="f">Benutzername<input name="u" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label><div class="f"><label for="pw">Passwort</label><div class="pw"><input id="pw" name="p" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required><button type="button" data-a="pwZeig" aria-pressed="false" aria-controls="pw">Anzeigen</button></div></div>${S.err ? `<div class="err" role="alert">${esc(S.err)}</div>` : ''}<button class="fb" id="ein">Einloggen</button><p>Passwort vergessen? Sag deinem Trainer Bescheid.</p></form></div></div>`; }
  function draw() {
    const el = $('#app'), p = $('#pop');
    if (!CFG.supabaseUrl) { el.innerHTML = '<div class="wait">Diese Seite ist noch nicht eingerichtet</div>'; return; }
    if (!mem.get()) { p.hidden = true; p.innerHTML = ''; document.body.style.overflow = ''; if (!$('#lf') || S.err) { const u = $('#lf')?.u.value || '', w = S.err === NETZ ? $('#lf')?.p.value || '' : ''; el.innerHTML = login(); $('#lf').u.value = u; $('#lf').p.value = w; } return; }
    if (!S.d) { p.hidden = true; el.innerHTML = S.err ? '<div class="wait">Das Netz hängt<br><button class="b2" data-a="neu" style="margin-top:16px;min-width:180px">Nochmal versuchen</button></div>' : '<div class="wait">Lädt …</div>'; return; }
    const P = S.pop, o = cur(); let h = '', id = '';
    if (P && (P.k === 'danke' || o)) { h = o ? frage(o) : danke(); id = P.k + (o ? o.id + stand(o, Q(o)) : ''); }
    else { const c = P && P.k !== 'frage' ? pop() : null; if (c) { id = P.k + (P.id || ''); h = `<div class="pop" role="dialog" aria-modal="true" aria-label="${esc(c[1])}"><div class="pop-h ${c[0]}"><div class="grow"><h2>${esc(c[1])}</h2>${c[2] ? `<small>${esc(c[2])}</small>` : ''}</div><button data-a="zu" aria-label="Schließen">${I.x}</button></div><div class="pop-b">${c[3]}${netz()}</div></div>`; } else S.pop = null; }
    el.innerHTML = seite(); el.inert = !!h; document.body.style.overflow = h ? 'hidden' : ''; const neu = p.dataset.k !== id, sc = p.firstElementChild?.scrollTop || 0; p.dataset.k = id; p.hidden = !h; p.innerHTML = h; p.classList.toggle('voll', !!h && !$('.pop'));
    // Neue Frage: vorlesen lassen und kurz nichts annehmen, sonst beantwortet ein Doppeltipp gleich die nächste mit
    if (h && !neu) p.firstElementChild.scrollTop = sc; else if (h && $('#ft')) { $('#ft').focus({ preventScroll: true }); const f = $('.fr'); f.classList.add('neu'); setTimeout(() => f.classList.remove('neu'), 260); }
    // Läuft gerade etwas: alle Knöpfe, die etwas ändern, warten sichtbar
    if (S.busy) document.querySelectorAll(TUN.map(a => `[data-a=${a}]`).join()).forEach(b => { b.disabled = true; if (b.dataset.a + (b.dataset.id || '') === S.lauf) b.textContent = 'Moment …'; });
  }
  const TUN = ['absagen', 'dabei', 'absage', 'abwTun', 'abwWeg', 'sigTun', 'senden'];
  const cur = () => S.pop && S.pop.k === 'frage' ? S.d.offen.find(x => x.id === S.pop.id) : null;
  // Nach dem Senden nur weiterspringen, wenn das Fenster noch dasselbe ist
  const dannZu = (P, t) => () => { if (S.pop === P) S.pop = null; if (t) toast(t); };
  const setz = (f, weiter) => { const o = cur(); if (!o) return draw(); S.netz = null; const v = Q(o); v.s = stand(o, v); f(v); if (weiter) v.s = Math.min(v.s + 1, schritte(o, v).length - 1); ent.merk(); draw(); };
  const absage = (id, ab, lauf) => tu('sp_absage', { p_termin: id, p_ab: ab }, lauf, () => S.d.termine.some(t => t.id === id && t.ab === ab), dannZu(S.pop));
  const A = {
    neu: () => laden(), zu: () => { S.pop = null; if (S.netz) { S.netz = { nochmal: laden }; laden(); } draw(); }, offen: () => { S.netz = null; S.pop = { k: 'frage', id: S.d.offen[0].id }; draw(); }, nochmal: () => S.netz && S.netz.nochmal(),
    logout: async () => { if (!confirm(Object.keys(S.q).length ? 'Ausloggen? Deine angefangene Antwort wird gelöscht.' : 'Ausloggen?')) return; const t = mem.get(); S.n++; mem.set(''); ent.weg(); Object.assign(S, { d: null, pop: null, netz: null, busy: false, lauf: '', err: '' }); draw(); scrollTo(0, 0); try { await rpc('sp_logout', { p_token: t }); } catch (_) { } },
    pwZeig: e => { const i = $('#pw'), an = i.type === 'password'; i.type = an ? 'text' : 'password'; e.textContent = an ? 'Verbergen' : 'Anzeigen'; e.setAttribute('aria-pressed', an); },
    woche: e => { S.w = Math.max(0, Math.min(2, S.w + +e.dataset.d)); S.day = ''; draw(); }, tag: e => { S.day = S.day === e.dataset.d ? '' : e.dataset.d; draw(); },
    absage: e => { S.netz = null; S.pop = { k: 'absage', id: e.dataset.id }; draw(); }, absagen: e => absage(e.dataset.id, true, 'absagen' + e.dataset.id), dabei: e => absage(e.dataset.id, false, 'dabei' + e.dataset.id),
    abw: () => { S.abs = { von: '', bis: '' }; S.netz = null; S.pop = { k: 'abw' }; draw(); },
    abwTun: e => { const a = { ...S.abs }; if (e.getAttribute('aria-disabled')) return toast(e.textContent); tu('sp_abwesend', { p_von: a.von, p_bis: a.bis }, 'abwTun', () => S.d.abwesend.some(x => x.von === a.von && x.bis === a.bis), dannZu(S.pop, 'Eingetragen')); },
    abwWeg: e => { const id = e.dataset.id; if (confirm('Abwesenheit löschen? Du bist dann wieder dabei.')) tu('sp_abwesend_weg', { p_id: id }, 'abwWeg' + id, () => !S.d.abwesend.some(x => x.id === id), () => { }); },
    sig: () => { S.netz = null; S.pop = { k: 'sig' }; draw(); }, sigTun: () => { const an = !S.d.signal; tu('sp_signal', { p_an: an }, 'sigTun', () => S.d.signal === an, dannZu(S.pop)); },
    zahl: e => setz(v => { v[e.dataset.k] = +e.dataset.v; }, true), ziel: e => setz(v => { v.ziel = e.dataset.v; }, true), gek: e => setz(v => { v.geklappt = e.dataset.v; }, true), gespielt: e => setz(v => { v.dabei = e.dataset.v === 'ja'; }, true),
    wahl: e => setz(v => { const l = e.dataset.v; v.sel = v.sel.includes(l) ? v.sel.filter(x => x !== l) : l === 'Nichts' ? ['Nichts'] : [...v.sel.filter(x => x !== 'Nichts'), l]; }),
    weiter: e => { if (e.getAttribute('aria-disabled')) return toast(e.textContent); setz(() => { }, true); }, zurueck: () => { S.netz = null; setz(v => { v.s = Math.max(0, v.s - 1); }); },
    senden: () => { const o = cur(); if (!o) return draw(); const v = Q(o), f = fehlt(o, v), P = S.pop; if (f) return toast('Es fehlt noch: ' + f);
      // Fehlt die Frage kurz nach dem ersten Versuch, kam die Antwort an. Später kann sie auch einfach geschlossen sein
      tu('sp_antwort', { p_termin: o.id, p_daten: daten(o, v) }, 'senden', alt => !S.d.offen.some(x => x.id === o.id) && Date.now() - alt < 6e5, () => { delete S.q[o.id]; ent.merk(); if (S.pop === P) S.pop = { k: 'danke', art: o.art }; else toast('Deine Antwort ist angekommen'); }); },
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b); else if (e.target.id === 'pop' && !cur()) A.zu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.pop) A.zu(); if (e.key === 'Enter' && e.target.dataset?.i === 'was') { e.preventDefault(); $('#send')?.click(); } });
  document.addEventListener('input', e => { const i = e.target.dataset.i; if (!i) return; if (S.netz) { S.netz = null; $('#pop .netz')?.remove(); const l = $('.fr-f'); if (l) l.innerHTML = '<div id="send"></div>'; } // geändert: „Nochmal“ würde sonst das Alte schicken
    if (i === 'von' || i === 'bis') { const a = S.abs; a[i] = e.target.value; const b = $('[data-i=bis]'); if (i === 'von') { b.min = a.von || S.d.heute; if (a.bis && a.bis < a.von) a.bis = b.value = ''; } $('#abwi').innerHTML = abwInfo(); return; }
    const o = cur(); if (!o) return; const v = Q(o); v.s = stand(o, v); if (i === 'text') v.text = e.target.value; else if (i === 'was') v.was[e.target.dataset.l] = e.target.value; ent.merk(); if ($('#send')) $('#send').outerHTML = weiterKnopf(o, v); });
  document.addEventListener('submit', async e => { e.preventDefault(); if (S.busy) return; const f = e.target, u = f.u.value.trim(), p = f.p.value.trim(); if (!u || !p) return; S.busy = true; const k = $('#ein'); k.disabled = true; k.textContent = 'Moment …';
    try { const r = await rpc('sp_login', { p_login: u, p_pw: p }); if (r.token) { ent.weg(); mem.set(r.token); S.d = r.seite; S.at = Date.now(); S.err = ''; S.w = 0; S.day = ''; scrollTo(0, 0); } else S.err = { falsch: 'Benutzername oder Passwort stimmt nicht', warte: 'Zu viele Versuche. Warte 15 Minuten und probier es dann nochmal', gesperrt: 'Dein Zugang ist gesperrt. Sprich mit deinem Trainer' }[r.fehler] || 'Das hat nicht geklappt'; } catch (_) { S.err = NETZ; } S.busy = false; draw(); });
  // Im Hintergrund auffrischen: blockiert keinen Knopf, und eine Aktion dazwischen geht vor
  async function laden() {
    if (!mem.get()) { ent.weg(); return draw(); } if (S.busy) return; const n = ++S.n; if (!S.d) { S.err = ''; draw(); }
    let r; try { r = await rpc('sp_laden', { p_token: mem.get() }); } catch (_) { if (n === S.n && !S.d) { S.err = 'net'; draw(); } return; }
    if (n === S.n) { S.netz = null; nimm(r); if (!S.d || !document.activeElement?.dataset?.i) draw(); }
  }
  setInterval(() => { if (S.d) document.querySelectorAll('[data-frist]').forEach(e => { e.innerHTML = fristText(e.dataset.frist); }); }, 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mem.get() && !S.pop && !S.netz && Date.now() - S.at > 30000) laden(); });
  // Meldet sich in einem anderen Tab jemand an oder ab, fängt dieser Tab neu an: Nie steht der Text des einen beim anderen
  addEventListener('storage', e => { if (e.key === KEY || e.key === null) location.reload(); });
  ent.lies(); laden();
})();
