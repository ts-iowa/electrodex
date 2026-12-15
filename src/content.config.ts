/**
 * Astro content collections. The detailed, plain-English checks live in
 * scripts/validate-content.mjs (run before every build); these schemas only describe the
 * shape the pages rely on.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const reviewFields = {
  author: z.string(),
  reviewer: z.string().optional().nullable(),
  reviewed: z.boolean(),
  review_date: z.union([z.string(), z.date()]).optional().nullable(),
  references: z.array(z.string()),
};

/** A stretch of engine output drawn in a tutorial: a few channels for a few seconds. */
const figure = {
  scenario: z.string(),
  seed: z.number().int(),
  montage: z.string().optional(),
  start: z.number(),
  seconds: z.number().optional(),
  channels: z.array(z.string()).optional(),
  sensitivity: z.number().optional(),
  lff: z.number().optional(),
  hff: z.number().optional(),
  notes: z.boolean().optional(),
  mark_patterns: z.array(z.string()).optional(),
};
const mark = z.object({ start: z.number(), end: z.number(), label: z.string(), channels: z.array(z.string()).optional() });

/** A labelled example: the marks are shown, with what to notice. */
const tutorialExample = z.object({
  title: z.string(),
  caption: z.string(),
  ...figure,
  marks: z.union([z.literal('auto'), z.array(mark)]).default('auto'),
  notice: z.array(z.string()).default([]),
});

/** One side of a "tell them apart" comparison: a labelled tracing of one of the two patterns. */
const comparePanel = z.object({
  label: z.string(),
  caption: z.string(),
  ...figure,
  marks: z.union([z.literal('auto'), z.array(mark)]).default('auto'),
  /** Engine pattern for `marks: auto` (default: the page's pattern for `this`, `against` for `that`). */
  pattern: z.string().optional(),
});

/** "Tell them apart": this pattern beside a look-alike that is often mistaken for it. */
const compare = z.object({
  title: z.string(),
  /** Dex id of the look-alike. */
  against: z.string(),
  intro: z.string().optional(),
  this: comparePanel,
  that: comparePanel,
  differences: z.array(z.object({ feature: z.string(), this: z.string(), that: z.string() })),
  takeaway: z.string().optional(),
});

/** "Your turn": find the pattern on the tracing by clicking it. */
const identify = z.object({
  title: z.string().optional(),
  prompt: z.string(),
  ...figure,
  target: z.object({ pattern: z.string().optional(), spans: z.array(mark).optional() }).optional(),
  find: z.enum(['one', 'all']).default('one'),
  hint: z.string().optional(),
  explanation: z.string(),
});

const quizItem = z.object({
  stem: z.string(),
  tracing: z.object({ ...figure, marks: z.array(mark).optional() }).optional(),
  choices: z.array(z.object({ id: z.string(), text: z.string(), correct: z.boolean().optional(), why_not: z.string().optional() })),
  explanation: z.string(),
});

const atlas = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/atlas' }),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    summary: z.string(),
    significance: z.enum(['normal', 'benign-variant', 'artifact', 'abnormal']),
    stats: z.object({
      frequency: z.string(),
      location: z.string(),
      state: z.union([z.string(), z.array(z.string())]),
      age: z.string(),
      prevalence: z.string(),
    }),
    confused_with: z.array(z.string()).default([]),
    objectives: z.array(z.string()).default([]),
    examples: z.array(tutorialExample).default([]),
    compare: z.array(compare).default([]),
    identify: z.array(identify).default([]),
    quiz: z.array(quizItem).default([]),
    ...reviewFields,
  }),
});

const questions = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/questions' }),
  schema: z.object({
    id: z.string(),
    version: z.number().int(),
    tier: z.enum(['resident', 'fellow']),
    modes: z.array(z.enum(['name-that-pattern', 'exam'])),
    pattern: z.string(),
    atlas: z.string().optional(),
    tracing: z.object({
      source: z.enum(['synthetic', 'clip']),
      scenario: z.string().optional(),
      seed: z.number().int().optional(),
      engine_version: z.union([z.string(), z.number()]).optional(),
      montage: z.string().optional(),
      start: z.number().optional(),
      timebase: z.number().optional(),
      clip: z.string().optional(),
    }),
    stem: z.string(),
    choices: z.array(z.object({ id: z.string(), text: z.string(), correct: z.boolean().optional(), why_not: z.string().optional() })),
    takeaway: z.string(),
    explanation: z.string(),
    reveal: z
      .array(z.object({ start: z.number(), end: z.number(), label: z.string(), channels: z.array(z.string()).optional() }))
      .default([]),
    ...reviewFields,
  }),
});


export const collections = { atlas, questions };
