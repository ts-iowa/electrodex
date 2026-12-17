import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

/**
 * Application menu bar (WAI-ARIA menubar pattern): click or press Enter/Space/↓ on a title to
 * open its menu; ←/→ move between menus; ↑/↓/Home/End move between items; Esc closes.
 *
 * An item can open a submenu (▸): pointing at it, →, Enter or Space opens it; ← or Esc goes
 * back to the item. Submenus keep the menus short: a setting with many values (page length,
 * sensitivity, a filter) is one line showing its current value, with the choices one step in.
 */

export type MenuItem =
  | { kind: 'action'; label: string; shortcut?: string; disabled?: boolean; onSelect: () => void }
  | { kind: 'radio' | 'check'; label: string; shortcut?: string; checked: boolean; disabled?: boolean; onSelect: () => void }
  | {
      kind: 'submenu';
      label: string;
      /** The current value, shown at the right of the item (e.g. "15 s"). */
      value?: string;
      groups: MenuGroup[];
    };

export interface MenuGroup {
  /** Accessible name for a set of items (shown as a small heading). */
  label?: string;
  items: MenuItem[];
}

export interface Menu {
  label: string;
  groups: MenuGroup[];
}

type Leaf = Exclude<MenuItem, { kind: 'submenu' }>;

const ITEM_SEL = '[role^="menuitem"]:not([aria-disabled="true"])';

export default function Menubar({ menus, label }: { menus: Menu[]; label: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [roving, setRoving] = useState(0);
  /** The open submenu: its key ("group-item") and where it stands, relative to the menu's entry. */
  const [sub, setSub] = useState<{ key: string; left?: number; right?: number; top: number } | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const focusItem = useRef<number | 'last'>(0);
  const focusSub = useRef(false);
  /** Where focus was before the menu bar took it: a chosen item gives it back, so shortcuts work on. */
  const before = useRef<HTMLElement | null>(null);

  const titles = () => Array.from(bar.current?.querySelectorAll<HTMLButtonElement>('.mbar__title') ?? []);
  const items = () => Array.from(bar.current?.querySelectorAll<HTMLButtonElement>(`.mbar__menu:not(.mbar__sub) ${ITEM_SEL}`) ?? []);
  const subItems = () => Array.from(bar.current?.querySelectorAll<HTMLButtonElement>(`.mbar__sub ${ITEM_SEL}`) ?? []);

  // Focus the requested item as soon as a menu opens (before paint, so a key pressed straight
  // after opening never lands on the page while focus is still on its way).
  useLayoutEffect(() => {
    if (open === null) return;
    const list = items();
    const target = focusItem.current === 'last' ? list[list.length - 1] : list[focusItem.current];
    target?.focus();
  }, [open]);

  useLayoutEffect(() => {
    if (sub && focusSub.current) {
      focusSub.current = false;
      const list = subItems();
      (list.find((b) => b.getAttribute('aria-checked') === 'true') ?? list[0])?.focus();
    }
  }, [sub]);

  // Click outside closes.
  useEffect(() => {
    if (open === null) return;
    const onDown = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) (setOpen(null), setSub(null));
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const openMenu = (i: number, at: number | 'last' = 0) => {
    const a = document.activeElement as HTMLElement | null;
    if (open === null && !bar.current?.contains(a)) before.current = a;
    focusItem.current = at;
    setRoving(i);
    setSub(null);
    setOpen(i);
  };
  const close = (refocus = true) => {
    const i = open ?? roving;
    setOpen(null);
    setSub(null);
    if (refocus) titles()[i]?.focus();
  };
  const move = (i: number) => (i + menus.length) % menus.length;

  /** Open the submenu of the item `el` (keyed `key`), beside it: to the right, or left if no room. */
  const openSub = (key: string, el: HTMLElement, focus: boolean) => {
    const entry = el.closest('.mbar__entry') as HTMLElement | null;
    if (!entry) return;
    const r = el.getBoundingClientRect();
    const e = entry.getBoundingClientRect();
    const top = r.top - e.top - 3;
    focusSub.current = focus;
    if (sub?.key === key && !focus) return;
    setSub(r.right + 250 > window.innerWidth ? { key, right: e.right - r.left - 2, top } : { key, left: r.right - e.left - 2, top });
  };
  const subParent = () => bar.current?.querySelector<HTMLButtonElement>('.mbar__menu:not(.mbar__sub) [aria-expanded="true"]');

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

  const onMenuKey = (e: KeyboardEvent, i: number, inSub: boolean) => {
    const list = inSub ? subItems() : items();
    const active = document.activeElement as HTMLButtonElement;
    const k = list.indexOf(active);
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
        if (!inSub && active?.dataset.sub) openSub(active.dataset.sub, active, true);
        else openMenu(move(i + 1));
        break;
      case 'ArrowLeft':
        if (inSub) {
          const p = subParent();
          setSub(null);
          p?.focus();
        } else openMenu(move(i - 1));
        break;
      case 'Escape':
        if (inSub) {
          const p = subParent();
          setSub(null);
          p?.focus();
        } else close();
        break;
      case 'Tab':
        setOpen(null);
        setSub(null);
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

  const select = (item: Leaf) => {
    if (item.disabled) return;
    item.onSelect();
    setOpen(null);
    setSub(null);
    const back = before.current;
    before.current = null;
    if (back && back !== document.body && back.isConnected) back.focus();
    else (document.activeElement as HTMLElement | null)?.blur();
  };

  const leaf = (it: Leaf) => (
    <button
      type="button"
      tabIndex={-1}
      class="mbar__item"
      role={it.kind === 'radio' ? 'menuitemradio' : it.kind === 'check' ? 'menuitemcheckbox' : 'menuitem'}
      aria-checked={it.kind === 'action' ? undefined : it.checked}
      aria-disabled={it.disabled ? 'true' : undefined}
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
  );

  const groupsOf = (groups: MenuGroup[], prefix: string, inSub: boolean) =>
    groups.map((g, gi) => (
      <>
        {gi > 0 && <div class="mbar__sep" role="separator" />}
        <div role="group" aria-label={g.label}>
          {g.label && (
            <div class="mbar__heading" aria-hidden="true">
              {g.label}
            </div>
          )}
          {g.items.map((it, ii) => {
            if (it.kind !== 'submenu') return leaf(it);
            const key = `${prefix}${gi}-${ii}`;
            if (inSub) return null; // one level only
            return (
              <button
                type="button"
                tabIndex={-1}
                class="mbar__item mbar__item--sub"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={sub?.key === key}
                data-sub={key}
                onClick={(e) => openSub(key, e.currentTarget as HTMLElement, true)}
                onPointerEnter={(e) => openSub(key, e.currentTarget as HTMLElement, false)}
              >
                <span class="mbar__mark" aria-hidden="true" />
                <span class="mbar__label">{it.label}</span>
                <span class="mbar__key" aria-hidden="true">
                  {it.value ? `${it.value}  ▸` : '▸'}
                </span>
              </button>
            );
          })}
        </div>
      </>
    ));

  const findSub = (m: Menu): (MenuItem & { kind: 'submenu' }) | null => {
    if (!sub) return null;
    const [gi, ii] = sub.key.split('-').map(Number);
    const it = m.groups[gi]?.items[ii];
    return it && it.kind === 'submenu' ? it : null;
  };

  return (
    <div class="mbar" role="menubar" aria-label={label} ref={bar}>
      {menus.map((m, i) => {
        const subMenu = open === i ? findSub(m) : null;
        return (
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
              <div
                class="mbar__menu"
                role="menu"
                aria-label={m.label}
                onKeyDown={(e) => onMenuKey(e as KeyboardEvent, i, false)}
                onPointerOver={(e) => {
                  // Pointing at a plain item closes an open submenu.
                  const t = (e.target as HTMLElement).closest('.mbar__item') as HTMLElement | null;
                  if (t && !t.dataset.sub && sub) setSub(null);
                }}
              >
                {groupsOf(m.groups, '', false)}
              </div>
            )}
            {subMenu && sub && (
              <div
                class="mbar__menu mbar__sub"
                role="menu"
                aria-label={subMenu.label}
                style={{ top: `${sub.top}px`, left: sub.left !== undefined ? `${sub.left}px` : 'auto', right: sub.right !== undefined ? `${sub.right}px` : 'auto' }}
                onKeyDown={(e) => onMenuKey(e as KeyboardEvent, i, true)}
              >
                {groupsOf(subMenu.groups, 'sub', true)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
