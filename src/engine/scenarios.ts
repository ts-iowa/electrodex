import { CASE_SCENARIOS } from './case-scenarios';
import { NORMAL_BACKGROUND, NORMAL_SLEEP } from './generators';
import { photicSchedule } from './generators/activation';
import type { Scenario } from './types';
import type { Segment, State } from './timeline';

/** Build contiguous segments from [state, seconds] pairs. */
function seq(...parts: Array<[State, number]>): Segment[] {
  let t = 0;
  return parts.map(([state, dur]) => {
    const s = { start: t, end: t + dur, state };
    t += dur;
    return s;
  });
}

const all = (ids: string[]) => ids.map((id) => ({ id }));

export const SCENARIOS: Scenario[] = [
  {
    id: 'routine-adult',
    label: 'Routine adult EEG',
    description:
      'Awake with eyes closed and two eye-opening epochs, then drowsiness and N2 sleep. A normal study.',
    duration: 240,
    startClock: '10:12:40',
    segments: seq(
      ['awake-ec', 22],
      ['awake-eo', 8],
      ['awake-ec', 24],
      ['awake-eo', 6],
      ['awake-ec', 30],
      ['drowsy', 50],
      ['n2', 100],
    ),
    generators: all([...NORMAL_BACKGROUND, ...NORMAL_SLEEP]),
  },
  {
    id: 'awake-reactivity',
    label: 'Awake: eyes open and closed',
    description: 'Relaxed wakefulness with repeated eye opening, to study the PDR and its reactivity.',
    duration: 120,
    startClock: '14:05:10',
    segments: seq(
      ['awake-ec', 15],
      ['awake-eo', 6],
      ['awake-ec', 18],
      ['awake-eo', 8],
      ['awake-ec', 20],
      ['awake-eo', 5],
      ['awake-ec', 25],
      ['awake-eo', 8],
      ['awake-ec', 15],
    ),
    generators: all(NORMAL_BACKGROUND),
  },
  {
    id: 'sleep-n2-n3',
    label: 'Drowsiness to deep sleep',
    description: 'Drowsiness, N2 with spindles and K-complexes, then N3 slow-wave sleep.',
    duration: 180,
    startClock: '23:46:30',
    segments: seq(['awake-ec', 10], ['drowsy', 40], ['n2', 90], ['n3', 40]),
    generators: all([...NORMAL_BACKGROUND, ...NORMAL_SLEEP]),
  },
  {
    id: 'mu-rhythm',
    label: 'Awake: hand movement (mu rhythm)',
    description:
      'Relaxed wakefulness, mostly with eyes open, in someone with a mu rhythm. The technologist asks for right- and left-hand movements.',
    duration: 90,
    startClock: '11:20:05',
    segments: seq(['awake-ec', 12], ['awake-eo', 30], ['awake-ec', 12], ['awake-eo', 36]),
    generators: [
      ...all(NORMAL_BACKGROUND),
      {
        id: 'mu-rhythm',
        params: {
          movements: [
            { start: 24, end: 30, hand: 'right' },
            { start: 63, end: 69, hand: 'left' },
            { start: 79, end: 85, hand: 'right' },
          ],
        },
      },
    ],
  },
  {
    id: 'visual-scanning',
    label: 'Awake: scanning a picture (lambda waves)',
    description:
      'Eyes open, scanning a detailed picture, then looking at a blank card, then scanning again. Lambda waves follow the saccades.',
    duration: 105,
    startClock: '13:41:20',
    segments: seq(['awake-ec', 12], ['awake-eo', 43], ['awake-ec', 12], ['awake-eo', 28], ['awake-ec', 10]),
    generators: [
      ...all(NORMAL_BACKGROUND),
      { id: 'lambda-waves', params: { scanning: [[13, 40], [68, 94]] } },
    ],
  },
  {
    id: 'photic-stimulation',
    label: 'Photic stimulation',
    description: 'Eyes closed; 10 s trains of flashes from 1 to 30 Hz, 8 s apart, with a Photic stimulator channel.',
    duration: 245,
    startClock: '10:31:00',
    segments: seq(['awake-ec', 245]),
    generators: [
      ...all(NORMAL_BACKGROUND),
      { id: 'photic-driving', params: { trains: photicSchedule(20, [1, 3, 5, 7, 9, 11, 13, 15, 18, 21, 25, 30]) } },
    ],
  },
  {
    id: 'hyperventilation',
    label: 'Hyperventilation',
    description: 'Eyes closed; 3 minutes of hyperventilation after a 30 s baseline, then 90 s of recovery.',
    duration: 300,
    startClock: '10:22:30',
    segments: seq(['awake-ec', 300]),
    generators: [...all(NORMAL_BACKGROUND), { id: 'hyperventilation-response', params: { start: 30, duration: 180 } }],
  },
  {
    id: 'left-temporal-spikes',
    label: 'Left temporal spikes (abnormal)',
    description:
      'Abnormal: sporadic left anterior temporal spikes and sharp waves (phase reversal at F7 or T7), few awake and more in drowsiness and N2 sleep. Temporal lobe epilepsy.',
    duration: 300,
    startClock: '14:05:10',
    segments: seq(['awake-ec', 40], ['awake-eo', 8], ['awake-ec', 52], ['drowsy', 60], ['n2', 140]),
    generators: [...all([...NORMAL_BACKGROUND, ...NORMAL_SLEEP]), { id: 'temporal-spikes' }],
  },
  {
    id: 'left-temporal-lrda',
    label: 'Left temporal LRDA (abnormal)',
    description:
      'Abnormal: runs of 1.5 Hz lateralized rhythmic delta activity (LRDA) over the left temporal region, frequent, with irregular left temporal delta between the runs, over a mildly slow background that is lower on the left. An inpatient after an acute left hemisphere lesion, lethargic.',
    duration: 300,
    startClock: '03:18:40',
    segments: seq(
      ['awake-eo', 20],
      ['awake-ec', 45],
      ['awake-eo', 10],
      ['awake-ec', 45],
      ['drowsy', 75],
      ['awake-ec', 35],
      ['drowsy', 70],
    ),
    generators: [
      { id: 'background-noise' },
      // Mild diffuse slowing: the PDR slowed to about 7.5 Hz and lower on the left (the side of
      // the lesion), more theta and some delta when awake.
      { id: 'posterior-dominant-rhythm', params: { frequency: 7.5, frequencySpread: 0.3, amplitude: 11, asymmetry: 1.4, reactivity: 0.6 } },
      { id: 'beta-activity' },
      { id: 'theta-activity', params: { rms: 3.8, awakeEc: 0.9, awakeEo: 0.8, drowsy: 1 } },
      { id: 'delta-activity', params: { awakeEc: 0.35, awakeEo: 0.35, drowsy: 0.45 } },
      { id: 'eye-blink' },
      { id: 'slow-eye-movements' },
      { id: 'ekg' },
      { id: 'vertex-wave' },
      { id: 'lateralized-rhythmic-delta', params: { polymorphic: 7 } },
    ],
  },
];

/** A scenario by id: one of the station's recordings, or a review case (case-scenarios.ts). */
export function getScenario(id: string): Scenario {
  const s = SCENARIOS.find((x) => x.id === id) ?? CASE_SCENARIOS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown scenario "${id}"`);
  return s;
}
