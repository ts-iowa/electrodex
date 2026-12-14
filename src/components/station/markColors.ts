/**
 * Colours a mark can have. Each is a set of tokens in tokens.css for both tracing displays
 * (--evc-{id}, --evc-{id}-soft, --on-evc-{id}); violet is the default --trace-event.
 */
export const MARK_COLORS = [
  { id: 'violet', name: 'Violet' },
  { id: 'blue', name: 'Blue' },
  { id: 'teal', name: 'Teal' },
  { id: 'orange', name: 'Orange' },
  { id: 'pink', name: 'Pink' },
  { id: 'slate', name: 'Grey' },
] as const;

export type MarkColor = (typeof MARK_COLORS)[number]['id'];

export const isMarkColor = (v: unknown): v is MarkColor => MARK_COLORS.some((c) => c.id === v);

export const markColorName = (c?: MarkColor) => MARK_COLORS.find((x) => x.id === (c ?? 'violet'))!.name;

/**
 * CSS variables that recolour a mark's element (chip, tick, list item) and what is inside it.
 * Violet is the inherited default; `always` sets it anyway (a swatch inside a recoloured editor).
 */
export function markColorStyle(c?: MarkColor, always = false): Record<string, string> {
  if (!c || (c === 'violet' && !always)) return {};
  return {
    '--trace-event': `var(--evc-${c})`,
    '--trace-event-soft': `var(--evc-${c}-soft)`,
    '--on-trace-event': `var(--on-evc-${c})`,
  };
}

/** The token holding a mark's colour, for the canvas. */
export const markColorVar = (c?: MarkColor) => (!c || c === 'violet' ? '--trace-event' : `--evc-${c}`);
