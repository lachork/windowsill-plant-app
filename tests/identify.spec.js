// 1.18: organ labels per photo, close-match guidance, Identify again, weak matches and pets, follow-up outcome history.
const { test, expect, boot, seed } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });
const photo = { name: 'leaf.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
const click = (p, name) => p.getByRole('button', { name, exact: true }).click();
const organsSent = body => [...body.matchAll(/name="organs"\r\n\r\n([a-z]+)\r\n/g)].map(m => m[1]);

test('organ labels stay with their photo through remove, and go to Pl@ntNet in image order @webkit', async ({ page, errors }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await boot(page, { time: '2027-06-10T09:00', hash: '#/scan' });
  await page.evaluate(() => state.meta.plantnetConsent = true);
  const sent = [];
  await page.route('**/my-api.plantnet.org/**', r => {
    sent.push(organsSent(r.request().postDataBuffer().toString('latin1')));
    return r.fulfill({ json: { results: [
      { score: .42, species: { scientificNameWithoutAuthor: 'Epipremnum aureum', commonNames: ['Pothos'] } },
      { score: .40, species: { scientificNameWithoutAuthor: 'Monstera deliciosa', commonNames: ['Monstera'] } }] } });
  });
  await click(page, 'Auto capture');
  await page.setInputFiles('#scan-file', [photo, photo, photo]);
  const group = page.getByRole('group', { name: 'This photo shows' });
  await group.getByRole('button', { name: 'Leaf' }).click();                       // photo 1
  await click(page, 'Preview photo 2');
  await group.getByRole('button', { name: 'Bark' }).click();
  await click(page, 'Preview photo 3');
  await group.getByRole('button', { name: 'Flower' }).click();
  await expect(page.getByRole('button', { name: 'Preview photo 3, flower' })).toBeVisible();
  await click(page, 'Preview photo 2, bark');
  await click(page, 'Remove');
  await expect(page.getByRole('button', { name: 'Preview photo 2, flower' })).toBeVisible(); // the label moved with its photo
  await click(page, 'Preview photo 1, leaf');
  await expect(group.getByRole('button', { name: 'Leaf' })).toHaveAttribute('aria-pressed', 'true');
  await click(page, 'Identify plant');
  await expect(page.locator('#scan-res-h')).toHaveText('Two close matches');
  expect(sent).toEqual([['leaf', 'flower']]);
  await expect(page.locator('.scan-sheet')).toContainText('What to photograph next: Try the whole plant');
  await page.locator('.scan-sheet').getByRole('button', { name: 'Add another angle' }).click();
  await expect(page.locator('.scan-status, .scan-msg, main').first()).toContainText('Add another angle of the same plant');
  // Unlabelled photos are "auto"
  expect(await page.evaluate(async () => {
    let body; const f = window.fetch;
    window.fetch = async (u, o) => { body = o.body; throw new DOMException('stop', 'AbortError'); };
    await identify([new Blob(['a'], { type: 'image/jpeg' }), { blob: new Blob(['b'], { type: 'image/jpeg' }), organ: 'fruit' }, { blob: new Blob(['c']), organ: 'constructor' }]);
    window.fetch = f; return body.getAll('organs');
  })).toEqual(['auto', 'fruit', 'auto']);
});

test('a weak match never says a plant is safe for pets', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const key = await page.evaluate(() => CARE_LIBRARY.find(s => !s.generic && s.cats === 'safe' && s.dogs === 'safe').key);
  const r = await page.evaluate(k => [petText(CARE_BY_KEY[k], .2), petText(CARE_BY_KEY[k], .5), petText(CARE_BY_KEY[k])], key);
  expect(r[0]).not.toMatch(/\bsafe\b/);
  expect(r[0]).toContain('Treat it as toxic');
  expect(r[1]).toMatch(/Cats: safe/);
  expect(r[2]).toMatch(/Cats: safe/);
  const [id] = await seed(page, [{ name: 'Maybe', speciesKey: key, idScore: .2, acquiredDate: '2027-06-01' }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.getByRole('tab', { name: 'Care' }).click();
  await expect(page.locator('.care').last()).toContainText('not known until the species is confirmed');
  await page.evaluate(() => { location.hash = '#/sitter'; });
  await expect(page.locator('main')).toContainText('Keep away from pets (safety unknown).');
  // Choosing the species by hand confirms it
  await page.evaluate(id => { location.hash = '#/edit/' + id; }, id);
  await page.waitForSelector('#f-name');
  expect(await page.evaluate(() => state.draft.idScore)).toBe(.2);
});

test('Identify again: compare, keep dates and follow-ups, History entry, Undo; new care only when ticked', async ({ page, errors }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await boot(page, { time: '2027-06-10T09:00' });
  await page.evaluate(() => state.meta.plantnetConsent = true);
  const [id] = await seed(page, [{ name: 'Leafy', speciesKey: 'pothos', waterEveryDays: 9, acquiredDate: '2027-05-01',
    log: [{ type: 'water', date: '2027-06-05' }],
    checkups: [{ id: 'c1', date: '2027-06-08', symptoms: ['yellow'], answers: {}, topCause: 'overwater', ranked: ['overwater', 'rootrot', 'lowlight'], checklistDone: [], followUp: '2027-06-15', outcome: null }] }]);
  const before = await page.evaluate(id => [dueDate(byId(id)), byId(id).checkups[0].followUp], id);
  await page.route('**/my-api.plantnet.org/**', r => r.fulfill({ json: { results: [
    { score: .91, species: { scientificNameWithoutAuthor: 'Monstera deliciosa', commonNames: ['Swiss cheese plant'] } }] } }));
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.getByRole('tab', { name: 'Care' }).click();
  await page.getByRole('button', { name: 'Not right? Identify again' }).click();
  await expect(page.locator('h1')).toHaveText('Identify again · Leafy');
  await page.setInputFiles('#scan-file', photo);
  await click(page, 'Identify plant');
  await expect(page.locator('.scan-sheet')).toContainText('Keep it as it is');
  await expect(page.locator('.scan-sheet')).not.toContainText('Add manually');
  await click(page, 'Yes, that’s my plant');
  const dlg = page.locator('#dialog');
  await expect(dlg).toContainText('Update Leafy?');
  await expect(dlg.locator('.reid-compare')).toContainText('Pothos');
  await expect(dlg.locator('.reid-compare')).toContainText('Monstera deliciosa');
  await dlg.locator('button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Leafy is now');
  await expect(page).toHaveURL(new RegExp('#/plant/' + id));
  let p = await page.evaluate(async id => (await DB.allPlants()).find(x => x.id === id), id);
  expect([p.speciesKey, p.sci, p.idScore, p.waterEveryDays, p.name]).toEqual(['monstera', 'Monstera deliciosa', .91, 9, 'Leafy']);
  expect(await page.evaluate(id => [dueDate(byId(id)), byId(id).checkups[0].followUp], id)).toEqual(before);
  expect(p.log.at(-1)).toEqual({ type: 'note', date: '2027-06-10', text: expect.stringMatching(/^Was Pothos.*, now Monstera/), tag: 'identified' });
  expect(await page.evaluate(id => historyEvents(byId(id))[0].title, id)).toBe('Identified again');
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#toast')).toContainText('Undone');
  p = await page.evaluate(async id => (await DB.allPlants()).find(x => x.id === id), id);
  expect([p.speciesKey, p.sci ?? null, 'idScore' in p, p.log.length]).toEqual(['pothos', null, false, 1]);
  // Ticking "Also use its care schedule" takes the new numbers
  await page.evaluate(id => { const m = { sci: 'Monstera deliciosa', common: 'Monstera', score: .9, photos: [], care: careMatch('Monstera deliciosa', [], '', '') }; m.lib = m.care.sp; reidentify(byId(id), m); }, id);
  await page.locator('#reid-care').check();
  await page.locator('#dialog button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Leafy is now');
  expect(await page.evaluate(id => byId(id).waterEveryDays, id)).toBe(await page.evaluate(() => tuneCare(CARE_BY_KEY.monstera, { light: 'medium' }).waterEveryDays));
});

test('follow-ups keep every Better / Same / Worse; the card shows photos, steps done and earlier answers', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  // Saved before 1.18: one outcome, no history
  expect(await page.evaluate(() => normalizeCheckup({ id: 'o', date: '2027-05-01', symptoms: ['yellow'], topCause: 'overwater', ranked: ['overwater'], outcome: 'same', outcomeDate: '2027-05-08' }).outcomes))
    .toEqual([{ date: '2027-05-08', outcome: 'same' }]);
  const [id] = await seed(page, [{ name: 'Fern', acquiredDate: '2027-05-01',
    growth: [{ id: 'g1', date: '2027-06-01', photo: PNG, checkupId: 'c1' }, { id: 'g2', date: '2027-06-09', photo: PNG }],
    checkups: [{ id: 'c1', date: '2027-06-01', symptoms: ['yellow'], answers: {}, topCause: 'overwater', ranked: ['overwater', 'rootrot', 'lowlight'],
      checklistDone: ['overwater:0', 'overwater:1'], followUp: '2027-06-10', outcome: null, outcomes: [{ date: '2027-06-05', outcome: 'same' }] }] }]);
  await page.evaluate(() => { location.hash = '#/today'; });
  const card = page.locator('.followup');
  await expect(card).toContainText('2 of');
  await expect(card).toContainText('Earlier: About the same on Jun 5');
  await expect(card.locator('img.fu-photo')).toHaveCount(2);
  await card.getByRole('button', { name: 'Better' }).click();
  await expect(page.locator('#toast')).toContainText('doing better');
  const c = await page.evaluate(async id => (await DB.allPlants()).find(x => x.id === id).checkups[0], id);
  expect(c.outcomes).toEqual([{ date: '2027-06-05', outcome: 'same' }, { date: '2027-06-10', outcome: 'better' }]);
  expect(c.symptoms).toEqual(['yellow']); // original findings untouched
  expect(await page.evaluate(id => historyEvents(byId(id)).filter(e => e.title.startsWith('Update')).map(e => e.title), id))
    .toEqual(['Update: Better', 'Update: About the same']);
});
