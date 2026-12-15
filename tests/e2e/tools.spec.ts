import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
}

async function rowY(page: Page, label: string) {
  const box = (await page.locator('.chlabel', { hasText: new RegExp(`^${label}$`) }).boundingBox())!;
  return box.y + box.height / 2;
}

test.describe('Reading Station tools', () => {
  test('a measure box reads µV peak-to-peak and the dominant frequency of the PDR', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    const measureBtn = page.getByRole('button', { name: 'Measure' });
    await measureBtn.click();
    await expect(measureBtn).toHaveAttribute('aria-pressed', 'true');
    const c = (await page.getByTestId('eeg-canvas').boundingBox())!;
    const y = await rowY(page, 'P4-O2');
    // 8–10.5 s: eyes closed, a well-developed alpha rhythm.
    await page.mouse.move(c.x + (c.width * 8) / 15, y - 8);
    await page.mouse.down();
    await page.mouse.move(c.x + (c.width * 10.5) / 15, y + 8, { steps: 6 });
    await page.mouse.up();
    const readout = page.getByTestId('measure');
    await expect(readout).toContainText('2.50 s');
    const cells = await readout.locator('tbody tr').first().locator('th, td').allInnerTexts();
    expect(cells[0]).toBe('P4-O2');
    expect(Number(cells[1])).toBeGreaterThan(20);
    expect(Number(cells[2])).toBeGreaterThan(8);
    expect(Number(cells[2])).toBeLessThan(11);
    // Escape clears it; Measure off returns to normal clicking.
    await page.keyboard.press('Escape');
    await expect(readout).toHaveCount(0);
    await page.keyboard.press('b');
    await expect(measureBtn).toHaveAttribute('aria-pressed', 'false');
  });

  test('Shift+drag measures every channel the box covers', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    const c = (await page.getByTestId('eeg-canvas').boundingBox())!;
    const top = await rowY(page, 'Fp2-F8');
    const bot = await rowY(page, 'P8-O2');
    await page.keyboard.down('Shift');
    await page.mouse.move(c.x + c.width * 0.5, top - 6);
    await page.mouse.down();
    await page.mouse.move(c.x + c.width * 0.6, bot + 6, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    await expect(page.getByTestId('measure').locator('tbody tr')).toHaveCount(4);
  });

  test('0.2 s grid lines are off by default and can be turned on', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    await page.getByRole('menuitem', { name: 'View' }).click();
    const item = page.getByRole('menuitemcheckbox', { name: '0.2 s time lines' });
    await expect(item).toHaveAttribute('aria-checked', 'false');
    // Darkest pixel at 0.4 s (between 1 s lines), in the small gap under the last channel, just
    // above the event strip (notes and marks, 22 CSS px) along the bottom.
    const shade = () =>
      page.getByTestId('eeg-canvas').evaluate((cv: HTMLCanvasElement) => {
        const ctx = cv.getContext('2d')!;
        const x = Math.round(cv.width * (0.4 / 15));
        const y = cv.height - Math.round((22 + 3) * (cv.height / cv.clientHeight));
        const d = ctx.getImageData(x - 1, y, 3, 1).data;
        let min = 255;
        for (let i = 0; i < d.length; i += 4) min = Math.min(min, d[i]);
        return min;
      });
    const before = await shade();
    await item.click();
    await expect.poll(shade).toBeLessThan(before);
  });

  test('5 mm amplitude lines are off by default and can be turned on', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    await page.getByRole('menuitem', { name: 'View' }).click();
    const item = page.getByRole('menuitemcheckbox', { name: '5 mm amplitude lines' });
    await expect(item).toHaveAttribute('aria-checked', 'false');
    // Rows of faint grey (the grid colour on white) across the whole width at the left edge.
    const gridRows = () =>
      page.getByTestId('eeg-canvas').evaluate((cv: HTMLCanvasElement) => {
        const ctx = cv.getContext('2d')!;
        const w = Math.round(cv.width * 0.05);
        const d = ctx.getImageData(2, 0, w, cv.height).data;
        let rows = 0;
        for (let y = Math.round(cv.height * 0.12); y < cv.height; y++) {
          let grey = 0;
          for (let x = 0; x < w; x++) {
            const r = d[(y * w + x) * 4];
            if (r > 220 && r < 250) grey++;
          }
          if (grey > w * 0.6) rows++;
        }
        return rows;
      });
    expect(await gridRows()).toBe(0);
    await item.click();
    await expect.poll(gridRows).toBeGreaterThan(5);
  });

  test('page, recording and seed controls sit in the menu-bar row', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    const row = page.locator('.win__menu');
    await expect(row.getByTestId('page-position')).toContainText('1/');
    await row.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByTestId('page-position')).toContainText('2/');
    await expect(row.getByRole('combobox', { name: 'Recording' })).toBeVisible();
    await expect(row.getByRole('spinbutton', { name: 'Seed' })).toHaveValue('1020');
    await expect(page.locator('.station__strip')).toHaveCount(0);
  });

  test('the sleep stage is shown only with Reveal', async ({ page }) => {
    await open(page, 'station/?scenario=sleep-n2-n3&seed=1&montage=longitudinal-bipolar&t=45');
    const canvas = page.getByTestId('eeg-canvas');
    await expect(canvas).not.toHaveAttribute('aria-label', /Stage/);
    await page.locator('.station__plot').hover();
    await expect(page.getByTestId('cursor-stage')).toHaveCount(0);
    await page.keyboard.press('r');
    await expect(canvas).toHaveAttribute('aria-label', /Stage: Sleep, N2/);
    await page.locator('.station__plot').hover({ position: { x: 20, y: 200 } });
    await expect(page.getByTestId('cursor-stage')).toHaveText('Drowsy (N1)');
  });

  test('View menu uses technical terms for gain', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    await page.getByRole('menuitem', { name: 'View' }).click();
    await page.getByRole('menuitem', { name: 'Increase gain (lower µV/mm)' }).click();
    await expect(page.getByTestId('sensitivity')).toHaveValue('5');
  });

  test('sensitivity is a dropdown; the labelled timebase picks display time or paper speed', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=30');
    await page.getByTestId('sensitivity').selectOption('10');
    await expect(page.getByTestId('eeg-canvas')).toHaveAttribute('aria-label', /Sensitivity 10 µV\/mm/);
    const timebase = page.getByRole('group', { name: 'Timebase' });
    await expect(timebase).toBeVisible();
    await expect(page.getByTestId('timebase-mode')).toHaveValue('time');
    const time = page.getByRole('radiogroup', { name: 'Display time' });
    await time.getByRole('radio', { name: '20s' }).click();
    await expect(page.getByTestId('page-position')).toContainText('0:20–0:40');

    // Paper speed: its own toggles; the page holds as many seconds as fit the tracing's width
    // and stays on 0:30.
    await page.getByTestId('timebase-mode').selectOption('speed');
    const speed = page.getByRole('radiogroup', { name: 'Paper speed' });
    await expect(speed.getByRole('radio', { name: '30 mm/s' })).toHaveAttribute('aria-checked', 'true');
    await expect(time).toHaveCount(0);
    const range = async () => {
      const m = (await page.getByTestId('page-position').textContent())!.match(/(\d+):(\d+)–(\d+):(\d+)/)!;
      return [Number(m[1]) * 60 + Number(m[2]), Number(m[3]) * 60 + Number(m[4])];
    };
    const width = (await page.locator('.station__plot').boundingBox())!.width;
    const expected = width / (30 * (96 / 25.4));
    await expect.poll(async () => { const [a, b] = await range(); return a <= 30 && b >= 30 && Math.abs(b - a - expected) < 1.5; }).toBe(true);

    // 60 mm/s halves the seconds on the page.
    await speed.getByRole('radio', { name: '60 mm/s' }).click();
    await expect.poll(async () => { const [a, b] = await range(); return a <= 30 && b >= 30 && Math.abs(b - a - expected / 2) < 1.5; }).toBe(true);

    // P goes back to the display time, on the same page as before.
    await page.keyboard.press('p');
    await expect(page.getByTestId('timebase-mode')).toHaveValue('time');
    await expect(time.getByRole('radio', { name: '20s' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('page-position')).toContainText('0:20–0:40');
  });

  test('marks: the event bar adds, edits, moves and deletes them', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('electrodex:marks') || k.startsWith('electrodex:events')).forEach((k) => localStorage.removeItem(k)));
    const plot = page.locator('.station__plot');
    const box = (await plot.boundingBox())!;
    const bar = page.getByTestId('event-bar');
    const chips = page.getByTestId('event-chip');
    const ticks = page.getByTestId('jump-event');
    const editor = page.getByTestId('mark-editor');

    // A click on the event bar adds a mark there and opens its editor: name and comment.
    const bb = (await bar.boundingBox())!;
    await bar.click({ position: { x: bb.width * 0.25, y: bb.height / 2 } });
    await expect(editor).toBeVisible();
    await editor.getByLabel('Name').fill('Spike');
    await editor.getByPlaceholder('What is this mark for?').fill('Left temporal? Check the transverse montage');
    // Colour: the chip, its tick and the next new mark take it; Ctrl+Z puts it back.
    await page.evaluate(() => localStorage.removeItem('electrodex:mark-color'));
    await editor.getByRole('radio', { name: 'Teal' }).click();
    await expect(editor.getByRole('radio', { name: 'Teal' })).toHaveAttribute('aria-checked', 'true');
    await editor.getByRole('button', { name: 'Done' }).click();
    const bg = (l: ReturnType<Page['locator']>) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
    const violet = 'rgb(106, 31, 176)';
    const teal = 'rgb(0, 103, 109)';
    await expect.poll(() => bg(page.getByTestId('event-chip').first())).toBe(teal);
    await expect.poll(() => bg(page.getByTestId('jump-event').first())).toBe(teal);
    await page.keyboard.press('Control+z');
    await expect.poll(() => bg(page.getByTestId('event-chip').first())).toBe(violet);
    await page.keyboard.press('Control+y');
    await expect.poll(() => bg(page.getByTestId('event-chip').first())).toBe(teal);
    await expect(editor).toHaveCount(0);
    await expect(chips).toHaveCount(1);
    await expect(chips.first()).toContainText('Spike');

    // E at the pointer and a double-click on the tracing add more.
    await plot.hover({ position: { x: box.width * 0.5, y: 220 } });
    await page.keyboard.press('e');
    await page.keyboard.press('Escape');
    await plot.dblclick({ position: { x: box.width * 0.75, y: 260 } });
    await page.keyboard.press('Escape');
    await expect(ticks).toHaveCount(3);
    await expect(page.getByTestId('jump-readout')).toContainText('3 marks');
    await expect.poll(() => bg(chips.nth(1))).toBe(teal);
    // The right-click menu recolours too.
    await chips.nth(2).getByRole('button').first().click({ button: 'right' });
    await page.getByRole('menuitemradio', { name: 'Violet' }).click();
    await expect.poll(() => bg(chips.nth(2))).toBe(violet);

    // Drag a chip to move its mark.
    const c0 = (await chips.first().boundingBox())!;
    await page.mouse.move(c0.x + 12, c0.y + c0.height / 2);
    await page.mouse.down();
    await page.mouse.move(c0.x + 60, c0.y + c0.height / 2, { steps: 5 });
    await page.mouse.move(c0.x + 112, c0.y + c0.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await chips.first().boundingBox())!.x).toBeGreaterThan(c0.x + 80);

    // Delete, four ways, each undone with Ctrl+Z.
    // 1. The × on a chip.
    await bar.getByRole('button', { name: 'Delete Mark 3' }).click();
    await expect(ticks).toHaveCount(2);
    await expect(page.getByTestId('mark-toast')).toContainText('Mark 3 deleted');
    await page.getByTestId('mark-toast').getByRole('button', { name: 'Undo' }).click();
    await expect(ticks).toHaveCount(3);
    // 2. Select a chip (click) and press Delete.
    await bar.getByRole('button', { name: /^Mark 2 at/ }).click();
    await expect(editor).toBeVisible();
    await bar.getByRole('button', { name: /^Mark 2 at/ }).press('Delete');
    await expect(ticks).toHaveCount(2);
    await expect(editor).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect(ticks).toHaveCount(3);
    // 3. Right-click a chip: Delete mark.
    await bar.getByRole('button', { name: /^Mark 2 at/ }).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Delete mark' }).click();
    await expect(ticks).toHaveCount(2);
    await page.keyboard.press('Control+z');
    // 4. Click a mark's line on the tracing: its editor, with Delete mark.
    const c2 = (await bar.getByRole('button', { name: /^Mark 2 at/ }).boundingBox())!;
    await page.mouse.click(c2.x - 4 + 1, box.y + 300);
    await expect(editor).toBeVisible();
    await editor.getByRole('button', { name: 'Delete mark' }).click();
    await expect(ticks).toHaveCount(2);
    // Redo and undo from the keyboard.
    await page.keyboard.press('Control+z');
    await expect(ticks).toHaveCount(3);
    await page.keyboard.press('Control+y');
    await expect(ticks).toHaveCount(2);
    await page.keyboard.press('Control+z');
    await expect(ticks).toHaveCount(3);
  });

  test('marks: the Marks panel lists, names, finds, exports and deletes them; they are kept', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('electrodex:marks')).forEach((k) => localStorage.removeItem(k)));
    const plot = page.locator('.station__plot');
    const box = (await plot.boundingBox())!;
    await plot.dblclick({ position: { x: box.width * 0.25, y: 200 } });
    await page.keyboard.press('Escape');
    await plot.dblclick({ position: { x: box.width * 0.75, y: 260 } });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('jump-event')).toHaveCount(2);

    // The Marks panel is open by default, on the left of the tracing.
    await expect(page.locator('[data-dock="left"] [data-panel="events"]')).toBeVisible();
    const list = page.getByTestId('event-list');
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await list.getByRole('combobox').first().fill('Spike');
    await list.getByRole('textbox', { name: /^Comment on Spike/ }).fill('Left temporal? Check the transverse montage');
    await expect(page.getByTestId('event-chip').first()).toContainText('Spike');

    // Jump bar: click near the end, then come back through the list.
    const jump = page.getByTestId('jump-bar');
    const jb = (await jump.boundingBox())!;
    await jump.click({ position: { x: jb.width * 0.9, y: jb.height / 2 } });
    await expect(page.getByTestId('page-position')).not.toContainText(/^1\//);
    await list.getByRole('button', { name: /^Go to Spike/ }).click();
    await expect(page.getByTestId('page-position')).toContainText(/^1\//);

    // Export as CSV.
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('marks-routine-adult-1020.csv');
    const csv = await (await file.createReadStream())!.toArray();
    expect(Buffer.concat(csv).toString()).toContain('"Spike","Left temporal? Check the transverse montage",violet');

    // Kept for this recording, with its comment.
    await page.reload();
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.getByTestId('jump-event')).toHaveCount(2);
    await expect(page.getByTestId('event-list').getByRole('combobox').first()).toHaveValue('Spike');
    await expect(page.getByRole('textbox', { name: /^Comment on Spike/ })).toHaveValue('Left temporal? Check the transverse montage');

    // Delete from the list; Delete all; Undo puts them back.
    await page.getByTestId('event-list').getByRole('button', { name: 'Delete Spike' }).click();
    await expect(page.getByTestId('jump-event')).toHaveCount(1);
    await page.locator('.events__foot').getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.getByTestId('jump-event')).toHaveCount(2);
    await page.getByRole('button', { name: 'Delete all' }).click();
    await expect(page.getByTestId('jump-event')).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('jump-event')).toHaveCount(2);
  });

  test('arrow keys keep paging after a dropdown choice', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    const recording = page.getByRole('combobox', { name: 'Recording' });
    // A mouse choice hands the keys back to the tracing.
    await recording.click();
    await recording.selectOption('awake-reactivity');
    await expect(page.getByTestId('page-position')).toContainText('1/');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('page-position')).toContainText('2/');
    await page.keyboard.press('ArrowUp');
    await expect(page.getByTestId('sensitivity')).toHaveValue('5');
    await expect(recording).toHaveValue('awake-reactivity');
    // In a dropdown reached from the keyboard, ← → still turn the page.
    await recording.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('page-position')).toContainText('3/');
    await expect(recording).toHaveValue('awake-reactivity');
  });

  test('the head map shows the montage and the hovered channel\'s electrodes', async ({ page }) => {
    await open(page, 'station/?scenario=routine-adult&seed=1020&montage=longitudinal-bipolar&t=0');
    const caption = page.getByTestId('headmap-caption');
    await expect(caption).toContainText('Longitudinal bipolar');
    await expect(page.getByTestId('headmap-montage').locator('line')).toHaveCount(18);

    // Hovering a channel draws its derivation and names its inputs.
    const c = (await page.getByTestId('eeg-canvas').boundingBox())!;
    await page.mouse.move(c.x + c.width / 2, await rowY(page, 'P3-O1'));
    await expect(caption).toContainText('P3-O1');
    await expect(caption).toContainText('P3 − O1');
    await expect(page.getByTestId('headmap-derivation').locator('line')).toHaveCount(1);
    await expect(page.locator('.headmap__el.is-in1 text')).toHaveText('P3');
    await expect(page.locator('.headmap__el.is-in2 text')).toHaveText('O1');

    // Referential montages ring the reference rather than drawing lines to it.
    await page.mouse.move(c.x + c.width / 2, c.y + c.height + 200);
    await page.keyboard.press('m');
    await page.keyboard.press('m');
    await expect(caption).toContainText('Reference A1, A2 (ringed)');
    await expect(page.locator('.headmap__el.is-ref')).toHaveCount(2);

    // The overlay can be turned off, and stays off.
    const toggle = page.getByRole('button', { name: 'Montage', exact: true });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('headmap-montage')).toHaveCount(0);
    await expect(page.locator('.headmap__el.is-ref')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.station')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Montage', exact: true })).toHaveAttribute('aria-pressed', 'false');
  });
});
