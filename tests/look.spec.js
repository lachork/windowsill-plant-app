// 1.20 (Logan): Settings > Look: Auto (match the phone) / Light / Dark, saved on this phone only.
const { test, expect, boot } = require('./helpers');

const bg = page => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test('Look switches light and dark regardless of the phone, and Auto follows it again', async ({ page, errors }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await boot(page, { hash: '#/settings' });
  const light = await bg(page);
  await page.click('#pref-look summary');
  await expect(page.locator('#pref-look .pref-value')).toHaveText('Auto · matches your phone');
  await page.check('input[name=theme][value=dark]');
  const dark = await bg(page);
  expect(dark).not.toBe(light);
  await expect(page.locator('#pref-look .pref-value')).toHaveText('Dark');
  expect(await page.evaluate(() => localStorage.getItem('ws-theme'))).toBe('dark');
  // survives a reload, before anything else is tapped
  await page.reload();
  await page.waitForSelector('#main .view');
  expect(await bg(page)).toBe(dark);
  // Light wins over a dark phone
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.click('#pref-look summary');
  await page.check('input[name=theme][value=light]');
  expect(await bg(page)).toBe(light);
  // Auto: the phone is dark now
  await page.check('input[name=theme][value=system]');
  expect(await bg(page)).toBe(dark);
  expect(await page.evaluate(() => localStorage.getItem('ws-theme'))).toBe(null);
  await page.emulateMedia({ colorScheme: 'light' });
  expect(await bg(page)).toBe(light);
  expect(errors).toEqual([]);
});
