import { combineFields, gaussianField } from '../fields';
import { band, shapedNoise, slowEnvelope } from '../noise';
import type { PatternGenerator } from '../types';
import { phaseFromFrequency } from './shapes';

/* ------------------------------------------------------------------------------------------ */
/* Lateralized rhythmic delta activity (LRDA)                                                  */
/* ------------------------------------------------------------------------------------------ */

export interface RhythmicDeltaParams {
  side: 'left' | 'right';
  /** Typical frequency (Hz). Each run takes its own frequency within ±frequencySpread. */
  frequency: number;
  frequencySpread: number;
  /**
   * Cycle-to-cycle variation of the period (SD, as a fraction). ACNS 2021: in rhythmic activity
   * the period of most cycles differs by less than 50 % from the next; real LRDA is far more even
   * than that, about 5–15 %.
   */
  jitter: number;
  /** Peak amplitude (µV, to an ideal reference) at the field maximum, chosen once per run. */
  amplitudeMin: number;
  amplitudeMax: number;
  /** Second-harmonic content: a little gives the rounded-sawtooth look of real LRDA. */
  harmonic: number;
  /**
   * Runs as [start, end] seconds. When omitted they are drawn at random: runs of runMin–runMax s
   * (with a share of very brief runs, 5–8 s, still six cycles or more) separated by gaps of gapMin–gapMax s.
   */
  runs?: Array<[number, number]>;
  runMin: number;
  runMax: number;
  veryBriefChance: number;
  gapMin: number;
  gapMax: number;
  /**
   * Centre of the field (degrees) and its spread. Default: on T7 (T8), so that on the
   * longitudinal bipolar montage the run is largest in F7-T7 and T7-P7, reverses phase at T7,
   * and is about half that size in Fp1-F7 and P7-O1. A centre between two electrodes of a chain
   * (say F7 and T7) leaves them equipotential: their channel goes nearly flat while the channels
   * either side are large, which reads as a field that makes no sense.
   */
  polar: number;
  azimuth: number;
  width: number;
  /**
   * Irregular (polymorphic) delta from the same region between the runs, RMS µV at the maximum.
   * A focal lesion gives both; it is what LRDA has to be told apart from. 0 for none.
   */
  polymorphic: number;
}

/**
 * LRDA (ACNS standardized critical care EEG terminology, 2021): rhythmic delta, 0.5–4 Hz, of
 * fairly uniform shape and duration with no interval between waves, at least six cycles, on one
 * side (or clearly larger on one side). Real LRDA is usually 1–2 Hz, temporal or frontotemporal,
 * in runs of seconds to minutes, and follows an acute, usually cortical, lesion (intracerebral or
 * subarachnoid haemorrhage most often); it carries a seizure risk much like that of LPDs
 * (Gaspard 2013). Here it is a train of smooth waves at a steady rate under a short ramp at each
 * end, from one lateral source, plus irregular delta from the same region between the runs.
 */
export const rhythmicDelta: PatternGenerator<RhythmicDeltaParams> = {
  id: 'lateralized-rhythmic-delta',
  label: 'Lateralized rhythmic delta (LRDA)',
  description:
    'Runs of 1–2 Hz rhythmic delta over one temporal region, with irregular delta from the same region between them.',
  kind: 'transient',
  defaults: {
    side: 'left',
    frequency: 1.5,
    frequencySpread: 0.2,
    jitter: 0.03,
    amplitudeMin: 55,
    amplitudeMax: 68,
    harmonic: 0.15,
    runMin: 10,
    runMax: 40,
    veryBriefChance: 0.2,
    gapMin: 12,
    gapMax: 40,
    polar: 90,
    azimuth: -90,
    width: 25,
    polymorphic: 0,
  },
  generate(ctx, p) {
    const { fs, n, duration, rng } = ctx;
    const right = p.side === 'right';
    const azimuth = right ? Math.abs(p.azimuth) : -Math.abs(p.azimuth);
    const sideName = right ? 'Right' : 'Left';
    // The field: regional, maximal on the mid-temporal electrode, with a little spread over the
    // rest of the hemisphere (C3 about a third of T7, the right side nothing).
    const field = combineFields([
      [gaussianField({ polar: p.polar, azimuth }, p.width), 1],
      [gaussianField({ polar: 70, azimuth }, 50), 0.15],
    ]);

    let runs = p.runs;
    if (!runs) {
      runs = [];
      let t = rng.uniform(4, 14);
      while (t < duration - 6) {
        const len = rng.chance(p.veryBriefChance) ? rng.uniform(5, 8) : rng.uniform(p.runMin, p.runMax);
        const end = Math.min(duration - 2, t + len);
        if (end - t >= 5) runs.push([t, end]);
        t = end + rng.uniform(p.gapMin, p.gapMax);
      }
    }

    const sig = new Float32Array(n);
    // Run envelope (0..1) for the whole recording, so the irregular delta can make way for it.
    const runEnv = new Float32Array(n);
    const wander = shapedNoise(n, fs, rng, band(0, 0.8));
    const swell = slowEnvelope(n, fs, rng, 0.05, 0.2);
    for (const [start, end] of runs) {
      const f0 = p.frequency + rng.uniform(-p.frequencySpread, p.frequencySpread);
      const amp = rng.uniform(p.amplitudeMin, p.amplitudeMax);
      const i0 = Math.max(0, Math.round(start * fs));
      const i1 = Math.min(n, Math.round(end * fs));
      const ramp = Math.round((1.2 / f0) * fs); // about one and a half waves to build up and fade
      const m = i1 - i0;
      const phase = phaseFromFrequency((i) => f0 * (1 + p.jitter * wander[i0 + i]), fs, m, rng.uniform(0, 2 * Math.PI));
      for (let k = 0; k < m; k++) {
        const up = Math.min(1, k / ramp, (m - 1 - k) / ramp);
        const e = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, up));
        const ph = phase[k];
        runEnv[i0 + k] = e;
        sig[i0 + k] += amp * e * swell[i0 + k] * (Math.sin(ph) + p.harmonic * Math.sin(2 * ph)) / (1 + p.harmonic);
      }
      const cycles = (phase[m - 1] - phase[0]) / (2 * Math.PI);
      // ACNS: report frequency in 0.5 Hz steps; a run needs at least six cycles to count.
      const hz = Math.round(f0 * 2) / 2;
      ctx.annotate({
        start,
        end,
        pattern: 'lateralized-rhythmic-delta',
        label: `LRDA · ${sideName} temporal · ${hz.toFixed(1)} Hz${end - start < 10 ? ' · very brief' : ''}${cycles < 6 ? ' (under 6 cycles)' : ''}`,
        electrodes: right ? ['F8', 'T8', 'P8'] : ['F7', 'T7', 'P7'],
        sustained: true,
      });
    }

    if (p.polymorphic > 0) {
      // Irregular 0.5–3 Hz delta: band-limited noise gated on and off, so the waves vary in
      // length and size and come and go, unlike the even trains of the runs.
      const poly = shapedNoise(n, fs, rng, band(1.2, 1.0));
      const gate = shapedNoise(n, fs, rng, band(0, 0.4));
      let s = 0;
      for (let i = 0; i < n; i++) s += (gate[i] = Math.max(0, gate[i] + 0.4)) ** 2;
      const k = s > 0 ? 1 / Math.sqrt(s / n) : 0;
      for (let i = 0; i < n; i++) sig[i] += p.polymorphic * poly[i] * gate[i] * k * (1 - runEnv[i]);
    }
    ctx.add(field, sig);
  },
};
