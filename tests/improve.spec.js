// 1.25.1 improvement pass (Logan: "run through Windowsill and make significant improvements").
const { test, expect, boot, seed, noHScroll, settled } = require('./helpers');

test('Add plant draws a pot only when its row nears the box, and rows keep their height', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/add' });
  const opts = page.locator('.species-opt');
  const kinds = await page.evaluate(() => CARE_LIBRARY.filter(s => !s.generic).length);
  await expect(opts).toHaveCount(kinds);
  // the first rows have their pots at once (no empty flash), the far ones wait
  await expect(opts.nth(0).locator('svg.pot')).toHaveCount(1);
  await expect.poll(() => page.locator('.species-opt svg.pot').count()).toBeLessThan(40);
  await expect(opts.last().locator('.pot-slot')).toHaveCount(1);
  const before = await opts.last().evaluate(el => el.offsetHeight);
  const total = await page.locator('.species-list').evaluate(l => l.scrollHeight);
  await page.locator('.species-list').evaluate(l => { l.scrollTop = l.scrollHeight; });
  await expect(opts.last().locator('svg.pot')).toHaveCount(1);                    // drawn once it is near
  expect(await opts.last().evaluate(el => el.offsetHeight)).toBe(before);        // and nothing moved
  expect(await page.locator('.species-list').evaluate(l => l.scrollHeight)).toBe(total);
  // every kind still gets its own drawing
  await opts.last().click();
  await expect(page.locator('.add-preview svg.pot, .preview svg.pot').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('Add plant stays quick with 1,000 kinds in the list', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await page.evaluate(() => { const base = CARE_LIBRARY.filter(s => !s.generic); for (let k = 2; base.length * (k - 1) < 1000; k++) for (const s of base) CARE_LIBRARY.push({ ...s, name: s.name + ' ' + k }); });
  await page.evaluate(() => { location.hash = '#/add'; });
  await page.waitForSelector('.species-opt');
  expect(await page.locator('.species-opt').count()).toBeGreaterThanOrEqual(1000);
  expect(await page.locator('.species-opt svg.pot').count()).toBeLessThan(40);
  // a full redraw (clearing a search) is far inside one second even on a slow machine; it was over 2 s on a phone
  const ms = await page.evaluate(() => { const i = document.querySelector('#f-species'); const t = performance.now(); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); return performance.now() - t; });
  expect(ms).toBeLessThan(400);
  expect(errors).toEqual([]);
});

test('the Add list has a heading per letter that stays put while its plants scroll; none while searching', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/add' });
  const heads = await page.locator('.sp-letter').allTextContents();
  expect(heads[0]).toBe('Most common');
  expect(heads.slice(1)).toEqual([...new Set(heads.slice(1))].sort());            // each letter once, in order
  expect(heads.length).toBeGreaterThan(15);
  // each plant sits under its own letter
  const wrong = await page.evaluate(() => { let l = null; const bad = []; for (const el of document.querySelector('.species-list').children) {
    if (el.matches('.sp-letter')) l = el.textContent; else if (l !== 'Most common' && el.querySelector('.sp-name').textContent[0].toUpperCase() !== l) bad.push(el.textContent); } return bad; });
  expect(wrong).toEqual([]);
  // the heading of the plants on screen is pinned to the top of the box
  const list = page.locator('.species-list');
  await list.evaluate(l => { const c = [...l.querySelectorAll('.sp-letter')].find(x => x.textContent === 'C'); l.scrollTop = c.nextElementSibling.offsetTop - l.offsetTop + 80; });
  const pinned = await list.evaluate(l => { const c = [...l.querySelectorAll('.sp-letter')].find(x => x.textContent === 'C'); return Math.abs(c.getBoundingClientRect().top - l.getBoundingClientRect().top - l.clientTop); });
  expect(pinned).toBeLessThanOrEqual(1);
  expect(await page.locator('.sp-letter').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(13);
  await page.fill('#f-species', 'fern');
  await expect(page.locator('.sp-letter')).toHaveCount(0);
  expect(await noHScroll(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('search leads with names that start with the word, and says why another name matched', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/add' });
  const names = () => page.locator('.species-opt .sp-name').allTextContents();
  await page.fill('#f-species', 'ivy');
  const ivy = await names();
  const own = ivy.filter(n => /ivy/i.test(n)).length;
  expect(own).toBeGreaterThan(0);
  expect(ivy.slice(0, own).every(n => /ivy/i.test(n))).toBe(true);               // plants called ivy come first
  const pothos = page.locator('.species-opt', { hasText: 'Pothos' }).first();
  await expect(pothos.locator('.sp-aka')).toHaveText('Also called devil\'s ivy'); // found by another name: it says which
  await page.fill('#f-species', 'money');
  expect((await names())[0]).toBe('Money tree');                                  // starts with it: first
  await page.fill('#f-species', 'monstera deliciosa');
  await expect(page.locator('.species-opt').first().locator('.sp-bot')).toHaveText('Monstera deliciosa'); // Latin names still work
  await expect(page.locator('.species-opt .sp-aka')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a second plant of the same kind gets its own name; a name she typed stays', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Pothos', speciesKey: 'pothos' }, { name: 'pothos 2', speciesKey: 'pothos' }, { name: 'Other', speciesKey: 'pothos' }]);
  await page.evaluate(() => { location.hash = '#/add'; });
  await page.locator('.species-opt', { hasText: 'Pothos' }).first().click();
  await expect(page.locator('#f-name')).toHaveValue('Pothos 3');
  await page.locator('.sheet-head .link-btn').click();                           // back, pick another kind: the name follows
  await page.locator('.species-opt', { hasText: 'Snake plant' }).first().click();
  await expect(page.locator('#f-name')).toHaveValue('Snake plant');
  await page.fill('#f-name', 'Pothos');                                           // her own choice is never changed
  await page.getByRole('button', { name: 'Continue to care' }).click();
  await page.getByRole('button', { name: 'Add to my windowsill' }).click();
  await page.locator('dialog[open] button', { hasText: 'Add anyway' }).click();  // the app asks first: the filled-in name never causes this question
  await expect.poll(() => page.evaluate(() => state.plants.filter(p => p.name === 'Pothos').length)).toBe(2);
  // "Pothos 2" is still a plant named by its type: no repeated type line on its card
  expect(await page.evaluate(() => namedAsType({ name: 'Pothos 2', speciesKey: 'pothos' }) && !namedAsType({ name: 'Other', speciesKey: 'pothos' }))).toBe(true);
  expect(errors).toEqual([]);
});

for (const width of [360, 390]) {
  test(`the Undo message leaves the care ring in view on Home at ${width}px, and is full width elsewhere`, async ({ page, errors }) => {
    await page.setViewportSize({ width, height: 1100 });                        // tall enough that the tap needs no scroll: the ring stays at the top
    await boot(page, { time: '2027-06-10T09:00' });
    const [id] = await seed(page, [{ name: 'Grandma’s enormous variegated monstera', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-05-20' }] },
      { name: 'Aloe', waterEveryDays: 7, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-05-20' }] }]);
    await page.locator('li.row .btn.water, .row > .btn.water').first().click();
    await expect(page.locator('#toast')).toBeVisible();
    const box = () => page.evaluate(() => { const t = document.querySelector('#toast').getBoundingClientRect(), r = document.querySelector('.care-ring')?.getBoundingClientRect(); return { t: [t.left, t.right, t.top, t.bottom], r: r && [r.left, r.right, r.top, r.bottom], vw: innerWidth }; });
    const home = await box();
    expect(home.t[1]).toBeLessThanOrEqual(home.r[0] - 4);                         // the toast ends before the ring
    expect(home.t[1] - home.t[0]).toBeGreaterThanOrEqual(200);                    // and is still a readable width
    await expect(page.locator('.toast-btn')).toBeVisible();
    expect(await page.locator('.toast-btn').evaluate(el => { const r = el.getBoundingClientRect(); return r.right <= innerWidth && r.height >= 44; })).toBe(true);
    await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);         // same toast on another screen: full width again
    await page.waitForSelector('.profile-tabs'); await settled(page);
    const plant = await box();
    expect(plant.t[1] - plant.t[0]).toBeGreaterThanOrEqual(plant.vw - 26);
    expect(await noHScroll(page)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('the Care tab says how much to water', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id, custom] = await seed(page, [{ name: 'Monty', speciesKey: 'monstera' }, { name: 'Mystery' }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.locator('.profile-tabs button', { hasText: 'Care' }).click();
  const amount = await page.evaluate(() => CARE_BY_KEY.monstera.amount);
  await expect(page.locator('.care-row', { hasText: 'How much' }).locator('dd')).toHaveText(amount);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, custom);
  await page.locator('.profile-tabs button', { hasText: 'Care' }).click();
  await expect(page.locator('.care-row', { hasText: 'How much' })).toHaveCount(0); // a custom plant has no guide
  expect(errors).toEqual([]);
});

for (const width of [320, 360, 373]) {
  test(`tab labels are 13px and the bubble sits exactly on its tab at ${width}px`, async ({ page, errors }) => {
    await page.setViewportSize({ width, height: 700 });
    await boot(page, { time: '2027-06-10T09:00' });
    for (const tab of ['doctor', 'settings', 'today']) {
      await page.click(`[data-tab=${tab}]`);
      await expect(page.locator(`[data-tab=${tab}]`)).toHaveAttribute('aria-current', 'page');
      await expect.poll(() => page.evaluate(() => { const bar = document.querySelector('.tabbar'); const g = bar.querySelector('.tab-glass').getBoundingClientRect(), r = bar.querySelector('[aria-current="page"]').getBoundingClientRect();
        return Math.abs(g.left - r.left) + Math.abs(g.width - r.width); })).toBeLessThan(0.1);
    }
    const tabs = await page.locator('.tabbar a').evaluateAll(a => a.map(el => ({ fs: parseFloat(getComputedStyle(el).fontSize), fits: el.scrollWidth <= el.clientWidth, in: el.getBoundingClientRect().left >= 0 && el.getBoundingClientRect().right <= innerWidth })));
    expect(tabs.every(t => t.fs >= 13 && t.fits && t.in)).toBe(true);
    expect(await noHScroll(page)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('a saved check-up on an archived plant offers no reminders or pauses', async ({ page, errors }) => {
  await boot(page, { time: '2027-01-15T09:00' });
  const check = { id: 'c1', date: '2027-01-14', symptoms: ['yellow'], answers: { soil: 'wet' }, topCause: 'overwater', ranked: ['overwater', 'lowlight', 'aging'], checklistDone: [], followUp: null, outcome: null };
  const [gone, here] = await seed(page, [
    { name: 'Gone', speciesKey: 'monstera', acquiredDate: '2026-06-01', checkups: [check], archived: { date: '2027-01-14', reason: 'gifted' } },
    { name: 'Here', speciesKey: 'monstera', acquiredDate: '2026-06-01', checkups: [check] }]);
  await page.evaluate(id => openCheckup(byId(id), byId(id).checkups[0]), gone);
  await page.waitForSelector('.check');
  await expect(page.locator('.section[aria-labelledby="h-act"]')).toHaveCount(0);
  await expect(page.locator('main')).toContainText('Gone is archived, so there are no reminders for it.');
  await page.evaluate(() => { location.hash = '#/today'; });
  await page.waitForSelector('.today');
  await page.evaluate(id => openCheckup(byId(id), byId(id).checkups[0]), here);
  await expect(page.locator('.section[aria-labelledby="h-act"] .btn', { hasText: 'Remind me to re-check' })).toHaveCount(1);
  expect(errors).toEqual([]);
});
