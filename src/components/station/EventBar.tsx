import { useEffect, useRef, useState } from 'preact/hooks';
import type { JumpEvent } from './JumpBar';
import { MARK_COLORS, markColorName, markColorStyle, type MarkColor } from './markColors';

/**
 * Event bar: the strip along the bottom of the tracing (shared with the technologist's notes,
 * which the canvas draws) with one chip per mark on the page. Menus and the editor open upward.
 *   - Click empty bar: add a mark there.
 *   - Click a chip: select it and open its editor (name, comment, time, Delete).
 *   - Drag a chip: move the mark (within the page).
 *   - × on a chip, Delete/Backspace on a focused chip, or right-click → Delete: delete it.
 *   - ← / → on a focused chip: nudge it by 0.1 s (Shift: 1 s).
 *   - Colour: in the editor or the right-click menu.
 */

type Mark = JumpEvent;

interface Props {
  marks: Mark[];
  t0: number;
  seconds: number;
  /** Plot width (CSS px). */
  width: number;
  /** Plot height (CSS px), to keep the editor and menu inside it. */
  height: number;
  /** Top of the bar inside the plot (CSS px) and its height; menus open above it. */
  top: number;
  barHeight: number;
  selected: string | null;
  editing: string | null;
  names: string[];
  noteMax: number;
  clockOf: (t: number) => string;
  onAdd: (t: number) => void;
  onSelect: (id: string | null, edit?: boolean) => void;
  onMove: (id: string, t: number) => void;
  onEdit: (id: string, patch: Partial<Pick<Mark, 'label' | 'note'>>) => void;
  onDelete: (id: string) => void;
  onColor: (id: string, color: MarkColor) => void;
}

const DRAG_PX = 4;
const EDITOR_W = 260;

export default function EventBar(p: Props) {
  const { marks, t0, seconds, width } = p;
  const pxPerSec = width / seconds;
  const xOf = (t: number) => (t - t0) * pxPerSec;
  const tOf = (x: number) => Math.min(t0 + seconds - 0.01, Math.max(t0, t0 + x / pxPerSec));
  const onPage = marks.filter((m) => m.t >= t0 - 1e-6 && m.t < t0 + seconds);

  // Dragging a chip: its id and the time it would drop at.
  const [drag, setDrag] = useState<{ id: string; x0: number; t: number; moved: boolean } | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number } | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  // A click anywhere else closes the context menu.
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => !(e.target as HTMLElement).closest?.('.evmenu') && setMenu(null);
    window.addEventListener('pointerdown', close, true);
    return () => window.removeEventListener('pointerdown', close, true);
  }, [menu]);

  const localX = (e: PointerEvent | MouseEvent) => e.clientX - (barRef.current?.getBoundingClientRect().left ?? 0);

  const editingMark = p.editing ? onPage.find((m) => m.id === p.editing) ?? null : null;

  return (
    <>
      <div
        ref={barRef}
        class="evbar"
        data-testid="event-bar"
        style={{ top: `${p.top}px`, height: `${p.barHeight}px` }}
        title="Event bar: click to add a mark here"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          if ((e.target as HTMLElement) !== e.currentTarget) return;
          p.onAdd(tOf(localX(e as unknown as MouseEvent)));
        }}
        onDblClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => (e.target as HTMLElement) === e.currentTarget && e.preventDefault()}
      >
        {onPage.map((m, k) => {
          const t = drag?.id === m.id ? drag.t : m.t;
          const x = xOf(t);
          // A chip runs up to the next mark on the page (at least a stub wide).
          const next = onPage[k + 1];
          const room = next && drag?.id !== m.id ? xOf(next.t) - x - 3 : width - x;
          const w = Math.max(22, Math.min(170, room));
          const sel = p.selected === m.id;
          const name = m.label || 'Mark';
          return (
            <div
              key={m.id}
              class={`evchip${sel ? ' is-selected' : ''}${drag?.id === m.id && drag.moved ? ' is-dragging' : ''}`}
              style={{ left: `${Math.min(x, width - 22)}px`, maxWidth: `${w}px`, ...markColorStyle(m.color) }}
              data-testid="event-chip"
            >
              <button
                type="button"
                class="evchip__main"
                aria-label={`${name} at ${p.clockOf(m.t)}${m.color && m.color !== 'violet' ? ` (${markColorName(m.color)})` : ''}${m.note ? `: ${m.note}` : ''}. Enter to edit, Delete to remove, arrows to move.`}
                aria-pressed={sel}
                title={`${name} · ${p.clockOf(m.t)}${m.note ? `\n${m.note}` : ''}\nClick to edit · drag to move · right-click for more`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                  setDrag({ id: m.id, x0: localX(e as unknown as PointerEvent), t: m.t, moved: false });
                }}
                onPointerMove={(e) => {
                  if (!drag || drag.id !== m.id) return;
                  const x1 = localX(e as unknown as PointerEvent);
                  if (!drag.moved && Math.abs(x1 - drag.x0) < DRAG_PX) return;
                  setDrag({ ...drag, moved: true, t: tOf(xOf(m.t) + (x1 - drag.x0)) });
                }}
                onPointerUp={() => {
                  if (!drag || drag.id !== m.id) return;
                  if (drag.moved) p.onMove(m.id, drag.t);
                  else p.onSelect(m.id, true);
                  setDrag(null);
                }}
                onPointerCancel={() => setDrag(null)}
                onClick={(e) => e.stopPropagation()}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  p.onSelect(m.id);
                  setMenu({ id: m.id, x: xOf(m.t) });
                }}
                onKeyDown={(e) => {
                  const k = e.key;
                  if (k === 'Enter' || k === ' ') p.onSelect(m.id, true);
                  else if (k === 'Delete' || k === 'Backspace') p.onDelete(m.id);
                  else if (k === 'ArrowLeft' || k === 'ArrowRight') {
                    const step = (e.shiftKey ? 1 : 0.1) * (k === 'ArrowLeft' ? -1 : 1);
                    p.onMove(m.id, Math.min(t0 + seconds - 0.01, Math.max(t0, m.t + step)));
                  } else if (k === 'Escape') p.onSelect(null);
                  else return;
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                <span class="evchip__name">{name}</span>
                {m.note && (
                  <span class="evchip__note" aria-hidden="true">
                    ✎
                  </span>
                )}
              </button>
              <button
                type="button"
                class="evchip__x"
                aria-label={`Delete ${name}`}
                title={`Delete ${name} (Ctrl+Z undoes it)`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  p.onDelete(m.id);
                }}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>

      {menu && (
        <div
          class="evmenu win"
          role="menu"
          aria-label="Mark"
          style={{ left: `${Math.max(0, Math.min(menu.x, width - 170))}px`, bottom: `${p.height - p.top}px` }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <button type="button" role="menuitem" onClick={() => (p.onSelect(menu.id, true), setMenu(null))}>
            Edit name and comment…
          </button>
          <div class="evmenu__colors" role="group" aria-label="Colour">
            {MARK_COLORS.map((c) => {
              const cur = (marks.find((m) => m.id === menu.id)?.color ?? 'violet') === c.id;
              return (
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={cur}
                  class={`mkswatch${cur ? ' is-on' : ''}`}
                  style={markColorStyle(c.id, true)}
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => (p.onColor(menu.id, c.id), setMenu(null))}
                />
              );
            })}
          </div>
          <button type="button" role="menuitem" onClick={() => (p.onDelete(menu.id), setMenu(null))}>
            Delete mark
          </button>
        </div>
      )}

      {editingMark && (
        <MarkEditor
          key={editingMark.id}
          mark={editingMark}
          left={Math.max(0, Math.min(xOf(editingMark.t), width - EDITOR_W - 4))}
          bottom={p.height - p.top + 2}
          names={p.names}
          noteMax={p.noteMax}
          clock={p.clockOf(editingMark.t)}
          onEdit={(patch) => p.onEdit(editingMark.id, patch)}
          onNudge={(dt) => p.onMove(editingMark.id, Math.min(t0 + seconds - 0.01, Math.max(t0, editingMark.t + dt)))}
          onDelete={() => p.onDelete(editingMark.id)}
          onColor={(c) => p.onColor(editingMark.id, c)}
          onClose={() => p.onSelect(editingMark.id, false)}
        />
      )}
    </>
  );
}

function MarkEditor(props: {
  mark: Mark;
  left: number;
  bottom: number;
  names: string[];
  noteMax: number;
  clock: string;
  onEdit: (patch: Partial<Pick<Mark, 'label' | 'note'>>) => void;
  onNudge: (dt: number) => void;
  onDelete: () => void;
  onColor: (c: MarkColor) => void;
  onClose: () => void;
}) {
  const { mark } = props;
  return (
    <div
      class="evedit win"
      role="dialog"
      aria-label={`Edit ${mark.label || 'mark'}`}
      data-testid="mark-editor"
      style={{ left: `${props.left}px`, bottom: `${props.bottom}px`, width: `${EDITOR_W}px`, ...markColorStyle(mark.color) }}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDblClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          props.onClose();
        }
      }}
    >
      <div class="win__title">
        <span>Mark</span>
        <button type="button" class="panel__btn" onClick={props.onClose} aria-label="Close" title="Close (Esc)">
          ×
        </button>
      </div>
      <div class="win__body evedit__body">
        <label class="evedit__row">
          <span>Name</span>
          <input
            type="text"
            value={mark.label}
            list="event-names-editor"
            maxLength={80}
            onInput={(e) => props.onEdit({ label: (e.target as HTMLInputElement).value })}
            onKeyDown={(e) => e.key === 'Enter' && props.onClose()}
          />
        </label>
        <label class="evedit__row evedit__row--top">
          <span>Comment</span>
          <textarea
            rows={3}
            value={mark.note ?? ''}
            maxLength={props.noteMax}
            placeholder="What is this mark for?"
            onInput={(e) => props.onEdit({ note: (e.target as HTMLTextAreaElement).value })}
          />
        </label>
        <div class="evedit__row">
          <span id={`mkcolor-${mark.id}`}>Colour</span>
          <span class="evedit__colors" role="radiogroup" aria-labelledby={`mkcolor-${mark.id}`}>
            {MARK_COLORS.map((c) => {
              const cur = (mark.color ?? 'violet') === c.id;
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={cur}
                  class={`mkswatch${cur ? ' is-on' : ''}`}
                  style={markColorStyle(c.id, true)}
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => props.onColor(c.id)}
                />
              );
            })}
          </span>
        </div>
        <div class="evedit__row">
          <span>Time</span>
          <span class="evedit__time mono">
            <button type="button" class="btn tb" onClick={() => props.onNudge(-0.1)} aria-label="Move 0.1 s earlier" title="0.1 s earlier">
              ◀
            </button>
            {props.clock}
            <button type="button" class="btn tb" onClick={() => props.onNudge(0.1)} aria-label="Move 0.1 s later" title="0.1 s later">
              ▶
            </button>
          </span>
        </div>
        <div class="evedit__foot">
          <button type="button" class="btn tb evedit__delete" onClick={props.onDelete}>
            Delete mark
          </button>
          <button type="button" class="btn tb" onClick={props.onClose}>
            Done
          </button>
        </div>
        <datalist id="event-names-editor">
          {props.names.map((n) => (
            <option value={n} />
          ))}
        </datalist>
      </div>
    </div>
  );
}
