import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, applyFilters } from '../../src/engine/filters';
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
  const apex = (a: { start: number; end: number }) => {
    let ip = Math.round(a.start * rec.fs);
    for (let i = ip; i < Math.round(a.end * rec.fs); i++) if (o1[i] > o1[ip]) ip = i;
    return ip;
  };

  it('are clearly visible, surface-positive and bilaterally synchronous', () => {
    expect(ann.length).toBeGreaterThan(10);
    for (const a of ann) {
      const ip = apex(a);
      const pk = o1[ip];
      // 20–45 µV or so at O1 (published range 20–75 µV, mean about 31 µV).
      expect(pk).toBeGreaterThan(16);
      expect(pk).toBeLessThan(55);
      expect(o2[ip]).toBeGreaterThan(0.6 * pk);
      let ip2 = ip - 20;
      for (let i = ip - 20; i < ip + 20; i++) if (o2[i] > o2[ip2]) ip2 = i;
      expect(Math.abs(ip2 - ip) / rec.fs).toBeLessThan(0.006);
    }
  });

  it('stay occipital: little at the parietal and temporal electrodes, nothing further forward', () => {
    const at = (e: string) => rec.data[rec.channels.indexOf(e)];
    for (const a of ann) {
      const ip = apex(a);
      const pk = o1[ip];
      for (const e of ['P3', 'P4', 'P7', 'P8']) expect(Math.abs(at(e)[ip]) / pk).toBeLessThan(0.15);
      for (const e of ['Pz', 'C3', 'C4', 'Cz', 'T7', 'T8', 'A1', 'A2']) expect(Math.abs(at(e)[ip]) / pk).toBeLessThan(0.08);
      // So in the double banana only the chains ending at O1/O2 show them: C3-P3 and T7-P7
      // deflect by under a sixth of P3-O1.
      const p3o1 = at('P3')[ip] - o1[ip];
      expect(Math.abs(at('C3')[ip] - at('P3')[ip])).toBeLessThan(Math.abs(p3o1) / 6);
      expect(Math.abs(at('T7')[ip] - at('P7')[ip])).toBeLessThan(Math.abs(p3o1) / 6);
    }
  });

  it('are triangular "reversed check marks": straight, near-symmetric limbs and a small trough after', () => {
    for (const a of ann) {
      const ip = apex(a);
      const pk = o1[ip];
      let on = ip;
      while (o1[on] > 0.05 * pk) on--;
      let zero = ip;
      while (o1[zero] > 0) zero++;
      const rise = (ip - on) / rec.fs;
      const fall = (zero - ip) / rec.fs;
      // Positive phase 70–130 ms at its base, limbs of similar length.
      expect(rise + fall).toBeGreaterThan(0.07);
      expect(rise + fall).toBeLessThan(0.13);
      expect(fall / rise).toBeGreaterThan(0.8);
      expect(fall / rise).toBeLessThan(1.5);
      // Straight limbs (a triangle, not a rounded hump or a spike): halfway along each limb in
      // time, the voltage is close to halfway up.
      const midUp = o1[Math.round((on + ip) / 2)] / pk;
      const midDown = o1[Math.round((ip + zero) / 2)] / pk;
      expect(midUp).toBeGreaterThan(0.38);
      expect(midUp).toBeLessThan(0.65);
      expect(midDown).toBeGreaterThan(0.38);
      expect(midDown).toBeLessThan(0.65);
      // Pointed apex: within 10 ms of the peak it has already dropped by a sixth.
      const d = Math.round(0.01 * rec.fs);
      expect(Math.max(o1[ip - d], o1[ip + d])).toBeLessThan(0.86 * pk);
      // The falling limb runs on past the baseline into a small negative trough (no large
      // after-going slow wave), and the return from it is slower than the way down.
      let it = zero;
      for (let i = zero; i < zero + Math.round(0.08 * rec.fs); i++) if (o1[i] < o1[it]) it = i;
      const tr = -o1[it];
      expect(tr).toBeGreaterThan(0.02 * pk);
      expect(tr).toBeLessThan(0.2 * pk);
      let back = it;
      while (o1[back] < -0.2 * tr) back++;
      expect(back - it).toBeGreaterThan(it - zero);
    }
  });

  it('stay easy to see, with a smaller trough, through the default display filters', () => {
    const f = (x: Float32Array) => applyFilters(x, DEFAULT_FILTERS, rec.fs);
    const O1 = f(o1);
    const P3 = f(rec.data[rec.channels.indexOf('P3')]);
    for (const a of ann) {
      let pk = 0;
      let bp = 0;
      let tr = 0;
      for (let i = Math.round(a.start * rec.fs); i < Math.round(a.end * rec.fs); i++) {
        pk = Math.max(pk, O1[i]);
        bp = Math.max(bp, O1[i] - P3[i]);
        tr = Math.min(tr, O1[i]);
      }
      // About 2–6 mm at 7 µV/mm in P3-O1, and the trough stays clearly the smaller phase.
      expect(bp).toBeGreaterThan(13);
      expect(bp).toBeLessThan(45);
      expect(-tr).toBeLessThan(0.55 * pk);
    }
  });
});

describe('POSTS runs', () => {
  const scenario: Scenario = {
    id: 'posts-runs',
    label: 'posts',
    description: 'test',
    duration: 600,
    segments: [{ start: 0, end: 600, state: 'n2' }],
    generators: [{ id: 'posts', params: {} }],
  };
  const rec = synthesize(scenario, 11);
  const ann = rec.annotations.filter((a) => a.pattern === 'posts');
  const o1 = rec.data[rec.channels.indexOf('O1')];

  it('come mostly in short runs, few alone', () => {
    expect(ann.length).toBeGreaterThan(20);
    const runs = ann.filter((a) => a.label === 'POSTS (run)').length;
    expect(runs / ann.length).toBeGreaterThan(0.7);
  });

  it('repeat at 4–6 Hz for 3–7 waves, under 2 s', () => {
    for (const a of ann.filter((x) => x.label === 'POSTS (run)')) {
      expect(a.end - a.start).toBeLessThan(2);
      const from = Math.round(a.start * rec.fs);
      const to = Math.round(a.end * rec.fs);
      let max = 0;
      for (let i = from; i < to; i++) max = Math.max(max, o1[i]);
      const peaks: number[] = [];
      for (let i = from + 1; i < to - 1; i++) {
        if (o1[i] > 0.4 * max && o1[i] >= o1[i - 1] && o1[i] > o1[i + 1]) peaks.push(i);
      }
      expect(peaks.length).toBeGreaterThanOrEqual(3);
      expect(peaks.length).toBeLessThanOrEqual(7);
      for (let k = 1; k < peaks.length; k++) {
        const hz = rec.fs / (peaks[k] - peaks[k - 1]);
        expect(hz).toBeGreaterThan(3.5);
        expect(hz).toBeLessThan(6.8);
      }
    }
  });
});
