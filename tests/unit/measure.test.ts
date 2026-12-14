import { describe, expect, it } from 'vitest';
import { measure } from '../../src/engine/measure';

const fs = 256;
const sine = (hz: number, amp: number, seconds: number, extra = (_t: number) => 0) =>
  Float32Array.from({ length: Math.round(seconds * fs) }, (_, i) => amp * Math.sin(2 * Math.PI * hz * (i / fs) + 0.3) + extra(i / fs));

describe('measure box', () => {
  it('reads peak-to-peak amplitude and the dominant frequency of a rhythm', () => {
    const x = sine(9.6, 25, 4);
    const m = measure(x, fs, 0, x.length);
    expect(m.peakToPeak).toBeCloseTo(50, 0);
    expect(m.dominantHz!).toBeCloseTo(9.6, 1);
    expect(m.seconds).toBeCloseTo(4, 5);
  });

  it('finds the rhythm under a slow drift and over a short stretch', () => {
    const x = sine(6, 20, 3, (t) => 40 * t);
    expect(measure(x, fs, 0, x.length).dominantHz!).toBeCloseTo(6, 0);
    // 0.5 s holds five cycles of 10 Hz: within 0.5 Hz.
    const y = sine(10, 20, 2);
    expect(Math.abs(measure(y, fs, 128, 256).dominantHz! - 10)).toBeLessThan(0.5);
  });

  it('accepts a box drawn right to left and clamps to the data', () => {
    const x = sine(12, 10, 2);
    const m = measure(x, fs, 600, 100);
    expect(m.seconds).toBeCloseTo((512 - 100) / fs, 5);
    expect(m.dominantHz!).toBeCloseTo(12, 0);
  });

  it('gives no frequency when power only falls with frequency (no peak in the band)', () => {
    // A slow decaying deflection: its spectrum falls steadily from the low edge of the band, so
    // the largest bin is the band edge (1 Hz), which is not a rhythm.
    const n = 3 * fs;
    const x = Float32Array.from({ length: n }, (_, i) => 60 * Math.exp(-(i / fs) / 0.4));
    expect(measure(x, fs, 0, n, 1, 30).dominantHz).toBeNull();
  });

  it('gives no frequency for a stretch under 0.25 s or a flat line', () => {
    const x = sine(10, 20, 2);
    expect(measure(x, fs, 0, 40).dominantHz).toBeNull();
    expect(measure(new Float32Array(512), fs, 0, 512).dominantHz).toBeNull();
  });
});
