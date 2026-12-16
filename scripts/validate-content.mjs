#!/usr/bin/env node
/**
 * Electrodex content validator.
 *
 * Checks every atlas page (src/content/atlas/*.md), question (src/content/questions/*.yaml),
 * review EEG (src/content/report.yaml and src/content/cases/*.yaml)
 * and the Dex catalogue (src/content/dex.yaml), and explains any problem in plain English.
 * Runs locally with `npm run validate` and on every pull request in GitHub Actions, where the
 * messages also appear next to the offending line and in the run summary.
 *
 * Errors stop the build. Warnings (for example "not reviewed yet") do not.
 */
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LineCounter, parseDocument } from 'yaml';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CONTENT = join(ROOT, 'src', 'content');
const registry = JSON.parse(readFileSync(join(ROOT, 'src', 'engine', 'registry.json'), 'utf8'));

const ELECTRODES = new Set([
  'Fp1', 'Fp2', 'F7', 'F3', 'Fz', 'F4', 'F8', 'T7', 'C3', 'Cz', 'C4', 'T8', 'P7', 'P3', 'Pz', 'P4',
  'P8', 'O1', 'O2', 'A1', 'A2', 'T3', 'T4', 'T5', 'T6', 'Avg', 'Lap', 'A1A2', 'EKG',
]);
const SIGNIFICANCE = ['normal', 'benign-variant', 'artifact', 'abnormal'];
const TIERS = ['resident', 'fellow'];
const MODES = ['name-that-pattern', 'exam'];
const STATES = ['awake', 'eyes closed', 'eyes open', 'drowsy', 'N1', 'N2', 'N3', 'REM', 'any'];

/* ------------------------------------------------------------------------------ reporting */

const problems = [];

function report(level, file, line, message, hint) {
  problems.push({ level, file: relative(ROOT, file).replaceAll('\\', '/'), line, message, hint });
}

/** Collects messages for one file, with line lookup from the YAML source map. */
class FileCheck {
  constructor(file, doc, lineCounter, lineOffset = 0) {
    this.file = file;
    this.doc = doc;
    this.lc = lineCounter;
    this.offset = lineOffset;
  }
  line(path) {
    if (!this.doc) return 1 + this.offset;
    let node = path.length ? this.doc.getIn(path, true) : this.doc.contents;
    // Fall back to the nearest parent that exists.
    for (let p = path.slice(); !node && p.length; p = p.slice(0, -1)) node = this.doc.getIn(p.slice(0, -1), true);
    const pos = node?.range?.[0];
    return pos === undefined ? 1 + this.offset : this.lc.linePos(pos).line + this.offset;
  }
  error(path, message, hint) {
    report('error', this.file, this.line(path), message, hint);
  }
  warn(path, message, hint) {
    report('warning', this.file, this.line(path), message, hint);
  }
}

/* ------------------------------------------------------------------------------ helpers */

function levenshtein(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

function suggest(value, options) {
  if (typeof value !== 'string') return '';
  let best = null;
  let bd = Infinity;
  for (const o of options) {
    const dd = levenshtein(value.toLowerCase(), String(o).toLowerCase());
    if (dd < bd) (bd = dd), (best = o);
  }
  return best !== null && bd <= Math.max(2, Math.floor(String(best).length / 3)) ? ` Did you mean “${best}”?` : '';
}

const list = (xs) => xs.map((x) => `“${x}”`).join(', ');
const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const isDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) || v instanceof Date;

function checkUnknownFields(fc, obj, allowed, path = [], where = 'this file') {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      fc.warn([...path, key], `The field “${key}” in ${where} isn't one Electrodex knows, so it will be ignored.${suggest(key, allowed)}`);
    }
  }
}

function requireText(fc, obj, key, what, path = []) {
  if (!isText(obj?.[key])) {
    fc.error([...path, key], `${what} is missing. Add a line like:  ${key}: …`);
    return false;
  }
  return true;
}

function checkReferences(fc, data) {
  const refs = data.references;
  if (!Array.isArray(refs) || refs.length === 0) {
    fc.error(['references'], 'Every page and question needs at least one reference. Add a “references:” list with one citation per line, each starting with “- ”.');
    return;
  }
  refs.forEach((r, i) => {
    if (!isText(r)) fc.error(['references', i], `Reference ${i + 1} is empty or is not plain text.`);
    else if (r.trim().length < 25) fc.warn(['references', i], `Reference ${i + 1} looks too short to be a full citation: “${r}”.`);
  });
}

function checkReview(fc, data) {
  requireText(fc, data, 'author', 'The author');
  if (typeof data.reviewed !== 'boolean') {
    fc.error(['reviewed'], 'The “reviewed” field must be true or false (without quotes).');
    return;
  }
  if (data.reviewed) {
    if (!isText(data.reviewer)) fc.error(['reviewer'], 'This item is marked reviewed: true, so it needs the reviewer\'s name in “reviewer:”.');
    if (!isDate(data.review_date)) fc.error(['review_date'], 'This item is marked reviewed: true, so it needs a review date written as YYYY-MM-DD (for example 2027-03-14).');
  } else {
    fc.warn(['reviewed'], 'Not reviewed yet: this is a draft. Learners will not see it until a physician reviewer sets “reviewed: true” and adds their name and the date.');
  }
}

function parseYaml(file, text, lineOffset = 0) {
  const lc = new LineCounter();
  const doc = parseDocument(text, { lineCounter: lc, prettyErrors: false });
  const fc = new FileCheck(file, doc, lc, lineOffset);
  if (doc.errors.length) {
    for (const e of doc.errors) {
      const line = e.linePos?.[0]?.line ?? 1;
      report(
        'error',
        file,
        line + lineOffset,
        `The file could not be read because of a formatting problem near line ${line + lineOffset}: ${plainYamlError(e)}`,
        'Check the indentation (use spaces, not tabs), that every “key:” has a space after the colon, and that text containing a colon is wrapped in quotes.',
      );
    }
    return { fc, data: null };
  }
  return { fc, data: doc.toJS() };
}

function plainYamlError(e) {
  const m = String(e.message).split('\n')[0];
  if (/tab/i.test(m)) return 'a tab character is used for indentation.';
  if (/Implicit map keys need to be followed by map values/.test(m)) return 'a line looks like “key: value” but the colon or value is missing.';
  if (/Nested mappings are not allowed in compact mappings/.test(m)) return 'a value contains “: ”, so it needs quotes around it.';
  if (/duplicate|unique/i.test(m)) return 'the same field name appears twice.';
  return m.replace(/ at line \d+, column \d+:?/, '').toLowerCase();
}

/* ------------------------------------------------------------------------------ dex */

const dexFile = join(CONTENT, 'dex.yaml');
const dexIds = new Set();
const dexById = new Map();
{
  const { fc, data } = parseYaml(dexFile, readFileSync(dexFile, 'utf8'));
  if (data) {
    const sections = new Set((data.sections ?? []).map((s) => s.id));
    const seen = { number: new Map(), code: new Map(), id: new Map() };
    (data.entries ?? []).forEach((e, i) => {
      const p = ['entries', i];
      for (const k of ['number', 'code', 'id', 'name', 'section', 'significance']) {
        if (e[k] === undefined || e[k] === '') fc.error([...p, k], `Dex entry ${i + 1} (${e.id ?? 'no id'}) is missing “${k}”.`);
      }
      if (e.id && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)) {
        fc.error([...p, 'id'], `The Dex id “${e.id}” should use only lower-case letters, digits and hyphens (for example “wicket-spikes”).`);
      }
      for (const k of ['number', 'code', 'id']) {
        if (e[k] === undefined) continue;
        if (seen[k].has(e[k])) fc.error([...p, k], `Dex ${k} “${e[k]}” is used twice (also by entry ${seen[k].get(e[k]) + 1}). Each ${k} must be unique.`);
        seen[k].set(e[k], i);
      }
      if (e.section && !sections.has(e.section)) fc.error([...p, 'section'], `Dex entry “${e.id}” is in section “${e.section}”, which is not listed under “sections:”.${suggest(e.section, [...sections])}`);
      if (e.significance && !SIGNIFICANCE.includes(e.significance)) fc.error([...p, 'significance'], `Significance must be one of ${list(SIGNIFICANCE)}, but entry “${e.id}” says “${e.significance}”.${suggest(e.significance, SIGNIFICANCE)}`);
      if (e.generator && !registry.generators.includes(e.generator)) fc.error([...p, 'generator'], `Dex entry “${e.id}” names a signal generator “${e.generator}” that does not exist.${suggest(e.generator, registry.generators)}`);
      if (e.scenario && !registry.scenarios.includes(e.scenario)) fc.error([...p, 'scenario'], `Dex entry “${e.id}” draws its portrait from a recording “${e.scenario}” that does not exist. Choose one of ${list(registry.scenarios)}.${suggest(e.scenario, registry.scenarios)}`);
      if (e.id) {
        dexIds.add(e.id);
        dexById.set(e.id, e);
      }
    });
  }
}

const checkDexId = (fc, path, value, what) => {
  if (!isText(value)) return fc.error(path, `${what} is missing.`);
  if (!dexIds.has(value)) fc.error(path, `${what} “${value}” is not an entry in the Dex (src/content/dex.yaml).${suggest(value, [...dexIds])}`);
};

/* ------------------------------------------------------------------------------ atlas */

const ATLAS_FIELDS = ['id', 'title', 'summary', 'significance', 'stats', 'confused_with', 'objectives', 'examples', 'compare', 'identify', 'quiz', 'references', 'author', 'reviewer', 'reviewed', 'review_date'];
const STAT_FIELDS = ['frequency', 'location', 'state', 'age', 'prevalence'];
const FIGURE_FIELDS = ['scenario', 'seed', 'montage', 'start', 'seconds', 'channels', 'sensitivity', 'lff', 'hff', 'notes', 'mark_patterns'];
const EXAMPLE_FIELDS = ['title', 'caption', ...FIGURE_FIELDS, 'marks', 'notice'];
const COMPARE_FIELDS = ['title', 'against', 'intro', 'this', 'that', 'differences', 'takeaway'];
const PANEL_FIELDS = ['label', 'caption', ...FIGURE_FIELDS, 'marks', 'pattern'];
const DIFFERENCE_FIELDS = ['feature', 'this', 'that'];
const IDENTIFY_FIELDS = ['title', 'prompt', ...FIGURE_FIELDS, 'target', 'find', 'hint', 'explanation'];
const QUIZ_FIELDS = ['stem', 'tracing', 'choices', 'explanation'];
const MARK_FIELDS = ['start', 'end', 'label', 'channels'];
const CHANNEL_PARTS = new Set([...ELECTRODES, 'Lap', 'Photic', 'Cz']);

/** Reference numbers cited as [1], [1, 3] or [2–4] in a piece of text. */
function citations(text) {
  const out = [];
  for (const m of String(text ?? '').matchAll(/\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g)) {
    for (const part of m[1].split(',')) {
      const r = /^\s*(\d+)\s*(?:[–-]\s*(\d+))?\s*$/.exec(part);
      if (!r) continue;
      for (let k = Number(r[1]); k <= Number(r[2] ?? r[1]); k++) out.push(k);
    }
  }
  return out;
}

function checkChannels(fc, list, path) {
  if (list === undefined) return;
  if (!Array.isArray(list) || list.length === 0) return fc.error(path, '“channels” must be a list of channel names, for example [Fp1-F3, F3-C3].');
  list.forEach((ch, k) => {
    const parts = String(ch).split('-');
    if (parts.length < 1 || parts.length > 2 || !parts.every((x) => CHANNEL_PARTS.has(x))) {
      fc.error([...path, k], `“${ch}” is not a channel name. Write channels as the montage labels them, like “Fp1-F7”, “O1-A1”, “C3-Lap” or “Photic”.`);
    }
  });
}

function checkMarks(fc, marks, path, what) {
  (marks ?? []).forEach((r, i) => {
    const p = [...path, i];
    checkUnknownFields(fc, r, MARK_FIELDS, p, `${what} ${i + 1}`);
    if (!(typeof r?.start === 'number' && typeof r?.end === 'number' && r.end > r.start)) fc.error(p, `${what} ${i + 1} needs numbers “start” and “end” in seconds, with end after start.`);
    if (!isText(r?.label)) fc.error([...p, 'label'], `${what} ${i + 1} needs a short “label”.`);
    checkChannels(fc, r?.channels, [...p, 'channels']);
  });
}

/** A tutorial tracing figure: which recording, where, and how it is drawn. */
function checkFigure(fc, f, path) {
  if (!registry.scenarios.includes(f.scenario)) fc.error([...path, 'scenario'], `The recording “${f.scenario}” does not exist. Choose one of ${list(registry.scenarios)}.${suggest(f.scenario, registry.scenarios)}`);
  if (!Number.isInteger(f.seed) || f.seed < 0) fc.error([...path, 'seed'], 'The seed must be a whole number of 0 or more (it picks which example the engine draws).');
  if (f.montage !== undefined && !registry.montages.includes(f.montage)) fc.error([...path, 'montage'], `The montage “${f.montage}” does not exist. Choose one of ${list(registry.montages)}.${suggest(f.montage, registry.montages)}`);
  if (!(typeof f.start === 'number' && f.start >= 0)) fc.error([...path, 'start'], 'Give the start time of the tracing in seconds, for example “start: 12”.');
  if (f.seconds !== undefined && !(typeof f.seconds === 'number' && f.seconds >= 2 && f.seconds <= 20)) fc.error([...path, 'seconds'], '“seconds” (how much tracing to show) must be between 2 and 20.');
  if (f.sensitivity !== undefined && !(typeof f.sensitivity === 'number' && f.sensitivity > 0 && f.sensitivity <= 100)) fc.error([...path, 'sensitivity'], 'The sensitivity is in µV/mm and must be a number such as 7, 10 or 15.');
  for (const k of ['lff', 'hff']) if (f[k] !== undefined && !(typeof f[k] === 'number' && f[k] > 0)) fc.error([...path, k], `“${k}” is a filter setting in Hz and must be a positive number.`);
  if (f.notes !== undefined && typeof f.notes !== 'boolean') fc.error([...path, 'notes'], '“notes” must be true or false (show the technologist’s notes under the tracing or not).');
  checkChannels(fc, f.channels, [...path, 'channels']);
  (f.mark_patterns ?? []).forEach((id, k) => checkDexId(fc, [...path, 'mark_patterns', k], id, 'The pattern to mark'));
}

function checkChoices(fc, choices, path, what) {
  if (!Array.isArray(choices) || choices.length < 2 || choices.length > 5) fc.error(path, `${what} needs 2 to 5 answer choices; it has ${Array.isArray(choices) ? choices.length : 0}.`);
  const seen = new Set();
  let correct = 0;
  (choices ?? []).forEach((c, i) => {
    const p = [...path, i];
    checkUnknownFields(fc, c, ['id', 'text', 'correct', 'why_not'], p, `choice ${i + 1}`);
    if (!/^[a-e]$/.test(String(c?.id ?? ''))) fc.error([...p, 'id'], `Choice ${i + 1} needs an id from a to e.`);
    else if (seen.has(c.id)) fc.error([...p, 'id'], `Two choices use the id “${c.id}”.`);
    seen.add(c?.id);
    requireText(fc, c, 'text', `The text of choice ${i + 1}`, p);
    if (c?.correct === true) correct++;
    else if (c?.correct !== undefined && c?.correct !== false) fc.error([...p, 'correct'], `“correct” must be true or false (without quotes) in choice ${i + 1}.`);
    if (c?.correct !== true && !isText(c?.why_not)) fc.error([...p, 'why_not'], `Choice ${c?.id ?? i + 1} (“${c?.text ?? ''}”) is a wrong answer, so it needs a “why_not:” note explaining why.`);
  });
  if (Array.isArray(choices) && choices.length && correct !== 1) fc.error(path, `Exactly one choice must have “correct: true”; ${what.toLowerCase()} has ${correct}.`);
}

function checkExampleTracing(fc, ex, path) {
  if (!registry.scenarios.includes(ex.scenario)) fc.error([...path, 'scenario'], `The recording “${ex.scenario}” does not exist. Choose one of ${list(registry.scenarios)}.${suggest(ex.scenario, registry.scenarios)}`);
  if (!Number.isInteger(ex.seed) || ex.seed < 0) fc.error([...path, 'seed'], 'The seed must be a whole number of 0 or more (it picks which example the engine draws).');
  if (ex.montage !== undefined && !registry.montages.includes(ex.montage)) fc.error([...path, 'montage'], `The montage “${ex.montage}” does not exist. Choose one of ${list(registry.montages)}.${suggest(ex.montage, registry.montages)}`);
  if (ex.start !== undefined && !(typeof ex.start === 'number' && ex.start >= 0)) fc.error([...path, 'start'], 'The start time must be a number of seconds, 0 or more.');
  if (ex.timebase !== undefined && ![10, 15, 20, 30].includes(ex.timebase)) fc.error([...path, 'timebase'], 'The timebase must be 10, 15, 20 or 30 (seconds per page).');
}

const atlasDir = join(CONTENT, 'atlas');
for (const name of existsSync(atlasDir) ? readdirSync(atlasDir) : []) {
  const file = join(atlasDir, name);
  if (!name.endsWith('.md')) {
    report('warning', file, 1, `“${name}” is in the atlas folder but is not a .md file, so it is ignored.`);
    continue;
  }
  const text = readFileSync(file, 'utf8').replace(/^﻿/, '');
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) {
    report('error', file, 1, 'An atlas page must start with a header block between two lines of three dashes (---). See docs/atlas-template.md.');
    continue;
  }
  const { fc, data } = parseYaml(file, m[1], 1);
  if (!data) continue;
  checkUnknownFields(fc, data, ATLAS_FIELDS, [], 'the page header');
  const expected = basename(name, '.md');
  if (data.id !== expected) fc.error(['id'], `The id “${data.id ?? ''}” must match the file name. Rename the file to “${data.id}.md” or change the id to “${expected}”.`);
  checkDexId(fc, ['id'], data.id, 'The page id');
  requireText(fc, data, 'title', 'The title');
  requireText(fc, data, 'summary', 'The one-line summary');
  if (!SIGNIFICANCE.includes(data.significance)) fc.error(['significance'], `Significance must be one of ${list(SIGNIFICANCE)}.${suggest(data.significance, SIGNIFICANCE)}`);
  else if (dexById.get(data.id) && dexById.get(data.id).significance !== data.significance) fc.warn(['significance'], `The page says significance “${data.significance}” but the Dex says “${dexById.get(data.id).significance}”. They should agree.`);
  if (!data.stats || typeof data.stats !== 'object') fc.error(['stats'], `The stat block is missing. Add “stats:” with ${list(STAT_FIELDS)}.`);
  else {
    checkUnknownFields(fc, data.stats, STAT_FIELDS, ['stats'], 'the stat block');
    for (const k of STAT_FIELDS) {
      const v = data.stats[k];
      if (k === 'state') {
        const states = Array.isArray(v) ? v : [v];
        if (!v || states.length === 0) fc.error(['stats', 'state'], `The stat “state” is missing. Use a list such as [awake, eyes closed]. Allowed: ${list(STATES)}.`);
        states.forEach((s, i) => s && !STATES.includes(s) && fc.error(['stats', 'state', i], `“${s}” is not a recognised state. Allowed: ${list(STATES)}.${suggest(s, STATES)}`));
      } else if (!isText(v)) fc.error(['stats', k], `The stat “${k}” is missing or empty.`);
    }
  }
  (data.confused_with ?? []).forEach((id, i) => checkDexId(fc, ['confused_with', i], id, 'The “confused with” entry'));
  for (const k of ['objectives', 'examples', 'compare', 'identify', 'quiz']) {
    if (data[k] !== undefined && !Array.isArray(data[k])) fc.error([k], `“${k}” must be a list (each item starting with “- ”).`);
  }
  (data.objectives ?? []).forEach((o, i) => !isText(o) && fc.error(['objectives', i], `Objective ${i + 1} is empty.`));

  // See it: labelled examples.
  const examples = Array.isArray(data.examples) ? data.examples : [];
  if (examples.length === 0) fc.warn(['examples'], 'The tutorial has no labelled examples. Add at least one under “examples:” so learners see the pattern marked on a tracing.');
  examples.forEach((ex, i) => {
    const p = ['examples', i];
    checkUnknownFields(fc, ex, EXAMPLE_FIELDS, p, `example ${i + 1}`);
    requireText(fc, ex, 'title', `The title of example ${i + 1}`, p);
    requireText(fc, ex, 'caption', `The caption of example ${i + 1}`, p);
    checkFigure(fc, ex, p);
    if (ex.marks !== undefined && ex.marks !== 'auto') {
      if (!Array.isArray(ex.marks)) fc.error([...p, 'marks'], '“marks” must be “auto” (the engine marks the pattern itself) or a list of marks with start, end and label.');
      else checkMarks(fc, ex.marks, [...p, 'marks'], 'Mark');
    }
    if (ex.notice !== undefined && !Array.isArray(ex.notice)) fc.error([...p, 'notice'], '“notice” must be a list of points (each starting with “- ”).');
  });

  // Tell apart: the pattern beside a look-alike.
  const compare = Array.isArray(data.compare) ? data.compare : [];
  if (compare.length === 0) fc.warn(['compare'], 'The tutorial has no “compare:” step, so learners never see the pattern beside the look-alike it is most often mistaken for.');
  compare.forEach((c, i) => {
    const p = ['compare', i];
    checkUnknownFields(fc, c, COMPARE_FIELDS, p, `comparison ${i + 1}`);
    requireText(fc, c, 'title', `The title of comparison ${i + 1}`, p);
    if (isText(c?.against)) {
      checkDexId(fc, [...p, 'against'], c.against, 'The look-alike');
      if (c.against === data.id) fc.error([...p, 'against'], 'A comparison must be against a different pattern from the page’s own.');
      else if (!(data.confused_with ?? []).includes(c.against)) fc.warn([...p, 'against'], `“${c.against}” is compared here but is not in “confused_with”. Add it there so it is listed with the look-alikes.`);
    } else fc.error([...p, 'against'], `Comparison ${i + 1} needs “against”: the Dex id of the look-alike.`);
    for (const side of ['this', 'that']) {
      const panel = c?.[side];
      const sp = [...p, side];
      if (!panel || typeof panel !== 'object') {
        fc.error(sp, `Comparison ${i + 1} needs “${side}:”, a tracing of ${side === 'this' ? 'this page’s pattern' : 'the look-alike'}.`);
        continue;
      }
      checkUnknownFields(fc, panel, PANEL_FIELDS, sp, `the “${side}” tracing`);
      requireText(fc, panel, 'label', `The label of the “${side}” tracing`, sp);
      requireText(fc, panel, 'caption', `The caption of the “${side}” tracing`, sp);
      checkFigure(fc, panel, sp);
      if (panel.marks !== undefined && panel.marks !== 'auto') {
        if (!Array.isArray(panel.marks)) fc.error([...sp, 'marks'], '“marks” must be “auto” or a list of marks with start, end and label.');
        else checkMarks(fc, panel.marks, [...sp, 'marks'], 'Mark');
      }
    }
    const diffs = Array.isArray(c?.differences) ? c.differences : [];
    if (diffs.length < 2) fc.error([...p, 'differences'], `Comparison ${i + 1} needs at least two “differences” (feature, this, that), so the learner knows what to look at.`);
    diffs.forEach((r, k) => {
      checkUnknownFields(fc, r, DIFFERENCE_FIELDS, [...p, 'differences', k], `difference ${k + 1}`);
      for (const key of DIFFERENCE_FIELDS) requireText(fc, r, key, `“${key}” of difference ${k + 1}`, [...p, 'differences', k]);
    });
  });

  // Find it: exercises.
  const identify = Array.isArray(data.identify) ? data.identify : [];
  if (identify.length === 0) fc.warn(['identify'], 'The tutorial has no “identify:” exercise, so learners never find the pattern on a tracing themselves.');
  identify.forEach((x, i) => {
    const p = ['identify', i];
    checkUnknownFields(fc, x, IDENTIFY_FIELDS, p, `exercise ${i + 1}`);
    requireText(fc, x, 'prompt', `The prompt of exercise ${i + 1}`, p);
    requireText(fc, x, 'explanation', `The explanation of exercise ${i + 1}`, p);
    checkFigure(fc, x, p);
    if (x.find !== undefined && !['one', 'all'].includes(x.find)) fc.error([...p, 'find'], '“find” must be “one” (find any one) or “all” (find every one on the page).');
    if (x.target !== undefined) {
      checkUnknownFields(fc, x.target, ['pattern', 'spans'], [...p, 'target'], 'the target');
      if (x.target.pattern !== undefined) checkDexId(fc, [...p, 'target', 'pattern'], x.target.pattern, 'The target pattern');
      if (x.target.spans !== undefined) checkMarks(fc, x.target.spans, [...p, 'target', 'spans'], 'Target span');
    }
  });

  // Check: the quiz.
  const quiz = Array.isArray(data.quiz) ? data.quiz : [];
  if (quiz.length < 1 || quiz.length > 5) fc.error(['quiz'], `A tutorial needs a quiz of 1 to 5 questions under “quiz:”; this one has ${quiz.length}.`);
  quiz.forEach((q, i) => {
    const p = ['quiz', i];
    checkUnknownFields(fc, q, QUIZ_FIELDS, p, `quiz question ${i + 1}`);
    requireText(fc, q, 'stem', `The question of quiz item ${i + 1}`, p);
    requireText(fc, q, 'explanation', `The explanation of quiz item ${i + 1}`, p);
    checkChoices(fc, q.choices, [...p, 'choices'], `Quiz question ${i + 1}`);
    if (q.tracing !== undefined) {
      checkUnknownFields(fc, q.tracing, [...FIGURE_FIELDS, 'marks'], [...p, 'tracing'], 'the tracing');
      checkFigure(fc, q.tracing, [...p, 'tracing']);
      checkMarks(fc, q.tracing.marks, [...p, 'tracing', 'marks'], 'Mark');
    }
  });

  checkReferences(fc, data);
  checkReview(fc, data);
  const body = m[2];
  const headerLines = m[1].split('\n').length + 2;
  for (const h of ['Definition', 'Key features', 'Clinical significance', "Don't confuse with", 'Pearls & pitfalls']) {
    if (!new RegExp(`^##\\s+${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'mi').test(body)) {
      report('warning', file, headerLines, `The page has no “## ${h}” section. Every tutorial uses the same headings so learners know where to look.`);
    }
  }

  // Citations: every [n] must point at a reference, and every reference should be cited.
  const refCount = Array.isArray(data.references) ? data.references.length : 0;
  const cited = new Set();
  body.split('\n').forEach((line, k) => {
    for (const n of citations(line)) {
      cited.add(n);
      if (n < 1 || n > refCount) report('error', file, headerLines + k, `The citation [${n}] points at reference ${n}, but the page lists only ${refCount}. Number citations from 1 in the order of the “references:” list.`);
    }
  });
  const inHeader = JSON.stringify([data.objectives, data.examples, data.compare, data.identify, data.quiz]);
  for (const n of citations(inHeader)) {
    cited.add(n);
    if (n < 1 || n > refCount) fc.error(['references'], `A citation [${n}] in the examples, comparisons, exercises or quiz points at reference ${n}, but the page lists only ${refCount}.`);
  }
  for (let n = 1; n <= refCount; n++) if (!cited.has(n)) fc.warn(['references', n - 1], `Reference ${n} is never cited. Cite it in the text as [${n}], or remove it.`);
}

/* ------------------------------------------------------------------------------ questions */

const Q_FIELDS = ['id', 'version', 'tier', 'modes', 'pattern', 'atlas', 'tracing', 'stem', 'choices', 'takeaway', 'explanation', 'reveal', 'references', 'author', 'reviewer', 'reviewed', 'review_date', 'changelog'];
const TRACING_FIELDS = ['source', 'scenario', 'seed', 'engine_version', 'montage', 'start', 'timebase', 'clip'];
const CHOICE_FIELDS = ['id', 'text', 'correct', 'why_not'];
const REVEAL_FIELDS = ['start', 'end', 'label', 'channels'];

const qDir = join(CONTENT, 'questions');
const qIds = new Map();
for (const name of existsSync(qDir) ? readdirSync(qDir) : []) {
  const file = join(qDir, name);
  if (!/\.ya?ml$/.test(name)) {
    report('warning', file, 1, `“${name}” is in the questions folder but is not a .yaml file, so it is ignored.`);
    continue;
  }
  const { fc, data } = parseYaml(file, readFileSync(file, 'utf8').replace(/^﻿/, ''));
  if (!data) continue;
  if (typeof data !== 'object' || Array.isArray(data)) {
    fc.error([], 'A question file must be a list of “field: value” lines. See docs/question-template.yaml.');
    continue;
  }
  checkUnknownFields(fc, data, Q_FIELDS, [], 'the question');
  const expected = basename(name).replace(/\.ya?ml$/, '');
  if (!/^q-[a-z0-9]+(-[a-z0-9]+)*$/.test(String(data.id ?? ''))) fc.error(['id'], `The question id “${data.id ?? ''}” should look like “q-pdr-0001”: “q-”, then lower-case letters, digits and hyphens.`);
  else if (data.id !== expected) fc.error(['id'], `The id “${data.id}” must match the file name. Rename the file to “${data.id}.yaml” or change the id to “${expected}”.`);
  if (data.id) {
    if (qIds.has(data.id)) fc.error(['id'], `Another question (${qIds.get(data.id)}) already uses the id “${data.id}”.`);
    qIds.set(data.id, name);
  }
  if (!Number.isInteger(data.version) || data.version < 1) fc.error(['version'], 'The version must be a whole number starting at 1. Increase it by one whenever you change the answer or the tracing, so past results are not silently changed.');
  if (!TIERS.includes(data.tier)) fc.error(['tier'], `The tier must be “resident” or “fellow”${data.tier ? `, but it says “${data.tier}”` : ''}.${suggest(data.tier, TIERS)}`);
  const modes = Array.isArray(data.modes) ? data.modes : [];
  if (modes.length === 0) fc.error(['modes'], `List at least one quiz mode in “modes:”, for example [name-that-pattern, exam]. Allowed: ${list(MODES)}.`);
  modes.forEach((mo, i) => !MODES.includes(mo) && fc.error(['modes', i], `“${mo}” is not a quiz mode. Allowed: ${list(MODES)}.${suggest(mo, MODES)}`));
  checkDexId(fc, ['pattern'], data.pattern, 'The pattern (the correct answer)');
  if (data.atlas !== undefined) checkDexId(fc, ['atlas'], data.atlas, 'The linked atlas page');

  const t = data.tracing;
  if (!t || typeof t !== 'object') fc.error(['tracing'], 'The question has no “tracing:” block, so there is nothing for the learner to read.');
  else {
    checkUnknownFields(fc, t, TRACING_FIELDS, ['tracing'], 'the tracing block');
    if (t.source === 'synthetic') {
      checkExampleTracing(fc, t, ['tracing']);
      if (t.montage === undefined) fc.error(['tracing', 'montage'], 'Choose the montage the learner first sees, for example “montage: longitudinal-bipolar”.');
      if (t.start === undefined) fc.error(['tracing', 'start'], 'Give the start time of the page in seconds, for example “start: 12”.');
      if (String(t.engine_version ?? '') !== registry.engineVersion) {
        fc.warn(['tracing', 'engine_version'], `This tracing was checked with engine version “${t.engine_version ?? 'unknown'}”, but the site now uses ${registry.engineVersion}. The tracing may look different: a reviewer should look at it again and then update engine_version.`);
      }
    } else if (t.source === 'clip') {
      if (!isText(t.clip)) fc.error(['tracing', 'clip'], 'A clip-based question needs “clip:” with the clip id.');
      fc.warn(['tracing', 'source'], 'Real-EEG clips arrive in Phase 1; this question cannot be shown until its clip exists.');
    } else fc.error(['tracing', 'source'], 'The tracing source must be “synthetic” or “clip”.');
  }

  requireText(fc, data, 'stem', 'The question stem');
  const choices = Array.isArray(data.choices) ? data.choices : [];
  if (choices.length < 2 || choices.length > 5) fc.error(['choices'], `A question needs 2 to 5 answer choices; this one has ${choices.length}.`);
  const seenChoice = new Set();
  let correct = 0;
  choices.forEach((c, i) => {
    const p = ['choices', i];
    checkUnknownFields(fc, c, CHOICE_FIELDS, p, `choice ${i + 1}`);
    if (!/^[a-e]$/.test(String(c?.id ?? ''))) fc.error([...p, 'id'], `Choice ${i + 1} needs an id from a to e.`);
    else if (seenChoice.has(c.id)) fc.error([...p, 'id'], `Two choices use the id “${c.id}”.`);
    seenChoice.add(c?.id);
    requireText(fc, c, 'text', `The text of choice ${i + 1}`, p);
    if (c?.correct === true) correct++;
    else if (c?.correct !== undefined && c?.correct !== false) fc.error([...p, 'correct'], `“correct” must be true or false (without quotes) in choice ${i + 1}.`);
    if ((c?.correct === false || c?.correct === undefined) && !isText(c?.why_not)) fc.error([...p, 'why_not'], `Choice ${c?.id ?? i + 1} (“${c?.text ?? ''}”) is a wrong answer, so it needs a “why_not:” note explaining why.`);
  });
  if (choices.length && correct !== 1) fc.error(['choices'], `Exactly one choice must have “correct: true”; this question has ${correct}.`);

  if (requireText(fc, data, 'takeaway', 'The one-line takeaway') && data.takeaway.length > 160) {
    fc.warn(['takeaway'], `The takeaway is ${data.takeaway.length} characters; keep it under 160 so it reads as one line.`);
  }
  requireText(fc, data, 'explanation', 'The detailed explanation');
  (Array.isArray(data.reveal) ? data.reveal : []).forEach((r, i) => {
    const p = ['reveal', i];
    checkUnknownFields(fc, r, REVEAL_FIELDS, p, `reveal mark ${i + 1}`);
    if (!(typeof r.start === 'number' && typeof r.end === 'number' && r.end > r.start)) fc.error(p, `Reveal mark ${i + 1} needs numbers “start” and “end” in seconds, with end after start.`);
    if (!isText(r.label)) fc.error([...p, 'label'], `Reveal mark ${i + 1} needs a short “label”.`);
    (r.channels ?? []).forEach((ch, k) => {
      const parts = String(ch).split('-');
      if (parts.length < 1 || parts.length > 2 || !parts.every((x) => ELECTRODES.has(x))) {
        fc.error([...p, 'channels', k], `“${ch}” is not a channel name. Write channels like “Fp1-F7” or “O1-A1”.`);
      }
    });
  });
  checkReferences(fc, data);
  checkReview(fc, data);
}

/* ------------------------------------------------------------------------------ review EEGs */
// The report form (report.yaml) and one case per tutorial (cases/<tutorial id>.yaml).
// tests/unit/review-cases.test.ts also checks each answer key against its recording.

const reportFile = join(CONTENT, 'report.yaml');
const reportQuestions = new Map();
const findPatterns = new Set();
if (existsSync(reportFile)) {
  const { fc, data } = parseYaml(reportFile, readFileSync(reportFile, 'utf8'));
  if (data) {
    const HEADINGS = ['history', 'technical', 'description', 'impression', 'correlation'];
    const checkUnlock = (u, path, what) => {
      if (u === undefined) return;
      if (!Array.isArray(u)) return fc.error(path, `“unlock” for ${what} should be a list of Dex ids, like [vertex-wave].`);
      u.forEach((id, k) => !dexIds.has(id) && fc.error([...path, k], `${what} unlocks with “${id}”, which is not a Dex id.${suggest(String(id), [...dexIds])}`));
    };
    (data.sections ?? []).forEach((sec, i) => {
      const p = ['sections', i];
      requireText(fc, sec, 'id', `Report section ${i + 1}'s id`, p);
      requireText(fc, sec, 'title', `Report section ${i + 1}'s title`, p);
      if (!HEADINGS.includes(sec.heading)) fc.error([...p, 'heading'], `Report section “${sec.id}” needs a “heading:” of ${list(HEADINGS)}.`);
      (sec.questions ?? []).forEach((q, j) => {
        const qp = [...p, 'questions', j];
        if (!q.id) return fc.error(qp, `Question ${j + 1} of section “${sec.id}” needs an “id”.`);
        if (reportQuestions.has(q.id)) fc.error([...qp, 'id'], `The question id “${q.id}” is used twice. Each question needs its own id.`);
        reportQuestions.set(q.id, q);
        requireText(fc, q, 'prompt', `Question “${q.id}”'s prompt`, qp);
        requireText(fc, q, 'explain', `Question “${q.id}”'s teaching note (explain)`, qp);
        if (q.type !== 'single' && q.type !== 'multi') fc.error([...qp, 'type'], `Question “${q.id}” needs “type: single” (one answer) or “type: multi” (choose all that apply).`);
        checkUnlock(q.unlock, [...qp, 'unlock'], `question “${q.id}”`);
        const ids = new Set();
        (q.options ?? []).forEach((o, k) => {
          const op = [...qp, 'options', k];
          if (o.id === undefined || o.id === '') return fc.error(op, `Option ${k + 1} of question “${q.id}” needs an “id”.`);
          if (ids.has(String(o.id))) fc.error([...op, 'id'], `Question “${q.id}” has two options with the id “${o.id}”.`);
          ids.add(String(o.id));
          requireText(fc, o, 'text', `Option “${o.id}” of question “${q.id}”`, op);
          checkUnlock(o.unlock, [...op, 'unlock'], `option “${o.id}” of question “${q.id}”`);
          if (q.type === 'single' && (o.unlock || o.exclusive)) fc.error(op, `Question “${q.id}” is single choice, so its options cannot have “unlock” or “exclusive”: put the unlock on the question.`);
        });
        if (ids.size < 2) fc.error([...qp, 'options'], `Question “${q.id}” needs at least two options.`);
      });
    });
    (data.find ?? []).forEach((r, i) => {
      const p = ['find', i];
      if (!dexIds.has(r.pattern)) fc.error([...p, 'pattern'], `Find task ${i + 1} is for “${r.pattern}”, which is not a Dex id.${suggest(String(r.pattern), [...dexIds])}`);
      findPatterns.add(r.pattern);
      requireText(fc, r, 'mark', `Find task “${r.pattern}”'s mark name`, p);
      requireText(fc, r, 'prompt', `Find task “${r.pattern}”'s prompt`, p);
      if (!(Number.isInteger(r.count) && r.count >= 1)) fc.error([...p, 'count'], `Find task “${r.pattern}” needs a “count” of 1 or more.`);
      if (r.count > 1 && !String(r.prompt ?? '').includes('{n}')) fc.warn([...p, 'prompt'], `Find task “${r.pattern}” asks for ${r.count}: write {n} in its prompt where the number goes (a recording may have fewer).`);
    });
    checkReferences(fc, data);
    checkReview(fc, data);
  }
}

const caseDir = join(CONTENT, 'cases');
const caseIds = new Set();
for (const name of existsSync(caseDir) ? readdirSync(caseDir) : []) {
  const file = join(caseDir, name);
  if (!/\.ya?ml$/.test(name)) {
    report('warning', file, 1, `“${name}” is in the cases folder but is not a .yaml file, so it is ignored.`);
    continue;
  }
  const { fc, data } = parseYaml(file, readFileSync(file, 'utf8'));
  if (!data) continue;
  checkUnknownFields(fc, data, ['id', 'title', 'recording', 'history', 'summary', 'technical_note', 'prior', 'answers', 'notes', 'tour', 'pitfalls', 'find', 'references', 'author', 'reviewer', 'reviewed', 'review_date']);
  if (!dexIds.has(data.id)) fc.error(['id'], `The case id “${data.id}” must be the Dex id of the tutorial it closes.${suggest(String(data.id), [...dexIds])}`);
  else if (name.replace(/\.ya?ml$/, '') !== data.id) fc.error(['id'], `The file is called “${name}” but its id is “${data.id}”. Rename the file to “${data.id}.yaml”.`);
  caseIds.add(data.id);
  requireText(fc, data, 'title', 'The case title');
  requireText(fc, data, 'history', 'The clinical history');
  requireText(fc, data, 'summary', 'The report history (summary: one or two sentences for the written report)');
  const STATES = ['awake-ec', 'awake-eo', 'drowsy', 'n2', 'n3'];
  if (data.tour !== undefined && !Array.isArray(data.tour)) fc.error(['tour'], 'The guided read (tour) should be a list of steps, each with “at”, “title” and “text”.');
  (Array.isArray(data.tour) ? data.tour : []).forEach((st, k) => {
    const p = ['tour', k];
    requireText(fc, st, 'title', `Tour step ${k + 1}'s title`, p);
    requireText(fc, st, 'text', `Tour step ${k + 1}'s text`, p);
    const at = st.at ?? {};
    const kinds = ['t', 'pattern', 'state'].filter((x) => at[x] !== undefined);
    if (kinds.length !== 1) fc.error([...p, 'at'], `Tour step ${k + 1} needs “at:” with exactly one of t (seconds), pattern (with n) or state.`);
    if (at.t !== undefined && !(typeof at.t === 'number' && at.t >= 0)) fc.error([...p, 'at', 't'], `Tour step ${k + 1}: “t” is a time in seconds from the start.`);
    if (at.state !== undefined && !STATES.includes(at.state)) fc.error([...p, 'at', 'state'], `Tour step ${k + 1}: the state “${at.state}” should be one of ${list(STATES)}.`);
    if (at.n !== undefined && !(Number.isInteger(at.n) && at.n >= 1)) fc.error([...p, 'at', 'n'], `Tour step ${k + 1}: “n” counts examples from 1.`);
  });
  if (data.pitfalls !== undefined && !Array.isArray(data.pitfalls)) fc.error(['pitfalls'], 'The pitfalls should be a list of sentences.');
  const rec = data.recording ?? {};
  if (!registry.caseScenarios.includes(rec.scenario)) fc.error(['recording', 'scenario'], `The recording “${rec.scenario}” is not a review-case recording. Choose one of ${list(registry.caseScenarios)}.${suggest(String(rec.scenario), registry.caseScenarios)}`);
  if (!Number.isInteger(rec.seed)) fc.error(['recording', 'seed'], 'The recording needs a whole-number “seed”.');
  const answers = data.answers ?? {};
  for (const [qid, q] of reportQuestions) {
    const a = answers[qid];
    if (a === undefined) {
      fc.error(['answers'], `The answer to “${qid}” is missing. Every question needs an answer, even if it is locked for some learners.`);
      continue;
    }
    const given = (Array.isArray(a) ? a : [a]).map(String);
    if (q.type === 'single' && given.length !== 1) fc.error(['answers', qid], `“${qid}” is single choice: give exactly one answer.`);
    const opts = (q.options ?? []).map((o) => String(o.id));
    for (const g of given) if (!opts.includes(g)) fc.error(['answers', qid], `“${g}” is not an option of “${qid}”. Choose from ${list(opts)}.${suggest(g, opts)}`);
  }
  for (const k of Object.keys(answers)) if (!reportQuestions.has(k)) fc.error(['answers', k], `“${k}” is not a question in the report form.${suggest(k, [...reportQuestions.keys()])}`);
  for (const k of Object.keys(data.notes ?? {})) if (!reportQuestions.has(k)) fc.error(['notes', k], `The note “${k}” is not for a question in the report form.${suggest(k, [...reportQuestions.keys()])}`);
  for (const k of Object.keys(data.find ?? {})) if (!findPatterns.has(k)) fc.error(['find', k], `“${k}” has no find task in the report form.`);
  checkReview(fc, data);
}

/* ------------------------------------------------------------------------------ output */

const errors = problems.filter((p) => p.level === 'error');
const warnings = problems.filter((p) => p.level === 'warning');
const gh = process.env.GITHUB_ACTIONS === 'true';
const esc = (s) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

for (const p of problems) {
  const text = p.hint ? `${p.message} ${p.hint}` : p.message;
  if (gh) console.log(`::${p.level} file=${p.file},line=${p.line},title=Electrodex content check::${esc(text)}`);
  else console.log(`${p.level === 'error' ? '✗ Problem' : '! Note   '}  ${p.file}:${p.line}\n           ${text}\n`);
}

const counts = `${errors.length} problem${errors.length === 1 ? '' : 's'}, ${warnings.length} note${warnings.length === 1 ? '' : 's'}`;
console.log(errors.length ? `\nContent check failed: ${counts}. Fix the problems above and save again.` : `\nContent check passed (${counts}).`);

if (gh && process.env.GITHUB_STEP_SUMMARY) {
  const rows = problems.map((p) => `| ${p.level === 'error' ? '❌ Problem' : 'ℹ️ Note'} | \`${p.file}\` line ${p.line} | ${(p.hint ? `${p.message} ${p.hint}` : p.message).replace(/\|/g, '\\|')} |`);
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `## Electrodex content check\n\n${errors.length ? '**Some files need fixing before this can be merged.**' : '**All content files are valid.**'} (${counts})\n\n` +
      (rows.length ? `| | Where | What to do |\n|---|---|---|\n${rows.join('\n')}\n` : ''),
  );
}

process.exit(errors.length ? 1 : 0);
