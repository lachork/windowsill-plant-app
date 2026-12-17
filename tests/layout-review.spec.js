// 1.18.3 + 1.18.4: Logan's layout review. One place for each thing, and nothing loud when nothing is due.
const { test, expect, boot, seed, setTime } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });
const CHECKUP = { id: 'c1', date: '2027-06-01', symptoms: ['yellow'], topCause: 'overwater', ranked: ['overwater', 'rootrot', 'lowlight'], checklistDone: [] };

test('plant page: quiet Water until due, Feed in More out of season, one light row on Care', async ({ page, errors }) => {
  await boot(page, { time: '2027-12-10T09:00' });   // winter, feeding paused
  const [fine, due] = await seed(page, [
    { name: 'Fine', speciesKey: 'monstera', room: 'Office', light: 'bright indirect', waterEveryDays: 9, feedEveryDays: 30, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-12-08' }] },
    { name: 'Due', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-11-20' }] }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, fine);
  await expect(page.locator('.water-card .primary-action')).toHaveCount(0);
  await page.locator('.water-early').click();
  await expect(page.locator('#toast')).toContainText('Undo');
  await expect(page.locator('.profile-tools > .action', { hasText: 'Feed' })).toHaveCount(0);
  await page.click('.profile-more summary');
  await expect(page.locator('.profile-more .action', { hasText: 'Feed' })).toBeVisible();
  await expect(page.locator('.profile-facts')).not.toContainText('Office');
  await page.getByRole('tab', { name: 'Care' }).click();
  await expect(page.locator('.care dt', { hasText: /^Light/ })).toHaveCount(1);
  await expect(page.locator('.care').first()).toContainText('Its spotBright, indirect');
  await expect(page.locator('.care').first()).toContainText('Water every 12 days in winter (9 the rest of the year)');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, due);
  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect(page.locator('.water-card .primary-action')).toBeVisible();
  expect(errors).toEqual([]);
});

test('one recovery signal per card, open follow-ups lead the Plant Doctor picker', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [
    { name: 'Pip', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-08' }], checkups: [{ ...CHECKUP, followUp: '2027-06-10' }] },
    { name: 'Ivy', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-08' }], checkups: [{ ...CHECKUP, id: 'c2', followUp: '2027-06-14' }] }]);
  await page.evaluate(() => { location.hash = '#/plants'; });
  const pip = page.locator('.plant-item', { hasText: 'Pip' }), ivy = page.locator('.plant-item', { hasText: 'Ivy' });
  await expect(pip.locator('.card-due')).toHaveText('Check-up due');
  await expect(pip.locator('.recovering')).toHaveCount(0);
  await expect(ivy.locator('.recovering')).toBeVisible();
  await expect(page.locator('.plant-item .pot-recovery').first()).toBeHidden();
  await page.evaluate(() => { location.hash = '#/doctor'; });
  await expect(page.locator('.doc-follow')).toHaveCount(2);
  await expect(page.locator('.doc-follow').first()).toContainText('Continue Pip’s check-up');
  await expect(page.locator('.doc-plant', { hasText: 'Pip' })).toContainText('Follow-up due');
  await page.locator('.doc-follow').first().click();
  await expect(page).toHaveURL(/#\/doctor\/result/);
  expect(errors).toEqual([]);
});

test('no swipe hint, and never the word "null" where it used to be (1.22)', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Thirsty', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-05-01' }] }]);
  for (const day of ['10', '11', '12', '13']) {
    await setTime(page, `2027-06-${day}T09:00`);
    await page.evaluate(() => { state.renderedDay = null; render(false); });
    await expect(page.locator('.swipe-tip')).toHaveCount(0);
    expect(await page.locator('main').innerText()).not.toMatch(/\bnull\b|undefined/); // before 1.22 the 4th day printed "null" above the list
  }
  expect(errors).toEqual([]);
});

test('shelf names: full names when they fit; otherwise a tap shows the name in a bubble and a second tap opens it', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const plant = name => ({ name, waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-08' }] });
  await seed(page, [plant('Spider Plant'), plant('Zebra plant')]);
  await expect(page.locator('.shelf')).not.toHaveClass(/names-hidden/);
  for (const el of await page.locator('.shelf-name').all()) expect(await el.evaluate(n => n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight + 1)).toBe(true);
  await expect(page.locator('.shelf-name')).toHaveText(['Spider Plant', 'Zebra plant']);
  await seed(page, ['Monty', 'Penny', 'Fern', 'Sid', 'Goldie', 'Pip'].map(plant));
  await expect(page.locator('.shelf')).toHaveClass(/names-hidden/);
  const pot = page.locator('.shelf-pot', { hasText: 'Monty' });
  await pot.click();
  await expect(page.locator('.shelf-bubble:not(.leaving)')).toHaveText('Monty');
  expect(await page.evaluate(() => location.hash)).not.toContain('#/plant/');
  await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));
  const [b, p] = await Promise.all([page.locator('.shelf-bubble:not(.leaving)').boundingBox(), pot.locator('.potwrap').boundingBox()]);
  expect(Math.abs((b.x + b.width / 2) - (p.x + p.width / 2))).toBeLessThan(2);   // centered over the pot
  expect(b.y + b.height).toBeLessThanOrEqual(p.y);
  await page.locator('.shelf-pot', { hasText: 'Penny' }).click();                 // another pot moves the bubble
  await expect(page.locator('.shelf-bubble:not(.leaving)')).toHaveText('Penny');
  await expect(page.locator('.shelf-bubble:not(.leaving)')).toHaveCount(1);
  await page.locator('.shelf-pot', { hasText: 'Penny' }).click();                 // second tap opens it
  await expect(page.locator('.detail-head h1')).toHaveText('Penny');
  await page.goBack();
  await page.locator('.shelf-pot', { hasText: 'Sid' }).focus();
  await page.keyboard.press('Enter');                                              // keyboard: straight to the plant
  await expect(page.locator('.detail-head h1')).toHaveText('Sid');
  expect(errors).toEqual([]);
});

test('unknown last watering: Check soil asks roughly when, logs it, and the ? leaves the pot', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Spider Plant', waterEveryDays: 7, acquiredDate: '2027-06-01', waterUnknown: true, log: [] }]);
  await expect(page.locator('.shelf-pot text')).toHaveText('?');
  await page.locator('.row', { hasText: 'Spider Plant' }).getByRole('button', { name: 'Check soil' }).click();
  await expect(page.locator('#dialog')).toContainText('How does Spider Plant’s soil feel?'); // 1.22: one question at a time
  await expect(page.locator('#dialog [type=submit]')).toHaveCount(0);                         // a tap answers it: no Save
  await page.locator('#dialog .choice-btn', { hasText: 'Not sure' }).click();
  await expect(page.locator('#dialog')).toContainText('when you last watered it?');
  await page.locator('#dialog .choice-btn', { hasText: '3 days ago' }).click();
  await expect.poll(() => page.evaluate(id => byId(id).log.map(e => e.type + ' ' + e.date), id)).toEqual(['water 2027-06-07']);
  await expect(page.locator('.shelf-pot text')).toHaveCount(0);
  await expect(page.locator('#toast')).toContainText('Undo');
  expect(errors).toEqual([]);
});
