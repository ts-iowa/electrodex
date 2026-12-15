import { sanitizeCustom, type CustomMontage } from '../../engine/montage';

/** Custom montages are kept in the browser, under this key. */
export const MONTAGES_KEY = 'electrodex:montages';
/** The format name and version of an exported montage file. */
export const FILE_FORMAT = 'electrodex-montages';
export const FILE_VERSION = 1;
/** At most this many custom montages. */
export const MAX_CUSTOM = 30;

export function readCustomMontages(raw: string | null): CustomMontage[] {
  try {
    const o = JSON.parse(raw || '{}');
    const list: unknown[] = Array.isArray(o.montages) ? o.montages : [];
    const seen = new Set<string>();
    const out: CustomMontage[] = [];
    for (const x of list) {
      const m = sanitizeCustom(x);
      if (m && !seen.has(m.id)) seen.add(m.id), out.push(m);
    }
    return out.slice(0, MAX_CUSTOM);
  } catch {
    return [];
  }
}

export function loadCustomMontages(): CustomMontage[] {
  try {
    return readCustomMontages(localStorage.getItem(MONTAGES_KEY));
  } catch {
    return [];
  }
}

export function saveCustomMontages(list: CustomMontage[]): void {
  try {
    localStorage.setItem(MONTAGES_KEY, JSON.stringify({ v: 1, montages: list }));
  } catch {}
}

export function newMontageId(): string {
  return `custom-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** The text of an exported montage file. */
export function exportText(list: CustomMontage[]): string {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, exported: new Date().toISOString(), montages: list }, null, 2);
}

/** The montages in an exported file (or a single montage). Throws a message for the user if there are none. */
export function parseMontageFile(text: string): CustomMontage[] {
  let o: any;
  try {
    o = JSON.parse(text);
  } catch {
    throw new Error('This is not a montage file (it is not JSON).');
  }
  const list = Array.isArray(o?.montages) ? o.montages : o && typeof o === 'object' && Array.isArray(o.groups) ? [o] : null;
  if (!list) throw new Error('This file has no montages in it.');
  const out = list.map(sanitizeCustom).filter((m: CustomMontage | null): m is CustomMontage => !!m);
  if (!out.length) throw new Error('None of the montages in this file could be read.');
  return out;
}

/** Add imported montages: one with the same id replaces the stored one. */
export function mergeMontages(stored: CustomMontage[], incoming: CustomMontage[]): CustomMontage[] {
  const byId = new Map(stored.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].slice(0, MAX_CUSTOM);
}
