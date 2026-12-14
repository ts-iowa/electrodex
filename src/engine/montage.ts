import { NEIGHBOURS, SCALP, electrode } from './electrodes';
import type { Recording } from './types';

/** One displayed channel: a weighted sum of recorded channels (input 1 minus input 2). */
export interface MontageChannel {
  /** Display label, e.g. "Fp1-F7". */
  label: string;
  /** Linear combination: [recorded channel name, weight]. */
  terms: Array<[string, number]>;
  /** Electrodes at input 1 and input 2 (for highlighting on the head map). */
  input1: string[];
  input2: string[];
  /** Auxiliary channels (EKG, Photic) are drawn at their own scale. */
  aux?: boolean;
  /** On/off marker channel (the photic stimulator): unfiltered, drawn as pulses. */
  marker?: boolean;
}

export interface Montage {
  id: string;
  label: string;
  short: string;
  /** Channels in display order, in groups (chains) separated by a small gap. */
  groups: MontageChannel[][];
}

const bip = (a: string, b: string): MontageChannel => ({
  label: `${a}-${b}`,
  terms: [[a, 1], [b, -1]],
  input1: [a],
  input2: [b],
});

const chain = (...names: string[]): MontageChannel[] => {
  const out: MontageChannel[] = [];
  for (let i = 0; i < names.length - 1; i++) out.push(bip(names[i], names[i + 1]));
  return out;
};

const ekgChannel: MontageChannel = { label: 'EKG', terms: [['EKG', 1]], input1: [], input2: [], aux: true };
/** The photic stimulator: shown only in recordings that have it (see `derive` in pipeline.ts). */
const photicChannel: MontageChannel = { label: 'Photic', terms: [['Photic', 1]], input1: [], input2: [], aux: true, marker: true };
const AUX_GROUP = [ekgChannel, photicChannel];

const LEFT = ['Fp1', 'F7', 'F3', 'T7', 'C3', 'P7', 'P3', 'O1'];
const RIGHT = ['Fp2', 'F8', 'F4', 'T8', 'C4', 'P8', 'P4', 'O2'];
const MID = ['Fz', 'Cz', 'Pz'];

function referential(ref: (name: string) => Array<[string, number]>, refLabel: (name: string) => string, names: string[][]): MontageChannel[][] {
  return names.map((group) =>
    group.map((name) => {
      const r = ref(name);
      return {
        label: `${name}-${refLabel(name)}`,
        terms: [[name, 1], ...r.map(([e, w]) => [e, -w] as [string, number])],
        input1: [name],
        input2: r.map(([e]) => e),
      };
    }),
  );
}

const avgTerms: Array<[string, number]> = SCALP.map((e) => [e, 1 / SCALP.length]);

export const MONTAGES: Montage[] = [
  {
    id: 'longitudinal-bipolar',
    label: 'Longitudinal bipolar (double banana)',
    short: 'LB',
    groups: [
      chain('Fp1', 'F7', 'T7', 'P7', 'O1'),
      chain('Fp1', 'F3', 'C3', 'P3', 'O1'),
      chain('Fz', 'Cz', 'Pz'),
      chain('Fp2', 'F4', 'C4', 'P4', 'O2'),
      chain('Fp2', 'F8', 'T8', 'P8', 'O2'),
      AUX_GROUP,
    ],
  },
  {
    id: 'transverse-bipolar',
    label: 'Transverse bipolar',
    short: 'TB',
    groups: [
      chain('F7', 'Fp1', 'Fp2', 'F8'),
      chain('F7', 'F3', 'Fz', 'F4', 'F8'),
      chain('A1', 'T7', 'C3', 'Cz', 'C4', 'T8', 'A2'),
      chain('P7', 'P3', 'Pz', 'P4', 'P8'),
      chain('P7', 'O1', 'O2', 'P8'),
      AUX_GROUP,
    ],
  },
  {
    id: 'referential-ear',
    label: 'Referential: ipsilateral ear',
    short: 'Ear',
    groups: [
      ...referential(
        (e) => {
          const side = electrode(e).side;
          if (side === 'left') return [['A1', 1]];
          if (side === 'right') return [['A2', 1]];
          return [['A1', 0.5], ['A2', 0.5]];
        },
        (e) => {
          const side = electrode(e).side;
          return side === 'left' ? 'A1' : side === 'right' ? 'A2' : 'A1A2';
        },
        [LEFT, RIGHT, MID],
      ),
      AUX_GROUP,
    ],
  },
  {
    id: 'referential-cz',
    label: 'Referential: Cz',
    short: 'Cz',
    groups: [
      ...referential(() => [['Cz', 1]], () => 'Cz', [LEFT, RIGHT, ['Fz', 'Pz']]),
      AUX_GROUP,
    ],
  },
  {
    id: 'average',
    label: 'Average reference',
    short: 'Avg',
    groups: [
      ...referential(() => avgTerms, () => 'Avg', [LEFT, RIGHT, MID]),
      AUX_GROUP,
    ],
  },
  {
    id: 'laplacian',
    label: 'Laplacian (Hjorth, nearest neighbours)',
    short: 'Lap',
    groups: [
      ...referential(
        (e) => NEIGHBOURS[e].map((x) => [x, 1 / NEIGHBOURS[e].length] as [string, number]),
        () => 'Lap',
        [LEFT, RIGHT, MID],
      ),
      AUX_GROUP,
    ],
  },
];

export function getMontage(id: string): Montage {
  const m = MONTAGES.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown montage "${id}"`);
  return m;
}

export function montageChannels(m: Montage): MontageChannel[] {
  return m.groups.flat();
}

/**
 * Derive the montage channels from a recording. Returns one Float32Array per channel, in
 * display order. Channels whose inputs are missing from the recording are returned as null.
 */
export function applyMontage(rec: Recording, m: Montage): Array<Float32Array | null> {
  const index = new Map(rec.channels.map((c, i) => [c, i]));
  return montageChannels(m).map((ch) => {
    if (!ch.terms.every(([e]) => index.has(e))) return null;
    const out = new Float32Array(rec.n);
    for (const [e, w] of ch.terms) {
      const src = rec.data[index.get(e)!];
      for (let i = 0; i < rec.n; i++) out[i] += w * src[i];
    }
    return out;
  });
}

/** Common average reference of the 19 scalp electrodes (for the head-map voltage field). */
export function averageReference(rec: Recording): Float32Array[] {
  const index = new Map(rec.channels.map((c, i) => [c, i]));
  const present = SCALP.filter((e) => index.has(e));
  const mean = new Float32Array(rec.n);
  for (const e of present) {
    const src = rec.data[index.get(e)!];
    for (let i = 0; i < rec.n; i++) mean[i] += src[i] / present.length;
  }
  return SCALP.map((e) => {
    const out = new Float32Array(rec.n);
    if (!index.has(e)) return out;
    const src = rec.data[index.get(e)!];
    for (let i = 0; i < rec.n; i++) out[i] = src[i] - mean[i];
    return out;
  });
}
