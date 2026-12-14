import { combineFields, gaussianField } from '../fields';
import type { StateTable } from '../timeline';
import type { PatternGenerator, SynthContext } from '../types';
import { addInto, burst, pulse, shapedPulse } from './shapes';

type Rates = Partial<StateTable>;

/* ------------------------------------------------------------------------------------------ */
/* Vertex waves                                                                                */
/* ------------------------------------------------------------------------------------------ */

export interface VertexParams {
  /** Events per minute by state. */
  rates: Rates;
  /**
   * Peak negativity range (µV) at Cz in N2; drowsiness uses `drowsyScale` of it. Vertex waves
   * are often the highest-voltage transient of light sleep (commonly 75–200 µV, more in youth).
   */
  amplitudeMin: number;
  amplitudeMax: number;
  drowsyScale: number;
  /**
   * Angular spread of the field around Cz (degrees). Vertex waves are maximal at Cz but have a
   * broad central field: about half the Cz voltage at C3, C4, Fz and Pz and a third at F3, F4,
   * P3 and P4, so they show in the parasagittal chains and reverse phase around Cz.
   */
  width: number;
}

export const vertexWave: PatternGenerator<VertexParams> = {
  id: 'vertex-wave',
  label: 'Vertex wave',
  description:
    'Sharply contoured, surface-negative transient maximal at the vertex (Cz), in drowsiness and N2.',
  kind: 'transient',
  defaults: {
    rates: { drowsy: 3, n2: 5, n3: 1 },
    amplitudeMin: 85,
    amplitudeMax: 170,
    drowsyScale: 0.75,
    width: 42,
  },
  generate(ctx, p) {
    const { fs, rng, timeline } = ctx;
    const field = gaussianField('Cz', p.width);
    for (const t of timeline.events(rng, p.rates, 1.2, 1)) {
      const drowsy = timeline.stateAt(t) === 'drowsy';
      const amp = rng.uniform(p.amplitudeMin, p.amplitudeMax) * (drowsy ? p.drowsyScale : 1);
      // Sharply contoured negative peak (pointed apex, steep limbs; about 70–90 ms wide at half
      // height) with a small, slower positive afterwave.
      const neg = shapedPulse(fs, rng.uniform(0.019, 0.025), rng.uniform(0.03, 0.04), 1.35, 1.4);
      const pos = pulse(fs, 0.06, 0.09);
      const start = Math.round(t * fs) - neg.peakIndex;
      const w = new Float32Array(neg.wave.length + Math.round(0.45 * fs));
      addInto(w, neg.wave, 0, -amp);
      addInto(w, pos.wave, neg.peakIndex + Math.round(0.17 * fs) - pos.peakIndex, amp * 0.28);
      ctx.add(field, w, start);
      ctx.annotate({
        start: t - 0.12,
        end: t + 0.22,
        pattern: 'vertex-wave',
        label: 'Vertex wave',
        electrodes: ['Cz', 'C3', 'C4', 'Fz', 'Pz'],
      });
    }
  },
};

/* ------------------------------------------------------------------------------------------ */
/* Sleep spindles                                                                              */
/* ------------------------------------------------------------------------------------------ */

export interface SpindleParams {
  rates: Rates;
  frequencyMin: number;
  frequencyMax: number;
  durationMin: number;
  durationMax: number;
  amplitudeMin: number;
  amplitudeMax: number;
  width: number;
}

export const SPINDLE_DEFAULTS: SpindleParams = {
  rates: { n2: 6, n3: 2 },
  frequencyMin: 12,
  frequencyMax: 14,
  durationMin: 0.6,
  durationMax: 1.4,
  amplitudeMin: 14,
  amplitudeMax: 32,
  width: 34,
};

/** Spindle field: frontocentral, centred just in front of Cz, bilaterally synchronous. */
const spindleField = (width: number) =>
  combineFields([
    [gaussianField({ polar: 18, azimuth: 0 }, width), 1],
    [gaussianField('C3', width), 0.25],
    [gaussianField('C4', width), 0.25],
  ]);

export function addSpindle(ctx: SynthContext, t: number, p: SpindleParams): number {
  const { fs, rng } = ctx;
  const f = rng.uniform(p.frequencyMin, p.frequencyMax);
  const d = rng.uniform(p.durationMin, p.durationMax);
  const a = rng.uniform(p.amplitudeMin, p.amplitudeMax);
  const w = burst(fs, f, d, rng.uniform(0, 2 * Math.PI), rng.uniform(-0.6, 0.2));
  for (let i = 0; i < w.length; i++) w[i] *= a;
  ctx.add(spindleField(p.width), w, Math.round(t * fs));
  ctx.annotate({
    start: t,
    end: t + d,
    pattern: 'sleep-spindle',
    label: `Spindle ${f.toFixed(0)} Hz`,
    electrodes: ['Fz', 'Cz', 'C3', 'C4'],
  });
  return d;
}

export const sleepSpindle: PatternGenerator<SpindleParams> = {
  id: 'sleep-spindle',
  label: 'Sleep spindle',
  description: '12–14 Hz waxing-and-waning bursts, frontocentral, the hallmark of N2.',
  kind: 'transient',
  defaults: SPINDLE_DEFAULTS,
  generate(ctx, p) {
    for (const t of ctx.timeline.events(ctx.rng, p.rates, 2.5, 1)) addSpindle(ctx, t, p);
  },
};

/* ------------------------------------------------------------------------------------------ */
/* K-complexes                                                                                 */
/* ------------------------------------------------------------------------------------------ */

export interface KComplexParams {
  rates: Rates;
  /** Peak of the negative component at the field maximum (µV, referential). */
  amplitudeMin: number;
  amplitudeMax: number;
  /** Positive component as a fraction of the negative peak. */
  positiveMin: number;
  positiveMax: number;
  /** Probability that a spindle rides on the end of the K-complex. */
  spindleChance: number;
  /** Probability of the small positive deflection that often precedes the negative wave. */
  precursorChance: number;
  /** Angular spread of the field (degrees); K-complexes are widespread. */
  width: number;
}

/**
 * K-complex (AASM scoring manual): a well-delineated, negative, sharp wave immediately followed
 * by a positive component standing out from the background, total duration ≥ 0.5 s, usually
 * maximal in frontal derivations. Bilaterally synchronous and symmetric; often followed by a
 * spindle.
 *
 * Shape, in seconds from the negative peak:
 *   - optional small positive deflection about 0.2 s before (≤ 12 % of the peak);
 *   - negative wave (N550) with a steep leading limb (onset to peak ≈ 0.2 s, pointed apex) and a
 *     slower return, ≈ 0.3 s wide at half height (unfiltered);
 *   - broad positive wave (P900) peaking 0.4–0.5 s after the negative peak, 50–70 % of its size,
 *     back at baseline ≈ 1.2–1.4 s after the onset of the complex.
 * The field is centred between Fz and Cz, nearer Fz, so Fz ≥ Cz > Pz, unlike the vertex wave,
 * which is narrower, briefer and maximal at Cz.
 */
export const kComplex: PatternGenerator<KComplexParams> = {
  id: 'k-complex',
  label: 'K-complex',
  description:
    'Well-delineated sharp negative wave immediately followed by a slower positive wave, at least 0.5 s in all, maximal frontally (Fz), often followed by a spindle.',
  kind: 'transient',
  defaults: {
    rates: { n2: 1.6, n3: 0.6 },
    amplitudeMin: 150,
    amplitudeMax: 250,
    positiveMin: 0.5,
    positiveMax: 0.7,
    spindleChance: 0.5,
    precursorChance: 0.4,
    width: 44,
  },
  generate(ctx, p) {
    const { fs, rng, timeline } = ctx;
    const field = gaussianField({ polar: 30, azimuth: 0 }, p.width);
    for (const t of timeline.events(rng, p.rates, 6, 2)) {
      const amp = rng.uniform(p.amplitudeMin, p.amplitudeMax);
      // Negative component (N550): steep, pointed rise (power 1.5), smoother Gaussian
      // return; about 0.3 s wide at half height.
      const neg = shapedPulse(fs, rng.uniform(0.07, 0.09), rng.uniform(0.16, 0.2), 1.5, 2);
      // Positive component (P900): broad and slower, with a long tail.
      const pos = shapedPulse(fs, rng.uniform(0.15, 0.18), rng.uniform(0.27, 0.33));
      const posDelay = Math.round(rng.uniform(0.42, 0.52) * fs);
      const lead = Math.round(0.35 * fs); // room for the precursor
      const w = new Float32Array(lead + Math.max(neg.wave.length - neg.peakIndex, posDelay + pos.wave.length - pos.peakIndex) + 1);
      const peak = lead; // sample of the negative peak within w
      addInto(w, neg.wave, peak - neg.peakIndex, -amp);
      addInto(w, pos.wave, peak + posDelay - pos.peakIndex, amp * rng.uniform(p.positiveMin, p.positiveMax));
      if (rng.chance(p.precursorChance)) {
        const pre = shapedPulse(fs, 0.05, 0.05);
        addInto(w, pre.wave, peak - Math.round(rng.uniform(0.2, 0.25) * fs) - pre.peakIndex, amp * rng.uniform(0.06, 0.12));
      }
      ctx.add(field, w, Math.round(t * fs) - peak);
      ctx.annotate({ start: t - 0.25, end: t + 1.15, pattern: 'k-complex', label: 'K-complex', electrodes: ['Fz', 'Cz'] });
      if (rng.chance(p.spindleChance)) addSpindle(ctx, t + rng.uniform(0.45, 0.75), SPINDLE_DEFAULTS);
    }
  },
};

/* ------------------------------------------------------------------------------------------ */
/* Positive occipital sharp transients of sleep (POSTS)                                        */
/* ------------------------------------------------------------------------------------------ */

export interface PostsParams {
  rates: Rates;
  /**
   * Peak of each hemisphere's source (µV). Both sources reach both occipital electrodes, so the
   * referential peak at O1/O2 is about 1.4 times this: roughly 25–55 µV, easy to see at the usual
   * 7 µV/mm while still below the alpha and vertex waves.
   */
  amplitudeMin: number;
  amplitudeMax: number;
  /** Chance that POSTS come as a train (3–6 at about 4–5 Hz), as they usually do. */
  trainChance: number;
  width: number;
}

export const posts: PatternGenerator<PostsParams> = {
  id: 'posts',
  label: 'POSTS',
  description:
    'Low-voltage, surface-positive, sail-shaped ("reversed check-mark") occipital transients of drowsiness and light sleep, bilaterally synchronous.',
  kind: 'transient',
  defaults: {
    rates: { drowsy: 3, n2: 5, n3: 1 },
    amplitudeMin: 19,
    amplitudeMax: 34,
    trainChance: 0.75,
    width: 26,
  },
  generate(ctx, p) {
    const { fs, rng, timeline } = ctx;
    const fl = gaussianField('O1', p.width);
    const fr = gaussianField('O2', p.width);
    for (const t of timeline.events(rng, p.rates, 2.5, 1)) {
      const count = rng.chance(p.trainChance) ? 3 + Math.floor(rng.next() * 4) : 1;
      const gap = rng.uniform(0.2, 0.26);
      const amp = rng.uniform(p.amplitudeMin, p.amplitudeMax);
      const asym = rng.uniform(0.85, 1.15);
      for (let k = 0; k < count; k++) {
        // Sail shape: a steep, nearly straight leading limb to a pointed positive apex, then a
        // longer, concave trailing limb (≈ 50 ms up, 150 ms down; 80–100 ms at half height).
        const s = shapedPulse(fs, rng.uniform(0.018, 0.022), rng.uniform(0.042, 0.05), 1.6, 1.25);
        const tk = t + k * gap;
        const a = amp * rng.uniform(0.8, 1.1);
        const w = new Float32Array(s.wave.length);
        addInto(w, s.wave, 0, a);
        const start = Math.round(tk * fs) - s.peakIndex;
        ctx.add(fl, w, start);
        const wr = new Float32Array(w.length);
        addInto(wr, w, 0, asym);
        ctx.add(fr, wr, start);
      }
      ctx.annotate({
        start: t - 0.08,
        end: t + (count - 1) * gap + 0.18,
        pattern: 'posts',
        label: count > 1 ? 'POSTS (train)' : 'POSTS',
        electrodes: ['O1', 'O2'],
      });
    }
  },
};
