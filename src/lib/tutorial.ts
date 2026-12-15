/**
 * Build-time helpers for the Dex tutorials (src/pages/dex/[id].astro).
 *
 *  - Markdown with numbered citations: "[1]", "[1, 3]" or "[2–4]" in the text become superscript
 *    links to the page's reference list.
 *  - The page body is split into one tutorial step per "## " section.
 *  - Tracing figures: a few channels of real signal-engine output, drawn as SVG at build time,
 *    with labelled marks (from the engine's ground truth or written by hand), the
 *    technologist's notes, and the target spans for "find it on the tracing" exercises.
 */
import { Marked } from 'marked';
import { applyFilters } from '../engine/filters';
import { applyMontage, getMontage, montageChannels } from '../engine/montage';
import { synthesize } from '../engine/synth';
import type { Recording } from '../engine/types';
import { regionVar } from '../components/station/regions';
import { url } from './url';

/* ------------------------------------------------------------------ Markdown + citations */

const md = new Marked({ gfm: true, breaks: false });

/** Expand "1, 3" or "2–4" into [1, 3] or [2, 3, 4]. */
export function citationNumbers(inner: string): number[] {
  const out: number[] = [];
  for (const part of inner.split(',')) {
    const m = /^\s*(\d+)\s*(?:[–-]\s*(\d+))?\s*$/.exec(part);
    if (!m) return [];
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let k = a; k <= b; k++) out.push(k);
  }
  return out;
}

const CITE = /\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g;

/** Every reference number cited in a piece of Markdown (for the validator and step footnotes). */
export function citedIn(text: string): number[] {
  const set = new Set<number>();
  for (const m of text.matchAll(CITE)) citationNumbers(m[1]).forEach((n) => set.add(n));
  return [...set].sort((a, b) => a - b);
}

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function linkCitations(html: string, refs: string[]): string {
  // Only outside tags: split on tags and touch the text runs.
  return html
    .split(/(<[^>]+>)/)
    .map((part) =>
      part.startsWith('<')
        ? part
        : part.replace(CITE, (whole, inner: string) => {
            const nums = citationNumbers(inner);
            if (!nums.length || nums.some((n) => n < 1 || n > refs.length)) return whole;
            const links = nums.map((n) => `<a href="#ref-${n}" data-cite="${n}" title="${attr(refs[n - 1])}">${n}</a>`).join(',');
            return `<sup class="cite">[${links}]</sup>`;
          }),
    )
    .join('');
}

/** Markdown block → HTML, with citation links. */
export function renderMarkdown(text: string, refs: string[]): string {
  return linkCitations(md.parse(text ?? '') as string, refs);
}

/** Markdown inline (no wrapping paragraph) → HTML, with citation links. */
export function renderInline(text: string, refs: string[]): string {
  return linkCitations(md.parseInline(text ?? '') as string, refs);
}

export interface BodySection {
  title: string;
  slug: string;
  html: string;
  cites: number[];
}

/** Split a page body on its "## " headings: one tutorial step per section. */
export function bodySections(body: string, refs: string[]): BodySection[] {
  const parts = body.replace(/\r\n/g, '\n').split(/^##\s+/m).slice(1);
  return parts.map((p) => {
    const nl = p.indexOf('\n');
    const title = (nl < 0 ? p : p.slice(0, nl)).trim();
    const text = nl < 0 ? '' : p.slice(nl + 1);
    return {
      title,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      html: renderMarkdown(text, refs),
      cites: citedIn(text),
    };
  });
}

/* ------------------------------------------------------------------ Tracing figures */

export interface MarkSpec {
  start: number;
  end: number;
  label: string;
  channels?: string[];
}

export interface FigureSpec {
  scenario: string;
  seed: number;
  montage?: string;
  /** Seconds from the start of the recording. */
  start: number;
  /** Length shown (default 10 s). */
  seconds?: number;
  /** Channels shown, in order (default: the montage's first 8 scalp channels). */
  channels?: string[];
  /** µV/mm (default 7). */
  sensitivity?: number;
  lff?: number;
  hff?: number;
  /** Show the technologist's notes under the tracing (default true; exercises default false). */
  notes?: boolean;
  /** Patterns the "auto" marks show (default: the page's own). */
  mark_patterns?: string[];
  /** "auto": the engine's ground-truth marks for `pattern` in this window; or marks by hand. */
  marks?: 'auto' | MarkSpec[];
}

export interface FigureRow {
  label: string;
  color: string;
  path: string;
  electrodes: string[];
}

export interface FigureMark {
  t0: number;
  t1: number;
  label: string;
  /** Rows the mark covers (indices into rows); empty = all rows. */
  rows: number[];
}

export interface Figure {
  start: number;
  seconds: number;
  rowH: number;
  rows: FigureRow[];
  marks: FigureMark[];
  notes: Array<{ t: number; text: string }>;
  meta: string;
  stationHref: string;
  /** Plain description for screen readers. */
  alt: string;
}

/** Width of the SVG view box per second (1 unit per drawn point at 128 points per second). */
export const UNITS_PER_SECOND = 128;
const ROW_H = 30;
const MM_PX = 3.7795;

const recCache = new Map<string, Recording>();
function recording(scenario: string, seed: number): Recording {
  const key = `${scenario}:${seed}`;
  let r = recCache.get(key);
  if (!r) {
    r = synthesize(scenario, seed);
    recCache.set(key, r);
  }
  return r;
}

const derivedCache = new Map<string, Float32Array[]>();

function labelColor(label: string): string {
  const first = label.split('-')[0];
  return `var(${regionVar(first)})`;
}

/** Rows (by index) whose electrodes include any of `electrodes`. */
function rowsTouching(rows: FigureRow[], electrodes: string[] | undefined): number[] {
  if (!electrodes || electrodes.length === 0) return [];
  const set = new Set(electrodes);
  return rows.map((r, i) => (r.electrodes.some((e) => set.has(e)) ? i : -1)).filter((i) => i >= 0);
}

/** Rows (by index) named in `channels`. */
function rowsNamed(rows: FigureRow[], channels: string[] | undefined): number[] {
  if (!channels || channels.length === 0) return [];
  return rows.map((r, i) => (channels.includes(r.label) ? i : -1)).filter((i) => i >= 0);
}

/** Ground-truth marks of `pattern` that overlap a window. "Blocked" marks are kept only if asked. */
export function groundTruth(spec: FigureSpec, pattern: string, keepBlocked = true) {
  const rec = recording(spec.scenario, spec.seed);
  const t0 = spec.start;
  const t1 = spec.start + (spec.seconds ?? 10);
  return rec.annotations.filter(
    (a) => a.pattern === pattern && a.end > t0 + 0.1 && a.start < t1 - 0.1 && (keepBlocked || !/blocked/i.test(a.label)),
  );
}

export function buildFigure(spec: FigureSpec, pattern: string): Figure {
  const rec = recording(spec.scenario, spec.seed);
  const montageId = spec.montage ?? 'longitudinal-bipolar';
  const m = getMontage(montageId);
  const all = montageChannels(m);
  const seconds = spec.seconds ?? 10;
  const sens = spec.sensitivity ?? 7;
  const lff = spec.lff ?? 1;
  const hff = spec.hff ?? 35;
  const wanted = spec.channels ?? all.filter((c) => !c.aux).slice(0, 8).map((c) => c.label);

  const key = `${spec.scenario}:${spec.seed}:${montageId}:${lff}:${hff}`;
  let data = derivedCache.get(key);
  if (!data) {
    const raw = applyMontage(rec, m);
    data = raw.map((x, i) => (x ? (all[i].marker ? x : applyFilters(x, { lff: all[i].aux ? 0.5 : lff, hff, notch: 60 }, rec.fs)) : new Float32Array(0)));
    derivedCache.set(key, data);
  }

  const uvPerPx = sens / MM_PX;
  const step = Math.max(1, Math.round(rec.fs / UNITS_PER_SECOND));
  const i0 = Math.round(spec.start * rec.fs);
  const count = Math.round(seconds * rec.fs);
  const rows: FigureRow[] = wanted.map((label, r) => {
    const idx = all.findIndex((c) => c.label === label);
    if (idx < 0) throw new Error(`Channel ${label} is not in the ${montageId} montage`);
    const ch = all[idx];
    const x = data![idx];
    const mid = r * ROW_H + ROW_H / 2;
    const isMarker = !!ch.marker;
    const scale = ch.aux && !isMarker ? uvPerPx * 6 : uvPerPx;
    let prevY = 0;
    let d = '';
    for (let k = 0, j = 0; k <= count; k += step, j++) {
      const v = x[i0 + k] ?? 0;
      // EEG convention: negative is up. SVG y grows downward, so +µV → +y.
      const off = isMarker ? (v > 0.5 ? -ROW_H * 0.3 : ROW_H * 0.3) : Math.max(-ROW_H * 1.6, Math.min(ROW_H * 1.6, v / scale));
      const y = Math.round((mid + off) * 10) / 10;
      if (j === 0) d = `M0 ${y}`;
      else d += `l${(UNITS_PER_SECOND * step) / rec.fs === 1 ? '1' : ((UNITS_PER_SECOND * step) / rec.fs).toFixed(2)} ${(Math.round((y - prevY) * 10) / 10).toString()}`;
      prevY = y;
    }
    // Bipolar rows belong to both inputs; referential rows (ear, Cz, average, Laplacian) to input 1 only.
    const electrodes = montageId.endsWith('bipolar') ? [...ch.input1, ...ch.input2] : [...ch.input1];
    return { label, color: ch.aux ? 'var(--ink-2)' : labelColor(label), path: d, electrodes };
  });

  const clip = (a: number, b: number) => ({ t0: Math.max(0, a - spec.start), t1: Math.min(seconds, b - spec.start) });
  let marks: FigureMark[] = [];
  if (spec.marks === 'auto') {
    marks = (spec.mark_patterns ?? [pattern]).flatMap((pt) => groundTruth(spec, pt)).sort((a, b) => a.start - b.start).map((a) => ({ ...clip(a.start, a.end), label: a.label, rows: rowsTouching(rows, a.electrodes) }));
  } else if (Array.isArray(spec.marks)) {
    marks = spec.marks.map((mk) => ({ ...clip(mk.start, mk.end), label: mk.label, rows: rowsNamed(rows, mk.channels) }));
  }

  const notes = spec.notes === false ? [] : rec.notes.filter((n) => n.t >= spec.start && n.t < spec.start + seconds).map((n) => ({ t: n.t - spec.start, text: n.text }));
  const q = new URLSearchParams({ scenario: spec.scenario, seed: String(spec.seed), montage: montageId, t: String(spec.start) });
  return {
    start: spec.start,
    seconds,
    rowH: ROW_H,
    rows,
    marks,
    notes,
    meta: `${m.short} · ${sens} µV/mm · LFF ${lff} Hz · HFF ${hff} Hz · ${seconds} s · ${spec.start}–${spec.start + seconds} s of the recording`,
    stationHref: `${url('station/')}?${q}`,
    alt: `${seconds} seconds of EEG, ${m.label}, channels ${wanted.join(', ')}${notes.length ? `. Technologist's notes: ${notes.map((n) => `${n.text} at ${n.t.toFixed(0)} s`).join('; ')}` : ''}${marks.length ? `. Marked: ${marks.map((mk) => `${mk.label === '?' ? 'a boxed wave' : mk.label} from ${mk.t0.toFixed(1)} to ${mk.t1.toFixed(1)} s${mk.rows.length ? ` in ${mk.rows.map((r) => rows[r].label).join(', ')}` : ''}`).join('; ')}` : ''}.`,
  };
}

/* ------------------------------------------------------------------ Exercise targets */

export interface TargetSpec {
  /** Use the engine's ground truth for this Dex pattern (default: the page's own). */
  pattern?: string;
  /** Or spans written by hand (seconds of the recording). */
  spans?: MarkSpec[];
}

export interface Target {
  t0: number;
  t1: number;
  label: string;
  rows: number[];
}

/** Target spans of a "find it" exercise, relative to the figure window. */
export function buildTargets(spec: FigureSpec, fig: Figure, target: TargetSpec | undefined, pagePattern: string): Target[] {
  const clip = (a: number, b: number) => ({ t0: Math.max(0, a - spec.start), t1: Math.min(fig.seconds, b - spec.start) });
  if (target?.spans?.length) {
    return target.spans.map((s) => ({ ...clip(s.start, s.end), label: s.label, rows: rowsNamed(fig.rows, s.channels) }));
  }
  return groundTruth(spec, target?.pattern ?? pagePattern, false).map((a) => ({ ...clip(a.start, a.end), label: a.label, rows: rowsTouching(fig.rows, a.electrodes) }));
}
