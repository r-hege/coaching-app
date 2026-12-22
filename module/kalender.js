'use strict';
/* Kalender für Apple und Google (Version 3.3).
   Die App schreibt Spiele, Trainings und Termine als .ics-Datei in den Supabase-Bucket „kalender“ (öffentlich lesbar, aber nur über den geheimen Link).
   Apple/Google abonnieren diesen Link und holen Änderungen selbst. Spielernamen, Kader und Notizen kommen nie in die Datei.
     setting:kalender { on, token, games, trainings, events, titles, alarmG, alarmT } – alarm in Minuten vorher, 0 = keine */
window.AX = window.AX || {};
const KAL_BUCKET = 'kalender';
const kalSet = () => ({ on: false, token: '', games: true, trainings: true, events: true, titles: false, alarmG: 120, alarmT: 0, ...(Store.data('setting:kalender') || {}) });
// Ordner = Konto des Trainers: nur er und sein Trainerteam dürfen die Dateien darin auflisten und ändern. Lesen kann, wer den geheimen Link hat.
const KAL_WER = `bucket_id = 'kalender' and ((storage.foldername(objects.name))[1] = auth.uid()::text or exists (select 1 from public.team_access t where t.member = auth.uid() and t.owner::text = (storage.foldername(objects.name))[1]))`;
const KAL_SQL = `insert into storage.buckets (id, name, public) values ('kalender', 'kalender', true) on conflict (id) do update set public = true;
drop policy if exists "kalender lesen" on storage.objects;
drop policy if exists "kalender anlegen" on storage.objects;
drop policy if exists "kalender aendern" on storage.objects;
drop policy if exists "kalender loeschen" on storage.objects;
create policy "kalender lesen" on storage.objects for select to authenticated using (${KAL_WER});
create policy "kalender anlegen" on storage.objects for insert to authenticated with check (${KAL_WER});
create policy "kalender aendern" on storage.objects for update to authenticated using (${KAL_WER}) with check (${KAL_WER});
create policy "kalender loeschen" on storage.objects for delete to authenticated using (${KAL_WER});`;
// ── iCalendar (RFC 5545) ──
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Zeilen auf höchstens 75 Bytes umbrechen, ohne Umlaute oder Emojis zu zerschneiden
function icsFold(l) { const enc = new TextEncoder(); let out = '', cur = '', n = 0; for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 73) { out += cur + '\r\n '; cur = ''; n = 1; } cur += ch; n += b; } return out + cur; }
const icsD = d => d.replace(/-/g, ''), icsDT = (d, hm) => icsD(d) + 'T' + hm.replace(':', '') + '00';
const hmOk = x => /^\d\d:\d\d$/.test(x || '');
const hmAdd = (d, hm, min) => { const x = new Date(D.parse(d)); const [h, m] = hm.split(':').map(Number); x.setHours(h, m + min, 0, 0); return [D.iso(x), String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0')]; };
const ICS_TZ = ['BEGIN:VTIMEZONE', 'TZID:Europe/Berlin', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
// e: { uid, title, date, from?, to?, [endDate], loc, desc[], alarm }
function icsEvent(e, stamp) {
  const L = ['BEGIN:VEVENT', 'UID:' + e.uid.replace(/[^\w.:-]/g, '_') + '-' + TEAM + '@coaching-app', 'DTSTAMP:' + stamp];
  if (hmOk(e.from)) { L.push('DTSTART;TZID=Europe/Berlin:' + icsDT(e.date, e.from), 'DTEND;TZID=Europe/Berlin:' + icsDT(e.endDate || e.date, e.to)); }
  else L.push('DTSTART;VALUE=DATE:' + icsD(e.date), 'DTEND;VALUE=DATE:' + icsD(D.add(e.date, 1)), 'TRANSP:TRANSPARENT');
  L.push('SUMMARY:' + icsEsc(e.title)); if (e.loc) L.push('LOCATION:' + icsEsc(e.loc)); const desc = (e.desc || []).filter(Boolean).join('\n'); if (desc) L.push('DESCRIPTION:' + icsEsc(desc)); if (e.url) L.push('URL:' + e.url);
  if (e.alarm && hmOk(e.from)) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(e.title), `TRIGGER:-PT${e.alarm}M`, 'END:VALARM');
  return [...L, 'END:VEVENT'];
}
const icsFile = (evs, stamp, name = 'Coaching ' + TEAMS[TEAM]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Coaching-App//Kalender//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc(name), 'X-WR-TIMEZONE:Europe/Berlin', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', 'X-APPLE-CALENDAR-COLOR:#55468A', ...ICS_TZ, ...evs.flatMap(e => icsEvent(e, stamp)), 'END:VCALENDAR'].map(icsFold).join('\r\n') + '\r\n';
const icsNow = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const appUrl = h => location.origin + location.pathname.replace(/index\.html$/, '') + h;
function kalGame(g, S) {
  const lv = lvGroup(g), ko = !g.kickoffU && hmOk(g.kickoff) ? g.kickoff : '', me = !g.meetU && hmOk(g.meet) ? g.meet : '', from = me && (!ko || me <= ko) ? me : ko;
  const len = gameLen(g) + (PLACE_TYPES.includes(g.type) || lv ? 150 : 30), [ed, to] = from ? hmAdd(g.date, ko || from, len) : ['', ''];
  return { uid: lv ? 'lv-' + g.date : g.id, date: g.date, from, to, endDate: ed, loc: g.venue || '', alarm: +S.alarmG, url: appUrl(gameHref(g)),
    title: (lv ? `⚽ LV: ${lv.map(x => shortOpp(x.opponent)).join(', ')}` : `⚽ ${shortOpp(g.opponent)}${g.ha ? ` (${g.ha === 'H' ? 'Heim' : 'Auswärts'})` : ''}`) + (g.tentative ? ' – Tag offen' : ''),
    desc: [g.type ? 'Art: ' + (lv ? 'Leistungsvergleich' : { Test: 'Testspiel', Liga: 'Ligaspiel', Pokal: 'Pokalspiel' }[g.type] || g.type) : '', me ? `Treffen: ${me} Uhr` : '', ko ? `Anstoß: ${ko} Uhr` : 'Anstoß noch offen', g.kit ? 'Trikots: ' + g.kit : '', g.alt ? 'Evtl. auch ' + D.long(g.alt) : ''] };
}
// Termine: ohne „eigene Titel“ steht nur die Art im Kalender (z. B. „Elterngespräch“), weil in Titeln Namen stehen können
function kalEvents(S, titles = S.titles) {
  const ps = phases(), t = D.today(), a = D.add(t, -30), end = ps.length ? ps[ps.length - 1].end : D.add(t, 180), out = [], lvs = new Set();
  if (S.games) for (const g of Store.all('game').sort(byDate)) { if (g.cancelled || g.date < a) continue; if (lvGroup(g)) { if (lvs.has(g.date)) continue; lvs.add(g.date); } out.push(kalGame(g, S)); }
  if (S.trainings) for (let d = a; d <= end; d = D.add(d, 1)) { const tr = trainingOn(d); if (!tr || tr.dd.cancelled || !phaseAt(d) || (isHoliday(d) && !trainingPlanned(tr.dd) && !tr.dd.att)) continue; const tm = trainTime(tr.key, tr.wd), ph = GP[weekData(tr.key).phase], tf = tFocus(tr.dd), [ed, to] = hmOk(tm) ? hmAdd(d, tm, trainingDur(tr.dd)) : ['', ''];
    out.push({ uid: 'training-' + d, date: d, from: tm, to, endDate: ed, title: 'Training' + (ph && ph.s !== 'frei' ? ' · ' + ph.s : ''), desc: [ph ? 'Wochenschwerpunkt: ' + ph.l : '', tf.length ? 'Thema: ' + tf.join(', ') : ''], alarm: +S.alarmT, url: appUrl('#/training/woche/' + tr.key) }); }
  if (S.events) for (const e of allEvents()) { if (e.date < a) continue; const safe = titles || e.idea, [ed, to] = hmOk(e.time) ? hmAdd(e.date, e.time, 60) : ['', '']; out.push({ uid: e.id, date: e.date, from: e.time, to, endDate: ed, title: safe ? termTitle(e) : termOf(e).l, desc: [], url: appUrl('#/saison/woche/' + e.key) }); }
  return out;
}
const Kal = {
  err: '', busy: false, t: null, ok: '',
  path: S => `${Store.owner || Store.user?.id || 'lokal'}/${S.token}/${TEAM}.ics`,
  url(S = kalSet()) { return `${CFG.supabaseUrl || 'https://beispiel.invalid'}/storage/v1/object/public/${KAL_BUCKET}/${this.path(S)}`; },
  key: () => 'ca_kal_' + TEAM,
  // nach jeder Änderung: nur hochladen, wenn sich der Inhalt wirklich geändert hat
  soon() { const S = kalSet(); if (!S.on || !S.token || !REMOTE || !Store.loaded || !Store.user || EMBED) return; clearTimeout(this.t); this.t = setTimeout(() => this.push().catch(() => { }), 4000); },
  hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; },
  async push(force) {
    const S = kalSet(); if (!S.token || this.busy) return false; const evs = kalEvents(S), sig = S.token + this.hash(JSON.stringify(evs)); let was = ''; try { was = localStorage.getItem(this.key()) || ''; } catch (_) { }
    if (!force && was === sig) { this.err = ''; return true; } if (Object.keys(Store.pending).length && !force) return this.soon();
    this.busy = true;
    try { await Store.session(); const { error } = await Store.sb.storage.from(KAL_BUCKET).upload(this.path(S), new Blob([icsFile(evs, icsNow())], { type: 'text/calendar' }), { upsert: true, contentType: 'text/calendar', cacheControl: '300' }); if (error) throw error;
      this.err = ''; this.ok = new Date().toISOString(); try { localStorage.setItem(this.key(), sig); } catch (_) { } return true;
    } catch (e) { this.err = e.message || String(e); return false; } finally { this.busy = false; }
  },
  missing() { return /bucket.*not.*found|not found|row-level|policy|unauthorized|403|404/i.test(this.err); },
};
function viewKalender() {
  const S = kalSet(), can = canEdit('setting'), sw = (k, l, s) => `<label class="ksw"><span class="grow"><b>${l}</b><small>${s}</small></span><input type="checkbox" data-a="kalOpt" data-k="${k}" ${S[k] ? 'checked' : ''} ${can ? '' : 'disabled'}><i></i></label>`;
  const evs = kalEvents(S), n = evs.filter(e => e.date >= D.today()).length, on = S.on && S.token, web = kalWeb(S);
  let h = `<div class="khero"><span>${icon('cal')}</span><div class="grow"><b>${on && !Kal.err ? 'Kalender ist verbunden' : 'Spiele und Trainings in deinem Handy-Kalender'}</b><small>${on && !Kal.err ? `${cap(n, 'kommender Termin', 'kommende Termine')} · Änderungen in der App kommen von selbst an` : 'Einmal einrichten – danach hält sich der Kalender selbst aktuell.'}</small></div></div>`;
  if (!on) h += can ? `<button class="btn primary block" data-a="kalOn" style="margin-bottom:12px">Kalender-Link erstellen</button>` : `<div class="warnbox">Den Kalender-Link erstellt der Trainer. Danach steht er auch hier.</div>`;
  if (Kal.err) h += Kal.missing() ? `<div class="card alert"><h3>Ein Schritt fehlt noch in Supabase</h3><ol class="ksteps"><li>SQL kopieren (Knopf unten)</li><li>In Supabase links <b>SQL Editor</b> öffnen, einfügen, <b>Run</b></li><li>Hier auf „Nochmal prüfen“ tippen</li></ol><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary sm" data-a="kalSql">SQL kopieren</button><button class="btn sm" data-a="kalRetry">Nochmal prüfen</button></div><div class="tiny mute" style="margin-top:8px">Legt nur den Speicherplatz für die Kalenderdatei an. Deine Daten bleiben unberührt.</div></div>` : `<div class="warnbox">Kalender gerade nicht aktualisiert: ${esc(Kal.err)} <button class="link sm" data-a="kalRetry">Nochmal</button></div>`;
  if (on && !Kal.err) h += sec('Verbinden') + `<div class="kbtns"><a class="kbtn" href="${esc(web.apple)}"><b>Apple Kalender</b><small>iPhone, iPad, Mac: antippen → „Abonnieren“</small></a><a class="kbtn" href="${esc(web.google)}" target="_blank" rel="noopener"><b>Google Kalender</b><small>am Laptop öffnen → „Hinzufügen“</small></a></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin:0 2px 6px"><button class="btn sm" data-a="kalCopy">${icon('link')} Link kopieren</button>${can ? '<button class="btn sm" data-a="kalNew">Neuen Link erzeugen</button><button class="btn sm danger" data-a="kalOff">Ausschalten</button>' : ''}</div>
    <div class="tiny mute" style="margin:0 4px 6px">Apple holt Änderungen je nach Einstellung stündlich bis täglich (iPhone: Einstellungen → Apps → Kalender → Accounts → Datenabgleich). Google braucht manchmal bis zu einem Tag. Wer den Link hat, sieht die Termine – nur im Trainerteam weitergeben.</div>`;
  h += sec('Was soll rein?') + `<div class="card klist">${sw('games', 'Spiele', 'ab Treffpunkt, mit Anstoß, Ort und Trikots')}${sw('trainings', 'Trainings', 'mit Wochenschwerpunkt und Thema, ohne abgesagte und Ferien')}${sw('events', 'Termine & Events', 'Meetings, Gespräche, Teamevents')}${S.events ? sw('titles', 'Eigene Titel der Termine zeigen', 'aus: es steht nur die Art da, z. B. „Elterngespräch“') : ''}</div>`;
  const al = [[0, 'keine'], [30, '30 Min'], [60, '1 Std'], [120, '2 Std'], [1440, '1 Tag']], seg = (k, l) => `<div class="f"><div class="lab">${l}</div><div class="chips" style="padding-bottom:2px">${al.map(([v, t]) => `<button class="chip ${+S[k] === v ? 'on' : ''}" data-a="kalAl" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`;
  h += sec('Erinnerung vorher') + `<div class="card">${seg('alarmG', 'Spiele')}${seg('alarmT', 'Trainings')}<div class="infr">${inf(`Apple fragt beim Abonnieren, ob Hinweise entfernt werden sollen – dort ausschalten, dann erinnert dich das Handy. Google übernimmt keine Erinnerungen aus Abos.`)}</div></div>`;
  h += sec('Ohne Abo') + `<div class="card"><div class="small mute" style="margin-bottom:10px">Alle Termine einmalig als Datei. Spätere Änderungen kommen dann nicht von selbst an.</div><button class="btn sm" data-a="kalFile">Kalender-Datei (.ics) laden</button></div>
    <div class="tiny mute" style="margin:6px 4px">In der Kalenderdatei stehen nie Spielernamen, Kader oder Notizen.</div>`;
  return { title: 'Kalender', back: true, html: h };
}
const kalWeb = S => { const u = Kal.url(S); return { apple: u.replace(/^https?:/, 'webcal:'), google: 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(u.replace(/^https?:/, 'webcal:')) }; };
async function icsShare(evs, name) {
  const txt = icsFile(evs, icsNow()), file = new File([txt], name, { type: 'text/calendar' });
  try { if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Datei geladen – öffnen, dann „Hinzufügen“', 3000);
}
const kalTok = () => [...crypto.getRandomValues(new Uint8Array(18))].map(b => (b % 36).toString(36)).join('');
const kalSave = part => Store.put('setting:kalender', 'setting', { ...kalSet(), ...part });
async function kalTry(msg) { toast('Kalender wird geschrieben …'); if (!REMOTE) { Kal.err = ''; render(); return toast('Testmodus: ohne Datenbank kein Link'); } const ok = await Kal.push(true); render(); if (ok) toast(msg); }
Object.assign(window.AX, {
  kalOn: () => { if (kalSave({ on: true, token: kalSet().token || kalTok() })) kalTry('Kalender-Link ist fertig'); },
  kalOff: async () => { if (!confirm('Kalender ausschalten? Die Termine verschwinden dann aus den verbundenen Kalendern.')) return; const p = Kal.path(kalSet()); if (REMOTE) await Store.sb.storage.from(KAL_BUCKET).remove([p]); try { localStorage.removeItem(Kal.key()); } catch (_) { } kalSave({ on: false, token: '' }); render(); toast('Kalender ausgeschaltet'); },
  kalNew: async () => { if (!confirm('Neuen Link erzeugen? Der alte funktioniert dann nicht mehr und muss in allen Kalendern ersetzt werden.')) return; const p = Kal.path(kalSet()); if (REMOTE) await Store.sb.storage.from(KAL_BUCKET).remove([p]); kalSave({ token: kalTok() }); kalTry('Neuer Link ist fertig'); },
  kalRetry: () => kalTry('Kalender ist aktuell'),
  kalSql: async () => { try { await navigator.clipboard.writeText(KAL_SQL); toast('SQL kopiert'); } catch (_) { textSheet('SQL für Supabase', KAL_SQL); } },
  kalCopy: async () => { try { await navigator.clipboard.writeText(Kal.url()); toast('Link kopiert'); } catch (_) { toast('Kopieren nicht möglich'); } },
  kalAl: el => { if (kalSave({ [el.dataset.k]: +el.dataset.v })) render(); },
  kalFile: () => icsShare(kalEvents(kalSet(), true), `Coaching-${TEAMS[TEAM]}.ics`),
  gameIcs: el => { const g = Store.get(el.dataset.id); icsShare([kalGame(g, kalSet())], `Spiel-${g.date}.ics`); },
});
document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.a === 'kalOpt') { kalSave({ [el.dataset.k]: el.checked }); render(); } });
