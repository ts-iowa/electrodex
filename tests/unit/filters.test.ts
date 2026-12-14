import { describe, expect, it } from 'vitest';
import { applyChain, applyFilters, designChain, highpass, highpass1, lowpass, magnitude, notch } from '../../src/engine/filters';

const fs = 256;
const db = (x: number) => 20 * Math.log10(x);

function sine(f: number, seconds: number, amp = 1): Float32Array {
  const n = Math.round(seconds * fs);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = amp * Math.sin((2 * Math.PI * f * i) / fs);
  return x;
}

function rms(x: Float32Array, from = 0): number {
  let s = 0;
  for (let i = from; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / (x.length - from));
}

describe('biquad designs', () => {
  it('high-pass is −3 dB at the cut-off and blocks DC', () => {
    for (const fc of [0.3, 1, 5]) {
      const q = [highpass(fc, fs)];
      expect(db(magnitude(q, fc, fs))).toBeCloseTo(-3.01, 1);
      expect(magnitude(q, 1e-6, fs)).toBeLessThan(1e-6);
      expect(db(magnitude(q, 20, fs))).toBeGreaterThan(-0.1);
    }
  });

  it('clinical LFF (1st-order) is −3 dB at the cut-off, blocks DC and has a 6 dB/octave slope', () => {
    for (const fc of [0.3, 1, 5]) {
      const q = [highpass1(fc, fs)];
      expect(db(magnitude(q, fc, fs))).toBeCloseTo(-3.01, 1);
      expect(magnitude(q, 1e-6, fs)).toBeLessThan(1e-5);
      expect(db(magnitude(q, fc / 4, fs))).toBeCloseTo(-12.3, 0);
    }
  });

  it('a slow positive wave keeps its polarity through a 1 Hz LFF', () => {
    const x = new Float32Array(4 * fs);
    for (let i = 0; i < x.length; i++) x[i] = 200 * Math.exp(-0.5 * ((i / fs - 2) / 0.1) ** 2);
    const y = applyFilters(x, { lff: 1, hff: 0, notch: 0 }, fs);
    const peak = y.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0);
    expect(peak).toBeGreaterThan(100);
  });

  it('low-pass is −3 dB at the cut-off and passes DC', () => {
    for (const fc of [15, 35, 70]) {
      const q = [lowpass(fc, fs)];
      expect(db(magnitude(q, fc, fs))).toBeCloseTo(-3.01, 1);
      expect(magnitude(q, 0, fs)).toBeCloseTo(1, 6);
    }
  });

  it('60 Hz notch removes mains but leaves alpha alone', () => {
    const q = [notch(60, fs)];
    expect(db(magnitude(q, 60, fs))).toBeLessThan(-40);
    expect(Math.abs(db(magnitude(q, 10, fs)))).toBeLessThan(0.1);
    expect(Math.abs(db(magnitude(q, 40, fs)))).toBeLessThan(0.5);
  });
});

describe('filtering signals', () => {
  it('a 70 Hz HFF passes a 10 Hz sine with < 0.2 dB change', () => {
    const x = sine(10, 10, 50);
    const y = applyFilters(x, { lff: 0, hff: 70, notch: 0 }, fs);
    expect(Math.abs(db(rms(y, fs) / rms(x, fs)))).toBeLessThan(0.2);
  });

  it('the notch strips a 60 Hz component from a mixed signal', () => {
    const a = sine(10, 10, 40);
    const m = sine(60, 10, 10);
    const x = a.map((v, i) => v + m[i]);
    const y = applyFilters(x, { lff: 0, hff: 0, notch: 60 }, fs);
    const resid = y.map((v, i) => v - a[i]);
    expect(rms(resid, 2 * fs)).toBeLessThan(0.3);
  });

  it('LFF removes a DC offset without a switch-on transient', () => {
    const x = sine(10, 8, 20).map((v) => v + 500);
    const y = applyFilters(x, { lff: 1, hff: 0, notch: 0 }, fs);
    // Mean over the first second already near zero, and no large initial step.
    let mean = 0;
    for (let i = 0; i < fs; i++) mean += y[i] / fs;
    expect(Math.abs(mean)).toBeLessThan(5);
    expect(Math.abs(y[0])).toBeLessThan(60);
  });

  it('settings with everything off are the identity', () => {
    const x = sine(7, 2, 30);
    expect(designChain({ lff: 0, hff: 0, notch: 0 }, fs)).toHaveLength(0);
    expect(Array.from(applyChain(x, [], fs))).toEqual(Array.from(x));
  });
});
