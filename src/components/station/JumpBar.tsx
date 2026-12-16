import { markColorStyle, type MarkColor } from './markColors';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { clockAt, fmtClock } from '../../lib/clock';

/**
 * Jump bar: the whole recording as one strip. The current page is the window; the reader's marks
 * are coloured ticks; the technologist's notes are thin ticks, labelled where there is room; the
 * spike detector's findings are small triangles along the bottom edge. Click or drag anywhere to go
 * there (a tick within a few pixels is snapped to). It sits as the last row of the tracing's frame, so its track is exactly as wide as the tracing.
 */

export interface JumpEvent {
  id: string;
  t: number;
  label: string;
  /** The reader's comment: what the mark is for. */
  note?: string;
  /** Its colour (violet when not set). */
  color?: MarkColor;
}

export interface JumpSpike {
  id: string;
  t: number;
  label: string;
  note: string;
}

interface Props {
  duration: number;
  /** Current page start and length (s). */
  t0: number;
  seconds: number;
  events: JumpEvent[];
  /** The technologist's notes ("HV start", "Photic 9 Hz"). */
  notes?: Array<{ t: number; text: string }>;
  /** Spike detections ("Spike", with a one-line description). */
  spikes?: JumpSpike[];
  clockStart: number;
  onSeek: (t: number) => void;
  /** The selected mark, and a click on a mark's tick (which also goes there). */
  selected?: string | null;
  onPick?: (id: string) => void;
}

/** Snap distance to a mark tick (CSS px). */
const SNAP = 5;

/** Width of a note label per character (9 px monospace), for fitting labels. */
const CHAR_PX = 5.6;

export default function JumpBar({ duration, t0, seconds, events, notes = [], spikes = [], clockStart, onSeek, selected, onPick }: Props) {
  const [hover, setHover] = useState<{ t: number; ev: JumpEvent | null; note?: { t: number; text: string } | null; spike?: JumpSpike | null } | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const [trackW, setTrackW] = useState(0);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTrackW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Which notes get a label: left to right, each where it does not run into the one before.
  const labelled = useMemo(() => {
    const keep = new Set<number>();
    if (!trackW || !duration) return keep;
    let lastRight = -Infinity;
    notes.forEach((n, i) => {
      const x = (n.t / duration) * trackW + 3;
      const w = n.text.length * CHAR_PX;
      if (x < lastRight + 6 || x + w > trackW - 2) return;
      keep.add(i);
      lastRight = x + w;
    });
    return keep;
  }, [notes, trackW, duration]);
  const pct = (t: number) => `${(Math.max(0, Math.min(duration, t)) / (duration || 1)) * 100}%`;

  const locate = (e: PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - r.left;
    const t = Math.min(duration - 0.001, Math.max(0, (x / r.width) * duration));
    let ev: JumpEvent | null = null;
    let best = SNAP;
    for (const v of events) {
      const d = Math.abs((v.t / duration) * r.width - x);
      if (d <= best) (best = d), (ev = v);
    }
    // Marks win; then a technologist's note; then a spike detection.
    let note: { t: number; text: string } | null = null;
    if (!ev) {
      best = SNAP;
      for (const n of notes) {
        const d = Math.abs((n.t / duration) * r.width - x);
        if (d <= best) (best = d), (note = n);
      }
    }
    let spike: JumpSpike | null = null;
    if (!ev && !note) {
      best = SNAP;
      for (const k of spikes) {
        const d = Math.abs((k.t / duration) * r.width - x);
        if (d <= best) (best = d), (spike = k);
      }
    }
    return { t: ev ? ev.t : note ? note.t : spike ? spike.t : t, ev, note, spike };
  };

  const clock = (t: number) => fmtClock(clockAt(clockStart, t));
  const pageEnd = Math.min(duration, t0 + seconds);

  return (
    <div class="jump">
      <div class="jump__frame">
        <span class="jump__name mono" aria-hidden="true">
          Jump
        </span>
        <div
          ref={track}
          class="jump__track"
          role="slider"
          tabIndex={0}
          data-testid="jump-bar"
          aria-label="Jump bar: where the page is in the recording. Click or drag to go to a time."
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(t0)}
          aria-valuetext={`${clock(t0)} to ${clock(pageEnd)}${events.length ? `, ${events.length} mark${events.length > 1 ? 's' : ''}` : ''}${spikes.length ? `, ${spikes.length} spike detection${spikes.length > 1 ? 's' : ''}` : ''}`}
          onPointerDown={(e) => {
            if (e.button !== 0 || !duration) return;
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
            const h = locate(e as unknown as PointerEvent);
            onSeek(h.t);
            if (h.ev) onPick?.(h.ev.id);
          }}
          onPointerMove={(e) => {
            if (!duration) return;
            const h = locate(e as unknown as PointerEvent);
            setHover(h);
            if ((e as PointerEvent).buttons & 1) onSeek(h.t);
          }}
          onPointerLeave={() => setHover(null)}
        >
          <span
            class="jump__page"
            style={{ left: pct(t0), width: `max(3px, calc(${pct(pageEnd)} - ${pct(t0)}))` }}
            aria-hidden="true"
          />
          {notes.map((n, i) => (
            <span
              class={`jump__note${hover?.note === n ? ' is-hover' : ''}`}
              style={{ left: pct(n.t) }}
              aria-hidden="true"
              data-testid="jump-note"
            >
              {labelled.has(i) && <span class="jump__note-label">{n.text}</span>}
            </span>
          ))}
          {spikes.map((k) => (
            <span class={`jump__spike${hover?.spike?.id === k.id ? ' is-hover' : ''}`} style={{ left: pct(k.t) }} aria-hidden="true" data-testid="jump-spike" />
          ))}
          {events.map((v) => (
            <span class={`jump__event${hover?.ev?.id === v.id ? ' is-hover' : ''}${selected === v.id ? ' is-selected' : ''}`} style={{ left: pct(v.t), ...markColorStyle(v.color) }} aria-hidden="true" data-testid="jump-event" />
          ))}
        </div>
      </div>
      <output class="jump__readout mono" aria-live="off" data-testid="jump-readout">
        {hover
          ? hover.ev
            ? `${clock(hover.t)} · ${hover.ev.label}${hover.ev.note ? ` — ${hover.ev.note}` : ''}`
            : hover.note
              ? `${clock(hover.t)} · ${hover.note.text}`
              : hover.spike
                ? `${clock(hover.t)} · ${hover.spike.label} (detector) — ${hover.spike.note}`
                : `Go to ${clock(hover.t)}`
          : `Page ${clock(t0)}${events.length ? ` · ${events.length} mark${events.length > 1 ? 's' : ''}` : ''}`}
      </output>
    </div>
  );
}
