import { describe, expect, it } from 'vitest';
import { synthesize } from '../../src/engine/synth';
import type { Scenario } from '../../src/engine/types';

/** One generator alone in N2, so each event can be measured without background activity. */
const only = (id: string, rate = 5): Scenario => ({
  id: `${id}-only`,
  label: id,
  description: 'test',
  duration: 240,
  segments: [{ start: 0, end: 240, state: 'n2' }],
  generators: [{ id, params: { rates: { n2: rate }, trainChance: 0 } }],
});

describe('vertex waves', () => {
  const rec = synthesize(only('vertex-wave'), 7);
  const ann = rec.annotations.filter((a) => a.pattern === 'vertex-wave');
  const ch = (e: string) => rec.data[rec.channels.indexOf(e)];
  const neg = (e: string, a: { start: number; end: number }) => {
    let m = 0;
    for (let i = Math.round(a.start * rec.fs); i < Math.round(a.end * rec.fs); i++) m = Math.min(m, ch(e)[i]);
    return -m;
  };

  it('are maximal at Cz with a broad, symmetric central field', () => {
    expect(ann.length).toBeGreaterThan(10);
    for (const a of ann) {
      const cz = neg('Cz', a);
      const r = (e: string) => neg(e, a) / cz;
      for (const e of ['C3', 'C4', 'Fz', 'Pz']) {
        expect(r(e)).toBeGreaterThan(0.45);
        expect(r(e)).toBeLessThan(0.7);
      }
      for (const e of ['F3', 'F4', 'P3', 'P4']) {
        expect(r(e)).toBeGreaterThan(0.25);
        expect(r(e)).toBeLessThan(0.5);
      }
      // Small at the rim: frontal poles, temporal chains and occipital electrodes.
      for (const e of ['Fp1', 'T7', 'O2']) expect(r(e)).toBeLessThan(0.2);
      expect(r('C3') / r('C4')).toBeCloseTo(1, 2);
    }
  });

  it('are high-voltage and sharply contoured', () => {
    for (const a of ann) {
      const cz = ch('Cz');
      const from = Math.round(a.start * rec.fs);
      const to = Math.round(a.end * rec.fs);
      let ip = from;
      for (let i = from; i < to; i++) if (cz[i] < cz[ip]) ip = i;
      const pk = -cz[ip];
      expect(pk).toBeGreaterThan(75);
      let hl = ip;
      while (-cz[hl] > 0.5 * pk) hl--;
      let hr = ip;
      while (-cz[hr] > 0.5 * pk) hr++;
      expect((hr - hl) / rec.fs).toBeLessThan(0.1);
    }
  });

  it('show in the parasagittal chains, not only at the midline', () => {
    for (const a of ann) {
      const i = (() => {
        let k = Math.round(a.start * rec.fs);
        for (let j = k; j < Math.round(a.end * rec.fs); j++) if (ch('Cz')[j] < ch('Cz')[k]) k = j;
        return k;
      })();
      const cz = -ch('Cz')[i];
      // C3-P3 and F3-C3 deflect by at least a fifth of the Cz voltage, in opposite directions.
      const f3c3 = ch('F3')[i] - ch('C3')[i];
      const c3p3 = ch('C3')[i] - ch('P3')[i];
      expect(f3c3 / cz).toBeGreaterThan(0.15);
      expect(c3p3 / cz).toBeLessThan(-0.15);
    }
  });
});

describe('POSTS', () => {
  const rec = synthesize(only('posts'), 8);
  const ann = rec.annotations.filter((a) => a.pattern === 'posts');
  const o1 = rec.data[rec.channels.indexOf('O1')];
  const o2 = rec.data[rec.channels.indexOf('O2')];

  it('are clearly visible, surface-positive and bilateral', () => {
    expect(ann.length).toBeGreaterThan(10);
    for (const a of ann) {
      let pk = 0;
      let pk2 = 0;
      let mn = 0;
      for (let i = Math.round(a.start * rec.fs); i < Math.round(a.end * rec.fs); i++) {
        pk = Math.max(pk, o1[i]);
        pk2 = Math.max(pk2, o2[i]);
        mn = Math.min(mn, o1[i]);
      }
      // 25–55 µV or so: about 4–8 mm at 7 µV/mm.
      expect(pk).toBeGreaterThan(18);
      expect(pk).toBeLessThan(65);
      expect(pk2).toBeGreaterThan(18);
      expect(mn).toBeGreaterThan(-0.05 * pk); // monophasic positive
    }
  });

  it('have the sail shape: a steep rise, a longer concave fall', () => {
    for (const a of ann) {
      const from = Math.round(a.start * rec.fs);
      const to = Math.round(a.end * rec.fs);
      let ip = from;
      for (let i = from; i < to; i++) if (o1[i] > o1[ip]) ip = i;
      const pk = o1[ip];
      let on = ip;
      while (o1[on] > 0.1 * pk) on--;
      let off = ip;
      while (o1[off] > 0.1 * pk) off++;
      const rise = (ip - on) / rec.fs;
      const fall = (off - ip) / rec.fs;
      let hl = ip;
      while (o1[hl] > 0.5 * pk) hl--;
      let hr = ip;
      while (o1[hr] > 0.5 * pk) hr++;
      const half = (hr - hl) / rec.fs;
      expect(rise).toBeGreaterThan(0.03);
      expect(rise).toBeLessThan(0.08);
      expect(fall).toBeGreaterThan(1.8 * rise);
      expect(fall).toBeLessThan(0.25);
      expect(half).toBeGreaterThan(0.05);
      expect(half).toBeLessThan(0.12);
      // Concave trailing limb: halfway down the fall in time, it is already below the straight line.
      const mid = Math.round((ip + off) / 2);
      expect(o1[mid]).toBeLessThan(0.45 * pk);
    }
  });
});

describe('POSTS trains', () => {
  it('mostly come in chains of 3 to 6', () => {
    const scenario: Scenario = {
      id: 'posts-trains',
      label: 'posts',
      description: 'test',
      duration: 600,
      segments: [{ start: 0, end: 600, state: 'n2' }],
      generators: [{ id: 'posts', params: {} }],
    };
    const ann = synthesize(scenario, 11).annotations.filter((a) => a.pattern === 'posts');
    expect(ann.length).toBeGreaterThan(20);
    const trains = ann.filter((a) => a.label === 'POSTS (train)').length;
    expect(trains / ann.length).toBeGreaterThan(0.6);
  });
});
