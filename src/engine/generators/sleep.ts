import { ELECTRODES, angleBetween, sphericalToVector } from '../electrodes';
import { combineFields, emptyField, gaussianField } from '../fields';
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
  /**
   * Angular spread of the field (degrees). K-complexes are diffuse: largest at Fz, but F3/F4 and
   * Fp1/Fp2 get 70–90 % of it, F7/F8 and C3/C4 about 60 %, the temporal and parietal electrodes
   * about a third and the occipital ones about a tenth, so they show in every chain of the
   * double banana (most in the anterior links) and on the ears.
   */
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
 * The field is diffuse, centred just behind Fz (see `width`), so Fz ≥ Cz > Pz, unlike the vertex
 * wave, which is narrower, briefer and maximal at Cz.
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
    width: 64,
  },
  generate(ctx, p) {
    const { fs, rng, timeline } = ctx;
    const field = gaussianField({ polar: 40, azimuth: 0 }, p.width);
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

/**
 * One POSTS as a "reversed check mark": a surface-positive triangle with nearly straight,
 * roughly symmetric limbs to a pointed apex, whose falling limb runs straight on through the
 * baseline into a small negative trough, then a slower, rounded return to baseline. The
 * corners are softened with a short Gaussian so the apex stays sharp but not spiky. Peak is 1.
 *
 * `rise`: onset to apex (s). `fall`: apex to the baseline crossing (s). `neg`: trough depth as
 * a fraction of the peak. `recover`: trough back to baseline (s).
 */
export function postsWave(
  fs: number,
  rise: number,
  fall: number,
  neg: number,
  recover: number,
  round = 0.005,
): { wave: Float32Array; peakIndex: number } {
  const pad = Math.ceil(4 * round * fs);
  const nr = Math.max(1, Math.round(rise * fs));
  const nf = Math.max(1, Math.round(fall * fs));
  const nd = Math.round(neg * nf); // same slope on through the baseline to the trough
  const nv = Math.max(1, Math.round(recover * fs));
  const raw = new Float32Array(pad + nr + nf + nd + nv + pad + 1);
  const peak = pad + nr;
  for (let i = 0; i <= nr; i++) raw[pad + i] = i / nr;
  for (let i = 1; i <= nf + nd; i++) raw[peak + i] = 1 - i / nf;
  const trough = peak + nf + nd;
  const depth = -raw[trough];
  for (let i = 1; i <= nv; i++) raw[trough + i] = -depth * (0.5 + 0.5 * Math.cos((Math.PI * i) / nv));
  // Soften the corners.
  const sd = round * fs;
  const k = new Float32Array(2 * pad + 1);
  let ks = 0;
  for (let j = -pad; j <= pad; j++) ks += k[j + pad] = Math.exp(-0.5 * (j / sd) ** 2);
  const wave = new Float32Array(raw.length);
  let max = 0;
  for (let i = 0; i < raw.length; i++) {
    let s = 0;
    for (let j = -pad; j <= pad; j++) {
      const r = raw[i + j];
      if (r !== undefined) s += r * k[j + pad];
    }
    wave[i] = s / ks;
    max = Math.max(max, wave[i]);
  }
  for (let i = 0; i < wave.length; i++) wave[i] /= max;
  return { wave, peakIndex: peak };
}

export interface PostsParams {
  rates: Rates;
  /**
   * Peak of each hemisphere's source (µV). The referential peak at O1/O2 is about 1.1 times
   * this: roughly 20–45 µV, and much the same in the P3-O1 / P4-O2 chain (published range
   * 20–75 µV, mean about 31 µV), so about 3–6 mm at 7 µV/mm.
   */
  amplitudeMin: number;
  amplitudeMax: number;
  /**
   * Chance that an occurrence is a short run rather than a lone transient. Runs are the usual
   * form: 3–7 POSTS at 4–6 Hz lasting about 0.5–1.5 s (rarely over 2 s).
   */
  trainChance: number;
  /** Repetition rate range within a run (Hz). */
  rateMin: number;
  rateMax: number;
  /**
   * Angular spread of each occipital source (degrees). POSTS are confined to the occipital
   * electrodes: at 17° the parietal and posterior temporal electrodes (P3/P4, P7/P8) get about
   * a tenth of the O1/O2 voltage, so the chains above P3-O1 and P7-O1 stay quiet.
   */
  width: number;
}

/** Run lengths, weighted to short runs of 3–5. */
const RUN_LENGTHS = [3, 3, 3, 4, 4, 4, 5, 5, 6, 7];

export const posts: PatternGenerator<PostsParams> = {
  id: 'posts',
  label: 'POSTS',
  description:
    'Surface-positive, triangular "reversed check-mark" occipital transients of late drowsiness and light sleep, bilaterally synchronous, usually in short runs at 4–6 Hz.',
  kind: 'transient',
  defaults: {
    rates: { drowsy: 2, n2: 5, n3: 1 },
    amplitudeMin: 20,
    amplitudeMax: 36,
    trainChance: 0.8,
    rateMin: 4,
    rateMax: 6,
    width: 17,
  },
  generate(ctx, p) {
    const { fs, rng, timeline } = ctx;
    const fl = gaussianField('O1', p.width);
    const fr = gaussianField('O2', p.width);
    // POSTS are always synchronous but often a little asymmetric, and a given person's
    // asymmetry is consistent (up to about 50 % is normal); keep it mild.
    const leftGain = rng.chance(0.5) ? 1 : rng.uniform(0.8, 1);
    const rightGain = leftGain === 1 ? rng.uniform(0.8, 1) : 1;
    for (const t of timeline.events(rng, p.rates, 3, 1)) {
      const count = rng.chance(p.trainChance) ? RUN_LENGTHS[Math.floor(rng.next() * RUN_LENGTHS.length)] : 1;
      const rate = rng.uniform(p.rateMin, p.rateMax);
      const amp = rng.uniform(p.amplitudeMin, p.amplitudeMax);
      // Same basic shape through a run, as one generator fires repeatedly.
      const rise = rng.uniform(0.038, 0.05);
      const fall = rise * rng.uniform(0.95, 1.2);
      let tk = t;
      for (let k = 0; k < count; k++) {
        if (k > 0) tk += (1 / rate) * rng.uniform(0.9, 1.1); // semi-rhythmic
        // Runs wax and wane a little; the after-going trough varies from barely there to a
        // sixth of the peak; the 1 Hz low-frequency filter deepens it on screen (POSTS are "mono- or
        // diphasic").
        const env = count > 1 ? 0.8 + 0.3 * Math.sin((Math.PI * (k + 0.5)) / count) : 1;
        const a = amp * env * rng.uniform(0.88, 1.08);
        const s = postsWave(
          fs,
          rise * rng.uniform(0.92, 1.08),
          fall * rng.uniform(0.92, 1.08),
          rng.uniform(0.04, 0.15),
          rng.uniform(0.07, 0.1),
        );
        const start = Math.round(tk * fs) - s.peakIndex;
        const wl = new Float32Array(s.wave.length);
        addInto(wl, s.wave, 0, a * leftGain * rng.uniform(0.95, 1.05));
        ctx.add(fl, wl, start);
        const wr = new Float32Array(s.wave.length);
        addInto(wr, s.wave, 0, a * rightGain * rng.uniform(0.95, 1.05));
        ctx.add(fr, wr, start);
      }
      ctx.annotate({
        start: t - 0.08,
        end: tk + 0.2,
        pattern: 'posts',
        label: count > 1 ? 'POSTS (run)' : 'POSTS',
        electrodes: ['O1', 'O2'],
      });
    }
  },
};

/* ------------------------------------------------------------------------------------------ */
/* Slow waves of NREM sleep (N3)                                                               */
/* ------------------------------------------------------------------------------------------ */

/**
 * One half of a slow wave: a hump of `dur` seconds, peak 1, with its apex `skew` of the way
 * through (so the two slopes differ) and `power` setting how rounded (< 1) or peaked (> 1) it is.
 */
function halfWave(fs: number, dur: number, skew: number, power: number): Float32Array {
  const n = Math.max(2, Math.round(dur * fs));
  const w = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / n;
    const ph = x < skew ? (0.5 * x) / skew : 0.5 + (0.5 * (x - skew)) / (1 - skew);
    w[i] = Math.sin(Math.PI * ph) ** power;
  }
  return w;
}

/** Gaussian smoothing in place (sd in seconds), to round the joins between half-waves. */
function smooth(x: Float32Array, fs: number, sd: number): Float32Array {
  const r = Math.ceil(3 * sd * fs);
  const k: number[] = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-0.5 * (i / (sd * fs)) ** 2);
    k.push(v);
    sum += v;
  }
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    let acc = 0;
    for (let j = -r; j <= r; j++) {
      const ii = i + j;
      if (ii >= 0 && ii < x.length) acc += x[ii] * k[j + r];
    }
    out[i] = acc / sum;
  }
  return out;
}

export interface SlowWaveParams {
  /**
   * Share of the time (0–1) taken up by slow waves, by state. AASM N3 needs at least 20 % of an
   * epoch to be 0.5–2 Hz waves over 75 µV peak to peak (frontal, referred to the mastoid); in
   * well-established N3 they take up about half of it. N2 has a few, mostly smaller.
   */
  occupancy: Rates;
  /** Surface-negative peak (µV) at the field maximum in N3, for a broad wave. */
  amplitudeMin: number;
  amplitudeMax: number;
  /** Amplitude scale in N2 (slow waves are smaller and sparser in lighter sleep). */
  n2Scale: number;
  /** Positive half-wave size relative to the negative one. */
  positiveMin: number;
  positiveMax: number;
  /** Half-wave durations (s): negative (down state) and positive (up state). */
  negativeMin: number;
  negativeMax: number;
  positiveDurMin: number;
  positiveDurMax: number;
  /** Chance a wave is a broad, frontally maximal one (type I); otherwise a smaller local one. */
  broadChance: number;
  /**
   * Share of time (relative to `occupancy`) of a second, overlapping stream of smaller local
   * waves: summed with the main stream, it makes the delta polymorphic and nearly continuous.
   */
  overlap: number;
  /** Chance of faster (theta) activity riding on a wave, making it notched or compound. */
  ridingChance: number;
  /** Speed (m/s) at which each wave travels over the scalp from its origin. */
  speedMin: number;
  speedMax: number;
}

const HEAD_RADIUS = 0.09; // m

/**
 * Slow waves of NREM sleep, wave by wave rather than as a filtered rhythm, so N3 looks as it does
 * on paper: polymorphic, irregular 0.5–2 Hz delta, not a sine wave.
 *   - Each wave is a surface-negative half-wave (0.2–0.6 s) and a usually smaller, often longer
 *     positive one (0.3–1 s), with slopes, peakedness and sizes drawn afresh every time; some
 *     carry 3–7 Hz activity on top (notched and compound waves).
 *   - Waves come one after another at irregular intervals with only brief pauses, in runs of
 *     larger and smaller waves (amplitude drifts from wave to wave rather than jumping), and a
 *     second stream of smaller local waves overlaps them, so N3 is nearly continuous,
 *     polymorphic delta.
 *   - No annotations: the stage (N3) is the ground truth, not each wave.
 *   - Each has its own field: about half are broad and maximal frontally (Fz, F3/F4; type I),
 *     the rest smaller and more local, from anywhere over the frontal and central regions and
 *     now and then posteriorly (type II). The two sides differ by up to a quarter.
 *   - Each travels from its origin (mostly prefrontal) at 1.5–5 m/s, so posterior electrodes
 *     lag frontal ones by up to about 0.1 s.
 * Sources: AASM scoring manual (N3: ≥ 20 % of 0.5–2 Hz, > 75 µV, frontal); Massimini et al.
 * 2004 (traveling waves, 1.2–7 m/s, mostly prefrontal origins, negative half-wave 0.3–1 s);
 * Siclari et al. 2014 (two types of slow wave: broad frontomedial, and smaller circumscribed);
 * Bersagliere et al. 2018 (0.5–2 Hz power frontally predominant).
 */
export const slowWaves: PatternGenerator<SlowWaveParams> = {
  id: 'slow-waves',
  label: 'Slow waves (N3)',
  description:
    'Polymorphic, irregular 0.5–2 Hz delta waves of deep NREM sleep, frontally predominant, high voltage, with theta riding on them.',
  kind: 'background',
  defaults: {
    occupancy: { n2: 0.05, n3: 0.92 },
    amplitudeMin: 80,
    amplitudeMax: 155,
    n2Scale: 0.65,
    positiveMin: 0.35,
    positiveMax: 0.9,
    negativeMin: 0.2,
    negativeMax: 0.6,
    positiveDurMin: 0.3,
    positiveDurMax: 1,
    broadChance: 0.55,
    overlap: 0.6,
    ridingChance: 0.35,
    speedMin: 1.5,
    speedMax: 5,
  },
  generate(ctx, p) {
    const { fs, n, rng, timeline } = ctx;
    // Smoothed per-state occupancy and size, so sleep deepens over several seconds.
    const occ = timeline.gain({ 'awake-ec': 0, 'awake-eo': 0, drowsy: 0, n2: p.occupancy.n2 ?? 0, n3: p.occupancy.n3 ?? 0 }, fs, n, 12);
    const size = timeline.gain({ 'awake-ec': 0, 'awake-eo': 0, drowsy: 0, n2: p.n2Scale, n3: 1 }, fs, n, 12);
    const singles = RECORDED_INDEX.map((i) => {
      const f = emptyField();
      f[i] = 1;
      return f;
    });
    // Two streams of waves at once, so they overlap and sum as they do on the scalp: the main one
    // (broad frontal and local waves, with only brief pauses) and a second of smaller local waves.
    // Their sum is the polymorphic delta of N3: no two waves alike, no steady rhythm.
    const stream = (share: number, broadChance: number, scale: number) => {
      let logAmp = 0; // drifts from wave to wave: runs of larger and smaller waves
      let t = 1 + rng.uniform(0, 1);
      while (t < timeline.duration - 2) {
        const i0 = Math.round(t * fs);
        const o = occ[i0] * share;
        const dn = rng.uniform(p.negativeMin, p.negativeMax);
        const dp = rng.uniform(p.positiveDurMin, p.positiveDurMax);
        if (o <= 0 || !rng.chance(Math.min(1, o))) {
          // A brief pause: whatever else is going on (theta, spindles) shows through.
          t += rng.uniform(0.1, 0.6);
          continue;
        }
        logAmp = 0.65 * logAmp + 0.35 * rng.normal(0, 0.45);
        const broad = rng.chance(broadChance);
        let amp = rng.uniform(p.amplitudeMin, p.amplitudeMax) * Math.exp(logAmp) * size[i0] * scale;
        if (!broad) amp *= rng.uniform(0.45, 0.75);
        addWave(t, dn, dp, amp, broad);
        // Next wave: straight on, or after a short overlap or gap.
        t += dn + dp + rng.uniform(-0.15, 0.2);
      }
    };
    const addWave = (t: number, dn: number, dp: number, amp: number, broad: boolean) => {
      const i0 = Math.round(t * fs);
      // Waveform: negative half, then positive half; each with its own slopes and shape.
      const neg = halfWave(fs, dn, rng.uniform(0.3, 0.7), rng.uniform(0.75, 1.5));
      const pos = halfWave(fs, dp, rng.uniform(0.2, 0.6), rng.uniform(0.75, 1.4));
      const posAmp = rng.uniform(p.positiveMin, p.positiveMax);
      const pad = Math.round(0.1 * fs);
      let w: Float32Array = new Float32Array(pad + neg.length + pos.length + pad);
      for (let i = 0; i < neg.length; i++) w[pad + i] = -neg[i];
      for (let i = 0; i < pos.length; i++) w[pad + neg.length + i] = posAmp * pos[i];
      if (rng.chance(p.ridingChance)) {
        // Faster activity on part of the wave: a notch or a second hump.
        const f = rng.uniform(3, 7);
        const len = Math.min(w.length - 2 * pad, Math.round(rng.uniform(0.25, 0.6) * fs));
        const at = pad + Math.round(rng.uniform(0, Math.max(0, w.length - 2 * pad - len)));
        const a = rng.uniform(0.12, 0.3);
        const ph = rng.uniform(0, 2 * Math.PI);
        for (let i = 0; i < len; i++) {
          const win = Math.sin((Math.PI * i) / len) ** 2;
          w[at + i] += a * win * Math.sin(ph + (2 * Math.PI * f * i) / fs);
        }
      }
      w = smooth(w, fs, 0.018);
      for (let i = 0; i < w.length; i++) w[i] *= amp;

      // Field: broad and frontal, or local and from anywhere over the front and middle (now
      // and then the back) of the head; the two sides a little different.
      const origin = broad
        ? { polar: rng.uniform(40, 75), azimuth: rng.uniform(-30, 30) }
        : rng.chance(0.2)
          ? { polar: rng.uniform(45, 105), azimuth: 180 + rng.uniform(-60, 60) }
          : { polar: rng.uniform(30, 105), azimuth: rng.uniform(-120, 120) };
      const width = broad ? rng.uniform(48, 65) : rng.uniform(28, 40);
      const left = rng.uniform(0.75, 1);
      const right = rng.uniform(0.75, 1);
      const field = gaussianField(origin, width);
      const o3 = sphericalToVector(origin.polar, origin.azimuth);
      const speed = rng.uniform(p.speedMin, p.speedMax);
      const start = i0 - pad;
      RECORDED_INDEX.forEach((i) => {
        const e = ELECTRODES[i];
        const side = e.side === 'left' ? left : e.side === 'right' ? right : (left + right) / 2;
        const g = field[i] * side;
        if (g < 0.02) return;
        const delay = Math.round(((angleBetween(o3, e.pos) * HEAD_RADIUS) / speed) * fs);
        ctx.add(singles[i], g === 1 ? w : scaled(w, g), start + delay);
      });
    };
    stream(1, p.broadChance, 1);
    stream(p.overlap, 0, 0.8);
  },
};

const RECORDED_INDEX = ELECTRODES.map((_, i) => i);

function scaled(w: Float32Array, g: number): Float32Array {
  const out = new Float32Array(w.length);
  for (let i = 0; i < w.length; i++) out[i] = w[i] * g;
  return out;
}
