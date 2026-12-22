// Scanner: camera life cycle, Pl@ntNet responses (mocked; one real call with REAL_PLANTNET=1), results sheet.
const { test, expect, boot } = require('./helpers');
test.use({
  timezoneId: 'America/New_York', permissions: ['camera'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }
});
test.skip(({ browserName }) => browserName !== 'chromium', 'fake camera flags are Chromium-only');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const FIXTURE = { results: [
  { score: 0.82, species: { scientificNameWithoutAuthor: 'Epipremnum aureum', genus: { scientificNameWithoutAuthor: 'Epipremnum' }, family: { scientificNameWithoutAuthor: 'Araceae' }, commonNames: ['Golden pothos'] }, images: [] },
  { score: 0.09, species: { scientificNameWithoutAuthor: 'Medinilla speciosa', genus: { scientificNameWithoutAuthor: 'Medinilla' }, family: { scientificNameWithoutAuthor: 'Melastomataceae' }, commonNames: ['Zebra plant'] }, images: [] },
  { score: 0.04, species: { scientificNameWithoutAuthor: 'Sempervivum tectorum', genus: { scientificNameWithoutAuthor: 'Sempervivum' }, family: { scientificNameWithoutAuthor: 'Crassulaceae' }, commonNames: ['Hens and chicks <b>x</b>'] }, images: [] }
] };

// Count live camera tracks the page opened.
async function trackStreams(page) {
  await page.addInitScript(() => {
    window.__streams = [];
    const gum = navigator.mediaDevices && navigator.mediaDevices.getUserMedia && navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    if (gum) navigator.mediaDevices.getUserMedia = async c => { const s = await gum(c); window.__streams.push(s); return s; };
  });
}
const live = page => page.evaluate(() => window.__streams.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length);
async function pickPhoto(page) {
  await page.setInputFiles('#scan-file', { name: 'leaf.png', mimeType: 'image/png', buffer: PNG });
  await page.click('.scan-review .primary');
  const consented = await page.evaluate(() => state.meta.plantnetConsent === true || !navigator.onLine);
  if (!consented) { const allow = page.locator('dialog[open] .btn.primary'); await allow.waitFor({ timeout: 5000 }); await allow.click(); }
}

for (const [name, msgRe] of [['NotAllowedError', /allow|permission|settings/i], ['NotFoundError', /camera/i], ['none', /camera/i]]) {
  test(`camera problem "${name}": friendly message, photo picker still works`, async ({ page, errors }) => {
    await page.addInitScript(n => { if (n === 'none') Object.defineProperty(navigator, 'mediaDevices', { get: () => undefined });
      else navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', n)); }, name);
    await boot(page, { hash: '#/scan' });
    await page.click('text=Start camera');
    await expect(page.locator('.view.scan')).toContainText(msgRe);
    await expect(page.locator('label[for="scan-file"]')).toBeVisible();
  });
}

test('leaving the scanner, hiding the app and double-tapping Start/Retake never leave the camera on', async ({ page, errors }) => {
  await trackStreams(page);
  await boot(page, { hash: '#/scan' });
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('Start camera')); b.click(); b.click(); });
  await expect.poll(() => live(page)).toBe(1);
  expect(await page.evaluate(() => window.__streams.length)).toBe(1);
  await page.evaluate(() => { location.hash = '#/today'; });
  await expect.poll(() => live(page)).toBe(0);
  // hidden mid-scan
  await page.evaluate(() => { location.hash = '#/scan'; });
  await page.click('text=Start camera'); await expect.poll(() => live(page)).toBe(1);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect.poll(() => live(page)).toBe(0);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); });
  // Retake double tap after a shot
  await page.route('**/my-api.plantnet.org/**', r => r.fulfill({ status: 404, body: '{}' }));
  await page.evaluate(() => { location.hash = '#/today'; }); await page.evaluate(() => { location.hash = '#/scan'; });
  await pickPhoto(page);
  await page.waitForSelector('.scan-sheet .btn-col');
  await page.evaluate(() => { const b = [...document.querySelectorAll('.scan-sheet button')].find(x => x.textContent.includes('Retake')); b.click(); b.click(); });
  await expect.poll(() => live(page)).toBe(1);
  await page.evaluate(() => { location.hash = '#/plants'; });
  await expect.poll(() => live(page)).toBe(0);
});

test('Pl@ntNet answers: 200 (safe text, right care), 404, 429, 500, timeout, offline: one request each, never retried', async ({ page, context, errors }) => {
  await boot(page, { hash: '#/scan' });
  let calls = 0, mode = 'ok';
  await page.route('**/my-api.plantnet.org/**', async r => { calls++;
    if (mode === 'ok') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURE) });
    if (mode === 'hang') return; // never answers: the app's 15s timeout must fire
    return r.fulfill({ status: { nomatch: 404, limit: 429, error: 500 }[mode], body: '{}' }); });
  await pickPhoto(page);
  await page.waitForSelector('.matches .match');
  const names = await page.locator('.match-name').allTextContents();
  expect(names).toEqual(['Golden pothos', 'Zebra plant', 'Hens and chicks <b>x</b>']); // shown as text, never as HTML
  const tags = await page.locator('.matches .tag').allTextContents();
  expect(tags[0]).toBe('In your care guide');
  expect(tags[1]).toBe('Flowering houseplant care');        // a Medinilla called "Zebra plant" is NOT the zebra haworthia or the Aphelandra zebra plant (genus must agree; 1.24 put Aphelandra in the guide, 1.26 Medinilla magnifica, so this is another Medinilla)
  expect(tags[2]).toBe('In your care guide');      // Sempervivum tectorum is in the guide (hens and chicks)
  expect(calls).toBe(1);
  // Escape closes the sheet and focus lands on "Show matches again"
  await page.keyboard.press('Escape');
  await expect(page.locator('.scan-sheet')).not.toHaveClass(/open/);
  expect(await page.evaluate(() => document.activeElement.textContent)).toContain('Show matches again');
  for (const [m, re] of [['nomatch', /No match/], ['limit', /daily limit/], ['error', /went wrong/]]) {
    mode = m; calls = 0;
    await page.evaluate(() => { location.hash = '#/today'; }); await page.evaluate(() => { location.hash = '#/scan'; });
    await pickPhoto(page);
    await expect(page.locator('.scan-note')).toContainText(re);
    await page.waitForTimeout(300); expect(calls, m).toBe(1);
  }
  await context.setOffline(true); calls = 0;
  await page.evaluate(() => { location.hash = '#/today'; }); await page.evaluate(() => { location.hash = '#/scan'; });
  await pickPhoto(page);
  await expect(page.locator('.scan-note')).toContainText(/offline/);
  expect(calls).toBe(0);
  await context.setOffline(false);
  // timeout: let the app's 15s abort fire without waiting 15s
  mode = 'hang'; calls = 0;
  await page.evaluate(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 15000 ? 300 : ms, ...a); });
  await page.evaluate(() => { location.hash = '#/today'; }); await page.evaluate(() => { location.hash = '#/scan'; });
  await pickPhoto(page);
  await expect(page.locator('.scan-note')).toContainText(/too long/);
  expect(calls).toBe(1);
});

test('toasts on the scanner sit at the bottom, clear of Close', async ({ page, errors }) => {
  await boot(page, { hash: '#/scan' });
  await page.evaluate(() => toast('Not enough leaves in view'));
  const r = await page.evaluate(() => { const t = document.querySelector('#toast').getBoundingClientRect(), c = document.querySelector('[aria-label="Close scanner"]').getBoundingClientRect();
    return { overlap: !(t.bottom <= c.top || t.top >= c.bottom || t.right <= c.left || t.left >= c.right), bottomHalf: t.top > innerHeight / 2 }; });
  expect(r).toEqual({ overlap: false, bottomHalf: true });
});

test('one real Pl@ntNet call confirms the key and CORS (set REAL_PLANTNET=1)', async ({ page, errors }) => {
  test.skip(!process.env.REAL_PLANTNET, 'uses one call of the daily quota');
  await boot(page, { hash: '#/scan' });
  const resp = page.waitForResponse(r => r.url().includes('my-api.plantnet.org'), { timeout: 20000 });
  await pickPhoto(page);
  const r = await resp;
  expect([200, 404]).toContain(r.status()); // 404 "Species not found" for a 1px image = key + CORS OK; 403 = origin not allowed
});

test('Retake cancels a running identification; results tags are readable in dark mode; photo picker shows keyboard focus', async ({ page, errors }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await boot(page, { hash: '#/scan' });
  let failed = 0; page.on('requestfailed', r => { if (r.url().includes('my-api.plantnet.org')) failed++; });
  let mode = 'hang';
  await page.route('**/my-api.plantnet.org/**', r => mode === 'hang' ? undefined : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURE) }));
  await pickPhoto(page);
  await page.waitForSelector('.scan-loading');
  await page.evaluate(() => retake());
  await expect.poll(() => failed).toBe(1);                       // the request was aborted, not left running
  mode = 'ok'; await page.evaluate(() => { location.hash = '#/today'; }); await page.evaluate(() => { location.hash = '#/scan'; });
  await pickPhoto(page); await page.waitForSelector('.matches .tag');
  const ratio = await page.evaluate(() => { const lum = c => { const v = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(x => x / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const t = document.querySelector('.matches .tag'), cs = getComputedStyle(t); const a = lum(cs.color), b = lum(cs.backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Add photo', exact: true }).click();
  await page.focus('#scan-file');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('label[for="scan-file"]')).outlineStyle)).not.toBe('none');
});

test('manual shutter stops camera and keeps the capture local until confirmed', async ({ page, errors }) => {
  await trackStreams(page);
  await boot(page, { hash: '#/scan' });
  let requests = 0;
  await page.route('**/my-api.plantnet.org/**', r => { requests++; return r.abort(); });
  await page.click('.scan-auto');
  await page.click('.scan-start button');
  await expect(page.locator('.shutter')).toBeEnabled();
  await page.click('.shutter');
  await expect(page.locator('.scan-review .primary')).toBeVisible();
  expect(await live(page)).toBe(0);
  await page.click('.scan-review .primary');
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.locator('.scan-note').first()).toContainText('Not identified');
  expect(requests).toBe(0);
});
