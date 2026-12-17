const { test, expect, boot, seed, noHScroll } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });
const tab = (page, name) => page.getByRole('tab', { name }).click();
// 1.19.1: a history row opens a small sheet: Change date or details / Delete entry
const entry = async (page, cls, choice) => { await page.click(cls + ' .tl-open'); await page.locator('.collection-sheet').getByRole('button', { name: choice }).click(); };
async function setup(page) {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{
    name: 'Monty', room: 'Office', speciesKey: 'monstera', waterEveryDays: 7, feedEveryDays: 30, acquiredDate: '2026-10-10',
    log: [{ type: 'water', date: '2027-06-03' }, { type: 'note', date: '2027-06-09', text: 'New leaf' }],
    checkups: [{ id: 'c1', date: '2027-06-01', symptoms: ['yellow'], topCause: 'overwater', followUp: '2027-06-10', checklistDone: ['overwater:0'] }]
  }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.waitForSelector('.profile-stats');
  return id;
}

test('profile overview, care actions, recovery plan and tab positions @webkit', async ({ page, errors }) => {
  const id = await setup(page);
  await expect(page.locator('.with-you')).toContainText('8 months');
  await expect(page.locator('.stat-water')).toContainText('Today');
  await expect(page.locator('.plan-card')).toContainText('Follow-up due');
  await page.click('.plan-card summary');
  expect(await page.locator('.plan-card li').count()).toBe(await page.evaluate(() => CAUSE_BY_KEY.overwater.steps.length - 1));
  await page.click('.detail-bar button');
  await expect(page.locator('.detail-bar button')).toHaveAttribute('aria-pressed', 'true');
  await page.click('.primary-action');
  await expect(page.locator('.stat-water')).toContainText('In 7 days');
  await tab(page, 'Care');
  await expect(page.locator('.care').last()).toContainText('Humidity');
  await page.locator('main').evaluate(el => el.scrollTop = 350);
  await tab(page, 'History');
  await expect(page.locator('.journal-day').first()).toHaveText('Today');
  await expect(page.locator('.journal-day').nth(1)).toHaveText('Yesterday');
  await tab(page, 'Care');
  await expect.poll(() => page.locator('main').evaluate(el => el.scrollTop)).toBe(350);
  // 1.20.2: stepping back to the plant keeps the tab and spot; opening it again from Home starts at the top on Overview.
  await page.click('[data-tab=today]');
  await page.goBack();
  await expect(page.locator('#profile-tab-1')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => page.locator('main').evaluate(el => el.scrollTop)).toBe(350);
  await page.click('[data-tab=today]');
  await page.click('.card');
  await expect(page.locator('#profile-tab-0')).toHaveAttribute('aria-selected', 'true');
  expect(await page.locator('main').evaluate(el => el.scrollTop)).toBe(0);
  expect(await page.evaluate(id => byId(id).favorite, id)).toBe(true);
  expect(errors).toEqual([]);
});

test('history edit, filter, failed save, reload and delete @webkit', async ({ page, errors }) => {
  await setup(page);
  await tab(page, 'History');
  await expect(page.getByRole('button', { name: 'Show notes' })).toBeHidden(); // 1.22: a short history has no search or filters
  await page.evaluate(() => { const p = state.plants[0]; for (let i = 0; i < 10; i++) p.log.push({ type: 'mist', date: '2027-05-' + String(10 + i) }); render(false); });
  await page.getByRole('button', { name: 'Show notes' }).click();
  await expect(page.locator('.tl-item')).toHaveCount(1);
  await entry(page, '.tl-note', 'Change date or details');
  await page.fill('dialog textarea', 'Another leaf');
  await page.fill('dialog input[type=date]', '2027-06-10');
  await page.click('dialog[open] .primary');
  await expect(page.locator('.tl-text')).toHaveText('Another leaf');
  await expect(page.locator('.journal-day')).toHaveText('Today');
  await page.reload();
  await tab(page, 'History');
  await expect(page.locator('.tl-note .tl-text')).toHaveText('Another leaf');
  await page.evaluate(() => {
    const original = DB.putPlant;
    DB.putPlant = async () => { DB.putPlant = original; throw new Error('storage full'); };
  });
  await entry(page, '.tl-water', 'Delete entry');
  await page.click('dialog[open] .danger');
  await expect(page.locator('#toast')).toContainText('Couldn’t save');
  await expect(page.locator('.tl-water')).toHaveCount(1);
  await entry(page, '.tl-water', 'Delete entry');
  await page.click('dialog[open] .danger');
  await expect(page.locator('.tl-water')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('gallery comparison, independent cover copy and photo viewer @webkit', async ({ page, errors }) => {
  await setup(page);
  for (const color of ['red', 'green', 'blue']) {
    const png = await page.evaluate(color => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = color; ctx.fillRect(0, 0, 300, 150);
      return canvas.toDataURL().split(',')[1];
    }, color);
    await page.setInputFiles('#growth-input', { name: color + '.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await expect.poll(() => page.evaluate(() => state.plants[0].growth.length)).toBe(['red', 'green', 'blue'].indexOf(color) + 1);
  }
  await page.evaluate(() => { const p = state.plants[0]; p.growth.forEach(g => g.checkupId = 'c1'); render(false); });
  await expect(page.locator('.plan-image')).toHaveCount(2);
  await tab(page, 'History');
  await page.selectOption('[aria-label="Before photo"]', '1');
  await page.selectOption('[aria-label="After photo"]', '0');
  await page.locator('.photo-stage input').press('ArrowRight');
  await expect(page.locator('.photo-stage input')).toHaveValue('51');
  await expect(page.locator('.photo-stage')).toHaveAttribute('style', /51%/);
  await page.locator('.gallery .open-photo').first().click();
  await page.getByRole('button', { name: 'Use as profile photo' }).click();
  await expect(page.locator('.detail-photo')).toHaveCount(1);
  expect(await page.evaluate(() => {
    const p = state.plants[0];
    return !!p.thumbId && p.growth.every(g => g.id !== p.photoId);
  })).toBe(true);
  await page.locator('.gallery-cap button').first().click();
  await page.click('dialog[open] .danger');
  await expect(page.locator('.gallery-item')).toHaveCount(2);
  const original = await page.evaluate(() => {
    const save = DB.putPlantAndPhotos;
    DB.putPlantAndPhotos = async () => { DB.putPlantAndPhotos = save; throw new Error('Storage full'); };
    return state.plants[0].photoId;
  });
  await page.locator('.gallery .open-photo').first().click();
  await page.getByRole('button', { name: 'Use as profile photo' }).click();
  await page.click('#dialog[open] .primary');
  await expect(page.locator('#toast')).toContainText('Couldn’t save');
  expect(await page.evaluate(() => state.plants[0].photoId)).toBe(original);
  await page.reload();
  await page.click('.detail-photo');
  await expect.poll(() => page.locator('.viewer-image').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.click('[aria-label="Close photo"]');
  await expect(page.locator('.profile-viewer')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('profile panels fit small screens and keyboard tabs respect reduced motion @webkit', async ({ page, errors }) => {
  await setup(page);
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.setViewportSize({ width: 320, height: 680 });
  for (const i of [0, 1, 2]) {
    const current = page.locator('#profile-tab-' + i);
    await expect(current).toHaveAttribute('aria-selected', 'true');
    expect(await noHScroll(page)).toBe(true);
    expect(await page.locator('.detail').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await current.press('ArrowRight');
  }
  await expect(page.locator('.profile-stats')).toBeVisible();
  expect(errors).toEqual([]);
});


test('long history expands on demand, shortcuts and accessible panels', async ({ page, errors }) => {
  await setup(page);
  await page.evaluate(() => {
    for (let n = 1; n <= 40; n++) state.plants[0].log.push({ type: 'mist', date: addDays(todayKey(), -n) });
    render(false);
  });
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  for (const panel of ['Care', 'History']) {
    await tab(page, panel);
    await page.locator('#profile-panel').evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    const violations = await page.evaluate(async () => (await axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
    })).violations.map(v => [v.id, v.nodes.map(n => n.target)]));
    expect(violations).toEqual([]);
  }
  await expect(page.locator('.tl-item')).toHaveCount(20);
  await page.getByRole('button', { name: /Load more/ }).click();
  await expect(page.locator('.tl-item')).toHaveCount(40);
  // 1.19.1: History = growth photos, the timeline, the 12-week grid, then leaf color. Care = her plant, then the guide.
  expect(await page.locator('#profile-panel h2').allTextContents()).toEqual(['Growth photos', 'History', 'Last 12 weeks', 'Leaf color checks']);
  await expect(page.locator('#h-checkups')).toHaveCount(0);
  await tab(page, 'Care');
  await expect(page.locator('#h-cal')).toHaveCount(0);
  expect(await page.locator('#profile-panel h2').allTextContents()).toEqual(['Your plant', 'Care guide']);
  expect(errors).toEqual([]);
});

test('secondary care actions and correcting watering dates update the profile @webkit', async ({ page, errors }) => {
  await setup(page);
  const action = name => page.locator('.profile-actions').getByRole('button', { name, exact: true }).click();
  await action('Mist');
  await expect(page.locator('.latest-activity')).toContainText('Last: Misted');
  await action('Note');
  await page.fill('#dialog textarea', 'Repot soon');
  await page.click('#dialog[open] .primary');
  await expect(page.locator('.latest-activity')).toContainText('Last: Note');
  await page.click('.profile-more summary');
  await action('Repot');
  await expect(page.locator('.latest-activity')).toContainText('Last: Repotted');
  await page.click('.latest-activity button');
  await expect(page.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.tl-repot')).toHaveCount(1);
  await entry(page, '.tl-water', 'Change date or details');
  await page.fill('#dialog input[type=date]', '2027-06-09');
  await page.click('#dialog[open] .primary');
  await expect(page.locator('#toast')).toContainText('Entry updated');
  await tab(page, 'Overview');
  await expect(page.locator('.stat-water')).toContainText('In 6 days');
  expect(errors).toEqual([]);
});

test('1.15.13 overview: water status, Water and Still damp share one card; other care stays one tap away', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [due, fine] = await seed(page, [{ name: 'Due', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-01' }] },
    { name: 'Fine', waterEveryDays: 7, feedEveryDays: null, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-09' }] }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, due);
  const card = page.locator('.water-card');
  await expect(card.locator('.primary-action')).toBeVisible();
  await expect(card.locator('.still-damp')).toBeVisible();
  await expect(page.locator('.profile-tools > .action')).toHaveCount(4);
  await expect(page.locator('.profile-facts .fact-row')).toHaveCount(2);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, fine);
  await expect(page.locator('.stat-water')).toContainText('In 6 days');
  await expect(page.locator('.still-damp')).toHaveCount(0);
  await expect(page.locator('.profile-facts')).toContainText('No feeding reminders');
  await expect(page.locator('.doctor-row')).toHaveAttribute('href', '#/doctor/plant/' + encodeURIComponent(fine));
  expect(errors).toEqual([]);
});
