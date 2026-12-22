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
  expect(r.n).toBeGreaterThanOrEqual(1000);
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

// 1.25: 1,000 kinds. The scanner takes the first entry whose botanical name matches, so a species has to come before
// its named varieties; orchids, air plants and carnivorous plants have care of their own.
test('1,000 kinds: one key and one name each, a species before its varieties, new kinds of care for the scanner', async ({ page, errors }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const kinds = CARE_LIBRARY.filter(s => !s.generic), ok = ['safe', 'toxic', 'unknown', 'varies'];
    const dup = list => list.filter((v, i) => list.indexOf(v) !== i);
    const words = s => normName(s).split(' ').filter(w => w && w !== 'x' && w !== 'var.' && w !== 'subsp.');
    const first = new Map(), late = [];
    for (const s of kinds) { const b = binomial(s.botanical); if (b.includes(' ') && !first.has(b)) first.set(b, s); }
    for (const s of kinds) {
      const b = binomial(s.botanical);
      if (b.includes(' ') && words(s.botanical).length === 2 && first.get(b) !== s) late.push(s.key + ' after ' + first.get(b).key);
    }
    const care = (sci, family) => careMatch(sci, [], sci.split(' ')[0], family).sp.key;
    return {
      n: kinds.length, keys: dup(kinds.map(s => s.key)), names: dup(kinds.map(s => s.name.toLowerCase())), late,
      pets: kinds.filter(s => !ok.includes(s.cats) || !ok.includes(s.dogs)).map(s => s.key),
      bare: kinds.filter(s => !(s.waterEveryDays >= 1) || !s.lightText || !s.amount || !s.tip).map(s => s.key),
      care: [care('Zygopetalum maculatum', 'Orchidaceae'), care('Heliamphora nutans', 'Sarraceniaceae'), care('Tillandsia fuchsii', 'Bromeliaceae'),
        care('Strelitzia nicolai', 'Strelitziaceae'), care('Peperomia clusiifolia', 'Piperaceae'), care('Sedum burrito', 'Crassulaceae')]
    };
  });
  expect(r).toEqual({ n: 1000, keys: [], names: [], late: [], pets: [], bare: [],
    care: ['general-orchid', 'general-carnivorous', 'general-airplant', 'giant-bird-of-paradise', 'red-edge-peperomia', 'baby-burros-tail'] });
  expect(errors).toEqual([]);
});
