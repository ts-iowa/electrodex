import { NORMAL_BACKGROUND, NORMAL_SLEEP } from './generators';
import { photicSchedule } from './generators/activation';
import type { GeneratorUse, Scenario } from './types';
import type { Segment, State } from './timeline';

/**
 * Review-case recordings: one full routine EEG per Dex tutorial, read at the end of the tutorial
 * in the Reading Station and reported on (src/content/cases/*.yaml holds the case text and the
 * answer key; tests/unit/review-cases.test.ts checks the key against these recordings).
 *
 * They follow the order of a routine study: wakefulness with eye opening and closure, then
 * hyperventilation (3 min, with recovery), then photic stimulation, then whatever sleep the
 * patient reaches. Cases differ in what they contain (PDR frequency, HV response, photic, mu,
 * lambda, depth of sleep) so the report is not the same every time. They are not listed in the
 * station's Recording menu: they open only from a tutorial (station/?case=<tutorial id>).
 */

/** Standard photic rates (Hz), as in the photic-stimulation scenario. */
export const CASE_PHOTIC_RATES = [1, 3, 5, 7, 9, 11, 13, 15, 18, 21, 25, 30];

interface RoutinePlan {
  id: string;
  label: string;
  description: string;
  startClock: string;
  /** Posterior dominant rhythm frequency (Hz): the seed moves it by at most ±0.2 Hz. */
  pdr: number;
  /** Opening wakefulness, as [state, seconds] pairs (eyes closed and open). */
  awake: Array<[State, number]>;
  /** Hyperventilation (3 min) after the opening wakefulness; `amplitude` sets the slowing (µV). */
  hv?: { amplitude?: number };
  /** Photic stimulation (12 trains) after HV. */
  photic?: boolean;
  /** Sleep reached after the activation procedures, as [state, seconds] pairs. */
  sleep?: Array<[State, number]>;
  /** Extra generators (mu, lambda), with times in seconds from the start of the recording. */
  extra?: GeneratorUse[];
}

const HV_LEAD = 15;
const HV_LENGTH = 180;
const HV_RECOVERY = 75;
const PHOTIC_LEAD = 6;
const PHOTIC_TAIL = 8;

function routine(plan: RoutinePlan): Scenario {
  const segments: Segment[] = [];
  let t = 0;
  const push = (state: State, dur: number) => {
    const last = segments[segments.length - 1];
    if (last && last.state === state) last.end += dur;
    else segments.push({ start: t, end: t + dur, state });
    t += dur;
  };
  for (const [state, dur] of plan.awake) push(state, dur);
  const generators: GeneratorUse[] = [
    ...NORMAL_BACKGROUND.map((id) =>
      id === 'posterior-dominant-rhythm' ? { id, params: { frequency: plan.pdr, frequencySpread: 0.2 } } : { id },
    ),
  ];
  if (plan.hv) {
    const start = t + HV_LEAD;
    push('awake-ec', HV_LEAD + HV_LENGTH + HV_RECOVERY);
    generators.push({ id: 'hyperventilation-response', params: { start, duration: HV_LENGTH, ...(plan.hv.amplitude !== undefined ? { amplitude: plan.hv.amplitude } : {}) } });
  }
  if (plan.photic) {
    const start = t + PHOTIC_LEAD;
    const trains = photicSchedule(start, CASE_PHOTIC_RATES);
    const end = trains[trains.length - 1].start + trains[trains.length - 1].duration;
    push('awake-ec', end - t + PHOTIC_TAIL);
    generators.push({ id: 'photic-driving', params: { trains, resonance: plan.pdr, resonanceSpread: 0.3 } });
  }
  for (const [state, dur] of plan.sleep ?? []) push(state, dur);
  const reachesSleep = segments.some((s) => s.state === 'drowsy' || s.state === 'n2' || s.state === 'n3');
  if (reachesSleep) generators.push(...NORMAL_SLEEP.map((id) => ({ id })));
  generators.push(...(plan.extra ?? []));
  return {
    id: plan.id,
    label: plan.label,
    description: plan.description,
    duration: t,
    startClock: plan.startClock,
    segments,
    generators,
  };
}

/** Eyes closed and open in turn, the usual opening of a routine study (126 s). */
const OPENING: Array<[State, number]> = [
  ['awake-ec', 30],
  ['awake-eo', 10],
  ['awake-ec', 28],
  ['awake-eo', 8],
  ['awake-ec', 30],
  ['awake-eo', 10],
  ['awake-ec', 10],
];

export const CASE_SCENARIOS: Scenario[] = [
  routine({
    id: 'case-posterior-dominant-rhythm',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG: wakefulness, hyperventilation, photic stimulation, brief drowsiness.',
    startClock: '09:14:05',
    pdr: 10,
    awake: OPENING,
    hv: {},
    photic: true,
    sleep: [['drowsy', 50]],
  }),
  routine({
    id: 'case-beta-activity',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG: wakefulness, hyperventilation, photic stimulation, drowsiness and light sleep.',
    startClock: '13:02:40',
    pdr: 9,
    awake: OPENING,
    hv: {},
    photic: true,
    sleep: [['drowsy', 45], ['n2', 60]],
  }),
  routine({
    id: 'case-mu-rhythm',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG with hand movements while the eyes are open; hyperventilation; no sleep.',
    startClock: '10:41:15',
    pdr: 10,
    awake: [
      ['awake-ec', 25],
      ['awake-eo', 40],
      ['awake-ec', 25],
      ['awake-eo', 36],
      ['awake-ec', 14],
    ],
    hv: {},
    extra: [
      {
        id: 'mu-rhythm',
        params: {
          movements: [
            { start: 38, end: 44, hand: 'right' },
            { start: 102, end: 108, hand: 'left' },
          ],
        },
      },
    ],
  }),
  routine({
    id: 'case-lambda-waves',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG with a picture to scan while the eyes are open; photic stimulation; brief drowsiness.',
    startClock: '15:20:30',
    pdr: 11,
    awake: [
      ['awake-ec', 25],
      ['awake-eo', 35],
      ['awake-ec', 25],
      ['awake-eo', 30],
      ['awake-ec', 15],
    ],
    photic: true,
    sleep: [['drowsy', 45]],
    extra: [{ id: 'lambda-waves', params: { scanning: [[26, 58], [86, 114]] } }],
  }),
  routine({
    id: 'case-photic-driving',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG: wakefulness and photic stimulation (hyperventilation was not done).',
    startClock: '11:08:50',
    pdr: 9,
    awake: OPENING,
    photic: true,
  }),
  routine({
    id: 'case-hyperventilation-response',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG: wakefulness, hyperventilation with a prominent response, photic stimulation.',
    startClock: '08:47:20',
    pdr: 10,
    awake: OPENING,
    hv: { amplitude: 70 },
    photic: true,
  }),
  routine({
    id: 'case-drowsiness',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG: wakefulness, hyperventilation, then a long stretch of drowsiness and brief light sleep.',
    startClock: '14:33:00',
    pdr: 9,
    awake: OPENING,
    hv: { amplitude: 12 },
    sleep: [['drowsy', 110], ['n2', 40]],
  }),
  routine({
    id: 'case-vertex-wave',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG: wakefulness, photic stimulation, drowsiness and N2 sleep.',
    startClock: '12:10:25',
    pdr: 10,
    awake: OPENING,
    photic: true,
    sleep: [['drowsy', 50], ['n2', 100]],
  }),
  routine({
    id: 'case-posts',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG: wakefulness, hyperventilation with little response, drowsiness and N2 sleep.',
    startClock: '16:05:45',
    pdr: 11,
    awake: OPENING,
    hv: { amplitude: 10 },
    sleep: [['drowsy', 45], ['n2', 110]],
  }),
  routine({
    id: 'case-sleep-spindle',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG: wakefulness, drowsiness and N2 sleep (activation procedures not done).',
    startClock: '13:51:10',
    pdr: 10,
    awake: OPENING,
    sleep: [['drowsy', 50], ['n2', 120]],
  }),
  routine({
    id: 'case-k-complex',
    label: 'Review case: routine EEG',
    description: 'A routine adult EEG: wakefulness, hyperventilation, drowsiness and N2 sleep.',
    startClock: '10:26:35',
    pdr: 9,
    awake: OPENING,
    hv: {},
    sleep: [['drowsy', 45], ['n2', 120]],
  }),
  routine({
    id: 'case-slow-wave-sleep',
    label: 'Review case: sleep-deprived EEG',
    description: 'A sleep-deprived adult EEG: wakefulness, photic stimulation, then drowsiness, N2 and N3 sleep.',
    startClock: '07:58:15',
    pdr: 10,
    awake: OPENING,
    photic: true,
    sleep: [['drowsy', 45], ['n2', 90], ['n3', 75]],
  }),
];
