import type { Rng } from './rng';

/**
 * Behavioural states the engine models. "drowsy" is N1 (drowsiness); N2 and N3 are NREM sleep.
 */
export type State = 'awake-ec' | 'awake-eo' | 'drowsy' | 'n2' | 'n3';

export const STATE_LABELS: Record<State, string> = {
  'awake-ec': 'Awake, eyes closed',
  'awake-eo': 'Awake, eyes open',
  drowsy: 'Drowsy (N1)',
  n2: 'Sleep, N2',
  n3: 'Sleep, N3',
};

export const STATE_SHORT: Record<State, string> = {
  'awake-ec': 'EC',
  'awake-eo': 'EO',
  drowsy: 'N1',
  n2: 'N2',
  n3: 'N3',
};

export interface Segment {
  /** Seconds from the start of the recording. */
  start: number;
  end: number;
  state: State;
}

/** Per-state numbers a generator can read; it smooths them across state changes. */
export type StateTable = Record<State, number>;

export class Timeline {
  readonly segments: Segment[];
  readonly duration: number;

  constructor(segments: Segment[]) {
    if (segments.length === 0) throw new Error('A timeline needs at least one segment');
    const sorted = [...segments].sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      if (Math.abs(sorted[i].start - sorted[i - 1].end) > 1e-9) {
        throw new Error(`Timeline segments must be contiguous (gap or overlap at ${sorted[i].start} s)`);
      }
    }
    this.segments = sorted;
    this.duration = sorted[sorted.length - 1].end;
  }

  stateAt(t: number): State {
    for (const s of this.segments) if (t >= s.start && t < s.end) return s.state;
    return this.segments[this.segments.length - 1].state;
  }

  /** Times (s) at which the state changes from `from` to `to` (either may be omitted). */
  transitions(from?: State, to?: State): number[] {
    const out: number[] = [];
    for (let i = 1; i < this.segments.length; i++) {
      const a = this.segments[i - 1].state;
      const b = this.segments[i].state;
      if ((from === undefined || a === from) && (to === undefined || b === to) && a !== b) {
        out.push(this.segments[i].start);
      }
    }
    return out;
  }

  /**
   * Sample-by-sample value of a per-state table, with linear ramps of `rampSec` seconds at
   * each state change so rhythms fade in and out instead of switching abruptly.
   */
  gain(table: StateTable, fs: number, n: number, rampSec = 1.5): Float32Array {
    const raw = new Float64Array(n);
    for (const s of this.segments) {
      const i0 = Math.max(0, Math.round(s.start * fs));
      const i1 = Math.min(n, Math.round(s.end * fs));
      raw.fill(table[s.state], i0, i1);
    }
    const out = new Float32Array(n);
    const w = Math.max(1, Math.round(rampSec * fs));
    if (w <= 1) {
      for (let i = 0; i < n; i++) out[i] = raw[i];
      return out;
    }
    // Centred moving average (box filter) = linear ramp across each step.
    const half = Math.floor(w / 2);
    const cum = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + raw[i];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - half);
      const b = Math.min(n, i + half + 1);
      out[i] = (cum[b] - cum[a]) / (b - a);
    }
    return out;
  }

  /**
   * Random event times from a Poisson process whose rate (events per minute) depends on the
   * state. Events are at least `minGap` seconds apart and at least `margin` seconds from the
   * recording edges.
   */
  events(rng: Rng, perMinute: Partial<StateTable>, minGap = 1, margin = 0.5): number[] {
    const rates = this.segments.map((s) => perMinute[s.state] ?? 0);
    const max = Math.max(0, ...rates) / 60;
    if (max <= 0) return [];
    const out: number[] = [];
    let t = margin;
    let last = -Infinity;
    while (true) {
      t += rng.exponential(max);
      if (t >= this.duration - margin) break;
      const r = (perMinute[this.stateAt(t)] ?? 0) / 60;
      if (rng.next() * max < r && t - last >= minGap) {
        out.push(t);
        last = t;
      }
    }
    return out;
  }
}
