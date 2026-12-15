import { dipoleField, gaussianField } from '../fields';
import { band, shapedNoise, slowEnvelope } from '../noise';
import type { PatternGenerator } from '../types';
import { addInto, phaseFromFrequency, pulse } from './shapes';
import { postsWave } from './sleep';

/* ------------------------------------------------------------------------------------------ */
/* Mu rhythm                                                                                   */
/* ------------------------------------------------------------------------------------------ */

/** A hand movement the technologist asks for: it blocks the mu rhythm over the opposite side. */
export interface Movement {
  start: number;
  end: number;
  /** The hand that moves. */
  hand: 'left' | 'right';
}

export interface MuParams {
  /** Centre frequency (Hz); the seed moves it by up to ±frequencySpread. */
  frequency: number;
  frequencySpread: number;
  /**
   * Peak of each central source (µV). The field is small, so C3-P3 / C4-P4 see most of it: mu is
   * usually under 50 µV, often 15–30 µV in a bipolar chain.
   */
  amplitude: number;
  /**
   * Relative second-harmonic content. It sharpens the surface-negative peaks and rounds the
   * positive troughs: the arciform, comb-like ("µ"-shaped) look. Keep below 0.25 or the trough notches.
   */
  arch: number;
  /** Gain per state: as clear with eyes open as closed (eye opening does not block it). */
  awakeEc: number;
  awakeEo: number;
  drowsy: number;
  /** Fraction of the time a hemisphere's mu is present (long trains, often nearly continuous). */
  presence: number;
  /** Angular spread of each central source (degrees). */
  width: number;
  /** Hand movements; each blocks the opposite side's mu and reduces the same side's. */
  movements: Movement[];
  /** What is left of the mu over the opposite / same hemisphere while a hand moves. */
  blockContra: number;
  blockIpsi: number;
}

export const muRhythm: PatternGenerator<MuParams> = {
  id: 'mu-rhythm',
  label: 'Mu rhythm',
  description:
    'Arciform 7–11 Hz central rhythm (C3/C4) in trains, often asynchronous between the sides; not blocked by eye opening, blocked by movement of the opposite hand.',
  kind: 'background',
  defaults: {
    frequency: 10,
    frequencySpread: 0.7,
    amplitude: 10,
    arch: 0.22,
    awakeEc: 0.85,
    awakeEo: 1,
    drowsy: 0.25,
    presence: 0.85,
    width: 21,
    movements: [],
    blockContra: 0.08,
    blockIpsi: 0.55,
  },
  generate(ctx, p) {
    const { fs, n, timeline, rng } = ctx;
    const f0 = p.frequency + rng.uniform(-p.frequencySpread, p.frequencySpread);
    const state = timeline.gain({ 'awake-ec': p.awakeEc, 'awake-eo': p.awakeEo, drowsy: p.drowsy, n2: 0, n3: 0 }, fs, n, 4);
    // Movement blocking: starts a little before the movement (as the patient prepares it) and
    // recovers within a second or so after it stops.
    const block = (side: 'left' | 'right') => {
      const g = new Float32Array(n).fill(1);
      for (const m of p.movements) {
        const contra = (m.hand === 'right') === (side === 'left');
        const floor = contra ? p.blockContra : p.blockIpsi;
        const a = m.start - 0.3, b = m.end + 0.4;
        for (let i = Math.max(0, Math.round((a - 0.4) * fs)); i < Math.min(n, Math.round((b + 0.8) * fs)); i++) {
          const t = i / fs;
          const into = Math.min(1, Math.max(0, (t - (a - 0.4)) / 0.4)); // 0.4 s to block
          const out = Math.min(1, Math.max(0, (b + 0.8 - t) / 0.8)); //    0.8 s to return
          g[i] = Math.min(g[i], 1 - (1 - floor) * Math.min(into, out));
        }
      }
      return g;
    };
    // Trains: a smooth on/off gate from slow noise, so mu comes and goes in long trains with short gaps.
    const thr = -Math.SQRT2 * inverseErf(2 * p.presence - 1);
    const gate = () => {
      const s = shapedNoise(n, fs, rng, band(0, 0.1));
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = 1 / (1 + Math.exp(-6 * (s[i] - thr)));
      return out;
    };
    const sides = (['left', 'right'] as const).map((side) => {
      const f = f0 + rng.uniform(-0.3, 0.3); // the two sides run independently
      const wander = shapedNoise(n, fs, rng, band(0, 0.3));
      const phase = phaseFromFrequency((i) => f + 0.25 * wander[i], fs, n, rng.uniform(0, 2 * Math.PI));
      const on = gate();
      // Waxes and wanes within a train, and wave-to-wave a little.
      const env = slowEnvelope(n, fs, rng, 0.4, 0.9);
      const blk = block(side);
      const amp = p.amplitude * rng.uniform(0.75, 1.15);
      const sig = new Float32Array(n);
      const g = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        g[i] = state[i] * on[i] * blk[i];
        const ph = phase[i];
        // Surface-negative sharp peaks, rounded positive troughs.
        sig[i] = -amp * g[i] * env[i] * (Math.sin(ph) - p.arch * Math.cos(2 * ph));
      }
      const centre = side === 'left' ? 'C3' : 'C4';
      ctx.add(gaussianField(centre, p.width), sig);
      return { side, centre, g, f };
    });

    // Technologist's notes for each movement.
    for (const m of p.movements) {
      ctx.note(m.start, `Moves ${m.hand} hand`);
      ctx.note(m.end, 'Hand at rest');
      const contra = m.hand === 'right' ? 'C3' : 'C4';
      ctx.annotate({
        start: m.start,
        end: m.end,
        pattern: 'mu-rhythm',
        label: `Mu blocked: ${m.hand} hand moves`,
        electrodes: [contra],
      });
    }
    // Point out the mu where it is best developed: in each 10 s of wakefulness away from the
    // movements, the 2 s with the most mu, if there is a clear train in it.
    const moving = (t0: number, t1: number) => p.movements.some((m) => t1 > m.start - 1 && t0 < m.end + 1.5);
    for (const seg of timeline.segments) {
      if (seg.state !== 'awake-ec' && seg.state !== 'awake-eo') continue;
      for (let c0 = seg.start + 1; seg.end - 0.5 - c0 >= 2; c0 += 10) {
        const c1 = Math.min(seg.end - 0.5, c0 + 10);
        let best = -1, bestE = 0;
        for (let w0 = c0; w0 + 2 <= c1 + 1e-9; w0 += 0.25) {
          if (moving(w0, w0 + 2)) continue;
          const i0 = Math.round(w0 * fs), i1 = Math.round((w0 + 2) * fs);
          let e = 0;
          for (let i = i0; i < i1; i++) e += Math.max(sides[0].g[i], sides[1].g[i]);
          e /= i1 - i0;
          if (e > bestE) (bestE = e), (best = w0);
        }
        if (best < 0 || bestE < 0.6) continue;
        const i0 = Math.round(best * fs), i1 = Math.round((best + 2) * fs);
        const mean = (g: Float32Array) => g.slice(i0, i1).reduce((a, b) => a + b, 0) / (i1 - i0);
        const present = sides.filter((s) => mean(s.g) > 0.45);
        if (!present.length) continue;
        const hz = present.reduce((a, s) => a + s.f, 0) / present.length;
        const where = present.length === 2 ? 'both sides' : present[0].side === 'left' ? 'left central' : 'right central';
        ctx.annotate({
          start: best,
          end: best + 2,
          pattern: 'mu-rhythm',
          label: `Mu ${hz.toFixed(1)} Hz · ${where}`,
          electrodes: present.map((s) => s.centre),
        });
      }
    }
  },
};

/** Inverse error function (Giles' approximation), for setting a gate threshold from a fraction. */
function inverseErf(x: number): number {
  const w = -Math.log((1 - x) * (1 + x));
  let p: number;
  if (w < 5) {
    const v = w - 2.5;
    p = 2.81022636e-8;
    for (const c of [3.43273939e-7, -3.5233877e-6, -4.39150654e-6, 0.00021858087, -0.00125372503, -0.00417768164, 0.246640727, 1.50140941]) p = c + p * v;
  } else {
    const v = Math.sqrt(w) - 3;
    p = -0.000200214257;
    for (const c of [0.000100950558, 0.00134934322, -0.00367342844, 0.00573950773, -0.0076224613, 0.00943887047, 1.00167406, 2.83297682]) p = c + p * v;
  }
  return p * x;
}

/* ------------------------------------------------------------------------------------------ */
/* Lambda waves (with the saccades that trigger them)                                          */
/* ------------------------------------------------------------------------------------------ */

export interface LambdaParams {
  /**
   * Periods (s) when the patient scans a picture (eyes open). Empty = every eyes-open stretch.
   * Lambda waves need saccades over a patterned scene: none while staring at a blank surface.
   */
  scanning: Array<[number, number]>;
  /** Mean fixation between saccades (s); fixations run about 0.18–0.7 s. */
  fixation: number;
  /** Peak of each occipital source for a large saccade (µV); smaller saccades give smaller waves. */
  amplitudeMin: number;
  amplitudeMax: number;
  /** Chance that a saccade is followed by a visible lambda wave. */
  chance: number;
  /** Corneoretinal potential at F7/F8 per degree of horizontal gaze (µV/°). */
  uvPerDegree: number;
  /** Angular spread of each occipital source (degrees): occipital, a little wider than POSTS. */
  width: number;
}

export const lambdaWaves: PatternGenerator<LambdaParams> = {
  id: 'lambda-waves',
  label: 'Lambda waves',
  description:
    'Surface-positive, triangular occipital transients about 0.1 s after each saccade while the eyes scan a picture; bilaterally synchronous. The saccades themselves show at F7/F8.',
  kind: 'transient',
  defaults: {
    scanning: [],
    fixation: 0.28,
    amplitudeMin: 28,
    amplitudeMax: 55,
    chance: 0.85,
    uvPerDegree: 4.5,
    width: 19,
  },
  generate(ctx, p) {
    const { fs, n, rng, timeline } = ctx;
    const epochs = p.scanning.length
      ? p.scanning
      : timeline.segments.filter((s) => s.state === 'awake-eo').map((s) => [s.start + 0.6, s.end - 0.4] as [number, number]);
    const fl = gaussianField('O1', p.width);
    const fr = gaussianField('O2', p.width);
    // Gaze: horizontal (F7/F8, cornea positive toward the side of gaze) and vertical (Fp1/Fp2).
    const horiz = dipoleField({ polar: 104, azimuth: 60 }, { polar: 104, azimuth: -60 }, 20); // + = looking right
    const vert = gaussianField({ polar: 112, azimuth: 0 }, 24); // + = looking up
    const gx = new Float32Array(n);
    const gy = new Float32Array(n);
    const leftGain = rng.uniform(0.85, 1.05);
    const rightGain = rng.uniform(0.85, 1.05);
    const lambdaAt: Array<{ t: number; a: number }> = [];
    for (const [a, b] of epochs) {
      if (b - a < 1) continue;
      ctx.note(a, 'Scans a picture');
      if (p.scanning.length) ctx.note(b, 'Picture taken away');
      let x = 0, y = 0;
      let t = a + rng.uniform(0.1, 0.3);
      while (t < b) {
        // Next target on the picture (degrees), with mostly short-to-medium saccades.
        const nx = Math.max(-14, Math.min(14, x + rng.normal(0, 7)));
        const ny = Math.max(-9, Math.min(9, y + rng.normal(0, 4)));
        const size = Math.hypot(nx - x, ny - y);
        const dur = 0.022 + 0.0022 * size; // main sequence: about 20–60 ms
        const i0 = Math.round(t * fs);
        const i1 = Math.round((t + dur) * fs);
        for (let i = i0; i < Math.min(n, i1); i++) {
          const u = 0.5 - 0.5 * Math.cos((Math.PI * (i - i0)) / Math.max(1, i1 - i0));
          gx[i] = x + (nx - x) * u;
          gy[i] = y + (ny - y) * u;
        }
        // Hold the new position until the next saccade.
        const hold = Math.max(0.16, Math.min(0.8, p.fixation * (0.45 + rng.exponential(1) * 0.55)));
        for (let i = Math.max(0, i1); i < Math.min(n, Math.round((t + dur + hold) * fs)); i++) {
          gx[i] = nx;
          gy[i] = ny;
        }
        if (size > 1.5 && rng.chance(p.chance)) {
          const g = Math.sqrt(Math.min(1, size / 10));
          lambdaAt.push({ t: t + dur + rng.uniform(0.07, 0.11), a: g * rng.uniform(p.amplitudeMin, p.amplitudeMax) });
        }
        x = nx;
        y = ny;
        t += dur + hold;
      }
      // Eyes drift back to the centre when the picture goes.
      const iEnd = Math.round(t * fs);
      for (let i = iEnd; i < Math.min(n, iEnd + Math.round(0.4 * fs)); i++) {
        const u = (i - iEnd) / (0.4 * fs);
        gx[i] = x * (1 - u);
        gy[i] = y * (1 - u);
      }
    }
    for (let i = 0; i < n; i++) {
      gx[i] *= p.uvPerDegree;
      gy[i] *= p.uvPerDegree * 0.7;
    }
    ctx.add(horiz, gx);
    ctx.add(vert, gy);
    // Lambda waves: a small negative wave, the main surface-positive triangle, a small negative
    // after it (bi- or triphasic, about 160–250 ms in all).
    for (const { t, a } of lambdaAt) {
      const s = postsWave(fs, rng.uniform(0.05, 0.065), rng.uniform(0.06, 0.08), rng.uniform(0.15, 0.3), rng.uniform(0.07, 0.1));
      const lead = pulse(fs, 0.02, 0.02);
      const w = new Float32Array(s.wave.length + lead.wave.length);
      const shift = lead.wave.length;
      addInto(w, s.wave, shift, 1);
      addInto(w, lead.wave, shift + s.peakIndex - Math.round(0.075 * fs) - lead.peakIndex, -rng.uniform(0.08, 0.18));
      const start = Math.round(t * fs) - (shift + s.peakIndex);
      const wl = new Float32Array(w.length);
      const wr = new Float32Array(w.length);
      addInto(wl, w, 0, a * leftGain);
      addInto(wr, w, 0, a * rightGain);
      ctx.add(fl, wl, start);
      ctx.add(fr, wr, start);
    }
    // Point them out in 3 s windows (individual labels would crowd the page): in each 10 s of
    // scanning, the 3 s with the most lambda waves.
    for (const [a, b] of epochs) {
      for (let c0 = a + 0.5; b - c0 >= 3; c0 += 10) {
        const c1 = Math.min(b, c0 + 10);
        let best = c0, bestN = -1;
        for (let w0 = c0; w0 + 3 <= c1 + 1e-9; w0 += 0.25) {
          const k = lambdaAt.filter((l) => l.t >= w0 && l.t < w0 + 3).reduce((s, l) => s + l.a, 0);
          if (k > bestN) (bestN = k), (best = w0);
        }
        const count = lambdaAt.filter((l) => l.t >= best && l.t < best + 3).length;
        if (count < 3) continue;
        ctx.annotate({ start: best, end: best + 3, pattern: 'lambda-waves', label: `Lambda waves (${count} in 3 s)`, electrodes: ['O1', 'O2'] });
      }
    }
  },
};
