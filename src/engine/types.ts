import type { Field } from './fields';
import type { Rng } from './rng';
import type { Segment, Timeline } from './timeline';

/** A labelled stretch of the tracing (ground truth), used by the "reveal" overlay. */
export interface Annotation {
  /** Seconds from the start of the recording. */
  start: number;
  end: number;
  /** Dex pattern id (e.g. "vertex-wave"), matching src/content/dex.yaml. */
  pattern: string;
  /** Short label drawn on the tracing, e.g. "Vertex wave". */
  label: string;
  /** Electrodes where the finding is maximal. */
  electrodes?: string[];
  /**
   * A finding that lasts, such as a run of rhythmic delta: Reveal shows it whatever its length.
   * Other annotations of 10 s or more (an HV response, a photic train) are left to the notes.
   */
  sustained?: boolean;
}

/**
 * A technologist's note on the recording ("Eyes open", "HV start", "Photic 9 Hz"): procedural
 * events a real recording carries and the reader always sees. Not ground truth about the EEG.
 */
export interface TechNote {
  /** Seconds from the start of the recording. */
  t: number;
  text: string;
}

/**
 * A multichannel recording. Scalp and ear channels are referential to an ideal common
 * reference, so every montage can be derived from them. Real clips (Phase 1) use the same
 * shape: their common reference cancels out of bipolar and average-reference montages.
 */
export interface Recording {
  /** Samples per second. */
  fs: number;
  /** Number of samples per channel. */
  n: number;
  /** Channel names: 10-20 electrodes (and A1/A2), then auxiliary channels such as EKG. */
  channels: string[];
  /** One array per channel, in µV. */
  data: Float32Array[];
  annotations: Annotation[];
  /** Technologist's notes, in time order. */
  notes: TechNote[];
  segments: Segment[];
  meta: RecordingMeta;
}

export interface RecordingMeta {
  source: 'synthetic' | 'clip';
  title: string;
  scenario?: string;
  seed?: number;
  engineVersion?: string;
  /** Wall-clock start time, "HH:MM:SS" (24 h). The date is the day the recording is viewed. */
  startClock?: string;
  license?: string;
  provenance?: string;
}

/** What a pattern generator gets to work with. */
export interface SynthContext {
  readonly fs: number;
  readonly n: number;
  readonly duration: number;
  readonly timeline: Timeline;
  /** This generator's own random stream (forked from the recording seed by generator id). */
  readonly rng: Rng;
  /** Add `signal` (µV) projected through `field` to the scalp, starting at sample `offset`. */
  add(field: Field, signal: Float32Array, offset?: number): void;
  /**
   * Add a signal to an auxiliary channel: "EKG" (µV), or "Photic" (the stimulator: 1 while a
   * flash fires, else 0). A recording carries "Photic" only if a generator writes to it.
   */
  addAux(channel: string, signal: Float32Array, offset?: number): void;
  annotate(a: Annotation): void;
  /** Add a technologist's note (a procedure the generator models: "HV start", "Photic 9 Hz"). */
  note(t: number, text: string): void;
}

/**
 * A pattern generator. Background rhythms, sleep transients and (from Phase 1) every normal
 * variant are generators: each draws its waveform, gives it a scalp field and adds it.
 * `id` matches the Dex pattern id where one exists, so atlas pages and questions can point
 * at a generator by name.
 */
export interface PatternGenerator<P extends object = Record<string, unknown>> {
  id: string;
  label: string;
  description: string;
  kind: 'background' | 'transient' | 'artifact' | 'variant';
  defaults: P;
  generate(ctx: SynthContext, params: P): void;
}

/** A generator to run in a scenario, with optional parameter overrides. */
export interface GeneratorUse {
  id: string;
  params?: Record<string, unknown>;
}

export interface Scenario {
  id: string;
  label: string;
  description: string;
  /** Total length in seconds. */
  duration: number;
  /** Wall-clock time the recording starts, "HH:MM:SS" (24 h). Shown on the tracing. */
  startClock?: string;
  segments: Segment[];
  generators: GeneratorUse[];
}
