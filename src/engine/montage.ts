import { NEIGHBOURS, RECORDED, SCALP, electrode } from './electrodes';
import type { Recording } from './types';

/**
 * Colours a channel's line can be drawn in. Each has a token in tokens.css for both tracing
 * displays (--tc-{id}); a channel with no colour is drawn in the display's own trace colour.
 * "Black" is drawn white on the green-on-black display, where black would not show.
 */
export const TRACE_COLORS = [
  { id: 'black', name: 'Black' },
  { id: 'blue', name: 'Blue' },
  { id: 'red', name: 'Red' },
  { id: 'green', name: 'Green' },
  { id: 'purple', name: 'Purple' },
  { id: 'orange', name: 'Orange' },
  { id: 'grey', name: 'Grey' },
] as const;

export type TraceColor = (typeof TRACE_COLORS)[number]['id'];

export const isTraceColor = (v: unknown): v is TraceColor => TRACE_COLORS.some((c) => c.id === v);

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
  /** Line colour; none means the display's trace colour. */
  color?: TraceColor;
}

export interface Montage {
  id: string;
  label: string;
  short: string;
  /** Channels in display order, in groups (chains) separated by a small gap. */
  groups: MontageChannel[][];
  /** Made by the user (stored in their browser), not built in. */
  custom?: boolean;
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

/** Draw every channel of a chain in one colour. */
const colored = (color: TraceColor, chs: MontageChannel[]): MontageChannel[] => chs.map((c) => ({ ...c, color }));

/** Interleave a left and a right chain, left in blue and right in red, so each pair sits one above the other. */
const leftOverRight = (left: MontageChannel[], right: MontageChannel[]): MontageChannel[] =>
  left.flatMap((l, i) => [{ ...l, color: 'blue' as const }, { ...right[i], color: 'red' as const }]);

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
    id: 'longitudinal-paired',
    label: 'Longitudinal bipolar, left over right (left blue, right red)',
    short: 'L/R',
    groups: [
      leftOverRight(chain('Fp1', 'F3', 'C3', 'P3', 'O1'), chain('Fp2', 'F4', 'C4', 'P4', 'O2')),
      colored('black', chain('Fz', 'Cz', 'Pz')),
      leftOverRight(chain('Fp1', 'F7', 'T7', 'P7', 'O1'), chain('Fp2', 'F8', 'T8', 'P8', 'O2')),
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

/* ------------------------------------------------------------------ custom montages */

/** Computed references a custom channel's input 2 can be, besides a single electrode. */
export const REFERENCES = [
  { id: 'avg', name: 'Average (Avg)', short: 'Avg' },
  { id: 'ears', name: 'Linked ears (A1A2)', short: 'A1A2' },
  { id: 'lap', name: 'Laplacian (Lap)', short: 'Lap' },
] as const;

export type ReferenceId = (typeof REFERENCES)[number]['id'];

/** One channel of a custom montage: input 1 (an electrode) minus input 2 (an electrode or a computed reference). */
export interface CustomChannel {
  a: string;
  b: string;
  color?: TraceColor;
}

/** A montage the user made, as stored and exported. `groups` are chains, drawn with a gap between them. */
export interface CustomMontage {
  id: string;
  label: string;
  short: string;
  /** Show EKG (and Photic, when recorded) below the EEG. */
  aux: boolean;
  groups: CustomChannel[][];
}

/** The electrodes a channel can use: the 19 scalp electrodes and the ears. */
export const INPUTS = RECORDED;

const isRef = (b: string): b is ReferenceId => REFERENCES.some((r) => r.id === b);

/** Can this pair be derived? (Input 1 must differ from input 2, and the Laplacian needs a scalp electrode.) */
export function validChannel(a: string, b: string): boolean {
  if (!INPUTS.includes(a)) return false;
  if (b === 'lap') return SCALP.includes(a);
  return isRef(b) || (INPUTS.includes(b) && b !== a);
}

export function customChannel(c: CustomChannel): MontageChannel {
  let ref: Array<[string, number]>;
  let refLabel: string;
  if (c.b === 'avg') (ref = avgTerms), (refLabel = 'Avg');
  else if (c.b === 'ears') (ref = [['A1', 0.5], ['A2', 0.5]]), (refLabel = 'A1A2');
  else if (c.b === 'lap') (ref = NEIGHBOURS[c.a].map((x) => [x, 1 / NEIGHBOURS[c.a].length] as [string, number])), (refLabel = 'Lap');
  else (ref = [[c.b, 1]]), (refLabel = c.b);
  // Input 1 can appear in its own reference (the average); merge it into one term.
  const w = new Map<string, number>([[c.a, 1]]);
  for (const [e, x] of ref) w.set(e, (w.get(e) ?? 0) - x);
  return {
    label: `${c.a}-${refLabel}`,
    terms: [...w],
    input1: [c.a],
    input2: ref.map(([e]) => e),
    ...(c.color ? { color: c.color } : {}),
  };
}

/** The montage a custom definition describes. */
export function buildMontage(c: CustomMontage): Montage {
  const groups = c.groups.filter((g) => g.length > 0).map((g) => g.map(customChannel));
  return { id: c.id, label: c.label, short: c.short, custom: true, groups: c.aux ? [...groups, AUX_GROUP] : groups };
}

/** A custom definition of any montage, to start a new one from it. */
export function toCustom(m: Montage, id: string, label: string, short = shortName(label)): CustomMontage {
  const groups: CustomChannel[][] = [];
  let aux = false;
  for (const g of m.groups) {
    const out: CustomChannel[] = [];
    for (const ch of g) {
      if (ch.aux) {
        aux = true;
        continue;
      }
      const a = ch.input1[0];
      const suffix = ch.label.slice(ch.label.indexOf('-') + 1);
      const b = suffix === 'Avg' ? 'avg' : suffix === 'Lap' ? 'lap' : suffix === 'A1A2' ? 'ears' : ch.input2[0];
      out.push({ a, b, ...(ch.color ? { color: ch.color } : {}) });
    }
    if (out.length) groups.push(out);
  }
  return { id, label, short: short.slice(0, 5), aux, groups };
}

/** A toolbar name for a montage: up to 5 characters. */
export function shortName(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'C';
  if (words.length === 1) return words[0].slice(0, 5);
  return words.map((w) => w[0]).join('').slice(0, 5).toUpperCase();
}

/**
 * Check a custom montage read from storage or a file. Returns null if it is unusable; drops
 * channels that cannot be derived and colours it does not know.
 */
export function sanitizeCustom(x: unknown): CustomMontage | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (typeof o.id !== 'string' || !/^custom-[\w-]{1,40}$/.test(o.id)) return null;
  if (!Array.isArray(o.groups)) return null;
  const groups = o.groups
    .filter(Array.isArray)
    .map((g: unknown[]) =>
      g
        .filter((c): c is CustomChannel => !!c && typeof c === 'object' && typeof (c as any).a === 'string' && typeof (c as any).b === 'string' && validChannel((c as any).a, (c as any).b))
        .map((c) => ({ a: c.a, b: c.b, ...(isTraceColor(c.color) ? { color: c.color } : {}) })),
    )
    .filter((g) => g.length > 0)
    .slice(0, 16);
  if (!groups.length) return null;
  const label = (typeof o.label === 'string' && o.label.trim().slice(0, 80)) || 'Custom montage';
  const short = (typeof o.short === 'string' && o.short.trim().slice(0, 5)) || shortName(label);
  return { id: o.id, label, short, aux: o.aux !== false, groups };
}

/** Colour every channel by the side of its input 1: left blue, right red, midline black. */
export function colourBySide(c: CustomMontage): CustomMontage {
  const color = (a: string): TraceColor => {
    const side = electrode(a).side;
    return side === 'left' ? 'blue' : side === 'right' ? 'red' : 'black';
  };
  return { ...c, groups: c.groups.map((g) => g.map((ch) => ({ ...ch, color: color(ch.a) }))) };
}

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
