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
  technicalText,
  tourTime,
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
  // Normal limits differ by side: the right may be up to 50% higher than the left, the left up
  // to 35% higher than the right. The engine labels the difference as a share of the larger side.
  const asymOk = pdr.every((a) => {
    const m = /(R > L|L > R) by (\d+)%/.exec(a.label);
    if (!m) return true;
    const ratio = 1 / (1 - Number(m[2]) / 100);
    return ratio <= (m[1] === 'R > L' ? 1.5 : 1.35);
  });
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
  const sleepElements = ['vertex-wave', 'sleep-spindle', 'k-complex'].some(has);
  return {
    activation: activation.length ? activation : ['none'],
    states: [
      (states.has('awake-ec') || states.has('awake-eo')) && 'awake',
      states.has('drowsy') && 'drowsy',
      states.has('n2') && 'n2',
      states.has('n3') && 'n3',
    ].filter(Boolean) as string[],
    // ACNS 2021: to the nearest 0.5 Hz.
    pdr_frequency: [String(Math.round(hz * 2) / 2)],
    pdr_reactivity: [states.has('awake-eo') ? 'attenuates' : 'untested'],
    pdr_symmetry: [asymOk ? 'symmetric' : '?'],
    // The PDR generator's default amplitude gives 40–60 µV in O1/O2 to the ear.
    pdr_amplitude: [sc.generators.some((g) => g.id === 'posterior-dominant-rhythm' && (g.params as any)?.amplitude) ? '?' : 'medium'],
    // No generator makes slowing or discharges in the review recordings yet.
    slowing: [sc.generators.some((g) => g.id === 'temporal-spikes') ? '?' : 'none'],
    ied: [sc.generators.some((g) => g.id === 'temporal-spikes') ? 'focal' : 'none'],
    ecg: ['regular'],
    sleep_symmetry: [sleepElements ? 'symmetric' : 'no-sleep'],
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
      // A normal study's correlation: the two G7 statements, and the comparison when there is a prior EEG.
      if (c.answers.impression[0] !== 'abnormal')
        expect([...c.answers.correlation].sort(), `${c.id}: correlation`).toEqual(['no-focal', 'no-ied', ...(c.prior ? ['prior'] : [])].sort());
      // Sleep deprivation is recorded when the history says so.
      expect(c.answers.conditions.includes('sleep-deprived'), `${c.id}: conditions`).toBe(/sleep-deprived/i.test(c.history));
      // Every step of the guided read lands in the recording.
      expect(c.tour.length, `${c.id}: a guided read`).toBeGreaterThanOrEqual(4);
      for (const step of c.tour) {
        const t0 = tourTime(step.at, rec.annotations, rec.segments);
        expect(t0, `${c.id}: tour step “${step.title}”`).not.toBeNull();
        expect(t0!, `${c.id}: tour step “${step.title}”`).toBeLessThan(rec.n / rec.fs);
      }
      expect(c.pitfalls.length, `${c.id}: pitfalls`).toBeGreaterThanOrEqual(2);
      expect(c.summary.length, `${c.id}: summary`).toBeGreaterThan(20);
      // An omitted procedure is explained in the technical description.
      if (c.answers.hv_response[0] === 'not-done') expect(c.technicalNote, `${c.id}: why no HV`).toMatch(/Hyperventilation[^.]*not performed because/);
      if (c.answers.photic[0] === 'not-done') expect(c.technicalNote, `${c.id}: why no photic`).toMatch(/[Pp]hotic stimulation[^.]*not performed because/);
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
    const text = writeReport(REPORT, done, key, { history: c.summary, technical: technicalText(668, c.technicalNote), vars: { prior: c.prior } });
    // The five sections of ACNS Guideline 7, in order.
    expect(text.map((h) => h.heading)).toEqual(['history', 'technical', 'description', 'impression', 'correlation']);
    const by = Object.fromEntries(text.map((h) => [h.heading, h.text]));
    expect(by.history).toContain('34-year-old woman');
    expect(by.history).toContain('evaluate paroxysmal spells');
    expect(by.technical).toContain('11 minutes with 21 electrodes');
    expect(by.technical).toContain('Activation procedures: hyperventilation and photic stimulation.');
    expect(by.technical).toContain('There was no sleep deprivation or premedication.');
    expect(by.description).toContain('10 Hz posterior dominant rhythm');
    expect(by.description).toContain('There are no epileptiform discharges.');
    expect(by.impression).toBe('Normal EEG in wakefulness and drowsiness.');
    expect(by.correlation).toBe('No epileptiform abnormality was seen. No focal or lateralizing abnormality was seen.');
  });

  it('writes the comparison with a previous EEG from the case', () => {
    const c = CASES.find((x) => x.id === 'vertex-wave')!;
    const done = unlockedFor(c.id, ['posterior-dominant-rhythm']);
    const text = writeReport(REPORT, done, modelAnswers(REPORT, c, done), { vars: { prior: c.prior } });
    expect(text.find((h) => h.heading === 'correlation')!.text).toContain('vertex waves of drowsiness and sleep');
    // Chosen where there is none: says so, rather than leaving a gap.
    const none = writeReport(REPORT, done, { correlation: ['prior'] }, { vars: { prior: '' } });
    expect(none.find((h) => h.heading === 'correlation')!.text).toBe('No previous EEG was available for comparison.');
  });

  it('never tells the reader a normal EEG “does not exclude” epilepsy, or to correlate clinically', () => {
    // ACNS Guideline 7 discourages vague advice; the user asked for the “does not exclude” line to go.
    const all = JSON.stringify({ REPORT, CASES });
    expect(all).not.toMatch(/does not exclude|not exclude epilepsy|neither shows nor rules out/i);
    for (const c of CASES) {
      const done = new Set(ALL_DONE);
      const text = writeReport(REPORT, done, modelAnswers(REPORT, c, done), { vars: { prior: c.prior } });
      expect(text.map((h) => h.text).join(' '), c.id).not.toMatch(/clinical correlation is|recommended\.|antiseizure/i);
    }
  });
});
