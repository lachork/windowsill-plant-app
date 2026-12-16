const { test, expect, boot, seed, noHScroll } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });
const time = '2027-06-10T09:00';

test('a deleted plant stays deleted when a second window completes Doctor @webkit', async ({ page, context, errors }) => {
  await boot(page, { time });
  const [id] = await seed(page, [{ name: 'Mint' }]);
  const other = await context.newPage();
  await boot(other, { time, hash: '#/doctor' });
  await other.click('.doc-plant');
  await other.click('.sym-tile[data-key=yellow]');
  await other.click('.doc-next');
  await other.waitForSelector('.q-card');
  await page.evaluate(id => DB.deletePlantAndPhotos(id), id);
  await other.evaluate(() => finishCheckup());
  await expect(other).toHaveURL(/#\/doctor/); // 1.19.1: stays in Plant doctor
  await expect(other.locator('#toast')).toContainText('deleted');
  expect(await other.evaluate(() => DB.allPlants())).toEqual([]);
});

test('stale photo, log, bulk and delete writes do not overwrite newer data @webkit', async ({ page, errors }) => {
  await boot(page, { time });
  await seed(page, [{ name: 'Mint' }, { name: 'Fern' }]);
  expect(await page.evaluate(async () => {
    const [a, b] = state.plants.map(p => structuredClone(p));
    await savePlant({ ...a, name: 'Fresh' });
    const failures = [];
    for (const run of [
      () => DB.putPlantAndPhotos(a, [{ id: 'lost', plantId: a.id, blob: new Blob(['x']) }]),
      () => savePlant(a), () => DB.putPlants([{ ...b, name: 'Changed' }, a]),
      () => DB.deletePlantAndPhotos(a.id, a._rev)
    ]) {
      try { await run(); } catch (e) { failures.push(e.name); }
    }
    return [failures, (await DB.allPlants()).map(p => p.name).sort(), !!await DB.getPhoto('lost')];
  })).toEqual([Array(4).fill('InvalidStateError'), ['Fern', 'Fresh'], false]);
});

test('unknown last watering stays neutral through reload and first watering @webkit', async ({ page, errors }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await boot(page, { hash: '#/add', time });
  await page.getByRole('button', { name: 'Customize', exact: true }).click();
  await page.fill('#f-name', 'Mint');
  await page.getByRole('button', { name: 'Care', exact: true }).click();
  await expect(page.locator('#f-water-choice')).toHaveValue('unknown');
  expect(await noHScroll(page)).toBe(true);
  await page.click('.sheet-head [type=submit]');
  await page.waitForSelector('.detail');
  await page.reload();
  await expect(page.locator('.profile-stats')).toContainText('Last watering unknown');
  expect(await page.evaluate(() => state.plants[0].log)).toEqual([]);
  await page.evaluate(() => go('#/today'));
  await expect(page.locator('.care-list')).toContainText('Check soil first');
  await page.click('.care-list .btn.water');
  await expect.poll(() => page.evaluate(() => lastOf(state.plants[0], 'water'))).toBe('2027-06-10');
  await expect(page.locator('.care-list .btn.water')).toHaveCount(0);
});

for (const [choice, day] of [['today', '10'], ['yesterday', '09'], ['date', '05']]) {
  test('explicit last watering date — ' + choice, async ({ page, errors }) => {
    await boot(page, { time, hash: '#/add' });
    await page.getByRole('button', { name: 'Customize', exact: true }).click();
    await page.fill('#f-name', 'Mint');
    await page.getByRole('button', { name: 'Care', exact: true }).click();
    await page.selectOption('#f-water-choice', choice);
    if (choice === 'date') await page.fill('#f-last', '2027-06-05');
    await page.click('.sheet-head [type=submit]');
    await page.waitForSelector('.detail');
    expect(await page.evaluate(() => state.plants[0].log)).toEqual([{ type: 'water', date: '2027-06-' + day }]);
  });
}

test('backup leaves out a missing or unreadable photo, names it, and clears missing ones (1.15.14) @webkit', async ({ page, errors }) => {
  await boot(page, { time });
  await seed(page, [{ name: 'Mint' }]);
  await page.evaluate(() => { window.__saves = []; window.saveFile = async (name, type, blob) => { window.__saves.push(await blob.text()); return 'downloaded'; }; });
  const base = await page.evaluate(() => structuredClone(state.plants[0]));
  for (const fields of [{ photoId: 'gone' }, { thumbId: 'gone' }, { growth: [{ id: 'gone', date: base.acquiredDate }] }, { photo: 'data:image/png;base64,AA==' }]) {
    await page.evaluate(async fields => { const p = state.plants[0]; Object.assign(p, structuredClone(fields)); await savePlant(p); window.__run = exportJSON(); }, fields);
    await expect(page.locator('dialog[open]')).toContainText('Mint');
    await expect(page.locator('dialog[open]')).toContainText('The backup has everything else');
    await page.click('dialog[open] .btn.primary');
    await page.evaluate(() => window.__run);
    await page.evaluate(async () => { const p = state.plants[0]; Object.assign(p, { photoId: null, thumbId: null, photo: null, growth: [] }); await savePlant(p); });
  }
  const r = await page.evaluate(() => ({ n: window.__saves.length, backup: JSON.parse(window.__saves[0]), last: !!state.meta.lastBackup }));
  expect(r.n).toBe(4); expect(r.last).toBe(true);
  expect(r.backup.plants[0].name).toBe('Mint'); expect(r.backup.counts).toEqual({ plants: 1, photos: 0 });
});

test('a missing profile photo is cleared from the plant after the backup (repair)', async ({ page, errors }) => {
  await boot(page, { time });
  await seed(page, [{ name: 'Mint', photoId: 'gone', thumbId: 'gone-too', growth: [{ id: 'gone-g', date: '2026-01-01' }] }]);
  await page.evaluate(() => { window.saveFile = async () => 'downloaded'; window.__run = exportJSON(); });
  await page.click('dialog[open] .btn.primary');
  await page.evaluate(() => window.__run);
  expect(await page.evaluate(async () => { const p = await DB.getPlant(state.plants[0].id); return [p.photoId, p.thumbId, p.growth.length]; })).toEqual([null, null, 0]);
});

test('incomplete backup blocked before replacement @webkit', async ({ page, errors }) => {
  await boot(page, { time, hash: '#/settings' });
  await seed(page, [{ name: 'Original' }]);
  const data = { app: 'windowsill', plants: [{ name: 'Other' }], counts: { plants: 1, photos: 1 } };
  await page.setInputFiles('#s-import', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await expect(page.locator('#toast')).toContainText('incomplete');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await page.evaluate(async () => (await DB.allPlants())[0].name)).toBe('Original');
});

test('calendar uses recheck day and its seasonal interval @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-10-31T10:00' });
  await seed(page, [{ name: 'Fern', waterEveryDays: 10, acquiredDate: '2027-09-01' }]);
  const [changed, text] = await page.evaluate(async () => {
    Object.assign(state.settings, { hemisphere: 'north', winterMode: 'auto', calendarMode: 'plant' });
    const before = icsSignature();
    state.plants[0].snoozeUntil = '2027-11-02';
    let file;
    window.saveFile = async (n, t, content) => { file = content; return 'downloaded'; };
    await exportICS();
    return [before !== icsSignature(), file];
  });
  expect(changed).toBe(true);
  expect(text).toContain('DTSTART;VALUE=DATE:20271102');
  expect(text).toContain('INTERVAL=13');
});

test('badge counts all overdue care and clears on completion @webkit', async ({ page, errors }) => {
  await boot(page, { time });
  await seed(page, [{ name: 'Mint', acquiredDate: '2027-04-01', feedEveryDays: 7 }]);
  expect(await page.evaluate(() => {
    const p = state.plants[0], seen = [];
    p.checkups.push({ followUp: todayKey(), topCause: Object.keys(CAUSE_BY_KEY)[0], id: 'test', date: todayKey() });
    Object.defineProperties(navigator, {
      setAppBadge: { value: async n => seen.push(n) }, clearAppBadge: { value: async () => seen.push(0) }
    });
    render(false); updateBadge();
    const visible = document.querySelectorAll('.care-list > li').length;
    p.log.push({ type: 'water', date: todayKey() }, { type: 'feed', date: todayKey() });
    updateBadge();
    p.checkups[0].outcome = 'better'; updateBadge();
    return [seen, visible];
  })).toEqual([[3, 1, 0], 3]);
});

test('restore cannot replace edits made while the confirmation is open @webkit', async ({ page, context, errors }) => {
  await boot(page, { time, hash: '#/settings' });
  await seed(page, [{ name: 'Original' }]);
  const other = await context.newPage();
  await boot(other, { time });
  const data = { app: 'windowsill', plants: [{ name: 'Backup' }] };
  await page.setInputFiles('#s-import', { name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await page.waitForSelector('dialog[open]');
  await other.evaluate(() => savePlant({ ...state.plants[0], name: 'Edited' }));
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Nothing was replaced');
  expect(await page.evaluate(async () => (await DB.allPlants())[0].name)).toBe('Edited');
});

test('double finish and a failed Doctor save leave the original history intact @webkit', async ({ page, errors }) => {
  await boot(page, { time });
  await seed(page, [{ name: 'Mint' }]);
  expect(await page.evaluate(async () => {
    startCheckup(state.plants[0], ['yellow']);
    const put = DB.putPlant;
    DB.putPlant = async () => { throw new Error('full'); };
    try { await finishCheckup(); } finally { DB.putPlant = put; }
    const failed = [state.plants[0].checkups.length, !!state.doctor.result];
    await Promise.all([finishCheckup(), finishCheckup()]);
    return [failed, (await DB.allPlants())[0].checkups.length];
  })).toEqual([[0, false], 1]);
});

test('bulk watering excludes unknown plants and undo restores neutral state @webkit', async ({ page, errors }) => {
  await boot(page, { time });
  await seed(page, [{ name: 'Mint', waterUnknown: true }, { name: 'Fern', acquiredDate: '2027-05-01' }, { name: 'Ivy', acquiredDate: '2027-05-01' }]);
  await expect(page.locator('.water-all')).toHaveText('Water all (2)');
  await page.click('.water-all');
  await expect(page.locator('.care-list .row-name')).toHaveText(['Mint']);
  await page.click('.care-list .btn.water');
  await expect(page.locator('#toast')).toContainText('Watered Mint');
  await page.click('#toast button');
  await expect(page.locator('.care-list')).toContainText('Check soil first');
  expect(await page.evaluate(async () => (await DB.allPlants()).find(p => p.name === 'Mint').log)).toEqual([]);
});

test('100-photo restore writes bytes atomically and every image can be read back @webkit', async ({ page, errors }) => {
  await boot(page, { time, hash: '#/settings' });
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const photo = i => {
      ctx.fillStyle = 'hsl(' + i * 3 + ',60%,50%)';
      ctx.fillRect(0, 0, 64, 64);
      return canvas.toDataURL('image/jpeg');
    };
    const plants = Array.from({ length: 20 }, (_, i) => ({
      name: 'Plant ' + i, photo: photo(i * 5), thumb: photo(i * 5 + 1),
      growth: [2, 3, 4].map(j => ({ date: todayKey(), photo: photo(i * 5 + j) }))
    }));
    return { app: 'windowsill', counts: { plants: 20, photos: 100 }, plants };
  });
  await page.setInputFiles('#s-import', { name: 'gallery.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Imported 20 plants', { timeout: 20000 });
  await page.reload();
  await page.waitForSelector('main .view');
  const restored = await page.evaluate(async () => {
    const rows = await DB.run('photos', 'readonly', s => s.getAll());
    const urls = [];
    for (const row of rows) urls.push(await blobToDataURL((await DB.getPhoto(row.id)).blob));
    return [rows.every(r => r.bytes instanceof ArrayBuffer), urls.sort()];
  });
  expect(restored).toEqual([true, data.plants.flatMap(p => [p.photo, p.thumb, ...p.growth.map(g => g.photo)]).sort()]);
});
