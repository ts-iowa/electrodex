/**
 * Physician review mode for the Dex (see src/lib/review-store.ts for the data and export).
 *
 *  - initReviewToggles(): the "Physician review mode" switches (Dex index and tutorials).
 *  - initReviewPanel():   on a tutorial page, a Review panel beside the steps. Every part of the
 *    page that carries data-review-target gets a "Note" button; notes (verdict, quoted text,
 *    comment, suggested wording) and a sign-off for the tutorial are saved as the reviewer types.
 *    While review mode is on, what the reviewer does in the tutorial (steps viewed, quiz answers,
 *    clicks in the exercises) is logged from the "dex:activity" events of tutorial-client.ts.
 *  - initReviewIndex():   on the Dex index, the Review tab: a summary of every note, sign-offs,
 *    and export (JSON for analysis, Markdown to read), import and clearing.
 */
import {
  addNote,
  buildExport,
  deleteNote,
  download,
  exportFileName,
  exportMarkdown,
  importProblem,
  isBlank,
  loadReview,
  logEvent,
  mergeImport,
  reviewModeOn,
  saveReview,
  setReviewMode,
  setSignOff,
  SIGNOFFS,
  updateNote,
  VERDICTS,
  type ExportMeta,
  type ReviewNote,
  type ReviewStore,
} from '../../lib/review-store';

const ANSWERS_KEY = 'electrodex:review-answers';

/* ------------------------------------------------------------------ DOM helpers */

type Attrs = Record<string, string | number | boolean | undefined | ((e: Event) => void)>;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: Array<Node | string | null | undefined | false>): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.replace(/^on/, ''), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else if (k in el && typeof (el as unknown as Record<string, unknown>)[k] !== 'object' && !k.startsWith('data-') && !k.startsWith('aria-')) {
      (el as unknown as Record<string, unknown>)[k] = v;
    } else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

/** The text of part of the page, as the reviewer saw it, without the review buttons. */
function textOf(el: Element | null, max = 6000): string {
  if (!el) return '';
  const c = el.cloneNode(true) as HTMLElement;
  c.querySelectorAll('.rv-chip, noscript, svg, .tf__hits, .tf__cursor').forEach((x) => x.remove());
  // Keep block boundaries (list items, paragraphs, table cells) as line breaks or spaces.
  c.querySelectorAll('li, p, legend, h1, h2, h3, h4, dt, dd, tr, blockquote, figcaption').forEach((x) => x.append('\n'));
  c.querySelectorAll('th, td').forEach((x) => x.append(' '));
  const t = (c.textContent ?? '').replace(/[ \t\r\f\v]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{2,}/g, '\n').trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

const fmtTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  const run = (...a: A) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
  return run;
}

function readMeta(el: HTMLElement | null): ExportMeta {
  let m: Omit<ExportMeta, 'url'> = { build: '', builtAt: '', tutorials: {} };
  try {
    m = JSON.parse(el?.dataset.reviewMeta ?? '{}');
  } catch {
    /* keep empty */
  }
  return { url: location.origin + (document.querySelector<HTMLAnchorElement>('a[href$="/dex/"]')?.pathname ?? '/'), build: m.build ?? '', builtAt: m.builtAt ?? '', tutorials: m.tutorials ?? {} };
}

function exportAs(store: ReviewStore, meta: ExportMeta, ext: 'json' | 'md') {
  const x = buildExport(store, meta);
  if (ext === 'json') download(exportFileName(x, 'json'), JSON.stringify(x, null, 2), 'application/json');
  else download(exportFileName(x, 'md'), exportMarkdown(x), 'text/markdown');
}

/* ------------------------------------------------------------------ toggles */

/** Wire every review-mode switch on the page; returns whether review mode is on. */
export function initReviewToggles(): boolean {
  const on = reviewModeOn();
  const paint = (state: boolean) => {
    document.querySelectorAll<HTMLElement>('[data-review-toggle-wrap]').forEach((w) => {
      if (state) w.hidden = false;
    });
    document.querySelectorAll<HTMLButtonElement>('[data-review-toggle]').forEach((b) => b.setAttribute('aria-pressed', String(state)));
  };
  document.querySelectorAll<HTMLButtonElement>('[data-review-toggle]').forEach((b) =>
    b.addEventListener('click', () => {
      const next = b.getAttribute('aria-pressed') !== 'true';
      setReviewMode(next);
      paint(next);
    }),
  );
  paint(on);
  return on;
}

/* ------------------------------------------------------------------ tutorial page */

export function initReviewPanel(): void {
  const found = document.querySelector<HTMLElement>('[data-tutorial]');
  const panelEl = document.querySelector<HTMLElement>('[data-review-panel]');
  if (!found || !panelEl) return;
  const root: HTMLElement = found;
  const panel: HTMLElement = panelEl;
  const tutorial = root.dataset.tutorial!;
  const meta = readMeta(root);
  let store = loadReview();
  let on = initReviewToggles();
  let stepKey = 'overview';
  let showAnswers = localStorage.getItem(ANSWERS_KEY) !== '0';

  const persist = () => saveReview(store);
  /** Unsaved edits, written at once before the panel is redrawn or the page is left. */
  const flushers = new Set<() => void>();
  const flush = () => [...flushers].forEach((fn) => fn());
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
  const reload = () => {
    store = loadReview();
  };

  const stepEl = (key: string) => root.querySelector<HTMLElement>(`.step[data-step-key="${CSS.escape(key)}"]`);
  const stepTitle = (key: string) => (key.startsWith('tutorial') ? 'Whole tutorial' : (stepEl(key)?.querySelector('.step__title')?.textContent?.trim() ?? key));
  const targetEl = (target: string) => root.querySelector<HTMLElement>(`[data-review-target="${CSS.escape(target)}"]`);
  const notesFor = (target: string) => store.notes.filter((n) => n.tutorial === tutorial && n.target === target);

  /* -- chips on the page */
  function paintChips() {
    root.querySelectorAll<HTMLElement>('[data-review-target]').forEach((el) => {
      let chip = el.querySelector<HTMLButtonElement>(':scope > .rv-chip');
      if (!on) {
        chip?.remove();
        el.classList.remove('rv-target');
        return;
      }
      el.classList.add('rv-target');
      if (!chip) {
        chip = h('button', { type: 'button', class: 'rv-chip', 'data-for': el.dataset.reviewTarget });
        chip.addEventListener('mousedown', (e) => e.preventDefault()); // keep the reader's text selection
        chip.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          newNote(el.dataset.reviewTarget!);
        });
        if (el.tagName === 'DETAILS') el.querySelector('summary')?.after(chip);
        else el.prepend(chip);
      }
      const n = notesFor(el.dataset.reviewTarget!).filter((x) => !isBlank(x)).length;
      chip.textContent = n ? `✎ ${n}` : '✎ Note';
      chip.title = `Add a review note on ${el.dataset.reviewLabel === 'Whole step' ? 'this step' : el.dataset.reviewLabel}`;
      chip.setAttribute('aria-label', chip.title + (n ? ` (${n} so far)` : ''));
    });
  }

  function selectionIn(el: Element | null): string {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !el) return '';
    const r = sel.getRangeAt(0);
    return el.contains(r.commonAncestorContainer) ? sel.toString().trim().slice(0, 2000) : '';
  }

  const PART: Record<string, string> = { learn: 'Learn', see: 'See it', compare: 'Tell apart', find: 'Find it', check: 'Check' };
  /** Where on the page a target is: its step, and the section of that step it sits in. */
  function placeOf(el: HTMLElement | null) {
    const stepNode = el?.closest<HTMLElement>('.step');
    if (!el || !stepNode) return { step: 'tutorial', title: 'Whole tutorial', anchor: '' };
    const sub = el.closest<HTMLElement>('.step__sub');
    const part = PART[stepNode.dataset.part ?? ''] ?? stepTitle(stepNode.dataset.stepKey ?? '');
    return {
      step: stepNode.dataset.stepKey ?? '',
      title: sub && sub !== el ? `${part} · ${sub.dataset.reviewLabel ?? ''}` : part,
      anchor: sub?.id ?? stepNode.id,
    };
  }

  function newNote(target: string) {
    reload();
    const el = targetEl(target);
    const place = placeOf(el);
    const note = addNote(store, {
      tutorial,
      step: place.step,
      stepTitle: place.title,
      target,
      targetLabel: el?.dataset.reviewLabel ?? 'General comment',
      kind: el?.dataset.reviewKind ?? 'tutorial',
      context: textOf(el),
      figure: el?.dataset.reviewFigure ? new URL(el.dataset.reviewFigure, location.href).href : undefined,
      link: `${location.origin}${location.pathname}${place.anchor ? `#${place.anchor}` : ''}`,
      quote: selectionIn(el),
    });
    persist();
    render();
    paintChips();
    const box = panel.querySelector<HTMLTextAreaElement>(`[data-note="${note.id}"] textarea[name="comment"]`);
    box?.scrollIntoView({ block: 'nearest' });
    box?.focus();
  }

  /* -- panel */
  function noteCard(n: ReviewNote): HTMLElement {
    const status = h('span', { class: 'rv-note__saved mono', text: `Saved ${fmtTime(n.updated)}` });
    // Changes to the fields are merged and written together a moment after the last one.
    let pending: Partial<ReviewNote> = {};
    const write = () => {
      flushers.delete(write);
      if (Object.keys(pending).length === 0) return;
      const patch = pending;
      pending = {};
      reload();
      const el = targetEl(n.target);
      const upd = updateNote(store, n.id, { ...patch, context: el ? textOf(el) : n.context });
      persist();
      if (upd) status.textContent = `Saved ${fmtTime(upd.updated)}`;
      paintChips();
      paintCounts();
    };
    const later = debounce(write, 250);
    const save = (patch: Partial<ReviewNote>) => {
      pending = { ...pending, ...patch };
      status.textContent = 'Saving…';
      flushers.add(write);
      later();
    };
    const field = (name: 'quote' | 'comment' | 'suggestion', label: string, rows: number, placeholder: string) =>
      h(
        'label',
        { class: 'rv-field' },
        h('span', { text: label }),
        h('textarea', { name, rows, placeholder, value: n[name], oninput: (e: Event) => save({ [name]: (e.target as HTMLTextAreaElement).value }) }),
      );
    const verdicts = h(
      'div',
      { class: 'rv-verdicts', role: 'radiogroup', 'aria-label': 'Verdict' },
      ...VERDICTS.map((v) =>
        h(
          'label',
          { class: `rv-verdict rv-verdict--${v.id}` },
          h('input', {
            type: 'radio',
            name: `v-${n.id}`,
            value: v.id,
            checked: n.verdict === v.id,
            onchange: () => save({ verdict: v.id }),
          }),
          h('span', { text: v.short, title: v.label }),
        ),
      ),
    );
    const quote = field('quote', 'Quoted text', 2, 'Select words on the page, then press “Use selection”');
    const useSel = h('button', {
      type: 'button',
      class: 'rv-link',
      text: 'Use selection',
      onmousedown: (e: Event) => e.preventDefault(),
      onclick: () => {
        const t = selectionIn(targetEl(n.target) ?? root);
        if (!t) return;
        const ta = quote.querySelector('textarea')!;
        ta.value = t;
        save({ quote: t });
      },
    });
    quote.querySelector('span')!.append(' ', useSel);
    return h(
      'div',
      { class: 'rv-note', 'data-note': n.id },
      verdicts,
      quote,
      field('comment', 'Comment', 3, 'What is wrong, missing or unclear? Cite a source if you can.'),
      field('suggestion', 'Suggested wording (optional)', 2, 'Replacement text, if you have it'),
      h(
        'div',
        { class: 'rv-note__foot' },
        status,
        h('button', {
          type: 'button',
          class: 'rv-link rv-link--danger',
          text: 'Delete note',
          onclick: () => {
            if (!isBlank(n) && !confirm('Delete this note?')) return;
            reload();
            deleteNote(store, n.id);
            persist();
            render();
            paintChips();
          },
        }),
      ),
    );
  }

  function targetBlock(target: string, label: string, kind: string): HTMLElement {
    const notes = notesFor(target);
    const el = targetEl(target);
    return h(
      'div',
      {
        class: 'rv-target-row',
        onmouseenter: () => el?.classList.add('rv-hl'),
        onmouseleave: () => el?.classList.remove('rv-hl'),
      },
      h(
        'div',
        { class: 'rv-target-row__head' },
        h('span', { class: 'rv-target-row__label', text: label }),
        h('span', { class: 'rv-kind mono', text: kind }),
        h('button', { type: 'button', class: 'btn rv-add', text: '+ Note', onmousedown: (e: Event) => e.preventDefault(), onclick: () => newNote(target) }),
      ),
      ...notes.map(noteCard),
    );
  }

  let countEl: HTMLElement | null = null;
  function paintCounts() {
    if (!countEl) return;
    const mine = store.notes.filter((n) => n.tutorial === tutorial && !isBlank(n));
    const all = store.notes.filter((n) => !isBlank(n));
    countEl.textContent = `${mine.length} note${mine.length === 1 ? '' : 's'} here · ${all.length} in all`;
  }

  function render() {
    flush();
    panel.replaceChildren();
    if (!on) return;
    reload();
    const s = stepEl(stepKey);
    const who = h(
      'fieldset',
      { class: 'group rv-who' },
      h('legend', { text: 'Reviewer' }),
      h(
        'label',
        { class: 'rv-field' },
        h('span', { text: 'Name' }),
        h('input', {
          type: 'text',
          value: store.reviewer.name,
          autocomplete: 'name',
          oninput: (e: Event) => {
            reload();
            store.reviewer.name = (e.target as HTMLInputElement).value;
            persist();
          },
        }),
      ),
      h(
        'label',
        { class: 'rv-field' },
        h('span', { text: 'Credentials' }),
        h('input', {
          type: 'text',
          value: store.reviewer.credentials,
          placeholder: 'e.g. MD, epileptologist',
          oninput: (e: Event) => {
            reload();
            store.reviewer.credentials = (e.target as HTMLInputElement).value;
            persist();
          },
        }),
      ),
    );
    const answers = h(
      'label',
      { class: 'rv-check' },
      h('input', {
        type: 'checkbox',
        checked: showAnswers,
        onchange: (e: Event) => {
          showAnswers = (e.target as HTMLInputElement).checked;
          localStorage.setItem(ANSWERS_KEY, showAnswers ? '1' : '0');
          root.classList.toggle('rv-answers', showAnswers);
        },
      }),
      h('span', { text: 'Show every answer, hint and explanation' }),
    );

    const stepTargets: HTMLElement[] = [];
    if (s) {
      stepTargets.push(targetBlock(stepKey, 'Whole step', 'step'));
      s.querySelectorAll<HTMLElement>('[data-review-target]').forEach((el) => {
        stepTargets.push(targetBlock(el.dataset.reviewTarget!, el.dataset.reviewLabel ?? '', el.dataset.reviewKind ?? ''));
      });
    }
    const whole: HTMLElement[] = [targetBlock('tutorial', 'General comment', 'tutorial')];
    root.querySelectorAll<HTMLElement>('[data-review-target^="tutorial:"]').forEach((el) => {
      whole.push(targetBlock(el.dataset.reviewTarget!, el.dataset.reviewLabel ?? '', el.dataset.reviewKind ?? ''));
    });

    const so = store.signoffs[tutorial];
    const signoff = h(
      'fieldset',
      { class: 'group rv-signoff' },
      h('legend', { text: 'Sign-off for this tutorial' }),
      h(
        'div',
        { class: 'rv-signoff__opts', role: 'radiogroup', 'aria-label': 'Sign-off' },
        ...SIGNOFFS.map((o) =>
          h(
            'label',
            { class: 'rv-check' },
            h('input', {
              type: 'radio',
              name: 'rv-signoff',
              value: o.id,
              checked: so?.verdict === o.id,
              onchange: () => {
                reload();
                setSignOff(store, tutorial, { verdict: o.id });
                persist();
              },
            }),
            h('span', { text: o.label }),
          ),
        ),
      ),
      h(
        'label',
        { class: 'rv-field' },
        h('span', { text: 'Overall comment' }),
        h('textarea', {
          rows: 3,
          value: so?.comment ?? '',
          oninput: (e: Event) => {
            reload();
            setSignOff(store, tutorial, { comment: (e.target as HTMLTextAreaElement).value });
            persist();
          },
        }),
      ),
    );

    countEl = h('span', { class: 'mono' });
    const dexHref = (document.querySelector<HTMLAnchorElement>('.tut__address a')?.getAttribute('href') ?? '../') + '#review';
    panel.append(
      h(
        'div',
        { class: 'rv__head' },
        h('h2', { class: 'rv__title', text: 'Physician review' }),
        h('button', { type: 'button', class: 'rv-link', text: 'Turn off', onclick: () => setMode(false) }),
      ),
      h('p', { class: 'rv__intro', text: 'Notes are saved in this browser as you type. Use ✎ on any part of the page, or + Note below. Select words on the page first to quote them.' }),
      who,
      answers,
      h('section', { class: 'rv__group' }, h('h3', { class: 'rv__group-title', text: `This step: ${stepTitle(stepKey)}` }), ...stepTargets),
      h('section', { class: 'rv__group' }, h('h3', { class: 'rv__group-title', text: 'Whole tutorial' }), ...whole, signoff),
      h(
        'div',
        { class: 'rv__foot' },
        countEl,
        h(
          'div',
          { class: 'rv__export' },
          h('button', { type: 'button', class: 'btn btn--default', text: 'Export review (.json)', onclick: () => (reload(), exportAs(store, meta, 'json')) }),
          h('button', { type: 'button', class: 'btn', text: 'Readable copy (.md)', onclick: () => (reload(), exportAs(store, meta, 'md')) }),
        ),
        h('a', { href: dexHref, text: 'All notes, import and more in the Dex Review tab' }),
      ),
    );
    paintCounts();
  }

  function setMode(next: boolean) {
    setReviewMode(next);
    document.querySelectorAll<HTMLButtonElement>('[data-review-toggle]').forEach((b) => b.setAttribute('aria-pressed', String(next)));
    apply(next);
  }

  function apply(next: boolean) {
    on = next;
    root.classList.toggle('is-reviewing', on);
    root.classList.toggle('rv-answers', on && showAnswers);
    panel.hidden = !on;
    paintChips();
    render();
  }

  document.addEventListener('dex:review-mode', (e) => {
    const next = !!(e as CustomEvent<{ on: boolean }>).detail.on;
    if (next !== on) apply(next);
  });

  document.addEventListener('dex:activity', (e) => {
    const d = (e as CustomEvent<Record<string, unknown>>).detail;
    const { type, step, ...detail } = d;
    if (type === 'step' && typeof step === 'string') {
      const changed = step !== stepKey;
      stepKey = step;
      if (on && changed) render();
    }
    if (!on) return;
    reload();
    logEvent(store, { tutorial, step: String(step ?? stepKey), type: String(type), detail });
    persist();
  });

  // Keep several tabs in step.
  window.addEventListener('storage', (e) => {
    if (e.key === 'electrodex:review-mode') apply(reviewModeOn());
  });

  apply(on);
}

/* ------------------------------------------------------------------ Dex index: the Review tab */

export function initReviewIndex(): void {
  const tab = document.querySelector<HTMLButtonElement>('[data-tab="review"]');
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"][data-tab]')];
  const box = document.querySelector<HTMLElement>('[data-review-index]');
  if (!tab || !box) return;
  const reviewBox: HTMLElement = box;
  const meta = readMeta(document.querySelector<HTMLElement>('[data-review-meta]'));
  let on = initReviewToggles();

  function select(name: string, focus = false) {
    tabs.forEach((t) => {
      const sel = t.dataset.tab === name;
      t.setAttribute('aria-selected', String(sel));
      t.tabIndex = sel ? 0 : -1;
      const p = document.getElementById(t.getAttribute('aria-controls')!);
      if (p) p.hidden = !sel;
      if (sel && focus) t.focus();
    });
    if (name === 'review') render();
    history.replaceState(null, '', name === 'review' ? '#review' : location.pathname + location.search);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t.dataset.tab!));
    t.addEventListener('keydown', (e) => {
      const visible = tabs.filter((x) => !x.hidden);
      const k = visible.indexOf(t);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const n = visible[(k + (e.key === 'ArrowRight' ? 1 : visible.length - 1)) % visible.length];
        select(n.dataset.tab!, true);
      }
      void i;
    });
  });

  function apply(next: boolean) {
    on = next;
    tab!.hidden = !on;
    document.querySelector<HTMLElement>('[data-tablist]')?.classList.toggle('is-reviewing', on);
    document.querySelector<HTMLElement>('[data-dex-index]')?.classList.toggle('is-reviewing', on);
    if (!on && tab!.getAttribute('aria-selected') === 'true') select('tutorials');
  }
  document.addEventListener('dex:review-mode', (e) => {
    const next = !!(e as CustomEvent<{ on: boolean }>).detail.on;
    apply(next);
    if (next) select('review', true);
  });

  function render() {
    const store = loadReview();
    const x = buildExport(store, meta);
    const titles = meta.tutorials;
    const persist = (s: ReviewStore) => saveReview(s);

    const who = h(
      'fieldset',
      { class: 'group rv-who' },
      h('legend', { text: 'Reviewer' }),
      h(
        'label',
        { class: 'rv-field' },
        h('span', { text: 'Name' }),
        h('input', {
          type: 'text',
          value: store.reviewer.name,
          autocomplete: 'name',
          oninput: (e: Event) => {
            const s = loadReview();
            s.reviewer.name = (e.target as HTMLInputElement).value;
            persist(s);
          },
        }),
      ),
      h(
        'label',
        { class: 'rv-field' },
        h('span', { text: 'Credentials' }),
        h('input', {
          type: 'text',
          value: store.reviewer.credentials,
          placeholder: 'e.g. MD, epileptologist',
          oninput: (e: Event) => {
            const s = loadReview();
            s.reviewer.credentials = (e.target as HTMLInputElement).value;
            persist(s);
          },
        }),
      ),
    );

    const message = h('p', { class: 'rv-msg', role: 'status' });
    const file = h('input', {
      type: 'file',
      accept: '.json,application/json',
      class: 'visually-hidden',
      onchange: async (e: Event) => {
        const f = (e.target as HTMLInputElement).files?.[0];
        if (!f) return;
        try {
          const data = JSON.parse(await f.text());
          const problem = importProblem(data);
          if (problem) {
            message.textContent = problem;
            return;
          }
          const s = loadReview();
          const r = mergeImport(s, data);
          persist(s);
          render();
          reviewBox.querySelector<HTMLElement>('.rv-msg')!.textContent = `Imported ${f.name}: ${r.added} new note${r.added === 1 ? '' : 's'}, ${r.updated} updated.`;
        } catch {
          message.textContent = `${f.name} could not be read as a review export (JSON).`;
        }
      },
    });

    const actions = h(
      'fieldset',
      { class: 'group rv-actions' },
      h('legend', { text: 'Export' }),
      h(
        'p',
        { class: 'rv__intro' },
        'Notes stay in this browser until you export them. The ',
        h('strong', { text: '.json' }),
        ' file is the one to send back for analysis: it holds every note with the text it is about, your sign-offs and the activity log. The ',
        h('strong', { text: '.md' }),
        ' file is the same review to read.',
      ),
      h(
        'div',
        { class: 'rv__export' },
        h('button', { type: 'button', class: 'btn btn--default', text: 'Export review (.json)', onclick: () => exportAs(loadReview(), meta, 'json') }),
        h('button', { type: 'button', class: 'btn', text: 'Readable copy (.md)', onclick: () => exportAs(loadReview(), meta, 'md') }),
        h('button', { type: 'button', class: 'btn', text: 'Import a review file…', onclick: () => file.click() }),
        file,
        h('button', {
          type: 'button',
          class: 'btn',
          text: 'Clear the activity log…',
          onclick: () => {
            const s = loadReview();
            if (!s.events.length || !confirm(`Delete the activity log (${s.events.length} events)? Notes and sign-offs are kept.`)) return;
            s.events = [];
            persist(s);
            render();
          },
        }),
        h('button', {
          type: 'button',
          class: 'btn',
          text: 'Delete all review data…',
          onclick: () => {
            const s = loadReview();
            const n = s.notes.filter((q) => !isBlank(q)).length;
            if (!confirm(`Delete all ${n} notes, every sign-off and the activity log from this browser? Export first if you need them. This cannot be undone.`)) return;
            localStorage.removeItem('electrodex:review');
            render();
          },
        }),
      ),
      message,
    );

    const v = x.summary.byVerdict;
    const summary = h(
      'p',
      { class: 'rv-summary' },
      `${x.summary.notes} note${x.summary.notes === 1 ? '' : 's'} on ${x.summary.tutorialsReviewed} tutorial${x.summary.tutorialsReviewed === 1 ? '' : 's'}: ${v.wrong} incorrect, ${v.change} needing a change, ${v.question} question${v.question === 1 ? '' : 's'}, ${v.ok} correct. ${x.summary.events} logged event${x.summary.events === 1 ? '' : 's'}.`,
    );

    const ids = Object.keys(titles);
    const signLabel = Object.fromEntries(SIGNOFFS.map((o) => [o.id, o.label]));
    const table = h(
      'table',
      { class: 'rv-table' },
      h(
        'thead',
        {},
        h('tr', {}, ...['Tutorial', 'Notes', 'Incorrect', 'Change', 'Question', 'Correct', 'Sign-off', 'Last note'].map((c) => h('th', { scope: 'col', text: c }))),
      ),
      h(
        'tbody',
        {},
        ...ids.map((id) => {
          const t = x.tutorials.find((q) => q.id === id);
          const notes = t?.notes ?? [];
          const count = (vv: string) => String(notes.filter((n) => n.verdict === vv).length || '');
          const last = notes.map((n) => n.updated).sort().pop();
          const href = `${id}/?review=1`;
          return h(
            'tr',
            {},
            h('th', { scope: 'row' }, h('a', { href, text: titles[id].title })),
            h('td', { text: String(notes.length || '') }),
            h('td', { text: count('wrong') }),
            h('td', { text: count('change') }),
            h('td', { text: count('question') }),
            h('td', { text: count('ok') }),
            h('td', { text: t?.signoff?.verdict ? signLabel[t.signoff.verdict] : '' }),
            h('td', { class: 'mono', text: last ? fmtTime(last) : '' }),
          );
        }),
      ),
    );

    const verdictLabel = Object.fromEntries(VERDICTS.map((q) => [q.id, q.short]));
    const list = h(
      'div',
      { class: 'rv-list' },
      ...x.tutorials
        .filter((t) => t.notes.length)
        .map((t) =>
          h(
            'section',
            { class: 'rv-list__tut' },
            h('h3', { text: t.title }),
            ...t.notes.map((n) =>
              h(
                'article',
                { class: `rv-item rv-item--${n.verdict ?? 'none'}` },
                h(
                  'p',
                  { class: 'rv-item__head' },
                  h('span', { class: `rv-badge rv-badge--${n.verdict ?? 'none'}`, text: n.verdict ? verdictLabel[n.verdict] : 'Note' }),
                  ' ',
                  h('a', { href: n.link ? `${n.link.replace(/#.*/, '')}?review=1${n.link.includes('#') ? n.link.slice(n.link.indexOf('#')) : ''}` : `${t.id}/?review=1`, text: `${n.stepTitle}${n.targetLabel && n.targetLabel !== 'Whole step' ? ` · ${n.targetLabel}` : ''}` }),
                  h('span', { class: 'mono rv-item__time', text: fmtTime(n.updated) }),
                ),
                n.quote ? h('blockquote', { text: n.quote }) : null,
                n.comment ? h('p', { text: n.comment }) : null,
                n.suggestion ? h('p', {}, h('strong', { text: 'Suggested: ' }), n.suggestion) : null,
              ),
            ),
          ),
        ),
    );

    reviewBox.replaceChildren(
      h('p', { class: 'rv__intro' }, 'Open a tutorial with review mode on, and use ✎ beside any part of it to leave a note. Everything you write is listed here.'),
      h('div', { class: 'rv-index__top' }, who, actions),
      summary,
      table,
      ...(x.summary.notes ? [h('h3', { class: 'rv__group-title', text: 'All notes' })] : []),
      list,
    );
  }

  apply(on);
  if (on && location.hash === '#review') select('review');
}
