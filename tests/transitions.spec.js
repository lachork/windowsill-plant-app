// 1.20: screens slide/fade in; a plant opened from a Home card grows out of it. Reduced motion: nothing moves.
const { test, expect, boot, seed, settled } = require('./helpers');

test('a plant card grows into the plant page; Back slides; reduced motion has no animation', async ({ page, errors }) => {
  await boot(page);
  await seed(page, [{ name: 'Aloe' }]);
  await page.evaluate(() => { location.hash = '#/plants'; }); await settled(page);
  await page.locator('a.card').first().click();
  await page.waitForSelector('.detail');
  expect(await page.locator('.detail-top').evaluate(el => el.getAnimations().length)).toBe(1);
  await settled(page);
  await page.goBack(); await page.waitForSelector('.collection');
  expect(await page.locator('#main > .view').evaluate(el => el.getAnimations().map(a => String(a.effect.getKeyframes()[0].transform)))).toEqual(['translateX(-36px)']);
  await settled(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('a.card').first().click();
  await page.waitForSelector('.detail');
  expect(await page.locator('#main').evaluate(el => el.getAnimations({ subtree: true }).filter(a => !a.animationName).length)).toBe(0);
});
