import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Physician review mode. Draft tutorials are built everywhere; the public Dex lists them only in
// review mode (with PUBLIC_SHOW_DRAFTS=true, or on the dev server, they are listed for everyone).
test.describe('Dex physician review', () => {
  test('the public Dex hides drafts from learners until review mode is on', async ({ page }) => {
    await page.goto('dex/');
    await page.evaluate(() => localStorage.removeItem('electrodex:review-mode'));
    await page.reload();
    const reviewCards = page.locator('.dex-card[data-only="review"]');
    test.skip((await reviewCards.count()) === 0, 'This build lists drafts for everyone (PUBLIC_SHOW_DRAFTS=true).');

    // Learners: the switch is there, drafts show as tutorials in preparation, with no link.
    const toggle = page.getByRole('button', { name: 'Physician review mode' });
    await expect(toggle).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Review' })).toBeHidden();
    await expect(reviewCards.first()).toBeHidden();
    const learnerCard = page.locator('.dex-card[data-only="learner"]').first();
    await expect(learnerCard).toBeVisible();
    await expect(learnerCard).toContainText('Tutorial in preparation');
    await expect(page.locator('a.dex-card[href$="/dex/mu-rhythm/"]')).toBeHidden();

    // Review mode: the drafts are listed and linked, and the Review tab opens.
    await toggle.click();
    await expect(page.getByRole('tab', { name: 'Review' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: 'Tutorials' }).click();
    await expect(page.locator('a.dex-card[href$="/dex/mu-rhythm/"]')).toBeVisible();
    await expect(learnerCard).toBeHidden();
    await page.locator('a.dex-card[href$="/dex/mu-rhythm/"]').click();
    await expect(page.locator('[data-review-panel]')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });

  test('notes, sign-off and activity are saved and exported', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('dex/lambda-waves/');
    await page.evaluate(() => {
      localStorage.removeItem('electrodex:review');
      localStorage.removeItem('electrodex:review-mode');
      localStorage.removeItem('electrodex:dex-progress');
    });
    await page.reload();

    // Off by default: no panel, no note buttons.
    const panel = page.locator('[data-review-panel]');
    await expect(panel).toBeHidden();
    await expect(page.locator('.rv-chip')).toHaveCount(0);

    // Turn it on.
    await page.getByRole('button', { name: 'Physician review mode' }).click();
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('This step: Lambda waves');
    await panel.getByLabel('Name').fill('Dr Test Reviewer');
    await panel.getByLabel('Credentials').fill('MD');

    // A note on the learning objectives, from its button on the page.
    await page.locator('[data-review-target="overview:objectives"] > .rv-chip').click();
    const note = panel.locator('.rv-note').first();
    await note.getByRole('radio', { name: 'Change', exact: true }).check();
    await note.getByLabel('Comment').fill('Objective 2 should mention the eyes-closed test.');
    await note.getByLabel('Suggested wording (optional)').fill('Show that lambda waves disappear with the eyes closed.');
    await expect(note.locator('.rv-note__saved')).toContainText('Saved');

    // Go to the comparison; the panel follows the step. Note on tracing B.
    await page.locator('.tut__part').filter({ hasText: 'Tell apart' }).locator('.tut__step-link').first().click();
    await expect(panel).toContainText('This step: Lambda waves or POSTS?');
    const rowB = panel.locator('.rv-target-row').filter({ hasText: 'Tracing B' });
    await rowB.getByRole('button', { name: '+ Note' }).click();
    await rowB.locator('.rv-note').getByRole('radio', { name: 'Incorrect', exact: true }).check();
    await rowB.locator('.rv-note').getByLabel('Comment').fill('The POSTS mark starts too early.');

    // Answers are shown in review mode; answering still works and is logged.
    await page.locator('.tut__step-link').filter({ hasText: 'Quiz' }).click();
    await expect(page.locator('.step.is-current [data-q-explain]').first()).toBeVisible();
    await page.locator('.step.is-current .quiz__q').first().locator('.quiz__choice').first().click();

    // Sign-off.
    await panel.getByLabel('Needs revision').check();
    await panel.getByLabel('Overall comment').fill('Two fixes, then ready.');
    await page.waitForTimeout(400); // let the autosave run
    await page.screenshot({ path: test.info().outputPath('review-panel.png'), fullPage: false });

    // The Dex Review tab lists the notes and exports them.
    await page.goto('dex/#review');
    const tab = page.getByRole('tab', { name: 'Review' });
    await expect(tab).toBeVisible();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    const review = page.locator('[data-review-index]');
    await expect(review).toContainText('2 notes on 1 tutorial');
    await expect(review).toContainText('The POSTS mark starts too early.');
    await page.screenshot({ path: test.info().outputPath('review-tab.png'), fullPage: true });

    const [download] = await Promise.all([page.waitForEvent('download'), review.getByRole('button', { name: 'Export review (.json)' }).click()]);
    expect(download.suggestedFilename()).toMatch(/^electrodex-review-dr-test-reviewer-\d{4}-\d{2}-\d{2}\.json$/);
    const x = JSON.parse(readFileSync((await download.path())!, 'utf8'));
    expect(x.format).toBe('electrodex-review');
    expect(x.reviewer).toEqual({ name: 'Dr Test Reviewer', credentials: 'MD' });
    expect(x.tutorials).toHaveLength(1);
    const t = x.tutorials[0];
    expect(t.id).toBe('lambda-waves');
    expect(t.file).toBe('src/content/atlas/lambda-waves.md');
    expect(t.signoff.verdict).toBe('revise');
    expect(t.notes).toHaveLength(2);
    expect(t.notes[0]).toMatchObject({ step: 'overview', target: 'overview:objectives', verdict: 'change', suggestion: 'Show that lambda waves disappear with the eyes closed.' });
    expect(t.notes[0].context).toContain('You should be able to\nRecognise');
    expect(t.notes[1]).toMatchObject({ step: 'compare', target: 'compare-1:figure-b', stepTitle: 'Tell apart · Lambda waves or POSTS?', verdict: 'wrong', kind: 'figure' });
    expect(t.notes[1].link).toMatch(/#compare-1$/);
    expect(t.notes[1].figure).toContain('station/?scenario=sleep-n2-n3');
    const types = x.events.map((e: { type: string }) => e.type);
    expect(types).toContain('step');
    expect(types).toContain('quiz-answer');

    const [md] = await Promise.all([page.waitForEvent('download'), review.getByRole('button', { name: 'Readable copy (.md)' }).click()]);
    const text = readFileSync((await md.path())!, 'utf8');
    expect(text).toContain('# Electrodex review: Dr Test Reviewer, MD');
    expect(text).toContain('**Sign-off:** Needs revision. Two fixes, then ready.');

    // Turning review mode off hides the tab again.
    await page.getByRole('button', { name: 'Physician review mode' }).click();
    await expect(tab).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('a review file can be imported into another browser', async ({ page }) => {
    await page.goto('dex/?review=1#review');
    await page.evaluate(() => localStorage.removeItem('electrodex:review'));
    await page.reload();
    const file = {
      format: 'electrodex-review',
      version: 1,
      reviewer: { name: 'Dr Elsewhere', credentials: '' },
      tutorials: [
        {
          id: 'mu-rhythm',
          signoff: { verdict: 'publish', comment: '', updated: '2026-12-01T00:00:00.000Z' },
          notes: [{ id: 'nimport1', tutorial: 'mu-rhythm', step: 'quiz', stepTitle: 'Quiz', target: 'quiz:q1', targetLabel: 'Question 1', kind: 'question', verdict: 'ok', quote: '', comment: 'Fine.', suggestion: '', context: '', created: '2026-12-01T00:00:00.000Z', updated: '2026-12-01T00:00:00.000Z' }],
        },
      ],
      events: [],
    };
    await page.locator('[data-review-index] input[type="file"]').setInputFiles({ name: 'review.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await expect(page.locator('[data-review-index]')).toContainText('Imported review.json: 1 new note, 0 updated.');
    await expect(page.locator('[data-review-index]')).toContainText('Fine.');
  });
});
