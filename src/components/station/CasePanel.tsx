import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Annotation } from '../../engine/types';
import type { Segment } from '../../engine/timeline';
import { CASE_RESULTS_KEY, completedTutorials, loadCaseResult, saveCaseResult, type CaseResult } from '../../lib/case-results';
import {
  expected,
  findTasks,
  modelAnswers,
  questionOpen,
  scoreReport,
  scoreTask,
  taskPrompt,
  technicalText,
  totalScore,
  tourTime,
  unlockedFor,
  unlockersOf,
  visibleOptions,
  writeReport,
  type Mark,
  type ReportQuestion,
  type ReportTemplate,
  type ReviewCase,
  type WrittenReport,
} from '../../lib/review';

/**
 * The review-EEG side panel of the Reading Station (station/?case=<tutorial id>): the history,
 * "find the waveforms" tasks done with marks, and the multiple-choice report, whose questions
 * open as the learner completes tutorials. Submitting scores it, shows the answers and the model
 * report, and lets the station reveal the ground truth.
 */

export interface StationCase extends ReviewCase {
  /** "#008 · VTX Vertex wave" */
  entry: { number: string; code: string; name: string };
  tutorialHref: string;
}

export interface StationCases {
  cases: StationCase[];
  report: ReportTemplate;
  references: string[];
  /** Tutorials by Dex id (name and link), for the lock messages. */
  tutorials: Record<string, { name: string; href: string | null }>;
}

interface Props {
  data: StationCases;
  kase: StationCase;
  annotations: Annotation[];
  segments: Segment[];
  marks: Mark[];
  /** The mark name the next click on the tracing gets, or null. */
  armed: string | null;
  onArm: (label: string | null) => void;
  onGo: (t: number, say?: string) => void;
  /** After a submission (the station may now reveal the ground truth). */
  onSubmitted: () => void;
  clockOf: (t: number) => string;
  onCollapse: () => void;
}

export default function CasePanel({ data, kase, annotations, segments, marks, armed, onArm, onGo, onSubmitted, clockOf, onCollapse }: Props) {
  const tpl = data.report;
  const [completed, setCompleted] = useState<string[]>([]);
  const [result, setResult] = useState<CaseResult>({ answers: {} });
  // Submitted and showing the answers (cleared to edit and resubmit).
  const [showing, setShowing] = useState(false);

  useEffect(() => {
    setCompleted(completedTutorials());
    const r = loadCaseResult(kase.id);
    setResult(r);
    setShowing(!!r.submitted);
    // Tutorials completed in another tab open more of the report.
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'electrodex:dex-progress') setCompleted(completedTutorials());
      if (e.key === CASE_RESULTS_KEY) setResult(loadCaseResult(kase.id));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [kase.id]);

  const done = useMemo(() => unlockedFor(kase.id, completed), [kase.id, completed]);
  const tasks = useMemo(() => findTasks(kase, tpl, done, annotations, segments), [kase, tpl, done, annotations, segments]);
  const taskResults = useMemo(() => tasks.map((t) => scoreTask(t, marks)), [tasks, marks]);
  const answers = result.answers;
  const open = (q: ReportQuestion) => questionOpen(q, done);
  const openCount = tpl.sections.reduce((n, s) => n + s.questions.filter(open).length, 0);
  const answered = tpl.sections.reduce((n, s) => n + s.questions.filter((q) => open(q) && (answers[q.id]?.length ?? 0) > 0).length, 0);
  const report = useMemo(() => scoreReport(tpl, kase, done, answers), [tpl, kase, done, answers]);
  const score = totalScore(report, taskResults);
  const duration = segments.length ? segments[segments.length - 1].end : 0;
  const technical = useMemo(() => technicalText(duration, kase.technicalNote), [duration, kase.technicalNote]);
  const ctx = useMemo(() => ({ history: kase.summary, technical, vars: { prior: kase.prior } }), [kase.summary, kase.prior, technical]);
  const yours = useMemo(() => writeReport(tpl, done, answers, ctx), [tpl, done, answers, ctx]);
  const model = useMemo(() => writeReport(tpl, done, modelAnswers(tpl, kase, done), ctx), [tpl, kase, done, ctx]);
  const tour = useMemo(
    () => kase.tour.map((step) => ({ ...step, t: tourTime(step.at, annotations, segments) })).filter((x) => x.t !== null) as Array<(typeof kase.tour)[number] & { t: number }>,
    [kase.tour, annotations, segments],
  );
  const lockedNames = useMemo(() => {
    const ids = new Set<string>();
    for (const s of tpl.sections) for (const q of s.questions) if (!open(q)) unlockersOf(q).forEach((id) => !done.has(id) && ids.add(id));
    for (const r of tpl.find) if (!done.has(r.pattern)) ids.add(r.pattern);
    return [...ids].filter((id) => data.tutorials[id]);
  }, [tpl, done, data.tutorials]);

  const save = (r: CaseResult) => {
    setResult(r);
    saveCaseResult(kase.id, r);
  };
  const choose = (q: ReportQuestion, id: string) => {
    if (showing) return;
    const cur = answers[q.id] ?? [];
    let next: string[];
    if (q.type === 'single') next = [id];
    else {
      const opt = q.options.find((o) => o.id === id)!;
      if (cur.includes(id)) next = cur.filter((x) => x !== id);
      else if (opt.exclusive) next = [id];
      else next = [...cur.filter((x) => !q.options.find((o) => o.id === x)?.exclusive), id];
    }
    save({ ...result, answers: { ...answers, [q.id]: next } });
  };
  const submit = () => {
    const best = Math.max(result.best ?? -1, score.score);
    save({
      ...result,
      submitted: new Date().toISOString(),
      score: score.score,
      outOf: score.outOf,
      best: best === score.score ? score.score : result.best,
      bestOutOf: best === score.score ? score.outOf : result.bestOutOf,
      attempts: (result.attempts ?? 0) + 1,
    });
    setShowing(true);
    onArm(null);
    onSubmitted();
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-case-score]')?.focus());
  };
  const edit = () => setShowing(false);
  const startOver = () => {
    save({ ...result, answers: {}, submitted: undefined, score: undefined, outOf: undefined });
    setShowing(false);
  };

  const tutorialLink = (id: string) => {
    const t = data.tutorials[id];
    if (!t) return id;
    return t.href ? <a href={t.href}>{t.name}</a> : <span>{t.name}</span>;
  };
  const lockNote = (ids: string[]) => {
    const known = ids.filter((id) => data.tutorials[id]);
    if (!known.length) return 'Opens in a later release.';
    return (
      <>
        Complete {known.length > 1 ? 'one of ' : 'the '}
        {known.map((id, i) => (
          <>
            {i > 0 && (i === known.length - 1 ? ' or ' : ', ')}
            {tutorialLink(id)}
          </>
        ))}{' '}
        tutorial{known.length > 1 ? 's' : ''} to add this to your report.
      </>
    );
  };

  const resultFor = (qid: string) => report.find((r) => r.question.id === qid);

  return (
    <aside class="case" aria-labelledby="case-title" data-testid="case-panel">
      <div class="panel__bar case__bar">
        <h2 class="panel__title" id="case-title">
          Review EEG · report
        </h2>
        <span class="panel__btns">
          <button type="button" class="panel__btn" onClick={onCollapse} aria-label="Hide the report panel" title="Hide the report panel">
            <span aria-hidden="true">▶</span>
          </button>
        </span>
      </div>
      <div class="case__body">
        <header class="case__head">
          <p class="case__kicker mono">
            {kase.entry.number} · {kase.entry.code} · {kase.entry.name}
          </p>
          <h3 class="case__title">{kase.title}</h3>
          {!kase.reviewed && (
            <p class="case__draft">
              <strong>Unreviewed draft.</strong> Open for physician review; do not study from it yet.
            </p>
          )}
          <p class="case__history">{kase.history}</p>
          <details class="case__how">
            <summary>How to read this study</summary>
            <ol>
              <li>Read the history: what question is the study asked to answer?</li>
              <li>
                Page through the whole recording (◀ ▶ or the arrow keys) in the order of a report: the awake background and the PDR first, then state changes and sleep, then
                hyperventilation and photic stimulation. The technologist's notes say when the eyes open and when HV and photic start.
              </li>
              <li>Look at it in more than one montage: the double banana for fields and reversals, the ear montage to measure the PDR.</li>
              <li>Find the waveforms: press <b>Mark</b> beside a task, then click each example on the tracing (Esc stops). Marks keep their name; you can also name a mark yourself.</li>
              <li>
                Fill in the report, section by section, as in ACNS Guideline 7: history, technical description, EEG description, impression and clinical correlation. Then submit it.
                The guided read, Reveal (the ground truth) and the spike detector open once you have submitted.
              </li>
            </ol>
          </details>
        </header>

        {showing && result.submitted && (
          <div class="case__score" tabIndex={-1} data-case-score role="status">
            <strong class="mono">
              Score {score.score} / {score.outOf}
            </strong>{' '}
            ({Math.round((100 * score.score) / Math.max(1, score.outOf))}%). The answers are below, and Reveal now marks the ground truth on the tracing.
          </div>
        )}

        {/* ---------------------------------------------------------- find the waveforms */}
        <fieldset class="group case__group">
          <legend>1. Find the waveforms</legend>
          {tasks.length === 0 ? (
            <p class="case__hint">Nothing to mark in this study yet.</p>
          ) : (
            <ul class="case__tasks">
              {tasks.map((t, k) => {
                const r = taskResults[k];
                const placed = r.hits.length + r.misses.length + r.repeats.length;
                const isArmed = armed === t.rule.mark;
                return (
                  <li class={`case__task${showing ? (r.done ? ' is-right' : ' is-wrong') : ''}`} data-testid="case-task">
                    <div class="case__task-row">
                      <span class="case__task-text">
                        {taskPrompt(t)} {!t.own && <span class="case__tag mono">review</span>}
                      </span>
                      {!showing && (
                        <button
                          type="button"
                          class="btn tb"
                          aria-pressed={isArmed}
                          onClick={() => onArm(isArmed ? null : t.rule.mark)}
                          title={isArmed ? 'Stop marking (Esc)' : `Click the tracing to mark “${t.rule.mark}” (Esc stops)`}
                        >
                          {isArmed ? 'Marking…' : 'Mark'}
                        </button>
                      )}
                    </div>
                    <p class="case__task-count mono">
                      {showing
                        ? `${r.done ? '✓' : '✗'} ${Math.min(r.hits.length, t.count)} of ${t.count} found`
                        : `${placed} marked as “${t.rule.mark}”`}
                    </p>
                    {showing && (
                      <div class="case__task-detail">
                        {r.misses.length > 0 && (
                          <p>
                            Not on one:{' '}
                            {r.misses.map((m, i) => (
                              <>
                                {i > 0 && ', '}
                                <button type="button" class="case__go" onClick={() => onGo(m.t, `Mark at ${clockOf(m.t)}`)}>
                                  {clockOf(m.t)}
                                </button>
                              </>
                            ))}
                          </p>
                        )}
                        {!r.done && (
                          <p>
                            Examples:{' '}
                            {t.targets
                              .filter((x) => !r.hits.some((h) => h.target === x))
                              .slice(0, 4)
                              .map((x, i) => (
                                <>
                                  {i > 0 && ', '}
                                  <button type="button" class="case__go" onClick={() => onGo((x.t0 + x.t1) / 2, `${x.label} at ${clockOf(x.t0)}`)}>
                                    {clockOf(x.t0)}
                                  </button>
                                </>
                              ))}
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>

        {/* ---------------------------------------------------------- the report */}
        {tpl.sections.map((sec, si) => {
          const qs = sec.questions;
          const anyOpen = qs.some(open);
          return (
            <fieldset class={`group case__group${anyOpen ? '' : ' is-locked'}`} data-section={sec.id}>
              <legend>
                {si + 2}. {sec.title}
              </legend>
              {!anyOpen ? (
                <p class="case__lock">
                  <span class="case__lockbadge mono">Locked</span> {lockNote([...new Set(qs.flatMap(unlockersOf))])}
                </p>
              ) : (
                <>
                  {sec.intro && <p class="case__hint">{sec.intro}</p>}
                  {sec.heading === 'technical' && (
                    <p class="case__given" data-testid="case-technical">
                      <span class="case__tag mono">from the recording</span> {technical}
                    </p>
                  )}
                  {qs.map((q) => {
                    if (!open(q))
                      return (
                        <p class="case__lock case__lock--q">
                          <span class="case__lockbadge mono">Locked</span> <b>{q.prompt}.</b> {lockNote(unlockersOf(q))}
                        </p>
                      );
                    const res = resultFor(q.id);
                    const exp = expected(q, kase.answers[q.id], done);
                    const given = answers[q.id] ?? [];
                    const name = `case-${q.id}`;
                    return (
                      <div class={`case__q${showing ? (res?.correct ? ' is-right' : ' is-wrong') : ''}`} role="group" aria-labelledby={`${name}-p`} data-question={q.id}>
                        <p class="case__prompt" id={`${name}-p`}>
                          {q.prompt}
                          {q.type === 'multi' && <span class="case__multi"> (choose all that apply)</span>}
                        </p>
                        <div class="case__options">
                          {visibleOptions(q, done).map((o) => {
                            const on = given.includes(o.id);
                            const right = exp.includes(o.id);
                            const cls = showing ? (right ? (on ? ' is-right' : ' is-missed') : on ? ' is-wrong' : '') : '';
                            return (
                              <label class={`case__opt${cls}`}>
                                <input
                                  type={q.type === 'single' ? 'radio' : 'checkbox'}
                                  name={name}
                                  checked={on}
                                  disabled={showing}
                                  onChange={() => choose(q, o.id)}
                                />
                                <span>{o.text}</span>
                                {showing && right && <span class="case__mark mono" aria-label={on ? 'correct' : 'the answer'}>{on ? '✓' : '◀'}</span>}
                                {showing && on && !right && <span class="case__mark mono" aria-label="not correct">✗</span>}
                              </label>
                            );
                          })}
                        </div>
                        {showing && (
                          <div class="case__explain">
                            <p class="case__verdict">{res?.correct ? 'Correct.' : given.length ? 'Not quite.' : 'Not answered.'}</p>
                            {kase.notes[q.id] && <p>{kase.notes[q.id]}</p>}
                            <p class="case__teach">{q.explain}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </fieldset>
          );
        })}

        <div class="case__submit">
          {showing ? (
            <>
              <button type="button" class="btn btn--default" onClick={edit}>
                Change answers
              </button>
              <button type="button" class="btn" onClick={startOver}>
                Start over
              </button>
            </>
          ) : (
            <>
              <span class="case__tally mono">
                Answered {answered} of {openCount}
              </span>
              <button type="button" class="btn btn--default" onClick={submit} data-testid="case-submit">
                Submit report
              </button>
            </>
          )}
        </div>
        {result.best !== undefined && (
          <p class="case__best mono">
            Best: {result.best} / {result.bestOutOf} · {result.attempts} submission{result.attempts === 1 ? '' : 's'}
          </p>
        )}

        <Written title={showing ? 'Your report' : 'Your report so far'} report={yours} empty="Choose answers above: your report is written here as you go." />
        {showing && <Written title="Model report" report={model} empty="" />}

        {showing && tour.length > 0 && (
          <section class="case__tour" aria-label="Guided read" data-testid="case-tour">
            <h3 class="case__written-title">Guided read</h3>
            <p class="case__hint">The study as an experienced reader goes through it. Each time takes you there.</p>
            <ol>
              {tour.map((step) => (
                <li>
                  <button type="button" class="case__go mono" onClick={() => onGo(step.t, `${step.title}, ${clockOf(step.t)}`)}>
                    {clockOf(step.t)}
                  </button>{' '}
                  <b>{step.title}.</b> {step.text}
                </li>
              ))}
            </ol>
          </section>
        )}
        {showing && kase.pitfalls.length > 0 && (
          <section class="case__tour" aria-label="Pitfalls" data-testid="case-pitfalls">
            <h3 class="case__written-title">Pitfalls in this study</h3>
            <ul>
              {kase.pitfalls.map((p) => (
                <li>{p}</li>
              ))}
            </ul>
          </section>
        )}

        {lockedNames.length > 0 && (
          <p class="case__hint case__grow">
            Your report grows as you complete tutorials: {lockedNames.length} more can add to it ({lockedNames.slice(0, 4).map((id, i) => (
              <>
                {i > 0 && ', '}
                {tutorialLink(id)}
              </>
            ))}
            {lockedNames.length > 4 ? ', …' : ''}).
          </p>
        )}

        <p class="case__links">
          <a href={kase.tutorialHref}>Back to the {kase.entry.name} tutorial</a>
        </p>
        <details class="case__refs">
          <summary>References</summary>
          <ol>
            {data.references.map((r) => (
              <li>{r}</li>
            ))}
          </ol>
        </details>
      </div>
    </aside>
  );
}

function Written({ title, report, empty }: { title: string; report: WrittenReport; empty: string }) {
  if (!report.length && !empty) return null;
  return (
    <section class="case__written" aria-label={title}>
      <h3 class="case__written-title">{title}</h3>
      {report.length === 0 ? (
        <p class="case__hint">{empty}</p>
      ) : (
        report.map((h) => (
          <p>
            <b>{h.title}:</b> {h.text}
          </p>
        ))
      )}
    </section>
  );
}
