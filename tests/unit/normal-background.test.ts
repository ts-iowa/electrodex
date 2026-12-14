/**
 * Dex section 1 (normal background): mu rhythm, lambda waves, photic driving and the
 * hyperventilation response. Each test isolates the generator by subtracting the same recording
 * made without it: generators draw from their own random streams, so everything else is identical.
 */
import { describe, expect, it } from 'vitest';
import { applyFilters } from '../../src/engine/filters';
import { derive } from '../../src/engine/pipeline';
import { getScenario } from '../../src/engine/scenarios';
import { synthesize } from '../../src/engine/synth';
import type { Recording, Scenario } from '../../src/engine/types';

const without = (s: Scenario, id: string): Scenario => ({ ...s, generators: s.generators.filter((g) => g.id !== id) });

/** The generator's own contribution, per channel (referential µV). */
function isolate(scenario: string, id: string, seed: number): { rec: Recording; only: (ch: string) => Float32Array } {
  const s = getScenario(scenario);
  const rec = synthesize(s, seed);
  const base = synthesize(without(s, id), seed);
  return {
    rec,
    only: (ch: string) => {
      const k = rec.channels.indexOf(ch);
      return rec.data[k].map((v, i) => v - base.data[k][i]);
    },
  };
}

const rms = (x: Float32Array, fs: number, t0: number, t1: number) => {
  let s = 0;
  const a = Math.round(t0 * fs), b = Math.round(t1 * fs);
  for (let i = a; i < b; i++) s += x[i] * x[i];
  return Math.sqrt(s / (b - a));
};

/** Amplitude of the component at `f` Hz (Fourier coefficient) over [t0, t1). */
function amplitudeAt(x: Float32Array, fs: number, f: number, t0: number, t1: number): number {
  let re = 0, im = 0;
  const a = Math.round(t0 * fs), b = Math.round(t1 * fs);
  for (let i = a; i < b; i++) {
    const w = (2 * Math.PI * f * i) / fs;
    re += x[i] * Math.cos(w);
    im += x[i] * Math.sin(w);
  }
  return (2 * Math.hypot(re, im)) / (b - a);
}

describe('mu rhythm', () => {
  const { rec, only } = isolate('mu-rhythm', 'mu-rhythm', 3101);
  const fs = rec.fs;
  const c3 = only('C3'), c4 = only('C4'), o1 = only('O1'), fz = only('Fz');

  it('is central, not occipital or frontal', () => {
    const all = (x: Float32Array) => rms(x, fs, 0, rec.n / fs);
    expect(all(c3)).toBeGreaterThan(4 * all(o1));
    expect(all(c3)).toBeGreaterThan(2 * all(fz));
  });

  it('is in the alpha band and arciform (sharp surface-negative peaks)', () => {
    const marks = rec.annotations.filter((a) => a.pattern === 'mu-rhythm' && /^Mu [\d.]+ Hz/.test(a.label));
    expect(marks.length).toBeGreaterThan(3);
    for (const m of marks) {
      const hz = Number(/Mu ([\d.]+) Hz/.exec(m.label)![1]);
      expect(hz).toBeGreaterThanOrEqual(8);
      expect(hz).toBeLessThanOrEqual(11.5);
    }
    // Sharper negative than positive peaks: the most negative values exceed the most positive.
    const x = c3.slice(0, rec.n);
    const sorted = [...x].sort((a, b) => a - b);
    expect(-sorted[Math.floor(0.005 * x.length)]).toBeGreaterThan(1.1 * sorted[Math.floor(0.995 * x.length)]);
  });

  it('is not blocked by eye opening', () => {
    // Eyes closed 0–12 s and 42–54 s, open 12–42 s and 54–90 s; mu similar in both (trains vary).
    const ec = rms(c3, fs, 0, 12) + rms(c4, fs, 0, 12) + rms(c3, fs, 42, 54) + rms(c4, fs, 42, 54);
    const eo = rms(c3, fs, 12, 24) + rms(c4, fs, 12, 24) + rms(c3, fs, 30, 42) + rms(c4, fs, 30, 42);
    expect(eo).toBeGreaterThan(0.6 * ec);
  });

  it('is blocked over the opposite hemisphere by hand movement', () => {
    // Right hand 24–30 s and 79–85 s (blocks C3); left hand 63–69 s (blocks C4).
    const during = rms(c3, fs, 24.5, 29.5) + rms(c3, fs, 79.5, 84.5);
    const contraBefore = rms(c4, fs, 63.5, 68.5);
    expect(during).toBeLessThan(0.25 * (rms(c3, fs, 12, 24) + rms(c3, fs, 30, 42)));
    expect(contraBefore).toBeLessThan(0.15 * rms(c4, fs, 54, 63) + 1);
    expect(rec.notes.some((n) => n.text === 'Moves right hand' && n.t === 24)).toBe(true);
  });
});

describe('lambda waves', () => {
  const { rec, only } = isolate('visual-scanning', 'lambda-waves', 4101);
  const fs = rec.fs;
  const o1 = only('O1'), o2 = only('O2'), f8 = only('F8'), c3 = only('C3');
  const lambdaOnly = (x: Float32Array) => applyFilters(x, { lff: 2, hff: 30, notch: 0 }, fs);

  it('appear only while the picture is scanned', () => {
    // Scanning 13–40 s and 68–94 s; eyes open but fixating 40–55 s.
    const scanning = rms(lambdaOnly(o1), fs, 14, 39);
    expect(scanning).toBeGreaterThan(3);
    expect(rms(lambdaOnly(o1), fs, 41, 54)).toBeLessThan(0.05 * scanning);
  });

  it('are occipital, surface positive and bilaterally synchronous', () => {
    const l1 = lambdaOnly(o1), l2 = lambdaOnly(o2);
    expect(rms(l1, fs, 14, 39)).toBeGreaterThan(5 * rms(lambdaOnly(c3), fs, 14, 39));
    // Unfiltered (a filter adds its own undershoot): the positive phase dominates.
    const sorted = [...o1.slice(14 * fs, 39 * fs)].sort((a, b) => a - b);
    expect(sorted[Math.floor(0.998 * sorted.length)]).toBeGreaterThan(2 * -sorted[Math.floor(0.002 * sorted.length)]);
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 14 * fs; i < 39 * fs; i++) (sxy += l1[i] * l2[i]), (sxx += l1[i] ** 2), (syy += l2[i] ** 2);
    expect(sxy / Math.sqrt(sxx * syy)).toBeGreaterThan(0.95);
  });

  it('come with saccades at F7/F8', () => {
    expect(rms(f8, fs, 14, 39)).toBeGreaterThan(10);
    expect(rms(f8, fs, 41, 54)).toBeLessThan(1);
  });
});

describe('photic driving', () => {
  const { rec, only } = isolate('photic-stimulation', 'photic-driving', 5101);
  const fs = rec.fs;
  const o2 = only('O2'), f4 = only('F4');
  const trains = (getScenario('photic-stimulation').generators.find((g) => g.id === 'photic-driving')!.params as any).trains as Array<{ hz: number; start: number; duration: number }>;

  it('records the stimulator channel', () => {
    expect(rec.channels).toContain('Photic');
    const ph = rec.data[rec.channels.indexOf('Photic')];
    const nine = trains.find((t) => t.hz === 9)!;
    let flashes = 0;
    for (let i = Math.round(nine.start * fs); i < Math.round((nine.start + nine.duration) * fs); i++) if (ph[i] > 0.5 && ph[i - 1] <= 0.5) flashes++;
    expect(flashes).toBe(90);
  });

  it('is time-locked to the flashes, best near the alpha frequency, and occipital', () => {
    const at = (hz: number, k = 1) => {
      const t = trains.find((x) => x.hz === hz)!;
      return amplitudeAt(o2, fs, k * hz, t.start + 0.5, t.start + t.duration);
    };
    expect(at(9)).toBeGreaterThan(5);
    expect(at(9)).toBeGreaterThan(3 * at(30));
    expect(at(9)).toBeGreaterThan(3 * at(1));
    // Harmonic driving: 5 Hz flashes drive the 10 Hz harmonic more than the fundamental.
    expect(at(5, 2)).toBeGreaterThan(at(5, 1));
    // Nothing between trains.
    const nine = trains.find((x) => x.hz === 9)!;
    expect(rms(o2, fs, nine.start + nine.duration + 1.5, nine.start + nine.duration + 7.5)).toBeLessThan(1);
    expect(rms(f4, fs, 20, 228)).toBeLessThan(0.15 * rms(o2, fs, 20, 228));
  });

  it('notes each train and marks the ones with driving', () => {
    expect(rec.notes.filter((n) => n.text.startsWith('Photic ') && n.text.endsWith('Hz'))).toHaveLength(trains.length);
    const marks = rec.annotations.filter((a) => a.pattern === 'photic-driving');
    expect(marks.length).toBeGreaterThan(3);
    for (const m of marks) expect(m.end - m.start).toBeLessThan(10);
  });

  it('is absent from recordings without photic stimulation', () => {
    expect(synthesize('awake-reactivity', 1, { duration: 5 }).channels).not.toContain('Photic');
  });
});

describe('hyperventilation response', () => {
  const { rec, only } = isolate('hyperventilation', 'hyperventilation-response', 6101);
  const fs = rec.fs;
  const f3 = only('F3'), o1 = only('O1'), f4 = only('F4');

  it('builds up during HV and resolves within a minute after', () => {
    // HV 30–210 s.
    expect(rms(f3, fs, 0, 60)).toBeLessThan(0.5);
    const peak = rms(f3, fs, 190, 210);
    expect(peak).toBeGreaterThan(10);
    expect(rms(f3, fs, 100, 120)).toBeLessThan(peak);
    expect(rms(f3, fs, 260, 300)).toBeLessThan(0.05 * peak);
  });

  it('is frontally predominant and bilaterally synchronous', () => {
    expect(rms(f3, fs, 180, 210)).toBeGreaterThan(2 * rms(o1, fs, 180, 210));
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 180 * fs; i < 210 * fs; i++) (sxy += f3[i] * f4[i]), (sxx += f3[i] ** 2), (syy += f4[i] ** 2);
    expect(sxy / Math.sqrt(sxx * syy)).toBeGreaterThan(0.9);
  });

  it('slows from theta to delta', () => {
    const marks = rec.annotations.filter((a) => a.pattern === 'hyperventilation-response');
    expect(marks.length).toBeGreaterThan(1);
    const hz = marks.map((m) => Number(/([\d.]+) Hz/.exec(m.label)![1]));
    expect(hz[hz.length - 1]).toBeLessThan(hz[0]);
    expect(Math.min(...hz)).toBeLessThan(4);
    expect(rec.notes.map((n) => n.text)).toEqual(expect.arrayContaining(['HV start', 'HV end']));
  });
});

describe('light-sleep theta', () => {
  // Theta alone in N2 (50–140 s), through a 4–8 Hz display filter, at C3-P3.
  const thetaOnly = (irregular?: number) => {
    const s = getScenario('sleep-n2-n3');
    const sc: Scenario = {
      ...s,
      duration: 140,
      segments: s.segments.filter((g) => g.start < 140),
      generators: [{ id: 'theta-activity', params: irregular === undefined ? {} : { irregular } }],
    };
    const rec = synthesize(sc, 7);
    const d = derive(rec, 'longitudinal-bipolar', { lff: 4, hff: 8, notch: 0 }, false);
    return { fs: rec.fs, x: d.data[d.channels.findIndex((c) => c.label === 'C3-P3')] };
  };
  /** Coefficient of variation of the theta's size in 0.5 s steps: high when it comes and goes. */
  const variability = ({ x, fs }: { x: Float32Array; fs: number }) => {
    const env: number[] = [];
    for (let t = 52; t < 138; t += 0.5) env.push(rms(x, fs, t, t + 0.5));
    const mean = env.reduce((a, b) => a + b, 0) / env.length;
    return Math.sqrt(env.reduce((a, b) => a + (b - mean) ** 2, 0) / env.length) / mean;
  };

  it('is irregular: uneven groups, not a steady rhythm', () => {
    expect(variability(thetaOnly())).toBeGreaterThan(1.25 * variability(thetaOnly(0)));
  });
});
