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
    await panel.getByTestId('case-to-report').click();
    await expect(panel.locator('[data-sec="background"]')).toContainText('locked');
    await expect(panel.locator('[data-sec="background"]')).toBeDisabled();
    await panel.getByRole('tab', { name: /1 Find/ }).click();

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

    // Step 2: the report, one section at a time. Answer one question and watch the report being written.
    await expect(panel.getByRole('tab', { name: /3 Results/ })).toBeDisabled();
    await panel.getByTestId('case-to-report').click();
    await panel.locator('[data-sec="technical"]').click();
    await panel.locator('[data-question="activation"] label', { hasText: 'Photic stimulation' }).click();
    await expect(panel.locator('[data-sec="technical"]')).toContainText('1/2');
    await expect(panel.locator('.case__written')).toContainText('Activation procedures: photic stimulation.');

    // Submitting opens step 3, the results, with what to do next.
    await panel.getByTestId('case-submit').click();
    await expect(panel.getByRole('tab', { name: /3 Results/ })).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('[data-case-score]')).toContainText('Score');
    await expect(panel.locator('.case__next')).toContainText('Go over the answers');
    await panel.getByRole('button', { name: /Go over the answers/ }).click();
    // Only mistakes at first: the right answer is hidden until the filter is off.
    await expect(panel.locator('[data-question="activation"]')).toHaveCount(0);
    await panel.getByLabel('Only what was wrong or missed').uncheck();
    await expect(panel.locator('[data-question="activation"]')).toHaveClass(/is-right/);
    await panel.locator('[data-view="reports"]').click();
    await expect(panel.locator('.case__compare')).toContainText('History');
    await panel.locator('[data-view="tour"]').click();
    await expect(panel.getByTestId('case-tour')).toBeVisible();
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
