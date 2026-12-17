// Data and storage: plant counts, hostile text, backups, migration from old versions, storage unavailable.
const { test, expect, boot, seed, noHScroll, serve, oldVersion, ROOT } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

const NASTY = ['<img src=x onerror="window.__xss=1">', 'Grandma\'s "enormous" variegated monstera & friends', 'נענע בחלון המטבח', '🌿🪴🌵 Spiky 🌵🪴🌿', 'A'.repeat(60)];
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

for (const n of [0, 1, 2, 50, 200]) {
  test(`${n} plants with hostile names render on every main route, no sideways scroll @webkit`, async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T09:00' });
    const ids = await seed(page, Array.from({ length: n }, (_, i) => ({ name: NASTY[i % NASTY.length] + (i > 4 ? ' ' + i : ''), room: NASTY[(i + 2) % NASTY.length].slice(0, 40), notes: NASTY.join(' ').repeat(3).slice(0, 500),
      waterEveryDays: 1 + (i % 12), acquiredDate: '2026-01-01', log: [{ type: 'water', date: '2027-06-0' + (1 + (i % 9)) }, { type: 'note', date: '2027-06-01', text: NASTY[0] }] })));
    for (const w of [360, 430]) {
      await page.setViewportSize({ width: w, height: 800 });
      for (const h of ['#/today', '#/plants', '#/settings', '#/sitter', ...(n ? [`#/plant/${ids[0]}`, `#/edit/${ids[0]}`] : [])]) {
        await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(60);
        expect(await noHScroll(page), `${w} ${h}`).toBe(true);
      }
    }
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    expect(await page.locator('img[src="x"]').count()).toBe(0);
  });
}

test('backup round trip is exact: export -> reset -> import (with photos, growth, health, snooze)', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await page.evaluate(async png => {
    const bin = atob(png.split(',')[1]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const blob = new Blob([u], { type: 'image/png' });
    for (let i = 0; i < 4; i++) {
      const p = normalizePlant({ favorite: i === 1, addedAt: Date.now() - i, name: `Round ${i} ${['<b>', 'é', '🌿', '"'][i]}`, room: 'Room ' + i, notes: 'n' + i, speciesKey: ['monstera', 'pothos', null, 'boston-fern'][i], waterEveryDays: 5 + i, feedEveryDays: i ? 30 : null, potColor: ['white', 'sage', 'blue', 'terracotta'][i], potSize: 'Small', light: 'low', acquiredDate: '2026-0' + (i + 1) + '-15', sci: i === 2 ? 'Polystichum munitum' : null,
        log: [{ type: 'water', date: '2027-06-01' }, { type: 'note', date: '2027-06-02', text: 'note ' + i }], health: [{ date: '2027-05-01', green: 80, yellow: 10, brown: 5, pale: 5 }], snoozeUntil: i === 1 ? '2027-06-11' : null });
      p.photoId = uid(); p.thumbId = uid(); const g = uid(); p.growth = [{ id: g, date: '2027-05-05' }];
      await DB.putPlantAndPhotos(p, [{ id: p.photoId, plantId: p.id, kind: 'main', date: '2027-06-01', blob }, { id: p.thumbId, plantId: p.id, kind: 'thumb', date: '2027-06-01', blob }, { id: g, plantId: p.id, kind: 'growth', date: '2027-05-05', blob }]);
      state.plants.push(p);
    }
  }, PNG);
  const text = await page.evaluate(async () => { let out = null; window.saveFile = async (n, t, data) => { out = typeof data === 'string' ? data : await data.text(); return 'downloaded'; }; await exportJSON(); return out; });
  const snapshot = () => page.evaluate(async () => {
    const strip = p => { const { id, _rev, photoId, thumbId, photo, thumb, growth, ...rest } = p; return { ...rest, hasPhoto: !!photoId, growth: growth.map(g => g.date) }; };
    const photos = await DB.run('photos', 'readonly', (s, m) => s ? s.getAll() : [...m.values()]);
    return { plants: state.plants.map(strip).sort((a, b) => a.name.localeCompare(b.name)), photos: photos.length, kinds: photos.map(p => p.kind).sort().join(',') };
  });
  const before = await snapshot();
  await page.evaluate(() => { location.hash = '#/settings'; resetAll(); });
  await page.fill('#dlg-input', 'ERASE'); await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Everything has been reset');
  await expect.poll(() => page.evaluate(() => state.plants.length)).toBe(0);
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.setInputFiles('#s-import', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Imported 4 plants');
  await page.reload(); await page.waitForSelector('main .view');
  expect(await snapshot()).toEqual(before);
});

test('bad backup files are refused without changing anything', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/settings' });
  await seed(page, [{ name: 'Survivor', acquiredDate: '2027-06-01' }]);
  for (const [name, body] of [['empty.json', ''], ['broken.json', '{"app":"windowsill","plants":[{'], ['array.json', '[1,2,3]'], ['noplants.json', '{"app":"windowsill"}'], ['text.json', 'hello']]) {
    await page.evaluate(() => { location.hash = '#/settings'; });
    await page.setInputFiles('#s-import', { name, mimeType: 'application/json', buffer: Buffer.from(body) });
    await expect(page.locator('#toast'), name).toContainText('does not look like a Windowsill backup');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  }
  expect(await page.evaluate(() => state.plants.map(p => p.name))).toEqual(['Survivor']);
});

test('old v1.0 backup shape, missing fields and broken photo data import safely', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/settings' });
  const backup = { app: 'windowsill', version: '1.0.0', exportedAt: '2026-11-01T10:00:00Z', settings: { winterMode: 'on', hemisphere: 'south', reminderTime: '07:30' },
    plants: [
      { id: 'v1a', name: 'Old Monty', speciesKey: 'monstera', room: 'Hall', light: 'medium', waterEveryDays: 9, feedEveryDays: 30, potSize: 'Large', acquiredDate: '2026-03-01', notes: '', photo: PNG, thumb: PNG, log: [{ type: 'water', date: '2026-10-30' }], growth: [{ date: '2026-09-01', photo: PNG }] },
      { name: 'Bare minimum' },
      { id: 'v1c', name: 'Broken photos', photo: 'data:image/jpeg;base64,!!!not-base64!!!', thumb: 'data:image/png;base64,', growth: [{ date: '2026-09-01', photo: 'data:image/jpeg;base64,AAAA' }], log: 'not an array', waterEveryDays: 'lots' },
      null, 42, 'plant'
    ] };
  await page.setInputFiles('#s-import', { name: 'v1.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Imported 3 plants');
  await page.reload(); await page.waitForSelector('main .view');
  const r = await page.evaluate(() => ({ names: state.plants.map(p => p.name).sort(), set: [state.settings.winterMode, state.settings.hemisphere, state.settings.reminderTime],
    monty: (p => ({ photo: !!(p.photoId || p.photo), growth: p.growth.length, w: p.waterEveryDays }))(state.plants.find(p => p.name === 'Old Monty')),
    broken: (p => ({ w: p.waterEveryDays, log: p.log.length }))(state.plants.find(p => p.name === 'Broken photos')) }));
  expect(r).toEqual({ names: ['Bare minimum', 'Broken photos', 'Old Monty'], set: ['on', 'south', '07:30'], monty: { photo: true, growth: 1, w: 9 }, broken: { w: 7, log: 0 } });
  for (const h of ['#/today', '#/plants']) { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(100); }
});

test('a 50 MB backup imports without freezing or crashing', async ({ page, errors }) => {
  test.setTimeout(180_000);
  await boot(page, { time: '2027-06-10T09:00', hash: '#/settings' });
  const big = 'data:image/jpeg;base64,' + Buffer.alloc(560_000, 7).toString('base64'); // ~750 KB each
  const plants = Array.from({ length: 22 }, (_, i) => ({ id: 'big' + i, name: 'Big ' + i, photo: big, thumb: PNG, growth: [{ date: '2027-01-01', photo: big }, { date: '2027-02-01', photo: big }], log: [{ type: 'water', date: '2027-06-01' }] }));
  const buf = Buffer.from(JSON.stringify({ app: 'windowsill', plants }));
  expect(buf.length).toBeGreaterThan(45e6);
  await page.setInputFiles('#s-import', { name: 'big.json', mimeType: 'application/json', buffer: buf });
  await page.click('dialog[open] .btn.danger', { timeout: 60_000 });
  await expect(page.locator('#toast')).toContainText('Imported 22 plants', { timeout: 120_000 });
  const photos = await page.evaluate(() => DB.run('photos', 'readonly', s => s.count()));
  expect(photos).toBe(22 * 4); // main + thumb + 2 growth
});

test('IndexedDB unavailable: the app still works for this visit and says it is not saving', async ({ page, errors }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get: () => ({ open() { throw new DOMException('denied', 'SecurityError'); } }) }); });
  await boot(page, { time: '2027-06-10T09:00' });
  await expect(page.locator('#toast')).toContainText('not saving data');
  await page.click('text=Try with example plants');
  await expect(page.locator('.shelf-pot')).toHaveCount(4);
  await page.click('.row .btn.water');
  await expect(page.locator('#toast')).toContainText('Watered');
});

// Data saved by an OLD version on this origin, then the current app opened: nothing is lost.
for (const [sha, label] of [['fbbaf4e', '1.0.0'], ['8258adb', '1.2.1'], ['a0bc3e7', '1.4.0'], ['84960d4', '1.7.2']]) {
  test(`migration from ${label}: plants, logs, settings and photos survive`, async ({ browser }) => {
    test.setTimeout(90_000);
    const port = 8790 + ['fbbaf4e', '8258adb', 'a0bc3e7', '84960d4'].indexOf(sha), url = `http://localhost:${port}/`;
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    let stop = await serve(port, oldVersion(sha));
    let page = await ctx.newPage();
    await page.goto(url); await page.waitForFunction(() => typeof state !== 'undefined' && document.querySelector('main .view'), null, { timeout: 15000 });
    const seeded = await page.evaluate(async png => {
      const t = todayKey(); const out = [];
      for (let i = 0; i < 3; i++) {
        const p = normalizePlant({ id: 'm' + i, name: 'Migrant ' + i, speciesKey: 'monstera', room: 'Room', waterEveryDays: 4 + i, acquiredDate: addDays(t, -100), notes: 'hello',
          log: [{ type: 'water', date: addDays(t, -2) }, { type: 'feed', date: addDays(t, -9) }, { type: 'note', date: addDays(t, -3), text: 'note ' + i }] });
        if (i === 0) { p.photo = png; p.thumb = png; p.growth = [{ date: addDays(t, -30), photo: png }]; }  // v1 shape: data URLs on the plant
        state.plants.push(p);
        if (typeof DB.putPlantAndPhotos === 'function' && typeof extractPhotos === 'function') await DB.putPlantAndPhotos(p, extractPhotos(p)); else await savePlant(p);
        out.push({ name: p.name, log: p.log.map(e => e.type + e.date).sort(), w: p.waterEveryDays });
      }
      state.settings.winterMode = 'off'; state.settings.hemisphere = 'south'; await DB.setMeta('settings', state.settings);
      return out;
    }, PNG);
    await page.close(); await stop();
    stop = await serve(port, ROOT);
    page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(url); await page.waitForSelector('#intro', { state: 'detached', timeout: 15000 });
    const now = await page.evaluate(async () => ({
      plants: state.plants.map(p => ({ name: p.name, log: p.log.map(e => e.type + e.date).sort(), w: p.waterEveryDays })).sort((a, b) => a.name.localeCompare(b.name)),
      settings: [state.settings.winterMode, state.settings.hemisphere],
      photo0: await (async () => { const p = state.plants.find(x => x.name === 'Migrant 0'); return { blobs: !!(p.photoId && p.thumbId), legacy: !!p.photo, growth: p.growth.length }; })(),
      photoRecs: await DB.run('photos', 'readonly', s => s.count()) }));
    expect(errs).toEqual([]);
    expect(now.plants).toEqual(seeded);
    expect(now.settings).toEqual(['off', 'south']);
    expect(now.photo0).toEqual({ blobs: true, legacy: false, growth: 1 });
    expect(now.photoRecs).toBe(3);
    await page.reload(); await page.waitForSelector('main .view');
    expect(await page.evaluate(() => DB.run('photos', 'readonly', s => s.count()))).toBe(3); // no duplicates on a second start
    await ctx.close(); await stop();
  });
}
