/**
 * The learner's review-EEG reports, kept in this browser only (localStorage), keyed by case id
 * (the Dex id of the tutorial). Written by the Reading Station, read by the tutorial pages.
 */
import type { Answers } from './review';

export interface CaseResult {
  /** Answers so far (kept while the report is being written, and after it is submitted). */
  answers: Answers;
  /** ISO time of the last submission. */
  submitted?: string;
  score?: number;
  outOf?: number;
  /** Best score of any submission, with its outOf. */
  best?: number;
  bestOutOf?: number;
  attempts?: number;
}

export const CASE_RESULTS_KEY = 'electrodex:case-results';

export function loadCaseResults(): Record<string, CaseResult> {
  try {
    const v = JSON.parse(localStorage.getItem(CASE_RESULTS_KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function loadCaseResult(id: string): CaseResult {
  const r = loadCaseResults()[id];
  return r && typeof r === 'object' && r.answers && typeof r.answers === 'object' ? r : { answers: {} };
}

export function saveCaseResult(id: string, r: CaseResult): void {
  try {
    const all = loadCaseResults();
    all[id] = r;
    localStorage.setItem(CASE_RESULTS_KEY, JSON.stringify(all));
  } catch {
    /* private mode or full: the report is simply not kept */
  }
}

/** Tutorials the learner has marked complete (from the tutorial progress store). */
export function completedTutorials(): string[] {
  try {
    const all = JSON.parse(localStorage.getItem('electrodex:dex-progress') ?? '{}');
    return Object.entries(all && typeof all === 'object' ? all : {})
      .filter(([, p]) => !!(p as { completed?: string })?.completed)
      .map(([id]) => id);
  } catch {
    return [];
  }
}
