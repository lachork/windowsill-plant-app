const { test, expect, boot, seed } = require('./helpers');

test('installed iPhone tabs stay anchored during scrolling and visual viewport noise @webkit', async ({ page, errors }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
    Object.defineProperty(Screen.prototype, 'height', { get: () => innerHeight });
  });
  await boot(page, { hash: '#/plants' });
  await seed(page, Array.from({ length: 32 }, (_, i) => ({ name: 'Plant ' + i })));
  await page.waitForTimeout(600);
  // Simulate a moving fixed-position measurement during iOS rubber-banding.
  const result = await page.evaluate(async () => {
    const nav = document.querySelector('.tabbar');
    const probe = [...document.body.children].find(el => el.style.position === 'fixed' && el.style.visibility === 'hidden');
    const positions = [];
    for (const [y, offset] of [[250, 22], [820, 48], [500, 12], [0, 0]]) {
      if (probe) probe.style.transform = 'translateY(-' + offset + 'px)';
      scrollTo(0, y);
      visualViewport.dispatchEvent(new Event('resize'));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      positions.push([scrollY, Math.round(nav.getBoundingClientRect().bottom - innerHeight)]);
    }
    return positions;
  });
  expect(result.map(r => r[0])).toEqual([250, 820, 500, 0]);
  expect(result.map(r => r[1])).toEqual([0, 0, 0, 0]);
  for (const tab of await page.locator('.tabbar a').all()) {
    expect((await tab.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
});
