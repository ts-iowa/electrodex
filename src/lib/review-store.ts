/**
 * Physician review of the Dex tutorials: notes, sign-offs and an activity log, kept in this
 * browser (localStorage) and exported as a file the content team can act on.
 *
 * Review mode is off by default. It is turned on with the Review toggle in the Dex (shown in
 * draft builds) or with ?review=1 in the address, and off with the toggle or ?review=0.
 *
 * Every note names the tutorial (and its content file), the step and the part of the page it is
 * about, and keeps a snapshot of the text the reviewer saw, so an export still makes sense after
 * the content has changed. The export format is versioned ("format": "electrodex-review").
 */

export const REVIEW_KEY = 'electrodex:review';
export const REVIEW_MODE_KEY = 'electrodex:review-mode';
export const EXPORT_FORMAT = 'electrodex-review';
export const EXPORT_VERSION = 1;
/** The activity log keeps the most recent events only. */
export const MAX_EVENTS = 5000;

export type Verdict = 'ok' | 'change' | 'wrong' | 'question';
export const VERDICTS: Array<{ id: Verdict; label: string; short: string }> = [
  { id: 'ok', label: 'Correct as written', short: 'Correct' },
  { id: 'change', label: 'Needs a change', short: 'Change' },
  { id: 'wrong', label: 'Incorrect', short: 'Incorrect' },
  { id: 'question', label: 'Question for the authors', short: 'Question' },
];

export type SignOffVerdict = 'publish' | 'minor' | 'revise';
export const SIGNOFFS: Array<{ id: SignOffVerdict; label: string }> = [
  { id: 'publish', label: 'Ready to publish' },
  { id: 'minor', label: 'Ready after minor edits' },
  { id: 'revise', label: 'Needs revision' },
];

export interface ReviewNote {
  id: string;
  tutorial: string;
  /** Step key (overview, read-definition, example-1, compare-1, find-1, quiz, tutorial). */
  step: string;
  stepTitle: string;
  /** What on the page the note is about, e.g. "example-1:figure" or "quiz:q2". */
  target: string;
  targetLabel: string;
  /** step, text, figure, exercise, table, question, references. */
  kind: string;
  verdict: Verdict | null;
  /** Text the reviewer selected on the page, if any. */
  quote: string;
  comment: string;
  /** Suggested replacement wording. */
  suggestion: string;
  /** Snapshot of what the reviewer saw (text of that part of the page). */
  context: string;
  /** For tracings: a Reading Station link that opens the same page of the recording. */
  figure?: string;
  /** Link back to the step on the site. */
  link?: string;
  created: string;
  updated: string;
}

export interface SignOff {
  verdict: SignOffVerdict | null;
  comment: string;
  updated: string;
}

export interface ReviewEvent {
  at: string;
  tutorial: string;
  step: string;
  type: string;
  detail: Record<string, unknown>;
}

export interface Reviewer {
  name: string;
  credentials: string;
}

export interface ReviewStore {
  version: 1;
  reviewer: Reviewer;
  notes: ReviewNote[];
  signoffs: Record<string, SignOff>;
  events: ReviewEvent[];
}

export const emptyStore = (): ReviewStore => ({ version: 1, reviewer: { name: '', credentials: '' }, notes: [], signoffs: {}, events: [] });

/* ------------------------------------------------------------------ storage */

export function loadReview(): ReviewStore {
  try {
    const v = JSON.parse(localStorage.getItem(REVIEW_KEY) ?? 'null');
    if (v && typeof v === 'object' && Array.isArray(v.notes)) {
      return { ...emptyStore(), ...v, reviewer: { ...emptyStore().reviewer, ...(v.reviewer ?? {}) } };
    }
  } catch {
    /* unreadable: start again */
  }
  return emptyStore();
}

export function saveReview(s: ReviewStore): void {
  try {
    localStorage.setItem(REVIEW_KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

/** Review mode: ?review=1 / ?review=0 in the address switch it and are remembered. */
export function reviewModeOn(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('review');
    if (q === '1' || q === 'on') localStorage.setItem(REVIEW_MODE_KEY, '1');
    if (q === '0' || q === 'off') localStorage.removeItem(REVIEW_MODE_KEY);
    return localStorage.getItem(REVIEW_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setReviewMode(on: boolean): void {
  try {
    if (on) localStorage.setItem(REVIEW_MODE_KEY, '1');
    else localStorage.removeItem(REVIEW_MODE_KEY);
  } catch {
    /* ignore */
  }
  document.dispatchEvent(new CustomEvent('dex:review-mode', { detail: { on } }));
}

/* ------------------------------------------------------------------ editing */

let counter = 0;
export function newNoteId(now = Date.now()): string {
  counter = (counter + 1) % 1e6;
  return `n${now.toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export function addNote(s: ReviewStore, fields: Omit<ReviewNote, 'id' | 'created' | 'updated' | 'verdict' | 'quote' | 'comment' | 'suggestion'> & Partial<ReviewNote>, now = new Date()): ReviewNote {
  const iso = now.toISOString();
  const note: ReviewNote = { verdict: null, quote: '', comment: '', suggestion: '', ...fields, id: fields.id ?? newNoteId(now.getTime()), created: iso, updated: iso };
  s.notes.push(note);
  return note;
}

export function updateNote(s: ReviewStore, id: string, patch: Partial<ReviewNote>, now = new Date()): ReviewNote | undefined {
  const n = s.notes.find((x) => x.id === id);
  if (!n) return undefined;
  Object.assign(n, patch, { id: n.id, created: n.created, updated: now.toISOString() });
  return n;
}

export function deleteNote(s: ReviewStore, id: string): void {
  s.notes = s.notes.filter((x) => x.id !== id);
}

/** A note with nothing in it (no verdict and no text) is not worth keeping or exporting. */
export const isBlank = (n: ReviewNote) => !n.verdict && !n.comment.trim() && !n.suggestion.trim() && !n.quote.trim();

export function setSignOff(s: ReviewStore, tutorial: string, patch: Partial<SignOff>, now = new Date()): SignOff {
  const cur = s.signoffs[tutorial] ?? { verdict: null, comment: '' , updated: now.toISOString() };
  const next = { ...cur, ...patch, updated: now.toISOString() };
  s.signoffs[tutorial] = next;
  return next;
}

export function logEvent(s: ReviewStore, e: Omit<ReviewEvent, 'at'>, now = new Date()): void {
  s.events.push({ at: now.toISOString(), ...e });
  if (s.events.length > MAX_EVENTS) s.events.splice(0, s.events.length - MAX_EVENTS);
}

/* ------------------------------------------------------------------ export */

export interface TutorialInfo {
  title: string;
  /** Content file, relative to the repository. */
  file: string;
  /** Whether the page is still marked unreviewed in its content file. */
  draft: boolean;
}

export interface ExportMeta {
  /** Site address the review was made on. */
  url: string;
  /** Short git commit of the build, if known. */
  build: string;
  builtAt: string;
  tutorials: Record<string, TutorialInfo>;
}

export interface ReviewExport {
  format: typeof EXPORT_FORMAT;
  version: typeof EXPORT_VERSION;
  readme: string;
  exported: string;
  reviewer: Reviewer;
  site: { url: string; build: string; builtAt: string };
  summary: {
    tutorialsReviewed: number;
    notes: number;
    byVerdict: Record<Verdict | 'none', number>;
    signoffs: Record<SignOffVerdict | 'none', number>;
    events: number;
  };
  tutorials: Array<{
    id: string;
    title: string;
    file: string;
    draft: boolean;
    signoff: SignOff | null;
    notes: ReviewNote[];
  }>;
  events: ReviewEvent[];
}

const README =
  'Electrodex physician review export. Each tutorial lists the reviewer\'s sign-off and notes. A note names the step ' +
  '("step", "stepTitle") and the part of the page ("target", "targetLabel", "kind") it is about; "context" is the text the ' +
  'reviewer saw there, "quote" the words they selected, "verdict" one of ok / change / wrong / question, "comment" their ' +
  'remark and "suggestion" replacement wording. "figure" opens the same tracing in the Reading Station. "events" logs what ' +
  'the reviewer did while reviewing (steps viewed, quiz answers, clicks in the find-it exercises). Content files are under ' +
  'src/content/atlas/.';

export function buildExport(s: ReviewStore, meta: ExportMeta, now = new Date()): ReviewExport {
  const notes = s.notes.filter((n) => !isBlank(n));
  const ids = [...new Set([...notes.map((n) => n.tutorial), ...Object.keys(s.signoffs).filter((k) => s.signoffs[k].verdict || s.signoffs[k].comment.trim())])];
  const order = Object.keys(meta.tutorials);
  ids.sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999) || a.localeCompare(b));
  const byVerdict = { ok: 0, change: 0, wrong: 0, question: 0, none: 0 } as Record<Verdict | 'none', number>;
  for (const n of notes) byVerdict[n.verdict ?? 'none']++;
  const signoffs = { publish: 0, minor: 0, revise: 0, none: 0 } as Record<SignOffVerdict | 'none', number>;
  for (const id of ids) signoffs[s.signoffs[id]?.verdict ?? 'none']++;
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    readme: README,
    exported: now.toISOString(),
    reviewer: { ...s.reviewer },
    site: { url: meta.url, build: meta.build, builtAt: meta.builtAt },
    summary: { tutorialsReviewed: ids.length, notes: notes.length, byVerdict, signoffs, events: s.events.length },
    tutorials: ids.map((id) => {
      const info = meta.tutorials[id] ?? { title: id, file: `src/content/atlas/${id}.md`, draft: true };
      return {
        id,
        title: info.title,
        file: info.file,
        draft: info.draft,
        signoff: s.signoffs[id] ?? null,
        notes: notes.filter((n) => n.tutorial === id).sort((a, b) => a.created.localeCompare(b.created)),
      };
    }),
    events: [...s.events],
  };
}

const VERDICT_LABEL = Object.fromEntries(VERDICTS.map((v) => [v.id, v.label])) as Record<Verdict, string>;
const SIGNOFF_LABEL = Object.fromEntries(SIGNOFFS.map((v) => [v.id, v.label])) as Record<SignOffVerdict, string>;

const quoteBlock = (text: string) =>
  text
    .trim()
    .split('\n')
    .map((l) => `> ${l}`)
    .join('\n');

/** A readable copy of the export, for people. */
export function exportMarkdown(x: ReviewExport): string {
  const out: string[] = [];
  const who = [x.reviewer.name, x.reviewer.credentials].filter(Boolean).join(', ') || 'Unnamed reviewer';
  out.push(`# Electrodex review: ${who}`, '');
  out.push(`Exported ${x.exported.slice(0, 16).replace('T', ' ')} UTC from ${x.site.url}${x.site.build ? ` (build ${x.site.build})` : ''}.`, '');
  const v = x.summary.byVerdict;
  out.push(
    `${x.summary.tutorialsReviewed} tutorial${x.summary.tutorialsReviewed === 1 ? '' : 's'}, ${x.summary.notes} note${x.summary.notes === 1 ? '' : 's'}: ` +
      `${v.wrong} incorrect, ${v.change} needing a change, ${v.question} question${v.question === 1 ? '' : 's'}, ${v.ok} correct, ${v.none} without a verdict.`,
    '',
  );
  for (const t of x.tutorials) {
    out.push(`## ${t.title}`, '', `\`${t.file}\``, '');
    if (t.signoff?.verdict || t.signoff?.comment) {
      out.push(`**Sign-off:** ${t.signoff.verdict ? SIGNOFF_LABEL[t.signoff.verdict] : 'No verdict'}${t.signoff.comment ? `. ${t.signoff.comment}` : ''}`, '');
    } else out.push('**Sign-off:** not given', '');
    if (t.notes.length === 0) out.push('No notes.', '');
    for (const n of t.notes) {
      out.push(`### ${n.verdict ? VERDICT_LABEL[n.verdict] : 'Note'}: ${n.stepTitle}${n.targetLabel && n.targetLabel !== n.stepTitle && n.targetLabel !== 'Whole step' ? `, ${n.targetLabel}` : ''}`, '');
      if (n.quote) out.push(quoteBlock(n.quote), '');
      if (n.comment) out.push(n.comment.trim(), '');
      if (n.suggestion) out.push(`**Suggested wording:** ${n.suggestion.trim()}`, '');
      const links = [n.link ? `[Open the step](${n.link})` : '', n.figure ? `[Open the tracing in the Reading Station](${n.figure})` : ''].filter(Boolean);
      if (links.length) out.push(links.join(' · '), '');
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/* ------------------------------------------------------------------ import */

/** Check that a parsed file is a review export (or a raw store). Returns an error message or null. */
export function importProblem(data: unknown): string | null {
  if (!data || typeof data !== 'object') return 'The file is not a review export.';
  const d = data as Record<string, unknown>;
  if (d.format === EXPORT_FORMAT) {
    if (typeof d.version !== 'number' || d.version > EXPORT_VERSION) return `This export was made by a newer version of Electrodex (format version ${String(d.version)}).`;
    if (!Array.isArray(d.tutorials)) return 'The file has no tutorials list.';
    return null;
  }
  if (Array.isArray(d.notes)) return null;
  return 'The file is not an Electrodex review export.';
}

/**
 * Merge an export (or raw store) into the store: notes by id, keeping the newer copy; sign-offs
 * the same way; events appended without duplicates. The reviewer's name is kept unless empty.
 */
export function mergeImport(s: ReviewStore, data: unknown): { added: number; updated: number } {
  const d = data as Partial<ReviewExport & ReviewStore>;
  const notes: ReviewNote[] = Array.isArray(d.tutorials) ? d.tutorials.flatMap((t) => t.notes ?? []) : (d.notes ?? []);
  const signoffs: Record<string, SignOff> = Array.isArray(d.tutorials)
    ? Object.fromEntries(d.tutorials.filter((t) => t.signoff).map((t) => [t.id, t.signoff!]))
    : (d.signoffs ?? {});
  let added = 0;
  let updated = 0;
  for (const n of notes) {
    if (!n || typeof n.id !== 'string' || typeof n.tutorial !== 'string') continue;
    const cur = s.notes.find((x) => x.id === n.id);
    if (!cur) {
      const blank: Omit<ReviewNote, 'id' | 'tutorial'> = { verdict: null, quote: '', comment: '', suggestion: '', context: '', kind: 'step', step: '', stepTitle: '', target: '', targetLabel: '', created: n.updated ?? '', updated: n.updated ?? '' };
      s.notes.push({ ...blank, ...(n as Partial<ReviewNote>), id: n.id, tutorial: n.tutorial });
      added++;
    } else if ((n.updated ?? '') > cur.updated) {
      Object.assign(cur, n);
      updated++;
    }
  }
  for (const [id, so] of Object.entries(signoffs)) {
    const cur = s.signoffs[id];
    if (!cur || (so.updated ?? '') > cur.updated) s.signoffs[id] = { verdict: so.verdict ?? null, comment: so.comment ?? '', updated: so.updated ?? '' };
  }
  const seen = new Set(s.events.map((e) => `${e.at}|${e.type}|${e.tutorial}`));
  for (const e of d.events ?? []) {
    const k = `${e.at}|${e.type}|${e.tutorial}`;
    if (!seen.has(k)) {
      s.events.push(e);
      seen.add(k);
    }
  }
  s.events.sort((a, b) => a.at.localeCompare(b.at));
  if (s.events.length > MAX_EVENTS) s.events.splice(0, s.events.length - MAX_EVENTS);
  if (!s.reviewer.name && d.reviewer?.name) s.reviewer = { name: d.reviewer.name, credentials: d.reviewer.credentials ?? '' };
  return { added, updated };
}

/** File name for an export: electrodex-review-<reviewer>-<date>.<ext>. */
export function exportFileName(x: ReviewExport, ext: 'json' | 'md'): string {
  const who = x.reviewer.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'reviewer';
  return `electrodex-review-${who}-${x.exported.slice(0, 10)}.${ext}`;
}

/** Start a download of text as a file. */
export function download(name: string, text: string, type: string): void {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
