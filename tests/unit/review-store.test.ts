import { describe, expect, it } from 'vitest';
import {
  addNote,
  buildExport,
  deleteNote,
  emptyStore,
  EXPORT_FORMAT,
  exportFileName,
  exportMarkdown,
  importProblem,
  isBlank,
  logEvent,
  MAX_EVENTS,
  mergeImport,
  setSignOff,
  updateNote,
  type ExportMeta,
} from '../../src/lib/review-store';

const meta: ExportMeta = {
  url: 'http://localhost:4321/electrodex/',
  build: 'abc1234',
  builtAt: '2026-12-14T00:00:00.000Z',
  tutorials: {
    'posterior-dominant-rhythm': { title: 'Posterior dominant rhythm', file: 'src/content/atlas/posterior-dominant-rhythm.md', draft: true },
    'mu-rhythm': { title: 'Mu rhythm', file: 'src/content/atlas/mu-rhythm.md', draft: true },
  },
};
const t0 = new Date('2026-12-14T10:00:00.000Z');
const t1 = new Date('2026-12-14T11:00:00.000Z');
const base = { step: 'overview', stepTitle: 'Mu rhythm', target: 'overview:summary', targetLabel: 'Summary', kind: 'text', context: 'Arch-shaped…' };

describe('review store', () => {
  it('adds, updates and deletes notes', () => {
    const s = emptyStore();
    const n = addNote(s, { ...base, tutorial: 'mu-rhythm' }, t0);
    expect(isBlank(n)).toBe(true);
    const u = updateNote(s, n.id, { verdict: 'change', comment: 'Say 7–11 Hz.', id: 'hijack', created: 'x' }, t1)!;
    expect(u.id).toBe(n.id);
    expect(u.created).toBe(t0.toISOString());
    expect(u.updated).toBe(t1.toISOString());
    expect(isBlank(u)).toBe(false);
    deleteNote(s, n.id);
    expect(s.notes).toHaveLength(0);
  });

  it('exports non-blank notes by tutorial in Dex order, with counts', () => {
    const s = emptyStore();
    s.reviewer = { name: 'Dr A. Reviewer', credentials: 'MD' };
    addNote(s, { ...base, tutorial: 'mu-rhythm', verdict: 'wrong', comment: 'Wrong band.' }, t0);
    addNote(s, { ...base, tutorial: 'mu-rhythm' }, t0); // blank: left out
    addNote(s, { ...base, tutorial: 'posterior-dominant-rhythm', stepTitle: 'PDR', comment: 'Unclear.' }, t1);
    setSignOff(s, 'mu-rhythm', { verdict: 'revise', comment: 'Fix the band.' }, t1);
    logEvent(s, { tutorial: 'mu-rhythm', step: 'quiz', type: 'quiz-answer', detail: { question: 1, correct: true } }, t1);
    const x = buildExport(s, meta, t1);
    expect(x.format).toBe(EXPORT_FORMAT);
    expect(x.site.build).toBe('abc1234');
    expect(x.tutorials.map((t) => t.id)).toEqual(['posterior-dominant-rhythm', 'mu-rhythm']);
    expect(x.summary).toMatchObject({ tutorialsReviewed: 2, notes: 2, events: 1 });
    expect(x.summary.byVerdict).toMatchObject({ wrong: 1, none: 1 });
    expect(x.summary.signoffs).toMatchObject({ revise: 1, none: 1 });
    expect(x.tutorials[1].signoff?.verdict).toBe('revise');
    expect(x.tutorials[1].file).toBe('src/content/atlas/mu-rhythm.md');
    expect(exportFileName(x, 'json')).toBe('electrodex-review-dr-a-reviewer-2026-12-14.json');
  });

  it('includes a tutorial that has only a sign-off', () => {
    const s = emptyStore();
    setSignOff(s, 'mu-rhythm', { verdict: 'publish' }, t0);
    const x = buildExport(s, meta, t1);
    expect(x.tutorials).toHaveLength(1);
    expect(x.tutorials[0].notes).toEqual([]);
  });

  it('writes a readable Markdown copy', () => {
    const s = emptyStore();
    s.reviewer = { name: 'Dr B', credentials: '' };
    addNote(s, { ...base, tutorial: 'mu-rhythm', verdict: 'change', quote: 'arch-shaped', comment: 'Also comb-like.', suggestion: 'Arch- or comb-shaped', figure: 'http://x/station/' }, t0);
    setSignOff(s, 'mu-rhythm', { verdict: 'minor' }, t0);
    const md = exportMarkdown(buildExport(s, meta, t1));
    expect(md).toContain('# Electrodex review: Dr B');
    expect(md).toContain('## Mu rhythm');
    expect(md).toContain('**Sign-off:** Ready after minor edits');
    expect(md).toContain('### Needs a change: Mu rhythm, Summary');
    expect(md).toContain('> arch-shaped');
    expect(md).toContain('**Suggested wording:** Arch- or comb-shaped');
    expect(md).toContain('[Open the tracing in the Reading Station](http://x/station/)');
  });

  it('caps the activity log', () => {
    const s = emptyStore();
    for (let i = 0; i < MAX_EVENTS + 10; i++) logEvent(s, { tutorial: 't', step: 's', type: 'step', detail: { i } });
    expect(s.events).toHaveLength(MAX_EVENTS);
    expect(s.events[0].detail.i).toBe(10);
  });

  it('checks files before import', () => {
    expect(importProblem(null)).toMatch(/not a review export/);
    expect(importProblem({ hello: 1 })).toMatch(/not an Electrodex review export/);
    expect(importProblem({ format: EXPORT_FORMAT, version: 99, tutorials: [] })).toMatch(/newer version/);
    expect(importProblem({ format: EXPORT_FORMAT, version: 1 })).toMatch(/no tutorials/);
    expect(importProblem({ format: EXPORT_FORMAT, version: 1, tutorials: [] })).toBeNull();
    expect(importProblem({ notes: [] })).toBeNull();
  });

  it('merges an export: new notes added, newer copies win, events not doubled', () => {
    const mine = emptyStore();
    const a = addNote(mine, { ...base, tutorial: 'mu-rhythm', comment: 'old' }, t0);
    const b = addNote(mine, { ...base, tutorial: 'mu-rhythm', comment: 'mine is newer' }, t1);
    logEvent(mine, { tutorial: 'mu-rhythm', step: 'quiz', type: 'quiz-answer', detail: {} }, t0);

    const theirs = structuredClone(mine);
    theirs.reviewer = { name: 'Dr C', credentials: '' };
    updateNote(theirs, a.id, { comment: 'theirs is newer' }, new Date('2026-12-14T12:00:00.000Z'));
    updateNote(theirs, b.id, { comment: 'theirs is older' }, t0);
    theirs.notes.find((n) => n.id === b.id)!.updated = t0.toISOString();
    addNote(theirs, { ...base, tutorial: 'posterior-dominant-rhythm', comment: 'new one' }, t1);
    setSignOff(theirs, 'mu-rhythm', { verdict: 'publish' }, t1);
    logEvent(theirs, { tutorial: 'mu-rhythm', step: 'quiz', type: 'quiz-complete', detail: {} }, t1);

    const r = mergeImport(mine, buildExport(theirs, meta, t1));
    expect(r).toEqual({ added: 1, updated: 1 });
    expect(mine.notes.find((n) => n.id === a.id)!.comment).toBe('theirs is newer');
    expect(mine.notes.find((n) => n.id === b.id)!.comment).toBe('mine is newer');
    expect(mine.notes).toHaveLength(3);
    expect(mine.signoffs['mu-rhythm'].verdict).toBe('publish');
    expect(mine.events.map((e) => e.type)).toEqual(['quiz-answer', 'quiz-complete']);
    expect(mine.reviewer.name).toBe('Dr C');

    // Importing the same file again changes nothing.
    expect(mergeImport(mine, buildExport(theirs, meta, t1))).toEqual({ added: 0, updated: 0 });
    expect(mine.events).toHaveLength(2);
  });
});
