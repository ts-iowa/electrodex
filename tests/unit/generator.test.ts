import { describe, expect, it } from 'vitest';
import { applyFilters } from '../../src/engine/filters';
import { GENERATORS } from '../../src/engine/generators';
import { Rng } from '../../src/engine/rng';
import { SCENARIOS } from '../../src/engine/scenarios';
import { ENGINE_VERSION, synthesize } from '../../src/engine/synth';

function rmsWindow(x: Float32Array, fs: number, t0: number, t1: number): number {
  let s = 0;
  const a = Math.round(t0 * fs), b = Math.round(t1 * fs);
  for (let i = a; i < b; i++) s += x[i] * x[i];
  return Math.sqrt(s / (b - a));
}

describe('random streams', () => {
  it('are reproducible and forks are independent of order', () => {
    const a = new Rng(42), b = new Rng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
    const x = new Rng(1).fork('spindles').next();
    const r = new Rng(1);
    r.fork('pdr').next();
    expect(r.fork('spindles').next()).toBe(x);
  });
});

describe('synthetic engine determinism', () => {
  it('same scenario + seed gives identical samples', () => {
    const a = synthesize('routine-adult', 1234, { duration: 20 });
    const b = synthesize('routine-adult', 1234, { duration: 20 });
    expect(a.channels).toEqual(b.channels);
    for (let c = 0; c < a.data.length; c++) expect(a.data[c]).toEqual(b.data[c]);
    expect(a.annotations).toEqual(b.annotations);
    expect(a.meta.engineVersion).toBe(ENGINE_VERSION);
  });

  it('different seeds give different recordings', () => {
    const a = synthesize('routine-adult', 1, { duration: 10 });
    const b = synthesize('routine-adult', 2, { duration: 10 });
    expect(a.data[0]).not.toEqual(b.data[0]);
  });

  it('every scenario uses known generators and produces finite data', () => {
    for (const s of SCENARIOS) {
      for (const g of s.generators) expect(GENERATORS[g.id], g.id).toBeDefined();
      const r = synthesize(s, 99, { duration: 12 });
      // 19 scalp + A1/A2 + EKG, and the photic stimulator only where there is photic stimulation.
      const photic = s.generators.some((g) => g.id === 'photic-driving');
      expect(r.channels).toHaveLength(photic ? 23 : 22);
      for (const ch of r.data) expect(ch.every(Number.isFinite)).toBe(true);
    }
  });
});

describe('physiological plausibility', () => {
  const rec = synthesize('awake-reactivity', 11);
  const fs = rec.fs;
  const ch = (name: string) => applyFilters(rec.data[rec.channels.indexOf(name)], { lff: 1, hff: 70, notch: 60 }, fs);
  const alpha = (name: string) => applyFilters(rec.data[rec.channels.indexOf(name)], { lff: 8, hff: 13, notch: 0 }, fs);

  it('alpha has an anterior-posterior gradient', () => {
    expect(rmsWindow(alpha('O1'), fs, 2, 14)).toBeGreaterThan(3 * rmsWindow(alpha('Fp1'), fs, 2, 14));
  });

  it('the PDR attenuates with eye opening (reactivity)', () => {
    // Eyes open 15–21 s in this scenario.
    const closed = rmsWindow(alpha('O2'), fs, 5, 14);
    const open = rmsWindow(alpha('O2'), fs, 16, 20.5);
    expect(open).toBeLessThan(0.5 * closed);
  });

  it('amplitudes are in a clinical range', () => {
    const r = rmsWindow(ch('O1'), fs, 2, 14);
    expect(r).toBeGreaterThan(8);
    expect(r).toBeLessThan(60);
  });

  it('N2 sleep contains spindles, K-complexes and vertex waves', () => {
    const sleep = synthesize('sleep-n2-n3', 5);
    const kinds = new Set(sleep.annotations.map((a) => a.pattern));
    for (const k of ['sleep-spindle', 'k-complex', 'vertex-wave']) expect(kinds).toContain(k);
    const sp = sleep.annotations.filter((a) => a.pattern === 'sleep-spindle');
    for (const s of sp) {
      const state = sleep.segments.find((g) => s.start >= g.start && s.start < g.end)!.state;
      expect(['n2', 'n3']).toContain(state);
    }
  });
});
