import { gaussianField } from '../fields';
import type { StateTable } from '../timeline';
import type { PatternGenerator } from '../types';
import { addInto, pulse, shapedPulse } from './shapes';

/* ------------------------------------------------------------------------------------------ */
/* Focal temporal spikes and sharp waves                                                       */
/* ------------------------------------------------------------------------------------------ */

export interface TemporalSpikeParams {
  side: 'left' | 'right';
  /** Discharges per minute by state: sporadic awake, activated by drowsiness and NREM sleep. */
  rates: Partial<StateTable>;
  /**
   * Peak surface negativity at the maximum (µV, to an ideal reference). Real temporal spikes are
   * often modest: two to three times the background, about 25–60 µV in the bipolar channels
   * either side of the maximum.
   */
  amplitudeMin: number;
  amplitudeMax: number;
  /** Share that are spikes (under 70 ms); the rest are sharp waves (70–200 ms). */
  spikeChance: number;
  /** Share followed by an after-going slow wave, and its size against the spike. */
  slowWaveChance: number;
  slowWaveMin: number;
  slowWaveMax: number;
  /**
   * Centre of the source. Anterior temporal: just below and between F7 and T7 (where T1 sits),
   * so in the double banana the phase reversal is at F7 or T7 and the field spreads to Fp1, P7,
   * C3 and the ear (A1) on that side.
   */
  polar: number;
  azimuth: number;
  /** Angular spread of the field (degrees). */
  width: number;
}

/**
 * Interictal epileptiform discharges of temporal lobe epilepsy, the commonest focal IED of adults.
 * Shape (IFCN criteria; Kane 2017, Kural 2020): a pointed, surface-negative di- or triphasic wave,
 * a small positive phase first, a steeper rise than fall, often an after-going slow wave, and a
 * field that makes sense for a brain source. Each discharge differs a little, as real ones do.
 */
export const temporalSpikes: PatternGenerator<TemporalSpikeParams> = {
  id: 'temporal-spikes',
  label: 'Temporal spikes',
  description:
    'Sporadic anterior temporal spikes and sharp waves, surface-negative with a phase reversal at F7 or T7, activated by drowsiness and sleep.',
  kind: 'transient',
  defaults: {
    side: 'left',
    rates: { 'awake-ec': 1.5, 'awake-eo': 1, drowsy: 4, n2: 6, n3: 4 },
    amplitudeMin: 55,
    amplitudeMax: 120,
    spikeChance: 0.55,
    slowWaveChance: 0.75,
    slowWaveMin: 0.4,
    slowWaveMax: 0.85,
    polar: 100,
    azimuth: -70,
    width: 24,
  },
  generate(ctx, p) {
    const { fs, rng, timeline } = ctx;
    const right = p.side === 'right';
    const azimuth = right ? Math.abs(p.azimuth) : -Math.abs(p.azimuth);
    const side = right ? 'Right' : 'Left';
    // One focus: the field moves a little from one discharge to the next (a few degrees), so the
    // reversal falls at F7 in some and at T7 in others, as in real recordings.
    for (const t of timeline.events(rng, p.rates, 1.5, 1)) {
      const field = gaussianField({ polar: p.polar + rng.uniform(-4, 4), azimuth: azimuth + rng.uniform(-6, 6) }, p.width * rng.uniform(0.92, 1.08));
      const amp = rng.uniform(p.amplitudeMin, p.amplitudeMax);
      const spike = rng.chance(p.spikeChance);
      // The negative peak: a pointed apex, rising about twice as fast as it falls. Base about
      // 45–70 ms for a spike, 95–160 ms for a sharp wave.
      const scale = spike ? rng.uniform(0.8, 1.15) : rng.uniform(1.6, 2.6);
      const neg = shapedPulse(fs, 0.008 * scale * rng.uniform(0.9, 1.1), 0.016 * scale * rng.uniform(0.9, 1.1), 1.3, 1.45);
      const peak = neg.peakIndex;
      const w = new Float32Array(neg.wave.length + Math.round(0.6 * fs));
      addInto(w, neg.wave, 0, -amp);
      // A small positive phase before the spike and a positive swing after it (di- or triphasic).
      const pre = pulse(fs, 0.008 * scale, 0.01 * scale);
      addInto(w, pre.wave, peak - Math.round(0.03 * scale * fs) - pre.peakIndex, amp * rng.uniform(0.05, 0.15));
      const post = pulse(fs, 0.012 * scale, 0.02 * scale);
      addInto(w, post.wave, peak + Math.round(0.045 * scale * fs) - post.peakIndex, amp * rng.uniform(0.15, 0.3));
      // The after-going slow wave: surface-negative, 150–300 ms, smaller than the spike.
      let end = t + 0.06 * scale;
      if (rng.chance(p.slowWaveChance)) {
        const dur = rng.uniform(0.15, 0.3);
        const sw = pulse(fs, dur * 0.3, dur * 0.4);
        const at = peak + Math.round((0.05 * scale + dur * 0.55) * fs);
        addInto(w, sw.wave, at - sw.peakIndex, -amp * rng.uniform(p.slowWaveMin, p.slowWaveMax));
        end = t + 0.05 * scale + dur * 1.1;
      }
      ctx.add(field, w, Math.round(t * fs) - peak);
      ctx.annotate({
        start: t - 0.05,
        end: Math.max(end, t + 0.12),
        pattern: 'temporal-spikes',
        label: `${side} temporal ${spike ? 'spike' : 'sharp wave'}`,
        electrodes: right ? ['F8', 'T8'] : ['F7', 'T7'],
      });
    }
  },
};
