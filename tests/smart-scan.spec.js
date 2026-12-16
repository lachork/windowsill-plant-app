const { test, expect, boot } = require('./helpers');
const photo = { name: 'leaf.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
const results = ['Epipremnum aureum', 'Monstera deliciosa'].map((sci, i) => ({
  score: i ? .4 : .42, species: { scientificNameWithoutAuthor: sci, commonNames: [i ? 'Monstera' : 'Pothos'] }
}));
const click = (p, name) => p.getByRole('button', { name, exact: true }).click();
async function start(page) {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await boot(page, { hash: '#/scan' });
  await page.evaluate(() => state.meta.plantnetConsent = true);
}
test('multiple photos wait for review, retry once and confirm an alternate match @webkit', async ({ page, errors }) => {
  await start(page);
  const counts = [];
  await page.route('**/my-api.plantnet.org/**', r => {
    const body = r.request().postDataBuffer().toString('latin1');
    counts.push(['images', 'organs'].map(k => body.split('name="' + k + '"').length - 1));
    return r.fulfill({ status: counts.length === 1 ? 500 : 200, json: { results } });
  });
  await click(page, 'Auto capture');
  await expect(page.locator('.scan-auto')).toHaveAttribute('aria-pressed', 'false');
  await page.setInputFiles('#scan-file', [photo, photo, photo]);
  await click(page, 'Preview photo 2');
  await click(page, 'Remove');
  expect(counts).toEqual([]);
  await click(page, 'Identify plant');
  await click(page, 'Try again with these photos');
  await expect(page.locator('#scan-res-h')).toHaveText('Two close matches');
  expect(counts).toEqual([[2, 2], [2, 2]]);
  await page.locator('.other-matches .match').click();
  await expect(page.locator('.featured-match .match-name')).toHaveText('Monstera');
  await click(page, 'Yes, that’s my plant');
  await expect(page.locator('.scan-result-name')).toHaveText('Monstera');
  await expect(page.locator('.scan-result-img')).toBeVisible();
});

test('saved unsuccessful scan reopens offline, can go to Doctor and be cleared @webkit', async ({ page, context, errors }) => {
  await start(page);
  await context.setOffline(true);
  await page.setInputFiles('#scan-file', photo);
  await click(page, 'Identify plant');
  await expect(page.locator('.scan-note').first()).toContainText('offline');
  await click(page, 'Save scan to history');
  await expect(page.getByText('Saved on this device')).toBeVisible();
  await click(page, 'Scan another plant');
  await click(page, 'History');
  await page.locator('.scan-history button').first().click();
  await click(page, 'Identify plant');
  await click(page, 'Check plant health');
  await expect(page.locator('.doc-analysis img')).toBeVisible();
  await page.evaluate(() => { location.hash = '#/scan'; });
  await click(page, 'History');
  await click(page, 'Clear history');
  await page.locator('#dialog').getByRole('button', { name: 'Clear history' }).click();
  await expect(page.locator('.scan-history')).toHaveCount(0);
  expect(await page.evaluate(() => DB.getMeta('scanHistory'))).toEqual([]);
});

test('stale identification cannot replace a later review @webkit', async ({ page, errors }) => {
  await start(page);
  await page.evaluate(() => { window.identify = () => new Promise(resolve => { window.completeScan = resolve; }); });
  await page.setInputFiles('#scan-file', photo);
  await click(page, 'Identify plant');
  await page.waitForSelector('.scan-loading');
  await page.keyboard.press('Escape');
  await click(page, 'Remove');
  await page.setInputFiles('#scan-file', photo);
  await page.waitForSelector('.scan-review .primary');
  await page.evaluate(() => window.completeScan({ kind: 'nomatch' }));
  await expect(page.locator('.scan-sheet')).toBeHidden();
  await expect(page.locator('.scan-review .primary')).toBeVisible();
});

test('review accepts five photos without overflow and preserves the chosen cover @webkit', async ({ page, errors }) => {
  await start(page);
  await page.setViewportSize({ width: 320, height: 680 });
  await page.setInputFiles('#scan-file', Array(5).fill(photo));
  await click(page, 'Preview photo 4');
  await expect(page.locator('.scan-thumbs button')).toHaveCount(5);
  await expect(page.locator('.review-actions')).not.toContainText('Add photo');
  expect(await page.evaluate(() => document.querySelector('main').scrollWidth <= innerWidth)).toBe(true);
  await page.route('**/my-api.plantnet.org/**', r => r.fulfill({ status: 404, json: {} }));
  await click(page, 'Identify plant');
  await click(page, 'Save scan to history');
  await expect(page.getByText('Saved on this device')).toBeVisible();
  await click(page, 'Scan another plant');
  await click(page, 'History');
  await page.locator('.scan-history button').first().click();
  await expect(page.locator('.scan-thumbs [aria-pressed=true]')).toHaveAttribute('aria-label', 'Preview photo 4');
});

test('manual rescan drops prior identification while keeping personal details @webkit', async ({ page }) => {
  await start(page);
  await page.route('**/my-api.plantnet.org/**', r => r.fulfill({ status: 200, json: { results } }));
  await page.setInputFiles('#scan-file', photo);
  await click(page, 'Identify plant');
  await click(page, 'Yes, that’s my plant');
  await page.fill('#f-room', 'Office');
  await click(page, 'Scan again');
  await page.setInputFiles('#scan-file', photo);
  await click(page, 'Identify plant');
  await click(page, 'None of these · Add manually');
  await expect(page.locator('#f-name')).toHaveValue('');
  await expect(page.locator('#f-room')).toHaveValue('Office');
  expect(await page.evaluate(() => [state.draft.speciesKey, state.draft.sci, state.draft.fromScan, state.draft.waterEveryDays])).toEqual([null, null, null, 7]);
});
