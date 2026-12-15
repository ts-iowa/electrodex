import { describe, expect, it } from 'vitest';
import { fft } from '../../src/engine/fft';
import { applyFilters } from '../../src/engine/filters';
import { NORMAL_BACKGROUND, NORMAL_SLEEP } from '../../src/engine/generators';
import { synthesize } from '../../src/engine/synth';
import type { Recording, Scenario } from '../../src/engine/types';

/**
 * N3 against the AASM definition and the clinical picture: 0.5–2 Hz waves over 75 µV peak to
 * peak (frontal, referred to the mastoid) in at least a fifth of the time; polymorphic and
 * irregular rather than rhythmic; frontally predominant; traveling front to back; with theta
 * still mixed in.
 */

const DUR = 300;
const all = (state: 'n2' | 'n3'): Scenario => ({
  id: `all-${state}`,
  label: state,
  description: 'test',
  duration: DUR,
  segments: [{ start: 0, end: DUR, state }],
  generators: [...NORMAL_BACKGROUND, ...NORMAL_SLEEP].map((id) => ({ id })),
});
const only = (id: string): Scenario => ({ ...all('n3'), id: `${id}-only`, generators: [{ id }] });

const ch = (rec: Recording, e: string) => rec.data[rec.channels.indexOf(e)];
const diff = (rec: Recording, a: string, b: string) => {
  const x = ch(rec, a);
  const y = ch(rec, b);
  return Float32Array.from(x, (v, i) => v - y[i]);
};
const filt = (x: Float32Array, fs: number, lff: number, hff: number) => applyFilters(x, { lff, hff, notch: 0 }, fs);
/**
 * RMS of x in [lo, hi) Hz from its spectrum. The display filters are first order, like an EEG
 * machine's, so "4–7 Hz" through them still lets through much of the delta: use this for bands.
 */
function bandRms(x: Float32Array, fs: number, lo: number, hi: number): number {
  let N = 1;
  while (N < x.length) N *= 2;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  re.set(x);
  fft(re, im);
  let p = 0;
  for (let k = 1; k < N / 2; k++) {
    const f = (k * fs) / N;
    if (f >= lo && f < hi) p += 2 * (re[k] * re[k] + im[k] * im[k]);
  }
  return Math.sqrt(p / N / x.length);
}
const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
const cv = (v: number[]) => Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2))) / mean(v);

/**
 * Share of the time in 0.5–2 s waves (negative-going zero crossing to the next) ≥ 75 µV p-p in
 * F4-A1. The amplitude is the slow wave's own, measured below 4 Hz: theta riding on a wave does
 * not make it a slow wave.
 */
function slowWaveShare(rec: Recording): number {
  const fs = rec.fs;
  const wide = filt(diff(rec, 'F4', 'A1'), fs, 0.3, 4);
  const slow = filt(diff(rec, 'F4', 'A1'), fs, 0.3, 2);
  const zc: number[] = [];
  for (let i = 1; i < slow.length; i++) if (slow[i - 1] >= 0 && slow[i] < 0) zc.push(i);
  let covered = 0;
  for (let k = 1; k < zc.length; k++) {
    const per = (zc[k] - zc[k - 1]) / fs;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = zc[k - 1]; i < zc[k]; i++) (lo = Math.min(lo, wide[i])), (hi = Math.max(hi, wide[i]));
    if (per >= 0.5 && per <= 2.2 && hi - lo >= 75) covered += per;
  }
  return covered / (rec.data[0].length / fs);
}

// Each test synthesises several 5-minute recordings with every background and sleep generator.
describe('N3 slow waves', { timeout: 20_000 }, () => {
  it('meet the AASM N3 criterion in N3 but not in N2', () => {
    for (const seed of [1, 2]) {
      expect(slowWaveShare(synthesize(all('n3'), seed))).toBeGreaterThan(0.35);
      expect(slowWaveShare(synthesize(all('n2'), seed))).toBeLessThan(0.2);
    }
  });

  it('are polymorphic and irregular, not a rhythm', () => {
    const rec = synthesize(only('slow-waves'), 3);
    const fs = rec.fs;
    const x = filt(diff(rec, 'F3', 'A1'), fs, 0.2, 8);
    // Each wave: its negative half-wave (zero crossing to zero crossing) and its positive one.
    const negDur: number[] = [];
    const posDur: number[] = [];
    const negPeak: number[] = [];
    let i = 1;
    while (i < x.length) {
      if (!(x[i - 1] >= 0 && x[i] < 0)) {
        i++;
        continue;
      }
      const a = i;
      let mn = 0;
      while (i < x.length && x[i] < 0) mn = Math.min(mn, x[i++]);
      const b = i;
      while (i < x.length && x[i] >= 0) i++;
      if (mn < -40 && i < x.length) {
        negDur.push((b - a) / fs);
        posDur.push((i - b) / fs);
        negPeak.push(-mn);
      }
    }
    expect(negDur.length).toBeGreaterThan(100);
    // Durations and sizes vary from wave to wave …
    expect(cv(negDur)).toBeGreaterThan(0.25);
    expect(cv(posDur)).toBeGreaterThan(0.3);
    expect(cv(negPeak)).toBeGreaterThan(0.25);
    // … and so does the balance of the two halves (waves are not one repeated shape).
    expect(cv(negDur.map((d, k) => posDur[k] / d))).toBeGreaterThan(0.35);
    // Negative half-waves of 0.3–1 s on average (Massimini et al. 2004), as in 0.5–2 Hz waves.
    expect(mean(negDur)).toBeGreaterThan(0.3);
    expect(mean(negDur)).toBeLessThan(0.8);

    // No rhythm: the delta-band signal does not repeat itself at any lag from 0.4 to 3 s.
    const d = filt(diff(rec, 'F3', 'A1'), fs, 0.3, 4);
    const n = d.length;
    const e0 = d.reduce((s, v) => s + v * v, 0);
    let best = 0;
    for (let lag = Math.round(0.4 * fs); lag <= 3 * fs; lag += 4) {
      let s = 0;
      for (let k = 0; k + lag < n; k++) s += d[k] * d[k + lag];
      best = Math.max(best, s / e0);
    }
    expect(best).toBeLessThan(0.3);
  });

  it('are frontally predominant, roughly symmetric, and travel front to back', () => {
    const rec = synthesize(all('n3'), 4);
    const fs = rec.fs;
    const delta = (e: string, ref: string) => rms(filt(diff(rec, e, ref), fs, 0.3, 2));
    expect(delta('Fz', 'A1') / delta('O1', 'A1')).toBeGreaterThan(2.5);
    const sym = delta('F3', 'A1') / delta('F4', 'A2');
    expect(sym).toBeGreaterThan(0.8);
    expect(sym).toBeLessThan(1.25);

    // Pz lags Fz: the cross-correlation of the slow waves alone peaks at a small positive lag.
    const sw = synthesize(only('slow-waves'), 4);
    const fz = filt(ch(sw, 'Fz'), fs, 0.3, 4);
    const pz = filt(ch(sw, 'Pz'), fs, 0.3, 4);
    let bestLag = 0;
    let best = -Infinity;
    for (let lag = -Math.round(0.2 * fs); lag <= Math.round(0.2 * fs); lag++) {
      let s = 0;
      for (let k = Math.max(0, -lag); k + lag < fz.length && k < fz.length; k++) s += fz[k] * pz[k + lag];
      if (s > best) (best = s), (bestLag = lag);
    }
    expect(bestLag / fs).toBeGreaterThan(0.005);
    expect(bestLag / fs).toBeLessThan(0.12);
  });

  it('are not annotated one by one (the stage is the ground truth)', () => {
    const rec = synthesize(all('n3'), 1);
    expect(rec.annotations.filter((a) => a.pattern === 'slow-wave-sleep' || a.pattern === 'slow-waves')).toHaveLength(0);
  });

  it('are diffuse: delta and theta in every channel of the double banana', () => {
    const rec = synthesize(all('n3'), 1);
    const lb = (lo: number, hi: number, d: string) => {
      const [a, b] = d.split('-');
      return bandRms(diff(rec, a, b), rec.fs, lo, hi);
    };
    const inner = ['F3-C3', 'C3-P3', 'F4-C4', 'C4-P4'];
    const outer = ['Fp1-F7', 'F7-T7', 'T7-P7', 'Fp2-F8', 'F8-T8', 'T8-P8'];
    const back = ['P7-O1', 'P3-O1', 'P4-O2', 'P8-O2'];
    for (const [lo, hi, outerMin, backMin] of [[0.5, 3.5, 0.6, 0.4], [4, 7.5, 0.65, 0.55]]) {
      const ref = mean(inner.map((d) => lb(lo, hi, d)));
      for (const d of outer) expect(lb(lo, hi, d) / ref, `${d} ${lo}-${hi} Hz`).toBeGreaterThan(outerMin);
      for (const d of back) expect(lb(lo, hi, d) / ref, `${d} ${lo}-${hi} Hz`).toBeGreaterThan(backMin);
    }
  });

  it('are delta with some theta mixed in: delta dominates N3, theta is less than in N2', () => {
    for (const seed of [1, 2]) {
      const n3 = synthesize(all('n3'), seed);
      const n2 = synthesize(all('n2'), seed);
      for (const [x, y] of [['C3', 'A1'], ['F3', 'C3'], ['Fp1', 'F7'], ['T7', 'P7']]) {
        const d3 = bandRms(diff(n3, x, y), n3.fs, 0.5, 3.5);
        const t3 = bandRms(diff(n3, x, y), n3.fs, 4, 7.5);
        const t2 = bandRms(diff(n2, x, y), n2.fs, 4, 7.5);
        expect(d3 / t3, `${x}-${y} delta/theta`).toBeGreaterThan(3.5);
        // Some theta stays mixed in (real N2 theta is only a few µV, so compare with N2, not a fixed level).
        expect(t3, `${x}-${y} theta`).toBeGreaterThan(0.5 * t2);
        expect(t3, `${x}-${y} theta N3 vs N2`).toBeLessThan(t2);
      }
    }
  });
});
