import { fft, nextPow2 } from './fft';

export interface Measurement {
  /** Length of the measured stretch (s). */
  seconds: number;
  /** Peak-to-peak amplitude (µV): maximum minus minimum. */
  peakToPeak: number;
  /**
   * Dominant frequency (Hz): the largest peak of the windowed, zero-padded FFT, refined by
   * parabolic interpolation. Null when the stretch is too short to hold a cycle of anything
   * slower than about 4 Hz (under 0.25 s), is flat, or has no spectral peak inside the band
   * (power only falling with frequency, as in arrhythmic 1/f activity: the "peak" would just be
   * the low edge of the band).
   */
  dominantHz: number | null;
}

/** Shortest stretch for which a dominant frequency is given (s). */
export const MIN_FREQ_SECONDS = 0.25;

/**
 * Measure samples [i0, i1) of one channel as displayed (after montage and filters): peak-to-peak
 * amplitude and dominant frequency between `fMin` and `fMax` Hz. The stretch is detrended
 * (least-squares line) and Hann-windowed before the FFT, so a slow drift or the box edges do not
 * pass for a low-frequency peak.
 */
export function measure(x: Float32Array, fs: number, i0: number, i1: number, fMin = 0.5, fMax = 30): Measurement {
  const a = Math.max(0, Math.min(x.length, Math.round(Math.min(i0, i1))));
  const b = Math.max(0, Math.min(x.length, Math.round(Math.max(i0, i1))));
  const n = b - a;
  const seconds = n / fs;
  if (n < 2) return { seconds, peakToPeak: 0, dominantHz: null };
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = a; i < b; i++) {
    lo = Math.min(lo, x[i]);
    hi = Math.max(hi, x[i]);
  }
  const peakToPeak = hi - lo;
  if (seconds < MIN_FREQ_SECONDS || peakToPeak <= 0) return { seconds, peakToPeak, dominantHz: null };

  // Detrend.
  let st = 0, sy = 0, stt = 0, sty = 0;
  for (let k = 0; k < n; k++) {
    const y = x[a + k];
    st += k; sy += y; stt += k * k; sty += k * y;
  }
  const slope = (n * sty - st * sy) / Math.max(1e-12, n * stt - st * st);
  const icpt = (sy - slope * st) / n;
  // Zero-pad to at least 8 s (≤ 0.125 Hz bins) so short stretches still give a smooth spectrum.
  const N = nextPow2(Math.max(n * 4, Math.round(8 * fs)));
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let k = 0; k < n; k++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * k) / (n - 1));
    re[k] = (x[a + k] - (icpt + slope * k)) * w;
  }
  fft(re, im);
  const df = fs / N;
  const kMin = Math.max(1, Math.ceil(fMin / df));
  const kMax = Math.min(N / 2 - 1, Math.floor(Math.min(fMax, fs / 2) / df));
  const p = (k: number) => re[k] * re[k] + im[k] * im[k];
  let best = kMin;
  for (let k = kMin; k <= kMax; k++) if (p(k) > p(best)) best = k;
  if (p(best) <= 0 || best === kMin) return { seconds, peakToPeak, dominantHz: null };
  // Parabolic interpolation on log power.
  let shift = 0;
  if (best > kMin && best < kMax) {
    const l = Math.log(p(best - 1) + 1e-30);
    const c = Math.log(p(best) + 1e-30);
    const r = Math.log(p(best + 1) + 1e-30);
    const d = l - 2 * c + r;
    if (d < 0) shift = Math.max(-0.5, Math.min(0.5, (0.5 * (l - r)) / d));
  }
  return { seconds, peakToPeak, dominantHz: (best + shift) * df };
}
