/**
 * Reading Station layout: which panels are open, where they are docked, and in what order.
 * Pure functions (no DOM) so they can be unit-tested; the station stores the result in
 * localStorage under `LAYOUT_KEY`.
 *
 * Side panels (head map, cursor readout, marks) dock in a rail on the left or right of the tracing;
 * the FFT spectrogram docks in a strip above or below it. A panel in no dock is closed.
 */

export type PanelId = 'headmap' | 'cursor' | 'events' | 'spectrogram';
export type Dock = 'left' | 'right' | 'top' | 'bottom';
export type FftMode = 'merged' | 'split';

export interface StationLayout {
  docks: Record<Dock, PanelId[]>;
  /** Show the toolbar. */
  toolbar: boolean;
  /** FFT spectrogram: global (one row, both hemispheres averaged) or hemispheric (L and R rows). */
  fft: FftMode;
}

export const PANELS: PanelId[] = ['headmap', 'cursor', 'events', 'spectrogram'];
export const DOCKS: Dock[] = ['left', 'right', 'top', 'bottom'];

export const PANEL_LABEL: Record<PanelId, string> = {
  headmap: 'Head map',
  cursor: 'Cursor readout',
  events: 'Marks',
  spectrogram: 'FFT spectrogram',
};

/** Where each panel may go. */
export const PANEL_DOCKS: Record<PanelId, Dock[]> = {
  headmap: ['left', 'right'],
  cursor: ['left', 'right'],
  events: ['right', 'left'],
  spectrogram: ['top', 'bottom'],
};

export const DOCK_LABEL: Record<Dock, string> = { left: 'left side', right: 'right side', top: 'top', bottom: 'bottom' };

const make = (docks: Partial<Record<Dock, PanelId[]>>, rest: Partial<StationLayout> = {}): StationLayout => ({
  docks: { left: [], right: [], top: [], bottom: [], ...docks },
  toolbar: true,
  fft: 'merged',
  ...rest,
});

export interface Preset {
  id: string;
  label: string;
  layout: StationLayout;
}

export const PRESETS: Preset[] = [
  { id: 'review', label: 'Review (default)', layout: make({ left: ['events'], right: ['headmap', 'cursor'], bottom: ['spectrogram'] }) },
  { id: 'tracing', label: 'Tracing only', layout: make({}) },
  { id: 'left', label: 'Panels left, FFT on top', layout: make({ left: ['headmap', 'cursor'], top: ['spectrogram'] }) },
  { id: 'spectral', label: 'Spectral review (hemispheric FFT)', layout: make({ right: ['cursor'], bottom: ['spectrogram'] }, { fft: 'split' }) },
];

export const DEFAULT_LAYOUT = PRESETS[0].layout;

/** The default before the Marks panel joined it (Dec 2026): a layout still equal to it moves on. */
const OLD_DEFAULT = make({ right: ['headmap', 'cursor'], bottom: ['spectrogram'] });

export function clone(l: StationLayout): StationLayout {
  return { ...l, docks: { left: [...l.docks.left], right: [...l.docks.right], top: [...l.docks.top], bottom: [...l.docks.bottom] } };
}

export function dockOf(l: StationLayout, id: PanelId): Dock | null {
  for (const d of DOCKS) if (l.docks[d].includes(id)) return d;
  return null;
}

export const isOpen = (l: StationLayout, id: PanelId) => dockOf(l, id) !== null;

/** Move a panel to `dock` at `index` (default: the end). Panels refuse docks they do not fit. */
export function movePanel(l: StationLayout, id: PanelId, dock: Dock, index?: number): StationLayout {
  if (!PANEL_DOCKS[id].includes(dock)) return l;
  const next = clone(l);
  for (const d of DOCKS) next.docks[d] = next.docks[d].filter((p) => p !== id);
  const list = next.docks[dock];
  const at = index === undefined ? list.length : Math.max(0, Math.min(list.length, index));
  list.splice(at, 0, id);
  return next;
}

export function closePanel(l: StationLayout, id: PanelId): StationLayout {
  const next = clone(l);
  for (const d of DOCKS) next.docks[d] = next.docks[d].filter((p) => p !== id);
  return next;
}

/** Reopen a closed panel where the default layout keeps it (at the end of that dock). */
export function openPanel(l: StationLayout, id: PanelId): StationLayout {
  if (isOpen(l, id)) return l;
  return movePanel(l, id, dockOf(DEFAULT_LAYOUT, id) ?? PANEL_DOCKS[id][0]);
}

/** Move a panel one place up (-1) or down (+1) within its dock. */
export function shiftPanel(l: StationLayout, id: PanelId, delta: -1 | 1): StationLayout {
  const dock = dockOf(l, id);
  if (!dock) return l;
  const i = l.docks[dock].indexOf(id);
  const j = i + delta;
  if (j < 0 || j >= l.docks[dock].length) return l;
  return movePanel(l, id, dock, j);
}

/** The other dock on the same axis: left ↔ right, top ↔ bottom. */
export function oppositeDock(d: Dock): Dock {
  return ({ left: 'right', right: 'left', top: 'bottom', bottom: 'top' } as const)[d];
}

export function sameLayout(a: StationLayout, b: StationLayout): boolean {
  return (
    a.toolbar === b.toolbar &&
    a.fft === b.fft &&
    DOCKS.every((d) => a.docks[d].length === b.docks[d].length && a.docks[d].every((p, i) => p === b.docks[d][i]))
  );
}

export function matchPreset(l: StationLayout): string | null {
  return PRESETS.find((p) => sameLayout(p.layout, l))?.id ?? null;
}

/** Turn anything read from storage into a valid layout (unknown or repeated panels dropped). */
export function sanitize(raw: unknown): StationLayout | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<StationLayout>;
  if (!r.docks || typeof r.docks !== 'object') return null;
  const out = make({});
  const seen = new Set<PanelId>();
  for (const d of DOCKS) {
    const list = Array.isArray((r.docks as any)[d]) ? ((r.docks as any)[d] as unknown[]) : [];
    for (const p of list) {
      if (typeof p !== 'string' || !PANELS.includes(p as PanelId) || seen.has(p as PanelId)) continue;
      if (!PANEL_DOCKS[p as PanelId].includes(d)) continue;
      seen.add(p as PanelId);
      out.docks[d].push(p as PanelId);
    }
  }
  if (typeof r.toolbar === 'boolean') out.toolbar = r.toolbar;
  if (r.fft === 'split' || r.fft === 'merged') out.fft = r.fft;
  return out;
}

export const LAYOUT_KEY = 'electrodex:layout';

export interface StoredLayouts {
  current: StationLayout;
  /** The visitor's own saved layout ("My layout"), if any. */
  mine: StationLayout | null;
}

export function readLayouts(json: string | null): StoredLayouts {
  try {
    const raw = JSON.parse(json || '{}');
    const current = sanitize(raw.current);
    return { current: current && !sameLayout(current, OLD_DEFAULT) ? current : clone(DEFAULT_LAYOUT), mine: sanitize(raw.mine) };
  } catch {
    return { current: clone(DEFAULT_LAYOUT), mine: null };
  }
}
