import { combineFields, gaussianField } from '../fields';
import { band, shapedNoise, slowEnvelope } from '../noise';
import type { PatternGenerator } from '../types';
import { phaseFromFrequency } from './shapes';

/* ------------------------------------------------------------------------------------------ */
/* Photic driving                                                                              */
/* ------------------------------------------------------------------------------------------ */

/** One train of flashes from the photic stimulator. */
export interface PhoticTrain {
  /** Flash rate (Hz). */
  hz: number;
  start: number;
  /** Seconds. */
  duration: number;
}

/**
 * A standard photic schedule: trains of `on` seconds at each rate, `off` seconds apart,
 * starting at `start`.
 */
export function photicSchedule(start: number, rates: number[], on = 10, off = 8): PhoticTrain[] {
  return rates.map((hz, k) => ({ hz, start: start + k * (on + off), duration: on }));
}

export interface PhoticParams {
  trains: PhoticTrain[];
  /**
   * Frequency (Hz) the occipital cortex "resonates" at: about the PDR frequency. Flash rates near
   * it, or near half of it (driving at the second harmonic), drive best.
   */
  resonance: number;
  resonanceSpread: number;
  /** Damping time of the resonance (s): longer = sharper tuning and longer ringing. */
  ringing: number;
  /** Size of the ringing per flash (µV at the occipital source). */
  resonantGain: number;
  /** Size of the flash evoked potential (µV): what drives at slow rates. */
  evokedGain: number;
  /** A person's overall driving, drawn from this range (some normal adults barely drive). */
  gainMin: number;
  gainMax: number;
  /** Angular spread of each occipital source (degrees). */
  width: number;
}

export const photicDriving: PatternGenerator<PhoticParams> = {
  id: 'photic-driving',
  label: 'Photic driving',
  description:
    'Occipital activity time-locked to the flashes of the photic stimulator: at the flash rate, or at a harmonic of it, best near the PDR frequency. Also writes the Photic stimulator channel.',
  kind: 'background',
  defaults: {
    trains: [],
    resonance: 10,
    resonanceSpread: 0.6,
    ringing: 0.16,
    resonantGain: 3.5,
    evokedGain: 4.5,
    gainMin: 0.7,
    gainMax: 1.25,
    width: 18,
  },
  generate(ctx, p) {
    const { fs, n, rng } = ctx;
    if (!p.trains.length) return;
    const fr = p.resonance + rng.uniform(-p.resonanceSpread, p.resonanceSpread);
    const gain = rng.uniform(p.gainMin, p.gainMax);
    // Impulse response to one flash: a flash evoked potential (small negative near 75 ms, the
    // surface-positive P100, a negative near 140 ms) plus a damped alpha-band ringing.
    const kernLen = Math.round(1.2 * fs);
    const kern = new Float32Array(kernLen);
    const g = (t: number, c: number, sd: number) => Math.exp(-0.5 * ((t - c) / sd) ** 2);
    // The ringing starts in step with the P100 (a quarter cycle before it), so the two add.
    const r0 = 0.1 - 0.25 / fr;
    for (let i = 0; i < kernLen; i++) {
      const t = i / fs;
      const vep = -0.45 * g(t, 0.075, 0.014) + 1 * g(t, 0.1, 0.02) - 0.6 * g(t, 0.145, 0.026);
      const ring = t > r0 ? Math.exp(-(t - r0) / p.ringing) * Math.sin(2 * Math.PI * fr * (t - r0)) * Math.min(1, (t - r0) / 0.03) : 0;
      kern[i] = gain * (p.evokedGain * vep + p.resonantGain * ring);
    }
    const resp = new Float32Array(n);
    const photic = new Float32Array(n);
    const flashLen = Math.max(2, Math.round(0.008 * fs));
    for (const tr of p.trains) {
      ctx.note(tr.start, `Photic ${tr.hz} Hz`);
      const count = Math.floor(tr.duration * tr.hz + 1e-9);
      for (let k = 0; k < count; k++) {
        const i0 = Math.round((tr.start + k / tr.hz) * fs);
        for (let i = i0; i < Math.min(n, i0 + flashLen); i++) photic[i] = 1;
        // Mild habituation over a train, and some flash-to-flash variability.
        const a = (1 - 0.25 * (k / Math.max(1, count))) * rng.uniform(0.85, 1.1);
        for (let j = 0; j < kernLen && i0 + j < n; j++) resp[i0 + j] += a * kern[j];
      }
    }
    ctx.note(p.trains[p.trains.length - 1].start + p.trains[p.trains.length - 1].duration, 'Photic off');
    ctx.addAux('Photic', photic);
    const asym = rng.uniform(0.9, 1.1);
    const left = new Float32Array(n);
    const right = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      left[i] = resp[i];
      right[i] = resp[i] * asym;
    }
    ctx.add(gaussianField('O1', p.width), left);
    ctx.add(gaussianField('O2', p.width), right);

    // Annotate each train with a clear response: the harmonic of the flash rate that carries most
    // of the response (from its Fourier coefficients over the train).
    for (const tr of p.trains) {
      const i0 = Math.round((tr.start + 0.5) * fs);
      const i1 = Math.min(n, Math.round((tr.start + tr.duration) * fs));
      let bestK = 1, bestAmp = 0;
      for (let k = 1; k <= 4; k++) {
        const f = k * tr.hz;
        if (f > 40) break;
        let re = 0, im = 0;
        for (let i = i0; i < i1; i++) {
          const w = (2 * Math.PI * f * i) / fs;
          re += resp[i] * Math.cos(w);
          im += resp[i] * Math.sin(w);
        }
        const amp = (2 * Math.hypot(re, im)) / (i1 - i0);
        if (amp > bestAmp) (bestAmp = amp), (bestK = k);
      }
      if (bestAmp < 3) continue; // no clear driving at this rate (a normal finding)
      const f = bestK * tr.hz;
      ctx.annotate({
        start: tr.start + 0.3,
        end: tr.start + Math.min(tr.duration, 9.8),
        pattern: 'photic-driving',
        label: bestK === 1 ? `Photic driving ${fmtHz(f)} Hz` : `Photic driving ${fmtHz(f)} Hz (${bestK}× the ${fmtHz(tr.hz)} Hz flash)`,
        electrodes: ['O1', 'O2'],
      });
    }
  },
};

/**
 * Peak HV slowing (µV at the frontal source) below which the response is not marked: a weak
 * responder whose record shows no clear change. The default amplitude (55 µV × 0.75–1.2) is above it.
 */
export const MIN_CLEAR_HV_UV = 25;

const fmtHz = (f: number) => (Number.isInteger(f) ? String(f) : f.toFixed(1));

/* ------------------------------------------------------------------------------------------ */
/* Hyperventilation response                                                                   */
/* ------------------------------------------------------------------------------------------ */

export interface HvParams {
  /** Start of hyperventilation (s) and its length (s); 180 s is standard. */
  start: number;
  duration: number;
  /** Peak of the slowing at the frontal source (µV) at the height of the response. */
  amplitude: number;
  /** Seconds of HV before the slowing appears, drawn from this range. */
  delayMin: number;
  delayMax: number;
  /** Frequency of the slowing as it starts (theta) and at its height (delta), Hz. */
  frequencyStart: number;
  frequencyEnd: number;
  /** Decay time after HV stops (s): the response should be gone within about a minute. */
  recovery: number;
}

export const hyperventilationResponse: PatternGenerator<HvParams> = {
  id: 'hyperventilation-response',
  label: 'Hyperventilation response',
  description:
    'Bilaterally synchronous, frontally predominant rhythmic theta, then delta, building up in runs during hyperventilation and gone within a minute after it stops.',
  kind: 'background',
  defaults: {
    start: 30,
    duration: 180,
    amplitude: 55,
    delayMin: 40,
    delayMax: 80,
    frequencyStart: 5,
    frequencyEnd: 2.6,
    recovery: 12,
  },
  generate(ctx, p) {
    const { fs, n, rng } = ctx;
    const end = p.start + p.duration;
    ctx.note(p.start, 'HV start');
    for (let m = 60; m < p.duration; m += 60) ctx.note(p.start + m, `HV ${m / 60} min`);
    ctx.note(end, 'HV end');
    ctx.note(end + 60, 'Post-HV 1 min');
    const onset = p.start + rng.uniform(p.delayMin, p.delayMax);
    const amp = p.amplitude * rng.uniform(0.75, 1.2);
    // Build-up: 0 before onset, rising to 1 at the end of HV; exponential recovery after.
    const level = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / fs;
      if (t < onset) continue;
      if (t < end) {
        const u = (t - onset) / (end - onset);
        level[i] = Math.pow(u * u * (3 - 2 * u), 1.3);
      } else level[i] = Math.exp(-(t - end) / p.recovery);
    }
    // Runs: early on the slowing comes in bursts of a few seconds; near the peak it is nearly
    // continuous. The gate's threshold falls as the level rises.
    const slow = shapedNoise(n, fs, rng, band(0, 0.12));
    const env = slowEnvelope(n, fs, rng, 0.25, 0.5);
    const wander = shapedNoise(n, fs, rng, band(0, 0.4));
    const freq = (i: number) => p.frequencyStart - (p.frequencyStart - p.frequencyEnd) * level[i] + 0.3 * wander[i];
    const phase = phaseFromFrequency(freq, fs, n, rng.uniform(0, 2 * Math.PI));
    const sig = new Float32Array(n);
    const shown = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (level[i] <= 0.001) continue;
      const gate = 1 / (1 + Math.exp(-5 * (slow[i] + 1.6 * level[i] - 0.6)));
      shown[i] = level[i] * gate;
      const ph = phase[i];
      sig[i] = amp * shown[i] * env[i] * (Math.sin(ph) + 0.18 * Math.sin(2 * ph + 0.9));
    }
    // Field: bilaterally synchronous, broad and frontally predominant (in adults), with a share
    // from each frontal lobe so the two sides are not identical.
    const broad = combineFields([[gaussianField({ polar: 35, azimuth: 0 }, 58), 1], [gaussianField('Cz', 70), 0.25]]);
    ctx.add(broad, sig);
    for (const side of ['F3', 'F4']) {
      const k = rng.uniform(0.25, 0.4);
      const w = new Float32Array(n);
      for (let i = 0; i < n; i++) w[i] = sig[i] * k;
      ctx.add(gaussianField(side, 34), w);
    }

    // Point the slowing out: from the time it is clear, every 20 s, the 4 s where it is largest.
    // A slowing this small (a weak responder) is not a clear response: nothing to point out.
    if (amp < MIN_CLEAR_HV_UV) return;
    let last = -Infinity;
    for (let c0 = onset; c0 < end + 5 * p.recovery; c0 += 20) {
      const c1 = c0 + 20;
      let best = c0, bestE = 0;
      for (let w0 = c0; w0 + 4 <= c1; w0 += 0.5) {
        let e = 0;
        for (let i = Math.round(w0 * fs); i < Math.min(n, Math.round((w0 + 4) * fs)); i++) e += shown[i];
        e /= 4 * fs;
        if (e > bestE) (bestE = e), (best = w0);
      }
      if (bestE < 0.3 || best - last < 8) continue;
      const mid = Math.min(n - 1, Math.round((best + 2) * fs));
      ctx.annotate({
        start: best,
        end: best + 4,
        pattern: 'hyperventilation-response',
        label: `HV slowing ${freq(mid).toFixed(1)} Hz${best >= end ? ' (resolving)' : ''}`,
        electrodes: ['Fp1', 'Fp2', 'F3', 'F4', 'Fz'],
      });
      last = best;
    }
  },
};
