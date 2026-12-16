import { expect, test, type Page } from '@playwright/test';

// The tutorials are unreviewed drafts. They are built into every build (the public Dex lists them
// only in physician review mode), so these tests run against any build.
async function openTutorial(page: Page, id: string) {
  await page.goto(`dex/${id}/`);
  await page.evaluate(() => localStorage.removeItem('electrodex:dex-progress'));
  await page.reload();
}

/** Click a point in the current step's exercise tracing: t seconds in, on row `row`. */
async function clickTracing(page: Page, t: number, row: number) {
  const fig = page.locator('.step.is-current figure.tf--exercise');
  const plot = fig.locator('.tf__plot');
  const seconds = Number(await fig.getAttribute('data-seconds'));
  const rowH = Number(await fig.getAttribute('data-row-h'));
  const box = (await plot.boundingBox())!;
  await plot.click({ position: { x: (t / seconds) * box.width, y: row * rowH + rowH / 2 } });
}

test.describe('Dex tutorials', () => {
  test('step through, find the pattern, answer the quiz and complete the tutorial', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openTutorial(page, 'mu-rhythm');

    // Six steps, one at a time: the whole description is step 1, all examples step 2, the review EEG last.
    const current = page.locator('.step.is-current');
    await expect(current).toHaveCount(1);
    await expect(page.locator('.tut__step-link')).toHaveCount(6);
    await expect(current.locator('.step__title')).toHaveText('Mu rhythm');
    await expect(current.locator('.step__sub h3', { hasText: 'Clinical significance' })).toBeVisible();
    await page.locator('[data-next]').click();
    await expect(page).toHaveURL(/#step-2$/);
    await expect(current.locator('.step__title')).toHaveText('See it on the tracing');
    expect(await current.locator('figure.tf').count()).toBeGreaterThan(1);

    // The outline's section links open the step and jump to the section.
    await page.locator('.tut__sub-link', { hasText: 'Clinical significance' }).click();
    await expect(page).toHaveURL(/#read-clinical-significance$/);
    await expect(current).toHaveAttribute('data-step-key', 'overview');

    // Citations link to the reference list.
    await expect(page.locator('sup.cite a').first()).toHaveAttribute('href', /^#ref-\d+$/);

    // Tell apart: the pattern beside a look-alike, with a table of the differences.
    await page.locator('.tut__part[data-part="compare"] .tut__step-link').click();
    await expect(current.locator('figure.tf')).toHaveCount(2);
    await expect(current.locator('.cmp__table tbody tr').first()).toBeVisible();

    // Find it: a miss, then a hit.
    await page.locator('.tut__part[data-part="find"] .tut__step-link').click();
    const fig = page.locator('.step.is-current figure.tf--exercise');
    const targets: Array<{ t0: number; t1: number; rows: number[] }> = JSON.parse((await fig.getAttribute('data-targets'))!);
    expect(targets.length).toBeGreaterThan(0);
    const labels = (await fig.getAttribute('data-labels'))!.split('|');
    const wrongRow = labels.findIndex((_, i) => !targets[0].rows.includes(i));
    await clickTracing(page, targets[0].t0 > 2 ? 0.5 : 9.5, wrongRow);
    await expect(page.locator('.step.is-current .tf__hit:not(.is-hit)').first()).toBeVisible();
    await clickTracing(page, (targets[0].t0 + targets[0].t1) / 2, targets[0].rows[0]);
    await expect(fig).toHaveClass(/is-revealed/);

    // Check: answer every question, then mark complete.
    await page.locator('.tut__part[data-part="check"] .tut__step-link').click();
    const questions = page.locator('.step.is-current .quiz__q');
    const n = await questions.count();
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(5);
    const complete = page.locator('[data-complete]');
    await expect(complete).toBeDisabled();
    for (let k = 0; k < n; k++) await questions.nth(k).locator('.quiz__choice[data-correct]').click();
    await expect(page.locator('[data-tally]')).toContainText(`${n} of ${n}`);
    await complete.click();
    await expect(page.locator('[data-done]')).toBeVisible();

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('electrodex:dex-progress') ?? '{}'));
    expect(saved['mu-rhythm'].completed).toBeTruthy();
    expect(saved['mu-rhythm'].score).toBe(n);

    // The Dex shows the completed tutorial.
    await page.goto('dex/');
    await expect(page.locator('[data-dex-id="mu-rhythm"]')).toHaveClass(/is-completed/);
    expect(errors).toEqual([]);
  });
});
