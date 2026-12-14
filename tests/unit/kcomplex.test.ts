import { describe, expect, it } from 'vitest';
import { applyFilters, DEFAULT_FILTERS } from '../../src/engine/filters';
import { synthesize } from '../../src/engine/synth';
import type { Recording, Scenario } from '../../src/engine/types';

/**
 * K-complex morphology against the AASM definition: a well-delineated negative sharp wave,
 * immediately followed by a positive component, total duration ≥ 0.5 s, maximal frontally.
 * Checked on K-complexes alone (no background, no spindles) so each one can be measured.
 */

const ONLY_KC: Scenario = {
  id: 'kc-only',
  label: 'K-complexes only',
  description: 'test',
  duration: 240,
  segments: [{ start: 0, end: 240, state: 'n2' }],
  generators: [{ id: 'k-complex', params: { spindleChance: 0, rates: { n2: 5 } } }],
};

interface Shape {
  negPeak: number; // µV (negative)
  posPeak: number; // µV (positive)
  rise: number; // onset (10 % of the peak) to negative peak, s
  negToZero: number; // negative peak to the zero crossing, s
  posDelay: number; // negative peak to positive peak, s
  duration: number; // onset to the end of the positive wave (10 % of its peak), s
  /**
   * Apex sharpness on the leading side: time from 75 % to the peak over time from 25 % to the
   * peak. A Gaussian (rounded) peak gives 0.46; smaller means a more pointed, sharper wave.
   */
  apex: number;
  /** Width of the negative wave at half its peak, s. */
  halfWidth: number;
}

function measure(x: Float32Array, fs: number, from: number, to: number): Shape {
  const a = Math.max(0, Math.round(from * fs));
  const b = Math.min(x.length, Math.round(to * fs));
  let iN = a;
  for (let i = a; i < b; i++) if (x[i] < x[iN]) iN = i;
  let iP = iN;
  for (let i = iN; i < b; i++) if (x[i] > x[iP]) iP = i;
  const neg = x[iN];
  const pos = x[iP];
  let on = iN;
  while (on > a && x[on] < 0.1 * neg) on--;
  let zero = iN;
  while (zero < b && x[zero] < 0) zero++;
  let end = iP;
  while (end < b && x[end] > 0.1 * pos) end++;
  const back = (frac: number) => {
    let i = iN;
    while (i > a && x[i] < frac * neg) i--;
    return iN - i;
  };
  return {
    negPeak: neg,
    posPeak: pos,
    rise: (iN - on) / fs,
    negToZero: (zero - iN) / fs,
    posDelay: (iP - iN) / fs,
    duration: (end - on) / fs,
    apex: back(0.75) / back(0.25),
    halfWidth: (() => {
      let l = iN, r = iN;
      while (l > a && x[l] < 0.5 * neg) l--;
      while (r < b && x[r] < 0.5 * neg) r++;
      return (r - l) / fs;
    })(),
  };
}

function kcs(seed: number) {
  const rec = synthesize(ONLY_KC, seed);
  const ann = rec.annotations.filter((a) => a.pattern === 'k-complex');
  const ch = (name: string) => rec.data[rec.channels.indexOf(name)];
  return { rec, ann, ch };
}

const peakAt = (rec: Recording, x: Float32Array, from: number, to: number) => {
  let m = 0;
  const a = Math.max(0, Math.round(from * rec.fs));
  const b = Math.min(x.length, Math.round(to * rec.fs));
  for (let i = a; i < b; i++) m = Math.min(m, x[i]);
  return Math.abs(m);
};

describe('K-complex morphology', () => {
  for (const seed of [1, 2, 3]) {
    it(`seed ${seed}: sharp negative wave, then a slower positive wave, ≥ 0.5 s in all`, () => {
      const { rec, ann, ch } = kcs(seed);
      expect(ann.length).toBeGreaterThan(5);
      for (const k of ann) {
        const m = measure(ch('Fz'), rec.fs, k.start - 0.2, k.end + 0.6);
        // A high-voltage negative wave at Fz (referential).
        expect(-m.negPeak).toBeGreaterThanOrEqual(100);
        expect(-m.negPeak).toBeLessThanOrEqual(250);
        // Sharp: a steep leading limb (steeper and shorter than the return to baseline).
        expect(m.rise).toBeGreaterThan(0.1);
        expect(m.rise).toBeLessThan(0.3);
        expect(m.rise).toBeLessThan(m.negToZero);
        expect(m.apex).toBeLessThan(0.42);
        // A slow wave component, not a spike or sharp transient: ≈ 0.25–0.35 s at half height.
        expect(m.halfWidth).toBeGreaterThan(0.22);
        expect(m.halfWidth).toBeLessThan(0.4);
        // Immediately followed by a clear, slower positive component.
        expect(m.posDelay).toBeGreaterThan(0.35);
        expect(m.posDelay).toBeLessThan(0.7);
        expect(m.posPeak / -m.negPeak).toBeGreaterThan(0.3);
        expect(m.posPeak / -m.negPeak).toBeLessThan(0.8);
        // Total duration at least 0.5 s (and not a slow wave).
        expect(m.duration).toBeGreaterThanOrEqual(0.8);
        expect(m.duration).toBeLessThan(1.8);
      }
    });
  }

  it('is maximal frontally, symmetric, and widespread', () => {
    const { rec, ann, ch } = kcs(4);
    for (const k of ann) {
      const at = (e: string) => peakAt(rec, ch(e), k.start, k.end);
      expect(at('Fz')).toBeGreaterThan(at('Cz'));
      expect(at('Cz')).toBeGreaterThan(at('Pz'));
      expect(at('Fz')).toBeGreaterThan(at('O1'));
      expect(at('F3') / at('F4')).toBeCloseTo(1, 2);
      expect(at('C3') / at('C4')).toBeCloseTo(1, 2);
      // Diffuse, not just midline: most of the Fz voltage over the frontal poles and the lateral
      // frontal and central electrodes, about a third in the temporal and parietal chains, and
      // a little even occipitally and at the ears.
      expect(at('Cz') / at('Fz')).toBeGreaterThan(0.7);
      for (const e of ['Fp1', 'Fp2', 'F3', 'F4']) expect(at(e) / at('Fz')).toBeGreaterThan(0.65);
      for (const e of ['F7', 'F8', 'C3', 'C4']) expect(at(e) / at('Fz')).toBeGreaterThan(0.45);
      for (const e of ['T7', 'T8', 'P3', 'P4']) expect(at(e) / at('Fz')).toBeGreaterThan(0.25);
      expect(at('O1') / at('Fz')).toBeGreaterThan(0.05);
      expect(at('O1') / at('Fz')).toBeLessThan(0.25);
    }
  });

  it('keeps its shape through the default display filters (LFF 1 Hz, HFF 70 Hz)', () => {
    const { rec, ann, ch } = kcs(5);
    const fz = applyFilters(ch('Fz'), DEFAULT_FILTERS, rec.fs);
    for (const k of ann) {
      const m = measure(fz, rec.fs, k.start - 0.2, k.end + 0.6);
      expect(-m.negPeak).toBeGreaterThan(75);
      expect(m.rise).toBeLessThan(0.3);
      // (Apex sharpness is checked on the unfiltered wave: the high-pass trims the slow start of
      // the onset, which makes that ratio meaningless here.)
      // Still broader than a sharp wave (70–200 ms in all) after the high-pass.
      expect(m.halfWidth).toBeGreaterThan(0.17);
      expect(m.posDelay).toBeGreaterThan(0.3);
      expect(m.posPeak / -m.negPeak).toBeGreaterThan(0.3);
      expect(m.duration).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('is broader and more frontal than a vertex wave', () => {
    const only = (id: string): Scenario => ({ ...ONLY_KC, id: `${id}-only`, generators: [{ id, params: { spindleChance: 0, rates: { n2: 5 } } }] });
    const stats = (id: string) => {
      const rec = synthesize(only(id), 6);
      const fz = rec.data[rec.channels.indexOf('Fz')];
      const cz = rec.data[rec.channels.indexOf('Cz')];
      const ann = rec.annotations.filter((x) => x.pattern === id);
      const ratio = ann.reduce((r, x) => r + peakAt(rec, fz, x.start, x.end) / peakAt(rec, cz, x.start, x.end), 0) / ann.length;
      const width = ann.reduce((w, x) => w + measure(cz, rec.fs, x.start - 0.2, x.end + 0.6).rise, 0) / ann.length;
      return { n: ann.length, ratio, width };
    };
    const kc = stats('k-complex');
    const vw = stats('vertex-wave');
    expect(kc.n).toBeGreaterThan(5);
    expect(vw.n).toBeGreaterThan(5);
    // K-complex: Fz ≥ Cz. Vertex wave: Cz maximum.
    expect(kc.ratio).toBeGreaterThan(1);
    expect(vw.ratio).toBeLessThan(1);
    // The K-complex negative wave builds up over about twice as long.
    expect(kc.width).toBeGreaterThan(1.8 * vw.width);
  });
});
