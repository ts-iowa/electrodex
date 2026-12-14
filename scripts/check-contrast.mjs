#!/usr/bin/env node
/**
 * Checks WCAG 2.2 contrast of the text colours in src/styles/tokens.css against the backgrounds
 * each one is used on, in both chrome skins and both tracing displays. Text needs 4.5:1. Run: node scripts/check-contrast.mjs
 */
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

function block(selector) {
  const i = css.indexOf(selector);
  const start = css.indexOf('{', i);
  const end = css.indexOf('}', start);
  const vars = {};
  for (const m of css.slice(start, end).matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) vars[m[1]] = m[2];
  return vars;
}

const lum = (h) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const REGIONS = [
  'frontal-l', 'frontal-r', 'central-l', 'central-r', 'temporal-l', 'temporal-r',
  'parietal-l', 'parietal-r', 'occipital-l', 'occipital-r', 'midline',
];
/** Chrome text: [text colour, backgrounds it appears on], checked in each skin. */
const CHROME = [
  ['ink', ['face', 'face-2', 'field', 'note-bg']],
  ['ink-2', ['face', 'face-2', 'field']],
  ['link', ['face', 'field']],
  ['mark', ['face', 'field']],
  ['on-mark', ['mark']],
  ['title-ink', ['title-bg']],
  ['desk-ink', ['desk', 'desk-dot']],
  ['select-ink', ['select-bg']],
];
/** Tracing text and lines, checked in each tracing display. */
const TRACING = [
  ['trace', ['viewer-bg']],
  ['trace-highlight', ['viewer-bg']],
  ['trace-mark', ['viewer-bg']],
  ['on-trace-mark', ['trace-mark']],
  ['trace-event', ['viewer-bg']],
  ['on-trace-event', ['trace-event']],
  ...['violet', 'blue', 'teal', 'orange', 'pink', 'slate'].flatMap((c) => [[`evc-${c}`, ['viewer-bg']], [`on-evc-${c}`, [`evc-${c}`]]]),
  ...REGIONS.map((r) => [r, ['viewer-bg']]),
];

let failures = 0;
const SETS = [
  ['Day shift (chrome)', "[data-theme='day']", CHROME],
  ['Night shift (chrome)', "[data-theme='night']", CHROME],
  ['Tracing: black on white', "[data-trace='paper']", TRACING],
  ['Tracing: green on black', "[data-trace='phosphor']", TRACING],
];
for (const [name, sel, pairs] of SETS) {
  const v = block(sel);
  console.log(`\n${name}`);
  for (const [t, bgs] of pairs) {
    if (!v[t]) {
      failures++;
      console.log(`  FAIL --${t} is missing`);
      continue;
    }
    const scored = bgs.filter((b) => v[b]).map((b) => [b, ratio(v[t], v[b])]);
    const [worstBg, worst] = scored.reduce((a, b) => (b[1] < a[1] ? b : a));
    const ok = worst >= 4.5;
    if (!ok) failures++;
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} --${t.padEnd(16)} ${v[t]}  worst ${worst.toFixed(2)}:1 on --${worstBg}`);
  }
}
if (failures) {
  console.error(`\n${failures} colour(s) below 4.5:1.`);
  process.exit(1);
}
console.log('\nAll text colours meet WCAG AA (4.5:1).');
