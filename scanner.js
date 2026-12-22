/* Windowsill plant scanner.
 * - Camera + live overlay (brackets on a canvas, CSS transform sweep).
 * - Live leaf COLOR CHECK, fully on-device: an estimate of green / yellow / brown / pale shares, never a diagnosis.
 * - Motion detection -> "Hold steady…" -> auto-capture after ~1s steady (plus a manual shutter). Motion is the
 *   estimated camera shift between frames (normal hand shake is allowed), not raw pixel change.
 * - Identify via Pl@ntNet: the app's ONE network exception, only online and only after the user agreed.
 * Loaded before app.js; uses its helpers (h, icon, state, DB, toast, ask, go, …) at call time. */
'use strict';

const PLANTNET_URL = 'https://my-api.plantnet.org/v2/identify/all';
const plantnetReady = () => typeof PLANTNET_KEY === 'string' && PLANTNET_KEY.length > 10 && PLANTNET_KEY !== 'YOUR_KEY';
const SCAN_SIZE = 96;          // color analysis canvas (center crop)
const STEADY_MS = 1000;        // auto-capture after this long without motion
const GRID = 32;
const MASK = 24;               // plant outline grid for the trace overlay (4×4 pixel blocks of the crop)               // motion grid (GRID² luminance cells of the center crop)
// Camera shift between two frames 140ms apart, in grid cells (1 cell = 1/32 of the bracket square, about 2% of the
// picture width). A phone held by hand drifts 0.2–1 cell per frame and that still gives a sharp photo (1 cell per
// 140ms is under 3px of blur at 1280px). Panning or walking is 1.5+. Hysteresis so the words don't flicker:
// "Hold steady" from MOVE_ON, back to steady below MOVE_OFF. Residual = picture change the shift can't explain
// (something moved in the frame, the phone turned), in luminance levels per cell; sensor noise is about 1–2.
// Before 1.15.10 motion was the raw luminance change (> 6 = moving), which depends on contrast: a dark plant in
// front of a bright window read as "moving" at the smallest hand tremor, so auto-capture rarely fired.
const MOVE_ON = 1.1, MOVE_OFF = 0.8, CHANGE_ON = 14, CHANGE_OFF = 10;
const MIN_PLANT = 0.12;        // below this share of plant-colored pixels: "Point at the leaves"

const scan = {
  revision: 0, photos: [], cameraId: 0,
  stream: null, timer: null, video: null, els: null, ema: null, prevGray: null, steadyMs: 0, lastTick: 0, motion: null, moving: false,
  shot: null, shotURL: null, color: null, phase: 'idle', mode: 'identify', plantId: null
};

/* ---------- Color analysis (shared by live frames, captured shots and chosen photos) ---------- */
function analyzeColor(data, mask) { // RGBA pixels of the SCAN_SIZE² center crop -> shares (0..1)
  // mask (optional): Float32Array(MASK²) filled with the share of leaf pixels (yellow to green, hue ≥ 40°) in each
  // block, for the trace overlay. Brown hues are left out there: a terracotta pot or a wooden shelf has them too.
  let plant = 0, green = 0, yellow = 0, brown = 0, pale = 0;
  const n = data.length / 4, bs = SCAN_SIZE / MASK;
  if (mask) mask.fill(0);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const v = max, s = max ? d / max : 0;
    if (s <= 0.18 || v <= 0.15 || !d) continue;
    let hue = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
    if (hue < 0) hue += 360;
    if (hue < 15 || hue > 170) continue;
    plant++;
    if (mask && hue >= 40) { const px = (i / 4) % SCAN_SIZE, py = (i / 4 / SCAN_SIZE) | 0; mask[((py / bs) | 0) * MASK + ((px / bs) | 0)] += 1 / (bs * bs); }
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
  const g = new Float32Array(GRID * GRID), step = SCAN_SIZE / GRID;
  for (let y = 0; y < SCAN_SIZE; y++) for (let x = 0; x < SCAN_SIZE; x++) {
    const i = (y * SCAN_SIZE + x) * 4;
    g[((y / step) | 0) * GRID + ((x / step) | 0)] += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / (step * step);
  }
  return g;
}
/* How far the camera moved between two luminance grids. A global brightness change (auto exposure) is removed,
 * then one Lucas–Kanade step estimates the shift (u, v) in cells; `residual` is what is left after undoing it.
 * Pure: tests call it with synthetic frames. */
function frameMotion(a, b) {
  const n = GRID * GRID;
  let off = 0;
  for (let i = 0; i < n; i++) off += b[i] - a[i];
  off /= n;
  let sxx = 0, sxy = 0, syy = 0, sxt = 0, syt = 0, m = 0;
  const ix = new Float32Array(n), iy = new Float32Array(n), it = new Float32Array(n);
  for (let y = 1; y < GRID - 1; y++) for (let x = 1; x < GRID - 1; x++) {
    const i = y * GRID + x;
    const gx = (a[i + 1] - a[i - 1] + b[i + 1] - b[i - 1]) / 4, gy = (a[i + GRID] - a[i - GRID] + b[i + GRID] - b[i - GRID]) / 4;
    const gt = b[i] - a[i] - off;
    ix[i] = gx; iy[i] = gy; it[i] = gt;
    sxx += gx * gx; sxy += gx * gy; syy += gy * gy; sxt += gx * gt; syt += gy * gt; m++;
  }
  const det = sxx * syy - sxy * sxy;
  // A flat picture (wall, darkness) has no edges to track: treat it as no shift and let the residual speak.
  const u = det > 1e-3 * (sxx + syy) ** 2 && det > 1 ? -(syy * sxt - sxy * syt) / det : 0;
  const v = det > 1e-3 * (sxx + syy) ** 2 && det > 1 ? -(sxx * syt - sxy * sxt) / det : 0;
  let res = 0;
  for (let y = 1; y < GRID - 1; y++) for (let x = 1; x < GRID - 1; x++) { const i = y * GRID + x; res += Math.abs(it[i] + ix[i] * u + iy[i] * v); }
  return { shift: Math.hypot(u, v), residual: res / m };
}
/* Smoothed motion -> moving or not, with hysteresis. Returns the new state object (pure). */
function motionStep(prev, m) {
  const a = 0.5;
  const shift = prev ? prev.shift + a * (m.shift - prev.shift) : m.shift;
  const residual = prev ? prev.residual + a * (m.residual - prev.residual) : m.residual;
  const was = !!(prev && prev.moving);
  const moving = was ? shift > MOVE_OFF || residual > CHANGE_OFF : shift > MOVE_ON || residual > CHANGE_ON;
  return { shift, residual, moving };
}
/* Steady time toward auto-capture. A short wobble or a flickering hint takes time off instead of starting over,
 * so a real hand (never perfectly still) still gets there. dt is capped so a stalled timer can't jump to 100%. */
function steadyStep(ms, dt, ok) {
  dt = Math.min(Math.max(dt, 0), 300);
  return ok ? Math.min(STEADY_MS, ms + dt) : Math.max(0, ms - 2 * dt);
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
function analyzeSource(src, w, hh, mask) { // center ~70% square of an image/video -> analysis + raw data
  // Match the centered brackets even when object-fit: cover crops a wide camera feed.
  const box = src === scan.video && scan.frame;
  const visible = box ? Math.min(box.width, box.height) / Math.max(box.width / w, box.height / hh) : Math.min(w, hh);
  const ctx = cropCanvas(), side = visible * .7;
  ctx.drawImage(src, (w - side) / 2, (hh - side) / 2, side, side, 0, 0, SCAN_SIZE, SCAN_SIZE);
  const data = ctx.getImageData(0, 0, SCAN_SIZE, SCAN_SIZE).data;
  return { c: analyzeColor(data, mask), data };
}

/* ---------- Live loop: ~7 analyses a second ---------- */
function tick() {
  const v = scan.video;
  if (!v || v.readyState < 2 || scan.phase !== 'live') return;
  const raw = scan.rawMask || (scan.rawMask = new Float32Array(MASK * MASK));
  const { c, data } = analyzeSource(v, v.videoWidth, v.videoHeight, raw);
  scan.mask = smoothMask(scan.mask, raw); scan.maskRev = (scan.maskRev || 0) + 1;
  const a = 0.35, e = scan.ema;                    // moving average: no flicker
  scan.ema = e ? Object.fromEntries(Object.keys(c).map(k => [k, e[k] + a * (c[k] - e[k])])) : c;
  const g = grayOf(data);
  if (scan.prevGray) scan.motion = motionStep(scan.motion, frameMotion(scan.prevGray, g));
  scan.prevGray = g;
  const now = performance.now(), dt = scan.lastTick ? now - scan.lastTick : 0;
  scan.lastTick = now;
  let light = 0, detail = 0;
  for (let i = 0; i < g.length; i++) {
    light += g[i];
    if (i % GRID) detail += Math.abs(g[i] - g[i - 1]);
    if (i >= GRID) detail += Math.abs(g[i] - g[i - GRID]);
  }
  const E = scan.els;
  const moving = !scan.motion || scan.motion.moving;   // the first frame has nothing to compare with
  const hint = light / g.length < 46 ? 'Find a little more light' :
    scan.ema.plant < MIN_PLANT ? 'Center the leaves in the frame' :
    moving ? 'Hold steady' : scan.ema.plant < MIN_PLANT * 1.5 ? 'Move a little closer' :
    detail / g.length < 6 ? 'Check focus or move closer' : '';
  if (scan.mode === 'health') drawMeter(scan.ema);
  E.stage.classList.toggle('ready', !hint);
  E.stage.classList.toggle('has-plant', scan.ema.plant >= MIN_PLANT);
  if (reducedMotion()) drawTrace(now);           // no animation loop: the outline follows the camera ~7 times a second
  scan.steadyMs = scan.auto ? steadyStep(scan.steadyMs, dt, !hint) : 0;
  const progress = scan.steadyMs / STEADY_MS;
  E.shutter.style.setProperty('--progress', progress + 'turn');
  setStatus(hint || (scan.auto ? 'Hold still to capture' : 'Ready to capture'));
  // Preview builds only (see the preview thread / preview/README.md): live readings next to their limits. No-op live.
  if (window.wsDebugScan) window.wsDebugScan({ light: light / g.length, plant: scan.ema.plant, diff: scan.motion ? scan.motion.shift : null,
    detail: detail / g.length, hint, progress, auto: scan.auto, mode: scan.mode,
    limits: { light: 46, motion: MOVE_ON, detail: 6, plant: MIN_PLANT, closer: MIN_PLANT * 1.5 },
    extra: { 'shift (cells)': scan.motion ? +scan.motion.shift.toFixed(2) : null, residual: scan.motion ? +scan.motion.residual.toFixed(1) : null,
      moving: moving, 'steady ms': Math.round(scan.steadyMs) } });
  if (progress === 1) capture('auto');
}

/* ---------- Camera ---------- */
function stopCamera() {
  scan.cameraId++;
  scan.starting = false;
  if (scan.els) {
    const E = scan.els;
    E.torch.hidden = true;
    E.torch.setAttribute('aria-pressed', 'false');
    E.shutter.disabled = true;
    E.shutter.style.removeProperty('--progress');
    E.stage.classList.remove('ready', 'is-live', 'has-plant');
    clearTrace();
    E.startBtn.disabled = false;
    E.startBtn.replaceChildren(icon('camera'), 'Start camera');
  }
  clearInterval(scan.timer); scan.timer = null;
  if (scan.stream) scan.stream.getTracks().forEach(t => t.stop());
  scan.stream = null;
  if (scan.video) scan.video.srcObject = null;
}
async function startCamera() {
  if (!scan.els || scan.starting || scan.stream) return; // a double tap (Start, Retake) must not open a second camera stream
  scan.starting = true;
  const id = ++scan.cameraId;
  try { await startCameraInner(id); } finally { if (scan.cameraId === id) scan.starting = false; }
}
async function startCameraInner(id) {
  const E = scan.els;
  E.startMsg.textContent = '';
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { cameraProblem('This browser cannot use the camera here. Choose a photo instead.'); return; }
  try {
    E.startBtn.disabled = true; E.startBtn.textContent = 'Starting camera…';
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    if (id !== scan.cameraId || document.hidden || scan.stream) { stream.getTracks().forEach(t => t.stop()); return; }
    scan.stream = stream;
    if (!scan.els || scan.els !== E) { stopCamera(); return; }  // left the screen while the prompt was open
    scan.video.srcObject = scan.stream;
    await scan.video.play();
    if (id !== scan.cameraId) return;
    const track = stream.getVideoTracks()[0];
    track.onended = () => { if (id === scan.cameraId) pauseCamera(); };
    E.torch.hidden = !track.getCapabilities?.().torch;
    scan.phase = 'live'; scan.ema = null; scan.prevGray = null; scan.mask = null; scan.motion = null; scan.steadyMs = 0; scan.lastTick = 0;
    E.stage.classList.add('is-live'); E.start.hidden = true; E.shutter.disabled = false;
    scan.timer = setInterval(tick, 140);
    startTrace();
  } catch (e) {
    if (id !== scan.cameraId) return;
    stopCamera();
    const name = e && e.name;
    cameraProblem(name === 'NotAllowedError' || name === 'SecurityError'
      ? 'Camera access is off. Allow it for this app in your phone’s settings, or choose a photo instead.'
      : name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError'
        ? 'No camera is available right now. Choose a photo instead.'
        : 'The camera could not start. Choose a photo instead.');
  } finally { if (id === scan.cameraId) { E.startBtn.disabled = false; E.startBtn.replaceChildren(icon('camera'), 'Start camera'); } }
}
function cameraProblem(msg) { const E = scan.els; if (!E) return; E.start.hidden = false; E.startMsg.textContent = msg; E.stage.classList.remove('is-live'); }
function pauseCamera() {
  if (!scan.stream && !scan.starting) return;
  stopCamera();
  scan.phase = 'idle';
  cameraProblem('Camera paused. Tap to resume.');
}
document.addEventListener('visibilitychange', () => { if (document.hidden || document.visibilityState === 'hidden') pauseCamera(); });
window.addEventListener('pagehide', pauseCamera);

async function toggleTorch() {
  const track = scan.stream?.getVideoTracks()[0], btn = scan.els.torch;
  if (!track) return;
  const torch = btn.getAttribute('aria-pressed') !== 'true';
  try {
    await track.applyConstraints({ advanced: [{ torch }] });
    if (scan.stream?.getVideoTracks()[0] === track) btn.setAttribute('aria-pressed', String(torch));
  } catch { toast('Flashlight unavailable'); }
}

/* ---------- Overlay + meter ---------- */
function drawBrackets() {
  const E = scan.els; if (!E) return;
  const cv = E.brackets, r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  scan.frame = r.width && r.height ? r : null;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); ctx.clearRect(0, 0, r.width, r.height);
  const side = Math.min(r.width, r.height) * 0.7, x0 = (r.width - side) / 2, y0 = (r.height - side) / 2, L = side * 0.16;
  ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6;
  for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x0 + side, y0, -1, 1], [x0, y0 + side, 1, -1], [x0 + side, y0 + side, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x + dx * L, y); ctx.lineTo(x + dx * 8, y); ctx.quadraticCurveTo(x, y, x, y + dy * 8); ctx.lineTo(x, y + dy * L); ctx.stroke();
  }
  E.sweep.style.cssText = `left:${x0}px;top:${y0}px;width:${side}px;height:${side}px`;
  E.trace.width = cv.width; E.trace.height = cv.height;
  scan.box = { x0, y0, side, dpr };
  if (scan.phase === 'live') drawTrace(performance.now());
}

/* ---------- Plant trace: outlines the leaves the color check found and runs a scan wave across them ----------
 * Canvas over the bracket square. The outline comes from the same plant mask as the color check (marching squares
 * on a 24×24 grid, 50% plant), so it shows what is really being scanned. Motion: the outline is a dashed line that
 * flows along the leaf edges, and a ring of light spreads out from the middle of the plant lighting up leaf points
 * as it passes. Ready (steady, enough leaves): solid bright outline. Reduced motion: a static outline and points,
 * redrawn by the color check only. The CSS sweep line shows only while no leaves are found. */
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function smoothMask(prev, raw) {
  if (!prev || prev.length !== raw.length) return Float32Array.from(raw);
  for (let i = 0; i < raw.length; i++) prev[i] += 0.5 * (raw[i] - prev[i]);
  return prev;
}
/* Marching squares at level 0.5 on an N×N grid of block values -> polylines in grid units (block centers at i + .5).
 * Segments are chained into lines so the dash pattern flows along an edge. Pure: tests call it. */
function traceOutline(m, N = MASK, level = 0.5) {
  const segs = [];
  const at = (x, y) => m[y * N + x];
  const lerp = (a, b) => (level - a) / (b - a);
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
    const tl = at(x, y), tr = at(x + 1, y), br = at(x + 1, y + 1), bl = at(x, y + 1);
    const code = (tl > level) << 3 | (tr > level) << 2 | (br > level) << 1 | (bl > level);
    if (!code || code === 15) continue;
    const T = [x + .5 + lerp(tl, tr), y + .5], R = [x + 1.5, y + .5 + lerp(tr, br)];
    const B = [x + .5 + lerp(bl, br), y + 1.5], L = [x + .5, y + .5 + lerp(tl, bl)];
    const add = (p, q) => segs.push([p, q]);
    switch (code) {
      case 1: case 14: add(L, B); break;
      case 2: case 13: add(B, R); break;
      case 3: case 12: add(L, R); break;
      case 4: case 11: add(T, R); break;
      case 6: case 9: add(T, B); break;
      case 7: case 8: add(L, T); break;
      case 5: add(L, T); add(B, R); break;
      case 10: add(T, R); add(L, B); break;
    }
  }
  const key = p => Math.round(p[0] * 64) + ',' + Math.round(p[1] * 64);
  const ends = new Map();
  segs.forEach((sg, i) => { for (const p of sg) { const k = key(p); (ends.get(k) || ends.set(k, []).get(k)).push(i); } });
  const used = new Uint8Array(segs.length), lines = [];
  const next = (p) => (ends.get(key(p)) || []).find(i => !used[i]);
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const line = [segs[i][0], segs[i][1]];
    for (const dir of [1, 0]) { // grow from the end, then from the start
      for (;;) {
        const tip = dir ? line[line.length - 1] : line[0], j = next(tip);
        if (j === undefined) break;
        used[j] = 1;
        const [p, q] = segs[j], far = key(p) === key(tip) ? q : p;
        dir ? line.push(far) : line.unshift(far);
      }
    }
    lines.push(line);
  }
  return lines;
}
function startTrace() {
  cancelAnimationFrame(scan.traceRaf); scan.traceRaf = 0;
  if (reducedMotion()) return;
  const loop = t => { if (scan.phase !== 'live' || !scan.els) { scan.traceRaf = 0; return; } drawTrace(t); scan.traceRaf = requestAnimationFrame(loop); };
  scan.traceRaf = requestAnimationFrame(loop);
}
function clearTrace() {
  cancelAnimationFrame(scan.traceRaf); scan.traceRaf = 0;
  const cv = scan.els?.trace; if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
}
function drawTrace(t) {
  const E = scan.els, m = scan.mask, box = scan.box;
  if (!E || !box) return;
  const cv = E.trace, ctx = cv.getContext('2d');
  ctx.setTransform(box.dpr, 0, 0, box.dpr, 0, 0);
  ctx.clearRect(0, 0, cv.width / box.dpr, cv.height / box.dpr);
  if (!m || !scan.ema || scan.ema.plant < MIN_PLANT) return;
  const still = reducedMotion(), ready = E.stage.classList.contains('ready');
  const k = box.side / MASK, X = gx => box.x0 + gx * k, Y = gy => box.y0 + gy * k;
  // Leaf points + the scan wave from the plant's middle.
  let cx = 0, cy = 0, tot = 0;
  for (let i = 0; i < m.length; i++) if (m[i] > 0.5) { cx += (i % MASK) * m[i]; cy += ((i / MASK) | 0) * m[i]; tot += m[i]; }
  if (tot) { cx /= tot; cy /= tot; }
  const PERIOD = 1700, reach = MASK * 0.85, wave = still ? -99 : ((t % PERIOD) / PERIOD) * reach, band = 2.2;
  for (let i = 0; i < m.length; i++) {
    if (m[i] <= 0.5) continue;
    const gx = i % MASK, gy = (i / MASK) | 0;
    const near = Math.max(0, 1 - Math.abs(Math.hypot(gx - cx, gy - cy) - wave) / band);
    const glow = (ready ? 0.4 : 0.2) + (ready ? 0.6 : 0.8) * near;
    ctx.fillStyle = `rgba(${near > .4 ? '214,255,226' : '126,255,175'},${glow.toFixed(2)})`;
    const r = 1.1 + 1.7 * near;
    ctx.beginPath(); ctx.arc(X(gx + .5), Y(gy + .5), r, 0, 6.2832); ctx.fill();
  }
  // Leaf outline: smooth curves through the midpoints of each traced line.
  // The outline only changes when the mask does (about 7 times a second), not every frame (1.15.14).
  if (scan.traceFor !== scan.maskRev || !scan.traceLines) { scan.traceFor = scan.maskRev; scan.traceLines = traceOutline(m); }
  const lines = scan.traceLines;
  ctx.beginPath();
  for (const ln of lines) {
    if (ln.length < 3) continue;
    ctx.moveTo(X(ln[0][0]), Y(ln[0][1]));
    for (let i = 1; i < ln.length - 1; i++) {
      const mx = (ln[i][0] + ln[i + 1][0]) / 2, my = (ln[i][1] + ln[i + 1][1]) / 2;
      ctx.quadraticCurveTo(X(ln[i][0]), Y(ln[i][1]), X(mx), Y(my));
    }
    ctx.lineTo(X(ln[ln.length - 1][0]), Y(ln[ln.length - 1][1]));
  }
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.setLineDash([]);
  ctx.strokeStyle = ready ? 'rgba(126,255,175,.35)' : 'rgba(126,255,175,.18)'; ctx.lineWidth = 8; ctx.stroke();
  ctx.strokeStyle = ready ? '#b9ffd0' : 'rgba(150,255,190,.95)'; ctx.lineWidth = ready ? 3 : 2.5;
  if (!ready && !still) { ctx.setLineDash([14, 9]); ctx.lineDashOffset = -t * 0.045; }
  ctx.stroke();
  ctx.setLineDash([]);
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
  const token = ++scan.revision;
  try {
    const encoding = toJPEG(v, v.videoWidth, v.videoHeight);
    stopCamera();
    const blob = await encoding;
    if (token !== scan.revision) return;
    flash();
    afterShot(blob, c, how);
  } catch {
    if (token !== scan.revision) return;
    stopCamera();
    cameraProblem('Could not capture. Try again.');
  }
}
function flash() {
  const E = scan.els; if (!E || !E.flash.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  E.flash.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.25 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
  E.stage.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.97)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
}
function invalidateScan() {
  scan.ac?.abort();
  scan.busy = false;
  scan.lastSheet = null;
  return ++scan.revision;
}
async function fromFiles(files) {
  const room = (scan.mode === 'health' ? 1 : 5) - scan.photos.length;
  if (!files.length) return;
  if (files.length > room) { toast('Choose up to ' + room + ' more photos.'); return; }
  const token = invalidateScan();
  stopCamera();
  const E = scan.els;
  E.start.hidden = true;
  E.actions.hidden = true;
  E.review.hidden = true;
  setStatus('Preparing photos…');
  for (const file of files) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (token !== scan.revision) return;
      const { c } = analyzeSource(img, img.naturalWidth, img.naturalHeight);
      const blob = await toJPEG(img, img.naturalWidth, img.naturalHeight);
      if (token !== scan.revision) return;
      scan.photos.push({ blob, c });
    } catch { if (token === scan.revision) toast('Could not read that photo. Try a different one.'); }
    finally { URL.revokeObjectURL(url); }
  }
  if (token === scan.revision) reviewPhotos();
}
function afterShot(blob, c, how) {
  invalidateScan();
  scan.photos.push({ blob, c });
  reviewPhotos();
}
function scanButton(text, onclick, style = 'secondary') {
  return h('button', { type: 'button', class: 'btn wide ' + style, text, onclick });
}
function releaseShots() {
  for (const photo of scan.photos) if (photo.url) URL.revokeObjectURL(photo.url);
  scan.photos = [];
  scan.shot = scan.color = scan.shotURL = null;
}
/* Organ labels (1.18): Pl@ntNet takes one organ per image, in image order (leaf, flower, fruit, bark or auto). The label
 * lives on the photo itself, so removing, retaking or adding photos never shifts it to another one. */
const ORGANS = { auto: 'Auto', leaf: 'Leaf', flower: 'Flower', fruit: 'Fruit', bark: 'Bark' };
function reviewPhotos(index = 0) {
  const E = scan.els;
  invalidateScan();
  stopCamera();
  closeSheet();
  if (!scan.photos.length) { resetScanner(); return; }
  const health = scan.mode === 'health';
  scan.previewIndex = index;
  scan.phase = 'captured';
  const active = scan.photos[index];
  scan.shot = active.blob;
  scan.color = active.c;
  E.stage.classList.add('has-shot');
  E.start.hidden = E.actions.hidden = true;
  E.review.hidden = false;
  E.auto.hidden = true;
  const thumbs = h('div', { class: 'scan-thumbs' });
  scan.photos.forEach((photo, i) => {
    photo.url ||= URL.createObjectURL(photo.blob);
    const organ = photo.organ && photo.organ !== 'auto' ? ORGANS[photo.organ] : '';
    thumbs.append(h('button', { type: 'button', 'aria-label': 'Preview photo ' + (i + 1) + (organ ? ', ' + organ.toLowerCase() : ''),
      'aria-pressed': String(i === index), onclick: () => reviewPhotos(i) },
      h('img', { src: photo.url, alt: '' }), organ ? h('span', { class: 'thumb-organ', 'aria-hidden': 'true', text: organ }) : null));
  });
  const organs = health ? null : h('div', { class: 'organ-pick', role: 'group', 'aria-label': 'This photo shows' },
    h('span', { class: 'organ-label', 'aria-hidden': 'true', text: 'This photo shows' }),
    h('div', { class: 'organ-opts' }, Object.entries(ORGANS).map(([key, text]) => h('button', { type: 'button', class: 'chip',
      'aria-pressed': String((active.organ || 'auto') === key), text,
      onclick: e => {
        active.organ = key;
        organs.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
        const t = thumbs.children[index], tag = t.querySelector('.thumb-organ');
        t.setAttribute('aria-label', 'Preview photo ' + (index + 1) + (key === 'auto' ? '' : ', ' + text.toLowerCase()));
        if (key === 'auto') tag?.remove(); else if (tag) tag.textContent = text; else t.append(h('span', { class: 'thumb-organ', 'aria-hidden': 'true', text }));
      } }))));
  scan.shotURL = active.url;
  E.shotImg.src = active.url;
  if (health) drawMeter(active.c);
  setStatus(health ? 'Review this color estimate before saving' : 'One plant · ' + scan.photos.length + ' of 5 photos');
  const remove = () => {
    URL.revokeObjectURL(active.url);
    scan.photos.splice(index, 1);
    reviewPhotos();
  };
  const controls = h('div', { class: 'review-actions' },
    scanButton('Retake', () => { remove(); if (scan.photos.length) collectMore(); else startCamera(); }, 'ghost'),
    !health && scan.photos.length < 5 ? scanButton('Add photo', collectMore, 'ghost') : null,
    scanButton('Remove', remove, 'ghost'));
  E.review.replaceChildren(thumbs, organs || '', controls,
    scanButton(health ? 'Save color check' : 'Identify plant', () => health ? saveHealth(active.c) : identifyFlow(), 'primary'),
    !health ? h('small', { text: 'Pl@ntNet receives all selected photos. The preview becomes your plant photo.' }) : null);
  keepFocus(E.review.querySelector('.primary'));
}
// The button she pressed (shutter, Add photo, a thumbnail) is gone or hidden now: never leave focus on <body> (1.15.14).
function keepFocus(el) {
  const a = document.activeElement;
  if (el && (!a || a === document.body || !a.isConnected || a.closest('[hidden]') || a.disabled)) el.focus({ preventScroll: true });
}
function collectMore() {
  const E = scan.els;
  invalidateScan();
  closeSheet();
  E.stage.classList.remove('has-shot');
  E.start.hidden = E.actions.hidden = E.auto.hidden = false;
  E.review.hidden = false;
  E.review.replaceChildren(scanButton('Review photos', () => reviewPhotos(), 'ghost'));
  setStatus('Add another angle of the same plant');
  scan.phase = 'idle';
  keepFocus(E.startBtn);
}
function resetScanner() {
  const E = scan.els;
  invalidateScan();
  closeSheet();
  stopCamera();
  releaseShots();
  E.shotImg.removeAttribute('src');
  E.stage.classList.remove('has-shot');
  E.start.hidden = E.actions.hidden = E.auto.hidden = false;
  E.review.hidden = true;
  E.review.replaceChildren();
  scan.phase = 'idle';
  setStatus('Frame one plant in good light');
  if (scan.mode === 'health') drawMeter(null);
  E.startBtn.focus({ preventScroll: true });
}
function retake() {
  if (scan.starting || scan.stream) return;
  resetScanner();
  startCamera();
}

async function saveHealth(c) {
  const p = byId(scan.plantId); if (!p) return;
  if (c.plant < MIN_PLANT) { setStatus('Not enough leaves in the photo'); toast('Not enough leaves in the photo. Try again closer, with a plain background.'); return; }
  const entry = { date: todayKey(), green: pct(c.green), yellow: pct(c.yellow), brown: pct(c.brown), pale: pct(c.pale) };
  const token = scan.revision;
  const save = scan.els?.review.querySelector('.primary');
  if (save?.disabled) return;
  if (save) save.disabled = true;
  const message = healthSaveMessage(p, entry.date);
  try {
    const reading = plant => (plant.health || []).find(x => x.date === entry.date);
    const expected = JSON.stringify(reading(p));
    const saved = await savePlant(p, current => {
      if (JSON.stringify(reading(current)) !== expected) throw new DOMException('Color check changed', 'InvalidStateError');
      return { ...current, health: (current.health || []).filter(x => x.date !== entry.date).concat(entry).slice(-MAX_HEALTH) };
    });
    const index = state.plants.indexOf(p);
    if (index >= 0) state.plants[index] = normalizePlant(saved);
  } catch (error) {
    if (token === scan.revision) {
      if (save) save.disabled = false;
      if (error.name === 'NotFoundError') { goReplace(sectionHome()); toast('This plant was deleted in another window.'); }
      else saveFailed(error);
    }
    return;
  }
  if (token !== scan.revision) return;
  toast(message);
  returnTo(`#/plant/${encodeURIComponent(p.id)}`);
}

/* ---------- Identify (Pl@ntNet) ---------- */
async function identifyFlow() {
  if (scan.busy || !scan.shot) return;
  scan.busy = true;
  const token = scan.revision;
  try { await requestMatches(token); }
  finally { if (token === scan.revision) scan.busy = false; }
}
async function requestMatches(token) {
  if (!plantnetReady()) { showSheet({ note: 'Plant ID is not set up in this copy of Windowsill. The color check still works.' }); return; }
  if (!navigator.onLine) { showSheet({ note: 'You are offline, so the plant can’t be identified right now. The color check still works.' }); return; }
  if (state.meta.plantnetConsent !== true) {
    const ok = await ask({ title: 'Identify with Pl@ntNet?', body: ['Your selection of up to five photos is sent to Pl@ntNet, a plant research service, to identify it. Nothing else leaves your phone.', 'You can turn this off in Settings.'], confirmLabel: 'Allow', cancelLabel: 'Not now' });
    if (token !== scan.revision) return;
    if (!ok) { showSheet({ note: 'Not identified. You can still add it as a new plant, or allow plant ID next time.' }); return; }
    try { await DB.setMeta('plantnetConsent', true); state.meta.plantnetConsent = true; }
    catch { toast('Could not remember your choice for next time.'); }
  }
  if (token !== scan.revision) return;
  showSheet({ loading: Math.max(1, scan.photos.length) });
  const r = await identify(scan.photos);
  if (token !== scan.revision) return;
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
const IDENTIFY_TIMEOUT = 15000;
async function identify(blob) { // one request, never retried automatically
  const fd = new FormData();
  const images = Array.isArray(blob) ? blob : [blob];
  images.forEach((image, i) => { // a photo object ({ blob, organ }) or a bare Blob; organs go in the same order as images
    fd.append('images', image.blob || image, 'plant-' + i + '.jpg');
    fd.append('organs', own(ORGANS, image.organ) ? image.organ : 'auto');
  });
  const q = new URLSearchParams({ 'include-related-images': 'true', 'nb-results': '3', lang: 'en', 'api-key': PLANTNET_KEY });
  // 15s for one photo, 5s more for each extra one: five photos on weak cellular took longer than 15s to upload (1.15.14).
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), IDENTIFY_TIMEOUT + 5000 * (images.length - 1));
  scan.ac = ac; // Retake / leaving the screen cancels it
  try {
    const res = await fetch(`${PLANTNET_URL}?${q}`, { method: 'POST', body: fd, signal: ac.signal, credentials: 'omit', cache: 'no-store' });
    if (res.status === 404) return { kind: 'nomatch' };
    if (res.status === 429) return { kind: 'limit' };
    if (res.status === 401 || res.status === 403) return { kind: 'auth' };
    if (!res.ok) return { kind: 'error' };
    const j = await res.json();
    const matches = (j.results || []).slice(0, 3).map(x => {
      const sp = x.species || {};
      const photos = (x.images || []).map(i => i?.url?.m || i?.url?.s).filter(url => typeof url === 'string' && url.startsWith('https://')).slice(0, 4);
      const sci = sp.scientificNameWithoutAuthor || sp.scientificName || '';
      const common = (sp.commonNames || [])[0] || '';
      const genus = (sp.genus && (sp.genus.scientificNameWithoutAuthor || sp.genus.scientificName)) || '';
      const family = (sp.family && (sp.family.scientificNameWithoutAuthor || sp.family.scientificName)) || '';
      const care = careMatch(sci, sp.commonNames || [], genus, family);
      return { sci, common, score: Math.max(0, Math.min(1, Number(x.score) || 0)), photos, lib: care.how === 'species' ? care.sp : null, care };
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
  if (scan.busy && E.sheet.querySelector('.scan-loading')) invalidateScan();
  E.stage.inert = E.actions.inert = E.review.inert = E.header.inert = false;
  sheetOutside(false);
  E.sheet.classList.remove('open'); E.sheet.style.transform = ''; E.sheet.setAttribute('aria-hidden', 'true');
  E.backdrop.classList.remove('open'); document.body.classList.remove('sheet-open');
  E.again.hidden = !(keep && scan.lastSheet);   // results stay one tap away after swiping them down
  const back = !E.again.hidden ? E.again : E.review.querySelector('.primary') || (!E.shutter.disabled ? E.shutter : E.startBtn); // focus never drops to <body>
  if (back && E.sheet.contains(document.activeElement)) back.focus({ preventScroll: true });
  else if (back && document.activeElement === document.body) back.focus({ preventScroll: true });
}
/* While the results sheet is open, nothing behind it takes focus (the skip link and tab bar too), and Escape closes it
 * wherever focus is (1.15.14). */
function sheetOutside(on) { for (const el of document.querySelectorAll('.skip-link, .tabbar')) el.inert = on; }
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
  if (scan.els?.sheet?.classList.contains('open')) { e.preventDefault(); closeSheet(true); }
});
function reopenSheet() { if (scan.lastSheet) showSheet(scan.lastSheet); }
// Swipe the sheet down to close it (only when its content is scrolled to the top).
function sheetDrag(sheet) {
  let y0 = null, dy = 0, t0 = 0;
  let x0 = 0, locked = false;
  sheet.addEventListener('touchstart', e => {
    // Sideways swipes on the photo strips are theirs (1.15.14: any downward drift used to move the sheet instead).
    if (sheet.scrollTop > 0 || e.touches.length > 1) { y0 = null; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; locked = false; t0 = performance.now();
  }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (!locked) { // decide the direction once, after a little movement
      const dx = e.touches[0].clientX - x0;
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy)) { y0 = null; return; }
      locked = true;
    }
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
// Only explicit saves persist images. Keep a small local list outside plant backups.
async function saveScan(button) {
  button.disabled = true;
  const entry = {
    date: new Date().toLocaleDateString(),
    name: scan.lastSheet?.matches?.[scan.selected || 0]?.common || 'Plant scan',
    previewIndex: scan.previewIndex, photos: []
  };
  try {
    // WebKit may abort IndexedDB transactions containing Blobs.
    entry.photos = await Promise.all(scan.photos.map(async ({ blob, c }) => ({ bytes: await blob.arrayBuffer(), c })));
    const history = await DB.getMeta('scanHistory') || [];
    await DB.setMeta('scanHistory', [entry, ...history].slice(0, 8));
    button.textContent = 'Saved on this device';
  } catch { button.disabled = false; toast('Could not save this scan. Check device storage.'); }
}
async function openScanHistory() {
  const E = scan.els;
  const token = scan.revision;
  pauseCamera();
  let history;
  try { history = await DB.getMeta('scanHistory') || []; }
  catch { toast('Could not open scan history.'); return; }
  if (E !== scan.els || token !== scan.revision || E.closeHistory) return;
  pauseCamera();
  const dialog = h('dialog', { class: 'collection-sheet scan-history', 'aria-label': 'Scan history' });
  const urls = [];
  const close = () => { E.closeHistory = null; dialog.close(); dialog.remove(); urls.forEach(url => URL.revokeObjectURL(url)); };
  E.closeHistory = close;
  dialog.oncancel = close;
  dialog.append(h('h2', { text: 'Scan history' }),
    h('p', { class: 'muted small', text: 'The last eight scans you save stay on this device. Reopen a photo to review or identify it again.' }));
  for (const entry of history) {
    const decode = ({ bytes, c }) => ({ blob: new Blob([bytes], { type: 'image/jpeg' }), c });
    const url = URL.createObjectURL(decode(entry.photos[entry.previewIndex]).blob);
    urls.push(url);
    dialog.append(h('button', { type: 'button', class: 'btn secondary wide', onclick: () => {
      close();
      releaseShots();
      scan.photos = entry.photos.map(decode);
      reviewPhotos(entry.previewIndex);
    } }, h('img', { src: url, alt: '', class: 'thumb sm' }), entry.name + ' · ' + entry.date));
  }
  if (history.length) dialog.append(scanButton('Clear history', async () => {
    if (await ask({ title: 'Clear scan history?', body: 'This removes saved scans from this device. Your plants stay unchanged.', confirmLabel: 'Clear history', danger: true })) {
      try { await DB.setMeta('scanHistory', []); close(); }
      catch { toast('Could not clear history. Try again.'); }
    }
  }, 'danger-outline'));
  dialog.append(scanButton('Done', close, 'ghost'));
  document.body.append(dialog);
  dialog.showModal();
}
async function checkScan() {
  const token = scan.revision, photo = scan.shot, c = scan.color;
  if (!photo) return;
  const preview = await blobToDataURL(photo);
  if (token !== scan.revision) return;
  if (state.doctor?.symptoms?.length && !state.doctor.result) {
    const replace = await ask({ title: 'Start a new check-up?', body: 'This replaces the check-up in progress.', confirmLabel: 'Start new' });
    if (!replace || token !== scan.revision) return;
  }
  startCheckup(null);
  state.doctor.leaf = { photo, preview, c };
  go('#/doctor/see');
}
function matchResults(matches) {
  const near = matches.length > 1 && matches[0].score - matches[1].score < .12;
  const weak = matches[0].score < .3;
  const heading = weak ? 'No clear match' : near ? 'Two close matches' : matches[0].score >= .65 ? 'Likely match' : 'Possible match';
  const section = h('div', { class: 'matches' }, h('h2', { id: 'scan-res-h', text: heading }));
  if (near || weak) {
    const used = new Set(scan.photos.map(x => x.organ || 'auto'));
    const next = !used.has('flower') ? 'A flower, if it has one, tells close matches apart best.'
      : !used.has('leaf') ? 'Try one leaf on its own against a plain background.'
      : 'Try the whole plant from a step back, or the underside of a leaf.';
    section.append(h('p', { class: 'muted small', text: 'Compare the photos below before choosing. What to photograph next: ' + next }),
      scan.photos.length < 5 ? scanButton('Add another angle', () => { closeSheet(); collectMore(); }, 'secondary') : '');
  }
  const featured = h('div', { class: 'featured-match' });
  const alternatives = h('details', { class: 'other-matches', open: near || weak },
    h('summary', null, 'Compare matches (' + matches.length + ')'));
  const cardFor = (m, i, selected) => {
    const strength = m.score >= .65 ? 'Strong' : m.score >= .3 ? 'Possible' : 'Weak';
    const card = h(selected ? 'div' : 'button', selected ? { class: 'match', tabindex: '-1' } :
      { type: 'button', class: 'match', onclick: () => choose(i) },
      m.photos.length ? h('img', { class: 'match-img', src: m.photos[0], alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : icon('plants'),
      h('span', { class: 'match-text' },
        h('span', { class: 'match-name', text: m.common || m.sci }),
        h('i', { class: 'match-sci', text: m.sci }),
        h('span', { class: 'conf', text: strength + ' · ' + Math.round(m.score * 100) + '% match score' }),
        h('span', { class: 'tag ' + (m.lib ? 'tag-lib' : 'tag-kind'), text: m.lib ? 'In your care guide' : m.care.sp.groupLabel + ' care' })));
    return card;
  };
  const gallery = h('div', { class: 'scan-gallery', tabindex: '0', role: 'group', 'aria-label': 'Your photo and reference photos' });
  function choose(index) {
    scan.selected = index;
    const m = matches[index], sp = m.care.sp;
    const photos = m.photos.length ? [...m.photos, scan.shotURL] : [scan.shotURL];
    gallery.replaceChildren(...photos.map(url => h('figure', null,
      h('img', { src: url, alt: url === scan.shotURL ? 'Your plant' : m.sci, loading: 'lazy', referrerpolicy: 'no-referrer',
        onerror: e => { e.currentTarget.closest('figure').hidden = true; } }),
      h('figcaption', { text: url === scan.shotURL ? 'Your photo' : 'Pl@ntNet reference' }))));
    gallery.scrollLeft = 0;
    const card = cardFor(m, index, true);
    section.querySelector('h2').textContent = index === 0 ? heading : 'Alternative match';
    featured.replaceChildren(card,
      h('p', { class: 'muted small', text: (m.lib ? 'Care guide' : 'General care') + ' · ' + LIGHT_LABEL[sp.light] + ' · Water about every ' + sp.waterEveryDays + ' days' }),
      scanButton('Yes, that’s my plant', () => scan.reid ? reidentify(byId(scan.reid), m) : addFromScan(m), 'primary'));
    alternatives.replaceChildren(alternatives.firstChild, ...matches.flatMap((item, i) => i === index ? [] : [cardFor(item, i, false)]));
    if (section.isConnected) {
      alternatives.open = false;
      scan.els.sheet.scrollTop = 0;
      card.focus({ preventScroll: true });
      revealContent(featured);
    }
  }
  section.append(gallery, featured);
  if (matches.length > 1) section.append(alternatives);
  choose(scan.selected || 0);
  return section;
}
function showSheet({ loading, matches, note }) {
  const E = scan.els; if (!E) return;
  const c = scan.color;
  if (matches && matches !== scan.lastSheet?.matches) scan.selected = 0;
  if (!loading) scan.lastSheet = { matches, note };
  E.again.hidden = true;
  const kids = [h('div', { class: 'sheet-top' }, h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
    h('button', { type: 'button', class: 'icon-btn sheet-close', 'aria-label': loading ? 'Cancel identification' : 'Close matches', onclick: () => closeSheet(true) }, icon('close')))];
  if (loading) kids.push(h('p', { class: 'scan-loading', role: 'status', text: loading > 1 ? `Sending ${loading} photos to Pl@ntNet…` : 'Identifying…' }));
  if (matches) kids.push(matchResults(matches));
  if (note) kids.push(h('p', { class: 'scan-note', role: 'status', text: note }));
  if (!loading && c && c.plant >= MIN_PLANT) kids.push(h('p', { class: 'muted small', text: `Leaf color estimate: ${colorSummary(c)}. ${colorWords(c)}.` }));
  if (!loading) {
    if (c && c.plant >= .25 && (c.yellow >= .15 || c.brown >= .12 || c.pale >= .2)) {
      kids.push(h('p', { class: 'scan-note', text: 'Some leaf colors stand out. Lighting or natural patterns can affect this. Check the photo in Plant Doctor if you’re concerned.' }));
    }
    kids.push(h('div', { class: 'btn-col' },
      note ? scanButton('Try again with these photos', identifyFlow, 'primary') : null,
      scanButton('Check plant health', checkScan),
      scan.reid ? scanButton('Keep it as it is', () => returnTo('#/plant/' + encodeURIComponent(scan.reid)))
        : scanButton(matches ? 'None of these · Add manually' : 'Add as a new plant', () => addFromScan(null)),
      scanButton('Save scan to history', e => saveScan(e.currentTarget), 'ghost'),
      scanButton('Review photos', () => closeSheet(false), 'ghost'),
      scanButton('Retake', retake, 'ghost'),
      scanButton('Scan another plant', resetScanner, 'ghost')));
  }
  if (matches || (note && plantnetReady())) kids.push(h('p', { class: 'credit', text: 'Plant ID by Pl@ntNet' }));
  E.sheet.replaceChildren(...kids);
  E.stage.inert = E.actions.inert = E.review.inert = E.header.inert = true;
  sheetOutside(true);
  E.sheet.setAttribute('aria-hidden', 'false'); E.sheet.scrollTop = 0;
  document.body.classList.add('sheet-open');
  const f = E.sheet.querySelector('.match') || E.sheet.querySelector('.btn-col .btn') || E.sheet.querySelector('.sheet-close');
  // focus only once the sheet is visible: focusing inside a hidden (not yet .open) sheet is silently ignored
  requestAnimationFrame(() => { if (scan.els !== E || E.sheet.getAttribute('aria-hidden') === 'true') return; E.sheet.classList.add('open'); E.backdrop.classList.add('open'); if (f && f.isConnected) f.focus({ preventScroll: true }); });
}
async function addFromScan(m) {
  const token = scan.revision;
  const t = todayKey(), sp = m && m.care ? m.care.sp : null;
  let photo = null;
  try { if (scan.shot) photo = await processPhoto(scan.shot); } catch (e) { /* add without photo */ }
  if (token !== scan.revision) return;
  const d = state.draft && state.draft.for === 'new' ? state.draft
    : { for: 'new', name: '', speciesKey: null, room: '', light: 'medium', waterEveryDays: 7, feedEveryDays: 30, potSize: '', acquiredDate: t, notes: '', photo: null, thumb: null, photoId: null, thumbId: null, lastWatered: '', waterChoice: 'unknown', speciesChosen: false };
  const previous = d.fromScan;
  if (previous && d.name === (previous.suggestedName || previous.name)) d.name = '';
  if (!sp) {
    const old = CARE_BY_KEY[d.speciesKey];
    if (previous && old) {
      if (Number(d.waterEveryDays) === old.waterEveryDays) d.waterEveryDays = 7;
      if (Number(d.feedEveryDays) === old.feedEveryDays) d.feedEveryDays = 30;
      if (d.light === old.light) d.light = 'medium';
    }
    d.speciesKey = d.sci = null;
    d.speciesChosen = true;
  }
  let suggestedName;
  if (sp) {
    const before = CARE_BY_KEY[d.speciesKey]; // "Scan again" keeps a light she picked on the scan card (1.15.14)
    const light = previous && before && d.light !== before.light ? d.light : sp.light;
    Object.assign(d, { speciesKey: sp.key, speciesChosen: true, waterEveryDays: sp.waterEveryDays, feedEveryDays: sp.feedEveryDays, light, sci: m.sci });
    const nm = m.common && m.common.length <= 40 ? m.common : sp.generic ? m.sci : sp.name.replace(/ \(.*\)$/, '');
    suggestedName = freshPlantName(nm.slice(0, 40).replace(/^./, x => x.toUpperCase())); // 1.25.1: "Pothos 2" when she has a Pothos
    if (!d.name.trim()) d.name = suggestedName;
  }
  d.fromScan = m ? { suggestedName, name: m.common || m.sci, sci: m.sci, score: m.score, how: m.care ? m.care.how : 'general' } : null;
  d.planApplied = false; // Add plant fits this species' guide care to her pot, size and light once
  if (photo) { if (d.newPhoto) URL.revokeObjectURL(d.newPhoto.url); d.newPhoto = { ...photo, url: URL.createObjectURL(photo.thumb) }; }
  state.draft = d;
  d.stage = 1;
  try { await persistDraftPhoto(d); } catch { persistPlantDraft(d); }
  if (token === scan.revision) go('#/add');
}

/* ---------- View ---------- */
function leaveScan() {
  scan.els?.closeHistory?.();
  invalidateScan();
  stopCamera();
  releaseShots();
  document.body.classList.remove('sheet-open');
  sheetOutside(false);
  clearTrace();
  Object.assign(scan, { lastSheet: null, els: null, video: null, phase: 'idle', shot: null, shotURL: null, ema: null, prevGray: null, mask: null, box: null });
  if (scan.ro) { scan.ro.disconnect(); scan.ro = null; }
}
function viewScan(r) {
  const p = r.id ? byId(r.id) : null;
  if (r.id && !p) return notFound();
  scan.mode = p ? 'health' : 'identify'; scan.plantId = p ? p.id : null; scan.phase = 'idle';
  const reid = !p && state.reidentify ? byId(state.reidentify) : null; // 1.18: Identify again, for a plant she has
  scan.reid = reid ? reid.id : null;
  const back = p ? `#/plant/${encodeURIComponent(p.id)}` : reid ? `#/plant/${encodeURIComponent(reid.id)}` : state.scanFrom === 'add' ? '#/add' : '#/plants';
  state.leave = leaveScan;
  scan.auto = true;

  const video = h('video', { class: 'scan-video', playsinline: true, muted: true, autoplay: true, 'aria-hidden': 'true' });
  video.muted = true; video.setAttribute('webkit-playsinline', '');
  const E = scan.els = {
    review: h('div', { class: 'scan-review', hidden: true }),
    // One fixed name for VoiceOver, "Auto capture, on/off" (1.15.14); the visible word still says Auto or Manual.
    auto: h('button', { type: 'button', class: 'scan-glass scan-auto', 'aria-label': 'Auto capture', 'aria-pressed': 'true', onclick: () => {
      scan.auto = !scan.auto;
      scan.steadyMs = 0;
      E.auto.textContent = scan.auto ? 'Auto on' : 'Auto off';
      E.auto.setAttribute('aria-pressed', String(scan.auto));
    } }, 'Auto on'),
    torch: h('button', { type: 'button', class: 'scan-glass torch', hidden: true, 'aria-pressed': 'false', 'aria-label': 'Flashlight', onclick: toggleTorch },
      trustedSVG('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2 4 14h7l-1 8 10-12h-7z"/></svg>', 'ico')),
    stage: h('div', { class: 'scan-stage' }),
    brackets: h('canvas', { class: 'scan-brackets', 'aria-hidden': 'true' }),
    trace: h('canvas', { class: 'scan-trace', 'aria-hidden': 'true' }),
    sweep: h('div', { class: 'scan-sweep', 'aria-hidden': 'true' }, h('div', { class: 'scan-line' })),
    flash: h('div', { class: 'scan-flash', 'aria-hidden': 'true' }),
    shotImg: h('img', { class: 'scan-shot', alt: 'The photo you took', decoding: 'async' }),
    start: h('div', { class: 'scan-start' }),
    startBtn: h('button', { type: 'button', class: 'btn primary', onclick: startCamera }, icon('camera'), 'Start camera'),
    startMsg: h('p', { class: 'scan-msg', role: 'status' }),
    meter: trustedSVG(meterMarkup(), 'meter-ring'),
    words: h('p', { class: 'meter-words', 'aria-live': 'polite', text: 'Point at the leaves' }),
    detail: h('p', { class: 'meter-detail', text: 'Fill the brackets with leaves' }),
    status: h('p', { class: 'scan-status', role: 'status', text: 'Frame one plant in good light' }),
    shutter: h('button', { type: 'button', class: 'shutter', 'aria-label': 'Take photo', disabled: true, onclick: () => capture('manual') }),
    sheet: h('section', { class: 'scan-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Plant ID results', 'aria-hidden': 'true', tabindex: '-1',
      onkeydown: e => { if (e.key === 'Escape') { e.preventDefault(); closeSheet(true); } } }),
    backdrop: h('div', { class: 'scan-backdrop', 'aria-hidden': 'true', onclick: () => closeSheet(true) }),
    again: h('button', { type: 'button', class: 'btn primary wide', hidden: true, onclick: reopenSheet }, 'Show matches again')
  };
  sheetDrag(E.sheet);
  scan.video = video;
  E.start.append(E.startBtn, E.startMsg);
  E.stage.append(video, E.shotImg, E.trace, E.brackets, E.sweep, E.flash, E.start);
  const fileI = h('input', { type: 'file', accept: 'image/*', multiple: !p, id: 'scan-file', class: 'sr-only',
    onchange: () => { const files = Array.from(fileI.files); fileI.value = ''; fromFiles(files); } });
  E.actions = h('div', { class: 'scan-actions' },
    h('div', { class: 'scan-side' }, fileI, h('label', { for: 'scan-file', class: 'link-btn scan-glass' }, icon('image'), 'Choose photo')),
    E.shutter, h('div', { class: 'scan-side right' }, E.torch, E.auto));
  const wrap = h('div', { class: 'view scan' },
    E.stage,
    E.header = h('header', { class: 'scan-head' },
      h('a', { class: 'icon-btn on-dark', href: back, 'aria-label': 'Close scanner' }, icon('close')),
      h('h1', { text: p ? 'Color check · ' + p.name : reid ? 'Identify again · ' + reid.name : 'Scan a plant' }),
      p ? null : h('button', { type: 'button', class: 'scan-glass', onclick: openScanHistory }, 'History')),
    h('div', { class: 'scan-panel' },
      p ? h('div', { class: 'meter' }, E.meter, h('div', { class: 'meter-text' }, E.words, E.detail)) : null,
      E.status, E.again, E.actions, E.review,
      p ? h('small', { text: 'Color estimate only. Lighting and natural markings affect results.' }) : null),
    E.backdrop, E.sheet);
  requestAnimationFrame(() => {
    if (scan.els !== E) return;
    drawBrackets();
    if ('ResizeObserver' in window) { scan.ro = new ResizeObserver(drawBrackets); scan.ro.observe(E.stage); }
  });
  return wrap;
}
