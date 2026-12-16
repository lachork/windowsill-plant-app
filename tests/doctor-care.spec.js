// 1.15.4: the check-up result and the rest of the app agree with each other.
const { test, expect, boot, seed, setTime } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

const DAY = '2027-01-15';
const check = (topCause, extra = {}) => ({ id: 'c1', date: '2027-01-14', symptoms: ['yellow'], answers: { soil: 'wet' }, topCause, ranked: [topCause, 'lowlight', 'aging'], checklistDone: [], followUp: null, outcome: null, ...extra });
const late = (name, extra = {}) => ({ name, speciesKey: 'monstera', waterEveryDays: 7, acquiredDate: '2026-06-01', log: [{ type: 'water', date: '2027-01-02' }], ...extra });
const today = page => page.evaluate(() => { location.hash = '#/today'; render(); });
const card = (page, name) => page.locator('.care-list li', { hasText: name }).first();
const wateredOn = (page, day) => page.evaluate(d => state.plants.filter(p => lastOf(p, 'water') === d).map(p => p.name).sort(), day);

test('too wet at its check-up: Today asks for a soil check and Water all leaves it out @webkit', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  const [id] = await seed(page, [late('Soggy', { checkups: [check('overwater')] }), late('Rotten', { checkups: [check('rootrot', { outcome: 'same' })] }), late('Ann'), late('Bob')]);
  await today(page);
  for (const n of ['Soggy', 'Rotten']) { await expect(card(page, n)).toContainText('Check soil first'); await expect(card(page, n)).not.toContainText('late'); }
  await expect(card(page, 'Ann')).toContainText('late');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await expect(page.locator('.stat-water')).toContainText('Check soil');
  await today(page);
  await page.getByRole('button', { name: 'Water all (2)' }).click();
  await expect(page.locator('#toast')).toContainText('Watered 2 plants');
  expect(await wateredOn(page, DAY)).toEqual(['Ann', 'Bob']);
});

test('the hold ends with Better, a later watering or a newer check-up', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  await seed(page, [late('Better', { checkups: [check('overwater', { outcome: 'better' })] }),
    late('Newer', { checkups: [check('overwater'), check('lowlight', { id: 'c2', answers: { soil: 'dry' } })] }),
    late('Watered', { checkups: [check('overwater', { date: '2026-12-01' })] }),
    late('Held', { checkups: [check('overwater')] })]);
  expect(await page.evaluate(() => state.plants.filter(wetHold).map(p => p.name))).toEqual(['Held']);
  await page.evaluate(() => logAction(state.plants.find(p => p.name === 'Held'), 'water'));
  expect(await page.evaluate(() => state.plants.filter(wetHold).length)).toBe(0);
});

async function openResult(page, cause, extra = {}) {
  await boot(page, { time: DAY + 'T09:00' });
  const [id] = await seed(page, [late('Monty', { checkups: [check(cause, { date: DAY, ...extra })] })]);
  await page.evaluate(id => openCheckup(byId(id), byId(id).checkups[0]), id);
  await page.waitForSelector('.check');
  return id;
}
const actions = page => page.locator('.section[aria-labelledby="h-act"] .btn-col .btn');

test('too wet: Pause watering is the first, main button; root rot suggests 7 days', async ({ page, errors }) => {
  await openResult(page, 'rootrot');
  await expect(actions(page).first()).toHaveText('Pause watering');
  await expect(actions(page).first()).toHaveClass(/primary/);
  await actions(page).first().click();
  await expect(page.locator('dialog[open] input:checked')).toHaveValue('7');
});

test('too thirsty: Water now logs it and goes away; never Pause watering', async ({ page, errors }) => {
  await openResult(page, 'underwater', { answers: { soil: 'dry' } });
  await expect(actions(page).filter({ hasText: 'Pause watering' })).toHaveCount(0);
  await expect(page.locator('.res-because')).toHaveText(/^Because .+\.$/);
  await actions(page).filter({ hasText: 'Water now' }).click();
  await expect(page.locator('#toast')).toContainText('Watered Monty');
  expect(await wateredOn(page, DAY)).toEqual(['Monty']);
  await expect(page.locator('#res-title')).toHaveText('Too thirsty');
  await expect(actions(page).filter({ hasText: 'Water now' })).toHaveCount(0);
  await page.locator('#toast button').click();
  await expect(actions(page).filter({ hasText: 'Water now' })).toHaveCount(1);
});

test('an old thirsty result does not suggest watering a plant that has had water since', async ({ page, errors }) => {
  const id = await openResult(page, 'underwater', { date: '2027-01-01', answers: { soil: 'dry' } });
  await page.evaluate(id => { const p = byId(id); p.log.push({ type: 'water', date: '2027-01-14' }); render(); }, id);
  await expect(actions(page).filter({ hasText: /Water now|Pause watering/ })).toHaveCount(0);
});

test('ticking steps at the same instant saves every tick @webkit', async ({ page, errors }) => {
  const id = await openResult(page, 'overwater');
  const n = await page.evaluate(() => { const all = [...document.querySelectorAll('.check input')]; all.forEach(i => i.click()); return all.length; });
  await expect.poll(() => page.evaluate(async id => (await DB.allPlants()).find(p => p.id === id).checkups[0].checklistDone.length, id)).toBe(n);
  await page.waitForTimeout(200);
  await expect(page.locator('#toast')).not.toContainText('another window');
  await expect(page.locator('.check input:checked')).toHaveCount(n);
});

test('a failed tick goes back to what was really saved', async ({ page }) => {
  await openResult(page, 'overwater');
  await page.locator('.check').first().click(); await page.waitForTimeout(200);
  await page.evaluate(() => { DB.putPlant = () => Promise.reject(new DOMException('full', 'QuotaExceededError')); });
  await page.evaluate(() => [...document.querySelectorAll('.check input')].slice(1, 3).forEach(i => i.click()));
  await expect(page.locator('#toast')).toContainText('Couldn’t save');
  await expect(page.locator('.check input:checked')).toHaveCount(1);
  expect(await page.evaluate(() => state.plants[0].checkups[0].checklistDone)).toEqual(['overwater:0']);
});

test('a check-up saved by an older version reopens with the cause it was saved with', async ({ page, errors }) => {
  await openResult(page, 'dormancy', { answers: {}, flags: { winter: 'Winter pace is on' }, ranked: ['dormancy', 'overwater', 'rootrot'] });
  await expect(page.locator('#res-title')).toHaveText('Winter rest');
  await expect(page.locator('.res-top .pill-conf')).toHaveText('Possible');
  await expect(page.locator('.more-title').first()).toHaveText('Too much water');
});

const pickSoil = async (page, label) => {
  await actions(page).filter({ hasText: 'I checked the soil' }).click();
  await page.locator('dialog[open] label', { hasText: label }).click();
  await page.locator('dialog[open] .btn.primary').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
};

test('thirsty without a soil answer: check first, then the answer decides @webkit', async ({ page, errors }) => {
  const id = await openResult(page, 'underwater', { symptoms: ['droop'], answers: { soil: 'unsure' }, flags: { overdue: 'Monty is 4 days past its watering day' } });
  await expect(page.locator('.res-first')).toHaveText('Check the soil first.');
  await expect(page.locator('.res-top')).not.toContainText('dried out completely');
  await expect(page.locator('.res-top .pill-conf')).toHaveText('Possible');
  await expect(actions(page).filter({ hasText: 'Water now' })).toHaveCount(0);
  await actions(page).filter({ hasText: 'I checked the soil' }).click();
  await page.locator('dialog[open] .btn.primary').click();                      // nothing chosen yet
  await expect(page.locator('dialog[open]')).toContainText('Choose how it feels.');
  await page.locator('dialog[open]').getByRole('button', { name: 'Cancel' }).click();
  await pickSoil(page, 'Dry and dusty');
  await expect(page.locator('#res-title')).toHaveText('Too thirsty');
  await expect(page.locator('.res-first')).toHaveCount(0);
  await expect(actions(page).first()).toHaveText('Water now');
  const saved = await page.evaluate(async id => (await DB.allPlants()).find(p => p.id === id).checkups.map(c => [c.topCause, c.answers.soil]), id);
  expect(saved).toEqual([['underwater', 'dry']]);                               // same check-up, updated
});

test('thirsty, then she finds damp soil: another cause, and no Water now', async ({ page, errors }) => {
  await openResult(page, 'underwater', { symptoms: ['yellow'], answers: {}, flags: { overdue: 'Monty is 4 days past its watering day' } });
  await pickSoil(page, 'Slightly damp');
  await expect(page.locator('#res-title')).not.toHaveText('Too thirsty');
  await expect(actions(page).filter({ hasText: /Water now|I checked the soil/ })).toHaveCount(0);
});

test('a failed save keeps the old result and answer', async ({ page }) => {
  await openResult(page, 'underwater', { symptoms: ['droop'], answers: { soil: 'unsure' }, flags: { overdue: 'late' } });
  await page.evaluate(() => { DB.putPlant = () => Promise.reject(new DOMException('full', 'QuotaExceededError')); });
  await pickSoil(page, 'Wet or soggy');
  await expect(page.locator('#toast')).toContainText('Couldn’t save');
  await expect(page.locator('#res-title')).toHaveText('Too thirsty');
  expect(await page.evaluate(() => state.doctor.answers.soil)).toBe('unsure');
});

test('wet soil with another cause: says so, and Today and the calendar ask for a soil check', async ({ page, errors }) => {
  const id = await openResult(page, 'humidity', { symptoms: ['curl', 'tips'], answers: { soil: 'wet', feel: 'crispy' }, flags: { winter: 'Winter pace is on' } });
  await expect(page.locator('#res-title')).toHaveText('Dry air');
  await expect(page.locator('.res-soil')).toContainText('The soil is wet too');
  expect(await page.evaluate(id => reminderFor(byId(id), todayKey()).title, id)).toBe('Check soil for Monty');
  await today(page);
  await expect(card(page, 'Monty')).toContainText('Check soil first');
});

test('sitter sheet: notes and the pet warning are separate sentences', async ({ page, errors }) => {
  await boot(page, { time: DAY + 'T09:00' });
  await seed(page, [late('Ann', { notes: 'Turn weekly' }), late('Bob', { notes: 'Mist it!' }), late('Cy')]);
  // 1.15.7: notes are only included when chosen; the pet warning always is
  expect(await page.evaluate(() => sitterSheet({ notes: true }).rows.map(r => [r.notes, r.pet]))).toEqual([['Turn weekly.', 'Toxic to pets: keep out of reach.'], ['Mist it!', 'Toxic to pets: keep out of reach.'], ['', 'Toxic to pets: keep out of reach.']]);
  expect(await page.evaluate(() => sitterSheet().rows.map(r => r.notes))).toEqual(['', '', '']);
});
