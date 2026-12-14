import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { SignalClient, type RecordingInfo } from '../../engine/client';
import { HFF_OPTIONS, LFF_OPTIONS, NOTCH_OPTIONS, type FilterSettings } from '../../engine/filters';
import { MONTAGES } from '../../engine/montage';
import type { Derived } from '../../engine/pipeline';
import { SCENARIOS } from '../../engine/scenarios';
import { STATE_LABELS, type State } from '../../engine/timeline';
import HeadMap from './HeadMap';
import Menubar, { type Menu } from './Menubar';
import { iconRects } from '../../lib/pixel-icons';
import { getTrace, setTrace, TRACE_LABEL, type TraceDisplay } from '../../lib/display';
import { regionVar, relabel, type LabelStyle } from './regions';
import { AUX_GAIN, PX_PER_MM, drawCursor, drawTraces, layoutRows, type Layout } from './render';

export const SENSITIVITIES = [1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 100];
export const TIMEBASES = [10, 15, 20, 30];

interface Settings {
  scenario: string;
  seed: number;
  montage: string;
  sensitivity: number;
  timebase: number;
  filters: FilterSettings;
  labels: LabelStyle;
  reveal: boolean;
  field: boolean;
}

const DEFAULTS: Settings = {
  scenario: 'routine-adult',
  seed: 1020,
  montage: 'longitudinal-bipolar',
  sensitivity: 7,
  timebase: 10,
  filters: { lff: 1, hff: 70, notch: 0 },
  labels: 'acns',
  reveal: false,
  field: true,
};

const STORE = 'electrodex:station';

function loadSettings(): { s: Settings; page: number } {
  let s = { ...DEFAULTS, filters: { ...DEFAULTS.filters } };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    s = { ...s, ...pick(saved, ['montage', 'sensitivity', 'timebase', 'labels', 'reveal', 'field']) };
    if (saved.filters) s.filters = { ...s.filters, ...saved.filters };
  } catch {}
  // Deep links (for teaching conferences) override saved preferences.
  const q = new URLSearchParams(location.search);
  if (q.get('scenario') && SCENARIOS.some((x) => x.id === q.get('scenario'))) s.scenario = q.get('scenario')!;
  if (q.get('seed') && /^\d+$/.test(q.get('seed')!)) s.seed = Number(q.get('seed'));
  if (q.get('montage') && MONTAGES.some((m) => m.id === q.get('montage'))) s.montage = q.get('montage')!;
  const t = Number(q.get('t'));
  const page = Number.isFinite(t) && t > 0 ? Math.floor(t / s.timebase) : 0;
  return { s, page };
}

function pick<T extends object>(o: any, keys: (keyof T)[]): Partial<T> {
  const out: any = {};
  for (const k of keys) if (o && o[k] !== undefined) out[k] = o[k];
  return out;
}

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const hz = (v: number) => (v === 0 ? 'Off' : `${v} Hz`);

export default function ReadingStation() {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [page, setPage] = useState(0);
  const [info, setInfo] = useState<RecordingInfo | null>(null);
  const [derived, setDerived] = useState<Derived | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoverRow, setHoverRow] = useState<number | null>(null);
  const [pinnedRow, setPinnedRow] = useState<number | null>(null);
  const [hoverElectrode, setHoverElectrode] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ x: number; t: number } | null>(null);
  const [help, setHelp] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [size, setSize] = useState({ w: 900, h: 560 });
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

  /* ---------- lifecycle ---------- */
  useEffect(() => {
    const { s: loaded, page: p } = loadSettings();
    setSettings(loaded);
    setPage(p);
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

  // Persist display preferences; keep the URL shareable.
  useEffect(() => {
    if (!ready) return;
    try {
      const { scenario: _a, seed: _b, ...prefs } = s;
      localStorage.setItem(STORE, JSON.stringify(prefs));
    } catch {}
    const q = new URLSearchParams({ scenario: s.scenario, seed: String(s.seed), montage: s.montage, t: String(page * s.timebase) });
    history.replaceState(null, '', `${location.pathname}?${q}`);
  }, [ready, s, page]);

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

  // Montage + filters (in the worker).
  useEffect(() => {
    if (!info || !client.current) return;
    let live = true;
    setBusy(true);
    client.current
      .derive(s.montage, s.filters)
      .then((d) => {
        if (!live) return;
        setDerived(d);
        setBusy(false);
      })
      .catch((e) => live && setError(String(e.message || e)));
    return () => {
      live = false;
    };
  }, [info, s.montage, s.filters.lff, s.filters.hff, s.filters.notch]);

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

  /* ---------- derived values ---------- */
  const duration = info ? info.n / info.fs : 0;
  const pages = Math.max(1, Math.ceil(duration / s.timebase - 1e-9));
  const safePage = Math.min(page, pages - 1);
  const t0 = safePage * s.timebase;
  const channels = derived?.channels ?? [];
  const layout: Layout = useMemo(() => layoutRows(channels, size.w, size.h), [channels, size.w, size.h]);
  const activeRow = hoverRow ?? pinnedRow;

  const highlightRows = useMemo(() => {
    const set = new Set<number>();
    if (activeRow !== null) set.add(activeRow);
    if (hoverElectrode) channels.forEach((c, i) => (c.input1.includes(hoverElectrode) || (c.input2.length < 6 && c.input2.includes(hoverElectrode))) && set.add(i));
    return set;
  }, [activeRow, hoverElectrode, channels]);

  const revealAnnotations = useMemo(
    () => (info ? info.annotations.filter((a) => a.pattern !== 'posterior-dominant-rhythm' && a.end - a.start < 10) : []),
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
        seconds: s.timebase,
        sensitivity: s.sensitivity,
        highlight: highlightRows,
        annotations: s.reveal ? revealAnnotations : null,
        annotationRows,
      }),
    );
    return () => cancelAnimationFrame(id);
  }, [derived, info, layout, t0, s.timebase, s.sensitivity, highlightRows, s.reveal, revealAnnotations, annotationRows, themeTick]);

  useEffect(() => {
    const cv = overlayCanvas.current;
    if (!cv) return;
    drawCursor(cv, layout, cursor ? cursor.x : null);
  }, [cursor, layout, themeTick]);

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
    setPage(np);
    setAnnounce(`Page ${np + 1} of ${pages}, ${fmt(np * s.timebase)} to ${fmt(Math.min(duration, (np + 1) * s.timebase))}`);
  };

  const cycleMontage = (dir: 1 | -1) => {
    const i = MONTAGES.findIndex((m) => m.id === s.montage);
    const m = MONTAGES[(i + dir + MONTAGES.length) % MONTAGES.length];
    setPinnedRow(null);
    update({ montage: m.id }, `Montage: ${m.label}`);
  };

  const stepSensitivity = (dir: 1 | -1) => {
    // dir +1 = bigger traces = lower µV/mm
    const i = SENSITIVITIES.indexOf(s.sensitivity);
    const j = Math.max(0, Math.min(SENSITIVITIES.length - 1, (i < 0 ? 4 : i) - dir));
    update({ sensitivity: SENSITIVITIES[j] }, `Sensitivity ${SENSITIVITIES[j]} microvolts per millimetre`);
  };

  const setTimebase = (tb: number) => {
    const center = t0;
    update({ timebase: tb }, `Timebase ${tb} seconds per page`);
    setPage(Math.floor(center / tb));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (target?.closest?.('[role="menubar"]')) return;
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
        case 'T': {
          const i = TIMEBASES.indexOf(s.timebase);
          setTimebase(TIMEBASES[(i + (e.key === 'T' ? -1 : 1) + TIMEBASES.length) % TIMEBASES.length]);
          break;
        }
        case 'r':
        case 'R':
          update({ reveal: !s.reveal }, s.reveal ? 'Reveal off' : 'Reveal on');
          break;
        case 'f':
        case 'F':
          update({ field: !s.field }, s.field ? 'Field map off' : 'Field map on');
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
        case 'Escape':
          setHelp(false);
          setPinnedRow(null);
          break;
        default:
          handled = false;
      }
      if (handled) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onPlotMove = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const t = t0 + (x / r.width) * s.timebase;
    setCursor({ x, t: Math.min(duration - 1 / 256, Math.max(0, t)) });
    // Nearest row
    let best: number | null = null;
    let bd = Infinity;
    layout.rows.forEach((ry, i) => {
      const d = Math.abs(ry - y);
      if (d < bd) (bd = d), (best = i);
    });
    setHoverRow(bd < layout.rowH * 0.6 ? best : null);
  };

  const cursorValue = useMemo(() => {
    if (!cursor || activeRow === null || !derived || !info) return null;
    const v = derived.data[activeRow]?.[Math.round(cursor.t * info.fs)];
    return v === undefined ? null : v;
  }, [cursor, activeRow, derived, info]);

  const pageState = stateAt(t0 + s.timebase / 2);
  const montage = MONTAGES.find((m) => m.id === s.montage)!;
  const scenario = SCENARIOS.find((x) => x.id === s.scenario)!;
  const onPage = revealAnnotations.filter((a) => a.end > t0 && a.start < t0 + s.timebase);
  const description = info
    ? `EEG tracing, ${montage.label}, page ${safePage + 1} of ${pages}, ${fmt(t0)} to ${fmt(Math.min(duration, t0 + s.timebase))}. ` +
      `State: ${pageState ? STATE_LABELS[pageState] : 'unknown'}. Sensitivity ${s.sensitivity} µV/mm, ` +
      `filters LFF ${hz(s.filters.lff)}, HFF ${hz(s.filters.hff)}, notch ${hz(s.filters.notch)}.` +
      (s.reveal && onPage.length ? ` Marked on this page: ${onPage.map((a) => `${a.label} at ${a.start.toFixed(1)} s`).join('; ')}.` : '')
    : 'Loading tracing';

  const hiChannel = activeRow !== null ? channels[activeRow] : null;
  const mapIn1 = hiChannel?.input1 ?? (hoverElectrode ? [hoverElectrode] : []);
  const mapIn2 = hiChannel?.input2 ?? [];
  const scaleBarUv = s.sensitivity * 7; // 7 mm bar

  const newExample = () => (update({ seed: Math.floor(Math.random() * 1e6) }, 'New example generated'), setPage(0));
  const copyLink = () => {
    navigator.clipboard?.writeText(location.href).then(
      () => setAnnounce('Link to this page copied'),
      () => setAnnounce('Could not copy the link'),
    );
  };
  const setFilter = (patch: Partial<FilterSettings>) => update({ filters: { ...s.filters, ...patch } });
  // Read on every render; a theme event (themeTick) re-renders after a change.
  const traceDisplay: TraceDisplay = ready ? getTrace() : 'paper';

  const menus: Menu[] = [
    {
      label: 'File',
      groups: [
        { items: [{ kind: 'action', label: 'New example', onSelect: newExample }] },
        {
          label: 'Recording',
          items: SCENARIOS.map((x) => ({
            kind: 'radio' as const,
            label: x.label,
            checked: x.id === s.scenario,
            onSelect: () => (update({ scenario: x.id }), setPage(0)),
          })),
        },
        { items: [{ kind: 'action', label: 'Copy link to this page', onSelect: copyLink }] },
      ],
    },
    {
      label: 'View',
      groups: [
        {
          label: 'Timebase',
          items: TIMEBASES.map((tb) => ({
            kind: 'radio' as const,
            label: `${tb} s per page`,
            checked: tb === s.timebase,
            shortcut: tb === s.timebase ? 'T' : undefined,
            onSelect: () => setTimebase(tb),
          })),
        },
        {
          items: [
            { kind: 'action', label: 'Bigger traces', shortcut: '↑', disabled: s.sensitivity === SENSITIVITIES[0], onSelect: () => stepSensitivity(1) },
            { kind: 'action', label: 'Smaller traces', shortcut: '↓', disabled: s.sensitivity === SENSITIVITIES.at(-1), onSelect: () => stepSensitivity(-1) },
          ],
        },
        {
          items: [
            { kind: 'check', label: 'Reveal ground truth', shortcut: 'R', checked: s.reveal, onSelect: () => update({ reveal: !s.reveal }) },
            { kind: 'check', label: 'Field map at cursor', shortcut: 'F', checked: s.field, onSelect: () => update({ field: !s.field }) },
            { kind: 'check', label: 'Classic names (T3/T5)', shortcut: 'L', checked: s.labels === 'classic', onSelect: () => update({ labels: s.labels === 'acns' ? 'classic' : 'acns' }) },
          ],
        },
        {
          label: 'Tracing',
          items: (['paper', 'phosphor'] as const).map((v) => ({
            kind: 'radio' as const,
            label: TRACE_LABEL[v],
            checked: traceDisplay === v,
            onSelect: () => (setTrace(v), setAnnounce(`Tracing: ${TRACE_LABEL[v]}`)),
          })),
        },
      ],
    },
    {
      label: 'Montage',
      groups: [
        {
          label: 'Montage',
          items: MONTAGES.map((m) => ({
            kind: 'radio' as const,
            label: m.label,
            checked: m.id === s.montage,
            shortcut: m.short,
            onSelect: () => (setPinnedRow(null), update({ montage: m.id }, `Montage: ${m.label}`)),
          })),
        },
      ],
    },
    {
      label: 'Filters',
      groups: [
        { label: 'Low-frequency filter', items: LFF_OPTIONS.map((v) => ({ kind: 'radio' as const, label: `LFF ${hz(v)}`, checked: v === s.filters.lff, onSelect: () => setFilter({ lff: v }) })) },
        { label: 'High-frequency filter', items: HFF_OPTIONS.map((v) => ({ kind: 'radio' as const, label: `HFF ${hz(v)}`, checked: v === s.filters.hff, onSelect: () => setFilter({ hff: v }) })) },
        { label: 'Notch', items: NOTCH_OPTIONS.map((v) => ({ kind: 'radio' as const, label: `Notch ${hz(v)}`, checked: v === s.filters.notch, shortcut: v === 60 ? 'N' : undefined, onSelect: () => setFilter({ notch: v }) })) },
      ],
    },
    {
      label: 'Help',
      groups: [
        {
          items: [
            { kind: 'action', label: 'Keyboard shortcuts…', shortcut: '?', onSelect: () => setHelp(true) },
            { kind: 'action', label: 'About Electrodex', onSelect: () => (location.href = new URL('../about/', location.href).href) },
          ],
        },
      ],
    },
  ];

  const status = error ? 'Error' : busy || !derived ? 'Generating…' : 'Ready';

  /* ---------- view ---------- */
  return (
    <div class="station win" ref={rootRef} data-ready={derived && !busy ? 'true' : 'false'}>
      <div class="win__title">
        <StationIcon />
        <h1 id="station-title">Reading Station</h1>
        <span class="win__tag">
          {scenario?.label} · seed {s.seed}
        </span>
      </div>

      <div class="win__menu">
        <Menubar menus={menus} label="Reading Station" />
      </div>

      <div class="station__toolbar" role="toolbar" aria-label="Display settings">
        <div class="tb-group" role="radiogroup" aria-label="Montage">
          {MONTAGES.map((m) => (
            <button
              type="button"
              class="btn tb"
              role="radio"
              aria-checked={m.id === s.montage}
              title={m.label}
              onClick={() => (setPinnedRow(null), update({ montage: m.id }, `Montage: ${m.label}`))}
            >
              {m.short}
              <span class="visually-hidden"> {m.label}</span>
            </button>
          ))}
        </div>

        <span class="tb-sep" aria-hidden="true" />

        <div class="tb-group tb-stepper" role="group" aria-label="Sensitivity">
          <button type="button" class="btn tb" aria-label="Decrease gain (more µV per mm)" onClick={() => stepSensitivity(-1)} disabled={s.sensitivity === SENSITIVITIES.at(-1)}>
            −
          </button>
          <output class="tb-readout" aria-live="off" data-testid="sensitivity">
            {s.sensitivity} µV/mm
          </output>
          <button type="button" class="btn tb" aria-label="Increase gain (fewer µV per mm)" onClick={() => stepSensitivity(1)} disabled={s.sensitivity === SENSITIVITIES[0]}>
            +
          </button>
        </div>

        <span class="tb-sep" aria-hidden="true" />

        <div class="tb-group" role="radiogroup" aria-label="Timebase">
          {TIMEBASES.map((tb) => (
            <button type="button" class="btn tb" role="radio" aria-checked={tb === s.timebase} onClick={() => setTimebase(tb)} title={`${tb} seconds per page`}>
              {tb}s
            </button>
          ))}
        </div>

        <span class="tb-sep" aria-hidden="true" />

        <label class="tb-select">
          <span>LFF</span>
          <select value={s.filters.lff} onChange={(e) => setFilter({ lff: Number((e.target as HTMLSelectElement).value) })}>
            {LFF_OPTIONS.map((v) => (
              <option value={v}>{hz(v)}</option>
            ))}
          </select>
        </label>
        <label class="tb-select">
          <span>HFF</span>
          <select value={s.filters.hff} onChange={(e) => setFilter({ hff: Number((e.target as HTMLSelectElement).value) })}>
            {HFF_OPTIONS.map((v) => (
              <option value={v}>{hz(v)}</option>
            ))}
          </select>
        </label>
        <label class="tb-select">
          <span>Notch</span>
          <select value={s.filters.notch} onChange={(e) => setFilter({ notch: Number((e.target as HTMLSelectElement).value) })}>
            {NOTCH_OPTIONS.map((v) => (
              <option value={v}>{hz(v)}</option>
            ))}
          </select>
        </label>

        <span class="tb-sep" aria-hidden="true" />

        <div class="tb-group" role="group" aria-label="Overlays">
          <button type="button" class="btn tb" aria-pressed={s.reveal} onClick={() => update({ reveal: !s.reveal })} title="Mark the generator's ground truth on the tracing (R)">
            Reveal
          </button>
          <button type="button" class="btn tb" aria-pressed={s.field} onClick={() => update({ field: !s.field })} title="Scalp voltage map at the cursor (F)">
            Field
          </button>
          <button type="button" class="btn tb" aria-pressed={s.labels === 'classic'} onClick={() => update({ labels: s.labels === 'acns' ? 'classic' : 'acns' })} title="Show classic names T3/T4/T5/T6 instead of ACNS T7/T8/P7/P8 (L)">
            T3/T5
          </button>
        </div>

        <button type="button" class="btn tb tb-help" onClick={() => setHelp(true)} aria-haspopup="dialog" title="Keyboard shortcuts (?)">
          <span aria-hidden="true">?</span>
          <span class="visually-hidden">Keyboard shortcuts</span>
        </button>
      </div>

      <div class="station__body">
        <div class="station__trace">
          <div class="station__labels">
            <div class="station__labels-head mono">{montage.short}</div>
            {channels.map((c, i) => {
              const v = c.aux ? '--midline' : regionVar(c.input1[0] ?? '');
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
                  title={c.aux ? `EKG (drawn at ${AUX_GAIN}× the scalp µV/mm)` : `${relabel(c.label, s.labels)}: click to pin highlight`}
                >
                  {relabel(c.label, s.labels)}
                </button>
              );
            })}
          </div>

          <div
            class="station__plot"
            ref={plotRef}
            onPointerMove={onPlotMove as any}
            onPointerLeave={() => (setCursor(null), setHoverRow(null))}
            onClick={() => hoverRow !== null && setPinnedRow(pinnedRow === hoverRow ? null : hoverRow)}
          >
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
            <div class="station__scalebar" aria-hidden="true" style={{ height: `${7 * PX_PER_MM}px` }}>
              <span>{scaleBarUv} µV</span>
            </div>
          </div>
        </div>

        <aside class="station__rail" aria-label="Head map and cursor readout">
          <div class="group">
            <span class="group__label">Head map</span>
            <div class="headmap-well">
              <HeadMap
                input1={mapIn1}
                input2={mapIn2}
                field={field}
                fieldScale={fieldScale}
                labelStyle={s.labels}
                onElectrode={setHoverElectrode}
                activeElectrode={hoverElectrode}
              />
            </div>
            {s.field && (
              <div class="legend" aria-hidden={!field}>
                <span class="legend__bar" />
                <span class="mono">−{fieldScale}</span>
                <span class="mono">0</span>
                <span class="mono">+{fieldScale} µV</span>
              </div>
            )}
          </div>
          <div class="group">
            <span class="group__label">Cursor</span>
            <dl class="readout">
              <div>
                <dt>Time</dt>
                <dd class="mono" data-testid="cursor-time">{cursor ? `${cursor.t.toFixed(2)} s` : '--'}</dd>
              </div>
              <div>
                <dt>Channel</dt>
                <dd class="mono">{hiChannel ? relabel(hiChannel.label, s.labels) : '--'}</dd>
              </div>
              <div>
                <dt>Value</dt>
                <dd class="mono">{cursorValue !== null ? `${cursorValue > 0 ? '+' : ''}${cursorValue.toFixed(1)} µV` : '--'}</dd>
              </div>
              <div>
                <dt>State</dt>
                <dd class="mono">{pageState ? STATE_LABELS[pageState] : '--'}</dd>
              </div>
            </dl>
          </div>
          <p class="readout__hint">
            Point at the tracing to read values{s.field ? ' and see the scalp field (average reference)' : ''}. Point at a
            channel label to light its electrodes.
          </p>
        </aside>
      </div>

      <div class="station__strip">
        <div class="pager">
          <button type="button" class="btn tb" onClick={() => goPage(safePage - 1)} disabled={safePage === 0} aria-label="Previous page">
            ◀
          </button>
          <output class="tb-readout pager__pos" data-testid="page-position">
            {safePage + 1}/{pages} · {fmt(t0)}–{fmt(Math.min(duration, t0 + s.timebase))}
          </output>
          <button type="button" class="btn tb" onClick={() => goPage(safePage + 1)} disabled={safePage >= pages - 1} aria-label="Next page">
            ▶
          </button>
        </div>
        <Hypnogram info={info} t0={t0} seconds={s.timebase} onSeek={(t) => goPage(Math.floor(t / s.timebase))} />
        <div class="recording">
          <label class="tb-select">
            <span>Recording</span>
            <select value={s.scenario} onChange={(e) => (update({ scenario: (e.target as HTMLSelectElement).value }), setPage(0))}>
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
      </div>

      <div class="win__status">
        <span>{status}</span>
        <span>{montage.label}</span>
        <span>
          {s.sensitivity} µV/mm · {s.timebase} s
        </span>
        <span>
          LFF {hz(s.filters.lff)} · HFF {hz(s.filters.hff)} · Notch {hz(s.filters.notch)}
        </span>
        <span class="grow">{pageState ? STATE_LABELS[pageState] : ''}</span>
        <span>{info ? `${info.fs} Hz` : ''}</span>
      </div>

      <div class="visually-hidden" aria-live="polite">
        {announce}
      </div>

      {help && <Shortcuts onClose={() => setHelp(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ hypnogram strip */

const LEVEL: Record<State, number> = { 'awake-eo': 0, 'awake-ec': 1, drowsy: 2, n2: 3, n3: 4 };

function Hypnogram({ info, t0, seconds, onSeek }: { info: RecordingInfo | null; t0: number; seconds: number; onSeek: (t: number) => void }) {
  const W = 1000;
  const H = 46;
  if (!info) return <div class="hypno" />;
  const dur = info.n / info.fs;
  const x = (t: number) => (t / dur) * W;
  const y = (st: State) => 6 + LEVEL[st] * 8.5;
  let d = '';
  info.segments.forEach((g, i) => {
    d += `${i === 0 ? 'M' : 'L'}${x(g.start).toFixed(1)},${y(g.state)} L${x(g.end).toFixed(1)},${y(g.state)} `;
  });
  const onClick = (e: MouseEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    onSeek(((e.clientX - r.left) / r.width) * dur);
  };
  return (
    <div class="hypno">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onClick={onClick as any} role="img" aria-label="Recording overview: sleep-wake states over time. Click to jump.">
        {[0, 1, 2, 3, 4].map((l) => (
          <line x1="0" x2={W} y1={6 + l * 8.5} y2={6 + l * 8.5} class="hypno__grid" />
        ))}
        <rect x={x(t0)} y="0" width={Math.max(3, x(seconds))} height={H} class="hypno__window" />
        <path d={d} class="hypno__line" vector-effect="non-scaling-stroke" />
      </svg>
      <div class="hypno__labels mono" aria-hidden="true">
        <span>EO</span>
        <span>EC</span>
        <span>N1</span>
        <span>N2</span>
        <span>N3</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ shortcuts dialog */

function Shortcuts({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('.btn--default')?.focus();
  }, []);
  const rows: Array<[string, string]> = [
    ['← / →  (PgUp / PgDn)', 'Previous / next page'],
    ['Home / End', 'First / last page'],
    ['↑ or +', 'Bigger traces (lower µV/mm)'],
    ['↓ or −', 'Smaller traces (higher µV/mm)'],
    ['M / Shift+M', 'Next / previous montage'],
    ['T / Shift+T', 'Cycle timebase (10, 15, 20, 30 s)'],
    ['N', 'Toggle the 60 Hz notch'],
    ['R', 'Reveal: mark the ground truth'],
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
