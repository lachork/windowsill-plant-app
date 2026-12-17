const { test, expect, boot, seed, noHScroll, settled, addName, addSave } = require('./helpers');

test('add flow shows botanical preview and restores a customized draft @webkit', async ({ page }) => {
  await boot(page, { hash: '#/add' });
  await expect(page.locator('.add-count')).toContainText('Step 1 of 3');           // 1.22: the list is on screen right away
  await expect(page.locator('.sheet-head button[type=submit]')).toHaveCount(0);    // one button per step, at the bottom
  await expect(page.locator('.species-opt .sp-bot')).toHaveCount(0);               // Latin names only while searching
  await page.fill('#f-species', 'Epipremnum aureum');
  await page.getByRole('button', { name: /Marble Queen pothos/ }).click();
  await expect(page.locator('#f-name')).toBeVisible();
  await expect(page.locator('#f-species')).toBeHidden();
  await expect(page.locator('.add-count')).toContainText('Step 2 of 3');
  await expect(page.locator('.sheet-head .link-btn')).toHaveText('Back');
  const initial = await page.locator('.add-preview svg').innerHTML();
  await page.fill('#f-name', 'Marble');
  await page.locator('.add-options summary', { hasText: 'Pot and plant details' }).click();
  await page.getByLabel('Pot style').selectOption('bowl');
  await page.getByLabel('Growth stage').selectOption('mature');
  expect(await page.locator('.add-preview svg').innerHTML()).not.toBe(initial);
  await page.reload();
  await expect(page.locator('#f-name')).toHaveValue('Marble');
  await page.locator('.add-options summary', { hasText: 'Pot and plant details' }).click();
  await expect(page.getByLabel('Growth stage')).toHaveValue('mature');
  await page.getByRole('button', { name: 'Continue to care' }).click();
  await expect(page.locator('.add-stage:visible')).toContainText('Cats:');
  const water = Number(await page.locator('#f-water').inputValue());
  await page.getByRole('button', { name: 'Increase watering interval' }).click();
  await expect(page.locator('#f-water')).toHaveValue(String(water + 1));
  await page.getByRole('button', { name: 'Add to my windowsill' }).click();
  await expect(page.locator('.detail h1')).toHaveText('Marble');
  const saved = await page.evaluate(() => state.plants.map(p => [p.speciesKey, p.potStyle, p.plantStage, p.waterEveryDays]));
  expect(saved).toEqual([['marble-queen-pothos', 'bowl', 'mature', water + 1]]);
  expect(await noHScroll(page)).toBe(true);
});

test('manual add offers to keep a duplicate, and cancel clears the draft @webkit', async ({ page }) => {
  await boot(page, { hash: '#/add' });
  await seed(page, [{ name: 'Basil' }]);
  await addName(page, 'Basil');
  await addSave(page);
  await expect(page.locator('dialog[open]')).toContainText('already has this name');
  await page.locator('dialog[open]').getByRole('button', { name: 'Cancel' }).click();
  expect(await page.evaluate(() => state.plants.length)).toBe(1);
  for (const label of ['Back', 'Back', 'Cancel']) { await expect(page.locator('.sheet-head .link-btn')).toHaveText(label); await page.locator('.sheet-head .link-btn').click(); } // step 3 -> 2 -> 1 -> out
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ws-plant-draft'))).toBeNull();
});

test('Doctor tap marks the plant before routing and a content swipe returns to the picker with nothing selected @webkit', async ({ page }) => {
  await boot(page);
  await seed(page, [{ name: 'Aloe' }, { name: 'Pothos' }]);
  await page.evaluate(() => { location.hash = '#/doctor'; });
  const plant = page.locator('.doc-plant', { hasText: 'Pothos' });
  await expect(plant).toBeVisible();
  const progress = page.locator('.doc-progress');
  await settled(page);
  const initialBar = await progress.boundingBox();
  await plant.evaluate(button => {
    button.click();
    window.pressedBeforeRoute = String(button.classList.contains('picked'));
  });
  expect(await page.evaluate(() => window.pressedBeforeRoute)).toBe('true');
  await expect(page.locator('.doc-current')).toContainText('Pothos');
  await expect(page.locator('.show-choices .doc-current .thumb')).toBeVisible();
  await settled(page);
  expect(await progress.boundingBox()).toEqual(initialBar);
  await expect(page.locator('.doc-step')).not.toHaveClass(/anim-fwd|anim-back/);
  const tabbarTop = await page.locator('.tabbar').evaluate(el => el.getBoundingClientRect().top);
  await page.locator('.doc-step').evaluate(body => {
    const begin = new Event('touchstart', { bubbles: true });
    Object.defineProperty(begin, 'touches', { value: [{ clientX: 40, clientY: 200 }] });
    body.dispatchEvent(begin);
    const end = new Event('touchend', { bubbles: true, cancelable: true });
    Object.defineProperty(end, 'changedTouches', { value: [{ clientX: 170, clientY: 204 }] });
    body.dispatchEvent(end);
  });
  await expect(plant).toBeVisible(); // 1.20 (Logan): back on the picker nothing stays selected, no check mark
  expect(await page.locator('.doc-plant[aria-pressed], .doc-plant .doc-plant-check, .doc-plant.picked').count()).toBe(0);
  await expect(page.locator('.doc-step')).not.toHaveClass(/anim-fwd|anim-back/);
  expect(await page.locator('.tabbar').evaluate(el => el.getBoundingClientRect().top)).toBe(tabbarTop);
  expect(await page.locator('.doc-head').evaluate(el => el.getAnimations().length)).toBe(0);
});


test('Doctor respects a tab change during selection and skips motion when requested @webkit', async ({ page }) => {
  await boot(page);
  await seed(page, [{ name: 'Aloe' }]);
  await page.click('[data-tab=doctor]');
  const plant = page.locator('.doc-plant').first();
  expect(await plant.evaluate(button => {
    button.click();
    document.querySelector('[data-tab=today]').click();
    return !!button.closest('.choosing');
  })).toBe(true);
  await page.waitForTimeout(300);
  await expect(page.locator('.view.today')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('[data-tab=doctor]');
  expect(await plant.evaluate(button => {
    button.click();
    return location.hash;
  })).toBe('#/doctor/see');
  await expect(page.locator('.doc-current')).toContainText('Aloe');
  await expect(page.locator('.show-choices')).toHaveCount(0);
});

test('a draft restores the optional photo after reopening @webkit', async ({ page }) => {
  await boot(page, { hash: '#/add' });
  await addName(page);
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    canvas.getContext('2d').fillRect(0, 0, 64, 64);
    return canvas.toDataURL().split(',')[1];
  });
  await page.setInputFiles('#f-lib', { name: 'fern.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect.poll(() => page.evaluate(() => !!JSON.parse(localStorage.getItem('ws-plant-draft')).draftPhoto)).toBe(true);
  await page.reload();
  await expect(page.locator('.photo-prev img')).toBeVisible();
  await page.fill('#f-name', 'Fern');
  await addSave(page);
  await expect(page.locator('.detail-photo')).toBeVisible();
});
