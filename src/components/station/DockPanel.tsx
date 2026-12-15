import type { ComponentChildren } from 'preact';
import { DOCK_LABEL, PANEL_LABEL, oppositeDock, type Dock, type PanelId } from './layout';

/**
 * A panel docked around the tracing. Its title bar is the drag handle and carries buttons to
 * move it to the other side, up or down within its dock, or close it: everything dragging can
 * do is also a button, for keyboards, screen readers and touch.
 */

const ARROW: Record<Dock, string> = { left: '▶', right: '◀', top: '▼', bottom: '▲' };

export type PanelAction = 'side' | 'up' | 'down' | 'close';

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
          {vertical && count > 1 && button('up', '▲', `Move ${name} up`, index === 0)}
          {vertical && count > 1 && button('down', '▼', `Move ${name} down`, index === count - 1)}
          {button('close', '×', `Close ${name}`)}
        </span>
      </div>
      <div class="panel__body">{children}</div>
    </section>
  );
}
