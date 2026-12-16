import { applyFilters } from './filters';
import { SCALP } from './electrodes';
import { applyMontage, averageReference, getMontage, montageChannels } from './montage';
import type { Recording } from './types';

/**
 * Automatic spike detection, in the manner of the half-wave detectors used by clinical review
 * software (Gotman & Gloor 1976; Gotman 1982). It reports spikes only: waves of 20 to under 70 ms
 * (IFCN 2017). Sharp waves (70–200 ms) are left to the reader, as is anything slower. A candidate
 * is a peak whose two half-waves are each steep, brief and several times larger than the
 * channel's background, with a pointed (not
 * rounded) peak, standing alone rather than as one wave of a rhythm; candidates seen at the same
 * moment in two channels of the longitudinal bipolar montage (or one, with the reversal in the
 * chain) make one detection.
 *
 * Then the sharp normal transients are set aside by what they look like, as a reader does:
 * - Epileptiform discharges are surface-negative at their maximum in nearly every case, so a
 *   detection whose largest deflection (average reference) is positive is dropped: POSTS and
 *   lambda waves (positive occipital "check marks"), positive halves of rhythms, blinks.
 * - The small negative dip after a larger positive wave (the trough after a POSTS) is part of it.
 * - A vertex wave is largest at the midline with a field on both sides.
 * It remains sensitive rather than specific (some vertex waves, K-complex onsets and sharply
 * contoured background waves are still found), so every detection has to be read.
 *
 * Runs once per recording (in the signal worker) and keeps every candidate down to the most
 * sensitive setting, with its score, so changing the sensitivity in the station is instant.
 */

export interface SpikeDetection {
  /** Peak time (s). */
  t: number;
  /** Peak-to-trough amplitude (the larger half-wave) in the largest channel (µV, bipolar). */
  amplitude: number;
  /** Duration of the wave at its base (ms): twice its width at half height. */
  duration: number;
  /** Largest half-wave amplitude over the channel's background (× its SD): higher is more certain. */
  score: number;
  /** Channels it was found in (longitudinal bipolar labels), largest first. */
  channels: string[];
  /**
   * Electrode where adjacent channels reverse phase, if they do, and the polarity there; "F7–T7"
   * when they reverse across a flat channel (the maximum between the two).
   */
  reversal?: { electrode: string; polarity: 'negative' | 'positive' };
  /** Electrode where the deflection is largest (average reference): always surface-negative. */
  maximum: string;
}

export type SpikeSensitivity = 'low' | 'medium' | 'high';

/** Minimum score (half-wave amplitude over background SD) for each sensitivity. */
export const SPIKE_THRESHOLDS: Record<SpikeSensitivity, number> = { low: 7, medium: 5, high: 4 };

const MONTAGE = 'longitudinal-bipolar';
/** Half-wave limits (s): each side of the peak. */
const HALF_MIN = 0.01;
const HALF_MAX = 0.13;
/** A peak must be the largest point within this distance (s). */
const PEAK_WINDOW = 0.04;
/**
 * Peak "pointedness": the drop either side of the apex, a quarter of the shorter half-wave away
 * (10 ms at least), summed over both sides, as a fraction of the half-wave amplitude.
 */
const MIN_POINT = 0.35;
/** Spike duration (ms), IFCN 2017: 20 to under 70 ms. Faster is muscle; slower is a sharp wave. */
const MIN_DURATION = 20;
const MAX_DURATION = 70;
/** Absolute floor for a half-wave (µV, bipolar). */
const MIN_UV = 15;
/** Channel candidates this close (s) belong to one event. */
const MERGE = 0.04;
/** A spike stands out from the activity around it: its half-wave over the peak-to-peak range of the
 * quieter of the two flanks (150–500 ms before and after the peak). Rhythms (alpha, mu) score about 1. */
const MIN_CONTRAST = 1.5;
const FLANK: [number, number] = [0.15, 0.5];
/** Events closer than this (s) are one detection. */
const REFRACTORY = 0.15;

interface Candidate {
  i: number;
  ch: number;
  /** +1: the pen goes down at the peak (positive value); -1: up. */
  sign: 1 | -1;
  /** Smaller half-wave (µV): ranks candidates. */
  amp: number;
  /** Larger half-wave (µV): the amplitude a reader measures, peak to trough. */
  height: number;
  dur: number;
  score: number;
}

/** Background SD of a channel around each second, from 1 s block RMS averaged over ±2 s. */
function backgroundSd(x: Float32Array, fs: number): Float32Array {
  const blocks = Math.ceil(x.length / fs);
  const rms = new Float32Array(blocks);
  for (let b = 0; b < blocks; b++) {
    const i0 = b * fs;
    const i1 = Math.min(x.length, i0 + fs);
    let m = 0;
    for (let i = i0; i < i1; i++) m += x[i];
    m /= Math.max(1, i1 - i0);
    let s = 0;
    for (let i = i0; i < i1; i++) s += (x[i] - m) ** 2;
    rms[b] = Math.sqrt(s / Math.max(1, i1 - i0));
  }
  // The median of the 5 blocks around: one block with a large transient in it does not raise it.
  const out = new Float32Array(blocks);
  for (let b = 0; b < blocks; b++) {
    const w: number[] = [];
    for (let k = Math.max(0, b - 2); k <= Math.min(blocks - 1, b + 2); k++) w.push(rms[k]);
    w.sort((a, c) => a - c);
    out[b] = Math.max(1, w[Math.floor(w.length / 2)]);
  }
  return out;
}

function channelCandidates(x: Float32Array, fs: number, ch: number, minScore: number): Candidate[] {
  const out: Candidate[] = [];
  const sd = backgroundSd(x, fs);
  const pw = Math.max(1, Math.round(PEAK_WINDOW * fs));
  const hMin = Math.max(1, Math.round(HALF_MIN * fs));
  const hMax = Math.round(HALF_MAX * fs);
  const h10 = Math.max(1, Math.round(0.01 * fs));
  for (let i = hMax + 1; i < x.length - hMax - 1; i++) {
    const xi = x[i];
    // A local extremum of either sign.
    const sign: 1 | -1 | 0 = xi > x[i - 1] && xi >= x[i + 1] ? 1 : xi < x[i - 1] && xi <= x[i + 1] ? -1 : 0;
    if (!sign) continue;
    const v = (k: number) => sign * x[k];
    const vi = v(i);
    let isPeak = true;
    for (let k = i - pw; k <= i + pw && isPeak; k++) if (k !== i && v(k) > vi) isPeak = false;
    if (!isPeak) continue;
    // Feet: the lowest point within HALF_MAX on each side; at the window edge the wave is too slow.
    let left = i - 1;
    for (let k = i - 1; k >= i - hMax; k--) if (v(k) < v(left)) left = k;
    let right = i + 1;
    for (let k = i + 1; k <= i + hMax; k++) if (v(k) < v(right)) right = k;
    if (left === i - hMax || right === i + hMax) continue;
    if (i - left < hMin || right - i < hMin) continue;
    const a1 = vi - v(left);
    const a2 = vi - v(right);
    const amp = Math.min(a1, a2);
    if (amp < MIN_UV) continue;
    const range = (a: number, b: number) => {
      let lo = Infinity, hi = -Infinity;
      for (let k = Math.max(0, a); k < Math.min(x.length, b); k++) {
        if (x[k] < lo) lo = x[k];
        if (x[k] > hi) hi = x[k];
      }
      return hi - lo;
    };
    const f0 = Math.round(FLANK[0] * fs), f1 = Math.round(FLANK[1] * fs);
    const flank = Math.min(range(i - f1, i - f0), range(i + f0, i + f1));
    if (amp < MIN_CONTRAST * flank) continue;
    // Part of a rhythm (a spindle, alpha, mu): a wave of much the same size one wavelength
    // before or after, in the same direction. A discharge stands alone; its slow wave comes later
    // and is broader.
    const P = right - left;
    /**
     * Height above the foot of a wave like this one inside [a, b]: a peak (not a slope running to
     * an end) that falls back by half the spike's amplitude within half a wavelength after it, as
     * the next wave of a rhythm does and a broad after-going slow wave does not.
     */
    const peakIn = (a: number, b: number, foot: number) => {
      a = Math.max(0, a);
      b = Math.min(x.length - 1, b);
      let m = a;
      for (let k = a; k <= b; k++) if (v(k) > v(m)) m = k;
      if (m === a || m === b) return 0;
      let low = v(m);
      for (let k = m; k <= Math.min(x.length - 1, m + Math.round(0.5 * P)); k++) low = Math.min(low, v(k));
      return v(m) - low >= 0.5 * amp ? v(m) - v(foot) : 0;
    };
    if (peakIn(i + Math.round(0.7 * P), i + Math.round(1.3 * P), right) >= 0.6 * amp || peakIn(i - Math.round(1.3 * P), i - Math.round(0.7 * P), left) >= 0.6 * amp) continue;
    const bg = sd[Math.min(sd.length - 1, Math.floor(i / fs))];
    const score = amp / bg;
    if (score < minScore) continue;
    // Pointed: the wave falls away quickly on both sides of the peak, within a quarter of its
    // shorter half-wave (10 ms at least), so a sharp wave is judged at its own scale.
    const hp = Math.max(h10, Math.round(0.25 * Math.min(i - left, right - i)));
    const point = Math.min(vi - v(i - hp), vi - v(i + hp)) / amp;
    if (point < MIN_POINT / 2 || (vi - v(i - hp) + vi - v(i + hp)) / amp < MIN_POINT) continue;
    // Duration: twice the width at half height (the base of a triangular wave), each side against
    // its own half-wave. The feet themselves are poor timing marks when a slow wave follows.
    let l = i, r = i;
    const hl = vi - a1 / 2, hr = vi - a2 / 2;
    while (l > left && v(l) > hl) l--;
    while (r < right && v(r) > hr) r++;
    // Interpolate the crossings between samples.
    const lx = l + (hl - v(l)) / (v(l + 1) - v(l) || 1);
    const rx = r - (hr - v(r)) / (v(r - 1) - v(r) || 1);
    const dur = ((rx - lx) / fs) * 2000;
    // A spike only: 70 ms or more is a sharp wave (or slower), under 20 ms a muscle potential.
    if (Math.round(dur) >= MAX_DURATION || Math.round(dur) < MIN_DURATION) continue;
    out.push({ i, ch, sign, amp, height: Math.max(a1, a2), dur, score });
  }
  return out;
}

/** Detect spikes in a recording. `minScore` defaults to the most sensitive setting. */
export function detectSpikes(rec: Recording, minScore = SPIKE_THRESHOLDS.high): SpikeDetection[] {
  const m = getMontage(MONTAGE);
  const chans = montageChannels(m);
  const raw = applyMontage(rec, m);
  const fs = rec.fs;
  const cands: Candidate[] = [];
  const filtered: Array<Float32Array | null> = chans.map(() => null);
  chans.forEach((c, k) => {
    if (c.aux || c.marker || !raw[k]) return;
    const x = applyFilters(raw[k]!, { lff: 1, hff: 70, notch: 60 }, fs);
    filtered[k] = x;
    cands.push(...channelCandidates(x, fs, k, minScore));
  });
  // Average reference, for the polarity and place of each detection's maximum.
  const avg = averageReference(rec);
  const scalpIndex = SCALP.map((e) => rec.channels.indexOf(e));
  const b0 = Math.round(0.15 * fs), b1 = Math.round(0.09 * fs), w = Math.round(0.015 * fs);
  /** Largest average-reference deflection within ±15 ms of i, from the level 90–150 ms before. */
  const maximumAt = (i: number) => {
    const bases = SCALP.map((_, k) => {
      let base = 0;
      for (let j = i - b0; j < i - b1; j++) base += avg[k][Math.max(0, j)] / (b0 - b1);
      return base;
    });
    let best = { electrode: '', value: 0, at: i };
    SCALP.forEach((e, k) => {
      if (scalpIndex[k] < 0) return;
      const x = avg[k];
      for (let j = Math.max(0, i - w); j <= Math.min(x.length - 1, i + w); j++) {
        const v = x[j] - bases[k];
        if (Math.abs(v) > Math.abs(best.value)) best = { electrode: e, value: v, at: j };
      }
    });
    /** Every electrode's deflection at the moment of the maximum. */
    const at = (e: string) => {
      const k = SCALP.indexOf(e);
      return k < 0 || scalpIndex[k] < 0 ? 0 : avg[k][best.at] - bases[k];
    };
    return { ...best, at, at0: best.at };
  };
  /**
   * The negative dip that follows a larger positive wave (the trough after a POSTS or lambda
   * wave, or after a positive rhythm wave) is part of that wave, not a discharge of its own: at
   * the maximum electrode, a positive peak in the 200 ms before it, over the level 200–400 ms
   * before, at least 80 % of the dip's depth.
   */
  const trailsPositive = (m: ReturnType<typeof maximumAt>) => {
    const k = SCALP.indexOf(m.electrode);
    const x = avg[k];
    const i0 = Math.max(0, m.at0 - Math.round(0.4 * fs)), i1 = Math.max(1, m.at0 - Math.round(0.2 * fs));
    const base = [...x.subarray(i0, i1)].sort((a, b) => a - b)[Math.floor((i1 - i0) / 2)] ?? 0;
    let pos = -Infinity;
    for (let j = i1; j < m.at0; j++) pos = Math.max(pos, x[j]);
    return pos - base >= 0.8 * (base - x[m.at0]);
  };
  /**
   * A vertex wave (or the vertex sharp onset of a K-complex): largest at a midline electrode,
   * with the two sides' parasagittal electrodes (F3, C3, P3 against F4, C4, P4) both carrying it
   * and within a factor of 2.5 of each other (the background adds its own asymmetry). Normal in
   * drowsiness and sleep, and the commonest sharp transient a detector would otherwise report. A
   * midline spike looks the same: rare, and a reader finds it.
   */
  const isVertex = (m: ReturnType<typeof maximumAt>) => {
    if (!/z$/.test(m.electrode)) return false;
    const left = -(m.at('F3') + m.at('C3') + m.at('P3'));
    const right = -(m.at('F4') + m.at('C4') + m.at('P4'));
    return left > 0 && right > 0 && Math.min(left, right) / Math.max(left, right) >= 0.4;
  };
  /** Deflection of a channel at sample i, from its level `from`–`to` s before. */
  const deflection = (k: number, i: number, from = 0.06, to = 0.04) => {
    const x = filtered[k];
    if (!x) return 0;
    const b0 = Math.max(0, i - Math.round(from * fs)), b1 = Math.max(1, i - Math.round(to * fs));
    let base = 0;
    for (let j = b0; j < b1; j++) base += x[j] / (b1 - b0);
    return x[i] - base;
  };
  cands.sort((a, b) => a.i - b.i);

  // Group candidates of different channels within MERGE of each other.
  const groups: Candidate[][] = [];
  const merge = Math.round(MERGE * fs);
  for (const c of cands) {
    const g = groups[groups.length - 1];
    if (g && c.i - g[0].i <= merge) g.push(c);
    else groups.push([c]);
  }

  const events: SpikeDetection[] = [];
  for (const g of groups) {
    // Best candidate per channel.
    const byCh = new Map<number, Candidate>();
    for (const c of g) if (!byCh.has(c.ch) || byCh.get(c.ch)!.score < c.score) byCh.set(c.ch, c);
    if (byCh.size === 1) {
      // One channel only: still a detection when a channel one or two further along the same
      // chain swings the other way by at least 70 % as much: a phase reversal at their shared
      // electrode, or across a flat channel between them when the maximum lies between two
      // electrodes (F7 and T7 equally negative leave F7-T7 flat).
      const [c] = byCh.values();
      const linked = (a: number, b: number) => {
        for (let k = Math.min(a, b); k < Math.max(a, b); k++) {
          const p = chans[k], q = chans[k + 1];
          if (!p || !q || p.input2.length !== 1 || q.input1.length !== 1 || p.input2[0] !== q.input1[0]) return false;
        }
        return true;
      };
      const pair = [c.ch - 1, c.ch + 1, c.ch - 2, c.ch + 2].find((k) => {
        if (k < 0 || k >= chans.length || !linked(k, c.ch)) return false;
        const d = deflection(k, c.i, 0.14, 0.1);
        return Math.sign(d) === -c.sign && Math.abs(d) >= 0.7 * c.height;
      });
      if (pair === undefined) continue;
      // Less certain than a wave found in two channels: it needs to stand further out.
      c.score *= 0.85;
      byCh.set(pair, { ...c, ch: pair, amp: Math.abs(deflection(pair, c.i, 0.14, 0.1)), sign: c.sign === 1 ? -1 : 1 });
    }
    const list = [...byCh.values()].sort((a, b) => b.amp - a.amp);
    const top = list[0];
    const max = maximumAt(top.i);
    if (max.value >= 0) continue; // surface-positive: not epileptiform
    if (isVertex(max)) continue; // a vertex wave
    if (trailsPositive(max)) continue; // the trough after a POSTS or lambda wave
    const det: SpikeDetection = {
      maximum: max.electrode,
      t: top.i / fs,
      amplitude: Math.round(top.height),
      duration: Math.round(top.dur),
      score: Math.round(Math.max(...list.map((c) => c.score)) * 10) / 10,
      channels: list.map((c) => chans[c.ch].label),
    };
    // Phase reversal: two adjacent channels of a chain (X-Y then Y-Z) deflecting in opposite
    // directions put the extreme at Y. X-Y positive (pen down) and Y-Z negative: Y is negative.
    // Read every chain at the moment of the peak, so a reversal is found even when one of the pair
    // was too small to be a candidate of its own.
    const found = new Set(byCh.keys());
    let best = 0.3 * top.amp;
    for (let k = 0; k + 1 < chans.length; k++) {
      const ca = chans[k], cb = chans[k + 1];
      if (!found.has(k) && !found.has(k + 1)) continue;
      if (ca.input2.length !== 1 || cb.input1.length !== 1 || ca.input2[0] !== cb.input1[0]) continue;
      const a = deflection(k, top.i), b = deflection(k + 1, top.i);
      if (Math.sign(a) === Math.sign(b) || Math.min(Math.abs(a), Math.abs(b)) < 0.15 * top.amp) continue;
      if (Math.abs(a) + Math.abs(b) > best) {
        best = Math.abs(a) + Math.abs(b);
        det.reversal = { electrode: ca.input2[0], polarity: a > 0 ? 'negative' : 'positive' };
      }
    }
    // No reversal between neighbours: across a flat channel (X-Y up, Y-Z flat, Z-W down), the
    // maximum lies between Y and Z.
    if (!det.reversal) {
      for (let k = 0; k + 2 < chans.length; k++) {
        const ca = chans[k], cm = chans[k + 1], cb = chans[k + 2];
        if (!found.has(k) && !found.has(k + 2)) continue;
        if (ca.input2[0] !== cm.input1[0] || cm.input2[0] !== cb.input1[0] || ca.input2.length !== 1 || cb.input1.length !== 1) continue;
        const a = deflection(k, top.i), mid = deflection(k + 1, top.i), b = deflection(k + 2, top.i);
        if (Math.sign(a) === Math.sign(b) || Math.min(Math.abs(a), Math.abs(b)) < 0.3 * top.amp || Math.abs(mid) > 0.5 * Math.min(Math.abs(a), Math.abs(b))) continue;
        det.reversal = { electrode: `${cm.input1[0]}–${cm.input2[0]}`, polarity: a > 0 ? 'negative' : 'positive' };
        break;
      }
    }
    const last = events[events.length - 1];
    if (last && det.t - last.t < REFRACTORY) {
      if (det.score > last.score) events[events.length - 1] = det;
      continue;
    }
    events.push(det);
  }
  return events;
}

/** One line describing a detection, for the marks list and tooltips. */
export function describeDetection(d: SpikeDetection): string {
  const where = d.reversal ? `phase reversal at ${d.reversal.electrode} (${d.reversal.polarity})` : `maximum ${d.maximum} (negative) · ${d.channels.slice(0, 2).join(', ')}`;
  return `${where} · ${d.amplitude} µV · ${d.duration} ms`;
}
