import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { DOCK_LABEL, PANEL_DOCKS, PANEL_LABEL, oppositeDock, type Dock, type PanelId } from './layout';

/**
 * A panel docked around the tracing. Its title bar is the drag handle and carries buttons to
 * move it to the other side, to any dock it fits (the ⋮ menu), up or down (left or right in a strip)
 * within its dock, or close it: everything dragging can do is also a button, for keyboards, screen
 * readers and touch.
 */

const ARROW: Record<Dock, string> = { left: '▶', right: '◀', top: '▼', bottom: '▲' };

export type PanelAction = 'side' | 'up' | 'down' | 'close' | `to-${Dock}`;

interface Props {
  id: PanelId;
  /**
   * No title bar across the top: the grip and buttons stand in a narrow column at the panel's
   * right edge instead (the spectrogram in a strip above or below the tracing, where a bar would
   * cost a row of screen).
   */
  compact?: boolean;
  dock: Dock;
  index: number;
  count: number;
  onAction: (id: PanelId, action: PanelAction) => void;
  onDragStart: (id: PanelId) => void;
  onDragEnd: () => void;
  children: ComponentChildren;
}

export default function DockPanel({ id, dock, index, count, compact, onAction, onDragStart, onDragEnd, children }: Props) {
  const name = PANEL_LABEL[id];
  const titleId = `panel-${id}-title`;
  const vertical = dock === 'left' || dock === 'right';
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menu]);
  const targets = PANEL_DOCKS[id].filter((d) => d !== dock);
  const button = (act: PanelAction, glyph: string, label: string, disabled = false) => (
    <button
      type="button"
      class="panel__btn"
      data-act={act}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onAction(id, act)}
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  );
  return (
    <section class={`panel panel--${id}${compact ? ' panel--compact' : ''}`} data-panel={id} aria-labelledby={titleId}>
      <div
        class="panel__bar"
        draggable
        title={`Drag to move the ${name.toLowerCase()}`}
        onDragStart={(e) => {
          e.dataTransfer?.setData('text/plain', id);
          if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
          onDragStart(id);
        }}
        onDragEnd={onDragEnd}
      >
        <span class="panel__grip" aria-hidden="true" />
        <h2 class="panel__title" id={titleId}>
          {name}
        </h2>
        <span class="panel__btns">
          {button('side', ARROW[dock], `Move ${name} to the ${DOCK_LABEL[oppositeDock(dock)]}`)}
          {count > 1 && button('up', vertical ? '▲' : '◁', `Move ${name} ${vertical ? 'up' : 'left'}`, index === 0)}
          {count > 1 && button('down', vertical ? '▼' : '▷', `Move ${name} ${vertical ? 'down' : 'right'}`, index === count - 1)}
          {targets.length > 1 && (
            <span class="panel__menu" ref={menuRef}>
              <button
                type="button"
                class="panel__btn"
                aria-haspopup="menu"
                aria-expanded={menu}
                aria-label={`Move ${name} to…`}
                title={`Move ${name} to…`}
                onClick={() => setMenu(!menu)}
              >
                <span aria-hidden="true">⋮</span>
              </button>
              {menu && (
                <span class="panel__popup" role="menu" aria-label={`Move ${name} to`}>
                  {targets.map((d) => (
                    <button type="button" role="menuitem" class="panel__popup-item" onClick={() => (setMenu(false), onAction(id, `to-${d}`))}>
                      {d === 'top' ? 'Above the tracing' : d === 'bottom' ? 'Below the tracing' : `Rail on the ${d}`}
                    </button>
                  ))}
                </span>
              )}
            </span>
          )}
          {button('close', '×', `Close ${name}`)}
        </span>
      </div>
      <div class="panel__body">{children}</div>
    </section>
  );
}
