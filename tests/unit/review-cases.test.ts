/**
 * The review EEGs: every case's answer key agrees with what its recording actually contains, and
 * the report logic (locks, expected answers, find-the-waveform scoring, the written report) works.
 */
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CASE_SCENARIOS } from '../../src/engine/case-scenarios';
import { synthesize } from '../../src/engine/synth';
import type { Recording } from '../../src/engine/types';
import { DEX_ENTRIES } from '../../src/lib/dex';
import {
  expected,
  findTasks,
  markNames,
  modelAnswers,
  questionOpen,
  scoreReport,
  scoreTask,
  taskPrompt,
  unlockedFor,
  writeReport,
  type ReviewCase,
} from '../../src/lib/review';
import { CASES, REPORT } from '../../src/lib/review-content';

const ATLAS = readdirSync(new URL('../../src/content/atlas/', import.meta.url)).map((f) => f.replace(/\.md$/, ''));
const ALL_DONE = new Set(DEX_ENTRIES.map((e) => e.id));

/** What a reader should report for a recording, worked out from the engine's own ground truth. */
function truth(rec: Recording, scenarioId: string): Record<string, string[]> {
  const sc = CASE_SCENARIOS.find((s) => s.id === scenarioId)!;
  const uses = (id: string) => sc.generators.some((g) => g.id === id);
  const has = (p: string) => rec.annotations.some((a) => a.pattern === p && !/blocked/i.test(a.label));
  const states = new Set(rec.segments.map((s) => s.state));
  const pdr = rec.annotations.filter((a) => a.pattern === 'posterior-dominant-rhythm');
  const hz = pdr.reduce((s, a) => s + parseFloat(a.label.slice(4)), 0) / pdr.length;
  const asym = pdr.map((a) => /by (\d+)%/.exec(a.label)).map((m) => (m ? Number(m[1]) : 0));
  const sleep = (
    [
      ['vertex-wave', 'vertex'],
      ['sleep-spindle', 'spindles'],
      ['k-complex', 'kcomplex'],
      ['posts', 'posts'],
    ] as const
  )
    .filter(([p]) => has(p))
    .map(([, o]) => o);
  const activation = [uses('hyperventilation-response') && 'hv', uses('photic-driving') && 'photic'].filter(Boolean) as string[];
  return {
    activation: activation.length ? activation : ['none'],
    states: [
      (states.has('awake-ec') || states.has('awake-eo')) && 'awake',
      states.has('drowsy') && 'drowsy',
      states.has('n2') && 'n2',
      states.has('n3') && 'n3',
    ].filter(Boolean) as string[],
    pdr_frequency: [String(Math.round(hz))],
    pdr_reactivity: [states.has('awake-eo') ? 'attenuates' : 'untested'],
    pdr_symmetry: [Math.max(...asym) < 50 ? 'symmetric' : '?'],
    mu: [uses('mu-rhythm') && has('mu-rhythm') ? 'present' : 'absent'],
    lambda: [uses('lambda-waves') && has('lambda-waves') ? 'present' : 'absent'],
    hv_response: [!uses('hyperventilation-response') ? 'not-done' : has('hyperventilation-response') ? 'buildup' : 'no-change'],
    photic: [!uses('photic-driving') ? 'not-done' : has('photic-driving') ? 'driving' : 'none'],
    drowsiness: [states.has('drowsy') ? 'present' : 'absent'],
    sleep_transients: sleep.length ? sleep : ['none'],
    n3: [states.has('n3') ? 'present' : 'absent'],
    impression: [states.has('n2') || states.has('n3') ? 'normal-sleep' : states.has('drowsy') ? 'normal-drowsy' : 'normal-awake'],
  };
}

const recs = new Map<string, Recording>();
const recordingOf = (c: ReviewCase) => {
  let r = recs.get(c.id);
  if (!r) recs.set(c.id, (r = synthesize(c.scenario, c.seed)));
  return r;
};

describe('review cases', () => {
  it('there is one case for every tutorial, on its own recording', () => {
    expect(CASES.map((c) => c.id).sort()).toEqual([...ATLAS].sort());
    for (const c of CASES) {
      expect(CASE_SCENARIOS.some((s) => s.id === c.scenario), `${c.id}: recording ${c.scenario}`).toBe(true);
      expect(Number.isInteger(c.seed), `${c.id}: seed`).toBe(true);
    }
    expect(new Set(CASES.map((c) => c.scenario)).size).toBe(CASES.length);
  });

  it('every case answers every question with options that exist', () => {
    for (const c of CASES) {
      for (const s of REPORT.sections)
        for (const q of s.questions) {
          const a = c.answers[q.id];
          expect(a, `${c.id}: no answer for ${q.id}`).toBeDefined();
          if (q.type === 'single') expect(a.length, `${c.id}: ${q.id} needs one answer`).toBe(1);
          for (const id of a) expect(q.options.some((o) => o.id === id), `${c.id}: ${q.id} has no option “${id}”`).toBe(true);
        }
      const known = REPORT.sections.flatMap((s) => s.questions.map((q) => q.id));
      for (const k of [...Object.keys(c.answers), ...Object.keys(c.notes)]) expect(known, `${c.id}: unknown question ${k}`).toContain(k);
    }
  });

  for (const c of CASES) {
    it(`${c.id}: the answer key matches the recording`, () => {
      const rec = recordingOf(c);
      const t = truth(rec, c.scenario);
      for (const [q, want] of Object.entries(t)) expect([...c.answers[q]].sort(), `${c.id}: ${q}`).toEqual([...want].sort());
      // The case's own waveform can be found, as many times as the task asks.
      const tasks = findTasks(c, REPORT, unlockedFor(c.id, []), rec.annotations, rec.segments);
      const rule = REPORT.find.find((r) => r.pattern === c.id);
      if (rule) {
        const own = tasks.find((x) => x.own);
        expect(own, `${c.id}: no targets for its own find task`).toBeDefined();
        expect(own!.count, `${c.id}: fewer targets than the task asks for`).toBe(c.find[c.id] ?? rule.count);
      }
    }, 30000);
  }
});

describe('report logic', () => {
  const q = (id: string) => REPORT.sections.flatMap((s) => s.questions).find((x) => x.id === id)!;

  it('locks questions and options until their tutorial is done', () => {
    const only = unlockedFor('vertex-wave', []);
    expect(questionOpen(q('pdr_frequency'), only)).toBe(false);
    expect(questionOpen(q('activation'), only)).toBe(true);
    // Wakefulness plus N2 (vertex unlocks it): two options, so the question is asked.
    expect(questionOpen(q('states'), only)).toBe(true);
    expect(questionOpen(q('states'), unlockedFor('mu-rhythm', []))).toBe(false);
    expect(questionOpen(q('sleep_transients'), only)).toBe(true);
    expect(questionOpen(q('sleep_transients'), unlockedFor('mu-rhythm', []))).toBe(false);
  });

  it('expects only the options the learner can see, or "none of these"', () => {
    const st = q('sleep_transients');
    expect(expected(st, ['vertex', 'spindles', 'posts'], unlockedFor('vertex-wave', []))).toEqual(['vertex']);
    expect(expected(st, ['vertex'], unlockedFor('k-complex', []))).toEqual(['none']);
    expect(expected(st, ['vertex', 'posts'], ALL_DONE)).toEqual(['vertex', 'posts']);
  });

  it('matches mark names loosely', () => {
    const rule = REPORT.find.find((r) => r.pattern === 'k-complex')!;
    for (const name of ['K-complex', 'k complexes', 'KC', ' K-Complex ']) expect(markNames(rule, name), name).toBe(true);
    expect(markNames(rule, 'Vertex wave')).toBe(false);
    const v = REPORT.find.find((r) => r.pattern === 'vertex-wave')!;
    expect(markNames(v, 'vertex waves')).toBe(true);
  });

  it('scores marks against the ground truth: one per target, misses listed', () => {
    const c = CASES.find((x) => x.id === 'vertex-wave')!;
    const rec = recordingOf(c);
    const task = findTasks(c, REPORT, unlockedFor(c.id, []), rec.annotations, rec.segments).find((t) => t.own)!;
    expect(taskPrompt(task)).toBe('Mark 3 vertex waves.');
    const [a, b, d] = task.targets;
    const marks = [
      { id: '1', t: (a.t0 + a.t1) / 2, label: 'Vertex wave' },
      { id: '2', t: (a.t0 + a.t1) / 2 + 0.05, label: 'vertex waves' },
      { id: '3', t: (b.t0 + b.t1) / 2, label: 'Vertex' },
      { id: '4', t: 2, label: 'Vertex wave' },
      { id: '5', t: (d.t0 + d.t1) / 2, label: 'Mark 3' },
    ];
    const r = scoreTask(task, marks);
    expect(r.hits.map((h) => h.mark.id)).toEqual(['1', '3']);
    expect(r.repeats.map((m) => m.id)).toEqual(['2']);
    expect(r.misses.map((m) => m.id)).toEqual(['4']);
    expect(r.done).toBe(false);
    expect(scoreTask(task, [...marks, { id: '6', t: (d.t0 + d.t1) / 2, label: 'Vertex wave' }]).done).toBe(true);
  });

  it('sets find tasks only for completed tutorials, own first', () => {
    const c = CASES.find((x) => x.id === 'k-complex')!;
    const rec = recordingOf(c);
    const tasks = findTasks(c, REPORT, unlockedFor(c.id, ['vertex-wave', 'mu-rhythm']), rec.annotations, rec.segments);
    // No mu in this recording, so no mu task.
    expect(tasks.map((t) => t.rule.pattern)).toEqual(['k-complex', 'vertex-wave']);
  });

  it('scores the report and writes it out', () => {
    const c = CASES.find((x) => x.id === 'posterior-dominant-rhythm')!;
    const done = unlockedFor(c.id, []);
    const key = modelAnswers(REPORT, c, done);
    expect(scoreReport(REPORT, c, done, key).every((r) => r.correct)).toBe(true);
    const wrong = scoreReport(REPORT, c, done, { ...key, pdr_frequency: ['9'] });
    expect(wrong.filter((r) => !r.correct).map((r) => r.question.id)).toEqual(['pdr_frequency']);
    const text = writeReport(REPORT, done, key);
    expect(text.map((h) => h.heading)).toEqual(['description', 'impression', 'correlation']);
    expect(text[0].text).toContain('10 Hz posterior dominant rhythm');
    expect(text[0].text).toContain('Activation procedures: hyperventilation and photic stimulation.');
    expect(text[1].text).toBe('Normal EEG in wakefulness and drowsiness.');
  });
});
