const { test, expect, boot, seed, noHScroll } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

async function start(page) {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/plants' });
}
const choose = (page, name) => page.locator('.collection-sheet').getByRole('button', { name, exact: true }).click();
const button = (page, name) => page.getByRole('button', { name, exact: true }).click();

test('empty collection has three working add paths @webkit', async ({ page, errors }) => {
  await start(page);
  await button(page, 'Add your first plant');
  // 1.24.1: the sheet floats clear of every screen edge, round on all corners, solid (nothing shows through)
  const look = await page.locator('.collection-sheet').evaluate(async el => { await Promise.all(el.getAnimations().map(x => x.finished)); const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return { left: r.left, right: innerWidth - r.right, bottom: innerHeight - r.bottom, radius: cs.borderBottomLeftRadius, top: cs.borderTopRightRadius, filter: cs.backdropFilter, alpha: cs.backgroundColor }; });
  expect(look.left).toBeGreaterThanOrEqual(8); expect(look.right).toBeGreaterThanOrEqual(8); expect(look.bottom).toBeGreaterThanOrEqual(8);
  expect(look.radius).toBe(look.top); expect(parseFloat(look.radius)).toBeGreaterThanOrEqual(24);
  expect(look.filter).toBe('none'); expect(look.alpha).toMatch(/^rgb\(/);
  await expect(page.locator('.collection-sheet .sheet-choice').first()).toHaveAccessibleDescription('Take a photo to find its name');
  await choose(page, 'Identify with camera');
  await expect(page).toHaveURL(/#\/scan/);
  await page.goBack();
  for (const [label, field] of [['Search plant library', '#f-species'], ['Add manually', '#f-name']]) {
    await button(page, 'Add your first plant'); // 1.20: Home's empty state opens the same three add paths
    await choose(page, label);
    await expect(page.locator(field)).toBeFocused();
    await page.goBack();
  }
  expect(errors).toEqual([]);
});

test('search, room, sort, recovery and favorites through reload @webkit', async ({ page, errors }) => {
  await start(page);
  await seed(page, [{name:'Monty',speciesKey:'monstera',room:'Living room',waterEveryDays:7,feedEveryDays:30,acquiredDate:'2027-05-11',log:[{type:'water',date:'2027-06-03'}],checkups:[{id:'c1',date:'2027-06-01',symptoms:['yellow'],answers:{soil:'wet'},topCause:'overwater',ranked:['overwater'],followUp:'2027-06-10'}]}, { name: 'Aloe', room: 'Living room', acquiredDate: '2027-06-09' },
    { name: 'ZZ', room: 'Office', acquiredDate: '2027-06-10' }]);
  const names = page.locator('.card-name');
  await expect(names).toHaveText(['Aloe', 'Monty', 'ZZ']);
  // 1.22: three plants need no search, sort, view switch or room chips; Add has its word. From 9 plants they appear.
  await expect(page.locator('.collection-tools, .room-strip, .layout-toggle')).toHaveCount(0);
  await expect(page.locator('.collection-add')).toHaveText('Add plant');
  await seed(page, Array.from({ length: 6 }, (_, i) => ({ name: 'Extra ' + i, archived: { date: '2027-06-01', reason: 'gifted' } }))); // 9 in all; the archive keeps the lists below as they were
  await expect(page.locator('.collection-tools')).toBeVisible();
  await expect(names).toHaveText(['Aloe', 'Monty', 'ZZ']);
  await button(page, 'Sort and filter');
  await choose(page, 'Recently added');
  await expect(names.first()).toHaveText('ZZ');
  await button(page, 'Living room');
  await button(page, 'List view');
  await button(page, 'Sort and filter');
  await choose(page, 'Next watering');
  await expect(names).toHaveText(['Monty', 'Aloe']);
  await button(page, 'Actions for Monty');
  await choose(page, 'Add to favorites');
  await expect(page.locator('.marked')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('.compact-list .card-name')).toHaveText(['Monty', 'Aloe']);
  await expect(page.locator('.marked')).toHaveCount(1);
  for (const filter of ['Favorites', 'Recovering', 'Needs care']) {
    await button(page, 'Sort and filter');
    await choose(page, filter);
    await expect(names).toHaveText(['Monty']);
  }
  await page.fill('#plant-search', 'absent');
  await button(page, 'Clear filters');
  await expect(names).toHaveCount(3);
  await page.fill('#plant-search', 'Mont');
  await expect(names).toHaveText(['Monty']);
  await page.setViewportSize({ width: 320, height: 680 });
  expect(await noHScroll(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('batches, full collection search, return position and long press @webkit', async ({ page, errors }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await start(page);
  await seed(page, Array.from({ length: 90 }, (_, i) => ({ name: 'Plant ' + i, room: 'Room ' + (i % 12) })));
  await expect(page.locator('.card')).toHaveCount(24);
  await page.fill('#plant-search', 'Plant 89');
  await expect(page.locator('.card-name')).toHaveText(['Plant 89']);
  await page.fill('#plant-search', '');
  await page.locator('.card').nth(23).scrollIntoViewIfNeeded();
  await expect(page.locator('.card').nth(35)).toBeAttached();
  const card = page.locator('.card').nth(34);
  await card.evaluate(el => el.scrollIntoView({ block: 'center' }));
  const y = await card.evaluate(el => el.getBoundingClientRect().top);
  await card.click();
  await expect(page.locator('.detail')).toBeVisible();
  await page.goBack();
  await expect(card).toBeInViewport();
  expect(Math.abs(await card.evaluate(el => el.getBoundingClientRect().top) - y)).toBeLessThan(3);
  await card.click({ delay: 650 });
  await expect(page.locator('.collection-sheet')).toBeVisible();
  await choose(page, 'Water');
  await expect(page.locator('.collection-sheet')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => state.plants[34].log.length)).toBe(1);
  expect(errors).toEqual([]);
});

test('quick actions reach care, photo editor and doctor @webkit', async ({ page, errors }) => {
  await start(page);
  await seed(page, [{ name: 'Pip' }]);
  await button(page, 'Actions for Pip');
  await choose(page, 'Feed');
  await expect(page.getByText('Undo', { exact: true })).toBeVisible();
  await page.getByText('Undo', { exact: true }).click();
  await expect.poll(() => page.evaluate(() => state.plants[0].log.length)).toBe(0);
  for (const [action, target] of [['Add cover photo', '#photo-select'], ['Edit plant', '#f-name'], ['Start check-up', '.doctor']]) {
    await button(page, 'Actions for Pip');
    await choose(page, action);
    await expect(page.locator(target)).toBeVisible();
    if (action === 'Add cover photo') await expect(page.locator(target)).toBeInViewport();
    await page.goBack();
  }
  expect(errors).toEqual([]);
});


test('grid loads full photos lazily and list uses the smaller thumbnail @webkit', async ({ page, errors }) => {
  await start(page);
  await seed(page, [{ name: 'Fern' }]);
  await button(page, 'Actions for Fern');
  await choose(page, 'Add cover photo');
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800; canvas.height = 640;
    canvas.getContext('2d').fillRect(0, 0, 800, 640);
    return canvas.toDataURL().split(',')[1];
  });
  await page.setInputFiles('#f-lib', { name: 'fern.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.locator('.photo-prev img')).toBeVisible();
  await page.click('.sheet-head button[type=submit]');
  await expect(page.locator('.detail')).toBeVisible();
  await page.click('[data-tab=today]');
  const photo = page.locator('.card-img');
  await expect(photo).toHaveAttribute('loading', 'lazy');
  await expect.poll(() => photo.evaluate(img => img.naturalWidth)).toBe(600);
  await page.evaluate(() => { state.filter.layout = 'list'; render(false); }); // 1.22: one plant shows no view switch; a saved list view still applies
  await expect(page.locator('.layout-toggle')).toBeVisible();
  await photo.scrollIntoViewIfNeeded(); // photos load as they near the screen; Home can put the card below the fold
  await expect.poll(() => photo.evaluate(img => img.naturalWidth)).toBe(160);
  expect(errors).toEqual([]);
});

test('Delete plant asks first, handles write errors and removes only the selected plant @webkit', async ({ page }) => {
  await start(page);
  await seed(page, [{ name: 'Pip' }, { name: 'Fern' }]);
  const open = async () => {
    await button(page, 'Actions for Pip');
    await choose(page, 'Delete plant');
    await expect(page.locator('#dialog')).toContainText('Delete Pip?');
  };
  const confirm = () => page.locator('#dialog').getByRole('button', { name: 'Delete plant' }).click();
  await open();
  await page.locator('#dialog').getByText('Cancel').click();
  await expect(page.locator('.card')).toHaveCount(2);
  await page.evaluate(() => { window.deleteOriginal = DB.deletePlantAndPhotos; DB.deletePlantAndPhotos = async () => { throw new Error('write failed'); }; });
  await open();
  await confirm();
  await expect(page.locator('#toast')).toContainText('Couldn’t delete Pip');
  await expect(page.locator('.card')).toHaveCount(2);
  await page.evaluate(() => { DB.deletePlantAndPhotos = window.deleteOriginal; });
  await open();
  await confirm();
  await expect(page.locator('.card-name')).toHaveText(['Fern']);
  await page.reload();
  await expect(page.locator('.card-name')).toHaveText(['Fern']);
});

test('profile and all edit steps expose the same confirmed deletion @webkit', async ({ page }) => {
  await start(page);
  await seed(page, [{ name: 'Pip' }]);
  await page.click('.card');
  await page.click('.detail-bar a:last-child');
  for (const step of ['Customize', 'Identify', 'Care']) {
    await button(page, step);
    await expect(page.locator('.delete-plant')).toBeVisible();
  }
  await page.click('.delete-plant');
  await expect(page.locator('#dialog')).toContainText('Delete Pip?');
  await page.locator('#dialog').getByText('Cancel').click();
  await page.click('.sheet-head .link-btn');
  await page.click('.profile-more summary');
  await expect(page.locator('.profile-more .delete-plant, .profile-more .archive-plant')).toHaveCount(0); // 1.18.4: Edit and the card menu have them
  await page.click('.detail-bar a[href^="#/edit/"]');
  await page.click('.delete-plant');
  await page.locator('#dialog').getByRole('button', { name: 'Delete plant' }).click();
  await expect(page.locator('.empty')).toBeVisible();
});
