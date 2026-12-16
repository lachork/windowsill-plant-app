// 1.17: one History timeline per plant, milestones, archive/restore, backup counts and the care log CSV.
const { test, expect, boot, seed } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const CHECKUP = { id: 'c1', date: '2027-06-01', symptoms: ['yellow'], answers: { soil: 'wet' }, topCause: 'overwater',
  ranked: ['overwater', 'rootrot', 'lowlight'], checklistDone: [], followUp: '2027-06-08', outcome: 'better', outcomeDate: '2027-06-08' };
const RICH = {
  name: 'Fern', room: 'Hall', waterEveryDays: 7, acquiredDate: '2027-05-01',
  log: [{ type: 'water', date: '2027-06-01' }, { type: 'feed', date: '2027-06-01' }, { type: 'note', date: '2027-06-05', text: 'New leaf', tag: 'newLeaf' },
    { type: 'note', date: '2027-06-06', text: '=HYPERLINK("http://x")' }, { type: 'water', date: '2027-06-08' }],
  observations: [{ id: 'o1', date: '2027-06-07', condition: 'damp', source: 'stillDamp', recheckUntil: '2027-06-09' }],
  checkups: [CHECKUP],
  growth: [{ id: 'g1', date: '2027-06-03', photo: PNG, checkupId: 'c1' }, { id: 'g2', date: '2027-06-09', photo: PNG }],
  health: [{ date: '2027-06-02', green: 70, yellow: 20, brown: 5, pale: 5 }]
};

test('History shows one story: a recovery photo once with its check-up, outcomes, soil checks; filters, search and Load more', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [RICH]);
  const titles = await page.evaluate(id => historyEvents(byId(id)).map(e => e.date + ' ' + e.title), id);
  expect(titles).toEqual([
    '2027-06-09 Growth photo', '2027-06-08 Watered', '2027-06-08 Update: Better', '2027-06-07 Soil damp', '2027-06-06 Note',
    '2027-06-05 New leaf', '2027-06-03 Recovery photo', '2027-06-02 Leaf color check', '2027-06-01 Fed', '2027-06-01 Watered',
    '2027-06-01 Too much water']);
  expect(await page.evaluate(id => historyEvents(byId(id)).filter(e => e.photo?.id === 'g1').length, id)).toBe(1);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.getByRole('tab', { name: 'History' }).click();
  const hist = page.locator('.history');
  await expect(hist).toContainText('Linked to the Jun 1 check-up');
  await expect(hist.locator('.tl-item')).toHaveCount(11);
  await hist.getByRole('button', { name: 'Show photos' }).click();
  await expect(hist.locator('.tl-item')).toHaveCount(2);
  await expect(hist.locator('img.tl-photo')).toHaveCount(2);
  await hist.getByRole('button', { name: 'Show doctor' }).click();
  await expect(hist.locator('.tl-item')).toHaveCount(3);
  await hist.getByRole('button', { name: 'Show all' }).click();
  await hist.getByRole('searchbox').fill('leaf');
  await expect(hist.locator('.tl-item strong')).toHaveText(['New leaf', 'Leaf color check']);
  expect(await page.evaluate(() => document.activeElement.type)).toBe('search'); // typing never re-renders the page
  // Load more after 20
  await page.evaluate(id => { const p = byId(id); for (let i = 0; i < 30; i++) p.log.push({ type: 'mist', date: '2027-05-0' + (1 + i % 9) }); render(false); }, id);
  await hist.getByRole('searchbox').fill('');
  await expect(page.locator('.history .tl-item')).toHaveCount(20);
  await page.locator('.history').getByRole('button', { name: /Load more/ }).click();
  await expect(page.locator('.history .tl-item')).toHaveCount(40);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('Add to history: a milestone keeps its tag (and Undo works); editing a milestone keeps it', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Fern', acquiredDate: '2027-05-01' }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.getByRole('tab', { name: 'History' }).click();
  await page.locator('.history').getByRole('button', { name: 'Add' }).click();
  await page.selectOption('#he-kind', 'flowering');
  await page.locator('#dialog button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Flowering added to Fern');
  expect(await page.evaluate(async id => (await DB.allPlants()).find(p => p.id === id).log, id))
    .toEqual([{ type: 'note', date: '2027-06-10', text: 'Flowering', tag: 'flowering' }]);
  await expect(page.locator('.history .tl-item strong')).toHaveText(['Flowering']);
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#toast')).toContainText('Undone');
  expect(await page.evaluate(id => byId(id).log, id)).toEqual([]);
  // A plain note needs text
  await page.locator('.history').getByRole('button', { name: 'Add' }).click();
  await page.locator('#dialog button[type="submit"]').click();
  await expect(page.locator('#dlg-err')).toHaveText('Write a note, or pick a milestone.');
  await page.locator('#dialog .btn.ghost').click();
  // Editing keeps the tag
  await page.evaluate(id => { const p = byId(id); p.log.push({ type: 'note', date: '2027-06-09', text: 'Moved', tag: 'moved' }); render(false); }, id);
  await page.getByRole('button', { name: 'Change or delete Moved on Jun 9' }).click();
  await page.getByRole('button', { name: 'Change date or details' }).click();
  await page.locator('#dialog textarea').fill('Moved to the kitchen');
  await page.locator('#dialog button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Entry updated');
  expect(await page.evaluate(id => byId(id).log[0], id)).toEqual({ type: 'note', date: '2027-06-09', text: 'Moved to the kitchen', tag: 'moved' });
  // normalize drops unknown tags and tags on non-notes
  expect(await page.evaluate(() => normalizePlant({ name: 'x', log: [{ type: 'note', date: '2027-06-01', text: 'a', tag: 'bogus' }, { type: 'water', date: '2027-06-01', tag: 'newLeaf' }] }).log))
    .toEqual([{ type: 'note', date: '2027-06-01', text: 'a' }, { type: 'water', date: '2027-06-01' }]);
});

test('Archive leaves Today, the badge, the sitter sheet and the calendar; Plants has an Archived filter; restore brings it back', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [gone] = await seed(page, [
    { name: 'Gift fern', waterEveryDays: 7, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-05-20' }],
      checkups: [{ ...CHECKUP, outcome: null, outcomeDate: undefined, followUp: '2027-06-09' }] },
    { name: 'Stays', waterEveryDays: 7, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-05-20' }] }]);
  expect(await page.evaluate(() => dueCount())).toBe(3); // 2 waterings + the follow-up
  await page.evaluate(() => { location.hash = '#/plants'; });   // 1.18.4: Archive lives in the card menu and Edit, not More
  await page.getByRole('button', { name: 'Actions for Gift fern' }).click();
  await page.locator('.collection-sheet').getByRole('button', { name: 'Archive plant' }).click();
  await page.locator('#dialog button[type="submit"]').click();
  await expect(page.locator('#dlg-err')).toHaveText('Choose a reason.');
  await page.locator('#dialog input[value="gifted"]').check();
  await page.locator('#dialog button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Gift fern archived');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, gone);
  await expect(page.locator('.archived-card')).toContainText('Gifted');
  expect(await page.evaluate(id => byId(id).archived, gone)).toEqual({ date: '2027-06-10', reason: 'gifted' });
  expect(await page.evaluate(() => [dueCount(), activePlants().map(p => p.name), icsSignature()].slice(0, 2))).toEqual([1, ['Stays']]);
  await page.evaluate(() => { location.hash = '#/today'; });
  await expect(page.locator('.today')).not.toContainText('Gift fern');
  await page.evaluate(() => { location.hash = '#/sitter'; });
  await expect(page.locator('main')).not.toContainText('Gift fern');
  await page.evaluate(() => { location.hash = '#/plants'; });
  await expect(page.locator('.card-name')).toHaveText(['Stays']);
  await expect(page.locator('.collection .muted').first()).toContainText('1 archived');
  await page.getByRole('button', { name: 'Sort and filter' }).click();
  await page.locator('.collection-sheet').getByRole('button', { name: 'Archived', exact: true }).click();
  await expect(page.locator('.card-name')).toHaveText(['Gift fern']);
  await expect(page.locator('.card-due')).toHaveText('Gifted · archived');
  // Restore reviews the next check, then it is back with its follow-up
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, gone);
  await page.locator('.archived-card').getByRole('button', { name: 'Restore plant' }).click();
  await expect(page.locator('#dialog')).toContainText('check the soil today');
  await expect(page.locator('#dialog')).toContainText('1 check-up follow-up will show again');
  await page.locator('#dialog button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Gift fern is back');
  expect(await page.evaluate(id => ['archived' in byId(id), dueCount()], gone)).toEqual([false, 3]);
  expect(await page.evaluate(async id => 'archived' in (await DB.allPlants()).find(p => p.id === id), gone)).toBe(false);
});

test('Backup keeps archived plants and milestones; a future archive date is pulled back to today; counts and CSV', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ ...RICH, archived: { date: '2027-06-09', reason: 'lost' } }, { name: 'Two', acquiredDate: '2027-06-01' }]);
  await page.evaluate(() => { location.hash = '#/settings'; });
  await expect(page.locator('.backup-counts')).toHaveText('Includes 2 plants (1 archived), 2 photos, 5 care entries, 1 check-up, 1 soil check.');
  const backup = await page.evaluate(() => new Promise(resolve => {
    saveFile = async (name, type, blob) => { resolve(blob.text().then(JSON.parse)); return 'saved'; };
    buildBackup();
  }));
  expect(backup.plants[0].archived).toEqual({ date: '2027-06-09', reason: 'lost' });
  expect(backup.plants[0].log[2]).toEqual({ type: 'note', date: '2027-06-05', text: 'New leaf', tag: 'newLeaf' });
  backup.plants[0].archived.date = '2027-08-01';
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.setInputFiles('#s-import', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.locator('#dialog button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Imported 2 plants');
  expect(await page.evaluate(() => state.plants.find(p => p.name === 'Fern').archived)).toEqual({ date: '2027-06-10', reason: 'lost' });
  // CSV: header, no photo rows, formulas neutralised, quotes doubled
  const csv = await page.evaluate(() => careCSV());
  const lines = csv.replace(/^﻿/, '').trim().split('\r\n');
  expect(lines[0]).toBe('"Date","Plant","Room","Kind","What","Details"');
  expect(csv).not.toContain('photo');
  expect(csv).toContain('"2027-06-06","Fern","Hall","Note","Note","\'=HYPERLINK(""http://x"")"');
  expect(csv).toContain('"2027-06-05","Fern","Hall","Note","New leaf",""');
  for (const line of lines.slice(1)) for (const cell of line.slice(1, -1).split('","')) expect(cell).not.toMatch(/^[=+\-@]/);
  expect(await page.evaluate(() => csvCell('-2+3'))).toBe('"\'-2+3"');
  expect(await page.evaluate(() => csvCell('@SUM(A1)'))).toBe('"\'@SUM(A1)"');
  // The button saves a .csv
  const saved = await page.evaluate(() => new Promise(resolve => { saveFile = async (name, type) => { resolve([name, type]); return 'downloaded'; }; exportCSV(); }));
  expect(saved).toEqual(['windowsill-care-log-2027-06-10.csv', 'text/csv']);
});
