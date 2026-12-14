import { expect, test } from '@playwright/test';

test.describe('Reading Station smoke test', () => {
  test('draws a live tracing and responds to controls and shortcuts', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    const station = page.locator('.station');
    await expect(station).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });

    // The canvas has ink on it (not a blank page).
    const inked = await page.locator('[data-testid="eeg-canvas"]').evaluate((c: HTMLCanvasElement) => {
      const ctx = c.getContext('2d')!;
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      const bg = [data[0], data[1], data[2]];
      let differ = 0;
      for (let i = 0; i < data.length; i += 4 * 7) {
        if (Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) > 60) differ++;
      }
      return differ;
    });
    expect(inked).toBeGreaterThan(2000);

    // Double banana labels are drawn.
    await expect(page.getByRole('button', { name: /^Fp1-F7/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Cz-Pz/ })).toBeVisible();

    // Montage via the console, then via the M shortcut.
    await page.getByRole('radio', { name: /Transverse bipolar/ }).click();
    await expect(page.getByRole('button', { name: /^Fp1-Fp2/ })).toBeVisible();
    await page.locator('body').press('m');
    await expect(page.getByRole('radio', { name: /ipsilateral ear/ })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('button', { name: /^O1-A1/ })).toBeVisible();

    // Sensitivity and paging shortcuts.
    await expect(page.getByTestId('sensitivity')).toContainText('7');
    await page.locator('body').press('ArrowUp');
    await expect(page.getByTestId('sensitivity')).toContainText('5');
    await expect(page.getByTestId('page-position')).toContainText('1/');
    await page.locator('body').press('ArrowRight');
    await expect(page.getByTestId('page-position')).toContainText('2/');

    // Hovering the tracing moves the cursor readout.
    const box = (await page.getByTestId('eeg-canvas').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
    await expect(page.getByTestId('cursor-time')).toContainText('s');

    // Shortcut help opens and closes.
    await page.locator('body').press('?');
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('home page and Dex render with the brand', async ({ page }) => {
    await page.goto('');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Electrodex');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'The Dex' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'The Dex' })).toBeVisible();
    await expect(page.getByText('#014')).toBeVisible();
  });
  test('menu bar works from the keyboard and keeps its keys away from the tracing', async ({ page }) => {
    await page.goto('station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });

    // Montage menu: open with ArrowDown, move to the second item, choose it with Enter.
    await page.getByRole('menuitem', { name: 'Montage' }).focus();
    await page.keyboard.press('ArrowDown');
    const montageMenu = page.getByRole('menu', { name: 'Montage' });
    await expect(montageMenu).toBeVisible();
    // The menu moves focus to its first item after it renders; wait for that before moving on.
    await expect(montageMenu.getByRole('menuitemradio').first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(montageMenu.getByRole('menuitemradio').nth(1)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(page.getByRole('radio', { name: /Transverse bipolar/ })).toHaveAttribute('aria-checked', 'true');

    // Arrow keys inside an open menu move between menus, not between pages.
    await page.getByRole('menuitem', { name: 'View' }).click();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('menu', { name: 'Montage' })).toBeVisible();
    await expect(page.getByTestId('page-position')).toContainText('1/');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);

    // A checkbox item toggles its overlay.
    await page.getByRole('menuitem', { name: 'View' }).click();
    await page.getByRole('menuitemcheckbox', { name: /Reveal ground truth/ }).click();
    await expect(page.getByRole('button', { name: 'Reveal' })).toHaveAttribute('aria-pressed', 'true');
  });
  test('tracing is black on white by default and can switch to green on black', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    const html = page.locator('html');
    // The chrome follows the OS (dark here); the tracing stays black on white.
    await expect(html).toHaveAttribute('data-theme', 'night');
    await expect(html).toHaveAttribute('data-trace', 'paper');
    // Share of sampled canvas pixels that are pure white / pure black (the paper behind the traces).
    const paper = () =>
      page.getByTestId('eeg-canvas').evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
        let white = 0, black = 0, n = 0;
        for (let i = 0; i < d.length; i += 4 * 13) {
          n++;
          if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255) white++;
          if (d[i] === 0 && d[i + 1] === 0 && d[i + 2] === 0) black++;
        }
        return { white: white / n > 0.5, black: black / n > 0.5 };
      });
    expect(await paper()).toEqual({ white: true, black: false });

    const tracing = page.getByRole('radiogroup', { name: 'Tracing' });
    await tracing.getByRole('radio', { name: 'Green on black' }).click();
    await expect(html).toHaveAttribute('data-trace', 'phosphor');
    await expect.poll(paper).toEqual({ white: false, black: true });

    // The View menu shows the same choice and survives a reload.
    await page.getByRole('menuitem', { name: 'View' }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Green on black' })).toHaveAttribute('aria-checked', 'true');
    await page.reload();
    await expect(html).toHaveAttribute('data-trace', 'phosphor');
  });
});
