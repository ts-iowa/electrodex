/**
 * The 10-20 electrode set used by the engine.
 *
 * Positions are on a unit sphere: x = toward the right ear, y = toward the nose, z = up.
 * `polar` is degrees from the vertex (Cz = 0, the 10-20 rim = 90, ears below the rim) and
 * `azimuth` is degrees from the nose toward the right (left side is negative). The layout
 * follows the common spherical approximation used by EEG software (e.g. BESA-style coordinates).
 *
 * Names follow ACNS Guideline 2 (2016): T7/T8/P7/P8. `classic` holds the older T3/T4/T5/T6.
 */

export type Region = 'frontal' | 'central' | 'temporal' | 'parietal' | 'occipital' | 'ear';
export type Side = 'left' | 'right' | 'midline';

export interface Electrode {
  name: string;
  classic: string;
  polar: number;
  azimuth: number;
  region: Region;
  side: Side;
  /** Unit vector on the sphere. */
  pos: [number, number, number];
}

type Def = [name: string, classic: string, polar: number, azimuth: number, region: Region];

const DEFS: Def[] = [
  ['Fp1', 'Fp1', 90, -18, 'frontal'],
  ['Fp2', 'Fp2', 90, 18, 'frontal'],
  ['F7', 'F7', 90, -54, 'frontal'],
  ['F3', 'F3', 60, -39, 'frontal'],
  ['Fz', 'Fz', 45, 0, 'frontal'],
  ['F4', 'F4', 60, 39, 'frontal'],
  ['F8', 'F8', 90, 54, 'frontal'],
  ['T7', 'T3', 90, -90, 'temporal'],
  ['C3', 'C3', 45, -90, 'central'],
  ['Cz', 'Cz', 0, 0, 'central'],
  ['C4', 'C4', 45, 90, 'central'],
  ['T8', 'T4', 90, 90, 'temporal'],
  ['P7', 'T5', 90, -126, 'temporal'],
  ['P3', 'P3', 60, -141, 'parietal'],
  ['Pz', 'Pz', 45, 180, 'parietal'],
  ['P4', 'P4', 60, 141, 'parietal'],
  ['P8', 'T6', 90, 126, 'temporal'],
  ['O1', 'O1', 90, -162, 'occipital'],
  ['O2', 'O2', 90, 162, 'occipital'],
  ['A1', 'A1', 118, -96, 'ear'],
  ['A2', 'A2', 118, 96, 'ear'],
];

export function sphericalToVector(polar: number, azimuth: number): [number, number, number] {
  const t = (polar * Math.PI) / 180;
  const p = (azimuth * Math.PI) / 180;
  return [Math.sin(t) * Math.sin(p), Math.sin(t) * Math.cos(p), Math.cos(t)];
}

function sideOf(name: string): Side {
  const last = name[name.length - 1];
  if (last === 'z') return 'midline';
  return Number(last) % 2 === 1 ? 'left' : 'right';
}

export const ELECTRODES: Electrode[] = DEFS.map(([name, classic, polar, azimuth, region]) => ({
  name,
  classic,
  polar,
  azimuth,
  region,
  side: sideOf(name),
  pos: sphericalToVector(polar, azimuth),
}));

/** The 19 scalp electrodes of the 10-20 system (no ear electrodes). */
export const SCALP = ELECTRODES.filter((e) => e.region !== 'ear').map((e) => e.name);

/** All electrodes the engine records: 19 scalp + A1/A2. */
export const RECORDED = ELECTRODES.map((e) => e.name);

/**
 * Auxiliary (non-EEG) channels the engine can record alongside the scalp. EKG is always
 * recorded; the photic stimulator channel only in recordings with photic stimulation.
 */
export const AUX = ['EKG', 'Photic'] as const;

const byName = new Map(ELECTRODES.map((e) => [e.name, e]));
const byClassic = new Map(ELECTRODES.map((e) => [e.classic, e]));

export function electrode(name: string): Electrode {
  const e = byName.get(name) ?? byClassic.get(name);
  if (!e) throw new Error(`Unknown electrode "${name}"`);
  return e;
}

export function isElectrode(name: string): boolean {
  return byName.has(name) || byClassic.has(name);
}

/** Angle in radians between two points on the unit sphere. */
export function angleBetween(a: [number, number, number], b: [number, number, number]): number {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.acos(Math.max(-1, Math.min(1, d)));
}

/**
 * Nearest scalp neighbours, used by the Laplacian (Hjorth) montage.
 * Chosen by hand from the 10-20 grid rather than by distance so edge electrodes behave as
 * clinical software expects.
 */
export const NEIGHBOURS: Record<string, string[]> = {
  Fp1: ['Fp2', 'F7', 'F3'],
  Fp2: ['Fp1', 'F4', 'F8'],
  F7: ['Fp1', 'F3', 'T7'],
  F3: ['Fp1', 'F7', 'Fz', 'C3'],
  Fz: ['F3', 'F4', 'Cz'],
  F4: ['Fp2', 'Fz', 'F8', 'C4'],
  F8: ['Fp2', 'F4', 'T8'],
  T7: ['F7', 'C3', 'P7'],
  C3: ['F3', 'T7', 'Cz', 'P3'],
  Cz: ['Fz', 'C3', 'C4', 'Pz'],
  C4: ['F4', 'Cz', 'T8', 'P4'],
  T8: ['F8', 'C4', 'P8'],
  P7: ['T7', 'P3', 'O1'],
  P3: ['C3', 'P7', 'Pz', 'O1'],
  Pz: ['Cz', 'P3', 'P4'],
  P4: ['C4', 'Pz', 'P8', 'O2'],
  P8: ['T8', 'P4', 'O2'],
  O1: ['P7', 'P3', 'O2'],
  O2: ['P4', 'P8', 'O1'],
};

/**
 * 2-D head-map projection (azimuthal equidistant from the vertex).
 * Returns coordinates where the 10-20 rim (polar 90°) sits on radius `rimRadius`.
 * Nose points up (negative y on screen).
 */
export function projectToHeadMap(
  polar: number,
  azimuth: number,
  rimRadius = 1,
): { x: number; y: number } {
  const r = (polar / 90) * rimRadius;
  const a = (azimuth * Math.PI) / 180;
  return { x: r * Math.sin(a), y: -r * Math.cos(a) };
}
