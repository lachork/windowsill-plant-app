// 1.20: screens slide/fade in; a plant opened from a Home card grows out of it. Reduced motion: nothing moves.
const { test, expect, boot, seed, settled } = require('./helpers');

test('a plant card grows into the plant page; Back returns it into the card; reduced motion has no animation', async ({ page, errors }) => {
  await boot(page);
  await seed(page, [{ name: 'Aloe' }]);
  await page.evaluate(() => { location.hash = '#/plants'; }); await settled(page);
  await page.locator('a.card').first().click();
  await page.waitForSelector('.detail');
  expect(await page.locator('.detail-top').evaluate(el => el.getAnimations().length)).toBe(1);
  await settled(page);
  await page.goBack(); await page.waitForSelector('.collection');
  // 1.21: Back returns the page into its card (an inert copy of the window shrinks onto it); Home fades in, no slide.
  await expect(page.locator('body > .detail-top[inert]')).toHaveCount(1);
  expect(await page.locator('#main > .view').evaluate(el => el.getAnimations().map(a => String(a.effect.getKeyframes()[0].transform)).join())).not.toContain('translateX');
  await expect(page.locator('body > .detail-top')).toHaveCount(0); // gone once it has landed
  await settled(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('a.card').first().click();
  await page.waitForSelector('.detail');
  expect(await page.locator('#main').evaluate(el => el.getAnimations({ subtree: true }).filter(a => !a.animationName).length)).toBe(0);
});

test('Back from a plant whose pot is on the sill sends only the plant back to its pot, not a box', async ({ page, errors }) => {
  await boot(page);
  await seed(page, [{ name: 'Aloe', speciesKey: 'aloe-vera' }, { name: 'Fern', speciesKey: 'boston-fern' }]);
  await settled(page);
  const pot = page.locator('a.shelf-pot').nth(1);
  const home = await pot.locator('svg.pot').boundingBox();
  await pot.click(); await page.waitForSelector('.detail'); await settled(page);
  const big = await page.locator('.detail-pot svg.pot').boundingBox();
  await page.goBack(); await page.waitForSelector('.today');
  const fly = page.locator('body > .pot-return[inert][aria-hidden="true"]');
  await expect(fly).toHaveCount(1);
  // It starts where the big pot stood and ends exactly on its own pot on the sill; the window copy only fades.
  const path = await fly.evaluate(el => { const a = el.getAnimations()[0], r = el.getBoundingClientRect(); a.currentTime = 0; const s = el.getBoundingClientRect(); a.finish(); const e = el.getBoundingClientRect(); return { s: [s.x, s.y, s.width], e: [e.x, e.y, e.width, e.height], r: !!r }; });
  expect(Math.abs(path.s[0] - big.x) + Math.abs(path.s[1] - big.y) + Math.abs(path.s[2] - big.width)).toBeLessThan(2);
  expect(Math.abs(path.e[0] - home.x) + Math.abs(path.e[1] - home.y) + Math.abs(path.e[2] - home.width) + Math.abs(path.e[3] - home.height)).toBeLessThan(2);
  expect(await page.locator('body > .detail-top').evaluateAll(els => els.flatMap(el => el.getAnimations().map(a => Object.keys(a.effect.getKeyframes()[0]).includes('transform'))))).not.toContain(true);
  await expect(page.locator('body > .pot-return, body > .detail-top')).toHaveCount(0);
  expect(await pot.locator('svg.pot').evaluate(el => getComputedStyle(el).opacity)).toBe('1');
  // Reduced motion: no copies at all.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await pot.click(); await page.waitForSelector('.detail');
  await page.goBack(); await page.waitForSelector('.today');
  await expect(page.locator('body > .pot-return, body > .detail-top')).toHaveCount(0);
});

test('All caught up pops in, then glides away and stays gone for the visit', async ({ page, errors }) => {
  await boot(page, { time: '2027-05-10T09:00' });
  await seed(page, [{ name: 'Aloe', waterEveryDays: 7, acquiredDate: '2027-05-10' }]);
  await expect(page.locator('.calm')).toContainText('All caught up');
  await expect(page.locator('.calm-wrap.calm-play')).toHaveCount(1); // hidden until the intro is gone, then plays once
  expect(await page.locator('.calm').evaluate(el => el.getAnimations().length)).toBeGreaterThan(0);
  expect(await page.locator('.calm-sprout .calm-leaf').count()).toBe(2);
  await page.clock.runFor(1500 + 2100 + 800);
  await expect(page.locator('.calm')).toHaveCount(0);
  await page.evaluate(() => render());
  await expect(page.locator('.calm')).toHaveCount(0);
});

test('a plant named by its type does not repeat the type', async ({ page, errors }) => {
  await boot(page);
  await seed(page, [{ name: 'Zebra plant', speciesKey: 'zebra-haworthia' }, { name: 'Fred', speciesKey: 'zebra-haworthia' }]);
  await page.evaluate(() => { location.hash = '#/plants'; }); await settled(page);
  await expect(page.locator('a.card', { hasText: 'Zebra plant' }).locator('.card-room')).toHaveText('');
  await expect(page.locator('a.card', { hasText: 'Fred' }).locator('.card-room')).toHaveText('Zebra haworthia');
  await page.locator('a.card', { hasText: 'Zebra plant' }).click();
  await expect(page.locator('.detail-head h1')).toHaveText('Zebra plant');
  await expect(page.locator('.detail-head .species')).toHaveCount(0);
});
