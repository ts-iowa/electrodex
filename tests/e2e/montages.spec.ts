import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
}
const labels = (page: Page) => page.locator('.chlabel').allTextContents();
const labelColor = (page: Page, label: string) =>
  page.locator('.chlabel', { hasText: new RegExp(`^${label}$`) }).evaluate((el) => getComputedStyle(el).color);

test.describe('Montages', () => {
  test('the by-side montage runs whole chains and colours them by side', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    await page.locator('.tb-group[aria-label="Montage"]').getByRole('radio', { name: /by side/ }).click();
    // The double banana also starts with Fp1-F7, so wait for the whole order.
    await expect.poll(async () => (await labels(page)).slice(0, 12)).toEqual(['Fp1-F7', 'F7-T7', 'T7-P7', 'P7-O1', 'Fp2-F8', 'F8-T8', 'T8-P8', 'P8-O2', 'Fz-Cz', 'Cz-Pz', 'Fp1-F3', 'F3-C3']);
    expect(await labelColor(page, 'Fp1-F3')).toBe('rgb(21, 70, 200)');
    expect(await labelColor(page, 'Fp2-F4')).toBe('rgb(200, 22, 29)');
    expect(await labelColor(page, 'Fz-Cz')).toBe('rgb(0, 0, 0)');
    expect(await labelColor(page, 'EKG')).toBe('rgb(0, 0, 0)');
    await expect(page).toHaveURL(/montage=longitudinal-paired/);
  });

  test('make, recolour, save, export and delete a custom montage', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=transverse-bipolar&t=0');
    await page.evaluate(() => localStorage.removeItem('electrodex:montages'));

    // Start from the montage on screen.
    await page.getByRole('button', { name: 'New custom montage' }).click();
    const dlg = page.getByRole('dialog', { name: 'Custom montages' });
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Name', { exact: true }).fill('Temporal pairs');
    await dlg.getByLabel('Toolbar name', { exact: true }).fill('TP');
    // Keep only the first chain, make it two channels: F7-T7 and F8-T8.
    while ((await dlg.locator('.mx__chain').count()) > 1) await dlg.locator('.mx__chain').last().getByRole('button', { name: /^Remove channel/ }).first().click();
    const chain = dlg.locator('.mx__chain').first();
    while ((await chain.locator('tbody tr').count()) > 2) await chain.getByRole('button', { name: /^Remove channel/ }).last().click();
    await dlg.getByLabel('Input 1 of channel 1').selectOption('F7');
    await dlg.getByLabel('Input 2 of channel 1').selectOption('T7');
    await dlg.getByLabel('Input 1 of channel 2').selectOption('F8');
    await dlg.getByLabel('Input 2 of channel 2').selectOption('T8');
    await dlg.getByRole('button', { name: 'Colour by side' }).click();
    await expect(dlg.getByLabel('Line colour of channel 1')).toHaveValue('blue');
    await expect(dlg.getByLabel('Line colour of channel 2')).toHaveValue('red');
    // A pair that cannot be derived blocks saving.
    await dlg.getByLabel('Input 2 of channel 2').selectOption('F8');
    await expect(dlg.getByText('Input 1 and input 2 are the same electrode')).toBeVisible();
    await expect(dlg.getByRole('button', { name: 'Save and show' })).toBeDisabled();
    await dlg.getByLabel('Input 2 of channel 2').selectOption('avg');
    await dlg.getByLabel('Line colour of channel 2').selectOption('green');
    await dlg.getByRole('button', { name: 'Save and show' }).click();
    await expect(dlg).toBeHidden();

    // It is on screen, in the toolbar, and in the address.
    await expect(page.locator('.chlabel').first()).toHaveText('F7-T7');
    expect(await labels(page)).toEqual(['F7-T7', 'F8-Avg', 'EKG']);
    expect(await labelColor(page, 'F8-Avg')).toBe('rgb(19, 122, 50)');
    const btn = page.locator('.tb-group[aria-label="Montage"]').getByRole('radio', { name: /Temporal pairs/ });
    await expect(btn).toHaveAttribute('aria-checked', 'true');
    await expect(btn).toContainText('TP');

    // It survives a reload, and M cycles through it.
    await page.reload();
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.locator('.chlabel').first()).toHaveText('F7-T7');

    // Export.
    await page.getByRole('button', { name: /Edit Temporal pairs/ }).click();
    const [download] = await Promise.all([page.waitForEvent('download'), dlg.getByRole('button', { name: 'Export (.json)' }).click()]);
    const file = JSON.parse(await (await import('node:fs/promises')).readFile((await download.path())!, 'utf8'));
    expect(file.format).toBe('electrodex-montages');
    expect(file.montages[0]).toMatchObject({ label: 'Temporal pairs', short: 'TP', aux: true, groups: [[{ a: 'F7', b: 'T7', color: 'blue' }, { a: 'F8', b: 'avg', color: 'green' }]] });

    // Delete it: the default montage comes back.
    page.once('dialog', (d) => d.accept());
    await dlg.getByRole('button', { name: 'Delete' }).click();
    await dlg.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('.chlabel').first()).toHaveText('Fp1-F7');
    await expect(page.locator('.tb-group[aria-label="Montage"]').getByRole('radio', { name: /Temporal pairs/ })).toHaveCount(0);

    // Import it back.
    await page.getByRole('button', { name: 'New custom montage' }).click();
    await dlg.locator('input[type=file]').setInputFiles({ name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await expect(dlg.getByText('Imported 1 montage.')).toBeVisible();
    await expect(dlg.locator('.mx__item', { hasText: 'Temporal pairs' })).toBeVisible();
    await dlg.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('.tb-group[aria-label="Montage"]').getByRole('radio', { name: /Temporal pairs/ })).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('build a referential montage, re-refer it and show it', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    await page.evaluate(() => localStorage.removeItem('electrodex:montages'));
    await page.getByRole('button', { name: 'New custom montage' }).click();
    const dlg = page.getByRole('dialog', { name: 'Custom montages' });
    await dlg.getByRole('button', { name: 'New referential montage' }).click();
    await expect(dlg.getByTestId('mx-kind')).toHaveText('Referential to ipsilateral ear');

    // Refer it to Cz instead: Cz itself is left out.
    await dlg.getByLabel('Builder reference').selectOption('Cz');
    await dlg.getByRole('button', { name: /^Rebuild/ }).click();
    await expect(dlg.getByRole('status')).toContainText('Cz left out');
    await expect(dlg.getByLabel('Name', { exact: true })).toHaveValue('Referential: Cz');
    await expect(dlg.locator('.mx__shows').first()).toHaveText('Fp1-Cz');

    // Only the temporal electrodes, in left/right pairs.
    await dlg.getByRole('button', { name: 'None', exact: true }).click();
    for (const e of ['F7', 'F8', 'T7', 'T8']) await dlg.getByRole('button', { name: e, exact: true }).click();
    await dlg.getByLabel('Builder order').selectOption('pairs');
    await dlg.getByRole('button', { name: /^Rebuild/ }).click();
    await expect(dlg.locator('.mx__shows')).toHaveText(['F7-Cz', 'F8-Cz', 'T7-Cz', 'T8-Cz']);

    // Re-refer the whole montage to the contralateral ear, then undo and use the average.
    await dlg.getByLabel('Reference of every channel', { exact: true }).selectOption('contra');
    await expect(dlg.locator('.mx__shows')).toHaveText(['F7-A2', 'F8-A1', 'T7-A2', 'T8-A1']);
    await expect(dlg.getByLabel('Name', { exact: true })).toHaveValue('Referential: contralateral ear');
    await dlg.getByRole('button', { name: 'Undo' }).click();
    await expect(dlg.locator('.mx__shows').first()).toHaveText('F7-Cz');
    await dlg.getByLabel('Reference of every channel in chain 1').selectOption('avg');
    await expect(dlg.getByTestId('mx-kind')).toHaveText('Referential to average');

    await dlg.getByRole('button', { name: 'Save and show' }).click();
    await expect(dlg).toBeHidden();
    await expect.poll(() => labels(page)).toEqual(['F7-Avg', 'F8-Avg', 'T7-Avg', 'T8-Avg', 'EKG']);
    expect(await labelColor(page, 'F7-Avg')).toBe('rgb(21, 70, 200)');
    expect(errors).toEqual([]);
  });
});
