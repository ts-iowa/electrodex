import type { PatternGenerator } from '../types';
import {
  backgroundNoise,
  betaActivity,
  deltaActivity,
  posteriorDominantRhythm,
  thetaActivity,
} from './background';
import { ekg, eyeBlinks, slowEyeMovements } from './physiologic';
import { hyperventilationResponse, photicDriving } from './activation';
import { lambdaWaves, muRhythm } from './awake';
import { kComplex, posts, sleepSpindle, slowWaves, vertexWave } from './sleep';
import { temporalSpikes } from './epileptiform';
import { rhythmicDelta } from './rhythmic';

/**
 * Every generator the engine knows, by id. Phase 1 normal-variant generators (wicket spikes,
 * 14 & 6 Hz positive spikes, RMTD, ...) are added here with the same interface; scenarios and
 * question files then refer to them by id.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GENERATORS: Record<string, PatternGenerator<any>> = Object.fromEntries(
  [
    backgroundNoise,
    posteriorDominantRhythm,
    betaActivity,
    thetaActivity,
    deltaActivity,
    vertexWave,
    sleepSpindle,
    kComplex,
    posts,
    slowWaves,
    eyeBlinks,
    slowEyeMovements,
    ekg,
    muRhythm,
    lambdaWaves,
    photicDriving,
    hyperventilationResponse,
    temporalSpikes,
    rhythmicDelta,
  ].map((g) => [g.id, g]),
);

export function getGenerator(id: string): PatternGenerator {
  const g = GENERATORS[id];
  if (!g) throw new Error(`Unknown generator "${id}". Known: ${Object.keys(GENERATORS).join(', ')}`);
  return g;
}

/** The generators every normal adult recording uses, in order. */
export const NORMAL_BACKGROUND = [
  'background-noise',
  'posterior-dominant-rhythm',
  'beta-activity',
  'theta-activity',
  'delta-activity',
  'eye-blink',
  'slow-eye-movements',
  'ekg',
];

export const NORMAL_SLEEP = ['vertex-wave', 'sleep-spindle', 'k-complex', 'posts', 'slow-waves'];
