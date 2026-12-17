// 1.22 "Easy to use" (Logan: as simple as Apple's apps, for any age): one next step per screen, controls only when
// they are needed, everyday words. Add plant and the soil sheet have their own checks in add-plant / soil-checks.
const { test, expect, boot, seed, noHScroll, addCare } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

test('Add plant: three steps in order, Back steps back, the name is asked for where it is typed @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/add' });
  const count = page.locator('.add-count .doc-step-label'), leave = page.locator('.sheet-head .link-btn');
  await expect(count).toHaveText('Step 1 of 3');
  await expect(leave).toHaveText('Cancel');
  await expect(page.locator('.add-step')).toHaveCount(0);                       // no tabs to tap out of order
  await expect(page.locator('.species-opt')).toHaveCount(12);                   // common plants before any typing
  await page.fill('#f-species', 'zzzz');
  await expect(page.locator('.species-none')).toContainText('I don’t know what it is');
  await page.fill('#f-species', '');
  await page.getByRole('button', { name: 'Snake plant' }).click();
  await expect(count).toHaveText('Step 2 of 3');
  await expect(page.locator('#f-name')).toHaveValue('Snake plant');             // nothing to type to carry on
  await page.fill('#f-name', '');
  await addCare(page);
  await expect(count).toHaveText('Step 2 of 3');                                // stays, and says why, here
  await expect(page.locator('#f-name-err')).toBeVisible();
  await page.fill('#f-name', 'Sid');
  await addCare(page);
  await expect(count).toHaveText('Step 3 of 3');
  await expect(page.locator('.add-stage:visible h2')).toHaveText('Watering Sid');
  await expect(page.locator('#f-water-choice input:checked')).toHaveValue('unknown');
  await expect(page.locator('#f-light input:checked')).toHaveValue(await page.evaluate(() => CARE_BY_KEY['snake-plant'].light));
  await expect(page.locator('#f-feed')).toBeHidden();                           // feeding and notes wait under More options
  const days = Number(await page.locator('#f-water').inputValue());
  await page.getByRole('button', { name: 'Increase watering interval' }).click();
  await expect(page.locator('#f-water')).toHaveValue(String(days + 1));
  await page.locator('#f-water-choice input[value=yesterday]').check();
  expect(await noHScroll(page)).toBe(true);
  await leave.click();
  await expect(count).toHaveText('Step 2 of 3');
  await addCare(page);
  await page.getByRole('button', { name: 'Add to my windowsill' }).click();
  await page.waitForSelector('.detail-head');
  expect(await page.evaluate(() => { const p = state.plants[0]; return [p.name, p.speciesKey, p.waterEveryDays, p.log]; }))
    .toEqual(['Sid', 'snake-plant', days + 1, [{ type: 'water', date: '2027-06-09' }]]);
  expect(errors).toEqual([]);
});

test('"Check soil" is the big button wherever the app says to check the soil; Water stays one tap away', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Mystery', waterUnknown: true, acquiredDate: '2027-06-01' }]);
  const row = page.locator('.care-list .row');
  await expect(row.locator('.btn')).toHaveText('Check soil');
  await expect(row.locator('.row-extra .link-btn')).toHaveText('Water');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  const card = page.locator('.water-card');
  await expect(card.locator('.primary-action')).toHaveText('Check soil');
  await card.locator('.water-instead').click();
  await expect.poll(() => page.evaluate(id => byId(id).log, id)).toEqual([{ type: 'water', date: '2027-06-10' }]);
  expect(errors).toEqual([]);
});

test('a small windowsill shows no list tools or history filters; taps are 44px; Undo stays 8 seconds', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Fern', room: 'Kitchen', waterEveryDays: 7, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-01' }] },
    { name: 'Ivy', room: 'Hall', waterEveryDays: 7, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-02' }] }]);
  await expect(page.locator('#plant-search, .room-strip, .layout-toggle')).toHaveCount(0);
  await expect(page.locator('.care-ring')).toHaveText('0 of 2');
  const short = await page.evaluate(() => [...document.querySelectorAll('.care-list button, .home-plants button')]
    .filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.className + ' ' + b.textContent));
  expect(short).toEqual([]);
  await page.getByRole('button', { name: 'Water Fern' }).click();
  await page.clock.runFor(6000);
  await expect(page.locator('#toast button')).toHaveText('Undo');                // 5 seconds was short
  await page.clock.runFor(3500);
  await expect(page.locator('#toast')).toBeHidden();
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.locator('.profile-tabs button', { hasText: 'History' }).click();
  await expect(page.locator('.history .tl-item')).toHaveCount(2);
  await expect(page.locator('.history input[type=search], .history-kinds')).toHaveCount(2);
  for (const tool of await page.locator('.history input[type=search], .history-kinds').all()) await expect(tool).toBeHidden();
  expect(errors).toEqual([]);
});

test('Plant doctor result leads with one action; Settings speaks plainly and Erase all data still asks twice', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Fern', speciesKey: 'boston-fern', acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-08' }] }]);
  await page.evaluate(id => { location.hash = '#/doctor/plant/' + id; }, id);
  await page.locator('.sym-tile', { hasText: 'Yellow leaves' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/doctor/ask');
  for (let i = 0; i < 6 && (await page.evaluate(() => location.hash)) === '#/doctor/ask'; i++) { await page.locator('.chip', { hasText: 'Not sure' }).click(); await page.clock.runFor(700); }
  await page.waitForURL(/doctor\/result/);
  await expect(page.locator('#h-act')).toHaveText('What to do now');
  await expect(page.getByRole('button', { name: 'Remind me to re-check' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log what I did' })).toBeHidden();
  await page.locator('.doc-more-acts summary').click();
  await expect(page.getByRole('button', { name: 'Log what I did' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change watering schedule' })).toBeVisible();

  await page.evaluate(() => { location.hash = '#/settings'; });
  const text = await page.locator('.view.settings').innerText();
  for (const old of ['Hemisphere', 'Export', 'Import', 'CSV', 'Reset everything']) expect(text).not.toContain(old);
  await page.evaluate(() => document.querySelectorAll('.settings details').forEach(d => { d.open = true; }));
  const open = await page.locator('.view.settings').innerText();
  for (const old of ['Hemisphere', 'Export backup', 'Import backup', 'CSV', '30%']) expect(open).not.toContain(old);
  await page.locator('.pref-erase').click();
  await expect(page.locator('#dialog')).toContainText('Erase all data?');
  await page.locator('#dialog [type=submit]').click();
  await expect(page.locator('#dlg-err')).toContainText('Type ERASE');
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(await page.evaluate(() => state.plants.length)).toBe(1);
  expect(errors).toEqual([]);
});
