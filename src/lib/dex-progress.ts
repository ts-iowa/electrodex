/**
 * The learner's tutorial progress, kept in this browser only (localStorage), keyed by Dex id.
 * Shared by the tutorial pages and the Dex index.
 */
export interface TutorialProgress {
  /** Last step shown (0-based). */
  step: number;
  /** Number of steps in the tutorial when last opened. */
  total: number;
  /** Steps the learner has opened. */
  seen: number[];
  /** "Find it" exercises solved, by index. */
  found: Record<string, boolean>;
  /** Quiz answers: question index → choice id. */
  answers: Record<string, string>;
  /** ISO time the learner marked the tutorial complete. */
  completed?: string;
  score?: number;
  outOf?: number;
}

const KEY = 'electrodex:dex-progress';

export function loadProgress(): Record<string, TutorialProgress> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function saveProgress(all: Record<string, TutorialProgress>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* private mode or full: progress is simply not kept */
  }
}
