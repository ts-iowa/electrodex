#!/usr/bin/env node
/**
 * Checks WCAG 2.2 contrast of the text colours in src/styles/tokens.css against each theme's
 * backgrounds. Text tokens need 4.5:1. Run: node scripts/check-contrast.mjs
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

const TEXT = [
  'ink', 'ink-2', 'mark', 'focus', 'trace',
  'frontal-l', 'frontal-r', 'central-l', 'central-r', 'temporal-l', 'temporal-r',
  'parietal-l', 'parietal-r', 'occipital-l', 'occipital-r', 'midline',
];
const BACKGROUNDS = ['bg', 'surface', 'surface-2', 'viewer-bg'];

let failures = 0;
for (const [name, sel] of [['Paper', "[data-theme='paper']"], ['Reading Room', "[data-theme='reading-room']"]]) {
  const v = block(sel);
  console.log(`\n${name}`);
  for (const t of TEXT) {
    if (!v[t]) continue;
    const worst = Math.min(...BACKGROUNDS.filter((b) => v[b]).map((b) => ratio(v[t], v[b])));
    const ok = worst >= 4.5;
    if (!ok) failures++;
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} --${t.padEnd(12)} ${v[t]}  worst ${worst.toFixed(2)}:1`);
  }
}
if (failures) {
  console.error(`\n${failures} colour(s) below 4.5:1.`);
  process.exit(1);
}
console.log('\nAll text colours meet WCAG AA (4.5:1).');
