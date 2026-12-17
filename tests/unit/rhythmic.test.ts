import { describe, expect, it } from 'vitest';
import { applyFilters } from '../../src/engine/filters';
import { getScenario } from '../../src/engine/scenarios';
import { detectSpikes, SPIKE_THRESHOLDS } from '../../src/engine/spike-detect';
import { synthesize } from '../../src/engine/synth';

describe('lateralized rhythmic delta (LRDA)', () => {
  const rec = synthesize(getScenario('left-temporal-lrda'), 3);
  const runs = rec.annotations.filter((a) => a.pattern === 'lateralized-rhythmic-delta');
  const ch = (e: string) => rec.data[rec.channels.indexOf(e)];
  const bip = (a: string, b: string) =>
    applyFilters(ch(a).map((v, i) => v - ch(b)[i]) as Float32Array, { lff: 1, hff: 70, notch: 0 }, rec.fs);
  const pp = (x: Float32Array, t0: number, t1: number) => {
    let mx = -Infinity, mn = Infinity;
    for (let i = Math.round(t0 * rec.fs); i < Math.round(t1 * rec.fs); i++) (mx = Math.max(mx, x[i])), (mn = Math.min(mn, x[i]));
    return mx - mn;
  };
  /** Median 2 s peak-to-peak inside the runs and well away from them. */
  const inOut = (x: Float32Array) => {
    const a: number[] = [], b: number[] = [];
    for (let t = 2; t < rec.n / rec.fs - 4; t += 2) {
      if (runs.some((r) => t >= r.start + 1 && t + 2 <= r.end - 1)) a.push(pp(x, t, t + 2));
      else if (!runs.some((r) => t + 2 >= r.start - 1 && t <= r.end + 1)) b.push(pp(x, t, t + 2));
    }
    const med = (v: number[]) => v.sort((p, q) => p - q)[Math.floor(v.length / 2)];
    return [med(a), med(b)];
  };

  it('is frequent (10–49 % of the record) in runs of six cycles or more', () => {
    const prev = runs.reduce((s, a) => s + a.end - a.start, 0) / (rec.n / rec.fs);
    expect(prev).toBeGreaterThan(0.1);
    expect(prev).toBeLessThan(0.5);
    expect(runs.some((a) => a.end - a.start >= 10)).toBe(true);
    for (const a of runs) expect((a.end - a.start) * 1.3).toBeGreaterThanOrEqual(6);
    expect(runs.every((a) => /^LRDA · Left temporal · 1\.5 Hz/.test(a.label))).toBe(true);
  });

  it('is rhythmic and monomorphic: even cycles of much the same size, not polymorphic delta', () => {
    const x = applyFilters(bip('T7', 'P7'), { lff: 0.5, hff: 4, notch: 0 }, rec.fs);
    let ok = 0, tot = 0, sum = 0, count = 0;
    const periods: number[] = [], sizes: number[] = [];
    for (const a of runs) {
      const ups: number[] = [];
      for (let i = Math.round((a.start + 1.5) * rec.fs); i < Math.round((a.end - 1.5) * rec.fs); i++) if (x[i - 1] < 0 && x[i] >= 0) ups.push(i / rec.fs);
      for (let j = 1; j < ups.length; j++) {
        (sum += ups[j] - ups[j - 1]), count++;
        periods.push(ups[j] - ups[j - 1]);
        sizes.push(pp(x, ups[j - 1], ups[j]));
      }
      for (let j = 2; j < ups.length; j++) {
        const p1 = ups[j - 1] - ups[j - 2];
        tot++;
        if (Math.abs(ups[j] - ups[j - 1] - p1) / p1 < 0.5) ok++;
      }
    }
    // ACNS 2021 asks that most cycles differ in length by under 50 % from the next; LRDA is far
    // more even than that: every pair here, cycle length and wave size each varying about 10 %.
    expect(ok / tot).toBeGreaterThan(0.98);
    const cv = (v: number[]) => {
      const m = v.reduce((p, q) => p + q, 0) / v.length;
      return Math.sqrt(v.reduce((p, q) => p + (q - m) ** 2, 0) / v.length) / m;
    };
    expect(cv(periods)).toBeLessThan(0.15);
    expect(cv(sizes)).toBeLessThan(0.2);
    const hz = count / sum;
    expect(hz).toBeGreaterThan(1.2);
    expect(hz).toBeLessThan(1.8);
  });

  it('is lateralized: large in the left temporal chain, the right unchanged', () => {
    const [lin, lout] = inOut(bip('T7', 'P7'));
    expect(lin).toBeGreaterThan(80);
    expect(lin).toBeLessThan(150); // ACNS "medium" amplitude, 50–149 µV
    expect(lin / lout).toBeGreaterThan(2.3);
    const [rin, rout] = inOut(bip('T8', 'P8'));
    expect(rin / rout).toBeLessThan(1.2);
  });

  it('is not taken for spikes by the detector', () => {
    expect(detectSpikes(rec, SPIKE_THRESHOLDS.high).length).toBeLessThan(2);
  });
}, 30000);
