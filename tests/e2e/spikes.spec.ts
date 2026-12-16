import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
}

// The spike detector runs on every recording; its findings show on the tracing, the jump bar and
// the Marks panel, and one button hides them all.
test.describe('Spike detector', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('station/');
    await page.evaluate(() => localStorage.removeItem('electrodex:station'));
  });

  test('lists detections, goes to them, and hides them', async ({ page }) => {
    // The abnormal recording: left temporal spikes and sharp waves.
    await open(page, 'station/?scenario=left-temporal-spikes&seed=1020');
    const panel = page.locator('[data-panel="events"]');
    await panel.getByLabel('Spike detector sensitivity').selectOption('high');
    const rows = page.getByTestId('spike-row');
    const n = await rows.count();
    expect(n).toBeGreaterThan(1);
    await expect(page.getByTestId('jump-spike')).toHaveCount(n);
    await expect(page.getByTestId('spike-count')).toHaveText(`${n} found`);
    await expect(rows.first()).toContainText(/Sharp wave|Spike/);
    await expect(rows.first()).toContainText(/µV · \d+ ms/);
    await expect(rows.first()).toContainText(/F7|T7/);

    // A row goes to the page holding it.
    await rows.last().click();
    await expect(page).not.toHaveURL(/t=0$/);

    // Fewer at a lower sensitivity.
    await panel.getByLabel('Spike detector sensitivity').selectOption('low');
    expect(await rows.count()).toBeLessThan(n);

    // Hide spikes: gone from the list and the jump bar, and remembered.
    await panel.getByLabel('Spike detector sensitivity').selectOption('high');
    const hide = page.getByTestId('hide-spikes');
    await expect(hide).toHaveAttribute('aria-pressed', 'false');
    await hide.click();
    await expect(hide).toHaveAttribute('aria-pressed', 'true');
    await expect(rows).toHaveCount(0);
    await expect(page.getByTestId('jump-spike')).toHaveCount(0);
    await expect(page.getByTestId('spike-count')).toHaveText(`${n} found, hidden`);
    await page.reload();
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.getByTestId('spike-row')).toHaveCount(0);
    // K shows them again.
    await page.keyboard.press('k');
    await expect(page.getByTestId('spike-row')).toHaveCount(n);
  });

  test('in a review EEG they wait for the report', async ({ page }) => {
    await open(page, 'station/?case=posts');
    await expect(page.getByTestId('hide-spikes')).toBeDisabled();
    await expect(page.getByTestId('spike-count')).toHaveText('after the report');
    await expect(page.getByTestId('spike-row')).toHaveCount(0);
    await expect(page.getByTestId('jump-spike')).toHaveCount(0);
  });
});
