import { dipoleField, gaussianField } from '../fields';
import { band, shapedNoise } from '../noise';
import type { PatternGenerator } from '../types';
import { addInto, pulse } from './shapes';

/* ------------------------------------------------------------------------------------------ */
/* Eye blinks (physiologic): frontal positivity from the cornea rolling up (Bell phenomenon)   */
/* ------------------------------------------------------------------------------------------ */

export interface BlinkParams {
  /** Blinks per minute with eyes open. */
  perMinute: number;
  /** Peak positivity at the field centre, µV. */
  amplitudeMin: number;
  amplitudeMax: number;
  /** Add a blink at each eye opening and closure. */
  atTransitions: boolean;
}

export const eyeBlinks: PatternGenerator<BlinkParams> = {
  id: 'eye-blink',
  label: 'Eye blinks',
  description:
    'Physiologic blinks: a smooth, high-voltage positivity at Fp1/Fp2, at eye opening and closure and every few seconds with eyes open.',
  kind: 'artifact',
  defaults: { perMinute: 14, amplitudeMin: 180, amplitudeMax: 300, atTransitions: true },
  generate(ctx, p) {
    const { fs, rng, timeline } = ctx;
    // Source below the frontal rim (over the eyes); Fp1/Fp2 see most of it.
    const field = gaussianField({ polar: 112, azimuth: 0 }, 24);
    const times = timeline.events(rng, { 'awake-eo': p.perMinute }, 1.5, 0.5);
    if (p.atTransitions) {
      for (const t of timeline.transitions('awake-ec', 'awake-eo')) times.push(t + 0.05);
      for (const t of timeline.transitions('awake-eo', 'awake-ec')) times.push(t - 0.05);
    }
    times.sort((a, b) => a - b);
    // Blinks are at least ~1 s apart; drop random ones that crowd a transition blink.
    const kept: number[] = [];
    for (const t of times) if (!kept.length || t - kept[kept.length - 1] >= 1) kept.push(t);
    for (const t of kept) {
      const s = pulse(fs, rng.uniform(0.06, 0.08), rng.uniform(0.1, 0.14));
      const w = new Float32Array(s.wave.length);
      addInto(w, s.wave, 0, rng.uniform(p.amplitudeMin, p.amplitudeMax));
      ctx.add(field, w, Math.round(t * fs) - s.peakIndex);
      ctx.annotate({ start: t - 0.15, end: t + 0.3, pattern: 'eye-blink', label: 'Blink', electrodes: ['Fp1', 'Fp2'] });
    }
  },
};

/* ------------------------------------------------------------------------------------------ */
/* Slow roving lateral eye movements of drowsiness                                             */
/* ------------------------------------------------------------------------------------------ */

export interface SemParams {
  /** RMS µV at F7/F8 in drowsiness. */
  rms: number;
  /** Fraction kept in N2. */
  n2: number;
}

export const slowEyeMovements: PatternGenerator<SemParams> = {
  id: 'slow-eye-movements',
  label: 'Slow roving eye movements',
  description:
    'Slow lateral eye movements of drowsiness: opposite-polarity deflections at F7 and F8 (cornea positive toward the side of gaze).',
  kind: 'artifact',
  defaults: { rms: 34, n2: 0.15 },
  generate(ctx, p) {
    const { fs, n, rng, timeline } = ctx;
    const g = timeline.gain({ 'awake-ec': 0.04, 'awake-eo': 0.1, drowsy: 1, n2: p.n2, n3: 0 }, fs, n, 8);
    const w = shapedNoise(n, fs, rng, band(0.18, 0.12));
    for (let i = 0; i < n; i++) w[i] *= p.rms * g[i];
    ctx.add(dipoleField({ polar: 104, azimuth: -60 }, { polar: 104, azimuth: 60 }, 20), w);
  },
};

/* ------------------------------------------------------------------------------------------ */
/* EKG channel                                                                                 */
/* ------------------------------------------------------------------------------------------ */

export interface EkgParams {
  /** Mean heart rate, beats per minute. */
  rate: number;
  /** Beat-to-beat variability, SD as a fraction of the RR interval. */
  variability: number;
  /** R-wave amplitude on the EKG channel, µV. */
  amplitude: number;
}

export const ekg: PatternGenerator<EkgParams> = {
  id: 'ekg',
  label: 'EKG',
  description: 'A simple synthetic P-QRS-T complex on the EKG channel (no scalp spread).',
  kind: 'background',
  defaults: { rate: 66, variability: 0.04, amplitude: 900 },
  generate(ctx, p) {
    const { fs, n, rng, duration } = ctx;
    const rate = p.rate + rng.uniform(-8, 8);
    const rr0 = 60 / rate;
    const w = new Float32Array(n);
    // Wave components: [offset s, rise SD, fall SD, relative amplitude]
    const parts: Array<[number, number, number, number]> = [
      [-0.16, 0.022, 0.022, 0.12], // P
      [-0.03, 0.007, 0.007, -0.12], // Q
      [0, 0.009, 0.01, 1], // R
      [0.03, 0.008, 0.012, -0.25], // S
      [0.26, 0.045, 0.035, 0.28], // T
    ];
    let t = rng.uniform(0.2, rr0);
    while (t < duration) {
      for (const [off, r, f, a] of parts) {
        const s = pulse(fs, r, f);
        addInto(w, s.wave, Math.round((t + off) * fs) - s.peakIndex, a * p.amplitude);
      }
      t += rr0 * (1 + p.variability * rng.gauss());
    }
    ctx.addAux('EKG', w);
  },
};
