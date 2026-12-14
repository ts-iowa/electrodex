/**
 * Display preferences kept on <html> and in localStorage (no cookies):
 *   data-theme  chrome skin: 'day' | 'night'  (follows the OS setting until chosen)
 *   data-trace  tracing:     'paper' (black on white, default) | 'phosphor' (green on black)
 * Every change fires an `electrodex:theme` event so canvases can redraw.
 */

export type Skin = 'day' | 'night';
export type TraceDisplay = 'paper' | 'phosphor';

export const SKIN_KEY = 'electrodex:theme';
export const TRACE_KEY = 'electrodex:trace';

export const TRACE_LABEL: Record<TraceDisplay, string> = {
  paper: 'Black on white',
  phosphor: 'Green on black',
};

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function announce() {
  window.dispatchEvent(new CustomEvent('electrodex:theme'));
}

export function getSkin(): Skin {
  return document.documentElement.dataset.theme === 'night' ? 'night' : 'day';
}

export function setSkin(skin: Skin) {
  document.documentElement.dataset.theme = skin;
  save(SKIN_KEY, skin);
  announce();
}

export function getTrace(): TraceDisplay {
  return document.documentElement.dataset.trace === 'phosphor' ? 'phosphor' : 'paper';
}

export function setTrace(trace: TraceDisplay) {
  document.documentElement.dataset.trace = trace;
  save(TRACE_KEY, trace);
  announce();
}
