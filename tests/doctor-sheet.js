// Contact sheet of the Plant check-up, light + dark, iPhone 13 size: `node tests/doctor-sheet.js`
// -> tests/.out/doctor-contact-sheet.png (starts its own server on 8768).
const path = require('path'), fs = require('fs');
const { chromium, devices } = require('@playwright/test');
const { serve, ROOT } = require('./helpers');
const OUT = path.join(__dirname, '.out'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:8768/';

(async () => {
  const stop = await serve(8768, ROOT);
  const browser = await chromium.launch();
  const shots = [];
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme, serviceWorkers: 'block' });
    await ctx.addInitScript(() => sessionStorage.setItem('ws-reloaded', String(Date.now())));
    const page = await ctx.newPage();
    const snap = async label => { await page.waitForTimeout(450); shots.push({ label: `${label} · ${scheme}`, b64: (await page.screenshot()).toString('base64') }); };
    await page.goto(URL); await page.waitForSelector('main .view');
    const id = await page.evaluate(async () => {
      const t = todayKey(); const mk = async o => { const p = normalizePlant(o); state.plants.push(p); await savePlant(p); return p; };
      const monty = await mk({ name: 'Monty', speciesKey: 'monstera', potColor: 'terracotta', waterEveryDays: 7, light: 'bright indirect', acquiredDate: addDays(t, -400), log: [{ type: 'water', date: addDays(t, -2) }] });
      await mk({ name: 'Callie', speciesKey: 'calathea', potColor: 'sage', acquiredDate: addDays(t, -200), log: [{ type: 'water', date: addDays(t, -9) }] });
      await mk({ name: 'Sid', speciesKey: 'snake-plant', potColor: 'white', acquiredDate: addDays(t, -300), log: [{ type: 'water', date: addDays(t, -3) }] });
      await mk({ name: 'Penny', speciesKey: 'pothos', potColor: 'blue', acquiredDate: addDays(t, -90), log: [{ type: 'water', date: addDays(t, -1) }] });
      return monty.id;
    });
    await page.evaluate(() => { location.hash = '#/doctor'; }); await snap('1 Which plant?');
    await page.locator('.doc-plant', { hasText: 'Monty' }).click(); await page.waitForTimeout(300);
    for (const s of ['Yellow leaves', 'Drooping']) await page.locator('.sym-tile', { hasText: s }).click();
    await snap('2 What do you see?');
    await page.locator('.doc-next').click(); await snap('3 Questions (from your log)');
    for (const a of ['Wet or soggy', 'Soft or limp', 'All over', 'Nothing']) { const multi = await page.locator('.q-multi').count(); await page.locator('.chip', { hasText: a }).click(); if (multi) await page.locator('.q-next').click(); await page.waitForTimeout(330); }
    await snap('4 Result');
    await page.locator('.check').first().click();
    await page.evaluate(() => document.getElementById('h-todo').scrollIntoView({ block: 'start' })); await page.evaluate(() => scrollBy(0, -70)); await snap('4 What to do + actions');
    await page.locator('.more-cause summary').first().click();
    await page.evaluate(() => document.getElementById('h-other').scrollIntoView({ block: 'start' })); await page.evaluate(() => scrollBy(0, -70)); await snap('4 Other possibilities');
    await page.evaluate(async id => { const p = byId(id); p.checkups[0].followUp = todayKey(); await savePlant(p); location.hash = '#/today'; }, id);
    await page.evaluate(() => document.querySelector('.followup').scrollIntoView({ block: 'center' })); await snap('Today: follow-up');
    await page.evaluate(id => { location.hash = '#/plant/' + id; }, id);
    await page.evaluate(() => document.querySelector('.profile-doctor').scrollIntoView({ block: 'start' })); await page.evaluate(() => scrollBy(0, -70)); await snap('Plant: check-ups');
    await ctx.close();
  }
  const page = await browser.newPage({ viewport: { width: 4 * 400 + 40, height: 800 } });
  await page.setContent(`<body style="margin:0;padding:20px;background:#d9e2dc;font:600 15px system-ui"><div style="display:grid;grid-template-columns:repeat(4,390px);gap:10px">
    ${shots.map(s => `<figure style="margin:0"><img style="width:390px;display:block;border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,.18)" src="data:image/png;base64,${s.b64}"><figcaption style="padding:6px 2px 10px;color:#17261c">${s.label}</figcaption></figure>`).join('')}</div></body>`);
  await page.waitForTimeout(300);
  const file = path.join(OUT, 'doctor-contact-sheet.png');
  await page.screenshot({ path: file, fullPage: true });
  console.log(file, shots.length, 'screens');
  await browser.close(); await stop();
})();
