// Shared helpers for the Windowsill tests. The app's top-level functions (state, normalizePlant, savePlant,
// render, todayKey, addDays, daysUntil, ...) are globals, so tests seed and read data through them.
const { test: base, expect } = require('@playwright/test');

// Wall-clock time in an IANA zone -> epoch ms (so the test means the same thing on any machine).
function zoned(iso, tz) {
  const [d, t = '00:00:00'] = iso.split('T'); const [y, mo, da] = d.split('-').map(Number); const [h, mi, s = 0] = t.split(':').map(Number);
  const want = Date.UTC(y, mo - 1, da, h, mi, s);
  const off = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(ms).map(x => [x.type, x.value]));
    return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms; };
  let ms = want - off(want); ms = want - off(ms); return ms;
}

// Fails the test on any page error or console.error the test didn't expect.
const test = base.extend({
  errors: async ({ page }, use) => {
    const errs = [];
    page.on('pageerror', e => errs.push('pageerror: ' + e.message + (process.env.STACK ? '\n' + e.stack : '')));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
    await use(errs);
    expect(errs, 'page errors').toEqual([]);
  }
});

/** Open the app. time: 'YYYY-MM-DDTHH:MM' wall time in the context's zone (tz must match test.use timezoneId).
 *  intro: false skips the launch intro (sessionStorage flag the app sets after an update reload). */
async function boot(page, { time, tz = 'America/New_York', intro = false, hash = '', tip = false } = {}) {
  if (time) await page.clock.install({ time: zoned(time, tz) });
  if (!intro) await page.addInitScript(() => { try { sessionStorage.setItem('ws-reloaded', String(Date.now())); } catch (e) {} });
  await page.goto('./' + hash);
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready !== false && document.querySelector('main .view'));
  if (intro) await page.waitForSelector('#intro', { state: 'detached', timeout: 10_000 });
  else await page.waitForFunction(() => !document.getElementById('intro'));
  if (!tip) await page.evaluate(() => { state.meta.plantTipSeen = true; }); // 1.19.1 first-visit tip: its own test
}

/** Add plants. Each spec is passed through the app's own normalizePlant. Returns ids. */
async function seed(page, specs) {
  return page.evaluate(async specs => {
    const ids = [];
    for (const s of specs) { const p = normalizePlant(s); state.plants.push(p); await savePlant(p); ids.push(p.id); }
    render(false); return ids;
  }, specs);
}
const setTime = (page, time, tz = 'America/New_York') => page.clock.setSystemTime(zoned(time, tz));
const noHScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

/** 1.20: screens slide/fade in (WAAPI on the new view). Wait for that before measuring positions or contrast. */
async function settled(page) {
  await page.waitForFunction(() => !document.querySelector('#main')?.getAnimations({ subtree: true })
    .some(a => !a.animationName && a.playState === 'running'));
}

/** 1.22: Add plant is three steps in order. Step 1 -> 2 without choosing a kind of plant, then the name. */
async function addName(page, name) {
  await page.getByRole('button', { name: 'I don’t know what it is' }).click();
  if (name != null) await page.fill('#f-name', name);
}
/** Step 2 -> 3 (the name must be filled in). */
const addCare = page => page.getByRole('button', { name: 'Continue to care' }).click();
/** Finish Add from step 2 or 3. */
async function addSave(page) {
  if (await page.getByRole('button', { name: 'Continue to care' }).isVisible()) await addCare(page);
  await page.getByRole('button', { name: 'Add to my windowsill' }).click();
}
/** "When did you last water it?" on step 3: today | yesterday | date | unknown. */
const lastWatered = (page, value) => page.locator(`#f-water-choice input[value="${value}"]`).check();

// Plant Doctor question (1.26.1): tap an answer. A question that takes several answers waits for its Next button.
async function docAnswer(page, chip) {
  const multi = await page.locator('.q-multi').count();
  await (typeof chip === 'string' ? page.locator('.chip', { hasText: chip }) : chip || page.locator('.chip').first()).click({ timeout: 2000 });
  if (multi) await page.locator('.q-next').click({ timeout: 2000 });
}
module.exports = { test, expect, zoned, boot, seed, setTime, noHScroll, settled, addName, addCare, addSave, lastWatered, docAnswer };

// Serve a folder on a port in a child process (for migration / update tests that swap app versions on one origin).
const { spawn, execFileSync } = require('child_process'); const path = require('path'); const fs = require('fs');
async function serve(port, root) {
  const p = spawn(process.execPath, [path.join(__dirname, 'server.js'), String(port), root], { stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise((res, rej) => { p.stdout.once('data', res); p.once('exit', rej); });
  return () => new Promise(r => { p.once('exit', r); p.kill(); });
}
// Extract an old commit of the app into tests/.out/<sha> (cached).
function oldVersion(sha) {
  const dir = path.join(__dirname, '.out', 'v-' + sha);
  if (!fs.existsSync(path.join(dir, 'index.html'))) {
    fs.mkdirSync(dir, { recursive: true });
    const archive = execFileSync('git', ['archive', sha], { cwd: path.join(__dirname, '..'), maxBuffer: 64 * 1024 * 1024 });
    execFileSync('tar', ['-x', '-f', '-'], { cwd: dir, input: archive });
  }
  return dir;
}
module.exports.serve = serve; module.exports.oldVersion = oldVersion; module.exports.ROOT = path.join(__dirname, '..');
