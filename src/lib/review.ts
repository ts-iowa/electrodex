/**
 * Review EEGs: a full recording at the end of each Dex tutorial, read in the Reading Station and
 * reported on with a structured, multiple-choice EEG report (in the style of practice EEGs with
 * a report form).
 *
 *  - The report form (src/content/report.yaml) has sections of questions. A question, or one of
 *    its options, may be locked until the learner completes a tutorial: the report grows with
 *    each tutorial completed, towards a full EEG report.
 *  - A case (src/content/cases/<tutorial id>.yaml) gives the recording, the history, the answer
 *    key and case notes.
 *  - "Find the waveforms": the learner marks examples of this tutorial's waveform, and of the
 *    waveforms of tutorials already completed, with the station's marks; a mark counts when its
 *    name is the waveform's and it falls on the engine's ground truth.
 *
 * Pure functions with no YAML or DOM, so the station can bundle them and tests can run them.
 */
import type { Annotation } from '../engine/types';
import type { Segment, State } from '../engine/timeline';

/* ------------------------------------------------------------------ the report form */

export interface ReportOption {
  id: string;
  text: string;
  /** The phrase this answer adds to the written report. */
  report?: string;
  /** Shown only once any of these tutorials is complete. */
  unlock?: string[];
  /** Multiple choice: "none of these", which clears the others. */
  exclusive?: boolean;
}

export interface ReportQuestion {
  id: string;
  prompt: string;
  type: 'single' | 'multi';
  /** Shown only once any of these tutorials is complete (default: always, if its options are). */
  unlock?: string[];
  options: ReportOption[];
  /** Multiple choice: the report sentence, with {list} for the chosen options' phrases. */
  report?: string;
  /** Teaching note shown with the answer. */
  explain: string;
}

/** The five sections of a routine EEG report (ACNS Guideline 7). */
export type ReportHeading = 'history' | 'technical' | 'description' | 'impression' | 'correlation';

export interface ReportSection {
  id: string;
  title: string;
  /** Where its sentences go in the written report. */
  heading: ReportHeading;
  intro?: string;
  questions: ReportQuestion[];
}

/** A "find the waveform" task: what to mark, and where the engine says it is. */
export interface FindRule {
  /** Dex id of the tutorial that teaches it. */
  pattern: string;
  /** The name the marks get (and must have). */
  mark: string;
  /** Other names accepted for a mark. */
  aliases?: string[];
  /** How many to mark (fewer if the recording has fewer). */
  count: number;
  /** What to do, with {n} for the number to mark. */
  prompt: string;
  /** The same when there is only one to mark. */
  prompt_one?: string;
  /** Ground truth: the engine's annotations of this pattern (default), or a state's segments. */
  state?: State;
  /** For a state: the window (s) around the start of each segment that counts (default: the whole segment). */
  window?: [number, number];
  /** Seconds outside the ground truth that still count (default 0.3). */
  tolerance?: number;
}

export interface ReportTemplate {
  sections: ReportSection[];
  find: FindRule[];
}

export const REPORT_HEADINGS: Record<ReportHeading, string> = {
  history: 'History',
  technical: 'Technical description',
  description: 'EEG description',
  impression: 'Impression',
  correlation: 'Clinical correlation',
};

/* ------------------------------------------------------------------ a case */

export interface ReviewCase {
  /** Dex id of the tutorial the case closes. */
  id: string;
  title: string;
  /** Clinical history and the reason for the study (Markdown allowed). */
  history: string;
  /** Recording: a case scenario (src/engine/case-scenarios.ts) and seed. */
  scenario: string;
  seed: number;
  /** Question id → the correct option ids (one for single choice). */
  answers: Record<string, string[]>;
  /** Question id → a note on this recording, shown with the answer. */
  notes: Record<string, string>;
  /** Pattern → how many to mark, overriding the find rule. */
  find: Record<string, number>;
  /** The report's History section: one or two sentences (age, sex, the problem, medications). */
  summary: string;
  /** Added to the technical description: what was left out and why, anything unusual. */
  technicalNote: string;
  /** The comparison with a previous EEG, for the clinical correlation (empty: none available). */
  prior: string;
  /** A guided read of the recording, shown after submitting: where to look, and what is there. */
  tour: TourStep[];
  /** Mistakes readers commonly make with this study. */
  pitfalls: string[];
  reviewed: boolean;
}

/**
 * Where a tour step goes in the recording: a time (s), the n-th example (from 1) of a pattern in
 * the engine's ground truth, or the start of the first segment of a state.
 */
export interface TourAt {
  t?: number;
  pattern?: string;
  n?: number;
  state?: State;
}

export interface TourStep {
  at: TourAt;
  title: string;
  text: string;
}

/** The time (s) a tour step goes to, or null if the recording has no such place. */
export function tourTime(at: TourAt, annotations: Annotation[], segments: Segment[]): number | null {
  if (typeof at.t === 'number') return at.t;
  if (at.state) return segments.find((s) => s.state === at.state)?.start ?? null;
  if (at.pattern) {
    const list = annotations.filter((a) => a.pattern === at.pattern && !/blocked/i.test(a.label));
    const a = list[(at.n ?? 1) - 1];
    return a ? (a.start + a.end) / 2 : null;
  }
  return null;
}

/** The technical description of a review recording: what was recorded, and how. */
export function technicalText(durationSeconds: number, note = ''): string {
  const min = Math.round(durationSeconds / 60);
  const base = `Digital EEG recorded for ${min} minutes with 21 electrodes (19 scalp and 2 ear) placed by the International 10–20 System, with a single ECG channel and photic stimulator marks, reviewed in bipolar and referential montages.`;
  return note.trim() ? `${base} ${note.trim()}` : base;
}

/* ------------------------------------------------------------------ what is unlocked */

/** The tutorials that count as done for a case: those completed, and the case's own. */
export function unlockedFor(caseId: string, completed: Iterable<string>): Set<string> {
  return new Set([...completed, caseId]);
}

const opens = (unlock: string[] | undefined, done: Set<string>) => !unlock || unlock.length === 0 || unlock.some((id) => done.has(id));

export function visibleOptions(q: ReportQuestion, done: Set<string>): ReportOption[] {
  return q.options.filter((o) => opens(o.unlock, done));
}

/** A question is on the learner's report when it and enough of its options are unlocked. */
export function questionOpen(q: ReportQuestion, done: Set<string>): boolean {
  if (!opens(q.unlock, done)) return false;
  const vis = visibleOptions(q, done);
  const real = vis.filter((o) => !o.exclusive).length;
  return vis.some((o) => o.exclusive) ? real >= 1 : real >= 2;
}

/** Tutorials that would unlock a locked question (its own, or its options'). */
export function unlockersOf(q: ReportQuestion): string[] {
  const ids = new Set<string>(q.unlock ?? []);
  if (!q.unlock?.length) for (const o of q.options) for (const id of o.unlock ?? []) ids.add(id);
  return [...ids];
}

/** The answer expected from this learner: the key, limited to the options they can see. */
export function expected(q: ReportQuestion, key: string[] | undefined, done: Set<string>): string[] {
  const vis = new Set(visibleOptions(q, done).map((o) => o.id));
  const exp = (key ?? []).filter((id) => vis.has(id));
  if (q.type === 'multi' && exp.length === 0) {
    const none = q.options.find((o) => o.exclusive && vis.has(o.id));
    if (none) return [none.id];
  }
  return exp;
}

/* ------------------------------------------------------------------ find the waveforms */

export interface FindTarget {
  t0: number;
  t1: number;
  label: string;
}

export interface FindTask {
  rule: FindRule;
  /** This case's own waveform (the rest are review of completed tutorials). */
  own: boolean;
  count: number;
  targets: FindTarget[];
}

/** Where the engine says a rule's waveform is in a recording. */
export function findTargets(rule: FindRule, annotations: Annotation[], segments: Segment[]): FindTarget[] {
  if (rule.state) {
    const [a, b] = rule.window ?? [0, Infinity];
    return segments
      .filter((s) => s.state === rule.state)
      .map((s) => ({ t0: Math.max(0, s.start + a), t1: Math.min(s.end, s.start + b), label: rule.mark }));
  }
  return annotations
    .filter((x) => x.pattern === rule.pattern && !/blocked/i.test(x.label))
    .map((x) => ({ t0: x.start, t1: x.end, label: x.label }));
}

/** The find tasks of a case for this learner: its own waveform first, then completed ones. */
export function findTasks(c: ReviewCase, tpl: ReportTemplate, done: Set<string>, annotations: Annotation[], segments: Segment[]): FindTask[] {
  const tasks: FindTask[] = [];
  for (const rule of tpl.find) {
    if (!done.has(rule.pattern)) continue;
    const targets = findTargets(rule, annotations, segments);
    if (!targets.length) continue;
    const count = Math.max(1, Math.min(c.find[rule.pattern] ?? rule.count, targets.length));
    tasks.push({ rule, own: rule.pattern === c.id, count, targets });
  }
  return tasks.sort((a, b) => Number(b.own) - Number(a.own));
}

/** A task's instruction, for the number to mark. */
export function taskPrompt(task: FindTask): string {
  const r = task.rule;
  return task.count === 1 && r.prompt_one ? r.prompt_one : r.prompt.replace('{n}', String(task.count));
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9& ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/xes$/, 'x')
    .replace(/s$/, '');

/** Does a mark's name say it is this waveform? (Case, spacing and a plural "s" do not matter.) */
export function markNames(rule: FindRule, label: string): boolean {
  const n = norm(label);
  return [rule.mark, ...(rule.aliases ?? [])].some((x) => norm(x) === n);
}

export interface Mark {
  id: string;
  t: number;
  label: string;
}

export interface TaskResult {
  /** Marks on a target (one per target). */
  hits: Array<{ mark: Mark; target: FindTarget }>;
  /** Marks with the waveform's name that are not on one. */
  misses: Mark[];
  /** Marks on a target already counted. */
  repeats: Mark[];
  done: boolean;
}

export function scoreTask(task: FindTask, marks: Mark[]): TaskResult {
  const tol = task.rule.tolerance ?? 0.3;
  const named = marks.filter((m) => markNames(task.rule, m.label)).sort((a, b) => a.t - b.t);
  const used = new Set<number>();
  const hits: TaskResult['hits'] = [];
  const misses: Mark[] = [];
  const repeats: Mark[] = [];
  for (const m of named) {
    const on = task.targets.map((x, i) => [x, i] as const).filter(([x]) => m.t >= x.t0 - tol && m.t <= x.t1 + tol);
    if (!on.length) {
      misses.push(m);
      continue;
    }
    const free = on.find(([, i]) => !used.has(i));
    if (!free) {
      repeats.push(m);
      continue;
    }
    used.add(free[1]);
    hits.push({ mark: m, target: free[0] });
  }
  return { hits, misses, repeats, done: hits.length >= task.count };
}

/* ------------------------------------------------------------------ scoring the report */

export type Answers = Record<string, string[]>;

export interface QuestionResult {
  question: ReportQuestion;
  section: ReportSection;
  given: string[];
  expected: string[];
  correct: boolean;
}

export function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}

export function openQuestions(tpl: ReportTemplate, done: Set<string>): Array<{ section: ReportSection; question: ReportQuestion }> {
  return tpl.sections.flatMap((section) => section.questions.filter((q) => questionOpen(q, done)).map((question) => ({ section, question })));
}

export function scoreReport(tpl: ReportTemplate, c: ReviewCase, done: Set<string>, given: Answers): QuestionResult[] {
  return openQuestions(tpl, done).map(({ section, question }) => {
    const exp = expected(question, c.answers[question.id], done);
    const g = given[question.id] ?? [];
    return { question, section, given: g, expected: exp, correct: sameSet(g, exp) };
  });
}

export interface CaseScore {
  score: number;
  outOf: number;
}

export function totalScore(report: QuestionResult[], tasks: TaskResult[]): CaseScore {
  return {
    score: report.filter((r) => r.correct).length + tasks.filter((t) => t.done).length,
    outOf: report.length + tasks.length,
  };
}

/* ------------------------------------------------------------------ the written report */

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const sentence = (s: string) => {
  const t = s.trim();
  return t ? t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.') : '';
};

/** Case values for {name} in report phrases. */
export type ReportVars = Record<string, string>;

const NO_VALUE: ReportVars = { prior: 'No previous EEG was available for comparison.' };

const fill = (s: string, vars: ReportVars) => s.replace(/\{(\w+)\}/g, (m, k) => (k === 'list' ? m : (vars[k] || NO_VALUE[k] || '')));

/** One question's sentence in the written report, from the chosen options. */
export function phrase(q: ReportQuestion, chosen: string[], vars: ReportVars = {}): string {
  const opts = q.options.filter((o) => chosen.includes(o.id));
  if (!opts.length) return '';
  if (q.type === 'single' || opts.some((o) => o.exclusive)) return sentence(fill(opts[0].report ?? opts[0].text, vars));
  const parts = opts.map((o) => fill(o.report ?? o.text.toLowerCase(), vars)).filter(Boolean);
  // A list of whole sentences (the clinical correlation) is written one after another.
  if ((q.report ?? '{list}') === '{list}' && parts.every((p) => /[.!?]$/.test(p))) return parts.map(sentence).join(' ');
  return sentence((q.report ?? '{list}').replace('{list}', joinList(parts)));
}

export type WrittenReport = Array<{ heading: ReportHeading; title: string; text: string }>;

/** What the case gives the written report: its history summary, technical text and {values}. */
export interface ReportContext {
  history?: string;
  technical?: string;
  vars?: ReportVars;
}

/** The report as prose, under its headings, from a set of answers to the open questions. */
export function writeReport(tpl: ReportTemplate, done: Set<string>, answers: Answers, ctx: ReportContext = {}): WrittenReport {
  const by: Record<ReportHeading, string[]> = { history: [], technical: [], description: [], impression: [], correlation: [] };
  if (ctx.history?.trim()) by.history.push(sentence(ctx.history));
  if (ctx.technical?.trim()) by.technical.push(sentence(ctx.technical));
  for (const { section, question } of openQuestions(tpl, done)) {
    const p = phrase(question, answers[question.id] ?? [], ctx.vars);
    if (p) by[section.heading].push(p);
  }
  return (Object.keys(by) as ReportHeading[]).filter((h) => by[h].length).map((h) => ({ heading: h, title: REPORT_HEADINGS[h], text: by[h].join(' ') }));
}

/** The model report: the key's answers, written out. */
export function modelAnswers(tpl: ReportTemplate, c: ReviewCase, done: Set<string>): Answers {
  return Object.fromEntries(openQuestions(tpl, done).map(({ question }) => [question.id, expected(question, c.answers[question.id], done)]));
}
