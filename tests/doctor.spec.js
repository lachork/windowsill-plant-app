// Plant check-up (#/doctor → /see → /ask → /result): flow, no scroll jumps, back gesture, follow-up, history, backup.
const { test, expect, boot, seed, setTime, noHScroll, docAnswer } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });

const MONTY = { name: 'Monty', speciesKey: 'monstera', room: 'Living room', waterEveryDays: 7, light: 'bright indirect', acquiredDate: '2026-01-01', log: [{ type: 'water', date: '2027-06-08' }] };
const hash = page => page.evaluate(() => location.hash);
// layout position (ignores the tap's own scale feedback, which is a transform): document offset minus scroll
const top = (page, loc) => loc.evaluate(el => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return Math.round(y - scrollY); });
const stepReady = async (page, h) => { await expect.poll(() => hash(page)).toBe(h); await page.waitForTimeout(350); }; // slide-in done

// Tap without moving the page: the tapped element stays exactly where it was, and so does the scroll position.
async function tapInPlace(page, loc, opts = {}) {
  await loc.evaluate(el => el.scrollIntoView({ block: 'center' })); // clear of the sticky footer and tab bar
  const y0 = await page.evaluate(() => scrollY), t0 = await top(page, loc);
  await loc.click(opts);
  await page.waitForTimeout(80);
  expect(await page.evaluate(() => scrollY)).toBe(y0);
  expect(await top(page, loc)).toBe(t0);
}

for (const scheme of ['light', 'dark']) {
  test(`${scheme}: full check-up for a plant: steps, no jumps, back gesture, result, actions saved @webkit`, async ({ page, errors }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 390, height: 760 });
    await boot(page, { time: '2027-06-10T09:00' });
    const [id] = await seed(page, [MONTY, { name: 'Fern', speciesKey: 'boston-fern', acquiredDate: '2026-01-01', log: [{ type: 'water', date: '2027-06-01' }] }]);
    await page.evaluate(() => { location.hash = '#/doctor'; });
    await expect(page.locator('h1')).toHaveText('Plant check-up');
    await expect(page.locator('.doc-plant')).toHaveCount(2);
    await expect(page.locator('.doc-plant', { hasText: 'Fern' }).locator('.doc-plant-status')).toHaveText('Needs water');
    await page.locator('.doc-plant', { hasText: 'Monty' }).click();

    await stepReady(page, '#/doctor/see');
    expect(await page.evaluate(() => ({ y: scrollY, focus: document.activeElement.tagName, h1: document.activeElement.textContent }))).toEqual({ y: 0, focus: 'H1', h1: 'What do you see?' });
    await expect(page.locator('.sym-tile')).toHaveCount(14);
    await page.evaluate(() => scrollTo(0, 220));
    await tapInPlace(page, page.locator('.sym-tile', { hasText: 'Yellow leaves' }));
    await tapInPlace(page, page.locator('.sym-tile', { hasText: 'Drooping' }));
    await expect(page.locator('.sym-tile[aria-pressed="true"]')).toHaveCount(2);
    await expect(page.locator('.doc-selection')).toHaveText('2 of 3 selected');
    await tapInPlace(page, page.locator('.sym-tile', { hasText: 'Sticky leaves' }));
    await expect(page.locator('.sym-tile', { hasText: 'Curling leaves' })).toHaveAttribute('aria-disabled', 'true');
    await tapInPlace(page, page.locator('.sym-tile', { hasText: 'Curling leaves' }), { force: true });   // a 4th tap anyway
    await expect(page.locator('.doc-hint')).toContainText('up to 3');               // a 4th is refused politely
    await tapInPlace(page, page.locator('.sym-tile', { hasText: 'Sticky leaves' })); // unpick
    await expect(page.locator('.sym-tile[aria-pressed="true"]')).toHaveCount(2);
    await page.locator('.doc-next').click();

    await stepReady(page, '#/doctor/ask');
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator('.q-count')).toHaveText('Question 1 of 4');
    await expect(page.locator('#q-title')).toContainText('soil');
    await expect(page.locator('.tag-log')).toContainText('watered 2 days ago');
    await expect(page.locator('.chip[aria-checked="true"]')).toHaveCount(0);
    await tapInPlace(page, page.locator('.chip', { hasText: 'Wet or soggy' }));
    await expect(page.locator('.q-count')).toHaveText('Question 2 of 4');           // auto-advance
    await expect(page.locator('#q-title')).toBeFocused();
    await page.locator('.q-nav .btn', { hasText: 'Back' }).click();                 // Back inside the questions
    await expect(page.locator('.chip[aria-checked="true"]')).toHaveText('Wet or soggy');
    await page.locator('.q-nav .btn', { hasText: 'Next' }).click(); await page.waitForTimeout(320); // slide-in done
    for (const a of ['Soft or limp', 'All over', 'Nothing']) { // 1.26.1: these take several answers, so Next moves on
      await expect(page.locator('.q-next')).toBeDisabled();
      await tapInPlace(page, page.locator('.chip', { hasText: a }));
      await page.waitForTimeout(320);
      await expect(page.locator('.chip', { hasText: a })).toHaveAttribute('aria-checked', 'true'); // still here: no auto-advance
      await page.locator('.q-next').click(); await page.waitForTimeout(320);
    }

    await stepReady(page, '#/doctor/result');
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator('.res-top h2')).toHaveText('Too much water');
    await expect(page.locator('.res-top .pill-conf')).toHaveText('Likely');
    await expect(page.locator('.res-top .pill-urg')).toHaveText('This week');
    await page.locator('.doc-why summary').click();
    await expect(page.locator('.doc-saved')).toContainText('Monty');
    await expect(page.locator('.res-because')).toHaveText('Because the soil is wet or soggy.');
    await expect(page.locator('.why li')).toHaveText([/yellow leaves/, /watered 2 days ago|soft or limp/]);
    await expect(page.locator('.more-cause')).not.toHaveCount(0);
    const more = page.locator('.more-cause').first();
    await tapInPlace(page, more.locator('summary'));
    await expect(more.locator('.more-body')).toBeVisible();
    await tapInPlace(page, page.locator('.check').nth(1));
    await page.getByRole('button', { name: 'Remind me to re-check' }).click();
    await page.click('dialog[open] .btn.primary');
    await expect(page.locator('.doc-status')).toContainText('Thursday, Jun 17');
    await page.locator('.doc-more-acts summary').click(); // 1.22: the extra actions fold away under "More options"
    await page.getByRole('button', { name: 'Pause watering' }).click();
    await page.click('dialog[open] .btn.primary');
    await expect(page.locator('.doc-status')).toContainText('paused until Tuesday, Jun 15');
    await page.getByRole('button', { name: 'Log what I did' }).click();
    await expect(page.locator('#dlg-input')).toHaveValue(/Check-up: too much water\. Did: Empty the saucer/);
    await page.click('dialog[open] .btn.primary');
    const saved = await page.evaluate(id => { const p = byId(id); const c = p.checkups[0]; return { n: p.checkups.length, top: c.topCause, ranked: c.ranked.length, done: c.checklistDone, fu: c.followUp, snooze: p.snoozeUntil, note: p.log.at(-1).text.slice(0, 22), sym: c.symptoms, ans: c.answers }; }, id);
    expect(saved).toEqual({ n: 1, top: 'overwater', ranked: 3, done: ['overwater:1'], fu: '2027-06-17', snooze: '2027-06-15', note: 'Check-up: too much wat', sym: ['yellow', 'droop'], ans: { soil: 'wet', feel: 'soft', where: 'all', change: 'nothing' } });

    // back gesture walks the steps; forward comes back to the same result (not saved twice)
    await page.goBack(); await stepReady(page, '#/doctor/ask');
    await expect(page.locator('.q-count')).toHaveText('Question 4 of 4');
    await page.goBack(); await stepReady(page, '#/doctor/see');
    await expect(page.locator('.sym-tile[aria-pressed="true"]')).toHaveCount(2);
    await page.goForward(); await stepReady(page, '#/doctor/ask');
    await expect(page.locator('.chip[aria-checked="true"]')).toHaveText('Nothing'); // her answer is still there
    await page.locator('.q-next').click();
    await stepReady(page, '#/doctor/result');
    expect(await page.evaluate(id => byId(id).checkups.length, id)).toBe(1);

    // saved on the plant, survives a reload, opens again
    await page.reload(); await page.waitForSelector('main .view');
    await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
    await page.getByRole('tab', { name: 'History' }).click();
    await expect(page.locator('.tl-doctor')).toHaveCount(1);
    await expect(page.locator('.tl-doctor')).toContainText('Too much water');
    await expect(page.locator('.tl-doctor')).toContainText('Re-check Jun 17');
    await page.locator('.tl-doctor').getByRole('button', { name: 'Review' }).click();
    await stepReady(page, '#/doctor/result');
    await expect(page.locator('.res-top h2')).toHaveText('Too much water');
    await expect(page.locator('.check input').nth(1)).toBeChecked();
  });
}

for (const hasPlants of [false, true]) test('Unsaved plant with ' + (hasPlants ? 'a collection' : 'no collection') + ' gets pest advice without saving @webkit', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  if (hasPlants) await seed(page, [MONTY]);
  await page.evaluate(() => { location.hash = '#/doctor'; });
  if (hasPlants) await page.getByRole('button', { name: 'A plant that isn’t in Windowsill' }).click();
  await expect(page.locator('.doc-step-label')).toHaveText(hasPlants ? 'Step 2 of 4' : 'Step 1 of 3');
  await stepReady(page, '#/doctor/see');
  await page.locator('.sym-tile', { hasText: 'White cotton' }).click();
  await page.locator('.doc-next').click();
  await stepReady(page, '#/doctor/ask');
  await expect(page.locator('.tag-log')).toHaveCount(0);
  await expect(page.locator('#q-title')).toContainText('underneath');
  await docAnswer(page, 'Cottony blobs');
  await page.waitForTimeout(320);
  while ((await hash(page)) === '#/doctor/ask') { await docAnswer(page, 'Not sure'); await page.waitForTimeout(320); }
  await stepReady(page, '#/doctor/result');
  await expect(page.locator('.res-top h2')).toHaveText('Mealybugs');
  await expect(page.locator('.res-top .pill-urg')).toHaveText('Act today');
  await expect(page.locator('.res-first')).toHaveText('Move it away from other plants first.');
  await expect(page.locator('.hint', { hasText: 'Keep pets away' })).toBeVisible();
  await expect(page.locator('#h-act')).toHaveCount(0);
  expect(await page.evaluate(() => state.plants.map(p => p.checkups.length))).toEqual(hasPlants ? [0] : []);
});

test('"Something wrong?" on a plant skips step 1; back returns to the plant; species tip shows', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Callie', speciesKey: 'calathea', acquiredDate: '2026-01-01', log: [{ type: 'water', date: '2027-06-08' }] }]);
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
  await page.getByRole('link', { name: /Something wrong\?/ }).click();
  await stepReady(page, '#/doctor/see');
  await expect(page.locator('.page-head .muted')).toContainText('for Callie');
  await page.locator('.sym-tile', { hasText: 'Brown crispy tips' }).click();
  await page.locator('.doc-next').click();
  await stepReady(page, '#/doctor/ask');
  while ((await hash(page)) === '#/doctor/ask') { await docAnswer(page, 'Not sure'); await page.waitForTimeout(320); }
  await stepReady(page, '#/doctor/result');
  await expect(page.locator('.res-top h2')).toHaveText(/Tap water sensitivity|Dry air/);
  await expect(page.locator('.species-tip')).toContainText('Calathea');
  await expect(page.locator('.res-because')).toContainText('Calathea');
  for (let i = 0; i < 3; i++) await page.goBack(); // result -> questions -> symptoms -> the plant
  await expect.poll(() => hash(page)).toBe('#/plant/' + id);
});

test('follow-up: card on the right date; Same reopens with the next cause; Better closes it', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  const c = (id, fu) => ({ id, date: '2027-06-10', symptoms: ['yellow'], answers: { soil: 'wet' }, topCause: 'overwater', ranked: ['overwater', 'rootrot', 'aging'], checklistDone: [], followUp: fu, outcome: null });
  const [a, b] = await seed(page, [{ ...MONTY, checkups: [c('c1', '2027-06-17')] }, { name: 'Pip', acquiredDate: '2026-01-01', checkups: [c('c2', '2027-06-17')] }]);
  await page.evaluate(() => { location.hash = '#/today'; render(); });
  await expect(page.locator('.followup')).toHaveCount(0);
  await setTime(page, '2027-06-16T09:00'); await page.evaluate(() => render());
  await expect(page.locator('.followup')).toHaveCount(0);
  await setTime(page, '2027-06-17T08:00'); await page.evaluate(() => render());
  await expect(page.locator('.followup')).toHaveCount(2);
  await expect(page.locator('.followup').first()).toContainText('How’s Monty doing?');
  await page.locator('.followup', { hasText: 'Pip' }).getByRole('button', { name: 'Better' }).click();
  await expect(page.locator('.followup')).toHaveCount(1);
  await page.locator('.followup', { hasText: 'Monty' }).getByRole('button', { name: 'Same' }).click();
  await stepReady(page, '#/doctor/result');
  await expect(page.locator('.res-kicker')).toHaveText('Next most likely');
  await expect(page.locator('.res-top h2')).toHaveText('Root rot');
  const r = await page.evaluate(([a, b]) => [byId(a).checkups[0], byId(b).checkups[0]].map(c => [c.outcome, c.followUp]), [a, b]);
  expect(r).toEqual([['same', null], ['better', null]]);
  await page.evaluate(() => { location.hash = '#/today'; });
  await expect(page.locator('.followup')).toHaveCount(0);
});

test('backup round trip keeps check-ups; bad check-up data is cleaned on import', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00', hash: '#/settings' });
  const good = { id: 'c1', date: '2027-06-01', symptoms: ['yellow', 'droop'], answers: { soil: 'wet', feel: 'soft' }, fromLog: { soil: true }, flags: { recent: 'Monty was watered 2 days ago' },
    topCause: 'overwater', ranked: ['overwater', 'rootrot', 'aging'], checklistDone: ['overwater:0'], followUp: '2027-06-20', outcome: null };
  await seed(page, [{ ...MONTY, checkups: [good] }]);
  const text = await page.evaluate(async () => { let out = null; window.saveFile = async (n, t, d) => { out = typeof d === 'string' ? d : await d.text(); return 'downloaded'; }; await exportJSON(); return out; });
  expect(JSON.parse(text).plants[0].checkups).toEqual([good]);
  const hostile = JSON.parse(text);
  hostile.plants[0].checkups.push({ id: 'x', date: '2027-06-02', symptoms: ['constructor', 'yellow'], answers: { soil: '<b>', __proto__: 'x' }, topCause: 'toString', ranked: ['nope'] },
    { id: 'future', date: '2099-01-01', symptoms: ['yellow'], topCause: 'overwater', ranked: ['overwater'] }, 'junk', null);
  await page.setInputFiles('#s-import', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(hostile)) });
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Imported 1 plant');
  await page.reload(); await page.waitForSelector('main .view');
  expect(await page.evaluate(() => state.plants[0].checkups)).toEqual([good]);
});

test('reduced motion: steps change instantly; no animation on tiles or cards', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 760 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => sessionStorage.setItem('ws-reloaded', String(Date.now())));
  await page.goto('./#/doctor');
  await page.waitForSelector('.sym-tile');
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0);
  await page.locator('.sym-tile').first().click();
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0);
  await ctx.close();
});

test('questions slide in with CSS while plant selection stays in place @webkit', async ({ page, errors }) => {
  await page.addInitScript(() => { window.__vt = 0; if (Document.prototype.startViewTransition) Document.prototype.startViewTransition = function () { window.__vt++; throw new Error('should not be called'); }; });
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [MONTY]);
  await page.evaluate(() => { location.hash = '#/doctor'; });
  await page.locator('.doc-none').click();
  await expect(page.locator('.sym-tile').first()).toBeVisible();
  await expect(page.locator('.doc-step')).not.toHaveClass(/anim-fwd|anim-back/);
  await page.locator('.sym-tile', { hasText: 'Yellow leaves' }).click();
  await page.locator('.doc-next').click();
  await expect(page.locator('.doc-step.anim-fwd')).toHaveCount(1);
  await page.goBack();
  await expect(page.locator('.doc-step.anim-back')).toHaveCount(1);
  expect(await page.evaluate(() => window.__vt)).toBe(0);
});

// Every step at 360 / 390 / 430, light and dark: no sideways scroll, primary buttons fully on screen.
for (const scheme of ['light', 'dark']) for (const w of [360, 390, 430]) {
  test(`${scheme} ${w}px: every check-up step fits the screen @webkit`, async ({ page, errors }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: w, height: 760 });
    await boot(page, { time: '2027-06-10T09:00' });
    await seed(page, [{ ...MONTY, name: "Grandma's enormous variegated monstera" }, { name: 'Pip', acquiredDate: '2026-01-01' }, { name: 'Fern' }, { name: 'Sid' }]);
    const bad = [];
    const check = async label => {
      await page.waitForTimeout(300);
      if (!(await noHScroll(page))) bad.push(`${label}: sideways scroll`);
      const off = await page.evaluate(() => [...document.querySelectorAll('.doc-next, .chip, .res-top, .btn-col .btn')].filter(e => { const r = e.getBoundingClientRect(); return r.left < -0.5 || r.right > innerWidth + 0.5; }).length);
      if (off) bad.push(`${label}: ${off} off screen`);
    };
    await page.evaluate(() => { location.hash = '#/doctor'; }); await check('step 1');
    await page.locator('.doc-plant').first().click(); await check('step 2');
    for (const s of ['Yellow leaves', 'Brown crispy tips', 'White cotton']) await page.locator('.sym-tile', { hasText: s }).click();
    await page.locator('.doc-next').click(); await check('step 3');
    while ((await hash(page)) === '#/doctor/ask') { await docAnswer(page); await page.waitForTimeout(320); }
    await check('step 4');
    await page.locator('.more-cause summary').first().click(); await check('step 4 expanded');
    expect(bad).toEqual([]);
  });
}

test('large picker batches cards, filters by room and keeps the unsaved path visible @webkit', async ({ page, errors }) => {
  await boot(page);
  await seed(page, Array.from({ length: 25 }, (_, i) => ({ ...MONTY, name: 'Plant ' + i, room: i === 24 ? 'Study' : 'Hall' })));
  await page.evaluate(() => { location.hash = '#/doctor'; });
  await expect(page.locator('.doc-plant')).toHaveCount(12);
  await expect(page.locator('.doc-none')).toBeInViewport();
  await page.getByText('Show more plants').scrollIntoViewIfNeeded();
  await expect(page.locator('.doc-plant')).toHaveCount(24);
  await page.locator('.doc-search').fill('study');
  await expect(page.locator('.doc-plant-name')).toHaveText('Plant 24');
  await page.locator('.doc-search').fill('missing');
  await expect(page.locator('.doc-count')).toContainText('No matches');
  await page.locator('.doc-none').click();
  await expect(page.locator('.doc-step-label')).toHaveText('Step 2 of 4');
  await expect(page.locator('.doc-group')).toHaveCount(4);
  await page.locator('.sym-tile').first().click();
  await page.locator('.doc-next').click();
  await page.locator('.chip').first().evaluate(b => { b.click(); b.click(); });
  await page.waitForTimeout(400);
  await expect(page.locator('.q-count')).toContainText('Question 2');
});

test('1.26.1: questions take more than one answer; "Nothing" and "Not sure" stand alone; saved, reopened and restored @webkit', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ ...MONTY, log: [{ type: 'water', date: '2027-06-08' }, { type: 'repot', date: '2027-06-01' }] }]);
  await page.evaluate(id => { location.hash = '#/doctor/plant/' + id; }, id);
  await stepReady(page, '#/doctor/see');
  await page.locator('.sym-tile', { hasText: 'Leaves dropping' }).click();
  await page.locator('.doc-next').click();
  await stepReady(page, '#/doctor/ask');
  const chip = t => page.locator('.chip', { hasText: t });
  const on = () => page.locator('.chip[aria-checked="true"]').allTextContents();
  await expect(page.locator('#q-title')).toContainText('change');
  await expect(page.locator('.q-multi')).toHaveText('Choose all that fit.');
  await expect(page.locator('.chips')).toHaveAttribute('role', 'group');
  await expect(chip('Moved it')).toHaveAttribute('role', 'checkbox');
  expect(await on()).toEqual(['Repotted']);                                  // from her log
  await expect(page.locator('.tag-log')).toBeVisible();
  await tapInPlace(page, chip('Moved it'));
  await tapInPlace(page, chip('Fed it recently'));
  await page.waitForTimeout(350);
  expect(await on()).toEqual(['Moved it', 'Repotted', 'Fed it recently']);   // all three stay, and the card stays
  await expect(page.locator('#q-title')).toContainText('change');
  await tapInPlace(page, chip('Nothing'));
  expect(await on()).toEqual(['Nothing']);
  await tapInPlace(page, chip('Moved it'));
  expect(await on()).toEqual(['Moved it']);
  await tapInPlace(page, chip('Moved it'));                                  // a second tap takes it off
  expect(await on()).toEqual([]);
  await expect(page.locator('.q-next')).toBeDisabled();
  await tapInPlace(page, chip('Not sure'));
  await tapInPlace(page, chip('Repotted'));
  await tapInPlace(page, chip('Moved it'));
  expect(await on()).toEqual(['Moved it', 'Repotted']);
  await noHScroll(page);
  await page.reload();                                                       // the unfinished check-up keeps both
  await page.evaluate(() => { location.hash = '#/doctor'; });
  await page.locator('.doc-resume .btn', { hasText: 'Resume' }).click();
  await stepReady(page, '#/doctor/ask');
  expect(await on()).toEqual(['Moved it', 'Repotted']);
  await page.locator('.q-next').click(); await page.waitForTimeout(320);
  await expect(page.locator('#q-title')).toContainText('soil');              // one answer: a tap moves on, as before
  await expect(chip('Dry and dusty')).toHaveAttribute('role', 'radio');
  await expect(page.locator('.q-multi')).toHaveCount(0);
  await chip('Slightly damp').click(); await page.waitForTimeout(600);
  await expect(page.locator('#q-title')).toContainText('Which leaves');
  await tapInPlace(page, chip('New growth'));
  await tapInPlace(page, chip('Oldest, lowest leaves'));
  await tapInPlace(page, chip('All over'));                                  // "All over" replaces the two
  expect(await on()).toEqual(['All over']);
  await tapInPlace(page, chip('Oldest, lowest leaves'));
  await tapInPlace(page, chip('New growth'));
  await expect(page.locator('.q-next')).toHaveText('See results');
  await page.locator('.q-next').click();
  await stepReady(page, '#/doctor/result');
  const saved = () => page.evaluate(id => byId(id).checkups[0].answers, id);
  expect(await saved()).toEqual({ change: ['moved', 'repotted'], soil: 'damp', where: ['old', 'new'] });
  await page.locator('.doc-why summary').click();
  const why = (await page.locator('.res-top').innerText()).toLowerCase();
  expect(why).toMatch(/moved|repotted/);

  // a backup keeps both answers; a hostile list is cut down to what the question knows
  const text = await page.evaluate(async () => { let out = null; window.saveFile = async (n, t, d) => { out = typeof d === 'string' ? d : await d.text(); return 'downloaded'; }; await exportJSON(); return out; });
  const c = JSON.parse(text).plants[0].checkups[0];
  expect(c.answers.change).toEqual(['moved', 'repotted']);
  expect(await page.evaluate(c => normalizeCheckup(c).answers, c)).toEqual({ change: ['moved', 'repotted'], soil: 'damp', where: ['old', 'new'] });
  c.answers = { change: ['nothing', 'fed', '<img>', 'moved'], soil: ['dry', 'wet'], feel: ['normal'] };
  expect(await page.evaluate(c => normalizeCheckup(c).answers, c)).toEqual({ change: ['moved', 'fed'], feel: 'normal' });

  // the saved check-up opens again with the same result
  const top = await page.locator('.res-top h2').innerText();
  await page.evaluate(id => openCheckup(byId(id), byId(id).checkups[0]), id);
  await expect(page.locator('.res-top h2')).toHaveText(top);
  expect(errors).toEqual([]);
});
