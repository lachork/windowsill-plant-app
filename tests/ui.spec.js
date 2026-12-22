// UI and accessibility: every route, 8 widths, light + dark; primary actions never hidden; keyboard; axe-core.
const fs = require('fs'), path = require('path');
const { test, expect, boot, seed, noHScroll, settled } = require('./helpers');
test.use({ timezoneId: 'America/New_York' });
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function setup(page) {
  await boot(page, { time: '2027-06-10T09:00' });
  const ids = await seed(page, [
    { name: "Grandma's enormous variegated monstera", room: 'Upstairs guest bathroom window', speciesKey: 'monstera', waterEveryDays: 3, acquiredDate: '2026-06-10', notes: 'Likes a misting.', log: [{ type: 'water', date: '2027-06-01' }, { type: 'feed', date: '2027-05-20' }] },
    { name: 'Penny', room: 'Kitchen', speciesKey: 'pothos', waterEveryDays: 5, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-05' }] },
    { name: 'Fern', speciesKey: 'boston-fern', waterEveryDays: 2, acquiredDate: '2027-01-01', log: [{ type: 'water', date: '2027-06-09' }] }]);
  return ids;
}
const routes = ids => ['#/today', '#/plants', `#/plant/${ids[0]}`, `#/edit/${ids[0]}`, '#/add', '#/doctor', '#/settings', '#/sitter', '#/scan', '#/guide/monstera']; // the guide's list (1,000 rows) is checked in guide.spec.js

// Is the element's centre actually reachable (not under the tab bar, banner, toast or Add button)?
const covered = (page, sel) => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(el => el.offsetParent).map(el => {
  el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  return { sel, text: el.textContent.trim().slice(0, 20), inside: r.left >= 0 && r.right <= innerWidth + 0.5, ok: !!hit && (el === hit || el.contains(hit)) };
}).filter(x => !x.ok || !x.inside), sel);

for (const scheme of ['light', 'dark']) {
  test(`${scheme}: every route at 320–440: no sideways scroll; primary buttons reachable, also with the update banner @webkit`, async ({ page, errors }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const ids = await setup(page);
    const bad = [];
    for (const w of [320, 360, 375, 390, 393, 402, 430, 440]) {
      await page.setViewportSize({ width: w, height: 740 });
      for (const banner of [false, true]) {
        await page.evaluate(b => { upd.ready = b; upd.offered = true; drawUpdateBanner(); }, banner); // offered: the pop-up was answered with Later
        for (const h of routes(ids)) {
          await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(60); await settled(page);
          if (!(await noHScroll(page))) bad.push(`${w} ${h} scrolls sideways`);
          for (const c of await covered(page, '.btn.water, .btn.feed, .primary-action, .collection-add, .sheet-head button[type="submit"], #update-banner button'))
            bad.push(`${w}${banner ? ' +banner' : ''} ${h}: "${c.text || c.sel}" ${c.inside ? 'covered' : 'off screen'}`);
        }
        if (banner) { // the last plant card must not sit under the FAB or the banner
          await page.evaluate(() => { location.hash = '#/plants'; }); await page.waitForTimeout(60); await settled(page);
          const last = await page.evaluate(() => { scrollTo(0, document.body.scrollHeight); const c = [...document.querySelectorAll('main a[href^="#/plant/"]')].pop(); const r = c.getBoundingClientRect();
            const blockers = ['.collection-add', '#update-banner', '.tabbar'].map(s => document.querySelector(s)).filter(Boolean).map(e => e.getBoundingClientRect());
            return blockers.some(b => !(r.bottom <= b.top || r.top >= b.bottom || r.right <= b.left || r.left >= b.right)); });
          if (last) bad.push(`${w} +banner #/plants: last card under FAB/banner`);
        }
      }
      await page.evaluate(() => { upd.ready = false; drawUpdateBanner(); });
    }
    expect(bad).toEqual([]);
  });

  test(`${scheme}: axe-core on every route (WCAG 2.1 A/AA)`, async ({ page, errors }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const ids = await setup(page);
    const found = {};
    for (const h of routes(ids)) {
      await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(150); await settled(page);
      await page.evaluate(AXE);
      const v = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations
        .map(v => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`));
      if (v.length) found[h.replace(/\/[0-9a-f-]{36}$/, '/<id>')] = v;
    }
    fs.mkdirSync(path.join(__dirname, '.out'), { recursive: true });
    fs.writeFileSync(path.join(__dirname, '.out', `axe-${scheme}.json`), JSON.stringify(found, null, 1));
    expect(found).toEqual({});
  });
}

test('keyboard: skip link focuses content without changing the screen; dialogs return focus; toasts are announced', async ({ page, errors }) => {
  const ids = await setup(page);
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.waitForSelector('.view.settings, main h1');
  const first = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].find(e => !e.disabled && e.tabIndex >= 0 && !e.closest('[hidden], #intro')).textContent.trim());
  expect(first).toBe('Skip to content');
  await page.focus('a.skip-link');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => ({ hash: location.hash, focus: document.activeElement.id }))).toEqual({ hash: '#/settings', focus: 'main' });
  // a dialog opened from a button gives focus back to it when closed
  await page.evaluate(id => { location.hash = '#/plant/' + id; }, ids[0]); await page.waitForSelector('.detail-head');
  await page.locator('.profile-more summary').click();
  const opener = page.locator('button', { hasText: 'Log an earlier day' }).first();
  await opener.focus(); await page.keyboard.press('Enter');
  await page.waitForSelector('dialog[open]');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement.textContent)).toContain('Log an earlier day');
  expect(await page.evaluate(() => { const t = document.getElementById('toast'); const r = t.closest('[aria-live]') || t; return r.getAttribute('aria-live'); })).toMatch(/polite|assertive/);
});
