'use strict';
/* Sicherung auf dem Gerät: einmal pro Woche nach dem Laden, die letzten vier Stände je Team. Nur beim Trainer.
   Liegt in IndexedDB („ca_sicherung“), damit der knappe Zwischenspeicher für offene Änderungen frei bleibt. Gleicher Inhalt wie
   „Sicherung herunterladen“, zurück geht es über dieselbe Vorschau. Kein Ersatz für die Datei: Handy weg = Sicherung weg. */
window.AX = window.AX || {};
const Sicher = {
  TAGE: 7, MAX: 4,
  db() { return new Promise((ok, no) => { const r = indexedDB.open('ca_sicherung', 1); r.onupgradeneeded = () => r.result.createObjectStore('s', { keyPath: 'key' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
  async mit(art, f) { const db = await this.db(); try { return await new Promise((ok, no) => { const t = db.transaction('s', art), q = f(t.objectStore('s')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } },
  pre() { return `${Store.owner || Store.user?.id || 'local'}|${TEAM}|`; },
  async liste() { const p = this.pre(); return (await this.mit('readonly', s => s.getAll())).filter(x => x.key.startsWith(p)).map(({ key, tag, n }) => ({ key, tag, n })).sort((a, b) => b.tag.localeCompare(a.tag)); },
  async jetzt(tag = D.today()) {
    const pre = this.pre(), team = TEAM, items = JSON.parse(JSON.stringify([...Store.items.values()])); let boards = null; try { boards = await Boards.fetch(); } catch (_) { }
    if (team !== TEAM || !items.length) return;
    const txt = JSON.stringify(sicherungBauen(items, boards, tag)); await this.mit('readwrite', s => s.put({ key: pre + tag, tag, n: items.length, txt }));
    for (const x of (await this.liste()).slice(this.MAX)) await this.mit('readwrite', s => s.delete(x.key));
  },
  async wochenlauf() {
    if (this._an || this._aus || EMBED || !REMOTE || !Store.loaded || ROLE === 'viewer' || !('indexedDB' in window)) return; this._an = true;
    try { const l = await this.liste(); if (!l.length || D.diff(l[0].tag, D.today()) >= this.TAGE) await this.jetzt(); } catch (e) { this._aus = true; Store.log('Sicherung auf dem Gerät nicht möglich: ' + (e?.message || e)); } finally { this._an = false; }
  },
  // Liste in den Einstellungen, wird nach dem Zeichnen gefüllt
  html() { setTimeout(async () => { const el = $('#sichListe'); if (!el) return; let l = []; try { l = await this.liste(); } catch (_) { }
    el.innerHTML = l.length ? `<div class="tiny mute" style="margin:10px 0 2px">Jede Woche von selbst auf diesem Gerät:</div>${l.map(x => `<div class="li"><div class="grow"><div class="t">${esc(D.full(x.tag))}</div><div class="s">${cap(x.n, 'Eintrag', 'Einträge')}</div></div><button class="link sm" data-a="sichHol" data-k="${esc(x.key)}">Ansehen</button></div>`).join('')}` : ''; }, 0); return '<div id="sichListe"></div>'; },
};
AX.sichHol = async el => { let x; try { x = await Sicher.mit('readonly', s => s.get(el.dataset.k)); } catch (_) { } if (!x) return toast('Sicherung nicht lesbar'); importFile(new File([x.txt], 'sicherung.json')); };
