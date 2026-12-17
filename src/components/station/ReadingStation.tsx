import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { SignalClient, type RecordingInfo } from '../../engine/client';
import { HFF_OPTIONS, LFF_OPTIONS, NOTCH_OPTIONS, type FilterSettings } from '../../engine/filters';
import { MONTAGES, buildMontage, type CustomMontage, type Montage } from '../../engine/montage';
import MontageEditor from './MontageEditor';
import { MONTAGES_KEY, loadCustomMontages, readCustomMontages, saveCustomMontages } from './custom-montages';
import type { Derived } from '../../engine/pipeline';
import { SCENARIOS } from '../../engine/scenarios';
import { measure, MIN_FREQ_SECONDS } from '../../engine/measure';
import { STATE_LABELS, type State } from '../../engine/timeline';
import HeadMap from './HeadMap';
import { montageOverlay } from './montage-map';
import Menubar, { type Menu } from './Menubar';
import { iconRects } from '../../lib/pixel-icons';
import { getTrace, setTrace, TRACE_LABEL, type TraceDisplay } from '../../lib/display';
import { electrodeName, regionVar, relabel, type LabelStyle } from './regions';
import Spectrogram, { FftModeSwitch } from './Spectrogram';
import JumpBar, { type JumpEvent } from './JumpBar';
import CasePanel, { type StationCase, type StationCases } from './CasePanel';
import { loadCaseResult } from '../../lib/case-results';
import EventBar from './EventBar';
import DockPanel, { type PanelAction } from './DockPanel';
import {
  DEFAULT_LAYOUT,
  DOCK_LABEL,
  LAYOUT_KEY,
  PANELS,
  PANEL_DOCKS,
  PANEL_LABEL,
  PRESETS,
  clone,
  closePanel,
  dockOf,
  isOpen,
  matchPreset,
  movePanel,
  openPanel,
  oppositeDock,
  readLayouts,
  sameLayout,
  setRailWidth,
  shiftPanel,
  RAIL_W,
  type Dock,
  type FftMode,
  type PanelId,
  type StationLayout,
  type StoredLayouts,
} from './layout';
import { AUX_GAIN, EVENTS_H, PX_PER_MM, RULER_H, STAMP_H, drawCursor, drawTraces, layoutRows, type Layout } from './render';
import { clockAt, fmtClock, fmtDate, isoLocal, recordingStart } from '../../lib/clock';
import { MARK_COLORS, isMarkColor, markColorName, markColorStyle, type MarkColor } from './markColors';
import { SPIKE_THRESHOLDS, describeDetection, type SpikeSensitivity } from '../../engine/spike-detect';

type MarkSortKey = 'color' | 'name' | 'comment' | 'time';
const MARK_COLUMNS: Array<[MarkSortKey, string]> = [['color', 'Colour'], ['name', 'Name'], ['comment', 'Comment'], ['time', 'Time']];
interface MarkRow {
  kind: 'mark' | 'note' | 'spike';
  id: string;
  t: number;
  name: string;
  comment: string;
  color?: MarkColor;
}

export const SENSITIVITIES = [1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 100];
export const TIMEBASES = [10, 15, 20, 30];
/** Paper speeds (mm/s): the page then holds as many seconds as fit the tracing's width. */
export const SPEEDS = [15, 30, 60];

interface Settings {
  scenario: string;
  seed: number;
  montage: string;
  sensitivity: number;
  timebase: number;
  /** Timebase as paper speed (mm/s) instead of seconds per page. */
  paperMode: boolean;
  /** mm/s, used when paperMode is on. */
  speed: number;
  filters: FilterSettings;
  labels: LabelStyle;
  reveal: boolean;
  field: boolean;
  /** 0.2 s time-grid lines (off by default: 1 s lines only). */
  fineGrid: boolean;
  /** Horizontal amplitude lines every 5 mm (off by default). */
  ampGrid: boolean;
  /** Draw the montage's derivations and references on the head map. */
  mapMontage: boolean;
  /** Show the spike detector's findings (tracing, event strip, jump bar and marks list). */
  spikes: boolean;
  spikeSensitivity: SpikeSensitivity;
}

const SPIKE_SENSITIVITIES: Array<{ id: SpikeSensitivity; label: string }> = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];
const isSpikeSensitivity = (v: unknown): v is SpikeSensitivity => SPIKE_SENSITIVITIES.some((x) => x.id === v);

const DEFAULTS: Settings = {
  scenario: 'routine-adult',
  seed: 1020,
  montage: 'longitudinal-bipolar',
  sensitivity: 7,
  timebase: 15,
  paperMode: false,
  speed: 30,
  filters: { lff: 1, hff: 70, notch: 0 },
  labels: 'acns',
  reveal: false,
  field: true,
  fineGrid: false,
  ampGrid: false,
  mapMontage: true,
  spikes: true,
  spikeSensitivity: 'medium',
};

const STORE = 'electrodex:station';
/** Bump when a default changes, so saved copies of the old default are not kept. */
const STORE_VERSION = 2;

const sameWidths = (a: StationLayout, b: StationLayout) => a.widths.left === b.widths.left && a.widths.right === b.widths.right;

/** A montage's name for the toolbar picker: without a trailing note such as the line colours. */
const pickerName = (label: string) => (/double banana/.test(label) ? label : label.replace(/ \([^)]*\)$/, ''));

function loadSettings(customs: CustomMontage[]): { s: Settings; t: number } {
  const known = (id: string | null) => !!id && (MONTAGES.some((m) => m.id === id) || customs.some((m) => m.id === id));
  let s = { ...DEFAULTS, filters: { ...DEFAULTS.filters } };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    // Version 1 saved the old 10 s timebase default; keep the rest of those preferences.
    const keys: (keyof Settings)[] = ['montage', 'sensitivity', 'labels', 'reveal', 'field', 'fineGrid', 'ampGrid', 'paperMode', 'speed', 'mapMontage', 'spikes', 'spikeSensitivity'];
    if (saved.v === STORE_VERSION) keys.push('timebase');
    s = { ...s, ...pick(saved, keys) };
    if (saved.filters) s.filters = { ...s.filters, ...saved.filters };
  } catch {}
  // The dropdowns can only show listed values.
  if (!SENSITIVITIES.includes(s.sensitivity)) s.sensitivity = DEFAULTS.sensitivity;
  if (!TIMEBASES.includes(s.timebase)) s.timebase = DEFAULTS.timebase;
  if (!SPEEDS.includes(s.speed)) s.speed = DEFAULTS.speed;
  if (!isSpikeSensitivity(s.spikeSensitivity)) s.spikeSensitivity = DEFAULTS.spikeSensitivity;
  if (typeof s.spikes !== 'boolean') s.spikes = DEFAULTS.spikes;
  // A custom montage deleted (or made in another browser) falls back to the default.
  if (!known(s.montage)) s.montage = DEFAULTS.montage;
  // Deep links (for teaching conferences) override saved preferences.
  const q = new URLSearchParams(location.search);
  if (q.get('scenario') && SCENARIOS.some((x) => x.id === q.get('scenario'))) s.scenario = q.get('scenario')!;
  if (q.get('seed') && /^\d+$/.test(q.get('seed')!)) s.seed = Number(q.get('seed'));
  if (known(q.get('montage'))) s.montage = q.get('montage')!;
  const t = Number(q.get('t'));
  return { s, t: Number.isFinite(t) && t > 0 ? t : 0 };
}

function pick<T extends object>(o: any, keys: (keyof T)[]): Partial<T> {
  const out: any = {};
  for (const k of keys) if (o && o[k] !== undefined) out[k] = o[k];
  return out;
}

/* ---------- marks: the reader's own annotations, kept per recording (scenario + seed) ---------- */
type ReviewEvent = JumpEvent;
const eventKey = (scenario: string, seed: number) => `electrodex:marks:${scenario}:${seed}`;
/** Where marks were kept before they were called marks (read once, then moved). */
const oldEventKey = (scenario: string, seed: number) => `electrodex:events:${scenario}:${seed}`;
/** Suggested mark names (any text can be typed). */
const EVENT_NAMES = ['Review', 'Spike', 'Sharp wave', 'Spike and wave', 'Seizure onset', 'Seizure end', 'Artifact', 'Eyes open', 'Eyes closed', 'Arousal', 'Teaching point'];

function readEvents(key: string, oldKey?: string): ReviewEvent[] {
  try {
    let stored = localStorage.getItem(key);
    if (stored === null && oldKey) {
      stored = localStorage.getItem(oldKey);
      localStorage.removeItem(oldKey);
    }
    const raw = JSON.parse(stored || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((e) => e && typeof e.id === 'string' && Number.isFinite(e.t) && e.t >= 0 && typeof e.label === 'string')
      .map((e) => ({
        id: e.id,
        t: e.t,
        label: e.label.slice(0, 80),
        ...(typeof e.note === 'string' && e.note ? { note: e.note.slice(0, NOTE_MAX) } : {}),
        ...(isMarkColor(e.color) && e.color !== 'violet' ? { color: e.color } : {}),
      }))
      .sort((a, b) => a.t - b.t);
  } catch {
    return [];
  }
}

/** The colour new marks get: the last one picked, kept across recordings. */
const MARK_COLOR_KEY = 'electrodex:mark-color';
function readMarkColor(): MarkColor {
  try {
    const v = localStorage.getItem(MARK_COLOR_KEY);
    return isMarkColor(v) ? v : 'violet';
  } catch {
    return 'violet';
  }
}

/** Longest comment kept on a mark (characters). */
const NOTE_MAX = 500;

/** How near (CSS px) the pointer must be to a mark's line to pick it. */
const MARK_HIT_PX = 6;

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const hz = (v: number) => (v === 0 ? 'Off' : `${v} Hz`);
/** Montages are grouped in the Montage menu as bipolar or referential (average and Laplacian included). */
const isReferential = (m: Montage) => m.id.startsWith('referential') || m.id === 'average' || m.id === 'laplacian';

export default function ReadingStation({ cases }: { cases?: StationCases } = {}) {
  const [ready, setReady] = useState(false);
  // Review case (station/?case=<tutorial id>): a fixed recording, the report panel, and Reveal
  // held back until the report has been submitted once.
  const [kase, setKase] = useState<StationCase | null>(null);
  const [caseOpen, setCaseOpen] = useState(true);
  const [caseAttempted, setCaseAttempted] = useState(false);
  // Marks placed from a find task get that task's name.
  const [markLabel, setMarkLabel] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  // A time (s) on the page being read: the page shown is the one containing it, so a new page
  // length (timebase, paper speed, window width) keeps the reader at the same place.
  const [anchor, setAnchor] = useState(0);
  const [info, setInfo] = useState<RecordingInfo | null>(null);
  const [derived, setDerived] = useState<Derived | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoverRow, setHoverRow] = useState<number | null>(null);
  const [pinnedRow, setPinnedRow] = useState<number | null>(null);
  const [hoverElectrode, setHoverElectrode] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ x: number; t: number } | null>(null);
  const [help, setHelp] = useState(false);
  const [guide, setGuide] = useState(false);
  // Custom montages (kept in this browser) and the editor: null when closed, else the montage it opens on.
  const [customs, setCustoms] = useState<CustomMontage[]>([]);
  const [editor, setEditor] = useState<{ start: string | null } | null>(null);
  // Measure box: drag over the tracing (Measure tool on, or Shift+drag). Times in s, y in px.
  const [measureMode, setMeasureMode] = useState(false);
  // Mark placing: the next click on the tracing drops a mark there.
  const [markMode, setMarkMode] = useState(false);
  const [newColor, setNewColor] = useState<MarkColor>('violet');
  useEffect(() => setNewColor(readMarkColor()), []);
  // Marks of the recording on screen; `key` says which recording they belong to.
  const [ev, setEv] = useState<{ key: string; list: ReviewEvent[] }>({ key: '', list: [] });
  const events = ev.list;
  // Undo / redo: earlier and later versions of the list (adds, deletes, moves), per recording.
  const [hist, setHist] = useState<{ key: string; undo: ReviewEvent[][]; redo: ReviewEvent[][] }>({ key: '', undo: [], redo: [] });
  // The selected mark (outlined; Delete removes it) and the one whose editor is open.
  const [selMark, setSelMark] = useState<string | null>(null);
  const [editMark, setEditMark] = useState<string | null>(null);
  // A short note after a change, with Undo.
  const [toast, setToast] = useState<{ msg: string; n: number } | null>(null);
  const [box, setBox] = useState<{ ta: number; tb: number; ya: number; yb: number } | null>(null);
  const [boxDrag, setBoxDrag] = useState(false);
  const suppressClick = useRef(false);
  const [announce, setAnnounce] = useState('');
  // Panel layout (docks, presets, "My layout"), kept in localStorage.
  const [layouts, setLayouts] = useState<StoredLayouts>({ current: clone(DEFAULT_LAYOUT), mine: null });
  const [dragging, setDragging] = useState<PanelId | null>(null);
  const focusAfter = useRef<{ id: PanelId; act: PanelAction } | null>(null);
  const [size, setSize] = useState({ w: 900, h: 560 });
  // Height of the tracing area that makes the station meet the page footer (measured).
  const [fitH, setFitH] = useState<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [themeTick, setThemeTick] = useState(0);

  const client = useRef<SignalClient | null>(null);
  const traceCanvas = useRef<HTMLCanvasElement>(null);
  const overlayCanvas = useRef<HTMLCanvasElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const s = settings;
  const update = (patch: Partial<Settings>, say?: string) => {
    setSettings((prev) => ({ ...prev, ...patch, filters: { ...prev.filters, ...(patch.filters ?? {}) } }));
    if (say) setAnnounce(say);
  };
  const L = layouts.current;
  const setLayout = (next: StationLayout, say?: string) => {
    setLayouts((p) => ({ ...p, current: next }));
    if (say) setAnnounce(say);
  };
  const preset = matchPreset(L);
  // In a review case the ground truth stays hidden until the report has been submitted once.
  const revealAllowed = !kase || caseAttempted;
  const revealOn = s.reveal && revealAllowed;
  const toggleReveal = () => {
    if (!revealAllowed) return setAnnounce('Reveal opens once you have submitted your report');
    update({ reveal: !revealOn }, revealOn ? 'Reveal off' : 'Reveal on');
  };
  // Spike detections: in a review case they would point at the transients to be found, so they
  // too wait for the report.
  const spikesAllowed = revealAllowed;
  const spikesOn = s.spikes && spikesAllowed;
  const toggleSpikes = () => {
    if (!spikesAllowed) return setAnnounce('Spike detections show once you have submitted your report');
    update({ spikes: !spikesOn }, spikesOn ? 'Spike detections hidden' : 'Spike detections shown');
  };
  const allSpikes = useMemo(
    () =>
      (info?.spikes ?? []).map((d, i) => ({
        ...d,
        id: `spike-${i}`,
        label: 'Spike',
        note: describeDetection(d),
      })),
    [info],
  );
  const spikes = useMemo(
    () => (spikesOn ? allSpikes.filter((d) => d.score >= SPIKE_THRESHOLDS[s.spikeSensitivity]) : []),
    [allSpikes, spikesOn, s.spikeSensitivity],
  );
  const spikeCount = useMemo(() => allSpikes.filter((d) => d.score >= SPIKE_THRESHOLDS[s.spikeSensitivity]).length, [allSpikes, s.spikeSensitivity]);

  /* ---------- lifecycle ---------- */
  useEffect(() => {
    try {
      setLayouts(readLayouts(localStorage.getItem(LAYOUT_KEY)));
    } catch {}
    const mine = loadCustomMontages();
    setCustoms(mine);
    const { s: loaded, t } = loadSettings(mine);
    const caseId = new URLSearchParams(location.search).get('case');
    const found = caseId ? cases?.cases.find((c) => c.id === caseId) : undefined;
    if (found) {
      loaded.scenario = found.scenario;
      loaded.seed = found.seed;
      setKase(found);
      setCaseAttempted((loadCaseResult(found.id).attempts ?? 0) > 0);
    }
    setSettings(loaded);
    setAnchor(t);
    client.current = new SignalClient();
    setReady(true);
    const onTheme = () => setThemeTick((x) => x + 1);
    window.addEventListener('electrodex:theme', onTheme);
    // The canvas ruler uses the pixel font: redraw once it has loaded.
    document.fonts?.ready.then(onTheme);
    return () => {
      window.removeEventListener('electrodex:theme', onTheme);
      client.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify(layouts));
    } catch {}
  }, [layouts, ready]);

  // Montages edited in another tab.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === MONTAGES_KEY && setCustoms(readCustomMontages(e.newValue));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const allMontages = useMemo<Montage[]>(() => [...MONTAGES, ...customs.map(buildMontage)], [customs]);
  const montage = allMontages.find((m) => m.id === s.montage) ?? MONTAGES[0];
  // The montage on screen was deleted: show the default.
  useEffect(() => {
    if (ready && !allMontages.some((m) => m.id === s.montage)) update({ montage: DEFAULTS.montage });
  }, [ready, allMontages, s.montage]);
  const saveCustoms = (list: CustomMontage[], use?: string) => {
    setCustoms(list);
    saveCustomMontages(list);
    if (use) {
      setPinnedRow(null);
      update({ montage: use }, `Montage: ${list.find((m) => m.id === use)?.label ?? ''}`);
    }
  };

  // After a panel button moves its panel, keep focus on that button (the panel re-mounts in
  // its new dock); if the button is gone or disabled, use the panel's first button; if the
  // panel was closed, go to the View menu, where it can be reopened.
  useLayoutEffect(() => {
    const want = focusAfter.current;
    if (!want) return;
    focusAfter.current = null;
    const root = rootRef.current;
    const bar = root?.querySelector<HTMLElement>(`[data-panel="${want.id}"] .panel__bar`);
    if (!bar) {
      [...(root?.querySelectorAll<HTMLElement>('.mbar__title') ?? [])].find((b) => b.textContent === 'View')?.focus();
      return;
    }
    const exact = bar.querySelector<HTMLButtonElement>(`[data-act="${want.act}"]:not(:disabled)`);
    (exact ?? bar.querySelector<HTMLButtonElement>('button:not(:disabled)'))?.focus();
  }, [layouts]);

  // Persist display preferences.
  useEffect(() => {
    if (!ready) return;
    try {
      const { scenario: _a, seed: _b, ...prefs } = s;
      localStorage.setItem(STORE, JSON.stringify({ ...prefs, v: STORE_VERSION }));
    } catch {}
  }, [ready, s]);

  // Generate the recording when scenario or seed changes.
  useEffect(() => {
    if (!ready || !client.current) return;
    let live = true;
    setBusy(true);
    setError(null);
    client.current
      .generate(s.scenario, s.seed)
      .then((r) => live && (setInfo(r), setDerived(null)))
      .catch((e) => live && setError(String(e.message || e)));
    return () => {
      live = false;
    };
  }, [ready, s.scenario, s.seed]);

  // Marks: load the recording's own list when it changes; save every edit.
  useEffect(() => {
    if (!ready) return;
    const key = eventKey(s.scenario, s.seed);
    if (ev.key !== key) {
      setEv({ key, list: readEvents(key, oldEventKey(s.scenario, s.seed)) });
      setHist({ key, undo: [], redo: [] });
      setSelMark(null);
      setEditMark(null);
      setToast(null);
    }
  }, [ready, s.scenario, s.seed]);
  useEffect(() => {
    if (!ev.key) return;
    try {
      if (ev.list.length) localStorage.setItem(ev.key, JSON.stringify(ev.list));
      else localStorage.removeItem(ev.key);
    } catch {}
  }, [ev]);

  // Montage + filters (in the worker).
  useEffect(() => {
    if (!info || !client.current) return;
    let live = true;
    setBusy(true);
    client.current
      // Built-in montages go by id; a custom one is sent whole (the worker does not know it).
      .derive(montage.custom ? montage : montage.id, s.filters)
      .then((d) => {
        if (!live) return;
        setDerived(d);
        setBusy(false);
      })
      .catch((e) => live && setError(String(e.message || e)));
    return () => {
      live = false;
    };
  }, [info, montage, s.filters.lff, s.filters.hff, s.filters.notch]);

  // Size the plot to its container.
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      setSize({ w: Math.max(300, Math.floor(r.width)), h: Math.max(380, Math.floor(r.height)) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fill the window: grow the tracing into any space left above the footer, or shrink it if the
  // page scrolls, on any screen size. Re-measured on resize, layout and toolbar changes.
  useLayoutEffect(() => {
    const fit = () => {
      const body = bodyRef.current;
      const root = rootRef.current;
      const main = root?.closest('main');
      if (!body || !root || !main) return;
      const cur = body.getBoundingClientRect().height;
      // <main> stretches to keep the footer at the bottom of the window: any height it has
      // below the station is free space for the tracing.
      const slack = main.getBoundingClientRect().bottom - parseFloat(getComputedStyle(main).paddingBottom) - root.getBoundingClientRect().bottom;
      const overflow = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const target = Math.max(380, Math.floor(cur + slack - overflow));
      if (Math.abs(target - cur) >= 1) setFitH(target);
    };
    let raf = requestAnimationFrame(fit);
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    };
    window.addEventListener('resize', onResize);
    document.fonts?.ready.then(onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [layouts, ready, info, fitH]);

  /* ---------- derived values ---------- */
  const duration = info ? info.n / info.fs : 0;
  // Seconds per page: chosen directly, or as many as fit the tracing's width at the paper speed.
  const secs = s.paperMode ? size.w / (s.speed * PX_PER_MM) : s.timebase;
  const pages = Math.max(1, Math.ceil(duration / secs - 1e-9));
  const safePage = Math.min(Math.floor(anchor / secs + 1e-9), pages - 1);
  const t0 = safePage * secs;

  // Keep the URL shareable (t = page start, which reopens this page).
  useEffect(() => {
    if (!ready) return;
    const at = String(Math.ceil(t0 * 100 - 1e-6) / 100);
    const q = kase
      ? new URLSearchParams({ case: kase.id, montage: s.montage, t: at })
      : new URLSearchParams({ scenario: s.scenario, seed: String(s.seed), montage: s.montage, t: at });
    history.replaceState(null, '', `${location.pathname}?${q}`);
  }, [ready, kase, s.scenario, s.seed, s.montage, t0]);
  const channels = derived?.channels ?? [];
  const layout: Layout = useMemo(() => layoutRows(channels, size.w, size.h), [channels, size.w, size.h]);
  // Wall-clock start: the scenario's start time on the day the recording is viewed.
  const clockStart = useMemo(() => recordingStart(info?.meta.startClock), [info]);
  const activeRow = hoverRow ?? pinnedRow;

  const highlightRows = useMemo(() => {
    const set = new Set<number>();
    if (activeRow !== null) set.add(activeRow);
    if (hoverElectrode) channels.forEach((c, i) => (c.input1.includes(hoverElectrode) || (c.input2.length < 6 && c.input2.includes(hoverElectrode))) && set.add(i));
    return set;
  }, [activeRow, hoverElectrode, channels]);

  const revealAnnotations = useMemo(
    () => (info ? info.annotations.filter((a) => a.sustained || a.end - a.start < 10) : []),
    [info],
  );
  const annotationRows = useMemo(
    () =>
      revealAnnotations.map((a) => {
        const el = new Set(a.electrodes ?? []);
        const rows: number[] = [];
        channels.forEach((c, i) => {
          if (c.aux) return;
          if (c.input1.some((e) => el.has(e)) || (c.input2.length < 6 && c.input2.some((e) => el.has(e)))) rows.push(i);
        });
        return rows;
      }),
    [revealAnnotations, channels],
  );

  const stateAt = useCallback(
    (t: number): State | null => {
      if (!info) return null;
      const seg = info.segments.find((g) => t >= g.start && t < g.end) ?? info.segments[info.segments.length - 1];
      return seg?.state ?? null;
    },
    [info],
  );

  // Sleep/wake stage segments on this page, drawn on the ruler when Reveal is on.
  const pageStages = useMemo(
    () =>
      info && revealOn
        ? info.segments
            .filter((g) => g.end > t0 && g.start < t0 + secs)
            .map((g) => ({ start: g.start, end: g.end, label: STATE_LABELS[g.state] }))
        : null,
    [info, revealOn, t0, secs],
  );

  /** The mark whose line is under the pointer (within a few px), if any. */
  const markHit = useMemo(() => {
    if (!cursor || !layout.width) return null;
    const pxPerSec = layout.width / secs;
    let best: ReviewEvent | null = null;
    let bd = MARK_HIT_PX;
    for (const x of events) {
      if (x.t < t0 - 1e-6 || x.t >= t0 + secs) continue;
      const d = Math.abs((x.t - t0) * pxPerSec - cursor.x);
      if (d <= bd) (bd = d), (best = x);
    }
    return best;
  }, [cursor, events, t0, secs, layout.width]);

  /* ---------- drawing ---------- */
  useEffect(() => {
    const cv = traceCanvas.current;
    if (!cv || !derived || !info) return;
    const id = requestAnimationFrame(() =>
      drawTraces(cv, layout, {
        channels,
        data: derived.data,
        fs: info.fs,
        t0,
        seconds: secs,
        sensitivity: s.sensitivity,
        highlight: highlightRows,
        annotations: revealOn ? revealAnnotations : null,
        annotationRows,
        stages: pageStages,
        fineGrid: s.fineGrid,
        ampGrid: s.ampGrid,
        clockStart,
        events,
        hoverEvent: markHit?.id ?? selMark,
        notes: info.notes,
        spikes,
      }),
    );
    return () => cancelAnimationFrame(id);
  }, [derived, info, layout, t0, secs, s.sensitivity, highlightRows, revealOn, revealAnnotations, annotationRows, pageStages, s.fineGrid, s.ampGrid, clockStart, events, markHit?.id, selMark, themeTick, spikes]);

  useEffect(() => {
    const cv = overlayCanvas.current;
    if (!cv) return;
    const px = (t: number) => ((t - t0) / secs) * layout.width;
    drawCursor(cv, layout, cursor ? cursor.x : null, box ? { x0: px(box.ta), x1: px(box.tb), y0: box.ya, y1: box.yb } : null);
  }, [cursor, layout, themeTick, box, t0, secs]);

  // A measurement belongs to one page and montage.
  useEffect(() => setBox(null), [t0, s.montage, secs]);

  /* ---------- head-map field at the cursor ---------- */
  const field = useMemo(() => {
    if (!s.field || !derived || !info || !cursor || derived.field.length === 0) return null;
    const i = Math.round(cursor.t * info.fs);
    const out: Record<string, number> = {};
    derived.fieldElectrodes.forEach((e, k) => (out[e] = derived.field[k][i] ?? 0));
    return out;
  }, [s.field, derived, info, cursor]);
  // Auto-scale the map to the largest voltage at the cursor (shown in the legend), never below 2 × sensitivity.
  const fieldScale = useMemo(() => {
    const max = field ? Math.max(...Object.values(field).map(Math.abs)) : 0;
    const target = Math.max(2 * s.sensitivity, max);
    const steps = [5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200, 300, 500];
    return steps.find((x) => x >= target) ?? 1000;
  }, [field, s.sensitivity]);

  /* ---------- interaction ---------- */
  const goPage = (p: number) => {
    const np = Math.max(0, Math.min(pages - 1, p));
    setAnchor(np * secs);
    setAnnounce(`Page ${np + 1} of ${pages}, ${fmt(np * secs)} to ${fmt(Math.min(duration, (np + 1) * secs))}`);
  };

  /** Show the page holding time `t` (s). */
  const goTime = (t: number, say?: string) => {
    const tt = Math.max(0, Math.min(duration - 0.001, t));
    setAnchor(tt);
    const p = Math.min(Math.floor(tt / secs + 1e-9), pages - 1);
    setAnnounce(say ?? `Page ${p + 1} of ${pages}, ${fmt(p * secs)} to ${fmt(Math.min(duration, (p + 1) * secs))}`);
  };

  /* ---------- marks ---------- */
  const clockOf = (t: number) => fmtClock(clockAt(clockStart, t));
  // Mark names offered in the mark editor: in a review case, the waveforms to find come first.
  const caseNames = useMemo(() => (kase && cases ? [...new Set([...cases.report.find.map((r) => r.mark), ...EVENT_NAMES])] : EVENT_NAMES), [kase, cases]);
  // A click that placed a mark is not also the first half of a double-click that adds one.
  const lastAdd = useRef(0);
  /** Replace the list, keeping the old one for Undo, and say what happened. */
  const commit = (next: ReviewEvent[], msg: string, undoable = true) => {
    const prev = events;
    setEv((p) => ({ ...p, list: [...next].sort((x, y) => x.t - y.t) }));
    setHist((h) => (h.key === ev.key ? { key: h.key, undo: [...h.undo.slice(-49), prev], redo: [] } : { key: ev.key, undo: [prev], redo: [] }));
    setAnnounce(msg);
    if (undoable) setToast((tt) => ({ msg, n: (tt?.n ?? 0) + 1 }));
    // A button that deleted the last mark is disabled or gone after the redraw; a disabled
    // element gets no key events, so let go of it and Ctrl+Z still reaches the page.
    requestAnimationFrame(() => {
      const a = document.activeElement as HTMLElement | null;
      if (a && a !== document.body && (!a.isConnected || a.matches(':disabled'))) a.blur();
    });
  };
  const addEvent = (t: number) => {
    const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    let n = events.length + 1;
    while (events.some((x) => x.label === `Mark ${n}`)) n++;
    const label = markLabel ?? `Mark ${n}`;
    const at = Math.round(Math.min(duration, Math.max(0, t)) * 100) / 100;
    commit([...events, { id, t: at, label, ...(newColor !== 'violet' ? { color: newColor } : {}) }], `${label} added at ${clockOf(at)}`, false);
    setSelMark(id);
    if (markLabel) {
      // Marking from a find task: stay armed for the next one (Esc or the task's button stops).
      setEditMark(null);
      return;
    }
    setMarkMode(false);
    setEditMark(id);
  };
  /** Arm mark mode with a name (from a review case's find task), or stop. */
  const armMark = (label: string | null) => {
    setMarkLabel(label);
    setMarkMode(!!label);
    if (label) setMeasureMode(false), setBox(null);
    setAnnounce(label ? `Click the tracing to mark ${label}. Escape stops.` : 'Marking stopped');
  };
  const removeEvent = (id: string) => {
    const e = events.find((x) => x.id === id);
    if (!e) return;
    commit(events.filter((x) => x.id !== id), `${e.label || 'Mark'} deleted`);
    if (selMark === id) setSelMark(null);
    if (editMark === id) setEditMark(null);
  };
  const clearEvents = () => {
    if (!events.length) return;
    commit([], `${events.length} mark${events.length > 1 ? 's' : ''} deleted`);
    setSelMark(null);
    setEditMark(null);
  };
  const moveEvent = (id: string, t: number) => {
    const e = events.find((x) => x.id === id);
    if (!e) return;
    const at = Math.round(Math.min(duration, Math.max(0, t)) * 100) / 100;
    if (at === e.t) return;
    commit(events.map((x) => (x.id === id ? { ...x, t: at } : x)), `${e.label || 'Mark'} moved to ${clockOf(at)}`, false);
  };
  const editEvent = (id: string, patch: Partial<Pick<ReviewEvent, 'label' | 'note'>>) =>
    setEv((p) => ({
      ...p,
      list: p.list.map((x) =>
        x.id === id
          ? { ...x, ...(patch.label !== undefined ? { label: patch.label.slice(0, 80) } : {}), ...(patch.note !== undefined ? { note: patch.note.slice(0, NOTE_MAX) } : {}) }
          : x,
      ),
    }));
  /** Recolour a mark (undoable); new marks then get the same colour. */
  const colorEvent = (id: string, color: MarkColor) => {
    const e = events.find((x) => x.id === id);
    if (!e) return;
    setNewColor(color);
    try {
      localStorage.setItem(MARK_COLOR_KEY, color);
    } catch {
      /* private mode: just this session */
    }
    if ((e.color ?? 'violet') === color) return;
    commit(
      events.map((x) => {
        if (x.id !== id) return x;
        const { color: _old, ...rest } = x;
        return color === 'violet' ? rest : { ...rest, color };
      }),
      `${e.label || 'Mark'} is now ${markColorName(color).toLowerCase()}`,
      false,
    );
  };
  const canUndo = hist.key === ev.key && hist.undo.length > 0;
  const canRedo = hist.key === ev.key && hist.redo.length > 0;
  const undoMarks = () => {
    if (!canUndo) return;
    const prev = hist.undo[hist.undo.length - 1];
    setHist((h) => ({ key: h.key, undo: h.undo.slice(0, -1), redo: [...h.redo, events] }));
    setEv((p) => ({ ...p, list: prev }));
    setToast(null);
    setAnnounce('Undone: marks as they were');
  };
  const redoMarks = () => {
    if (!canRedo) return;
    const next = hist.redo[hist.redo.length - 1];
    setHist((h) => ({ key: h.key, undo: [...h.undo, events], redo: h.redo.slice(0, -1) }));
    setEv((p) => ({ ...p, list: next }));
    setAnnounce('Redone');
  };
  const selectEvent = (id: string | null, edit?: boolean) => {
    setSelMark(id);
    if (edit !== undefined) setEditMark(edit ? id : null);
    else if (id !== editMark) setEditMark(null);
  };
  /** Download the marks as a CSV file (clock time, seconds, name, comment, colour). */
  const exportEvents = () => {
    const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = [
      ['time', 'seconds', 'name', 'comment', 'colour'].join(','),
      ...events.map((x) => [clockOf(x.t), x.t.toFixed(2), q(x.label), q(x.note ?? ''), markColorName(x.color).toLowerCase()].join(',')),
    ];
    const url = URL.createObjectURL(new Blob([rows.join('\r\n') + '\r\n'], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `marks-${s.scenario}-${s.seed}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAnnounce(`${events.length} marks exported`);
  };
  /** Previous (-1) or next (+1) mark off this page. */
  const stepEvent = (dir: 1 | -1) => {
    const e = dir > 0 ? events.find((x) => x.t >= t0 + secs - 1e-6) : [...events].reverse().find((x) => x.t < t0 - 1e-6);
    if (!e) return setAnnounce(dir > 0 ? 'No later marks' : 'No earlier marks');
    goTime(e.t, `${e.label} at ${clockOf(e.t)}`);
    selectEvent(e.id);
  };
  // The toast goes after a few seconds.
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(id);
  }, [toast]);
  const toggleMarkMode = () => {
    const on = !markMode;
    setMarkMode(on);
    setMarkLabel(null);
    if (on) setMeasureMode(false), setBox(null);
    setAnnounce(on ? 'Add mark: click the tracing where it is' : 'Add mark cancelled');
  };

  // The montage just chosen, so a second M pressed before the redraw steps on from it.
  const montageNow = useRef(s.montage);
  montageNow.current = s.montage;
  const cycleMontage = (dir: 1 | -1) => {
    const i = allMontages.findIndex((m) => m.id === montageNow.current);
    const m = allMontages[(i + dir + allMontages.length) % allMontages.length];
    montageNow.current = m.id;
    setPinnedRow(null);
    update({ montage: m.id }, `Montage: ${m.label}`);
  };

  const stepSensitivity = (dir: 1 | -1) => {
    // dir +1 = more gain = lower µV/mm
    const i = SENSITIVITIES.indexOf(s.sensitivity);
    const j = Math.max(0, Math.min(SENSITIVITIES.length - 1, (i < 0 ? 4 : i) - dir));
    update({ sensitivity: SENSITIVITIES[j] }, `Sensitivity ${SENSITIVITIES[j]} microvolts per millimetre`);
  };

  const setSensitivity = (v: number) => update({ sensitivity: v }, `Sensitivity ${v} microvolts per millimetre`);

  // Only the page length changes: the page shown is still the one holding the anchor.
  const setTimebase = (tb: number) => (update({ timebase: tb, paperMode: false }, `Timebase ${tb} seconds per page`));
  const setSpeed = (v: number) => (update({ speed: v, paperMode: true }, `Paper speed ${v} millimetres per second`));
  const setPaperMode = (on: boolean) => (
    update({ paperMode: on }, on ? `Paper speed ${s.speed} millimetres per second` : `Timebase ${s.timebase} seconds per page`)
  );
  const cycleTimebase = (dir: 1 | -1) => {
    const list = s.paperMode ? SPEEDS : TIMEBASES;
    const i = list.indexOf(s.paperMode ? s.speed : s.timebase);
    const v = list[(i + dir + list.length) % list.length];
    s.paperMode ? setSpeed(v) : setTimebase(v);
  };

  // Mouse choices in a toolbar dropdown hand the keyboard back to the tracing, so ← → ↑ ↓
  // page and change gain again; a dropdown reached with Tab keeps focus for the keyboard.
  const pointerChoice = useRef(false);
  useEffect(() => {
    const down = () => (pointerChoice.current = true);
    const key = () => (pointerChoice.current = false);
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key, true);
    };
  }, []);
  const chose = (e: Event) => {
    const el = e.currentTarget as HTMLSelectElement;
    if (pointerChoice.current) el.blur();
    return el.value;
  };

  // The window listener is added once and always calls this render's handler, so a key pressed
  // straight after a change (before effects run again) sees the new state.
  const onKeyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      // In a dropdown, ↑ ↓ pick an option but ← → still turn the page.
      const pagingKey = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
      if (target?.tagName === 'SELECT' && !pagingKey) return;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (target?.closest?.('[role="menubar"]')) return;
      // The montage editor has its own keys.
      if (editor) return;
      // Ctrl+Z (Cmd+Z) undoes a change to the marks; Ctrl+Shift+Z or Ctrl+Y redoes it.
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) return void (canUndo && (undoMarks(), e.preventDefault()));
        if ((k === 'z' && e.shiftKey) || k === 'y') return void (canRedo && (redoMarks(), e.preventDefault()));
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      let handled = true;
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
          goPage(safePage + 1);
          break;
        case 'ArrowLeft':
        case 'PageUp':
          goPage(safePage - 1);
          break;
        case 'Home':
          goPage(0);
          break;
        case 'End':
          goPage(pages - 1);
          break;
        case 'ArrowUp':
        case '+':
        case '=':
          stepSensitivity(1);
          break;
        case 'ArrowDown':
        case '-':
        case '_':
          stepSensitivity(-1);
          break;
        case 'm':
          cycleMontage(1);
          break;
        case 'M':
          cycleMontage(-1);
          break;
        case 't':
        case 'T':
          cycleTimebase(e.key === 'T' ? -1 : 1);
          break;
        case 'p':
        case 'P':
          setPaperMode(!s.paperMode);
          break;
        case 'r':
        case 'R':
          toggleReveal();
          break;
        case 'k':
        case 'K':
          toggleSpikes();
          break;
        case 'f':
        case 'F':
          update({ field: !s.field }, s.field ? 'Field map off' : 'Field map on');
          break;
        case 'g':
        case 'G':
          update({ fineGrid: !s.fineGrid }, s.fineGrid ? '0.2 second grid lines off' : '0.2 second grid lines on');
          break;
        case 'h':
        case 'H':
          update({ ampGrid: !s.ampGrid }, s.ampGrid ? 'Amplitude grid lines off' : 'Amplitude grid lines on');
          break;
        case 'n':
        case 'N':
          update({ filters: { ...s.filters, notch: s.filters.notch ? 0 : 60 } }, s.filters.notch ? 'Notch off' : 'Notch 60 hertz');
          break;
        case 'l':
        case 'L':
          update({ labels: s.labels === 'acns' ? 'classic' : 'acns' });
          break;
        case '?':
          setHelp((h) => !h);
          break;
        case 'b':
        case 'B':
          toggleMeasure();
          break;
        case 'e':
        case 'E':
          // Over the tracing: a mark at the pointer. Elsewhere: click the tracing to place it.
          if (cursor) addEvent(cursor.t);
          else toggleMarkMode();
          break;
        case 'Delete':
        case 'Backspace':
          // The selected mark, else the one under the pointer.
          if (selMark && events.some((x) => x.id === selMark)) removeEvent(selMark);
          else if (markHit) removeEvent(markHit.id);
          else handled = false;
          break;
        case '[':
          stepEvent(-1);
          break;
        case ']':
          stepEvent(1);
          break;
        case 'Escape':
          setHelp(false);
          setPinnedRow(null);
          setBox(null);
          setMarkMode(false);
          setMarkLabel(null);
          setEditMark(null);
          setSelMark(null);
          break;
        default:
          handled = false;
      }
      if (handled) e.preventDefault();
    };
    onKeyRef.current = onKey;
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => onKeyRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleMeasure = () => {
    const on = !measureMode;
    setMeasureMode(on);
    if (on) setMarkMode(false);
    if (!on) setBox(null);
    setAnnounce(on ? 'Measure on: drag a box over the tracing to read amplitude and frequency' : 'Measure off');
  };
  const plotPoint = (e: PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
    const y = Math.max(RULER_H, Math.min(r.height, e.clientY - r.top));
    return { x, y, t: Math.min(duration, Math.max(0, t0 + (x / r.width) * secs)) };
  };
  const onPlotDown = (e: PointerEvent) => {
    if (e.button !== 0 || !(measureMode || e.shiftKey) || !derived) return;
    const p = plotPoint(e);
    if (p.y <= RULER_H) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setBoxDrag(true);
    setBox({ ta: p.t, tb: p.t, ya: p.y, yb: p.y });
    e.preventDefault();
  };
  const onPlotUp = () => {
    if (!boxDrag) return;
    setBoxDrag(false);
    suppressClick.current = true;
    // A click without a drag clears the box.
    setBox((b) => (b && Math.abs(b.tb - b.ta) * (layout.width / secs) < 4 && Math.abs(b.yb - b.ya) < 4 ? null : b));
  };

  const onPlotMove = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const t = t0 + (x / r.width) * secs;
    setCursor({ x, t: Math.min(duration - 1 / 256, Math.max(0, t)) });
    if (boxDrag) {
      const p = plotPoint(e);
      setBox((b) => (b ? { ...b, tb: p.t, yb: p.y } : b));
    }
    // Nearest row
    let best: number | null = null;
    let bd = Infinity;
    layout.rows.forEach((ry, i) => {
      const d = Math.abs(ry - y);
      if (d < bd) (bd = d), (best = i);
    });
    setHoverRow(bd < layout.rowH * 0.6 ? best : null);
  };

  // Channels inside the box (baseline between its top and bottom), else the one nearest its middle.
  const measured = useMemo(() => {
    if (!box || !derived || !info) return null;
    const top = Math.min(box.ya, box.yb);
    const bot = Math.max(box.ya, box.yb);
    // The photic stimulator channel is a marker, not a signal: never measured.
    const signal = layout.rows.map((y, i) => [y, i] as const).filter(([, i]) => !channels[i]?.marker);
    let rows = signal.filter(([y]) => y >= top && y <= bot).map(([, i]) => i);
    if (!rows.length) {
      const mid = (top + bot) / 2;
      rows = [signal.reduce((best, cur) => (Math.abs(cur[0] - mid) < Math.abs(best[0] - mid) ? cur : best), signal[0])[1]];
    }
    const fMin = Math.max(0.5, s.filters.lff);
    const fMax = s.filters.hff ? Math.min(s.filters.hff, 40) : 40;
    return rows.map((ci) => ({ ci, ...measure(derived.data[ci], info.fs, box.ta * info.fs, box.tb * info.fs, fMin, fMax) }));
  }, [box, derived, info, layout, s.filters.lff, s.filters.hff]);
  // Announce a finished measurement for screen readers.
  useEffect(() => {
    if (!measured || boxDrag) return;
    setAnnounce(
      `Measured ${measured[0].seconds.toFixed(2)} seconds. ` +
        measured
          .map((m) => `${relabel(channels[m.ci].label, s.labels)}: ${m.peakToPeak.toFixed(0)} microvolts peak to peak${m.dominantHz !== null ? `, ${m.dominantHz.toFixed(1)} hertz` : ''}`)
          .join('; '),
    );
  }, [measured, boxDrag]);

  const cursorValue = useMemo(() => {
    if (!cursor || activeRow === null || !derived || !info || channels[activeRow]?.marker) return null;
    const v = derived.data[activeRow]?.[Math.round(cursor.t * info.fs)];
    return v === undefined ? null : v;
  }, [cursor, activeRow, derived, info]);

  const pageState = stateAt(t0 + secs / 2);
  const cursorState = cursor ? stateAt(cursor.t) : null;
  const scenario = SCENARIOS.find((x) => x.id === s.scenario)!;
  const onPage = revealAnnotations.filter((a) => a.end > t0 && a.start < t0 + secs);
  const notesOnPage = (info?.notes ?? []).filter((n) => n.t >= t0 - 1e-6 && n.t < t0 + secs);
  const description = info
    ? `EEG tracing, ${montage.label}, page ${safePage + 1} of ${pages}, ${fmt(t0)} to ${fmt(Math.min(duration, t0 + secs))}. ` +
      (revealOn && pageState ? `Stage: ${STATE_LABELS[pageState]}. ` : '') +
      `Sensitivity ${s.sensitivity} µV/mm, ` +
      `filters LFF ${hz(s.filters.lff)}, HFF ${hz(s.filters.hff)}, notch ${hz(s.filters.notch)}.` +
      (notesOnPage.length ? ` Technologist's notes: ${notesOnPage.map((n) => `${n.text} at ${n.t.toFixed(1)} s`).join('; ')}.` : '') +
      (revealOn && onPage.length ? ` Marked on this page: ${onPage.map((a) => `${a.label} at ${a.start.toFixed(1)} s`).join('; ')}.` : '')
    : 'Loading tracing';

  const hiChannel = activeRow !== null ? channels[activeRow] : null;
  const mapIn1 = hiChannel?.input1 ?? (hoverElectrode ? [hoverElectrode] : []);
  const mapIn2 = hiChannel?.input2 ?? [];
  const mapChannel = hiChannel && hiChannel.input1.length > 0 ? hiChannel : null;
  const mapOverlay = useMemo(() => montageOverlay(channels), [channels]);
  const mapCaption: [string, string] = mapChannel
    ? [
        relabel(mapChannel.label, s.labels),
        `${mapChannel.input1.map((e) => electrodeName(e, s.labels)).join(', ')} − ${describeInput2(mapChannel.input2, s.labels)}`,
      ]
    : [
        montage.label,
        hoverElectrode
          ? electrodeName(hoverElectrode, s.labels)
          : !s.mapMontage
            ? ''
            : mapOverlay.refs.size
              ? `Reference ${[...mapOverlay.refs].map((e) => electrodeName(e, s.labels)).join(', ')} (ringed)`
              : mapOverlay.computed
                ? channels.some((c) => c.input2.length > 6)
                  ? 'Reference: average of all'
                  : "Reference: neighbours' mean"
                : 'One line per channel',
      ];
  const scaleBarUv = s.sensitivity * 7; // 7 mm bar

  const newExample = () => (update({ seed: Math.floor(Math.random() * 1e6) }, 'New example generated'), setAnchor(0));
  const copyLink = () => {
    navigator.clipboard?.writeText(location.href).then(
      () => setAnnounce('Link to this page copied'),
      () => setAnnounce('Could not copy the link'),
    );
  };
  const setFilter = (patch: Partial<FilterSettings>) => update({ filters: { ...s.filters, ...patch } });
  // Read on every render; a theme event (themeTick) re-renders after a change.
  const traceDisplay: TraceDisplay = ready ? getTrace() : 'paper';

  const sameFilters = (a: FilterSettings, b: FilterSettings) => a.lff === b.lff && a.hff === b.hff && a.notch === b.notch;
  const tc = (f: number) => (f === 0 ? '' : ` (TC ${(1 / (2 * Math.PI * f)).toFixed(f < 0.5 ? 1 : 2)} s)`);
  const pickMontage = (m: Montage) => (setPinnedRow(null), update({ montage: m.id }, `Montage: ${m.label}`));
  const montageItem = (m: Montage) => ({ kind: 'radio' as const, label: m.label, checked: m.id === s.montage, onSelect: () => pickMontage(m) });
  const afterSubmit = (label: string, allowed: boolean) => (allowed ? label : `${label} (after you submit)`);

  /*
   * The menu bar, by task: File (the recording), Marks (your marks and the spike detector),
   * View (how the tracing is drawn, and the reading aids), Montage, Filters, Help. Settings with
   * several values are one line showing the current value, with the choices in a submenu.
   */
  const menus: Menu[] = [
    {
      label: 'File',
      groups: [
        kase
          ? {
              items: [
                { kind: 'action', label: `Back to the ${kase.entry.name} tutorial`, onSelect: () => (location.href = kase.tutorialHref) },
                { kind: 'action', label: 'Leave this review EEG (open the station)', onSelect: () => (location.href = location.pathname) },
              ],
            }
          : {
              items: [
                {
                  kind: 'submenu',
                  label: 'Recording',
                  value: scenario?.label,
                  groups: [
                    {
                      items: SCENARIOS.map((x) => ({
                        kind: 'radio' as const,
                        label: x.label,
                        checked: x.id === s.scenario,
                        onSelect: () => (update({ scenario: x.id }), setAnchor(0)),
                      })),
                    },
                  ],
                },
                { kind: 'action', label: 'New example of this recording', onSelect: newExample },
              ],
            },
        {
          items: [
            { kind: 'action', label: 'Copy link to this page', onSelect: copyLink },
            { kind: 'action', label: 'Export marks (CSV)', disabled: !events.length, onSelect: exportEvents },
          ],
        },
      ],
    },
    {
      label: 'Marks',
      groups: [
        {
          items: [
            { kind: 'check', label: 'Add mark (click the tracing)', shortcut: 'E', checked: markMode, onSelect: toggleMarkMode },
            { kind: 'action', label: 'Previous mark', shortcut: '[', disabled: !events.some((x) => x.t < t0 - 1e-6), onSelect: () => stepEvent(-1) },
            { kind: 'action', label: 'Next mark', shortcut: ']', disabled: !events.some((x) => x.t >= t0 + secs - 1e-6), onSelect: () => stepEvent(1) },
          ],
        },
        {
          items: [
            { kind: 'action', label: 'Undo', shortcut: 'Ctrl+Z', disabled: !canUndo, onSelect: undoMarks },
            { kind: 'action', label: 'Redo', shortcut: 'Ctrl+Y', disabled: !canRedo, onSelect: redoMarks },
            { kind: 'action', label: 'Delete selected mark', shortcut: 'Del', disabled: !selMark, onSelect: () => selMark && removeEvent(selMark) },
            { kind: 'action', label: 'Delete all marks', disabled: !events.length, onSelect: clearEvents },
          ],
        },
        {
          label: 'Spike detector',
          items: [
            { kind: 'check', label: afterSubmit('Show detected spikes', spikesAllowed), shortcut: 'K', checked: spikesOn, onSelect: toggleSpikes },
            {
              kind: 'submenu',
              label: 'Detector sensitivity',
              value: { low: 'Low', medium: 'Medium', high: 'High' }[s.spikeSensitivity],
              groups: [
                {
                  items: (
                    [
                      ['low', 'Low: fewest false detections'],
                      ['medium', 'Medium'],
                      ['high', 'High: misses fewest spikes'],
                    ] as Array<[SpikeSensitivity, string]>
                  ).map(([v, label]) => ({
                    kind: 'radio' as const,
                    label,
                    checked: s.spikeSensitivity === v,
                    onSelect: () => update({ spikeSensitivity: v }, `Spike detector sensitivity: ${v}`),
                  })),
                },
              ],
            },
          ],
        },
      ],
    },
    {
      label: 'View',
      groups: [
        {
          items: [
            {
              kind: 'submenu',
              label: 'Page length',
              value: s.paperMode ? `${s.speed} mm/s` : `${s.timebase} s`,
              groups: [
                {
                  label: 'Seconds per page',
                  items: TIMEBASES.map((tb) => ({ kind: 'radio' as const, label: `${tb} s`, checked: !s.paperMode && tb === s.timebase, onSelect: () => setTimebase(tb) })),
                },
                {
                  label: 'Paper speed (fits the window)',
                  items: SPEEDS.map((v) => ({ kind: 'radio' as const, label: `${v} mm/s`, checked: s.paperMode && v === s.speed, onSelect: () => setSpeed(v) })),
                },
              ],
            },
            {
              kind: 'submenu',
              label: 'Sensitivity',
              value: `${s.sensitivity} µV/mm`,
              groups: [
                {
                  items: [
                    { kind: 'action', label: 'More gain (lower µV/mm)', shortcut: '↑', disabled: s.sensitivity === SENSITIVITIES[0], onSelect: () => stepSensitivity(1) },
                    { kind: 'action', label: 'Less gain (higher µV/mm)', shortcut: '↓', disabled: s.sensitivity === SENSITIVITIES.at(-1), onSelect: () => stepSensitivity(-1) },
                  ],
                },
                {
                  items: SENSITIVITIES.map((v) => ({
                    kind: 'radio' as const,
                    label: `${v} µV/mm`,
                    checked: v === s.sensitivity,
                    onSelect: () => update({ sensitivity: v }, `Sensitivity ${v} microvolts per millimetre`),
                  })),
                },
              ],
            },
            {
              kind: 'submenu',
              label: 'Grid lines',
              value: s.fineGrid && s.ampGrid ? 'Both' : s.fineGrid ? '0.2 s' : s.ampGrid ? '5 mm' : 'Seconds',
              groups: [
                {
                  items: [
                    { kind: 'check', label: '0.2 s time lines', shortcut: 'G', checked: s.fineGrid, onSelect: () => update({ fineGrid: !s.fineGrid }) },
                    { kind: 'check', label: '5 mm amplitude lines', shortcut: 'H', checked: s.ampGrid, onSelect: () => update({ ampGrid: !s.ampGrid }) },
                  ],
                },
              ],
            },
            {
              kind: 'submenu',
              label: 'Electrode names',
              value: s.labels === 'classic' ? 'T3/T5' : 'T7/P7',
              groups: [
                {
                  items: [
                    { kind: 'radio', label: 'ACNS (T7, T8, P7, P8)', checked: s.labels === 'acns', onSelect: () => update({ labels: 'acns' }) },
                    { kind: 'radio', label: 'Classic (T3, T4, T5, T6)', checked: s.labels === 'classic', onSelect: () => update({ labels: 'classic' }) },
                    { kind: 'action', label: 'Switch', shortcut: 'L', onSelect: () => update({ labels: s.labels === 'acns' ? 'classic' : 'acns' }) },
                  ],
                },
              ],
            },
            {
              kind: 'submenu',
              label: 'Tracing colours',
              value: traceDisplay === 'paper' ? 'Paper' : 'Phosphor',
              groups: [
                {
                  items: (['paper', 'phosphor'] as const).map((v) => ({
                    kind: 'radio' as const,
                    label: TRACE_LABEL[v],
                    checked: traceDisplay === v,
                    onSelect: () => (setTrace(v), setAnnounce(`Tracing: ${TRACE_LABEL[v]}`)),
                  })),
                },
              ],
            },
          ],
        },
        {
          label: 'Reading aids',
          items: [
            { kind: 'check', label: 'Measure box (µV, Hz)', shortcut: 'B', checked: measureMode, onSelect: toggleMeasure },
            { kind: 'check', label: 'Field map at the cursor', shortcut: 'F', checked: s.field, onSelect: () => update({ field: !s.field }) },
            { kind: 'check', label: 'Montage on the head map', checked: s.mapMontage, onSelect: () => update({ mapMontage: !s.mapMontage }) },
            { kind: 'check', label: afterSubmit('Reveal the answers', revealAllowed), shortcut: 'R', checked: revealOn, onSelect: toggleReveal },
          ],
        },
        {
          label: 'Layout',
          items: [
            {
              kind: 'submenu',
              label: 'Panels',
              groups: [
                {
                  items: [
                    ...PANELS.map((id) => ({
                      kind: 'check' as const,
                      label: PANEL_LABEL[id],
                      checked: isOpen(L, id),
                      onSelect: () =>
                        isOpen(L, id) ? setLayout(closePanel(L, id), `${PANEL_LABEL[id]} closed`) : setLayout(openPanel(L, id), `${PANEL_LABEL[id]} opened`),
                    })),
                    { kind: 'check' as const, label: 'Toolbar', checked: L.toolbar, onSelect: () => setLayout({ ...L, toolbar: !L.toolbar }) },
                    ...(kase ? [{ kind: 'check' as const, label: 'Report panel', checked: caseOpen, onSelect: () => setCaseOpen(!caseOpen) }] : []),
                  ],
                },
                {
                  label: 'Spectrogram rows',
                  items: (
                    [
                      ['merged', 'Global (both sides averaged)'],
                      ['split', 'Hemispheric (left and right)'],
                    ] as Array<[FftMode, string]>
                  ).map(([m, label]) => ({
                    kind: 'radio' as const,
                    label,
                    checked: L.fft === m,
                    onSelect: () => setLayout({ ...L, fft: m }, `FFT spectrogram: ${label}`),
                  })),
                },
              ],
            },
            {
              kind: 'submenu',
              label: 'Layouts',
              value: preset ? PRESETS.find((p) => p.id === preset)?.label.replace(' (default)', '') : layouts.mine && sameLayout(layouts.mine, L) ? 'My layout' : 'Custom',
              groups: [
                {
                  items: [
                    ...PRESETS.map((p) => ({
                      kind: 'radio' as const,
                      label: p.label,
                      checked: preset === p.id,
                      onSelect: () => setLayout(clone(p.layout), `Layout: ${p.label}`),
                    })),
                    ...(layouts.mine
                      ? [{ kind: 'radio' as const, label: 'My layout', checked: !preset && sameLayout(layouts.mine, L), onSelect: () => setLayout(clone(layouts.mine!), 'Layout: My layout') }]
                      : []),
                  ],
                },
                {
                  items: [
                    {
                      kind: 'action',
                      label: 'Save this layout as My layout',
                      onSelect: () => (setLayouts((p) => ({ ...p, mine: clone(p.current) })), setAnnounce('Layout saved as My layout')),
                    },
                  ],
                },
              ],
            },
            { kind: 'action', label: 'Reset interface', onSelect: () => resetInterface() },
          ],
        },
      ],
    },
    {
      label: 'Montage',
      groups: [
        { label: 'Bipolar', items: MONTAGES.filter((m) => !isReferential(m)).map(montageItem) },
        { label: 'Referential', items: MONTAGES.filter(isReferential).map(montageItem) },
        ...(customs.length ? [{ label: 'Your montages', items: allMontages.filter((m) => m.custom).map(montageItem) }] : []),
        {
          items: [
            { kind: 'action' as const, label: 'Next montage', shortcut: 'M', onSelect: () => cycleMontage(1) },
            { kind: 'action' as const, label: 'Previous montage', shortcut: '⇧M', onSelect: () => cycleMontage(-1) },
          ],
        },
        {
          items: [
            { kind: 'action' as const, label: 'New custom montage…', onSelect: () => setEditor({ start: null }) },
            ...(montage.custom ? [{ kind: 'action' as const, label: `Edit “${montage.label}”…`, onSelect: () => setEditor({ start: montage.id }) }] : []),
            ...(customs.length ? [{ kind: 'action' as const, label: 'Manage custom montages…', onSelect: () => setEditor({ start: customs[0].id }) }] : []),
          ],
        },
      ],
    },
    {
      label: 'Filters',
      groups: [
        {
          items: [
            {
              kind: 'submenu',
              label: 'Low-frequency filter',
              value: hz(s.filters.lff),
              groups: [{ label: 'Removes slow drift (TC: time constant)', items: LFF_OPTIONS.map((v) => ({ kind: 'radio' as const, label: `${hz(v)}${tc(v)}`, checked: v === s.filters.lff, onSelect: () => setFilter({ lff: v }) })) }],
            },
            {
              kind: 'submenu',
              label: 'High-frequency filter',
              value: hz(s.filters.hff),
              groups: [{ label: 'Removes fast activity', items: HFF_OPTIONS.map((v) => ({ kind: 'radio' as const, label: hz(v), checked: v === s.filters.hff, onSelect: () => setFilter({ hff: v }) })) }],
            },
            {
              kind: 'submenu',
              label: 'Notch filter',
              value: hz(s.filters.notch),
              groups: [
                {
                  label: 'Removes mains hum',
                  items: NOTCH_OPTIONS.map((v) => ({ kind: 'radio' as const, label: hz(v), checked: v === s.filters.notch, shortcut: v === 60 ? 'N' : undefined, onSelect: () => setFilter({ notch: v }) })),
                },
              ],
            },
          ],
        },
        {
          items: [
            {
              kind: 'action',
              label: 'Standard filters (1–70 Hz, notch off)',
              disabled: sameFilters(s.filters, DEFAULTS.filters),
              onSelect: () => update({ filters: { ...DEFAULTS.filters } }, 'Filters: standard, 1 to 70 hertz, notch off'),
            },
          ],
        },
      ],
    },
    {
      label: 'Help',
      groups: [
        {
          items: [
            { kind: 'action', label: 'Getting started…', onSelect: () => setGuide(true) },
            { kind: 'action', label: 'Keyboard shortcuts…', shortcut: '?', onSelect: () => setHelp(true) },
          ],
        },
        {
          items: [
            { kind: 'action', label: 'The Dex: tutorials and review EEGs', onSelect: () => (location.href = new URL('../dex/', location.href).href) },
            { kind: 'action', label: 'About Electrodex', onSelect: () => (location.href = new URL('../about/', location.href).href) },
          ],
        },
      ],
    },
  ];

  /* ---------- view ---------- */
  /** Everything about how the station looks back to its defaults: the recording, page and marks stay. */
  const resetInterface = () => {
    setLayouts((p) => ({ ...p, current: clone(DEFAULT_LAYOUT) }));
    const { scenario: _sc, seed: _sd, reveal: _rv, ...display } = DEFAULTS;
    update(display, 'Interface reset: layout, panel widths and display settings are back to their defaults. Your recording and marks are unchanged.');
    setPinnedRow(null);
    setCaseOpen(true);
  };
  /* ---------- layout ---------- */
  const onPanelAction = (id: PanelId, act: PanelAction) => {
    const dock = dockOf(L, id);
    if (!dock) return;
    const name = PANEL_LABEL[id];
    focusAfter.current = { id, act };
    if (act === 'close') setLayout(closePanel(L, id), `${name} closed. Reopen it from View, Layout, Panels.`);
    else if (act.startsWith('to-')) {
      const to = act.slice(3) as Dock;
      setLayout(movePanel(L, id, to), `${name} moved to the ${DOCK_LABEL[to]}`);
    }
    else if (act === 'side') setLayout(movePanel(L, id, oppositeDock(dock)), `${name} moved to the ${DOCK_LABEL[oppositeDock(dock)]}`);
    else setLayout(shiftPanel(L, id, act === 'up' ? -1 : 1), `${name} moved ${act}`);
  };
  const onDockDrop = (e: DragEvent, dock: Dock) => {
    e.preventDefault();
    const id = (e.dataTransfer?.getData('text/plain') || dragging) as PanelId | null;
    setDragging(null);
    if (!id || !PANELS.includes(id) || !PANEL_DOCKS[id].includes(dock)) return;
    // Insert before the first panel whose middle is below the drop point.
    const others = L.docks[dock].filter((p) => p !== id);
    let index = others.length;
    for (let i = 0; i < others.length; i++) {
      const r = rootRef.current?.querySelector(`[data-panel="${others[i]}"]`)?.getBoundingClientRect();
      const strip = dock === 'top' || dock === 'bottom';
      if (r && (strip ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2)) {
        index = i;
        break;
      }
    }
    setLayout(movePanel(L, id, dock, index), `${PANEL_LABEL[id]} moved to the ${DOCK_LABEL[dock]}`);
  };
  const dropZone = (dock: Dock) => dragging !== null && PANEL_DOCKS[dragging].includes(dock);
  // Marks panel: the reader's marks and the technologist's notes in one sortable table.
  const [markSort, setMarkSort] = useState<{ key: MarkSortKey; dir: 1 | -1 }>({ key: 'time', dir: 1 });
  const notes = info?.notes ?? [];
  const markRows = useMemo(() => {
    const rows: MarkRow[] = [
      ...events.map((x) => ({ kind: 'mark' as const, id: x.id, t: x.t, name: x.label || 'Mark', comment: x.note ?? '', color: x.color })),
      ...notes.map((n, i) => ({ kind: 'note' as const, id: `note-${i}`, t: n.t, name: n.text, comment: '', color: undefined })),
      ...spikes.map((d) => ({ kind: 'spike' as const, id: d.id, t: d.t, name: d.label, comment: d.note, color: undefined })),
    ];
    const colorRank = (r: MarkRow) => (r.kind === 'note' ? MARK_COLORS.length : r.kind === 'spike' ? MARK_COLORS.length + 1 : MARK_COLORS.findIndex((c) => c.id === (r.color ?? 'violet')));
    const text = (a: string, b: string) => (a && !b ? -1 : b && !a ? 1 : a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }));
    const cmp: Record<MarkSortKey, (a: MarkRow, b: MarkRow) => number> = {
      time: (a, b) => a.t - b.t,
      name: (a, b) => text(a.name, b.name),
      comment: (a, b) => text(a.comment, b.comment),
      color: (a, b) => colorRank(a) - colorRank(b),
    };
    // Empty comments stay last either way; ties go by time.
    return rows.sort((a, b) => {
      if (markSort.key === 'comment' && !a.comment !== !b.comment) return a.comment ? -1 : 1;
      return markSort.dir * cmp[markSort.key](a, b) || a.t - b.t;
    });
  }, [events, notes, spikes, markSort]);

  const panelBody = (id: PanelId) =>
    id === 'headmap' ? (
      <>
            <div class="headmap-well">
              <HeadMap
                input1={mapIn1}
                input2={mapIn2}
                field={field}
                fieldScale={fieldScale}
                labelStyle={s.labels}
                onElectrode={setHoverElectrode}
                activeElectrode={hoverElectrode}
                montage={s.mapMontage ? channels : null}
                activeChannel={mapChannel}
              />
            </div>
            <div class="headmap-caption">
              <span class="mono" data-testid="headmap-caption">
                <b>{mapCaption[0]}</b>
                {mapCaption[1] && <br />}
                {mapCaption[1]}
              </span>
              <button
                type="button"
                class="btn tb"
                aria-pressed={s.mapMontage}
                onClick={() => update({ mapMontage: !s.mapMontage })}
                title="Draw the montage on the head map"
              >
                Montage
              </button>
            </div>
            {s.field && (
              <div class="legend" aria-hidden={!field}>
                <span class="legend__bar" />
                <span class="mono">−{fieldScale}</span>
                <span class="mono">0</span>
                <span class="mono">+{fieldScale} µV</span>
              </div>
            )}
      </>
    ) : id === 'cursor' ? (
      <>
            <dl class="readout">
              <div>
                <dt>Time</dt>
                <dd class="mono" data-testid="cursor-time">{cursor ? `${fmtClock(clockAt(clockStart, cursor.t), 2)} · ${cursor.t.toFixed(2)} s` : '--'}</dd>
              </div>
              <div>
                <dt>Channel</dt>
                <dd class="mono">{hiChannel ? relabel(hiChannel.label, s.labels) : '--'}</dd>
              </div>
              <div>
                <dt>Value</dt>
                <dd class="mono">{cursorValue !== null ? `${cursorValue > 0 ? '+' : ''}${cursorValue.toFixed(1)} µV` : '--'}</dd>
              </div>
              {revealOn && (
                <div>
                  <dt>Stage</dt>
                  <dd class="mono" data-testid="cursor-stage">{(cursorState ?? pageState) ? STATE_LABELS[(cursorState ?? pageState)!] : '--'}</dd>
                </div>
              )}
            </dl>
        <p class="readout__hint">
            Point at the tracing for values{s.field ? ' and the field' : ''}. Measure (B) or Shift+drag: box a stretch for µV and Hz.
          </p>
      </>
    ) : id === 'events' ? (
      <>
        <div class="events__head">
          <button type="button" class="btn tb" aria-pressed={markMode} onClick={toggleMarkMode} title="Click the tracing to add a mark there (or click the event strip along the bottom, press E over the tracing, or double-click it)">
            + Add mark
          </button>
          <span class="events__count mono">
            {[
              events.length && `${events.length} mark${events.length > 1 ? 's' : ''}`,
              notes.length && `${notes.length} note${notes.length > 1 ? 's' : ''}`,
              spikes.length && `${spikes.length} detection${spikes.length > 1 ? 's' : ''}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <span class="events__nav">
            <button type="button" class="btn tb" onClick={() => stepEvent(-1)} disabled={!events.some((x) => x.t < t0 - 1e-6)} aria-label="Previous mark" title="Previous mark ([)">
              ◀
            </button>
            <button type="button" class="btn tb" onClick={() => stepEvent(1)} disabled={!events.some((x) => x.t >= t0 + secs - 1e-6)} aria-label="Next mark" title="Next mark (])">
              ▶
            </button>
          </span>
        </div>
        <div class="events__spikes" data-testid="spike-controls">
          <button
            type="button"
            class="btn tb events__spike-toggle"
            aria-pressed={spikesAllowed && !s.spikes}
            disabled={!spikesAllowed}
            onClick={toggleSpikes}
            data-testid="hide-spikes"
            title={
              spikesAllowed
                ? `${spikesOn ? 'Hide' : 'Show'} the spike detector's findings on the tracing, the jump bar and this list (K)`
                : 'Spike detections show once you have submitted your report'
            }
          >
            <span class="events__spike-glyph" aria-hidden="true" />
            Hide spikes
          </button>
          <label class="events__spike-sens">
            <span>Detector</span>
            <select
              value={s.spikeSensitivity}
              disabled={!spikesOn}
              onChange={(e) => update({ spikeSensitivity: (e.currentTarget as HTMLSelectElement).value as SpikeSensitivity })}
              aria-label="Spike detector sensitivity"
              title="Higher sensitivity finds smaller spikes, and more that are not epileptiform"
            >
              {SPIKE_SENSITIVITIES.map((x) => (
                <option value={x.id}>{x.label}</option>
              ))}
            </select>
          </label>
          <span class="events__spike-count mono" data-testid="spike-count">
            {spikesAllowed ? `${spikeCount} found${spikesOn ? '' : ', hidden'}` : 'after the report'}
          </span>
        </div>
        {markRows.length === 0 ? (
          <p class="readout__hint">
            No marks yet. Click the event strip along the bottom of the tracing, press E with the pointer on the tracing, double-click the tracing, or use + Add mark. Marks are kept for this recording.
          </p>
        ) : (
          <div class="events__well">
            <table class="events__table" data-testid="event-list" aria-label="Marks and technologist's notes">
              <thead>
                <tr>
                  {MARK_COLUMNS.map(([key, label]) => {
                    const on = markSort.key === key;
                    return (
                      <th scope="col" class={`events__th events__th--${key}`} aria-sort={on ? (markSort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                        <button
                          type="button"
                          class="events__sort"
                          onClick={() => setMarkSort(on ? { key, dir: markSort.dir === 1 ? -1 : 1 } : { key, dir: 1 })}
                          title={`Sort by ${label.toLowerCase()}${on ? (markSort.dir === 1 ? ' (reverse)' : '') : ''}`}
                        >
                          {key === 'color' ? <span aria-label="Colour">●</span> : label}
                          <span class="events__arrow" aria-hidden="true">
                            {on ? (markSort.dir === 1 ? '▲' : '▼') : ''}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {markRows.map((r) => {
                  const here = r.t >= t0 - 1e-6 && r.t < t0 + secs;
                  const sel = r.kind === 'mark' && selMark === r.id;
                  const go = () => {
                    goTime(r.t, `${r.name} at ${clockOf(r.t)}`);
                    if (r.kind === 'mark') selectEvent(r.id, true);
                  };
                  return (
                    <tr
                      key={r.id}
                      class={`events__row events__row--${r.kind}${here ? ' is-here' : ''}${sel ? ' is-selected' : ''}`}
                      style={r.kind === 'mark' ? markColorStyle(r.color) : undefined}
                      data-testid={`${r.kind === 'spike' ? 'spike' : r.kind === 'mark' ? 'mark' : 'note'}-row`}
                      onClick={go}
                    >
                      <td class="events__swatch-cell">
                        {r.kind === 'mark' ? (
                          <span class="events__swatch" title={markColorName(r.color)} />
                        ) : r.kind === 'spike' ? (
                          <span class="events__spike-glyph" title="Found by the spike detector" />
                        ) : (
                          <span class="events__tech" title="Technologist's note">
                            T
                          </span>
                        )}
                      </td>
                      <td class="events__name">
                        <button
                          type="button"
                          aria-label={`Go to ${r.name}, ${clockOf(r.t)}${r.kind === 'note' ? " (technologist's note)" : r.kind === 'spike' ? ' (spike detector)' : `, ${markColorName(r.color).toLowerCase()}`}${r.comment ? `: ${r.comment}` : ''}`}
                          title={
                            r.kind === 'mark'
                              ? 'Go to this mark (its chip on the event strip edits it)'
                              : r.kind === 'spike'
                                ? 'Spike detector (spikes only, under 70 ms): go there and read it. It sets most normal sharp transients aside, not all.'
                                : "Technologist's note: go there"
                          }
                          onClick={(e) => (e.stopPropagation(), go())}
                        >
                          {r.name}
                        </button>
                      </td>
                      <td class="events__comment" title={r.comment || undefined}>
                        {r.comment}
                      </td>
                      <td class="events__time mono">{clockOf(r.t)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {markRows.length > 0 && (
          <p class="readout__hint">
            Click a row to go there. To edit, recolour or delete a mark, click its chip on the event strip.
            {spikes.length > 0 && ' The detector finds spikes only (under 70 ms): sharp waves are yours to find. Read each detection: it sets aside positive transients such as POSTS and most vertex waves, but not every sharp normal wave.'}
          </p>
        )}
      </>
    ) : (
      <Spectrogram
        spec={info?.spectrogram ?? null}
        duration={duration}
        t0={t0}
        seconds={secs}
        clockStart={clockStart}
        themeTick={themeTick}
        mode={L.fft}
        onSeek={(t) => goTime(t)}
      />
    );
  const renderDock = (dock: Dock) => {
    const list = L.docks[dock];
    const zone = dropZone(dock);
    if (!list.length && !zone) return null;
    const side = dock === 'left' || dock === 'right';
    const panels = list.map((id, i) => (
      <DockPanel
        key={id}
        id={id}
        dock={dock}
        index={i}
        count={list.length}
        extra={id === 'spectrogram' && <FftModeSwitch mode={L.fft} onMode={(m) => setLayout({ ...L, fft: m }, m === 'merged' ? 'FFT spectrogram: global' : 'FFT spectrogram: hemispheric')} />}
        onAction={onPanelAction} onDragStart={setDragging} onDragEnd={() => setDragging(null)}>
        {panelBody(id)}
      </DockPanel>
    ));
    const props = {
      class: `dock dock--${dock}${side ? ' station__rail' : ''}${zone ? ' is-zone' : ''}`,
      'data-dock': dock,
      onDragOver: (e: DragEvent) => {
        if (!zone) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      },
      onDrop: (e: DragEvent) => onDockDrop(e, dock),
    };
    const hintEl = zone && (
      <div class="dock__hint" aria-hidden="true">
        Drop here
      </div>
    );
    const rail = dock as 'left' | 'right';
    const resize = side && list.length > 0 && (
      <div
        class={`dock__resize dock__resize--${dock}`}
        role="separator"
        aria-orientation="vertical"
        aria-label={`Width of the ${DOCK_LABEL[dock]} panels`}
        aria-valuemin={190}
        aria-valuemax={560}
        aria-valuenow={L.widths[rail]}
        tabIndex={0}
        title="Drag to resize (double-click: default width)"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          const startX = e.clientX;
          const startW = L.widths[rail];
          const el = e.currentTarget as HTMLElement;
          el.setPointerCapture?.(e.pointerId);
          const move = (ev: PointerEvent) => {
            const dx = ev.clientX - startX;
            setLayouts((p) => ({ ...p, current: setRailWidth(p.current, rail, startW + (rail === 'left' ? dx : -dx)) }));
          };
          const up = () => {
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
          };
          el.addEventListener('pointermove', move);
          el.addEventListener('pointerup', up);
          el.addEventListener('pointercancel', up);
        }}
        onDblClick={() => setLayout(setRailWidth(L, rail, RAIL_W), 'Panel width reset')}
        onKeyDown={(e) => {
          const grow = rail === 'left' ? 'ArrowRight' : 'ArrowLeft';
          const shrink = rail === 'left' ? 'ArrowLeft' : 'ArrowRight';
          if (e.key !== grow && e.key !== shrink) return;
          e.preventDefault();
          e.stopPropagation();
          setLayout(setRailWidth(L, rail, L.widths[rail] + (e.key === grow ? 16 : -16)));
        }}
      />
    );
    // The body is a grid: the rails (and the report panel) run its full height; the strips sit
    // above and below the tracing in its column, so they are exactly as wide as the tracing.
    return side ? (
      <aside {...(props as any)} style={{ gridColumn: dock === 'left' ? '1' : kase ? '-3 / -2' : '-2 / -1', gridRow: '1 / -1' }} aria-label={`Panels on the ${DOCK_LABEL[dock]}`}>
        {panels}
        {hintEl}
        {resize}
      </aside>
    ) : (
      <div {...(props as any)} style={{ gridColumn: centre, gridRow: dock === 'top' ? 1 : 3 }} role="region" aria-label={`Panels ${dock === 'top' ? 'above' : 'below'} the tracing`}>
        {panels}
        {hintEl}
      </div>
    );
  };
  // First guess at everything above and below the tracing (site bar, title, menus, toolbar,
  // jump bar, spectrogram panel, footer); the measured fit (fitH) replaces it once the page is laid out.
  const chromeH = 214 - (L.toolbar ? 0 : 34);
  const showLeft = L.docks.left.length > 0 || dropZone('left');
  const showRight = L.docks.right.length > 0 || dropZone('right');
  const centre = showLeft ? '2' : '1';
  const bodyStyle = {
    height: fitH !== null ? `${fitH}px` : `max(380px, calc(100vh - ${chromeH}px))`,
    gridTemplateColumns: [showLeft && `${L.widths.left}px`, 'minmax(0, 1fr)', showRight && `${L.widths.right}px`, kase && (caseOpen ? 'var(--case-w)' : 'auto')].filter(Boolean).join(' '),
  };

  return (
    <div class="station win" ref={rootRef} data-ready={derived && !busy ? 'true' : 'false'}>
      <div class="win__title">
        <StationIcon />
        <h1 id="station-title">Reading Station</h1>
        <span class="win__tag">{kase ? `Review EEG · ${kase.entry.number} ${kase.entry.code}` : `${scenario?.label} · seed ${s.seed}`}</span>
      </div>

      <div class="win__menu">
        <Menubar menus={menus} label="Reading Station" />
        <div class="station__nav">
          <div class="pager">
            <button type="button" class="btn tb" onClick={() => goPage(safePage - 1)} disabled={safePage === 0} aria-label="Previous page">
              ◀
            </button>
            <output class="tb-readout pager__pos" data-testid="page-position">
              {safePage + 1}/{pages} · {fmt(t0)}–{fmt(Math.min(duration, t0 + secs))}
            </output>
            <button type="button" class="btn tb" onClick={() => goPage(safePage + 1)} disabled={safePage >= pages - 1} aria-label="Next page">
              ▶
            </button>
          </div>
          {kase ? (
            <div class="recording recording--case">
              <span class="recording__case mono" title={kase.title}>
                Review EEG: {kase.title}
              </span>
              {!caseOpen && (
                <button type="button" class="btn" onClick={() => setCaseOpen(true)}>
                  Show report
                </button>
              )}
              <a class="btn" href={kase.tutorialHref}>
                Back to tutorial
              </a>
            </div>
          ) : (
          <div class="recording">
            <label class="tb-select">
              <span>Recording</span>
              <select value={s.scenario} onChange={(e) => (update({ scenario: chose(e) }), setAnchor(0))}>
                {SCENARIOS.map((x) => (
                  <option value={x.id}>{x.label}</option>
                ))}
              </select>
            </label>
            <label class="tb-select">
              <span>Seed</span>
              <input
                type="number"
                min="0"
                max="999999"
                value={s.seed}
                onChange={(e) => {
                  const v = Math.floor(Number((e.target as HTMLInputElement).value));
                  if (Number.isFinite(v) && v >= 0) update({ seed: v });
                }}
              />
            </label>
            <button type="button" class="btn" onClick={newExample} title="Generate a new example">
              New example
            </button>
          </div>
          )}
        </div>
      </div>

      {L.toolbar && (
      <div class="station__toolbar" role="toolbar" aria-label="Display settings">
        <label class="tb-select tb-montage" title="Montage (M / Shift+M steps through them)">
          <span>Montage</span>
          <select
            data-testid="montage"
            aria-label="Montage"
            title={montage.label}
            value={montage.id}
            onChange={(e) => {
              const m = allMontages.find((x) => x.id === chose(e));
              if (m) (setPinnedRow(null), update({ montage: m.id }, `Montage: ${m.label}`));
            }}
          >
            <optgroup label="Standard">
              {MONTAGES.map((m) => (
                <option value={m.id} title={m.label}>{pickerName(m.label)}</option>
              ))}
            </optgroup>
            {customs.length > 0 && (
              <optgroup label="Your montages">
                {allMontages
                  .filter((m) => m.custom)
                  .map((m) => (
                    <option value={m.id} title={m.label}>{pickerName(m.label)}</option>
                  ))}
              </optgroup>
            )}
          </select>
        </label>
        <button
          type="button"
          class="btn tb"
          aria-haspopup="dialog"
          title={montage.custom ? `Edit “${montage.label}”` : 'Make a custom montage, with your own channels and line colours'}
          onClick={() => setEditor({ start: montage.custom ? montage.id : null })}
        >
          ✎<span class="visually-hidden">{montage.custom ? ` Edit ${montage.label}` : ' New custom montage'}</span>
        </button>

        <span class="tb-sep" aria-hidden="true" />

        <label class="tb-select" title="Sensitivity (↑ / ↓): lower µV/mm is more gain">
          <span>Sens</span>
          <select data-testid="sensitivity" aria-label="Sensitivity" value={s.sensitivity} onChange={(e) => setSensitivity(Number(chose(e)))}>
            {SENSITIVITIES.map((v) => (
              <option value={v}>{v} µV/mm</option>
            ))}
          </select>
        </label>

        <span class="tb-sep" aria-hidden="true" />

        <div class="tb-group tb-timebase" role="group" aria-labelledby="tb-timebase-label">
          <span class="tb-label" id="tb-timebase-label">Timebase</span>
          <select
            data-testid="timebase-mode"
            aria-label="Timebase as"
            value={s.paperMode ? 'speed' : 'time'}
            onChange={(e) => setPaperMode(chose(e) === 'speed')}
            title="Set the page by display time (seconds per page) or by paper speed (mm/s) (P)"
          >
            <option value="time">Display time</option>
            <option value="speed">Paper speed</option>
          </select>
          {s.paperMode ? (
            <div class="tb-group" role="radiogroup" aria-label="Paper speed">
              {SPEEDS.map((v) => (
                <button
                  type="button"
                  class="btn tb"
                  role="radio"
                  aria-checked={v === s.speed}
                  onClick={() => setSpeed(v)}
                  title={`${v} mm/s: the page holds as many seconds as fit the tracing's width${v === s.speed ? ` (${secs.toFixed(1)} s now)` : ''} (T)`}
                >
                  {v}
                  <span class="visually-hidden"> mm/s</span>
                </button>
              ))}
              <span class="tb-unit" aria-hidden="true">mm/s</span>
            </div>
          ) : (
            <div class="tb-group" role="radiogroup" aria-label="Display time">
              {TIMEBASES.map((tb) => (
                <button type="button" class="btn tb" role="radio" aria-checked={tb === s.timebase} onClick={() => setTimebase(tb)} title={`${tb} seconds per page (T)`}>
                  {tb}s
                </button>
              ))}
            </div>
          )}
        </div>

        <span class="tb-sep" aria-hidden="true" />

        <label class="tb-select">
          <span>LFF</span>
          <select value={s.filters.lff} onChange={(e) => setFilter({ lff: Number(chose(e)) })}>
            {LFF_OPTIONS.map((v) => (
              <option value={v}>{hz(v)}</option>
            ))}
          </select>
        </label>
        <label class="tb-select">
          <span>HFF</span>
          <select value={s.filters.hff} onChange={(e) => setFilter({ hff: Number(chose(e)) })}>
            {HFF_OPTIONS.map((v) => (
              <option value={v}>{hz(v)}</option>
            ))}
          </select>
        </label>
        <label class="tb-select">
          <span>Notch</span>
          <select value={s.filters.notch} onChange={(e) => setFilter({ notch: Number(chose(e)) })}>
            {NOTCH_OPTIONS.map((v) => (
              <option value={v}>{hz(v)}</option>
            ))}
          </select>
        </label>

        <span class="tb-sep" aria-hidden="true" />

        <div class="tb-group" role="group" aria-label="Tools">
          <button
            type="button"
            class="btn tb"
            aria-pressed={measureMode}
            onClick={toggleMeasure}
            title="Measure: drag a box over the tracing for amplitude (µV peak-to-peak) and dominant frequency (Hz). Shortcut B; Shift+drag also works."
          >
            Measure
          </button>
          <button
            type="button"
            class="btn tb"
            aria-pressed={markMode}
            onClick={toggleMarkMode}
            title="Add a mark: click the tracing where it is. Shortcut E (at the pointer); double-click also works."
          >
            + Mark
          </button>
        </div>

        <span class="tb-sep" aria-hidden="true" />

        <div class="tb-group" role="group" aria-label="Overlays">
          <button
            type="button"
            class="btn tb"
            aria-pressed={revealOn}
            aria-disabled={!revealAllowed}
            onClick={toggleReveal}
            title={revealAllowed ? "Mark the generator's ground truth on the tracing (R)" : 'Reveal opens once you have submitted your report'}
          >
            Reveal
          </button>
          <button type="button" class="btn tb" aria-pressed={s.field} onClick={() => update({ field: !s.field })} title="Scalp voltage map at the cursor (F)">
            Field
          </button>
          <button type="button" class="btn tb" aria-pressed={s.labels === 'classic'} onClick={() => update({ labels: s.labels === 'acns' ? 'classic' : 'acns' })} title="Show classic names T3/T4/T5/T6 instead of ACNS T7/T8/P7/P8 (L)">
            T3/T5
          </button>
        </div>

        <button
          type="button"
          class="btn tb tb-reset"
          onClick={() => resetInterface()}
          title="Reset interface: the default layout, panel widths, montage, sensitivity, timebase and filters (your recording and marks stay)"
          data-testid="reset-interface"
        >
          Reset interface
        </button>
        <button type="button" class="btn tb tb-help" onClick={() => setHelp(true)} aria-haspopup="dialog" title="Keyboard shortcuts (?)">
          <span aria-hidden="true">?</span>
          <span class="visually-hidden">Keyboard shortcuts</span>
        </button>
      </div>
      )}

      <div class="station__body" ref={bodyRef} style={bodyStyle}>
        {renderDock('left')}
        {renderDock('top')}
        <div class="station__trace" style={{ gridColumn: centre, gridRow: 2 }}>
          <div class="station__labels">
            <div class="station__labels-head mono" style={{ height: `${RULER_H}px` }}>
              <span>{montage.short}</span>
            </div>
            <span
              class="station__labels-marks mono"
              style={{ height: `${EVENTS_H}px` }}
              title="Event strip: the technologist's notes and your marks. Click it to add a mark"
            >
              Marks
            </span>
            {channels.map((c, i) => {
              const v = c.color ? `--tc-${c.color}` : c.aux ? '--midline' : regionVar(c.input1[0] ?? '');
              return (
                <button
                  type="button"
                  class={`chlabel${highlightRows.has(i) ? ' is-hi' : ''}${pinnedRow === i ? ' is-pinned' : ''}`}
                  style={{ top: `${layout.rows[i]}px`, '--rc': `var(${v})` } as any}
                  onPointerEnter={() => setHoverRow(i)}
                  onPointerLeave={() => setHoverRow(null)}
                  onFocus={() => setHoverRow(i)}
                  onBlur={() => setHoverRow(null)}
                  onClick={() => setPinnedRow(pinnedRow === i ? null : i)}
                  aria-pressed={pinnedRow === i}
                  title={c.marker ? 'Photic stimulator: a pulse for each flash' : c.aux ? `${c.label} (drawn at ${AUX_GAIN}× the scalp µV/mm)` : `${relabel(c.label, s.labels)}: click to pin highlight`}
                >
                  {relabel(c.label, s.labels)}
                </button>
              );
            })}
          </div>

          <div
            class="station__plot"
            ref={plotRef}
            onPointerDown={onPlotDown as any}
            onPointerMove={onPlotMove as any}
            onPointerUp={onPlotUp}
            onPointerCancel={onPlotUp}
            onPointerLeave={() => (setCursor(null), setHoverRow(null))}
            onClick={(e) => {
              if (suppressClick.current) return void (suppressClick.current = false);
              if (markMode && derived) return void ((lastAdd.current = performance.now()), addEvent(plotPoint(e as unknown as PointerEvent).t));
              // A click on a mark's line selects it and opens its editor.
              if (!measureMode && markHit) return void selectEvent(markHit.id, true);
              if (editMark || selMark) selectEvent(null, false);
              if (!measureMode && hoverRow !== null) setPinnedRow(pinnedRow === hoverRow ? null : hoverRow);
            }}
            onDblClick={(e) => !measureMode && derived && !markHit && performance.now() - lastAdd.current > 700 && addEvent(plotPoint(e as unknown as PointerEvent).t)}
            onContextMenu={(e) => {
              // Right-click on a mark's line: select it and open its editor (with Delete).
              if (!markHit) return;
              e.preventDefault();
              selectEvent(markHit.id, true);
            }}
            data-measure={measureMode || markMode ? 'true' : undefined}
            data-mark-hover={markHit ? 'true' : undefined}
            title={markMode ? 'Click to add a mark here (Esc to cancel)' : markHit ? `${markHit.label || 'Mark'}${markHit.note ? `: ${markHit.note}` : ''}\nClick to edit · Delete key to remove` : undefined}
          >
            {info && (
              <time class="station__stamp" dateTime={isoLocal(clockAt(clockStart, t0))} style={{ height: `${STAMP_H}px` }} data-testid="page-clock">
                <span class="station__stamp-date">{fmtDate(clockAt(clockStart, t0))}</span>
                <span class="station__stamp-time">{fmtClock(clockAt(clockStart, t0))}</span>
              </time>
            )}
            <canvas ref={traceCanvas} class="station__canvas" role="img" aria-label={description} data-testid="eeg-canvas" style={{ width: `${size.w}px`, height: `${size.h}px` }} />
            <canvas ref={overlayCanvas} class="station__canvas station__canvas--overlay" aria-hidden="true" style={{ width: `${size.w}px`, height: `${size.h}px` }} />
            {(busy || !derived) && !error && (
              <div class="station__loading" role="status">
                <div class="station__progress win">
                  <div class="win__title">
                    <span>Signal engine</span>
                  </div>
                  <div class="win__body">
                    <p>Generating synthetic recording…</p>
                    <div class="progress" aria-hidden="true">
                      <span />
                    </div>
                  </div>
                </div>
              </div>
            )}
            {error && (
              <div class="station__loading" role="alert">
                <p class="note">The signal engine stopped with an error: {error}</p>
              </div>
            )}
            {measured && box && !boxDrag && (
              <MeasureReadout
                rows={measured.map((m) => ({ ...m, label: relabel(channels[m.ci].label, s.labels) }))}
                x={((Math.max(box.ta, box.tb) - t0) / secs) * layout.width}
                xLeft={((Math.min(box.ta, box.tb) - t0) / secs) * layout.width}
                y={Math.min(box.ya, box.yb)}
                width={layout.width}
                height={layout.height}
                onClose={() => setBox(null)}
              />
            )}
            {info && derived && (
              <EventBar
                marks={events}
                t0={t0}
                seconds={secs}
                width={layout.width}
                height={layout.height}
                top={layout.height - EVENTS_H}
                barHeight={EVENTS_H}
                selected={selMark}
                editing={editMark}
                names={caseNames}
                noteMax={NOTE_MAX}
                clockOf={clockOf}
                onAdd={addEvent}
                onSelect={selectEvent}
                onMove={moveEvent}
                onEdit={editEvent}
                onDelete={removeEvent}
                onColor={colorEvent}
              />
            )}
            {toast && (
              <div class="evtoast win" role="status" data-testid="mark-toast">
                <span>{toast.msg}</span>
                {canUndo && (
                  <button type="button" class="btn tb" onClick={undoMarks}>
                    Undo
                  </button>
                )}
                <button type="button" class="panel__btn" onClick={() => setToast(null)} aria-label="Dismiss" title="Dismiss">
                  ×
                </button>
              </div>
            )}
            <div class="station__scalebar" aria-hidden="true" style={{ height: `${7 * PX_PER_MM}px` }}>
              <span>{scaleBarUv} µV</span>
            </div>
          </div>
          {/* The jump bar is the tracing's last row: its track spans exactly the tracing's width. */}
          {info && (
            <JumpBar duration={duration} t0={t0} seconds={secs} events={events} notes={info.notes} spikes={spikes} clockStart={clockStart} onSeek={(t) => goTime(t)} selected={selMark} onPick={(id) => selectEvent(id)} />
          )}
        </div>

        {renderDock('bottom')}
        {renderDock('right')}
        {kase && cases && info && (caseOpen ? (
          <CasePanel
            data={cases}
            kase={kase}
            annotations={info.annotations}
            segments={info.segments}
            marks={events}
            armed={markMode ? markLabel : null}
            onArm={armMark}
            onGo={(t, say) => goTime(t, say)}
            onSubmitted={() => {
              setCaseAttempted(true);
              update({ reveal: true }, 'Report submitted. Reveal is on: the ground truth is marked on the tracing.');
            }}
            clockOf={clockOf}
            onCollapse={() => setCaseOpen(false)}
          />
        ) : (
          <button type="button" class="case__tab" onClick={() => setCaseOpen(true)} aria-label="Show the report panel" title="Show the report panel">
            <span aria-hidden="true">◀</span> Report
          </button>
        ))}
      </div>

      <div class="visually-hidden" aria-live="polite">
        {announce}
      </div>

      {help && <Shortcuts onClose={() => setHelp(false)} />}
      {guide && <GettingStarted onClose={() => setGuide(false)} onShortcuts={() => (setGuide(false), setHelp(true))} />}
      {editor && (
        <MontageEditor
          customs={customs}
          all={allMontages}
          current={montage.id}
          start={editor.start}
          labels={s.labels}
          onSave={saveCustoms}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ measure readout */

function MeasureReadout(props: {
  rows: Array<{ ci: number; label: string; seconds: number; peakToPeak: number; dominantHz: number | null }>;
  x: number;
  xLeft: number;
  y: number;
  width: number;
  height: number;
  onClose: () => void;
}) {
  const W = 236;
  // Beside the box: to its right if there is room, else to its left.
  const left = props.x + 8 + W <= props.width ? props.x + 8 : Math.max(4, props.xLeft - 8 - W);
  const top = Math.min(Math.max(RULER_H + 4, props.y), props.height - 40 - 18 * props.rows.length);
  const secs = props.rows[0].seconds;
  return (
    <div class="measure" role="group" aria-label="Measurement" data-testid="measure" style={{ left: `${left}px`, top: `${top}px`, width: `${W}px` }}>
      <div class="measure__bar">
        <span class="measure__title">Measure · {secs.toFixed(2)} s</span>
        <button type="button" class="panel__btn" aria-label="Clear measurement" onClick={props.onClose}>
          ×
        </button>
      </div>
      <table class="measure__table mono">
        <thead>
          <tr>
            <th scope="col">Channel</th>
            <th scope="col">µV p-p</th>
            <th scope="col">Hz</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((r) => (
            <tr>
              <th scope="row">{r.label}</th>
              <td>{r.peakToPeak.toFixed(1)}</td>
              <td title={r.dominantHz === null ? (r.seconds < MIN_FREQ_SECONDS ? `Needs at least ${MIN_FREQ_SECONDS} s` : 'No spectral peak in the filter band') : 'Dominant frequency (FFT peak)'}>{r.dominantHz === null ? '--' : r.dominantHz.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ shortcuts dialog */

/** Help → Getting started: the station in six steps. */
function GettingStarted({ onClose, onShortcuts }: { onClose: () => void; onShortcuts: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('.btn--default')?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, []);
  const steps: Array<[string, string]> = [
    ['Page through', 'Use ← and → (or the arrows by the page number). Click the jump bar or the spectrogram to go anywhere in the recording.'],
    ['Change the montage', 'Pick one from the Montage list in the toolbar, or press M. Check what you see in a bipolar montage against a referential one.'],
    ['Set gain and page length', 'Use ↑ and ↓ for sensitivity (µV/mm) and T for the seconds per page. View lists them all.'],
    ['Measure', 'Press B, or hold Shift and drag over a wave, for its µV peak-to-peak and its frequency.'],
    ['Mark what you find', 'Press E over the tracing, or double-click it. Marks are listed in the Marks panel; click one to go there.'],
    ['Check yourself', 'Reveal (R) marks the ground truth on the tracing. In a review EEG it opens once you submit the report.'],
  ];
  return (
    <div class="dialog-backdrop" onClick={onClose}>
      <div class="dialog win" role="dialog" aria-modal="true" aria-labelledby="gs-title" ref={ref} onClick={(e) => e.stopPropagation()}>
        <div class="win__title">
          <h2 id="gs-title">Getting started</h2>
        </div>
        <div class="win__body">
          <ol class="guide-steps">
            {steps.map(([h, t]) => (
              <li>
                <b>{h}.</b> {t}
              </li>
            ))}
          </ol>
          <p class="station-tip">Panels can be moved by dragging their title bars; View → Reset interface puts everything back.</p>
          <div class="dialog__actions">
            <button type="button" class="btn" onClick={onShortcuts}>
              Keyboard shortcuts…
            </button>
            <button type="button" class="btn btn--default" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Shortcuts({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('.btn--default')?.focus();
  }, []);
  const rows: Array<[string, string]> = [
    ['← / →  (PgUp / PgDn)', 'Previous / next page'],
    ['Home / End', 'First / last page'],
    ['↑ or +', 'Increase gain (lower µV/mm)'],
    ['↓ or −', 'Decrease gain (higher µV/mm)'],
    ['M / Shift+M', 'Next / previous montage'],
    ['T / Shift+T', 'Next / previous display time (or paper speed)'],
    ['P', 'Switch between display time (s) and paper speed (mm/s)'],
    ['N', 'Toggle the 60 Hz notch'],
    ['G', '0.2 s time lines'],
    ['H', '5 mm amplitude lines'],
    ['B  (or Shift+drag)', 'Measure box: µV peak-to-peak and dominant Hz'],
    ['E  (or double-click)', 'Add a mark at the pointer (or click the event strip)'],
    ['Click a mark', 'Select it and edit its name and comment; drag its chip to move it'],
    ['Delete', 'Delete the selected mark (or the one under the pointer)'],
    ['Ctrl+Z / Ctrl+Y', 'Undo / redo a change to the marks'],
    ['[ / ]', 'Previous / next mark'],
    ['R', 'Reveal: mark the ground truth and the stage'],
    ['K', 'Spike detections: show or hide them'],
    ['F', 'Field map at the cursor'],
    ['L', 'ACNS (T7/P7) or classic (T3/T5) names'],
    ['Esc', 'Close / clear pinned channel'],
  ];
  return (
    <div class="dialog-backdrop" onClick={onClose}>
      <div class="dialog win" role="dialog" aria-modal="true" aria-labelledby="sc-title" ref={ref} onClick={(e) => e.stopPropagation()}>
        <div class="win__title">
          <h2 id="sc-title">Keyboard shortcuts</h2>
        </div>
        <div class="win__body">
          <p class="station-tip">
            The recording is synthetic: a 19-channel 10-20 EEG generated in your browser. The same recording and seed always
            give the same tracing, so the page address shows someone else exactly this page.
          </p>
          <table class="shortcuts">
            <tbody>
              {rows.map(([k, v]) => (
                <tr>
                  <th scope="row">
                    <kbd>{k}</kbd>
                  </th>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div class="dialog__actions">
            <button type="button" class="btn btn--default" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ title-bar icon */

const STATION_ICON = iconRects('station');

function StationIcon() {
  return (
    <svg class="px-icon" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      {STATION_ICON.map((r) => (
        <rect x={r.x} y={r.y} width={r.w} height="1" style={{ fill: r.fill }} />
      ))}
    </svg>
  );
}

/** Input 2 of a channel in words: one electrode, the two ears, or a computed reference. */
function describeInput2(input2: string[], labels: LabelStyle): string {
  const names = input2.map((e) => electrodeName(e, labels));
  if (input2.length > 6) return `average of all ${input2.length}`;
  return input2.length > 1 ? `mean of ${names.join(', ')}` : names[0];
}
