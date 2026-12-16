import { describe, expect, it } from 'vitest';
import { getScenario } from '../../src/engine/scenarios';
import { NORMAL_BACKGROUND } from '../../src/engine/generators';
import { SPIKE_THRESHOLDS, describeDetection, detectSpikes, type SpikeDetection } from '../../src/engine/spike-detect';
import { synthesize } from '../../src/engine/synth';
import type { Recording } from '../../src/engine/types';

/**
 * Add a surface-negative spike (20 ms rise, 30 ms fall) with an after-going slow wave, peaking at
 * `t`, to the electrodes of `field` (weight 1 at the maximum).
 */
function inject(rec: Recording, t: number, field: Record<string, number>, amp: number) {
  for (const [e, w] of Object.entries(field)) {
    const c = rec.data[rec.channels.indexOf(e)];
    for (let i = -Math.round(0.03 * rec.fs); i < Math.round(0.4 * rec.fs); i++) {
      const s = i / rec.fs;
      const spike = s < 0 ? Math.max(0, 1 + s / 0.02) : Math.max(0, 1 - s / 0.03);
      const slow = s > 0.04 && s < 0.36 ? 0.45 * Math.sin((Math.PI * (s - 0.04)) / 0.32) : 0;
      c[Math.round(t * rec.fs) + i] += -amp * w * (spike + slow);
    }
  }
}

const LEFT_TEMPORAL = { T7: 1, F7: 0.6, P7: 0.5, C3: 0.3 };
const RIGHT_FRONTAL = { F4: 1, Fp2: 0.5, C4: 0.6, F8: 0.4, Fz: 0.3 };
const LEFT_OCCIPITAL = { O1: 1, P7: 0.4, P3: 0.4 };
const FIELDS = [LEFT_TEMPORAL, RIGHT_FRONTAL, LEFT_OCCIPITAL];

describe('spike detector', { timeout: 60_000 }, () => {
  it('finds clear spikes in an awake background and places them', () => {
    const rec = synthesize(getScenario('awake-reactivity'), 7);
    const times = Array.from({ length: 12 }, (_, k) => 6 + k * 9.1);
    times.forEach((t, k) => inject(rec, t, FIELDS[k % 3], 150));
    const found = detectSpikes(rec, SPIKE_THRESHOLDS.medium);
    const hits = times.map((t) => found.find((d) => Math.abs(d.t - t) < 0.03));
    expect(hits.filter(Boolean).length).toBeGreaterThanOrEqual(11);
    for (const h of hits.filter((h) => h !== undefined)) expect(h!.kind).toBe('spike');
    // The temporal and frontal spikes phase-reverse (negative) at their maximum.
    const reversals = hits.map((h) => h?.reversal?.electrode);
    expect(reversals.filter((e, k) => k % 3 === 0 && e === 'T7').length).toBeGreaterThanOrEqual(3);
    expect(reversals.filter((e, k) => k % 3 === 1 && e === 'F4').length).toBeGreaterThanOrEqual(3);
    for (const h of hits) if (h?.reversal) expect(h.reversal.polarity).toBe('negative');
    // Occipital: the end of the chain, so no reversal; the channels into O1 carry it.
    const occipital = hits.filter((h, k) => k % 3 === 2 && h);
    for (const h of occipital) expect(h!.reversal).toBeUndefined();
    expect(occipital.filter((h) => h!.channels.slice(0, 2).every((c) => c.endsWith('O1'))).length).toBeGreaterThanOrEqual(3);
    expect(describeDetection(hits[0]!)).toMatch(/phase reversal at T7 \(negative\) · \d+ µV · \d+ ms/);
  });

  it('is quiet in normal recordings: rhythms are not spikes', () => {
    for (const id of ['awake-reactivity', 'mu-rhythm', 'photic-stimulation', 'hyperventilation']) {
      const rec = synthesize(getScenario(id), 7);
      const minutes = rec.n / rec.fs / 60;
      const found = detectSpikes(rec, SPIKE_THRESHOLDS.medium);
      expect(found.length / minutes, id).toBeLessThan(1);
    }
  });

  // One generator in N2 over the normal background, to test what the detector does with it.
  const only = (id: string, params: Record<string, unknown> = {}, seed = 1): Recording =>
    synthesize(
      {
        id: `${id}-only`,
        label: id,
        description: 'test',
        duration: 300,
        segments: [{ start: 0, end: 300, state: 'n2' }],
        generators: [...NORMAL_BACKGROUND.map((g) => ({ id: g })), { id, params }],
      },
      seed,
    );
  const onPattern = (rec: Recording, found: SpikeDetection[], p: string) =>
    found.filter((d) => rec.annotations.some((a) => a.pattern === p && d.t >= a.start - 0.2 && d.t <= a.end + 0.2));

  it('does not take POSTS or lambda waves for spikes: they are surface-positive', () => {
    for (const seed of [1, 2, 3]) {
      const rec = only('posts', { rates: { n2: 12 } }, seed);
      expect(rec.annotations.filter((a) => a.pattern === 'posts').length).toBeGreaterThan(25);
      expect(onPattern(rec, detectSpikes(rec, SPIKE_THRESHOLDS.high), 'posts')).toEqual([]);
    }
    const scan = synthesize(getScenario('visual-scanning'), 7);
    expect(onPattern(scan, detectSpikes(scan, SPIKE_THRESHOLDS.high), 'lambda-waves')).toEqual([]);
  });

  it('sets most vertex waves aside: midline, with a field on both sides', () => {
    let waves = 0, found = 0;
    for (const seed of [1, 2, 3]) {
      const rec = only('vertex-wave', {}, seed);
      waves += rec.annotations.filter((a) => a.pattern === 'vertex-wave').length;
      found += onPattern(rec, detectSpikes(rec, SPIKE_THRESHOLDS.medium), 'vertex-wave').length;
    }
    expect(waves).toBeGreaterThan(50);
    expect(found / waves).toBeLessThan(0.15);
  });

  it('finds most temporal spikes and sharp waves in the abnormal recording, at F7 / T7', () => {
    let total = 0, hits = 0, falseHits = 0, minutes = 0;
    for (const seed of [1, 2, 3]) {
      const rec = synthesize(getScenario('left-temporal-spikes'), seed);
      const ann = rec.annotations.filter((a) => a.pattern === 'temporal-spikes');
      const found = detectSpikes(rec, SPIKE_THRESHOLDS.medium);
      const tp = found.filter((d) => ann.some((a) => d.t >= a.start - 0.05 && d.t <= a.end));
      total += ann.length;
      hits += ann.filter((a) => tp.some((d) => d.t >= a.start - 0.05 && d.t <= a.end)).length;
      falseHits += found.length - tp.length;
      minutes += rec.n / rec.fs / 60;
      for (const d of tp) expect(['F7', 'T7', 'Fp1', 'P7', 'A1'], d.maximum).toContain(d.maximum);
      // Where there is a reversal, it is at the left temporal electrodes.
      for (const d of tp) if (d.reversal) expect(d.reversal.electrode).toMatch(/^(F7|T7|F7–T7)$/);
    }
    expect(hits / total).toBeGreaterThan(0.65);
    expect(falseHits / minutes).toBeLessThan(1);
  });

  it('is deterministic and sorted, with one detection per event', () => {
    const rec = synthesize(getScenario('awake-reactivity'), 3);
    inject(rec, 20, LEFT_TEMPORAL, 150);
    const a = detectSpikes(rec);
    expect(detectSpikes(rec)).toEqual(a);
    for (let i = 1; i < a.length; i++) expect(a[i].t - a[i - 1].t).toBeGreaterThanOrEqual(0.15);
    // Sensitivity only filters: every medium detection is among the high ones.
    const med = detectSpikes(rec, SPIKE_THRESHOLDS.medium);
    for (const d of med) expect(a.some((x) => x.t === d.t)).toBe(true);
  });
});
