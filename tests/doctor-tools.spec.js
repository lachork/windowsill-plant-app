const { test, expect, boot, seed, noHScroll } = require('./helpers');

async function photo(page, color) {
  const data = await page.evaluate(fill => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 320, 320);
    return canvas.toDataURL().split(',')[1];
  }, color);
  return { name: 'leaf.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

async function finish(page) {
  await page.locator('.doc-next').click();
  await page.waitForSelector('.q-card');
  for (let i = 0; i < 4 && page.url().endsWith('/ask'); i++) {
    await page.locator('.chip-unsure').click();
    await page.waitForTimeout(400);
  }
  await expect(page.locator('.res-top')).toBeVisible();
}

test('offline leaf suggestions, explicit save, comparison, searchable history and photo backup @webkit', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 750 });
  await boot(page);
  await seed(page, [{ name: 'Fern', speciesKey: 'boston-fern' }]);
  await page.evaluate(() => { location.hash = '#/doctor'; });
  await page.locator('.doc-plant').click();
  await page.context().setOffline(true);
  await page.locator('.doc-camera summary').click();
  const input = page.locator('.doc-camera input[capture="environment"]');
  await input.setInputFiles(await photo(page, '#f2d82e'));
  await expect(page.locator('.doc-suggestion')).toHaveText('Yellow leaves');
  await expect(page.locator('.doc-next')).toBeDisabled();
  await page.locator('.doc-suggestion').click();
  await expect(page.locator('.sym-tile[aria-pressed="true"]')).toHaveText('Yellow leaves');
  expect(await noHScroll(page)).toBe(true);
  await finish(page);
  expect(await page.evaluate(() => state.plants[0].growth.length)).toBe(0);
  await page.getByText('Save checked leaf photo').click();
  await expect(page.locator('.doc-compare img')).toHaveCount(1);
  const follow = page.locator('.doc-recovery input:not([capture])');
  await follow.setInputFiles(await photo(page, '#69ab55'));
  await expect(page.locator('.doc-compare img')).toHaveCount(2);
  await follow.setInputFiles(await photo(page, '#439945'));
  await page.locator('.doc-recovery select').selectOption('1');
  await expect(page.locator('.doc-compare')).toContainText('Follow-up');
  expect(await noHScroll(page)).toBe(true);
  await page.context().setOffline(false);
  await page.locator('.doc-history-link').click();
  await page.getByLabel('Search check-up history').fill('no match');
  await expect(page.locator('.doc-entry')).toHaveCount(0);
  await page.getByLabel('Search check-up history').fill('yellow');
  await expect(page.locator('.doc-entry')).toContainText('3 recovery photos');
  await page.locator('.doc-entry').click();
  await expect(page.locator('.doc-compare img')).toHaveCount(2);
  const backup = await page.evaluate(async () => {
    let text;
    window.saveFile = async (name, type, blob) => { text = await blob.text(); return 'downloaded'; };
    await exportJSON();
    return text;
  });
  const plant = JSON.parse(backup).plants[0];
  expect(plant.growth.every(g => g.checkupId === plant.checkups[0].id && g.photo.startsWith('data:image/'))).toBe(true);
  // Import in a fresh page so the browser has no in-memory photo caches.
  await page.goto('./#/settings');
  await page.setInputFiles('#s-import', { name: 'plants.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('#toast')).toContainText('Imported 1 plant');
  await page.goto('./#/doctor');
  await page.locator('.doc-history-link').click();
  await page.locator('.doc-entry').click();
  await expect(page.locator('.doc-compare img')).toHaveCount(2);
  await page.locator('.doc-compare').scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator('.doc-compare img').evaluateAll(imgs => imgs.every(img => img.naturalWidth > 0))).toBe(true);
  await page.getByText('Start a new check-up').click();
  await page.locator('.doc-plant').click();
  await page.locator('.doc-references summary').click();
  await page.locator('.doc-references select').selectOption('yellow');
  await expect(page.locator('.doc-references figure')).toContainText('Fern');
  await page.evaluate(() => { location.hash = '#/plant/' + state.plants[0].id; });
  await page.getByRole('tab', { name: 'History' }).click();
  await page.getByRole('button', { name: /Delete photo from/ }).first().click();
  await page.click('dialog[open] .btn.danger');
  await expect(page.locator('.gallery-item')).toHaveCount(2);
  await page.locator('.tl-doctor').filter({ hasNotText: 'Update:' }).first().getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.doc-compare img')).toHaveCount(2);
  await expect(page.locator('.doc-recovery select')).toHaveCount(0);
});

test('draft survives reload, restores species questions and clears on completion @webkit', async ({ page, errors }) => {
  await boot(page);
  await seed(page, [{ name: 'Cal', speciesKey: 'calathea' }]);
  await page.evaluate(() => { location.hash = '#/doctor'; });
  await page.locator('.doc-plant').click();
  await page.locator('.sym-tile[data-key="tips"]').click();
  await page.locator('.doc-next').click();
  await page.locator('.chip-unsure').click();
  await expect(page.locator('#q-title')).toContainText('usually water');
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('#q-title')).toContainText('usually water');
  await expect(page.locator('.q-card')).toContainText('Calathea');
  await page.getByText('Rain or distilled water').click();
  await page.waitForTimeout(400);
  while (page.url().endsWith('/ask')) {
    await page.locator('.chip-unsure').click();
    await page.waitForTimeout(400);
  }
  await expect(page.locator('.doc-saved')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem(DOC_DRAFT))).toBeNull();
  expect(await page.evaluate(() => state.plants[0].checkups[0].answers.waterSource)).toBe('soft');
});

test('empty collection, weak photo, retake, removal and draft discard @webkit', async ({ page, errors }) => {
  await boot(page, { hash: '#/doctor' });
  await page.locator('.doc-camera summary').click();
  const input = page.locator('.doc-camera input:not([capture])');
  await input.setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('invalid') });
  await expect(page.locator('#toast')).toContainText('Couldn’t read');
  await input.setInputFiles(await photo(page, '#eeeeee'));
  await expect(page.locator('.doc-analysis')).toContainText('Too little');
  await input.setInputFiles(await photo(page, '#754021'));
  await expect(page.locator('.doc-suggestion')).toHaveCount(2);
  await page.locator('.doc-suggestion').first().click();
  await page.getByText('Remove photo').click();
  await expect(page.locator('.doc-suggestion')).toHaveCount(0);
  await expect(page.locator('.doc-selection')).toContainText('1 of 3');
  await page.reload();
  await page.getByText('Discard').click();
  await expect(page.locator('.doc-resume')).toHaveCount(0);
  await expect(page.locator('.doc-next')).toBeDisabled();
});

test('a failed photo save leaves the original check-up and gallery intact @webkit', async ({ page, errors }) => {
  await boot(page);
  await seed(page, [{ name: 'Mango', checkups: [{ id: 'c1', date: '2025-01-01', symptoms: ['tips'], topCause: 'humidity' }] }]);
  await page.evaluate(() => { location.hash = '#/doctor/history'; });
  await page.locator('.doc-entry').click();
  await page.evaluate(() => { DB.putPlantAndPhotos = async () => { throw new DOMException('Full', 'QuotaExceededError'); }; });
  await page.locator('.doc-recovery input:not([capture])').setInputFiles(await photo(page, '#508438'));
  await expect(page.locator('#toast')).toContainText('Couldn’t save');
  expect(await page.evaluate(() => state.plants[0].growth)).toEqual([]);
  await expect(page.locator('.doc-saved')).toContainText('Mango');
});
