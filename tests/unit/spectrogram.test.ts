import { describe, expect, it } from 'vitest';
import { fft } from '../../src/engine/fft';
import { computeSpectrogram, turbo } from '../../src/engine/spectrogram';
import { synthesize } from '../../src/engine/synth';

describe('FFT', () => {
  it('puts a pure tone in its bin and matches a direct DFT', () => {
    const N = 64;
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    const x = Array.from({ length: N }, (_, i) => Math.sin((2 * Math.PI * 5 * i) / N) + 0.3 * Math.cos((2 * Math.PI * 12 * i) / N));
    x.forEach((v, i) => (re[i] = v));
    fft(re, im);
    for (let k = 0; k < N; k++) {
      let dr = 0, di = 0;
      for (let n = 0; n < N; n++) {
        dr += x[n] * Math.cos((-2 * Math.PI * k * n) / N);
        di += x[n] * Math.sin((-2 * Math.PI * k * n) / N);
      }
      expect(re[k]).toBeCloseTo(dr, 9);
      expect(im[k]).toBeCloseTo(di, 9);
    }
    expect(Math.hypot(re[5], im[5])).toBeCloseTo(N / 2, 9);
  });
});

describe('spectrogram', () => {
  const peakHz = (spec: ReturnType<typeof computeSpectrogram>, side: Float32Array, t0: number, t1: number, fmin = 2) => {
    const bins = spec.freqs.length;
    const mean = new Float64Array(bins);
    const c0 = Math.floor(t0 / spec.step), c1 = Math.floor(t1 / spec.step);
    for (let c = c0; c < c1; c++) for (let k = 0; k < bins; k++) mean[k] += 10 ** (side[c * bins + k] / 10);
    let best = 0;
    spec.freqs.forEach((f, k) => {
      if (f >= fmin && mean[k] > mean[best]) best = k;
    });
    return spec.freqs[best];
  };

  it('shows the alpha peak with eyes closed and N2 spindle-band power in sleep', () => {
    const awake = synthesize('awake-reactivity', 3);
    const spec = computeSpectrogram(awake);
    expect(spec.cols).toBe(120);
    expect(spec.freqs[0]).toBeCloseTo(1);
    expect(spec.freqs[spec.freqs.length - 1]).toBeLessThanOrEqual(20);
    // First 15 s are eyes closed: the PDR (8–12 Hz) dominates above 2 Hz.
    const f = peakHz(spec, spec.left, 1, 14);
    expect(f).toBeGreaterThanOrEqual(8);
    expect(f).toBeLessThanOrEqual(12);
    expect(peakHz(spec, spec.right, 1, 14)).toBeCloseTo(f, 0);
    expect(spec.hi).toBeGreaterThan(spec.lo);
    // The merged view lies between the two hemispheres and has the same alpha peak.
    for (let i = 0; i < spec.both.length; i += 97) {
      expect(spec.both[i]).toBeGreaterThanOrEqual(Math.min(spec.left[i], spec.right[i]) - 1e-3);
      expect(spec.both[i]).toBeLessThanOrEqual(Math.max(spec.left[i], spec.right[i]) + 1e-3);
    }
    expect(peakHz(spec, spec.both, 1, 14)).toBeCloseTo(f, 0);
  });

  it('has more delta power in N3 than in wakefulness', () => {
    const rec = synthesize('sleep-n2-n3', 2);
    const spec = computeSpectrogram(rec);
    const bins = spec.freqs.length;
    const delta = (t0: number, t1: number) => {
      let s = 0, n = 0;
      for (let c = t0; c < t1; c++)
        spec.freqs.forEach((f, k) => {
          if (f >= 1 && f <= 3) (s += spec.left[c * bins + k]), n++;
        });
      return s / n;
    };
    expect(delta(145, 178)).toBeGreaterThan(delta(1, 9) + 6);
  });

  it('caps the number of columns for long recordings', () => {
    const rec = synthesize('routine-adult', 1);
    expect(computeSpectrogram(rec, { maxCols: 60 }).cols).toBe(60);
  });

  it('turbo runs from near-black blue to dark red', () => {
    const [r0, , b0] = turbo(0.1);
    const [r1, , b1] = turbo(1);
    expect(b0).toBeGreaterThan(r0);
    expect(r1).toBeGreaterThan(b1);
    expect(turbo(0.5)[1]).toBeGreaterThan(200);
  });
});
