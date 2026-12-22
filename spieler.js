'use strict';
/* Seite der Spieler. Spricht nur mit den sp_-Funktionen der Datenbank (siehe SP_SQL in module/spieler.js) und kennt keine Trainer-Daten.
   Auf dem Gerät liegt nur der Anmelde-Schlüssel, keine Antworten und keine Termine. */
(() => {
  const CFG = window.APP_CONFIG || {}, KEY = 'sp_token', $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const mem = { get: () => { try { return localStorage.getItem(KEY) || ''; } catch (_) { return S.tok || ''; } }, set: v => { S.tok = v; try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (_) { } } };
  const S = { tok: '', d: null, err: '', w: 0, day: '', pop: null, q: {}, busy: false, asked: false, at: 0, abs: { von: '', bis: '' } };
  // ── Datum (immer als Text JJJJ-MM-TT) ──
  const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'], MO = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const dt = s => new Date(s + 'T12:00:00Z'), add = (s, n) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }, wd = s => dt(s).getUTCDay(), num = s => +s.slice(8), kurz = s => `${num(s)}.${+s.slice(5, 7)}.`, lang = s => `${WD[wd(s)]}, ${num(s)}. ${MO[+s.slice(5, 7) - 1]}`;
  const montag = s => add(s, -((wd(s) + 6) % 7));
  const frist = f => { const p = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'long', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(f)).map(x => [x.type, x.value])); return `${p.weekday} ${+p.hour} Uhr`; };
  // ── Datenbank ──
  async function rpc(name, args) {
    const r = await fetch(`${CFG.supabaseUrl}/rest/v1/rpc/${name}`, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'content-type': 'application/json', apikey: CFG.supabaseKey, authorization: 'Bearer ' + CFG.supabaseKey }, body: JSON.stringify(args) });
    if (!r.ok) throw new Error('Server ' + r.status); return r.json();
  }
  // Jede Aktion liefert die frische Seite zurück. true = hat geklappt
  async function tu(name, args = {}) {
    if (S.busy) return false; S.busy = true;
    try {
      const r = await rpc(name, { p_token: mem.get(), ...args }); S.at = Date.now();
      if (r.fehler === 'login') { mem.set(''); S.d = null; S.pop = null; S.q = {}; S.err = ''; draw(); return false; }
      if (r.seite) S.d = r.seite; S.err = '';
      if (r.fehler) { toast({ vorbei: 'Das ist schon vorbei', zu: 'Diese Frage ist schon beantwortet oder geschlossen', daten: 'Bitte prüf deine Eingaben' }[r.fehler] || 'Das hat nicht geklappt'); if (r.fehler === 'zu' || r.fehler === 'vorbei') S.pop = null; draw(); return false; }
      return true;
    } catch (_) { if (!S.d) { S.err = 'net'; draw(); } else toast('Keine Verbindung. Versuch es gleich nochmal'); return false; } finally { S.busy = false; }
  }
  let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; }, 3200); };
  // ── Woche ──
  const I = { l: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', z: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>' };
  const COL = { akt: '#4fb3a6', uebung: '#2a9186', spiel: '#176f69', abschluss: '#0f4f4c', ath: '#64748b', extra: '#b45309', fun: '#b5478f', video: '#7c8798' };
  const on = d => S.d.termine.filter(t => t.datum === d), titel = t => t.art === 'T' ? 'Training' : t.d.t || (t.art === 'G' ? 'Spiel' : 'Termin');
  function defDay() { const h = S.d.heute, m = add(montag(h), S.w * 7), ds = [...Array(7).keys()].map(i => add(m, i)); if (S.w === 0 && on(h).length) return h; return ds.find(d => d >= h && on(d).length) || (S.w === 0 ? h : m); }
  function karte(t) {
    const g = t.art === 'G', d = t.d, x = t.aus; let b = '';
    if (!x && t.art === 'T') { if (d.plan && d.plan.length) { b += d.plan.some(p => p.m) ? `<div class="bar" aria-hidden="true">${d.plan.map(p => `<i style="flex:${+p.m || 5};background:${COL[p.k] || '#7c8798'}"></i>`).join('')}</div>` : ''; b += `<div>${d.plan.map(p => `<div class="ex"><i style="background:${COL[p.k] || '#7c8798'}"></i><span class="grow">${esc(p.n)}</span>${p.m ? `<em class="mute" style="font-style:normal">${+p.m} Min</em>` : ''}</div>`).join('')}</div>`; } else if (!t.vorbei) b += '<div class="mute">Übungen kommen noch</div>'; }
    if (g && !x) { const ort = [d.ha === 'H' ? 'Heim' : d.ha === 'A' ? 'Auswärts' : '', d.ort].filter(Boolean).join(', '); if (d.gegner) b += `<div>${d.gegner.map(q => `<div class="ex"><i style="background:#5a43bd"></i><span>${esc(q)}</span></div>`).join('')}</div>`; if (d.treffen || ort) b += `<div class="two">${d.treffen ? `<div class="box"><small>Treffen</small><b>${esc(d.treffen)}</b></div>` : ''}${ort ? `<div class="box"><small>Ort</small><b>${esc(ort)}</b></div>` : ''}</div>`; }
    if (!x && t.art !== 'E') { const st = t.ab ? (t.spaet ? '<div class="st bad">Zu spät abgesagt</div>' : '<div class="st">Abgesagt</div>') : `<div class="st ok">Dabei${t.vorbei ? '' : `<small>${new Date(S.d.jetzt) > new Date(t.frist) ? 'Frist vorbei' : 'Absagen bis ' + frist(t.frist)}</small>`}</div>`;
      b += t.vorbei ? st : `<div class="two">${st}<button class="b2" data-a="${t.ab ? 'dabei' : 'absage'}" data-id="${esc(t.id)}">${t.ab ? 'Doch dabei' : 'Absagen'}</button></div>`; }
    return `<section class="card ev ${x ? 'x' : g ? 'g' : t.art === 'E' ? 'e' : ''}"><div class="ev-h"><div class="grow"><small>${lang(t.datum)}</small><h2>${esc(titel(t))}${x ? ' fällt aus' : ''}</h2></div>${t.zeit && !x ? `<b>${esc(t.zeit)}</b>` : ''}</div>${b ? `<div class="ev-b">${b}</div>` : ''}</section>`;
  }
  function seite() {
    const d = S.d, m = add(montag(d.heute), S.w * 7), n = d.offen.length; if (!S.day || montag(S.day) !== m) S.day = defDay(); const heute = on(S.day), so = add(m, 6);
    return `<header><div><h1 class="grow">Hallo ${esc(d.name)}</h1><button data-a="logout">Ausloggen</button></div></header><main>
      ${n ? `<button class="open" data-a="offen"><b>${n}</b><span class="grow">${n === 1 ? 'Rückmeldung offen' : 'Rückmeldungen offen'}</span>${I.r}</button>` : ''}
      ${d.ziel ? `<div class="card ziel"><i>${I.z}</i><span class="grow mute">Mein Wochenziel</span><b>${esc(d.ziel)}</b></div>` : ''}
      <section class="card wk" aria-label="Woche"><div class="wk-h"><button data-a="woche" data-d="-1" aria-label="Woche davor" ${S.w ? '' : 'disabled'}>${I.l}</button><h2>${num(m)}.${m.slice(5, 7) === so.slice(5, 7) ? '' : ' ' + MO[+m.slice(5, 7) - 1]} bis ${num(so)}. ${MO[+so.slice(5, 7) - 1]}</h2><button data-a="woche" data-d="1" aria-label="Woche danach" ${S.w < 2 ? '' : 'disabled'}>${I.r}</button></div>
        <div class="days">${[...Array(7).keys()].map(i => { const x = add(m, i), e = on(x), t = e.find(q => q.art === 'G' && !q.aus) || e.find(q => q.art === 'T' && !q.aus) || e.find(q => q.art === 'E') || e[0], out = t && (t.aus || t.ab), c = !t ? '' : t.art === 'G' ? 'g' : t.art === 'T' ? 't' : 'e'; return `<button class="day ${c} ${out ? 'out' : ''} ${x === S.day ? 'on' : ''} ${x === d.heute ? 'now' : ''}" data-a="tag" data-d="${x}" aria-pressed="${x === S.day}" aria-label="${lang(x)}, ${t ? esc(titel(t)) + (t.zeit ? ' ' + esc(t.zeit) : '') + (t.aus ? ', fällt aus' : t.ab ? ', abgesagt' : '') : 'frei'}"><span>${WD[wd(x)].slice(0, 2)}</span><b>${num(x)}</b><span>${t ? esc(t.zeit || '•') : '–'}</span></button>`; }).join('')}</div></section>
      ${heute.map(karte).join('') || `<section class="card ev f"><div class="ev-h"><div class="grow"><small>${lang(S.day)}</small><h2>Frei</h2></div></div></section>`}
      ${d.abwesend.map(a => `<div class="card abw"><b class="grow">Abwesend ${a.von === a.bis ? 'am ' + kurz(a.von) : kurz(a.von) + ' bis ' + kurz(a.bis)}</b><button data-a="abwWeg" data-id="${esc(a.id)}">Löschen</button></div>`).join('')}
      <div class="two"><button class="card act" data-a="abw">Abwesenheit eintragen</button><button class="card act ${d.signal ? 'done' : ''}" data-a="sig">${d.signal ? 'Trainer wissen Bescheid' : 'Mich beschäftigt etwas'}</button></div></main>`;
  }
  // ── Pop-ups ──
  const TH = ['Athletik', 'Technik', 'Mental', 'Taktik'], HO = { 'Mit dem Ball': '20 Minuten jongliert', Mobilisation: '10 Minuten Hüfte', Kraft: '3 × 15 Liegestütze', Dehnen: 'Beine, 10 Minuten', Laufen: '3 km gelaufen', 'Spiel geschaut': 'Laufwege vom Stürmer' };
  const Q = o => S.q[o.id] || (S.q[o.id] = { sel: [], was: {}, text: '', dabei: true });
  const skala = (v, k, q, a, z) => `<div class="q"><h3>${q}</h3><div class="five">${[1, 2, 3, 4, 5].map(n => `<button class="pick ${v[k] === n ? 'on' : ''}" data-a="zahl" data-k="${k}" data-v="${n}" aria-pressed="${v[k] === n}" aria-label="${n} von 5">${n}</button>`).join('')}</div><div class="ends"><span>${a}</span><span>${z}</span></div></div>`;
  const rpe = v => `<div class="q"><label><span class="rpe"><span class="grow">Wie anstrengend war es?</span><b id="rpe">${v.anstr || '–'}</b></span><input type="range" min="1" max="10" step="1" value="${v.anstr || 5}" data-i="anstr" aria-label="Wie anstrengend war es? 1 bis 10"></label><div class="ends" style="margin-top:0"><span>1 leicht</span><span>alles gegeben 10</span></div></div>`;
  const kasten = (q, l, f, a, cls = 'two') => `<div class="q"><h3>${q}</h3><div class="${cls}">${l.map(x => `<button class="pick ${f(x) ? 'on' : ''}" data-a="${a}" data-v="${esc(x)}" aria-pressed="${!!f(x)}">${esc(x)}</button>`).join('')}</div></div>`;
  const text = (v, q, p) => `<label class="txt">${q}<textarea rows="3" maxlength="300" data-i="text" placeholder="${p}">${esc(v.text)}</textarea></label>`;
  const gut = (v, l) => (v.was[l] || '').trim().length > 2;
  function fehlt(o, v) {
    if (o.art === 'T') return !v.spass ? 'Spaß' : !v.anstr ? 'Anstrengung' : !v.sel.length ? 'Was gelernt' : '';
    if (o.art === 'G') return v.dabei ? (!v.ich ? 'Zufrieden mit dir' : !v.team ? 'Team' : !v.anstr ? 'Anstrengung' : !v.ziel ? 'Wochenziel' : '') : !v.team ? 'Team' : '';
    if (o.ziel && !v.geklappt) return 'Wochenziel'; if (!v.sel.length) return 'Zu Hause'; return v.sel.find(l => l !== 'Nichts' && !gut(v, l)) || '';
  }
  const daten = (o, v) => o.art === 'T' ? { spass: v.spass, anstr: v.anstr, gelernt: v.sel, text: v.text } : o.art === 'G' ? (v.dabei ? { dabei: true, ich: v.ich, team: v.team, anstr: v.anstr, ziel: v.ziel, text: v.text } : { dabei: false, team: v.team, text: v.text }) : { geklappt: v.geklappt, was: v.sel.map(l => ({ l, t: v.was[l] || '' })) };
  const knopf = (o, v) => { const f = fehlt(o, v); return `<button class="b1 ${f ? 'off' : ''}" id="send" data-a="senden" ${f ? 'aria-disabled="true"' : ''}>${f ? 'Noch: ' + esc(f) : 'Abschicken'}</button>`; };
  function frage(o) {
    const v = Q(o); let b;
    if (o.art === 'T') b = skala(v, 'spass', 'Wie viel Spaß hattest du?', 'keinen', 'richtig viel') + rpe(v) + kasten('Was hast du gelernt?', TH, x => v.sel.includes(x), 'wahl') + text(v, 'Was genau?', 'z. B. nach Ballverlust sofort draufgehen');
    else if (o.art === 'G') b = (v.dabei ? skala(v, 'ich', 'Wie zufrieden bist du mit dir?', 'gar nicht', 'sehr') : '') + skala(v, 'team', 'Wie gut waren wir als Team?', 'schwach', 'richtig gut') + (v.dabei ? rpe(v) + kasten('Daran arbeite ich diese Woche', TH, x => v.ziel === x, 'ziel') : '') + text(v, v.dabei ? 'Deine beste Szene' : 'Was ist dir von außen aufgefallen?', v.dabei ? 'z. B. Ball erobert und in die Tiefe gespielt' : 'z. B. links war oft viel Platz');
    else b = (o.ziel ? kasten(`Wochenziel ${esc(o.ziel)}: geklappt?`, ['Ja', 'Ein bisschen', 'Noch nicht'], x => v.geklappt === x, 'gek', 'three') : '') + kasten('Tipp alles an, was passt', [...Object.keys(HO), 'Nichts'], x => v.sel.includes(x), 'wahl')
      + (v.sel.some(l => l !== 'Nichts') ? `<div class="q"><h3>Was genau?</h3>${v.sel.filter(l => l !== 'Nichts').map(l => `<label class="was ${gut(v, l) ? 'ok' : ''}"><span>${esc(l)}<em>${gut(v, l) ? '✓' : 'fehlt noch'}</em></span><input type="text" maxlength="200" data-i="was" data-l="${esc(l)}" value="${esc(v.was[l] || '')}" placeholder="z. B. ${esc(HO[l])}"></label>`).join('')}</div>` : '');
    return [o.art, { T: 'Wie war das Training?', G: 'Wie war das Spiel?', H: 'Was hast du zu Hause gemacht?' }[o.art], o.art === 'H' ? `Letzte Woche, ${kurz(o.datum)} bis ${kurz(add(o.datum, 6))}` : lang(o.datum) + (o.art === 'G' && o.titel ? ' · ' + o.titel : ''), (o.art === 'G' ? `<button class="lnk" data-a="gespielt">${v.dabei ? 'Ich habe nicht gespielt' : 'Ich habe doch gespielt'}</button>` : '') + b + knopf(o, v)];
  }
  const spaet = t => new Date(S.d.jetzt).getTime() + (Date.now() - S.at) > new Date(t.frist).getTime();
  function pop() {
    const P = S.pop, d = S.d; if (!P) return null;
    if (P.k === 'frage') { const o = d.offen.find(x => x.id === P.id); return o ? frage(o) : null; }
    if (P.k === 'danke') { const o = d.offen[0]; return ['', 'Danke!', '', (o ? `<button class="b1" data-a="offen">Weiter: ${{ T: 'Training', G: 'Spiel', H: 'Zu Hause' }[o.art]}</button>` : '') + '<button class="b3" data-a="zu">Zur Woche</button>']; }
    if (P.k === 'absage') { const t = d.termine.find(x => x.id === P.id); return t ? [t.art === 'T' ? 'T' : '', `${t.art === 'T' ? 'Training' : 'Spiel'} absagen?`, `${lang(t.datum)}${t.zeit ? ' · ' + t.zeit : ''}`, (spaet(t) ? '<div class="err">Die Frist ist vorbei. Deine Absage wird als „zu spät“ markiert.</div>' : '') + `<button class="b1" data-a="absagen" data-id="${esc(t.id)}">Ja, absagen</button><button class="b3" data-a="zu">Ich komme doch</button>`] : null; }
    if (P.k === 'sig') return ['sig', d.signal ? 'Trainer wissen Bescheid' : 'Mich beschäftigt etwas', 'Deine Trainer sehen nur deinen Namen', `<button class="b1" data-a="sigTun">${d.signal ? 'Zurücknehmen' : 'Bescheid geben'}</button>`];
    if (P.k === 'abw') { const a = S.abs, hit = a.von && a.bis && a.von <= a.bis ? d.termine.filter(t => t.art !== 'E' && !t.aus && !t.vorbei && t.datum >= a.von && t.datum <= a.bis) : [], late = hit.filter(spaet).length;
      return ['', 'Wann bist du weg?', '', `<div class="two"><label class="f">Von<input type="date" data-i="von" value="${a.von}" min="${d.heute}"></label><label class="f">Bis<input type="date" data-i="bis" value="${a.bis}" min="${a.von || d.heute}"></label></div><div id="abwi"><b>${hit.length ? `${hit.filter(t => t.art === 'T').length}× Training, ${hit.filter(t => t.art === 'G').length}× Spiel abgesagt` : ''}</b>${late ? '<div class="err" style="margin-top:10px">Die Frist ist teilweise vorbei. Das wird als „zu spät“ markiert.</div>' : ''}</div><button class="b1" data-a="abwTun">Eintragen</button>`]; }
    return null;
  }
  function login() { return `<div class="login"><div><h1>Mein Team</h1><form class="card" id="lf"><label class="f">Benutzername<input name="u" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label><label class="f">Passwort<input name="p" type="password" autocomplete="current-password" required></label>${S.err ? `<div class="err" role="alert">${esc(S.err)}</div>` : ''}<button class="b1">Einloggen</button><p class="mute" style="font-size:14px">Passwort vergessen? Sag deinem Trainer Bescheid.</p></form></div></div>`; }
  function draw() {
    const el = $('#app'), p = $('#pop');
    if (!CFG.supabaseUrl) { el.innerHTML = '<div class="wait">Diese Seite ist noch nicht eingerichtet</div>'; return; }
    if (!mem.get()) { p.hidden = true; document.body.style.overflow = ''; if (!$('#lf') || S.err) { const u = $('#lf')?.u.value || ''; el.innerHTML = login(); if (u) $('#lf').u.value = u; } return; }
    if (!S.d) { p.hidden = true; el.innerHTML = S.err ? '<div class="wait">Keine Verbindung<br><button class="b2" data-a="neu" style="margin-top:16px;min-width:180px">Nochmal versuchen</button></div>' : '<div class="wait">Lädt …</div>'; return; }
    el.innerHTML = seite(); const c = pop(), sc = $('.pop')?.scrollTop || 0; if (!c) { S.pop = null; p.hidden = true; p.innerHTML = ''; document.body.style.overflow = ''; return; }
    const same = p.dataset.k === S.pop.k + (S.pop.id || '') && !p.hidden; p.dataset.k = S.pop.k + (S.pop.id || '');
    p.innerHTML = `<div class="pop" role="dialog" aria-modal="true" aria-label="${esc(c[1])}"><div class="pop-h ${c[0]}"><div class="grow"><h2>${esc(c[1])}</h2>${c[2] ? `<small>${esc(c[2])}</small>` : ''}</div><button data-a="zu" aria-label="Schließen">${I.x}</button></div><div class="pop-b">${c[3]}</div></div>`; p.hidden = false; document.body.style.overflow = 'hidden'; if (same) $('.pop').scrollTop = sc;
  }
  const cur = () => S.pop && S.pop.k === 'frage' ? S.d.offen.find(x => x.id === S.pop.id) : null;
  const A = {
    neu: () => laden(), zu: () => { S.pop = null; draw(); }, offen: () => { S.pop = { k: 'frage', id: S.d.offen[0].id }; draw(); },
    logout: async () => { if (!confirm('Ausloggen?')) return; const t = mem.get(); mem.set(''); S.d = null; S.pop = null; S.q = {}; S.asked = false; S.err = ''; draw(); try { await rpc('sp_logout', { p_token: t }); } catch (_) { } },
    woche: e => { S.w = Math.max(0, Math.min(2, S.w + +e.dataset.d)); S.day = ''; draw(); }, tag: e => { S.day = e.dataset.d; draw(); },
    absage: e => { S.pop = { k: 'absage', id: e.dataset.id }; draw(); }, absagen: async e => { if (await tu('sp_absage', { p_termin: e.dataset.id, p_ab: true })) { S.pop = null; draw(); } }, dabei: async e => { if (await tu('sp_absage', { p_termin: e.dataset.id, p_ab: false })) draw(); },
    abw: () => { S.abs = { von: S.d.heute, bis: S.d.heute }; S.pop = { k: 'abw' }; draw(); }, abwTun: async () => { const a = S.abs; if (!a.von || !a.bis || a.bis < a.von) return toast('Bitte prüf die Tage'); if (await tu('sp_abwesend', { p_von: a.von, p_bis: a.bis })) { S.pop = null; draw(); toast('Eingetragen'); } }, abwWeg: async e => { if (confirm('Abwesenheit löschen? Du bist dann wieder dabei.') && await tu('sp_abwesend_weg', { p_id: e.dataset.id })) draw(); },
    sig: () => { S.pop = { k: 'sig' }; draw(); }, sigTun: async () => { if (await tu('sp_signal', { p_an: !S.d.signal })) { S.pop = null; draw(); } },
    zahl: e => { const v = Q(cur()); v[e.dataset.k] = +e.dataset.v; draw(); }, ziel: e => { Q(cur()).ziel = e.dataset.v; draw(); }, gek: e => { Q(cur()).geklappt = e.dataset.v; draw(); }, gespielt: () => { const v = Q(cur()); v.dabei = !v.dabei; draw(); },
    wahl: e => { const v = Q(cur()), l = e.dataset.v; v.sel = v.sel.includes(l) ? v.sel.filter(x => x !== l) : l === 'Nichts' ? ['Nichts'] : [...v.sel.filter(x => x !== 'Nichts'), l]; draw(); },
    senden: async () => { const o = cur(), v = Q(o), f = fehlt(o, v); if (f) return toast('Es fehlt noch: ' + f); if (await tu('sp_antwort', { p_termin: o.id, p_daten: daten(o, v) })) { delete S.q[o.id]; S.pop = { k: 'danke' }; draw(); } },
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b); else if (e.target.id === 'pop' && !cur()) A.zu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.pop) A.zu(); });
  document.addEventListener('input', e => { const i = e.target.dataset.i; if (!i) return; if (i === 'von' || i === 'bis') { S.abs[i] = e.target.value; if (S.abs.bis < S.abs.von) S.abs.bis = S.abs.von; return; } const o = cur(); if (!o) return; const v = Q(o);
    if (i === 'text') v.text = e.target.value; else if (i === 'anstr') { v.anstr = +e.target.value; $('#rpe').textContent = v.anstr; } else if (i === 'was') { v.was[e.target.dataset.l] = e.target.value; const w = e.target.closest('.was'), g = gut(v, e.target.dataset.l); w.classList.toggle('ok', g); w.querySelector('em').textContent = g ? '✓' : 'fehlt noch'; } $('#send').outerHTML = knopf(o, v); });
  // Regler: auch wer genau die 5 meint und nur antippt, hat geantwortet
  document.addEventListener('pointerup', e => { if (e.target.dataset?.i === 'anstr') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  document.addEventListener('change', e => { if (['von', 'bis'].includes(e.target.dataset.i)) draw(); });
  document.addEventListener('submit', async e => { e.preventDefault(); if (S.busy) return; const f = e.target, u = f.u.value.trim(), p = f.p.value.trim(); if (!u || !p) return; S.busy = true; f.querySelector('button').disabled = true;
    try { const r = await rpc('sp_login', { p_login: u, p_pw: p }); if (r.token) { mem.set(r.token); S.d = r.seite; S.at = Date.now(); S.err = ''; S.w = 0; S.day = ''; fragen(); } else S.err = { falsch: 'Benutzername oder Passwort stimmt nicht', warte: 'Zu viele Versuche. Warte 15 Minuten und probier es dann nochmal', gesperrt: 'Dein Zugang ist gesperrt. Sprich mit deinem Trainer' }[r.fehler] || 'Das hat nicht geklappt'; } catch (_) { S.err = 'Keine Verbindung. Versuch es gleich nochmal'; } S.busy = false; const b = f.querySelector('button'); if (b) b.disabled = false; draw(); });
  // Nach dem Öffnen einmal direkt fragen, danach nur noch auf Antippen
  function fragen() { if (!S.asked && S.d.offen.length && !S.pop) { S.asked = true; S.pop = { k: 'frage', id: S.d.offen[0].id }; } }
  async function laden() { S.err = ''; if (!S.d) draw(); if (mem.get() && await tu('sp_laden')) { fragen(); draw(); } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mem.get() && !S.pop && Date.now() - S.at > 30000) laden(); });
  laden();
})();
