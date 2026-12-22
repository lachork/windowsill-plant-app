// 1.27: the same app for anyone. Bri's personal touches live in config.js (WINDOWSILL_PERSONAL); the edition for
// anyone (anyone/build.py) ships without them and keeps its data apart from hers.
const { test, expect, boot, seed, noHScroll } = require('./helpers');
const { execFileSync, spawnSync } = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path');
test.use({ timezoneId: 'America/New_York' });

const plain = page => page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: "const PLANTNET_KEY='YOUR_KEY'; const WINDOWSILL_PERSONAL = null;" }));

test('her app keeps her name, her birthday and the note', async ({ page, errors }) => {
  await boot(page, { time: '2027-08-31T09:00' });
  await expect(page.locator('main h1')).toHaveText('Happy birthday, Bri!');
  await expect(page.locator('.note-card')).toContainText('A note for you, Bri');
  await expect(page.locator('.note-card')).toContainText('Logan');
});

test('for anyone: no name, no birthday, no note; everything else is there', async ({ page, errors }) => {
  await plain(page);
  await boot(page, { time: '2027-08-31T09:00' });
  await expect(page.locator('main h1')).toHaveText('Good morning!');
  await expect(page.locator('.note-card')).toHaveCount(0);
  await seed(page, [{ name: 'Fern', waterEveryDays: 3, acquiredDate: '2027-08-01', log: [{ type: 'water', date: '2027-08-20' }] }]);
  await expect(page.locator('.sill-head h1')).toHaveText('Good morning!');
  await expect(page.locator('.bday-leaves')).toHaveCount(0);
  await expect(page.locator('.sill-head')).not.toContainText('lovely day');
  await expect(page.locator('.row-name')).toHaveText(['Fern']);
  expect(await noHScroll(page)).toBe(true);
  await page.clock.setSystemTime(new Date('2027-08-31T19:00:00Z')); // 3 pm in New York
  await page.evaluate(() => render(false));
  await expect(page.locator('.sill-head h1')).toHaveText('Good afternoon!');
  await page.goto('./#/settings');
  await page.getByText('About Windowsill').click();
  await expect(page.locator('main')).not.toContainText('A note for you');
  await expect(page.locator('main')).not.toContainText('Bri');
});

test('anyone/build.py removes her touches and keeps its data apart from her app', async () => {
  test.skip(spawnSync('python3', ['--version']).status !== 0, 'needs python3');
  const root = path.join(__dirname, '..'), site = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-anyone-'));
  for (const f of ['index.html', 'styles.css', 'app.js', 'care-library.js', 'plant-art.js', 'config.js', 'scanner.js', 'doctor-tools.js', 'sw.js', 'manifest.webmanifest', 'CLAUDE.md'])
    fs.copyFileSync(path.join(root, f), path.join(site, f));
  execFileSync('python3', [path.join(root, 'anyone', 'build.py'), site]);
  const read = f => fs.readFileSync(path.join(site, f), 'utf8');
  expect(read('config.js')).toContain('const WINDOWSILL_PERSONAL = null;');
  expect(read('config.js')).not.toMatch(/Bri|Logan|birthday/);
  expect(read('app.js')).toContain("indexedDB.open('windowsill-anyone'");
  expect(read('app.js')).toContain("new BroadcastChannel('windowsill-anyone')");
  for (const f of ['app.js', 'scanner.js', 'doctor-tools.js', 'index.html']) expect(read(f), f).not.toMatch(/['"`]ws-/);
  expect(read('sw.js')).toMatch(/const CACHE_VERSION = 'windowsill-anyone-v\d+';/);
  expect(read('sw.js')).not.toMatch(/windowsill-v\d/);
  expect(read('index.html')).toContain('noindex'); // low-profile unless built with --index
  expect(JSON.parse(read('manifest.webmanifest')).id).toBe('./?app=anyone');
  expect(fs.existsSync(path.join(site, 'CLAUDE.md'))).toBe(false);
  fs.rmSync(site, { recursive: true, force: true });
});
