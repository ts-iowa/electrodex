/**
 * Build-time trace art: runs the real signal engine during `astro build` and turns a stretch
 * of one channel into an SVG path. The home page hero, the live trace dividers and the Dex
 * card portraits use it, so they show genuine engine output with no JavaScript in the browser.
 */
import { applyFilters, type FilterSettings } from '../engine/filters';
import { applyMontage, getMontage, montageChannels } from '../engine/montage';
import { synthesize } from '../engine/synth';
import type { Recording, Scenario } from '../engine/types';
import { NORMAL_BACKGROUND, NORMAL_SLEEP } from '../engine/generators';
import { getScenario } from '../engine/scenarios';

const cache = new Map<string, Recording>();

function recording(scenario: Scenario | string, seed: number): Recording {
  const key = `${typeof scenario === 'string' ? scenario : scenario.id}:${seed}`;
  let r = cache.get(key);
  if (!r) {
    r = synthesize(scenario, seed);
    cache.set(key, r);
  }
  return r;
}

export interface TraceOptions {
  scenario: Scenario | string;
  seed: number;
  montage?: string;
  channel: string;
  /** Seconds from the start of the recording. */
  start: number;
  seconds: number;
  width: number;
  height: number;
  /** µV per SVG unit (vertical). */
  uvPerUnit: number;
  filters?: FilterSettings;
  /** Fade both ends to the baseline (for seamless loops). */
  taper?: number;
  /** Samples to skip between points (1 = all samples). */
  decimate?: number;
}

export function channelPath(o: TraceOptions): string {
  const rec = recording(o.scenario, o.seed);
  const m = getMontage(o.montage ?? 'longitudinal-bipolar');
  const idx = montageChannels(m).findIndex((c) => c.label === o.channel);
  if (idx < 0) throw new Error(`Channel ${o.channel} not in ${m.id}`);
  const raw = applyMontage(rec, m)[idx]!;
  const x = applyFilters(raw, o.filters ?? { lff: 1, hff: 35, notch: 60 }, rec.fs);
  const i0 = Math.round(o.start * rec.fs);
  const count = Math.round(o.seconds * rec.fs);
  const step = o.decimate ?? 1;
  const mid = o.height / 2;
  const pts: string[] = [];
  for (let k = 0; k <= count; k += step) {
    let v = x[i0 + k] ?? 0;
    if (o.taper) {
      const edge = o.taper * count;
      const w = Math.min(1, k / edge, (count - k) / edge);
      v *= 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, w));
    }
    // EEG convention: negative is up. SVG y grows downward, so +µV → +y.
    const y = mid + v / o.uvPerUnit;
    const xx = (k / count) * o.width;
    pts.push(`${xx.toFixed(1)},${Math.max(0, Math.min(o.height, y)).toFixed(1)}`);
  }
  return `M${pts.join('L')}`;
}

/** A short scenario centred on one state, for Dex portraits and hero art. */
export function portraitScenario(state: 'awake-ec' | 'awake-eo' | 'drowsy' | 'n2' | 'n3'): Scenario {
  return {
    id: `portrait-${state}`,
    label: `Portrait (${state})`,
    description: 'Short build-time sample',
    duration: 90,
    segments: [{ start: 0, end: 90, state }],
    generators: [...NORMAL_BACKGROUND, ...NORMAL_SLEEP].map((id) => ({ id })),
  };
}

const TRANSIENTS = new Set(['vertex-wave', 'posts', 'sleep-spindle', 'k-complex']);
const BIG = new Set(['k-complex', 'delta-activity', 'slow-waves', 'hyperventilation-response']);

/**
 * Portrait from a full scenario: at `start` if given, else centred on the first ground-truth mark
 * of the entry that involves either of the channel's electrodes (trying a few seeds).
 */
function scenarioPortrait(
  entry: { number: number; id?: string; generator: string; channel: string; scenario: string; start?: number },
  width: number,
  height: number,
): string {
  const scenario = getScenario(entry.scenario);
  const seconds = 4;
  let seed = 500 + entry.number;
  let start = entry.start ?? 6;
  if (entry.start === undefined) {
    const els = entry.channel.split('-');
    for (let k = 0; k < 12; k++) {
      const rec = recording(scenario, seed + k);
      const hit = rec.annotations.find(
        (a) => a.pattern === (entry.id ?? entry.generator) && !/blocked/i.test(a.label) && (!a.electrodes || a.electrodes.some((e) => els.includes(e))) && a.start > 3,
      );
      if (hit) {
        seed += k;
        start = Math.max(0, (hit.start + hit.end) / 2 - seconds / 2);
        break;
      }
    }
  }
  return channelPath({ scenario, seed, channel: entry.channel, start, seconds, width, height, uvPerUnit: BIG.has(entry.generator) ? 4 : 1.8, filters: { lff: 1, hff: 35, notch: 60 } });
}

/** Build-time "portrait" for a Dex card: a few seconds of the entry's pattern on one channel. */
export function dexPortrait(
  entry: { number: number; id?: string; generator?: string; state?: 'awake-ec' | 'awake-eo' | 'drowsy' | 'n2' | 'n3'; channel?: string; scenario?: string; start?: number },
  width = 280,
  height = 72,
): string | null {
  if (!entry.generator || !entry.channel) return null;
  if (entry.scenario) return scenarioPortrait(entry as Required<Pick<typeof entry, 'generator' | 'channel' | 'scenario'>> & typeof entry, width, height);
  if (!entry.state) return null;
  const scenario = portraitScenario(entry.state);
  let seed = 500 + entry.number;
  const seconds = 4;
  let start = 6;
  if (TRANSIENTS.has(entry.generator)) {
    // Try a few seeds until the pattern appears clear of the edges (deterministic).
    for (let k = 0; k < 12; k++) {
      const rec = recording(scenario, seed + k);
      const hit = rec.annotations.find((a) => a.pattern === entry.generator && a.start > 3 && a.end < rec.n / rec.fs - 3);
      if (hit) {
        seed += k;
        start = Math.max(0, (hit.start + hit.end) / 2 - seconds / 2);
        break;
      }
    }
  }
  return channelPath({
    scenario,
    seed,
    channel: entry.channel,
    start,
    seconds,
    width,
    height,
    uvPerUnit: BIG.has(entry.generator) ? 4 : 1.8,
    filters: { lff: entry.generator === 'delta-activity' || entry.generator === 'slow-waves' || entry.generator === 'slow-eye-movements' ? 0.3 : 1, hff: 35, notch: 60 },
  });
}
