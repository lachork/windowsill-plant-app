// 1.22 "Easy to use" (Logan: as simple as Apple's apps, for any age): one next step per screen, controls only when
// they are needed, everyday words. Add plant and the soil sheet have their own checks in add-plant / soil-checks.
const { test, expect, boot, seed, noHScroll, addCare } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

test('Add plant: three steps in order, Back steps back, the name is asked for where it is typed @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/add' });
  const count = page.locator('.add-count .doc-step-label'), leave = page.locator('.sheet-head .link-btn');
  await expect(count).toHaveText('Step 1 of 3');
  await expect(leave).toHaveText('Cancel');
  await expect(page.locator('.add-step')).toHaveCount(0);                       // no tabs to tap out of order
  await expect(page.locator('.species-opt').nth(11)).toBeVisible();             // the common plants lead the list
  await page.fill('#f-species', 'zzzz');
  await expect(page.locator('.species-none')).toContainText('I don’t know what it is');
  await page.fill('#f-species', '');
  await page.getByRole('button', { name: 'Snake plant', exact: true }).click();
  await expect(count).toHaveText('Step 2 of 3');
  await expect(page.locator('#f-name')).toHaveValue('Snake plant');             // nothing to type to carry on
  await page.fill('#f-name', '');
  await addCare(page);
  await expect(count).toHaveText('Step 2 of 3');                                // stays, and says why, here
  await expect(page.locator('#f-name-err')).toBeVisible();
  await page.fill('#f-name', 'Sid');
  await addCare(page);
  await expect(count).toHaveText('Step 3 of 3');
  await expect(page.locator('.add-stage:visible h2')).toHaveText('Watering Sid');
  await expect(page.locator('#f-water-choice input:checked')).toHaveValue('unknown');
  await expect(page.locator('#f-light input:checked')).toHaveValue(await page.evaluate(() => CARE_BY_KEY['snake-plant'].light));
  await expect(page.locator('#f-feed')).toBeHidden();                           // feeding and notes wait under More options
  const days = Number(await page.locator('#f-water').inputValue());
  await page.getByRole('button', { name: 'Increase watering interval' }).click();
  await expect(page.locator('#f-water')).toHaveValue(String(days + 1));
  await page.locator('#f-water-choice input[value=yesterday]').check();
  expect(await noHScroll(page)).toBe(true);
  await leave.click();
  await expect(count).toHaveText('Step 2 of 3');
  await addCare(page);
  await page.getByRole('button', { name: 'Add to my windowsill' }).click();
  await page.waitForSelector('.detail-head');
  expect(await page.evaluate(() => { const p = state.plants[0]; return [p.name, p.speciesKey, p.waterEveryDays, p.log]; }))
    .toEqual(['Sid', 'snake-plant', days + 1, [{ type: 'water', date: '2027-06-09' }]]);
  expect(errors).toEqual([]);
});

test('"Check soil" is the big button wherever the app says to check the soil; Water stays one tap away', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Mystery', waterUnknown: true, acquiredDate: '2027-06-01' }]);
  const row = page.locator('.care-list .row');
  await expect(row.locator('.btn')).toHaveText('Check soil');
  await expect(row.locator('.row-extra .link-btn')).toHaveText('Water');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  const card = page.locator('.water-card');
  await expect(card.locator('.primary-action')).toHaveText('Check soil');
  await card.locator('.water-instead').click();
  await expect.poll(() => page.evaluate(id => byId(id).log, id)).toEqual([{ type: 'water', date: '2027-06-10' }]);
  expect(errors).toEqual([]);
});

test('a small windowsill shows no list tools or history filters; taps are 44px; Undo stays 8 seconds', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Fern', room: 'Kitchen', waterEveryDays: 7, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-01' }] },
    { name: 'Ivy', room: 'Hall', waterEveryDays: 7, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-02' }] }]);
  await expect(page.locator('#plant-search, .room-strip, .layout-toggle')).toHaveCount(0);
  await expect(page.locator('.care-ring')).toHaveText('0 of 2');
  const short = await page.evaluate(() => [...document.querySelectorAll('.care-list button, .home-plants button')]
    .filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.className + ' ' + b.textContent));
  expect(short).toEqual([]);
  await page.getByRole('button', { name: 'Water Fern' }).click();
  await page.clock.runFor(6000);
  await expect(page.locator('#toast button')).toHaveText('Undo');                // 5 seconds was short
  await page.clock.runFor(3500);
  await expect(page.locator('#toast')).toBeHidden();
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.locator('.profile-tabs button', { hasText: 'History' }).click();
  await expect(page.locator('.history .tl-item')).toHaveCount(2);
  await expect(page.locator('.history input[type=search], .history-kinds')).toHaveCount(2);
  for (const tool of await page.locator('.history input[type=search], .history-kinds').all()) await expect(tool).toBeHidden();
  expect(errors).toEqual([]);
});

test('Plant doctor result leads with one action; Settings speaks plainly and Erase all data still asks twice', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Fern', speciesKey: 'boston-fern', acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-08' }] }]);
  await page.evaluate(id => { location.hash = '#/doctor/plant/' + id; }, id);
  await page.locator('.sym-tile', { hasText: 'Yellow leaves' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/doctor/ask');
  for (let i = 0; i < 6 && (await page.evaluate(() => location.hash)) === '#/doctor/ask'; i++) { await page.locator('.chip', { hasText: 'Not sure' }).click({ timeout: 2000 }).catch(() => {}); await page.clock.runFor(700); } // the last answer moves on by itself
  await page.waitForURL(/doctor\/result/);
  await expect(page.locator('#h-act')).toHaveText('What to do now');
  await expect(page.getByRole('button', { name: 'Remind me to re-check' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log what I did' })).toBeHidden();
  await page.locator('.doc-more-acts summary').click();
  await expect(page.getByRole('button', { name: 'Log what I did' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change watering schedule' })).toBeVisible();

  await page.evaluate(() => { location.hash = '#/settings'; });
  const text = await page.locator('.view.settings').innerText();
  for (const old of ['Hemisphere', 'Export', 'Import', 'CSV', 'Reset everything']) expect(text).not.toContain(old);
  await page.evaluate(() => document.querySelectorAll('.settings details').forEach(d => { d.open = true; }));
  const open = await page.locator('.view.settings').innerText();
  for (const old of ['Hemisphere', 'Export backup', 'Import backup', 'CSV', '30%']) expect(open).not.toContain(old);
  await page.locator('.pref-erase').click();
  await expect(page.locator('#dialog')).toContainText('Erase all data?');
  await page.locator('#dialog [type=submit]').click();
  await expect(page.locator('#dlg-err')).toContainText('Type ERASE');
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(await page.evaluate(() => state.plants.length)).toBe(1);
  expect(errors).toEqual([]);
});

// 1.22.1 fine-tuning (Logan: "refine and preserve it"): the slips found by walking every screen of 1.22.
test('Add plant: the keyboard’s Go key moves on instead of saving, and a filled-in name follows a new pick @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/add' });
  const count = page.locator('.add-count .doc-step-label');
  expect((await page.locator('.sheet-head .link-btn').boundingBox()).width).toBeGreaterThanOrEqual(44);
  await page.getByRole('button', { name: 'Monstera', exact: true }).click();
  await expect(page.locator('#f-name')).toHaveValue('Monstera');
  await expect(page.locator('.add-preview .pot-q, .add-preview [data-unknown]')).toHaveCount(0);
  expect(await page.locator('.add-preview').innerHTML()).not.toContain('>?<');     // no question mark before the question
  await page.locator('.sheet-head .link-btn').click();                             // Back to step 1
  await page.getByRole('button', { name: 'Snake plant', exact: true }).click();
  await expect(page.locator('#f-name')).toHaveValue('Snake plant');                // the name Windowsill filled in follows
  await page.fill('#f-name', 'Sid');
  await page.locator('.sheet-head .link-btn').click();
  await page.getByRole('button', { name: 'Pothos', exact: true }).click();
  await expect(page.locator('#f-name')).toHaveValue('Sid');                        // a name she typed stays
  await page.press('#f-name', 'Enter');
  await expect(count).toHaveText('Step 3 of 3');
  expect(await page.evaluate(() => state.plants.length)).toBe(0);                  // not saved behind her back
  const help = page.locator('.seg-help');
  await expect(help).toBeVisible();                                                // "Not sure" is chosen
  await page.locator('#f-water-choice input[value="today"]').check();
  await expect(help).toBeHidden();
  await page.locator('#f-water-choice input[value="unknown"]').check();
  await expect(help).toBeVisible();
  await page.locator('.sheet-head .link-btn').click();
  expect(await page.locator('.add-preview').innerHTML()).toContain('>?<');         // she said "Not sure": now the pot shows it
  await page.fill('#f-name', '');
  await page.press('#f-name', 'Enter');
  await expect(page.locator('#f-name-err')).toBeVisible();
  await expect(count).toHaveText('Step 2 of 3');
  expect(errors).toEqual([]);
});

test('the soil toast names the day Windowsill will really ask again; Erase says Erase; Add keeps its word', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const plants = [{ name: 'Spike', speciesKey: 'aloe-vera', waterEveryDays: 21, waterUnknown: true, acquiredDate: '2027-06-01' }];
  for (let i = 0; i < 8; i++) plants.push({ name: 'Plant ' + i, waterEveryDays: 7, acquiredDate: '2027-05-01', log: [{ type: 'water', date: '2027-06-08' }] });
  await seed(page, plants);
  await page.getByRole('button', { name: 'Check soil for Spike' }).click();
  await page.locator('.choice-btn[data-value="damp"]').click();
  await page.locator('.choice-btn[data-value="1"]').click();                       // watered yesterday: next check is 20 days off
  await expect(page.locator('.toast')).toContainText('Checking Spike again in 20 days');
  await page.locator('.toast button', { hasText: 'Undo' }).click();
  await expect.poll(() => page.evaluate(() => { const p = state.plants.find(x => x.name === 'Spike'); return [p.log.length, (p.observations || []).length, p.snoozeUntil]; })).toEqual([0, 0, null]);
  const add = page.locator('.collection-add');
  await expect(add).toHaveText('Add');                                             // nine plants: the tools appear, the word stays
  await expect(add).toHaveAccessibleName('Add plant');
  await expect(page.locator('.collection input[type=search]')).toBeVisible();
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.evaluate(() => document.querySelectorAll('.settings details').forEach(d => { d.open = true; }));
  await page.locator('.pref-erase').click();
  await expect(page.locator('#dialog [type=submit]')).toHaveText('Erase all data');
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(errors).toEqual([]);
});

test('a section opened at the bottom edge comes into view; the chosen segment stands out at night', async ({ page, errors }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Fern', speciesKey: 'boston-fern', acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-08' }] }]);
  await page.evaluate(id => { location.hash = '#/doctor/plant/' + id; }, id);
  await page.locator('.sym-tile', { hasText: 'Yellow leaves' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/doctor/ask');
  for (let i = 0; i < 6 && (await page.evaluate(() => location.hash)) === '#/doctor/ask'; i++) { await page.locator('.chip', { hasText: 'Not sure' }).click({ timeout: 2000 }).catch(() => {}); await page.clock.runFor(700); } // the last answer moves on by itself
  await page.waitForURL(/doctor\/result/);
  const more = page.locator('.doc-more-acts');
  // put "More options" on the last line above the tab bar, as it sits on a phone
  await page.evaluate(() => { const s = document.querySelector('.doc-more-acts summary'), bar = document.querySelector('.tabbar');
    window.scrollBy(0, s.getBoundingClientRect().bottom - bar.getBoundingClientRect().top + 8); });
  await more.locator('summary').evaluate(s => s.click());
  await expect.poll(() => page.evaluate(() => document.querySelector('.doc-more-acts').getBoundingClientRect().bottom <= document.querySelector('.tabbar').getBoundingClientRect().top)).toBe(true);
  await page.evaluate(id => { location.hash = '#/edit/' + id; }, id);
  await page.locator('.add-step', { hasText: 'Care' }).click();
  const colors = await page.evaluate(() => { const on = document.querySelector('#f-light input:checked + span'); return [getComputedStyle(on).backgroundColor, getComputedStyle(on.closest('.seg')).backgroundColor]; });
  expect(colors[0]).not.toBe(colors[1]);
  const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return c.startsWith('color(') ? (r + g + b) / 3 * 255 : (r + g + b) / 3; };
  expect(lum(colors[0])).toBeGreaterThan(lum(colors[1]) + 12);                    // lighter than its track, like iOS at night
  expect(errors).toEqual([]);
});

// 1.22.2 (Logan): a feed she skipped since spring read "101 days late". Only watering counts days late.
test('feeding never counts days late: Home says "Due", the plant page "Feeding is due"; watering still counts', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Monty', speciesKey: 'monstera', waterEveryDays: 9, feedEveryDays: 30, acquiredDate: '2026-05-01',
    log: [{ type: 'water', date: '2027-05-27' }, { type: 'feed', date: '2027-02-10' }] }]);
  const feed = page.locator('.care-list .row', { has: page.locator('.btn.feed') });
  await expect(feed.locator('.row-sub')).toContainText('Due');
  await expect(feed.locator('.late-text')).toHaveCount(0);
  await expect(feed).not.toContainText('late');
  const water = page.locator('.care-list .row', { has: page.locator('.btn.water') });
  await expect(water.locator('.late-text')).toHaveText('5 days late');
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await expect(page.locator('.fact-feed strong')).toHaveText('Feeding is due');
  await page.locator('.profile-tools .action', { hasText: 'Feed' }).click();
  await expect(page.locator('.fact-feed strong')).toHaveText('Feed in 30 days');
  expect(errors).toEqual([]);
});

// 1.22.3 (Logan): "we need to list all at once ... limit it to the size we have now but scrollable".
test('Add plant lists every kind in a box that scrolls by itself; the pick stays in view on the way back', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/add' });
  const kinds = await page.evaluate(() => CARE_LIBRARY.filter(s => !s.generic).length);
  const opts = page.locator('.species-opt');
  await expect(opts).toHaveCount(kinds);
  await expect(page.locator('.species-count')).toHaveText(`All ${kinds.toLocaleString('en-US')} kinds of plants. Scroll the list or type a name.`);
  expect(await opts.nth(0).textContent()).toContain('Pothos');                    // common ones first
  const rest = await opts.evaluateAll(list => list.slice(12).map(b => b.querySelector('.sp-name').textContent));
  expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b)));             // then A to Z
  const box = await page.locator('.species-list').evaluate(l => ({ h: l.clientHeight, sh: l.scrollHeight, bottom: l.getBoundingClientRect().bottom, vh: innerHeight }));
  expect(box.sh).toBeGreaterThan(box.h * 3);                                       // it scrolls inside itself
  expect(box.bottom).toBeLessThanOrEqual(box.vh);                                 // and fits on the screen
  const gap = await page.evaluate(() => {                                        // "I don't know" sits right under the count, on screen
    const c = document.querySelector('.species-count').getBoundingClientRect(), u = document.querySelector('.add-unknown').getBoundingClientRect();
    return { gap: u.top - c.bottom, bottom: u.bottom, vh: innerHeight };
  });
  expect(gap.gap).toBeLessThanOrEqual(2);
  expect(gap.bottom).toBeLessThanOrEqual(gap.vh);
  await page.locator('.species-list').evaluate(l => { l.scrollTop = l.scrollHeight; });
  await opts.last().click();
  await page.locator('.sheet-head .link-btn').click();
  // 1.23.1 (Logan): back on the list nothing looks selected and there is no check mark; the list stays where she was
  await expect(page.locator('.species-opt[aria-pressed], .species-opt .tick')).toHaveCount(0);
  await expect(page.locator('.chosen')).toHaveText('');
  expect(await page.evaluate(() => new Set([...document.querySelectorAll('.species-opt')].map(b => getComputedStyle(b).backgroundColor)).size)).toBe(1);
  const on = page.locator('.species-opt[data-last]');
  await expect.poll(() => on.evaluate(el => { const r = el.getBoundingClientRect(), b = el.parentElement.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; })).toBe(true);
  await page.fill('#f-species', 'hoya');
  await expect(page.locator('.species-count')).toHaveText('');
  expect(await opts.count()).toBeGreaterThan(1);
  expect(await noHScroll(page)).toBe(true);
  expect(errors).toEqual([]);
});
