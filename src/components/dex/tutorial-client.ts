/**
 * Dex tutorial controller (src/pages/dex/[id].astro).
 *
 * Shows one step at a time (Learn, See it, Tell apart, Find it, Check, Review EEG; each step scrolls, and the
 * outline links to the sections inside it), runs the "find it on the tracing" exercises and the quiz, and keeps
 * the learner's progress in localStorage so the Dex can show it. Nothing leaves the browser.
 */
import { loadProgress, saveProgress, type TutorialProgress } from '../../lib/dex-progress';
import { CASE_RESULTS_KEY, loadCaseResult } from '../../lib/case-results';
import { questionOpen, unlockedFor, type ReportQuestion } from '../../lib/review';

interface Target {
  t0: number;
  t1: number;
  rows: number[];
  label: string;
}

/** How far outside a target (in seconds) a click still counts. */
const SLACK = 0.25;

/**
 * Announce what the learner did ("dex:activity" on document). The physician review panel
 * (review-client.ts) logs these while review mode is on; nothing else listens.
 */
function emit(type: string, detail: Record<string, unknown>): void {
  document.dispatchEvent(new CustomEvent('dex:activity', { detail: { type, ...detail } }));
}

export function initTutorial(): void {
  const found = document.querySelector<HTMLElement>('[data-tutorial]');
  if (!found) return;
  const root: HTMLElement = found;
  const id = root.dataset.tutorial!;
  const total = Number(root.dataset.total);
  const steps = [...root.querySelectorAll<HTMLElement>('.step')];
  const links = [...root.querySelectorAll<HTMLAnchorElement>('[data-goto]')];
  const subLinks = [...root.querySelectorAll<HTMLAnchorElement>('[data-goto-step]')];
  const stepLabel = (k: number) => links[k]?.querySelector('.tut__part-title')?.textContent?.replace(/^\d+\.\s*/, '').trim() ?? '';
  const nav = root.querySelector<HTMLElement>('[data-nav]')!;
  const prev = nav.querySelector<HTMLButtonElement>('[data-prev]')!;
  const next = nav.querySelector<HTMLButtonElement>('[data-next]')!;
  const pos = nav.querySelector<HTMLElement>('[data-pos]')!;
  const ruler = root.querySelector<HTMLElement>('.tut__ruler')!;
  const progressText = root.querySelector<HTMLElement>('.tut__progress-text')!;
  const status = root.querySelector<HTMLElement>('[data-status]')!;
  const statusBar = root.querySelector<HTMLElement>('[data-status-bar]');

  const all = loadProgress();
  const p: TutorialProgress = all[id] ?? { step: 0, total, seen: [], found: {}, answers: {} };
  if (p.total !== total) {
    // The tutorial changed shape since this progress was saved: keep what still applies.
    p.seen = p.seen.filter((k) => k < total);
    p.step = Math.min(p.step ?? 0, total - 1);
  }
  p.total = total;
  const save = () => {
    const now = loadProgress();
    now[id] = p;
    saveProgress(now);
  };

  root.classList.add('is-live');
  nav.hidden = false;
  ruler.style.setProperty('--ticks', String(total));

  let current = -1;
  function show(i: number, focus = true) {
    i = Math.max(0, Math.min(total - 1, i));
    if (i === current) return;
    current = i;
    steps.forEach((s, k) => s.classList.toggle('is-current', k === i));
    links.forEach((a, k) => {
      if (k === i) a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
    });
    if (!p.seen.includes(i)) p.seen.push(i);
    p.step = i;
    save();
    refreshOutline();
    prev.disabled = i === 0;
    next.disabled = i === total - 1;
    next.textContent = i === total - 1 ? 'Last step' : `Next: ${stepLabel(i + 1)} ▶`;
    pos.textContent = `Step ${i + 1} of ${total}`;
    history.replaceState(null, '', `#step-${i + 1}`);
    emit('step', { step: steps[i].dataset.stepKey ?? String(i), index: i, title: steps[i].querySelector('.step__title')?.textContent?.trim() ?? '' });
    if (focus) {
      const title = steps[i].querySelector<HTMLElement>('.step__title');
      title?.setAttribute('tabindex', '-1');
      title?.focus({ preventScroll: true });
      const top = root.getBoundingClientRect().top + window.scrollY - 8;
      if (window.scrollY > top) window.scrollTo({ top });
    }
  }

  function refreshOutline() {
    links.forEach((a, k) => {
      a.classList.toggle('is-seen', p.seen.includes(k));
      const step = steps[k];
      const nEx = Number(step.dataset.exercises ?? 0);
      const isFind = step.dataset.part === 'find';
      const part = step.dataset.part;
      const done = isFind
        ? nEx > 0 && [...Array(nEx).keys()].every((x) => p.found[x])
        : part === 'check'
          ? !!p.completed
          : part === 'review'
            ? !!loadCaseResult(id).submitted
            : false;
      a.classList.toggle('is-done', done);
    });
    const doneFrac = p.completed ? 1 : p.seen.length / total;
    ruler.style.setProperty('--done', String(doneFrac));
    progressText.textContent = `Step ${current + 1} of ${total}`;
    const text = p.completed
      ? `Completed · quiz ${p.score} of ${p.outOf}`
      : `${p.seen.length} of ${total} steps seen`;
    status.textContent = text;
    if (statusBar) statusBar.textContent = text;
  }

  prev.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  links.forEach((a, k) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      show(k);
    }),
  );
  /** Open the step that holds an element and scroll to it. */
  function reveal(el: HTMLElement) {
    const k = steps.indexOf(el.closest<HTMLElement>('.step')!);
    if (k < 0) return;
    show(k, false);
    el.scrollIntoView({ block: 'start' });
    const h = el.querySelector<HTMLElement>('h3, h2');
    h?.setAttribute('tabindex', '-1');
    h?.focus({ preventScroll: true });
  }
  subLinks.forEach((a) =>
    a.addEventListener('click', (e) => {
      const el = root.querySelector<HTMLElement>(`#${CSS.escape(a.dataset.anchor!)}`);
      if (!el) return;
      e.preventDefault();
      reveal(el);
      history.replaceState(null, '', `#${a.dataset.anchor}`);
    }),
  );
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [role="application"]')) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      show(current + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      show(current - 1);
    }
  });

  // Citations open the reference list and flash the reference.
  const refs = root.querySelector<HTMLDetailsElement>('[data-refs]');
  root.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-cite]');
    if (!a || !refs) return;
    e.preventDefault();
    refs.open = true;
    const li = refs.querySelector<HTMLElement>(`#ref-${a.dataset.cite}`);
    if (!li) return;
    li.scrollIntoView({ block: 'center', behavior: 'smooth' });
    li.classList.add('is-flash');
    setTimeout(() => li.classList.remove('is-flash'), 1800);
  });

  root.querySelectorAll<HTMLElement>('[data-exercise]').forEach((step) => initExercise(step, p, save, refreshOutline));
  initQuiz(root, p, save, refreshOutline);
  initReview(root, id, refreshOutline);

  /** Open what the address points at: #step-N, or a section inside a step. */
  function fromHash(fallback: number | null) {
    const m = /^#step-(\d+)$/.exec(location.hash);
    if (m) return show(Number(m[1]) - 1, false);
    const el = location.hash.length > 1 ? root.querySelector<HTMLElement>(`#${CSS.escape(decodeURIComponent(location.hash.slice(1)))}`) : null;
    if (el?.closest('.step')) return reveal(el);
    if (fallback !== null) show(fallback, false);
  }
  window.addEventListener('hashchange', () => fromHash(null));
  fromHash(p.step ?? 0);
}

/* ------------------------------------------------------------------ Find it on the tracing */

function initExercise(step: HTMLElement, p: TutorialProgress, save: () => void, refresh: () => void) {
  const key = step.dataset.exercise!;
  const stepKey = step.dataset.exerciseKey ?? `find-${Number(key) + 1}`;
  const fig = step.querySelector<HTMLElement>('.tf')!;
  const plot = fig.querySelector<HTMLElement>('.tf__plot')!;
  const hits = fig.querySelector<HTMLElement>('.tf__hits')!;
  const cursor = fig.querySelector<HTMLElement>('.tf__cursor')!;
  const live = fig.querySelector<HTMLElement>('.tf__live');
  const score = step.querySelector<HTMLElement>('[data-find-score]')!;
  const feedback = step.querySelector<HTMLElement>('[data-feedback]')!;
  const explain = step.querySelector<HTMLElement>('[data-explain]')!;
  const hint = step.querySelector<HTMLElement>('[data-hint]');
  const hintBtn = step.querySelector<HTMLButtonElement>('[data-hint-btn]');
  const revealBtn = step.querySelector<HTMLButtonElement>('[data-reveal-btn]')!;
  const seconds = Number(fig.dataset.seconds);
  const rowH = Number(fig.dataset.rowH);
  const nRows = Number(fig.dataset.rows);
  const labels = (fig.dataset.labels ?? '').split('|');
  const start = Number(fig.dataset.start ?? 0);
  const targets: Target[] = JSON.parse(fig.dataset.targets ?? '[]');
  const findAll = fig.dataset.find === 'all';
  const found = new Set<number>();
  let misses = 0;
  let finished = false;

  const say = (html: string, cls: 'is-right' | 'is-wrong' | '') => {
    feedback.className = `find__feedback ${cls}`;
    feedback.innerHTML = html;
    if (live) live.textContent = feedback.textContent ?? '';
  };

  function finish(revealed: boolean) {
    finished = true;
    fig.classList.add('is-revealed');
    explain.hidden = false;
    revealBtn.disabled = true;
    if (!revealed) {
      p.found[key] = true;
      save();
      refresh();
    }
  }

  function updateScore() {
    score.textContent = findAll ? `Found ${found.size} of ${targets.length}` : found.size ? 'Found' : 'Not found yet';
  }

  function check(t: number, row: number) {
    if (finished && !findAll) return;
    const hitIndex = targets.findIndex(
      (g) => t >= g.t0 - SLACK && t <= g.t1 + SLACK && (g.rows.length === 0 || g.rows.includes(row)),
    );
    const inTime = targets.findIndex((g) => t >= g.t0 - SLACK && t <= g.t1 + SLACK);
    emit('find-click', {
      step: stepKey,
      at: Math.round((start + t) * 100) / 100,
      channel: labels[row],
      result: hitIndex < 0 ? 'miss' : found.has(hitIndex) ? 'repeat' : 'hit',
      target: hitIndex >= 0 ? targets[hitIndex].label : undefined,
      rightMomentWrongChannel: hitIndex < 0 && inTime >= 0,
    });
    const marker = document.createElement('div');
    marker.className = 'tf__hit';
    marker.style.left = `${(t / seconds) * 100}%`;
    marker.style.top = `${row * rowH}px`;
    marker.style.height = `${rowH}px`;
    const glyph = document.createElement('span');
    marker.append(glyph);
    if (hitIndex >= 0) {
      marker.classList.add('is-hit');
      glyph.textContent = '✓';
      hits.append(marker);
      const already = found.has(hitIndex);
      found.add(hitIndex);
      updateScore();
      const g = targets[hitIndex];
      if (!findAll || found.size === targets.length) {
        say(`Yes: that is it (${escapeHtml(g.label)}, ${labels[row]} at ${t.toFixed(1)} s).${findAll ? ' You found them all.' : ''}`, 'is-right');
        finish(false);
      } else {
        say(already ? 'You already found that one. Keep looking.' : `Yes: ${escapeHtml(g.label)}. ${targets.length - found.size} more to find.`, 'is-right');
      }
    } else {
      misses++;
      glyph.textContent = '✗';
      hits.append(marker);
      const nearMsg = inTime >= 0 ? ' Right moment, but look at a different channel: where is the field?' : '';
      say(`Not there (${labels[row]} at ${t.toFixed(1)} s).${nearMsg}${misses >= 2 && hint?.hidden ? ' Try the hint.' : ''}`, 'is-wrong');
      if (misses >= 3 && hint) hint.hidden = false;
    }
  }

  plot.addEventListener('click', (e) => {
    const r = plot.getBoundingClientRect();
    const t = ((e.clientX - r.left) / r.width) * seconds;
    const row = Math.max(0, Math.min(nRows - 1, Math.floor((e.clientY - r.top) / rowH)));
    check(t, row);
  });

  // Keyboard: a cursor that moves 0.2 s at a time and between channels.
  let kt = seconds / 2;
  let kr = 0;
  const drawCursor = () => {
    cursor.hidden = false;
    cursor.style.left = `${(kt / seconds) * 100}%`;
    cursor.style.top = `${kr * rowH}px`;
    cursor.style.height = `${rowH}px`;
    if (live) live.textContent = `${labels[kr]}, ${kt.toFixed(1)} s`;
  };
  plot.addEventListener('focus', () => plot.matches(':focus-visible') && drawCursor());
  plot.addEventListener('blur', () => (cursor.hidden = true));
  plot.addEventListener('keydown', (e) => {
    const big = e.shiftKey ? 1 : 0.2;
    if (e.key === 'ArrowRight') kt = Math.min(seconds, kt + big);
    else if (e.key === 'ArrowLeft') kt = Math.max(0, kt - big);
    else if (e.key === 'ArrowDown') kr = Math.min(nRows - 1, kr + 1);
    else if (e.key === 'ArrowUp') kr = Math.max(0, kr - 1);
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      check(kt, kr);
      return;
    } else return;
    e.preventDefault();
    drawCursor();
  });

  hintBtn?.addEventListener('click', () => {
    if (hint) hint.hidden = false;
    emit('find-hint', { step: stepKey });
  });
  revealBtn.addEventListener('click', () => {
    emit('find-reveal', { step: stepKey, misses });
    say(`Here ${targets.length === 1 ? 'it is' : 'they are'}, marked on the tracing.`, '');
    finish(true);
  });

  if (p.found[key]) {
    targets.forEach((_, i) => found.add(i));
    updateScore();
    say('You found this one earlier. The answer is marked on the tracing.', 'is-right');
    finish(false);
  }
}


/* ------------------------------------------------------------------ Quiz */

function initQuiz(root: HTMLElement, p: TutorialProgress, save: () => void, refresh: () => void) {
  const qs = [...root.querySelectorAll<HTMLElement>('.quiz__q')];
  const tally = root.querySelector<HTMLElement>('[data-tally]')!;
  const complete = root.querySelector<HTMLButtonElement>('[data-complete]')!;
  const retake = root.querySelector<HTMLButtonElement>('[data-retake]')!;
  const done = root.querySelector<HTMLElement>('[data-done]')!;
  const doneText = root.querySelector<HTMLElement>('[data-done-text]')!;

  const answered = () => qs.filter((_, k) => p.answers[k] !== undefined).length;
  const correct = () =>
    qs.filter((q, k) => {
      const a = p.answers[k];
      return a !== undefined && q.querySelector<HTMLElement>(`[data-choice="${a}"]`)?.dataset.correct === 'true';
    }).length;

  function paint(q: HTMLElement, k: number) {
    const chosen = p.answers[k];
    const buttons = [...q.querySelectorAll<HTMLButtonElement>('.quiz__choice')];
    const fb = q.querySelector<HTMLElement>('[data-q-feedback]')!;
    const why = q.querySelector<HTMLElement>('.quiz__whynot')!;
    const explain = q.querySelector<HTMLElement>('[data-q-explain]')!;
    buttons.forEach((b) => {
      b.disabled = chosen !== undefined;
      b.classList.toggle('is-chosen', b.dataset.choice === chosen);
      b.classList.toggle('is-correct', chosen !== undefined && b.dataset.correct === 'true');
      b.setAttribute('aria-pressed', String(b.dataset.choice === chosen));
    });
    if (chosen === undefined) {
      fb.textContent = '';
      why.hidden = true;
      explain.hidden = true;
      return;
    }
    const right = buttons.find((b) => b.dataset.choice === chosen)?.dataset.correct === 'true';
    fb.className = `quiz__feedback ${right ? 'is-right' : 'is-wrong'}`;
    fb.textContent = right ? 'Correct.' : `Not quite: the answer is ${buttons.find((b) => b.dataset.correct === 'true')?.dataset.choice?.toUpperCase()}.`;
    why.hidden = false;
    why.querySelectorAll<HTMLElement>('[data-why]').forEach((w) => w.classList.toggle('is-picked', w.dataset.why === chosen));
    explain.hidden = false;
  }

  function paintAll() {
    qs.forEach(paint);
    const a = answered();
    tally.textContent = `Answered ${a} of ${qs.length}${a ? ` · ${correct()} correct` : ''}`;
    complete.disabled = a < qs.length || !!p.completed;
    complete.hidden = !!p.completed;
    retake.hidden = a === 0;
    done.hidden = !p.completed;
    if (p.completed) {
      const date = new Date(p.completed).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
      doneText.textContent = `You completed this tutorial on ${date}, with ${p.score} of ${p.outOf} on the quiz.`;
    }
  }

  qs.forEach((q, k) =>
    q.querySelectorAll<HTMLButtonElement>('.quiz__choice').forEach((b) =>
      b.addEventListener('click', () => {
        if (p.answers[k] !== undefined) return;
        p.answers[k] = b.dataset.choice!;
        emit('quiz-answer', { step: 'quiz', question: k + 1, choice: b.dataset.choice, correct: b.dataset.correct === 'true' });
        save();
        paintAll();
        refresh();
      }),
    ),
  );
  complete.addEventListener('click', () => {
    p.completed = new Date().toISOString();
    p.score = correct();
    p.outOf = qs.length;
    emit('quiz-complete', { step: 'quiz', score: p.score, outOf: p.outOf });
    save();
    paintAll();
    refresh();
    done.querySelector<HTMLElement>('a')?.focus();
  });
  retake.addEventListener('click', () => {
    p.answers = {};
    emit('quiz-retake', { step: 'quiz' });
    save();
    paintAll();
    refresh();
    qs[0]?.querySelector<HTMLButtonElement>('.quiz__choice')?.focus();
  });
  paintAll();
}

/* ------------------------------------------------------------------ Review EEG */

/**
 * The review step: which parts of the report and which waveforms this learner will be asked
 * for (their completed tutorials and this one), and their last result. Kept current when the
 * station (or another tutorial, in another tab) writes progress.
 */
function initReview(root: HTMLElement, id: string, refresh: () => void) {
  const step = root.querySelector<HTMLElement>('.step[data-part="review"]');
  if (!step) return;
  const result = step.querySelector<HTMLElement>('[data-case-result]')!;
  const count = step.querySelector<HTMLElement>('[data-report-count]');
  const paint = () => {
    const done = unlockedFor(
      id,
      Object.entries(loadProgress())
        .filter(([, v]) => !!v?.completed)
        .map(([k]) => k),
    );
    let open = 0;
    const qs = [...step.querySelectorAll<HTMLElement>('[data-question-lock]')];
    for (const li of qs) {
      const q = JSON.parse(li.dataset.questionLock!) as ReportQuestion;
      const on = questionOpen(q, done);
      li.classList.toggle('is-open', on);
      if (on) open++;
    }
    step.querySelectorAll<HTMLElement>('[data-find-pattern]').forEach((li) => li.classList.toggle('is-open', done.has(li.dataset.findPattern!)));
    if (count) count.textContent = `${open} of ${qs.length} questions are on your report. More open as you complete tutorials.`;
    const r = loadCaseResult(id);
    result.textContent = r.submitted
      ? `Last report: ${r.score} of ${r.outOf}${r.best !== undefined && r.best !== r.score ? ` · best ${r.best} of ${r.bestOutOf}` : ''}`
      : Object.keys(r.answers).length
        ? 'Report started, not submitted yet'
        : 'Not reported yet';
    refresh();
  };
  paint();
  window.addEventListener('storage', (e) => {
    if (e.key === CASE_RESULTS_KEY || e.key === 'electrodex:dex-progress') paint();
  });
  // Coming back from the station (bfcache) shows the new result.
  window.addEventListener('pageshow', paint);
  // "Next: read a full EEG" in the quiz's done box.
  root.querySelectorAll<HTMLAnchorElement>('[data-goto-review]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      location.hash = '#review-eeg';
    }),
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
