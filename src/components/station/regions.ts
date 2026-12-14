import { electrode, isElectrode } from '../../engine/electrodes';

/** CSS custom property holding the region colour of an electrode (left = strong, right = soft). */
export function regionVar(name: string): string {
  if (!isElectrode(name)) return '--ink-2';
  const e = electrode(name);
  if (e.region === 'ear') return '--ear';
  if (e.side === 'midline') return '--midline';
  return `--${e.region}-${e.side === 'left' ? 'l' : 'r'}`;
}

export type LabelStyle = 'acns' | 'classic';

/** Rewrite a channel label in ACNS (T7/P7) or classic (T3/T5) electrode names. */
export function relabel(label: string, style: LabelStyle): string {
  if (style === 'acns') return label;
  return label.replace(/[A-Za-z]+\d+|[A-Za-z]+z/g, (tok) => (isElectrode(tok) ? electrode(tok).classic : tok));
}

export function electrodeName(name: string, style: LabelStyle): string {
  return style === 'classic' && isElectrode(name) ? electrode(name).classic : name;
}

const cache = new Map<string, string>();
let cacheTheme = '';

/** Resolve a CSS custom property on <html> (cached per skin and tracing display). */
export function cssVar(name: string): string {
  const { theme = '', trace = '' } = document.documentElement.dataset;
  const key = `${theme}|${trace}`;
  if (key !== cacheTheme) {
    cache.clear();
    cacheTheme = key;
  }
  let v = cache.get(name);
  if (v === undefined) {
    v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    cache.set(name, v);
  }
  return v;
}
