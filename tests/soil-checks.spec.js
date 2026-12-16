// 1.16: soil checks she records (p.observations), "Why today?", the damp-when-due suggestion, Water all's left-out list.
const { test, expect, boot, seed } = require('./helpers');

const WET_CHECKUP = { id: 'c1', date: '2027-06-08', symptoms: ['yellow'], answers: { soil: 'wet' }, topCause: 'overwater',
  ranked: ['overwater', 'rootrot', 'lowlight'], checklistDone: [], followUp: null, outcome: null };

test.describe('New York', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('Still damp is remembered as a soil check; one Undo takes back the check and the pause', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T09:00' });
    const [id] = await seed(page, [{ name: 'Fern', waterEveryDays: 7, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-03' }] }]);
    await page.getByRole('button', { name: 'Fern: soil still damp, check again later' }).click();
    await page.locator('#dialog button[type="submit"]').click();
    await expect(page.locator('#toast')).toContainText('Checking Fern again');
    let p = await page.evaluate(id => byId(id), id);
    expect(p.snoozeUntil).toBe('2027-06-12');
    expect(p.observations).toEqual([expect.objectContaining({ date: '2027-06-10', condition: 'damp', source: 'stillDamp', recheckUntil: '2027-06-12' })]);
    expect(p.log.filter(e => e.type === 'water')).toHaveLength(1);
    await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('#toast')).toContainText('Undone');
    p = await page.evaluate(id => byId(id), id);
    expect(p.snoozeUntil).toBeNull();
    expect(p.observations).toEqual([]);
    // Saved, not only in memory
    expect(await page.evaluate(async id => (await DB.allPlants()).find(x => x.id === id).observations, id)).toEqual([]);
  });

  test('Check soil: dry never logs a watering; damp and wet pause 2 and 3 days; Water all says who it leaves out', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T09:00' });
    const [unknown, wet] = await seed(page, [
      { name: 'Mystery', waterEveryDays: 7, acquiredDate: '2027-05-01', waterUnknown: true },
      { name: 'Soggy', waterEveryDays: 5, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-01' }], checkups: [WET_CHECKUP] },
      { name: 'Ready one', waterEveryDays: 5, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-01' }] },
      { name: 'Ready two', waterEveryDays: 5, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-01' }] }]);
    // Water all (2) skips the two that need a soil check, and lists them
    await expect(page.locator('.water-all')).toHaveText('Water all (2)');
    const left = page.locator('.left-out');
    await left.locator('summary').click();
    await expect(left).toContainText('Water all leaves out 2 plants');
    await expect(left).toContainText('Mystery: last watering unknown');
    await expect(left).toContainText('Soggy: too wet at its check-up');

    const sheet = async (name, condition) => {
      await page.getByRole('button', { name: 'Check soil for ' + name }).click();
      await page.locator('#dialog .soil-seg input[value="' + condition + '"]').check();
    };
    // Dry: noted, nothing logged, still due
    await sheet('Mystery', 'dry');
    await expect(page.locator('#dialog [aria-labelledby="soil-days-label"]')).toBeHidden();
    await page.locator('#dialog button[type="submit"]').click();
    await expect(page.locator('#toast')).toContainText('Dry soil noted');
    let p = await page.evaluate(id => byId(id), unknown);
    expect(p.log).toEqual([]);
    expect(p.observations.map(o => o.condition)).toEqual(['dry']);
    expect(p.snoozeUntil).toBeNull();
    // Wet: defaults to 3 days
    await sheet('Soggy', 'wet');
    await expect(page.locator('#dialog input[name="soil-days"][value="3"]')).toBeChecked();
    await page.locator('#dialog button[type="submit"]').click();
    await expect(page.locator('#toast')).toContainText('Checking Soggy again');
    p = await page.evaluate(id => byId(id), wet);
    expect(p.snoozeUntil).toBe('2027-06-13');
    expect(p.observations).toEqual([expect.objectContaining({ condition: 'wet', source: 'check', recheckUntil: '2027-06-13' })]);
    // Damp defaults to 2; nothing chosen = an error, not a save
    await page.evaluate(id => { location.hash = '#/plant/' + id; }, unknown);
    await page.waitForSelector('.water-card');
    await page.locator('.water-card .still-damp').click(); // "Check soil" here: last watering is still unknown
    await page.locator('#dialog button[type="submit"]').click();
    await expect(page.locator('#dlg-err')).toHaveText(/how the soil feels./);
    await page.locator('#dialog .soil-seg input[value="damp"]').check();
    await expect(page.locator('#dialog input[name="soil-days"][value="2"]')).toBeChecked();
    await page.locator('#dialog button[type="submit"]').click();
    await expect(page.locator('#toast')).toContainText('Checking Mystery again');
    expect(await page.evaluate(id => byId(id).observations.map(o => o.condition), unknown)).toEqual(['dry', 'damp']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test('A dry soil check after a too-wet check-up ends the hold; a soil check from today answers the Plant Doctor soil question', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T09:00' });
    const [id] = await seed(page, [{ name: 'Soggy', waterEveryDays: 5, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-01' }], checkups: [WET_CHECKUP] }]);
    expect(await page.evaluate(id => wetHold(byId(id)), id)).toBe(true);
    await page.evaluate(id => recordSoil(byId(id), 'dry', null, 'check'), id);
    expect(await page.evaluate(id => [wetHold(byId(id)), checkSoilFirst(byId(id))], id)).toEqual([false, false]);
    expect(await page.evaluate(id => doctorPrefill(byId(id), {}).soil, id)).toBe('dry');
    await page.clock.fastForward('24:00:00');
    expect(await page.evaluate(id => doctorPrefill(byId(id), {}).soil, id)).toBeUndefined();
  });

  test('Damp when due 3 times suggests 2 more days; early checks and repeats in one cycle do not count; Update has Undo', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-01T09:00' });
    const waters = ['2027-05-01', '2027-05-10', '2027-05-20'].map(date => ({ type: 'water', date })); // 3 waterings: no rhythm suggestion
    const obs = (date, condition = 'damp') => ({ id: 'o' + date, date, condition, source: 'stillDamp' });
    const [id] = await seed(page, [{ name: 'Calathea', waterEveryDays: 7, acquiredDate: '2027-04-01', log: waters,
      observations: [obs('2027-05-08'), obs('2027-05-09'), obs('2027-05-12'), obs('2027-05-18', 'wet'), obs('2027-05-27')] }]);
    // 05-09 repeats the 05-01 cycle; 05-12 is 2 days after watering (early), so the 05-10 cycle counts from 05-18
    expect(await page.evaluate(id => [scheduleSuggestion(byId(id)), dampSuggestion(byId(id))], id))
      .toEqual([null, { days: 9, count: 3, dates: ['2027-05-08', '2027-05-18', '2027-05-27'] }]);
    // Two cycles are not enough
    expect(await page.evaluate(id => dampSuggestion({ ...byId(id), observations: byId(id).observations.slice(0, 3) }), id)).toBeNull();
    // Older than 120 days doesn't count
    await page.clock.setSystemTime(require('./helpers').zoned('2027-09-16T09:00', 'America/New_York'));
    expect(await page.evaluate(id => dampSuggestion(byId(id)), id)).toBeNull();
    await page.clock.setSystemTime(require('./helpers').zoned('2027-06-01T09:00', 'America/New_York'));
    expect(await page.evaluate(id => byId(id).waterEveryDays, id)).toBe(7); // nothing changes by itself
    await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
    await page.getByRole('tab', { name: 'Care' }).click();
    const card = page.locator('.suggest');
    await expect(card).toContainText('still damp when Calathea was due 3 times');
    await expect(card).toContainText('Soil checks:');
    await card.getByRole('button', { name: 'Update to 9 days' }).click();
    await expect(page.locator('#toast')).toContainText('now gets water every 9 days');
    expect(await page.evaluate(async id => (await DB.allPlants()).find(x => x.id === id).waterEveryDays, id)).toBe(9);
    await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('#toast')).toContainText('Undone');
    expect(await page.evaluate(async id => [byId(id).waterEveryDays, (await DB.allPlants()).find(x => x.id === id).waterEveryDays], id)).toEqual([7, 7]);
    // Keep hides it for 60 days
    await page.locator('.suggest').getByRole('button', { name: 'Keep 7' }).click();
    await expect(page.locator('.suggest')).toHaveCount(0);
  });

  test('Observations survive a backup round trip; future and broken ones are dropped on restore; the draft never holds them', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T09:00' });
    const p = await page.evaluate(() => normalizePlant({ name: 'X', observations: [
      { id: 'a', date: '2027-06-01', condition: 'damp', source: 'stillDamp', recheckUntil: '2027-06-03' },
      { id: 'b', date: 'nope', condition: 'damp' }, { id: 'c', date: '2027-06-02', condition: 'muddy' },
      { id: 'd', date: '2027-06-04', condition: 'dry', source: 'elsewhere' }] }));
    expect(p.observations).toEqual([
      { id: 'a', date: '2027-06-01', condition: 'damp', source: 'stillDamp', recheckUntil: '2027-06-03' },
      { id: 'd', date: '2027-06-04', condition: 'dry', source: 'check' }]);
    await seed(page, [{ name: 'Kept', acquiredDate: '2027-05-01', observations: [{ id: 'k', date: '2027-06-05', condition: 'wet', source: 'check' }] }]);
    const backup = await page.evaluate(() => new Promise(resolve => { // the file buildBackup hands to saveFile
      saveFile = async (name, type, blob) => { resolve(blob.text().then(JSON.parse)); return 'saved'; };
      buildBackup();
    }));
    expect(backup.plants[0].observations).toEqual([{ id: 'k', date: '2027-06-05', condition: 'wet', source: 'check' }]);
    backup.plants[0].observations.push({ id: 'f', date: '2027-07-01', condition: 'dry', source: 'check' });
    await page.evaluate(() => { location.hash = '#/settings'; });
    await page.waitForSelector('#s-import', { state: 'attached' });
    await page.setInputFiles('#s-import', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await expect(page.locator('#dialog')).toContainText('future history entries will be skipped');
    await page.locator('#dialog button[type="submit"]').click();
    await expect(page.locator('#toast')).toContainText('Imported 1 plant');
    expect(await page.evaluate(() => state.plants[0].observations.map(o => o.id))).toEqual(['k']);
    const stripped = await page.evaluate(() => { const d = { name: 'Y', observations: [1] }; state.draft = d; persistPlantDraft(d); return JSON.parse(localStorage.getItem(PLANT_DRAFT_KEY)); });
    expect(stripped.observations).toBeUndefined();
  });

  test('Today keeps the same order for ties', async ({ page, errors }) => {
    await boot(page, { time: '2027-06-10T09:00' });
    await seed(page, [{ id: 'b', name: 'Same', acquiredDate: '2027-06-03', waterEveryDays: 7 }, { id: 'a', name: 'Same', acquiredDate: '2027-06-03', waterEveryDays: 7 }]);
    const order = await page.evaluate(() => dailyCare(state.plants.map(p => ({ p, d: daysUntil(p) })), todayKey()).tasks.map(t => t.p.id));
    const again = await page.evaluate(() => dailyCare([...state.plants].reverse().map(p => ({ p, d: daysUntil(p) })), todayKey()).tasks.map(t => t.p.id));
    expect(order).toEqual(['a', 'b']);
    expect(again).toEqual(order);
  });
});

// "Why today?" across DST and both hemispheres (winter pace follows the date of the last watering).
for (const [tz, hemisphere, winterDay, summerDay] of [
  ['America/New_York', 'north', '2027-01-20', '2027-03-17'],   // 2027-03-14: clocks go forward
  ['Australia/Sydney', 'south', '2027-07-20', '2027-04-07']]) { // 2027-04-04: clocks go back
  test.describe(tz, () => {
    test.use({ timezoneId: tz });
    test('Why today? explains the due date in ' + tz, async ({ page, errors }) => {
      await boot(page, { time: summerDay + 'T09:00', tz });
      await page.evaluate(h => { state.settings.hemisphere = h; state.settings.winterMode = 'auto'; }, hemisphere);
      const [id] = await seed(page, [{ name: 'Pothos', waterEveryDays: 7, acquiredDate: '2026-01-01', log: [{ type: 'water', date: addDaysKey(summerDay, -7) }] }]);
      let rows = await page.evaluate(id => whyRows(byId(id)), id);
      expect(rows).toEqual([expect.stringMatching(/^Last watered .*\(7 days ago\)\.$/), 'Your schedule is every 7 days.', 'So the next soil check is due today.']);
      await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
      await page.locator('.water-card .why summary').click();
      await expect(page.locator('.water-card .why')).toContainText('due today');
      await expect(page.locator('.water-card .why summary')).toHaveText('Why today?');
      // Winter: 7 × 1.3 = 9 days, with the months for her hemisphere
      await page.clock.setSystemTime(require('./helpers').zoned(winterDay + 'T09:00', tz));
      rows = await page.evaluate(([id, w]) => { const p = byId(id); p.log = [{ type: 'water', date: addDays(w, -3) }]; return whyRows(p); }, [id, winterDay]);
      expect(rows[1]).toBe(`Your schedule is every 7 days, and 9 at winter pace (${hemisphere === 'south' ? 'May to August' : 'November to February'}).`);
      expect(rows[2]).toMatch(/^So the next soil check is /);
      expect(await page.evaluate(id => nextWater(byId(id)), id)).toBe(addDaysKey(winterDay, 6));
    });
  });
}
function addDaysKey(key, n) { const [y, m, d] = key.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); }
