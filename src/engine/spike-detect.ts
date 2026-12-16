import { applyFilters } from './filters';
import { applyMontage, getMontage, montageChannels } from './montage';
import type { Recording } from './types';

/**
 * Automatic spike detection, in the manner of the half-wave detectors used by clinical review
 * software (Gotman & Gloor 1976; Gotman 1982): a candidate is a peak whose two half-waves are each
 * steep, brief and several times larger than the channel's background, with a pointed (not
 * rounded) peak; candidates seen at the same moment in at least two channels of the longitudinal
 * bipolar montage make one detection. Like every detector it is sensitive rather than specific:
 * sharp normal transients (vertex waves, POSTS, the sharp start of a K-complex, lambda waves) are
 * detected too, so every detection has to be read.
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
  /** Electrode where adjacent channels reverse phase, if they do, and the polarity there. */
  reversal?: { electrode: string; polarity: 'negative' | 'positive' };
  /** Under 70 ms: a spike; 70–200 ms: a sharp wave. */
  kind: 'spike' | 'sharp';
}

export type SpikeSensitivity = 'low' | 'medium' | 'high';

/** Minimum score (half-wave amplitude over background SD) for each sensitivity. */
export const SPIKE_THRESHOLDS: Record<SpikeSensitivity, number> = { low: 7, medium: 5, high: 4 };

const MONTAGE = 'longitudinal-bipolar';
/** Half-wave limits (s): each side of the peak. */
const HALF_MIN = 0.01;
const HALF_MAX = 0.1;
/** A peak must be the largest point within this distance (s). */
const PEAK_WINDOW = 0.04;
/** Peak "pointedness": drop over ±10 ms, as a fraction of the half-wave amplitude. */
const MIN_POINT = 0.35;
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
    const bg = sd[Math.min(sd.length - 1, Math.floor(i / fs))];
    const score = amp / bg;
    if (score < minScore) continue;
    // Pointed: the wave falls away quickly on both sides of the peak.
    const point = Math.min(vi - v(i - h10), vi - v(i + h10)) / amp;
    if (point < MIN_POINT / 2 || (vi - v(i - h10) + vi - v(i + h10)) / amp < MIN_POINT) continue;
    // Duration: twice the width at half height (the base of a triangular wave), each side against
    // its own half-wave. The feet themselves are poor timing marks when a slow wave follows.
    let l = i, r = i;
    const hl = vi - a1 / 2, hr = vi - a2 / 2;
    while (l > left && v(l) > hl) l--;
    while (r < right && v(r) > hr) r++;
    // Interpolate the crossings between samples.
    const lx = l + (hl - v(l)) / (v(l + 1) - v(l) || 1);
    const rx = r - (hr - v(r)) / (v(r - 1) - v(r) || 1);
    out.push({ i, ch, sign, amp, height: Math.max(a1, a2), dur: ((rx - lx) / fs) * 2000, score });
  }
  return out;
}

/** Detect spikes and sharp waves in a recording. `minScore` defaults to the most sensitive setting. */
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
  /** Deflection of a channel at sample i, from the level 40–60 ms before. */
  const deflection = (k: number, i: number) => {
    const x = filtered[k];
    if (!x) return 0;
    const b0 = Math.max(0, i - Math.round(0.06 * fs)), b1 = Math.max(1, i - Math.round(0.04 * fs));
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
    if (byCh.size < 2) continue;
    const list = [...byCh.values()].sort((a, b) => b.amp - a.amp);
    const top = list[0];
    const det: SpikeDetection = {
      t: top.i / fs,
      amplitude: Math.round(top.height),
      duration: Math.round(top.dur),
      score: Math.round(Math.max(...list.map((c) => c.score)) * 10) / 10,
      channels: list.map((c) => chans[c.ch].label),
      kind: top.dur < 70 ? 'spike' : 'sharp',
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
  const where = d.reversal ? `phase reversal at ${d.reversal.electrode} (${d.reversal.polarity})` : d.channels.slice(0, 2).join(', ');
  return `${where} · ${d.amplitude} µV · ${d.duration} ms`;
}
