import { expect, test } from '@playwright/test';
import { openMenu } from './menu';

const STATION = 'station/?scenario=sleep-n2-n3&seed=1&montage=longitudinal-bipolar&t=60';

async function open(page: import('@playwright/test').Page) {
  await page.goto(STATION);
  await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
}

const panel = (page: import('@playwright/test').Page, name: string) => page.getByRole('region', { name });

/** View → Layout: the Panels submenu (panels, toolbar, spectrogram rows) or the Layouts one. */
async function viewItem(page: import('@playwright/test').Page, role: 'menuitemradio' | 'menuitemcheckbox' | 'menuitem', name: string) {
  await openMenu(page, 'View', role === 'menuitemcheckbox' ? 'Panels' : 'Layouts');
  await page.getByRole(role, { name, exact: true }).click();
}

test.describe('Reading Station layout', () => {
  test('defaults: head map over the marks on the left, nothing on the right, global FFT below', async ({ page }) => {
    await open(page);
    const left = page.locator('[data-dock="left"] [data-panel]');
    await expect(left).toHaveCount(2);
    await expect(left.first()).toHaveAttribute('data-panel', 'headmap');
    await expect(left.last()).toHaveAttribute('data-panel', 'events');
    await expect(page.locator('[data-dock="right"]')).toHaveCount(0);
    await expect(page.locator('[data-dock="bottom"] [data-panel="spectrogram"]')).toBeVisible();
    await expect(page.locator('.spectro__axis')).toContainText('Global');
    await openMenu(page, 'View', 'Layouts');
    await expect(page.getByRole('menuitemradio', { name: 'Review (default)' })).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await openMenu(page, 'View', 'Panels');
    await expect(page.getByRole('menuitemradio', { name: 'Global (both sides averaged)' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('menuitemcheckbox', { name: 'Cursor readout' })).toHaveAttribute('aria-checked', 'false');
  });

  test('panels close, reopen and move from the keyboard, and the layout is remembered', async ({ page }) => {
    await open(page);
    // Close the head map with its title-bar button, using the keyboard.
    await page.getByRole('button', { name: 'Close Head map' }).focus();
    await page.keyboard.press('Enter');
    await expect(panel(page, 'Head map')).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'View' })).toBeFocused();
    // The left rail still holds the marks.
    await expect(panel(page, 'Marks')).toBeVisible();

    // Reopen it from View > Layout > Panels: back on the left, after the marks.
    await viewItem(page, 'menuitemcheckbox', 'Head map');
    await expect(page.locator('[data-dock="left"] [data-panel]').last()).toHaveAttribute('data-panel', 'headmap');

    // Move it up, then to the right side and back; focus stays on the button used.
    await page.getByRole('button', { name: 'Move Head map up' }).click();
    await expect(page.locator('[data-dock="left"] [data-panel]').first()).toHaveAttribute('data-panel', 'headmap');
    const toRight = page.getByRole('button', { name: 'Move Head map to the right side' });
    await toRight.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-dock="right"] [data-panel="headmap"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Move Head map to the left side' })).toBeFocused();

    // FFT to the top and split into hemispheres.
    await page.getByRole('button', { name: 'Move FFT spectrogram to the top' }).click();
    await expect(page.locator('[data-dock="top"] [data-panel="spectrogram"]')).toBeVisible();
    await page.getByRole('button', { name: 'Hemispheric' }).click();
    await expect(page.locator('.spectro__axis')).toContainText('Left');
    await expect(page.locator('.spectro__axis')).toContainText('Right');

    // Remembered after a reload; not a preset any more.
    await page.reload();
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.locator('[data-dock="right"] [data-panel="headmap"]')).toBeVisible();
    await expect(page.locator('[data-dock="top"] [data-panel="spectrogram"]')).toBeVisible();
    await expect(page.locator('.spectro__axis')).toContainText('Left');

    // Save it as My layout, switch to Tracing only, then back to My layout, then reset.
    await viewItem(page, 'menuitem', 'Save this layout as My layout');
    await viewItem(page, 'menuitemradio', 'Tracing only');
    await expect(page.locator('[data-panel]')).toHaveCount(0);
    const canvas = page.getByTestId('eeg-canvas');
    const wide = (await canvas.boundingBox())!.width;
    await viewItem(page, 'menuitemradio', 'My layout');
    await expect(page.locator('[data-dock="right"] [data-panel="headmap"]')).toBeVisible();
    await expect.poll(async () => (await canvas.boundingBox())!.width).toBeLessThan(wide - 200);
    await viewItem(page, 'menuitemradio', 'Review (default)');
    await expect(page.locator('[data-dock="left"] [data-panel]')).toHaveCount(2);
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
    await page.mouse.move(b.x + 80, b.y + 40, { steps: 5 });
    const zone = page.locator('[data-dock="right"].is-zone');
    await expect(zone).toBeVisible();
    const z = (await zone.boundingBox())!;
    await page.mouse.move(z.x + z.width / 2, z.y + 40, { steps: 10 });
    await page.mouse.up();
    await expect(page.locator('[data-dock="right"] [data-panel="headmap"]')).toBeVisible();
    await expect(page.locator('.dock.is-zone')).toHaveCount(0);
  });

  test('the toolbar can be hidden; there is no status bar', async ({ page }) => {
    await open(page);
    await expect(page.locator('.win__status')).toHaveCount(0);
    await viewItem(page, 'menuitemcheckbox', 'Toolbar');
    await expect(page.getByRole('toolbar', { name: 'Display settings' })).toHaveCount(0);
    // Everything stays reachable from the menus.
    await openMenu(page, 'Montage');
    await page.getByRole('menuitemradio', { name: /Transverse bipolar/ }).click();
    await page.reload();
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.getByRole('toolbar', { name: 'Display settings' })).toHaveCount(0);
  });

  test('panels dock above or below the tracing, rails resize, and Reset interface puts it all back', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await open(page);
    const track = page.getByTestId('jump-bar');
    const canvas = page.getByTestId('eeg-canvas');
    const edges = async () => {
      const [a, b] = [await track.boundingBox(), await canvas.boundingBox()];
      return [Math.round(a!.x), Math.round(a!.x + a!.width), Math.round(b!.x), Math.round(b!.x + b!.width)];
    };
    // The jump bar spans exactly the tracing.
    let e = await edges();
    expect([e[0], e[1]]).toEqual([e[2], e[3]]);

    // The head map moves below the tracing from its ⋮ menu.
    await page.getByRole('button', { name: 'Move Head map to…' }).click();
    await page.getByRole('menuitem', { name: 'Below the tracing' }).click();
    await expect(page.locator('[data-dock="bottom"] [data-panel="headmap"]')).toHaveCount(1);
    await expect(page.locator('[data-dock="left"] [data-panel]')).toHaveCount(1);

    // The left rail widens by keyboard on its edge, and the jump bar still matches the tracing.
    const edge = page.getByRole('separator', { name: 'Width of the left side panels' });
    await edge.focus();
    await edge.press('ArrowRight');
    await edge.press('ArrowRight');
    await expect(edge).toHaveAttribute('aria-valuenow', '294');
    await expect.poll(async () => ((e = await edges()), e[0] === e[2] && e[1] === e[3])).toBe(true);

    // The spectrogram below sits in the tracing's column, its image exactly under the tracing.
    const sp = (await page.getByTestId('spectrogram').boundingBox())!;
    const cv = (await canvas.boundingBox())!;
    expect([Math.round(sp.x), Math.round(sp.x + sp.width)]).toEqual([Math.round(cv.x), Math.round(cv.x + cv.width)]);

    // Reset interface: default docks and widths, default montage.
    await page.getByTestId('montage').selectOption('transverse-bipolar');
    await page.getByTestId('reset-interface').click();
    await expect(page.locator('[data-dock="left"] [data-panel]')).toHaveCount(2);
    await expect(page.locator('[data-dock="bottom"] [data-panel="headmap"]')).toHaveCount(0);
    await expect(edge).toHaveAttribute('aria-valuenow', '262');
    await expect(page.getByTestId('montage')).toHaveValue('longitudinal-bipolar');
  });
});
