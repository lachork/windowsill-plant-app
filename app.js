/* Windowsill — plant care PWA. Plain JS, no build step.
 * Rule: user text is only ever rendered via textContent (the h() helper).
 * innerHTML is used only for constant SVG strings built from numbers (icons, pots). */
'use strict';

const APP_VERSION = '1.29.1';
const MAX_GROWTH_PHOTOS = 30;
const MAX_HEALTH = 24; // leaf color checks kept per plant: a rolling trend, the oldest is replaced (and the toast says so)
/* Every way to push a date into the future, in days (1.15.8). The pickers use these lists and backup restore
 * derives its limits from them, so a new choice can't be silently dropped on restore again. */
const CARE_DELAYS = {
  stillDamp: [1, 2, 3],      // "Still damp?" on Today and the plant (snoozeUntil)
  pause: [3, 5, 7],          // Plant Doctor "Pause watering" (snoozeUntil)
  feed: [1, 2, 3],           // "Postpone feeding?" (feedSnoozeUntil)
  recheck: [3, 7, 14],       // Plant Doctor "Remind me to re-check" (checkups[].followUp)
  postponeCheck: [1, 2, 3]   // "Postpone check-up?" on Today (checkups[].followUp)
};
const MAX_AHEAD = {
  snoozeUntil: Math.max(...CARE_DELAYS.stillDamp, ...CARE_DELAYS.pause),
  feedSnoozeUntil: Math.max(...CARE_DELAYS.feed),
  followUp: Math.max(...CARE_DELAYS.recheck, ...CARE_DELAYS.postponeCheck)
};
const LIGHTS = ['low', 'medium', 'bright indirect', 'direct'];
const LIGHT_LABEL = { low: 'Low light', medium: 'Medium light', 'bright indirect': 'Bright, indirect', direct: 'Direct sun' };
const LOG_LABEL = { water: 'Watered', feed: 'Fed', repot: 'Repotted', mist: 'Misted', note: 'Note' };
const MILESTONES = { newLeaf: 'New leaf', flowering: 'Flowering', pruned: 'Pruned', moved: 'Moved' }; // 1.17: a note with a tag (older versions see a note)
const ARCHIVE_REASONS = { gifted: 'Gifted', lost: 'Lost', stopped: 'No longer tracking' };            // 1.17: p.archived = { date, reason }
const TAG_LABEL = { ...MILESTONES, identified: 'Identified again' }; // 1.18: "identified" is written by Identify again only
const logTitle = e => e.type === 'note' && e.tag ? TAG_LABEL[e.tag] : LOG_LABEL[e.type];
const POT_SIZES = ['', 'Small', 'Medium', 'Large'];
const POT_COLORS = { // [pot, rim, overdue pot, overdue rim]
  terracotta: ['#c8643b', '#b0532d', '#b48a76', '#a67a66'], white: ['#efebe4', '#d8d1c6', '#d4cfc7', '#c3bdb3'],
  sage: ['#86a88c', '#6f9277', '#a1ab9f', '#919c90'], blue: ['#4d7fb9', '#3d69a0', '#8a99ae', '#7b8aa0'] };
const POT_COLOR_LABEL = { terracotta: 'Terracotta', white: 'White', sage: 'Sage', blue: 'Blue glaze' };
const POT_SIZE_LABEL = { '': 'Not set', Small: 'Small (under 5 inches)', Medium: 'Medium (5–8 inches)', Large: 'Large (over 8 inches)' };

/* ---------------- Dates: always the phone's local calendar day ---------------- */
const pad = n => String(n).padStart(2, '0');
const toKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => toKey(new Date());
function parseKey(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(key, n) { const d = parseKey(key); d.setDate(d.getDate() + n); return toKey(d); }
function diffDays(a, b) { // b minus a, in whole days
  const A = parseKey(a), B = parseKey(b);
  return Math.round((Date.UTC(B.getFullYear(), B.getMonth(), B.getDate()) - Date.UTC(A.getFullYear(), A.getMonth(), A.getDate())) / 86400000);
}
const DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const isKey = s => { // a real calendar date "YYYY-MM-DD" (no Date object: this runs for every log entry on start-up)
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
  return y >= 1000 && m >= 1 && m <= 12 && d >= 1 && d <= (m === 2 && y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : DIM[m - 1]);
};
const fmt = (key, o = { month: 'short', day: 'numeric' }) => parseKey(key).toLocaleDateString(undefined, o);
const fmtLong = key => fmt(key, { weekday: 'long', month: 'short', day: 'numeric' });

/* ---------------- Tiny DOM helper (safe by default) ---------------- */
const $ = s => document.querySelector(s);
/* Look (1.20, Logan): Auto (match the phone) / Light / Dark. styles.css keeps its "(prefers-color-scheme: dark)" blocks; this
   rewrites their media text at run time (always / never true), so there is still one set of dark rules. Saved on this
   phone only (localStorage 'ws-theme'; not in backups). Runs at startup before the first paint of the app. */
const THEMES = { system: 'Auto', light: 'Light', dark: 'Dark' }; // Auto = match the phone
const DARK_Q = '(prefers-color-scheme: dark)';
const themeMedia = new WeakMap(); // CSSMediaRule -> its original media text
function getTheme() { try { const t = localStorage.getItem('ws-theme'); return own(THEMES, t) ? t : 'system'; } catch (e) { return 'system'; } }
function applyTheme(theme = getTheme()) {
  const swap = theme === 'dark' ? '(min-width: 0px)' : theme === 'light' ? '(max-width: 0px)' : DARK_Q;
  const walk = rules => { for (const rule of rules) {
    if (rule.media && rule.cssRules) {
      if (!themeMedia.has(rule) && rule.media.mediaText.includes(DARK_Q)) themeMedia.set(rule, rule.media.mediaText);
      const orig = themeMedia.get(rule);
      if (orig) { const next = orig.split(DARK_Q).join(swap); if (rule.media.mediaText !== next) rule.media.mediaText = next; }
    }
    if (rule.cssRules) walk(rule.cssRules);
  } };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch (e) { /* not ours */ } }
  document.documentElement.style.colorScheme = theme === 'system' ? '' : theme; // form controls and scrollbars
  document.documentElement.dataset.theme = theme;
}
function setTheme(theme) {
  try { if (theme === 'system') localStorage.removeItem('ws-theme'); else localStorage.setItem('ws-theme', theme); } catch (e) { /* storage blocked: still applies now */ }
  applyTheme(theme);
}

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'selected') el[k] = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
/* Only for constant / numeric SVG markup generated in this file. */
function trustedSVG(markup, cls = 'svgwrap') { const s = document.createElement('span'); s.className = cls; s.innerHTML = markup; return s; }

const ICONS = {
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  list: '<path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/>',
  filter: '<path d="M4 7h16M7 12h10M10 17h4"/>', // 1.22: Sort and filter no longer looks like the Settings tab
  sort: '<path d="M4 7h4m4 0h8M4 17h8m4 0h4"/><circle cx="10" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>',
  more: '<path stroke-width="3" d="M5 12h.1M12 12h.1M19 12h.1"/>',
  today: '<rect class="duo" x="5" y="3" width="14" height="14.5" rx="1.5"/><path d="M12 3v14.5M5 10h14M3 20.5h18"/>',
  plants: '<path class="duo" d="M7 14h10l-1.3 7H8.3Z"/><path d="M6 14h12M12 14V9"/><path d="M12 9c0-3 2-5 5-5 0 3-2 5-5 5ZM12 11c0-2.5-1.8-4.5-4.5-4.5 0 2.5 1.8 4.5 4.5 4.5Z"/>',
  doctor: '<path class="duo" d="M4 20C4 11 10 4 20 4c0 10-7 16-16 16Z"/><path d="M4 20l7-7"/><path d="M14.5 9v5M12 11.5h5"/>',
  settings: '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle class="duo" cx="15" cy="7" r="2.5"/><circle class="duo" cx="9" cy="17" r="2.5"/>',
  water: '<path class="duo" d="M12 3s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11Z"/><path d="M9.3 14.3a2.7 2.7 0 0 0 2.7 2.7"/>',
  feed: '<path class="duo" d="M7 21h10l-1-9H8Z"/><path d="M12 12V8"/><path d="M12 8c0-2.5 2-4 4.5-4C16.5 6.5 14.5 8 12 8Z"/>',
  mist: '<path d="M4 14h.01M8 10h.01M8 18h.01M12 14h.01M16 10h.01M16 18h.01M20 14h.01"/><path d="M4 6h16"/>',
  repot: '<path class="duo" d="M5 9h14l-1.5 12h-11Z"/><path d="M3 9h18"/><path d="M12 9V3M9 6l3-3 3 3"/>',
  note: '<path class="duo" d="M6 3h12v18H6Z"/><path d="M9.5 8h5M9.5 12h5M9.5 16h3"/>', // 1.19.1: a notepad (the pencil means Edit)
  sun: '<circle class="duo" cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M2.5 12h2M19.5 12h2M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  leafscan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path class="duo" d="M8 16c0-4.4 3-7.5 8-8 0 5-3 8-8 8Z"/><path d="M8 16l4.5-4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  next: '<path d="M9 18l6-6-6-6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v8h14v-8"/>',
  download: '<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 20h14"/>',
  upload: '<path d="M12 20V9M8 13l4-4 4 4"/><path d="M5 4h14"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M12 16v-5"/><path d="M12 11c0-2 1.6-3.5 3.5-3.5 0 2-1.6 3.5-3.5 3.5ZM12 13c0-1.7-1.3-3-3-3 0 1.7 1.3 3 3 3Z"/>',
  print: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  heart: '<path class="duo" d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
  calendar: '<rect class="duo" x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'
};
const iconCache = new Map(); // icons repeat on every row: parse each once, clone after (measured 2.5x faster)
function icon(name, cls = 'ico') {
  const k = name + '|' + cls; let el = iconCache.get(k);
  if (!el) { el = iconSVG(name, cls); iconCache.set(k, el); }
  return el.cloneNode(true);
}
function iconSVG(name, cls) {
  return trustedSVG(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`, cls);
}

/* ---------------- Storage: IndexedDB ---------------- */
// Some WebKit environments abort IndexedDB transactions containing Blobs.
// Retry the entire atomic write once with bytes, keeping image data out of the plant.
let storePhotoBytes = false;
async function photoBytes({ blob, ...metadata }) {
  return { ...metadata, bytes: await blob.arrayBuffer(), mime: blob.type };
}
async function writePhotos(records, write) {
  if (!records.length) return write(records);
  if (!storePhotoBytes) {
    try { return await write(records); }
    catch (error) {
      if (!['AbortError', 'DataCloneError'].includes(error.name)) throw error;
    }
  }
  const binary = [];
  for (const record of records) binary.push(await photoBytes(record));
  await write(binary);
  storePhotoBytes = true;
}
// A missing revision identifies a new plant. Legacy rows get null when read.
function assertRevision(current, expected) {
  if (expected === undefined && !current) return;
  if (!current) throw new DOMException('Plant was deleted', 'NotFoundError');
  if ((current._rev ?? null) !== expected) throw new DOMException('Plant changed', 'InvalidStateError');
}
function abortWrite(transaction, reject, error) {
  try { transaction.abort(); } catch { /* already aborted, e.g. quota failure */ }
  reject(error);
}
function commitRevision(p, rev) {
  const live = byId(p.id);
  if (live && live._rev === p._rev) live._rev = rev;
  p._rev = rev;
}
const DB = {
  db: null, mem: null, writes: Promise.resolve(), pending: 0, seq: 0,
  /* Plant writes run one after another (1.15.14). Two quick taps on one plant (Water, then Feed) used to overlap:
   * the second read the old revision and was refused as "changed in another window". Queued, each write
   * snapshots the plant when its turn comes, after the one before has committed. */
  queue(fn) {
    this.pending++; this.seq++;
    const run = this.writes.then(fn, fn);
    this.writes = run.then(() => {}, () => {});
    return run.finally(() => { if (!--this.pending && sync.pending && !isBusy()) setTimeout(reloadFromDB, 0); });
  },
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('windowsill', 2);
        r.onupgradeneeded = e => {
          const db = r.result;
          if (!db.objectStoreNames.contains('plants')) db.createObjectStore('plants', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
          if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' }).createIndex('plantId', 'plantId');
          if (e.oldVersion >= 1) migratePhotosInUpgrade(r.transaction); // v1 -> v2: data-URL photos -> Blobs
        };
        r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); res(r.result); };
        r.onerror = () => rej(r.error);
      });
    } catch (e) { this.mem = { plants: new Map(), meta: new Map(), photos: new Map() }; }
  },
  run(store, mode, fn) {
    if (this.mem) return Promise.resolve(fn(null, this.mem[store]));
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => { res(r && 'result' in r ? r.result : undefined); if (mode === 'readwrite') announce(); };
      t.onerror = t.onabort = () => rej(t.error || new DOMException('Could not save', 'AbortError'));
    });
  },
  getPlant(id) { return this.run('plants', 'readonly', (s, m) => s ? s.get(id) : m.get(id)); },
  // Several plants in ONE transaction: all saved or none (Water all, examples).
  putPlants(list) { return this.queue(() => this._putPlants(list)); },
  async _putPlants(list) {
    const snapshot = structuredClone(list);
    const rows = snapshot.map(p => ({ ...p, _rev: uid() }));
    const check = current => {
      const index = new Map(current.map(p => [p.id, p]));
      snapshot.forEach(p => assertRevision(index.get(p.id), p._rev));
    };
    if (this.mem) {
      check([...this.mem.plants.values()]);
      structuredClone(rows).forEach(p => this.mem.plants.set(p.id, p));
    } else await new Promise((res, rej) => {
      const t = this.db.transaction('plants', 'readwrite'), st = t.objectStore('plants');
      const read = st.getAll();
      read.onsuccess = () => {
        try { check(read.result); rows.forEach(p => st.put(p)); }
        catch (err) { abortWrite(t, rej, err); }
      };
      t.oncomplete = () => { res(); announce(); };
      t.onerror = t.onabort = () => rej(t.error || new DOMException('Could not save', 'AbortError'));
    });
    list.forEach((p, i) => commitRevision(p, rows[i]._rev));
  },
  // Backup import: clear + write everything in ONE transaction, so a failure (phone full) changes nothing.
  replaceAll(plants, recs, settings, expected) {
    const check = rows => {
      if (!expected) return;
      if (expected.size !== rows.length) throw new DOMException('Collection changed', 'InvalidStateError');
      rows.forEach(p => assertRevision(p, expected.get(p.id)));
    };
    plants.forEach(p => { p._rev = uid(); });
    if (this.mem) {
      check([...this.mem.plants.values()]);
      const rows = structuredClone(plants);
      if (settings) this.mem.meta.set('settings', { ...settings });
      this.mem.plants = new Map(rows.map(p => [p.id, p]));
      this.mem.photos = new Map(recs.map(x => [x.id, x]));
      return Promise.resolve();
    }
    return new Promise((res, rej) => {
      const t = this.db.transaction(['plants', 'photos', 'meta'], 'readwrite'), ps = t.objectStore('plants'), ph = t.objectStore('photos');
      const read = ps.getAll();
      read.onsuccess = () => {
        try {
          check(read.result);
          if (settings) t.objectStore('meta').put(settings, 'settings');
          ps.clear(); ph.clear();
          recs.forEach(x => ph.add(x));
          plants.forEach(p => ps.put(p));
        } catch (err) { abortWrite(t, rej, err); }
      };
      t.oncomplete = () => { res(); announce(); }; t.onerror = t.onabort = () => rej(t.error || new DOMException('Could not save', 'AbortError'));
    });
  },
  async allPlants() {
    const rows = await this.run('plants', 'readonly', (s, m) => s ? s.getAll() : structuredClone([...m.values()]));
    for (const row of rows) row._rev ??= null;
    return rows;
  },
  putPlant(p) { return this.putPlantAndPhotos(p); },
  delPlant(id) { return this.run('plants', 'readwrite', (s, m) => s ? s.delete(id) : m.delete(id)); },
  clearPlants() { return this.run('plants', 'readwrite', (s, m) => s ? s.clear() : m.clear()); },
  getMeta(k) { return this.run('meta', 'readonly', (s, m) => s ? s.get(k) : m.get(k)); },
  setMeta(k, v) { return this.run('meta', 'readwrite', (s, m) => s ? s.put(v, k) : m.set(k, v)); },
  async getPhoto(id) {
    const rec = await this.run('photos', 'readonly', (s, m) => s ? s.get(id) : m.get(id));
    if (rec?.bytes instanceof ArrayBuffer) rec.blob = new Blob([rec.bytes], { type: rec.mime });
    return rec;
  },
  clearPhotos() { return this.run('photos', 'readwrite', (s, m) => s ? s.clear() : m.clear()); },
  // One transaction: the plant record plus any photo writes/deletes, so a photo is never half-saved.
  putPlantAndPhotos(...args) { return this.queue(() => this._putPlantAndPhotos(...args)); },
  async _putPlantAndPhotos(p, recs = [], delIds = [], merge = null) {
    // A stale edit must never upsert a deleted plant. Read and merge under
    // the same write lock as the photo changes, including on WebKit retries.
    const original = p, revision = uid();
    const snapshot = merge ? null : structuredClone(p);
    const resolvePlant = current => {
      if (merge && !current) throw new DOMException('Plant was deleted', 'NotFoundError');
      if (!merge) assertRevision(current, snapshot._rev);
      return { ...(merge ? merge(current) : snapshot), _rev: revision };
    };
    if (this.mem) {
      p = resolvePlant(this.mem.plants.get(p.id));
      this.mem.plants.set(p.id, structuredClone(p));
      recs.forEach(x => this.mem.photos.set(x.id, x));
      delIds.forEach(id => this.mem.photos.delete(id));
    } else await writePhotos(recs, photos => new Promise((res, rej) => {
      const withPhotos = photos.length || delIds.length;
      const t = this.db.transaction(withPhotos ? ['plants', 'photos'] : ['plants'], 'readwrite');
      const ph = withPhotos && t.objectStore('photos');
      const plants = t.objectStore('plants');
      const write = () => {
        photos.forEach(x => ph.put(x));
        delIds.forEach(id => ph.delete(id));
        plants.put(p);
      };
      const read = plants.get(original.id);
      read.onsuccess = () => {
        try { p = resolvePlant(read.result); write(); }
        catch (error) { abortWrite(t, rej, error); }
      };
      t.oncomplete = () => { res(); announce(); }; t.onerror = t.onabort = () => rej(t.error || new DOMException('Could not save', 'AbortError'));
    }));
    if (!merge) commitRevision(original, revision);
    return p;
  },
  deletePlantAndPhotos(id, expected = byId(id)?._rev) { return this.queue(() => this._deletePlantAndPhotos(id, expected)); },
  async _deletePlantAndPhotos(id, expected) {
    if (this.mem) assertRevision(this.mem.plants.get(id), expected);
    if (this.mem) { for (const [k, v] of this.mem.photos) if (v.plantId === id) this.mem.photos.delete(k); this.mem.plants.delete(id); return Promise.resolve(); }
    return new Promise((res, rej) => {
      const t = this.db.transaction(['plants', 'photos'], 'readwrite'), ph = t.objectStore('photos');
      const read = t.objectStore('plants').get(id);
      read.onsuccess = () => {
        try { assertRevision(read.result, expected); }
        catch (err) { abortWrite(t, rej, err); }
      };
      ph.index('plantId').openKeyCursor(IDBKeyRange.only(id)).onsuccess = e => { const c = e.target.result; if (c) { ph.delete(c.primaryKey); c.continue(); } };
      t.objectStore('plants').delete(id);
      t.oncomplete = () => { res(); announce(); }; t.onerror = t.onabort = () => rej(t.error || new DOMException('Could not save', 'AbortError'));
    });
  }
};

/* ---------------- Photo storage ----------------
 * Photos live in the "photos" store as Blobs: { id, plantId, kind: 'main'|'thumb'|'growth', date, blob }.
 * DB.getPhoto also reconstructs Blobs from the bytes + mime fallback for WebKit.
 * Plants keep only ids (photoId, thumbId, growth[].id). A plant may still carry a legacy data URL in
 * photo/thumb/growth[].photo if converting it ever failed: we never drop a photo, we just show it from there. */
const isDataURL = v => typeof v === 'string' && v.startsWith('data:');
function dataURLToBlob(u) {
  const i = u.indexOf(','), head = u.slice(5, i), body = u.slice(i + 1);
  if (i < 0) throw new Error('bad data URL');
  const b64 = /;base64$/i.test(head), type = head.replace(/;base64$/i, '') || 'image/jpeg';
  const bin = b64 ? atob(body) : decodeURIComponent(body);
  const a = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
  return new Blob([a], { type });
}
const hasInlinePhotos = p => isDataURL(p.photo) || isDataURL(p.thumb) || (p.growth || []).some(g => g && isDataURL(g.photo));
/* Moves a plant's inline data-URL photos into photo records. Synchronous (safe inside an upgrade transaction),
 * idempotent (only touches fields that still hold data URLs), and lossless (on failure the data URL stays). */
function extractPhotos(p) {
  const recs = [];
  const conv = (u, kind, date, id) => { try { const r = { id: id || uid(), plantId: p.id, kind, date: isKey(date) ? date : todayKey(), blob: dataURLToBlob(u) }; recs.push(r); return r.id; } catch (e) { return null; } };
  if (isDataURL(p.photo)) { const id = conv(p.photo, 'main', p.acquiredDate); if (id) { p.photoId = id; p.photo = null; } }
  if (isDataURL(p.thumb)) { const id = conv(p.thumb, 'thumb', p.acquiredDate); if (id) { p.thumbId = id; p.thumb = null; } }
  if (Array.isArray(p.growth)) for (const g of p.growth) {
    if (g && isDataURL(g.photo)) { const id = conv(g.photo, 'growth', g.date, typeof g.id === 'string' && g.id ? g.id : null); if (id) { g.id = id; delete g.photo; } }
  }
  return recs;
}
function migratePhotosInUpgrade(tx) {
  const plants = tx.objectStore('plants'), photos = tx.objectStore('photos');
  plants.openCursor().onsuccess = e => {
    const c = e.target.result; if (!c) return;
    const p = c.value;
    if (p && hasInlinePhotos(p)) { const recs = extractPhotos(p); if (recs.length) { recs.forEach(r => photos.put(r)); c.update(p); } }
    c.continue();
  };
}
async function migrateLeftoverPhotos() { // re-run safety: anything the upgrade could not convert gets another try
  for (let i = 0; i < state.plants.length; i++) {
    const p = state.plants[i]; if (!hasInlinePhotos(p)) continue;
    const q = JSON.parse(JSON.stringify(p)), recs = extractPhotos(q);
    if (!recs.length) continue;
    try { await DB.putPlantAndPhotos(q, recs); state.plants[i] = q; } catch (e) { /* keep the data URLs */ }
  }
}

/* Lazy photo loading: <img> gets its src only when it scrolls near the screen. Object URLs are cached
 * (Map id -> URL, small LRU) so re-renders don't flash; URLs are revoked on delete and on eviction. */
const photoURLs = new Map();
const PHOTO_CACHE_MAX = 200;
async function photoURL(id) {
  if (photoURLs.has(id)) { const u = photoURLs.get(id); photoURLs.delete(id); photoURLs.set(id, u); return u; }
  const rec = await DB.getPhoto(id);
  if (!rec || !rec.blob) return null;
  if (photoURLs.has(id)) return photoURLs.get(id);
  const u = URL.createObjectURL(rec.blob); photoURLs.set(id, u);
  while (photoURLs.size > PHOTO_CACHE_MAX) { const [k, v] = photoURLs.entries().next().value; photoURLs.delete(k); URL.revokeObjectURL(v); }
  return u;
}
function forgetPhoto(id) { const u = id && photoURLs.get(id); if (u) { URL.revokeObjectURL(u); photoURLs.delete(id); } }
function forgetAllPhotos() { photoURLs.forEach(u => URL.revokeObjectURL(u)); photoURLs.clear(); }
let photoIO = null;
async function loadPhotoInto(img) {
  const id = img.dataset.photoId;
  const u = await photoURL(id).catch(() => null);
  if (u && img.dataset.photoId === id) { img.src = u; img.removeAttribute('data-photo-id'); }
}
function photoImg(id, legacy, props) { // id = photo record id; legacy = data URL fallback
  const img = h('img', { decoding: 'async', ...props });
  if (!id) { if (legacy) img.src = legacy; return img; }
  if (photoURLs.has(id)) { img.src = photoURLs.get(id); return img; }
  img.dataset.photoId = id;
  if (!('IntersectionObserver' in window)) { loadPhotoInto(img); return img; }
  photoIO = photoIO || new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { photoIO.unobserve(e.target); loadPhotoInto(e.target); } }), { rootMargin: '300px' });
  photoIO.observe(img);
  return img;
}
const hasPhoto = p => !!(p.photoId || p.photo);
const thumbOf = p => p.thumbId ? [p.thumbId, null] : p.thumb ? [null, p.thumb] : p.photoId ? [p.photoId, null] : [null, p.photo];

/* ---------------- State ---------------- */
const state = {
  plants: [],
  settings: { winterMode: 'auto', hemisphere: 'north', reminderTime: '09:00', calendarMode: 'daily' },
  meta: { lastBackup: null, firstUse: null, backupNudgeUntil: null, lastIcsExport: null, plantnetConsent: null, noteSeen: null, plantTipSeen: null },
  filter: collectionPrefs(),
  todayReturn: null,
  doctor: null,           // the check-up in progress (docFresh(), set below the check-up code)
  doctorPreset: null,     // symptoms to preselect when a check-up starts from a plant
  focusField: null,       // id to focus after the next render ("Change watering schedule")
  docDir: null,           // slide direction of the next check-up step (fallback when there are no View Transitions)
  animate: null,          // Map plantId -> gauge level before watering (refills the schedule gauge)
  installPrompt: null,
  draft: null,            // add/edit form working copy
  renderedDay: null,      // todayKey() of the last render (re-render on a new day only)
  renderedSky: null, renderedGreeting: null, // greeting() of the last render (re-render when morning turns to afternoon)
  leave: null,            // cleanup for the current view (the scanner stops the camera)
  scanFrom: null          // 'add' when the scanner was opened from Add plant (keeps the draft)
};
const byId = id => state.plants.find(p => p.id === id);
const activePlants = () => state.plants.filter(p => !p.archived); // archived plants (1.17) leave tasks, the ring, the badge, sitter and calendar
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
function hash(s) { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) | 0; return Math.abs(x); }

/* ---------------- Care maths ---------------- */
function isWinterOn(key) { // is winter pace active on this date?
  const s = state.settings;
  if (s.winterMode === 'on') return true;
  if (s.winterMode === 'off') return false;
  const m = parseKey(key).getMonth() + 1;
  return s.hemisphere === 'south' ? (m >= 5 && m <= 8) : (m >= 11 || m <= 2);
}
const winterActive = () => isWinterOn(todayKey());
function growingSeason() { const m = new Date().getMonth() + 1; return state.settings.hemisphere === 'south' ? (m >= 9 || m <= 3) : (m >= 3 && m <= 9); }
const baseInterval = p => Math.max(1, Math.round(Number(p.waterEveryDays) || 7));
// Winter pace follows the day the plant was last watered, so due dates don't jump on Mar 1 / Nov 1.
function intervalOn(p, key) { const n = baseInterval(p); return isWinterOn(key) ? Math.round(n * 1.3) : n; }
function interval(p) { return intervalOn(p, todayKey()); }
function lastOf(p, type) { let best = null; for (const e of p.log) if (e.type === type && (!best || e.date > best)) best = e.date; return best; }
const needsSoilCheck = p => p.waterUnknown && !lastOf(p, 'water');
/* The latest check-up found wet soil, or a cause that comes from it: until she says it's better or waters on a later day, the app
 * asks for a soil check instead of calling the plant late, and "Water all" leaves it out. */
const WET_CAUSES = ['overwater', 'rootrot'];
function wetHold(p) {
  const c = p.checkups?.at(-1); // previews (Add plant) have no check-ups
  if (!c || !(WET_CAUSES.includes(c.topCause) || c.answers.soil === 'wet') || c.outcome === 'better' || (lastOf(p, 'water') || '') > c.date) return false;
  const o = lastObservation(p); // 1.16: a soil check after the check-up that found it dry ends the hold
  return !(o && o.date >= c.date && o.condition === 'dry');
}
/* ---------- Soil checks (1.16) ---------- */
const SOIL = { dry: 'Dry', damp: 'Damp', wet: 'Wet', unsure: 'Not sure' };
const OBS_SOURCES = ['check', 'stillDamp'];
const MAX_OBS = 120; // the oldest goes when a new one is added past this (a soil check is a small note, not a record she keeps)
function lastObservation(p) { const list = p.observations || []; let best = null; for (const o of list) if (!best || o.date >= best.date) best = o; return best; }
const shortDay = k => fmt(k, { weekday: 'short', month: 'short', day: 'numeric' });
const winterWhy = () => state.settings.winterMode === 'on' ? 'turned on in Settings' : state.settings.hemisphere === 'south' ? 'May to August' : 'November to February';
/* "Why today?": the facts the due date is built from, in her words (dueDate, intervalOn, isWinterOn, snooze, wet hold). */
function whyRows(p) {
  const t = todayKey(), rows = [];
  if (needsSoilCheck(p)) rows.push('No watering is logged yet, so there are no days to count. A soil check tells you where to start.');
  else {
    const last = lastOf(p, 'water'), start = last || p.acquiredDate || t, base = baseInterval(p), iv = intervalOn(p, start), ago = diffDays(start, t);
    rows.push(last ? `Last watered ${shortDay(last)} (${ago === 0 ? 'today' : ago === 1 ? 'yesterday' : ago + ' days ago'}).`
      : `No watering logged since you added it on ${shortDay(start)}.`);
    rows.push(iv !== base ? `Your schedule is every ${plural(base, 'day')}, and ${iv} at winter pace (${winterWhy()}).` : `Your schedule is every ${plural(base, 'day')}.`);
    const next = nextWater(p);
    rows.push(next < t ? `So the next soil check was due ${shortDay(next)}.` : next === t ? 'So the next soil check is due today.' : `So the next soil check is ${shortDay(next)}.`);
  }
  if (p.snoozeUntil && p.snoozeUntil >= t && p.snoozeUntil > nextWater(p)) rows.push(`You chose to wait until ${shortDay(p.snoozeUntil)}.`);
  if (wetHold(p)) rows.push(`The check-up on ${shortDay(p.checkups.at(-1).date)} found it too wet, so it asks for a soil check instead of calling it late.`);
  const o = lastObservation(p);
  if (o) rows.push(`Last soil check: ${SOIL[o.condition].toLowerCase()} on ${shortDay(o.date)}.`);
  return rows;
}
/* Damp when due (1.16): 3+ watering cycles in the last 120 days where she found the soil damp or wet on or after the
 * due day suggest 2 more days. Only a suggestion: nothing changes until she taps Update (and that has Undo). */
const DAMP_WINDOW = 120;
function dampSuggestion(p) {
  const t = todayKey();
  if (p.suggestDismissedUntil && p.suggestDismissedUntil > t) return null;
  const waters = [...new Set(p.log.filter(e => e.type === 'water').map(e => e.date))].sort();
  const from = addDays(t, -DAMP_WINDOW), cycles = new Map();
  for (const o of p.observations || []) {
    if (o.date < from || o.date > t || (o.condition !== 'damp' && o.condition !== 'wet')) continue;
    const before = waters.filter(d => d < o.date).at(-1);
    if (!before || diffDays(before, o.date) < intervalOn(p, before)) continue; // checked early: says nothing about the schedule
    if (!cycles.has(before) || o.date < cycles.get(before)) cycles.set(before, o.date); // one per watering cycle
  }
  if (cycles.size < 3) return null;
  const base = baseInterval(p), days = Math.min(90, base + 2);
  return { days, count: cycles.size, dates: [...cycles.values()].sort() };
}
const checkSoilFirst = p => needsSoilCheck(p) || wetHold(p);
function nextWater(p) {
  if (needsSoilCheck(p)) return todayKey();
  const base = lastOf(p, 'water') || p.acquiredDate || todayKey();
  return addDays(base, intervalOn(p, base));
}
/* "Still damp" snooze pushes the due date to snoozeUntil; watering clears it. */
function dueDate(p) { const n = nextWater(p); return p.snoozeUntil && p.snoozeUntil > n ? p.snoozeUntil : n; }
const isSnoozed = p => !!p.snoozeUntil && p.snoozeUntil > todayKey() && dueDate(p) === p.snoozeUntil;
function daysUntil(p) { return diffDays(todayKey(), dueDate(p)); }
function seasonStart() { // first day of the current growing season (Mar 1 north, Sep 1 south)
  const now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
  return state.settings.hemisphere === 'south' ? toKey(new Date(m >= 9 ? y : y - 1, 8, 1)) : toKey(new Date(y, 2, 1));
}
function nextFeed(p) {
  if (!p.feedEveryDays) return null;
  const n = addDays(lastOf(p, 'feed') || p.acquiredDate || todayKey(), p.feedEveryDays);
  const s = seasonStart(); // don't count lateness from before this season started
  const due = growingSeason() && n < s ? s : n;
  return p.feedSnoozeUntil > due ? p.feedSnoozeUntil : due;
}
function feedDays(p) { const n = nextFeed(p); return n ? diffDays(todayKey(), n) : null; }
/* The blue bar on the pot: the share of the watering interval still to go (1 right after watering, 0 when the
 * next soil check is due). It is a schedule, not a measurement: nothing here knows how wet the soil is. */
function gaugeText(p) {
  const last = lastOf(p, 'water'); if (!last) return 'Last watering unknown.';
  const total = intervalOn(p, last), left = Math.max(0, total - diffDays(last, todayKey()));
  return left ? `Pot gauge: ${left} of ${plural(total, 'day')} left until the next soil check.` : 'Pot gauge: the next soil check is due.';
}
function scheduleLeft(p) {
  const last = lastOf(p, 'water'); if (!last) return 0;
  return Math.max(0, Math.min(1, 1 - diffDays(last, todayKey()) / intervalOn(p, last)));
}
/* Smart schedule: suggest a new base interval from the real watering rhythm, or null. */
function scheduleSuggestion(p) {
  const t = todayKey();
  if (p.suggestDismissedUntil && p.suggestDismissedUntil > t) return null;
  const dates = [...new Set(p.log.filter(e => e.type === 'water').map(e => e.date))].sort();
  if (dates.length < 4) return null;
  const base = Math.max(1, Math.round(Number(p.waterEveryDays) || 7));
  const gaps = [];
  for (let i = 1; i < dates.length; i++) {
    const g = diffDays(dates[i - 1], dates[i]), w = isWinterOn(dates[i - 1]);
    if (g > 3 * (w ? Math.round(base * 1.3) : base)) continue; // they were away
    gaps.push(w ? g / 1.3 : g);                                  // compare against the base (non-winter) interval
  }
  if (gaps.length < 3) return null;
  const recent = gaps.slice(-3), dir = Math.sign(recent[0] - base);
  if (!recent.every(g => Math.abs(g - base) >= 2 && Math.sign(g - base) === dir)) return null;
  const s = gaps.slice(-8).sort((a, b) => a - b), mid = s.length >> 1;
  const sug = Math.max(1, Math.min(90, Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2)));
  return Math.abs(sug - base) >= 2 ? sug : null;
}
function dueText(d, p) {
  if (p && isSnoozed(p)) return `Checking again ${fmt(p.snoozeUntil, { weekday: 'short' })}`;
  if (p && (needsSoilCheck(p) || (d <= 0 && wetHold(p)))) return 'Check soil';
  if (d < -1) return `${-d} days late`;
  if (d === -1) return '1 day late';
  if (d === 0) return 'Water today';
  if (d === 1) return 'Water tomorrow';
  return `Water in ${d} days`;
}
const dueCount = () => dailyCare(activePlants().map(p => ({ p, d: daysUntil(p) })), todayKey(), false).pending.length;
const SPECIES_FIRST = 12; // the most common kinds lead the Add plant list (library order)
const SPECIES_EAGER = 8;  // rows whose pots are drawn at once; the rest wait until they near the box (1.25.1)
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/* 1.29.0: text as the search boxes compare it. An iPhone types a curly apostrophe (bird’s nest) where the guide has a
 * straight one, and people leave apostrophes, hyphens and accents out: none of that may hide a plant. */
const foldText = s => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’'`´"“”]/g, '')
  .replace(/×/g, 'x').replace(/[.,;:!?]+(?= |$)/g, '').replace(/[-‐‑–—_/]+/g, ' ').replace(/\s+/g, ' ').trim();
const speciesTexts = new Map(); // species key -> its names, folded once (1,000 kinds on every keystroke)
function speciesText(sp) {
  let t = speciesTexts.get(sp.key);
  if (!t) {
    t = { name: foldText(sp.name), bot: foldText(sp.botanical), aliases: (sp.aliases || []).map(foldText), syn: (sp.botanicalSynonyms || []).map(foldText) };
    t.all = [t.name, t.bot, ...t.aliases, ...t.syn];
    speciesTexts.set(sp.key, t);
  }
  return t;
}
function rooms() { return [...new Set(state.plants.map(p => p.room.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)); }

/* ---------------- Pot drawing (numbers + constants only) ---------------- */
const SHAPES = {
  fan: { a: [-52, -26, 0, 26, 52], l: [30, 38, 44, 38, 30], w: 10 },
  tall: { a: [-16, -7, 1, 9, 17], l: [40, 52, 58, 50, 42], w: 5.5 },
  round: { a: [-58, -30, -2, 28, 56], l: [24, 30, 34, 30, 24], w: 10, round: true },
  spiky: { a: [-66, -44, -22, 0, 22, 44, 66], l: [26, 34, 40, 44, 40, 34, 26], w: 3.6 },
  trail: { a: [-34, 0, 34], l: [26, 32, 26], w: 9, trail: true }
};
const POT_STYLES = { classic: 'Classic', bowl: 'Low bowl', cylinder: 'Cylinder' };
const PLANT_STAGES = { small: 'Small', medium: 'Medium', mature: 'Mature' };
let potSeq = 0;
function potMarkup(p, { badge = false, animateFrom = null } = {}) {
  const sp = CARE_BY_KEY[p.speciesKey];
  const shapeKey = sp ? sp.shape : ['fan', 'round', 'tall', 'spiky', 'trail'][hash(p.id) % 5];
  const S = SHAPES[shapeKey];
  // 1.23: each kind has its own drawing (plant-art.js); a kind matched only by family borrows a typical member's
  const artKey = !sp ? null : plantArt.has(sp.key) ? sp.key : plantArt.forGroup(sp.group);
  const size = p.plantStage === 'small' ? .77 : p.plantStage === 'mature' ? 1.16 : 1;
  const variation = p.id ? (hash(p.id) % 11 - 5) : 0;
  const profile = p.potStyle === 'bowl'
    ? ['M18 77h64l-8 29q-3 10-12 11H38q-9-1-12-11Z', 15, 70]
    : p.potStyle === 'cylinder'
      ? ['M23 77h54v38q0 5-5 5H28q-5 0-5-5Z', 21, 58]
      : ['M24 77h52l-6 40a3 3 0 0 1-3 2.6H33a3 3 0 0 1-3-2.6Z', 19, 62];
  const d = daysUntil(p), overdue = d < 0 && !checkSoilFirst(p); // a plant held for a soil check doesn't droop like a thirsty one (1.15.14)
  const level = scheduleLeft(p);
  const start = animateFrom != null ? animateFrom : level;
  const leafA = overdue ? '#9aa37a' : '#3f9a5c', leafB = overdue ? '#848d66' : '#2c7a47', stem = overdue ? '#7d8660' : '#2c7a47';
  const pc = POT_COLORS[p.potColor] || POT_COLORS.terracotta;
  const potC = overdue ? pc[2] : pc[0], rimC = overdue ? pc[3] : pc[1];
  const id = 'c' + (++potSeq);
  let leaves = '', trail = '';
  const art = artKey ? plantArt(artKey, { muted: overdue, tilt: Math.round(variation * .6) }) : null;
  if (art) { leaves = art.back; trail = art.front; }
  else {
    S.a.forEach((ang, i) => {
      const a = overdue ? Math.max(-112, Math.min(112, ang * 1.9 + (ang === 0 ? 14 : 0))) : ang;
      const len = S.l[i] * (overdue ? 0.88 : 1), col = i % 2 ? leafB : leafA;
      leaves += S.round
        ? `<g transform="rotate(${a} 50 68)"><line x1="50" y1="68" x2="50" y2="${68 - len + S.w}" stroke="${stem}" stroke-width="2"/><ellipse cx="50" cy="${68 - len}" rx="${S.w}" ry="${S.w * 1.2}" fill="${col}"/></g>`
        : `<g transform="rotate(${a} 50 68)"><ellipse cx="50" cy="${68 - len / 2}" rx="${S.w}" ry="${len / 2}" fill="${col}"/><line x1="50" y1="66" x2="50" y2="${70 - len + 4}" stroke="#ffffff" stroke-opacity=".22" stroke-width="1"/></g>`;
    });
    if (S.trail) {
      const dy = overdue ? 6 : 0;
      trail = `<path d="M30 70 C20 78 14 ${92 + dy} 16 ${110 + dy}" stroke="${stem}" stroke-width="2.2" fill="none"/><path d="M70 70 C80 78 86 ${92 + dy} 84 ${110 + dy}" stroke="${stem}" stroke-width="2.2" fill="none"/>` +
        [[21, 82], [16, 96], [17, 108]].map(([x, y]) => `<ellipse cx="${x}" cy="${y + dy}" rx="4.5" ry="3.4" fill="${leafA}"/><ellipse cx="${100 - x}" cy="${y + dy}" rx="4.5" ry="3.4" fill="${leafB}"/>`).join('');
    }
  }
  const recovering = p.checkups?.some(c => c.followUp && !c.outcome);
  const badgeSvg = badge ? `<g class="due-badge"><circle cx="82" cy="52" r="13" fill="#2f80ed" stroke="#ffffff" stroke-width="2.5"/><path d="M82 44.5c0 0-6 6.8-6 10.6a6 6 0 0 0 12 0c0-3.8-6-10.6-6-10.6Z" fill="#ffffff"/></g>`
    : recovering ? '<g class="pot-recovery"><circle cx="82" cy="52" r="10" fill="#906121" stroke="white" stroke-width="2"/><path d="M78 52h8m-4-4v8" stroke="white" stroke-width="2"/></g>' : '';
  return `<svg viewBox="0 0 100 122" class="pot${overdue ? ' is-overdue' : ''}" aria-hidden="true" focusable="false">
    <defs><clipPath id="${id}"><rect x="44" y="83" width="12" height="28" rx="6"/></clipPath></defs>
    <g class="pot-leaves"><g transform="translate(50 68) scale(${size}) translate(-50 -68)">${leaves}</g></g>
    <path d="${profile[0]}" fill="${potC}"/>
    <rect x="${profile[1]}" y="66" width="${profile[2]}" height="13" rx="3.5" fill="${rimC}"/>
    <rect x="${profile[1]}" y="66" width="${profile[2]}" height="3" rx="1.5" fill="#ffffff" fill-opacity=".18"/>
    ${needsSoilCheck(p) ? '<text x="50" y="103" fill="white" text-anchor="middle" font-size="17">?</text>' : `<rect x="44" y="83" width="12" height="28" rx="6" fill="#3b1d10" fill-opacity=".35"/>
    <g clip-path="url(#${id})"><rect class="gauge-fill" x="44" y="83" width="12" height="28" fill="#5ea3ff" style="transform:scaleY(${start.toFixed(3)})"${animateFrom != null ? ` data-anim-to="${level.toFixed(3)}"` : ''}/></g>
    <rect x="44" y="83" width="12" height="28" rx="6" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.5"/>`}
    ${trail}${badgeSvg}</svg>`;
}
function potEl(p, opts = {}) {
  const anim = state.animate && state.animate.has(p.id) ? state.animate.get(p.id) : null;
  return trustedSVG(potMarkup(p, { ...opts, animateFrom: anim }), 'potwrap');
}
function thumbEl(p, cls = 'thumb', draw = potEl) {
  if (hasPhoto(p)) { const [id, legacy] = thumbOf(p); return photoImg(id, legacy, { class: cls, alt: '' }); }
  const w = h('span', { class: cls + ' thumb-pot' }); w.append(draw(p)); return w;
}
function runGaugeAnimations() {
  state.animate = null;
  const els = document.querySelectorAll('[data-anim-to]');
  if (!els.length) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    let n = 0; const many = els.length > 2; // 1.21: Water all runs along the sill, pot by pot
    els.forEach(el => {
      if (many && el.closest('.shelf-pot')) el.style.transitionDelay = Math.min(n++ * MOTION.step, 540) + 'ms';
      el.style.transform = `scaleY(${el.dataset.animTo})`; el.removeAttribute('data-anim-to');
    });
  }));
}

/* ---------------- Persistence helpers ---------------- */
async function savePlant(p, merge) {
  if (merge) return DB.putPlantAndPhotos(p, [], [], merge);
  await DB.putPlant(p);
}
/* Writes can fail (phone storage full, iOS dropping the database connection). Callers roll back what they
 * changed in memory and tell her, so the screen never shows something that wasn't saved. */
function saveFailed(e) {
  if (['NotFoundError', 'InvalidStateError'].includes(e.name)) {
    const message = e.name === 'NotFoundError' ? 'This plant was deleted in another window.' : 'This plant changed in another window. Reopen it before trying again.';
    reloadFromDB().then(() => toast(message));
    return;
  }
  console.warn('Windowsill: save failed', e); toast('Couldn’t save. Your phone may be out of space. Free some up, then try again.'); }
const inFlight = new Set(); // "plantId:action" while its write is running: a double tap does nothing
/* Two open copies (browser tab + installed app on Android/desktop) share the database: after a write, the
 * others reload their plants so they never save an old copy over a newer one. */
const sync = { ch: null, pending: false };
try { sync.ch = new BroadcastChannel('windowsill'); sync.ch.onmessage = () => reloadFromDB(); } catch (e) { /* not supported */ }
function announce() { try { if (sync.ch) sync.ch.postMessage('changed'); } catch (e) { /* closed */ } }
async function reloadFromDB(keepMessage = false) {
  if (isBusy() || state.importing) { sync.pending = true; return; }
  sync.pending = false;
  const seq = DB.seq;
  try {
    const rows = await DB.allPlants(), s = await DB.getMeta('settings'), meta = {};
    for (const k of Object.keys(state.meta)) meta[k] = (await DB.getMeta(k)) ?? null;
    // A save of this window started while we read: these rows may be older than what is on screen (1.15.14).
    if (DB.pending || DB.seq !== seq) { sync.pending = true; if (!DB.pending) setTimeout(reloadFromDB, 0); return; }
    state.plants = rows.map(normalizePlant);
    if (s) Object.assign(state.settings, s);
    Object.assign(state.meta, meta);
  } catch (e) { return; }
  if (!keepMessage) hideToast();
  render(false); updateBadge(); // an Undo from before would act on an old copy
}
/* ---------- Personal touches ----------
 * 1.27: they live in config.js (`WINDOWSILL_PERSONAL`), so the same app can be published for anyone. The app made for Bri keeps
 * her name, birthday and note there. With nothing set (the edition for anyone, anyone/build.py) there is no name in
 * the greeting, no birthday and no note; everything else is the same app. */
const PERSONAL = (typeof WINDOWSILL_PERSONAL === 'object' && WINDOWSILL_PERSONAL) || {};
const OWNER = typeof PERSONAL.name === 'string' ? PERSONAL.name : '';
const BIRTHDAY = PERSONAL.birthday && PERSONAL.birthday.month && PERSONAL.birthday.day ? PERSONAL.birthday : null;
const PERSONAL_NOTE = PERSONAL.note && PERSONAL.note.text ? PERSONAL.note : { text: '', from: '' };      // a note shown once on Today, then kept in Settings; empty text = off
const NOTE_TITLE = OWNER ? `A note for you, ${OWNER}` : 'A note for you';
const isBirthday = (d = new Date()) => !!BIRTHDAY && d.getMonth() + 1 === BIRTHDAY.month && d.getDate() === BIRTHDAY.day;
function greeting(d = new Date()) { // shown instead of "Today" at the top of the Today screen
  if (isBirthday(d)) return OWNER ? `Happy birthday, ${OWNER}!` : 'Happy birthday!';
  const hr = d.getHours(), g = hr >= 5 && hr < 12 ? 'Good morning' : hr >= 12 && hr < 17 ? 'Good afternoon' : 'Good evening';
  if (hr < 5) return OWNER ? `Up late, ${OWNER}?` : 'Up late?'; // 1.29: "Good evening" at 2 AM read oddly
  return OWNER ? `${g}, ${OWNER}!` : `${g}!`;
}
const isLeap = y => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
function annivDay(acq, y) { const [, m, d] = acq.split('-').map(Number); return m === 2 && d === 29 && !isLeap(y) ? [2, 28] : [m, d]; } // Feb 29 plants: Feb 28 in other years
function yearsTogether(p, t = todayKey()) { // whole years since the plant arrived (0 if under a year)
  if (p.sample || !isKey(p.acquiredDate) || p.acquiredDate >= t) return 0;
  const [y, m, d] = t.split('-').map(Number), py = Number(p.acquiredDate.slice(0, 4)), [am, ad] = annivDay(p.acquiredDate, y);
  return y - py - ((m < am || (m === am && d < ad)) ? 1 : 0);
}
function isAnniversary(p, t = todayKey()) {
  if (p.sample || !isKey(p.acquiredDate) || p.acquiredDate >= t) return false;
  const [y, m, d] = t.split('-').map(Number), [am, ad] = annivDay(p.acquiredDate, y);
  return m === am && d === ad;
}
const DAY_LINES = [
  'Sunday: a good day to check the soil.',
  'New week. A quick look at the leaves goes a long way.',
  'Tip: give your plants a quarter turn so they grow evenly.',
  'Midweek: wipe a dusty leaf or two so it can soak up light.',
  'Not sure? Push a finger into the soil before you water.',
  'Friday: water now if anything will get thirsty over the weekend.',
  'Saturday: a nice day for a growth photo.'
];
function dailyLine(t = todayKey()) { // the gentle line under the greeting
  if (isBirthday()) return 'Have a lovely day. The plants say hi.';
  const ann = activePlants().filter(p => isAnniversary(p, t));
  if (ann.length === 1) return `${ann[0].name} has been with you for ${plural(yearsTogether(ann[0], t), 'year')} today.`;
  if (ann.length > 1) return `${ann.length} of your plants have their anniversary today.`;
  const wd = parseKey(t).getDay();
  if (winterActive() && (wd === 1 || wd === 4)) return 'Short days: plants drink less, so check the soil first.';
  return DAY_LINES[wd];
}
function birthdayLeaves() { // a few leaves drift across the windowsill on her birthday (after the intro)
  if (!isBirthday() || state.bdayShown || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  state.bdayShown = true;
  const start = document.getElementById('intro') ? 4200 : 300;
  const cols = ['#7cc48f', '#f2c14e', '#e98a5a', '#5ea3ff', '#ffffff'];
  return h('div', { class: 'bday-leaves', 'aria-hidden': 'true' }, Array.from({ length: 12 }, (_, i) => {
    const el = h('span', { class: 'bday-leaf' });
    el.style.cssText = `left:${(i * 37 + 7) % 96}%;--c:${cols[i % cols.length]};--dx:${(i % 2 ? 1 : -1) * (14 + (i * 7) % 26)}px;--r:${(i * 53) % 300 - 150}deg;animation-delay:${start + i * 230}ms;animation-duration:${3600 + (i * 170) % 1400}ms`;
    return el;
  }));
}
function noteCard() {
  if (!PERSONAL_NOTE.text || state.meta.noteSeen) return null;
  return h('aside', { class: 'note-card', 'aria-labelledby': 'note-h' },
    h('h2', { id: 'note-h', class: 'note-h' }, icon('heart'), NOTE_TITLE),
    h('p', { class: 'note-text', text: PERSONAL_NOTE.text }),
    PERSONAL_NOTE.from ? h('p', { class: 'note-from', text: `– ${PERSONAL_NOTE.from}` }) : null,
    h('button', { type: 'button', class: 'btn secondary small', onclick: async () => { state.meta.noteSeen = true; await DB.setMeta('noteSeen', true); render(false); toast('You can read it again in Settings'); } }, 'Thank you'));
}
async function saveSettings() { await DB.setMeta('settings', state.settings); }
function updateBadge() {
  try {
    if (!('setAppBadge' in navigator)) return;
    const n = dueCount();
    if (n) navigator.setAppBadge(n).catch(() => {});
    else navigator.clearAppBadge().catch(() => {});
  } catch (e) { /* not supported */ }
}

/* ---------------- Toast + dialog ---------------- */
let toastTimer = null;
function toast(msg, action) {
  const t = $('#toast');
  clearTimeout(toastTimer);
  const kids = [h('span', { class: 'toast-msg', text: msg })]; // never pass null to replaceChildren (it renders "null")
  if (action) kids.push(h('button', { class: 'toast-btn', type: 'button', onclick: () => { hideToast(); action.fn(); } }, action.label));
  t.replaceChildren(...kids);
  t.hidden = false;
  // 1.25.1: on Home the toast used to sit on top of the care ring, so she never saw it advance. It now stops short
  // of the ring whenever the two would overlap.
  fitToast();
  toastTimer = setTimeout(hideToast, action ? 8000 : 3200); // 1.22: Undo stays 8 seconds (5 was short for a slower reader)
}
function fitToast() {
  const t = $('#toast'), region = t.parentElement, ring = document.querySelector('.care-ring');
  region.style.paddingRight = '';
  if (t.hidden || !ring) return;
  const a = t.getBoundingClientRect(), r = ring.getBoundingClientRect();
  let left = 0; for (let el = ring; el; el = el.offsetParent) left += el.offsetLeft; // where it sits, not where a slide-in has it right now
  const gap = document.documentElement.clientWidth - left + 8;
  if (r.width && r.bottom > a.top && r.top < a.bottom && left < a.right && a.width - gap >= 200) region.style.paddingRight = gap + 'px';
}
function hideToast() { clearTimeout(toastTimer); const t = $('#toast'); t.hidden = true; t.replaceChildren(); if (upd.ready && !upd.offered) setTimeout(drawUpdateBanner, 0); }

/* opts: { title, body, confirmLabel, danger, typeToConfirm, textarea:{label,value},
 *         content:[nodes], collect:() => value | {error, el} } -> Promise<true|false|string|value|null> */
let askClosing = 0;
function ask(opts) {
  return new Promise(resolve => {
    const d = $('#dialog');
    let done = false, field = null;
    const cancelValue = opts.textarea || opts.collect || opts.choices ? null : false;
    const err = h('p', { class: 'field-error', id: 'dlg-err', hidden: true });
    const finish = v => { if (done) return; done = true; if (d.open) { askClosing++; d.close(); } resolve(v); setTimeout(drawUpdateBanner, 0); };
    if (opts.typeToConfirm) field = h('input', { id: 'dlg-input', class: 'input', autocomplete: 'off', autocapitalize: 'characters', 'aria-describedby': 'dlg-err' });
    if (opts.textarea) field = h('textarea', { id: 'dlg-input', class: 'input', rows: 4, maxlength: 500, value: opts.textarea.value || '' });
    const form = h('form', { method: 'dialog', class: 'dialog-form', onsubmit: e => {
      e.preventDefault();
      if (opts.typeToConfirm && field.value.trim().toUpperCase() !== opts.typeToConfirm) {
        err.textContent = `Type ${opts.typeToConfirm} to confirm.`; err.hidden = false; field.setAttribute('aria-invalid', 'true'); field.focus(); return;
      }
      if (opts.textarea) { const v = field.value.trim(); if (!v) { err.textContent = 'Write something first, or tap Cancel.'; err.hidden = false; field.focus(); return; } finish(v); return; }
      if (opts.collect) {
        const v = opts.collect();
        if (v && typeof v === 'object' && 'error' in v) { err.textContent = v.error; err.hidden = false; if (v.el) { v.el.setAttribute('aria-invalid', 'true'); v.el.focus(); } return; }
        finish(v); return;
      }
      finish(true);
    } },
      h('h2', { id: 'dialog-title', class: 'dialog-title', text: opts.title }),
      opts.body ? (Array.isArray(opts.body) ? opts.body.map(b => h('p', { class: 'dialog-body', text: b })) : h('p', { class: 'dialog-body', text: opts.body })) : null,
      opts.content || null,
      // 1.22: a question whose answers are the buttons. A tap answers it (no Save); Cancel is the only other button.
      opts.choices ? h('div', { class: 'choice-list' }, opts.choices.map(c => h('button', { type: 'button', class: 'choice-btn', 'data-value': String(c.value), onclick: () => finish(c.value) },
        h('strong', { text: c.label }), c.sub ? h('small', { text: c.sub }) : null))) : null,
      field ? h('label', { class: 'label', for: 'dlg-input', text: opts.typeToConfirm ? `Type ${opts.typeToConfirm} to confirm` : opts.textarea.label }) : null,
      field, err,
      h('div', { class: 'dialog-actions' },
        opts.alert ? null : h('button', { type: 'button', class: 'btn ghost', onclick: () => finish(cancelValue) }, opts.cancelLabel || 'Cancel'),
        opts.choices ? null : h('button', { type: 'submit', class: 'btn ' + (opts.danger ? 'danger' : 'primary') }, opts.confirmLabel || 'OK')));
    d.replaceChildren(form);
    // Our own close() fires `close` a moment later: by then the next question may be open (Check soil asks two), so skip it.
    d.onclose = () => { if (askClosing) { askClosing--; return; } finish(cancelValue); };
    d.oncancel = () => finish(cancelValue);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    drawUpdateBanner();
    (field || form.querySelector('input:checked, input, select, .choice-btn') || form.querySelector('.btn.ghost, .btn.primary')).focus();
  });
}

/* ---------------- Actions ---------------- */
async function logAction(p, type, text, date) {
  const key = p.id + ':' + type;
  if (inFlight.has(key) || (type === 'water' && inFlight.has('water-all'))) return;
  inFlight.add(key);
  try {
    const field = type === 'feed' ? 'feedSnoozeUntil' : 'snoozeUntil';
    const before = scheduleLeft(p), prevSnooze = p[field], prevLast = lastOf(p, type);
    const entry = { type, date: date || todayKey() };
    if (text) entry.text = text;
    p.log.push(entry);
    if ((type === 'water' || type === 'feed') && (!prevLast || entry.date >= prevLast)) p[field] = null; // an older, backdated watering keeps "Still damp"
    try { await savePlant(p); }
    catch (e) { const i = p.log.indexOf(entry); if (i >= 0) p.log.splice(i, 1); p[field] = prevSnooze; render(false); saveFailed(e); return; }
    if (type === 'water') state.animate = new Map([[p.id, before]]);
    if (type === 'water' || type === 'feed') state.careDone = new Set([careKey(p, type)]);
    render(false, new Set([p]));
    updateBadge();
    if (entry.date === todayKey() && (type === 'water' || type === 'feed')) careFeedback();
    const when = entry.date === todayKey() ? '' : ` on ${fmt(entry.date)}`;
    const msg = type === 'note' ? `Note added to ${p.name}${when}` : `${LOG_LABEL[type]} ${p.name}${when}`;
    const undo = async () => {
      const i = p.log.indexOf(entry); if (i < 0) return;
      const nowSnooze = p[field];
      const full = scheduleLeft(p);
      p.log.splice(i, 1); if (type === 'water' || type === 'feed') p[field] = prevSnooze;
      try { await savePlant(p); } catch (e) { p.log.push(entry); p[field] = nowSnooze; render(false); saveFailed(e); return; }
      if (type === 'water') state.animate = new Map([[p.id, full]]); // 1.21: Undo plays it backwards, the gauge drains to where it was
      render(false, new Set([p])); updateBadge(); toast('Undone');
    };
    toast(msg, { label: 'Undo', fn: undo });
    return undo;
  } finally { inFlight.delete(key); }
}
async function waterAll(plants) {
  if (inFlight.has('water-all') || plants.some(p => inFlight.has(p.id + ':water'))) return;
  inFlight.add('water-all');
  const button = document.querySelector('.today .water-all');
  if (button) {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'Saving…';
  }
  try {
    const t = todayKey(), anim = new Map(), undo = [];
    for (const p of plants) {
      anim.set(p.id, scheduleLeft(p));
      const entry = { type: 'water', date: t };
      undo.push({ p, entry, snooze: p.snoozeUntil });
      p.log.push(entry); p.snoozeUntil = null;
    }
    const revert = () => { for (const u of undo) { const i = u.p.log.indexOf(u.entry); if (i >= 0) u.p.log.splice(i, 1); u.p.snoozeUntil = u.snooze; } };
    try { await DB.putPlants(plants); } catch (e) { revert(); render(false); saveFailed(e); return; } // one transaction: all or none
    state.animate = anim; state.careDone = new Set(plants.map(p => careKey(p, 'water'))); render(false, new Set(plants)); updateBadge(); careFeedback();
    toast(`Watered ${plural(plants.length, 'plant')}`, { label: 'Undo', fn: async () => {
      const full = new Map(plants.map(p => [p.id, scheduleLeft(p)]));
      revert();
      try { await DB.putPlants(plants); } catch (e) { for (const u of undo) { u.p.log.push(u.entry); u.p.snoozeUntil = null; } render(false); saveFailed(e); return; }
      state.animate = full; render(false, new Set(plants)); updateBadge(); toast('Undone');
    } });
  } finally {
    inFlight.delete('water-all');
    if (button?.isConnected) {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.textContent = 'Water all (' + plants.length + ')';
    }
  }
}
async function snooze(p, type = 'water', c) {
  const group = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Check again in' },
    (c ? CARE_DELAYS.postponeCheck : type === 'feed' ? CARE_DELAYS.feed : CARE_DELAYS.stillDamp).map(n => h('label', { class: 'seg-opt' }, h('input', { type: 'radio', name: 'snooze', value: n, checked: n === 2 }), h('span', { text: n === 1 ? '1 day' : `${n} days` }))));
  const n = await ask({ title: c ? 'Postpone check-up?' : type === 'feed' ? 'Postpone feeding?' : 'Still damp?', body: type !== 'water' ? 'When should we remind you?' : 'Good call to wait. When should Windowsill check again?', content: [group],
    collect: () => Number(group.querySelector('input:checked').value), confirmLabel: 'Check again later' });
  if (!n) return;
  const target = c || p, field = c ? 'followUp' : type === 'feed' ? 'feedSnoozeUntil' : 'snoozeUntil';
  const until = addDays(todayKey(), n);
  // "Still damp" is a soil check too (1.16): it is remembered with the pause, and one Undo takes back both.
  if (!c && type === 'water') return recordSoil(p, 'damp', until, 'stillDamp');
  const prev = target[field];
  target[field] = until;
  try { await savePlant(p); } catch (e) { target[field] = prev; render(false); saveFailed(e); return; }
  render(false); updateBadge();
  toast(`Checking ${p.name} again ${fmt(until, { weekday: 'long' })}`, { label: 'Undo', fn: async () => {
    const cur = target[field]; target[field] = prev;
    try { await savePlant(p); } catch (e) { target[field] = cur; saveFailed(e); return; }
    render(false); updateBadge(); toast('Undone');
  } });
}
/* Check soil (1.16): she says what the soil feels like. Dry never logs a watering (only the Water button does);
 * damp or wet pauses watering for 1-3 days like "Still damp". Every answer is kept in p.observations. */
async function checkSoil(p) {
  // 1.22: one question, and the answer is the button (each says what happens next). Damp waits 2 days and wet 3;
  // "Still damp" still lets her choose the days.
  const wait = { damp: CARE_DELAYS.stillDamp.includes(2) ? 2 : CARE_DELAYS.stillDamp[0], wet: Math.max(...CARE_DELAYS.stillDamp) };
  const condition = await ask({ title: `How does ${p.name}’s soil feel?`, body: 'Push a finger about an inch into the soil.',
    choices: [{ value: 'dry', label: SOIL.dry, sub: 'Time to water' },
      { value: 'damp', label: SOIL.damp, sub: `Check again in ${plural(wait.damp, 'day')}` },
      { value: 'wet', label: SOIL.wet, sub: `Check again in ${plural(wait.wet, 'day')}` },
      { value: 'unsure', label: SOIL.unsure, sub: 'Leave it for now' }] });
  if (!condition) return;
  // Last watering unknown (1.18.6): she can say roughly when, so the gauge gets a real start date and the ? goes away.
  // Asked second, and not after "Dry" (she is about to water, which ends the "?" by itself).
  let watered = null;
  if (needsSoilCheck(p) && condition !== 'dry') {
    const ago = await ask({ title: 'Do you remember when you last watered it?', body: 'A rough answer is fine. It tells Windowsill where to start counting.',
      choices: [{ value: 0, label: 'Today' }, { value: 1, label: 'Yesterday' }, { value: 3, label: 'About 3 days ago' }, { value: 7, label: 'About a week ago' }],
      cancelLabel: 'Not sure' });
    if (ago != null && ago >= 0) watered = addDays(todayKey(), -ago);
  }
  const undoWater = watered ? await logAction(p, 'water', null, watered) : null;   // a real (backdated) watering: the gauge starts from it
  // 1.20.1: both answers = one Undo (the soil toast used to replace the watering's Undo).
  const days = wait[condition] || 0;
  recordSoil(p, condition, days ? addDays(todayKey(), days) : null, 'check', undoWater);
}
async function recordSoil(p, condition, until, source, alsoUndo) {
  const key = p.id + ':soil';
  if (inFlight.has(key)) return;
  inFlight.add(key);
  try {
    const t = todayKey(), prevObs = p.observations, prevSnooze = p.snoozeUntil;
    const o = { id: uid(), date: t, condition, source, ...(until ? { recheckUntil: until } : {}) };
    p.observations = [...(p.observations || []), o].slice(-MAX_OBS);
    if (until) p.snoozeUntil = until;
    else if (condition === 'dry' && p.snoozeUntil > t) p.snoozeUntil = null; // dry now: no reason to keep waiting
    try { await savePlant(p); } catch (e) { p.observations = prevObs; p.snoozeUntil = prevSnooze; render(false); saveFailed(e); return; }
    render(false); updateBadge();
    // 1.22.1: the toast names the day the app will really ask again (a watering she just dated can push it past the pause)
    const next = dueDate(p), away = diffDays(t, next);
    const msg = (until || alsoUndo) && away > 0 ? `Checking ${p.name} again ${away < 7 ? fmt(next, { weekday: 'long' }) : 'in ' + plural(away, 'day')}`
      : condition === 'dry' ? `Dry soil noted. ${p.name} is ready for water.` : `Soil check saved for ${p.name}`;
    toast(msg, { label: 'Undo', fn: async () => {
      const curObs = p.observations, curSnooze = p.snoozeUntil;
      p.observations = (p.observations || []).filter(x => x.id !== o.id); p.snoozeUntil = prevSnooze;
      try { await savePlant(p); } catch (e) { p.observations = curObs; p.snoozeUntil = curSnooze; saveFailed(e); return; }
      if (alsoUndo) { await alsoUndo(); return; } // the watering saved with it: its undo renders and says "Undone"
      render(false); updateBadge(); toast('Undone');
    } });
  } finally { inFlight.delete(key); }
}
async function backdate(p) {
  const t = todayKey();
  const typeS = h('select', { id: 'bd-type', class: 'input' }, ['water', 'feed', 'mist', 'repot'].map(x => h('option', { value: x }, LOG_LABEL[x])));
  const dateI = h('input', { id: 'bd-date', class: 'input', type: 'date', max: t, value: addDays(t, -1) });
  const res = await ask({ title: `Log care for ${p.name}`, body: 'For when you forgot to tap the button on the day.',
    content: [h('label', { class: 'label', for: 'bd-type', text: 'What did you do?' }), typeS, h('label', { class: 'label', for: 'bd-date', text: 'When?' }), dateI],
    collect: () => (!isKey(dateI.value) || dateI.value > t) ? { error: 'Pick a date that is today or earlier.', el: dateI } : { type: typeS.value, date: dateI.value },
    confirmLabel: 'Log it' });
  if (res) logAction(p, res.type, null, res.date);
}
async function addNote(p) {
  const text = await ask({ title: `Note for ${p.name}`, textarea: { label: 'What happened?' }, confirmLabel: 'Save note' });
  if (text) logAction(p, 'note', text);
}

/* ---------------- Photos ---------------- */
function drawResized(img, max, square) {
  const c = document.createElement('canvas'); const w = img.naturalWidth, hh = img.naturalHeight;
  const ctx = c.getContext('2d');
  if (square) {
    const s = Math.min(w, hh), out = Math.min(max, s); c.width = c.height = out;
    ctx.drawImage(img, (w - s) / 2, (hh - s) / 2, s, s, 0, 0, out, out);
  } else {
    const k = Math.min(1, max / Math.max(w, hh)); c.width = Math.round(w * k); c.height = Math.round(hh * k);
    ctx.drawImage(img, 0, 0, c.width, c.height);
  }
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Could not encode photo')), 'image/jpeg', 0.7));
}
async function processPhoto(file, withThumb = true) { // -> { photo: Blob (600px), thumb: Blob (160px square) }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read that image')); i.src = url; });
    return { photo: await drawResized(img, 600, false), thumb: withThumb ? await drawResized(img, 160, true) : null };
  } finally { URL.revokeObjectURL(url); }
}
async function storageWarning() {
  try {
    if (!navigator.storage || !navigator.storage.estimate) return;
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    if (usage > 150e6 || (quota && usage / quota > 0.6)) toast('Photos are using a lot of space on this phone. You could delete a few older growth photos.');
  } catch (e) { /* ignore */ }
}

/* ---------------- Routing ---------------- */
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  let id = parts[1] || null; try { if (id) id = decodeURIComponent(id); } catch (e) { /* malformed link: use as is */ }
  let sub = parts[2] || null; try { if (sub) sub = decodeURIComponent(sub); } catch (e) { /* as is */ }
  return { name: parts[0] || 'today', id, sub };
}
const go = hash => { location.hash = hash; };
const goReplace = hash => { if (location.hash !== hash) state.replacing = true; location.replace(hash); }; // same, without leaving the current screen in history

/* 1.19.1: stay in the area she is in. The bottom tab only changes when she taps a tab or opens Today, Plants or
 * Settings themselves. A plant opened from Today stays under Today, a check-up started on a plant stays under Plants.
 * Each history entry remembers its tab (wsSection), how deep it is (wsDepth) and the screen before it (wsPrev),
 * so Back (the arrow or the swipe) returns to where she came from. */
const HUB_TABS = new Set(['today', 'plants', 'settings']); // 1.20: 'plants' is Home scrolled to her plants
const sectionHome = () => '#/' + (state.section || 'today');
const canGoBack = () => state.prev != null && state.depth > 1;
// Return to a screen: step back when it is the one she came from (no duplicate entries), else replace this one.
function returnTo(hash) { if (canGoBack() && state.prev === hash) history.back(); else goReplace(hash); }
function backLabel() {
  if (!canGoBack()) return { today: 'Back to Home', plants: 'Back to Home', doctor: 'Back to Plant doctor', settings: 'Back to Settings' }[state.section] || 'Back';
  const [name, id] = state.prev.replace(/^#\/?/, '').split('/');
  if (name === 'plant') { let p; try { p = byId(decodeURIComponent(id)); } catch (e) { /* malformed */ } return p ? 'Back to ' + p.name : 'Back'; }
  return { '': 'Back to Home', today: 'Back to Home', plants: 'Back to Home', doctor: 'Back to Plant doctor', settings: 'Back to Settings' }[name] || 'Back';
}
function backLink(cls) {
  return h('a', { class: cls, href: canGoBack() ? state.prev || '#/today' : sectionHome(), 'aria-label': backLabel(),
    onclick: e => { if (canGoBack()) { e.preventDefault(); history.back(); } } }, icon('back'));
}

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const docStepOf = hash => { const m = /^#\/?doctor(?:\/([a-z]*))?/.exec(hash || ''); return m ? (DOC_STEP[m[1] || ''] || 1) : 0; };
/* Check-up steps slide in with a CSS animation (transform/opacity). Not the View Transitions API: in testing,
 * document.startViewTransition() crashed the WebKit engine (the one iPhones use), so it is never called. */
let pickedThumb;
// Animate the incoming content only. Never transform a scroll container or
// keep the outgoing view (and its focusable controls) alive during navigation.
const arrivals = new WeakMap();
function revealContent(el, from = {}, duration = 240) {
  if (!el?.animate) return;
  arrivals.get(el)?.cancel();
  if (reduceMotion()) return;
  const to = { opacity: 1 };
  if (from.transform) to.transform = 'none';
  arrivals.set(el, el.animate([{ opacity: .68, ...from }, to],
    { duration, easing: 'cubic-bezier(.22,.78,.24,1)' }));
}
/* Screen changes (1.20, Logan: screens "snapped"): a short push. Deeper screens slide in from the right, going
 * back slides in from the left, switching areas fades up. A plant opened from a Home card grows out of that card
 * (FLIP on .detail-top, transform only). Only the incoming view moves; reduced motion = none. */
let pickedCard = null;
document.addEventListener('click', e => {
  const a = e.target.closest?.('a.card, a.row-link');
  const img = a?.querySelector('.card-img, .thumb');
  pickedCard = img ? { rect: img.getBoundingClientRect(), at: performance.now() } : null;
  const art = e.target.closest?.('a.shelf-pot')?.querySelector('svg.pot'); // 1.29: a pot tapped on the sill
  pickedPot = art ? { rect: art.getBoundingClientRect(), svg: art.cloneNode(true), at: performance.now() } : null;
}, true);
/* 1.29 (Logan picked it from the bug pass ideas): a plant opened from the windowsill grows out of its pot, the mirror
 * of returnToPot. A copy of the sill pot (inert, aria-hidden) glides up to where the page's big pot stands and grows
 * to its size while the page fades in; the real pot shows the moment the copy lands. A page with a photo has no
 * drawn pot to land on, so it opens like any other screen. */
let pickedPot = null;
function growFromPot(view, from) {
  const land = view.querySelector('.detail-pot svg.pot');
  const to = land?.getBoundingClientRect();
  if (!to?.width || !from.rect.width || !land.animate) return false;
  const svg = from.svg;
  svg.querySelector('.due-badge')?.remove();
  const clip = svg.querySelector('clipPath[id]');
  if (clip) { const was = clip.id; clip.id = was + '-grow'; svg.querySelectorAll('[clip-path]').forEach(g => g.setAttribute('clip-path', `url(#${was}-grow)`)); }
  const fly = h('div', { class: 'pot-return', 'aria-hidden': 'true' });
  fly.inert = true;
  svg.style.cssText = 'display:block;width:100%;height:100%;overflow:visible';
  fly.append(svg);
  // Laid out at the big pot's size (crisp when it lands) and scaled down to the sill pot to start.
  fly.style.cssText = `position:fixed;z-index:31;left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px;transform-origin:0 0;pointer-events:none`;
  document.body.append(fly);
  const ms = MOTION.potReturn, r = from.rect;
  const hide = land.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms + 400 });
  const drop = () => { fly.remove(); hide.cancel(); };
  fly.animate([
    { transform: `translate(${r.left - to.left}px,${r.top - to.top}px) scale(${r.width / to.width},${r.height / to.height})` },
    { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.2,.8,.22,1)', fill: 'forwards' }).finished.then(drop, drop);
  revealContent(view, { opacity: 0 }, 300);
  return true;
}
function growFromCard(view, from) {
  const top = view.querySelector('.detail-top');
  const to = top?.getBoundingClientRect();
  if (!to?.width || !from.width) return false;
  const s = from.width / to.width, x = from.left - to.left, y = from.top - to.top;
  const ease = 'cubic-bezier(.2,.8,.22,1)';
  arrivals.get(top)?.cancel();
  // Start at the card's width and its photo's height (a square-ish crop of the same picture), then open up.
  top.style.transformOrigin = '0 0';
  const grow = top.animate([
    { transform: `translate(${x}px,${y}px) scale(${s},${from.height / to.height})`, borderRadius: '14px' },
    { transform: 'none', borderRadius: '0px' }], { duration: 340, easing: ease });
  grow.finished.then(() => { top.style.transformOrigin = ''; }, () => { top.style.transformOrigin = ''; });
  arrivals.set(top, grow);
  for (const el of [top.querySelector('.detail-bar'), ...[...view.children].filter(c => c !== top)]) {
    if (!el) continue;
    arrivals.get(el)?.cancel();
    arrivals.set(el, el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
      { duration: 300, delay: 90, easing: ease, fill: 'backwards' }));
  }
  return true;
}
/* 1.21: Back from a plant page returns it into the card (or row) it grew from, so the way out mirrors the way in.
 * A copy of the page's window or photo (it cannot be tapped) shrinks onto the card and fades; Home fades in under it. */
function leavingPlant() {
  const top = !reduceMotion() && document.querySelector('#main > .view.detail > .detail-top');
  if (!top?.animate || document.getElementById('intro')) return null;
  const rect = top.getBoundingClientRect();
  if (rect.bottom < 40) return null; // scrolled far down the page: nothing of the window is on screen to return
  const copy = top.cloneNode(true);
  copy.querySelectorAll('.detail-bar, .pot-tip').forEach(x => x.remove());
  copy.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
  const art = top.querySelector('.detail-pot svg.pot');
  return { id: top.parentNode.dataset.plant, rect, copy, pot: art ? { rect: art.getBoundingClientRect(), svg: art.cloneNode(true) } : null };
}
/* 1.23.5 (Logan: "can it not be a box that goes back to the windowsill where the plant is"): when her pot is on the
 * sill, only the plant travels. The page's window fades where it is (it becomes Home's sky), and the pot glides down
 * to its own place on the sill, where the real pot takes over. A plant with a photo sends its drawn pot the same way.
 * The copies are inert and aria-hidden; nothing reads state from them. */
function returnToPot(view, { id, rect, copy, pot }) {
  const href = '#/plant/' + encodeURIComponent(id);
  const wrap = [...view.querySelectorAll('a.shelf-pot')].find(a => a.getAttribute('href') === href)?.querySelector('.potwrap');
  const real = wrap?.querySelector('svg.pot'), land = real || wrap;
  const to = land?.getBoundingClientRect();
  if (!to?.width || !land.animate || to.bottom <= 0 || to.top >= innerHeight || to.right <= 0 || to.left >= innerWidth) return false;
  const svg = pot?.svg || real?.cloneNode(true);
  if (!svg) return false;
  svg.querySelector('.due-badge')?.remove();
  // The copy needs its own clip id: the real pot may carry the same one.
  const clip = svg.querySelector('clipPath[id]');
  if (clip) { const was = clip.id; clip.id = was + '-fly'; svg.querySelectorAll('[clip-path]').forEach(g => g.setAttribute('clip-path', `url(#${was}-fly)`)); }
  const k = Math.min(2.15, (rect.height * .78) / to.height); // no drawn pot on the page (a photo): start about as big as one would be
  const from = pot?.rect.width ? pot.rect
    : { left: rect.left + (rect.width - to.width * k) / 2, top: rect.bottom - to.height * k - rect.height * .08, width: to.width * k, height: to.height * k };
  const fly = h('div', { class: 'pot-return', 'aria-hidden': 'true' });
  fly.inert = true;
  svg.style.cssText = 'display:block;width:100%;height:100%;overflow:visible';
  fly.append(svg);
  fly.style.cssText = `position:fixed;z-index:31;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;transform-origin:0 0;pointer-events:none`;
  copy.inert = true; copy.setAttribute('aria-hidden', 'true');
  copy.style.cssText = `position:fixed;z-index:30;margin:0;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;min-height:0;pointer-events:none;overflow:hidden`;
  const own = copy.querySelector('.detail-pot .potwrap');
  if (own) own.style.visibility = 'hidden'; // the plant has left the window
  document.body.append(copy, fly);
  const ms = MOTION.potReturn, dropCopy = () => copy.remove(), dropFly = () => { fly.remove(); hide.cancel(); };
  const hide = land.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms + 400 }); // the real pot shows the moment the copy lands on it
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.round(ms * .6), easing: 'ease-out', fill: 'forwards' }).finished.then(dropCopy, dropCopy);
  fly.animate([
    { transform: 'none' },
    { transform: `translate(${to.left - from.left}px,${to.top - from.top}px) scale(${to.width / from.width},${to.height / from.height})` }],
    { duration: ms, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'forwards' }).finished.then(dropFly, dropFly);
  return true;
}
function shrinkToCard(view, { id, rect, copy }) {
  const href = '#/plant/' + encodeURIComponent(id);
  const target = [...view.querySelectorAll('a.card, a.row-link, a.shelf-pot')].filter(a => a.getAttribute('href') === href)
    .map(a => a.querySelector('.card-img, .thumb, .potwrap')).map(el => el && el.getBoundingClientRect())
    .find(r => r && r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth);
  if (!target) return false;
  copy.inert = true; copy.setAttribute('aria-hidden', 'true');
  copy.style.cssText = `position:fixed;z-index:30;margin:0;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;min-height:0;transform-origin:0 0;pointer-events:none;overflow:hidden`;
  document.body.append(copy);
  const drop = () => copy.remove();
  copy.animate([
    { transform: 'none', borderRadius: '0px', opacity: 1 },
    { opacity: 1, offset: .7 },
    { transform: `translate(${target.left - rect.left}px,${target.top - rect.top}px) scale(${target.width / rect.width},${target.height / rect.height})`, borderRadius: '22px', opacity: 0 }],
    { duration: 360, easing: 'cubic-bezier(.3,.7,.22,1)', fill: 'forwards' }).finished.then(drop, drop);
  return true;
}
function onHashChange() {
  const changed = state.lastHash !== location.hash;
  const a = docStepOf(state.lastHash), b = docStepOf(location.hash);
  // Choosing or changing a plant updates the current Doctor view in place.
  const choosingPlant = (a === 1 && b === 2) || (a === 2 && b === 1);
  state.docDir = a && b && a !== b && !choosingPlant && !reduceMotion()
    ? (b > a ? 'fwd' : 'back') : null;
  const depthBefore = state.depth || 0, sectionBefore = state.section;
  const card = pickedCard && performance.now() - pickedCard.at < 1000 ? pickedCard.rect : null;
  pickedCard = null;
  const pot = pickedPot && performance.now() - pickedPot.at < 1000 ? pickedPot : null;
  pickedPot = null;
  const leaving = leavingPlant(), wasSheet = document.body.classList.contains('is-sheet');
  render();
  if (changed && !(a && b) && !document.getElementById('intro')) {
    const view = document.querySelector('#main > .view');
    if (view?.matches('.sheet')) {
      revealContent(view, { opacity: 0, transform: 'translateY(32px)' }, 340); // 1.21: the sheet rises from the bottom
    } else if (leaving && view?.matches('.today') && state.depth < depthBefore && (returnToPot(view, leaving) || shrinkToCard(view, leaving))) {
      revealContent(view, { opacity: .35 }, 320); // 1.21: Home is already in place; the plant page returns into its card
    } else if (pot && view?.matches('.detail:not(.plant-welcome)') && state.depth > depthBefore && !reduceMotion() && growFromPot(view, pot)) {
      // 1.29: the plant grew out of its pot on the sill
    } else if (!(card && view?.matches('.detail:not(.plant-welcome)') && !reduceMotion() && growFromCard(view, card))) {
      const dir = state.section !== sectionBefore || wasSheet ? 0 : Math.sign(state.depth - depthBefore); // a closed sheet reveals the screen under it: no sideways push
      revealContent(view, { opacity: 0, transform: dir > 0 ? 'translateX(36px)' : dir < 0 ? 'translateX(-36px)' : 'translateY(10px)' }, dir ? 300 : 240);
    }
  }
  const origin = pickedThumb;
  pickedThumb = null;
  if (!choosingPlant || reduceMotion()) return;
  // 1.20 (Logan: "a smooth, non snappy transition that opens"): the next step slides in like any deeper screen.
  revealContent(document.querySelector('#main > .view'), { opacity: 0, transform: b === 2 ? 'translateX(36px)' : 'translateX(-36px)' }, 300);
  const target = document.querySelector('.doc-current .thumb');
  if (target && origin && target.animate) {
    const dest = target.getBoundingClientRect();
    const x = origin.left + origin.width / 2 - dest.left - dest.width / 2;
    const y = origin.top + origin.height / 2 - dest.top - dest.height / 2;
    target.animate([
      { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + origin.width / dest.width + ')' },
      { transform: 'none' }
    ], { duration: 260, easing: 'cubic-bezier(.2,.8,.22,1)' });
  }
  const step = document.querySelector('.doctor .doc-step');
  if (step) step.classList.add(b === 2 ? 'show-choices' : 'show-picker');
}
// 1.18.7: the tab bubble fits the selected tab (its icon and label plus even padding). Its width is set
// at once and a transform-only animation (FLIP) carries it from where it was: slide, resize, a slight squash.
function placeTabGlass(animate) {
  const bar = $('.tabbar'), glass = bar && bar.querySelector('.tab-glass');
  if (!glass) return;
  const link = bar.querySelector('a[aria-current="page"]');
  if (!link || !bar.offsetWidth) { glass.hidden = !link; return; }
  glass.hidden = false;
  const r = glass.getBoundingClientRect(), b = bar.getBoundingClientRect(), l = link.getBoundingClientRect();
  // 1.25.1: the tab's exact place. Whole-pixel offsets left the bubble up to half a pixel off a tab whose label
  // gives it a fractional width.
  const x = l.left - b.left - bar.clientLeft, w = l.width;
  const from = glass.dataset.placed && r.width ? { x: r.left - b.left - bar.clientLeft, w: r.width } : null;
  glass.getAnimations().forEach(a => a.cancel());
  glass.style.width = w + 'px';
  glass.style.transform = 'translateX(' + x + 'px)';
  glass.dataset.placed = '1';
  if (!animate || !from || (Math.abs(from.x - x) < .5 && Math.abs(from.w - w) < .5) || reduceMotion()) return;
  const s = from.w / w, mx = (from.x + x) / 2, ms = (s + 1) / 2 * 1.06;
  glass.animate([
    { transform: 'translateX(' + from.x + 'px) scaleX(' + s + ') scaleY(1)' },
    { transform: 'translateX(' + (mx - (ms - 1) * w / 2) + 'px) scaleX(' + ms + ') scaleY(.96)', offset: .45 },
    { transform: 'translateX(' + x + 'px) scaleX(1) scaleY(1)' }
  ], { duration: 380, easing: 'cubic-bezier(.22,.78,.24,1)' });
}


/* ---------------- 1.21 "Quiet window" motion ----------------
 * Every animation here answers a question (Logan: "motion with a PURPOSE"): where did that row go, why did the number
 * change, how do I get back. A care action plays in order: the closing row shows a check, the plant's pot on the sill
 * refills and its leaves lift, the ring advances, the pot glides to its new place, then the row closes and the list
 * moves up. Undo plays it backwards. Transform and opacity only (the ring animates a registered custom property, a
 * repaint). Reduced motion: none of it runs, the screen simply shows the result. The DOM is always the real, final
 * state; ghosts are inert copies that exist only while they close. */
const MOTION = { ring: 420, glide: 700, close: 950, step: 90, potReturn: 440 };
const EASE = 'cubic-bezier(.22,.78,.24,1)';
try { CSS.registerProperty({ name: '--fill', syntax: '<percentage>', inherits: false, initialValue: '0%' }); } catch (e) { /* older engines: the ring jumps */ }
const after = (el, ms) => ms > 0 && el.animate ? el.animate([], { duration: ms }).finished : Promise.resolve();
function rollText(el, was, delay = 0) { // the old words slide up and out, the new ones come up from below
  if (!el?.animate || !el.parentNode) return;
  const old = el.cloneNode(false); old.removeAttribute('id'); old.setAttribute('aria-hidden', 'true'); old.textContent = was;
  if (getComputedStyle(el.parentNode).position === 'static') el.parentNode.style.position = 'relative';
  old.style.cssText = `position:absolute;left:${el.offsetLeft}px;top:${el.offsetTop}px;white-space:nowrap;pointer-events:none;margin:0;width:auto;height:auto;background:none`;
  el.after(old);
  const gone = old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-70%)', opacity: 0 }], { duration: 260, delay, easing: 'ease-in', fill: 'forwards' });
  el.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, delay: delay + 140, easing: EASE, fill: 'backwards' });
  const drop = () => old.remove();
  gone.finished.then(drop, drop);
}
function perkLeaves(root) { // a thirsty plant's leaves lift once it has been watered
  root.querySelector('.pot-leaves')?.animate?.([{ transform: 'rotate(-7deg) scaleY(.88)' }, { transform: 'rotate(2deg) scaleY(1.03)', offset: .62 }, { transform: 'none' }],
    { duration: 820, delay: 160, easing: 'ease-out', fill: 'backwards' });
}
const carryMarks = view => new Map([...view.children].map(el => [el.id || el.getAttribute('aria-labelledby') || '', el]).filter(([k]) => k));
function ghostOf(node, done) {
  const g = node.cloneNode(true);
  g.inert = true; g.setAttribute('aria-hidden', 'true'); g.classList.add('closing-copy');
  for (const li of [g, ...g.querySelectorAll('[data-key]')]) {
    if (!li.dataset?.key) continue;
    if (done.has(li.dataset.key)) {
      const b = li.querySelector('.btn.water, .btn.feed');
      if (b) { b.classList.add('done'); b.replaceChildren(icon('check'), b.classList.contains('feed') ? 'Fed' : 'Watered'); }
      const extra = li.querySelector('.row-extra'); if (extra) extra.style.visibility = 'hidden';
    }
    delete li.dataset.key;
  }
  g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
  g.querySelectorAll('.water-all, .left-out, .swipe-tip').forEach(x => x.remove());
  return g;
}
function closeGhosts(ghosts, view, delay) {
  after(view, delay).then(() => {
    ghosts = ghosts.filter(g => g.isConnected);
    if (!ghosts.length || !view.isConnected) { ghosts.forEach(g => g.remove()); return; }
    const movers = new Set(view.children);
    for (const g of ghosts) for (const x of g.parentNode.children) movers.add(x);
    ghosts.forEach(g => movers.delete(g));
    const before = new Map([...movers].map(x => [x, x.getBoundingClientRect().top]));
    for (const g of ghosts) { // out of the flow, in place
      const box = { top: g.offsetTop, left: g.offsetLeft, width: g.offsetWidth };
      g.style.cssText = `position:absolute;margin:0;top:${box.top}px;left:${box.left}px;width:${box.width}px;z-index:0`;
    }
    for (const x of movers) {
      const dy = before.get(x) - x.getBoundingClientRect().top;
      if (Math.abs(dy) > .5) x.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 440, easing: EASE });
    }
    for (const g of ghosts) {
      const drop = () => g.remove();
      g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { duration: 240, easing: 'ease-out', fill: 'forwards' }).finished.then(drop, drop);
    }
  }, () => ghosts.forEach(g => g.remove()));
}
function captureCarry(main, r) {
  if (state.lastHash !== location.hash || reduceMotion() || document.getElementById('intro') || !main.animate) return null;
  const today = main.querySelector('.view.today'), plant = main.querySelector('.view.detail');
  if (today && (r.name === 'today' || r.name === 'plants')) {
    const ring = today.querySelector('.care-ring'), list = today.querySelector('.care-list'), done = state.careDone || new Set();
    const c = { kind: 'today', done, ring: ring && { fill: ring.style.getPropertyValue('--fill'), text: ring.textContent }, pots: new Map(), late: new Set(), rows: new Map(), tops: new Map() };
    today.querySelectorAll('.shelf-pot[data-id]').forEach(el => { { const at = el.getBoundingClientRect(); c.pots.set(el.dataset.id, { left: at.left, top: at.top }); } if (el.querySelector('.is-overdue')) c.late.add(el.dataset.id); });
    if (list && list.children.length <= 12) { // a long list just updates: copying dozens of rows for a second isn't worth it
      [...list.children].forEach((li, i) => { if (li.dataset.key) c.rows.set(li.dataset.key, { i, ghost: ghostOf(li, done) }); });
      c.section = ghostOf(list.closest('.section'), done);
    }
    carryMarks(today).forEach((el, key) => c.tops.set(key, el.getBoundingClientRect().top));
    return c;
  }
  if (plant && r.name === 'plant' && plant.dataset.plant === r.id) {
    const card = plant.querySelector('.water-card'), bar = card?.querySelector('progress');
    return { kind: 'plant', text: card?.querySelector('strong')?.textContent, bar: bar ? bar.value / bar.max : null, late: !!plant.querySelector('.detail-pot .is-overdue') };
  }
  return null;
}
function playCarry(c, main) {
  const view = c && main.querySelector('.view');
  if (!view) return;
  if (c.kind === 'plant' && view.matches('.detail')) {
    const card = view.querySelector('.water-card'), strong = card?.querySelector('strong'), bar = card?.querySelector('progress');
    if (strong && c.text && strong.textContent !== c.text) rollText(strong, c.text);
    if (bar && c.bar != null && Math.abs(bar.value / bar.max - c.bar) > .01) { // the bar runs to its new length
      const to = bar.value, from = c.bar * bar.max, t0 = performance.now();
      const step = now => { const k = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - k, 3); if (!bar.isConnected) return; bar.value = k < 1 ? from + (to - from) * e : to; if (k < 1) requestAnimationFrame(step); };
      bar.value = from; requestAnimationFrame(step);
    }
    if (c.late && !view.querySelector('.detail-pot .is-overdue')) perkLeaves(view.querySelector('.detail-pot') || view);
    return;
  }
  if (c.kind !== 'today' || !view.matches('.today')) return;
  const acted = c.done.size > 0, list = view.querySelector('.care-list'), extra = Math.min(Math.max(c.done.size - 1, 0), 6) * MOTION.step;
  // The sill: a watered pot refills where it stood, then every pot glides to its new place.
  view.querySelectorAll('.shelf-pot[data-id]').forEach(el => {
    const was = c.pots.get(el.dataset.id);
    if (was == null) return;
    const at = el.getBoundingClientRect(), dx = was.left - at.left, dy = was.top - at.top;   // dy: another shelf (1.28)
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 460, delay: acted ? MOTION.glide + extra : 0, easing: EASE, fill: 'backwards' });
    if (c.late.has(el.dataset.id) && !el.querySelector('.is-overdue')) perkLeaves(el);
  });
  const ring = view.querySelector('.care-ring');
  if (ring && c.ring) {
    const to = ring.style.getPropertyValue('--fill'), wait = acted ? MOTION.ring : 0;
    if (to !== c.ring.fill) ring.animate([{ '--fill': c.ring.fill }, { '--fill': to }], { duration: 600, delay: wait, easing: EASE, fill: 'backwards' });
    if (ring.textContent !== c.ring.text) rollText(ring.firstElementChild, c.ring.text, wait);
  }
  // Rows that are gone close in place (a copy that cannot be tapped); new rows (Undo) open and push the rest down.
  const keys = new Set(list ? [...list.children].map(li => li.dataset.key) : []);
  const gone = [...c.rows].filter(([key]) => !keys.has(key));
  const closeAt = acted ? MOTION.close + extra : 0;
  if (gone.length) {
    const ghosts = [];
    if (list) for (const [, { i, ghost }] of gone) { list.insertBefore(ghost, list.children[i] || null); ghosts.push(ghost); }
    else if (c.section) {
      c.section.querySelectorAll('li').forEach(li => { if (!li.querySelector('.btn.done') && acted) li.remove(); }); // rows she didn't act on just go
      view.insertBefore(c.section, view.querySelector('.calm-wrap, .section, #home-plants'));
      ghosts.push(c.section);
      state.calmHold = performance.now() + closeAt + 260; // "All caught up" rises once the row has closed
    }
    closeGhosts(ghosts, view, closeAt);
    return;
  }
  carryMarks(view).forEach((el, key) => {
    const dy = c.tops.has(key) ? c.tops.get(key) - el.getBoundingClientRect().top : 0;
    if (Math.abs(dy) > .5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 440, easing: EASE });
  });
  if (list && c.rows.size) [...list.children].filter(li => li.dataset.key && !c.rows.has(li.dataset.key)).forEach(li =>
    li.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 120, easing: EASE, fill: 'backwards' }));
}

function render(moveFocus = true, changedPlants = null) {
  const r = route();
  const views = { today: viewToday, plants: viewToday, plant: viewPlant, add: viewEdit, edit: viewEdit, doctor: viewDoctor, settings: viewSettings, scan: viewScan, sitter: viewSitter, guide: viewGuide };
  const view = own(views, r.name) ? views[r.name] : viewToday;
  // Where this screen sits (see HUB_TABS above). Set before the view is built, so its Back link can use it.
  const hs = history.state || {}, fresh = hs.wsDepth == null, name = own(views, r.name) ? r.name : 'today';
  const depthWas = state.depth || 0;
  // 1.20.2 (Logan): a plant she opens (a new screen, not Back to it) starts at the top on Overview. Stepping back to
  // a plant page still returns to the tab and spot she left.
  if (r.name === 'plant' && fresh && !state.replacing && state.lastHash !== location.hash) profileViews.delete(r.id);
  state.depth = !fresh ? hs.wsDepth : state.replacing ? (state.depth || 1) : (state.depth || 0) + 1;
  state.prev = !fresh ? hs.wsPrev ?? null : state.replacing ? state.prev ?? null : state.lastHash ?? null;
  state.section = HUB_TABS.has(name) ? (name === 'plants' ? 'today' : name) : state.tabTap || (!fresh && hs.wsSection) || state.section ||
    ({ plant: 'today', add: 'today', edit: 'today', scan: 'today', sitter: 'settings' }[name] || name);
  if (state.section === 'plants') state.section = 'today'; // history entries from 1.19.1
  state.replacing = false; state.tabTap = null;
  if (state.leave) { const f = state.leave; state.leave = null; f(); }
  if (r.name !== 'add' && r.name !== 'edit' && !(r.name === 'scan' && state.scanFrom === 'add')) {
    if (state.draft?.newPhoto) URL.revokeObjectURL(state.draft.newPhoto.url);
    state.draft = null;
  }
  if (r.name !== 'scan' && r.name !== 'add') state.scanFrom = null;
  if (r.name !== 'scan') state.reidentify = null;
  const main = $('#main');
  const scroller = appScroller();
  const currentTop = scroller === window ? window.scrollY : main.scrollTop;
  if (main.querySelector('.collection')) state.filter.top = currentTop;
  const fromToday = main.querySelector('.today');
  if (fromToday && r.name === 'plant') {
    state.todayReturn = { id: r.id, top: currentTop, left: fromToday.querySelector('.shelf')?.scrollLeft || 0, depth: depthWas, direct: true };
  }
  const hub = r.name === 'today' || r.name === 'plants';
  // 1.20.1: Home keeps her place after a longer trip too (plant -> check-up or scan -> Back, Back). `direct` = she is
  // still on that plant or its edit sheet; otherwise only stepping back to that same Home entry restores it.
  const returning = hub && state.todayReturn && (state.todayReturn.direct || (!fresh && state.depth === state.todayReturn.depth)) ? state.todayReturn : null;
  const shelfLeft = returning ? returning.left : fromToday?.querySelector('.shelf')?.scrollLeft;
  if (hub || (state.todayReturn && state.depth <= state.todayReturn.depth)) state.todayReturn = null;
  else if (state.todayReturn && (!['plant', 'edit'].includes(r.name) || state.todayReturn.id !== r.id)) state.todayReturn.direct = false;
  const keepScroll = returning ? returning.top : moveFocus ? 0 : currentTop;
  const reuse = changedPlants && fromToday && state.renderedDay === todayKey() ? todayRows.get(fromToday) : null;
  if (reuse) for (const plant of changedPlants) reuse.delete(plant);
  const carry = captureCarry(main, r);
  main.replaceChildren(view === viewToday ? viewToday(reuse) : view(r));
  if (r.name === 'today' || r.name === 'plants') fitShelf(main.querySelector('.shelf'));
  if ((r.name === 'today' || r.name === 'plants') && shelfLeft) {
    const shelf = main.querySelector('.shelf');
    if (shelf) shelf.scrollLeft = shelfLeft;
  }
  const sheet = r.name === 'add' || r.name === 'edit';
  document.body.classList.toggle('is-sheet', sheet);
  document.body.classList.toggle('is-detail', r.name === 'plant');
  document.body.classList.toggle('is-scan', r.name === 'scan'); // toast moves to the bottom: never over Back/Edit
  document.documentElement.classList.toggle('doctor-swipe', r.name === 'doctor' && r.id === 'see');
  state.renderedDay = todayKey(); state.renderedGreeting = greeting();
  const tab = state.section;
  try { history.replaceState({ ...(history.state || {}), wsDepth: state.depth, wsPrev: state.prev, wsSection: tab }, ''); } catch (e) { /* ignore */ }
  const bar = $('.tabbar');
  bar.querySelectorAll('a').forEach(link => {
    if (link.dataset.tab !== tab) link.removeAttribute('aria-current');
    else link.setAttribute('aria-current', 'page');
  });
  placeTabGlass(true);
  const profile = r.name === 'plant' && profileViews.get(r.id);
  const toPlants = r.name === 'plants' && moveFocus && !returning && main.querySelector('#home-plants'); // #/plants = Home at her plants
  scroller.scrollTo(0, profile && moveFocus ? profile.positions[profile.tab] : toPlants ? Math.max(0, toPlants.getBoundingClientRect().top - main.getBoundingClientRect().top + (scroller === window ? window.scrollY : main.scrollTop) - 8) : keepScroll);
  fitToast(); // 1.25.1: a toast still showing follows the new screen (full width again away from the ring)
  if (moveFocus) { const h1 = main.querySelector('h1'); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); } }
  if (state.focusField) { const f = document.getElementById(state.focusField); state.focusField = null; if (f) { f.scrollIntoView({ block: 'center' }); f.focus({ preventScroll: true }); } }
  playCarry(carry, main);
  state.careDone = null;
  state.lastHash = location.hash;
  runGaugeAnimations();
  drawUpdateBanner();
  if (sync.pending && !isBusy()) setTimeout(reloadFromDB, 0); // another window saved while a form was open
}

/* ---------------- App updates (v1.7.2: automatic) ----------------
 * iPhone Home Screen apps check for a new sw.js unreliably and a banner is easy to miss, so updates now apply
 * themselves: the new worker takes over as soon as it has downloaded (skipWaiting in sw.js), the next cold launch
 * runs the new version, and an app left open reloads quietly when she comes back to it (not mid-task). The
 * "New version ready · Refresh" banner still shows while the old page is on screen, as a shortcut.
 * 1.28.1 (Logan: the bar at the bottom "could be easily missed"): the news first comes as a pop-up in the middle of
 * the screen (`offerUpdate`, once per update, never mid-task and never over a toast with Undo). "Later" leaves the
 * bar. A tap on Refresh always reloads (no 10s loop guard) and waits for the new worker to take over first. */
const upd = { reg: null, ready: false, waiting: null, reloading: false, lastCheck: 0, hiddenAt: 0, offered: false, applying: false };
const isBusy = () => DB.pending > 0 || inFlight.has(state.doctor) || !!state.exporting || !!state.importing || ['add', 'edit', 'scan'].includes(route().name) || (route().name === 'doctor' && ['see', 'ask'].includes(route().id)) || !!document.querySelector('dialog[open]');
function drawUpdateBanner() {
  queueMicrotask(() => document.body.classList.toggle('has-update', !!document.getElementById('update-banner')));
  let el = document.getElementById('update-banner');
  const show = upd.ready && !isBusy() && !document.getElementById('intro');
  if (!show) { if (el) el.remove(); return; }
  if (!upd.offered) { if (el) el.remove(); if ($('#toast').hidden) offerUpdate(); return; } // a toast with Undo goes first
  if (el) return;
  el = h('div', { id: 'update-banner', class: 'update-banner', role: 'status' },
    h('span', { text: 'New version ready' }),
    h('button', { type: 'button', class: 'btn primary small', onclick: applyUpdate }, 'Refresh'));
  document.body.append(el);
}
function offerUpdate() {
  upd.offered = true;
  ask({ title: 'A new version is ready', body: 'Refresh to get the newest Windowsill. It takes a moment, and your plants and photos stay just as they are.',
    confirmLabel: 'Refresh', cancelLabel: 'Later' }).then(yes => { if (yes) applyUpdate(); });
  const go = $('#dialog .btn.primary'); if (go) go.focus(); // Refresh is the button to notice (ask() would ring Later)
}
function reloadForUpdate(tapped) {
  if (upd.reloading) return;
  let last = 0; try { last = Number(sessionStorage.getItem('ws-reloaded') || 0); } catch (e) { /* storage blocked */ }
  if (!tapped && Date.now() - last < 10000) return; // loop guard for the reloads the app starts itself; her own tap always works
  upd.reloading = true; try { sessionStorage.setItem('ws-reloaded', String(Date.now())); } catch (e) { /* storage blocked */ }
  location.reload();
}
function applyUpdate() {
  if (!upd.ready || isBusy()) return;
  // the new worker hasn't taken over yet: reload when it does (controllerchange), or after 1.5s for a worker from before 1.7.2
  if (upd.waiting) { upd.applying = true; upd.waiting.postMessage({ type: 'SKIP_WAITING' }); setTimeout(() => reloadForUpdate(true), 1500); }
  else reloadForUpdate(true);
}
function updateReady(w) { upd.ready = true; if (w) upd.waiting = w; drawUpdateBanner(); }
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // first install: nothing to update
    upd.waiting = null;
    if (upd.applying) { reloadForUpdate(true); return; }
    updateReady();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
    upd.reg = reg; upd.lastCheck = Date.now();
    if (reg.waiting && hadController) { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); updateReady(reg.waiting); }
    reg.addEventListener('updatefound', () => {
      const w = reg.installing; if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && hadController) { w.postMessage({ type: 'SKIP_WAITING' }); updateReady(w); } });
    });
    reg.update().catch(() => {}); // check straight away on every launch
  }).catch(() => {});
}
function checkForUpdate() { // on return to the app, at most once a minute
  if (!upd.reg || Date.now() - upd.lastCheck < 60e3) return;
  upd.lastCheck = Date.now(); upd.reg.update().catch(() => {});
}
function onAppHidden() { upd.hiddenAt = Date.now(); state.calmSeen = null; } // next visit greets her again
/* "All caught up" (1.20, Logan: "play on the plants theme"): the card rises, a sprout grows in its badge (stem, then two
 * leaves unfurl), the words settle and a little vine runs along the bottom edge, its leaves opening one by one. After
 * CALM_HOLD the vine folds up, a few leaves drift off and the card floats away like a leaf; the plants below glide up
 * into its place (FLIP). CSS keyframes in styles.css ("calm-" names), transform/opacity only. The card stays hidden
 * until the launch intro is gone, so it never flashes first. Once per visit (state.calmSeen, reset when hidden).
 * Reduced motion: shown still, never leaves. */
const CALM_HOLD = 2100, CALM_IN = 1500, CALM_OUT = 780; // Logan: it sat 1-1.5s too long (was 3400)
const CALM_SPROUT = '<svg viewBox="0 0 44 44" aria-hidden="true"><circle class="calm-badge" cx="22" cy="22" r="22"/>' +
  '<path class="calm-soil" d="M13 33.5h18"/><path class="calm-stem" d="M22 33V19"/>' +
  '<path class="calm-leaf l" d="M22 26c-7 .4-10.4-4.2-10-10 6.2-.3 10 3.4 10 10z"/>' +
  '<path class="calm-leaf r" d="M22 21c.2-7.6 4.6-11.6 11.4-11.4.3 7.2-4.2 11.4-11.4 11.4z"/></svg>';
const CALM_VINE = '<svg viewBox="0 0 320 22" preserveAspectRatio="none" aria-hidden="true">' +
  '<path class="calm-vine-line" d="M-2 15c26-9 40 6 66 0s40-10 66-2 40 6 66-2 40-8 66 0 40 4 60-2"/>' +
  [[38, 10, -30], [96, 14, 150], [150, 8, -25], [210, 14, 155], [262, 9, -35], [298, 12, 150]].map(([x, y, r], i) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><path class="calm-vine-leaf" style="--i:${i}" d="M0 0c4-7 12-8 17-5-3 6-10 8-17 5z"/></g>`).join('') +
  '</svg>';
let calmTimer = 0;
function calmCard(done) {
  return h('div', { class: 'pad calm-wrap' },
    h('div', { class: 'calm calm-slim', role: 'status' }, trustedSVG(CALM_SPROUT, 'calm-sprout'),
      h('div', { class: 'calm-words' }, h('strong', { text: 'All caught up!' }),
        h('p', { text: done ? 'You completed ' + plural(done, 'task') + ' today.' : 'Nothing needs your attention today.' })),
      trustedSVG(CALM_VINE, 'calm-vine')));
}
function playCalm(wrapEl) {
  if (!wrapEl.isConnected) return;
  if (reduceMotion()) { wrapEl.classList.add('calm-on'); return; }
  if (document.getElementById('intro')) { setTimeout(() => playCalm(wrapEl), 60); return; }
  const wait = (state.calmHold || 0) - performance.now();
  if (wait > 0) { setTimeout(() => playCalm(wrapEl), wait); return; } // 1.21: the last care row closes first
  if (calmTimer) { wrapEl.classList.add('calm-on'); return; } // re-rendered while it shows: no second entrance
  wrapEl.classList.add('calm-on', 'calm-play');
  calmTimer = setTimeout(() => {
    calmTimer = 0;
    const el = document.querySelector('#main .calm-wrap');
    if (!el) return; // she left Home first: it plays again next time
    state.calmSeen = todayKey();
    el.classList.remove('calm-play'); el.classList.add('calm-leave');
    setTimeout(() => {
      if (!el.isConnected) return;
      const scroller = appScroller(), before = new Map(), after = [...el.parentNode.children].filter(x => x !== el && x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING);
      after.forEach(x => before.set(x, x.getBoundingClientRect().top));
      const above = el.getBoundingClientRect().bottom < 0, height = el.offsetHeight;
      el.remove();
      if (above) { scroller.scrollBy(0, -height); return; } // scrolled past it: keep what she is looking at still
      after.forEach(x => {
        const dy = before.get(x) - x.getBoundingClientRect().top;
        if (dy) x.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.22,.78,.24,1)' });
      });
    }, CALM_OUT);
  }, CALM_IN + CALM_HOLD);
}
function onAppVisible() { // an app left open picks up a downloaded update when she comes back (after 30s away, not mid-task)
  if (upd.ready && upd.hiddenAt && Date.now() - upd.hiddenAt > 30e3 && !isBusy()) { reloadForUpdate(); return true; }
  return false;
}

/* ---------------- Install banner ---------------- */
const ua = navigator.userAgent;
const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(ua);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/* Installed iPhones use a two-row layout. The document stays still and only
 * main scrolls. Never calculate tab placement from a moving fixed element. */
function appScroller() {
  return document.documentElement.classList.contains('iphone-shell') ? $('#main') : window;
}
function setupPhoneLayout() {
  if (!isIOS || !isStandalone() || /ipad/i.test(ua) || navigator.platform === 'MacIntel') return;
  const root = document.documentElement;
  root.classList.add('iphone-shell');
  let layoutWidth = innerWidth;
  // On some cold launches iOS reports a layout one status bar short. Use
  // layout dimensions only, ignoring keyboard, zoom and overscroll offsets.
  // While the keyboard is up (a text field has focus), iOS 26 can report a
  // keyboard-short innerHeight AND pan the page up to the field. Shrinking the
  // shell then left most of the screen blank (editing a plant's room). Keep
  // the last full height until the field loses focus, then re-measure.
  const typing = () => {
    const el = document.activeElement;
    return !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' ||
      (el.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|file|range|color|image|hidden)$/.test(el.type)));
  };
  const layout = () => {
    if (document.hidden || (window.visualViewport && visualViewport.scale !== 1)) return;
    const shellNow = parseFloat(root.style.getPropertyValue('--shell-height')) || 0;
    if (typing() && innerHeight < shellNow && innerWidth === layoutWidth) return;
    const rotated = innerWidth !== layoutWidth;
    layoutWidth = innerWidth;
    const portrait = innerHeight >= innerWidth;
    const height = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    if (rotated && typing() && innerHeight < height - 90) { // turned sideways with the keyboard up (1.15.14): fill the new screen, not the keyboard-short height
      root.style.setProperty('--shell-height', height + 'px'); return;
    }
    const missing = Math.round(height - innerHeight);
    const gap = missing >= 2 && missing <= 90 ? missing : 0;
    const shell = (innerHeight + gap) + 'px';
    if (root.style.getPropertyValue('--ios-gap') !== gap + 'px') root.style.setProperty('--ios-gap', gap + 'px');
    if (root.style.getPropertyValue('--shell-height') !== shell) root.style.setProperty('--shell-height', shell);
  };
  layout();
  // Coalesce genuine layout changes into the next frame. A delayed correction
  // leaves the old row visible after rotation. No scroll or probe listeners.
  let frame = 0;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; layout(); });
  };
  for (const event of ['resize', 'orientationchange', 'pageshow']) window.addEventListener(event, schedule);
  // WebKit can report a new innerHeight before it dispatches window.resize.
  window.visualViewport?.addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
  // Keyboard closing: the document itself never scrolls here, so undo any pan
  // iOS left behind and measure again once the keyboard has gone.
  document.addEventListener('focusout', () => {
    for (const ms of [0, 150, 400]) setTimeout(() => {
      if (typing()) return;
      if (scrollY || scrollX) scrollTo(0, 0);
      schedule();
    }, ms);
  });
  schedule();
  // During cold start WebKit can silently replace the initial Safari viewport
  // with the installed app's full height. Recheck only during that handoff.
  for (let ms = 150; ms <= 1200; ms += 150) setTimeout(schedule, ms);
}
/* On iPhone, Safari and the Home Screen app have SEPARATE storage, and Safari may wipe it after ~7 days unused. */
const safariMode = () => isIOS && !isStandalone();
function installBanner() {
  let dismissed = false; try { dismissed = !!localStorage.getItem('ws-install-dismissed'); } catch (e) { /* storage blocked */ }
  if (isStandalone() || safariMode() || dismissed) return null;
  if (!isAndroid && !state.installPrompt) return null;
  const dismiss = () => { try { localStorage.setItem('ws-install-dismissed', '1'); } catch (e) { state.installPrompt = null; } render(false); };
  let body;
  if (state.installPrompt) body = h('div', { class: 'banner-row' }, h('p', null, 'Install Windowsill so it opens like a normal app.'),
    h('button', { class: 'btn primary small', type: 'button', onclick: async () => {
      const e = state.installPrompt; state.installPrompt = null; e.prompt();
      try { await e.userChoice; } catch (x) {} render(false);
    } }, 'Install app'));
  else body = h('p', null, 'Put Windowsill on your home screen: open the browser menu ', h('strong', null, '⋮'), ' then ', h('strong', null, 'Add to Home screen'), '.');
  return h('aside', { class: 'install-banner', 'aria-label': 'Install the app' }, body,
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Dismiss install tip', onclick: dismiss }, icon('close')));
}
function iosInstallSteps() {
  return h('ol', { class: 'steps' },
    h('li', null, 'Tap the Share button ', icon('share', 'ico inline'), ' at the bottom of Safari.'),
    h('li', null, 'Scroll down and tap ', h('strong', null, 'Add to Home Screen'), '.'),
    h('li', null, 'Open Windowsill from your Home Screen and add your plants there.'));
}
function safariNotice() { // persistent on purpose: plants in Safari are at risk
  return h('aside', { class: 'notice', 'aria-label': 'Using Windowsill in Safari' },
    h('p', { text: "You're using Windowsill in Safari. Install it, then use Settings → Backup to move your plants over." }),
    h('button', { class: 'btn secondary small', type: 'button', onclick: exportJSON }, icon('download'), 'Save a backup'));
}
function backupNudge() {
  if (!state.plants.length || safariMode()) return null;
  const t = todayKey(), m = state.meta;
  if (m.backupNudgeUntil && m.backupNudgeUntil > t) return null;
  const show = m.lastBackup ? diffDays(m.lastBackup, t) >= 30 : !!(m.firstUse && diffDays(m.firstUse, t) >= 14);
  if (!show) return null;
  return h('aside', { class: 'install-banner', 'aria-label': 'Backup reminder' },
    h('div', { class: 'banner-row' },
      h('p', { text: m.lastBackup ? `Last backup: ${fmt(m.lastBackup, { month: 'short', day: 'numeric', year: 'numeric' })}. Save a fresh one in case you change phones.` : 'Last backup: never. Save one in case you change phones.' }),
      h('button', { class: 'btn primary small', type: 'button', onclick: exportJSON }, 'Save a backup')),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Hide backup reminder for 2 weeks', onclick: async () => {
      m.backupNudgeUntil = addDays(t, 14); await DB.setMeta('backupNudgeUntil', m.backupNudgeUntil); render(false);
    } }, icon('close')));
}

/* ---------------- Views: Today ---------------- */
function dailyCare(items, t, sort = true) {
  const tasks = items.map(x => ({ ...x, type: 'water' }));
  let done = 0;
  const season = growingSeason();
  for (const { p } of items) {
    // Count each kind of care once per plant, even if logged twice.
    for (const type of ['water', 'feed']) if (lastOf(p, type) === t) done++;
    if (season && p.feedEveryDays) tasks.push({ p, type: 'feed', d: feedDays(p) });
    for (const c of p.checkups) {
      if (c.outcome && c.outcomeDate === t) done++;
      if (!c.outcome && c.followUp) tasks.push({ p, c, type: 'check', d: diffDays(t, c.followUp) });
    }
  }
  // 1.24.3: a feed is "Due", never late (1.22.2), so it sorts as due today and late waterings come first.
  const rank = x => x.type === 'feed' ? Math.max(x.d, 0) : x.d;
  if (sort) tasks.sort((a, b) => rank(a) - rank(b) || a.p.name.localeCompare(b.p.name) || a.type.localeCompare(b.type) || a.p.id.localeCompare(b.p.id)); // 1.16: same order every time
  return { done, pending: tasks.filter(x => x.d <= 0), tasks };
}

const listWords = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function careRing(done, left) {
  const total = done + left;
  const ring = h('div', { class: 'care-ring', role: 'img',
    'aria-label': total ? done + ' of ' + total + ' care tasks complete' : 'No tasks due' },
    h('span', null, total ? done + ' of ' + total : '✓')); // 1.22: "0 of 3", not "0/3"
  ring.style.setProperty('--fill', (total ? done / total : 1) * 100 + '%');
  return ring;
}

function careFeedback() {
  const ring = document.querySelector('.care-ring');
  const target = ring || document.querySelector('.profile-stats');
  if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  target.classList.add('finished');
  document.querySelector('.today .calm')?.classList.add('finished');
  try { navigator.vibrate?.(12); } catch { /* optional device feedback */ }
}

function swipeTask(row, label, complete, later) {
  const item = h('li', { class: 'care-swipe' },
    h('div', { class: 'care-cues', 'aria-hidden': 'true' }, h('span', { text: label }), h('span', { text: 'Later' })), row);
  let start, dx;
  function reset() {
    start = null;
    dx = 0;
    row.style.transform = '';
    item.classList.remove('dragging', 'postpone');
  }
  item.addEventListener('touchstart', e => {
    reset();
    const touch = e.touches[0];
    if (e.touches.length === 1 && touch.clientX > 24 && touch.clientX < innerWidth - 24) start = touch;
  }, { passive: true });
  item.addEventListener('touchmove', e => {
    if (!start) return;
    const x = e.touches[0].clientX - start.clientX;
    const y = e.touches[0].clientY - start.clientY;
    if (!dx && Math.max(Math.abs(x), Math.abs(y)) < 10) return;
    if (e.touches.length !== 1 || Math.abs(y) > Math.abs(x)) return reset();
    dx = x;
    item.classList.add('dragging');
    item.classList.toggle('postpone', dx < 0);
    row.style.transform = 'translateX(' + Math.max(-100, Math.min(100, dx)) + 'px)';
  }, { passive: true });
  item.addEventListener('touchcancel', reset);
  item.addEventListener('touchend', e => {
    if (dx && e.cancelable) e.preventDefault();
    // Verify the final position too, in case a fast reversal skipped a move event.
    const end = e.changedTouches[0];
    const distance = dx && start && end && Math.abs(end.clientY - start.clientY) < Math.abs(dx)
      ? end.clientX - start.clientX : 0;
    reset();
    if (distance >= 76) complete();
    if (distance <= -76) later();
  }, { passive: false });
  return item;
}

async function chooseOutcome(p, c) {
  const choice = h('select', { class: 'input', 'aria-label': 'Plant condition' },
    h('option', { value: '', text: 'Choose an update' }),
    ['Better', 'Same', 'Worse'].map(text => h('option', { value: text.toLowerCase(), text })));
  const result = await ask({ title: 'How’s ' + p.name + ' doing?', content: [choice],
    collect: () => choice.value || { error: 'Choose an update.', el: choice }, confirmLabel: 'Save update' });
  if (result) setOutcome(p, c, result);
}

const careKey = (p, type, c) => p.id + ':' + type + (c ? ':' + c.id : '');
function careTask({ p, c, type, d }, draw) {
  const water = type === 'water';
  const label = c ? 'Check in' : water ? 'Water' : 'Feed';
  const soilFirst = water && checkSoilFirst(p); // 1.16: these ask what the soil feels like instead of "Still damp"
  const later = () => soilFirst ? checkSoil(p) : snooze(p, type, c);
  const complete = () => c ? chooseOutcome(p, c) : logAction(p, type);
  // 1.22: when the row says "Check soil first", Check soil is the big button and Water the small one.
  const delay = soilFirst ? h('button', { class: 'link-btn', type: 'button', onclick: complete, 'aria-label': 'Water ' + p.name }, 'Water')
    : h('button', { class: 'link-btn', type: 'button', onclick: later,
      'aria-label': water ? p.name + ': soil still damp, check again later' : 'Postpone ' + label.toLowerCase() + ' for ' + p.name }, water ? 'Still damp' : 'Later');
  const row = c ? followUpCard(p, c, delay) : h('div', { class: 'row' },
    h('a', { class: 'row-link', href: '#/plant/' + encodeURIComponent(p.id) }, thumbEl(p, 'thumb', draw),
      h('span', { class: 'row-text' }, h('span', { class: 'row-name', text: p.name }),
        h('span', { class: 'row-sub' }, p.room ? h('span', { class: 'row-room', text: p.room }) : null,
          // 1.22.2 (Logan): only watering counts days late. A feed she has not got to yet is simply "Due" (it read "101 days late").
          h('span', { class: water && d < 0 && !checkSoilFirst(p) ? 'late-text' : 'due-text', text: water && checkSoilFirst(p) ? 'Check soil first' : d < 0 ? (water ? dueText(d) : 'Due') : 'Due today' })))),
    soilFirst ? h('button', { class: 'btn water check-soil', type: 'button', 'aria-label': 'Check soil for ' + p.name, onclick: later }, 'Check soil')
      : h('button', { class: 'btn ' + type, type: 'button', 'aria-label': label + ' ' + p.name, onclick: complete }, icon(type), label),
    h('div', { class: 'row-extra' }, delay));
  const item = swipeTask(row, label, complete, later);
  item.dataset.key = careKey(p, type, c);
  return item;
}

// Keep shelf and care rows only for the current dashboard. A care write
// invalidates its own plants. Navigation, sync and day changes start fresh.
const todayRows = new WeakMap();
const pendingArt = new WeakMap();
function plantArtwork(wrap) {
  // Existing potwrap sizes reserve the exact space, even before SVG creation.
  const observer = state.plants.length > 10 && 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !wrap.contains(target) || !target.isConnected) continue;
        observer.unobserve(target);
        const art = pendingArt.get(target);
        if (!art) continue;
        pendingArt.delete(target);
        target.replaceWith(potEl(art.p, art.options));
      }
    }, { rootMargin: '240px' }) : null;
  function draw(p, options) {
    if (!observer) return potEl(p, options);
    const slot = h('span', { class: 'potwrap pending-art', 'aria-hidden': 'true' });
    pendingArt.set(slot, { p, options });
    return slot;
  }
  return { observer, draw };
}

/* The swipe hint shows on the first 3 days she has care to do, then stays away (1.18.4). */

/* Shelf names (1.18.5). When every name fits on screen at full length, the shelf shows them all (each slot as
 * wide as its name, 72-150px, up to 2 lines). When they don't, names hide and the first tap on a pot gives it a
 * little hop and shows its name in a bubble; a second tap (or a tap on the bubble) opens the plant. */
const SHELF_SLOT = { min: 72, max: 150, gap: 4, pad: 24 };
/* Tidy shelves (1.28, Logan: with a lot of plants the sill should stay "nice and clean ... not super compact and
 * ugly"). When the pots no longer fit side by side with their names, the sill arranges itself: up to SHELF_TIER.rows
 * shelves per page (the lower one is the sill itself, the upper one a cream board), the same number of pots on every
 * page and row as far as it divides, each pot with at least SHELF_TIER.pitch of room. More plants add pages she
 * swipes sideways, never smaller pots. The order (most urgent first) reads page by page, row by row. */
const SHELF_TIER = { pitch: 70, wide: 92, side: 16, rows: 2, minRow: 3, maxRow: 8, dots: 8 };
function shelfPlan(count, width) {
  const perRow = Math.max(SHELF_TIER.minRow, Math.min(SHELF_TIER.maxRow, Math.floor((width - SHELF_TIER.side * 2) / SHELF_TIER.pitch)));
  const rows = count <= perRow ? 1 : SHELF_TIER.rows;
  const pages = Math.ceil(count / (perRow * rows));
  const plan = [];
  for (let i = 0, left = count; i < pages; i++) {
    const size = Math.ceil(left / (pages - i)); left -= size;       // pages share the plants evenly
    const page = [];
    for (let r = 0, rest = size; r < rows; r++) { const n = Math.floor(rest / (rows - r)); rest -= n; page.push(n); } // the lower shelf takes the odd one
    plan.push(page);
  }
  return plan;
}
function fitShelf(shelf) {
  if (!shelf) return;
  hideShelfBubble(true);
  const track = shelf.querySelector('.shelf-track'), sill = shelf.closest('.sill');
  const pots = [...shelf.querySelectorAll('.shelf-pot')];
  const focused = pots.find(a => a === document.activeElement);
  const pageWas = shelf.classList.contains('tiers') && shelf.clientWidth ? Math.round(shelf.scrollLeft / shelf.clientWidth) : 0;
  if (track && track.querySelector('.shelf-page')) track.replaceChildren(...pots);   // back to one line before measuring
  sill?.querySelector('.shelf-dots')?.remove();
  sill?.classList.remove('two-shelves');
  shelf.classList.remove('names-hidden', 'tiers');
  shelf.classList.add('measuring');
  const widths = pots.map(a => Math.min(SHELF_SLOT.max, Math.max(SHELF_SLOT.min, Math.ceil(a.querySelector('.shelf-name')?.scrollWidth || 0) + 8)));
  shelf.classList.remove('measuring');
  const total = widths.reduce((sum, w) => sum + w, 0) + SHELF_SLOT.gap * Math.max(0, pots.length - 1) + SHELF_SLOT.pad;
  const width = shelf.clientWidth;
  const fits = width > 0 && total <= width;
  shelf.classList.toggle('names-hidden', !fits);
  pots.forEach((a, i) => { if (fits) a.style.setProperty('--slot', widths[i] + 'px'); else a.style.removeProperty('--slot'); });
  if (fits || !track || !sill || width <= 0) return;
  const plan = shelfPlan(pots.length, width);
  let next = 0;
  track.replaceChildren(...plan.map(rows => {
    const pitch = Math.min(SHELF_TIER.wide, Math.floor((width - SHELF_TIER.side * 2) / Math.max(...rows) * 100) / 100);
    const page = h('div', { class: 'shelf-page' }, rows.map((n, r) =>
      h('div', { class: 'shelf-row' + (r < rows.length - 1 ? ' upper' : '') }, pots.slice(next, next += n))));
    page.style.setProperty('--pitch', pitch + 'px');
    return page;
  }));
  shelf.classList.add('tiers');
  sill.classList.toggle('two-shelves', plan[0].length > 1);
  shelf.style.setProperty('--shelf-w', width + 'px');
  if (plan.length > 1) {
    // Which page she is on, drawn on the cream sill: dots, or a short bar when there are too many pages for dots.
    const dots = plan.length <= SHELF_TIER.dots
      ? h('div', { class: 'shelf-dots', 'aria-hidden': 'true' }, plan.map(() => h('span')))
      : h('div', { class: 'shelf-dots bar', 'aria-hidden': 'true' }, h('span'));
    sill.append(dots);
    const mark = () => {
      const w = shelf.clientWidth || 1, last = plan.length - 1;
      if (dots.classList.contains('bar')) dots.firstChild.style.transform = `translateX(${Math.max(0, Math.min(1, shelf.scrollLeft / (w * last))) * (dots.clientWidth - dots.firstChild.offsetWidth)}px)`;
      else { const on = Math.max(0, Math.min(last, Math.round(shelf.scrollLeft / w))); [...dots.children].forEach((d, i) => d.classList.toggle('on', i === on)); }
    };
    shelf._mark?.abort();
    shelf._mark = new AbortController();
    shelf.addEventListener('scroll', mark, { passive: true, signal: shelf._mark.signal });
    shelf.scrollLeft = Math.min(pageWas, plan.length - 1) * width;
    mark();
  } else shelf._mark?.abort();
  focused?.focus({ preventScroll: true });
}
let shelfBubble = null;
function hideShelfBubble(now = false) {
  const b = shelfBubble; shelfBubble = null;
  if (!b) return;
  clearTimeout(b._timer);
  document.removeEventListener('pointerdown', b._away, true);
  b.el.closest('.shelf')?.removeEventListener('scroll', b._away);
  b.pot.classList.remove('peeking');
  if (now || reduceMotion() || !b.bubble.animate) { b.bubble.remove(); return; }
  b.bubble.classList.add('leaving');
  b.bubble.animate([{ opacity: 1, transform: 'translate(-50%, 0) scale(1)' }, { opacity: 0, transform: 'translate(-50%, 4px) scale(.96)' }],
    { duration: 150, easing: 'ease-in', fill: 'forwards' }).finished.then(() => b.bubble.remove(), () => b.bubble.remove());
}
function peekShelfPot(e) {
  const pot = e.currentTarget, shelf = pot.closest('.shelf');
  if (!shelf?.classList.contains('names-hidden') || e.detail === 0) return;   // names showing, or a keyboard press: just open it
  if (shelfBubble?.pot === pot) { hideShelfBubble(true); return; }            // second tap opens the plant
  e.preventDefault();
  hideShelfBubble(true);
  const sill = shelf.closest('.sill'), name = pot.querySelector('.shelf-name')?.textContent || '';
  const wrap = pot.querySelector('.potwrap') || pot;
  const bubble = h('div', { class: 'shelf-bubble', 'aria-hidden': 'true', onclick: () => { hideShelfBubble(true); location.hash = pot.getAttribute('href'); } },
    h('span', { text: name }));
  sill.append(bubble);
  const sr = sill.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
  const center = wr.left + wr.width / 2 - sr.left;
  const half = Math.min(bubble.offsetWidth, sr.width - 16) / 2;
  const x = Math.max(8 + half, Math.min(sr.width - 8 - half, center));           // keep it inside the band
  bubble.style.left = x + 'px';
  bubble.style.top = (wr.top - sr.top - bubble.offsetHeight - 6) + 'px';
  bubble.style.setProperty('--tip', (center - x) + 'px');                        // the little tail still points at the pot
  pot.classList.add('peeking');
  if (!reduceMotion() && wrap.animate) {
    wrap.animate([{ transform: 'none' }, { transform: 'translateY(-5px) rotate(-4deg) scale(1.04)', offset: .3 },
      { transform: 'translateY(-2px) rotate(3deg) scale(1.02)', offset: .6 }, { transform: 'rotate(-1deg)', offset: .82 }, { transform: 'none' }],
      { duration: 520, easing: 'ease-out' });
    bubble.animate([{ opacity: 0, transform: 'translate(-50%, 8px) scale(.85)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)' }],
      { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1.25)' });
  }
  const b = { pot, el: wrap, bubble };
  b._away = ev => { if (ev.type === 'scroll' || !(pot.contains(ev.target) || bubble.contains(ev.target))) hideShelfBubble(); };
  b._timer = setTimeout(() => hideShelfBubble(), 3500);
  document.addEventListener('pointerdown', b._away, true);
  shelf.addEventListener('scroll', b._away, { passive: true });
  shelfBubble = b;
}

let shelfWidth = 0;
window.addEventListener('resize', () => {
  placeTabGlass(false);
  const shelf = document.querySelector('#main .shelf');
  if (shelf && shelf.clientWidth !== shelfWidth) { shelfWidth = shelf.clientWidth; fitShelf(shelf); }
});
document.fonts?.ready.then(() => { placeTabGlass(false); fitShelf(document.querySelector('#main .shelf')); }); // measured in the real font

function viewToday(previous) {
  const wrap = h('div', { class: 'view today' });
  const plantsSection = () => { // 1.20: her plants, always on Home
    const col = h('section', { class: 'collection home-plants', id: 'home-plants', 'aria-labelledby': 'h-plants' });
    return { col, stop: buildCollection(col) };
  };
  if (!activePlants().length) {
    wrap.append(h('header', { class: 'page-head' }, h('h1', { class: 'greet', text: greeting() })));
    const note = noteCard(); if (note) wrap.append(h('div', { class: 'pad' }, note));
    const banner = installBanner(); if (banner) wrap.append(h('div', { class: 'pad' }, banner));
    wrap.append(emptyState());
    if (state.plants.length) { const { col, stop } = plantsSection(); wrap.append(col); state.leave = stop; } // only archived plants
    return wrap;
  }
  const rows = new Map();
  todayRows.set(wrap, rows);
  function row(p, key, create) {
    let slots = rows.get(p);
    if (!slots) rows.set(p, slots = new Map());
    const node = previous?.get(p)?.get(key) || create();
    slots.set(key, node);
    return node;
  }
  const { observer, draw } = plantArtwork(wrap);
  const t = todayKey();
  const items = activePlants().map(p => ({ p, d: daysUntil(p) }));
  const { done, pending, tasks } = dailyCare(items, t);
  const shelfOrder = tasks.filter(x => x.type === 'water');
  const due = shelfOrder.filter(x => x.d <= 0 && !checkSoilFirst(x.p));
  const sky = state.renderedSky = skyNow();
  const band = h('section', { class: 'sill ' + sky + (sky === 'daylight' ? ' ' + skyTone() : ''), 'aria-label': 'Your windowsill' },
    h('div', { class: 'sill-head' },
      h('div', null,
        h('p', { class: 'sill-date', text: fmt(t, { weekday: 'long', month: 'long', day: 'numeric' }) }),
        h('h1', { class: 'greet', text: greeting() }),
        h('p', { class: 'sill-note', text: dailyLine(t) })),
      careRing(done, pending.length)),
    h('div', { class: 'shelf' }, h('div', { class: 'shelf-track' },
      shelfOrder.map(({ p, d }, i) => row(p, 'shelf', () => h('a', { class: 'shelf-pot' + (d < 0 && !checkSoilFirst(p) ? ' late' : ''), 'data-id': p.id, href: `#/plant/${encodeURIComponent(p.id)}`, onclick: peekShelfPot,
        'aria-label': `${p.name}. ${dueText(d, p)}. ${needsSoilCheck(p) ? 'Last watering unknown.' : gaugeText(p)}` },
        (i < 6 ? potEl : draw)(p, { badge: d <= 0 && !checkSoilFirst(p) }), h('span', { class: 'shelf-name', text: p.sample ? p.name.replace(/^Example:\s*/, '') : p.name })))))),
    h('div', { class: 'ledge', 'aria-hidden': 'true' }), birthdayLeaves());
  wrap.append(band);
  const note = noteCard(); if (note) wrap.append(h('div', { class: 'pad' }, note));
  const banner = safariMode() ? safariNotice() : (installBanner() || backupNudge());
  if (banner) wrap.append(h('div', { class: 'pad' }, banner));
  const needs = h('section', { class: 'section', 'aria-labelledby': 'h-needs' },
    h('div', { class: 'section-head' }, h('h2', { id: 'h-needs', text: 'Today’s care' }),
      due.length >= 2 ? h('button', { class: 'btn water small water-all', type: 'button', onclick: () => waterAll(due.map(x => x.p)) }, `Water all (${due.length})`) : null));
  const leftOut = shelfOrder.filter(x => x.d <= 0 && checkSoilFirst(x.p));
  // 1.16: say who Water all skips, and why. 1.22: in plain words, on the page (it was a fold named "Water all leaves out 1 plant").
  if (due.length >= 2 && leftOut.length) {
    const names = leftOut.map(x => x.p.name), one = names.length === 1;
    needs.append(h('p', { class: 'left-out muted', text: `${listWords(names)} ${one ? 'is' : 'are'} not included. Check ${one ? 'its' : 'their'} soil first.` }));
  }
  if (pending.length) {
    // 1.22: no swipe hint (every swipe has a button; and from its 4th day the hint was null, which append() wrote as the word "null")
    needs.append(
      h('ul', { class: 'rows care-list group' }, pending.map(task => task.c ? careTask(task, draw) : row(task.p, task.type, () => careTask(task, draw)))));
    wrap.append(needs);
  } else {
    // 1.20: nothing to do is one quiet line, not a section: her plants below fill the screen. Logan: it pops in when
    // Home opens, then glides away (once per visit; reduced motion keeps it still and on screen).
    if (state.calmSeen !== todayKey()) {
      const calm = calmCard(done);
      wrap.append(calm);
      setTimeout(() => playCalm(calm), 0);
    }
  }

  const repots = repotSeason() ? activePlants().filter(p => diffDays(lastOf(p, 'repot') || p.acquiredDate, t) >= 365) : [];
  if (repots.length) wrap.append(h('section', { class: 'section', 'aria-labelledby': 'h-repot' }, h('h2', { id: 'h-repot', text: 'Spring repotting check' }),
    h('ul', { class: 'rows compact' }, repots.map(p => h('li', null, h('a', { class: 'row-link small', href: `#/plant/${encodeURIComponent(p.id)}` }, thumbEl(p, 'thumb sm', draw),
      h('span', { class: 'row-text' }, h('span', { class: 'row-name', text: p.name }), h('span', { class: 'row-sub', text: 'Check if it needs a bigger pot' }))))))));

  // 1.21: Coming up is one grouped list. The day sits at the end of each row (no heading above every row).
  const coming = h('section', { class: 'section', 'aria-labelledby': 'h-coming' }, h('h2', { id: 'h-coming', text: 'Coming up' }));
  const comingList = h('ul', { class: 'rows compact group coming-list' });
  let any = false;
  for (let i = 1; i <= 7; i++) {
    const day = tasks.filter(x => x.d === i);
    if (!day.length) continue;
    any = true;
    const key = addDays(t, i);
    const when = i === 1 ? 'Tomorrow' : (i === 7 ? 'Next ' : '') + fmt(key, { weekday: 'short' }); // 1.29.0: a week from today is "Next Tue", not today's own name
    comingList.append(...day.map(({ p, type }) => row(p, 'upcoming-' + type + i, () => h('li', { 'data-day': key }, h('a', { class: 'row-link small', href: `#/plant/${encodeURIComponent(p.id)}` }, thumbEl(p, 'thumb sm', draw),
      h('span', { class: 'row-text' }, h('span', { class: 'row-name', text: p.name }), h('span', { class: 'row-sub', text: ({ water: needsSoilCheck(p) ? 'Check soil' : 'Water', feed: 'Feed', check: 'Check-up' })[type] + (p.room ? ' · ' + p.room : '') })),
      h('span', { class: 'row-when' }, h('span', { 'aria-hidden': 'true', text: when }), h('span', { class: 'sr-only', text: i === 1 ? 'Tomorrow' : fmtLong(key) })))))));
  }
  coming.append(comingList);
  if (any) wrap.append(coming);
  const { col, stop } = plantsSection();
  wrap.append(col);
  if (observer) wrap.querySelectorAll('.pending-art').forEach(slot => observer.observe(slot));
  state.leave = () => {
    stop();
    observer?.disconnect();
    wrap.querySelectorAll('img[data-photo-id]').forEach(img => photoIO?.unobserve(img));
  };
  // A reused image may still be waiting for its first intersection.
  if (previous) wrap.querySelectorAll('img[data-photo-id]').forEach(img => photoIO?.observe(img));
  previous = null;
  return wrap;
}

function emptyState() {
  const demo = { id: 'empty-demo', speciesKey: 'monstera', log: [{ type: 'water', date: todayKey() }], waterEveryDays: 9 };
  if (safariMode()) return h('div', { class: 'empty' },
    h('div', { class: 'empty-art' }, trustedSVG(potMarkup(demo), 'potwrap big')),
    h('h2', { text: 'First, put Windowsill on your Home Screen' }),
    h('p', { class: 'muted', text: 'It then opens like a normal app and keeps your plants safe.' }),
    iosInstallSteps(),
    h('p', { class: 'muted small', text: "Plants added here in Safari won't appear in the installed app." }),
    h('button', { type: 'button', class: 'btn secondary', onclick: addToCollection }, icon('plus'), 'Add your first plant'),
    h('button', { class: 'link-btn', type: 'button', onclick: loadExamples }, 'Try with example plants'));
  return h('div', { class: 'empty' },
    h('div', { class: 'empty-art' }, trustedSVG(potMarkup(demo), 'potwrap big')),
    h('h2', { text: 'Your windowsill is empty' }),
    h('p', { class: 'muted', text: 'Add the plants you have, and Windowsill will tell you who needs water and when.' }),
    h('button', { type: 'button', class: 'btn primary', onclick: addToCollection }, icon('plus'), 'Add your first plant'),
    h('button', { class: 'link-btn', type: 'button', onclick: loadExamples }, 'Try with example plants'));
}

async function loadExamples() {
  if (inFlight.has('examples') || state.plants.some(p => p.sample)) return;
  inFlight.add('examples');
  try {
    const t = todayKey(), list = [];
    const specs = [['Example: Monty', 'monstera', 'Living room', 2], ['Example: Penny', 'pothos', 'Kitchen', 0], ['Example: Fern', 'boston-fern', 'Bathroom', -2], ['Example: Sid', 'snake-plant', 'Bedroom', -5]];
    for (const [name, key, room, lateBy] of specs) {
      const sp = CARE_BY_KEY[key];
      const p = normalizePlant({ id: uid(), name, speciesKey: key, room, light: sp.light, waterEveryDays: sp.waterEveryDays, feedEveryDays: sp.feedEveryDays, potSize: 'Medium', acquiredDate: addDays(t, -120), notes: 'This is an example plant. Remove it in Settings.', sample: true, log: [] });
      const last = addDays(t, -(interval(p) + lateBy));
      p.log.push({ type: 'water', date: addDays(last, -interval(p)) }, { type: 'feed', date: addDays(t, -20) }, { type: 'water', date: last });
      list.push(p);
    }
    try { await DB.putPlants(list); } catch (e) { saveFailed(e); return; }
    state.plants.push(...list);
    render(); updateBadge();
    toast('Added 4 example plants');
  } finally { inFlight.delete('examples'); }
}

/* ---------------- Views: Plants ---------------- */
function collectionPrefs() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem('ws-collection')); } catch {}
  return {
    room: typeof saved?.room === 'string' ? saved.room : null,
    layout: saved?.layout === 'list' ? 'list' : 'grid',
    sort: ['recent', 'water'].includes(saved?.sort) ? saved.sort : 'name',
    q: '', status: 'all', top: 0, limit: 24
  };
}

// 1.24.1: a floating card (round on every corner, clear of the screen edges). Choices sit in grouped lists:
// a null entry starts a new group, and Delete always gets its own. A choice may carry a hint line (5th value).
function collectionSheet(title, choices) {
  const groups = [[]];
  for (const c of choices) {
    if (!c) { groups.push([]); continue; }
    if (c[1] === 'trash' && groups[groups.length - 1].length) groups.push([]);
    groups[groups.length - 1].push(c);
  }
  const sheet = h('dialog', { class: 'collection-sheet', 'aria-label': title },
    h('span', { class: 'sheet-grip', 'aria-hidden': 'true' }),
    h('h2', { text: title, tabindex: '-1', autofocus: true }),
    groups.filter(g => g.length).map(g => h('div', { class: 'sheet-list' },
      g.map(([text, glyph, run, selected, hint], i) => h('button', { type: 'button', class: 'sheet-choice' + (glyph === 'trash' ? ' delete-plant' : ''),
        'aria-pressed': selected == null ? null : String(selected),
        'aria-label': hint ? text : null, 'aria-describedby': hint ? 'sheet-hint-' + i : null, // the name stays the label; the hint is its description
        onclick: () => { sheet.close(); run(); } },
        icon(glyph), h('span', { class: 'sheet-words' }, h('span', { class: 'sheet-label', text }), hint ? h('span', { class: 'sheet-hint', id: 'sheet-hint-' + i, text: hint }) : null),
        selected ? icon('check') : null)))),
    h('button', { type: 'button', class: 'btn secondary wide', onclick: () => sheet.close() }, 'Cancel'));
  sheet.addEventListener('click', e => {
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) sheet.close();
  });
  sheet.addEventListener('close', () => { sheet.remove(); setTimeout(drawUpdateBanner, 0); }, { once: true });
  (document.querySelector('.collection') || document.querySelector('#main > .view') || document.body).append(sheet);
  sheet.showModal();
}
const actionSheet = collectionSheet;

function addToCollection() {
  collectionSheet('Add a plant', [
    ['Identify with camera', 'scan', () => go('#/scan'), null, 'Take a photo to find its name'],
    ['Search plant library', 'search', () => { state.focusField = 'f-species'; go('#/add'); }, null,
      'Pick from ' + CARE_LIBRARY.filter(sp => !sp.generic).length.toLocaleString('en-US') + ' kinds of plants'],
    ['Add manually', 'plus', () => { state.focusField = 'f-name'; go('#/add'); }, null, 'Type its name yourself'],
    null,
    ['Look up a plant', 'plants', () => go('#/guide'), null, 'See its care and pet safety without adding it']
  ]);
}

async function toggleFavorite(p) {
  const previous = p.favorite;
  p.favorite = !previous;
  try { await savePlant(p); }
  catch (e) { p.favorite = previous; saveFailed(e); return; }
  render(false);
  toast(p.favorite ? 'Added to favorites' : 'Removed from favorites');
}

async function confirmPlantDeletion(p) {
  const ok = await ask({
    title: 'Delete ' + p.name + '?',
    body: 'This permanently removes the plant, its photos, care history and check-ups. This cannot be undone.',
    confirmLabel: 'Delete plant', danger: true
  });
  if (!ok) return;
  try { await DB.deletePlantAndPhotos(p.id, p._rev); }
  catch (e) {
    if (['NotFoundError', 'InvalidStateError'].includes(e.name)) saveFailed(e);
    else toast('Couldn’t delete ' + p.name + '. Please try again.');
    return;
  }
  [p.photoId, p.thumbId, ...p.growth.map(g => g.id)].forEach(forgetPhoto);
  state.plants = state.plants.filter(plant => plant.id !== p.id);
  profileViews.delete(p.id);
  if (state.doctor?.plantId === p.id) state.doctor = docFresh();
  try {
    if (JSON.parse(localStorage.getItem(PLANT_DRAFT_KEY))?.for === p.id) localStorage.removeItem(PLANT_DRAFT_KEY);
    if (JSON.parse(localStorage.getItem(DOC_DRAFT))?.plantId === p.id) clearDoctorDraft();
  } catch { /* Local storage may be unavailable. */ }
  updateBadge();
  toast(p.name + ' deleted');
  if (['plants', 'today'].includes(route().name)) render(false);
  else if (route().id === p.id) goReplace(sectionHome());
}

/* Archive (1.17): gifted, lost or no longer tracked. The plant keeps its history and photos but leaves Today, the ring,
 * the badge, the sitter sheet and the calendar. Open follow-ups stay saved and come back with the plant. */
function archivePlantButton(p, cls) {
  return p.archived
    ? h('button', { type: 'button', class: cls + ' archive-plant', onclick: () => restorePlant(p) }, icon('plants'), 'Restore plant')
    : h('button', { type: 'button', class: cls + ' archive-plant', onclick: () => archivePlant(p) }, icon('plants'), 'Archive plant');
}
async function setArchived(p, value, msg) {
  const prev = p.archived;
  const put = v => { if (v) p.archived = v; else delete p.archived; };
  put(value);
  try { await savePlant(p); } catch (e) { put(prev); render(false); saveFailed(e); return false; }
  updateBadge();
  if (route().name === 'edit') goReplace('#/plant/' + encodeURIComponent(p.id)); else render(false);
  toast(msg, { label: 'Undo', fn: async () => {
    const cur = p.archived; put(prev);
    try { await savePlant(p); } catch (e) { put(cur); saveFailed(e); return; }
    render(false); updateBadge(); toast('Undone');
  } });
  return true;
}
/* Identify again (1.18): a new scan for a plant she has. Shows current and proposed values side by side; the species
 * changes, the plant (log, photos, due dates, follow-ups) stays. The new care schedule is opt-in, because it moves the
 * next watering. A dated "Identified again" entry goes in History, and Undo puts everything back. */
async function reidentify(p, m) {
  if (!p) return;
  const sp = m.care.sp, old = CARE_BY_KEY[p.speciesKey];
  const oldName = old && !old.generic ? old.name : p.sci || (old ? old.groupLabel : 'Not identified');
  const newName = m.lib ? m.lib.name : m.common || m.sci;
  const plan = tuneCare(sp, { potSize: p.potSize, plantStage: p.plantStage, light: p.light });
  const rowFor = (label, now, next) => h('div', { class: 'reid-row' }, h('dt', { text: label }),
    h('dd', null, h('span', { text: 'Now: ' + now }), h('span', { class: 'reid-new', text: 'New: ' + next })));
  const useCare = h('input', { type: 'checkbox', id: 'reid-care' });
  const res = await ask({ title: `Update ${p.name}?`, content: [
    h('dl', { class: 'reid-compare' },
      rowFor('Species', oldName, newName), rowFor('Botanical', p.sci || old?.botanical || 'Not set', m.sci),
      rowFor('Water every', plural(p.waterEveryDays, 'day'), plural(plan.waterEveryDays, 'day')),
      rowFor('Pets', old ? petText(old, p.idScore) : 'Not known', petText(sp, m.score))),
    m.score < WEAK_ID ? h('p', { class: 'scan-note', text: 'This is a weak match. Check the photos before you update.' }) : null,
    h('label', { class: 'choice', for: 'reid-care' }, useCare, h('span', { text: 'Also use its care schedule. This changes the next watering date.' })),
    h('p', { class: 'muted small', text: 'Its name, photos, history, watering dates and check-ups stay as they are.' })],
    collect: () => ({ care: useCare.checked }), confirmLabel: 'Update plant' });
  if (!res) return;
  const keys = ['speciesKey', 'sci', 'idScore', 'waterEveryDays', 'feedEveryDays', 'log'];
  const prev = Object.fromEntries(keys.map(k => [k, p[k]]));
  const entry = { type: 'note', date: todayKey(), text: `Was ${oldName}, now ${newName}.`, tag: 'identified' };
  Object.assign(p, { speciesKey: sp.key, sci: m.sci, idScore: m.score, log: [...p.log, entry] },
    res.care ? { waterEveryDays: plan.waterEveryDays, feedEveryDays: plan.feedEveryDays } : {});
  const restore = vals => { for (const k of keys) if (vals[k] === undefined) delete p[k]; else p[k] = vals[k]; };
  try { await savePlant(p); } catch (e) { restore(prev); saveFailed(e); return; }
  updateBadge();
  returnTo('#/plant/' + encodeURIComponent(p.id));
  toast(`${p.name} is now ${newName}`, { label: 'Undo', fn: async () => {
    const cur = Object.fromEntries(keys.map(k => [k, p[k]]));
    restore(prev);
    try { await savePlant(p); } catch (e) { restore(cur); saveFailed(e); return; }
    render(false); updateBadge(); toast('Undone');
  } });
}
async function archivePlant(p) {
  const group = h('div', { class: 'choices', role: 'radiogroup', 'aria-label': 'Why are you archiving it?' },
    Object.entries(ARCHIVE_REASONS).map(([value, text]) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'archive', value }), h('span', { text }))));
  const reason = await ask({ title: `Archive ${p.name}?`, body: 'It leaves Today, reminders, the calendar and the sitter sheet. Its history and photos stay, and you can restore it any time.',
    content: [group], collect: () => group.querySelector('input:checked')?.value || { error: 'Choose a reason.', el: group.querySelector('input') },
    confirmLabel: 'Archive' });
  if (reason) setArchived(p, { date: todayKey(), reason }, `${p.name} archived`);
}
async function restorePlant(p) {
  if (!p.archived) return;
  const t = todayKey(), due = dueDate(p), open = p.checkups.filter(c => !c.outcome && c.followUp).length;
  const last = lastOf(p, 'water');
  const ok = await ask({ title: `Restore ${p.name}?`, body: [
    `It goes back on your windowsill and Today.`,
    needsSoilCheck(p) || due <= t ? (last ? `It was last watered ${fmtLong(last)}, so check the soil today.` : 'Check the soil today to start its schedule.')
      : `Next soil check: ${fmtLong(due)}.`,
    ...(open ? [`${plural(open, 'check-up follow-up')} will show again when due.`] : [])], confirmLabel: 'Restore' });
  if (ok) setArchived(p, null, `${p.name} is back`);
}

function deletePlantButton(p, cls) {
  return h('button', { type: 'button', class: cls + ' delete-plant', onclick: () => confirmPlantDeletion(p) },
    icon('trash'), 'Delete plant');
}

function plantActions(p) {
  const id = encodeURIComponent(p.id);
  collectionSheet(p.name, [
    ['Water', 'water', () => logAction(p, 'water')],
    ...(growingSeason() ? [['Feed', 'feed', () => logAction(p, 'feed')]] : []), // 1.20.2: out of season it lives in the plant's More, like the tiles
    ['Start check-up', 'doctor', () => go('#/doctor/plant/' + id)],
    [hasPhoto(p) ? 'Change cover photo' : 'Add cover photo', 'camera', () => { state.focusField = 'photo-select'; go('#/edit/' + id); }],
    ['Edit plant', 'edit', () => go('#/edit/' + id)],
    [p.favorite ? 'Remove from favorites' : 'Add to favorites', 'heart', () => toggleFavorite(p)],
    p.archived ? ['Restore plant', 'plants', () => restorePlant(p)] : ['Archive plant', 'plants', () => archivePlant(p)],
    ['Delete plant', 'trash', () => confirmPlantDeletion(p)]
  ]);
}

// 1.20 (Logan): a plant named just by its type ("Spider Plant", or an alias like "Zebra plant") doesn't repeat the type underneath.
/* 1.25.1: a name Windowsill fills in is never one she already has: a second pothos is "Pothos 2". */
function freshPlantName(base, exceptId) {
  const taken = new Set(state.plants.filter(p => p.id !== exceptId).map(p => String(p.name || '').trim().toLowerCase()));
  let name = base, n = 1;
  while (taken.has(name.toLowerCase())) name = base.slice(0, 37) + ' ' + ++n;
  return name;
}
function namedAsType(p) {
  const sp = CARE_BY_KEY[p.speciesKey];
  if (!sp || sp.generic) return false;
  const n = foldText(p.name).replace(/ \d+$/, ''); // "Pothos 2" is still named by its type (1.25.1)
  return !!n && [sp.name, sp.botanical, ...(sp.aliases || [])].some(x => foldText(x) === n);
}
function collectionCard({ p, d, recovery, needs }, draw) {
  const status = p.archived ? 'archived' : d < 0 ? (checkSoilFirst(p) ? 'attention' : 'overdue') : d === 0 ? 'due' : needs ? 'attention' : 'ready'; // "Check soil" is never red (1.15.14)
  const source = state.filter.layout === 'grid' && p.photoId ? [p.photoId, null] : thumbOf(p);
  const image = hasPhoto(p) ? photoImg(...source, { class: 'card-img', alt: '', loading: 'lazy' })
    : h('span', { class: 'card-img card-pot' }, draw(p));
  const link = h('a', { class: 'card', href: '#/plant/' + encodeURIComponent(p.id), draggable: 'false' },
    image,
    h('span', { class: 'card-body' },
      h('span', { class: 'card-name', text: p.name }),
      h('span', { class: 'card-room', text: [p.room, p.sample ? 'Example' : ''].filter(Boolean).join(' · ') || (namedAsType(p) ? '' : CARE_BY_KEY[p.speciesKey]?.name || '') }),
      h('span', { class: 'card-due ' + status, text: p.archived ? ARCHIVE_REASONS[p.archived.reason] + ' · archived' : d > 0 && needs ? needs : dueText(d, p) }),
      recovery && !(d > 0 && needs === 'Check-up due') ? h('span', { class: 'recovering' }, icon('doctor'), 'Recovering') : null), // one signal (1.18.4)
    p.favorite ? h('span', { class: 'marked', 'aria-label': 'Favorite', role: 'img' }, icon('heart')) : null);
  const more = h('button', { type: 'button', class: 'plant-more', 'aria-label': 'Actions for ' + p.name,
    'aria-haspopup': 'dialog', onclick: () => plantActions(p) }, icon('more'));
  return h('div', { class: 'plant-item', role: 'listitem' }, link, more);
}

// One long-press handler for the entire grid. Leave scrolling and taps native.
function collectionPress(grid) {
  let timer, origin, held;
  function cancel() { clearTimeout(timer); origin = null; }
  grid.addEventListener('pointerdown', e => {
    cancel();
    held = null;
    const card = e.target.closest('.card');
    if (!card || !e.isPrimary || e.button !== 0) return;
    origin = e;
    timer = setTimeout(() => {
      if (!card.isConnected || grid.closest('.collection').querySelector('dialog[open]')) return;
      held = card;
      card.nextElementSibling.click();
    }, 500);
  });
  grid.addEventListener('pointermove', e => {
    if (origin && Math.hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) > 9) cancel();
  });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave']) grid.addEventListener(event, cancel);
  grid.addEventListener('contextmenu', e => { if (e.pointerType === 'touch' || held) e.preventDefault(); });
  grid.addEventListener('click', e => {
    if (held?.contains(e.target)) { e.preventDefault(); held = null; }
  }, true);
  return cancel;
}

// 1.20: Today and Plants are one Home screen. The plant collection is a section of it (`#home-plants`);
// #/plants opens Home scrolled to it. Returns the cleanup for state.leave.
const COLLECTION_TOOLS_FROM = 9;
function buildCollection(wrap) {
  const f = state.filter, count = state.plants.length;
  // 1.22: a small windowsill needs no search, sort, view switch or room chips. They appear from 9 plants, and stay
  // whenever one of them is in use (a search, a filter, list view, an archive to reach).
  const tools = count >= COLLECTION_TOOLS_FROM || !!(f.q || f.room) || f.status !== 'all' || f.sort !== 'name' || f.layout === 'list' || state.plants.some(p => p.archived);
  const summary = h('p', { class: 'muted', 'aria-live': 'polite' });
  const button = (label, glyph, run, cls = '') => h('button', { type: 'button', class: 'glass-control ' + cls,
    'aria-label': label, onclick: run }, icon(glyph));
  const layouts = ['grid', 'list'].map(mode => button(mode === 'grid' ? 'Grid view' : 'List view', mode,
    () => { if (mode !== f.layout) { f.layout = mode; refresh(); } }));
  wrap.append(h('header', { class: 'page-head with-action' },
    h('div', null, h('h2', { id: 'h-plants', text: 'Your plants' }), summary),
    count && tools ? h('div', { class: 'layout-toggle', role: 'group', 'aria-label': 'Collection view' }, layouts) : null,
    !count ? button('Add plant', 'plus', addToCollection, 'collection-add')
      : h('button', { type: 'button', class: 'btn secondary collection-add worded', 'aria-label': 'Add plant', onclick: addToCollection }, icon('plus'), tools ? 'Add' : 'Add plant'))); // 1.22.1: the word stays when the tools appear
  if (!count) {
    f.top = 0; f.q = ''; f.status = 'all'; f.room = null;
    wrap.append(h('section', { class: 'collection-welcome' },
      h('div', { class: 'welcome-art', 'aria-hidden': 'true' }, potEl(normalizePlant({ id: 'welcome', name: 'Fern', speciesKey: 'pothos' }))),
      h('h2', { text: 'Grow your windowsill' }),
      h('p', { class: 'muted', text: 'Start with a photo, choose a plant from the library, or set your own care schedule.' }),
      h('button', { type: 'button', class: 'btn primary', onclick: addToCollection }, icon('plus'), 'Add your first plant')));
    return () => {};
  }
  const rs = rooms();
  if (!rs.includes(f.room)) f.room = null;
  const today = todayKey(), season = growingSeason();
  const entries = state.plants.map((p, position) => {
    const sp = CARE_BY_KEY[p.speciesKey];
    const follow = p.checkups.filter(c => c.followUp && !c.outcome);
    const needs = follow.some(c => c.followUp <= today) ? 'Check-up due' :
      season && p.feedEveryDays && feedDays(p) <= 0 ? 'Feed today' : '';
    return { p, position, d: daysUntil(p), recovery: !!follow.length, needs,
      added: p.addedAt || Date.parse(p.acquiredDate),
      search: foldText([p.name, p.room, p.sci, sp?.name, sp?.botanical, ...(sp?.aliases || [])].join(' ')) };
  });
  const input = h('input', { id: 'plant-search', class: 'input', type: 'search', placeholder: 'Search plants',
    'aria-label': 'Search plants', value: f.q, autocomplete: 'off', oninput: () => { f.q = input.value; refresh(); } });
  const sorts = [['name', 'Alphabetical', 'list'], ['recent', 'Recently added', 'calendar'], ['water', 'Next watering', 'water']];
  const archivedCount = state.plants.filter(p => p.archived).length;
  if (f.status === 'archived' && !archivedCount) f.status = 'all';
  const filters = [['all', 'All plants', 'plants'], ['favorites', 'Favorites', 'heart'], ['due', 'Needs care', 'today'], ['recovery', 'Recovering', 'doctor'],
    ...(archivedCount ? [['archived', 'Archived', 'plants']] : [])];
  const options = (choices, key) => choices.map(([value, label, glyph]) =>
    [label, glyph, () => { f[key] = value; refresh(); }, f[key] === value]);
  const sort = button('Sort and filter', 'filter', () => collectionSheet('Sort and filter',
    [...options(sorts, 'sort'), null, ...options(filters, 'status')]));
  const roomsBar = h('div', { class: 'room-strip', role: 'group', 'aria-label': 'Filter by room' });
  const roomButtons = [null, ...rs].map(room => h('button', { type: 'button', class: 'chip',
    onclick: () => { f.room = room; refresh(); } }, room || 'All rooms'));
  if (rs.length) roomsBar.append(...roomButtons);
  const grid = h('div', { class: 'grid', role: 'list', 'aria-label': 'Plant collection' });
  const more = h('button', { type: 'button', class: 'btn secondary load-plants', text: 'Show more plants', onclick: appendBatch });
  const clear = h('button', { type: 'button', class: 'link-btn', onclick: () => {
    const showArchived = clear.textContent === 'Show archived plants';
    f.room = null; input.value = f.q = ''; f.status = showArchived ? 'archived' : 'all'; refresh();
  } });
  wrap.append(...(tools ? [h('div', { class: 'collection-tools' }, h('div', { class: 'search' }, icon('search'), input), sort), roomsBar] : []), clear, grid, more);
  let matches, drawn, sortedBy, renderedLayout;
  const byName = new Intl.Collator(undefined, { numeric: true });
  const stopPress = collectionPress(grid);
  const art = plantArtwork(grid);
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(events => {
    if (events.some(e => e.isIntersecting) && more.isConnected && !more.hidden) appendBatch();
  }, { rootMargin: '360px' }) : null;
  function appendBatch(size, reusable) {
    const batch = matches.slice(drawn, drawn + (typeof size === 'number' ? size : 24));
    const cards = batch.map((entry, i) => reusable?.get(entry) ||
      collectionCard(entry, drawn + i < 6 ? potEl : art.draw));
    grid.append(...cards);
    if (art.observer) for (const card of cards) {
      const slot = card.querySelector('.pending-art');
      if (slot) art.observer.observe(slot);
    }
    drawn += batch.length;
    f.limit = Math.max(24, drawn);
    more.hidden = drawn >= matches.length;
    if (more.hidden) observer?.unobserve(more);
    else observer?.observe(more);
  }
  function cleanup() {
    stopPress();
    art.observer?.disconnect();
    observer?.disconnect();
    grid.querySelectorAll('img[data-photo-id]').forEach(img => photoIO?.unobserve(img));
  }
  function refresh(initial = false) {
    const { room, sort: order, layout, status } = f;
    const prefs = JSON.stringify({ room, sort: order, layout });
    if (prefs !== f.saved) {
      try { localStorage.setItem('ws-collection', prefs); f.saved = prefs; } catch {}
    }
    layouts.forEach((b, i) => b.setAttribute('aria-pressed', String(layout === (i ? 'list' : 'grid'))));
    // 1.20.2: only rooms with a plant in this list (her windowsill, or the archive under its filter) get a chip.
    const used = new Set(state.plants.filter(p => (status === 'archived') === !!p.archived).map(p => p.room.trim()));
    roomButtons.forEach((b, i) => { if (i) b.hidden = !used.has(rs[i - 1]); });
    roomsBar.hidden = !rs.some(x => used.has(x));
    if (f.room && !used.has(f.room)) { f.room = null; return refresh(initial); }
    roomButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(room === (rs[i - 1] || null))));
    sort.classList.toggle('active', order !== 'name' || status !== 'all');
    clear.hidden = status === 'all';
    clear.textContent = filters.find(x => x[0] === status)[1] + ' · Clear filters';
    const q = foldText(f.q);
    if (order !== sortedBy) {
      entries.sort((a, b) => (order === 'recent' ? b.added - a.added : order === 'water' ? a.d - b.d : 0)
        || byName.compare(a.p.name, b.p.name) || a.position - b.position);
      sortedBy = order;
    }
    const next = entries.filter(x => (!room || x.p.room.trim() === room) && (!q || x.search.includes(q)) &&
      (status === 'archived') === !!x.p.archived && (status === 'all' || status === 'archived' || (status === 'favorites' && x.p.favorite) ||
       (status === 'due' && (x.d <= 0 || x.needs)) || (status === 'recovery' && x.recovery)));
    const reuse = new Map();
    if (layout === renderedLayout && next.length) {
      if (matches.length === next.length && next.every((entry, i) => entry === matches[i])) return;
      // Only retain cards still in the first batch. Grid and list photos use different sizes.
      for (let i = 0; i < drawn; i++) reuse.set(matches[i], grid.children[i]);
    }
    const glide = !initial && !reduceMotion() && layout === renderedLayout ? new Map([...reuse.values()].filter(Boolean).map(el => [el, el.getBoundingClientRect()])) : null;
    cleanup();
    matches = next;
    renderedLayout = layout;
    const base = status === 'archived' ? archivedCount : count - archivedCount; // archived plants only show under their filter (1.17)
    summary.textContent = (matches.length === base ? plural(base, 'plant') : matches.length + ' of ' + base) + (status !== 'archived' && archivedCount ? ` · ${archivedCount} archived` : '');
    grid.classList.toggle('compact-list', layout === 'list');
    grid.replaceChildren();
    drawn = 0;
    appendBatch(initial ? f.limit : 24, reuse);
    if (reuse.size) grid.querySelectorAll('img[data-photo-id]').forEach(img => photoIO?.observe(img));
    if (!drawn) {
      // 1.20.1: with every plant archived, "No plants match these filters · Clear filters" led nowhere.
      const onlyArchived = status === 'all' && !room && !q && archivedCount === count;
      grid.append(h('p', { role: 'listitem', class: 'muted grid-empty', text: onlyArchived ? 'All your plants are archived.' : 'No plants match these filters.' }));
      clear.hidden = false;
      clear.textContent = onlyArchived ? 'Show archived plants' : 'Clear filters';
    }
    if (glide && document.activeElement !== input) { // 1.21: tiles that stay slide into place, new ones fade in
      for (const el of grid.children) {
        const was = glide.get(el), now = el.getBoundingClientRect();
        if (now.top > innerHeight) break;
        if (!was) el.animate?.([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
        else if (Math.abs(was.left - now.left) > 1 || Math.abs(was.top - now.top) > 1) el.animate?.([{ transform: `translate(${was.left - now.left}px,${was.top - now.top}px)` }, { transform: 'none' }], { duration: 340, easing: EASE });
      }
    } else if (!initial && document.activeElement !== input) revealContent(grid, { opacity: .8 }, 200);
  }
  refresh(true);
  requestAnimationFrame(() => {
    if (wrap.isConnected && f.room) roomsBar.scrollLeft = roomsBar.querySelector('[aria-pressed=true]').offsetLeft - 16;
  });
  return cleanup;
}

/* ---------------- Views: Plant detail ---------------- */
// Per-plant navigation stays local to this session, outside backups.
const profileViews = new Map();
function profileState(id) {
  if (!profileViews.has(id)) profileViews.set(id, { tab: 0, positions: [0, 0, 0], filter: '', gallery: 0, limit: 6 });
  return profileViews.get(id);
}
function profilePhotos(p) {
  return [...p.growth].sort((a, b) => a.date.localeCompare(b.date));
}
function profileImage(p, g, cls) {
  const src = g || { id: p.photoId, photo: p.photo };
  return photoImg(src.photo ? null : src.id, src.photo, {
    class: cls, alt: g ? p.name + ' on ' + fmtLong(g.date) : 'Photo of ' + p.name, loading: 'lazy'
  });
}

async function useProfilePhoto(p, g, dialog, button) {
  if (button.disabled) return;
  if (hasPhoto(p) && !await ask({ title: 'Replace profile photo?', body: 'The current profile photo will be replaced. Your growth gallery will stay intact.', confirmLabel: 'Replace' })) return;
  if (!dialog.isConnected || !p.growth.includes(g)) return;
  button.disabled = true;
  try {
    const blob = g.photo ? dataURLToBlob(g.photo) : (await DB.getPhoto(g.id)).blob;
    const { thumb } = await processPhoto(blob);
    if (!dialog.isConnected || !p.growth.includes(g)) return;
    // Independent records keep the profile intact when a gallery photo is deleted.
    const photoId = uid(), thumbId = uid(), date = todayKey();
    const gone = [p.photoId, p.thumbId].filter(Boolean);
    const fields = { photoId, thumbId, photo: null, thumb: null };
    await DB.putPlantAndPhotos({ ...p, ...fields }, [
      { id: photoId, plantId: p.id, kind: 'main', date, blob },
      { id: thumbId, plantId: p.id, kind: 'thumb', date, blob: thumb }
    ], gone);
    Object.assign(p, fields);
    gone.forEach(forgetPhoto);
    dialog.close();
    render(false);
    toast('Profile photo updated');
  } catch (e) { button.disabled = false; dialog.close(); saveFailed(e); }
}

function profileViewer(p, g) {
  const dialog = h('dialog', { class: 'profile-viewer', 'aria-label': 'View photo of ' + p.name },
    h('button', { class: 'icon-btn on-dark', type: 'button', 'aria-label': 'Close photo', onclick: () => dialog.close() }, icon('close')),
    profileImage(p, g, 'viewer-image'),
    h('strong', { text: g ? fmt(g.date, { month: 'long', day: 'numeric', year: 'numeric' }) : p.name }),
    g ? h('button', { class: 'btn secondary', type: 'button', onclick: e => useProfilePhoto(p, g, dialog, e.currentTarget) }, 'Use as profile photo') : null);
  dialog.onclose = () => dialog.remove();
  document.querySelector('.detail').append(dialog);
  dialog.showModal();
}
function photoButton(p, g, cls) {
  return h('button', { class: 'open-photo', type: 'button', onclick: () => profileViewer(p, g) }, profileImage(p, g, cls));
}
function photoComparison(p, photos) {
  const stage = h('div', { class: 'photo-stage' });
  const selectors = ['Before', 'After'].map((label, i) => h('select', { class: 'input', 'aria-label': label + ' photo' },
    photos.map((g, j) => h('option', { value: j, selected: j === (i ? photos.length - 1 : 0),
      text: (j + 1) + ' · ' + fmt(g.date, { month: 'short', day: 'numeric', year: 'numeric' }) }))));
  const range = h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': 'Reveal before photo',
    oninput: () => stage.style.setProperty('--split', range.value + '%') });
  function draw() {
    stage.querySelectorAll('img').forEach(img => photoIO?.unobserve(img));
    stage.replaceChildren(profileImage(p, photos[+selectors[1].value], 'after-image'),
      profileImage(p, photos[+selectors[0].value], 'before-image'), range);
  }
  selectors.forEach((select, i) => {
    select.onchange = () => {
      const other = selectors[1 - i];
      if (other.value === select.value) other.value = String((+select.value + 1) % photos.length);
      draw();
    };
  });
  draw();
  return h('div', { class: 'photo-compare' }, selectors.map((s, i) => h('label', null, i ? 'After' : 'Before', s)), stage);
}

/* Overview (1.15.13): one water card (status + Water + Still damp), quiet feed/light lines, round care tools,
   and Plant Doctor as one row. Everything from the old three tiles and five boxed buttons is still here. */
function profileStats(p) {
  if (p.archived) return h('section', { class: 'profile-stats pad', 'aria-label': 'Archived' },
    h('div', { class: 'water-card stat archived-card' },
      h('span', { class: 'stat-label' }, icon('plants'), 'Archived'),
      h('strong', { text: ARCHIVE_REASONS[p.archived.reason] }), h('small', { text: 'Since ' + fmtLong(p.archived.date) + '. No reminders while archived.' }),
      h('div', { class: 'water-row' }, h('button', { type: 'button', class: 'btn primary primary-action', onclick: () => restorePlant(p) }, 'Restore plant'))));
  const start = lastOf(p, 'water') || p.acquiredDate;
  const length = Math.max(1, diffDays(start, dueDate(p)));
  const d = daysUntil(p);
  const when = n => n < 0 ? dueText(n) : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + plural(n, 'day');
  const lower = t => t.charAt(0).toLowerCase() + t.slice(1);
  const [label, value, sub, bar] =
    needsSoilCheck(p) ? ['Water', 'Check soil ' + lower(isSnoozed(p) ? when(d) : 'Today'), 'Last watering unknown'] :
    d <= 0 && wetHold(p) ? ['Water', 'Check soil today', 'Too wet at its check-up'] :
    [isSnoozed(p) ? 'Recheck' : 'Water', when(d), isSnoozed(p) ? 'Still damp' : 'Every ' + plural(intervalOn(p, start), 'day'),
      h('progress', { max: length, value: Math.max(0, Math.min(length, length - d)), 'aria-label': 'Watering cycle elapsed' })];
  // Not due yet: a quiet link instead of the big blue button (1.18.3, Logan found it "in your face").
  const water = d > 0 ? h('button', { type: 'button', class: 'link-btn water-early', onclick: () => logAction(p, 'water') }, 'Watered it early? Log it')
    : checkSoilFirst(p) ? h('button', { type: 'button', class: 'btn water check-soil primary-action', onclick: () => checkSoil(p) }, 'Check soil') // 1.22: the button matches the headline
    : h('button', { type: 'button', class: 'btn water primary-action', onclick: () => logAction(p, 'water') }, icon('water'), 'Water');
  return h('section', { class: 'profile-stats pad', 'aria-label': 'Watering' },
    h('div', { class: 'water-card stat stat-water' },
      h('span', { class: 'stat-label' }, icon('water'), label), h('strong', { text: value }), h('small', { text: sub }), bar || null,
      h('div', { class: 'water-row' }, water,
        d <= 0 ? checkSoilFirst(p) ? h('button', { type: 'button', class: 'btn secondary still-damp water-instead', onclick: () => logAction(p, 'water') }, 'Water')
          : h('button', { type: 'button', class: 'btn secondary still-damp', onclick: () => snooze(p) }, 'Still damp') : null),
      h('details', { class: 'why' }, h('summary', { text: d <= 0 ? 'Why today?' : 'Why this date?' }),
        h('ul', { class: 'bullets' }, whyRows(p).map(text => h('li', { text }))),
        d > 0 || !checkSoilFirst(p) ? h('button', { type: 'button', class: 'link-btn', onclick: () => checkSoil(p) }, 'Record a soil check') : null)));
}

function profileFacts(p) {
  const feed = feedDays(p);
  const when = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + plural(n, 'day');
  // 1.22: a row that says "turn it on" does it when tapped (it used to point at Edit in words).
  const row = (glyph, title, sub, field) => h(field ? 'button' : 'div', { class: 'fact-row fact-' + glyph, ...(field ? { type: 'button', onclick: () => { state.focusField = field; go(`#/edit/${encodeURIComponent(p.id)}`); } } : {}) },
    icon(glyph), h('span', null, h('strong', { text: title }), sub ? h('small', { text: sub }) : null), field ? icon('next', 'ico chev') : null);
  return h('div', { class: 'profile-facts' },
    row('feed', feed == null ? 'No feeding reminders' : !growingSeason() ? 'No feeding until spring' : feed < 0 ? 'Feeding is due' : 'Feed ' + when(feed), // 1.22.2: no days-late count for feeding
      feed == null ? (p.archived ? '' : 'Tap to turn them on') : growingSeason() ? 'Every ' + plural(p.feedEveryDays, 'day') : 'Plants rest in the cooler months', feed == null && !p.archived ? 'f-feed' : null),
    row('sun', ({ 'bright indirect': 'Bright, indirect light' })[p.light] || LIGHT_LABEL[p.light] || 'Light not set', p.light ? '' : 'Set it in Edit'));
}

function profileDoctor(p) {
  const sec = h('section', { class: 'section profile-doctor' },
    p.archived ? null : h('a', { class: 'doctor-row', href: '#/doctor/plant/' + encodeURIComponent(p.id) }, icon('doctor'),
      h('span', null, h('strong', { text: 'Something wrong?' }), h('small', { text: 'Start a check-up with Plant Doctor' })), icon('next', 'ico chev')));
  const active = p.checkups.filter(c => !c.outcome && c.followUp).sort((a, b) => a.followUp.localeCompare(b.followUp));
  const last = p.checkups.at(-1);
  if (last && !last.outcome && !last.followUp) active.push(last);
  if (!active.length && last) sec.append(h('p', { class: 'muted small', text: 'See past check-ups in History.' }));
  for (const c of active) {
    const cause = CAUSE_BY_KEY[c.topCause];
    const todo = cause.steps.filter((_, i) => !c.checklistDone.includes(c.topCause + ':' + i));
    const photos = profilePhotos(p).filter(g => g.checkupId === c.id);
    const due = !c.followUp ? 'Saved plan' : c.followUp <= todayKey() ? 'Follow-up due' : 'Follow-up ' + fmtLong(c.followUp);
    const card = h('article', { class: 'plan-card' },
      h('button', { class: 'plan-link', type: 'button', onclick: () => openCheckup(p, c) },
        h('span', null, h('strong', { text: cause.title }), h('small', { text: due })), icon('next')),
      todo.length ? h('details', null, h('summary', { text: plural(todo.length, 'step') + ' remaining' }),
        h('ul', { class: 'bullets' }, todo.map(text => h('li', { text })))) : h('p', { text: 'All steps complete' }));
    if (c.followUp && c.followUp <= todayKey()) card.append(h('button', { class: 'link-btn', type: 'button', onclick: () => chooseOutcome(p, c) }, 'Log an update'));
    if (photos.length) card.append(h('div', { class: 'plan-photos' },
      (photos.length > 1 ? [photos[0], photos.at(-1)] : photos).map((g, i) =>
        h('div', null, photoButton(p, g, 'plan-image'), h('small', { text: (i ? 'Latest' : 'First') + ' · ' + fmt(g.date) })))));
    sec.append(card);
  }
  return sec.childElementCount ? sec : null;
}

async function changeLog(p, entry, remove) {
  let edited;
  if (remove) {
    if (!await ask({ title: 'Delete this entry?', body: LOG_LABEL[entry.type] + ' on ' + fmtLong(entry.date), confirmLabel: 'Delete', danger: true })) return;
  } else {
    const date = h('input', { class: 'input', type: 'date', value: entry.date, max: todayKey() });
    const type = h('select', { class: 'input' }, Object.entries(LOG_LABEL).map(([key, label]) =>
      h('option', { selected: key === entry.type, value: key, text: label })));
    const note = h('textarea', { class: 'input', value: entry.text || '' });
    edited = await ask({ title: 'Edit care entry', confirmLabel: 'Save changes',
      content: [h('label', null, 'Activity', type), h('label', null, 'Date', date), h('label', null, 'Note', note)],
      collect: () => {
        if (!isKey(date.value) || date.value > todayKey()) return { error: 'Choose today or an earlier date.', el: date };
        const text = note.value.trim();
        if (type.value === 'note' && !text) return { error: 'Write a note first.', el: note };
        return { type: type.value, date: date.value, ...(text ? { text } : {}), ...(entry.tag && type.value === 'note' ? { tag: entry.tag } : {}) };
      } });
    if (!edited) return;
  }
  if (!p.log.includes(entry)) return;
  const log = remove ? p.log.filter(e => e !== entry) : p.log.map(e => e === entry ? edited : e);
  const update = { log };
  // 1.20.2: with her only watering gone (deleted, or changed into something else) the last watering is unknown again:
  // the pot shows "?" and asks for a soil check, instead of an empty bar next to "Water in N days".
  if (lastOf(p, 'water') && !log.some(e => e.type === 'water')) update.waterUnknown = true;
  if (edited?.date === todayKey() && ['water', 'feed'].includes(edited.type) && (entry.date !== edited.date || entry.type !== edited.type))
    update[edited.type === 'water' ? 'snoozeUntil' : 'feedSnoozeUntil'] = null;
  try { await savePlant({ ...p, ...update }); } catch (err) { saveFailed(err); return; }
  Object.assign(p, update);
  render(false); updateBadge(); toast(remove ? 'Entry deleted' : 'Entry updated');
}

/* ---------- History (1.17): one read-only story per plant ----------
 * A projection over log, observations, growth, check-ups (+ outcomes) and color checks. Those arrays stay the
 * source of truth. Same-day order is fixed by kind, then by position in its list. */
const HISTORY_KINDS = [['', 'All'], ['care', 'Care'], ['photos', 'Photos'], ['doctor', 'Doctor'], ['notes', 'Notes']];
const HISTORY_KIND_LABEL = { care: 'Care', photos: 'Photo', doctor: 'Plant Doctor', notes: 'Note' };
const OUTCOME_LABEL = { better: 'Better', same: 'About the same', worse: 'Worse' };
function historyEvents(p) {
  const ev = [];
  const add = (date, kind, rank, i, title, extra) => ev.push({ date, kind, rank, i, title, text: '', ...extra });
  p.log.forEach((e, i) => {
    const title = logTitle(e);
    add(e.date, e.type === 'note' ? 'notes' : 'care', e.type === 'note' ? 5 : 1, i, title,
      { text: e.text && e.text !== title ? e.text : '', log: e, glyph: e.type });
  });
  p.observations.forEach((o, i) => add(o.date, 'care', 2, i, o.condition === 'unsure' ? 'Soil checked: not sure' : 'Soil ' + SOIL[o.condition].toLowerCase(),
    { text: (o.source === 'stillDamp' ? 'Still damp' : '') + (o.recheckUntil ? (o.source === 'stillDamp' ? ' · ' : '') + 'next check ' + fmt(o.recheckUntil) : ''), glyph: 'water' }));
  const checkup = new Map(p.checkups.map(c => [c.id, c]));
  p.checkups.forEach((c, i) => {
    add(c.date, 'doctor', 3, i, CAUSE_BY_KEY[c.topCause]?.title || 'Check-up',
      { text: [c.symptoms.map(k => DOC_SYMPTOM[k]?.label).filter(Boolean).join(', '),
        !c.outcome && c.followUp ? 'Re-check ' + fmt(c.followUp) : ''].filter(Boolean).join(' · '), checkup: c, glyph: 'doctor' });
    (c.outcomes || []).forEach((o, j) => add(o.date, 'doctor', 3, i + (j + 1) / 100, 'Update: ' + OUTCOME_LABEL[o.outcome],
      { text: 'After the ' + fmt(c.date) + ' check-up', checkup: c, glyph: 'doctor' }));
  });
  p.health.forEach((x, i) => add(x.date, 'doctor', 4, i, 'Leaf color check', { text: `${x.green}% green, ${x.yellow}% yellow, ${x.brown}% brown`, glyph: 'scan' }));
  p.growth.forEach((g, i) => { // a recovery photo shows once, here, with its check-up
    const c = g.checkupId && checkup.get(g.checkupId);
    add(g.date, 'photos', 6, i, c ? 'Recovery photo' : 'Growth photo', { text: c ? 'Linked to the ' + fmt(c.date) + ' check-up' : '', photo: g, glyph: 'camera' });
  });
  if (p.archived) add(p.archived.date, 'notes', 7, 0, 'Archived', { text: ARCHIVE_REASONS[p.archived.reason], glyph: 'plants' });
  return ev.sort((a, b) => b.date.localeCompare(a.date) || a.rank - b.rank || b.i - a.i);
}
const HISTORY_TOOLS_FROM = 10;
function profileHistory(p, prefs) {
  prefs.hq ??= ''; prefs.hkind ??= ''; prefs.hlimit ??= 20;
  const all = historyEvents(p);
  const section = h('section', { class: 'section profile-log history' },
    h('div', { class: 'section-head' }, h('h2', { text: 'History' }),
      h('button', { type: 'button', class: 'btn secondary small', onclick: () => addHistoryEntry(p) }, icon('plus'), 'Add')));
  const dates = [...new Set(p.log.filter(e => e.type === 'water').map(e => e.date))].sort();
  if (dates.length > 1) {
    const gap = Math.round(diffDays(dates[0], dates.at(-1)) / (dates.length - 1));
    section.append(h('p', { class: 'muted small', text: plural(dates.length, 'watering day') + ' · ' + plural(gap, 'day') + ' apart on average' }));
  }
  const search = h('input', { class: 'input', type: 'search', value: prefs.hq, placeholder: 'Search this plant’s history',
    'aria-label': 'Search this plant’s history', autocomplete: 'off', oninput: () => { prefs.hq = search.value; prefs.hlimit = 20; draw(); } });
  const chips = h('div', { class: 'room-strip history-kinds', role: 'group', 'aria-label': 'Show' },
    HISTORY_KINDS.map(([value, text]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(prefs.hkind === value), text, 'aria-label': 'Show ' + text.toLowerCase(),
      onclick: e => { prefs.hkind = value; prefs.hlimit = 20; chips.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === e.currentTarget))); draw(); } })));
  const status = h('p', { class: 'sr-only', 'aria-live': 'polite' });
  const items = h('div');
  // 1.22: a short history needs no search box or filters. They appear from 10 entries (or while one is in use).
  if (all.length < HISTORY_TOOLS_FROM && !prefs.hq && !prefs.hkind) search.hidden = chips.hidden = true;
  section.append(search, chips, status, items);
  function draw() {
    const q = foldText(prefs.hq);
    const list = all.filter(e => (!prefs.hkind || e.kind === prefs.hkind) &&
      (!q || foldText([e.title, e.text, fmt(e.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })].join(' ')).includes(q)));
    status.textContent = q || prefs.hkind ? plural(list.length, 'entry').replace('entrys', 'entries') : '';
    items.replaceChildren();
    if (!list.length) items.append(h('p', { class: 'muted', text: all.length ? 'No matching entries.' : 'Nothing here yet.' }));
    let date, group;
    for (const e of list.slice(0, prefs.hlimit)) {
      if (e.date !== date) {
        date = e.date;
        group = h('ol', { class: 'timeline' });
        items.append(h('h3', { class: 'journal-day', text: date === todayKey() ? 'Today' : date === addDays(todayKey(), -1) ? 'Yesterday' : fmt(date, { month: 'short', day: 'numeric', year: 'numeric' }) }), group);
      }
      // 1.19.1: one quiet button per row (the whole row is its tap area) opens Change / Delete.
      const action = () => h('button', { class: 'icon-btn small tl-open', type: 'button', 'aria-label': 'Change or delete ' + e.title + ' on ' + fmt(e.date),
        onclick: () => actionSheet(e.title + ' · ' + fmt(e.date), [
          ['Change date or details', 'edit', () => changeLog(p, e.log, false)],
          ['Delete entry', 'trash', () => changeLog(p, e.log, true)]]) }, icon('next'));
      group.append(h('li', { class: 'tl-item tl-' + (e.log?.type || e.kind) }, h('span', { class: 'tl-dot' }, icon(e.glyph)),
        h('div', { class: 'tl-body' }, h('strong', { text: e.title }), e.text ? h('p', { class: 'tl-text', text: e.text }) : null,
          e.photo ? photoButton(p, e.photo, 'tl-photo') : null,
          e.checkup ? h('button', { type: 'button', class: 'link-btn', onclick: () => openCheckup(p, e.checkup) }, 'Review') : null),
        e.log ? action() : null));
    }
    if (list.length > prefs.hlimit) items.append(h('button', { type: 'button', class: 'btn secondary wide',
      onclick: () => { prefs.hlimit += 20; draw(); } }, 'Load more (' + (list.length - prefs.hlimit) + ')'));
  }
  draw();
  return section;
}
async function addHistoryEntry(p) {
  const t = todayKey();
  const kinds = { note: 'Note', ...MILESTONES, repot: 'Repotted' };
  const kind = h('select', { id: 'he-kind', class: 'input' }, Object.entries(kinds).map(([value, text]) => h('option', { value, text })));
  const text = h('textarea', { id: 'he-text', class: 'input', rows: 3, maxlength: 500 });
  const date = h('input', { id: 'he-date', class: 'input', type: 'date', max: t, value: t });
  const res = await ask({ title: `Add to ${p.name}’s history`, content: [
    h('label', { class: 'label', for: 'he-kind', text: 'What happened?' }), kind,
    h('label', { class: 'label', for: 'he-text', text: 'Details (optional for milestones)' }), text,
    h('label', { class: 'label', for: 'he-date', text: 'When?' }), date],
    collect: () => {
      if (!isKey(date.value) || date.value > t) return { error: 'Pick a date that is today or earlier.', el: date };
      if (kind.value === 'note' && !text.value.trim()) return { error: 'Write a note, or pick a milestone.', el: text };
      return { kind: kind.value, text: text.value.trim(), date: date.value };
    }, confirmLabel: 'Add' });
  if (!res) return;
  if (res.kind === 'note' || res.kind === 'repot') return logAction(p, res.kind, res.text || null, res.date);
  const entry = { type: 'note', date: res.date, text: res.text || MILESTONES[res.kind], tag: res.kind }; // the text keeps older versions readable
  p.log.push(entry);
  try { await savePlant(p); } catch (e) { p.log.splice(p.log.indexOf(entry), 1); render(false); saveFailed(e); return; }
  render(false);
  toast(`${MILESTONES[res.kind]} added to ${p.name}`, { label: 'Undo', fn: async () => {
    const i = p.log.indexOf(entry); if (i < 0) return;
    p.log.splice(i, 1);
    try { await savePlant(p); } catch (e) { p.log.push(entry); saveFailed(e); return; }
    render(false); toast('Undone');
  } });
}

/* Overview's link to History (1.18.3): the newest entry only, so the Overview doesn't repeat the History tab. */
function latestActivity(p, open) {
  const ev = historyEvents(p);
  if (!ev.length) return null;
  const sameDay = ev.filter(x => x.date === ev[0].date);
  const e = sameDay.filter(x => x.log).sort((a, b) => b.i - a.i)[0] || sameDay[0]; // the last thing she logged that day
  const day = e.date === todayKey() ? 'Today' : e.date === addDays(todayKey(), -1) ? 'Yesterday' : fmtLong(e.date);
  return h('section', { class: 'section latest-activity' },
    h('button', { type: 'button', class: 'history-row', onclick: open }, icon('calendar'),
      h('span', null, h('strong', { text: 'Last: ' + e.title }), h('small', { text: day + ' · See full history' })), icon('next', 'ico chev')));
}

function viewPlant(r) {
  const p = byId(r.id);
  if (!p) return goneFromHistory() || notFound();
  const sp = CARE_BY_KEY[p.speciesKey], prefs = profileState(p.id);
  const wrap = h('div', { class: 'view detail' + (state.welcomePlant === p.id ? ' plant-welcome' : ''), 'data-plant': p.id });
  state.welcomePlant = null;
  const head = h('div', { class: 'detail-head pad' }, h('h1', { text: p.name }),
    ((t) => t ? h('p', { class: 'species', text: t }) : null)([namedAsType(p) ? '' : sp && !sp.generic ? sp.name : p.sci || sp?.groupLabel || 'Custom plant', p.room].filter(Boolean).join(' · ')),
    p.sample ? h('span', { class: 'tag', text: 'Example plant' }) : withYou(p));
  wrap.append(h('div', { class: 'detail-top' + (hasPhoto(p) ? ' has-photo' : '') },
    h('div', { class: 'detail-bar' },
      backLink('icon-btn on-dark'),
      h('button', { type: 'button', class: 'icon-btn on-dark', 'aria-label': 'Favorite', 'aria-pressed': String(!!p.favorite), onclick: () => toggleFavorite(p) }, icon('heart')),
      h('a', { class: 'icon-btn on-dark text-btn', href: '#/edit/' + encodeURIComponent(p.id), 'aria-label': 'Edit ' + p.name }, icon('edit'), h('span', { text: 'Edit', 'aria-hidden': 'true' }))),
    hasPhoto(p) ? photoButton(p, null, 'detail-photo') : potButton(p)), head);

  const tabs = h('div', { class: 'profile-tabs', role: 'tablist', 'aria-label': 'Plant profile' });
  const panel = h('div', { id: 'profile-panel', role: 'tabpanel', tabindex: '0' });
  wrap.append(tabs, panel);
  const scroller = appScroller();
  const position = () => scroller === window ? window.scrollY : scroller.scrollTop;
  // 1.21: once the name has scrolled away it tucks into a slim bar at the top (with Back and Edit), so she always
  // knows whose page this is. Hidden (not focusable, not read) until then. The window also stretches a little when
  // the page is pulled down past its top (iPhone's rubber band), instead of showing a gap above it.
  const mini = h('div', { class: 'detail-mini' }, h('div', { class: 'detail-mini-bar' },
    backLink('icon-btn'), h('span', { class: 'detail-mini-name', text: p.name }),
    h('a', { class: 'icon-btn', href: '#/edit/' + encodeURIComponent(p.id), 'aria-label': 'Edit ' + p.name }, icon('edit'))));
  const hero = wrap.querySelector('.detail-top');
  hero.after(mini); // after the window: it only sticks once the window has scrolled away, and the window's own Back and Edit come first
  const heroBar = hero.querySelector('.detail-bar');
  let stretched = false, stuckAt = 58;
  requestAnimationFrame(() => { if (wrap.isConnected) stuckAt = parseFloat(getComputedStyle(tabs).top) || 58; });
  const onScroll = () => {
    const y = position();
    // The bar appears as the section control reaches its sticky place, and sits behind it: name above, control below.
    mini.classList.toggle('on', tabs.getBoundingClientRect().top - (scroller === window ? 0 : scroller.getBoundingClientRect().top) <= stuckAt + 1);
    if (y < 0 && !reduceMotion()) {
      const s = 1 - y / (hero.offsetHeight || 1);
      hero.style.transformOrigin = heroBar.style.transformOrigin = '50% 0';
      hero.style.transform = `translateY(${y}px) scale(${s})`; heroBar.style.transform = `scale(${1 / s})`;
      stretched = true;
    } else if (stretched) { hero.style.transform = heroBar.style.transform = ''; stretched = false; }
  };
  scroller.addEventListener('scroll', onScroll, { passive: true });
  function leavePanel() {
    prefs.positions[prefs.tab] = position();
    const gallery = panel.querySelector('.gallery');
    if (gallery) prefs.gallery = gallery.scrollLeft;
    panel.querySelectorAll('img[data-photo-id]').forEach(img => photoIO?.unobserve(img));
  }
  state.leave = () => {
    leavePanel();
    scroller.removeEventListener('scroll', onScroll);
    wrap.querySelectorAll('img[data-photo-id]').forEach(img => photoIO?.unobserve(img));
  };
  function show(index, initial = false) {
    const side = Math.sign(index - prefs.tab); // 1.21: the section comes in from the side the control moved to
    if (!initial) leavePanel();
    wrap.querySelector('.pot-tip')?.setAttribute('hidden', '');
    prefs.tab = index;
    tabs.style.setProperty('--section-index', index);
    [...tabs.children].forEach((b, i) => {
      b.tabIndex = i === index ? 0 : -1;
      b.setAttribute('aria-selected', String(i === index));
    });
    panel.setAttribute('aria-labelledby', 'profile-tab-' + index);
    panel.replaceChildren();
    if (index === 0) {
      panel.append(profileStats(p), pageTip(p) || '', profileFacts(p), p.archived ? '' : profileActions(p), profileDoctor(p) || ''); // 1.24.3: an archived plant has no Log care or new check-up // 1.22: the tip sits under the water card, never above it
      const latest = profilePhotos(p).at(-1);
      if (latest) panel.append(h('section', { class: 'section latest-photo' },
        h('h2', { text: 'Latest growth photo' }), photoButton(p, latest, 'latest-img'), h('small', { text: fmtLong(latest.date) })));
      panel.append(latestActivity(p, () => { tabs.children[2].focus({ preventScroll: true }); show(2); }) || ''); // '' : append(null) writes the word "null" (1.22)
    } else if (index === 1) panel.append(profileCare(p, sp));
    else panel.append(growthGallery(p), profileHistory(p, prefs), calendarSection(p), healthSection(p));
    if (index === 2) requestAnimationFrame(() => {
      const gallery = panel.querySelector('.gallery');
      if (gallery) gallery.scrollLeft = prefs.gallery;
    });
    if (!initial) {
      scroller.scrollTo(0, prefs.positions[index]);
      // Keep history edit targets stationary while the scroller restores its position.
      revealContent(panel, index === 2 ? {} : { transform: `translateX(${side * 22}px)` });
    }
  }
  ['Overview', 'Care', 'History'].forEach((text, i) => tabs.append(h('button', {
    id: 'profile-tab-' + i, role: 'tab', type: 'button', 'aria-controls': 'profile-panel', text,
    onclick: () => { if (prefs.tab !== i) show(i); },
    onkeydown: e => {
      const next = { ArrowLeft: (i + 2) % 3, ArrowRight: (i + 1) % 3, Home: 0, End: 2 }[e.key];
      if (!Number.isInteger(next)) return;
      e.preventDefault();
      tabs.children[next].focus({ preventScroll: true });
      show(next);
    }
  })));
  show(prefs.tab, true);
  return wrap;
}

// "15–30 °C (60–85 °F)" -> "60–85 °F (15–30 °C)": Fahrenheit first, like the inches (1.19.1).
const fahrenheitFirst = t => String(t || '').replace(/([\d–.-]+) °C \(([\d–.-]+) °F\)/g, '$2 °F ($1 °C)');

// 1.19.1: the pot on the plant page explains its blue bar when tapped (a bubble, gone after a few seconds).
function potButton(p) {
  const tip = h('div', { class: 'pot-tip', role: 'status', hidden: true });
  let timer;
  const text = () => {
    const last = lastOf(p, 'water');
    if (needsSoilCheck(p)) return 'The question mark means no watering is logged yet.';
    if (!last) return 'The bar is empty: no watering is logged yet.'; // e.g. her only watering entry was deleted (no "?" on this pot)
    const total = intervalOn(p, last), left = Math.max(0, total - diffDays(last, todayKey()));
    return left ? `The blue bar: ${plural(left, 'day')} left until the next soil check.` : 'The bar is empty: time to check the soil.';
  };
  const btn = h('button', { type: 'button', class: 'detail-pot', 'aria-label': 'What the pot shows', onclick: () => {
    clearTimeout(timer);
    if (!tip.hidden) { tip.hidden = true; return; }
    tip.textContent = text(); tip.hidden = false;
    timer = setTimeout(() => { tip.hidden = true; }, 4000);
  } }, potEl(p));
  return h('div', { class: 'detail-pot-wrap' }, btn, tip);
}

// 1.19.1: shown on the first plant she opens, once. "Got it" hides it for good.
function pageTip(p) {
  if (state.meta.plantTipSeen) return null;
  // 1.22: one line under the water card (four bullets used to push the card off the screen). Gone after "Got it".
  return h('aside', { class: 'page-tip pad', 'aria-label': 'Tip' },
    h('div', { class: 'page-tip-card slim' },
      h('p', { text: `Tap Water when you water ${p.name}. Care and History are at the top.` }),
      h('button', { type: 'button', class: 'link-btn', onclick: async () => {
        state.meta.plantTipSeen = true;
        try { await DB.setMeta('plantTipSeen', true); } catch (e) { /* shown again next time: harmless */ }
        render(false);
      } }, 'Got it')));
}

function profileActions(p) {
  const act = (type, label) => h('button', { type: 'button', class: 'action', onclick: () => type === 'note' ? addNote(p) : logAction(p, type) }, icon(type), label);
  const more = h('details', { class: 'profile-more' },
    h('summary', { class: 'action' }, icon('more'), 'More'),
    h('div', null, growingSeason() ? null : act('feed', 'Feed'), act('repot', 'Repot'), h('button', { type: 'button', class: 'action', onclick: () => backdate(p) }, icon('calendar'), 'Log an earlier day')));
  // 1.19.1: a name for the buttons, so she knows they record what she did ("Identify again" moved to Care).
  return h('div', { class: 'profile-actions pad', role: 'group', 'aria-labelledby': 'h-log' },
    h('h2', { class: 'tools-label', id: 'h-log', text: 'Log care' }),
    h('p', { class: 'tools-hint', text: `Did something for ${p.name}? Tap it to log it.` }),
    h('div', { class: 'profile-tools', style: '--tools:' + (growingSeason() ? 5 : 4) }, growingSeason() ? act('feed', 'Feed') : null, act('mist', 'Mist'), growthInput(p),
      h('label', { class: 'action', for: 'growth-input' }, icon('camera'), 'Growth photo'), act('note', 'Note'), more));
}

async function updateSchedule(p, days) {
  const prev = { waterEveryDays: p.waterEveryDays, suggestDismissedUntil: p.suggestDismissedUntil };
  try { await savePlant({ ...p, waterEveryDays: days, suggestDismissedUntil: null }); } catch (e) { saveFailed(e); return; }
  p.waterEveryDays = days; p.suggestDismissedUntil = null; render(false); updateBadge();
  toast(`${p.name} now gets water every ${days} days`, { label: 'Undo', fn: async () => {
    try { await savePlant({ ...p, ...prev }); } catch (e) { saveFailed(e); return; }
    Object.assign(p, prev); render(false); updateBadge(); toast('Undone');
  } });
}
function profileCare(p, sp) {
  const wrap = h('div');
  const sug = scheduleSuggestion(p);
  if (sug) wrap.append(h('div', { class: 'pad' }, h('aside', { class: 'suggest', 'aria-label': 'Schedule suggestion' },
    h('p', { text: winterActive() && state.settings.winterMode === 'on'
      ? `You usually water ${p.name} about every ${Math.round(sug * 1.3)} days at winter pace. Update the schedule?`
      : winterActive()
      ? `You usually water ${p.name} about every ${Math.round(sug * 1.3)} days at winter pace (${sug} the rest of the year). Update the schedule?`
      : `You usually water ${p.name} every ${sug} days. Update the schedule?` }),
    h('div', { class: 'btn-row' },
      h('button', { type: 'button', class: 'btn primary small', onclick: () => updateSchedule(p, sug) }, `Update to ${sug} days`),
      h('button', { type: 'button', class: 'btn ghost small', onclick: async () => {
        const until = addDays(todayKey(), 60);
        try { await savePlant({ ...p, suggestDismissedUntil: until }); } catch (e) { saveFailed(e); return; }
        p.suggestDismissedUntil = until; render(false);
      } }, `Keep ${p.waterEveryDays}`)))));

  const damp = !sug && dampSuggestion(p);
  if (damp) wrap.append(h('div', { class: 'pad' }, h('aside', { class: 'suggest', 'aria-label': 'Schedule suggestion' },
    h('p', { text: `The soil was still damp when ${p.name} was due ${damp.count} times in the last ${DAMP_WINDOW} days. Water every ${damp.days} days instead of ${baseInterval(p)}?` }),
    h('p', { class: 'muted small', text: 'Soil checks: ' + damp.dates.map(k => fmt(k)).join(', ') }),
    h('div', { class: 'btn-row' },
      h('button', { type: 'button', class: 'btn primary small', onclick: () => updateSchedule(p, damp.days) }, `Update to ${damp.days} days`),
      h('button', { type: 'button', class: 'btn ghost small', onclick: async () => {
        const until = addDays(todayKey(), 60);
        try { await savePlant({ ...p, suggestDismissedUntil: until }); } catch (e) { saveFailed(e); return; }
        p.suggestDismissedUntil = until; render(false);
      } }, `Keep ${baseInterval(p)}`)))));

  // 1.19.1: her plant first (what it is, her schedule, its spot, pot), then the general guide for the species.
  const mine = h('section', { class: 'section', 'aria-labelledby': 'h-mine' }, h('h2', { id: 'h-mine', text: 'Your plant' }));
  const dlMine = h('dl', { class: 'care' });
  const rowIn = dl => (k, v) => dl.append(h('div', { class: 'care-row' }, h('dt', { text: k }), h('dd', null, v)));
  const mineRow = rowIn(dlMine);
  mineRow('What it is', h('span', { class: 'care-lines' },
    h('span', { text: sp && !sp.generic ? sp.name + (sp.botanical || p.sci ? ' (' + (sp.botanical || p.sci) + ')' : '') : p.sci || sp?.groupLabel || 'Custom plant' }),
    p.archived ? null : h('button', { type: 'button', class: 'link-btn identify-again', onclick: () => { state.reidentify = p.id; go('#/scan'); } }, icon('scan'), 'Not right? Identify again')));
  mineRow('Your schedule', (winterActive() && interval(p) !== Number(p.waterEveryDays)
    ? `Water every ${plural(interval(p), 'day')} in winter (${p.waterEveryDays} the rest of the year)`
    : `Water every ${plural(Number(p.waterEveryDays), 'day')}`) + (p.feedEveryDays ? `, feed every ${p.feedEveryDays} days in spring and summer` : ''));
  if (p.feedEveryDays) mineRow('Next feed', growingSeason() ? (feedDays(p) <= 0 ? 'Due now' : fmtLong(nextFeed(p))) : 'Paused until the growing season');
  mineRow('Its spot', LIGHT_LABEL[p.light] || 'Not set');
  if (p.potSize) mineRow('Pot', POT_SIZE_LABEL[p.potSize] || p.potSize);
  mineRow('Pot gauge', needsSoilCheck(p) ? 'Shows a question mark until a watering is logged.'
    : 'The blue bar on the pot shows time left until the next soil check. It is based on your schedule, not a soil measurement. Tap the pot to see the days.');
  mine.append(dlMine);
  if (p.notes) mine.append(h('div', { class: 'notes' }, h('h3', { text: 'Notes' }), h('p', { text: p.notes })));
  wrap.append(mine);

  const care = h('section', { class: 'section', 'aria-labelledby': 'h-care' }, h('h2', { id: 'h-care', text: 'Care guide' }));
  const dl = h('dl', { class: 'care' });
  const row = rowIn(dl);
  if (sp) {
    if (sp.lightText) row('Light', sp.lightText);
    row('Watering', sp.tip);
    if (sp.amount) row('How much', sp.amount); // 1.25.1: the sitter sheet had this, her own Care tab did not
    row('Humidity', sp.humidity);
    row('Temperature', fahrenheitFirst(sp.temperature));
    row('Pets', petText(sp, p.idScore));
    row('Common problems', h('ul', { class: 'bullets' }, sp.problems.map(x => h('li', { text: x }))));
  } else row('Care guide', 'This is a custom plant, so there is no care guide. Check the soil before watering.');
  care.append(dl, h('p', { class: 'hint', text: 'Intervals are starting points: always check the soil first. Push a finger in about an inch. Dry? Water. Damp? Wait.' }));
  wrap.append(care);

  return wrap;
}

function growthInput(p) {
  const gInput = h('input', { type: 'file', accept: 'image/*', class: 'sr-only', id: 'growth-input', onchange: async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (p.growth.length >= MAX_GROWTH_PHOTOS) { toast(`You have ${MAX_GROWTH_PHOTOS} photos for this plant. Delete an old one first.`); return; }
    try {
      const { photo } = await processPhoto(f, false), id = uid(), date = todayKey();
      const next = { ...p, growth: [...p.growth, { id, date }] }; // only kept once it is really saved
      try { await DB.putPlantAndPhotos(next, [{ id, plantId: p.id, kind: 'growth', date, blob: photo }]); } catch (x) { saveFailed(x); return; }
      p.growth = next.growth; render(false); toast('Photo added'); storageWarning();
    }
    catch (x) { toast('Sorry, that photo could not be read.'); }
  } });
  return gInput;
}

function growthGallery(p) {
  const growth = h('section', { class: 'section growth-gallery', 'aria-labelledby': 'h-growth' }, h('h2', { id: 'h-growth', text: 'Growth photos' }),
    growthInput(p), h('label', { for: 'growth-input', class: 'btn secondary' }, icon('camera'), 'Add growth photo'));
  if (p.growth.length >= 2) {
    const photos = profilePhotos(p);
    const days = diffDays(photos[0].date, photos.at(-1).date);
    growth.append(h('p', { class: 'growth-span muted', text: days ? plural(days, 'day') + ' from first photo to latest' : 'Photos from the same day' }),
      photoComparison(p, photos));
  }
  if (p.growth.length) {
    const gs = [...p.growth].sort((a, b) => b.date.localeCompare(a.date));
    growth.append(h('p', { class: 'muted small', text: `${p.growth.length} of ${MAX_GROWTH_PHOTOS} photos. Scroll back to see how it has grown.` }),
      h('ul', { class: 'gallery' }, gs.map(g => h('li', { class: 'gallery-item' },
        photoButton(p, g, 'journal-photo'),
        h('div', { class: 'gallery-cap' }, h('span', { text: fmt(g.date, { month: 'short', day: 'numeric', year: 'numeric' }) }),
          h('button', { type: 'button', class: 'icon-btn small', 'aria-label': `Delete photo from ${fmt(g.date)}`, onclick: async () => {
            if (!(await ask({ title: 'Delete this photo?', body: g.checkupId ? 'This also removes it from recovery photos. This cannot be undone.' : 'This cannot be undone.', confirmLabel: 'Delete', danger: true }))) return;
            const growth = p.growth.filter(x => x !== g);
            try { await DB.putPlantAndPhotos({ ...p, growth }, [], g.photo ? [] : [g.id]); }
            catch (err) { saveFailed(err); return; }
            p.growth = growth; forgetPhoto(g.id); render(false); toast('Photo deleted');
          } }, icon('trash')))))));
  } else growth.append(h('p', { class: 'muted small', text: 'Take a photo every month or so to watch it grow.' }));
  return growth;
}
/* ---------------- Plant detail: leaf color checks (from the scanner) ---------------- */
function healthSection(p) {
  const sec = h('section', { class: 'section', 'aria-labelledby': 'h-health' }, h('h2', { id: 'h-health', text: 'Leaf color checks' }));
  const hs = p.health || [], last = hs[hs.length - 1], prev = hs[hs.length - 2];
  if (last) {
    sec.append(h('p', { class: 'health-last' }, h('strong', { text: `${fmt(last.date)}: ` }),
      `${last.green}% green, ${last.yellow}% yellow, ${last.brown}% brown${last.pale >= 5 ? `, ${last.pale}% pale` : ''} (estimate)`));
    if (prev) {
      const lines = [];
      for (const [k, label] of [['yellow', 'Yellow'], ['brown', 'Brown']]) {
        const dlt = last[k] - prev[k];
        if (Math.abs(dlt) >= 5) lines.push(`${label} ${dlt > 0 ? 'up' : 'down'} from ${prev[k]}% to ${last[k]}% since ${fmt(prev.date)}.`);
      }
      sec.append(h('p', { class: 'muted', text: lines.length ? lines.join(' ') : `About the same as on ${fmt(prev.date)}.` }));
      const doc = (sym, label) => h('button', { type: 'button', class: 'link-btn', onclick: () => { state.doctorPreset = [sym]; go(`#/doctor/plant/${encodeURIComponent(p.id)}`); } }, label);
      if (last.yellow - prev.yellow >= 10) sec.append(doc('yellow', 'Start a check-up for yellow leaves'));
      else if (last.brown - prev.brown >= 10) sec.append(doc('tips', 'Start a check-up for brown leaves'));
    }
  } else sec.append(h('p', { class: 'muted small', text: 'Point the camera at the leaves for a quick color estimate. Do it now and then to see changes.' }));
  sec.append(h('a', { class: 'btn secondary', href: `#/scan/${encodeURIComponent(p.id)}` }, icon('leafscan'), 'Check leaf color'),
    h('p', { class: 'hint', text: 'A rough color estimate, not a diagnosis. Good light and a plain background give better results.' }));
  return sec;
}

/* ---------------- Plant detail: 12-week watering calendar (numeric SVG only) ---------------- */
function calendarSection(p) {
  const t = todayKey(), dow = (parseKey(t).getDay() + 6) % 7;      // Monday = 0
  const start = addDays(t, -dow - 77);                              // Monday, 11 weeks before this week
  const water = new Set(p.log.filter(e => e.type === 'water').map(e => e.date)), feed = new Set(p.log.filter(e => e.type === 'feed').map(e => e.date));
  const S = 16, W = 12 * S, H = 7 * S;
  let dots = '', nw = 0, nf = 0;
  for (let w = 0; w < 12; w++) for (let d = 0; d < 7; d++) {
    const k = addDays(start, w * 7 + d); if (k > t) continue;
    const cx = w * S + S / 2, cy = d * S + S / 2, iw = water.has(k), fe = feed.has(k);
    if (iw) nw++; if (fe) nf++;
    if (iw && fe) dots += `<circle class="cal-w" cx="${cx}" cy="${cy}" r="5.5"/><circle class="cal-f-ring" cx="${cx}" cy="${cy}" r="5.5" fill="none" stroke-width="2"/>`;
    else if (iw) dots += `<circle class="cal-w" cx="${cx}" cy="${cy}" r="5.5"/>`;
    else if (fe) dots += `<circle class="cal-f" cx="${cx}" cy="${cy}" r="5.5"/>`;
    else dots += `<circle class="cal-n${k === t ? ' cal-today' : ''}" cx="${cx}" cy="${cy}" r="${k === t ? 4 : 2.5}"/>`;
  }
  const svg = trustedSVG(`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Last 12 weeks: watered ${plural(nw, 'time')}, fed ${plural(nf, 'time')}">${dots}</svg>`, 'cal-grid');
  return h('section', { class: 'section', 'aria-labelledby': 'h-cal' }, h('h2', { id: 'h-cal', text: 'Last 12 weeks' }),
    h('div', { class: 'cal' }, h('div', { class: 'cal-days', 'aria-hidden': 'true' }, ['M', '', 'W', '', 'F', '', 'S'].map(x => h('span', { text: x }))), svg),
    h('p', { class: 'cal-legend muted small' }, h('span', { class: 'lg lg-w' }), `Watered ${plural(nw, 'time')}`, h('span', { class: 'lg lg-f' }), `Fed ${plural(nf, 'time')}`),
    h('p', { class: 'cal-note muted small', text: 'Each column is a week. The ring is today.' }));
}

/* ---------------- Today: spring repotting check ---------------- */
function repotSeason() { const m = new Date().getMonth() + 1; return state.settings.hemisphere === 'south' ? (m === 9 || m === 10) : (m === 3 || m === 4); }

/* ---------------- Plant guide (1.29, Logan picked it from the bug pass ideas) ----------------
 * Look up any kind of plant without adding it: `#/guide` is the searchable list (the Add plant list's order, search
 * and lazy pots), `#/guide/<key>` one kind's care and pet safety, with "Add this plant" (state.guidePick -> #/add).
 * Read-only: nothing here is saved. Reached from the Add a plant sheet and Settings. */
function viewGuide(r) {
  const g = state.guide ||= { q: '', last: null };
  const sp = r.id && own(CARE_BY_KEY, r.id) ? CARE_BY_KEY[r.id] : null;
  if (r.id && (!sp || sp.generic)) return h('div', { class: 'view guide' }, h('header', { class: 'page-head' }, h('h1', { text: 'Plant not in the guide' })),
    h('div', { class: 'pad' }, h('a', { class: 'btn primary', href: '#/guide' }, 'Open the plant guide')));
  if (sp) {
    g.last = sp.key;
    const name = sp.name.replace(/ \(.*\)$/, '');
    const art = h('div', { class: 'add-preview guide-art', 'aria-hidden': 'true' }, potEl({ id: 'guide-' + sp.key, speciesKey: sp.key, acquiredDate: todayKey(), log: [{ type: 'water', date: todayKey() }], waterEveryDays: sp.waterEveryDays }));
    const dl = h('dl', { class: 'care' });
    const row = (k, v) => dl.append(h('div', { class: 'care-row' }, h('dt', { text: k }), h('dd', null, v)));
    const winter = Math.round(sp.waterEveryDays * 1.3);
    row('How often', `Check the soil about every ${plural(sp.waterEveryDays, 'day')} (every ${winter} in winter)` + (sp.feedEveryDays ? `. Feed every ${plural(sp.feedEveryDays, 'day')} in spring and summer.` : '. No feeding needed.'));
    if (sp.lightText) row('Light', sp.lightText);
    row('Watering', sp.tip);
    if (sp.amount) row('How much', sp.amount);
    row('Humidity', sp.humidity);
    row('Temperature', fahrenheitFirst(sp.temperature));
    row('Pets', petText(sp));
    row('Common problems', h('ul', { class: 'bullets' }, sp.problems.map(x => h('li', { text: x }))));
    const mine = activePlants().filter(p => p.speciesKey === sp.key);
    return h('div', { class: 'view guide guide-kind' },
      h('header', { class: 'page-head' }, h('a', { href: '#/guide', class: 'doc-return', onclick: e => { if (canGoBack() && state.prev === '#/guide') { e.preventDefault(); history.back(); } } }, icon('back'), 'Plant guide'),
        h('h1', { text: name }), h('p', { class: 'muted guide-bot', text: sp.botanical })),
      h('div', { class: 'pad' }, art,
        mine.length ? h('p', { class: 'muted small', text: mine.length === 1 ? `On your windowsill: ${mine[0].name}.` : `You have ${mine.length} of these on your windowsill.` }) : null),
      h('section', { class: 'section', 'aria-labelledby': 'h-guide-care' }, h('h2', { id: 'h-guide-care', text: 'Care guide' }), dl,
        h('p', { class: 'hint', text: 'Intervals are starting points: always check the soil first. Push a finger in about an inch. Dry? Water. Damp? Wait.' })),
      h('div', { class: 'pad' }, h('button', { type: 'button', class: 'btn primary wide', onclick: () => { clearPlantDraft(); state.guidePick = sp.key; go('#/add'); } }, icon('plus'), 'Add this plant')));
  }
  const all = CARE_LIBRARY.filter(s => !s.generic);
  const search = h('input', { id: 'guide-search', class: 'input', type: 'search', placeholder: 'Search, for example “pothos”', 'aria-label': 'Search the plant guide', value: g.q, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const list = h('div', { class: 'species-list guide-list', role: 'group', 'aria-label': 'Plants' });
  const count = h('p', { class: 'muted small guide-count', role: 'status' });
  const fill = slot => slot.replaceWith(potEl({ id: slot.dataset.key, speciesKey: slot.dataset.key, acquiredDate: todayKey(), log: [] }));
  let watch = null;
  const draw = () => {
    const q = foldText(g.q = search.value);
    const words = q.split(' '), has = x => x.includes(q) || (words.length > 1 && words.every(w => x.includes(w)));
    const matches = all.filter(s => !q || speciesText(s).all.some(has));
    const lower = s => speciesText(s).name;
    const aka = s => q && !has(lower(s)) && !has(speciesText(s).bot) ? (s.aliases || [])[speciesText(s).aliases.findIndex(has)] ?? null : null;
    const rank = s => lower(s).startsWith(q) ? 0 : lower(s).split(' ').some(w => w.startsWith(q)) ? 1 : has(lower(s)) ? 2 : aka(s) ? 3 : 4;
    const shown = q ? matches.map((s, i) => [rank(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2])
      : [...matches].sort((a, b) => a.name.localeCompare(b.name));
    const rows = []; let letter = null;
    for (const s of shown) {
      const l = q ? null : (s.name.match(/[A-Za-z]/) || ['#'])[0].toUpperCase();
      if (l && l !== letter) { letter = l; rows.push(h('p', { class: 'sp-letter', text: l })); }
      const other = aka(s);
      rows.push(h('a', { class: 'species-opt', href: '#/guide/' + encodeURIComponent(s.key), 'data-key': s.key },
        h('span', { class: 'pot-slot', 'data-key': s.key }),
        h('span', null, h('span', { class: 'sp-name', text: s.name }), h('span', { class: other ? 'sp-bot sp-aka' : 'sp-bot', text: other ? 'Also called ' + other : s.botanical })), icon('next')));
    }
    list.replaceChildren(...rows);
    watch?.disconnect();
    watch = 'IntersectionObserver' in window ? new IntersectionObserver(found => {
      for (const e of found) if (e.isIntersecting) { watch.unobserve(e.target); fill(e.target); }
    }, { rootMargin: '400px 0px' }) : null;
    list.querySelectorAll('.pot-slot').forEach((slot, i) => i < SPECIES_EAGER || !watch ? fill(slot) : watch.observe(slot));
    count.textContent = !matches.length ? 'No plant with that name. Try another word.' : q ? plural(matches.length, 'plant') : `All ${matches.length.toLocaleString('en-US')} kinds of plants, A to Z.`;
  };
  search.addEventListener('input', draw);
  draw();
  state.leave = () => watch?.disconnect();
  const last = g.last; g.last = null;
  if (last) requestAnimationFrame(() => [...list.querySelectorAll('a.species-opt')].find(a => a.dataset.key === last)?.scrollIntoView({ block: 'center' })); // back from a kind: the list is where she left it
  return h('div', { class: 'view guide' },
    h('header', { class: 'page-head' }, backLink('doc-return guide-back'), h('h1', { text: 'Plant guide' }),
      h('p', { class: 'muted', text: 'Look up any plant’s care and pet safety. Nothing is added to your windowsill.' })),
    h('div', { class: 'pad' }, search, count, list));
}

/* ---------------- Plant-sitter sheet (print or share as an HTML file) ---------------- */
function withYou(p) {
  if (!isKey(p.acquiredDate) || p.acquiredDate >= todayKey()) return null;
  const y = yearsTogether(p);
  if (isAnniversary(p)) return h('p', { class: 'with-you anniv' }, icon('heart'), `${plural(y, 'year')} together today`);
  const start = parseKey(p.acquiredDate), now = parseKey(todayKey());
  const months = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() - Number(now.getDate() < start.getDate());
  const age = months > 0 ? plural(months, 'month') : plural(diffDays(p.acquiredDate, todayKey()), 'day');
  return h('p', { class: 'with-you', text: 'Growing together for ' + age });
}
function careSummary(fs, d) {
  const sp = CARE_BY_KEY[d.speciesKey];
  const sched = `water about every ${plural(Number(d.waterEveryDays), 'day')}${d.feedEveryDays ? `, feed every ${plural(Number(d.feedEveryDays), 'day')}` : ''}, ${LIGHT_LABEL[d.light].toLowerCase().replace(/^bright, indirect$/, 'bright, indirect light')}`;
  if (!sp || fs.how === 'species') return `Your schedule is ready, based on the care guide: ${sched}.`;
  if (fs.how === 'general') return `Your schedule is ready, based on basic houseplant care: ${sched}. Adjust it as you get to know the plant.`;
  return `It isn’t in the care guide by name, so your schedule uses general ${sp.groupLabel.toLowerCase()} care: ${sched}.`;
}
function waterAmount(p) { const sp = CARE_BY_KEY[p.speciesKey]; return sp && sp.amount ? sp.amount : 'Water slowly until it runs out of the bottom, then empty the saucer.'; }
/* Plant-sitter sheet (1.15.8): ONE projection feeds the on-screen preview, Print and Share as a file, so what she
 * sees is exactly what leaves the phone. Private plant notes are off by default; photos and rooms are a choice; the
 * pet warning is always included. The choices and the sitter note live only while the sheet is open (no new field). */
const SITTER_DEFAULTS = { notes: false, photos: true, rooms: true, note: '' };
let sitterOpts = null;
function sitterSheet(opts = {}) {
  const o = { ...SITTER_DEFAULTS, ...opts };
  const rows = activePlants().sort((a, b) => dueDate(a).localeCompare(dueDate(b)) || a.name.localeCompare(b.name)).map(p => {
    const sp = CARE_BY_KEY[p.speciesKey], d = daysUntil(p), next = dueDate(p);
    // No species = not checked against the ASPCA lists: treat as unknown, like the rest of the app (1.15.14).
    const pet = !sp || sp.cats !== 'safe' || sp.dogs !== 'safe' || weakId(sp, p.idScore) ? (!sp || sp.cats === 'unknown' || weakId(sp, p.idScore) ? 'Keep away from pets (safety unknown).' : 'Toxic to pets: keep out of reach.') : '';
    return { p, name: p.name, room: o.rooms ? p.room : '', photo: o.photos && hasPhoto(p),
      next: needsSoilCheck(p) || (d <= 0 && wetHold(p)) ? 'Check soil ' + (d <= 0 ? 'today' : fmtLong(next)) : d <= 0 ? 'Today' : fmtLong(next),
      every: `then about every ${plural(interval(p), 'day')}`, amount: waterAmount(p),
      notes: o.notes ? p.notes.trim().replace(/([^.!?…])$/, '$1.') : '', pet };
  });
  return { rows, note: String(o.note || '').trim().slice(0, 500), opts: o };
}
function sitterList(sheet) {
  return h('ul', { class: 'sitter-list' }, sheet.rows.map(r => h('li', { class: 'sitter-item' + (r.photo ? '' : ' no-photo') }, r.photo ? thumbEl(r.p) : null,
    h('div', { class: 'sitter-text' },
      h('h2', { class: 'sitter-name', text: r.name }), r.room ? h('p', { class: 'muted', text: r.room }) : null,
      h('p', null, h('strong', { text: 'Next water: ' }), `${r.next}, ${r.every}`),
      h('p', null, h('strong', { text: 'How much: ' }), r.amount),
      r.notes ? h('p', null, h('strong', { text: 'Notes: ' }), r.notes) : null,
      r.pet ? h('p', { class: 'sitter-pet' }, h('strong', { text: 'Pets: ' }), r.pet) : null))));
}
function viewSitter() {
  sitterOpts ||= { ...SITTER_DEFAULTS };
  state.leave = () => { sitterOpts = null; };
  const wrap = h('div', { class: 'view sitter' },
    h('header', { class: 'page-head with-action' }, h('div', null, h('h1', { text: 'Plant-sitter sheet' }), h('p', { class: 'muted', text: 'For whoever looks after your plants. Always check the soil first.' })),
      h('a', { class: 'btn ghost small no-print', href: '#/settings' }, 'Done')));
  if (!activePlants().length) { wrap.append(h('p', { class: 'pad muted', text: 'Add a plant first.' })); return wrap; }
  const noteOut = h('p', { class: 'sitter-note', hidden: !sitterOpts.note.trim() }, h('strong', { text: 'From the owner: ' }), h('span', { text: sitterOpts.note.trim() }));
  let list = sitterList(sitterSheet(sitterOpts));
  const toggle = (key, label) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', id: 'sit-' + key, checked: sitterOpts[key], onchange: e => {
      sitterOpts[key] = e.target.checked;
      const next = sitterList(sitterSheet(sitterOpts)); list.replaceWith(next); list = next;
    } }), h('span', { text: label }));
  const options = h('fieldset', { class: 'sitter-opts pad no-print' },
    h('legend', { text: 'What to include' }),
    h('p', { class: 'muted small', text: 'The list below is exactly what Print and Share include. Pet warnings are always included.' }),
    toggle('notes', 'My plant notes (private, off unless you choose)'),
    toggle('photos', 'Plant photos'),
    toggle('rooms', 'Room names'),
    h('label', { class: 'label', for: 'sit-note', text: 'Note for the sitter (optional, not saved)' }),
    h('textarea', { id: 'sit-note', class: 'input', rows: 3, maxlength: 500, value: sitterOpts.note, oninput: e => {
      sitterOpts.note = e.target.value;
      noteOut.lastChild.textContent = e.target.value.trim(); noteOut.hidden = !e.target.value.trim();
    } }));
  wrap.append(options, h('div', { class: 'pad btn-row no-print' },
    h('button', { type: 'button', class: 'btn primary', onclick: () => window.print() }, icon('print'), 'Print'),
    h('button', { type: 'button', class: 'btn secondary', onclick: shareSitter }, icon('share'), 'Share as a file')));
  wrap.append(h('div', { class: 'pad' }, noteOut), list);
  return wrap;
}
const escHTML = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function shareSitter() {
  const sheet = sitterSheet(sitterOpts || {}), items = [];
  for (const r of sheet.rows) {
    let img = '';
    if (r.photo) {
      const [id, legacy] = thumbOf(r.p);
      const src = id ? await photoDataURL(id) : legacy;
      if (src && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) img = `<img src="${src}" alt="">`;
    }
    items.push(`<li>${img}<div><h2>${escHTML(r.name)}</h2>${r.room ? `<p class="m">${escHTML(r.room)}</p>` : ''}<p><b>Next water:</b> ${escHTML(r.next)}, ${escHTML(r.every)}</p><p><b>How much:</b> ${escHTML(r.amount)}</p>${r.notes ? `<p><b>Notes:</b> ${escHTML(r.notes)}</p>` : ''}${r.pet ? `<p><b>Pets:</b> ${escHTML(r.pet)}</p>` : ''}</div></li>`);
  }
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Plant-sitter sheet</title><style>
body{font:16px/1.45 system-ui,sans-serif;color:#17261c;max-width:680px;margin:0 auto;padding:20px}h1{color:#17452c;margin:0 0 4px}ul{list-style:none;padding:0}li{display:flex;gap:14px;padding:14px 0;border-top:1px solid #dde5df;break-inside:avoid}
img{width:72px;height:72px;border-radius:12px;object-fit:cover;flex:none;background:#e7f0ea}h2{font-size:18px;margin:0}p{margin:4px 0}.m{color:#5b6b60}.n{background:#f3f7f4;border-radius:10px;padding:10px 12px}</style></head><body>
<h1>Plant-sitter sheet</h1><p class="m">Made ${escHTML(fmtLong(todayKey()))} with Windowsill. Always check the soil first: if it is still damp, wait a day or two.</p>${sheet.note ? `<p class="n"><b>From the owner:</b> ${escHTML(sheet.note)}</p>` : ''}<ul>${items.join('')}</ul></body></html>`;
  const how = await saveFile(`plant-sitter-sheet-${todayKey()}.html`, 'text/html', html, 'Plant-sitter sheet');
  if (how !== 'cancelled') toast(how === 'shared' ? 'Sheet ready to send' : 'Sheet saved');
}

/* A weak scan match (under 30%) never says "safe" for pets (1.18): the species itself isn't confirmed. */
const WEAK_ID = .3;
const weakId = (sp, score) => typeof score === 'number' && score < WEAK_ID && !sp.generic && (sp.cats === 'safe' || sp.dogs === 'safe');
function petText(sp, score) {
  if (weakId(sp, score)) return 'Pet safety: not known until the species is confirmed. Treat it as toxic around cats and dogs.';
  const w = v => v === 'safe' ? 'safe' : v === 'toxic' ? 'toxic' : v === 'unknown' ? 'unknown (treat as toxic)' : 'varies';
  let s = `Cats: ${w(sp.cats)}. Dogs: ${w(sp.dogs)}.`;
  if (sp.petNote) s += ' ' + sp.petNote;
  return sp.generic ? s : s + ' (ASPCA)';
}
// 1.20.1: Back after deleting a plant used to land on its old page ("Plant not found"). A page she steps back onto
// (it already has its place in history) for a plant that is gone is skipped: one more step back, or Home.
function goneFromHistory() {
  if (history.state?.wsDepth == null) return null; // a link opened fresh: say that it wasn't found
  setTimeout(() => { if (canGoBack()) history.back(); else goReplace(sectionHome()); }, 0);
  return h('div', { class: 'view pad', 'aria-hidden': 'true' });
}
function notFound() {
  return h('div', { class: 'view pad' }, h('h1', { text: 'Plant not found' }), h('p', { class: 'muted', text: 'It may have been deleted.' }), h('a', { class: 'btn primary', href: sectionHome() }, 'Go back'));
}

/* ---------------- Views: Add / edit ---------------- */
const PLANT_DRAFT_KEY = 'ws-plant-draft', DRAFT_MAX_AGE = 14 * 864e5;
function readPlantDraft(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(PLANT_DRAFT_KEY));
    if (saved?.for !== key) return null;
    // Unsaved changes older than two weeks are forgotten, not brought back by surprise (1.15.14).
    if (saved.savedAt && Date.now() - saved.savedAt > DRAFT_MAX_AGE) { localStorage.removeItem(PLANT_DRAFT_KEY); return null; }
    saved.restored = true;
    if (saved.draftPhoto) {
      const photo = dataURLToBlob(saved.draftPhoto.photo);
      const thumb = dataURLToBlob(saved.draftPhoto.thumb);
      saved.newPhoto = { photo, thumb, url: URL.createObjectURL(thumb) };
    }
    return saved;
  } catch { return null; }
}
function persistPlantDraft(draft) {
  if (state.draft !== draft) return;
  const { newPhoto, growth, checkups, log, health, observations, restored, ...fields } = draft;
  fields.savedAt = Date.now();
  try { localStorage.setItem(PLANT_DRAFT_KEY, JSON.stringify(fields)); } catch {}
}
function clearPlantDraft() {
  if (state.draft?.newPhoto) URL.revokeObjectURL(state.draft.newPhoto.url);
  state.draft = null;
  try { localStorage.removeItem(PLANT_DRAFT_KEY); } catch {}
}
async function persistDraftPhoto(draft) {
  const selected = draft.newPhoto;
  if (selected) {
    const photo = await blobToDataURL(selected.photo);
    const thumb = await blobToDataURL(selected.thumb);
    if (state.draft === draft && draft.newPhoto === selected) draft.draftPhoto = { photo, thumb };
  }
  persistPlantDraft(draft);
}

const editFields = ['name', 'room', 'speciesKey', 'sci', 'idScore', 'waterEveryDays', 'feedEveryDays', 'light',
  'potSize', 'potColor', 'potStyle', 'plantStage', 'acquiredDate', 'notes', 'photoId', 'thumbId', 'photo', 'thumb'];
function editSnapshot(p) {
  return Object.fromEntries(editFields.map(key => [key, p[key] ?? null]));
}
function mergeEdit(original, edited, stored) {
  const latest = normalizePlant(stored);
  const changes = {};
  for (const key of editFields) {
    const value = edited[key] ?? null;
    if (value === original[key]) continue;
    const current = latest[key] ?? null;
    if (current !== original[key] && current !== value) {
      throw new DOMException('Conflicting plant edit', 'InvalidStateError');
    }
    changes[key] = value;
  }
  return normalizePlant({ ...latest, ...changes });
}

function viewEdit(r) {
  const editing = r.name === 'edit' ? byId(r.id) : null;
  if (r.name === 'edit' && !editing) return notFound();
  const src = editing || { name: '', speciesKey: null, room: '', light: 'medium', waterEveryDays: 7, feedEveryDays: 30, potSize: '', acquiredDate: todayKey(), notes: '', photo: null, thumb: null, photoId: null, thumbId: null };
  const draft = state.draft && state.draft.for === (editing ? editing.id : 'new') ? state.draft : readPlantDraft(editing ? editing.id : 'new') || { for: editing ? editing.id : 'new', ...src, lastWatered: '', waterChoice: 'unknown', speciesChosen: !!editing };
  state.draft = draft;
  // Brought back from an earlier visit: say so, with a way to start over (1.15.14).
  const restoredAt = draft.restored && draft.savedAt ? draft.savedAt : null;
  delete draft.restored;
  if (editing) {
    // A draft left behind (back gesture, tab bar, iOS closing the app) may predate a change made since, like
    // "Use as profile photo" or a new schedule. Fields she didn't touch follow the plant as it is now (1.15.14).
    const now = editSnapshot(editing);
    if (draft.original) for (const k of editFields) if ((draft[k] ?? null) === draft.original[k] && now[k] !== draft.original[k]) draft[k] = now[k];
    draft.original = now;
  }
  const planFor = () => { const sp = CARE_BY_KEY[draft.speciesKey]; return sp ? tuneCare(sp, draft) : null; };
  if (!editing && draft.fromScan && !draft.planApplied) { // a scan fills in guide care: fit it to the pot, size and light she already chose (once: a number she typed later stays)
    const sp = CARE_BY_KEY[draft.speciesKey], plan = planFor();
    draft.planApplied = true;
    if (sp && String(draft.waterEveryDays) === String(sp.waterEveryDays) && String(draft.feedEveryDays ?? '') === String(sp.feedEveryDays ?? ''))
      Object.assign(draft, { waterEveryDays: plan.waterEveryDays, feedEveryDays: plan.feedEveryDays });
  }
  draft.previewId ||= editing?.id || uid();
  const preview = h('div', { class: 'add-preview', 'aria-hidden': 'true' });
  function wateringDate(today) {
    if (draft.waterChoice === 'today') return today;
    if (draft.waterChoice === 'yesterday') return addDays(today, -1);
    if (draft.waterChoice === 'date' && isKey(draft.lastWatered)) return draft.lastWatered;
    return null;
  }
  function updatePreview() {
    const date = wateringDate(todayKey());
    const log = editing ? editing.log : date ? [{ type: 'water', date }] : [];
    preview.replaceChildren(potEl({ ...draft, id: draft.previewId, waterUnknown: editing ? editing.waterUnknown : !date && !!draft.waterAsked, log })); // no "?" before she has seen the question
  }
  const t = todayKey();

  const field = (id, label, input, help) => h('div', { class: 'field' }, h('label', { class: 'label', for: id, text: label }), input, help ? h('p', { class: 'help', id: id + '-help', text: help }) : null, h('p', { class: 'field-error', id: id + '-err', hidden: true }));
  const inp = (id, attrs) => h('input', { id, class: 'input', ...attrs, 'aria-describedby': `${id}-err${attrs.help ? ' ' + id + '-help' : ''}` });

  // Species picker
  const spSearch = h('input', { id: 'f-species', class: 'input', type: 'search', placeholder: 'Search, for example “pothos”', autocomplete: 'off', 'aria-controls': 'species-list', 'aria-describedby': 'f-species-help' });
  const spList = h('div', { id: 'species-list', class: 'species-list', role: 'group', 'aria-label': 'Species' });
  const spChosen = h('p', { class: 'chosen', 'aria-live': 'polite' });
  const spCount = h('p', { class: 'help species-count' });
  const nameI = inp('f-name', { type: 'text', maxlength: 40, value: draft.name, autocomplete: 'off', autocapitalize: 'words', oninput: e => { draft.name = e.target.value; } });
  const waterI = inp('f-water', { type: 'number', inputmode: 'numeric', min: 1, max: 90, value: draft.waterEveryDays, oninput: e => { draft.waterEveryDays = e.target.value; syncPlan(); } });
  const feedI = inp('f-feed', { type: 'number', inputmode: 'numeric', min: 1, max: 180, value: draft.feedEveryDays ?? '', oninput: e => { draft.feedEveryDays = e.target.value; syncPlan(); } });
  // 1.22: one-tap choices instead of dropdowns (light, last watered). `segPick` = a radio group drawn as tiles.
  const segPick = (name, label, options, current, onpick) => h('fieldset', { class: 'seg-field', id: 'f-' + name },
    h('legend', { class: 'label', text: label }),
    h('div', { class: 'seg grid2' }, Object.entries(options).map(([value, text]) => h('label', { class: 'seg-opt' },
      h('input', { type: 'radio', name, value, checked: current === value, onchange: () => onpick(value) }), h('span', { text })))));
  const lightS = segPick('light', 'How much light does it get?', { low: 'Low', medium: 'Medium', 'bright indirect': 'Bright', direct: 'Direct sun' }, draft.light, v => setCare('light', v));
  const setLight = () => lightS.querySelectorAll('input').forEach(i => { i.checked = i.value === draft.light; });
  // Care plan (1.15.9): guide care fitted to pot size, plant size and light (tuneCare). A number she typed is kept.
  const setCare = (key, value) => {
    const before = planFor();
    draft[key] = value;
    const after = planFor();
    if (before && after) {
      if (String(draft.waterEveryDays) === String(before.waterEveryDays)) { draft.waterEveryDays = after.waterEveryDays; waterI.value = after.waterEveryDays; }
      if (String(draft.feedEveryDays ?? '') === String(before.feedEveryDays ?? '')) { draft.feedEveryDays = after.feedEveryDays; feedI.value = after.feedEveryDays ?? ''; }
    }
    syncPlan(); updatePreview(); persistPlantDraft(draft);
  };
  const planWhy = [h('p', { class: 'plan-why' }), h('p', { class: 'help plan-why' })];
  const careText = h('p', { class: 'scan-result-care', 'aria-live': 'polite' });
  function syncPlan() {
    potS.value = draft.potSize || ''; stageS.value = draft.plantStage || 'medium'; setLight();
    form.querySelectorAll('.plan-opt').forEach(b => b.setAttribute('aria-pressed', String((draft[b.dataset.key] || (b.dataset.key === 'plantStage' ? 'medium' : '')) === b.dataset.value)));
    if (fs) careText.textContent = careSummary(fs, draft);
    const plan = planFor();
    const own = plan && (String(draft.waterEveryDays) !== String(plan.waterEveryDays) || String(draft.feedEveryDays ?? '') !== String(plan.feedEveryDays ?? ''));
    const text = !plan ? '' : own ? 'Using the numbers you set. The suggestion for this plant is water every ' + plural(plan.waterEveryDays, 'day') + (plan.feedEveryDays ? ', feed every ' + plural(plan.feedEveryDays, 'day') : '') + '.'
      : plan.why.length ? 'Adjusted because ' + plan.why.join(', and ') + '.' : '';
    planWhy.forEach(el => { el.textContent = text; el.hidden = !text; });
    if (plan && !text && !editing) { planWhy[1].textContent = `This suits most ${CARE_BY_KEY[draft.speciesKey].name.replace(/ \(.*\)$/, '')} plants. You can change it any time.`.replace(/ plant plants/i, ' plants'); planWhy[1].hidden = false; }
  }
  let potWatch = null;
  const fillPot = slot => slot.replaceWith(potEl({ id: slot.dataset.key, speciesKey: slot.dataset.key, acquiredDate: todayKey(), log: [] }));
  const drawSpecies = () => {
    const q = foldText(spSearch.value);
    const words = q.split(' '), has = x => x.includes(q) || (words.length > 1 && words.every(w => x.includes(w))); // "fern boston" finds Boston fern
    const matches = CARE_LIBRARY.filter(s => !s.generic && (!q || speciesText(s).all.some(has)));
    // 1.23.2 (Logan: after Back the first pick still looked selected; "we don't need a checkmark"): in Add a tap
    // moves on, so nothing in the list stays marked. `data-last` only keeps the list where she was. Edit keeps its mark.
    const mine = key => draft.speciesChosen && draft.speciesKey === key;
    const opt = (key, label, sub, aka) => h('button', { type: 'button', class: 'species-opt', ...(editing ? { 'aria-pressed': String(mine(key)) } : mine(key) ? { 'data-last': '' } : {}), onclick: () => pick(key) },
      key ? h('span', { class: 'pot-slot', 'data-key': key }) : icon('plants'),
      h('span', null, h('span', { class: 'sp-name', text: label }), sub ? h('span', { class: aka ? 'sp-bot sp-aka' : 'sp-bot', text: sub }) : null), editing ? icon('check', 'ico tick') : null);
    // 1.25.1: search results lead with the names that start with what she typed, then names that contain it, then
    // other names for a plant ("devil's ivy" finds Pothos and says why), then Latin names. Ties keep the library order.
    const lower = s => speciesText(s).name;
    const aka = s => q && !has(lower(s)) && !has(speciesText(s).bot) ? (s.aliases || [])[speciesText(s).aliases.findIndex(has)] ?? null : null;
    const rank = s => lower(s).startsWith(q) ? 0 : lower(s).split(' ').some(w => w.startsWith(q)) ? 1 : has(lower(s)) ? 2 : aka(s) ? 3 : 4;
    const ranked = () => matches.map((s, i) => [rank(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    // 1.22.3 (Logan): every kind is in the list, in a box that scrolls by itself. The common ones lead, the rest
    // follow A to Z, so a plant is easy to find by scrolling as well as by typing.
    const shown = q ? ranked() : [...matches.slice(0, SPECIES_FIRST), ...matches.slice(SPECIES_FIRST).sort((a, b) => a.name.localeCompare(b.name))];
    // 1.25.1: the whole list gets a heading per letter ("Most common" first), which stays at the top of the box
    // while its plants scroll by, so she knows where she is in a long list.
    const rows = []; let letter = null;
    shown.forEach((s, i) => {
      const l = q ? null : i < SPECIES_FIRST ? 'Most common' : (s.name.match(/[A-Za-z]/) || ['#'])[0].toUpperCase();
      if (l && l !== letter) { letter = l; rows.push(h('p', { class: 'sp-letter', text: l })); }
      const other = aka(s);
      rows.push(opt(s.key, s.name, other ? 'Also called ' + other : q || editing ? s.botanical : null, !!other)); // 1.22: Latin names only while searching
    });
    spList.replaceChildren(...rows);
    // 1.25.1: a pot is drawn when its row nears the box. Drawing every kind up front took seconds on a phone
    // once the list grew toward 1,000 kinds, and the list is redrawn on every search and pick.
    potWatch?.disconnect();
    potWatch = 'IntersectionObserver' in window ? new IntersectionObserver(found => {
      for (const e of found) if (e.isIntersecting) { potWatch.unobserve(e.target); fillPot(e.target); }
    }, { root: spList, rootMargin: '320px 0px' }) : null;
    spList.querySelectorAll('.pot-slot').forEach((slot, i) => i < SPECIES_EAGER || !potWatch ? fillPot(slot) : potWatch.observe(slot));
    spCount.textContent = q ? '' : `All ${matches.length.toLocaleString('en-US')} kinds of plants. Scroll the list or type a name.`;
    spList.scrollTop = 0;
    showPick();
    if (!matches.length) spList.append(h('p', { class: 'muted species-none', text: editing ? 'No plant with that name.' : 'No plant with that name. Try another word, or tap “I don’t know what it is”.' }));
    const cur = draft.speciesChosen ? (CARE_BY_KEY[draft.speciesKey] ? CARE_BY_KEY[draft.speciesKey].name : 'Other / not sure') : null;
    spChosen.textContent = cur && editing ? `Selected: ${cur}` : '';
  };
  // Coming back to step 1: her pick sits in the middle of the box (only once the box is on screen and has a size).
  const showPick = () => {
    const on = !spSearch.value.trim() && spList.querySelector('[aria-pressed="true"], [data-last]');
    if (on && spList.clientHeight) spList.scrollTop = on.offsetTop - spList.offsetTop - spList.clientHeight / 2 + on.offsetHeight / 2;
  };
  const pick = key => {
    draft.speciesKey = key; draft.speciesChosen = true;
    if (draft.fromScan) { draft.fromScan = null; draft.sci = null; scanCard?.remove(); }
    const sp = CARE_BY_KEY[key];
    if (sp) {
      draft.light = sp.light;
      const plan = tuneCare(sp, draft);
      draft.waterEveryDays = plan.waterEveryDays; draft.feedEveryDays = plan.feedEveryDays;
      waterI.value = plan.waterEveryDays; feedI.value = plan.feedEveryDays ?? ''; syncPlan();
      if (!draft.name.trim() || draft.name === draft.autoName) { draft.name = draft.autoName = freshPlantName(sp.name.replace(/ \(.*\)$/, ''), editing ? editing.id : null); nameI.value = draft.name; } // a name Windowsill filled in follows a new pick; one she typed stays
    }
    else if (draft.name === draft.autoName) { draft.name = draft.autoName = ''; nameI.value = ''; }
    drawSpecies();
    if (editing) { spPicker.hidden = true; chooseSpecies.lastChild.textContent = 'Change kind of plant'; chooseSpecies.hidden = false; }
    draft.idScore = null; // she chose the species herself (1.18)
    carePet.textContent = sp ? petText(sp) : 'Pet safety depends on the species.';
    updatePreview();
    showStage(1);
  };
  spSearch.addEventListener('input', drawSpecies);
  drawSpecies();
  // After a scan the kind is already chosen: show it, keep the full list one tap away.
  const fs = !editing && draft.fromScan;
  const spPicker = h('div', { class: 'sp-picker', hidden: !!editing }, spSearch, spList, spCount); // 1.22: Add shows the list right away
  const chooseSpecies = h('button', { type: 'button', class: 'btn secondary', onclick: () => { spPicker.hidden = false; chooseSpecies.hidden = true; spSearch.focus(); } }, icon('search'), draft.speciesChosen ? 'Change kind of plant' : 'Plant library');
  const knownSpecies = CARE_BY_KEY[draft.speciesKey];
  const carePet = h('p', { class: 'hint', text: knownSpecies ? petText(knownSpecies, editing ? draft.idScore : fs?.score) : 'Pet safety depends on the species.' });
  const planPick = (label, key, options) => h('div', { class: 'plan-pick', role: 'group', 'aria-label': label },
    h('span', { class: 'plan-label', 'aria-hidden': 'true', text: label }),
    h('div', { class: 'plan-opts' }, Object.entries(options).map(([value, text]) =>
      h('button', { type: 'button', class: 'plan-opt', 'data-key': key, 'data-value': value, 'aria-pressed': 'false', onclick: () => setCare(key, value) }, text))));
  const scanCard = !fs ? null : h('div', { class: 'scan-result' },
    draft.newPhoto ? h('img', { class: 'scan-result-img', src: draft.newPhoto.url, alt: '', decoding: 'async' }) : null,
    h('div', { class: 'scan-result-text' },
      h('p', { class: 'scan-result-kicker', text: 'Selected from your scan' }),
      h('h2', { class: 'scan-result-name', text: fs.name }),
      h('p', { class: 'match-sci' }, h('i', { text: fs.sci }), ` · ${Math.round(fs.score * 100)}% match score`)),
    careText,
    h('div', { class: 'plan' },
      h('h3', { class: 'plan-h', text: 'Fit the schedule to your plant' }),
      h('p', { class: 'plan-help', text: 'A photo can’t show how big the pot is or how old the plant is. Tap what fits and the schedule updates.' }),
      planPick('Pot size', 'potSize', { Small: 'Small', Medium: 'Medium', Large: 'Large' }),
      planPick('Plant size', 'plantStage', { small: 'Young', medium: 'Medium', mature: 'Mature' }),
      planPick('Light where it lives', 'light', { low: 'Low', medium: 'Medium', 'bright indirect': 'Bright', direct: 'Direct sun' }),
      planWhy[0]),
    fs.score < 0.3 ? h('p', { class: 'scan-result-next', text: 'This was a weak match. If this looks wrong, tap Scan again in good light.' }) : null,
    h('p', { class: 'scan-result-next', text: 'Add a room if you like, then tap Continue.' }),
    h('div', { class: 'scan-result-btns' },
      h('button', { type: 'submit', class: 'btn primary' }, 'Save plant'),
      h('button', { type: 'button', class: 'btn ghost', onclick: () => { state.scanFrom = 'add'; go('#/scan'); } }, icon('scan'), 'Scan again')));

  // Photo
  const photoPrev = h('div', { class: 'photo-prev' });
  const dropNew = () => { if (draft.newPhoto) URL.revokeObjectURL(draft.newPhoto.url); draft.newPhoto = null; delete draft.draftPhoto; };
  const drawPhoto = () => photoPrev.replaceChildren(draft.newPhoto || hasPhoto(draft)
    ? h('div', { class: 'photo-row' },
      draft.newPhoto ? h('img', { src: draft.newPhoto.url, alt: 'Selected photo', decoding: 'async' }) : photoImg(...thumbOf(draft), { alt: 'Selected photo' }),
      h('button', { type: 'button', class: 'link-btn', onclick: () => { dropNew(); draft.photo = draft.thumb = draft.photoId = draft.thumbId = null; drawPhoto(); updatePreview(); persistPlantDraft(draft); } }, 'Remove photo'))
    : h('p', { class: 'muted small', text: 'Optional. Without a photo, we draw a little pot.' }));
  const onPhoto = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const r = await processPhoto(f); dropNew(); draft.newPhoto = { ...r, url: URL.createObjectURL(r.thumb) }; drawPhoto(); updatePreview(); await persistDraftPhoto(draft); } catch (x) { toast('Sorry, that photo could not be read.'); }
  };
  drawPhoto();

  const roomI = inp('f-room', { type: 'text', maxlength: 30, value: draft.room, list: 'room-list', autocomplete: 'off', autocapitalize: 'sentences', placeholder: 'e.g. Kitchen', oninput: e => { draft.room = e.target.value; } });
  const lastI = inp('f-last', { type: 'date', value: draft.lastWatered, max: t, oninput: e => { draft.lastWatered = e.target.value; } });
  const dateField = field('f-last', 'Watering date', lastI);
  draft.waterChoice ||= 'unknown'; // Old drafts defaulted to today without a user choice.
  const choice = segPick('water-choice', 'When did you last water it?', { today: 'Today', yesterday: 'Yesterday', date: 'Earlier', unknown: 'Not sure' }, draft.waterChoice, v => {
    draft.waterChoice = v;
    dateField.hidden = v !== 'date'; unsureHelp.hidden = v !== 'unknown';
    lastI.max = todayKey();
    if (v === 'date') lastI.focus({ preventScroll: true });
  });
  dateField.hidden = draft.waterChoice !== 'date';
  const unsureHelp = h('p', { class: 'help seg-help', text: 'Not sure? Windowsill will ask you to check the soil first.', hidden: draft.waterChoice !== 'unknown' });
  const acqI = inp('f-acq', { type: 'date', value: draft.acquiredDate, max: t, oninput: e => { draft.acquiredDate = e.target.value; } });
  const potColorF = h('fieldset', { class: 'seg-field' }, h('legend', { class: 'label', text: 'Pot color' }),
    h('div', { class: 'swatches' }, Object.keys(POT_COLORS).map(c => h('label', { class: 'swatch' },
      h('input', { type: 'radio', name: 'potcolor', value: c, checked: (draft.potColor || 'terracotta') === c, onchange: () => { draft.potColor = c; } }),
      h('span', { class: 'sw-dot', style: `background:${POT_COLORS[c][0]}` }), h('span', { class: 'sw-label', text: POT_COLOR_LABEL[c] })))));
  const potS = h('select', { id: 'f-pot', class: 'input', onchange: e => setCare('potSize', e.target.value) }, POT_SIZES.map(s => h('option', { value: s, selected: draft.potSize === s }, POT_SIZE_LABEL[s])));
  const stageS = h('select', { id: 'f-stage', class: 'input', onchange: e => setCare('plantStage', e.target.value) },
    Object.entries(PLANT_STAGES).map(([value, text]) => h('option', { value, text, selected: value === (draft.plantStage || 'medium') })));
  const notesI = h('textarea', { id: 'f-notes', class: 'input', rows: 3, maxlength: 500, value: draft.notes, oninput: e => { draft.notes = e.target.value; } });

  function restoredNote() {
    if (!restoredAt) return null;
    const changed = editing ? editFields.some(k => (draft[k] ?? null) !== (draft.original[k] ?? null)) || !!draft.newPhoto
      : !!(draft.name.trim() || draft.speciesKey || draft.room.trim() || draft.notes.trim() || draft.newPhoto);
    if (!changed) return null;
    const day = toKey(new Date(restoredAt));
    return h('aside', { class: 'draft-note', role: 'status' },
      h('p', { text: `Your unsaved changes from ${day === todayKey() ? 'earlier today' : fmtLong(day)} are still here.` }),
      h('button', { type: 'button', class: 'link-btn', onclick: () => {
        const focus = state.focusField; clearPlantDraft(); state.focusField = focus; render(false);
        toast(editing ? 'Back to the saved plant' : 'Started a new plant');
      } }, 'Start over'));
  }
  const close = () => { clearPlantDraft(); if (editing) returnTo(`#/plant/${encodeURIComponent(editing.id)}`); else if (canGoBack()) history.back(); else goReplace(sectionHome()); };

  const saveForm = async () => {
    const t = todayKey(); // not the day the form was opened: it may have been left open past midnight
    form.querySelectorAll('.field-error').forEach(x => { x.hidden = true; });
    form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    const errs = [];
    const bad = (el, msg) => { const er = $('#' + el.id + '-err'); er.textContent = msg; er.hidden = false; el.setAttribute('aria-invalid', 'true'); errs.push(el); };
    if (!draft.name.trim()) bad(nameI, 'Give your plant a name, even just "Big green one".');
    const wv = Number(draft.waterEveryDays);
    if (!Number.isInteger(wv) || wv < 1 || wv > 90) bad(waterI, 'Use a whole number of days between 1 and 90.');
    const fv = String(draft.feedEveryDays ?? '').trim();
    if (fv && (!Number.isInteger(Number(fv)) || Number(fv) < 1 || Number(fv) > 180)) bad(feedI, 'Use a whole number between 1 and 180, or leave it empty.');
    if (!editing && draft.waterChoice === 'date' && (!isKey(draft.lastWatered) || draft.lastWatered > t)) bad(lastI, 'Pick a date that is today or earlier.');
    if (draft.acquiredDate && (!isKey(draft.acquiredDate) || draft.acquiredDate > t)) bad(acqI, 'Pick a date that is today or earlier, or leave it empty.');
    if (errs.length) {
      showStage(stages.findIndex(stage => stage.contains(errs[0])), false);
      errs[0].closest('details')?.setAttribute('open', '');
      errs[0].focus(); return;
    }
    const sameName = !editing && state.plants.some(p => p.name.toLowerCase() === draft.name.trim().toLowerCase());
    if (sameName && !await ask({ title: 'A plant already has this name', body: 'You can add another plant with the same name.', confirmLabel: 'Add anyway' })) return;
    const base = editing || { id: draft.previewId, addedAt: Date.now(), log: [], growth: [] };
    const np = draft.newPhoto, recs = [];
    let photoId = draft.photoId || null, thumbId = draft.thumbId || null;
    if (np) {
      photoId = uid(); thumbId = uid();
      recs.push({ id: photoId, plantId: base.id, kind: 'main', date: t, blob: np.photo }, { id: thumbId, plantId: base.id, kind: 'thumb', date: t, blob: np.thumb });
    }
    // Only photos this edit replaced or removed: never ones set since the form opened (1.15.14).
    const gone = editing && (np || photoId !== draft.original.photoId) ? [draft.original.photoId, draft.original.thumbId].filter(x => x && x !== photoId && x !== thumbId) : [];
    const p = normalizePlant({ ...base, name: draft.name.trim(), speciesKey: draft.speciesKey, room: draft.room.trim(), light: draft.light, waterEveryDays: wv,
      feedEveryDays: fv ? Number(fv) : null, potSize: draft.potSize, potColor: draft.potColor, potStyle: draft.potStyle, plantStage: draft.plantStage, sci: draft.sci, idScore: editing ? draft.idScore : draft.fromScan?.score ?? null, acquiredDate: draft.acquiredDate || (editing ? editing.acquiredDate : t), notes: draft.notes.trim(),
      photoId, thumbId, photo: np ? null : draft.photo, thumb: np ? null : draft.thumb });
    if (!editing) {
      const date = wateringDate(t);
      if (date) p.log.push({ type: 'water', date });
      else p.waterUnknown = true;
    }
    try {
      const saved = await DB.putPlantAndPhotos(p, recs, gone,
        editing ? current => mergeEdit(draft.original, p, current) : null);
      if (editing) state.plants[state.plants.indexOf(editing)] = saved;
      else state.plants.push(p);
    } catch (x) {
      if (editing && x.name === 'NotFoundError') {
        clearPlantDraft();
        state.plants = state.plants.filter(item => item.id !== editing.id);
        goReplace(sectionHome());
        toast('This plant was deleted in another window. Your edit was not saved.');
      } else if (editing && x.name === 'InvalidStateError') {
        sync.pending = true;
        toast('This plant changed in another window. Cancel and reopen it to see the latest version.');
      } else saveFailed(x);
      return;
    }
    gone.forEach(forgetPhoto); if (np) { URL.revokeObjectURL(np.url); draft.newPhoto = null; }
    clearPlantDraft(); updateBadge();
    if (!editing) state.welcomePlant = p.id;
    toast(editing ? 'Saved' : `${p.name} is on your windowsill`);
    if (editing) returnTo(`#/plant/${encodeURIComponent(p.id)}`); // Back must not reopen the finished form
    else goReplace(`#/plant/${encodeURIComponent(p.id)}`);
    if (np) storageWarning();
  };

  const optionSelect = (label, key, options, fallback) => h('label', { class: 'add-select' }, label,
    h('select', { class: 'input', onchange: e => { draft[key] = e.target.value; } },
      Object.entries(options).map(([value, text]) => h('option', { value, text, selected: value === (draft[key] || fallback) }))));
  // 1.22: "Every [9] days" with − and + on either side (the number can still be typed).
  const stepper = (id, label, field, name, max, help) => h('div', { class: 'field stepper-field' },
    h('label', { class: 'label', for: id, text: label }),
    h('div', { class: 'stepper' }, [-1, 1].map(delta => h('button', { type: 'button', class: 'btn secondary stepper-btn', 'aria-label': (delta < 0 ? 'Decrease ' : 'Increase ') + name,
      onclick: () => {
        field.value = Math.max(field === feedI ? 0 : 1, Math.min(max, (+field.value || 0) + delta)) || '';
        field.dispatchEvent(new Event('input', { bubbles: true }));
      } }, delta < 0 ? '−' : '+')).flatMap((b, n) => n ? [b] : [b, h('span', { class: 'stepper-value' }, h('span', { 'aria-hidden': 'true', text: 'Every' }), field, h('span', { 'aria-hidden': 'true', text: 'days' }))])),
    help ? h('p', { class: 'help', id: id + '-help', text: help }) : null, h('p', { class: 'field-error', id: id + '-err', hidden: true }));
  const nextFromName = () => {
    if (!editing && !draft.name.trim()) { // 1.22: say so here, not two screens later
      const er = $('#f-name-err'); er.textContent = 'Give your plant a name, even just "Big green one".'; er.hidden = false; nameI.setAttribute('aria-invalid', 'true'); nameI.focus(); return;
    }
    showStage(2);
  };
  const forward = text => h('button', { type: 'button', class: 'btn primary add-forward', onclick: nextFromName }, text);
  const heading = text => h('h2', { text, tabindex: '-1' });
  const scanBtn = text => h('button', { type: 'button', class: 'btn secondary', onclick: () => { persistPlantDraft(draft); state.scanFrom = 'add'; go('#/scan'); } }, icon('scan'), text);
  const careTitle = heading(editing ? 'Set up care' : 'Watering');
  const stages = [
    editing ? h('section', { class: 'add-stage' }, heading('Identify your plant'),
      h('p', { class: 'help', id: 'f-species-help', text: 'Choose the kind of plant to get suggested care.' }), spChosen,
      h('div', { class: 'add-methods' }, chooseSpecies, h('button', { type: 'button', class: 'btn secondary', onclick: () => pick(null) }, icon('edit'), 'Not sure what it is')),
      spPicker)
    // 1.22 Add: one question, the list on screen right away, one way out for "no idea"
    : h('section', { class: 'add-stage' }, heading('What kind of plant is it?'),
      h('p', { class: 'help', id: 'f-species-help', text: 'Pick it from the list and Windowsill sets up its care for you.' }), spChosen,
      h('div', { class: 'add-methods one' }, scanBtn('Find it with the camera')),
      spPicker,
      h('button', { type: 'button', class: 'link-btn add-unknown', onclick: () => pick(null) }, 'I don’t know what it is')),
    h('section', { class: 'add-stage' }, heading('Make it yours'), scanCard, preview, field('f-name', 'Name', nameI), field('f-room', 'Room', roomI),
      rooms().length ? h('div', { class: 'add-rooms' }, rooms().map(room => h('button', { type: 'button', class: 'chip',
        onclick: () => { roomI.value = room; roomI.dispatchEvent(new Event('input', { bubbles: true })); } }, room))) : null,
      h('div', { class: 'field' }, h('span', { class: 'label', text: 'Photo' }), photoPrev,
        h('div', { class: 'photo-btns', id: 'photo-select', tabindex: '-1' },
          h('input', { type: 'file', accept: 'image/*', capture: 'environment', id: 'f-cam', class: 'sr-only', onchange: onPhoto }),
          h('label', { for: 'f-cam', class: 'btn secondary small' }, icon('camera'), 'Take photo'),
          h('input', { type: 'file', accept: 'image/*', id: 'f-lib', class: 'sr-only', onchange: onPhoto }),
          h('label', { for: 'f-lib', class: 'btn secondary small' }, icon('image'), 'Choose photo'))),
      h('details', { class: 'add-options' }, h('summary', { text: 'Pot and plant details' }), potColorF,
        optionSelect('Pot style', 'potStyle', POT_STYLES, 'classic'), h('label', { class: 'add-select' }, 'Growth stage', stageS),
        field('f-pot', 'Pot size', potS), field('f-acq', 'Date acquired', acqI)),
      forward('Continue to care')),
    h('section', { class: 'add-stage' }, careTitle,
      editing ? null : choice, editing ? null : dateField,
      editing ? null : unsureHelp,
      lightS,
      stepper('f-water', editing ? 'Water' : 'Remind me to check it', waterI, 'watering interval', 90),
      planWhy[1],
      editing ? stepper('f-feed', 'Feed', feedI, 'feeding interval', 180, 'Leave empty for no feeding reminders.') : null,
      carePet,
      editing ? h('details', { class: 'add-options' }, h('summary', { text: 'Notes' }), field('f-notes', 'Plant notes', notesI))
        : h('details', { class: 'add-options' }, h('summary', { text: 'More options: feeding, notes' }),
          stepper('f-feed', 'Feed in spring and summer', feedI, 'feeding interval', 180, 'Leave empty for no feeding reminders.'), field('f-notes', 'Plant notes', notesI)),
      h('button', { type: 'submit', class: 'btn primary wide' }, editing ? 'Save changes' : 'Add to my windowsill'))
  ];
  // Edit keeps its three sections (she jumps to one field). Add is three steps in order (1.22): a count, a bar,
  // Cancel on the first step and Back after it, one button at the bottom of each step.
  const controls = !editing ? [] : ['Identify', 'Customize', 'Care'].map((label, index) => h('button', {
    type: 'button', class: 'add-step', onclick: () => showStage(index)
  }, label));
  const stepLabel = h('p', { class: 'doc-step-label' });
  const stepBar = h('div', { class: 'doc-progress', role: 'progressbar', 'aria-label': 'Add plant progress', 'aria-valuemin': '1', 'aria-valuemax': '3' }, h('span'), h('span'), h('span'));
  const leave = h('button', { type: 'button', class: 'link-btn', onclick: () => { if (!editing && draft.stage > 0) showStage(draft.stage - 1); else close(); } }, 'Cancel');
  let shown = -1;
  function showStage(index, focus = true) {
    if (!stages[index] || (focus && shown === index)) return;
    shown = index;
    stages.forEach((section, i) => { section.hidden = i !== index; });
    controls.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    if (!editing) {
      stepLabel.textContent = `Step ${index + 1} of 3`;
      stepBar.setAttribute('aria-valuenow', String(index + 1)); stepBar.setAttribute('aria-valuetext', stepLabel.textContent);
      [...stepBar.children].forEach((b, i) => b.classList.toggle('on', i <= index));
      leave.textContent = index ? 'Back' : 'Cancel';
      careTitle.textContent = draft.name.trim() ? `Watering ${draft.name.trim()}` : 'Watering';
      if (index === 0) requestAnimationFrame(showPick);
      if (index === 2 && !draft.waterAsked) { draft.waterAsked = true; updatePreview(); }
    }
    draft.stage = index;
    persistPlantDraft(draft);
    if (focus) {
      appScroller().scrollTo(0, 0);
      stages[index].querySelector('h2').focus({ preventScroll: true });
      revealContent(stages[index], { transform: 'translateY(5px)' });
    }
  }
  const form = h('form', { class: 'sheet-form', novalidate: true,
    oninput: e => { if (e.target !== spSearch) persistPlantDraft(draft); },
    onchange: () => { updatePreview(); persistPlantDraft(draft); },
    onsubmit: async e => {
      e.preventDefault();
      // 1.22.1: the keyboard's Go key on an earlier Add step moves on (it used to save and skip the watering step)
      if (!editing && shown < 2) { if (shown === 1) nextFromName(); return; }
      if (form.dataset.saving) return;
      form.dataset.saving = '1';
      try { await saveForm(); } finally { delete form.dataset.saving; }
    } },
    h('header', { class: 'sheet-head' },
      leave,
      h('h1', { text: editing ? 'Edit plant' : 'Add plant' }),
      editing ? h('button', { type: 'submit', class: 'btn primary small' }, 'Save') : h('span')),
    h('div', { class: 'sheet-body add-flow' }, restoredNote(),
      editing ? h('nav', { class: 'add-progress', 'aria-label': 'Edit plant sections' }, controls) : h('div', { class: 'add-count' }, stepLabel, stepBar), stages,
      editing ? archivePlantButton(editing, 'btn secondary wide') : null, editing ? deletePlantButton(editing, 'btn danger-outline wide') : null));
  const focus = state.focusField;
  const focusStage = focus ? stages.findIndex(stage => stage.querySelector('#' + CSS.escape(focus))) : -1; // e.g. f-water from Plant Doctor
  const initial = focus === 'f-species' ? 0 : focus === 'f-name' || focus === 'photo-select' ? 1 : focusStage >= 0 ? focusStage : draft.stage ?? (editing ? 1 : 0);
  if (focus === 'f-species') { spPicker.hidden = false; chooseSpecies.hidden = true; }
  if (focus === 'f-name' && !editing) draft.speciesChosen = true;
  showStage(initial, false);
  if (!editing && state.guidePick) { const k = state.guidePick; state.guidePick = null; if (own(CARE_BY_KEY, k) && !CARE_BY_KEY[k].generic) pick(k); } // 1.29: "Add this plant" on a Plant guide page
  syncPlan();
  updatePreview();
  return h('div', { class: 'view sheet' }, form);
}

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); // never trust "constructor", "__proto__" ...
function normalizePlant(x) {
  const str = (v, max) => (typeof v === 'string' ? v : '').slice(0, max);
  const img = v => typeof v === 'string' && v.startsWith('data:image/') ? v : null;
  const int = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
  const pid = v => typeof v === 'string' && v && v.length <= 80 ? v : null;
  return {
    id: str(x.id, 80) || uid(),
    ...(own(x, '_rev') ? { _rev: x._rev } : {}),
    ...(x.waterUnknown === true ? { waterUnknown: true } : {}),
    ...(x.favorite === true ? { favorite: true } : {}),
    ...(typeof x.idScore === 'number' && x.idScore >= 0 && x.idScore <= 1 ? { idScore: x.idScore } : {}), // match score of the scan that named it (1.18)
    ...(Number.isSafeInteger(x.addedAt) && x.addedAt > 0 ? { addedAt: x.addedAt } : {}),
    name: str(x.name, 60).trim() || 'My plant',
    speciesKey: own(CARE_BY_KEY, x.speciesKey) ? x.speciesKey : null,
    room: str(x.room, 40),
    light: LIGHTS.includes(x.light) ? x.light : 'medium',
    waterEveryDays: int(x.waterEveryDays, 1, 90) || 7,
    feedEveryDays: int(x.feedEveryDays, 1, 180),
    potSize: POT_SIZES.includes(x.potSize) ? x.potSize : '',
    ...(own(POT_STYLES, x.potStyle) ? { potStyle: x.potStyle } : {}),
    ...(own(PLANT_STAGES, x.plantStage) ? { plantStage: x.plantStage } : {}),
    potColor: own(POT_COLORS, x.potColor) ? x.potColor : 'terracotta',
    acquiredDate: isKey(x.acquiredDate) ? x.acquiredDate : todayKey(),
    notes: str(x.notes, 500),
    sci: str(x.sci, 80).trim() || null,       // scientific name from a scan (shown when the guide only knows its kind)
    photoId: pid(x.photoId), thumbId: pid(x.thumbId),
    photo: img(x.photo), thumb: img(x.thumb), // legacy data URLs: only kept if converting them failed (or in a backup being imported)
    log: (Array.isArray(x.log) ? x.log : []).filter(e => e && own(LOG_LABEL, e.type) && isKey(e.date)).map(e => ({ type: e.type, date: e.date,
      ...(e.text ? { text: str(e.text, 500) } : {}), ...(e.type === 'note' && own(TAG_LABEL, e.tag) ? { tag: e.tag } : {}) })),
    ...(x.archived && isKey(x.archived.date) && own(ARCHIVE_REASONS, x.archived.reason) ? { archived: { date: x.archived.date, reason: x.archived.reason } } : {}),
    growth: (Array.isArray(x.growth) ? x.growth : []).filter(g => g && isKey(g.date) && (img(g.photo) || pid(g.id))) // never trimmed here: the limit is enforced when adding (1.15.8)
      .map(g => ({ id: str(g.id, 80) || uid(), date: g.date, ...(img(g.photo) ? { photo: g.photo } : {}),
        ...(pid(g.checkupId) ? { checkupId: g.checkupId } : {}) })),
    sample: !!x.sample,
    health: (Array.isArray(x.health) ? x.health : []).filter(e => e && isKey(e.date)).slice(-MAX_HEALTH)
      .map(e => ({ date: e.date, green: int(e.green, 0, 100) ?? 0, yellow: int(e.yellow, 0, 100) ?? 0, brown: int(e.brown, 0, 100) ?? 0, pale: int(e.pale, 0, 100) ?? 0 })),
    ...(isKey(x.feedSnoozeUntil) ? { feedSnoozeUntil: x.feedSnoozeUntil } : {}),
    snoozeUntil: isKey(x.snoozeUntil) ? x.snoozeUntil : null,
    suggestDismissedUntil: isKey(x.suggestDismissedUntil) ? x.suggestDismissedUntil : null,
    checkups: (Array.isArray(x.checkups) ? x.checkups : []).map(normalizeCheckup).filter(Boolean), // never trimmed here: see makeRoomForCheckup()
    // Soil checks she recorded (1.16). Watering stays in log: an observation never counts as a watering.
    observations: (Array.isArray(x.observations) ? x.observations : []).filter(o => o && isKey(o.date) && own(SOIL, o.condition))
      .map(o => ({ id: pid(o.id) || uid(), date: o.date, condition: o.condition, source: OBS_SOURCES.includes(o.source) ? o.source : 'check',
        ...(isKey(o.recheckUntil) ? { recheckUntil: o.recheckUntil } : {}) }))
  };
}

/* ---------------- Plant check-up (v1.8): #/doctor -> /see -> /ask -> /result, #/doctor/plant/<id> ----------------
 * Each step is its own route (the back gesture works). Taps patch the tapped element in place; only a step
 * change renders. The engine (diagnose, CAUSES, DOC_QUESTIONS…) lives in care-library.js. */
const MAX_CHECKUPS = 20;
const DOC_STEP = { '': 1, see: 2, ask: 3, result: 4 };
const docFresh = (plantId = null) => ({ plantId, none: false, symptoms: [], answers: {}, fromLog: {}, flags: {}, qs: [], qi: 0, result: null, checkupId: null, done: [], highlight: null, viewing: false });
const docPlant = () => byId(state.doctor.plantId);
const docRecord = () => { const p = docPlant(); return p && state.doctor.checkupId ? p.checkups.find(c => c.id === state.doctor.checkupId) : null; };
const speciesShort = sp => (sp.generic ? sp.groupLabel : sp.name).split(' / ')[0];

/* Symptom pictures: flat two-tone, defined once as <symbol>s and drawn with <use> (constant markup only). */
const docLeaf = (f, r, tr = '') => `<g${tr ? ` transform="${tr}"` : ''}><path d="M24 5C35 12 37 26 24 43C11 26 13 12 24 5Z" fill="${f}"/><path d="M24 11V40M24 20L18.8 15M24 20L29.2 15M24 27L17.5 21M24 27L30.5 21M24 34L19 29M24 34L29 29" stroke="${r}" stroke-width="1.15" stroke-linecap="round" fill="none"/></g>`;
const docTilt = (dx, a, s) => `translate(${dx} 0) rotate(${a} 24 44) translate(24 44) scale(${s}) translate(-24 -44)`;
const DOC_POT = '<path d="M13 33h22l-2.6 12H15.6Z" fill="#c8643b"/><path d="M11 30h26v4.5H11Z" fill="#a9532e"/>';
const docDrop = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-5C1.8-2.6 3-1.2 3 .8A3 3 0 0 1-3 .8C-3-1.2-1.8-2.6 0-5Z" fill="#d4ecf7" stroke="#8fbfd6" stroke-width=".7"/>`;
const docFly = (x, y) => `<ellipse cx="${x - 1.7}" cy="${y - 1.5}" rx="1.8" ry="1" fill="#b8c6cf"/><ellipse cx="${x + 1.7}" cy="${y - 1.5}" rx="1.8" ry="1" fill="#b8c6cf"/><circle cx="${x}" cy="${y}" r="1.6" fill="#2d2a26"/>`;
const DOC_ART = {
  yellow: docLeaf('#4f9a63', '#2e6b43', docTilt(-6, -26, 0.8)) + docLeaf('#e8c24a', '#b8932b', docTilt(6, 20, 0.92)),
  tips: docLeaf('#4f9a63', '#2e6b43') + '<path d="M24 5C29.5 8.5 31 11 31.6 13.5C27 15.6 21 15.6 16.4 13.5C17 11 18.5 8.5 24 5Z" fill="#9b5a2c"/><path d="M33.6 20c1.2 4 .9 8-1 12l-2.2-1.2c1.4-3.4 1.6-6.6.9-10Z" fill="#9b5a2c"/>',
  spots: docLeaf('#4f9a63', '#2e6b43') + '<g fill="#5b3a22" stroke="#e8c24a" stroke-width="1.1"><circle cx="20" cy="19" r="2.6"/><circle cx="28.5" cy="26" r="2.3"/><circle cx="21" cy="32" r="1.9"/></g>',
  droop: DOC_POT + '<path d="M24 31C24 22 25 16 29 13" stroke="#2e6b43" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M29 13C37 14 40 21 38.5 28.5C33.5 24.5 30 19.5 29 13Z" fill="#7aa86f"/><path d="M25 21C18 21 13 26 13 32C19 30.5 23 26.5 25 21Z" fill="#8bb37c"/>',
  mushy: DOC_POT + '<path d="M22 31V15h4v16Z" fill="#4f9a63"/><path d="M22 31v-8.5h4V31Z" fill="#4b3020"/><path d="M24 16C16 15 12 9.5 13 4.5C20 5.5 24 10.5 24 16Z" fill="#4f9a63"/><path d="M24 16C32 15 36 9.5 35 4.5C28 5.5 24 10.5 24 16Z" fill="#3f8a55"/>',
  curl: docLeaf('#4f9a63', '#2e6b43') + '<path d="M24 5C35 12 37 26 24 43C30.5 30 31.5 17.5 24 5Z" fill="#2e6b43"/><path d="M24 5C29 7 31.5 10.5 30.5 14C27.5 12.5 25.5 9.5 24 5Z" fill="#8bb37c"/>',
  pale: docLeaf('#d3e8bd', '#a3c48c'),
  leggy: DOC_POT + '<path d="M24 31V6" stroke="#2e6b43" stroke-width="2" stroke-linecap="round"/><path d="M24 24c4-4.5 9-4.6 11.5-2.4C32.5 24.8 28 25 24 24Z" fill="#8bb37c"/><path d="M24 13c-4-4.5-9-4.6-11.5-2.4C15.5 13.8 20 14 24 13Z" fill="#8bb37c"/><path d="M24 6c2-2.5 5-3 6.5-2C29 6 26.5 6.8 24 6Z" fill="#8bb37c"/>',
  drop: DOC_POT + '<path d="M21 31V13" stroke="#2e6b43" stroke-width="2" stroke-linecap="round"/><path d="M21 15C14.5 14 11 9 12 4.5C17.5 5.5 21 9.5 21 15Z" fill="#4f9a63"/><path d="M21 22C15 21.5 11.5 17.5 12 13.5C17 14 20.5 17.5 21 22Z" fill="#3f8a55"/><path d="M33 15C39 13 44 17 44.5 23.5C38.5 24.5 34 20.5 33 15Z" fill="#e8c24a"/><path d="M28 7c2.6 1.6 3.8 3.6 4 6" stroke="#a3c48c" stroke-width="1.5" fill="none" stroke-dasharray="2 2" stroke-linecap="round"/>',
  nogrowth: DOC_POT + '<path d="M24 31V17" stroke="#2e6b43" stroke-width="2" stroke-linecap="round"/><path d="M24 22C17 21.5 13.5 17 14 12.5C19.5 13 23.5 16.5 24 22Z" fill="#4f9a63"/><path d="M24 22C31 21.5 34.5 17 34 12.5C28.5 13 24.5 16.5 24 22Z" fill="#3f8a55"/><circle cx="24" cy="9" r="4.5" fill="none" stroke="#a3c48c" stroke-width="1.6" stroke-dasharray="2.6 2"/>',
  sticky: docLeaf('#4f9a63', '#2e6b43') + docDrop(19.5, 22) + docDrop(28, 30, 0.85) + docDrop(22, 35, 0.7) + '<path d="M18.3 20.5l1-1.2" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>',
  bugs: docLeaf('#4f9a63', '#2e6b43') + '<path d="M17 12l14 18M31 12L17 30M15 21h18" stroke="#f4f1e8" stroke-width=".8" opacity=".85"/><g fill="#f7f4ec" stroke="#c9c2b2" stroke-width=".7"><circle cx="20.5" cy="30" r="2.6"/><circle cx="23.2" cy="28.2" r="2.1"/><circle cx="28.5" cy="20.5" r="1.9"/></g>',
  flies: DOC_POT + '<path d="M12.5 30.2h23" stroke="#5d4330" stroke-width="2.4"/>' + docFly(16, 21) + docFly(27, 12) + docFly(33.5, 23),
  crust: '<path d="M11 24h26l-3 20H14Z" fill="#c8643b"/><path d="M9 19.5h30v5.5H9Z" fill="#a9532e"/><ellipse cx="24" cy="19.5" rx="14" ry="3.4" fill="#5d4330"/><g fill="#f2efe6"><ellipse cx="17.5" cy="19.2" rx="3.3" ry="1.2"/><ellipse cx="27" cy="20.4" rx="4" ry="1.1"/><ellipse cx="33.5" cy="18.8" rx="2" ry=".9"/></g><path d="M10 23.6h28" stroke="#f2efe6" stroke-width="1.3" stroke-dasharray="3 2"/>'
};
function ensureDocArt() {
  if (document.getElementById('doc-art')) return;
  const s = trustedSVG(`<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden">${Object.entries(DOC_ART).map(([k, v]) => `<symbol id="sy-${k}" viewBox="0 0 48 48">${v}</symbol>`).join('')}</svg>`, 'doc-art');
  s.id = 'doc-art'; document.body.append(s);
}
const docArt = k => trustedSVG(`<svg class="sym-art" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><use href="#sy-${k}"/></svg>`, 'sym-artwrap');

/* What the app already knows about this plant: each flag carries its own sentence for "Why we think so". */
function doctorFlags(p) {
  const f = {}, t = todayKey();
  if (winterActive()) f.winter = 'Winter pace is on, and plants drink and grow less in winter'; else f.growing = 'It’s the growing season';
  if (!p) return f;
  const last = lastOf(p, 'water'), d = daysUntil(p);
  if (d < 0) f.overdue = `${p.name} is ${plural(-d, 'day')} past its watering day`;
  else if (last) { const since = diffDays(last, t); if (since <= Math.max(2, Math.round(interval(p) * 0.35))) f.recent = `${p.name} was watered ${since === 0 ? 'today' : since === 1 ? 'yesterday' : `${since} days ago`}`; }
  const rep = lastOf(p, 'repot');
  if (rep && diffDays(rep, t) <= 45) f.repotted = `${p.name} was repotted on ${fmt(rep)}`;
  else if (!p.sample && diffDays(rep || p.acquiredDate, t) >= 540) f.longPot = `${p.name} hasn’t been repotted in over a year and a half`;
  // Plants added on her first day were already at home: the form's date defaults to that day (1.15.14).
  if (!p.sample && diffDays(p.acquiredDate, t) <= 30 && !(state.meta.firstUse && p.acquiredDate <= state.meta.firstUse)) f.newPlant = `${p.name} came home on ${fmt(p.acquiredDate)}`;
  const fed = lastOf(p, 'feed');
  if (fed && diffDays(fed, t) <= 14) f.fedRecently = `${p.name} was fed on ${fmt(fed)}`;
  else if (growingSeason() && p.feedEveryDays && (!fed || diffDays(fed, t) >= 90)) f.notFed = fed ? `${p.name} hasn’t been fed since ${fmt(fed)}` : `No feeding is logged for ${p.name}`;
  const hs = p.health || [], hc = hs[hs.length - 1];
  if (hc && diffDays(hc.date, t) <= 30) {
    if (hc.yellow >= 15) f.scanYellow = `Your color check on ${fmt(hc.date)} found ${hc.yellow}% yellow`;
    if (hc.brown >= 15) f.scanBrown = `Your color check on ${fmt(hc.date)} found ${hc.brown}% brown`;
  }
  const sp = CARE_BY_KEY[p.speciesKey];
  if (sp && sp.traits) {
    const n = speciesShort(sp);
    if (sp.traits.tapWater) f.tapWater = `${n} is sensitive to tap water`;
    if (sp.traits.humidity) f.humidity = `${n} likes humid air`;
    if (sp.traits.moveSensitive) f.moveSensitive = `${n} doesn’t like being moved`;
    if (sp.traits.rotProne) f.rotProne = `${n} rots easily in wet soil`;
  }
  return f;
}
function doctorPrefill(p, f) {
  const a = {};
  if (!p) return a;
  const light = { low: 'dim', 'bright indirect': 'bright', direct: 'direct' }[p.light]; if (light) a.light = light;
  const rep = lastOf(p, 'repot'); // the question asks about the last month; the repotted flag looks back 45 days
  if (f.repotted && rep && diffDays(rep, todayKey()) <= 30) a.change = 'repotted'; else if (f.newPlant) a.change = 'new'; else if (f.fedRecently) a.change = 'fed';
  const o = lastObservation(p); // 1.16: a soil check from today answers the soil question (soil changes too fast to use an older one)
  if (o && o.date === todayKey() && o.condition !== 'unsure') a.soil = o.condition;
  return a;
}
function startCheckup(p, preset = []) {
  const st = state.doctor = docFresh(p ? p.id : null);
  st.none = !p; st.symptoms = preset.filter(k => own(DOC_SYMPTOM, k)).slice(0, DOC_MAX_SYMPTOMS); st.flags = doctorFlags(p);
}
// Scoring can change between versions. A saved check-up keeps the causes it was saved with, in that order.
function savedOrder(ranked, c) {
  if (ranked[0].key === c.topCause) return ranked;
  const keys = [...new Set([c.topCause, ...c.ranked])];
  const rest = ranked.filter(r => !keys.includes(r.key));
  return [...keys.map(k => ranked.find(r => r.key === k)).filter(Boolean), ...rest]
    .map((r, i) => i === 0 || r.conf === 'Likely' ? { ...r, conf: 'Possible' } : r);
}
function openCheckup(p, c, next = false) { // a saved check-up (plant detail), or the follow-up's "Same / Worse"
  const st = state.doctor = docFresh(p.id);
  Object.assign(st, { symptoms: [...c.symptoms], answers: { ...c.answers }, fromLog: { ...c.fromLog }, flags: { ...c.flags }, checkupId: c.id, done: [...c.checklistDone], viewing: true });
  st.qs = doctorQuestions(st.symptoms, st.flags).filter(q => q in st.answers);
  st.result = { ranked: savedOrder(diagnose(st), c) };
  if (next) st.highlight = c.ranked.find(k => k !== c.topCause) || null;
  go('#/doctor/result');
}

/* Step chrome: progress (1–4), Start over, and the slide-in direction. */
function docShell(step, title, sub) {
  const total = state.plants.length ? 4 : 3;
  const current = step - (4 - total);
  const label = 'Step ' + current + ' of ' + total;
  const wrap = h('div', { class: 'view doctor' });
  // 1.19.1: a back arrow top left (Logan). Steps 2-4 go back a step (the questions step back one question first,
  // via wrap.onBack); step 1 has one only when she came here from somewhere else in her current area.
  const showBack = current > 1 || (state.section !== 'doctor' && canGoBack());
  const head = h('header', { class: 'page-head doc-head' },
    h('div', { class: 'doc-top' },
      showBack ? h('button', { type: 'button', class: 'icon-btn doc-back', 'aria-label': 'Back',
        onclick: () => wrap.onBack ? wrap.onBack() : canGoBack() ? history.back() : goReplace(sectionHome()) }, icon('back')) : null,
      h('div', { class: 'doc-progress', role: 'progressbar', 'aria-label': 'Check-up progress', 'aria-valuemin': '1', 'aria-valuemax': String(total), 'aria-valuenow': String(current), 'aria-valuetext': label },
        Array.from({ length: total }, (_, i) => h('span', { class: (i < current ? 'on' : '') + (i === current - 1 && state.docDir === 'fwd' ? ' fill' : '') }))),
      step === 3 ? null : h('p', { class: 'doc-step-label', text: label }),
      h('button', { type: 'button', class: 'link-btn doc-restart' + (current === 1 && !state.doctor.symptoms.length ? ' reserved' : ''),
        onclick: () => { if (!state.doctor.viewing) clearDoctorDraft(); state.doctor = docFresh(); if (route().id) go('#/doctor'); else render(); } }, 'Start over')),
    h('h1', { text: title }),
    sub ? h('p', { class: 'muted', text: sub }) : null);
  const body = h('div', { class: 'doc-step' + (state.docDir ? ' anim-' + state.docDir : '') });
  state.docDir = null;
  wrap.append(head, body);
  return { wrap, body };
}
function viewDoctor(r) {
  ensureDocArt();
  const st = state.doctor, step = r.id || '';
  if (step === 'history') return doctorHistory();
  if (step === 'plant') { // started from a plant's page: skip step 1
    const p = byId(r.sub);
    if (p) { startCheckup(p, state.doctorPreset || []); state.doctorPreset = null;
      if (canGoBack() && state.prev === '#/plant/' + encodeURIComponent(p.id)) state.doctor.returnDepth = state.depth - 1; // "Back to <plant>" steps back to it
      history.replaceState(history.state, '', '#/doctor/see'); return docSee(); }
    history.replaceState(history.state, '', '#/doctor'); return docPick();
  }
  const ready = { see: st.plantId || st.none, ask: st.symptoms.length && st.qs.length, result: !!st.result };
  if (step && (!own(ready, step) || !ready[step])) { history.replaceState(history.state, '', '#/doctor'); return docPick(); } // e.g. reopened after a restart
  return step === 'see' ? docSee() : step === 'ask' ? docAsk() : step === 'result' ? docResult() : docPick();
}

// Step 1: which plant?
function docPick() {
  if (!state.plants.length) {
    startCheckup(null);
    history.replaceState(history.state, '', '#/doctor/see');
    return docSee();
  }
  const st = state.doctor;
  const { wrap, body } = docShell(1, 'Plant check-up', 'Which plant needs a check-up?');
  let pending = false;
  const pick = p => {
    if (pending) return;
    pending = true;
    // 1.20 (Logan): no check mark or lasting selection; the tapped card only marks where the glide starts.
    for (const button of list.querySelectorAll('.doc-plant')) button.classList.toggle('picked', button.dataset.plant === p?.id);
    const advance = () => {
      if (!wrap.isConnected || route().name !== 'doctor' || route().id) return;
      const current = state.doctor;
      if (!p || p.id !== current.plantId || current.viewing || current.result) startCheckup(p);
      pickedThumb = list.querySelector('.picked .thumb')?.getBoundingClientRect();
      go('#/doctor/see');
      history.replaceState({ ...history.state, fromDoctorPicker: true }, '');
    };
    if (p && !reduceMotion()) {
      list.classList.add('choosing');
      setTimeout(advance, 60); // 1.19.1: was 155ms, Logan found the glide slow to start
    } else advance();
  };
  const search = h('input', { type: 'search', class: 'doc-search', placeholder: 'Search by name, species or room', 'aria-label': 'Search by name, species or room' });
  const list = h('ul', { class: 'doc-plants', 'aria-label': 'Your plants' });
  const count = h('p', { class: 'muted doc-count', role: 'status' });
  const more = h('button', { type: 'button', class: 'btn ghost wide', onclick: () => append(true) }, 'Show more plants');
  const names = new Intl.Collator(undefined, { numeric: true });
  const rows = activePlants().map(p => ({
    p, days: daysUntil(p),
    text: foldText([p.name, p.room, p.sci, CARE_BY_KEY[p.speciesKey]?.name, CARE_BY_KEY[p.speciesKey]?.botanical].join(' '))
  })).sort((a, b) => a.days - b.days || names.compare(a.p.name, b.p.name));
  let matches, shown;
  function append(moveFocus) {
    const batch = matches.slice(shown, shown + 12);
    const first = shown;
    for (const { p, days } of batch) {
      const status = p.checkups.some(c => c.followUp && !c.outcome && c.followUp <= todayKey()) ? 'Follow-up due'
        : isSnoozed(p) ? 'Paused' : days <= 0 && checkSoilFirst(p) ? 'Check soil' : days < 0 ? 'Needs water' : p.room; // 1.29: also when the last watering is unknown (due "today")
      list.append(h('li', null, h('button', { type: 'button', class: 'doc-plant', 'data-plant': p.id, onclick: () => pick(p) },
        thumbEl(p, 'thumb doc-thumb'), h('span', { class: 'doc-plant-name', text: p.name }),
        status ? h('span', { class: 'doc-plant-status' + (status === 'Needs water' ? ' late-text' : ''), text: status }) : null)));
    }
    shown += batch.length;
    more.hidden = shown >= matches.length;
    if (moveFocus && batch.length) list.children[first].firstChild.focus();
  }
  function filter() {
    const term = foldText(search.value);
    matches = term ? rows.filter(row => row.text.includes(term)) : rows;
    count.textContent = matches.length ? plural(matches.length, 'plant') : rows.length ? 'No matches. Try another name or room.' : 'No plants on your windowsill right now.';
    list.querySelectorAll('img').forEach(img => photoIO?.unobserve(img));
    list.replaceChildren();
    shown = 0;
    append(false);
  }
  // Keep an explicit button for keyboard users and browsers without observers.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!more.hidden && document.activeElement !== more && entries.some(e => e.isIntersecting)) append(false);
    }, { rootMargin: '160px' });
    observer.observe(more);
    state.leave = () => observer.disconnect();
  }
  search.addEventListener('input', filter);
  // Open follow-ups come first (1.18.4): continuing one is more likely than starting over.
  const open = activePlants().flatMap(p => p.checkups.filter(c => c.followUp && !c.outcome).map(c => ({ p, c })))
    .sort((a, b) => a.c.followUp.localeCompare(b.c.followUp));
  const follow = open.map(({ p, c }) => h('button', { type: 'button', class: 'doc-follow', onclick: () => openCheckup(p, c) },
    thumbEl(p, 'thumb'), h('span', { class: 'row-text' }, h('strong', { text: `Continue ${p.name}’s check-up` }),
      h('small', { text: CAUSE_BY_KEY[c.topCause].title + ' · ' + (c.followUp <= todayKey() ? 'follow-up due' : 're-check ' + fmt(c.followUp)) })), icon('next')));
  body.append(h('div', { class: 'pad doc-tools' },
    doctorResume(), ...follow,
    state.plants.some(p => p.checkups.length) ? h('a', { class: 'doc-history-link', href: '#/doctor/history' }, 'Check-up history', icon('next')) : null,
    search, h('div', { class: 'doc-count-row' }, count,
      h('button', { type: 'button', class: 'link-btn doc-none', onclick: () => pick(null) }, 'A plant that isn’t in Windowsill'))), list, h('div', { class: 'pad' }, more));
  filter();
  return wrap;
}

// Step 2: what do you see? (up to 3)
function docSee() {
  const st = state.doctor, p = docPlant();
  const { wrap, body } = docShell(2, 'What do you see?', `Pick up to ${DOC_MAX_SYMPTOMS} symptoms${p ? ` for ${p.name}` : ''}.`);
  if (state.plants.length && history.state?.fromDoctorPicker) {
    const back = () => history.back();
    body.prepend(h('div', { class: 'doc-current pad' },
      p ? thumbEl(p, 'thumb') : icon('plants'),
      h('strong', { text: p ? p.name : 'Unlisted plant' }),
      h('button', { type: 'button', class: 'link-btn', onclick: back }, 'Change plant')));
    let start;
    body.addEventListener('touchstart', e => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    }, { passive: true });
    body.addEventListener('touchcancel', () => { start = null; });
    body.addEventListener('touchend', e => {
      const end = e.changedTouches[0];
      if (start && end && end.clientX - start.clientX > 72 &&
          end.clientX - start.clientX > 2 * Math.abs(end.clientY - start.clientY)) {
        if (e.cancelable) e.preventDefault();
        back();
      }
      start = null;
    }, { passive: false });
  }
  const hint = h('p', { class: 'doc-hint', role: 'status', 'aria-live': 'polite' });
  const next = h('button', { type: 'button', class: 'btn primary wide doc-next', onclick: () => {
    if (!st.symptoms.length) return;
    st.qs = doctorQuestions(st.symptoms, st.flags);
    const pre = doctorPrefill(p, st.flags);
    for (const q of st.qs) if (!(q in st.answers) && q in pre) { st.answers[q] = pre[q]; st.fromLog[q] = true; }
    for (const q of Object.keys(st.answers)) if (!st.qs.includes(q)) { delete st.answers[q]; delete st.fromLog[q]; }
    st.qi = 0; st.result = null; go('#/doctor/ask');
  } });
  const counter = h('span', { class: 'doc-selection', role: 'status' });
  const tiles = [];
  const sync = () => { // patch in place: never re-render, never move the page
    const full = st.symptoms.length >= DOC_MAX_SYMPTOMS;
    for (const b of tiles) {
      const on = st.symptoms.includes(b.dataset.key);
      b.setAttribute('aria-pressed', String(on)); b.classList.toggle('dim', full && !on);
      if (full && !on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    }
    next.disabled = !st.symptoms.length;
    counter.textContent = st.symptoms.length + ' of ' + DOC_MAX_SYMPTOMS + ' selected';
    next.textContent = 'Next';
  };
  const toggle = b => {
    const k = b.dataset.key, i = st.symptoms.indexOf(k);
    if (i >= 0) st.symptoms.splice(i, 1);
    else if (st.symptoms.length >= DOC_MAX_SYMPTOMS) { hint.textContent = `You can pick up to ${DOC_MAX_SYMPTOMS}. Tap one again to unpick it.`; return; }
    else { st.symptoms.push(k); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    hint.textContent = ''; st.result = null; st.qs = []; st.resumed = false;
    body.querySelector('.doc-resume')?.remove();
    saveDoctorDraft(st);
    sync();
  };
  if (!state.plants.length && !st.symptoms.length) {
    const draft = doctorResume();
    if (draft) body.append(draft);
  }
  body.append(doctorCamera(st, tiles, toggle, sync));
  const references = doctorReferences();
  if (references) body.append(references);
  const groups = [
    ['Leaves', ['yellow', 'tips', 'spots', 'droop', 'curl', 'pale', 'drop']],
    ['Stems and growth', ['mushy', 'leggy', 'nogrowth']],
    ['Soil', ['crust', 'flies']],
    ['Pests', ['sticky', 'bugs']]
  ];
  for (const [title, keys] of groups) {
    const grid = h('div', { class: 'sym-grid', role: 'group', 'aria-label': title });
    for (const key of keys) {
      const b = h('button', { type: 'button', class: 'sym-tile', 'data-key': key, 'aria-pressed': 'false', onclick: e => toggle(e.currentTarget) },
        docArt(key), h('span', { class: 'sym-label', text: DOC_SYMPTOM[key].label }), h('span', { class: 'sym-check', 'aria-hidden': 'true' }, icon('check')));
      tiles.push(b);
      grid.append(b);
    }
    body.append(h('section', { class: 'pad doc-group' }, h('h2', { text: title }), grid));
  }
  body.append(h('div', { class: 'doc-footer' }, hint, counter, next));
  sync();
  return wrap;
}

// Step 3: a few quick questions, one card at a time (the card swaps in place)
function docAsk() {
  const st = state.doctor;
  const { wrap, body } = docShell(3, 'A few quick questions', 'Tap what fits. “Not sure” is always fine.');
  let card = null;
  const draw = dir => {
    st.qi = Math.min(Math.max(0, st.qi), st.qs.length - 1);
    saveDoctorDraft(st);
    const q = DOC_Q[st.qs[st.qi]], ans = st.answers[q.key];
    const species = CARE_BY_KEY[docPlant()?.speciesKey];
    const context = species && ({ waterSource: 'tapWater', air: 'humidity', change: 'moveSensitive', soil: 'rotProne' })[q.key];
    const soilNote = q.key === 'soil' && (st.flags.recent || st.flags.overdue);
    const picked = answerList(ans);
    const chips = q.opts.map(([v, label]) => h('button', { type: 'button', role: q.multi ? 'checkbox' : 'radio', class: 'chip' + (v === 'unsure' ? ' chip-unsure' : ''), 'aria-checked': String(picked.includes(v)), 'data-v': v,
      onclick: e => choose(q, v, e.currentTarget) }, label));
    const nc = h('section', { class: 'q-card' + (q.multi ? ' multi' : '') + (dir ? ' anim-' + dir : ''), 'aria-labelledby': 'q-title' },
      h('p', { class: 'q-count', text: `Question ${st.qi + 1} of ${st.qs.length}` }),
      h('h2', { id: 'q-title', tabindex: '-1', text: q.q }),
      context && st.flags[context] ? h('p', { class: 'small muted', text: st.flags[context] + '.' }) : null,
      soilNote ? h('p', { class: 'tag-log soil-log', text: soilNote + '. Check the soil now.' }) : st.fromLog[q.key] ? h('p', { class: 'tag tag-log', text: 'From your log: change it if it’s different' }) : null,
      q.multi ? h('p', { class: 'small muted q-multi', id: 'q-multi', text: 'Choose all that fit.' }) : null,
      h('div', { class: 'chips', role: q.multi ? 'group' : 'radiogroup', 'aria-labelledby': 'q-title', ...(q.multi ? { 'aria-describedby': 'q-multi' } : {}) }, chips),
      h('div', { class: 'q-nav' },
        h('button', { type: 'button', class: 'btn ghost small', onclick: back }, icon('back'), 'Back'),
        // A question with several answers never moves on by itself: its Next is always there (off until she picks).
        ans || q.multi ? h('button', { type: 'button', class: 'btn small q-next ' + (q.multi ? 'primary' : 'secondary'), disabled: !ans, onclick: forward }, st.qi === st.qs.length - 1 ? 'See results' : 'Next', icon('next')) : null));
    if (card) card.replaceWith(nc); else body.append(nc);
    card = nc;
    // 1.29.1: a card that moved in by itself takes no answer until it has arrived. A second quick tap (or a double
    // tap) on the question before used to land on this one and answer it unseen.
    if (auto) {
      guarded = nc;
      const open = () => { if (guarded === nc) guarded = null; };
      const moving = dir && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (moving) nc.addEventListener('animationend', e => { if (e.target === nc) open(); });
      setTimeout(open, moving ? 400 : 200);
    }
    auto = false;
    if (dir) { appScroller().scrollTo(0, 0); nc.querySelector('#q-title').focus({ preventScroll: true }); }
  };
  let timer = null, auto = false, guarded = null;
  const forward = () => { clearTimeout(timer); if (st.qi < st.qs.length - 1) { st.qi++; draw('fwd'); } else finishCheckup(); };
  wrap.onBack = () => back();
  const back = () => { clearTimeout(timer); if (st.qi > 0) { st.qi--; draw('back'); } else if (st.resumed) { st.resumed = false; history.replaceState(history.state, '', '#/doctor/see'); render(); } else history.back(); };
  const choose = (q, v, btn) => {
    if (guarded === card) return;
    const now = toggleAnswer(q, st.answers[q.key], v);
    if (String(answerList(st.answers[q.key])) !== String(answerList(now))) delete st.fromLog[q.key];
    if (now === undefined) delete st.answers[q.key]; else st.answers[q.key] = now;
    st.result = null; saveDoctorDraft(st);
    const picked = answerList(now);
    card.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-checked', String(picked.includes(c.dataset.v))));
    const nextBtn = card.querySelector('.q-next'); if (nextBtn) nextBtn.disabled = !picked.length;
    const log = card.querySelector('.tag-log'); if (log && !log.classList.contains('soil-log') && !st.fromLog[q.key]) log.style.visibility = 'hidden'; // keep its space: nothing moves
    clearTimeout(timer);
    if (!q.multi) timer = setTimeout(() => { auto = true; forward(); }, 260); // auto-advance after a beat, so the pick registers visually
  };
  state.leave = () => clearTimeout(timer);
  draw(null);
  return wrap;
}
/* A plant keeps MAX_CHECKUPS check-ups (1.15.8). A new one never silently removes an older one: only a finished
 * check-up (an outcome, or no follow-up) that no recovery photo links to can make room, and only after asking.
 * Otherwise nothing is saved and she is told what to do. Returns the check-ups to keep, or null. */
async function makeRoomForCheckup(p) {
  const linked = new Set(p.growth.map(g => g.checkupId).filter(Boolean));
  const open = c => !c.outcome && !!c.followUp;
  const oldest = [...p.checkups].sort((a, b) => a.date.localeCompare(b.date))
    .find(c => !open(c) && !linked.has(c.id) && c !== p.checkups.at(-1));
  if (!oldest) {
    await ask({ title: 'Check-up not saved', body: [
      `${p.name} already has ${MAX_CHECKUPS} check-ups, and each one has an open follow-up or recovery photos, so none can be removed for you.`,
      'Log an update on an older check-up or remove its recovery photos, then try again. Your answers are still here.'],
      confirmLabel: 'OK', alert: true });
    return null;
  }
  const name = CAUSE_BY_KEY[oldest.topCause]?.title || 'check-up';
  const ok = await ask({ title: 'Make room for this check-up?', body: [
    `Windowsill keeps ${MAX_CHECKUPS} check-ups for each plant. Saving this one removes the oldest finished one, from ${fmtLong(oldest.date)} (${name}).`,
    'Open follow-ups and check-ups with recovery photos are always kept. Export a backup first if you want a copy.'],
    confirmLabel: 'Save check-up' });
  return ok ? p.checkups.filter(c => c !== oldest) : null;
}
async function finishCheckup() {
  const st = state.doctor;
  if (inFlight.has(st)) return;
  inFlight.add(st);
  try { await saveCheckup(st); } finally { inFlight.delete(st); }
}
async function saveCheckup(st) {
  const p = docPlant(), initialRoute = location.hash;
  if (st.plantId && !p) {
    clearDoctorDraft(); state.doctor = docFresh(); goReplace(sectionHome());
    toast('This plant is no longer in your collection.');
    return;
  }
  const ranked = diagnose(st);
  if (p) {
    const t = todayKey();
    const previous = docRecord();
    let c = previous && { ...previous };
    const fresh = !c;
    if (!c) c = { id: uid(), date: t, checklistDone: [], followUp: null, outcome: null };
    Object.assign(c, { symptoms: [...st.symptoms], answers: { ...st.answers }, fromLog: { ...st.fromLog }, flags: { ...st.flags }, topCause: ranked[0].key, ranked: ranked.slice(0, 3).filter((x, i) => !i || x.score > 0).map(x => x.key) });
    const prev = p.checkups;
    let kept = prev;
    if (fresh && prev.length >= MAX_CHECKUPS) {
      kept = await makeRoomForCheckup(p);
      if (!kept || state.doctor !== st || docPlant() !== p) return;
    }
    const checkups = fresh ? [...kept, c] : prev.map(item => item === previous ? c : item);
    try {
      await savePlant({ ...p, checkups });
      p.checkups = checkups;
      st.checkupId = c.id;
      updateBadge();
    } catch (e) {
      if (['NotFoundError', 'InvalidStateError'].includes(e.name)) {
        clearDoctorDraft(); state.doctor = docFresh(); goReplace(sectionHome());
      }
      saveFailed(e);
      return;
    }
  }
  if (state.doctor !== st || location.hash !== initialRoute) return;
  st.result = { ranked }; st.highlight = null; st.done = st.done.filter(k => k.startsWith(ranked[0].key + ':'));
  clearDoctorDraft();
  if (!p) st.leaf = null;
  go('#/doctor/result');
}

// Step 4: the result
function docResult() {
  const st = state.doctor, p = docPlant(), rec = docRecord();
  let order = st.result.ranked;
  if (st.highlight) order = [order.find(x => x.key === st.highlight), ...order.filter(x => x.key !== st.highlight)].filter(Boolean);
  const top = order[0], cause = CAUSE_BY_KEY[top.key];
  let savedTicks = rec ? [...rec.checklistDone] : [];
  const { wrap, body } = docShell(4, p ? `${p.name}’s check-up` : 'Your check-up', rec && st.viewing ? `From ${fmtLong(rec.date)}` : null);
  if (st.highlight) body.append(h('p', { class: 'context pad-in', text: `Sorry ${p ? p.name : 'it'} isn’t better yet. Here’s the next most likely cause to look at.` }));
  const urg = cause.urgency;
  const checkFirst = cause.key === 'underwater' && st.answers.soil !== 'dry'; // thirsty is a guess until the soil was checked
  const alsoWet = st.answers.soil === 'wet' && !WET_CAUSES.includes(cause.key);
  body.append(h('section', { class: 'res-top urg-' + urg, 'aria-labelledby': 'res-title' },
    h('p', { class: 'res-kicker', text: st.highlight ? 'Next most likely' : 'Suggested cause' }),
    h('h2', { id: 'res-title', text: cause.title }),
    h('div', { class: 'res-pills' }, h('span', { class: 'pill pill-conf', text: top.conf }), h('span', { class: 'pill pill-urg', text: URGENCY_LABEL[urg] })),
    cause.pests ? h('p', { class: 'res-first', text: 'Move it away from other plants first.' }) : null,
    checkFirst ? h('p', { class: 'res-first', text: 'Check the soil first.' }) : null,
    h('p', { text: checkFirst ? 'It may be short of water. Push a finger 1–2 inches into the soil, and water only if it’s dry there.' : cause.summary }),
    top.why.length ? h('p', { class: 'res-because', text: becauseText(top.why[0]) }) : null,
    alsoWet ? h('p', { class: 'res-soil', text: 'The soil is wet too. Let the top 2 inches dry before you water again.' }) : null));
  const steps = h('ul', { class: 'checklist' }, cause.steps.map((s, i) => {
    const key = `${cause.key}:${i}`;
    return h('li', null, h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: st.done.includes(key), onchange: e => tick(key, e.target.checked) }), h('span', { text: s })));
  }));
  const todo = h('section', { class: 'section', 'aria-labelledby': 'h-todo' }, h('h2', { id: 'h-todo', text: 'Recommended next steps' }), steps);
  if (cause.treat) todo.append(h('p', { class: 'hint', text: 'Keep pets away from the plant while you treat it, until the leaves are dry.' }));
  const sp = p && CARE_BY_KEY[p.speciesKey];
  const tip = sp && TRAIT_TIPS.find(x => sp.traits && sp.traits[x.trait] && x.causes.includes(cause.key));
  if (tip) todo.append(h('p', { class: 'hint species-tip', text: tip.text(speciesShort(sp)) }));
  body.append(todo);
  if (rec) body.append(h('p', { class: 'pad doc-saved', text: 'Saved to ' + p.name + '’s history' }));
  if (top.why.length > 1) body.append(h('details', { class: 'section doc-why' },
    h('summary', { text: 'More reasons' }),
    h('ul', { class: 'why' }, top.why.slice(1).map(w => h('li', { text: w.text + '.' })))));

  const status = h('p', { class: 'doc-status', role: 'status', 'aria-live': 'polite' });
  if (p && p.archived) body.append(h('p', { class: 'pad hint', text: `${p.name} is archived, so there are no reminders for it. Restore it to pick this plan up again.` })); // 1.25.1
  else if (p) {
    const act = (ic, label, fn, cls = 'secondary') => h('button', { type: 'button', class: `btn ${cls} wide`, onclick: fn }, icon(ic), label);
    const wet = WET_CAUSES.includes(cause.key), dry = cause.key === 'underwater';
    // An old thirsty result must not suggest watering a plant that has had water since.
    const thirsty = dry && lastOf(p, 'water') !== todayKey() && (!rec || rec.date === todayKey() || daysUntil(p) <= 0);
    const pause = cls => act('water', 'Pause watering', () => docPause(p, status, cause.key === 'rootrot' ? 7 : 5), cls);
    body.append(h('section', { class: 'section', 'aria-labelledby': 'h-act' }, h('h2', { id: 'h-act', text: 'What to do now' }),
      // 1.22: the action that fits the cause and the re-check reminder; the rest waits under "More options".
      h('div', { class: 'btn-col' },
        wet ? pause('primary') : thirsty ? (checkFirst ? act('water', 'I checked the soil', () => docCheckSoil(p), 'primary') : act('water', 'Water now', () => logAction(p, 'water'), 'water')) : null,
        act('today', 'Remind me to re-check', () => docRemind(p, status))),
      status,
      h('details', { class: 'doc-more-acts' }, h('summary', { text: 'More options' }),
        h('div', { class: 'btn-col' },
          act('note', 'Log what I did', () => docLogNote(p, cause, status)),
          wet || dry ? null : pause(),
          act('edit', 'Change watering schedule', () => { state.focusField = 'f-water'; go(`#/edit/${encodeURIComponent(p.id)}`); })))));
  }
  if (rec) body.append(doctorRecovery(p, rec, st));
  const others = order.slice(1, 4).filter(x => x.score > 0);
  if (others.length) body.append(h('section', { class: 'section', 'aria-labelledby': 'h-other' }, h('h2', { id: 'h-other', text: 'Other possibilities' }),
    others.map(o => { const c = CAUSE_BY_KEY[o.key]; return h('details', { class: 'more-cause' },
      h('summary', null, h('span', { class: 'more-title', text: c.title }), h('span', { class: 'pill pill-conf', text: o.conf })),
      h('div', { class: 'more-body' }, h('p', null, h('strong', { text: 'How to tell: ' }), c.tell), h('p', null, h('strong', { text: 'What to do: ' }), c.steps.join(' ')))); })));
  body.append(h('div', { class: 'pad doc-end' },
    rec ? h('a', { class: 'doc-history-link', href: '#/doctor/history' }, 'Check-up history', icon('next')) : null,
    p ? h('a', { class: 'btn primary wide', href: `#/plant/${encodeURIComponent(p.id)}`, onclick: e => {
      const back = st.returnDepth && state.depth > st.returnDepth ? st.returnDepth - state.depth : 0;
      if (back) { e.preventDefault(); history.go(back); } } }, `Back to ${p.name}`)
      : h('a', { class: 'btn primary wide', href: state.section === 'doctor' ? '#/today' : sectionHome() }, 'Done'),
    h('button', { type: 'button', class: 'link-btn', onclick: () => { state.doctor = docFresh(); go('#/doctor'); } }, 'Start a new check-up')));
  setTimeout(() => announce2(`Suggested cause: ${cause.title}. ${top.conf}. ${URGENCY_LABEL[urg]}.`), 400);
  return wrap;

  function tick(key, on) {
    st.done = on ? [...new Set([...st.done, key])] : st.done.filter(k => k !== key);
    const c = docRecord(); if (!c) return;
    c.checklistDone = [...st.done];
    // Wait for the tick before: two overlapping saves of one plant look like an edit from another window.
    tickSave = tickSave.then(async () => {
      const ticks = [...c.checklistDone];
      await savePlant(p); savedTicks = ticks;
    }).catch(e => {
      c.checklistDone = [...savedTicks]; st.done = [...savedTicks];
      if (state.doctor === st && route().id === 'result') render(false);
      saveFailed(e);
    });
  }
}
let tickSave = Promise.resolve();
// "Because the soil is wet or soggy." Log facts start with the plant's name, so those keep their capital.
const becauseText = w => `Because ${(w.own || /^([sa]:|c:(winter|growing)$)/.test(w.id)) ? w.text[0].toLowerCase() + w.text.slice(1) : w.text}.`;
function announce2(text) { // polite screen-reader line for a new result (the toast region is for toasts)
  let el = document.getElementById('doc-live');
  if (!el) { el = h('div', { id: 'doc-live', class: 'sr-only', role: 'status', 'aria-live': 'polite' }); document.body.append(el); }
  el.textContent = ''; setTimeout(() => { el.textContent = text; }, 50);
}
const docDays = (name, opts, def) => h('div', { class: 'seg', role: 'radiogroup', 'aria-label': name },
  opts.map(n => h('label', { class: 'seg-opt' }, h('input', { type: 'radio', name: 'docdays', value: n, checked: n === def }), h('span', { text: `${n} days` }))));
// "Too thirsty" without a soil answer: ask for it here, then score the same check-up again.
async function docCheckSoil(p) {
  const st = state.doctor, q = DOC_Q.soil, before = st.answers.soil;
  const group = h('div', { class: 'seg soil-seg', role: 'radiogroup', 'aria-label': q.short }, q.opts.filter(([v]) => v !== 'unsure').map(([v, label]) =>
    h('label', { class: 'seg-opt' }, h('input', { type: 'radio', name: 'docsoil', value: v }), h('span', { text: label }))));
  const v = await ask({ title: 'How does the soil feel?', body: 'Push a finger in 1–2 inches, about to your second knuckle.', content: [group],
    collect: () => group.querySelector('input:checked')?.value || { error: 'Choose how it feels.' }, confirmLabel: 'Update result' });
  if (!v || state.doctor !== st) return;
  const shown = st.result;
  st.answers.soil = v; delete st.fromLog.soil;
  if (!st.qs.includes('soil')) st.qs = [...st.qs, 'soil'];
  await finishCheckup();
  if (state.doctor !== st) return;
  if (st.result === shown) { if (before === undefined) delete st.answers.soil; else st.answers.soil = before; return; } // not saved
  render();
}
async function docLogNote(p, cause, status) {
  const ticked = cause.steps.filter((s, i) => state.doctor.done.includes(`${cause.key}:${i}`));
  const text = await ask({ title: 'Log what you did', body: `This adds a note to ${p.name}’s log.`, confirmLabel: 'Add to log',
    textarea: { label: 'Note', value: `Check-up: ${cause.title.toLowerCase()}.${ticked.length ? ' Did: ' + ticked.join(' ') : ''}`.slice(0, 500) } });
  if (!text) return;
  const entry = { type: 'note', date: todayKey(), text: text.slice(0, 500) };
  p.log.push(entry);
  try { await savePlant(p); } catch (e) { p.log.splice(p.log.indexOf(entry), 1); saveFailed(e); return; }
  status.textContent = `Added to ${p.name}’s log.`;
  toast(`Note added to ${p.name}`, { label: 'Undo', fn: async () => {
    const i = p.log.indexOf(entry); if (i < 0) return; p.log.splice(i, 1);
    try { await savePlant(p); } catch (e) { p.log.push(entry); saveFailed(e); return; }
    status.textContent = ''; toast('Undone');
  } });
}
async function docPause(p, status, days = 5) {
  const group = docDays('Pause watering for', CARE_DELAYS.pause, days);
  const n = await ask({ title: 'Pause watering?', body: `${p.name} won’t show as due until then. Check the soil before you water again.`, content: [group],
    collect: () => Number(group.querySelector('input:checked').value), confirmLabel: 'Pause watering' });
  if (!n) return;
  const prev = p.snoozeUntil; p.snoozeUntil = addDays(todayKey(), n);
  try { await savePlant(p); } catch (e) { p.snoozeUntil = prev; saveFailed(e); return; }
  updateBadge(); status.textContent = `Watering paused until ${fmtLong(p.snoozeUntil)}.`;
  toast(`Watering paused for ${p.name}`, { label: 'Undo', fn: async () => {
    const cur = p.snoozeUntil; p.snoozeUntil = prev;
    try { await savePlant(p); } catch (e) { p.snoozeUntil = cur; saveFailed(e); return; }
    updateBadge(); status.textContent = ''; toast('Undone');
  } });
}
async function docRemind(p, status) {
  const c = docRecord();
  if (!c) { saveFailed(new Error('check-up not saved')); return; }
  const group = docDays('Re-check in', CARE_DELAYS.recheck, 7);
  const n = await ask({ title: 'Remind me to re-check', body: `Today will ask how ${p.name} is doing.`, content: [group],
    collect: () => Number(group.querySelector('input:checked').value), confirmLabel: 'Set reminder' });
  if (!n) return;
  const prev = [c.followUp, c.outcome, c.outcomeDate]; c.followUp = addDays(todayKey(), n); c.outcome = null; delete c.outcomeDate;
  try { await savePlant(p); } catch (e) { [c.followUp, c.outcome, c.outcomeDate] = prev; saveFailed(e); return; }
  updateBadge();
  status.textContent = `We’ll ask about ${p.name} on ${fmtLong(c.followUp)}.`;
}

/* Today: "How's <name> doing?" on the follow-up date. */
function followUpCard(p, c, delay) {
  // 1.18: the first and the latest photo since the check-up, the steps she ticked, and every earlier answer.
  const linked = (p.growth || []).filter(g => g.checkupId === c.id), latest = (p.growth || []).filter(g => g.date >= c.date).at(-1);
  const pair = linked[0] && latest && latest !== linked[0] ? [linked[0], latest] : linked[0] ? [linked[0]] : [];
  const steps = CAUSE_BY_KEY[c.topCause].steps.length, ticked = (c.checklistDone || []).filter(k => k.startsWith(c.topCause + ':')).length;
  const before = (c.outcomes || []).slice(-3).map(o => OUTCOME_LABEL[o.outcome] + ' on ' + fmt(o.date)).join(', ');
  return h('aside', { class: 'followup', 'aria-labelledby': `fu-${c.id}` },
    h('h2', { id: `fu-${c.id}`, text: `How’s ${p.name} doing?` }),
    h('p', { class: 'muted', text: `Check-up on ${fmt(c.date)}: ${CAUSE_BY_KEY[c.topCause].title.toLowerCase()}.` }),
    pair.length ? h('div', { class: 'fu-photos' }, pair.map((g, i) => h('figure', null, profileImage(p, g, 'fu-photo'),
      h('figcaption', { text: (i ? 'Latest · ' : 'First · ') + fmt(g.date) })))) : null,
    h('p', { class: 'muted small fu-facts', text: [steps ? `${ticked} of ${plural(steps, 'step')} done` : '', before ? 'Earlier: ' + before : ''].filter(Boolean).join(' · ') }),
    h('div', { class: 'btn-row' }, ['better', 'same', 'worse'].map(o => h('button', { type: 'button', class: 'btn small ' + (o === 'better' ? 'primary' : 'secondary'), onclick: () => setOutcome(p, c, o) }, o[0].toUpperCase() + o.slice(1)))), delay);
}
async function setOutcome(p, c, o) {
  const prev = [c.outcome, c.followUp, c.outcomeDate, c.outcomes];
  if (c.outcome) return;
  c.outcome = o; c.outcomeDate = todayKey(); c.followUp = null;
  c.outcomes = [...(c.outcomes || []), { date: c.outcomeDate, outcome: o }].slice(-20);
  try { await savePlant(p); } catch (e) { [c.outcome, c.followUp, c.outcomeDate, c.outcomes] = prev; saveFailed(e); return; }
  updateBadge();
  if (o === 'better') { render(false); careFeedback(); toast(`So glad ${p.name} is doing better.`); }
  else openCheckup(p, c, true);
}

/* Plant detail: "Something wrong?" and past check-ups. */
function outcomeHistory(c) {
  const list = (Array.isArray(c.outcomes) ? c.outcomes : []).filter(o => o && isKey(o.date) && own(OUTCOME_LABEL, o.outcome)).slice(-20).map(o => ({ date: o.date, outcome: o.outcome }));
  if (!list.length && own(OUTCOME_LABEL, c.outcome) && isKey(c.outcomeDate)) list.push({ date: c.outcomeDate, outcome: c.outcome }); // from before 1.18
  return list.length ? { outcomes: list } : {};
}
function normalizeCheckup(c) {
  if (!c || typeof c !== 'object' || !isKey(c.date)) return null;
  const str = (v, max) => (typeof v === 'string' ? v : '').slice(0, max);
  const symptoms = [...new Set((Array.isArray(c.symptoms) ? c.symptoms : []).filter(k => typeof k === 'string' && own(DOC_SYMPTOM, k)))].slice(0, DOC_MAX_SYMPTOMS);
  const answers = {}, fromLog = {}, flags = {};
  if (c.answers && typeof c.answers === 'object') for (const [k, v] of Object.entries(c.answers)) { const a = own(DOC_Q, k) ? cleanAnswer(DOC_Q[k], v) : undefined; if (a !== undefined) answers[k] = a; }
  if (c.fromLog && typeof c.fromLog === 'object') for (const k of Object.keys(answers)) if (c.fromLog[k] === true) fromLog[k] = true;
  if (c.flags && typeof c.flags === 'object') for (const f of DOC_FLAGS) if (typeof c.flags[f] === 'string') flags[f] = c.flags[f].slice(0, 160);
  const ranked = [...new Set((Array.isArray(c.ranked) ? c.ranked : []).filter(k => typeof k === 'string' && own(CAUSE_BY_KEY, k)))].slice(0, 3);
  const topCause = typeof c.topCause === 'string' && own(CAUSE_BY_KEY, c.topCause) ? c.topCause : ranked[0];
  if (!topCause || !symptoms.length) return null;
  if (!ranked.includes(topCause)) ranked.unshift(topCause);
  return { id: str(c.id, 80) || uid(), date: c.date, symptoms, answers, fromLog, flags, topCause, ranked: ranked.slice(0, 3),
    checklistDone: [...new Set((Array.isArray(c.checklistDone) ? c.checklistDone : []).filter(k => typeof k === 'string' && /^[a-z]+:\d{1,2}$/.test(k) && own(CAUSE_BY_KEY, k.split(':')[0])))].slice(0, 40),
    ...(isKey(c.outcomeDate) ? { outcomeDate: c.outcomeDate } : {}),
    followUp: isKey(c.followUp) ? c.followUp : null, outcome: ['better', 'same', 'worse'].includes(c.outcome) ? c.outcome : null,
    // Every Better / Same / Worse she gave, oldest first (1.18). A new re-check never erases an earlier answer.
    ...outcomeHistory(c) };
}
state.doctor = docFresh();

/* ---------------- Views: Settings ---------------- */
function viewSettings() {
  const s = state.settings;
  const wrap = h('div', { class: 'view settings' }, h('header', { class: 'page-head' }, h('h1', { text: 'Settings' })));
  const group = (title, ...rows) => h('section', { class: 'pref-group' },
    h('h2', { text: title }), h('div', { class: 'pref-list' }, rows));
  const row = (symbol, label, value) => [
    h('span', { class: 'pref-icon' }, icon(symbol)),
    h('span', { class: 'pref-caption' }, h('strong', { text: label }), value ? h('span', { class: 'pref-value', text: value }) : null),
    icon('next', 'ico pref-arrow')
  ];
  // Preserve expanded rows when exporting, importing or refreshing from storage.
  const panel = (key, symbol, label, value, ...children) => {
    const id = 'pref-' + key;
    return h('details', { id, open: !!document.getElementById(id)?.open },
      h('summary', null, row(symbol, label, value)), h('div', { class: 'pref-body' }, children));
  };
  const help = text => h('p', { class: 'help', text });
  const date = key => fmt(key, { month: 'short', day: 'numeric', year: 'numeric' });
  const pace = () => winterActive() ? 'Winter pace' : 'Normal pace';
  const seasonValue = () => s.winterMode === 'auto' ? 'Auto · ' + pace() : pace();
  const timeLabel = () => new Date('2000-01-01T' + s.reminderTime).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const reminderValue = () => (s.calendarMode === 'daily' ? 'Daily' : 'Per plant') + ' · ' + timeLabel();
  const changed = async (key, value) => {
    const prev = s[key];
    s[key] = value;
    refresh();
    try { await saveSettings(); updateBadge(); }
    catch (error) {
      if (s[key] === value) { s[key] = prev; render(false); }
      saveFailed(error);
    }
  };
  const radios = (name, legend, opts, val, onPick, help) => h('fieldset', { class: 'seg-field' }, h('legend', { class: 'label', text: legend }),
    help ? h('p', { class: 'help', text: help }) : null,
    h('div', { class: 'seg' }, opts.map(([v, label]) => h('label', { class: 'seg-opt' },
      h('input', { type: 'radio', name, value: v, checked: val === v, onchange: () => onPick(v) }), h('span', { text: label })))));

  const seasons = panel('season', 'water', 'Winter watering', seasonValue(),
    radios('winter', 'Water less often in winter', [['auto', 'Auto'], ['on', 'Always'], ['off', 'Never']], s.winterMode, v => changed('winterMode', v),
      'Plants drink less in winter, so reminders come a little less often (about a third more days between them). Auto follows the seasons where you live.'),
    radios('hemi', 'Which half of the world do you live in?', [['north', 'North'], ['south', 'South']], s.hemisphere, v => changed('hemisphere', v),
      'Winter is November to February in the north (USA, Canada, Europe) and May to August in the south (Australia, South America).'));
  const timeI = h('input', { id: 's-time', type: 'time', class: 'input', value: s.reminderTime });
  function saveTime() {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeI.value)) return;
    if (timeI.value !== s.reminderTime) changed('reminderTime', timeI.value);
  }
  timeI.addEventListener('input', saveTime);
  timeI.addEventListener('change', () => { saveTime(); timeI.value = s.reminderTime; });
  const lastIcs = state.meta.lastIcsExport;
  const warning = h('p', { class: 'notice', role: 'status' });
  const exportButton = h('button', { type: 'button', class: 'btn primary wide', onclick: exportICS }, icon('calendar'), 'Add to my calendar');
  const modeHelp = help('');
  const reminders = panel('rem', 'calendar', 'Calendar reminders', 'Not set up yet',
    radios('calmode', 'Reminder schedule', [['daily', 'Daily'], ['plant', 'Per plant']], s.calendarMode, v => changed('calendarMode', v)),
    modeHelp, h('div', { class: 'pref-time' }, h('label', { class: 'label', for: 's-time', text: 'Reminder time' }), timeI),
    warning, exportButton, isIOS ? help(IOS_ICS_HINT) : null,
    lastIcs ? help('Last added ' + date(lastIcs.date) + '.') : null);
  function refresh() {
    seasons.querySelector('.pref-value').textContent = seasonValue();
    const daily = s.calendarMode === 'daily';
    modeHelp.textContent = daily ? 'One reminder a day to open Windowsill.' : 'A reminder for each plant’s watering day only. Add them again after postponing, a change of season or watering off schedule. Daily also covers feeding and check-ups.';
    exportButton.disabled = !daily && !activePlants().length;
    const switched = lastIcs && lastIcs.mode !== s.calendarMode;
    const stale = lastIcs && !switched && lastIcs.signature !== (daily ? s.reminderTime : icsSignature());
    reminders.querySelector('.pref-value').textContent = !lastIcs ? 'Not set up yet' :
      switched || stale ? 'Needs updating' : reminderValue();
    warning.textContent = exportButton.disabled ? 'Add a plant first or choose Daily.' :
      switched ? 'Remove the old reminders in your calendar before switching schedules.' :
      stale ? 'Tap Add to my calendar again to update it.' : '';
    warning.hidden = !warning.textContent;
  }
  refresh();
  let theme = getTheme();
  const lookValue = t => t === 'system' ? 'Auto · matches your phone' : THEMES[t];
  const look = panel('look', 'sun', 'Light or dark', lookValue(theme),
    radios('theme', 'Show Windowsill in', Object.entries(THEMES), theme, v => {
      theme = v; setTheme(v); look.querySelector('.pref-value').textContent = lookValue(v);
    }, 'Auto follows your phone’s light and dark setting.'));
  wrap.append(group('Look', look));
  wrap.append(group('Plant care', seasons, reminders,
    h('a', { class: 'pref-link', href: '#/sitter' }, row('print', 'Plant-sitter sheet', 'Printable care instructions')),
    h('a', { class: 'pref-link', href: '#/guide' }, row('plants', 'Plant guide', 'Look up any plant’s care and pet safety'))));

  const importI = h('input', { type: 'file', accept: 'application/json,.json', id: 's-import', class: 'sr-only', onchange: importJSON });
  const backup = panel('backup', 'download', 'Backup', state.meta.lastBackup ? 'Last saved ' + date(state.meta.lastBackup) : 'No backup yet',
    help('Your plants and photos live on this phone only. Save a backup before changing phones. Restoring a backup replaces the plants in the app now. Recent scans are not part of backups: the last eight stay on this phone only.'),
    h('div', { class: 'btn-col' },
      h('button', { type: 'button', class: 'btn secondary wide', onclick: exportJSON }, icon('download'), 'Save a backup'),
      state.plants.length ? h('p', { class: 'muted small backup-counts', text: backupCounts() }) : null,
      importI, h('label', { for: 's-import', class: 'btn secondary wide' }, icon('upload'), 'Restore from a backup'),
      state.plants.length ? h('button', { type: 'button', class: 'btn secondary wide', onclick: exportCSV }, icon('download'), 'Save care log as a spreadsheet') : null,
      state.plants.length ? help('A spreadsheet of care dates and notes. It is not a backup: it has no photos and can’t be restored.') : null));

  const samples = state.plants.filter(p => p.sample);
  const examples = samples.length ? h('div', { class: 'pref-samples' },
    h('button', { type: 'button', class: 'btn secondary wide', onclick: async () => {
      const gone = new Set(); // a failure part way keeps the screen in step with what was deleted (1.15.14)
      try { for (const p of samples) { await DB.deletePlantAndPhotos(p.id, p._rev); gone.add(p); [p.photoId, p.thumbId, ...p.growth.map(g => g.id)].forEach(id => id && forgetPhoto(id)); } }
      catch (e) { state.plants = state.plants.filter(p => !gone.has(p)); render(false); saveFailed(e); return; }
      state.plants = state.plants.filter(p => !p.sample); updateBadge(); render(false); toast(`Removed ${plural(samples.length, 'example plant')}`);
    } }, `Remove ${plural(samples.length, 'example plant')}`)) : null;

  const install = isStandalone() ? null : panel('install', 'share', 'Add to Home Screen', null,
      h('h3', { class: 'small-h', text: 'iPhone or iPad' }),
      h('p', null, 'Open this page in Safari, tap the Share button ', icon('share', 'ico inline'), ', then ', h('strong', null, 'Add to Home Screen'), '.'),
      h('h3', { class: 'small-h', text: 'Android' }),
      h('p', null, 'Open this page in Chrome, tap the menu ', h('strong', null, '⋮'), ', then ', h('strong', null, 'Install app'), ' or ', h('strong', null, 'Add to Home screen'), '.'),
      state.installPrompt ? h('button', { type: 'button', class: 'btn primary', onclick: async () => { const e = state.installPrompt; state.installPrompt = null; e.prompt(); try { await e.userChoice; } catch (x) {} render(false); } }, 'Install app') : null);

  const storeP = h('p', { class: 'help' });
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(({ usage = 0 }) => { storeP.textContent = `Windowsill is using about ${(usage / 1048576).toFixed(1)} MB on this phone.`; }).catch(() => {});
  const consent = state.meta.plantnetConsent === true;
  const privacy = panel('privacy', 'scan', 'Plant ID', !plantnetReady() ? 'Unavailable' : consent ? 'Sends photos to name a plant' : 'Asks before sending a photo',
    help(!plantnetReady() ? 'Plant ID is unavailable. You can still check leaf colors offline.' :
      consent ? 'When you identify a plant, Windowsill sends the photos you picked (up to five) to Pl@ntNet. Leaf color checks stay on this device.' :
      'The scanner asks before sending your photos to Pl@ntNet for identification. Leaf color checks stay on this device.'),
    plantnetReady() && consent ? h('button', { type: 'button', class: 'btn secondary', onclick: async () => { state.meta.plantnetConsent = null; await DB.setMeta('plantnetConsent', null); render(false); toast('Plant ID turned off'); } }, 'Turn off plant ID') : null);
  // 1.22: "Erase all data" closes this group (it sat alone in red right above the tab bar as "Reset everything").
  wrap.append(group('Data & privacy', backup, privacy, examples,
    h('button', { type: 'button', class: 'pref-link pref-erase', onclick: resetAll }, h('span', { class: 'pref-icon' }, icon('trash')), h('span', { class: 'pref-caption' }, h('strong', { text: 'Erase all data' }), h('span', { class: 'pref-value', text: 'Remove every plant and start over' })))));
  const about = panel('about', 'heart', 'About Windowsill', 'Version ' + APP_VERSION,
    isStandalone() ? help('Installed on this device.') : null,
    PERSONAL_NOTE.text ? h('div', { class: 'note-card quiet' }, h('h3', { class: 'note-h' }, icon('heart'), NOTE_TITLE), h('p', { class: 'note-text', text: PERSONAL_NOTE.text }),
      PERSONAL_NOTE.from ? h('p', { class: 'note-from', text: `– ${PERSONAL_NOTE.from}` }) : null) : null,
    help('No accounts or tracking. Plant ID is the only feature that sends a photo to Pl@ntNet.'), storeP,
    help('Plant ID by Pl@ntNet (plantnet.org). Pet safety follows the ASPCA plant lists.'));
  wrap.append(group('Windowsill', install, about));
  return wrap;
}

/* ---------------- Calendar (.ics) ---------------- */
function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n'); }
// RFC 5545: lines over 75 octets are folded. Count UTF-8 bytes and never split a character (emoji are 4 bytes).
function icsFold(line) {
  const out = []; let cur = '', n = 0;
  for (const ch of line) { const b = ch.codePointAt(0) < 0x80 ? 1 : ch.codePointAt(0) < 0x800 ? 2 : ch.codePointAt(0) < 0x10000 ? 3 : 4;
    if (n + b > 75) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; }
  out.push(cur); return out.join('\r\n');
}
function reminderFor(p, today) {
  const due = dueDate(p);
  const start = due < today ? today : due;
  const title = (checkSoilFirst(p) ? 'Check soil for ' : 'Water ') + p.name;
  return { start, title, iv: intervalOn(p, start) };
}
function icsSignature() {
  const today = todayKey();
  const schedules = activePlants().sort((a, b) => a.id.localeCompare(b.id))
    .map(p => { // the repeating series, not its next date: watering on schedule keeps the same calendar events (1.15.14)
      const r = reminderFor(p, today);
      return [p.id, p.speciesKey, r.title, r.iv, ((diffDays('2000-01-01', r.start) % r.iv) + r.iv) % r.iv];
    });
  return JSON.stringify([state.settings.reminderTime, schedules]);
}
async function exportICS() {
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const [hh, mm] = state.settings.reminderTime.split(':').map(Number);
  const seq = Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 60000);
  const t = todayKey();
  const mode = state.settings.calendarMode === 'plant' ? 'plant' : 'daily';
  const signature = mode === 'plant' ? icsSignature() : state.settings.reminderTime;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Windowsill//Plant care//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Windowsill watering'];
  if (mode === 'daily') {
    // One recurring daily event at the reminder time (floating local time), alarm at the start.
    lines.push('BEGIN:VEVENT', 'UID:windowsill-daily@windowsill.app', `DTSTAMP:${stamp}`, `LAST-MODIFIED:${stamp}`, `SEQUENCE:${seq}`,
      `DTSTART:${t.replace(/-/g, '')}T${pad(hh)}${pad(mm)}00`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
      'SUMMARY:Check Windowsill', `DESCRIPTION:${icsEscape('Open Windowsill to see today’s watering, feeding and check-ups.')}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Check Windowsill', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  for (const p of mode === 'plant' ? activePlants() : []) {
    const { start, title, iv } = reminderFor(p, t);
    const sp = CARE_BY_KEY[p.speciesKey];
    lines.push('BEGIN:VEVENT', `UID:windowsill-${icsEscape(p.id)}@windowsill.app`, `DTSTAMP:${stamp}`, `LAST-MODIFIED:${stamp}`, `SEQUENCE:${seq}`,
      `DTSTART;VALUE=DATE:${start.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(start, 1).replace(/-/g, '')}`,
      `RRULE:FREQ=DAILY;INTERVAL=${iv}`,
      `SUMMARY:${icsEscape(title)}`,
      `DESCRIPTION:${icsEscape(`${sp ? sp.tip + ' ' : ''}Check the soil first. Log it in Windowsill when done.`)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(title)}`, `TRIGGER:PT${hh}H${mm}M`, 'END:VALARM',
      'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  const how = await saveFile('windowsill-reminders.ics', 'text/calendar', lines.map(icsFold).join('\r\n') + '\r\n', 'Windowsill reminders');
  if (how === 'cancelled') return;
  state.meta.lastIcsExport = { date: t, mode, signature };
  await DB.setMeta('lastIcsExport', state.meta.lastIcsExport);
  if (route().name === 'settings') render(false);
  toast(how === 'shared' ? IOS_ICS_HINT : 'Calendar file ready. Open it to add the reminders.');
}
const IOS_ICS_HINT = 'Tap Save to Files, then open the file in the Files app to add it to Calendar.';

/* ---------------- Files: share sheet on phones (works in the installed iPhone app), download elsewhere ---------------- */
function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
async function saveFile(name, type, text, title) { // -> 'shared' | 'cancelled' | 'downloaded'
  if ((isIOS || isAndroid) && navigator.canShare && navigator.share && typeof File === 'function') {
    try {
      const file = new File([text], name, { type });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: title || name }); return 'shared'; }
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled'; // user closed the share sheet: say nothing
    }
  }
  download(name, type, text);
  return 'downloaded';
}
const yieldUI = () => new Promise(r => setTimeout(r, 0));
function progress(msg) { // a toast that stays until replaced (long backups)
  const t = $('#toast'); clearTimeout(toastTimer);
  t.replaceChildren(h('span', { class: 'toast-msg', text: msg })); t.hidden = false;
}
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
async function photoDataURL(id) { try { const r = await DB.getPhoto(id); return r && r.blob ? await blobToDataURL(r.blob) : null; } catch (e) { return null; } }
/* Same backup format as before: photos inlined as data URLs on each plant, so older backups still import
 * and newer ones import into older versions. Built plant by plant (Blob parts) to stay responsive. */
async function verifyPhoto(url) {
  if (!/^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(url)) throw new Error('Missing image');
  const img = new Image();
  img.src = url;
  try { await img.decode(); } finally { img.removeAttribute('src'); }
}
async function withBackupLock(key, action) {
  if (state.exporting || state.importing) return;
  state[key] = true;
  try { await action(); }
  catch (error) {
    console.warn('Backup failed', error);
    toast('Couldn’t finish. Check the backup file and available storage.');
  } finally {
    state[key] = false;
    if (sync.pending) await reloadFromDB(true);
  }
}
function exportJSON() { return withBackupLock('exporting', buildBackup); }
/* What a backup will hold (1.17), shown under Export backup. */
function backupCounts() {
  const ps = state.plants, sum = f => ps.reduce((n, p) => n + f(p), 0);
  const archived = sum(p => +!!p.archived), photos = sum(p => +hasPhoto(p) + p.growth.length);
  return 'Includes ' + [plural(ps.length, 'plant') + (archived ? ` (${archived} archived)` : ''), plural(photos, 'photo'),
    plural(sum(p => p.log.length), 'care entry').replace('entrys', 'entries'), plural(sum(p => p.checkups.length), 'check-up'),
    plural(sum(p => p.observations.length), 'soil check')].join(', ') + '.';
}
/* Care log as CSV (1.17): no photos, not restorable. Cells that a spreadsheet would run as a formula get a leading
 * apostrophe, and every cell is quoted. */
const csvCell = v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
function careCSV() {
  const rows = [['Date', 'Plant', 'Room', 'Kind', 'What', 'Details']];
  for (const p of [...state.plants].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)))
    for (const e of historyEvents(p).reverse()) if (!e.photo) rows.push([e.date, p.name, p.room, HISTORY_KIND_LABEL[e.kind], e.title, e.text]);
  return '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
async function exportCSV() {
  if (inFlight.has('csv')) return;
  inFlight.add('csv');
  try {
    const how = await saveFile(`windowsill-care-log-${todayKey()}.csv`, 'text/csv', careCSV(), 'Windowsill care log');
    if (how && how !== 'cancelled') toast('Care log saved. Keep using Save a backup for a real backup.');
  } catch (e) { toast('Couldn’t make the care log. Please try again.'); }
  finally { inFlight.delete('csv'); }
}
async function buildBackup() {
  const plants = structuredClone(state.plants);
  let count = 0;
  const skipped = [];
  const t = todayKey(), started = Date.now(), n = plants.length;
  const showProgress = state.plants.some(p => hasPhoto(p) || p.growth.length);
  const head = JSON.stringify({ app: 'windowsill', version: APP_VERSION, exportedAt: new Date().toISOString(), settings: state.settings });
  const parts = [head.slice(0, -1) + ',"plants":['];
  for (let i = 0; i < n; i++) {
    const p = plants[i];
    if (showProgress) progress('Checking backup · ' + (i + 1) + ' of ' + n + ' plants');
    const { _rev, photoId, thumbId, ...out } = p;
    // A missing or unreadable photo no longer stops the whole backup (1.15.14): it is left out and named.
    const read = async (id, inline, what) => {
      const record = id && await DB.getPhoto(id);
      if (id && (!record?.blob || record.plantId !== p.id)) { skipped.push({ id: p.id, name: p.name, what, gone: !record }); return null; }
      const url = id ? await blobToDataURL(record.blob) : inline;
      try { await verifyPhoto(url); } catch { skipped.push({ id: p.id, name: p.name, what, gone: false }); return null; }
      count++;
      return url;
    };
    out.photo = out.thumb = null;
    if (photoId || p.photo) { const u = await read(photoId, p.photo, 'profile photo'); if (u) out.photo = u; }
    if (thumbId || p.thumb) { const u = await read(thumbId, p.thumb, 'profile photo'); if (u) out.thumb = u; }
    out.growth = [];
    for (const g of p.growth) { const u = await read(g.photo ? null : g.id, g.photo, 'growth photo from ' + fmt(g.date)); if (u) out.growth.push({ ...g, photo: u }); else skipped[skipped.length - 1].growthId = g.id; }
    parts.push((i ? ',' : '') + JSON.stringify(out));
    await yieldUI();
  }
  parts.push('],"counts":' + JSON.stringify({ plants: n, photos: count }) + '}');
  const blob = new Blob(parts, { type: 'application/json' });
  if (showProgress) hideToast();
  if (skipped.length) { // say which photos are left out; this tap also opens the share sheet
    const lines = [...new Set(skipped.map(x => `${x.name}: ${x.what}`))];
    const gone = skipped.filter(x => x.gone);
    if (!(await ask({ title: plural(lines.length, 'photo') + ' couldn’t be read', body: [...lines.slice(0, 6), ...(lines.length > 6 ? [`and ${lines.length - 6} more`] : []),
      'The backup has everything else.', ...(gone.length ? ['Windowsill will also clear the missing photos from those plants, so they show their pots again.'] : [])],
      confirmLabel: 'Save backup' }))) return;
    await repairMissingPhotos(gone);
  } else
  // The share sheet needs a fresh tap: if preparing took a while, ask for one.
  if (Date.now() - started > 2500 && (isIOS || isAndroid) &&
      !(await ask({ title: 'Backup ready', body: `${plural(n, 'plant')}, ${(blob.size / 1e6).toFixed(1)} MB.`, confirmLabel: 'Save backup' }))) return;
  const how = await saveFile(`windowsill-backup-${t}.json`, 'application/json', blob, 'Windowsill backup');
  if (how === 'cancelled') return;
  state.meta.lastBackup = t; state.meta.backupNudgeUntil = null;
  await DB.setMeta('lastBackup', t); await DB.setMeta('backupNudgeUntil', null);
  render(false);
  toast(how === 'shared' ? 'Backup ready. Choose "Save to Files" to keep it.' : 'Backup file saved');
}
/* Photo records that no longer exist: clear the links to them so the plant shows its pot (and backups stay complete). */
async function repairMissingPhotos(gone) {
  for (const id of new Set(gone.map(x => x.id))) {
    const p = byId(id); if (!p) continue;
    const mine = gone.filter(x => x.id === id), growth = new Set(mine.map(x => x.growthId).filter(Boolean));
    const before = { photoId: p.photoId, thumbId: p.thumbId, growth: p.growth };
    if (mine.some(x => x.what === 'profile photo')) {
      if (p.photoId && !(await DB.getPhoto(p.photoId))) p.photoId = null;
      if (p.thumbId && !(await DB.getPhoto(p.thumbId))) p.thumbId = null;
    }
    p.growth = p.growth.filter(g => !growth.has(g.id));
    try { await savePlant(p); } catch (e) { Object.assign(p, before); saveFailed(e); return; }
  }
  render(false);
}
/* The local day a backup was made (its exportedAt is UTC), or today if missing, unreadable or in the future. */
function backupDay(exportedAt, t = todayKey()) {
  const ms = typeof exportedAt === 'string' ? Date.parse(exportedAt) : NaN;
  if (!Number.isFinite(ms)) return t;
  const d = new Date(ms), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return isKey(key) && key <= t ? key : t;
}
/* Restore keeps every future date exactly as stored, as long as some action could have set it by the day the
 * backup was made (base + the longest choice in CARE_DELAYS). Past dates stay: they no longer change anything.
 * Further out is impossible: a pause or feed snooze is dropped (the plant asks for a soil check as usual) and an
 * open follow-up is kept but due today, so a check-up is never quietly closed. Malformed dates were already
 * dropped by normalizePlant(). */
function boundCareDates(p, base, t = todayKey()) {
  const limit = field => addDays(base, MAX_AHEAD[field]);
  if (p.snoozeUntil && p.snoozeUntil > limit('snoozeUntil')) p.snoozeUntil = null;
  if (p.feedSnoozeUntil && p.feedSnoozeUntil > limit('feedSnoozeUntil')) delete p.feedSnoozeUntil;
  for (const c of p.checkups) if (c.followUp && c.followUp > limit('followUp')) c.followUp = c.outcome ? null : t;
  return p;
}
function healthSaveMessage(p, date) {
  const list = (p.health || []).filter(x => x.date !== date);
  const base = `Color check saved for ${p.name}`;
  return list.length >= MAX_HEALTH ? `${base}. Windowsill keeps the latest ${MAX_HEALTH} checks, so the one from ${fmt(list[0].date)} was replaced.` : base;
}
function importJSON(e) { return withBackupLock('importing', () => restoreBackup(e)); }
async function restoreBackup(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let data;
  try { data = JSON.parse(await f.text()); if (!data || data.app !== 'windowsill' || !Array.isArray(data.plants)) throw new Error('not a backup'); }
  catch (x) { toast('That file does not look like a Windowsill backup.'); return; }
  const t = todayKey(), ids = new Set(), base = backupDay(data.exportedAt, t);
  const kept = data.plants.filter(p => p && typeof p === 'object' && !Array.isArray(p) && typeof p.name === 'string' && p.name.trim());
  const plants = kept.map(normalizePlant).map(p => {
    if (ids.has(p.id)) p.id = uid(); ids.add(p.id);                    // duplicate ids would silently merge two plants
    if (p.acquiredDate > t) p.acquiredDate = t;                        // nothing from the future (wrong clock / edited file)
    if (p.archived?.date > t) p.archived.date = t;
    p.log = p.log.filter(x => x.date <= t); p.health = p.health.filter(x => x.date <= t); p.growth = p.growth.filter(g => g.date <= t); p.checkups = p.checkups.filter(c => c.date <= t); p.observations = p.observations.filter(o => o.date <= t);
    boundCareDates(p, base, t);
    return p;
  });
  let damaged = data.plants.length !== plants.length, photos = 0, futurePhotos = 0;
  if (!plants.length && data.plants.length) { toast('No readable plants in this backup. Nothing changed.'); return; }
  for (const p of data.plants) {
    if (!p || typeof p !== 'object') continue;
    if (p.photoId || p.thumbId || !p.name || (p.growth && !Array.isArray(p.growth))) damaged = true;
    const urls = [p.photo, p.thumb].filter(v => v != null);
    if (Array.isArray(p.growth)) for (const g of p.growth) {
      if (!isKey(g?.date)) damaged = true;
      else if (g.date > t) { futurePhotos++; continue; } // skipped like other future history (a clock ahead), not "damaged"
      urls.push(g?.photo);
    }
    for (const url of urls) {
      try { await verifyPhoto(url); photos++; } catch { damaged = true; }
    }
  }
  const skippedHistory = futurePhotos > 0 || kept.some((raw, i) => // kept[i] is the backup entry plants[i] came from
    ['log', 'checkups', 'health', 'observations'].some(key => raw[key] != null &&
      (!Array.isArray(raw[key]) || raw[key].length !== plants[i][key].length)));
  if ((data.counts != null || data.version === APP_VERSION) && (!data.counts || damaged || data.counts.plants !== plants.length || data.counts.photos !== photos + futurePhotos ||
      photos !== plants.reduce((n, p) => n + !!p.photo + !!p.thumb + p.growth.length, 0))) {
    toast('This backup is incomplete or damaged. Nothing was replaced.'); return;
  }
  const expected = new Map(state.plants.map(p => [p.id, p._rev]));
  const ok = await ask({ title: 'Replace your plants?', body: [
    ...(skippedHistory ? ['Invalid or future history entries will be skipped.'] : []),
    ...(damaged ? ['Some entries or photos in this older file are unreadable. Continue only to recover what’s available.'] : []),
    `The backup has ${plural(plants.length, 'plant')}.`, `This replaces the ${plural(state.plants.length, 'plant')} on this phone now. This cannot be undone.`], confirmLabel: 'Replace', danger: true });
  if (!ok) return;
  const settings = { ...state.settings };
  if (data.settings) {
    const s = data.settings;
    if (['auto', 'on', 'off'].includes(s.winterMode)) settings.winterMode = s.winterMode;
    if (['north', 'south'].includes(s.hemisphere)) settings.hemisphere = s.hemisphere;
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(s.reminderTime || '')) settings.reminderTime = s.reminderTime;
    if (['daily', 'plant'].includes(s.calendarMode)) settings.calendarMode = s.calendarMode;
  }
  try {
    const recs = [];
    for (let i = 0; i < plants.length; i++) {
      const p = plants[i];
      if (plants.length > 3) progress(`Importing: ${i + 1} of ${plants.length} plants`);
      p.photoId = p.thumbId = null; p.growth = p.growth.filter(g => g.photo); // a backup's photos are inline
      for (const g of p.growth) g.id = uid();
      // WebKit can stall without aborting on a large transaction of Blobs.
      // Convert one plant at a time, before opening the atomic restore transaction.
      for (const record of extractPhotos(p)) recs.push(await photoBytes(record));
      await yieldUI();
    }
    await DB.replaceAll(plants, recs, settings, expected); // one transaction: if it fails, the old plants are untouched
  } catch (x) {
    if (x.name === 'InvalidStateError') { toast('Your plants changed during import. Nothing was replaced.'); return; }
    console.warn('Windowsill: import failed', x); hideToast();
    toast('Couldn’t import the backup, so nothing was changed. Your phone may be out of space.');
    return;
  }
  forgetAllPhotos(); clearDoctorDraft(); clearPlantDraft(); state.doctor = docFresh(); state.plants = plants;
  Object.assign(state.settings, settings);
  updateBadge(); render(false); toast(`Imported ${plural(plants.length, 'plant')}`);
}
async function resetAll() {
  const ok = await ask({ title: 'Erase all data?', body: 'This deletes every plant, photo and setting on this phone. Save a backup first if you might want them back.', confirmLabel: 'Erase all data', danger: true, typeToConfirm: 'ERASE' });
  if (!ok) return;
  await DB.clearPlants(); await DB.clearPhotos(); await DB.setMeta('scanHistory', []); forgetAllPhotos();
  clearDoctorDraft(); state.doctor = docFresh(); state.plants = [];
  try { localStorage.removeItem('ws-collection'); } catch {}
  state.filter = collectionPrefs(); profileViews.clear(); clearPlantDraft();
  state.settings = { winterMode: 'auto', hemisphere: guessHemisphere(), reminderTime: '09:00', calendarMode: 'daily' };
  await saveSettings();
  for (const k of ['lastIcsExport', 'lastBackup', 'backupNudgeUntil', 'plantnetConsent', 'noteSeen', 'plantTipSeen']) { state.meta[k] = null; await DB.setMeta(k, null); }
  state.meta.firstUse = todayKey(); await DB.setMeta('firstUse', state.meta.firstUse);
  updateBadge(); go('#/today'); render(); toast('Everything has been reset');
}

/* ---------------- Start-up ---------------- */
function guessHemisphere() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const south = ['Australia/', 'Antarctica/', 'Pacific/Auckland', 'Pacific/Chatham', 'Pacific/Fiji', 'Pacific/Noumea', 'America/Argentina', 'America/Buenos_Aires', 'America/Sao_Paulo', 'America/Santiago', 'America/Montevideo', 'America/Asuncion', 'America/La_Paz', 'America/Lima', 'Africa/Johannesburg', 'Africa/Maputo', 'Africa/Harare', 'Africa/Windhoek', 'Africa/Lusaka', 'Africa/Gaborone', 'Africa/Maseru', 'Africa/Mbabane', 'Indian/Mauritius', 'Indian/Reunion', 'Indian/Antananarivo'];
    return south.some(z => tz.startsWith(z)) ? 'south' : 'north';
  } catch (e) { return 'north'; }
}
/* Cold launch, "Sunrise" (1.22.5). The night window, the sun and the name are CSS and already playing when this
 * runs (styles.css .intro). Once Home has rendered, her own plants (up to three pots that are on screen) are copied
 * onto the big sill as silhouettes, take color as the sun passes and lift their leaves; then the window settles into
 * the Home band and every pot lands on the real one. Times are ms on the intro's own clock (the sun's animation); a
 * late start shifts this part, never the CSS. It plays in full under Reduce Motion (Logan's request). A tap or a
 * key ends it at once: cancelling every animation leaves the real Home as it is. */
const INTRO = { pots: 350, color: 900, perk: 1350, settle: 3000, move: 700 }; // 1.23.4: slower (Logan: too fast for the sun and plants to shine)
function runIntro() {
  const ov = document.getElementById('intro');
  if (!ov) return;
  const anims = [];
  let done = false, timer = null, endTimer = null;
  const finish = () => {
    if (done) return; done = true; clearTimeout(timer); clearTimeout(endTimer);
    anims.forEach(a => { try { a.cancel(); } catch (e) { /* ignore */ } });
    ov.remove();
    document.removeEventListener('keydown', finish, true);
    drawUpdateBanner();
  };
  ov.addEventListener('click', finish);            // click (not pointerdown) so the tap can't fall through to a button
  document.addEventListener('keydown', finish, true);
  if (!ov.animate) { timer = setTimeout(finish, 4000); return; }
  const started = performance.now();
  const clock = () => Number(ov.querySelector('.intro-orbit')?.getAnimations?.()[0]?.currentTime) || performance.now() - started;
  const enter = () => {
    if (done) return;
    if (!state.renderedDay && performance.now() - started < 4000) { timer = setTimeout(enter, 30); return; }
    let now = clock(); const late = Math.min(1500, Math.max(0, now - INTRO.pots));
    const arrive = 'cubic-bezier(.2,.9,.25,1)', spring = 'cubic-bezier(.3,1.45,.45,1)', glide = 'cubic-bezier(.6,0,.2,1)', soft = 'cubic-bezier(.4,0,.2,1)';
    const animate = (el, frames, duration, at, easing = arrive, fill = 'both') => {
      const animation = el.animate(frames, { duration, delay: Math.max(0, at + late - now), easing, fill });
      anims.push(animation);
      return animation;
    };
    const sill = document.querySelector('#main .today .sill');
    if (route().name !== 'today') { // a deep link (a plant, Add, Settings): no story to tell, just get out of the way
      animate(ov, [{ opacity: 1 }, { opacity: 0 }], 320, now - late, 'ease-out').onfinish = finish;
      return;
    }
    let ledge = sill?.querySelector('.ledge')?.getBoundingClientRect();
    const sky = ov.querySelector('.intro-sky'), panel = ov.querySelector('.intro-panel');
    const measureSill = () => panel.getBoundingClientRect().top - ov.getBoundingClientRect().top;
    let sillY = measureSill();
    const T = INTRO.settle, D = INTRO.move;
    const seen = svg => { const r = svg.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; };
    const band = !!ledge && ledge.top >= 40 && ledge.top <= sillY; // false: no windowsill yet (no plants), or a very short screen
    // Her plants: up to three pots that are fully on screen, the middle ones when there are more.
    const onScreen = band ? [...sill.querySelectorAll('.shelf-row:not(.upper) .shelf-pot svg.pot, .shelf-track > .shelf-pot svg.pot')].filter(seen) : []; // tidy shelves: the pots on the sill itself
    const first = Math.max(0, Math.floor((onScreen.length - 3) / 2));
    let picked = onScreen.slice(first, first + 3), landing = null;
    if (!band && !state.plants.length) {
      // 1.23.1 (Logan: an intro without plants "looks empty"): three example plants stand in until she adds her own.
      // The middle one is the pot drawn on the empty Home screen when that is on screen, so it can land there.
      const example = key => trustedSVG(potMarkup(normalizePlant({ id: 'intro-' + key, name: 'Example', speciesKey: key, log: [{ type: 'water', date: todayKey() }] })), 'potwrap').querySelector('svg');
      landing = [...document.querySelectorAll('#main .today svg.pot')].find(seen) || null;
      picked = [example('bird-of-paradise'), landing || example('monstera'), example('croton')]; // 1.23.4 (Logan: two were the same monstera): three clearly different plants; the middle is Home's own pot
    }
    const mid = (picked.length - 1) / 2;
    const unit = Math.min(1, ov.clientWidth / 390), stage = ov.querySelector('.intro-pots');
    const copy = (svg, n, dark) => {
      const c = svg.cloneNode(true);
      c.removeAttribute('class'); c.querySelector('.due-badge')?.remove(); c.querySelector('.pot-recovery')?.remove();
      for (const el of c.querySelectorAll('[id]')) el.id = 'i' + n + el.id;           // keep the copy's clip path its own
      for (const el of c.querySelectorAll('[clip-path]')) el.setAttribute('clip-path', el.getAttribute('clip-path').replace('#', '#i' + n));
      if (dark) for (const el of c.querySelectorAll('*')) {
        if (el.hasAttribute('fill') && el.getAttribute('fill') !== 'none') el.setAttribute('fill', '#0a1820');
        if (el.hasAttribute('stroke')) el.setAttribute('stroke', '#0a1820');
        el.removeAttribute('fill-opacity'); el.removeAttribute('stroke-opacity');
      }
      const leaves = [...c.querySelectorAll('.pot-leaves > g')].map(g => { // a wrapper, so the lift doesn't replace the leaf's own rotation
        const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        wrap.setAttribute('class', 'pl'); g.before(wrap); wrap.append(g);
        const angle = Number((/rotate\((-?[\d.]+)/.exec(g.getAttribute('transform') || '') || [0, 0])[1]);
        return { wrap, low: `rotate(${(angle >= 0 ? 1 : -1) * Math.min(34, 14 + Math.abs(angle) * .35)}deg) scale(.86)` };
      });
      return { svg: c, leaves };
    };
    const heroes = picked.map((svg, i) => {
      const w = (picked.length !== 2 && i === Math.round(mid) ? 150 : 124) * unit, h = w * 1.22;
      // 1.24.2 (Logan: his own plant hung below the sill): the pot is placed from the sill line itself (.intro-pots sits
      // on it), not at a pixel measured now. On an installed iPhone the screen height can settle after this runs.
      const el = document.createElement('div');
      el.className = 'intro-pot'; // 119.6 = the pot's foot in its 122-tall drawing
      el.style.cssText = `left:calc(50% + ${(i - mid) * 124 * unit - w / 2}px);top:${-h * (119.6 / 122)}px;width:${w}px;height:${h}px`;
      const lit = copy(svg, i, false), shade = copy(svg, i + 'd', true);
      el.append(lit.svg, shade.svg); stage.append(el);
      animate(el, [{ opacity: 0 }, { opacity: 1 }], 320, INTRO.pots, 'linear');
      animate(shade.svg, [{ opacity: 1 }, { opacity: 0 }], 1000, INTRO.color + i * 140, soft);
      for (const part of [lit, shade]) part.leaves.forEach((leaf, j) =>
        animate(leaf.wrap, [{ transform: leaf.low }, { transform: 'rotate(0deg) scale(1)' }], 900, INTRO.perk + i * 150 + Math.abs(j - (part.leaves.length - 1) / 2) * 60, spring));
      return { el, w, svg };
    });
    // The ending measures Home when it starts, not now: Home may still be arriving (fonts, a card, its own entrance),
    // and a pot must land exactly on its real pot (1.23.4).
    const ending = () => {
    if (done) return;
    now = clock();
    ledge = sill?.querySelector('.ledge')?.getBoundingClientRect() || ledge;
    sillY = measureSill();
    for (const p of heroes) { p.to = p.svg.getBoundingClientRect(); const at = p.el.getBoundingClientRect(); p.x = at.left; p.y = at.top; } // where each pot stands now
    if (band && heroes.some(p => !p.to.width)) { animate(ov, [{ opacity: 1 }, { opacity: 0 }], 320, T, 'ease-out').onfinish = finish; return; } // Home was redrawn meanwhile
    if (!band) { // no windowsill band yet: the big window becomes the small window of the empty Home (1.23.3)
      const clear = [{ opacity: 1 }, { opacity: 0 }];
      const art = landing?.closest('.empty-art, .welcome-art'), win = art?.getBoundingClientRect();
      if (!win || !win.width) { // nothing to land on: the scene clears
        for (const el of [sky, panel, ...heroes.map(p => p.el)]) animate(el, clear, 420, T, soft, 'forwards');
        animate($('.tabbar'), [{ opacity: 0 }, { opacity: 1 }], 320, T + 100);
        timer = setTimeout(finish, Math.max(0, T + 440 + late - now));
        return;
      }
      // Logan: the example pot flew over the page and sat on the plant already drawn there. Now Home stays covered
      // by paper until the last moment: the sky and the sill shrink onto its window, the middle pot goes with them,
      // the two side pots are gone before anything moves far, and Home is uncovered only when everything lines up.
      ov.style.background = 'var(--bg)';
      sky.style.zIndex = 1; stage.style.zIndex = 2; // the window may sit lower than the big sill: the sky passes over the paper
      const W = ov.clientWidth, ledgeEl = panel.querySelector('.intro-ledge'), sillH = win.height * .2, glassH = win.height - sillH;
      animate(ov.querySelector('.intro-word'), clear, 200, T, 'ease-out');
      heroes.forEach((p, i) => { if (i !== 1) animate(p.el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], 200, T, 'ease-out', 'forwards'); }); // forwards only: filling backwards showed the side pots before the middle one (Logan)
      animate(sky, [{ transform: 'none' }, { transform: `translate(${win.left + win.width / 2 - W / 2}px,${win.top}px) scale(${win.width / W},${glassH / sillY})` }], D, T, glide);
      ledgeEl.style.transformOrigin = '50% 0';
      animate(ledgeEl, [{ transform: 'none' }, { transform: `translate(${win.left + win.width / 2 - W / 2}px,${win.top + glassH - sillY}px) scale(${win.width / W},${sillH / ledgeEl.offsetHeight})` }], D, T, glide);
      const p = heroes[1];
      animate(p.el, [{ transform: 'none' }, { transform: `translate(${p.to.left - p.x}px,${p.to.top - p.y}px) scale(${p.to.width / p.w})` }], D, T, glide);
      const under = T + D - 150;
      [...document.querySelectorAll('#main .today h1, #main .today .empty > *')].filter(el => el !== art).forEach((el, i) =>
        animate(el, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 400, under + 60 + i * 50));
      animate($('.tabbar'), [{ opacity: 0 }, { opacity: 1 }], 320, under + 150);
      animate(ov, clear, 140, T + D - 20, 'linear').onfinish = () => { ov.style.pointerEvents = 'none'; };
      timer = setTimeout(finish, Math.max(0, under + 760 + late - now));
      return;
    }

    // The window becomes the Home band; Home settles in underneath and is uncovered once everything lines up.
    animate(ov.querySelector('.intro-word'), [{ opacity: 1 }, { opacity: 0 }], 200, T, 'ease-out');
    animate(sky, [{ transform: 'scaleY(1)' }, { transform: `scaleY(${ledge.top / sillY})` }], D, T, glide);
    animate(panel, [{ transform: 'none' }, { transform: `translateY(${ledge.top - sillY}px)` }], D, T, glide);
    heroes.forEach((p, i) => animate(p.el, [{ transform: 'none' }, { transform: `translate(${p.to.left - p.x}px,${p.to.top - p.y}px) scale(${p.to.width / p.w})` }], D - 60, T + i * 30, glide));
    const under = T + D - 150, rise = [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }];
    sill.querySelectorAll('.sill-head p, .sill-head h1, .care-ring').forEach((el, i) => animate(el, rise, 380, under + i * 40));
    for (const pot of sill.querySelectorAll('.shelf-pot')) if (!picked.some(svg => pot.contains(svg))) animate(pot, rise, 380, under + 60);
    for (const name of sill.querySelectorAll('.shelf-pot .shelf-name')) animate(name, [{ opacity: 0 }, { opacity: 1 }], 300, under + 120);
    [...document.querySelectorAll('#main .today > *')].filter(el => el !== sill).slice(0, 4).forEach((el, i) =>
      animate(el, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 400, under + 60 + i * 50));
    animate($('.tabbar'), [{ opacity: 0 }, { opacity: 1 }], 320, under + 150);
    animate(ov, [{ opacity: 1 }, { opacity: 0 }], 120, T + D - 20, 'linear').onfinish = () => { ov.style.pointerEvents = 'none'; };
    timer = setTimeout(finish, Math.max(0, under + 660 + late - now)); // after the last piece of Home has settled
    };
    endTimer = setTimeout(ending, Math.max(0, T + late - now));
  };
  enter();
}

function skyNow(hour = new Date().getHours()) { return hour < 5 || hour >= 20 ? 'night' : hour >= 17 ? 'dusk' : 'daylight'; }
const skyTone = (hour = new Date().getHours()) => hour < 12 ? 'morning' : 'afternoon'; // 1.21 living sky: gold morning, clear afternoon
function refreshIfNewDay() {
  // A new greeting or sky only matters on Today: elsewhere a re-render would drop focus and the keyboard (1.15.14).
  const todayLooksOld = route().name === 'today' && (state.renderedGreeting !== greeting() || state.renderedSky !== skyNow());
  if ((state.renderedDay === todayKey() && !todayLooksOld) || isBusy()) return;
  render(false); updateBadge();
}
/* While the app stays open: re-render at midnight and when the greeting or sky changes (5:00, 12:00, 17:00, 20:00).
 * If she is mid-task then (a dialog, a form), try again a minute later instead of waiting for the next one. */
function scheduleMidnight() {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  const next = [5, 12, 17, 20, 24].map(hr => new Date(y, m, d, hr, 0, 5)).find(x => x > now);
  setTimeout(() => {
    if (document.visibilityState === 'visible') refreshIfNewDay();
    if (state.renderedDay !== todayKey() && document.visibilityState === 'visible') setTimeout(refreshIfNewDay, 60_000);
    scheduleMidnight();
  }, next - now);
}

async function init() {
  setupPhoneLayout();
  runIntro();
  registerSW(); // first, so an update that activates during start-up is never missed
  const skip = document.querySelector('a.skip-link[href="#main"]'); // the hash router would treat "#main" as a route
  if (skip) skip.addEventListener('click', e => { e.preventDefault(); const m = $('#main'); m.tabIndex = -1; m.focus(); });
  window.addEventListener('unhandledrejection', e => { const n = e.reason && e.reason.name; if (['QuotaExceededError', 'UnknownError', 'InvalidStateError', 'AbortError'].includes(n)) { e.preventDefault(); saveFailed(e.reason); } });
  document.querySelectorAll('.tabbar [data-icon]').forEach(el => el.replaceWith(icon(el.dataset.icon)));
  // A tab tap is the one thing that changes the area she is in (1.19.1).
  $('.tabbar').addEventListener('click', e => {
    const a = e.target.closest('a[data-tab]');
    // 1.20.2 (Logan): tapping the tab of the screen she is already on scrolls it to the top (Home is long now),
    // instead of doing nothing, or re-opening Home as a second history entry right after launch.
    const r = route(), here = a && (a.dataset.tab === 'today' ? ['today', 'plants'].includes(r.name) && !r.id : r.name === a.dataset.tab && !r.id);
    if (here && state.section === a.dataset.tab) {
      e.preventDefault(); state.tabTap = null;
      appScroller().scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      return;
    }
    state.tabTap = a && location.hash !== a.getAttribute('href') ? a.dataset.tab : null;
  });
  await DB.open();
  const saved = await DB.getMeta('settings');
  if (saved) Object.assign(state.settings, saved);
  else { state.settings.hemisphere = guessHemisphere(); await saveSettings(); }
  delete state.settings.name; // 1.6.1–1.6.2 had an editable name; the name is fixed per edition now (config.js)
  if (!['daily', 'plant'].includes(state.settings.calendarMode)) state.settings.calendarMode = 'daily';
  for (const k of Object.keys(state.meta)) state.meta[k] = (await DB.getMeta(k)) ?? null;
  if (!state.meta.firstUse) { state.meta.firstUse = todayKey(); await DB.setMeta('firstUse', state.meta.firstUse); }
  if (!(await DB.getMeta('persistAsked'))) {
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
    await DB.setMeta('persistAsked', true);
  }
  state.plants = (await DB.allPlants()).map(normalizePlant);
  await migrateLeftoverPhotos();
  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.installPrompt = e; if (['today', 'settings'].includes(route().name)) render(false); });
  window.addEventListener('appinstalled', () => { state.installPrompt = null; render(false); });
  // Coming back to the app: keep the view (and focus / keyboard) unless the day changed.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { onAppHidden(); return; } if (onAppVisible()) return; updateBadge(); checkForUpdate(); refreshIfNewDay(); });
  scheduleMidnight();
  if (DB.mem) setTimeout(() => toast('This browser is not saving data. Plants will disappear when you close it.'), 600);
  render();
  updateBadge();
}
// 1.22.1: a section she opens near the bottom of the screen comes into view (it used to open below the edge, so the
// tap seemed to do nothing). Only ever scrolls down, and never past the section's own top.
document.addEventListener('toggle', e => {
  const d = e.target;
  if (!(d instanceof HTMLDetailsElement) || !d.open || d.closest('dialog, .profile-tools')) return;
  requestAnimationFrame(() => {
    if (!d.isConnected || !d.open) return;
    const bar = $('.tabbar'), r = d.getBoundingClientRect();
    const barTop = bar && bar.getClientRects().length ? bar.getBoundingClientRect().top : innerHeight;
    const by = Math.min(r.bottom - (Math.min(innerHeight, barTop) - 12), r.top - 96);
    if (by > 1) appScroller().scrollBy({ top: by, behavior: reduceMotion() ? 'auto' : 'smooth' });
  });
}, true);
applyTheme(); // Look setting before the first render
// 1.20.1: the app places every screen itself. Left on, the browser's own restore scrolled the screen she was leaving
// just before Back rendered, and a plant page then remembered that spot and opened part-way down next time.
try { history.scrollRestoration = 'manual'; } catch (e) { /* older browsers */ }
init();
