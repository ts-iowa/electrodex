import { NORMAL_BACKGROUND, NORMAL_SLEEP } from './generators';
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
];

export function getScenario(id: string): Scenario {
  const s = SCENARIOS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown scenario "${id}"`);
  return s;
}
