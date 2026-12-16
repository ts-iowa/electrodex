import { expect, test } from '@playwright/test';

// The review EEG at the end of a tutorial: open it in the station, find a waveform with a named
// mark, fill in the report and submit it. Reveal stays locked until then.
test.describe('Review EEG', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('dex/vertex-wave/');
    await page.evaluate(() => {
      localStorage.removeItem('electrodex:dex-progress');
      localStorage.removeItem('electrodex:case-results');
      for (const k of Object.keys(localStorage)) if (k.startsWith('electrodex:marks:case-')) localStorage.removeItem(k);
    });
  });

  test('the tutorial ends with the review EEG, which grows with completed tutorials', async ({ page }) => {
    await page.goto('dex/vertex-wave/#review-eeg');
    const step = page.locator('.step.is-current');
    await expect(step).toHaveAttribute('data-part', 'review');
    await expect(step.locator('[data-find-pattern="vertex-wave"]')).toHaveClass(/is-open/);
    await expect(step.locator('[data-find-pattern="posterior-dominant-rhythm"]')).not.toHaveClass(/is-open/);
    const before = await step.locator('[data-question-lock].is-open').count();
    // Completing the PDR tutorial opens the background, impression and correlation questions.
    await page.evaluate(() => localStorage.setItem('electrodex:dex-progress', JSON.stringify({ 'posterior-dominant-rhythm': { step: 0, total: 6, seen: [], found: {}, answers: {}, completed: '2026-12-01T00:00:00Z' } })));
    await page.reload();
    await expect(step.locator('[data-find-pattern="posterior-dominant-rhythm"]')).toHaveClass(/is-open/);
    expect(await step.locator('[data-question-lock].is-open').count()).toBeGreaterThan(before);
    await expect(step.locator('[data-case-open]')).toHaveAttribute('href', /station\/\?case=vertex-wave$/);
  });

  test('mark, report, submit, then reveal', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('station/?case=vertex-wave');
    const station = page.locator('.station');
    await expect(station).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
    const panel = page.getByTestId('case-panel');
    await expect(panel).toContainText('Mark 3 vertex waves.');
    // Only this tutorial is done: the PDR questions are locked.
    await expect(panel.locator('[data-question="pdr_frequency"]')).toHaveCount(0);
    await expect(panel.locator('[data-section="background"]')).toContainText('Locked');

    // Reveal is held back.
    const reveal = page.locator('.station__toolbar button', { hasText: 'Reveal' });
    await expect(reveal).toHaveAttribute('aria-disabled', 'true');
    await reveal.click({ force: true });
    await expect(reveal).toHaveAttribute('aria-pressed', 'false');

    // Arm the task and mark the tracing: the mark gets the waveform's name.
    await panel.getByRole('button', { name: 'Mark', exact: true }).click();
    const plot = page.locator('.station__plot');
    const box = (await plot.boundingBox())!;
    await plot.click({ position: { x: box.width * 0.4, y: box.height * 0.4 } });
    await expect(page.getByTestId('mark-row').first()).toContainText('Vertex wave');
    await expect(panel.getByTestId('case-task').first()).toContainText('1 marked as “Vertex wave”');

    // Answer one question and watch the report being written.
    await panel.locator('[data-question="activation"] label', { hasText: 'Photic stimulation' }).click();
    await expect(panel.locator('.case__written')).toContainText('Activation procedures: photic stimulation.');

    await panel.getByTestId('case-submit').click();
    await expect(panel.locator('[data-case-score]')).toContainText('Score');
    await expect(panel.locator('[data-question="activation"]')).toHaveClass(/is-right/);
    await expect(panel.locator('.case__written', { hasText: 'Model report' })).toBeVisible();
    await expect(reveal).toHaveAttribute('aria-pressed', 'true');

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('electrodex:case-results') ?? '{}'));
    expect(saved['vertex-wave'].attempts).toBe(1);
    expect(saved['vertex-wave'].outOf).toBeGreaterThan(1);

    // Back on the tutorial, the result shows.
    await page.goto('dex/vertex-wave/#review-eeg');
    await expect(page.locator('[data-case-result]')).toContainText('Last report:');
    expect(errors).toEqual([]);
  });
});
