// Regression tests for the bugs found in the 1.7.3 audit (AUDIT.md IDs in the titles).
// Each asserts the CORRECT behaviour; all of them failed on 1.7.2.
const { test, expect, boot, seed, setTime, addName, addCare, addSave, lastWatered } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

// Make IndexedDB writes fail like a full phone does (the transaction aborts, nothing is written).
async function quota(page) {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    window.__fail = null; // (value) => boolean
    IDBObjectStore.prototype.put = function (v, k) {
      if (window.__fail && window.__fail(v)) { try { this.transaction.abort(); } catch (e) {} throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); }
      return k === undefined ? put.call(this, v) : put.call(this, v, k);
    };
  });
}
const backupFile = obj => ({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) });
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function importBackup(page, obj) {
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.waitForSelector('#s-import', { state: 'attached' });
  await page.setInputFiles('#s-import', backupFile(obj));
}

test('A01 import that fails half way keeps the old plants and says so', async ({ page, errors }) => {
  await quota(page);
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Old one', acquiredDate: '2027-06-01' }, { name: 'Old two', acquiredDate: '2027-06-01' }]);
  await page.evaluate(() => { window.__fail = v => v && v.name === 'Boom'; });
  await importBackup(page, { app: 'windowsill', version: '1.7.2', plants: [{ name: 'New A' }, { name: 'Boom' }, { name: 'New C' }, { name: 'New D' }, { name: 'New E' }] });
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText(/couldn.t|could not/i);
  await page.evaluate(() => { window.__fail = null; });
  await page.reload(); await page.waitForSelector('main .view');
  expect(await page.evaluate(() => state.plants.map(p => p.name).sort())).toEqual(['Old one', 'Old two']);
});

test('A02 a failed save (phone full) is reported and not shown as done', async ({ page, errors }) => {
  await quota(page);
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Thirsty', waterEveryDays: 3, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-01' }] }]);
  await page.evaluate(() => { window.__fail = v => v && v.name === 'Thirsty'; });
  await page.click('.row .btn.water');
  await expect(page.locator('#toast')).toContainText(/couldn.t save|could not save/i);
  expect(await page.evaluate(id => byId(id).log.length, id)).toBe(1);       // not watered in memory either
  await expect(page.locator('.row-name')).toHaveText(['Thirsty']);          // still in Needs water
  // Add plant while full: the plant is not added, the form stays open with the draft
  await page.evaluate(() => { window.__fail = v => v && v.name === 'Fresh'; location.hash = '#/add'; });
  await addName(page, 'Fresh');
  await addSave(page);
  await expect(page.locator('#toast')).toContainText(/couldn.t save|could not save/i);
  expect(await page.evaluate(() => state.plants.length)).toBe(1);
  await expect(page.locator('#f-name')).toHaveValue('Fresh');
});

test('A03 prototype keys in a backup (speciesKey "constructor" etc.) cannot break the app', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await importBackup(page, { app: 'windowsill', plants: [{ name: 'Proto', speciesKey: 'constructor', potColor: 'toString', light: 'medium', log: [{ type: 'toString', date: '2027-06-01' }, { type: '__proto__', date: '2027-06-01' }, { type: 'water', date: '2027-06-02' }] }] });
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Imported 1 plant');
  const p = await page.evaluate(() => { const p = state.plants[0]; return { k: p.speciesKey, c: p.potColor, log: p.log.map(e => e.type) }; });
  expect(p).toEqual({ k: null, c: 'terracotta', log: ['water'] });
  await page.evaluate(() => { location.hash = '#/today'; }); await page.reload(); await page.waitForSelector('.sill');
  await expect(page.locator('.shelf-name')).toHaveText(['Proto']);
  for (const h of ['#/constructor', '#/toString', '#/plant/%E0%A4%A', '#/__proto__']) {
    await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(80);
    expect(await page.locator('main h1').count(), h).toBeGreaterThan(0);
  }
});

test('A04 double-tapping Save adds one plant, double-tapping Water logs once', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/add' });
  await addName(page, 'Twice'); await addCare(page);
  await page.evaluate(() => { const b = [...document.querySelectorAll('.add-stage button[type="submit"]')].find(b => b.offsetParent); b.click(); b.click(); });
  await page.waitForSelector('.detail-head');
  expect(await page.evaluate(() => state.plants.length)).toBe(1);
  const [id] = await seed(page, [{ name: 'Tap tap', waterEveryDays: 2, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-01' }] }]);
  await page.evaluate(() => { location.hash = '#/today'; });
  await page.waitForSelector('.row .btn.water');
  await page.evaluate(() => { const b = [...document.querySelectorAll('.row .btn.water')].find(b => b.getAttribute('aria-label') === 'Water Tap tap'); b.click(); b.click(); });
  await page.waitForTimeout(300);
  expect(await page.evaluate(id => byId(id).log.length, id)).toBe(2);
  // Water all + Try examples twice
  await page.evaluate(async () => { state.plants = []; await DB.clearPlants(); render(false); });
  await page.evaluate(() => { const b = [...document.querySelectorAll('button, a')].find(x => /example plants/i.test(x.textContent)); b.click(); b.click(); });
  await page.waitForSelector('.sill');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => state.plants.length)).toBe(4);
});

test('A05 due date does not jump when winter pace ends (Mar 1) or starts (Nov 1)', async ({ page, errors }) => {
  await boot(page, { time: '2027-02-28T09:00' });
  const r = await page.evaluate(() => { state.settings.winterMode = 'auto'; state.settings.hemisphere = 'north'; return true; });
  const [a, b] = await seed(page, [
    { name: 'Winter-watered', waterEveryDays: 10, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-02-16' }] },
    { name: 'Autumn-watered', waterEveryDays: 10, acquiredDate: '2026-01-01', log: [{ type: 'water', date: '2026-10-25' }] }]);
  const due = () => page.evaluate(([a, b]) => [dueDate(byId(a)), dueDate(byId(b))], [a, b]);
  const d1 = await due();
  await setTime(page, '2027-03-01T09:00');
  const d2 = await due();
  expect(d2[0]).toBe(d1[0]);                          // watered on winter pace: still due Mar 1, not "3 days late"
  await setTime(page, '2026-11-01T09:00');
  const d3 = await page.evaluate(b => dueDate(byId(b)), b);
  expect(d3).toBe('2026-11-04');                      // watered Oct 25 on normal pace: due Nov 4, not pushed to Nov 7
});

test('A06 two open copies of the app do not overwrite each other', async ({ page, context, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Shared', waterEveryDays: 2, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-01' }] }]);
  const b = await context.newPage();
  await b.addInitScript(() => sessionStorage.setItem('ws-reloaded', String(Date.now())));
  await b.goto('./'); await b.waitForSelector('.sill');
  await page.evaluate(id => logAction(byId(id), 'water'), id);          // copy A waters
  await page.waitForTimeout(300);
  await b.evaluate(id => logAction(byId(id), 'note', 'New leaf!'), id); // copy B, opened before, adds a note
  await page.waitForTimeout(300);
  const types = await page.evaluate(async id => (await DB.allPlants()).find(p => p.id === id).log.map(e => e.type).sort(), id);
  expect(types).toEqual(['note', 'water', 'water']);
});

test('A08 blocked site storage (localStorage throws) still shows the app', async ({ page, errors }) => {
  await page.addInitScript(() => {
    const thrower = { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } };
    Object.defineProperty(window, 'localStorage', thrower); Object.defineProperty(window, 'sessionStorage', thrower);
  });
  await page.goto('./');
  await page.waitForSelector('#intro', { state: 'detached', timeout: 10_000 });
  await expect(page.locator('main h1')).toContainText('Bri');
  await page.click('text=Try with example plants');
  await expect(page.locator('.sill')).toBeVisible();
});
test.describe('Android', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
test('A08 blocked site storage (localStorage throws) still shows the app on Android', async ({ page, errors }) => {
  await page.addInitScript(() => {
    const thrower = { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } };
    Object.defineProperty(window, 'localStorage', thrower); Object.defineProperty(window, 'sessionStorage', thrower);
  });
  await page.goto('./');
  await page.waitForSelector('#intro', { state: 'detached', timeout: 10_000 });
  await expect(page.locator('main h1')).toContainText('Bri');
  await page.click('text=Try with example plants');
  await expect(page.locator('.sill')).toBeVisible();
});
});

test('A09 Feb 29 plant on Feb 28 of a common year: anniversary says 1 year, not 0', async ({ page, errors }) => {
  await boot(page, { time: '2025-02-28T09:00' });
  const r = await page.evaluate(() => { const p = normalizePlant({ name: 'Leap', acquiredDate: '2024-02-29' }); state.plants.push(p); return { line: dailyLine(), years: yearsTogether(p) }; });
  expect(r).toEqual({ line: 'Leap has been with you for 1 year today.', years: 1 });
});

test('A10 logging an OLDER watering keeps the "Still damp" snooze', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Damp', waterEveryDays: 3, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-07' }], snoozeUntil: '2027-06-12' }]);
  await page.evaluate(id => logAction(byId(id), 'water', null, '2027-05-30'), id);
  expect(await page.evaluate(id => ({ s: byId(id).snoozeUntil, d: daysUntil(byId(id)) }), id)).toEqual({ s: '2027-06-12', d: 2 });
  await page.evaluate(id => logAction(byId(id), 'water', null, '2027-06-09'), id); // a newer watering does clear it
  expect(await page.evaluate(id => byId(id).snoozeUntil, id)).toBe(null);
});

test('A11 backup validation: wrong app rejected, duplicate ids kept apart, future dates dropped', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Keep me', acquiredDate: '2027-06-01' }]);
  await importBackup(page, { app: 'something-else', plants: [{ name: 'Intruder' }] });
  await expect(page.locator('#toast')).toContainText('does not look like a Windowsill backup');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await importBackup(page, { app: 'windowsill', plants: [
    { id: 'same', name: 'Twin A', acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2099-01-01' }, { type: 'water', date: '2027-06-01' }] },
    { id: 'same', name: 'Twin B', acquiredDate: '2099-05-05' }] });
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Imported 2 plants');
  await page.reload(); await page.waitForSelector('main .view');
  const r = await page.evaluate(() => state.plants.map(p => ({ n: p.name, log: p.log.map(e => e.date), acq: p.acquiredDate })).sort((a, b) => a.n.localeCompare(b.n)));
  expect(r).toEqual([{ n: 'Twin A', log: ['2027-06-01'], acq: '2027-01-01' }, { n: 'Twin B', log: [], acq: '2027-06-10' }]);
});

test('A13 a growth photo that fails to save leaves no broken entry', async ({ page, errors }) => {
  await quota(page);
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Grower', acquiredDate: '2027-06-01' }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; window.__fail = v => v && v.kind === 'growth'; }, id);
  await page.waitForSelector('#growth-input', { state: 'attached' });
  await page.setInputFiles('#growth-input', { name: 'leaf.png', mimeType: 'image/png', buffer: Buffer.from(PNG.split(',')[1], 'base64') });
  await expect(page.locator('#toast')).toContainText(/couldn.t|could not/i);
  expect(await page.evaluate(id => byId(id).growth.length, id)).toBe(0);
});

test('A19 calendar lines: no broken emoji, none over 75 bytes, no line injection', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await page.evaluate(() => { state.settings.calendarMode = 'plant'; });
  await seed(page, [{ name: '🌿🌿🌿 Very long fern name — über café 植物 🌿🌿🌿🌿🌿🌿🌿🌿🌿🌿🌿', acquiredDate: '2027-06-01' }, { name: 'Evil\rBEGIN:VEVENT', acquiredDate: '2027-06-01' }]);
  const ics = await page.evaluate(async () => { let out = null; window.saveFile = async (n, t, text) => { out = text; return 'downloaded'; }; await exportICS(); return out; });
  const lines = ics.split('\r\n').filter(Boolean), enc = new TextEncoder();
  expect(lines.filter(l => enc.encode(l).length > 75)).toEqual([]);
  expect(lines.filter(l => /[\uD800-\uDBFF]$|^ ?[\uDC00-\uDFFF]/.test(l))).toEqual([]);
  expect(lines.filter(l => l === 'BEGIN:VEVENT').length).toBe(2);
  expect(ics.replace(/\r\n/g, '')).not.toMatch(/\r/);
});

test('A20 Add form left open past midnight still accepts the new today', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T23:58', hash: '#/add' });
  await addName(page, 'Midnight');
  await setTime(page, '2027-06-11T00:03');
  await addCare(page); await lastWatered(page, 'date'); await page.fill('#f-last', '2027-06-11');
  await addSave(page);
  await page.waitForSelector('.detail-head');
  expect(await page.evaluate(() => lastOf(state.plants[0], 'water'))).toBe('2027-06-11');
});

test('A21 Reset clears every setting and record, incl. backup dates and plant ID permission', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/settings' });
  await page.evaluate(async () => { for (const [k, v] of [['lastBackup', '2027-06-01'], ['plantnetConsent', true], ['backupNudgeUntil', '2027-06-20']]) { state.meta[k] = v; await DB.setMeta(k, v); } render(false); });
  await page.evaluate(() => { resetAll(); });
  await page.fill('#dlg-input', 'ERASE');
  await page.click('dialog[open] .btn.danger');
  await page.waitForSelector('.view.today');
  const m = await page.evaluate(async () => ({ lb: await DB.getMeta('lastBackup'), pc: await DB.getMeta('plantnetConsent'), bn: await DB.getMeta('backupNudgeUntil'), s: state.meta.plantnetConsent }));
  expect(m).toEqual({ lb: null, pc: null, bn: null, s: null });
});

test('A23 removing the example plants also removes their photos', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/settings' });
  await page.evaluate(async () => { await loadExamples(); const p = state.plants[0]; const id = uid(); p.growth.push({ id, date: todayKey() });
    await DB.putPlantAndPhotos(p, [{ id, plantId: p.id, kind: 'growth', date: todayKey(), blob: new Blob(['x'], { type: 'image/jpeg' }) }]); location.hash = '#/settings'; render(false); });
  await page.click('text=/Remove 4 example plants/');
  await expect.poll(() => page.evaluate(() => DB.run('photos', 'readonly', s => s.count()))).toBe(0);
});

// iOS Home Screen cold launch sometimes lays the page out ~50px short of the screen (status-bar height), so the tab
// bar floated above a blank band (Bri's screenshot, 1.7.3). Simulated: the screen is 50px taller than the layout.
test('A25 iOS Home Screen app: bottom bars sit on the real bottom of the screen even when iOS lays out short', async ({ page, errors }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
    window.__short = 50; const real = Object.getOwnPropertyDescriptor(Screen.prototype, 'height').get;
    Object.defineProperty(Screen.prototype, 'height', { get() { return innerHeight + window.__short; } });
  });
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Fern', acquiredDate: '2027-06-01' }]);
  const bars = () => page.evaluate(() => ({ gap: getComputedStyle(document.documentElement).getPropertyValue('--ios-gap').trim(),
    tab: Math.round(document.querySelector('.tabbar').getBoundingClientRect().bottom - innerHeight) }));
  await expect.poll(bars).toEqual({ gap: '50px', tab: 50 });          // pushed down onto the screen's real bottom
  await page.evaluate(() => { location.hash = '#/plants'; });
  await expect(page.locator('.collection-add')).toBeInViewport();
  await expect(page.locator('.collection-add')).toHaveCSS('position', 'static');
  await page.evaluate(() => { window.__short = 0; dispatchEvent(new Event('resize')); });  // iOS fixes its layout
  await expect.poll(bars).toEqual({ gap: '0px', tab: 0 });
});

test('A25b no correction in Safari, on Android or when the layout is right', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => ({ gap: getComputedStyle(document.documentElement).getPropertyValue('--ios-gap').trim(), tab: Math.round(document.querySelector('.tabbar').getBoundingClientRect().bottom - innerHeight) })))
    .toEqual({ gap: '', tab: 0 });
});

// A fake back camera: a canvas stream of a dark-leaved plant in front of a bright window (the hardest case for the
// old check), moved like a hand holds a phone. shake = random drift per frame in canvas px (480px wide, the bracket
// square is about 300px of it, so 1 grid cell ≈ 9px); pan = a steady sideways swing.
async function fakeCamera(page, { shake = 0, pan = 0 } = {}) {
  await page.addInitScript(({ shake, pan }) => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5;
    navigator.mediaDevices.getUserMedia = async () => {
      const cv = document.createElement('canvas'); cv.width = 480; cv.height = 640;
      const ctx = cv.getContext('2d');
      let x = 0, y = 0, vx = 0, vy = 0, k = 0;
      const draw = () => {
        k++; vx = .8 * vx + rnd() * shake; vy = .8 * vy + rnd() * shake;
        x = Math.max(-25, Math.min(25, .9 * x + vx)); y = Math.max(-25, Math.min(25, .9 * y + vy));
        const ox = x + (pan ? 80 * Math.sin(k * pan / 10) : 0);
        ctx.fillStyle = '#f4f1e8'; ctx.fillRect(0, 0, 480, 640);                   // bright window
        ctx.fillStyle = '#b8643d'; ctx.fillRect(170 + ox, 420 + y, 140, 160);       // pot
        for (let i = 0; i < 9; i++) {                                               // dark leaves
          const a = -Math.PI / 2 + (i - 4) * .3;
          ctx.save(); ctx.translate(240 + ox + Math.cos(a) * 110, 330 + y + Math.sin(a) * 120); ctx.rotate(a);
          ctx.fillStyle = i % 2 ? '#1f5a2a' : '#2d7536'; ctx.beginPath(); ctx.ellipse(0, 0, 70, 30, 0, 0, 7); ctx.fill();
          ctx.strokeStyle = '#7fbf6a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(60, 0); ctx.stroke();
          ctx.restore();
        }
      };
      draw(); setInterval(draw, 33);
      return cv.captureStream(30);
    };
  }, { shake, pan });
}

test('A27 auto-capture works with a normal hand shake, not only on a tripod', async ({ page, errors }) => {
  await fakeCamera(page, { shake: 2.5 });
  await boot(page, { hash: '#/scan' });
  await page.click('.scan-start button');
  // Before 1.15.10 the scanner measured raw brightness change, so this dark-on-bright plant read as moving at every frame.
  await page.waitForFunction(() => scan.phase === 'captured', null, { timeout: 8000 });
  await expect(page.locator('.scan-review .primary')).toBeVisible();
});

test('A27b moving the phone still says Hold steady and never auto-captures', async ({ page, errors }) => {
  await fakeCamera(page, { shake: 2, pan: 1 });
  await boot(page, { hash: '#/scan' });
  await page.click('.scan-start button');
  await expect(page.locator('.scan-status')).toHaveText('Hold steady');
  await page.waitForTimeout(3000);
  expect(await page.evaluate(() => scan.phase)).toBe('live');
});

test('A27c motion is measured as camera shift, the same at any contrast; a wobble only slows the ring', async ({ page, errors }) => {
  await boot(page, { hash: '#/scan' });
  const r = await page.evaluate(() => {
    // Leaf-like texture on the 96px crop, shifted by dx px (3px = one motion cell), at a given contrast.
    const frame = (dx, contrast, light = 0) => {
      const d = new Uint8ClampedArray(96 * 96 * 4);
      for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
        const u = x - dx, t = Math.sin(u / 5) * Math.cos(y / 7) + Math.sin((u + y) / 11);
        const v = 128 + light + contrast * Math.tanh(2 * t), i = (y * 96 + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
      }
      return grayOf(d);
    };
    const raw = (a, b) => a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length;
    const out = {};
    for (const [name, c] of [['soft', 25], ['harsh', 110]]) {
      const a = frame(0, c), b = frame(1.5, c), far = frame(12, c);
      out[name] = { shift: frameMotion(a, b).shift, raw: raw(a, b), farShift: frameMotion(a, far).shift + frameMotion(a, far).residual / 14 };
    }
    out.exposure = frameMotion(frame(0, 60), frame(0, 60, 18));          // auto exposure brightens the picture
    let ms = 0; const ticks = [];
    for (let i = 0; i < 12; i++) { ms = steadyStep(ms, 140, i !== 4); ticks.push(ms); }  // one wobble at tick 5
    out.ticks = ticks; out.hysteresis = [motionStep({ shift: .9, residual: 2, moving: true }, { shift: .9, residual: 2 }).moving,
      motionStep({ shift: .9, residual: 2, moving: false }, { shift: .9, residual: 2 }).moving];
    return out;
  });
  expect(r.harsh.raw).toBeGreaterThan(6);                 // the old rule (raw change > 6) called this half-cell shake "moving"
  for (const c of [r.soft, r.harsh]) { expect(c.shift).toBeGreaterThan(.3); expect(c.shift).toBeLessThan(.7); expect(c.farShift).toBeGreaterThan(1.1); }
  expect(Math.abs(r.soft.shift - r.harsh.shift)).toBeLessThan(.15);
  expect(r.exposure.shift).toBeLessThan(.05); expect(r.exposure.residual).toBeLessThan(1);
  expect(r.ticks[3]).toBe(560); expect(r.ticks[4]).toBe(280); expect(r.ticks[11]).toBe(1000);   // slowed, not restarted
  expect(r.hysteresis).toEqual([true, false]);
});

test('A28 sideways phone: the camera fits the screen and the shutter, status and Close stay visible; no zoom', async ({ page, errors }) => {
  await fakeCamera(page, { shake: 2, pan: 1 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
    Object.defineProperty(Screen.prototype, 'height', { get: () => innerHeight });
    Object.defineProperty(Screen.prototype, 'width', { get: () => innerWidth });
  });
  await boot(page, { hash: '#/scan' });
  await page.click('.scan-start button');
  await expect(page.locator('.scan-status')).toHaveText('Hold steady');
  for (const [width, height] of [[844, 390], [667, 375], [390, 664]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    for (const sel of ['.shutter', '.scan-status', '.scan-head .icon-btn', '.scan-auto', 'label[for="scan-file"]']) {
      await expect(page.locator(sel), `${sel} at ${width}×${height}`).toBeInViewport({ ratio: 1 });
      expect(await page.locator(sel).evaluate(el => { const b = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); }), `${sel} uncovered`).toBe(true);
    }
    expect(await page.evaluate(() => document.querySelector('main').scrollHeight <= innerHeight + 1)).toBe(true);
    // The brackets (and the color check that matches them) stay clear of the controls.
    const g = await page.evaluate(() => ({ box: scan.box, stage: document.querySelector('.scan-stage').getBoundingClientRect().toJSON(), panel: document.querySelector('.scan-panel').getBoundingClientRect().toJSON() }));
    if (width > height) expect(g.stage.x + g.box.x0 + g.box.side).toBeLessThanOrEqual(g.panel.x);
  }
  // A double tap on the camera (to focus) must not zoom the page on iPhone.
  // (1.15.14: the stage and controls pan up and down only; the view allows pans + pinch but never double-tap zoom.)
  expect(await page.locator('.scan-stage').evaluate(el => getComputedStyle(el).touchAction)).toBe('pan-y');
  expect(await page.locator('.view.scan').evaluate(el => getComputedStyle(el).touchAction)).toBe('manipulation');
  expect(await page.locator('.scan-sheet').evaluate(el => getComputedStyle(el).touchAction)).toBe('pan-x pan-y');
});

test('A29 the scan animation traces the leaves it found; reduced motion keeps a still outline', async ({ page, errors }) => {
  await fakeCamera(page, { shake: 0 });
  await boot(page, { hash: '#/scan' });
  // Outline of a disc is one closed line around it.
  const disc = await page.evaluate(() => {
    const m = new Float32Array(MASK * MASK);
    for (let y = 0; y < MASK; y++) for (let x = 0; x < MASK; x++) m[y * MASK + x] = Math.hypot(x - 11.5, y - 11.5) < 6 ? 1 : 0;
    const lines = traceOutline(m), ln = lines[0], a = ln[0], b = ln[ln.length - 1];
    return { n: lines.length, closed: Math.hypot(a[0] - b[0], a[1] - b[1]) < .01, r: ln.map(p => Math.hypot(p[0] - 12, p[1] - 12)) };
  });
  expect(disc.n).toBe(1); expect(disc.closed).toBe(true);
  for (const r of disc.r) { expect(r).toBeGreaterThan(5); expect(r).toBeLessThan(7); }
  await page.click('.scan-auto');                      // manual: keep it live
  await page.click('.scan-start button');
  await expect(page.locator('.scan-stage')).toHaveClass(/has-plant/);
  await expect(page.locator('.scan-sweep')).toHaveCSS('opacity', '0');   // the old line hands over to the trace
  const lit = () => page.evaluate(() => { const c = scan.els.trace; if (!c.width || !c.height) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n; });
  expect(await lit()).toBeGreaterThan(2000);
  expect(await page.evaluate(() => scan.traceRaf > 0)).toBe(true);
  // Only leaves count: the terracotta pot (rows 21–23, columns 6–18 of the bracket grid here) is not traced.
  expect(await page.evaluate(() => { let mx = 0; for (let y = 21; y < 24; y++) for (let x = 6; x < 19; x++) mx = Math.max(mx, scan.mask[y * MASK + x]); return mx; })).toBeLessThan(.1);
  await page.click('.shutter');
  expect(await page.evaluate(() => scan.traceRaf)).toBe(0);
  expect(await lit()).toBe(0);
});

test('A29b reduced motion: a still outline, no animation loop', async ({ page, errors }) => {
  await fakeCamera(page, { shake: 0 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page, { hash: '#/scan' });
  await page.click('.scan-auto');
  await page.click('.scan-start button');
  await expect(page.locator('.scan-stage')).toHaveClass(/has-plant/);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scan.traceRaf)).toBe(0);
  expect(await page.evaluate(() => { const c = scan.els.trace, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n; })).toBeGreaterThan(2000);
});

/* ---------- 1.15.14 audit (findings in AUDIT.md, section "1.15.14") ---------- */

test('A30 two quick care taps on one plant both save (no false "changed in another window")', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Busy', waterEveryDays: 5, feedEveryDays: 30, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-08' }] }]);
  await page.evaluate(id => Promise.all([logAction(byId(id), 'feed'), logAction(byId(id), 'mist')]), id);
  await expect(page.locator('#toast')).not.toContainText(/another window/);
  const stored = await page.evaluate(async id => (await DB.getPlant(id)).log.map(x => x.type), id);
  expect(stored).toEqual(['water', 'feed', 'mist']);
  expect(await page.evaluate(id => byId(id).log.length, id)).toBe(3);
});

test('A31 a left-over edit draft never deletes a profile photo chosen since (and backup still works)', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const id = await page.evaluate(async () => {
    const blob = () => new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' });
    const p = normalizePlant({ name: 'Fern', acquiredDate: '2027-06-01', photoId: 'old-main', thumbId: 'old-thumb' });
    state.plants.push(p);
    await DB.putPlantAndPhotos(p, [{ id: 'old-main', plantId: p.id, kind: 'main', date: '2027-06-01', blob: blob() }, { id: 'old-thumb', plantId: p.id, kind: 'thumb', date: '2027-06-01', blob: blob() }]);
    return p.id;
  });
  await page.evaluate(id => { location.hash = '#/edit/' + id; }, id);
  await page.waitForSelector('#f-name');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);      // left without Cancel: the draft stays
  await page.waitForSelector('.detail-head');
  await page.evaluate(async id => {                                       // like "Use as profile photo"
    const blob = new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' }), p = byId(id);
    p.photoId = 'new-main'; p.thumbId = 'new-thumb';
    await DB.putPlantAndPhotos(p, [{ id: 'new-main', plantId: id, kind: 'main', date: '2027-06-10', blob }, { id: 'new-thumb', plantId: id, kind: 'thumb', date: '2027-06-10', blob }], ['old-main', 'old-thumb']);
  }, id);
  await page.evaluate(id => { location.hash = '#/edit/' + id; }, id);
  await page.fill('#f-name', 'Fern renamed');
  await page.click('.sheet-head button[type="submit"]');
  await expect(page.locator('#toast')).toContainText('Saved');
  const r = await page.evaluate(async id => ({ p: byId(id).photoId, main: !!(await DB.getPhoto('new-main')), thumb: !!(await DB.getPhoto('new-thumb')) }), id);
  expect(r).toEqual({ p: 'new-main', main: true, thumb: true });
});

test('A32 a left-over edit draft shows the plant as it is now and saves without a false conflict', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Pothos', waterEveryDays: 7, acquiredDate: '2027-06-01' }]);
  await page.evaluate(id => { location.hash = '#/edit/' + id; }, id);
  await page.waitForSelector('#f-name');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.waitForSelector('.detail-head');
  await page.evaluate(async id => { const p = byId(id); p.waterEveryDays = 11; await savePlant(p); }, id);   // e.g. "Update to 11 days"
  await page.evaluate(id => { state.focusField = 'f-water'; location.hash = '#/edit/' + id; }, id);
  await expect(page.locator('#f-water')).toHaveValue('11');
  await page.click('button[aria-label="Increase watering interval"]');
  await page.click('.sheet-head button[type="submit"]');
  await expect(page.locator('#toast')).toContainText('Saved');
  expect(await page.evaluate(async id => (await DB.getPlant(id)).waterEveryDays, id)).toBe(12);
});

test('A33 Plant Doctor "Change watering schedule" opens the Care step with the field focused; Back after Save leaves the form', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Ivy', waterEveryDays: 7, acquiredDate: '2027-06-01' }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.waitForSelector('.detail-head');
  await page.evaluate(id => { state.focusField = 'f-water'; location.hash = '#/edit/' + id; }, id);
  await expect(page.locator('#f-water')).toBeVisible();
  await expect(page.locator('#f-water')).toBeFocused();
  await page.click('.sheet-head button[type="submit"]');
  await expect(page).toHaveURL(new RegExp('#/plant/' + id + '$'));
  await page.goBack();
  await expect(page.locator('.sheet-head')).toHaveCount(0);           // not the finished Edit form again
});

test('A34 check-up: a cause none of her symptoms point to never wins; mushy stem is never "Too thirsty"', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const r = await page.evaluate(() => [
    diagnose({ symptoms: ['sticky'], answers: { under: 'nothing', soil: 'dry' } })[0].key,
    diagnose({ symptoms: ['bugs'], answers: { under: 'nothing', soil: 'dry' } })[0].key,
    diagnose({ symptoms: ['mushy', 'yellow', 'droop'], answers: { soil: 'dry', smell: 'earthy', feel: 'soft' } })[0].key]);
  expect(r[0]).not.toBe('underwater'); expect(r[1]).not.toBe('underwater'); expect(r[2]).not.toBe('underwater');
});

test('A35 per-plant calendar: watering on schedule does not ask to export again; a pet line for plants with no species', async ({ page, errors }) => {
  await boot(page, { time: '2026-06-10T09:00' });
  await page.evaluate(() => { state.settings.winterMode = 'off'; });
  const [id] = await seed(page, [{ name: 'Mystery', speciesKey: null, waterEveryDays: 4, acquiredDate: '2026-06-01', log: [{ type: 'water', date: '2026-06-06' }] }]);
  const before = await page.evaluate(() => icsSignature());
  await page.evaluate(id => logAction(byId(id), 'water'), id);
  expect(await page.evaluate(() => icsSignature())).toBe(before);
  expect(await page.evaluate(() => sitterSheet().rows.find(r => r.name === 'Mystery').pet)).toMatch(/pets/);
});

test('A36 a backup with a growth photo dated after today restores (that photo is skipped, like other future history)', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const version = await page.evaluate(() => APP_VERSION);
  await importBackup(page, { app: 'windowsill', version, exportedAt: '2027-06-11T08:00:00Z', counts: { plants: 1, photos: 2 },
    plants: [{ name: 'Ahead', acquiredDate: '2027-06-01', growth: [{ date: '2027-06-09', photo: PNG }, { date: '2027-06-11', photo: PNG }] }] });
  await expect(page.locator('dialog[open]')).toContainText('future history entries will be skipped');
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Imported 1 plant');
  expect(await page.evaluate(() => state.plants[0].growth.map(g => g.date))).toEqual(['2027-06-09']);
});

test('A37 scanner: focus moves to Identify after a capture, never to <body>; photo captions are at least 13px', async ({ page, errors }) => {
  await fakeCamera(page, { shake: 0 });
  await boot(page, { hash: '#/scan' });
  await page.click('.scan-auto');                      // manual
  await page.click('.scan-start button');
  await page.waitForFunction(() => scan.phase === 'live' && scan.video && scan.video.readyState >= 2);
  await page.focus('.shutter'); await page.keyboard.press('Enter');
  await expect(page.locator('.scan-review .primary')).toBeFocused();
  await page.getByRole('button', { name: 'Add photo' }).focus(); await page.keyboard.press('Enter');
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  expect(await page.evaluate(() => { const f = document.createElement('figure'); f.className = 'scan-gallery'; f.innerHTML = '<figcaption>x</figcaption>'; document.body.append(f); const px = parseFloat(getComputedStyle(f.firstChild).fontSize); f.remove(); return px; })).toBeGreaterThanOrEqual(13);
});

test('A38 results sheet: a sideways swipe on the reference photos scrolls them, even with some downward drift', async ({ page, context, errors }) => {
  await fakeCamera(page, { shake: 0 });
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: "const PLANTNET_KEY='test-key-1234567890';" }));
  await page.route('https://my-api.plantnet.org/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [
    { score: .8, species: { scientificNameWithoutAuthor: 'Epipremnum aureum', commonNames: ['Golden pothos'] }, images: ['a', 'b', 'c'].map(n => ({ url: { m: `https://bs.plantnet.org/${n}.png` } })) }] }) }));
  await page.route('https://bs.plantnet.org/**', r => r.fulfill({ contentType: 'image/png', body: Buffer.from(PNG.split(',')[1], 'base64') }));
  await boot(page, { hash: '#/scan' });
  await page.evaluate(() => { state.meta.plantnetConsent = true; });
  await page.click('.scan-start button');
  await page.waitForFunction(() => scan.phase === 'captured', null, { timeout: 8000 });
  await page.click('.scan-review .primary');
  await page.waitForSelector('.scan-sheet.open .scan-gallery');
  await page.waitForTimeout(600);
  const box = await page.locator('.scan-gallery').boundingBox(), cdp = await context.newCDPSession(page);
  const x0 = box.x + box.width * .8, y0 = box.y + box.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 - 20 * i, y: y0 + 3 * i }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.querySelector('.scan-gallery').scrollLeft)).toBeGreaterThan(50);
  expect(await page.evaluate(() => document.querySelector('.scan-sheet').style.transform)).toBe('');
  await expect(page.locator('.scan-sheet')).toHaveClass(/open/);
});

test('A39 "Repotted" is only filled in for the last month; a new greeting does not re-render Plants (search keeps focus)', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T11:58' });
  const [old, recent] = await seed(page, [
    { name: 'Six weeks', acquiredDate: '2027-01-01', log: [{ type: 'repot', date: '2027-04-30' }] },
    { name: 'Three weeks', acquiredDate: '2027-01-01', log: [{ type: 'repot', date: '2027-05-20' }] },
    ...Array.from({ length: 7 }, (_, i) => ({ name: 'Filler ' + i }))]); // 1.22: the search box shows from 9 plants
  expect(await page.evaluate(([a, b]) => [doctorPrefill(byId(a), doctorFlags(byId(a))).change, doctorPrefill(byId(b), doctorFlags(byId(b))).change], [old, recent]))
    .toEqual([undefined, 'repotted']);
  await page.evaluate(() => { location.hash = '#/plants'; });
  const search = page.locator('input[type="search"]').first();
  await search.focus();
  await setTime(page, '2027-06-10T12:01');
  await page.evaluate(() => refreshIfNewDay());
  await expect(search).toBeFocused();
});

/* ---------- 1.15.14 improvements ---------- */

test('A40 an edit brought back from an earlier visit says so and can start over; drafts older than 14 days are dropped', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Calathea', room: 'Hall', acquiredDate: '2027-06-01' }]);
  await page.evaluate(id => { location.hash = '#/edit/' + id; }, id);
  await page.fill('#f-name', 'Calathea two');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.waitForSelector('.detail-head');
  await page.reload(); await page.waitForSelector('main .view');                 // a new visit: the draft comes from storage
  await page.evaluate(id => { location.hash = '#/edit/' + id; }, id);
  await expect(page.locator('.draft-note')).toContainText('unsaved changes');
  await expect(page.locator('#f-name')).toHaveValue('Calathea two');
  await page.click('.draft-note button');
  await expect(page.locator('#f-name')).toHaveValue('Calathea');
  await expect(page.locator('.draft-note')).toHaveCount(0);
  // An old draft (15 days) is forgotten.
  await page.evaluate(id => localStorage.setItem('ws-plant-draft', JSON.stringify({ for: id, name: 'Stale', room: '', notes: '', savedAt: Date.now() - 15 * 864e5 })), id);
  await page.evaluate(() => { location.hash = '#/plants'; });
  await page.reload(); await page.waitForSelector('main .view');
  await page.evaluate(id => { location.hash = '#/edit/' + id; }, id);
  await expect(page.locator('#f-name')).toHaveValue('Calathea');
  expect(await page.evaluate(() => localStorage.getItem('ws-plant-draft') === null || !JSON.parse(localStorage.getItem('ws-plant-draft')).name.startsWith('Stale'))).toBe(true);
});

test('A41 "Check soil" plants never look late; first-day plants are not "new"; winter-pace copy; a cleared date keeps the old one', async ({ page, errors }) => {
  await boot(page, { time: '2027-01-10T09:00' });
  await page.evaluate(() => { state.settings.winterMode = 'on'; state.meta.firstUse = '2027-01-01'; });
  const [unknown, day1] = await seed(page, [
    { name: 'Too wet', waterEveryDays: 3, acquiredDate: '2026-12-01', log: [{ type: 'water', date: '2026-12-20' }],
      checkups: [{ id: 'c1', date: '2026-12-25', symptoms: ['yellow'], answers: { soil: 'wet' }, topCause: 'overwater', ranked: ['overwater', 'rootrot', 'lowlight'], checklistDone: [], followUp: null, outcome: null }] },
    { name: 'Day one', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-01-09' }] }]);
  const r = await page.evaluate(([a, b]) => ({ late: daysUntil(byId(a)) < 0 && wetHold(byId(a)), droop: potMarkup(byId(a)).includes('#9aa37a'), newPlant: 'newPlant' in doctorFlags(byId(b)) }), [unknown, day1]);
  expect(r).toEqual({ late: true, droop: false, newPlant: false });
  await page.evaluate(() => { location.hash = '#/plants'; });
  await expect(page.locator('.card-due.overdue')).toHaveCount(0);
  // Winter pace set to always on: the suggestion doesn't mention "the rest of the year".
  await page.evaluate(b => { const p = byId(b); p.log = ['2026-12-01', '2026-12-05', '2026-12-09', '2026-12-13', '2026-12-17'].map(date => ({ type: 'water', date })); }, day1);
  await page.evaluate(b => { location.hash = '#/plant/' + b; }, day1);
  await page.waitForSelector('.detail-head');
  expect(await page.evaluate(() => document.body.textContent.includes('the rest of the year'))).toBe(false);
  // Clearing "Date acquired" while editing keeps the date she had.
  await page.evaluate(b => { location.hash = '#/edit/' + b; }, day1);
  await page.waitForSelector('#f-name');
  await page.evaluate(() => { const i = document.getElementById('f-acq'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.click('.sheet-head button[type="submit"]');
  await expect(page.locator('#toast')).toContainText('Saved');
  expect(await page.evaluate(b => byId(b).acquiredDate, day1)).toBe('2027-01-01');
});

test('A42 Today changes its sky at 8 pm while open; the scan results sheet closes with Escape from anywhere and blocks the skip link', async ({ page, context, errors }) => {
  await boot(page, { time: '2027-06-10T19:59' });
  await seed(page, [{ name: 'Fern', acquiredDate: '2027-06-01' }]);
  await expect(page.locator('.sill')).toHaveClass(/dusk/);
  await page.clock.fastForward('02:00');
  await expect(page.locator('.sill')).toHaveClass(/night/);
  // Scanner sheet
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: "const PLANTNET_KEY='test-key-1234567890';" }));
  await page.route('https://my-api.plantnet.org/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [{ score: .8, species: { scientificNameWithoutAuthor: 'Epipremnum aureum', commonNames: ['Golden pothos'] } }] }) }));
  await page.evaluate(() => { state.meta.plantnetConsent = true; location.hash = '#/scan'; });
  await page.setInputFiles('#scan-file', { name: 'leaf.png', mimeType: 'image/png', buffer: Buffer.from(PNG.split(',')[1], 'base64') });
  await page.getByRole('button', { name: 'Identify plant', exact: true }).click();
  await page.waitForSelector('.scan-sheet.open');
  expect(await page.evaluate(() => document.querySelector('.skip-link').inert)).toBe(true);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('Escape');
  await expect(page.locator('.scan-sheet')).not.toHaveClass(/open/);
  expect(await page.evaluate(() => document.querySelector('.skip-link').inert)).toBe(false);
});

test('A43 installed iPhone: a resize while the search field has focus keeps the shell height (only turning sideways refills it)', async ({ page, errors }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await boot(page, { time: '2027-06-10T09:00', hash: '#/plants' });
  await seed(page, Array.from({ length: 30 }, (_, i) => ({ name: 'Plant ' + i })));
  const shell = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--shell-height'));
  const before = await shell();
  await page.focus('#plant-search');
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await shell()).toBe(before);
});

/* ---- 1.20.1 run-through (after Home = Today + Plants, the back stack and screen transitions) ---- */
const zonedJune = () => require('./helpers').zoned('2028-06-10T09:00', 'America/New_York');
const installedPhone = page => page.addInitScript(() => {
  Object.defineProperty(navigator, 'standalone', { get: () => true });
  Object.defineProperty(Screen.prototype, 'height', { get: () => innerHeight });
  Object.defineProperty(Screen.prototype, 'width', { get: () => innerWidth });
});
const mainTop = page => page.evaluate(() => Math.round(appScroller() === window ? scrollY : document.querySelector('main').scrollTop));

test('A44 Back after deleting a plant never lands on "Plant not found"', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Fern' }, { name: 'Ivy' }]);
  await page.locator('a.card', { hasText: 'Ivy' }).click();
  await page.click('a[aria-label="Edit Ivy"]');
  await page.locator('.sheet button', { hasText: 'Delete' }).first().click();
  await page.locator('dialog[open] button', { hasText: 'Delete' }).click();
  await expect(page.locator('h1.greet')).toBeVisible();
  await page.goBack(); // the deleted plant's page is still in the back stack
  await expect(page.locator('h1.greet')).toBeVisible();
  await expect(page.getByText('Plant not found')).toHaveCount(0);
  expect(await page.evaluate(() => route().name)).toBe('today');
  // A link to a plant that never existed still says so.
  await page.evaluate(() => { location.hash = '#/plant/nope'; });
  await expect(page.getByText('Plant not found')).toBeVisible();
});

for (const installed of [true, false]) test(`A45 Home keeps her place after plant -> check-up -> Back -> Back; a plant page opens at its top again (${installed ? 'installed iPhone' : 'browser tab'})`, async ({ page, errors }) => {
    if (installed) await installedPhone(page);
    await boot(page, { time: '2027-06-10T09:00' });
    await seed(page, Array.from({ length: 24 }, (_, i) => ({ name: 'Plant ' + (i + 1), log: [{ type: 'water', date: '2027-06-09' }] })));
    const card = page.locator('a.card', { hasText: 'Plant 20' });
    await card.scrollIntoViewIfNeeded();
    const top = await mainTop(page);
    expect(top).toBeGreaterThan(300);
    await card.click();
    await expect(page.locator('h1')).toHaveText('Plant 20');
    await page.evaluate(() => appScroller().scrollTo(0, 0));
    await page.goBack();
    await expect(page.locator('h1.greet')).toBeVisible();
    expect(await mainTop(page)).toBe(top);
    await card.click();                       // the browser's own scroll restore used to leave this page part-way down
    await expect(page.locator('h1')).toHaveText('Plant 20');
    expect(await mainTop(page)).toBe(0);
    await page.getByText('Something wrong?').click();
    await expect(page.locator('h1')).toHaveText('What do you see?');
    await page.goBack();
    await expect(page.locator('h1')).toHaveText('Plant 20');
    await page.goBack();
    await expect(page.locator('h1.greet')).toBeVisible();
    expect(await mainTop(page)).toBe(top);    // was 0
    await page.click('.tabbar a[data-tab=settings]');
    await page.click('.tabbar a[data-tab=today]'); // a tab tap starts Home at the top
    expect(await mainTop(page)).toBe(0);
});

test('A46 Check soil with a watering day and a soil answer: one Undo takes back both', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Fern', waterUnknown: true, acquiredDate: '2027-06-10' }]);
  await page.evaluate(id => { checkSoil(byId(id)); }, id);
  await page.locator('dialog[open] .choice-btn', { hasText: 'Damp' }).click();      // 1.22: one question, a tap answers it
  await page.locator('dialog[open] .choice-btn', { hasText: 'Yesterday' }).click(); // then, for a "?" plant, roughly when
  await expect.poll(() => page.evaluate(id => [byId(id).log.length, byId(id).observations.length], id)).toEqual([1, 1]);
  await page.locator('#toast button', { hasText: 'Undo' }).click();
  await expect.poll(() => page.evaluate(id => [byId(id).log.length, byId(id).observations.length, byId(id).snoozeUntil], id)).toEqual([0, 0, null]);
  expect(await page.evaluate(id => needsSoilCheck(byId(id)), id)).toBe(true);
});

test('A47 every plant archived: Home and Plant doctor say so instead of "no matches"', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Fern', archived: { date: '2027-06-01', reason: 'gifted' } }]);
  await expect(page.locator('.grid-empty')).toHaveText('All your plants are archived.');
  await page.getByRole('button', { name: 'Show archived plants' }).click();
  await expect(page.locator('a.card', { hasText: 'Fern' })).toBeVisible();
  await page.click('.tabbar a[data-tab=doctor]');
  await expect(page.locator('.doc-count')).toHaveText('No plants on your windowsill right now.');
});

test('A48 pot bubble never mentions a question mark the pot does not show; Plant doctor search finds a scanned name', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Sword', sci: 'Polystichum munitum', acquiredDate: '2027-06-01' }, { name: 'Ivy' }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.click('.detail-pot');
  await expect(page.locator('.pot-tip')).toHaveText('The bar is empty: no watering is logged yet.');
  expect(await page.locator('.detail-pot svg text').count()).toBe(0);
  await page.click('.tabbar a[data-tab=doctor]');
  await page.fill('.doc-search', 'polystichum');
  await expect(page.locator('.doc-plant')).toHaveCount(1);
});

/* ---- 1.20.2: the five ideas from the run-through (Logan: "go for all of them") ---- */
test('A49 tapping the Home tab while on Home scrolls to the top and adds no history entry', async ({ page, errors }) => {
  await installedPhone(page);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // instant scroll, so the test doesn't wait on smooth scrolling
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, Array.from({ length: 24 }, (_, i) => ({ name: 'Plant ' + (i + 1), log: [{ type: 'water', date: '2027-06-09' }] })));
  await page.locator('a.card', { hasText: 'Plant 20' }).scrollIntoViewIfNeeded();
  expect(await mainTop(page)).toBeGreaterThan(300);
  const len = await page.evaluate(() => history.length);
  await page.click('.tabbar a[data-tab=today]');
  await expect.poll(() => mainTop(page)).toBe(0);
  expect(await page.evaluate(() => [history.length, location.hash])).toEqual([len, '']);
  // From a plant page, the Home tab still goes Home.
  await page.locator('a.card').first().click();
  await page.click('.tabbar a[data-tab=today]');
  await expect(page.locator('h1.greet')).toBeVisible();
});

test('A50 deleting her only watering entry brings back the "?" and Check soil (no empty bar with "Water in N days")', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Fern', waterEveryDays: 7, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-08' }, { type: 'mist', date: '2027-06-09' }] }]);
  await page.evaluate(id => { const p = byId(id); changeLog(p, p.log[0], true); }, id);
  await page.locator('dialog[open] button', { hasText: 'Delete' }).click();
  await expect.poll(() => page.evaluate(id => [byId(id).log.length, needsSoilCheck(byId(id))], id)).toEqual([1, true]);
  await expect(page.locator('.shelf-pot svg text')).toHaveText('?');
  await expect(page.locator('.care-list')).toContainText('Check soil');
  await page.reload(); // it is saved, not only in memory
  await page.waitForFunction(() => typeof state !== 'undefined' && state.plants.length);
  expect(await page.evaluate(id => needsSoilCheck(byId(id)), id)).toBe(true);
});

test('A51 the card menu offers Feed only in the growing season; room chips skip rooms that only archived plants use', async ({ page, errors }) => {
  await boot(page, { time: '2027-12-10T09:00' }); // winter, north
  await seed(page, [{ name: 'Fern', room: 'Kitchen' }, { name: 'Ivy', room: 'Attic', archived: { date: '2027-06-01', reason: 'gifted' } }]);
  await expect(page.locator('.room-strip .chip:visible')).toHaveText(['All rooms', 'Kitchen']);
  await page.locator('.plant-more').first().click();
  await expect(page.locator('dialog[open]')).toContainText('Water');
  await expect(page.locator('dialog[open] button', { hasText: 'Feed' })).toHaveCount(0);
  await page.locator('dialog[open] button', { hasText: 'Cancel' }).click();
  await page.evaluate(() => { state.filter.status = 'archived'; render(false); });
  await expect(page.locator('.room-strip .chip:visible')).toHaveText(['All rooms', 'Attic']);
  await page.evaluate(() => { state.filter.status = 'all'; });
  await page.clock.setSystemTime(zonedJune()); await page.evaluate(() => render(false));
  await page.locator('.plant-more').first().click();
  await expect(page.locator('dialog[open] button', { hasText: 'Feed' })).toHaveCount(1);
});

test('A52 a plant with nothing logged yet shows no stray "null" on its page', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Brand new', waterUnknown: true, acquiredDate: '2027-06-10' }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.waitForSelector('.profile-doctor');
  await expect(page.locator('.latest-activity')).toHaveCount(0);
  expect(await page.locator('main').innerText()).not.toMatch(/\bnull\b|\bundefined\b/); // append(null) writes the word
  expect(errors).toEqual([]);
});

test('A53 the page asks search engines not to list it', async ({ page, errors }) => {
  await boot(page);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  expect(errors).toEqual([]);
});

test('A58 1.24.3: four findings of the 1.24.2 bug pass', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [late, fed, gone] = await seed(page, [
    { name: 'Zebra plant', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-05-20' }] },
    { name: 'Aloe', waterEveryDays: 30, feedEveryDays: 30, acquiredDate: '2026-01-01', log: [{ type: 'water', date: '2027-06-09' }] },
    { name: 'Old fern', acquiredDate: '2026-01-01', feedEveryDays: null, archived: { date: '2027-06-01', reason: 'gifted' } }]);
  // A feed that is "Due" never sits above a late watering.
  const order = await page.evaluate(() => dailyCare(activePlants().map(p => ({ p, d: diffDays(todayKey(), dueDate(p)) })), todayKey()).pending.map(x => x.type + ':' + x.p.name));
  expect(order).toEqual(['water:Zebra plant', 'feed:Aloe']);
  // The favorite heart is clay on the light button.
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, late);
  const heart = page.locator('.detail-bar [aria-pressed]');
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  expect(await heart.locator('svg').evaluate(el => getComputedStyle(el).fill)).toBe('rgb(192, 96, 58)');
  // An archived plant: no Log care, no new check-up, nothing that says "Tap" without being a button.
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, gone);
  await page.waitForSelector('.profile-facts');
  await expect(page.locator('.profile-actions')).toHaveCount(0);
  await expect(page.locator('.doctor-row')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Tap to turn them on');
  expect(await page.locator('main').innerText()).not.toMatch(/\bnull\b/);
  // Check-up history with nothing in it says so.
  await page.evaluate(() => { location.hash = '#/doctor/history'; });
  await expect(page.locator('.view.doctor [role=status]')).toHaveText('No check-ups yet.');
  expect(errors).toEqual([]);
});

test('A64 search finds a plant however its name is typed: iPhone apostrophe, none, no hyphen, another word order @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/add' });
  const first = async q => { await page.fill('.sp-picker input[type=search]', q); return page.locator('#species-list .sp-name').first().textContent({ timeout: 2000 }).catch(() => null); };
  for (const q of ['bird’s nest', 'birds nest', "bird's nest", 'Bird’s  Nest fern.']) expect(await first(q), q).toBe("Bird's nest fern");
  expect(await first('n’joy')).toBe("N'Joy pothos");
  expect(await first('mother in law')).toBe('Snake plant');           // the guide writes mother-in-law's tongue
  await expect(page.locator('#species-list .sp-aka').first()).toContainText('Also called mother');
  expect(await first('fern boston')).toBe('Boston fern');
  expect(await first('pothos')).toBe('Pothos');                         // the order of plain searches is unchanged
  expect(await first('zzzzqq')).toBe(null);
  // Her own plants: Your plants and the Plant Doctor picker find a name typed with either apostrophe.
  await page.evaluate(() => { location.hash = '#/today'; });
  await seed(page, [{ name: 'Grandma’s fern', room: 'Sun-room', acquiredDate: '2027-01-01' },
    ...Array.from({ length: 9 }, (_, i) => ({ name: 'Plant ' + i, acquiredDate: '2027-01-01' }))]);
  await page.fill('#plant-search', "grandma's");
  await expect(page.locator('#home-plants a.card:visible')).toHaveCount(1);
  await page.fill('#plant-search', 'sun room');
  await expect(page.locator('#home-plants a.card:visible')).toHaveCount(1);
  await page.evaluate(() => { location.hash = '#/doctor'; });
  await page.fill('.doc-search', 'grandmas');
  await expect(page.locator('.doc-plant')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('A65 Coming up: a day one week away says "Next Thu", not the name of today', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' }); // a Thursday
  await seed(page, [{ name: 'Weekly', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-10' }] },
    { name: 'Sooner', waterEveryDays: 6, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-10' }] }]);
  const rows = page.locator('.coming-list li');
  await expect(rows.nth(0).locator('.row-when [aria-hidden]')).toHaveText('Wed');
  await expect(rows.nth(1).locator('.row-when [aria-hidden]')).toHaveText('Next Thu');
  await expect(rows.nth(1).locator('.row-when .sr-only')).toHaveText('Thursday, Jun 17');
  expect(errors).toEqual([]);
});

// A67 (1.29.1, Logan on his iPhone): two answers tapped quickly were dropped and a double tap zoomed the screen.
test('A67 no double-tap zoom on any screen, and quick taps in Plant Doctor all count @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Fern', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-01' }] }]);
  // An iPhone drops the second of two quick taps (it reads them as a double tap) unless touch-action says otherwise.
  const zoomable = () => page.evaluate(() => {
    const ok = el => { for (let n = el; n && n.nodeType === 1; n = n.parentElement) if (getComputedStyle(n).touchAction !== 'auto') return true; return false; };
    return [...document.querySelectorAll('a, button, input, label, summary, [role="button"], dialog, main')].filter(el => !ok(el)).length;
  });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction)).toBe('manipulation');
  for (const hash of ['#/today', '#/settings', '#/add', '#/doctor', '#/guide']) {
    await page.evaluate(h => { location.hash = h; }, hash);
    await page.waitForTimeout(350);
    expect(await zoomable(), hash).toBe(0);
  }
  await page.evaluate(() => {
    Object.assign(state.doctor, { plantId: null, symptoms: ['yellow'], qs: ['where', 'soil', 'smell', 'light'], qi: 0, answers: {}, fromLog: {} });
    location.hash = '#/doctor/ask';
  });
  // Several answers, tapped one right after the other: each one stays.
  const chips = page.locator('.q-card .chip');
  await expect(page.locator('.q-multi')).toBeVisible();
  await page.evaluate(() => { const c = document.querySelectorAll('.q-card .chip'); c[0].click(); c[1].click(); });
  await expect(chips.nth(0)).toHaveAttribute('aria-checked', 'true');
  await expect(chips.nth(1)).toHaveAttribute('aria-checked', 'true');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.q-card .chip')).touchAction)).toBe('manipulation');
  await page.locator('.q-next').click();
  // One answer: the question moves on by itself. A second tap in the same spot must not answer the next one unseen.
  await expect(page.locator('.q-count')).toHaveText('Question 2 of 4');
  const first = chips.first(), box = await first.boundingBox();
  await first.click();
  await expect(page.locator('.q-count')).toHaveText('Question 3 of 4');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); // the card is still sliding in
  expect(await page.evaluate(() => state.doctor.answers.smell)).toBeUndefined();
  // Once it has arrived, a tap answers as usual.
  await chips.first().click();
  await expect(page.locator('.q-count')).toHaveText('Question 4 of 4');
  expect(await page.evaluate(() => state.doctor.answers.smell)).toBeTruthy();
  expect(errors).toEqual([]);
});
