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

const example = z.object({
  caption: z.string(),
  scenario: z.string(),
  seed: z.number().int(),
  montage: z.string().optional(),
  start: z.number().optional(),
  timebase: z.number().optional(),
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
    examples: z.array(example).default([]),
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
