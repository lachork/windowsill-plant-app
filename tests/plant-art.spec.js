// 1.23: every kind of plant has its own drawing (plant-art.js), used whenever a plant has no photo.
const { test, expect, boot, seed } = require('./helpers');

test('every kind in the care guide has its own drawing, and no two are the same', async ({ page, errors }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const kinds = CARE_LIBRARY.filter(s => !s.generic).map(s => s.key);
    const seen = new Map(), same = [], missing = [], broken = [];
    for (const k of kinds) {
      const a = plantArt(k), late = plantArt(k, { muted: true });
      if (!a) { missing.push(k); continue; }
      const all = a.back + a.front;
      if (/NaN|undefined|null|Infinity/.test(all + late.back + late.front) || !all.length) broken.push(k);
      if (late.back + late.front === all) broken.push(k + ' (late looks the same)');
      if (seen.has(all)) same.push(k + ' = ' + seen.get(all)); else seen.set(all, k);
    }
    const groups = CARE_LIBRARY.filter(s => s.generic && s.group !== 'general').filter(s => !plantArt.has(plantArt.forGroup(s.group))).map(s => s.key);
    const extra = plantArt.keys().filter(k => !kinds.includes(k));
    return { n: kinds.length, missing, broken, same, groups, extra };
  });
  expect(r.n).toBeGreaterThan(150);
  expect(r).toMatchObject({ missing: [], broken: [], same: [], groups: [], extra: [] });
  expect(errors).toEqual([]);
});

test('the drawing is valid SVG that stays inside the picture and shows on cards, rows and the shelf', async ({ page, errors }) => {
  await boot(page);
  const bad = await page.evaluate(() => {
    const out = [], host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:0;top:0;width:100px';
    document.body.append(host);
    for (const s of CARE_LIBRARY.filter(x => !x.generic)) {
      const p = normalizePlant({ id: 'art-' + s.key, name: s.name, speciesKey: s.key, waterEveryDays: 7, acquiredDate: todayKey(), log: [{ type: 'water', date: todayKey() }] });
      host.replaceChildren(trustedSVG(potMarkup(p), 'potwrap'));
      const svg = host.querySelector('svg'), leaves = svg.querySelector('.pot-leaves');
      if (svg.querySelector('parsererror') || !leaves.firstElementChild.childElementCount) { out.push(s.key + ': empty'); continue; }
      const b = leaves.getBBox();
      if (b.y < -1 || b.x < -6 || b.x + b.width > 106 || b.height < 12) out.push(`${s.key}: ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)}`);
    }
    host.remove();
    return out;
  });
  expect(bad).toEqual([]);
  await seed(page, [{ name: 'Pearl', speciesKey: 'string-of-pearls' }, { name: 'Figgy', speciesKey: 'weeping-fig' }, { name: 'Mystery' }]);
  await expect(page.locator('.shelf svg.pot')).toHaveCount(3);
  const shapes = await page.evaluate(() => [...document.querySelectorAll('.shelf svg.pot .pot-leaves')].map(g => g.innerHTML));
  expect(new Set(shapes).size).toBe(3);                 // a plant with no kind keeps the simple leaves
  expect(errors).toEqual([]);
});
