const { test, expect, boot, seed } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

async function editor(page, context) {
  await boot(page, { hash: '#/plants' });
  const [id] = await seed(page, [{ name: 'Mint', room: 'Kitchen' }]);
  const other = await context.newPage();
  await boot(other, { hash: '#/edit/' + id });
  await other.fill('#f-name', 'Peppermint');
  return { id, other };
}

test('an old editor cannot recreate a deleted plant @webkit', async ({ page, context }) => {
  const { other } = await editor(page, context);
  await page.click('.plant-more');
  await page.click('.collection-sheet .delete-plant');
  await page.locator('#dialog').getByText('Delete plant', { exact: true }).click();
  await page.waitForSelector('.empty');
  await other.click('.sheet-head [type=submit]');
  await expect(other.locator('.empty')).toBeVisible();
  expect(await page.evaluate(() => DB.allPlants())).toEqual([]);
});

test('a stale edit preserves concurrent care, favorites and independent fields @webkit', async ({ page, context }) => {
  const { other } = await editor(page, context);
  await page.evaluate(async () => {
    const p = state.plants[0];
    p.room = 'Window';
    p.favorite = true;
    p.log.push({ type: 'note', date: todayKey(), text: 'New leaves' });
    await savePlant(p);
  });
  await other.click('.sheet-head [type=submit]');
  await other.waitForSelector('.detail');
  const [plant] = await other.evaluate(() => DB.allPlants());
  expect(plant).toMatchObject({ name: 'Peppermint', room: 'Window', favorite: true });
  expect(plant.log.at(-1).text).toBe('New leaves');
});

test('two windows editing the same field cannot silently overwrite each other @webkit', async ({ page, context }) => {
  const { other } = await editor(page, context);
  await page.evaluate(() => savePlant({ ...state.plants[0], name: 'Spearmint' }));
  await other.click('.sheet-head [type=submit]');
  await expect(other.locator('#toast')).toContainText('changed in another window');
  await expect(other.locator('#f-name')).toHaveValue('Peppermint');
  expect(await page.evaluate(async () => (await DB.allPlants())[0].name)).toBe('Spearmint');
});

test('failed color save keeps the previous reading and allows a retry @webkit', async ({ page }) => {
  await boot(page);
  const [id] = await seed(page, [{ name: 'Mint' }]);
  await page.evaluate(id => { location.hash = '#/scan/' + id; }, id);
  await page.waitForSelector('.scan');
  const before = await page.evaluate(async () => {
    const original = DB.putPlantAndPhotos;
    DB.putPlantAndPhotos = async () => { throw new Error('storage full'); };
    const c = { plant: .95, green: .7, yellow: .3, brown: 0, pale: 0 };
    try { await saveHealth(c); } finally { DB.putPlantAndPhotos = original; }
    return [state.plants[0].health, (await DB.allPlants())[0].health];
  });
  expect(before).toEqual([[], []]);
  await expect(page.locator('#toast')).toContainText('Couldn’t save');
  await page.evaluate(() => saveHealth({ plant: .95, green: .7, yellow: .3, brown: 0, pale: 0 }));
  await page.waitForSelector('.detail');
  expect(await page.evaluate(async () => (await DB.allPlants())[0].health[0].green)).toBe(70);
});

test('Today loads upcoming art on demand, keeps unchanged rows and protects bulk watering @webkit', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, Array.from({ length: 50 }, (_, i) => ({
    name: 'Fern ' + i, acquiredDate: '2027-05-01', waterEveryDays: 7
  })));
  const last = page.locator('.shelf-pot').last();
  await expect(last.locator('.pending-art')).toHaveCount(1);
  await last.scrollIntoViewIfNeeded();
  await expect(last.locator('svg')).toBeVisible();
  await page.evaluate(() => { window.retained = document.querySelectorAll('.care-list .row')[1]; });
  await page.locator('.row .water').first().click();
  await expect(page.locator('.row .water')).toHaveCount(49);
  expect(await page.evaluate(() => window.retained.isConnected)).toBe(true);
  await page.evaluate(async () => {
    const due = state.plants.filter(p => daysUntil(p) <= 0);
    await Promise.all([waterAll(due), logAction(due[0], 'water')]);
  });
  await expect(page.locator('.care-list')).toHaveCount(0);
  expect(await page.evaluate(() => state.plants.every(p => p.log.length === 1))).toBe(true);
  await page.click('.toast-btn');
  await expect(page.locator('.row .water')).toHaveCount(49);
  await page.locator('.row .water').last().scrollIntoViewIfNeeded();
  await expect(page.locator('.care-list .thumb svg').last()).toBeVisible();
});

test('search retains matching cards on each keystroke @webkit', async ({ page }) => {
  await boot(page, { hash: '#/plants' });
  await seed(page, [{ name: 'Fern' }, { name: 'Mint' }, ...Array.from({ length: 7 }, (_, i) => ({ name: 'Pot ' + i }))]); // 1.22: search shows from 9 plants
  await page.evaluate(() => { window.first = document.querySelector('.card'); });
  await page.fill('#plant-search', 'fe');
  await expect(page.locator('.card-name')).toHaveText('Fern');
  expect(await page.evaluate(() => window.first === document.querySelector('.card'))).toBe(true);
  await page.fill('#plant-search', '');
  await expect(page.locator('.card-name')).toHaveText(['Fern', 'Mint', ...Array.from({ length: 7 }, (_, i) => 'Pot ' + i)]);
});

test('a filtered offscreen card draws when it becomes visible in either layout @webkit', async ({ page }) => {
  await boot(page, { hash: '#/plants' });
  await seed(page, Array.from({ length: 24 }, (_, i) => ({ name: 'Jade ' + i })));
  const target = page.locator('.card', { hasText: 'Jade 23' });
  await expect(target.locator('.pending-art')).toHaveCount(1);
  await page.fill('#plant-search', 'Jade 23');
  await expect(target.locator('.card-pot svg')).toBeVisible();
  await page.fill('#plant-search', '');
  await page.getByRole('button', { name: 'List view' }).click();
  await target.scrollIntoViewIfNeeded();
  await expect(target.locator('.card-pot svg')).toBeVisible();
});

test('bulk save indicates progress, prevents duplicates and recovers after failure @webkit', async ({ page }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, ['A', 'B'].map(name => ({ name, acquiredDate: '2027-04-01' })));
  await page.evaluate(() => {
    const put = DB.putPlants.bind(DB);
    DB.putPlants = () => new Promise((resolve, reject) => {
      window.failBulk = () => { DB.putPlants = put; reject(new Error('storage full')); };
    });
  });
  await page.click('.water-all');
  await expect(page.locator('.water-all')).toBeDisabled();
  await expect(page.locator('.water-all')).toHaveText('Saving…');
  await expect(page.locator('.care-ring.finished')).toHaveCount(0);
  await page.evaluate(() => window.failBulk());
  await expect(page.locator('.water-all')).toBeEnabled();
  await expect(page.locator('.care-list .row')).toHaveCount(2);
  expect(await page.evaluate(() => state.plants.every(p => !p.log.length))).toBe(true);
  await page.click('.water-all');
  await expect(page.locator('.care-list')).toHaveCount(0);
});
