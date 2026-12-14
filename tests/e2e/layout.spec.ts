import { expect, test } from '@playwright/test';

const STATION = 'station/?scenario=sleep-n2-n3&seed=1&montage=longitudinal-bipolar&t=60';

async function open(page: import('@playwright/test').Page) {
  await page.goto(STATION);
  await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
}

const panel = (page: import('@playwright/test').Page, name: string) => page.getByRole('region', { name });

async function viewItem(page: import('@playwright/test').Page, role: 'menuitemradio' | 'menuitemcheckbox' | 'menuitem', name: string) {
  await page.getByRole('menuitem', { name: 'View' }).click();
  await page.getByRole(role, { name, exact: true }).click();
}

test.describe('Reading Station layout', () => {
  test('defaults: head map and cursor on the right, global FFT below', async ({ page }) => {
    await open(page);
    await expect(page.locator('[data-dock="right"] [data-panel]')).toHaveCount(2);
    await expect(page.locator('[data-dock="right"] [data-panel]').first()).toHaveAttribute('data-panel', 'headmap');
    await expect(page.locator('[data-dock="bottom"] [data-panel="spectrogram"]')).toBeVisible();
    await expect(page.locator('.spectro__axis')).toContainText('Global');
    await page.getByRole('menuitem', { name: 'View' }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Review (default)' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('menuitemradio', { name: 'Global (both hemispheres averaged)' })).toHaveAttribute('aria-checked', 'true');
  });

  test('panels close, reopen and move from the keyboard, and the layout is remembered', async ({ page }) => {
    await open(page);
    // Close the head map with its title-bar button, using the keyboard.
    await page.getByRole('button', { name: 'Close Head map' }).focus();
    await page.keyboard.press('Enter');
    await expect(panel(page, 'Head map')).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'View' })).toBeFocused();
    // The right rail still holds the cursor readout.
    await expect(panel(page, 'Cursor readout')).toBeVisible();

    // Reopen it from View > Panels: back on the right, after the cursor readout.
    await viewItem(page, 'menuitemcheckbox', 'Head map');
    await expect(page.locator('[data-dock="right"] [data-panel]').last()).toHaveAttribute('data-panel', 'headmap');

    // Move it up, then to the left side; focus stays on the button used.
    await page.getByRole('button', { name: 'Move Head map up' }).click();
    await expect(page.locator('[data-dock="right"] [data-panel]').first()).toHaveAttribute('data-panel', 'headmap');
    const toLeft = page.getByRole('button', { name: 'Move Head map to the left side' });
    await toLeft.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-dock="left"] [data-panel="headmap"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Move Head map to the right side' })).toBeFocused();

    // FFT to the top and split into hemispheres.
    await page.getByRole('button', { name: 'Move FFT spectrogram to the top' }).click();
    await expect(page.locator('[data-dock="top"] [data-panel="spectrogram"]')).toBeVisible();
    await page.getByRole('button', { name: 'Hemispheric' }).click();
    await expect(page.locator('.spectro__axis')).toContainText('Left');
    await expect(page.locator('.spectro__axis')).toContainText('Right');

    // Remembered after a reload; not a preset any more.
    await page.reload();
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.locator('[data-dock="left"] [data-panel="headmap"]')).toBeVisible();
    await expect(page.locator('[data-dock="top"] [data-panel="spectrogram"]')).toBeVisible();
    await expect(page.locator('.spectro__axis')).toContainText('Left');

    // Save it as My layout, switch to Tracing only, then back to My layout, then reset.
    await viewItem(page, 'menuitem', 'Save layout as My layout');
    await viewItem(page, 'menuitemradio', 'Tracing only');
    await expect(page.locator('[data-panel]')).toHaveCount(0);
    const canvas = page.getByTestId('eeg-canvas');
    const wide = (await canvas.boundingBox())!.width;
    await viewItem(page, 'menuitemradio', 'My layout');
    await expect(page.locator('[data-dock="left"] [data-panel="headmap"]')).toBeVisible();
    await expect.poll(async () => (await canvas.boundingBox())!.width).toBeLessThan(wide - 200);
    await viewItem(page, 'menuitem', 'Reset layout');
    await expect(page.locator('[data-dock="right"] [data-panel]')).toHaveCount(2);
    await expect(page.locator('.spectro__axis')).toContainText('Global');
  });

  test('the station fills the window, with no gap and no scrolling, on small and large screens', async ({ page }) => {
    const fit = () =>
      page.evaluate(() => ({
        over: document.documentElement.scrollHeight - innerHeight,
        free: document.querySelector('main')!.getBoundingClientRect().bottom - document.querySelector('.station')!.getBoundingClientRect().bottom,
      }));
    for (const [width, height] of [
      [2560, 1300],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height });
      await open(page);
      await expect.poll(async () => (await fit()).over).toBe(0);
      await expect.poll(async () => (await fit()).free).toBeLessThan(3);
    }
    // Closing the spectrogram gives its height to the tracing.
    const canvas = page.getByTestId('eeg-canvas');
    const before = (await canvas.boundingBox())!.height;
    await page.getByRole('button', { name: 'Close FFT spectrogram' }).click();
    await expect.poll(async () => (await canvas.boundingBox())!.height).toBeGreaterThan(before + 50);
    await expect.poll(async () => (await fit()).over).toBe(0);
  });

  test('a panel can be dragged to the other side', async ({ page }) => {
    await open(page);
    const bar = page.locator('[data-panel="headmap"] .panel__bar');
    const b = (await bar.boundingBox())!;
    await page.mouse.move(b.x + 60, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + 40, b.y + 40, { steps: 5 });
    const zone = page.locator('[data-dock="left"].is-zone');
    await expect(zone).toBeVisible();
    const z = (await zone.boundingBox())!;
    await page.mouse.move(z.x + z.width / 2, z.y + 40, { steps: 10 });
    await page.mouse.up();
    await expect(page.locator('[data-dock="left"] [data-panel="headmap"]')).toBeVisible();
    await expect(page.locator('.dock.is-zone')).toHaveCount(0);
  });

  test('the toolbar can be hidden; there is no status bar', async ({ page }) => {
    await open(page);
    await expect(page.locator('.win__status')).toHaveCount(0);
    await viewItem(page, 'menuitemcheckbox', 'Toolbar');
    await expect(page.getByRole('toolbar', { name: 'Display settings' })).toHaveCount(0);
    // Everything stays reachable from the menus.
    await page.getByRole('menuitem', { name: 'Montage' }).click();
    await page.getByRole('menuitemradio', { name: /Transverse bipolar/ }).click();
    await page.reload();
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.getByRole('toolbar', { name: 'Display settings' })).toHaveCount(0);
  });
});
