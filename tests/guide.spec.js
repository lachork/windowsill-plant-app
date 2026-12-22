// 1.29: the four ideas Logan picked from the bug pass: the Plant guide (look up a plant without adding it), a plant
// opened from the windowsill grows out of its pot, the late-night greeting, "Check soil" in the Plant Doctor picker.
const { test, expect, boot, seed, settled, noHScroll } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

test('Plant guide: look up any plant, read its care and pet safety, nothing is added until she asks @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Monty', speciesKey: 'monstera', acquiredDate: '2027-01-01' }]);
  await page.getByRole('button', { name: /Add plant/ }).click();
  await page.getByRole('button', { name: 'Look up a plant' }).click();
  await expect(page.locator('h1')).toHaveText('Plant guide');
  await expect(page.locator('.guide-count')).toHaveText('All 1,000 kinds of plants, A to Z.');
  for (const w of [320, 390, 440]) { await page.setViewportSize({ width: w, height: 740 }); expect(await noHScroll(page), 'list at ' + w).toBe(true); }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.guide-list a.species-opt')).toHaveCount(1000);
  expect(await page.locator('.guide-list svg.pot').count()).toBeLessThan(60); // pots are drawn as their rows come near
  await page.fill('#guide-search', 'bird’s nest');                            // typed on an iPhone
  await expect(page.locator('.guide-list .sp-name').first()).toHaveText("Bird's nest fern");
  await page.fill('#guide-search', 'zzzzqq');
  await expect(page.locator('.guide-count')).toHaveText('No plant with that name. Try another word.');
  await page.fill('#guide-search', 'monstera');
  await page.locator('.guide-list a.species-opt').first().click();
  await expect(page.locator('h1')).toHaveText('Monstera');
  const text = await page.locator('main').innerText();
  for (const part of ['Monstera deliciosa', 'How often', 'Light', 'Watering', 'How much', 'Humidity', 'Temperature', 'Pets', 'Cats: toxic', 'Common problems', 'On your windowsill: Monty.'])
    expect(text, part).toContain(part);
  expect(text).not.toMatch(/\bnull\b|\bundefined\b|NaN/);
  expect(await noHScroll(page)).toBe(true);
  // Back keeps her search.
  await page.goBack(); await settled(page);
  await expect(page.locator('#guide-search')).toHaveValue('monstera');
  expect(await page.evaluate(() => state.plants.length)).toBe(1);
  // "Add this plant" opens Add with the kind chosen; she still decides.
  await page.locator('.guide-list a.species-opt').nth(1).click();
  await page.waitForSelector('.guide-kind');
  const kind = await page.locator('h1').textContent();
  await page.getByRole('button', { name: 'Add this plant' }).click();
  await expect(page.locator('#f-name')).toHaveValue(kind);
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
  expect(await page.evaluate(() => state.plants.length)).toBe(1);
  // Settings has it too; an unknown key and a hidden general entry say so instead of breaking.
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.locator('a.pref-link[href="#/guide"]').click();
  await expect(page.locator('h1')).toHaveText('Plant guide');
  for (const bad of ['#/guide/nope', '#/guide/general-fern', '#/guide/__proto__']) {
    await page.evaluate(h => { location.hash = h; }, bad);
    await expect(page.locator('h1')).toHaveText('Plant not in the guide');
  }
  expect(errors).toEqual([]);
});

test('a plant opened from the windowsill grows out of its pot; reduced motion and photo pages do not', async ({ page, errors }) => {
  await boot(page);
  await seed(page, [{ name: 'Aloe', speciesKey: 'aloe-vera' }, { name: 'Fern', speciesKey: 'boston-fern' }]);
  await settled(page);
  const pot = page.locator('a.shelf-pot').nth(1);
  const from = await pot.locator('svg.pot').boundingBox();
  await pot.click(); await page.waitForSelector('.detail');
  const fly = page.locator('body > .pot-return[inert][aria-hidden="true"]');
  await expect(fly).toHaveCount(1);
  // It starts on the sill pot and ends on the page's big pot; the view itself does not slide sideways.
  const start = await fly.evaluate(el => { const a = el.getAnimations()[0]; a.pause(); a.currentTime = 0; const r = el.getBoundingClientRect(); a.play(); return { x: r.left, y: r.top, w: r.width }; });
  expect(Math.abs(start.x - from.x)).toBeLessThan(2); expect(Math.abs(start.y - from.y)).toBeLessThan(2); expect(Math.abs(start.w - from.width)).toBeLessThan(2);
  expect(await page.locator('#main > .view').evaluate(el => el.getAnimations().map(a => String(a.effect.getKeyframes()[0].transform)).join())).not.toContain('translateX');
  await expect(fly).toHaveCount(0);
  await settled(page);
  expect(await page.locator('.detail-pot svg.pot').evaluate(el => getComputedStyle(el).opacity)).toBe('1');
  await page.goBack(); await page.waitForSelector('.today'); await settled(page);
  await expect(page.locator('body > .pot-return')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('a.shelf-pot').first().click(); await page.waitForSelector('.detail');
  await expect(page.locator('body > .pot-return')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('late at night the greeting asks "Up late?"; Plant Doctor says Check soil for a plant with an unknown last watering', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T02:30' });
  await expect(page.locator('h1.greet')).toHaveText('Up late, Bri?');
  expect(await page.evaluate(() => [0, 4, 5, 23].map(h => greeting(new Date(2027, 5, 10, h, 0))))).toEqual(['Up late, Bri?', 'Up late, Bri?', 'Good morning, Bri!', 'Good evening, Bri!']);
  expect(await page.evaluate(() => greeting(new Date(2027, 7, 31, 1, 0)))).toBe('Happy birthday, Bri!');
  await seed(page, [{ name: 'Mystery', waterUnknown: true, acquiredDate: '2027-06-01', room: 'Hall' },
    { name: 'Known', room: 'Den', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-03' }] }]);
  await page.evaluate(() => { location.hash = '#/doctor'; });
  await expect(page.locator('.doc-plant', { hasText: 'Mystery' }).locator('.doc-plant-status')).toHaveText('Check soil');
  await expect(page.locator('.doc-plant', { hasText: 'Known' }).locator('.doc-plant-status')).toHaveText('Den'); // due today, known: unchanged
  expect(errors).toEqual([]);
});

for (const scheme of ['light', 'dark']) test(`${scheme}: the Plant guide list passes axe-core (WCAG 2.1 A/AA)`, async ({ page, errors }) => {
  const AXE = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  await page.emulateMedia({ colorScheme: scheme });
  await boot(page, { hash: '#/guide' });
  await page.fill('#guide-search', 'fern'); await settled(page);
  await page.addScriptTag({ content: AXE });
  const v = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map(x => x.id + ': ' + x.nodes[0].html.slice(0, 120)));
  expect(v).toEqual([]);
  expect(await page.evaluate(() => [...document.querySelectorAll('.guide a, .guide button, .guide input')].filter(e => e.getBoundingClientRect().height < 44).map(e => e.outerHTML.slice(0, 80)))).toEqual([]);
  expect(errors).toEqual([]);
});
