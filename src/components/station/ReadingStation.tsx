import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { SignalClient, type RecordingInfo } from '../../engine/client';
import { HFF_OPTIONS, LFF_OPTIONS, NOTCH_OPTIONS, type FilterSettings } from '../../engine/filters';
import { MONTAGES } from '../../engine/montage';
import type { Derived } from '../../engine/pipeline';
import { SCENARIOS } from '../../engine/scenarios';
import { STATE_LABELS, type State } from '../../engine/timeline';
import HeadMap from './HeadMap';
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

  /* ---------- view ---------- */
  return (
    <div class="station" ref={rootRef} data-ready={derived && !busy ? 'true' : 'false'}>
      <div class="station__console" role="toolbar" aria-label="Display settings">
        <div class="ctl ctl--montage">
          <span class="ctl__label" id="lbl-montage">Montage</span>
          <div class="seg" role="radiogroup" aria-labelledby="lbl-montage">
            {MONTAGES.map((m) => (
              <button
                type="button"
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
        </div>

        <div class="ctl">
          <span class="ctl__label" id="lbl-sens">Sensitivity</span>
          <div class="stepper" role="group" aria-labelledby="lbl-sens">
            <button type="button" aria-label="Decrease gain (more µV per mm)" onClick={() => stepSensitivity(-1)} disabled={s.sensitivity === SENSITIVITIES.at(-1)}>
              −
            </button>
            <output aria-live="off" data-testid="sensitivity">
              {s.sensitivity}
              <small> µV/mm</small>
            </output>
            <button type="button" aria-label="Increase gain (fewer µV per mm)" onClick={() => stepSensitivity(1)} disabled={s.sensitivity === SENSITIVITIES[0]}>
              +
            </button>
          </div>
        </div>

        <div class="ctl">
          <span class="ctl__label" id="lbl-tb">Timebase</span>
          <div class="seg" role="radiogroup" aria-labelledby="lbl-tb">
            {TIMEBASES.map((tb) => (
              <button type="button" role="radio" aria-checked={tb === s.timebase} onClick={() => setTimebase(tb)} title={`${tb} seconds per page`}>
                {tb}
                <small>s</small>
              </button>
            ))}
          </div>
        </div>

        <label class="ctl">
          <span class="ctl__label">LFF</span>
          <select value={s.filters.lff} onChange={(e) => update({ filters: { ...s.filters, lff: Number((e.target as HTMLSelectElement).value) } })}>
            {LFF_OPTIONS.map((v) => (
              <option value={v}>{hz(v)}</option>
            ))}
          </select>
        </label>
        <label class="ctl">
          <span class="ctl__label">HFF</span>
          <select value={s.filters.hff} onChange={(e) => update({ filters: { ...s.filters, hff: Number((e.target as HTMLSelectElement).value) } })}>
            {HFF_OPTIONS.map((v) => (
              <option value={v}>{hz(v)}</option>
            ))}
          </select>
        </label>
        <label class="ctl">
          <span class="ctl__label">Notch</span>
          <select value={s.filters.notch} onChange={(e) => update({ filters: { ...s.filters, notch: Number((e.target as HTMLSelectElement).value) } })}>
            {NOTCH_OPTIONS.map((v) => (
              <option value={v}>{hz(v)}</option>
            ))}
          </select>
        </label>

        <div class="ctl ctl--toggles">
          <span class="ctl__label">Overlay</span>
          <div class="seg">
            <button type="button" aria-pressed={s.reveal} onClick={() => update({ reveal: !s.reveal })} title="Mark the generator's ground truth on the tracing (R)">
              Reveal
            </button>
            <button type="button" aria-pressed={s.field} onClick={() => update({ field: !s.field })} title="Scalp voltage map at the cursor (F)">
              Field
            </button>
            <button type="button" aria-pressed={s.labels === 'classic'} onClick={() => update({ labels: s.labels === 'acns' ? 'classic' : 'acns' })} title="Show classic names T3/T4/T5/T6 instead of ACNS T7/T8/P7/P8 (L)">
              T3/T5
            </button>
          </div>
        </div>

        <button type="button" class="ctl ctl--help" onClick={() => setHelp(true)} aria-haspopup="dialog" title="Keyboard shortcuts (?)">
          <kbd>?</kbd>
        </button>
      </div>

      <div class="station__body">
        <div class="station__labels" aria-hidden="false">
          <div class="station__labels-head">
            <span class="mono">{montage.short}</span>
          </div>
          {channels.map((c, i) => {
            const v = c.aux ? '--ink-2' : regionVar(c.input1[0] ?? '');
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
              <span class="station__pulse" aria-hidden="true" />
              Generating synthetic recording…
            </div>
          )}
          {error && (
            <div class="station__loading" role="alert">
              The signal engine hit a problem: {error}
            </div>
          )}
          <div class="station__scalebar" aria-hidden="true" style={{ height: `${7 * PX_PER_MM}px` }}>
            <span>{scaleBarUv} µV</span>
          </div>
        </div>

        <aside class="station__rail" aria-label="Head map and readout">
          <HeadMap
            input1={mapIn1}
            input2={mapIn2}
            field={field}
            fieldScale={fieldScale}
            labelStyle={s.labels}
            onElectrode={setHoverElectrode}
            activeElectrode={hoverElectrode}
          />
          <div class="readout">
            <div class="readout__row">
              <span class="eyebrow">Cursor</span>
              <span class="mono" data-testid="cursor-time">{cursor ? `${cursor.t.toFixed(2)} s` : '—'}</span>
            </div>
            <div class="readout__row">
              <span class="eyebrow">Channel</span>
              <span class="mono">{hiChannel ? relabel(hiChannel.label, s.labels) : '—'}</span>
            </div>
            <div class="readout__row">
              <span class="eyebrow">Value</span>
              <span class="mono">{cursorValue !== null ? `${cursorValue > 0 ? '+' : ''}${cursorValue.toFixed(1)} µV` : '—'}</span>
            </div>
            <div class="readout__row">
              <span class="eyebrow">State</span>
              <span class="mono">{pageState ? STATE_LABELS[pageState] : '—'}</span>
            </div>
            {s.field && (
              <div class="legend" aria-hidden={!field}>
                <span class="legend__bar" />
                <span class="mono">−{fieldScale}</span>
                <span class="mono">0</span>
                <span class="mono">+{fieldScale} µV</span>
              </div>
            )}
            <p class="readout__hint">
              {s.field ? 'Hover the tracing to see the scalp field (average reference). ' : ''}
              Hover a label to light its electrodes.
            </p>
          </div>
        </aside>
      </div>

      <div class="station__footer">
        <div class="pager">
          <button type="button" class="btn btn--ghost pager__btn" onClick={() => goPage(safePage - 1)} disabled={safePage === 0} aria-label="Previous page">
            ◀
          </button>
          <span class="pager__pos mono" data-testid="page-position">
            {safePage + 1}/{pages} · {fmt(t0)}–{fmt(Math.min(duration, t0 + s.timebase))}
          </span>
          <button type="button" class="btn btn--ghost pager__btn" onClick={() => goPage(safePage + 1)} disabled={safePage >= pages - 1} aria-label="Next page">
            ▶
          </button>
        </div>
        <Hypnogram info={info} t0={t0} seconds={s.timebase} onSeek={(t) => goPage(Math.floor(t / s.timebase))} />
        <div class="recording">
          <label>
            <span class="ctl__label">Recording</span>
            <select value={s.scenario} onChange={(e) => (update({ scenario: (e.target as HTMLSelectElement).value }), setPage(0))}>
              {SCENARIOS.map((x) => (
                <option value={x.id}>{x.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span class="ctl__label">Seed</span>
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
          <button type="button" class="btn btn--ghost" onClick={() => update({ seed: Math.floor(Math.random() * 1e6) }, 'New recording')} title="Generate a new example">
            New example
          </button>
        </div>
      </div>
      <p class="station__about">
        <span class="badge">Synthetic</span> {scenario?.description} Same seed, same tracing: share the page address to
        show this exact page to someone else.
      </p>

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
    ref.current?.querySelector('button')?.focus();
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
    ['L', 'ACNS (T7/P7) ⇄ classic (T3/T5) names'],
    ['Esc', 'Close / clear pinned channel'],
  ];
  return (
    <div class="dialog-backdrop" onClick={onClose}>
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="sc-title" ref={ref} onClick={(e) => e.stopPropagation()}>
        <div class="dialog__head">
          <h2 id="sc-title">Keyboard shortcuts</h2>
          <button type="button" class="btn btn--ghost" onClick={onClose} aria-label="Close shortcuts">
            Close
          </button>
        </div>
        <dl class="shortcuts">
          {rows.map(([k, v]) => (
            <>
              <dt>
                <kbd>{k}</kbd>
              </dt>
              <dd>{v}</dd>
            </>
          ))}
        </dl>
      </div>
    </div>
  );
}

