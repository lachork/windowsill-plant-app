// App life cycle: intro, offline, updates, rapid open/close.
const { test, expect, boot, seed, serve, oldVersion, ROOT } = require('./helpers');
const fs = require('fs'), path = require('path');
test.use({ timezoneId: 'America/New_York' });

for (const n of [0, 1, 3, 7]) {
  test(`intro with ${n} plants: plays, hands over to the app, leaves nothing behind`, async ({ page: first, errors }) => {
    let page = first;
    await boot(page, { time: '2027-06-10T09:00' });
    if (n) await seed(page, Array.from({ length: n }, (_, i) => ({ name: 'P' + i, waterEveryDays: 3, acquiredDate: '2027-06-01', log: [{ type: 'water', date: i === 0 ? '2027-06-01' : '2027-06-09' }] })));
    page = await page.context().newPage(); // a fresh launch (boot's page skips the intro on every load)
    const t0 = Date.now(); await page.goto('./');
    await expect(page.locator('#intro')).toHaveCount(1);
    await page.waitForSelector('#intro', { state: 'detached', timeout: 8000 });
    const ms = Date.now() - t0;
    expect(ms).toBeLessThan(6000);
    const r = await page.evaluate(() => ({ main: getComputedStyle(document.getElementById('main')).opacity, tab: getComputedStyle(document.querySelector('.tabbar')).opacity, anims: document.getAnimations().filter(a => a.playState === 'running' && !a.animationName).length }));
    expect(r).toEqual({ main: '1', tab: '1', anims: 0 });
  });
}

test('skipping the intro while Home settles in restores Today immediately @webkit', async ({ page: first }) => {
  await boot(first, { time: '2027-06-10T09:00' });
  await seed(first, [{ name: 'Fern', waterEveryDays: 3, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-09' }] }]);
  const page = await first.context().newPage(); await page.goto('./');
  await page.waitForFunction(() => document.querySelector('.today')?.getAnimations({ subtree: true })
    .some(a => !a.animationName && a.effect.getComputedTiming().progress > 0), null, { timeout: 5500 });
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro')).toHaveCount(0);
  for (const selector of ['.today', '.tabbar']) {
    await expect(page.locator(selector)).toHaveCSS('opacity', '1');
    expect(await page.locator(selector).evaluate(el => el.getAnimations({ subtree: true }).filter(a => !a.animationName).length)).toBe(0);
  }
});

test('intro stars her own plants: up to three pots, each lands on its real pot; night shows the moon', async ({ page: first, errors }) => {
  let page = first;
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, ['monstera', 'pothos', 'snake-plant', 'zz-plant', 'aloe-vera'].map((speciesKey, i) => ({ name: 'P' + i, speciesKey, waterEveryDays: 9, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-09' }] })));
  page = await page.context().newPage(); await page.goto('./');
  await page.waitForSelector('.intro-pot');
  await expect(page.locator('.intro-pot')).toHaveCount(3);
  expect(await page.evaluate(() => document.getElementById('intro').className)).toBe('intro');
  await page.waitForFunction(() => [...document.querySelectorAll('.intro-pot')].some(el => el.getAnimations().some(a => a.effect.getKeyframes()[1]?.transform?.includes('translate'))), null, { timeout: 8000 }); // the ending measures Home when it starts (1.23.4)
  const gap = await page.evaluate(() => { // jump to the moment the window has become the Home band
    const moves = [...document.querySelectorAll('.intro-pot')].map(el => el.getAnimations().find(a => a.effect.getKeyframes()[1]?.transform?.includes('translate')));
    for (const a of moves) { a.pause(); a.currentTime = a.effect.getComputedTiming().endTime; }
    const real = [...document.querySelectorAll('.sill .shelf-pot svg.pot')].map(s => s.getBoundingClientRect());
    return [...document.querySelectorAll('.intro-pot')].map(el => { const r = el.getBoundingClientRect();
      return Math.min(...real.map(t => Math.abs(t.left - r.left) + Math.abs(t.top - r.top) + Math.abs(t.width - r.width))); });
  });
  for (const g of gap) expect(g).toBeLessThan(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro')).toHaveCount(0);
  await page.clock.setSystemTime(new Date('2027-06-11T03:30:00Z')); // 11:30 PM in New York
  page = await page.context().newPage(); await page.goto('./'); await page.waitForSelector('#intro');
  expect(await page.evaluate(() => document.getElementById('intro').className)).toBe('intro night');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.intro-dusk')).display)).toBe('none');
});

test('intro: her pot stands on the sill even when the screen height settles after it was placed (1.24.2)', async ({ page: first, errors }) => {
  // Logan's iPhone: his own plant hung 36px below the sill. The pot was placed at a pixel measured while the overlay
  // was one status bar taller (an installed iPhone corrects its height during a cold launch).
  let page = first;
  await boot(page, { time: '2027-06-10T09:00' });
  await seed(page, [{ name: 'Pilea', speciesKey: 'pothos', waterEveryDays: 9, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-09' }],
    checkups: [{ id: 'c1', date: '2027-06-09', symptoms: ['yellow'], answers: {}, fromLog: {}, flags: {}, topCause: 'overwater', ranked: ['overwater', 'light', 'rootrot'], checklistDone: [], followUp: '2027-06-16', outcome: null }] }]);
  page = await page.context().newPage();
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--ios-gap', '60px'))); // the overlay starts 60px too tall
  await page.goto('./');
  await page.waitForSelector('.intro-pot');
  await page.evaluate(() => document.documentElement.style.setProperty('--ios-gap', '0px'));       // and then the height settles
  const r = await page.evaluate(() => {
    const pot = document.querySelector('.intro-pot').getBoundingClientRect(), sill = document.querySelector('.intro-panel').getBoundingClientRect().top;
    return { foot: pot.top + pot.height * (119.6 / 122) - sill, badges: document.querySelectorAll('.intro-pot .pot-recovery, .intro-pot .due-badge').length,
      real: document.querySelectorAll('.sill .shelf-pot .pot-recovery').length };
  });
  expect(Math.abs(r.foot)).toBeLessThan(1);
  expect(r).toMatchObject({ badges: 0, real: 1 }); // the picture carries no badges; her real pot keeps its own
  await page.waitForFunction(() => document.querySelector('.intro-pot')?.getAnimations().some(a => a.effect.getKeyframes()[1]?.transform?.includes('translate')), null, { timeout: 8000 });
  const gap = await page.evaluate(() => {
    const el = document.querySelector('.intro-pot'), move = el.getAnimations().find(a => a.effect.getKeyframes()[1]?.transform?.includes('translate'));
    move.pause(); move.currentTime = move.effect.getComputedTiming().endTime;
    const a = el.getBoundingClientRect(), t = document.querySelector('.sill .shelf-pot svg.pot').getBoundingClientRect();
    return Math.abs(t.left - a.left) + Math.abs(t.top - a.top) + Math.abs(t.width - a.width);
  });
  expect(gap).toBeLessThan(1);
});

test('intro with no plants shows three example plants; the middle one lands on the pot of the empty Home', async ({ page, errors }) => {
  await page.goto('./');
  await page.waitForSelector('.intro-pot');
  await expect(page.locator('.intro-pot')).toHaveCount(3);
  expect(await page.evaluate(() => document.querySelectorAll('.intro-pot .pl').length)).toBeGreaterThan(5); // leaves that lift
  // all three arrive together (1.23.4: the side pots used to show before the middle one)
  const together = await page.evaluate(() => [...document.querySelectorAll('.intro-pot')].map(el => {
    const fadeIn = el.getAnimations().find(a => a.effect.getKeyframes()[0]?.opacity === '0');
    for (const a of el.getAnimations()) a.pause();
    fadeIn.currentTime = fadeIn.effect.getComputedTiming().delay + 160; // halfway through the 320ms fade
    const o = Number(getComputedStyle(el).opacity);
    for (const a of el.getAnimations()) a.play();
    return o;
  }));
  expect(together[0]).toBeGreaterThan(.2); expect(together[0]).toBeLessThan(.8);
  expect(Math.abs(together[0] - together[1])).toBeLessThan(.01); expect(Math.abs(together[2] - together[1])).toBeLessThan(.01);
  await page.waitForFunction(() => [...document.querySelectorAll('.intro-pot')].some(el => el.getAnimations().some(a => a.effect.getKeyframes()[1]?.transform?.includes('translate'))), null, { timeout: 8000 }); // the ending measures Home when it starts (1.23.4)
  const gap = await page.evaluate(() => {
    const el = document.querySelectorAll('.intro-pot')[1];
    const move = el.getAnimations().find(a => a.effect.getKeyframes()[1]?.transform?.includes('translate'));
    move.pause(); move.currentTime = move.effect.getComputedTiming().endTime;
    const r = el.getBoundingClientRect(), t = document.querySelector('#main .today svg.pot').getBoundingClientRect();
    return Math.abs(t.left - r.left) + Math.abs(t.top - r.top) + Math.abs(t.width - r.width);
  });
  expect(gap).toBeLessThan(1);
  // 1.23.3: Home stays covered until the pot has landed (Logan saw the example pot sitting over the page's own plant):
  // the overlay has a paper background, the sky shrinks onto Home's window, and the side pots fade before the move.
  const clean = await page.evaluate(() => {
    const ov = document.getElementById('intro'), sky = ov.querySelector('.intro-sky');
    const move = sky.getAnimations().find(a => a.effect.getKeyframes()[1]?.transform?.includes('translate'));
    move.pause(); move.currentTime = move.effect.getComputedTiming().endTime;
    const s = sky.getBoundingClientRect(), w = document.querySelector('#main .today .empty-art').getBoundingClientRect();
    const side = document.querySelectorAll('.intro-pot')[0].getAnimations().find(a => a.effect.getKeyframes()[1]?.opacity === '0').effect.getComputedTiming();
    return { paper: getComputedStyle(ov).backgroundColor === getComputedStyle(document.body).backgroundColor,
      off: Math.abs(s.left - w.left) + Math.abs(s.top - w.top) + Math.abs(s.width - w.width), sideGone: side.endTime, moveEnd: move.effect.getComputedTiming().endTime };
  });
  expect(clean.paper).toBe(true);
  expect(clean.off).toBeLessThan(1);
  expect(clean.sideGone).toBeLessThan(clean.moveEnd - 300);
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro')).toHaveCount(0);
  expect(await page.evaluate(() => state.plants.length)).toBe(0); // the examples are only a picture
});

test('intro: tap skips at once and the tap does not fall through; reduced motion still plays it in full; deep link fades', async ({ page: first, browser, errors }) => {
  let page = first;
  await boot(page, { time: '2027-06-10T09:00' });
  const [id] = await seed(page, [{ name: 'Skip me', waterEveryDays: 3, acquiredDate: '2027-06-01', log: [{ type: 'water', date: '2027-06-01' }] }]);
  page = await page.context().newPage(); await page.goto('./'); await page.waitForSelector('#intro');
  await page.waitForTimeout(600);
  const before = await page.evaluate(id => byId(id).log.length, id);
  await page.mouse.click(300, 600); // low on the screen, where Water buttons appear
  await page.waitForSelector('#intro', { state: 'detached', timeout: 1000 });
  expect(await page.evaluate(id => byId(id).log.length, id)).toBe(before);
  // deep link: no morph, just fades, lands on the plant
  page = await page.context().newPage(); await page.goto(`./#/plant/${id}`);
  await page.waitForSelector('#intro', { state: 'detached', timeout: 8000 });
  await expect(page.locator('.detail-head h1')).toHaveText('Skip me');
  // reduced motion: the whole intro still plays (Logan asked for the full animation, 1.22.5)
  const ctx = await browser.newContext({ reducedMotion: 'reduce' }); const p2 = await ctx.newPage();
  const t0 = Date.now(); await p2.goto('./'); await p2.waitForSelector('#intro');
  expect(await p2.evaluate(() => document.getElementById('intro').getAnimations({ subtree: true }).length)).toBeGreaterThan(10);
  await p2.waitForSelector('#intro', { state: 'detached', timeout: 8000 });
  expect(Date.now() - t0).toBeGreaterThan(2000);
  await ctx.close();
});

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' });

  test('offline launch and offline deep link to a plant both work', async ({ page, context, errors }) => {
    await boot(page, { time: '2027-06-10T09:00' });
    const [id] = await seed(page, [{ name: 'Offline fern', acquiredDate: '2027-06-01' }]);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.goto('./'); await page.waitForSelector('.sill', { timeout: 10000 });
    await page.goto(`./?utm=x#/plant/${id}`); await expect(page.locator('.detail-head h1')).toHaveText('Offline fern');
    await page.goto(`./index.html#/plants`); await expect(page.locator('.card, .plant-card').first()).toBeVisible();
    await context.setOffline(false);
  });

  for (const [version, sha, port] of [['1.7.2', '84960d4', 8799], ['1.15.2', '8c2052a', 8798]])
  test(`real update ${version} -> this version: next launch runs it with data intact; no reload while busy`, async ({ browser }) => {
    test.setTimeout(120_000);
    const url = `http://localhost:${port}/`;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    let stop = await serve(port, oldVersion(sha));
    let page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(url); await page.waitForSelector('#intro', { state: 'detached', timeout: 10000 });
    await page.evaluate(async () => { const p = normalizePlant({ name: 'Through the update' }); state.plants.push(p); await savePlant(p); await navigator.serviceWorker.ready; });
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.close(); await stop();
    stop = await serve(port, ROOT);
    // open on the old version, with the Add form open: the update installs but must not reload or show the banner
    page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.goto(url + '#/add');
    if (version === '1.15.2') {
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Customize', exact: true }).click();
    }
    await page.fill('#f-name', 'Half typed');
    await page.waitForFunction(() => upd.ready === true, null, { timeout: 30000 });
    await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(500);
    expect(await page.locator('#update-banner').count()).toBe(0);
    await expect(page.locator('#f-name')).toHaveValue('Half typed');
    await page.close();
    page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.goto(url); await page.waitForSelector('main .view');
    expect(await page.evaluate(() => APP_VERSION)).not.toBe(version);
    await page.evaluate(() => savePlant(state.plants[0]));
    expect(await page.evaluate(async () => !!(await DB.allPlants())[0]._rev)).toBe(true);
    expect(await page.evaluate(() => state.plants.map(p => p.name))).toEqual(['Through the update']);
    expect(errs).toEqual([]);
    await ctx.close(); await stop();
  });
});

test('update ready while a dialog is open or an import runs: no banner, no auto reload', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await page.evaluate(() => { window.__reloaded = 0; window.reloadForUpdate = () => { window.__reloaded++; }; });
  await page.evaluate(() => { ask({ title: 'Busy?', body: 'x' }); updateReady(); upd.hiddenAt = Date.now() - 60e3; onAppVisible(); });
  expect(await page.evaluate(() => ({ banner: !!document.getElementById('update-banner'), reloaded: window.__reloaded }))).toEqual({ banner: false, reloaded: 0 });
  await page.click('dialog[open] .btn.ghost');
  // 1.27.1: once she is free, the news comes as a pop-up first; "Later" leaves the bar at the bottom
  await expect(page.locator('dialog[open] .dialog-title')).toHaveText('A new version is ready');
  expect(await page.locator('#update-banner').count()).toBe(0);
  await page.getByRole('button', { name: 'Later' }).click();
  await expect(page.locator('#update-banner')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.evaluate(() => { state.importing = true; upd.hiddenAt = Date.now() - 60e3; onAppVisible(); state.importing = false; });
  expect(await page.evaluate(() => window.__reloaded)).toBe(0);
});

// 1.27.1 (Logan: does Refresh really update without closing the app? and the bar at the bottom is easy to miss)
function nextVersion() { // this version again under a newer number, as the "update that was just pushed"
  const dir = path.join(ROOT, 'tests', '.out', 'next');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(ROOT)) {
    if (['node_modules', 'tests', '.git', 'qr', 'preview', 'anyone', 'tools'].includes(f)) continue;
    fs.cpSync(path.join(ROOT, f), path.join(dir, f), { recursive: true });
  }
  const edit = (f, from, to) => { const p = path.join(dir, f), s = fs.readFileSync(p, 'utf8'); if (!from.test(s)) throw new Error('no match in ' + f); fs.writeFileSync(p, s.replace(from, to)); };
  edit('app.js', /const APP_VERSION = '[^']+';/, "const APP_VERSION = '99.0.0';");
  edit('sw.js', /windowsill-v\d+'/, "windowsill-v9999'");
  return dir;
}
test.describe('with the service worker: Refresh', () => {
test.use({ serviceWorkers: 'allow' });
for (const [how, port] of [['the pop-up', 8797], ['Later, then the bar', 8796], ['the pop-up 2s after another reload', 8795]])
test(`real update: Refresh on ${how} loads the new version in the open app, data intact`, async ({ browser }) => {
  test.setTimeout(120_000);
  const url = `http://localhost:${port}/`;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  let stop = await serve(port, ROOT);
  let page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(url); await page.waitForSelector('#intro', { state: 'detached', timeout: 10000 });
  await page.evaluate(async () => { const p = normalizePlant({ name: 'Through the update' }); state.plants.push(p); await savePlant(p); await navigator.serviceWorker.ready; });
  await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.close(); await stop();
  stop = await serve(port, nextVersion());
  page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message));
  await page.goto(url);
  const old = await page.evaluate(() => APP_VERSION);
  expect(old).not.toBe('99.0.0');
  // the pop-up waits for the intro, then shows by itself: no bar yet
  await expect(page.locator('dialog[open] .dialog-title')).toHaveText('A new version is ready', { timeout: 30000 });
  expect(await page.locator('#intro').count()).toBe(0);
  expect(await page.locator('#update-banner').count()).toBe(0);
  if (how.includes('another reload')) await page.evaluate(() => sessionStorage.setItem('ws-reloaded', String(Date.now() - 2000)));
  if (how.startsWith('Later')) {
    await page.getByRole('button', { name: 'Later' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page.locator('#update-banner button').click();
  } else await page.locator('dialog[open]').getByRole('button', { name: 'Refresh' }).click();
  // the same page, never closed, now runs the new files
  await page.waitForFunction(() => typeof APP_VERSION !== 'undefined' && APP_VERSION === '99.0.0' && !!document.querySelector('main .view'), null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(async () => ({ caches: await caches.keys(), plants: state.plants.map(p => p.name), banner: !!document.getElementById('update-banner'), popup: !!document.querySelector('dialog[open]'), intro: !!document.getElementById('intro') })))
    .toEqual({ caches: ['windowsill-v9999'], plants: ['Through the update'], banner: false, popup: false, intro: false });
  expect(errs).toEqual([]);
  await ctx.close(); await stop();
});

});

test('update pop-up waits for a toast with Undo and shows once', async ({ page, errors }) => {
  await boot(page, { time: '2027-06-10T09:00' });
  await page.evaluate(() => { toast('Watered', { label: 'Undo', fn() {} }); updateReady(); });
  expect(await page.evaluate(() => ({ popup: !!document.querySelector('dialog[open]'), banner: !!document.getElementById('update-banner') }))).toEqual({ popup: false, banner: false });
  await page.evaluate(() => hideToast());
  await expect(page.locator('dialog[open] .dialog-title')).toHaveText('A new version is ready');
  await page.keyboard.press('Escape');
  await expect(page.locator('#update-banner')).toBeVisible();
  await page.evaluate(() => { location.hash = '#/settings'; }); await page.waitForTimeout(400);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#update-banner')).toBeVisible();
});

test('rapid open/close (10 cold starts) loses nothing and logs no errors', async ({ context }) => {
  const errs = [];
  let page = await context.newPage(); page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.waitForSelector('main .view');
  await page.evaluate(async () => { for (let i = 0; i < 5; i++) { const p = normalizePlant({ name: 'Rapid ' + i }); state.plants.push(p); await savePlant(p); } });
  await page.close();
  for (let i = 0; i < 10; i++) {
    page = await context.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.goto('./'); await page.waitForTimeout(80 + i * 30); await page.close();
  }
  page = await context.newPage(); await page.goto('./'); await page.waitForSelector('main .view');
  await expect.poll(() => page.evaluate(() => state.plants.length)).toBe(5);
  expect(errs).toEqual([]);
});
