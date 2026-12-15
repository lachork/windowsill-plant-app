// Regression tests for the bugs found in the 1.7.3 audit (AUDIT.md IDs in the titles).
// Each asserts the CORRECT behaviour; all of them failed on 1.7.2.
const { test, expect, boot, seed, setTime } = require('./helpers');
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
  await page.getByRole('button', { name: 'Customize', exact: true }).click(); await page.fill('#f-name', 'Fresh');
  await page.click('.sheet-head button[type="submit"]');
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
  await page.getByRole('button', { name: 'Customize', exact: true }).click(); await page.fill('#f-name', 'Twice');
  await page.evaluate(() => { const b = document.querySelector('.sheet-head button[type="submit"]'); b.click(); b.click(); });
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
  await page.getByRole('button', { name: 'Customize', exact: true }).click(); await page.fill('#f-name', 'Midnight');
  await setTime(page, '2027-06-11T00:03');
  await page.getByRole('button', { name: 'Care', exact: true }).click(); await page.selectOption('#f-water-choice', 'date'); await page.fill('#f-last', '2027-06-11');
  await page.click('.sheet-head button[type="submit"]');
  await page.waitForSelector('.detail-head');
  expect(await page.evaluate(() => lastOf(state.plants[0], 'water'))).toBe('2027-06-11');
});

test('A21 Reset clears every setting and record, incl. backup dates and plant ID permission', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/settings' });
  await page.evaluate(async () => { for (const [k, v] of [['lastBackup', '2027-06-01'], ['plantnetConsent', true], ['backupNudgeUntil', '2027-06-20']]) { state.meta[k] = v; await DB.setMeta(k, v); } render(false); });
  await page.evaluate(() => { resetAll(); });
  await page.fill('#dlg-input', 'RESET');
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
