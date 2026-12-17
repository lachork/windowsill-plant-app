// Care plan after a scan (1.15.9): guide care fitted to pot size, plant size and light.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { test, expect, boot } = require('./helpers');

const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'care-library.js'), 'utf8') + '\n;this.E = { tuneCare, CARE_BY_KEY };', ctx);
const { tuneCare, CARE_BY_KEY } = ctx.E;

test('tuneCare: guide care unchanged for a medium plant in its own light', () => {
  for (const sp of Object.values(CARE_BY_KEY)) {
    const plan = tuneCare(sp, { light: sp.light });
    expect([plan.waterEveryDays, plan.feedEveryDays, plan.why.length]).toEqual([sp.waterEveryDays, sp.feedEveryDays ?? null, 0]);
  }
});
test('tuneCare: pot size, light and plant size move the schedule the right way, within bounds', () => {
  const sp = CARE_BY_KEY['pothos'];
  const water = o => tuneCare(sp, { light: sp.light, ...o }).waterEveryDays;
  expect(water({ potSize: 'Small' })).toBeLessThan(sp.waterEveryDays);
  expect(water({ potSize: 'Large' })).toBeGreaterThan(sp.waterEveryDays);
  expect(water({ light: 'low' })).toBeGreaterThan(sp.waterEveryDays);
  expect(water({ light: 'direct' })).toBeLessThan(sp.waterEveryDays);
  expect(tuneCare(sp, { light: sp.light, plantStage: 'small' }).feedEveryDays).toBeGreaterThan(sp.feedEveryDays);
  // gentler feeding never stacks: young + low light is the same as either alone
  expect(tuneCare(sp, { light: 'low', plantStage: 'small' }).feedEveryDays).toBe(Math.round(sp.feedEveryDays * 1.5));
  for (const s of Object.values(CARE_BY_KEY)) for (const potSize of ['Small', 'Large']) for (const light of ['low', 'direct']) for (const plantStage of ['small', 'mature']) {
    const p = tuneCare(s, { potSize, light, plantStage });
    expect(p.waterEveryDays >= 1 && p.waterEveryDays <= 90).toBe(true);
    if (s.feedEveryDays) expect(p.feedEveryDays >= 1 && p.feedEveryDays <= 180).toBe(true); else expect(p.feedEveryDays).toBe(null);
  }
});

const photo = { name: 'leaf.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
const results = [{ score: .82, species: { scientificNameWithoutAuthor: 'Epipremnum aureum', commonNames: ['Pothos'] } }];
const click = (p, name) => p.getByRole('button', { name, exact: true }).click();

for (const scheme of ['light', 'dark']) test(`scan fills in a schedule that one tap fits to the plant (${scheme}) @webkit`, async ({ page, errors }) => {
  await page.emulateMedia({ colorScheme: scheme });
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await boot(page, { hash: '#/scan' });
  await page.evaluate(() => state.meta.plantnetConsent = true);
  await page.route('**/my-api.plantnet.org/**', r => r.fulfill({ status: 200, json: { results } }));
  await page.setInputFiles('#scan-file', photo);
  await click(page, 'Identify plant');
  await click(page, 'Yes, that’s my plant');
  const sp = await page.evaluate(() => CARE_BY_KEY['pothos']);
  await expect(page.locator('.scan-result-care')).toContainText(`water about every ${sp.waterEveryDays} days`);
  await expect(page.getByRole('group', { name: 'Plant size' }).getByRole('button', { name: 'Medium' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('group', { name: 'Pot size' }).getByRole('button', { name: 'Small' }).click();
  await page.getByRole('group', { name: 'Plant size' }).getByRole('button', { name: 'Young' }).click();
  const small = await page.evaluate(() => tuneCare(CARE_BY_KEY['pothos'], { potSize: 'Small', plantStage: 'small', light: CARE_BY_KEY['pothos'].light }));
  await expect(page.locator('.scan-result-care')).toContainText(`water about every ${small.waterEveryDays} days, feed every ${small.feedEveryDays} days`);
  await expect(page.locator('.plan-why').first()).toContainText('small pot dries out faster');
  expect(await page.evaluate(() => document.querySelector('main').scrollWidth <= innerWidth)).toBe(true);
  await page.locator('.scan-result').screenshot({ path: `tests/.out/care-plan-${scheme}.png` });
  // A number she types herself is kept when she changes the light afterwards.
  await click(page, 'Continue to care');
  await page.fill('#f-water', '12');
  await page.locator('#f-light input[value=low]').check(); // 1.22: one-tap tiles, not a dropdown
  await expect(page.locator('#f-water')).toHaveValue('12');
  await expect(page.locator('.plan-why').last()).toContainText('Using the numbers you set');
  await page.locator('form').getByRole('button', { name: 'Add to my windowsill' }).click();
  await expect(page).toHaveURL(/#\/plant\//);
  const saved = await page.evaluate(() => state.plants.at(-1));
  expect([saved.potSize, saved.plantStage, saved.light, saved.waterEveryDays, saved.feedEveryDays]).toEqual(['Small', 'small', 'low', 12, Math.round(sp.feedEveryDays * 1.5)]);
});
