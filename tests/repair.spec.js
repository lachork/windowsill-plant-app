// 1.15.7 repair release: protect real records. Each test failed on 1.15.6 (19a77eb) before the fix.
// Disposable data only: every test seeds its own plants in a fresh browser context.
const { test, expect, boot, seed, setTime } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

const DAY = '2027-06-10';
const water = (date = '2027-06-08') => [{ type: 'water', date }];

async function exportText(page) {
  return page.evaluate(async () => {
    let out = null;
    window.saveFile = async (n, t, data) => { out = typeof data === 'string' ? data : await data.text(); return 'downloaded'; };
    await exportJSON(); return out;
  });
}
async function importText(page, text) {
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.waitForSelector('#s-import', { state: 'attached' });
  await page.setInputFiles('#s-import', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Imported');
}
const dates = page => page.evaluate(() => Object.fromEntries(state.plants.map(p =>
  [p.name, { snooze: p.snoozeUntil, feed: p.feedSnoozeUntil ?? null, follow: p.checkups.map(c => c.followUp) }])));
const checkup = (id, extra = {}) => ({ id, date: '2027-06-01', symptoms: ['yellow'], answers: { soil: 'wet' }, topCause: 'overwater', ranked: ['overwater', 'lowlight', 'aging'], checklistDone: [], followUp: null, outcome: null, ...extra });

/* ---------- 1. A legitimate watering pause survives a backup restore ---------- */

test('R1 restore keeps 1–7 day pauses, feed snoozes and follow-ups exactly as stored @webkit', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  await seed(page, [
    { name: 'Three', log: water(), snoozeUntil: '2027-06-13' },
    { name: 'Five', log: water(), snoozeUntil: '2027-06-15' },
    { name: 'Seven', log: water(), snoozeUntil: '2027-06-17' },
    { name: 'One', log: water(), snoozeUntil: '2027-06-11', feedEveryDays: 30, feedSnoozeUntil: '2027-06-12' },
    { name: 'Follow', log: water(), checkups: [checkup('f1', { followUp: '2027-06-24' })] }
  ]);
  const before = await dates(page);
  const text = await exportText(page);
  await importText(page, text);
  expect(await dates(page)).toEqual(before);
  await page.reload(); await page.waitForSelector('main .view');
  expect(await dates(page)).toEqual(before);
  // Every view that reads the date agrees with it
  await page.evaluate(() => { location.hash = '#/today'; render(); });
  await expect(page.locator('.shelf-pot', { hasText: 'Seven' })).toHaveAttribute('aria-label', /Checking again Thu/);
  expect(await page.evaluate(() => dueCount())).toBe(0);
  expect(await page.evaluate(() => sitterSheet({}).rows.find(r => r.p.name === 'Seven').next)).toBe('Thursday, Jun 17');
});

test('R1 a pause set through Plant Doctor (7 days) survives export and import', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  const [id] = await seed(page, [{ name: 'Monty', speciesKey: 'monstera', log: water('2027-06-01'), checkups: [checkup('c1', { date: DAY, topCause: 'rootrot', ranked: ['rootrot', 'overwater', 'lowlight'] })] }]);
  await page.evaluate(id => openCheckup(byId(id), byId(id).checkups[0]), id);
  await page.getByRole('button', { name: 'Pause watering' }).click();
  await expect(page.locator('dialog[open] input:checked')).toHaveValue('7');
  await page.click('dialog[open] .btn.primary');
  await expect(page.locator('.doc-status')).toContainText('paused until Thursday, Jun 17');
  const text = await exportText(page);
  await importText(page, text);
  expect(await page.evaluate(() => state.plants[0].snoozeUntil)).toBe('2027-06-17');
});

test('R1 the restore limit follows the backup date: partial pauses, later restores, day 8 and bad dates @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-08T09:00' });
  await seed(page, [
    { name: 'Partial', log: water('2027-06-06'), snoozeUntil: '2027-06-15' },   // 7-day pause set Jun 8
    { name: 'Eight', log: water('2027-06-06'), snoozeUntil: '2027-06-16' },     // more than any action allows
    { name: 'Far', log: water('2027-06-06'), snoozeUntil: '2099-01-01', feedEveryDays: 30, feedSnoozeUntil: '2099-01-01',
      checkups: [checkup('a', { followUp: '2099-01-01' }), checkup('b', { followUp: '2027-06-22', date: '2027-06-08' })] },
    { name: 'Past', log: water('2027-06-06'), snoozeUntil: '2027-06-07' }
  ]);
  const text = await exportText(page);
  // Restore four days later: the 7-day pause is not shortened or restarted
  await setTime(page, '2027-06-12T09:00');
  await importText(page, text);
  const got = await dates(page);
  expect(got.Partial.snooze).toBe('2027-06-15');
  expect(got.Eight.snooze).toBe(null);
  expect(got.Far).toEqual({ snooze: null, feed: null, follow: ['2027-06-12', '2027-06-22'] }); // the open follow-up stays open, due now
  expect(got.Past.snooze).toBe('2027-06-07');                                                   // expired: kept as history, no effect
  // Restore after the pause ended: still the original date, not a new 7 days
  await setTime(page, '2027-07-01T09:00');
  await importText(page, text);
  expect((await dates(page)).Partial.snooze).toBe('2027-06-15');
  // Malformed dates in a hand-edited file are dropped, the plant stays
  const bad = JSON.parse(text); bad.plants[0].snoozeUntil = '2027-02-30'; bad.plants[1].snoozeUntil = 'soon'; delete bad.counts; bad.version = '1.15.0';
  await importText(page, JSON.stringify(bad));
  const after = await dates(page);
  expect([after.Partial.snooze, after.Eight.snooze]).toEqual([null, null]);
});

test('R1 bounds hold across month, year and DST boundaries in both hemispheres @webkit', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  const out = await page.evaluate(() => {
    const res = [];
    for (const base of ['2027-01-29', '2027-02-26', '2027-03-12', '2027-11-05', '2027-12-29', '2028-02-25']) {
      for (const n of [1, 2, 3, 5, 7, 8]) {
        const p = normalizePlant({ name: 'x', snoozeUntil: addDays(base, n), feedSnoozeUntil: addDays(base, Math.min(n, 4)), checkups: [] });
        boundCareDates(p, base, base);
        res.push([base, n, p.snoozeUntil === addDays(base, n), (p.feedSnoozeUntil ?? null) === (Math.min(n, 4) <= 3 ? addDays(base, Math.min(n, 4)) : null)]);
      }
    }
    return res;
  });
  for (const [base, n, keptPause, feedOk] of out) {
    expect(keptPause, `${base} + ${n}`).toBe(n <= 7);
    expect(feedOk, `${base} feed`).toBe(true);
  }
  for (const hemisphere of ['north', 'south']) {
    expect(await page.evaluate(h => { state.settings.hemisphere = h; const p = normalizePlant({ name: 'x', log: [{ type: 'water', date: '2027-06-08' }], snoozeUntil: '2027-06-17' }); boundCareDates(p, '2027-06-10', '2027-06-10'); return dueDate(p); }, hemisphere)).toBe('2027-06-17');
  }
});

/* ---------- 2. Record limits never silently delete ---------- */

const twenty = (open = 0, linked = 0) => Array.from({ length: 20 }, (_, i) => checkup('c' + i, {
  date: '2027-0' + (1 + Math.floor(i / 5)) + '-1' + (i % 5),
  ...(i < open ? { followUp: '2027-06-12' } : { outcome: 'better' })
}));
async function startCheckup(page, id) {
  await page.evaluate(id => { location.hash = '#/doctor/plant/' + encodeURIComponent(id); }, id);
  await page.click('.sym-tile[data-key=yellow]');
  await page.click('.doc-next');
  await page.waitForSelector('.q-card');
}

test('R2 check-up 21 never drops an open follow-up or a check-up linked to recovery photos', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const all = twenty(20);
  const [id] = await seed(page, [{ name: 'Full', log: water(), checkups: all }]);
  await startCheckup(page, id);
  await page.evaluate(() => { finishCheckup(); });
  await expect(page.locator('dialog[open]')).toContainText('20 check-ups');
  await page.click('dialog[open] .btn.primary');
  expect(await page.evaluate(id => byId(id).checkups.map(c => c.id), id)).toEqual(all.map(c => c.id));
  expect(await page.evaluate(id => DB.allPlants().then(ps => ps.find(p => p.id === id).checkups.length), id)).toBe(20);
  await expect(page).toHaveURL(/#\/doctor\/ask$/);
  // The oldest is finished but linked to a recovery photo: the next finished, unlinked one is removed instead, after asking
  const [id2] = await seed(page, [{ name: 'Linked', log: water(), checkups: twenty(0), growth: [{ id: 'g1', date: '2027-01-11', photo: PNG, checkupId: 'c0' }] }]);
  await startCheckup(page, id2);
  await page.evaluate(() => { finishCheckup(); });
  await expect(page.locator('dialog[open]')).toContainText('Jan 11');
  await page.click('dialog[open] .btn.primary');
  await expect(page).toHaveURL(/#\/doctor\/result$/);
  const ids = await page.evaluate(id => byId(id).checkups.map(c => c.id), id2);
  expect(ids.length).toBe(20);
  expect(ids).toContain('c0');
  expect(ids).not.toContain('c1');
});

test('R2 cancelling the room check saves nothing; old backups with more than the cap keep every record', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  const [id] = await seed(page, [{ name: 'Busy', log: water(), checkups: twenty(0) }]);
  await startCheckup(page, id);
  await page.evaluate(() => { finishCheckup(); });
  await page.click('dialog[open] .btn.ghost');
  expect(await page.evaluate(id => byId(id).checkups.length, id)).toBe(20);
  await expect(page).toHaveURL(/#\/doctor\/ask$/);
  const many = Array.from({ length: 25 }, (_, i) => checkup('k' + i, { date: '2027-05-0' + (1 + (i % 9)), outcome: 'same' }));
  const backup = { app: 'windowsill', version: '1.15.0', exportedAt: '2027-06-09T12:00:00Z', settings: {}, plants: [{ id: 'old', name: 'Old', checkups: many, log: water() }] };
  await importText(page, JSON.stringify(backup));
  expect(await page.evaluate(() => byId('old').checkups.length)).toBe(25);
});

test('R2 the 25th color check says the oldest reading is replaced; scan history is described as a device cache', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  const health = Array.from({ length: 24 }, (_, i) => ({ date: addDaysNode('2027-05-01', i), green: 80, yellow: 10, brown: 5, pale: 5 }));
  const [id] = await seed(page, [{ name: 'Leafy', log: water(), health }]);
  const msg = await page.evaluate(id => healthSaveMessage(byId(id), todayKey()), id);
  expect(msg).toContain('May 1');
  await page.evaluate(() => { location.hash = '#/settings'; });
  await expect(page.locator('.view.settings')).toContainText('Recent scans are not part of backups');
});
function addDaysNode(key, n) { const d = new Date(key + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

/* ---------- 3. The pot gauge tells the truth ---------- */

test('R3 the pot gauge is described as time until the next check, never as measured moisture', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  await seed(page, [{ name: 'Timed', waterEveryDays: 7, log: water('2027-06-07') }, { name: 'Unknown', waterUnknown: true }]);
  await page.evaluate(() => { location.hash = '#/today'; render(); });
  const timed = await page.locator('.shelf-pot', { hasText: 'Timed' }).getAttribute('aria-label');
  expect(timed).not.toMatch(/moisture|percent|%/i);
  expect(timed).toContain('4 of 7 days left until the next soil check');
  const unknown = await page.locator('.shelf-pot', { hasText: 'Unknown' }).getAttribute('aria-label');
  expect(unknown).toContain('Last watering unknown');
  expect(unknown).not.toMatch(/moisture|percent/i);
  await page.evaluate(() => { location.hash = '#/plant/' + state.plants[0].id; });
  await page.getByRole('tab', { name: 'Care' }).click();
  await expect(page.locator('#profile-panel')).toContainText('not a soil measurement');
});

/* ---------- 4. The sitter sheet shares only what was chosen ---------- */

test('R4 private notes are off by default in the preview, print and file; choices for photos, rooms and a sitter note', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  await seed(page, [{ name: 'Monty', speciesKey: 'monstera', room: 'Bedroom', notes: 'Secret note about my ex', log: water() }]);
  await page.evaluate(async () => {
    const p = state.plants[0];
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg'));
    p.thumbId = uid(); p.photoId = uid();
    await DB.putPlantAndPhotos(p, [{ id: p.thumbId, plantId: p.id, kind: 'thumb', date: '2027-06-01', blob }, { id: p.photoId, plantId: p.id, kind: 'main', date: '2027-06-01', blob }]);
  });
  await page.evaluate(() => { location.hash = '#/sitter'; });
  const view = page.locator('.view.sitter');
  await expect(view).toContainText('Toxic to pets');
  await expect(view.locator('.sitter-list')).not.toContainText('Secret note');
  await expect(page.locator('#sit-notes')).not.toBeChecked();
  const shared = () => page.evaluate(async () => {
    let out = null; window.saveFile = async (name, t, data) => { out = { name, html: data }; return 'downloaded'; };
    await shareSitter(); return out;
  });
  let file = await shared();
  expect(file.html).not.toContain('Secret');
  expect(file.name).not.toContain('Secret');
  expect(file.html).toContain('Bedroom');
  expect(file.html).toContain('<img');
  expect(file.html).toContain('Toxic to pets');
  // Opt out of photos and rooms, add a sitter instruction: the preview and the file agree
  await page.uncheck('#sit-photos'); await page.uncheck('#sit-rooms');
  await page.fill('#sit-note', 'Key is under the <mat>');
  await expect(view.locator('.sitter-list')).not.toContainText('Bedroom');
  await expect(view.locator('.sitter-list img')).toHaveCount(0);
  await expect(view).toContainText('Key is under the <mat>');
  file = await shared();
  expect(file.html).not.toContain('Bedroom');
  expect(file.html).not.toContain('<img');
  expect(file.html).toContain('Key is under the &lt;mat&gt;');
  // Notes only when explicitly chosen
  await page.check('#sit-notes');
  await expect(view.locator('.sitter-list')).toContainText('Secret note');
  file = await shared();
  expect(file.html).toContain('Secret note');
  // Nothing persists: a fresh visit starts private again
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.evaluate(() => { location.hash = '#/sitter'; });
  await expect(page.locator('#sit-notes')).not.toBeChecked();
  await expect(page.locator('#sit-note')).toHaveValue('');
});
