import { markColorVar, type MarkColor } from './markColors';
import type { DerivedChannel } from '../../engine/pipeline';
import type { Annotation } from '../../engine/types';
import { clockAt, fmtClock } from '../../lib/clock';
import { cssVar } from './regions';

/** CSS pixels per millimetre (CSS reference pixel: 96 per inch). */
export const PX_PER_MM = 96 / 25.4;

/** Auxiliary channels (EKG) are drawn at this many times the scalp µV/mm. */
export const AUX_GAIN = 15;

/** Ruler band: the date/time stamp (an HTML overlay) on top, second ticks below. */
export const STAMP_H = 28;
export const TICKS_H = 18;
export const RULER_H = STAMP_H + TICKS_H;
/**
 * Event strip along the bottom of the tracing: the technologist's notes ("Eyes open", "HV start",
 * drawn here) and the reader's marks (chips, EventBar.tsx) share it, so there is one strip, not two.
 */
export const EVENTS_H = 22;

export interface Layout {
  width: number;
  height: number;
  /** Baseline y (CSS px) per channel. */
  rows: number[];
  rowH: number;
}

/** Vertical layout: equal rows with half-row gaps between montage chains. */
export function layoutRows(channels: DerivedChannel[], width: number, height: number): Layout {
  const gaps = channels.reduce((g, c, i) => g + (i > 0 && c.group !== channels[i - 1].group ? 1 : 0), 0);
  const usable = height - RULER_H - EVENTS_H - 8;
  const rowH = usable / (channels.length + gaps * 0.45);
  const rows: number[] = [];
  let y = RULER_H + rowH / 2 + 4;
  channels.forEach((c, i) => {
    if (i > 0 && c.group !== channels[i - 1].group) y += rowH * 0.45;
    rows.push(y);
    y += rowH;
  });
  return { width, height, rows, rowH };
}

export interface DrawState {
  channels: DerivedChannel[];
  data: Float32Array[];
  fs: number;
  /** Page start (s) and length (s). */
  t0: number;
  seconds: number;
  /** µV per mm. */
  sensitivity: number;
  highlight: Set<number>;
  annotations: Annotation[] | null;
  /** Channel indices relevant to each annotation (for the reveal outline). */
  annotationRows?: number[][];
  /** Wall-clock start of the recording (epoch ms), for the ruler labels. */
  clockStart: number;
  /** Sleep/wake stage segments on the page (Reveal), labelled on the ruler. */
  stages?: Array<{ start: number; end: number; label: string }> | null;
  /** Draw 0.2 s time-grid lines as well as the 1 s lines. */
  fineGrid?: boolean;
  /** Draw horizontal amplitude lines every 5 mm. */
  ampGrid?: boolean;
  /** The reader's marks (s), drawn as violet lines with a name tag. */
  events?: Array<{ id?: string; t: number; label: string; color?: MarkColor }>;
  /** The mark under the pointer, or else the selected one: drawn solid and thicker. */
  hoverEvent?: string | null;
  /** The technologist's notes (always shown): a dotted line and a tag in the event strip. */
  notes?: Array<{ t: number; text: string }>;
  /**
   * The spike detector's findings: a fine line, a tag in the event strip and a small triangle on
   * each channel it was found in (channels named as in the longitudinal bipolar montage).
   */
  spikes?: Array<{ t: number; label: string; channels: string[] }>;
}

function setupCanvas(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const W = Math.round(w * dpr);
  const H = Math.round(h * dpr);
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}

/** Draw grid, ruler, traces and (optionally) the reveal overlay. */
export function drawTraces(canvas: HTMLCanvasElement, L: Layout, s: DrawState): void {
  const ctx = setupCanvas(canvas, L.width, L.height);
  const { width: w, height: h } = L;
  const pxPerSec = w / s.seconds;
  const pxPerUv = PX_PER_MM / s.sensitivity;

  // Background
  ctx.fillStyle = cssVar('--viewer-bg');
  ctx.fillRect(0, 0, w, h);

  // Amplitude grid: horizontal lines every 5 mm (= 5 × sensitivity µV), only if asked for.
  ctx.lineWidth = 1;
  ctx.strokeStyle = cssVar('--grid-minor');
  ctx.beginPath();
  if (s.ampGrid) {
    for (let y = RULER_H + 0.5; y < h; y += 5 * PX_PER_MM) {
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(w, Math.round(y) + 0.5);
    }
  }
  // Grid lines and ruler labels sit on whole seconds of the recording: a page at a paper speed
  // can start part-way through a second.
  const eps = 1e-6;
  const tEnd = s.t0 + s.seconds;
  const xAt = (t: number) => (t - s.t0) * pxPerSec;
  const wholeSecs: number[] = [];
  for (let t = Math.ceil(s.t0 - eps); t < tEnd - eps; t++) wholeSecs.push(t);
  const innerSecs = wholeSecs.filter((t) => t > s.t0 + eps);
  // Time grid: 0.2 s minor lines, only if asked for.
  if (s.fineGrid) {
    for (let k = Math.ceil((s.t0 - eps) * 5); k <= (tEnd + eps) * 5; k++) {
      if (k % 5 === 0) continue;
      const x = Math.round(xAt(k / 5)) + 0.5;
      ctx.moveTo(x, RULER_H);
      ctx.lineTo(x, h);
    }
  }
  ctx.stroke();
  // 1 s major lines.
  ctx.strokeStyle = cssVar('--grid-second');
  ctx.beginPath();
  for (const t of innerSecs) {
    const x = Math.round(xAt(t)) + 0.5;
    ctx.moveTo(x, RULER_H);
    ctx.lineTo(x, h);
  }
  ctx.stroke();

  // Ruler: a chrome strip. The top part holds the date/time stamp (HTML, centred); the bottom
  // part has a tick and a clock label for every second.
  ctx.fillStyle = cssVar('--face');
  ctx.fillRect(0, 0, w, RULER_H);
  ctx.strokeStyle = cssVar('--lo');
  ctx.beginPath();
  ctx.moveTo(0, STAMP_H + 0.5);
  ctx.lineTo(w, STAMP_H + 0.5);
  ctx.stroke();
  ctx.strokeStyle = cssVar('--lo');
  ctx.beginPath();
  for (const t of innerSecs) {
    const x = Math.round(xAt(t)) + 0.5;
    ctx.moveTo(x, STAMP_H + TICKS_H - 6);
    ctx.lineTo(x, STAMP_H + TICKS_H);
  }
  ctx.stroke();
  ctx.fillStyle = cssVar('--ink');
  ctx.font = `400 11px ${cssVar('--font-mono') || 'monospace'}`;
  ctx.textBaseline = 'middle';
  // Full clock time every 5 s (and at the page start); seconds only in between, skipped where
  // they would run into a neighbouring label on a narrow tracing.
  const labels = wholeSecs.map((t, k) => {
    const c = clockAt(s.clockStart, t);
    const full = k === 0 || c.getSeconds() % 5 === 0;
    const text = full ? fmtClock(c) : String(c.getSeconds()).padStart(2, '0');
    const x = xAt(t) + 4;
    return { text, full, x, right: x + ctx.measureText(text).width };
  });
  let lastRight = -Infinity;
  labels.forEach((l, k) => {
    const nextFull = labels.slice(k + 1).find((n) => n.full);
    const fits = l.x >= lastRight + 6 && (!nextFull || l.right <= nextFull.x - 6);
    if (!l.full && !fits) return;
    if (l.full && l.x < lastRight + 6) return; // two full labels too close: keep the first
    ctx.fillText(l.text, l.x, STAMP_H + TICKS_H / 2 + 1);
    lastRight = l.right;
  });
  ctx.strokeStyle = cssVar('--lo2');
  ctx.beginPath();
  ctx.moveTo(0, RULER_H + 0.5);
  ctx.lineTo(w, RULER_H + 0.5);
  ctx.stroke();

  // Reveal overlay (under the traces)
  if (s.annotations) drawReveal(ctx, L, s, pxPerSec);
  if (s.stages) drawStages(ctx, L, s, pxPerSec);
  drawNotes(ctx, L, s, pxPerSec);
  const pageSpikes = (s.spikes ?? []).filter((e) => e.t >= s.t0 - 1e-6 && e.t < s.t0 + s.seconds);
  if (pageSpikes.length) drawSpikeLines(ctx, L, s, pageSpikes, pxPerSec);
  const pageEvents = (s.events ?? []).filter((e) => e.t >= s.t0 - 1e-6 && e.t < s.t0 + s.seconds);
  if (pageEvents.length) drawEventLines(ctx, L, s, pageEvents, pxPerSec);

  // Traces
  const i0 = Math.round(s.t0 * s.fs);
  const count = Math.round(s.seconds * s.fs);
  const dx = pxPerSec / s.fs;
  const glow = cssVar('--trace-glow');
  const traceColor = cssVar('--trace');
  const hiColor = cssVar('--trace-highlight');
  const baseWidth = parseFloat(cssVar('--trace-width')) || 1;
  ctx.lineJoin = 'round';

  const path = (ci: number, scale: number) => {
    const x = s.data[ci];
    // A marker channel (0 or 1) sits a little below its row line and pulses upward.
    const y0 = L.rows[ci] + (s.channels[ci].marker ? L.rowH * 0.2 : 0);
    ctx.beginPath();
    for (let k = 0; k <= count; k++) {
      const v = x[i0 + k];
      if (v === undefined) break;
      const px = k * dx;
      const py = y0 + v * scale; // negative up: +µV moves the pen down
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  };

  s.channels.forEach((c, ci) => {
    if (!s.data[ci] || s.data[ci].length === 0) return;
    const scale = c.marker ? -L.rowH * 0.45 : c.aux ? pxPerUv / AUX_GAIN : pxPerUv;
    const hi = s.highlight.has(ci);
    // The phosphor glow is green: it would tint a coloured line.
    if (glow && glow !== 'transparent' && !c.marker && !c.color) {
      path(ci, scale);
      ctx.strokeStyle = glow;
      ctx.lineWidth = 3.2;
      ctx.stroke();
    }
    path(ci, scale);
    // A coloured channel keeps its colour when highlighted (only the line thickens).
    ctx.strokeStyle = c.color ? cssVar(`--tc-${c.color}`) : hi ? hiColor : traceColor;
    ctx.globalAlpha = c.aux && !hi ? 0.75 : 1;
    ctx.lineWidth = hi ? baseWidth + 0.8 : baseWidth;
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  if (pageSpikes.length) drawSpikeTriangles(ctx, L, s, pageSpikes, pxPerSec);
}

/** Short names for the event strip, where there is little room. */
const SPIKE_TAG: Record<string, string> = { Spike: 'Spike', 'Sharp wave': 'Sharp' };

/**
 * Spike detections, under the traces: a fine solid line in the detector's colour and a tag in the
 * event strip (kept clear of the mark chips, like the technologist's notes).
 */
function drawSpikeLines(ctx: CanvasRenderingContext2D, L: Layout, s: DrawState, page: NonNullable<DrawState['spikes']>, pxPerSec: number) {
  const y0 = L.height - EVENTS_H;
  const color = cssVar('--spike');
  ctx.save();
  ctx.font = `700 10px ${cssVar('--font-mono') || 'monospace'}`;
  ctx.textBaseline = 'middle';
  const chips = chipSpans(ctx, L, s, pxPerSec);
  let lastRight = -Infinity;
  for (const d of page) {
    const x = Math.round((d.t - s.t0) * pxPerSec) + 0.5;
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, RULER_H);
    ctx.lineTo(x, y0);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Tag: a small triangle and the kind, centred on the line where there is room.
    const text = SPIKE_TAG[d.label] ?? d.label;
    const tw = ctx.measureText(text).width + 9;
    let tx = Math.max(x - tw / 2, lastRight + 3);
    for (const [a, b] of chips) if (tx < b + 2 && tx + tw > a - 2) tx = b + 3;
    if (tx + tw > L.width - 2 || tx - x > 40) continue;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tx, y0 + 5);
    ctx.lineTo(tx + 7, y0 + 5);
    ctx.lineTo(tx + 3.5, y0 + 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillText(text, tx + 9, y0 + EVENTS_H / 2 + 1);
    lastRight = tx + tw;
  }
  ctx.restore();
}

/** Over the traces: a small downward triangle above the deflection on each channel it was found in. */
function drawSpikeTriangles(ctx: CanvasRenderingContext2D, L: Layout, s: DrawState, page: NonNullable<DrawState['spikes']>, pxPerSec: number) {
  const rowOf = new Map(s.channels.map((c, i) => [c.label, i]));
  ctx.save();
  ctx.fillStyle = cssVar('--spike');
  const size = Math.max(4, Math.min(6, L.rowH * 0.18));
  for (const d of page) {
    const x = (d.t - s.t0) * pxPerSec;
    for (const name of d.channels) {
      const ci = rowOf.get(name);
      if (ci === undefined) continue;
      const y = L.rows[ci] - L.rowH * 0.42;
      ctx.beginPath();
      ctx.moveTo(x - size, y - size);
      ctx.lineTo(x + size, y - size);
      ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Where the mark chips sit in the event strip (CSS px), as EventBar.tsx lays them out. */
function chipSpans(ctx: CanvasRenderingContext2D, L: Layout, s: DrawState, pxPerSec: number): Array<[number, number]> {
  const page = (s.events ?? []).filter((e) => e.t >= s.t0 - 1e-6 && e.t < s.t0 + s.seconds).sort((a, b) => a.t - b.t);
  return page.map((e, k) => {
    const x = (e.t - s.t0) * pxPerSec;
    const next = page[k + 1];
    const room = next ? (next.t - s.t0) * pxPerSec - x - 3 : L.width - x;
    const natural = ctx.measureText(e.label || 'Mark').width + 44;
    const w = Math.min(natural, Math.max(22, Math.min(170, room)));
    const left = Math.min(x, L.width - 22);
    return [left, left + w];
  });
}

/**
 * Technologist's notes: a dotted line through the traces and a tag in the event strip along the
 * bottom. A tag that would run into the one before it, or into a mark's chip, moves right; one
 * with no room left is dropped (its line stays).
 */
function drawNotes(ctx: CanvasRenderingContext2D, L: Layout, s: DrawState, pxPerSec: number) {
  const y0 = L.height - EVENTS_H;
  ctx.save();
  ctx.fillStyle = cssVar('--field');
  ctx.fillRect(0, y0, L.width, EVENTS_H);
  ctx.strokeStyle = cssVar('--lo');
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y0 + 0.5);
  ctx.lineTo(L.width, y0 + 0.5);
  ctx.stroke();
  const page = (s.notes ?? []).filter((n) => n.t >= s.t0 - 1e-6 && n.t < s.t0 + s.seconds);
  ctx.font = `400 11px ${cssVar('--font-mono') || 'monospace'}`;
  ctx.textBaseline = 'middle';
  const chips = chipSpans(ctx, L, s, pxPerSec);
  let lastRight = -Infinity;
  for (const n of page) {
    const x = Math.round((n.t - s.t0) * pxPerSec) + 0.5;
    ctx.strokeStyle = cssVar('--ink-2');
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(x, RULER_H);
    ctx.lineTo(x, y0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const tw = ctx.measureText(n.text).width;
    let tx = Math.max(x + 3, lastRight + 8);
    for (let moved = true; moved; ) {
      moved = false;
      for (const [a, b] of chips) {
        if (tx < b + 4 && tx + tw > a - 4) (tx = b + 6), (moved = true);
      }
    }
    if (tx + tw > L.width - 2) continue;
    ctx.fillStyle = cssVar('--ink');
    ctx.fillText(n.text, tx, y0 + EVENTS_H / 2 + 1);
    // A short tick ties a shifted tag to its line.
    ctx.strokeStyle = cssVar('--ink-2');
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y0 + 5);
    ctx.stroke();
    lastRight = tx + tw;
  }
  ctx.restore();
}

/** Marks: a dashed line in the mark's colour from the ruler down to its chip in the event strip (under the traces); the hovered one solid. */
function drawEventLines(ctx: CanvasRenderingContext2D, L: Layout, s: DrawState, events: Array<{ id?: string; t: number; color?: MarkColor }>, pxPerSec: number) {
  ctx.save();
  for (const hover of [false, true]) {
    for (const e of events) {
      if ((s.hoverEvent != null && e.id === s.hoverEvent) !== hover) continue;
      ctx.strokeStyle = cssVar(markColorVar(e.color));
      ctx.lineWidth = hover ? 3 : 1.5;
      ctx.setLineDash(hover ? [] : [6, 4]);
      const x = Math.round((e.t - s.t0) * pxPerSec) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, RULER_H);
      ctx.lineTo(x, L.height - EVENTS_H);
      ctx.stroke();
    }
  }
  ctx.restore();
}


function drawReveal(ctx: CanvasRenderingContext2D, L: Layout, s: DrawState, pxPerSec: number) {
  const mark = cssVar('--trace-mark');
  const soft = cssVar('--trace-mark-soft');
  const t1 = s.t0 + s.seconds;
  ctx.font = `400 11px ${cssVar('--font-mono') || 'monospace'}`;
  ctx.textBaseline = 'middle';
  const laneEnds = [-Infinity, -Infinity, -Infinity];
  (s.annotations ?? []).forEach((a, ai) => {
    if (a.end <= s.t0 || a.start >= t1) return;
    const x0 = Math.max(0, (a.start - s.t0) * pxPerSec);
    const x1 = Math.min(L.width, (a.end - s.t0) * pxPerSec);
    const rows = s.annotationRows?.[ai] ?? [];
    ctx.fillStyle = soft;
    if (rows.length) {
      // One shaded band per run of adjacent channels, so separate chains (P7-O1 and P3-O1,
      // say) are marked on their own rows and not across everything between them.
      const sorted = [...rows].sort((p, q) => p - q);
      const runs: number[][] = [];
      for (const r of sorted) {
        const run = runs[runs.length - 1];
        if (run && r === run[run.length - 1] + 1) run.push(r);
        else runs.push([r]);
      }
      for (const run of runs) {
        const top = L.rows[run[0]] - L.rowH * 0.55;
        const bot = L.rows[run[run.length - 1]] + L.rowH * 0.55;
        ctx.fillStyle = soft;
        ctx.fillRect(x0, top, x1 - x0, bot - top);
        // Red-pen (black on white) or amber (green on black) bracket
        ctx.strokeStyle = mark;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x0, top + 5);
        ctx.lineTo(x0, top);
        ctx.lineTo(x1, top);
        ctx.lineTo(x1, top + 5);
        ctx.stroke();
      }
    } else {
      ctx.fillRect(x0, RULER_H, x1 - x0, L.height - RULER_H);
    }
    // Label in the ruler band; stagger when labels would collide.
    const text = a.label;
    const tw = ctx.measureText(text).width + 10;
    // First lane whose previous label has ended (greedy), else the least crowded.
    let lane = laneEnds.findIndex((end) => x0 >= end);
    if (lane < 0) lane = laneEnds.indexOf(Math.min(...laneEnds));
    const ly = RULER_H + 10 + lane * 16;
    ctx.fillStyle = mark;
    ctx.fillRect(x0, ly - 7, tw, 14);
    ctx.fillStyle = cssVar('--on-trace-mark');
    ctx.fillText(text, x0 + 5, ly + 0.5);
    laneEnds[lane] = x0 + tw + 4;
  });
}

/** Cursor line on the overlay canvas. */
/**
 * Stage of sleep or wakefulness (Reveal): a tag at the left of the ruler's top band for the stage
 * the page starts in, and a dashed line with a new tag at each change of stage on the page. Tags
 * keep clear of the date/time stamp in the middle of the band.
 */
function drawStages(ctx: CanvasRenderingContext2D, L: Layout, s: DrawState, pxPerSec: number) {
  const mark = cssVar('--mark');
  ctx.font = `400 11px ${cssVar('--font-mono') || 'monospace'}`;
  ctx.textBaseline = 'middle';
  const stampHalf = 200;
  const mid = L.width / 2;
  let lastRight = -Infinity;
  for (const g of s.stages ?? []) {
    const edge = (g.start - s.t0) * pxPerSec;
    if (edge > 0) {
      ctx.strokeStyle = cssVar('--trace-mark');
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(Math.round(edge) + 0.5, STAMP_H);
      ctx.lineTo(Math.round(edge) + 0.5, L.height);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const text = g.label;
    const tw = ctx.measureText(text).width + 10;
    let x = Math.max(4, edge + 4, lastRight + 6);
    if (x + tw > mid - stampHalf && x < mid + stampHalf) x = mid + stampHalf;
    if (x + tw > L.width - 2) continue;
    ctx.fillStyle = mark;
    ctx.fillRect(x, 5, tw, STAMP_H - 10);
    ctx.fillStyle = cssVar('--on-mark');
    ctx.fillText(text, x + 5, STAMP_H / 2);
    lastRight = x + tw;
  }
}

export function drawCursor(
  canvas: HTMLCanvasElement,
  L: Layout,
  x: number | null,
  box: { x0: number; x1: number; y0: number; y1: number } | null = null,
): void {
  const ctx = setupCanvas(canvas, L.width, L.height);
  if (box) {
    const bx = Math.round(Math.min(box.x0, box.x1)) + 0.5;
    const by = Math.round(Math.min(box.y0, box.y1)) + 0.5;
    const bw = Math.round(Math.abs(box.x1 - box.x0));
    const bh = Math.round(Math.abs(box.y1 - box.y0));
    ctx.fillStyle = cssVar('--trace-mark-soft');
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = cssVar('--trace-mark');
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.setLineDash([]);
  }
  if (x === null) return;
  ctx.strokeStyle = cssVar('--cursor');
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(Math.round(x) + 0.5, RULER_H);
  ctx.lineTo(Math.round(x) + 0.5, L.height);
  ctx.stroke();
}
