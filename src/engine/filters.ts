/**
 * IIR biquad filters (RBJ "Audio EQ Cookbook" designs, bilinear transform).
 *
 * The viewer applies them causally (forward only), as most clinical EEG systems do for their
 * display filters, so phase shift near the cut-off is part of what learners see.
 */

export interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

const BUTTERWORTH_Q = Math.SQRT1_2;

function normalise(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Biquad {
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

/** 2nd-order high-pass (low-frequency filter, LFF). */
export function highpass(fc: number, fs: number, q = BUTTERWORTH_Q): Biquad {
  const w = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  return normalise((1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha);
}

/**
 * 1st-order high-pass written as a biquad (b2 = a2 = 0). This is the clinical low-frequency
 * filter: a single RC stage with time constant 1 / (2π fc), so slow waves keep their polarity
 * and shape the way learners see them on review stations.
 */
export function highpass1(fc: number, fs: number): Biquad {
  const k = Math.tan((Math.PI * fc) / fs);
  return { b0: 1 / (1 + k), b1: -1 / (1 + k), b2: 0, a1: (k - 1) / (k + 1), a2: 0 };
}

/** 2nd-order low-pass (high-frequency filter, HFF). */
export function lowpass(fc: number, fs: number, q = BUTTERWORTH_Q): Biquad {
  const w = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  return normalise((1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha);
}

/** Notch (band-stop) at `fc`, e.g. 60 Hz mains. Higher q → narrower notch. */
export function notch(fc: number, fs: number, q = 25): Biquad {
  const w = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  return normalise(1, -2 * cos, 1, 1 + alpha, -2 * cos, 1 - alpha);
}

/** Magnitude response |H(f)| of a cascade of biquads. */
export function magnitude(chain: Biquad[], f: number, fs: number): number {
  const w = (2 * Math.PI * f) / fs;
  let mag = 1;
  for (const q of chain) {
    // H(z) at z = e^{jw}
    const c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    const nr = q.b0 + q.b1 * c1 + q.b2 * c2;
    const ni = -(q.b1 * s1 + q.b2 * s2);
    const dr = 1 + q.a1 * c1 + q.a2 * c2;
    const di = -(q.a1 * s1 + q.a2 * s2);
    mag *= Math.sqrt((nr * nr + ni * ni) / (dr * dr + di * di));
  }
  return mag;
}

/**
 * Run a cascade of biquads over `x` (transposed direct form II, float64 state).
 * `padSeconds` of mirrored signal are run first and discarded so the start of the record has
 * no switch-on transient.
 */
export function applyChain(x: Float32Array, chain: Biquad[], fs: number, padSeconds = 2): Float32Array {
  if (chain.length === 0) return Float32Array.from(x);
  const pad = Math.min(x.length - 1, Math.round(padSeconds * fs));
  const n = x.length;
  const out = new Float32Array(n);
  const z1 = new Float64Array(chain.length);
  const z2 = new Float64Array(chain.length);
  const step = (v: number): number => {
    for (let k = 0; k < chain.length; k++) {
      const q = chain[k];
      const y = q.b0 * v + z1[k];
      z1[k] = q.b1 * v - q.a1 * y + z2[k];
      z2[k] = q.b2 * v - q.a2 * y;
      v = y;
    }
    return v;
  };
  // Odd (point) reflection about the first sample keeps the signal continuous in value and slope.
  for (let i = pad; i >= 1; i--) step(2 * x[0] - x[i]);
  for (let i = 0; i < n; i++) out[i] = step(x[i]);
  return out;
}

/** Display filter settings, as on a clinical review station. Use 0 / null for "off". */
export interface FilterSettings {
  /** Low-frequency filter (1st-order high-pass cut-off), Hz; time constant = 1 / (2π · lff). */
  lff: number;
  /** High-frequency filter (low-pass cut-off), Hz. */
  hff: number;
  /** Notch frequency, Hz (50 or 60), or 0 for off. */
  notch: number;
}

export const DEFAULT_FILTERS: FilterSettings = { lff: 1, hff: 70, notch: 0 };

export const LFF_OPTIONS = [0, 0.1, 0.3, 0.5, 1, 1.6, 5];
export const HFF_OPTIONS = [0, 15, 35, 70];
export const NOTCH_OPTIONS = [0, 50, 60];

export function designChain(s: FilterSettings, fs: number): Biquad[] {
  const chain: Biquad[] = [];
  if (s.lff > 0) chain.push(highpass1(s.lff, fs));
  if (s.hff > 0 && s.hff < fs / 2) chain.push(lowpass(s.hff, fs));
  if (s.notch > 0 && s.notch < fs / 2) chain.push(notch(s.notch, fs));
  return chain;
}

export function applyFilters(x: Float32Array, s: FilterSettings, fs: number): Float32Array {
  return applyChain(x, designChain(s, fs), fs);
}
