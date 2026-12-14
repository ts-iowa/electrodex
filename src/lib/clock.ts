/**
 * Wall-clock time for the tracing. A recording has a start time of day ("HH:MM:SS"); the date
 * is the day it is viewed, so the stamp reads like a study recorded today.
 */

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const two = (n: number) => String(n).padStart(2, '0');

/** Epoch milliseconds of the recording start: `day`'s local date at `startClock`. */
export function recordingStart(startClock = '09:00:00', day: Date = new Date()): number {
  const [h = 9, m = 0, s = 0] = startClock.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, s).getTime();
}

/** Local Date at `t` seconds into a recording that started at `start` (epoch ms). */
export function clockAt(start: number, t: number): Date {
  return new Date(start + t * 1000);
}

/** "23:47:06", or "23:47:06.25" with `decimals`. */
export function fmtClock(d: Date, decimals = 0): string {
  const base = `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
  if (!decimals) return base;
  const frac = (d.getMilliseconds() / 1000).toFixed(decimals).slice(1);
  return base + frac;
}

/** "Sun 13 Dec 2026". */
export function fmtDate(d: Date): string {
  return `${DAYS[d.getDay()]} ${two(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Local ISO-like timestamp for a <time datetime> attribute: "2026-12-13T23:47:06". */
export function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${fmtClock(d)}`;
}
