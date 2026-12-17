import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Spectrogram as Spec } from '../../engine/spectrogram';
import { turbo } from '../../engine/spectrogram';
import { clockAt, fmtClock } from '../../lib/clock';
import type { FftMode } from './layout';
import { cssVar } from './regions';

/**
 * Height of each hemisphere's band, the gap between them, and the time axis (CSS px). Kept low
 * (about 50 px in all) so the tracing keeps most of the screen.
 */
const ROW_H = 17;
const GAP = 2;
const AXIS_H = 13;
const BAND_H = 2 * ROW_H + GAP;
const HEIGHT = BAND_H + AXIS_H;

interface Props {
  spec: Spec | null;
  duration: number;
  /** Current page start and length (s): outlined on the spectrogram. */
  t0: number;
  seconds: number;
  clockStart: number;
  themeTick: number;
  /** Global (one row, both hemispheres averaged) or hemispheric (left and right rows). */
  mode: FftMode;
  onSeek: (t: number) => void;
}

interface Hover {
  t: number;
  f: number;
  db: number;
  side: 'Global' | 'Left' | 'Right';
}

/** Colour image (cols × bins) of one hemisphere: low frequencies at the bottom. */
function toImage(spec: Spec, side: Float32Array): HTMLCanvasElement {
  const bins = spec.freqs.length;
  const c = document.createElement('canvas');
  c.width = spec.cols;
  c.height = bins;
  const img = c.getContext('2d')!.createImageData(spec.cols, bins);
  const span = spec.hi - spec.lo;
  for (let col = 0; col < spec.cols; col++) {
    for (let k = 0; k < bins; k++) {
      const [r, g, b] = turbo((side[col * bins + k] - spec.lo) / span);
      const o = ((bins - 1 - k) * spec.cols + col) * 4;
      img.data[o] = r;
      img.data[o + 1] = g;
      img.data[o + 2] = b;
      img.data[o + 3] = 255;
    }
  }
  c.getContext('2d')!.putImageData(img, 0, 0);
  return c;
}

/**
 * The colour density spectral array under (or over) the tracing. Its frame repeats the tracing's
 * columns: the row names and power gauge stand in the channel-label column and the image spans
 * exactly the tracing's width, so its time axis lines up with the page and jump bar above it.
 * The global / hemispheric switch is in the panel's title bar (see FftModeSwitch); hovering
 * shows time, frequency and power in the axis row.
 */
export default function Spectrogram({ spec, duration, t0, seconds, clockStart, themeTick, mode, onSeek }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<Hover | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.floor(el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A readout from the other mode would name the wrong row.
  useEffect(() => setHover(null), [mode]);

  const images = useMemo(
    () => (spec ? { left: toImage(spec, spec.left), right: toImage(spec, spec.right), both: toImage(spec, spec.both) } : null),
    [spec],
  );

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(width * dpr);
    cv.height = Math.round(HEIGHT * dpr);
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = cssVar('--viewer-bg');
    ctx.fillRect(0, 0, width, HEIGHT);
    if (!spec || !images) return;
    const w = width;
    const covered = spec.cols * spec.step; // seconds the columns span
    const iw = (covered / duration) * w;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (mode === 'merged') ctx.drawImage(images.both, 0, 0, iw, BAND_H);
    else {
      ctx.drawImage(images.left, 0, 0, iw, ROW_H);
      ctx.drawImage(images.right, 0, ROW_H + GAP, iw, ROW_H);
    }

    // Current page: a white-and-black outline that shows on every colour.
    const x0 = Math.round((t0 / duration) * w);
    const x1 = Math.max(x0 + 3, Math.round(((t0 + seconds) / duration) * w));
    const bandH = BAND_H;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(x0 + 1.5, 1.5, x1 - x0 - 3, bandH - 3);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#000000';
    ctx.strokeRect(x0 + 0.5, 0.5, x1 - x0 - 1, bandH - 1);

    // Time axis: clock time at whole minutes (or every 5 min for long recordings).
    const axisY = bandH;
    ctx.fillStyle = cssVar('--face');
    ctx.fillRect(0, axisY, w, AXIS_H);
    ctx.strokeStyle = cssVar('--lo2');
    ctx.fillStyle = cssVar('--ink');
    ctx.font = `400 10px ${cssVar('--font-mono') || 'monospace'}`;
    ctx.textBaseline = 'middle';
    const every = duration > 15 * 60 ? 300 : 60;
    const start = clockAt(clockStart, 0);
    const startSec = start.getMinutes() * 60 + start.getSeconds() + start.getMilliseconds() / 1000;
    ctx.beginPath();
    for (let t = (every - (startSec % every)) % every; t <= duration; t += every) {
      const x = Math.round((t / duration) * w) + 0.5;
      ctx.moveTo(x, axisY);
      ctx.lineTo(x, axisY + 4);
      const label = fmtClock(clockAt(clockStart, t)).slice(0, 5);
      const tw = ctx.measureText(label).width;
      ctx.fillText(label, Math.min(Math.max(2, x - tw / 2), w - tw - 2), axisY + AXIS_H / 2 + 1);
    }
    ctx.stroke();
  }, [spec, images, width, duration, t0, seconds, clockStart, themeTick, mode]);

  const locate = (e: PointerEvent): Hover | null => {
    if (!spec || !width) return null;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const t = Math.min(duration, Math.max(0, (x / r.width) * duration));
    const bins = spec.freqs.length;
    const col = Math.min(spec.cols - 1, Math.floor(t / spec.step));
    const bin = (yy: number, h: number) => Math.min(bins - 1, Math.max(0, Math.floor((1 - yy / h) * bins)));
    if (mode === 'merged') {
      if (y < 0 || y >= BAND_H) return null;
      const k = bin(y, BAND_H);
      return { t, f: spec.freqs[k], db: spec.both[col * bins + k], side: 'Global' };
    }
    const inLeft = y < ROW_H;
    const inRight = y >= ROW_H + GAP && y < BAND_H;
    if (!inLeft && !inRight) return null;
    const k = bin(inLeft ? y : y - ROW_H - GAP, ROW_H);
    const side = inLeft ? spec.left : spec.right;
    return { t, f: spec.freqs[k], db: side[col * bins + k], side: inLeft ? 'Left' : 'Right' };
  };
  const seekFrom = (e: PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    onSeek(Math.min(duration - 0.001, Math.max(0, ((e.clientX - r.left) / r.width) * duration)));
  };

  const fmax = spec ? spec.freqs[spec.freqs.length - 1] : 20;
  const fmin = spec ? spec.freqs[0] : 1;
  const gradient = useMemo(
    () =>
      `linear-gradient(to top, ${Array.from({ length: 11 }, (_, i) => {
        const [r, g, b] = turbo(i / 10);
        return `rgb(${r} ${g} ${b}) ${i * 10}%`;
      }).join(', ')})`,
    [],
  );

  const rows = mode === 'merged' ? `${BAND_H}px ${AXIS_H}px` : `${ROW_H}px ${GAP}px ${ROW_H}px ${AXIS_H}px`;
  const hoverX = hover ? (hover.t / duration) * width : 0;
  return (
    <div class="spectro">
      <div class="spectro__axis mono" style={{ gridTemplateRows: rows }}>
        {mode === 'merged' ? (
          <span class="spectro__side" style={{ gridRow: 1 }} aria-hidden="true">
            Global
          </span>
        ) : (
          <>
            <span class="spectro__side" style={{ gridRow: 1 }} aria-hidden="true">
              Left
            </span>
            <span class="spectro__side" style={{ gridRow: 3 }} aria-hidden="true">
              Right
            </span>
          </>
        )}
        <span
          class="spectro__gauge"
          role="img"
          aria-label={spec ? `Power scale: ${spec.lo.toFixed(0)} dB (dark blue) to ${spec.hi.toFixed(0)} dB (red), re 1 µV²/Hz` : 'Power scale'}
          title="Power spectral density, dB re 1 µV²/Hz (2 s Hann-windowed FFT every 1 s)"
          data-testid="spectro-gauge"
          style={{ gridRow: mode === 'merged' ? '1' : '1 / 4' }}
        >
          <span class="spectro__gauge-bar" style={{ background: gradient }} aria-hidden="true">
            {hover && spec && (
              <span
                class="spectro__gauge-tick"
                style={{ bottom: `${Math.min(100, Math.max(0, ((hover.db - spec.lo) / (spec.hi - spec.lo)) * 100))}%` }}
              />
            )}
          </span>
          <span class="spectro__gauge-labels" aria-hidden="true">
            <span>{spec ? spec.hi.toFixed(0) : '--'}</span>
            <span>{spec ? spec.lo.toFixed(0) : '--'}</span>
          </span>
        </span>
        <span class="spectro__unit" style={{ gridRow: mode === 'merged' ? 2 : 4 }} aria-hidden="true">
          <span>
            {Math.round(fmin)}–{Math.round(fmax)} Hz
          </span>
          <span>dB</span>
        </span>
      </div>
      <div
        class="spectro__plot"
        ref={wrap}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          seekFrom(e as unknown as PointerEvent);
        }}
        onPointerMove={(e) => {
          setHover(locate(e as unknown as PointerEvent));
          if ((e as PointerEvent).buttons & 1) seekFrom(e as unknown as PointerEvent);
        }}
        onPointerLeave={() => setHover(null)}
      >
        <canvas
          ref={canvas}
          role="img"
          data-testid="spectrogram"
          aria-label={`Colour density spectral array (FFT spectrogram) of the whole recording, ${mode === 'merged' ? 'global: power averaged over both hemispheres' : 'hemispheric: left and right rows'}, ${Math.round(fmin)} to ${Math.round(fmax)} Hz, power from low (dark blue) to high (red), in dB re 1 µV²/Hz. The current page is outlined. Click to go to a time.`}
          style={{ width: `${width}px`, height: `${HEIGHT}px` }}
        />
        {hover && (
          <output
            class="spectro__readout mono"
            data-testid="spectro-readout"
            style={{ height: `${AXIS_H}px`, ...(hoverX > width / 2 ? { right: `${Math.max(0, width - hoverX + 6)}px` } : { left: `${hoverX + 6}px` }) }}
          >
            {hover.side} · {fmtClock(clockAt(clockStart, hover.t))} · {hover.f.toFixed(1)} Hz · {hover.db.toFixed(0)} dB
          </output>
        )}
      </div>
    </div>
  );
}

/** Global / hemispheric switch, in the spectrogram panel's title bar. */
export function FftModeSwitch({ mode, onMode }: { mode: FftMode; onMode: (m: FftMode) => void }) {
  return (
    <span class="spectro__modes" role="group" aria-label="Spectrogram rows">
      {(
        [
          ['merged', 'Global', 'One row: power averaged over both hemispheres'],
          ['split', 'Hemispheric', 'Two rows: left and right hemispheres'],
        ] as const
      ).map(([m, label, tip]) => (
        <button
          type="button"
          class="btn spectro__mode"
          aria-pressed={mode === m}
          title={tip}
          onClick={() => mode !== m && onMode(m)}
          onPointerDown={(e) => e.stopPropagation()}
          draggable={false}
        >
          {label}
        </button>
      ))}
    </span>
  );
}
