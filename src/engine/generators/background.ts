import { combineFields, gaussianField, headPoints, uniformField } from '../fields';
import { ELECTRODES, RECORDED, angleBetween, sphericalToVector } from '../electrodes';
import { band, pink, shapedNoise, shapedNoisePair, slowEnvelope } from '../noise';
import type { PatternGenerator } from '../types';
import { phaseFromFrequency } from './shapes';

/* ------------------------------------------------------------------------------------------ */
/* Spatially correlated 1/f background                                                         */
/* ------------------------------------------------------------------------------------------ */

export interface BackgroundNoiseParams {
  /** RMS of the correlated 1/f activity at a typical electrode (µV). */
  rms: number;
  /** Spectral exponent: power ∝ 1/f^alpha. */
  alpha: number;
  /** Number of latent cortical sources spread over the head. */
  sources: number;
  /** Angular spread of each latent source (degrees). Larger → neighbours more alike. */
  width: number;
  /** Independent (amplifier / electrode) noise per channel, RMS µV. */
  sensorNoise: number;
  /** Mains (power-line) interference frequency, Hz; 0 for none. */
  mainsHz: number;
  /** Mains amplitude range across electrodes (µV), from contact-impedance differences. */
  mainsMin: number;
  mainsMax: number;
}

export const backgroundNoise: PatternGenerator<BackgroundNoiseParams> = {
  id: 'background-noise',
  label: '1/f background',
  description:
    'Spatially smooth 1/f ("pink") activity from many latent cortical sources, plus a little independent sensor noise and mains interference.',
  kind: 'background',
  defaults: {
    rms: 7,
    alpha: 1.5,
    sources: 24,
    width: 30,
    sensorNoise: 0.8,
    mainsHz: 60,
    mainsMin: 0.15,
    mainsMax: 1.1,
  },
  generate(ctx, p) {
    const pts = headPoints(p.sources);
    const fields = pts.map((pt) => gaussianField(pt, p.width));
    // Normalise so the average electrode has the requested RMS.
    const power = new Float64Array(RECORDED.length);
    for (const f of fields) for (let e = 0; e < f.length; e++) power[e] += f[e] * f[e];
    const meanPower = power.reduce((a, b) => a + b, 0) / power.length;
    const k = p.rms / Math.sqrt(meanPower);
    const shape = pink(p.alpha, 0.4);
    for (let s = 0; s < fields.length; s += 2) {
      const [a, b] = shapedNoisePair(ctx.n, ctx.fs, ctx.rng, shape);
      ctx.add(fields[s], scale(a, k));
      if (s + 1 < fields.length) ctx.add(fields[s + 1], scale(b, k));
    }
    // Independent sensor noise, one electrode at a time.
    for (let e = 0; e < RECORDED.length; e++) {
      const f = new Float32Array(RECORDED.length);
      f[e] = 1;
      const w = new Float32Array(ctx.n);
      for (let i = 0; i < ctx.n; i++) w[i] = ctx.rng.gauss() * p.sensorNoise;
      ctx.add(f, w);
    }
    // Mains: common phase, amplitude differs by electrode so some survives bipolar derivations.
    if (p.mainsHz > 0) {
      const f = new Float32Array(RECORDED.length);
      for (let e = 0; e < f.length; e++) f[e] = ctx.rng.uniform(p.mainsMin, p.mainsMax);
      const w = new Float32Array(ctx.n);
      const ph = ctx.rng.uniform(0, 2 * Math.PI);
      for (let i = 0; i < ctx.n; i++) w[i] = Math.sin((2 * Math.PI * p.mainsHz * i) / ctx.fs + ph);
      ctx.add(f, w);
    }
  },
};

/** Catmull-Rom upsampling by an integer factor, to length n. */
function upsample(x: Float32Array, factor: number, n: number): Float32Array {
  const out = new Float32Array(n);
  const last = x.length - 1;
  for (let i = 0; i < n; i++) {
    const pos = i / factor;
    const k = Math.floor(pos);
    const t = pos - k;
    const p0 = x[Math.max(0, k - 1)];
    const p1 = x[Math.min(last, k)];
    const p2 = x[Math.min(last, k + 1)];
    const p3 = x[Math.min(last, k + 2)];
    out[i] = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  }
  return out;
}

function scale(a: Float32Array, k: number): Float32Array {
  for (let i = 0; i < a.length; i++) a[i] *= k;
  return a;
}

/* ------------------------------------------------------------------------------------------ */
/* Posterior dominant rhythm                                                                   */
/* ------------------------------------------------------------------------------------------ */

export interface PdrParams {
  /** Centre frequency in Hz. The seed moves it by up to ±frequencySpread. */
  frequency: number;
  frequencySpread: number;
  /** Peak amplitude (µV) of the occipital source. */
  amplitude: number;
  /** Right/left amplitude ratio (normal adults: up to about 1.5, usually right ≥ left). */
  asymmetry: number;
  /**
   * Reactivity hook: fraction of the rhythm that attenuates with eye opening
   * (0 = nonreactive, 1 = abolished). Normal adults attenuate by at least half.
   */
  reactivity: number;
  /** Seconds for the rhythm to block on eye opening (and return on closure). */
  reactivityTime: number;
  /** Hz the rhythm slows by in drowsiness before it drops out. */
  drowsySlowing: number;
  /** Fraction of the awake amplitude left in drowsiness. */
  drowsyAmplitude: number;
  /**
   * "Alpha squeak" hook (Phase 1 variant): Hz added for about a second after eye closure.
   * 0 = off.
   */
  squeak: number;
  /** Random frequency wander, SD in Hz. */
  jitter: number;
  /** Relative 2nd-harmonic content (gives a slightly sharpened, arciform look). */
  harmonic: number;
  /** Waxing-and-waning depth (0..1). */
  waxWane: number;
  /** Angular spread of the field (degrees). */
  width: number;
  /**
   * Forward spread: amplitude, relative to the occipital source, of a broad parietal-central
   * component of the same rhythm, lagging it by `spreadLag` radians. Real alpha reaches P3/P4
   * nearly as large as O1/O2 and C3/C4 at about half, a little out of phase (it travels), so in
   * a bipolar chain it shows in C3-P3 and F3-C3 as well as P3-O1. 0 = occipital only.
   */
  spread?: number;
  spreadLag?: number;
}

export const posteriorDominantRhythm: PatternGenerator<PdrParams> = {
  id: 'posterior-dominant-rhythm',
  label: 'Posterior dominant rhythm',
  description:
    'Occipital-maximal alpha rhythm, waxing and waning, attenuating with eye opening and dropping out with drowsiness.',
  kind: 'background',
  defaults: {
    frequency: 10,
    frequencySpread: 0.6,
    amplitude: 12,
    asymmetry: 1.15,
    reactivity: 0.85,
    reactivityTime: 0.35,
    drowsySlowing: 1,
    drowsyAmplitude: 0.35,
    squeak: 0,
    jitter: 0.32,
    harmonic: 0.12,
    waxWane: 0.5,
    width: 30,
    spread: 0.65,
    spreadLag: 0.5,
  },
  generate(ctx, p) {
    const { fs, n, timeline, rng } = ctx;
    const f0 = p.frequency + rng.uniform(-p.frequencySpread, p.frequencySpread);
    const eyes = timeline.gain(
      { 'awake-ec': 1, 'awake-eo': 1 - p.reactivity, drowsy: 1, n2: 1, n3: 1 },
      fs, n, p.reactivityTime,
    );
    const state = timeline.gain(
      { 'awake-ec': 1, 'awake-eo': 1, drowsy: p.drowsyAmplitude, n2: 0, n3: 0 },
      fs, n, 8,
    );
    const shift = timeline.gain(
      { 'awake-ec': 0, 'awake-eo': 0, drowsy: -p.drowsySlowing, n2: -1.5, n3: -1.5 },
      fs, n, 10,
    );
    const wander = shapedNoise(n, fs, rng, band(0, 0.25));
    const squeak = new Float32Array(n);
    if (p.squeak !== 0) {
      for (const t of timeline.transitions('awake-eo', 'awake-ec')) {
        const i0 = Math.round(t * fs);
        for (let i = i0; i < Math.min(n, i0 + 2 * fs); i++) {
          squeak[i] = p.squeak * Math.exp(-(i - i0) / (0.5 * fs));
        }
      }
    }
    const freq = (i: number) => f0 + shift[i] + squeak[i] + p.jitter * wander[i];
    const phase = phaseFromFrequency(freq, fs, n, rng.uniform(0, 2 * Math.PI));
    const envCommon = slowEnvelope(n, fs, rng, p.waxWane, 0.35);
    const envL = slowEnvelope(n, fs, rng, 0.12, 0.8);
    const envR = slowEnvelope(n, fs, rng, 0.12, 0.8);
    const lag = rng.uniform(0.05, 0.25); // small interhemispheric phase difference (radians)
    const spread = p.spread ?? 0;
    const sLag = p.spreadLag ?? 0;
    const left = new Float32Array(n);
    const right = new Float32Array(n);
    const leftA = new Float32Array(n);
    const rightA = new Float32Array(n);
    const wave = (ph: number) => Math.sin(ph) + p.harmonic * Math.sin(2 * ph + 0.7);
    for (let i = 0; i < n; i++) {
      const g = p.amplitude * eyes[i] * state[i] * envCommon[i];
      const ph = phase[i];
      left[i] = g * envL[i] * wave(ph);
      right[i] = g * envR[i] * p.asymmetry * wave(ph + lag);
      leftA[i] = g * envL[i] * wave(ph - sLag);
      rightA[i] = g * envR[i] * p.asymmetry * wave(ph + lag - sLag);
    }
    // Field: occipital maximum, spreading to posterior temporal and parietal electrodes.
    const fl = combineFields([
      [gaussianField('O1', p.width), 1],
      [gaussianField({ polar: 88, azimuth: -130 }, p.width), 0.45],
    ]);
    const fr = combineFields([
      [gaussianField('O2', p.width), 1],
      [gaussianField({ polar: 88, azimuth: 130 }, p.width), 0.45],
    ]);
    ctx.add(fl, left);
    ctx.add(fr, right);
    if (spread > 0) {
      ctx.add(gaussianField({ polar: 52, azimuth: -118 }, 34, spread), leftA);
      ctx.add(gaussianField({ polar: 52, azimuth: 118 }, 34, spread), rightA);
    }
    // Point the PDR out where a reader would measure it: in each 10 s of relaxed eyes-closed
    // wakefulness, the 3 s where it is best developed, labelled with its frequency and the
    // amplitude symmetry between O1 and O2 as generated (both hemispheres contribute to each).
    const o1 = ELECTRODES.findIndex((e) => e.name === 'O1');
    const o2 = ELECTRODES.findIndex((e) => e.name === 'O2');
    for (const seg of timeline.segments) {
      if (seg.state !== 'awake-ec') continue;
      const from = seg.start + (seg.start > 0 ? 1.5 : 0.5);
      const to = seg.end - 0.5;
      for (let c0 = from; to - c0 >= 2; c0 += 10) {
        const c1 = Math.min(to, c0 + 10);
        const win = Math.min(3, c1 - c0);
        // Window with the most rhythm (largest mean envelope), on a 0.25 s grid.
        let best = c0;
        let bestE = -1;
        for (let w0 = c0; w0 + win <= c1 + 1e-9; w0 += 0.25) {
          let e = 0;
          for (let i = Math.round(w0 * fs); i < Math.round((w0 + win) * fs); i++) e += envCommon[i];
          if (e > bestE) (bestE = e), (best = w0);
        }
        const i0 = Math.round(best * fs);
        const i1 = Math.min(n, Math.round((best + win) * fs));
        let fSum = 0;
        let l2 = 0;
        let r2 = 0;
        for (let i = i0; i < i1; i++) {
          fSum += freq(i);
          const vl = fl[o1] * left[i] + fr[o1] * right[i];
          const vr = fl[o2] * left[i] + fr[o2] * right[i];
          l2 += vl * vl;
          r2 += vr * vr;
        }
        const hz = fSum / (i1 - i0);
        const ratio = Math.sqrt(r2 / Math.max(l2, 1e-9));
        const pct = Math.round((1 - Math.min(ratio, 1 / ratio)) * 100);
        const sym = pct < 20 ? 'symmetric' : `${ratio > 1 ? 'R > L' : 'L > R'} by ${pct}%`;
        ctx.annotate({
          start: best,
          end: best + win,
          pattern: 'posterior-dominant-rhythm',
          label: `PDR ${hz.toFixed(1)} Hz · ${sym}`,
          electrodes: ['O1', 'O2'],
        });
      }
    }
  },
};

/* ------------------------------------------------------------------------------------------ */
/* Beta, theta and delta activity                                                              */
/* ------------------------------------------------------------------------------------------ */

export interface BandParams {
  /** RMS amplitude (µV) at the field maximum when the state gain is 1. */
  rms: number;
  /** Centre frequency and bandwidth (Hz) of the activity. */
  frequency: number;
  bandwidth: number;
  /** Gain per state. */
  awakeEc: number;
  awakeEo: number;
  drowsy: number;
  n2: number;
  n3: number;
  /** Field centres (electrode names) for the left and right sources, and their spread. */
  left: string;
  right: string;
  width: number;
  /** Extra widespread (diffuse) component, relative to the regional one. */
  diffuse: number;
  /**
   * Patchy component: RMS (relative to `rms`) of activity from many small, independent sources
   * spread over the whole scalp, temporal and occipital regions included. A broad field cancels
   * in bipolar derivations; this is what puts the activity in every channel of a bipolar chain.
   * 0 for none.
   */
  patchy?: number;
  /** How much stronger the patchy sources are at the front of the head than at the back (0 = even). */
  patchyFront?: number;
  /**
   * Irregularity (0..1). Band-limited noise with a narrow band looks like an even, sinusoidal
   * rhythm. Real light-sleep theta is "low-amplitude, mixed-frequency": waves of uneven length
   * and size, a few at a time, mixed with delta and faster activity, and different from one
   * region to the next. Irregularity widens the band (tilted toward the slow end, so it blends
   * into delta) and gates every source on and off on its own at about 1 Hz, so the activity
   * comes in brief, uneven groups instead of trains. The gates keep the RMS, so `rms` still holds.
   */
  irregular?: number;
}

const PATCHES = headPoints(26, 118);
const PATCH_WIDTH = 26;
/**
 * The patches share PATCH_SIGNALS noise signals (to keep synthesis quick); each signal drives
 * patches far apart on the head, so neighbouring patches are always independent.
 */
const PATCH_SIGNALS = 12;
const PATCH_SIGNAL: number[] = (() => {
  const v = PATCHES.map((pt) => sphericalToVector(pt.polar, pt.azimuth));
  const owners: number[][] = Array.from({ length: PATCH_SIGNALS }, () => []);
  return v.map((pv, j) => {
    let best = 0;
    let bestD = -1;
    owners.forEach((o, sIdx) => {
      const d = o.length ? Math.min(...o.map((k) => angleBetween(pv, v[k]))) : Infinity;
      if (d > bestD) (best = sIdx), (bestD = d);
    });
    owners[best].push(j);
    return best;
  });
})();

function bandGenerator(
  id: string,
  label: string,
  description: string,
  defaults: BandParams,
): PatternGenerator<BandParams> {
  return {
    id,
    label,
    description,
    kind: 'background',
    defaults,
    generate(ctx, p) {
      const { fs, n, timeline, rng } = ctx;
      const g = timeline.gain(
        { 'awake-ec': p.awakeEc, 'awake-eo': p.awakeEo, drowsy: p.drowsy, n2: p.n2, n3: p.n3 },
        fs, n, 6,
      );
      const irr = p.irregular ?? 0;
      const bw = p.bandwidth * (1 + 0.6 * irr);
      const shape = irr > 0
        ? (f: number) => Math.exp(-0.5 * ((f - p.frequency) / bw) ** 2) * Math.pow(p.frequency / Math.max(f, 0.5), irr)
        : band(p.frequency, p.bandwidth);
      // Gates (irregular activity only): independent slow noise, half-wave rectified around a
      // small offset and normalised to unit RMS, so each source fires in brief, uneven groups.
      const gateRng = rng.fork('gates');
      const gated = (x: Float32Array) => {
        if (irr <= 0) return x;
        const z = shapedNoise(n, fs, gateRng, band(0, 0.9));
        let s = 0;
        for (let i = 0; i < n; i++) s += (z[i] = Math.max(0, z[i] + 0.35)) ** 2;
        const k = s > 0 ? 1 / Math.sqrt(s / n) : 0;
        for (let i = 0; i < n; i++) x[i] *= 1 - irr + irr * z[i] * k;
        return x;
      };
      const [a, b] = shapedNoisePair(n, fs, rng, shape).map(gated);
      const [c] = shapedNoisePair(n, fs, rng, shape);
      for (let i = 0; i < n; i++) {
        const k = p.rms * g[i];
        a[i] *= k;
        b[i] *= k;
        c[i] *= k * p.diffuse;
      }
      ctx.add(gaussianField(p.left, p.width), a);
      ctx.add(gaussianField(p.right, p.width), b);
      if (p.diffuse > 0) ctx.add(combineFields([[gaussianField('Cz', 70), 1], [uniformField(0.15), 1]]), c);
      if (p.patchy) {
        // Normalise so the average electrode gets the requested RMS from the patches together.
        const front = p.patchyFront ?? 0;
        const weights = PATCHES.map((pt) => 1 + front * Math.cos((pt.azimuth * Math.PI) / 180) * Math.sin((Math.min(pt.polar, 90) * Math.PI) / 180));
        // One field per noise signal: the sum of the (far-apart) patches it drives.
        const fields = Array.from({ length: PATCH_SIGNALS }, () => new Float32Array(RECORDED.length));
        PATCHES.forEach((pt, j) => {
          const fl = gaussianField(pt, PATCH_WIDTH);
          const out = fields[PATCH_SIGNAL[j]];
          for (let e = 0; e < fl.length; e++) out[e] += fl[e] * weights[j];
        });
        // Drop the far tails: they are invisible and each electrode costs a pass over the signal.
        for (const fl of fields) for (let e = 0; e < fl.length; e++) if (fl[e] < 0.04) fl[e] = 0;
        const power = new Float64Array(RECORDED.length);
        for (const fl of fields) for (let e = 0; e < fl.length; e++) power[e] += fl[e] ** 2;
        const k = (p.rms * p.patchy) / Math.sqrt(power.reduce((x, y) => x + y, 0) / power.length);
        // Slow activity: make the noise at a quarter of the rate and interpolate (much quicker).
        const down = p.frequency + 2 * p.bandwidth < fs / 16 ? 4 : 1;
        for (let j = 0; j < PATCH_SIGNALS; j += 2) {
          const [u, v] = (down === 1
            ? shapedNoisePair(n, fs, rng, shape)
            : shapedNoisePair(Math.ceil(n / down) + 4, fs / down, rng, shape).map((x) => upsample(x, down, n))
          ).map(gated);
          for (let i = 0; i < n; i++) {
            u[i] *= k * g[i];
            v[i] *= k * g[i];
          }
          ctx.add(fields[j], u);
          ctx.add(fields[j + 1], v);
        }
      }
    },
  };
}

export const betaActivity = bandGenerator(
  'beta-activity',
  'Beta activity',
  'Low-amplitude 18–25 Hz activity, frontocentral, a little more prominent in drowsiness.',
  {
    rms: 2.6, frequency: 20, bandwidth: 3,
    awakeEc: 1, awakeEo: 1, drowsy: 1.5, n2: 0.8, n3: 0.5,
    left: 'F3', right: 'F4', width: 38, diffuse: 0.4,
  },
);

export const thetaActivity = bandGenerator(
  'theta-activity',
  'Theta activity',
  'Irregular, polymorphic 4–7 Hz activity in brief, uneven groups (not trains): scant when awake, increasing in drowsiness and persisting through NREM sleep as part of the low-amplitude mixed-frequency background, riding on the delta in N3.',
  {
    rms: 3.2, frequency: 5.5, bandwidth: 1.6,
    awakeEc: 0.55, awakeEo: 0.45, drowsy: 0.8, n2: 0.8, n3: 0.25,
    left: 'C3', right: 'C4', width: 34, diffuse: 0.4, patchy: 1.5, patchyFront: -0.15, irregular: 0.8,
  },
);

export const deltaActivity = bandGenerator(
  'delta-activity',
  'Delta activity',
  'Irregular, frontally predominant 0.5–4 Hz delta between the slow waves of NREM sleep (the slow waves themselves come from the slow-waves generator).',
  {
    rms: 12, frequency: 1.2, bandwidth: 1.5,
    awakeEc: 0.25, awakeEo: 0.25, drowsy: 0.3, n2: 0.2, n3: 1.1,
    left: 'F3', right: 'F4', width: 34, diffuse: 0.4, patchy: 1, patchyFront: 0.25,
  },
);
