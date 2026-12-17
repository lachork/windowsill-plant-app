// 1.19.1: plant page clarity (labels, one icon per meaning, Care order, History sheet, pot bubble, first-visit tip)
// and "stay in the area you're in": only a tab tap changes the bottom tab, Back returns to where she was.
const { test, expect, boot, seed } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });
const tabOn = page => page.locator('.tabbar a[aria-current=page]');
const PLANT = { name: 'Monty', speciesKey: 'monstera', room: 'Office', light: 'bright indirect', waterEveryDays: 7, acquiredDate: '2027-01-01',
  log: [{ type: 'water', date: '2027-06-08' }, { type: 'mist', date: '2027-06-09' }] };

test('a plant opened from Today stays under Today, and Back returns there', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [PLANT]);
  await page.evaluate(() => { location.hash = '#/today'; });
  await expect(tabOn(page)).toHaveAttribute('data-tab', 'today');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.waitForSelector('.profile-stats');
  await expect(tabOn(page)).toHaveAttribute('data-tab', 'today');
  await expect(page.locator('.detail-bar a').first()).toHaveAttribute('aria-label', 'Back to Home'); // 1.22: the tab is called Home
  // Edit and save comes back to the plant without leaving a second copy of it behind
  await page.locator('.detail-bar .text-btn').click();
  await page.waitForSelector('#f-name');
  await expect(page.locator('.tabbar')).toBeHidden(); // the edit sheet hides the bar
  await page.locator('#f-name').fill('Monty 2');
  await page.locator('.sheet .btn.primary[type=submit], .sheet button[type=submit]').first().click();
  await expect(page.locator('h1')).toHaveText('Monty 2');
  await expect(tabOn(page)).toHaveAttribute('data-tab', 'today');
  await page.locator('.detail-bar a').first().click();
  await expect(page).toHaveURL(/#\/today$/);
  await expect(tabOn(page)).toHaveAttribute('data-tab', 'today');
  // A tab tap still moves her
  await page.click('[data-tab=settings]');
  await expect(tabOn(page)).toHaveAttribute('data-tab', 'settings');
  await page.click('[data-tab=today]');
  await page.locator('.card').first().click();
  await expect(tabOn(page)).toHaveAttribute('data-tab', 'today');
  await page.goBack();
  await expect(page).toHaveURL(/#\/today$/);
  expect(errors).toEqual([]);
});

test('a check-up started on a plant stays under Home and "Back to" returns to the plant page', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [PLANT]);
  await page.evaluate(() => { location.hash = '#/plants'; });
  await page.locator('.card').first().click();
  await page.waitForSelector('.profile-stats');
  const depth = await page.evaluate(() => history.length);
  await page.click('.doctor-row');
  await page.waitForSelector('.sym-tile');
  await expect(tabOn(page)).toHaveAttribute('data-tab', 'today');
  await page.click('.sym-tile[data-key=yellow]');
  await page.click('.doc-next');
  await page.waitForSelector('.q-card');
  await page.evaluate(() => finishCheckup());
  await expect(page).toHaveURL(/#\/doctor\/result$/);
  await expect(tabOn(page)).toHaveAttribute('data-tab', 'today');
  await page.getByRole('link', { name: 'Back to Monty' }).click();
  await expect(page).toHaveURL(new RegExp('#/plant/' + id + '$'));
  await expect(tabOn(page)).toHaveAttribute('data-tab', 'today');
  await page.locator('.detail-bar a').first().click();
  await expect(page).toHaveURL(/#\/plants$/);
  expect(await page.evaluate(() => history.length)).toBeGreaterThanOrEqual(depth);
  expect(errors).toEqual([]);
});

test('plant page names: Edit, Log care, Log an earlier day, notepad Note, sun light, Care order, °F first', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [PLANT]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await expect(page.locator('.detail-bar .text-btn')).toHaveText('Edit');
  await expect(page.locator('.detail-bar .text-btn')).toHaveAttribute('aria-label', 'Edit Monty');
  await expect(page.locator('#h-log')).toHaveText('Log care');
  await expect(page.locator('.profile-actions')).toContainText('Did something for Monty? Tap it to log it.');
  await page.click('.profile-more summary');
  await expect(page.locator('.profile-more')).toContainText('Log an earlier day');
  await expect(page.locator('.profile-more')).not.toContainText('Identify again');
  expect(await page.evaluate(() => ICONS.note !== ICONS.edit && ICONS.note.includes('h5'))).toBe(true);
  await expect(page.locator('.fact-sun')).toHaveCount(1);
  await page.getByRole('tab', { name: 'Care' }).click();
  await expect(page.locator('#profile-panel h2')).toHaveText(['Your plant', 'Care guide']);
  await expect(page.locator('.care').first()).toContainText('Monstera (Monstera deliciosa)');
  await expect(page.getByRole('button', { name: 'Not right? Identify again' })).toBeVisible();
  await expect(page.locator('.care').last()).toContainText('°F (');
  expect(await page.evaluate(() => fahrenheitFirst('15–30 °C (60–85 °F). Keep above 10 °C (50 °F).'))).toBe('60–85 °F (15–30 °C). Keep above 50 °F (10 °C).');
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page.getByRole('link', { name: 'Check leaf color' })).toBeVisible();
  await expect(page.locator('#h-cal')).toHaveText('Last 12 weeks');
  expect(errors).toEqual([]);
});

test('history rows: one button opens Change / Delete', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [PLANT]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page.locator('.tl-item .icon-btn')).toHaveCount(2); // one per row, no pencil + trash pair
  await page.locator('.tl-mist').click({ position: { x: 120, y: 20 } }); // anywhere on the row
  const sheet = page.locator('.collection-sheet');
  await expect(sheet.locator('h2')).toHaveText('Misted · Jun 9');
  await sheet.getByRole('button', { name: 'Delete entry' }).click();
  await page.click('dialog[open] .danger');
  await expect(page.locator('#toast')).toContainText('Entry deleted');
  await expect(page.locator('.tl-mist')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('tap the pot: a bubble says what the bar means', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [a, b] = await seed(page, [PLANT, { name: 'New', waterEveryDays: 7, acquiredDate: '2027-06-01', waterUnknown: true }]); // "not sure" when added: the pot shows "?"
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, a);
  await page.click('button.detail-pot');
  await expect(page.locator('.pot-tip')).toHaveText('The blue bar: 5 days left until the next soil check.');
  await page.click('button.detail-pot');
  await expect(page.locator('.pot-tip')).toBeHidden();
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, b);
  await page.click('button.detail-pot');
  await expect(page.locator('.pot-tip')).toHaveText('The question mark means no watering is logged yet.');
  expect(errors).toEqual([]);
});

test('first-visit tip shows once, Got it is remembered', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', tip: true });
  const [id] = await seed(page, [PLANT]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await expect(page.locator('.page-tip')).toContainText('Tap Water when you water');
  // 1.22: one line under the water card (four bullets used to push the card down)
  expect(await page.evaluate(() => document.querySelector('.page-tip').getBoundingClientRect().top > document.querySelector('.water-card').getBoundingClientRect().bottom - 1)).toBe(true);
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('.page-tip')).toHaveCount(0);
  await page.reload();
  await page.waitForSelector('.profile-stats');
  await expect(page.locator('.page-tip')).toHaveCount(0);
  expect(errors).toEqual([]);
});
