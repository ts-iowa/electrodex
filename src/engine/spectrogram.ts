import { fft, nextPow2 } from './fft';
import type { Recording } from './types';

/**
 * Compressed spectral array for review: FFT power over the whole recording, averaged over the
 * longitudinal-bipolar chains of each hemisphere ("left" and "right" spectrograms) and over
 * both together ("both", the default view). Independent of the display montage and filters.
 */
export interface Spectrogram {
  /** Seconds between columns; column c covers [c·step, (c+1)·step). */
  step: number;
  cols: number;
  /** Centre frequency of each row (Hz), low to high. */
  freqs: number[];
  /** Power spectral density in dB re 1 µV²/Hz, laid out col-major: [col × bins + bin]. */
  left: Float32Array;
  right: Float32Array;
  /** Both hemispheres merged: mean power over all 16 chains (same layout and units). */
  both: Float32Array;
  /** Colour-scale range (dB): the 5th and 99th percentiles of both hemispheres. */
  lo: number;
  hi: number;
}

export const LEFT_CHAINS: Array<[string, string]> = [
  ['Fp1', 'F7'], ['F7', 'T7'], ['T7', 'P7'], ['P7', 'O1'],
  ['Fp1', 'F3'], ['F3', 'C3'], ['C3', 'P3'], ['P3', 'O1'],
];
export const RIGHT_CHAINS: Array<[string, string]> = [
  ['Fp2', 'F8'], ['F8', 'T8'], ['T8', 'P8'], ['P8', 'O2'],
  ['Fp2', 'F4'], ['F4', 'C4'], ['C4', 'P4'], ['P4', 'O2'],
];

export interface SpectrogramOptions {
  /** FFT window length (s); Hann-tapered. */
  window?: number;
  /** Column spacing (s). Default: 1 s, or longer so there are at most `maxCols` columns. */
  step?: number;
  maxCols?: number;
  /** Lowest and highest frequency shown (Hz). Below 1 Hz is mostly drift and would swamp the colours. */
  fmin?: number;
  fmax?: number;
}

export function computeSpectrogram(rec: Recording, opts: SpectrogramOptions = {}): Spectrogram {
  const fs = rec.fs;
  const duration = rec.n / fs;
  const maxCols = opts.maxCols ?? 720;
  const step = opts.step ?? Math.max(1, Math.ceil(duration / maxCols));
  const cols = Math.max(1, Math.floor(duration / step));
  const win = Math.min(rec.n, Math.round((opts.window ?? 2) * fs));
  const N = nextPow2(win);
  const df = fs / N;
  const fmax = Math.min(opts.fmax ?? 20, fs / 2);
  const k0 = Math.max(1, Math.round((opts.fmin ?? 1) / df)); // never DC
  const k1 = Math.floor(fmax / df);
  const bins = k1 - k0 + 1;
  const freqs = Array.from({ length: bins }, (_, i) => (k0 + i) * df);

  const hann = new Float64Array(win);
  let wss = 0;
  for (let i = 0; i < win; i++) {
    hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (win - 1));
    wss += hann[i] * hann[i];
  }
  // One-sided PSD scale (µV²/Hz).
  const scale = 2 / (fs * wss);

  const idx = (name: string) => {
    const i = rec.channels.indexOf(name);
    if (i < 0) throw new Error(`Spectrogram needs channel ${name}`);
    return i;
  };
  const tMid = (win - 1) / 2;
  let tVar = 0;
  for (let i = 0; i < win; i++) tVar += (i - tMid) ** 2;
  const re = new Float64Array(N);
  const im = new Float64Array(N);

  const side = (chains: Array<[string, string]>) => {
    const pairs = chains.map(([a, b]) => [rec.data[idx(a)], rec.data[idx(b)]] as const);
    const out = new Float32Array(cols * bins);
    const acc = new Float64Array(bins);
    for (let c = 0; c < cols; c++) {
      const centre = Math.round((c + 0.5) * step * fs);
      const s0 = Math.min(Math.max(0, centre - (win >> 1)), rec.n - win);
      acc.fill(0);
      for (const [xa, xb] of pairs) {
        // Remove the window's linear trend, so slow drift does not leak into the lowest bins.
        let sy = 0, sty = 0;
        for (let i = 0; i < win; i++) {
          const v = xa[s0 + i] - xb[s0 + i];
          sy += v;
          sty += (i - tMid) * v;
        }
        const mean = sy / win;
        const slope = sty / tVar;
        re.fill(0);
        im.fill(0);
        for (let i = 0; i < win; i++) re[i] = (xa[s0 + i] - xb[s0 + i] - mean - slope * (i - tMid)) * hann[i];
        fft(re, im);
        for (let k = 0; k < bins; k++) {
          const j = k0 + k;
          acc[k] += (re[j] * re[j] + im[j] * im[j]) * scale;
        }
      }
      for (let k = 0; k < bins; k++) out[c * bins + k] = 10 * Math.log10(acc[k] / pairs.length + 1e-6);
    }
    return out;
  };

  const left = side(LEFT_CHAINS);
  const right = side(RIGHT_CHAINS);
  // Merge in linear power (the hemispheres have the same number of chains).
  const both = new Float32Array(left.length);
  for (let i = 0; i < both.length; i++) both[i] = 10 * Math.log10((10 ** (left[i] / 10) + 10 ** (right[i] / 10)) / 2);
  const all = Float32Array.from([...left, ...right]).sort();
  const pct = (p: number) => all[Math.min(all.length - 1, Math.max(0, Math.round(p * (all.length - 1))))];
  const lo = pct(0.05);
  const hi = Math.max(lo + 1, pct(0.99));
  return { step, cols, freqs, left, right, both, lo, hi };
}

/**
 * "Turbo"-style colour map (dark blue → cyan → green → yellow → red), the familiar rainbow of
 * EEG review software with smoother lightness than "jet". `t` in [0, 1]; returns 0–255 RGB.
 * Polynomial fit by A. Mikhailov (Google), Apache-2.0.
 */
export function turbo(t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t));
  const r = 0.13572138 + x * (4.6153926 + x * (-42.66032258 + x * (132.13108234 + x * (-152.94239396 + x * 59.28637943))));
  const g = 0.09140261 + x * (2.19418839 + x * (4.84296658 + x * (-14.18503333 + x * (4.27729857 + x * 2.82956604))));
  const b = 0.1066733 + x * (12.64194608 + x * (-60.58204836 + x * (110.36276771 + x * (-89.90310912 + x * 27.34824973))));
  const c = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v)));
  return [c(r), c(g), c(b)];
}
