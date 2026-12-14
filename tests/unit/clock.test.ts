import { describe, expect, it } from 'vitest';
import { clockAt, fmtClock, fmtDate, isoLocal, recordingStart } from '../../src/lib/clock';

describe('recording clock', () => {
  const day = new Date(2026, 11, 13, 15, 0, 0); // Sun 13 Dec 2026, any time of day

  it('starts on the viewing day at the scenario clock time', () => {
    const start = recordingStart('23:46:30', day);
    const d = clockAt(start, 0);
    expect(fmtDate(d)).toBe('Sun 13 Dec 2026');
    expect(fmtClock(d)).toBe('23:46:30');
    expect(isoLocal(d)).toBe('2026-12-13T23:46:30');
  });

  it('runs past midnight into the next day', () => {
    const start = recordingStart('23:46:30', day);
    const d = clockAt(start, 820.25);
    expect(fmtDate(d)).toBe('Mon 14 Dec 2026');
    expect(fmtClock(d)).toBe('00:00:10');
    expect(fmtClock(d, 2)).toBe('00:00:10.25');
  });
});
