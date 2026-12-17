const { test, expect, boot, seed, noHScroll } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

async function setup(page) {
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{name:'Monty',speciesKey:'monstera',room:'Living room',waterEveryDays:7,feedEveryDays:30,acquiredDate:'2027-05-11',log:[{type:'water',date:'2027-06-03'}],checkups:[{id:'c1',date:'2027-06-01',symptoms:['yellow'],answers:{soil:'wet'},topCause:'overwater',ranked:['overwater'],followUp:'2027-06-10'}]}]);
}

test('Today tracks all three kinds of care, Undo, and reload @webkit', async ({ page, errors }) => {
  await setup(page);
  const ring = page.locator('.care-ring');
  await expect(ring).toHaveText('0 of 3');
  await page.click('.row .water');
  await expect(ring).toHaveText('1 of 3');
  await expect(page.locator('.calm')).toHaveCount(0);
  await page.getByText('Undo', { exact: true }).click();
  await expect(ring).toHaveText('0 of 3');
  await page.click('.row .water');
  await page.click('.row .feed');
  await expect(ring).toHaveText('2 of 3');
  await page.click('.followup .primary');
  await expect(page.locator('.calm')).toContainText('3 tasks');
  await page.reload();
  await expect(ring).toHaveText('3 of 3');
  expect(errors).toEqual([]);
});

test('Later keeps feeding and follow-ups separate from watering @webkit', async ({ page, errors }) => {
  await setup(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const sel of ['.row:has(.feed) .link-btn', '.followup .link-btn']) {
    await page.click(sel);
    await page.click('dialog[open] .btn.primary');
    // The dialog closes before IndexedDB commits. Wait for the post-save render.
    await expect(page.locator(sel)).toHaveCount(0);
  }
  await page.reload();
  await expect(page.locator('.care-ring')).toHaveText('0 of 1');
  await expect(page.locator('.coming-list')).toContainText('Feed');
  await expect(page.locator('.coming-list')).toContainText('Check-up');
  await page.click('.row .water');
  await expect(page.locator('.care-ring')).toHaveText('1 of 1');
  await expect(page.locator('.finished')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('touch swipes distinguish log, postpone, short and vertical gestures', async ({ page, errors, browserName }) => {
  test.skip(browserName !== 'chromium', 'uses Chrome touch input');
  await setup(page);
  const session = await page.context().newCDPSession(page);
  async function swipe(selector, dx, dy = 0) {
    const row = page.locator(selector);
    await row.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const box = await row.boundingBox();
    for (let i = 0; i <= 7; i++) {
      const x = box.x + 155 + dx * i / 6, y = box.y + 38 + dy * i / 6;
      await session.send('Input.dispatchTouchEvent', {
        type: i === 0 ? 'touchStart' : i === 7 ? 'touchEnd' : 'touchMove',
        touchPoints: i === 7 ? [] : [{ x, y }]
      });
    }
  }
  const water = '.row:has(.water)';
  await swipe(water, 35);
  await swipe(water, 15, -80);
  await expect(page.locator('.care-ring')).toHaveText('0 of 3');
  await swipe(water, 115);
  await expect(page.locator('.care-ring')).toHaveText('1 of 3');
  await swipe('.row:has(.feed)', -115);
  await page.click('dialog[open] .primary');
  await expect(page.locator('.care-ring')).toHaveText('1 of 2');
  await swipe('.followup', 115);
  await page.selectOption('dialog[open] select', 'better');
  await page.click('dialog[open] .primary');
  await expect(page.locator('.care-ring')).toHaveText('2 of 2');
  expect(await noHScroll(page)).toBe(true);
  expect(errors).toEqual([]);
});


test('completion feedback only follows a successful save, and repeated logs count once @webkit', async ({ page, errors }) => {
  await setup(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    window.pulses = [];
    Object.defineProperty(navigator, 'vibrate', { value: ms => window.pulses.push(ms) });
  });
  await page.click('.row .water');
  await expect(page.locator('.care-ring.finished')).toHaveText('1 of 3');
  expect(await page.evaluate(() => window.pulses)).toEqual([12]);
  await page.evaluate(() => logAction(state.plants[0], 'water'));
  await expect(page.locator('.care-ring')).toHaveText('1 of 3');
  expect(errors).toEqual([]);
});
