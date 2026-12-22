// 1.28 Tidy shelves (Logan: with a lot of plants the sill should stay "nice and clean ... not super compact and ugly").
const { test, expect, boot, seed, noHScroll } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

const plants = n => Array.from({ length: n }, (_, i) => ({ name: 'Plant number ' + (i + 1), waterEveryDays: 7 + (i % 5), acquiredDate: '2026-01-05',
  log: [{ type: 'water', date: '2027-03-0' + (1 + (i % 9)) }] }));
const shape = page => page.evaluate(() => {
  const shelf = document.querySelector('.shelf'), sr = shelf.getBoundingClientRect();
  return { tiers: shelf.classList.contains('tiers'), scrolls: shelf.scrollWidth > shelf.clientWidth + 1,
    pages: [...shelf.querySelectorAll('.shelf-page')].map(pg => [...pg.querySelectorAll('.shelf-row')].map(r => r.children.length)),
    dots: document.querySelectorAll('.shelf-dots:not(.bar) span').length, bar: !!document.querySelector('.shelf-dots.bar'),
    pitch: Math.min(...[...shelf.querySelectorAll('.shelf-pot')].map(a => a.getBoundingClientRect().width)),
    cut: [...(shelf.querySelector('.shelf-page') || shelf).querySelectorAll('.shelf-pot')].filter(a => { const r = a.getBoundingClientRect(); return r.left < sr.left - 1 || r.right > sr.right + 1; }).length };
});

test('a few plants keep the one line with names; more stand on two shelves, then on pages; nothing is squeezed or cut off', async ({ page, errors }) => {
  await boot(page, { time: '2027-03-10T10:00' });
  await seed(page, plants(3));
  let s = await shape(page);
  expect(s.tiers).toBe(false);
  await expect(page.locator('.shelf-name').first()).toBeVisible();

  await seed(page, plants(4));                                   // 7 plants: two shelves, no sideways scrolling
  s = await shape(page);
  expect(s).toMatchObject({ tiers: true, scrolls: false, pages: [[3, 4]], dots: 0, cut: 0 });
  expect(s.pitch).toBeGreaterThanOrEqual(70);
  await expect(page.locator('.sill')).toHaveClass(/two-shelves/);
  const board = await page.evaluate(() => { const up = document.querySelector('.shelf-row.upper'), pot = up.querySelector('svg.pot').getBoundingClientRect(), r = up.getBoundingClientRect(); return { gap: r.bottom - pot.bottom, bg: getComputedStyle(up).backgroundImage }; });
  expect(board.bg).toContain('gradient');                        // the upper shelf is a board
  expect(board.gap).toBeGreaterThanOrEqual(16);                  // the board (10px) and its shadow (9px) lie under the pots
  expect(board.gap).toBeLessThanOrEqual(20);                     // and the pots stand on the board, not above it

  await seed(page, plants(17));                                  // 24 plants: three even pages of two shelves
  s = await shape(page);
  expect(s).toMatchObject({ tiers: true, scrolls: true, pages: [[4, 4], [4, 4], [4, 4]], dots: 3, cut: 0 });
  expect(s.pitch).toBeGreaterThanOrEqual(70);
  expect(await noHScroll(page)).toBe(true);
  await expect(page.locator('.shelf-dots span.on')).toHaveCount(1);
  await page.evaluate(() => { const sh = document.querySelector('.shelf'); sh.scrollLeft = sh.clientWidth * 2; });
  await expect(page.locator('.shelf-dots span').nth(2)).toHaveClass(/on/);
  // every plant is on the sill, in the order of the care list (most urgent first)
  expect(await page.locator('.shelf-pot').count()).toBe(24);
  const heights = await page.evaluate(() => [...document.querySelectorAll('.shelf-page')].map(p => p.getBoundingClientRect().height));
  expect(new Set(heights).size).toBe(1);
});

test('shelves at every phone width, with a great many plants, and after turning the phone', async ({ page, errors }) => {
  await boot(page, { time: '2027-03-10T10:00' });
  await seed(page, plants(11));
  for (const [w, pages] of [[320, [[3, 3], [2, 3]]], [360, [[3, 3], [2, 3]]], [390, [[3, 3], [2, 3]]], [430, [[3, 3], [2, 3]]], [700, [[5, 6]]]]) {
    await page.setViewportSize({ width: w, height: 760 });
    await expect.poll(async () => (await shape(page)).pages).toEqual(pages);
    const s = await shape(page);
    expect(s.cut, 'width ' + w).toBe(0);
    expect(s.pitch, 'width ' + w).toBeGreaterThanOrEqual(70);
    expect(await noHScroll(page)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, plants(189));                                 // 200 plants: too many pages for dots, a short bar instead
  const s = await shape(page);
  expect(s.pages.length).toBe(20);
  expect(s.pages.flat().reduce((a, b) => a + b, 0)).toBe(200);
  expect(s).toMatchObject({ dots: 0, bar: true });
  expect(await noHScroll(page)).toBe(true);
});

test('tapping a pot on the upper shelf shows its name, a second tap opens it; watering keeps the shelves tidy', async ({ page, errors }) => {
  await boot(page, { time: '2027-03-10T10:00' });
  await seed(page, plants(8));
  const pot = page.locator('.shelf-row.upper .shelf-pot').first();
  const name = await pot.locator('.shelf-name').textContent();
  await pot.click();
  await expect(page.locator('.shelf-bubble')).toHaveText(name);
  const inside = await page.evaluate(() => { const b = document.querySelector('.shelf-bubble').getBoundingClientRect(), s = document.querySelector('.sill').getBoundingClientRect(); return b.top >= s.top && b.left >= s.left && b.right <= s.right; });
  expect(inside).toBe(true);
  await pot.click();
  await expect(page).toHaveURL(/#\/plant\//);
  await page.goBack();
  await page.locator('.care-list .btn.water').first().click();
  await expect.poll(async () => (await shape(page)).pages).toEqual([[4, 4]]);
});
