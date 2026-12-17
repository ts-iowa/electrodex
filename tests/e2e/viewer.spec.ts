import { expect, test } from '@playwright/test';
import { openMenu } from './menu';

test.describe('Reading Station smoke test', () => {
  test('draws a live tracing and responds to controls and shortcuts', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    const station = page.locator('.station');
    await expect(station).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });

    // The canvas has ink on it (not a blank page). It is drawn on the next animation frame.
    const inked = () => page.locator('[data-testid="eeg-canvas"]').evaluate((c: HTMLCanvasElement) => {
      const ctx = c.getContext('2d')!;
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      const bg = [data[0], data[1], data[2]];
      let differ = 0;
      for (let i = 0; i < data.length; i += 4 * 7) {
        if (Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) > 60) differ++;
      }
      return differ;
    });
    await expect.poll(inked).toBeGreaterThan(2000);

    // Double banana labels are drawn.
    await expect(page.getByRole('button', { name: /^Fp1-F7/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Cz-Pz/ })).toBeVisible();

    // Montage via the console, then via the M shortcut.
    await page.getByTestId('montage').selectOption('transverse-bipolar');
    await expect(page.getByRole('button', { name: /^Fp1-Fp2/ })).toBeVisible();
    await page.locator('body').press('m');
    await expect(page.getByTestId('montage')).toHaveValue('referential-ear');
    await expect(page.getByRole('button', { name: /^O1-A1/ })).toBeVisible();

    // Sensitivity and paging shortcuts.
    await expect(page.getByTestId('sensitivity')).toHaveValue('7');
    await page.locator('body').press('ArrowUp');
    await expect(page.getByTestId('sensitivity')).toHaveValue('5');
    await expect(page.getByTestId('page-position')).toContainText('1/');
    await page.locator('body').press('ArrowRight');
    await expect(page.getByTestId('page-position')).toContainText('2/');

    // Hovering the tracing moves the cursor readout (closed by default: open it).
    await openMenu(page, 'View', 'Panels');
    await page.getByRole('menuitemcheckbox', { name: 'Cursor readout' }).click();
    await expect(page.locator('[data-dock="left"] [data-panel]').last()).toHaveAttribute('data-panel', 'cursor');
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
    await expect(page.getByTestId('montage')).toHaveValue('longitudinal-paired');

    // Arrow keys inside an open menu move between menus, not between pages.
    await openMenu(page, 'Marks');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('menu', { name: 'View' })).toBeVisible();
    await expect(page.getByTestId('page-position')).toContainText('1/');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);

    // A checkbox item toggles its overlay.
    await openMenu(page, 'View');
    await page.getByRole('menuitemcheckbox', { name: /Reveal the answers/ }).click();
    await expect(page.getByRole('button', { name: 'Reveal' })).toHaveAttribute('aria-pressed', 'true');

    // A submenu from the keyboard: → opens it on the current value, ↓ and Enter choose,
    // and ← goes back to its item.
    await openMenu(page, 'View');
    const pageLength = page.getByRole('menu', { name: 'View' }).getByRole('menuitem', { name: /Page length/ });
    await expect(page.getByRole('menu', { name: 'View' }).getByRole('menuitem').first()).toBeFocused();
    await expect(pageLength).toBeFocused();
    await page.keyboard.press('ArrowRight');
    const sub = page.getByRole('menu', { name: 'Page length' });
    await expect(sub.getByRole('menuitemradio', { name: '15 s' })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(sub).toHaveCount(0);
    await expect(pageLength).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(sub.getByRole('menuitemradio', { name: '15 s' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(page.getByRole('radio', { name: '20s' })).toHaveAttribute('aria-checked', 'true');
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
        // Most of what is not trace or ruler is background.
        return { white: white / n > 0.35, black: black / n > 0.35 };
      });
    expect(await paper()).toEqual({ white: true, black: false });

    const tracing = page.getByRole('radiogroup', { name: 'Tracing' });
    await tracing.getByRole('radio', { name: 'Green on black' }).click();
    await expect(html).toHaveAttribute('data-trace', 'phosphor');
    await expect.poll(paper).toEqual({ white: false, black: true });

    // The View menu shows the same choice and survives a reload.
    await openMenu(page, 'View', 'Tracing colours');
    await expect(page.getByRole('menuitemradio', { name: 'Green on black' })).toHaveAttribute('aria-checked', 'true');
    await page.reload();
    await expect(html).toHaveAttribute('data-trace', 'phosphor');
  });
  test('opens at 15 s per page by default', async ({ page }) => {
    await page.goto('station/?scenario=awake-reactivity&seed=7&t=30');
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.getByRole('radiogroup', { name: 'Display time' }).getByRole('radio', { name: '15s' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('page-position')).toContainText('3/8 · 0:30–0:45');
  });

  test("labels the technologist's notes on the jump bar", async ({ page }) => {
    await page.goto('station/?scenario=hyperventilation&seed=6101&montage=longitudinal-bipolar&t=0');
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.getByTestId('jump-note')).toHaveCount(5); // HV start, 1 min, 2 min, end, post-HV 1 min
    await expect(page.locator('.jump__note-label').first()).toHaveText('HV start');
    // Hovering a note's tick names it in the readout.
    const track = page.getByTestId('jump-bar');
    const b = (await track.boundingBox())!;
    await track.hover({ position: { x: (30 / 300) * b.width, y: b.height / 2 } });
    await expect(page.getByTestId('jump-readout')).toContainText('HV start');
  });

  test('shows the page date and time and a colour FFT spectrogram that moves the page', async ({ page }) => {
    await page.goto('station/?scenario=sleep-n2-n3&seed=1&montage=longitudinal-bipolar&t=0');
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    // Large clock stamp at the top: recording starts at 23:46:30 on the viewing day.
    const stamp = page.getByTestId('page-clock');
    await expect(stamp).toContainText('23:46:30');
    await expect(stamp).toHaveAttribute('datetime', /T23:46:30$/);
    expect(await stamp.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);

    // A vertical power gauge in the label column gives the dB range; the image spans exactly the
    // tracing's width, under it.
    const gauge = page.getByTestId('spectro-gauge');
    await expect(gauge).toHaveAttribute('aria-label', /Power scale: -?\d+ dB .* to -?\d+ dB/);
    const g = (await gauge.boundingBox())!;
    expect(g.height).toBeGreaterThan(g.width);
    const [sp, cv] = [(await page.getByTestId('spectrogram').boundingBox())!, (await page.getByTestId('eeg-canvas').boundingBox())!];
    expect(Math.round(sp.x)).toBe(Math.round(cv.x));
    expect(Math.round(sp.x + sp.width)).toBe(Math.round(cv.x + cv.width));
    expect(g.x + g.width).toBeLessThanOrEqual(cv.x);

    // Hovering gives time, frequency and power.
    const sb = (await page.getByTestId('spectrogram').boundingBox())!;
    await page.mouse.move(sb.x + sb.width * 0.3, sb.y + 12);
    await expect(page.getByTestId('spectro-readout')).toContainText(/Global · \d\d:\d\d:\d\d · [\d.]+ Hz · -?\d+ dB/);

    // The spectrogram is drawn in many colours (not blank).
    const spectro = page.getByTestId('spectrogram');
    const colours = () =>
      spectro.evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, Math.floor(c.height * 0.8)).data;
        const seen = new Set<number>();
        for (let i = 0; i < d.length; i += 4 * 7) seen.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4));
        return seen.size;
      });
    await expect.poll(colours).toBeGreaterThan(40);

    // Clicking near the end moves to the last page (N3), and the stamp follows.
    const box = (await spectro.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.95, box.y + 10);
    await expect(page.getByTestId('page-position')).toContainText('12/12');
    await expect(stamp).toContainText('23:49:15');
  });
});
