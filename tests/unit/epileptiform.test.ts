import { describe, expect, it } from 'vitest';
import { applyFilters } from '../../src/engine/filters';
import { getScenario } from '../../src/engine/scenarios';
import { synthesize } from '../../src/engine/synth';
import type { Scenario } from '../../src/engine/types';

/** Temporal spikes alone (no background), so each discharge can be measured. */
const alone = (params: Record<string, unknown> = {}): Scenario => ({
  id: 'temporal-spikes-only',
  label: 'test',
  description: 'test',
  duration: 300,
  segments: [
    { start: 0, end: 100, state: 'awake-ec' },
    { start: 100, end: 300, state: 'n2' },
  ],
  generators: [{ id: 'temporal-spikes', params }],
});

describe('temporal spikes', () => {
  const rec = synthesize(alone(), 11);
  const ann = rec.annotations.filter((a) => a.pattern === 'temporal-spikes');
  const ch = (e: string) => rec.data[rec.channels.indexOf(e)];
  /** Peak negativity (µV) of an electrode within 30 ms of a discharge's peak (start + 50 ms). */
  const neg = (e: string, t: number) => {
    let m = 0;
    for (let i = Math.round((t + 0.02) * rec.fs); i < Math.round((t + 0.08) * rec.fs); i++) m = Math.min(m, ch(e)[i]);
    return -m;
  };

  it('are sporadic awake and activated by sleep', () => {
    const awake = ann.filter((a) => a.start < 100).length / 100;
    const sleep = ann.filter((a) => a.start >= 100).length / 200;
    expect(awake * 60).toBeGreaterThan(0.3);
    expect(sleep).toBeGreaterThan(2 * awake);
  });

  it('are surface-negative, largest at the left anterior temporal electrodes', () => {
    expect(ann.length).toBeGreaterThan(10);
    for (const a of ann) {
      const peak = Math.max(neg('F7', a.start), neg('T7', a.start));
      expect(peak).toBeGreaterThan(30);
      // The field: the left temporal chain and the ear, little on the right or at the vertex.
      expect(neg('A1', a.start)).toBeGreaterThan(0.3 * peak);
      for (const e of ['T8', 'F8', 'Cz', 'O2']) expect(neg(e, a.start)).toBeLessThan(0.1 * peak);
    }
    expect(ann.every((a) => a.electrodes?.includes('F7'))).toBe(true);
  });

  it('are spikes (under 70 ms) and sharp waves (70–200 ms), with a steeper rise than fall', () => {
    const x = applyFilters(ch('T7'), { lff: 1, hff: 70, notch: 0 }, rec.fs);
    const kinds = new Set(ann.map((a) => (/spike$/.test(a.label) ? 'spike' : 'sharp')));
    expect(kinds).toEqual(new Set(['spike', 'sharp']));
    let steeper = 0;
    for (const a of ann) {
      const i0 = Math.round(a.start * rec.fs);
      let p = i0;
      for (let i = i0; i < i0 + Math.round(0.12 * rec.fs); i++) if (x[i] < x[p]) p = i;
      const half = x[p] / 2;
      let l = p, r = p;
      while (x[l] < half) l--;
      while (x[r] < half) r++;
      const base = (2 * (r - l) * 1000) / rec.fs;
      if (/spike$/.test(a.label)) expect(base).toBeLessThan(75);
      else expect(base).toBeGreaterThan(65), expect(base).toBeLessThan(210);
      if (p - l <= r - p) steeper++;
    }
    // Most rise at least as fast as they fall (each discharge varies).
    expect(steeper / ann.length).toBeGreaterThan(0.7);
  });

  it('can be right-sided', () => {
    const right = synthesize(alone({ side: 'right' }), 11);
    const a = right.annotations.filter((x) => x.pattern === 'temporal-spikes');
    expect(a[0].label).toMatch(/^Right temporal/);
    const r = right.data[right.channels.indexOf('T8')], l = right.data[right.channels.indexOf('T7')];
    const i = Math.round((a[0].start + 0.05) * right.fs);
    expect(Math.min(...r.subarray(i - 8, i + 8))).toBeLessThan(5 * Math.min(0, ...l.subarray(i - 8, i + 8)) - 20);
  });

  it('come in the abnormal recording, which the menu lists', () => {
    const s = getScenario('left-temporal-spikes');
    expect(s.label).toMatch(/abnormal/i);
    expect(s.generators.some((g) => g.id === 'temporal-spikes')).toBe(true);
  });
});
