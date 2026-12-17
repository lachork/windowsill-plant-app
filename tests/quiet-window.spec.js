// 1.21 "Quiet window": the sky band, grouped lists and the motion that explains what happened. Reduced motion: none of it.
const { test, expect, boot, seed, noHScroll, settled } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });
const due = (name, extra = {}) => ({ name, waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-01' }], ...extra });

test('watering on Home: the closing row shows a check and cannot be tapped, then goes; the ring and the list are already real @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [due('Aloe'), due('Basil'), due('Cactus')]);
  await expect(page.locator('.care-ring')).toHaveText('0 of 3');
  await page.locator('.care-list .btn.water').first().click();
  const copy = page.locator('.care-list .closing-copy');
  await expect(copy).toHaveCount(1);
  await expect(copy.locator('.btn.done')).toHaveText('Watered');
  expect(await copy.evaluate(el => [el.inert, el.getAttribute('aria-hidden'), el.querySelectorAll('[id]').length])).toEqual([true, 'true', 0]);
  await expect(page.locator('.care-list > li:not(.closing-copy)')).toHaveCount(2); // the real list never waits for the animation
  await expect(page.locator('.care-ring')).toHaveText(/1 of 3/);
  await expect(copy).toHaveCount(0);
  await expect(page.locator('.care-ring')).toHaveText('1 of 3'); // the rolled-out "0/3" is gone too
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.care-list > li')).toHaveCount(3);
  await expect(page.locator('.care-ring')).toHaveText('0 of 3');
  expect(await noHScroll(page)).toBe(true);
});

test('the last row closes before "All caught up" rises; Water all closes every row once', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [due('Aloe'), due('Basil')]);
  await page.locator('.water-all').click();
  await expect(page.locator('.view.today > .closing-copy .btn.done')).toHaveCount(2);
  await expect(page.locator('.calm-wrap.calm-play')).toHaveCount(0); // it waits for the rows
  await expect(page.locator('.closing-copy')).toHaveCount(0);
  await expect(page.locator('.calm-wrap.calm-play')).toHaveCount(1);
  expect(await page.evaluate(() => state.plants.every(p => p.log.length === 2))).toBe(true);
});

test('reduced motion: watering simply shows the result', async ({ page, errors }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [due('Aloe'), due('Basil')]);
  await page.locator('.care-list .btn.water').first().click();
  await expect(page.locator('.care-ring')).toHaveText('1 of 2');
  expect(await page.locator('.closing-copy').count()).toBe(0);
  expect(await page.locator('#main').evaluate(el => el.getAnimations({ subtree: true }).filter(a => !a.animationName && !(a.transitionProperty)).length)).toBe(0);
  const id = await page.evaluate(() => state.plants[1].id);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.locator('.water-card .btn.water').click();
  await expect(page.locator('.water-card strong')).toHaveText('In 7 days');
  await expect(page.locator('.water-card strong')).toHaveCount(1);
});

test('plant page: the number rolls after watering; the name tucks into a top bar that is hidden until then @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [due('Grandma’s enormous variegated monstera', { notes: 'x' })]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await settled(page);
  const bar = page.locator('.detail-mini-bar');
  await expect(bar).toBeHidden();
  await expect(page.getByRole('link', { name: /^Edit / })).toHaveCount(1); // the bar's own Edit is not exposed while hidden
  await page.locator('.water-card .btn.water').click();
  await expect(page.locator('.water-card strong')).toHaveCount(2); // old words on their way out (not read aloud)
  expect(await page.locator('.water-card strong').nth(1).getAttribute('aria-hidden')).toBe('true');
  await expect(page.locator('.water-card strong')).toHaveCount(1);
  await expect(page.locator('.water-card strong')).toHaveText('In 7 days');
  await expect.poll(() => page.locator('.water-card progress').evaluate(el => el.value)).toBe(0);
  await page.getByRole('tab', { name: 'Care' }).click();
  await page.evaluate(() => appScroller().scrollTo(0, 600));
  await expect(bar).toBeVisible();
  await expect(page.locator('.detail-mini-name')).toHaveText('Grandma’s enormous variegated monstera');
  await expect.poll(async () => { // once it has settled: the section control sits under the name, inside the bar
    const [barBox, tabs] = [await bar.boundingBox(), await page.locator('.profile-tabs').boundingBox()];
    return tabs.y >= barBox.y + 50 && tabs.y + tabs.height <= barBox.y + barBox.height;
  }).toBe(true);
  await page.getByRole('tab', { name: 'History' }).click(); // still reachable while stuck
  await expect(page.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true');
  expect(await noHScroll(page)).toBe(true);
  await page.evaluate(() => appScroller().scrollTo(0, 0));
  await expect(bar).toBeHidden();
});

test('Coming up is one grouped list with the day at the end of each row', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Aloe', waterEveryDays: 7, log: [{ type: 'water', date: '2027-06-04' }] }, { name: 'Basil', waterEveryDays: 7, log: [{ type: 'water', date: '2027-06-06' }] }]);
  const rows = page.locator('.coming-list > li');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator('.row-when')).toHaveText(/Tomorrow/);
  await expect(rows.nth(1).locator('.row-when [aria-hidden]')).toHaveText('Sun');
  await expect(rows.nth(1).locator('.row-when .sr-only')).toHaveText('Sunday, Jun 13');
  await expect(page.locator('.day-label')).toHaveCount(0);
});

for (const [time, cls, dark] of [['08:00', 'daylight morning', false], ['14:00', 'daylight afternoon', false], ['18:00', 'dusk', false], ['22:00', 'night', true]])
  test(`living sky at ${time}: ${cls}, greeting readable`, async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T' + time });
    await seed(page, [due('Aloe')]);
    await expect(page.locator('.sill')).toHaveClass('sill ' + cls);
    const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return (.299 * r + .587 * g + .114 * b) / 255; };
    const ink = lum(await page.locator('.sill .greet').evaluate(el => getComputedStyle(el).color));
    expect(dark ? ink > .8 : ink < .35).toBe(true); // dark words on a day sky, light words at night
  });
