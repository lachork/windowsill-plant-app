const { test, expect, boot, seed } = require('./helpers');

async function installed(page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
    Object.defineProperty(Screen.prototype, 'height', { get: () => innerHeight });
    Object.defineProperty(Screen.prototype, 'width', { get: () => innerWidth });
  });
  await boot(page, { hash: '#/plants' });
  await seed(page, Array.from({ length: 32 }, (_, i) => ({ name: 'Plant ' + i })));
}
async function geometry(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('.tabbar'), main = document.querySelector('main');
    const r = nav.getBoundingClientRect();
    return [Math.round(r.bottom - innerHeight), Math.round(r.top - main.getBoundingClientRect().bottom), scrollY,
      [...nav.children].every(a => {
        const b = a.getBoundingClientRect();
        return b.height >= 44 && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('a') === a;
      })];
  });
}

test('installed iPhone keeps tabs outside scrolling content and viewport noise @webkit', async ({ page, errors }) => {
  await installed(page);
  for (const y of [250, 820, 500, 0]) {
    await page.evaluate(async y => {
      document.querySelector('main').scrollTop = y;
      visualViewport.dispatchEvent(new Event('resize'));
      visualViewport.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('resize'));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, y);
    expect(await page.locator('main').evaluate(el => el.scrollTop)).toBe(y);
    expect(await geometry(page)).toEqual([0, 0, 0, true]);
  }
  await page.evaluate(() => { document.querySelector('main').scrollTop = 330; render(false); });
  expect(await page.locator('main').evaluate(el => el.scrollTop)).toBe(330);
  await page.click('[data-tab=settings]');
  await page.waitForSelector('.settings');
  expect(await page.locator('main').evaluate(el => el.scrollTop)).toBe(0);
});

test('installed iPhone handles rotation, safe area, keyboard-sized resizes and return from a sheet @webkit', async ({ page, errors }) => {
  await installed(page);
  await page.addStyleTag({ content: '.iphone-shell body { --home-inset: 34px }' });
  for (const [width, height] of [[390, 844], [844, 390], [390, 844], [390, 485], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(230);
    expect(await geometry(page)).toEqual([0, 0, 0, true]);
    await page.locator('main').evaluate(el => el.scrollTop = el.scrollHeight);
    expect(await page.evaluate(() => document.querySelector('.collection-add').getBoundingClientRect().bottom <=
      document.querySelector('.grid').getBoundingClientRect().top)).toBe(true);
    expect(await geometry(page)).toEqual([0, 0, 0, true]);
  }
  await page.click('.collection-add');
  await page.getByText('Add manually', { exact: true }).click();
  await expect(page.locator('.tabbar')).toBeHidden();
  expect(await page.locator('main').evaluate(el => getComputedStyle(el).paddingBottom)).toBe('58px');
  await page.goBack();
  await expect(page.locator('.tabbar')).toBeVisible();
  expect(await geometry(page)).toEqual([0, 0, 0, true]);
  await page.click('[data-tab=doctor]');
  await page.locator('.doc-search').focus();
  await page.locator('.doc-search').fill('Plant 12');
  await page.locator('.doc-plant').first().click();
  await page.waitForSelector('.doc-footer');
  await page.waitForTimeout(310);
  expect(await page.evaluate(() => Math.round(document.querySelector('.doc-footer').getBoundingClientRect().bottom -
    document.querySelector('.tabbar').getBoundingClientRect().top))).toBe(0);
  expect(await geometry(page)).toEqual([0, 0, 0, true]);
});

test('real touch input scrolls the plant list without moving tabs or the scroll boundary', async ({ page, errors, browserName }) => {
  test.skip(browserName !== 'chromium', 'Touch injection uses CDP');
  await installed(page);
  const client = await page.context().newCDPSession(page);
  const swipe = (type, y) => client.send('Input.dispatchTouchEvent', {
    type, touchPoints: y == null ? [] : [{ x: 120, y }]
  });
  await page.evaluate(() => {
    window.samples = [];
    function sample() {
      const bar = document.querySelector('.tabbar').getBoundingClientRect();
      const main = document.querySelector('main').getBoundingClientRect();
      window.samples.push([scrollY, bar.bottom - innerHeight, bar.top - main.bottom, document.querySelector('main').scrollTop]);
      if (window.samples.length < 150) requestAnimationFrame(sample);
    }
    sample();
  });
  await swipe('touchStart', 510);
  for (let y = 490; y >= 110; y -= 20) {
    await swipe('touchMove', y);
    await page.waitForTimeout(18);
  }
  await swipe('touchEnd');
  await page.waitForTimeout(350);
  const samples = await page.evaluate(() => window.samples);
  expect(Math.max(...samples.map(s => s[3]))).toBeGreaterThan(200);
  expect(samples.every(([root, bottom, gap]) => root === 0 && bottom === 0 && gap === 0)).toBe(true);
});

test('glass selection follows rapid changes without moving the menu and respects reduced motion @webkit', async ({ page, errors }) => {
  await installed(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.waitForTimeout(300);
  const position = () => page.evaluate(() => {
    const bar = document.querySelector('.tabbar');
    const selected = bar.querySelector('[aria-current="page"]');
    const transform = new DOMMatrixReadOnly(getComputedStyle(bar, '::before').transform);
    return Math.round(transform.m41 - (selected.getBoundingClientRect().left - bar.firstElementChild.getBoundingClientRect().left));
  });
  await page.click('[data-tab=settings]');
  await page.waitForSelector('.settings');
  await page.click('[data-tab=today]');
  await page.waitForSelector('.today');
  await page.click('[data-tab=doctor]');
  await page.waitForSelector('.doctor');
  await expect.poll(position).toBe(0);
  expect(await geometry(page)).toEqual([0, 0, 0, true]);
  expect(await page.locator('.tabbar').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('[data-tab=plants]');
  await page.waitForSelector('.collection-add');
  expect(await position()).toBe(0);
  expect(await page.locator('.tabbar').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  await page.goBack();
  await expect(page.locator('[data-tab=doctor]')).toHaveAttribute('aria-current', 'page');
  expect(await position()).toBe(0);
});
