const { test, expect, boot, noHScroll } = require('./helpers');

test('Settings keeps controls open and persists choices across launches @webkit', async ({ page, errors }) => {
  await boot(page, { hash: '#/settings' });
  const season = page.locator('#pref-season'), reminders = page.locator('#pref-rem');
  await season.locator('summary').click();
  await season.getByRole('radio', { name: 'Never' }).check();
  await expect(season.locator('summary')).toContainText('Normal pace');
  await season.getByRole('radio', { name: 'South' }).check();
  await reminders.locator('summary').click();
  await reminders.getByRole('radio', { name: 'Per plant' }).check();
  await expect(reminders.getByRole('button')).toBeDisabled();
  await expect(reminders.getByRole('status')).toContainText('Add a plant');
  await page.locator('#s-time').fill('16:30');
  await expect.poll(() => page.evaluate(async () => (await DB.getMeta('settings')).reminderTime)).toBe('16:30');
  await page.reload();
  await expect(page.locator('.settings details[open]')).toHaveCount(0);
  await expect(season.locator('[name=winter]:checked')).toHaveValue('off');
  await expect(season.locator('[name=hemi]:checked')).toHaveValue('south');
  await expect(reminders.locator('[name=calmode]:checked')).toHaveValue('plant');
  await expect(page.locator('#s-time')).toHaveValue('16:30');
});

test('Settings exports retain context and reset can be canceled @webkit', async ({ page, errors }) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await boot(page, { hash: '#/settings' });
  await page.evaluate(() => { window.saveFile = async () => 'downloaded'; });
  const reminders = page.locator('#pref-rem');
  await reminders.locator('summary').click();
  await reminders.getByRole('button').click();
  await expect(reminders.locator('summary')).toContainText('Daily');
  await page.locator('#s-time').fill('14:45');
  await expect(reminders.getByRole('status')).toContainText('again to update');
  await page.locator('#pref-backup summary').click();
  await page.getByRole('button', { name: 'Save a backup' }).click();
  await expect(page.locator('#pref-backup summary')).toContainText('Last saved');
  await expect(page.getByText('Restore from a backup', { exact: true })).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.settings details').forEach(d => d.open = true));
  expect(await noHScroll(page)).toBe(true);
  await page.getByText('Erase all data', { exact: true }).click();
  await expect(page.locator('#dlg-input')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#s-time')).toHaveValue('14:45');
});
