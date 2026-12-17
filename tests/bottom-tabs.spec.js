const { test, expect, boot, seed } = require('./helpers');

async function installed(page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
    Object.defineProperty(Screen.prototype, 'height', { get: () => innerHeight });
    Object.defineProperty(Screen.prototype, 'width', { get: () => innerWidth });
  });
  await boot(page, { hash: '#/plants' });
  await seed(page, Array.from({ length: 32 }, (_, i) => ({ name: 'Plant ' + i })));
}
async function geometry(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('.tabbar'), main = document.querySelector('main');
    const r = nav.getBoundingClientRect();
    return [Math.round(r.bottom - innerHeight), Math.round(r.top - main.getBoundingClientRect().bottom), scrollY,
      [...nav.querySelectorAll('a')].every(a => {
        const b = a.getBoundingClientRect();
        return b.height >= 44 && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('a') === a;
      })];
  });
}

test('installed iPhone keeps tabs outside scrolling content and viewport noise @webkit', async ({ page, errors }) => {
  await installed(page);
  for (const y of [250, 820, 500, 0]) {
    await page.evaluate(async y => {
      document.querySelector('main').scrollTop = y;
      visualViewport.dispatchEvent(new Event('resize'));
      visualViewport.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('resize'));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, y);
    expect(await page.locator('main').evaluate(el => el.scrollTop)).toBe(y);
    expect(await geometry(page)).toEqual([0, 0, 0, true]);
  }
  await page.evaluate(() => { document.querySelector('main').scrollTop = 330; render(false); });
  expect(await page.locator('main').evaluate(el => el.scrollTop)).toBe(330);
  await page.click('[data-tab=settings]');
  await page.waitForSelector('.settings');
  expect(await page.locator('main').evaluate(el => el.scrollTop)).toBe(0);
});

test('installed iPhone handles rotation, safe area, keyboard-sized resizes and return from a sheet @webkit', async ({ page, errors }) => {
  await installed(page);
  await page.addStyleTag({ content: '.iphone-shell body { --home-inset: 34px }' });
  for (const [width, height] of [[390, 844], [844, 390], [390, 844], [390, 485], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(230);
    expect(await geometry(page)).toEqual([0, 0, 0, true]);
    await page.locator('main').evaluate(el => el.scrollTop = el.scrollHeight);
    expect(await page.evaluate(() => document.querySelector('.collection-add').getBoundingClientRect().bottom <=
      document.querySelector('.grid').getBoundingClientRect().top)).toBe(true);
    expect(await geometry(page)).toEqual([0, 0, 0, true]);
  }
  // 1.18.1: the tab row sits inside the home-indicator band like native tabs, keeping 18px clear, with no divider line.
  expect(await page.locator('.tabbar').evaluate(el => getComputedStyle(el).paddingBottom)).toBe('16px');
  expect(await page.locator('.tabbar').evaluate(el => getComputedStyle(el).boxShadow)).toBe('none');
  // 1.18.2: no blur edge either (WebKit drew it as a line). 1.20 (Logan): the bar is solid dark green, the leaf's ground.
  expect(await page.locator('.tabbar').evaluate(el => {
    const cs = getComputedStyle(el), probe = document.createElement('i');
    probe.style.color = getComputedStyle(document.documentElement).getPropertyValue('--green'); document.body.append(probe);
    const green = getComputedStyle(probe).color; probe.remove();
    return [cs.backdropFilter || cs.webkitBackdropFilter, cs.backgroundColor === green];
  })).toEqual(['none', true]);
  await page.emulateMedia({ contrast: 'more' });
  expect(await page.locator('.tabbar').evaluate(el => getComputedStyle(el).boxShadow)).toBe('none');
  await page.emulateMedia({ contrast: null });
  await page.click('.collection-add');
  await page.getByText('Add manually', { exact: true }).click();
  await expect(page.locator('.tabbar')).toBeHidden();
  expect(await page.locator('main').evaluate(el => getComputedStyle(el).paddingBottom)).toBe('58px');
  await page.goBack();
  await expect(page.locator('.tabbar')).toBeVisible();
  expect(await geometry(page)).toEqual([0, 0, 0, true]);
  await page.click('[data-tab=doctor]');
  await page.locator('.doc-search').focus();
  await page.locator('.doc-search').fill('Plant 12');
  await page.locator('.doc-plant').first().click();
  await page.waitForSelector('.doc-footer');
  await page.waitForTimeout(310);
  expect(await page.evaluate(() => Math.round(document.querySelector('.doc-footer').getBoundingClientRect().bottom -
    document.querySelector('.tabbar').getBoundingClientRect().top))).toBe(0);
  expect(await geometry(page)).toEqual([0, 0, 0, true]);
});

test('real touch input scrolls the plant list without moving tabs or the scroll boundary', async ({ page, errors, browserName }) => {
  test.skip(browserName !== 'chromium', 'Touch injection uses CDP');
  await installed(page);
  const client = await page.context().newCDPSession(page);
  const swipe = (type, y) => client.send('Input.dispatchTouchEvent', {
    type, touchPoints: y == null ? [] : [{ x: 120, y }]
  });
  await page.evaluate(() => {
    window.samples = [];
    function sample() {
      const bar = document.querySelector('.tabbar').getBoundingClientRect();
      const main = document.querySelector('main').getBoundingClientRect();
      window.samples.push([scrollY, bar.bottom - innerHeight, bar.top - main.bottom, document.querySelector('main').scrollTop]);
      if (window.samples.length < 150) requestAnimationFrame(sample);
    }
    sample();
  });
  await swipe('touchStart', 510);
  for (let y = 490; y >= 110; y -= 20) {
    await swipe('touchMove', y);
    await page.waitForTimeout(18);
  }
  await swipe('touchEnd');
  await page.waitForTimeout(350);
  const samples = await page.evaluate(() => window.samples);
  expect(Math.max(...samples.map(s => s[3]))).toBeGreaterThan(200);
  expect(samples.every(([root, bottom, gap]) => root === 0 && bottom === 0 && gap === 0)).toBe(true);
});

test('glass selection follows rapid changes without moving the menu and respects reduced motion @webkit', async ({ page, errors }) => {
  await installed(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.waitForTimeout(300);
  const position = () => page.evaluate(() => {
    const bar = document.querySelector('.tabbar');
    const selected = bar.querySelector('[aria-current="page"]');
    const glass = bar.querySelector('.tab-glass').getBoundingClientRect(), r = selected.getBoundingClientRect();
    return Math.round(Math.abs(glass.left - r.left) + Math.abs(glass.width - r.width)); // 1.18.7: the bubble fits the selected tab
  });
  await page.click('[data-tab=settings]');
  await page.waitForSelector('.settings');
  await page.click('[data-tab=today]');
  await page.waitForSelector('.today');
  await page.click('[data-tab=doctor]');
  await page.waitForSelector('.doctor');
  await expect.poll(position).toBe(0);
  expect(await geometry(page)).toEqual([0, 0, 0, true]);
  expect(await page.locator('.tabbar').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('[data-tab=today]');
  await page.waitForSelector('.collection-add');
  expect(await position()).toBe(0);
  expect(await page.locator('.tabbar').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  await page.goBack();
  await expect(page.locator('[data-tab=doctor]')).toHaveAttribute('aria-current', 'page');
  expect(await position()).toBe(0);
});

test('profile returns to the same position on Today and keeps the stat rows aligned @webkit', async ({ page }) => {
  await installed(page);
  await page.click('[data-tab=today]');
  // 1.20: #/plants is Home too, so .shelf is already there before the tab's own render: wait for that render
  await page.waitForFunction(() => state.lastHash === '#/today');
  await page.waitForSelector('.shelf');
  const position = () => page.evaluate(() => [document.querySelector('main').scrollTop, document.querySelector('.shelf').scrollLeft]);
  await page.evaluate(() => {
    const shelf = document.querySelector('.shelf');
    shelf.scrollLeft = shelf.scrollWidth;
    document.querySelector('main').scrollTop = 80;
  });
  const before = await position();
  expect(before[0]).toBe(80);
  expect(before[1]).toBeGreaterThan(100);
  await page.locator('.shelf-pot').last().click();
  if (await page.locator('.shelf.names-hidden').count()) await page.locator('.shelf-pot').last().click(); // 1.18.5: first tap shows the name
  await page.waitForSelector('.profile-stats');
  await expect(page.locator('.water-card .water-row > button').first()).toBeInViewport();
  await page.click('[aria-label="Back to Today"]');
  await page.waitForSelector('.shelf');
  expect(await position()).toEqual(before);
  await page.click('[data-tab=today]');
  await page.locator('.card').first().click();
  await expect(page.locator('.detail-bar a').first()).toHaveAttribute('href', '#/today'); // 1.20: Home holds the plants
});

test('control highlights and Doctor progress remain centered at phone widths @webkit', async ({ page }) => {
  await installed(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const centered = async selector => {
    const error = await page.locator(selector).evaluate(group => {
      const active = group.querySelector('[aria-pressed=true], [aria-current=step], [aria-selected=true]');
      const rect = active.getBoundingClientRect(), css = getComputedStyle(group, '::before');
      const start = group.getBoundingClientRect().left + group.clientLeft + parseFloat(css.left);
      const dx = css.transform === 'none' ? 0 : new DOMMatrixReadOnly(css.transform).m41;
      return Math.abs(start + dx + parseFloat(css.width) / 2 - rect.left - rect.width / 2);
    });
    expect(error).toBeLessThan(1);
  };
  for (const width of [360, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await page.click('[data-tab=today]');
    for (const b of await page.locator('.layout-toggle button').all()) {
      await b.click();
      await centered('.layout-toggle');
    }
    await page.locator('.card').first().click();
    for (const b of await page.locator('.profile-tabs button').all()) {
      await b.click();
      await centered('.profile-tabs');
    }
    await page.click('[data-tab=doctor]');
    const bar = await page.locator('.doc-progress').boundingBox();
    expect(Math.abs(bar.x * 2 + bar.width - width)).toBeLessThan(1);
    await page.evaluate(() => { location.hash = '#/add'; });
    await page.waitForSelector('.add-progress');
    for (const b of await page.locator('.add-step').all()) {
      await b.click();
      await centered('.add-progress');
    }
    await page.evaluate(() => { location.hash = '#/plants'; });
    await page.waitForSelector('.collection');
    expect(await page.locator('.collection').evaluate(el => el.getAnimations().length)).toBe(0);
  }
});

test('installed iPhone keeps the screen filled while typing a room (iOS 26 keyboard) @webkit', async ({ page, errors }) => {
  await installed(page);
  const [id] = await page.evaluate(() => state.plants.map(p => p.id));
  await page.evaluate(id => go('#/edit/' + id), id);
  await page.getByRole('button', { name: 'Customize' }).click();
  const shell = () => page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--shell-height')));
  const full = await shell();
  expect(full).toBe(664);
  await page.locator('#f-room').focus();
  // The keyboard comes up: iOS reports a short window and pans the page up to the field.
  await page.setViewportSize({ width: 390, height: 380 });
  await page.waitForTimeout(250);
  expect(await shell()).toBe(full);
  await page.evaluate(() => scrollTo(0, 300));
  // Nothing on screen is blank page background: the form covers the whole visible area.
  expect(await page.evaluate(() => [60, 200, 370].every(y => document.elementFromPoint(195, y)?.closest('main')))).toBe(true);
  await page.locator('#f-room').fill('Sunroom');
  // Rotating while typing still re-measures.
  await page.setViewportSize({ width: 844, height: 300 });
  await page.waitForTimeout(250);
  expect(await shell()).toBe(300);
  await page.setViewportSize({ width: 390, height: 380 });
  await page.waitForTimeout(250);
  // The keyboard goes away: back to the full screen, no leftover pan, form intact.
  await page.locator('#f-room').blur();
  await page.setViewportSize({ width: 390, height: 664 });
  await page.waitForTimeout(500);
  expect(await shell()).toBe(full);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(await page.evaluate(() => document.querySelector('.sheet-head').getBoundingClientRect().top)).toBe(0);
  await page.getByRole('button', { name: 'Save' }).first().click();
  await expect(page.locator('.tabbar')).toBeVisible();
  expect(await geometry(page)).toEqual([0, 0, 0, true]);
  expect(await page.evaluate(id => state.plants.find(p => p.id === id).room, id)).toBe('Sunroom');
});

test('1.18.7: the tab bubble hugs each tab with even padding and never reaches a neighbor label', async ({ page, errors }) => {
  await installed(page);
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    for (const t of ['today', 'doctor', 'settings']) {
      await page.click(`[data-tab=${t}]`);
      await expect(page.locator(`[data-tab=${t}]`)).toHaveAttribute('aria-current', 'page');
      await page.waitForFunction(() => !document.querySelector('.tab-glass').getAnimations().length);
      const m = await page.evaluate(() => {
        const g = document.querySelector('.tab-glass').getBoundingClientRect();
        const links = [...document.querySelectorAll('.tabbar a')];
        const i = links.findIndex(a => a.getAttribute('aria-current'));
        const label = a => a.lastElementChild.getBoundingClientRect();
        const own = label(links[i]);
        return {
          left: own.left - g.left, right: g.right - own.right,
          prev: i > 0 ? g.left - label(links[i - 1]).right : 99,
          next: i < links.length - 1 ? label(links[i + 1]).left - g.right : 99,
          fits: g.left >= 0 && g.right <= innerWidth
        };
      });
      expect(Math.abs(m.left - m.right)).toBeLessThan(2);
      expect(Math.min(m.left, m.right)).toBeGreaterThanOrEqual(12);
      expect(Math.min(m.prev, m.next)).toBeGreaterThanOrEqual(12);
      expect(m.fits).toBe(true);
    }
  }
});

test('1.20: the tab bubble is a glass leaf drawn to each tab, never stretched @webkit', async ({ page, errors }) => {
  await installed(page);
  await page.evaluate(() => document.fonts.ready); // the leaf is redrawn once the real font sets the tab widths
  for (const tab of ['today', 'doctor', 'settings']) {
    await page.click(`[data-tab=${tab}]`);
    await page.waitForFunction(() => !document.querySelector('.tab-glass').getAnimations().length);
    const measure = () => page.evaluate(() => {
      const a = document.querySelector('.tabbar a[aria-current="page"]'), svg = document.querySelector('.tab-glass svg.tab-leaf');
      const r = svg.getBoundingClientRect(), t = a.getBoundingClientRect();
      // 1.20.1: every corner of the icon and the label (2px wider; its line box already has room below the letters) sits inside the leaf, so the edge never crosses a letter
      const body = svg.querySelector('.leaf-body'), pt = svg.createSVGPoint(), outside = [];
      for (const el of [a.querySelector('.ico'), ...[...a.childNodes].filter(c => c.nodeType === 3 || c.tagName === 'SPAN')]) {
        const range = document.createRange(); range.selectNodeContents(el);
        const b = range.getBoundingClientRect(); if (!b.width) continue;
        for (const [x, y] of [[b.left - 2, b.top], [b.right + 2, b.top], [b.left - 2, b.bottom], [b.right + 2, b.bottom]]) {
          pt.x = x - r.left; pt.y = y - r.top; if (!body.isPointInFill(pt)) outside.push([Math.round(pt.x), Math.round(pt.y)]);
        }
      }
      // and the leaf stays inside its own box and the bar (an overshooting curve was cut off on the installed iPhone)
      const bb = body.getBBox(), bar = document.querySelector('.tabbar').getBoundingClientRect();
      const inBox = bb.y >= 0 && bb.y + bb.height <= svg.viewBox.baseVal.height && r.top >= bar.top - .5 && r.bottom <= bar.bottom + .5;
      return { svgW: r.width, tabW: t.width, left: r.left - t.left, vb: svg.getAttribute('viewBox'), paths: svg.querySelectorAll('path').length, outside, inBox };
    });
    // the leaf is redrawn when the tab width settles (fonts), so give it a moment
    await expect.poll(async () => { const m = await measure(); return [m.outside, Math.abs(m.svgW - (m.tabW + 28)) < 1.5]; }).toEqual([[], true]);
    const m = await measure();
    expect(m.inBox).toBe(true);
    expect(Math.abs(m.svgW - (m.tabW + 28))).toBeLessThan(1.5); // a 14px tip past each side
    expect(Math.abs(m.left + 14)).toBeLessThan(1.5);
    expect(m.vb).toBe(`0 0 ${Math.round(m.svgW)} ${m.vb.split(' ')[3]}`); // drawn at its real size
    expect(m.paths).toBeGreaterThanOrEqual(4);
  }
  expect(errors).toEqual([]);
});
