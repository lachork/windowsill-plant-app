/* Windowsill plant scanner.
 * - Camera + live overlay (brackets on a canvas, CSS transform sweep).
 * - Live leaf COLOR CHECK, fully on-device: an estimate of green / yellow / brown / pale shares, never a diagnosis.
 * - Motion detection -> "Hold steady…" -> auto-capture after ~1s steady (plus a manual shutter).
 * - Identify via Pl@ntNet: the app's ONE network exception, only online and only after the user agreed.
 * Loaded before app.js; uses its helpers (h, icon, state, DB, toast, ask, go, …) at call time. */
'use strict';

const PLANTNET_URL = 'https://my-api.plantnet.org/v2/identify/all';
const plantnetReady = () => typeof PLANTNET_KEY === 'string' && PLANTNET_KEY.length > 10 && PLANTNET_KEY !== 'YOUR_KEY';
const SCAN_SIZE = 96;          // color analysis canvas (center crop)
const STEADY_MS = 1000;        // auto-capture after this long without motion
const MIN_PLANT = 0.12;        // below this share of plant-colored pixels: "Point at the leaves"

const scan = {
  stream: null, timer: null, video: null, els: null, ema: null, prevGray: null, steadySince: 0, moving: false,
  shot: null, shotURL: null, color: null, phase: 'idle', mode: 'identify', plantId: null
};

/* ---------- Color analysis (shared by live frames, captured shots and chosen photos) ---------- */
function analyzeColor(data) { // RGBA pixels of the SCAN_SIZE² center crop -> shares (0..1)
  let plant = 0, green = 0, yellow = 0, brown = 0, pale = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const v = max, s = max ? d / max : 0;
    if (s <= 0.18 || v <= 0.15 || !d) continue;
    let hue = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
    if (hue < 0) hue += 360;
    if (hue < 15 || hue > 170) continue;
    plant++;
    if (s < 0.3 && v > 0.55) pale++;               // washed-out leaf color
    else if (hue >= 70) green++;
    else if (hue >= 40) yellow++;
    else if (v < 0.65) brown++;                    // dark orange-brown: crispy / dead tissue
    else yellow++;
  }
  const k = plant || 1;
  return { plant: plant / n, green: green / k, yellow: yellow / k, brown: brown / k, pale: pale / k };
}
function grayOf(data) { // 32×32 luminance for motion detection
  const g = new Float32Array(32 * 32), step = SCAN_SIZE / 32;
  for (let y = 0; y < SCAN_SIZE; y++) for (let x = 0; x < SCAN_SIZE; x++) {
    const i = (y * SCAN_SIZE + x) * 4;
    g[((y / step) | 0) * 32 + ((x / step) | 0)] += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / (step * step);
  }
  return g;
}
function colorWords(c) {
  if (!c || c.plant < MIN_PLANT) return 'Point at the leaves';
  if (c.brown >= 0.2) return 'Lots of brown';
  if (c.yellow >= 0.15 || c.yellow + c.brown >= 0.2) return 'Some yellowing';
  return 'Mostly healthy color';
}
const pct = x => Math.round((x || 0) * 100);
function colorSummary(c) { return `${pct(c.green)}% green, ${pct(c.yellow)}% yellow, ${pct(c.brown)}% brown${c.pale >= 0.05 ? `, ${pct(c.pale)}% pale` : ''}`; }
function cropCanvas() {
  if (!scan.crop) { scan.crop = document.createElement('canvas'); scan.crop.width = scan.crop.height = SCAN_SIZE; scan.cropCtx = scan.crop.getContext('2d', { willReadFrequently: true }); }
  return scan.cropCtx;
}
function analyzeSource(src, w, hh) { // center ~70% square of an image/video -> analysis + raw data
  const ctx = cropCanvas(), side = Math.min(w, hh) * 0.7;
  ctx.drawImage(src, (w - side) / 2, (hh - side) / 2, side, side, 0, 0, SCAN_SIZE, SCAN_SIZE);
  const data = ctx.getImageData(0, 0, SCAN_SIZE, SCAN_SIZE).data;
  return { c: analyzeColor(data), data };
}

/* ---------- Live loop: ~7 analyses a second ---------- */
function tick() {
  const v = scan.video;
  if (!v || v.readyState < 2 || scan.phase !== 'live') return;
  const { c, data } = analyzeSource(v, v.videoWidth, v.videoHeight);
  const a = 0.35, e = scan.ema;                    // moving average: no flicker
  scan.ema = e ? Object.fromEntries(Object.keys(c).map(k => [k, e[k] + a * (c[k] - e[k])])) : c;
  const g = grayOf(data);
  let diff = 0;
  if (scan.prevGray) { for (let i = 0; i < g.length; i++) diff += Math.abs(g[i] - scan.prevGray[i]); diff /= g.length; }
  scan.prevGray = g;
  const now = performance.now();
  const moving = diff > 6;
  if (moving || !scan.steadySince) scan.steadySince = moving ? 0 : now;
  scan.moving = moving;
  drawMeter(scan.ema);
  const enough = scan.ema.plant >= MIN_PLANT * 1.5;
  setStatus(scan.ema.plant < MIN_PLANT ? 'Point at the leaves' : moving ? 'Hold steady…' : enough ? 'Hold still: capturing…' : 'Move a little closer');
  if (!moving && enough && scan.steadySince && now - scan.steadySince >= STEADY_MS) capture('auto');
}

/* ---------- Camera ---------- */
function stopCamera() {
  clearInterval(scan.timer); scan.timer = null;
  if (scan.stream) scan.stream.getTracks().forEach(t => t.stop());
  scan.stream = null;
  if (scan.video) scan.video.srcObject = null;
}
async function startCamera() {
  if (!scan.els || scan.starting || scan.stream) return; // a double tap (Start, Retake) must not open a second camera stream
  scan.starting = true;
  try { await startCameraInner(); } finally { scan.starting = false; }
}
async function startCameraInner() {
  const E = scan.els;
  E.startMsg.textContent = '';
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { cameraProblem('This browser cannot use the camera here. Choose a photo instead.'); return; }
  try {
    E.startBtn.disabled = true; E.startBtn.textContent = 'Starting camera…';
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    if (scan.stream) { stream.getTracks().forEach(t => t.stop()); return; }
    scan.stream = stream;
    if (!scan.els || scan.els !== E) { stopCamera(); return; }  // left the screen while the prompt was open
    scan.video.srcObject = scan.stream;
    await scan.video.play();
    scan.phase = 'live'; scan.ema = null; scan.prevGray = null; scan.steadySince = 0;
    E.stage.classList.add('is-live'); E.start.hidden = true; E.shutter.disabled = false;
    scan.timer = setInterval(tick, 140);
  } catch (e) {
    stopCamera();
    const name = e && e.name;
    cameraProblem(name === 'NotAllowedError' || name === 'SecurityError'
      ? 'Camera access is off. Allow it for this app in your phone’s settings, or choose a photo instead.'
      : name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError'
        ? 'No camera is available right now. Choose a photo instead.'
        : 'The camera could not start. Choose a photo instead.');
  } finally { E.startBtn.disabled = false; E.startBtn.replaceChildren(icon('camera'), 'Start camera'); }
}
function cameraProblem(msg) { const E = scan.els; if (!E) return; E.start.hidden = false; E.startMsg.textContent = msg; E.stage.classList.remove('is-live'); }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && scan.stream) { stopCamera(); if (scan.phase === 'live') { scan.phase = 'idle'; cameraProblem('Tap to start the camera again.'); } }
});
window.addEventListener('pagehide', stopCamera);

/* ---------- Overlay + meter ---------- */
function drawBrackets() {
  const E = scan.els; if (!E) return;
  const cv = E.brackets, r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); ctx.clearRect(0, 0, r.width, r.height);
  const side = Math.min(r.width, r.height) * 0.7, x0 = (r.width - side) / 2, y0 = (r.height - side) / 2, L = side * 0.16;
  ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6;
  for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x0 + side, y0, -1, 1], [x0, y0 + side, 1, -1], [x0 + side, y0 + side, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x + dx * L, y); ctx.lineTo(x + dx * 8, y); ctx.quadraticCurveTo(x, y, x, y + dy * 8); ctx.lineTo(x, y + dy * L); ctx.stroke();
  }
  E.sweep.style.cssText = `left:${x0}px;top:${y0}px;width:${side}px;height:${side}px`;
}
const RING_C = 2 * Math.PI * 40;
function meterMarkup() {
  const arc = cls => `<circle class="${cls}" cx="50" cy="50" r="40" fill="none" stroke-width="12" transform="rotate(-90 50 50)" stroke-dasharray="0 ${RING_C}"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="m-track" cx="50" cy="50" r="40" fill="none" stroke-width="12"/>${arc('m-green')}${arc('m-yellow')}${arc('m-brown')}<text class="m-num" x="50" y="50" text-anchor="middle" dominant-baseline="central">–</text></svg>`;
}
function drawMeter(c) {
  const E = scan.els; if (!E) return;
  const ok = c && c.plant >= MIN_PLANT;
  const parts = ok ? [c.green + c.pale / 2, c.yellow + c.pale / 2, c.brown] : [0, 0, 0];
  const tot = parts.reduce((s, x) => s + x, 0) || 1;
  let start = 0;
  ['m-green', 'm-yellow', 'm-brown'].forEach((cls, i) => {
    const len = (parts[i] / tot) * RING_C, el = E.meter.querySelector('.' + cls);
    el.setAttribute('stroke-dasharray', `${Math.max(0, len - (len > 3 ? 2 : 0)).toFixed(1)} ${RING_C}`);
    el.setAttribute('stroke-dashoffset', (-start).toFixed(1));
    start += len;
  });
  E.meter.querySelector('.m-num').textContent = ok ? `${pct(c.green)}%` : '–';
  const words = colorWords(c);
  if (E.words.textContent !== words) E.words.textContent = words;
  E.detail.textContent = ok ? colorSummary(c) : 'Fill the brackets with leaves';
}
function setStatus(t) { const E = scan.els; if (E && E.status.textContent !== t) E.status.textContent = t; }

/* ---------- Capture ---------- */
function toJPEG(src, w, hh) {
  const k = Math.min(1, 1280 / Math.max(w, hh)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(hh * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('encode')), 'image/jpeg', 0.8));
}
async function capture(how) {
  const v = scan.video;
  if (scan.phase !== 'live' || !v || v.readyState < 2) return;
  scan.phase = 'captured';
  clearInterval(scan.timer); scan.timer = null;
  const { c } = analyzeSource(v, v.videoWidth, v.videoHeight);
  const blob = await toJPEG(v, v.videoWidth, v.videoHeight);
  stopCamera();
  flash();
  afterShot(blob, c.plant >= MIN_PLANT ? c : (scan.ema || c), how);
}
function flash() {
  const E = scan.els; if (!E || !E.flash.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  E.flash.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.25 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
  E.stage.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.97)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
}
async function fromFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    stopCamera(); scan.phase = 'captured';
    const { c } = analyzeSource(img, img.naturalWidth, img.naturalHeight);
    const blob = await toJPEG(img, img.naturalWidth, img.naturalHeight);
    afterShot(blob, c, 'file');
  } catch (e) { toast('Sorry, that photo could not be read.'); }
  finally { URL.revokeObjectURL(url); }
}
function afterShot(blob, c, how) {
  const E = scan.els; if (!E) return;
  scan.shot = blob; scan.color = c;
  if (scan.shotURL) URL.revokeObjectURL(scan.shotURL);
  scan.shotURL = URL.createObjectURL(blob);
  E.shotImg.src = scan.shotURL; E.stage.classList.add('has-shot'); E.stage.classList.remove('is-live'); E.start.hidden = true;
  E.shutter.disabled = true; E.retake.hidden = false;
  drawMeter(c);
  setStatus(how === 'auto' ? 'Captured' : 'Photo ready');
  if (scan.mode === 'health') saveHealth(c); else identifyFlow();
}
function retake() {
  const E = scan.els; if (!E) return;
  E.stage.classList.remove('has-shot'); E.retake.hidden = true; closeSheet();
  if (scan.ac) scan.ac.abort();
  scan.phase = 'idle'; scan.shot = null; scan.lastSheet = null; E.again.hidden = true;
  startCamera();
}

/* ---------- Health check (from a plant's page): save the color estimate to the plant ---------- */
async function saveHealth(c) {
  const p = byId(scan.plantId); if (!p) return;
  if (c.plant < MIN_PLANT) { setStatus('Not enough leaves in the photo'); toast('Not enough leaves in the photo. Try again closer, with a plain background.'); return; }
  const entry = { date: todayKey(), green: pct(c.green), yellow: pct(c.yellow), brown: pct(c.brown), pale: pct(c.pale) };
  p.health = (p.health || []).filter(x => x.date !== entry.date).concat(entry).slice(-24);
  await savePlant(p);
  toast(`Color check saved for ${p.name}`);
  go(`#/plant/${encodeURIComponent(p.id)}`);
}

/* ---------- Identify (Pl@ntNet) ---------- */
async function identifyFlow() {
  const c = scan.color;
  if (!plantnetReady()) { showSheet({ note: 'Plant ID is not set up in this copy of Windowsill. The color check still works.' }); return; }
  if (!navigator.onLine) { showSheet({ note: 'You are offline, so the plant can’t be identified right now. The color check still works.' }); return; }
  if (state.meta.plantnetConsent !== true) {
    const ok = await ask({ title: 'Identify with Pl@ntNet?', body: ['Your photo is sent to Pl@ntNet, a plant research service, to identify it. Nothing else leaves your phone.', 'You can turn this off in Settings.'], confirmLabel: 'Allow', cancelLabel: 'Not now' });
    if (!ok) { showSheet({ note: 'Not identified. You can still add it as a new plant, or allow plant ID next time.' }); return; }
    state.meta.plantnetConsent = true; await DB.setMeta('plantnetConsent', true);
  }
  showSheet({ loading: true });
  const r = await identify(scan.shot);
  if (scan.phase !== 'captured' || !scan.els) return;
  if (r.kind === 'ok') showSheet({ matches: r.matches });
  else showSheet({ note: {
    nomatch: 'No match found. Try a closer photo of one leaf or flower against a plain background.',
    limit: 'Plant ID has reached its daily limit. Try again tomorrow.',
    timeout: 'Pl@ntNet took too long to answer. Check your connection and try again.',
    auth: 'Plant ID isn’t available right now.',
    error: 'Something went wrong while identifying. Try again in a little while.'
  }[r.kind] });
}
async function identify(blob) { // one request, never retried automatically
  const fd = new FormData();
  fd.append('images', blob, 'plant.jpg');
  fd.append('organs', 'auto');
  const q = new URLSearchParams({ 'include-related-images': 'true', 'nb-results': '3', lang: 'en', 'api-key': PLANTNET_KEY });
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15000);
  scan.ac = ac; // Retake / leaving the screen cancels it
  try {
    const res = await fetch(`${PLANTNET_URL}?${q}`, { method: 'POST', body: fd, signal: ac.signal, credentials: 'omit', cache: 'no-store' });
    if (res.status === 404) return { kind: 'nomatch' };
    if (res.status === 429) return { kind: 'limit' };
    if (res.status === 401 || res.status === 403) return { kind: 'auth' };
    if (!res.ok) return { kind: 'error' };
    const j = await res.json();
    const matches = (j.results || []).slice(0, 3).map(x => {
      const sp = x.species || {}, img = (x.images || []).find(i => i && i.url) || null;
      const sci = sp.scientificNameWithoutAuthor || sp.scientificName || '';
      const common = (sp.commonNames || [])[0] || '';
      const genus = (sp.genus && (sp.genus.scientificNameWithoutAuthor || sp.genus.scientificName)) || '';
      const family = (sp.family && (sp.family.scientificNameWithoutAuthor || sp.family.scientificName)) || '';
      const care = careMatch(sci, sp.commonNames || [], genus, family);
      return { sci, common, score: Math.max(0, Math.min(1, Number(x.score) || 0)), image: img ? (img.url.s || img.url.m || '') : '', lib: care.how === 'species' ? care.sp : null, care };
    }).filter(m => m.sci);
    return matches.length ? { kind: 'ok', matches } : { kind: 'nomatch' };
  } catch (e) { return { kind: e && e.name === 'AbortError' ? 'timeout' : 'error' }; }
  finally { clearTimeout(t); if (scan.ac === ac) scan.ac = null; }
}
/* Library match: botanical name or synonym (genus + species), then common names vs. names/aliases. */
const normName = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[‘’'"`]/g, '').replace(/×/g, ' x ').replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim();
const binomial = s => normName(s).split(' ').filter(w => w && w !== 'x' && w !== 'var.' && w !== 'subsp.').slice(0, 2).join(' ');
function matchSpecies(sci, commons) {
  const b = binomial(sci);
  if (b.includes(' ')) for (const sp of CARE_LIBRARY) if (!sp.generic && [sp.botanical, ...(sp.botanicalSynonyms || [])].some(x => binomial(x) === b)) return sp;
  const cn = new Set((commons || []).map(normName)), genus = b.split(' ')[0];
  // Common names are ambiguous ("zebra plant" = Haworthiopsis, Aphelandra, Calathea): only trust one when the genus agrees.
  const sameGenus = sp => !genus || [sp.botanical, ...(sp.botanicalSynonyms || [])].some(x => binomial(x).split(' ')[0] === genus);
  for (const sp of CARE_LIBRARY) if (!sp.generic && sameGenus(sp) && [sp.name, ...(sp.aliases || [])].some(a => !a.includes('(') && cn.has(normName(a)))) return sp;
  return null;
}
/* Best care for an identified plant: the species itself, else the general care of its kind (genus, then
 * family), else basic houseplant care. how: 'species' | 'genus' | 'family' | 'general'. */
const cap = w => w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : '';
function careMatch(sci, commons, genus, family) {
  const sp = matchSpecies(sci, commons);
  if (sp) return { sp, how: 'species' };
  const g = cap(binomial(genus).split(' ')[0] || binomial(sci).split(' ')[0]), f = cap(String(family || '').trim().split(/\s+/)[0]);
  const grp = GENUS_GROUP[g] || LIBRARY_GENUS_GROUP[g];
  if (grp) return { sp: CARE_BY_KEY['general-' + grp], how: 'genus' };
  if (FAMILY_GROUP[f]) return { sp: CARE_BY_KEY['general-' + FAMILY_GROUP[f]], how: 'family' };
  return { sp: CARE_BY_KEY['general-general'], how: 'general' };
}

/* ---------- Results sheet ---------- */
function closeSheet(keep) {
  const E = scan.els; if (!E) return;
  E.sheet.classList.remove('open'); E.sheet.style.transform = ''; E.sheet.setAttribute('aria-hidden', 'true');
  E.backdrop.classList.remove('open'); document.body.classList.remove('sheet-open');
  E.again.hidden = !(keep && scan.lastSheet);   // results stay one tap away after swiping them down
  const back = !E.again.hidden ? E.again : (!E.shutter.disabled ? E.shutter : null); // focus never drops to <body>
  if (back && E.sheet.contains(document.activeElement)) back.focus({ preventScroll: true });
  else if (back && document.activeElement === document.body) back.focus({ preventScroll: true });
}
function reopenSheet() { if (scan.lastSheet) showSheet(scan.lastSheet); }
// Swipe the sheet down to close it (only when its content is scrolled to the top).
function sheetDrag(sheet) {
  let y0 = null, dy = 0, t0 = 0;
  sheet.addEventListener('touchstart', e => { if (sheet.scrollTop > 0 || e.touches.length > 1) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; t0 = performance.now(); }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0) { sheet.style.transform = ''; if (sheet.scrollTop > 0) y0 = null; return; }
    e.preventDefault();                                     // don't scroll the page behind
    sheet.style.transition = 'none'; sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const end = () => {
    if (y0 === null) return; y0 = null; sheet.style.transition = '';
    const fast = dy > 30 && dy / Math.max(1, performance.now() - t0) > 0.5;
    if (dy > Math.min(120, sheet.offsetHeight * 0.25) || fast) closeSheet(true); else sheet.style.transform = '';
  };
  sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end);
}
function showSheet({ loading, matches, note }) {
  const E = scan.els; if (!E) return;
  const c = scan.color;
  if (!loading) scan.lastSheet = { matches, note };
  E.again.hidden = true;
  const kids = [h('div', { class: 'sheet-top' }, h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
    h('button', { type: 'button', class: 'icon-btn sheet-close', 'aria-label': 'Close matches', onclick: () => closeSheet(true) }, icon('close')))];
  if (loading) kids.push(h('p', { class: 'scan-loading', role: 'status', text: 'Identifying…' }));
  if (matches) {
    kids.push(h('h2', { id: 'scan-res-h', text: 'Best matches' }));
    kids.push(h('ul', { class: 'matches' }, matches.map(m => h('li', null,
      h('button', { type: 'button', class: 'match', onclick: () => addFromScan(m) },
        m.image ? h('img', { class: 'match-img', src: m.image, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }) : h('span', { class: 'match-img' }),
        h('span', { class: 'match-text' },
          h('span', { class: 'match-name', text: m.common || m.sci }),
          h('i', { class: 'match-sci', text: m.sci }),
          h('span', { class: 'conf' }, h('span', { class: 'conf-bar', 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(m.score * 100)}%` })), h('span', { class: 'conf-num', text: `${Math.round(m.score * 100)}% sure` })),
          h('span', { class: 'tag ' + (m.lib ? 'tag-lib' : 'tag-kind'), text: m.lib ? 'In your care guide' : `${m.care.sp.groupLabel} care` })))))));
  }
  if (note) kids.push(h('p', { class: 'scan-note', role: 'status', text: note }));
  if (!loading && c && c.plant >= MIN_PLANT) kids.push(h('p', { class: 'muted small', text: `Leaf color estimate: ${colorSummary(c)}. ${colorWords(c)}.` }));
  if (!loading) kids.push(h('div', { class: 'btn-col' },
    h('button', { type: 'button', class: 'btn secondary wide', onclick: () => addFromScan(null) }, icon('plus'), matches ? 'None of these: add as a new plant' : 'Add as a new plant'),
    h('button', { type: 'button', class: 'btn ghost wide', onclick: retake }, icon('camera'), 'Retake')));
  if (matches || (note && plantnetReady())) kids.push(h('p', { class: 'credit', text: 'Plant ID by Pl@ntNet' }));
  E.sheet.replaceChildren(...kids);
  E.sheet.setAttribute('aria-hidden', 'false'); E.sheet.scrollTop = 0;
  document.body.classList.add('sheet-open');
  const f = E.sheet.querySelector('.match') || E.sheet.querySelector('.btn-col .btn') || E.sheet.querySelector('.sheet-close');
  // focus only once the sheet is visible: focusing inside a hidden (not yet .open) sheet is silently ignored
  requestAnimationFrame(() => { E.sheet.classList.add('open'); E.backdrop.classList.add('open'); if (f && f.isConnected) f.focus({ preventScroll: true }); });
}
async function addFromScan(m) {
  const t = todayKey(), sp = m && m.care ? m.care.sp : null;
  let photo = null;
  try { if (scan.shot) photo = await processPhoto(scan.shot); } catch (e) { /* add without photo */ }
  const d = state.draft && state.draft.for === 'new' ? state.draft
    : { for: 'new', name: '', speciesKey: null, room: '', light: 'medium', waterEveryDays: 7, feedEveryDays: 30, potSize: '', acquiredDate: t, notes: '', photo: null, thumb: null, photoId: null, thumbId: null, lastWatered: t, speciesChosen: false };
  if (sp) {
    Object.assign(d, { speciesKey: sp.key, speciesChosen: true, waterEveryDays: sp.waterEveryDays, feedEveryDays: sp.feedEveryDays, light: sp.light, sci: m.sci });
    const nm = m.common && m.common.length <= 40 ? m.common : sp.generic ? m.sci : sp.name.replace(/ \(.*\)$/, '');
    if (!d.name.trim()) d.name = nm.slice(0, 40).replace(/^./, x => x.toUpperCase());
  }
  d.fromScan = m ? { name: d.name, sci: m.sci, score: m.score, how: m.care ? m.care.how : 'general' } : null;
  if (photo) { if (d.newPhoto) URL.revokeObjectURL(d.newPhoto.url); d.newPhoto = { ...photo, url: URL.createObjectURL(photo.thumb) }; }
  state.draft = d;
  d.stage = 1;
  try { await persistDraftPhoto(d); } catch { persistPlantDraft(d); }
  go('#/add');
}

/* ---------- View ---------- */
function leaveScan() {
  if (scan.ac) scan.ac.abort();
  stopCamera();
  if (scan.shotURL) URL.revokeObjectURL(scan.shotURL);
  document.body.classList.remove('sheet-open');
  Object.assign(scan, { lastSheet: null, els: null, video: null, phase: 'idle', shot: null, shotURL: null, ema: null, prevGray: null });
  if (scan.ro) { scan.ro.disconnect(); scan.ro = null; }
}
function viewScan(r) {
  const p = r.id ? byId(r.id) : null;
  if (r.id && !p) return notFound();
  scan.mode = p ? 'health' : 'identify'; scan.plantId = p ? p.id : null; scan.phase = 'idle';
  const back = p ? `#/plant/${encodeURIComponent(p.id)}` : state.scanFrom === 'add' ? '#/add' : '#/plants';
  state.leave = leaveScan;

  const video = h('video', { class: 'scan-video', playsinline: true, muted: true, autoplay: true, 'aria-hidden': 'true' });
  video.muted = true; video.setAttribute('webkit-playsinline', '');
  const E = scan.els = {
    stage: h('div', { class: 'scan-stage' }),
    brackets: h('canvas', { class: 'scan-brackets', 'aria-hidden': 'true' }),
    sweep: h('div', { class: 'scan-sweep', 'aria-hidden': 'true' }, h('div', { class: 'scan-line' })),
    flash: h('div', { class: 'scan-flash', 'aria-hidden': 'true' }),
    shotImg: h('img', { class: 'scan-shot', alt: 'The photo you took', decoding: 'async' }),
    start: h('div', { class: 'scan-start' }),
    startBtn: h('button', { type: 'button', class: 'btn primary', onclick: startCamera }, icon('camera'), 'Start camera'),
    startMsg: h('p', { class: 'scan-msg', role: 'status' }),
    meter: trustedSVG(meterMarkup(), 'meter-ring'),
    words: h('p', { class: 'meter-words', 'aria-live': 'polite', text: 'Point at the leaves' }),
    detail: h('p', { class: 'meter-detail', text: 'Fill the brackets with leaves' }),
    status: h('p', { class: 'scan-status', text: 'Start the camera, then fill the brackets with leaves' }),
    shutter: h('button', { type: 'button', class: 'shutter', 'aria-label': 'Take photo', disabled: true, onclick: () => capture('manual') }),
    retake: h('button', { type: 'button', class: 'btn secondary small', hidden: true, onclick: retake }, icon('camera'), 'Retake'),
    sheet: h('section', { class: 'scan-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Plant ID results', 'aria-hidden': 'true', tabindex: '-1',
      onkeydown: e => { if (e.key === 'Escape') { e.preventDefault(); closeSheet(true); } } }),
    backdrop: h('div', { class: 'scan-backdrop', 'aria-hidden': 'true', onclick: () => closeSheet(true) }),
    again: h('button', { type: 'button', class: 'btn primary wide', hidden: true, onclick: reopenSheet }, 'Show matches again')
  };
  sheetDrag(E.sheet);
  scan.video = video;
  E.start.append(E.startBtn, E.startMsg);
  E.stage.append(video, E.shotImg, E.brackets, E.sweep, E.flash, E.start);
  const fileI = h('input', { type: 'file', accept: 'image/*', id: 'scan-file', class: 'sr-only', onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) fromFile(f); } });

  const wrap = h('div', { class: 'view scan' },
    h('header', { class: 'scan-head' },
      h('a', { class: 'icon-btn on-dark', href: back, 'aria-label': 'Close scanner' }, icon('close')),
      h('h1', { text: p ? `Color check: ${p.name}` : 'Scan a plant' })),
    E.stage,
    h('div', { class: 'scan-panel' },
      h('div', { class: 'meter' }, E.meter, h('div', { class: 'meter-text' }, E.words, E.detail)),
      E.status,
      E.again,
      h('div', { class: 'scan-actions' },
        h('div', { class: 'scan-side' }, fileI, h('label', { for: 'scan-file', class: 'link-btn' }, 'Choose a photo instead')),
        E.shutter,
        h('div', { class: 'scan-side right' }, E.retake)),
      h('p', { class: 'hint', text: 'This is a color estimate, not a diagnosis. Good light and a plain background give better results.' }),
      !p && plantnetReady() ? h('p', { class: 'credit', text: 'Plant ID by Pl@ntNet' }) : null),
    E.backdrop, E.sheet);
  requestAnimationFrame(() => {
    if (scan.els !== E) return;
    drawBrackets();
    if ('ResizeObserver' in window) { scan.ro = new ResizeObserver(drawBrackets); scan.ro.observe(E.stage); }
  });
  return wrap;
}
