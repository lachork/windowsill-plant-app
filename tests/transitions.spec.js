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
