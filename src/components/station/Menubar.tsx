import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

/**
 * Application menu bar (WAI-ARIA menubar pattern): click or press Enter/Space/↓ on a title to
 * open its menu; ←/→ move between menus; ↑/↓/Home/End move between items; Esc closes.
 */

export type MenuItem =
  | { kind: 'action'; label: string; shortcut?: string; disabled?: boolean; onSelect: () => void }
  | { kind: 'radio' | 'check'; label: string; shortcut?: string; checked: boolean; onSelect: () => void };

export interface MenuGroup {
  /** Accessible name for a set of radio items (shown as a small heading). */
  label?: string;
  items: MenuItem[];
}

export interface Menu {
  label: string;
  groups: MenuGroup[];
}

export default function Menubar({ menus, label }: { menus: Menu[]; label: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [roving, setRoving] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  const focusItem = useRef<number | 'last'>(0);

  const titles = () => Array.from(bar.current?.querySelectorAll<HTMLButtonElement>('.mbar__title') ?? []);
  const items = () =>
    Array.from(bar.current?.querySelectorAll<HTMLButtonElement>('.mbar__menu [role^="menuitem"]:not([aria-disabled="true"])') ?? []);

  // Focus the requested item as soon as a menu opens (before paint, so a key pressed straight
  // after opening never lands on the page while focus is still on its way).
  useLayoutEffect(() => {
    if (open === null) return;
    const list = items();
    const target = focusItem.current === 'last' ? list[list.length - 1] : list[focusItem.current];
    target?.focus();
  }, [open]);

  // Click outside closes.
  useEffect(() => {
    if (open === null) return;
    const onDown = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const openMenu = (i: number, at: number | 'last' = 0) => {
    focusItem.current = at;
    setRoving(i);
    setOpen(i);
  };
  const close = (refocus = true) => {
    const i = open ?? roving;
    setOpen(null);
    if (refocus) titles()[i]?.focus();
  };
  const move = (i: number) => (i + menus.length) % menus.length;

  const onTitleKey = (e: KeyboardEvent, i: number) => {
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowLeft': {
        const j = move(i + (e.key === 'ArrowRight' ? 1 : -1));
        setRoving(j);
        if (open !== null) openMenu(j);
        else titles()[j]?.focus();
        break;
      }
      case 'ArrowDown':
      case 'Enter':
      case ' ':
        openMenu(i);
        break;
      case 'ArrowUp':
        openMenu(i, 'last');
        break;
      case 'Escape':
        close();
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  const onMenuKey = (e: KeyboardEvent, i: number) => {
    const list = items();
    const k = list.indexOf(document.activeElement as HTMLButtonElement);
    switch (e.key) {
      case 'ArrowDown':
        list[(k + 1) % list.length]?.focus();
        break;
      case 'ArrowUp':
        list[(k - 1 + list.length) % list.length]?.focus();
        break;
      case 'Home':
        list[0]?.focus();
        break;
      case 'End':
        list[list.length - 1]?.focus();
        break;
      case 'ArrowRight':
      case 'ArrowLeft':
        openMenu(move(i + (e.key === 'ArrowRight' ? 1 : -1)));
        break;
      case 'Escape':
        close();
        break;
      case 'Tab':
        setOpen(null);
        return; // let focus move on
      default:
        // Enter and Space activate the focused item as a click. Keep every key inside an open
        // menu away from the station's own shortcuts.
        e.stopPropagation();
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  const select = (item: MenuItem) => {
    if (item.kind === 'action' && item.disabled) return;
    item.onSelect();
    close();
  };

  return (
    <div class="mbar" role="menubar" aria-label={label} ref={bar}>
      {menus.map((m, i) => (
        <div class="mbar__entry">
          <button
            type="button"
            class="mbar__title"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={open === i}
            tabIndex={i === roving ? 0 : -1}
            onClick={() => (open === i ? close(false) : openMenu(i))}
            onPointerEnter={() => open !== null && open !== i && openMenu(i)}
            onKeyDown={(e) => onTitleKey(e as KeyboardEvent, i)}
          >
            {m.label}
          </button>
          {open === i && (
            <div class="mbar__menu" role="menu" aria-label={m.label} onKeyDown={(e) => onMenuKey(e as KeyboardEvent, i)}>
              {m.groups.map((g, gi) => (
                <>
                  {gi > 0 && <div class="mbar__sep" role="separator" />}
                  <div role="group" aria-label={g.label}>
                    {g.label && (
                      <div class="mbar__heading" aria-hidden="true">
                        {g.label}
                      </div>
                    )}
                    {g.items.map((it) => (
                      <button
                        type="button"
                        tabIndex={-1}
                        class="mbar__item"
                        role={it.kind === 'radio' ? 'menuitemradio' : it.kind === 'check' ? 'menuitemcheckbox' : 'menuitem'}
                        aria-checked={it.kind === 'action' ? undefined : it.checked}
                        aria-disabled={it.kind === 'action' && it.disabled ? 'true' : undefined}
                        onClick={() => select(it)}
                      >
                        <span class="mbar__mark" aria-hidden="true">
                          {it.kind === 'radio' && it.checked ? '●' : it.kind === 'check' && it.checked ? '✓' : ''}
                        </span>
                        <span class="mbar__label">{it.label}</span>
                        <span class="mbar__key" aria-hidden="true">
                          {it.shortcut ?? ''}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
