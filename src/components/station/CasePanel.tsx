import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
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

  // ------------------------------------------------------------------ steps
  const sections = tpl.sections;
  const openSections = sections.map((sec) => sec.questions.some(open));
  const secAnswered = (si: number) => sections[si].questions.filter((q) => open(q) && (answers[q.id]?.length ?? 0) > 0).length;
  const secOpenCount = (si: number) => sections[si].questions.filter(open).length;
  const secRight = (si: number) => report.filter((r) => r.section.id === sections[si].id && r.correct).length;
  const firstOpen = Math.max(0, openSections.indexOf(true));
  const [step, setStep] = useState<Step>('find');
  const [sec, setSec] = useState(firstOpen);
  const [view, setView] = useState<ResultView>('summary');
  const [onlyMistakes, setOnlyMistakes] = useState(true);
  // Opening a submitted study goes straight to its results.
  useEffect(() => setStep(loadCaseResult(kase.id).submitted ? 'results' : 'find'), [kase.id]);
  const bodyRef = useRef<HTMLDivElement>(null);
  const toTop = () => requestAnimationFrame(() => bodyRef.current?.scrollTo({ top: 0 }));
  const go = (st: Step, opts: { sec?: number; view?: ResultView } = {}) => {
    setStep(st);
    if (opts.sec !== undefined) setSec(opts.sec);
    if (opts.view) setView(opts.view);
    toTop();
  };
  const openIdx = sections.map((_, i) => i).filter((i) => openSections[i]);
  const posInOpen = openIdx.indexOf(sec);
  const prevSec = posInOpen > 0 ? openIdx[posInOpen - 1] : null;
  const nextSec = posInOpen >= 0 && posInOpen < openIdx.length - 1 ? openIdx[posInOpen + 1] : null;
  const unanswered = openCount - answered;
  const tasksDone = taskResults.filter((r) => r.done).length;
  const marked = taskResults.reduce((n, r) => n + r.hits.length + r.misses.length + r.repeats.length, 0);
  const mistakes = report.filter((r) => !r.correct).length + taskResults.filter((r) => !r.done).length;
  const submitted = showing && !!result.submitted;

  const submitAndShow = () => {
    submit();
    go('results', { view: 'summary' });
  };
  const changeAnswers = () => {
    edit();
    go('report', { sec: firstOpen });
  };
  const again = () => {
    startOver();
    go('find');
  };

  // ------------------------------------------------------------------ pieces
  const taskList = (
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
                  class={`btn tb${isArmed ? ' is-armed' : ''}`}
                  aria-pressed={isArmed}
                  onClick={() => onArm(isArmed ? null : t.rule.mark)}
                  title={isArmed ? 'Stop marking (Esc)' : `Click the tracing to mark “${t.rule.mark}” (Esc stops)`}
                >
                  {isArmed ? 'Marking… (Esc)' : 'Mark'}
                </button>
              )}
            </div>
            <p class="case__task-count mono">
              {showing ? `${r.done ? '✓' : '✗'} ${Math.min(r.hits.length, t.count)} of ${t.count} found` : `${placed} marked as “${t.rule.mark}”`}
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
  );

  const question = (q: ReportQuestion) => {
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
      <div class={`case__q${showing ? (res?.correct ? ' is-right' : ' is-wrong') : given.length ? ' is-answered' : ''}`} role="group" aria-labelledby={`${name}-p`} data-question={q.id}>
        <p class="case__prompt" id={`${name}-p`}>
          {showing && <span class="case__qmark mono" aria-hidden="true">{res?.correct ? '✓' : '✗'}</span>}
          {q.prompt}
          {q.type === 'multi' && <span class="case__multi"> (choose all that apply)</span>}
        </p>
        <div class="case__options">
          {visibleOptions(q, done).map((o) => {
            const on = given.includes(o.id);
            const right = exp.includes(o.id);
            const cls = showing ? (right ? (on ? ' is-right' : ' is-missed') : on ? ' is-wrong' : '') : on ? ' is-on' : '';
            return (
              <label class={`case__opt${cls}`}>
                <input type={q.type === 'single' ? 'radio' : 'checkbox'} name={name} checked={on} disabled={showing} onChange={() => choose(q, o.id)} />
                <span>{o.text}</span>
                {showing && right && <span class="case__mark mono" aria-label={on ? 'correct' : 'the answer'}>{on ? '✓ yours' : '◀ answer'}</span>}
                {showing && on && !right && <span class="case__mark mono" aria-label="not correct">✗ yours</span>}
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
  };

  const sectionBody = (si: number) => {
    const s0 = sections[si];
    return (
      <fieldset class="group case__group" data-section={s0.id}>
        <legend>{s0.title}</legend>
        {s0.intro && <p class="case__hint">{s0.intro}</p>}
        {s0.heading === 'technical' && (
          <p class="case__given" data-testid="case-technical">
            <span class="case__tag mono">from the recording</span> {technical}
          </p>
        )}
        {s0.questions.map(question)}
      </fieldset>
    );
  };

  const tabs: Array<{ id: Step; label: string; note: string; disabled?: boolean }> = [
    { id: 'find', label: '1 Find', note: !tasks.length ? '' : showing ? `${tasksDone}/${tasks.length} found` : `${marked} marked` },
    { id: 'report', label: '2 Report', note: `${answered}/${openCount}` },
    { id: 'results', label: '3 Results', note: submitted ? `${score.score}/${score.outOf}` : 'after submitting', disabled: !submitted },
  ];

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
      <header class="case__head">
        <p class="case__kicker mono">
          {kase.entry.number} · {kase.entry.code} · {kase.entry.name}
        </p>
        <h3 class="case__title">{kase.title}</h3>
        <details class="case__historybox" open={step === 'find'}>
          <summary>History</summary>
          <p class="case__history">{kase.history}</p>
        </details>
        <div class="case__steps" role="tablist" aria-label="Review steps">
          {tabs.map((tb) => (
            <button
              type="button"
              role="tab"
              class="case__step"
              aria-selected={step === tb.id}
              disabled={tb.disabled}
              data-step={tb.id}
              onClick={() => go(tb.id)}
              title={tb.disabled ? 'Submit your report to see the results' : undefined}
            >
              <span class="case__step-label">{tb.label}</span>
              <span class="case__step-note mono">{tb.note}</span>
            </button>
          ))}
        </div>
      </header>

      <div class="case__body" ref={bodyRef} role="tabpanel" aria-label={tabs.find((x) => x.id === step)!.label}>
        {!kase.reviewed && (
          <p class="case__draft">
            <strong>Unreviewed draft.</strong> Open for physician review; do not study from it yet.
          </p>
        )}

        {/* ---------------------------------------------------------- 1 find */}
        {step === 'find' && (
          <>
            <p class="case__lead">
              <b>Page through the whole study</b> (◀ ▶ or the arrow keys), then find these waveforms: press <b>Mark</b>, then click each example on the tracing. Esc stops marking.
            </p>
            {tasks.length === 0 ? <p class="case__hint">Nothing to mark in this study yet.</p> : taskList}
            <details class="case__how">
              <summary>How to read this study</summary>
              <ol>
                <li>Read the history: what question is the study asked to answer?</li>
                <li>
                  Page through it in the order of a report: the awake background and the PDR first, then state changes and sleep, then hyperventilation and photic stimulation. The
                  technologist's notes say when the eyes open and when HV and photic start.
                </li>
                <li>Use more than one montage: the double banana for fields and reversals, the ear montage to measure the PDR.</li>
                <li>Write the report section by section, as in ACNS Guideline 7, then submit it. The results, the guided read, Reveal and the spike detector open after that.</li>
              </ol>
            </details>
            <div class="case__nav">
              <span />
              <button type="button" class="btn btn--default" onClick={() => go('report', { sec: firstOpen })} data-testid="case-to-report">
                Next: write the report ▶
              </button>
            </div>
          </>
        )}

        {/* ---------------------------------------------------------- 2 report */}
        {step === 'report' && (
          <>
            {submitted && (
              <p class="case__banner">
                Submitted: these are your marked answers. <button type="button" class="case__go" onClick={() => go('results')}>Back to the results</button> or{' '}
                <button type="button" class="case__go" onClick={changeAnswers}>change answers</button>.
              </p>
            )}
            <nav class="case__secs" aria-label="Report sections">
              {sections.map((s0, si) => {
                const isOpen = openSections[si];
                const n = secOpenCount(si);
                const a = secAnswered(si);
                const state = !isOpen ? 'locked' : submitted ? (secRight(si) === n ? 'right' : 'wrong') : a === n ? 'done' : a > 0 ? 'part' : 'todo';
                return (
                  <button type="button" class={`case__sec is-${state}`} aria-current={si === sec ? 'step' : undefined} disabled={!isOpen} onClick={() => go('report', { sec: si })} data-sec={s0.id}>
                    <span class="case__sec-dot" aria-hidden="true" />
                    <span class="case__sec-name">{s0.title}</span>
                    <span class="case__sec-count mono">{!isOpen ? 'locked' : submitted ? `${secRight(si)}/${n}` : `${a}/${n}`}</span>
                  </button>
                );
              })}
            </nav>
            {sectionBody(sec)}
            <div class="case__nav">
              {prevSec !== null ? (
                <button type="button" class="btn" onClick={() => go('report', { sec: prevSec })}>
                  ◀ {sections[prevSec].title}
                </button>
              ) : (
                <button type="button" class="btn" onClick={() => go('find')}>
                  ◀ Find
                </button>
              )}
              {nextSec !== null ? (
                <button type="button" class="btn btn--default" onClick={() => go('report', { sec: nextSec })} data-testid="case-next">
                  Next: {sections[nextSec].title} ▶
                </button>
              ) : submitted ? (
                <button type="button" class="btn btn--default" onClick={() => go('results')}>
                  Back to the results ▶
                </button>
              ) : (
                <button type="button" class="btn btn--default" onClick={submitAndShow} data-testid="case-submit-end">
                  Submit report ▶
                </button>
              )}
            </div>
            <Written title={submitted ? 'Your report' : 'Your report so far'} report={yours} empty="Choose answers: your report is written here as you go." collapsible />
          </>
        )}

        {/* ---------------------------------------------------------- 3 results */}
        {step === 'results' && submitted && (
          <>
            <div class="case__score" tabIndex={-1} data-case-score role="status">
              <strong class="case__score-big mono">
                {score.score} / {score.outOf}
              </strong>
              <span>
                Score ({Math.round((100 * score.score) / Math.max(1, score.outOf))}%). {mistakes ? `${mistakes} to look at.` : 'All correct.'} Reveal is on: the ground truth is marked on the tracing.
              </span>
            </div>
            <div class="case__views" role="tablist" aria-label="Results">
              {(
                [
                  ['summary', 'What next'],
                  ['answers', 'Answers'],
                  ['reports', 'Your report vs model'],
                  ['tour', 'Guided read'],
                ] as Array<[ResultView, string]>
              ).map(([id, label]) => (
                <button type="button" role="tab" class="case__view" aria-selected={view === id} onClick={() => go('results', { view: id })} data-view={id}>
                  {label}
                </button>
              ))}
            </div>

            {view === 'summary' && (
              <>
                <ol class="case__next">
                  <li>
                    <button type="button" class="case__nextbtn" onClick={() => go('results', { view: 'answers' })}>
                      <b>Go over the answers</b>
                      <span>{mistakes ? `${mistakes} wrong or missed, each with what to look for in this study` : 'every answer, with what to look for in this study'}</span>
                    </button>
                  </li>
                  <li>
                    <button type="button" class="case__nextbtn" onClick={() => go('results', { view: 'reports' })}>
                      <b>Compare your report with the model</b>
                      <span>section by section, as Guideline 7 sets it out</span>
                    </button>
                  </li>
                  {tour.length > 0 && (
                    <li>
                      <button type="button" class="case__nextbtn" onClick={() => go('results', { view: 'tour' })}>
                        <b>Take the guided read</b>
                        <span>{tour.length} stops through the study, with its pitfalls</span>
                      </button>
                    </li>
                  )}
                  <li>
                    <button type="button" class="case__nextbtn" onClick={changeAnswers}>
                      <b>Change answers and resubmit</b>
                      <span>your answers stay; fix what was wrong</span>
                    </button>
                  </li>
                  <li>
                    <button type="button" class="case__go" onClick={again}>
                      Start over with a blank report
                    </button>
                  </li>
                </ol>
                <table class="case__board">
                  <caption>By section</caption>
                  <tbody>
                    {tasks.length > 0 && (
                      <tr class={tasksDone === tasks.length ? 'is-right' : 'is-wrong'}>
                        <th scope="row">
                          <button type="button" class="case__go" onClick={() => go('results', { view: 'answers' })}>Find the waveforms</button>
                        </th>
                        <td class="mono">
                          {tasksDone}/{tasks.length}
                        </td>
                      </tr>
                    )}
                    {sections.map((s0, si) =>
                      openSections[si] ? (
                        <tr class={secRight(si) === secOpenCount(si) ? 'is-right' : 'is-wrong'}>
                          <th scope="row">
                            <button type="button" class="case__go" onClick={() => go('report', { sec: si })}>{s0.title}</button>
                          </th>
                          <td class="mono">
                            {secRight(si)}/{secOpenCount(si)}
                          </td>
                        </tr>
                      ) : null,
                    )}
                  </tbody>
                </table>
                {result.best !== undefined && (
                  <p class="case__best mono">
                    Best: {result.best} / {result.bestOutOf} · {result.attempts} submission{result.attempts === 1 ? '' : 's'}
                  </p>
                )}
              </>
            )}

            {view === 'answers' && (
              <>
                <label class="case__filter">
                  <input type="checkbox" checked={onlyMistakes} onChange={() => setOnlyMistakes(!onlyMistakes)} /> Only what was wrong or missed
                </label>
                {(!onlyMistakes || taskResults.some((r) => !r.done)) && tasks.length > 0 && (
                  <fieldset class="group case__group">
                    <legend>Find the waveforms</legend>
                    {taskList}
                  </fieldset>
                )}
                {sections.map((s0, si) => {
                  if (!openSections[si]) return null;
                  const qs = s0.questions.filter((q) => open(q) && (!onlyMistakes || !resultFor(q.id)?.correct));
                  if (!qs.length) return null;
                  return (
                    <fieldset class="group case__group" data-section={s0.id}>
                      <legend>{s0.title}</legend>
                      {qs.map(question)}
                    </fieldset>
                  );
                })}
                {onlyMistakes && mistakes === 0 && <p class="case__hint">Nothing wrong or missed. Untick the box to read every answer and its teaching note.</p>}
              </>
            )}

            {view === 'reports' && <SideBySide yours={yours} model={model} />}

            {view === 'tour' && (
              <>
                {tour.length > 0 && (
                  <section class="case__tour" aria-label="Guided read" data-testid="case-tour">
                    <h3 class="case__written-title">Guided read</h3>
                    <p class="case__hint">The study as an experienced reader goes through it. Each time takes you there.</p>
                    <ol>
                      {tour.map((step0) => (
                        <li>
                          <button type="button" class="case__go mono" onClick={() => onGo(step0.t, `${step0.title}, ${clockOf(step0.t)}`)}>
                            {clockOf(step0.t)}
                          </button>{' '}
                          <b>{step0.title}.</b> {step0.text}
                        </li>
                      ))}
                    </ol>
                  </section>
                )}
                {kase.pitfalls.length > 0 && (
                  <section class="case__tour" aria-label="Pitfalls" data-testid="case-pitfalls">
                    <h3 class="case__written-title">Pitfalls in this study</h3>
                    <ul>
                      {kase.pitfalls.map((p) => (
                        <li>{p}</li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </>
        )}

        {/* The submit bar: always in reach while writing. */}
        {!submitted && step === 'report' && nextSec !== null && (
          <div class="case__submit">
            <span class="case__tally mono">
              Answered {answered} of {openCount}
            </span>
            <button type="button" class="btn btn--default" onClick={submitAndShow} data-testid="case-submit" title={unanswered ? `${unanswered} not answered yet: they count as wrong` : 'Submit your report and see the results'}>
              Submit report
            </button>
          </div>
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

type Step = 'find' | 'report' | 'results';
type ResultView = 'summary' | 'answers' | 'reports' | 'tour';

/** Your report and the model, heading by heading (Guideline 7's five sections). */
function SideBySide({ yours, model }: { yours: WrittenReport; model: WrittenReport }) {
  const headings = model.map((h) => h.heading);
  for (const h of yours) if (!headings.includes(h.heading)) headings.push(h.heading);
  return (
    <section class="case__compare" aria-label="Your report and the model report">
      {headings.map((hd) => {
        const y = yours.find((x) => x.heading === hd);
        const m = model.find((x) => x.heading === hd);
        const same = !!y && !!m && y.text === m.text;
        return (
          <div class={`case__pair${same ? ' is-same' : ''}`}>
            <h4 class="case__pair-title">
              {(m ?? y)!.title} {same && <span class="case__tag mono">same</span>}
            </h4>
            <p class="case__pair-yours">
              <span class="case__tag mono">yours</span> {y?.text || <i>Nothing written.</i>}
            </p>
            {!same && (
              <p class="case__pair-model">
                <span class="case__tag mono">model</span> {m?.text || <i>Nothing.</i>}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}

function Written({ title, report, empty, collapsible }: { title: string; report: WrittenReport; empty: string; collapsible?: boolean }) {
  if (!report.length && !empty) return null;
  const inner = report.length === 0 ? (
    <p class="case__hint">{empty}</p>
  ) : (
    report.map((h) => (
      <p>
        <b>{h.title}:</b> {h.text}
      </p>
    ))
  );
  if (collapsible)
    return (
      <details class="case__written" aria-label={title} open>
        <summary class="case__written-title">{title}</summary>
        {inner}
      </details>
    );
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
