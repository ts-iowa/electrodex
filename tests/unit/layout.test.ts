import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LAYOUT,
  PRESETS,
  closePanel,
  dockOf,
  isOpen,
  matchPreset,
  movePanel,
  openPanel,
  readLayouts,
  sanitize,
  shiftPanel,
} from '../../src/components/station/layout';

describe('station layout', () => {
  it('defaults to the review layout with a merged FFT', () => {
    expect(matchPreset(DEFAULT_LAYOUT)).toBe('review');
    expect(DEFAULT_LAYOUT.fft).toBe('merged');
    expect(DEFAULT_LAYOUT.docks.right).toEqual(['headmap', 'cursor']);
    expect(DEFAULT_LAYOUT.docks.left).toEqual(['events']);
    expect(DEFAULT_LAYOUT.docks.bottom).toEqual(['spectrogram']);
  });

  it('has a few distinct presets, every panel at most once', () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(3);
    for (const p of PRESETS) {
      const all = Object.values(p.layout.docks).flat();
      expect(new Set(all).size).toBe(all.length);
      expect(sanitize(p.layout)).toEqual(p.layout);
    }
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
  });

  it('moves the head map to the other side and reorders it', () => {
    let l = movePanel(closePanel(DEFAULT_LAYOUT, 'events'), 'headmap', 'left');
    expect(dockOf(l, 'headmap')).toBe('left');
    expect(l.docks.right).toEqual(['cursor']);
    l = movePanel(l, 'cursor', 'left', 0);
    expect(l.docks.left).toEqual(['cursor', 'headmap']);
    l = shiftPanel(l, 'headmap', -1);
    expect(l.docks.left).toEqual(['headmap', 'cursor']);
    expect(shiftPanel(l, 'headmap', -1)).toEqual(l); // already first
    // The input is not mutated.
    expect(DEFAULT_LAYOUT.docks.right).toEqual(['headmap', 'cursor']);
  });

  it('refuses docks a panel does not fit', () => {
    expect(movePanel(DEFAULT_LAYOUT, 'spectrogram', 'left')).toBe(DEFAULT_LAYOUT);
    expect(movePanel(DEFAULT_LAYOUT, 'headmap', 'top')).toBe(DEFAULT_LAYOUT);
  });

  it('closes and reopens panels where the default keeps them', () => {
    let l = closePanel(DEFAULT_LAYOUT, 'headmap');
    expect(isOpen(l, 'headmap')).toBe(false);
    l = movePanel(l, 'cursor', 'left');
    l = openPanel(l, 'headmap');
    expect(dockOf(l, 'headmap')).toBe('right');
    expect(matchPreset(l)).toBeNull();
  });

  it('reads stored layouts safely', () => {
    expect(readLayouts(null).current).toEqual(DEFAULT_LAYOUT);
    expect(readLayouts('not json').mine).toBeNull();
    const stored = readLayouts(
      JSON.stringify({
        current: { docks: { left: ['headmap', 'headmap', 'bogus', 'spectrogram'], top: ['spectrogram'] }, toolbar: false, fft: 'split' },
        mine: { docks: { right: ['cursor'] } },
      }),
    );
    expect(stored.current.docks).toEqual({ left: ['headmap'], right: [], top: ['spectrogram'], bottom: [] });
    expect(stored.current.toolbar).toBe(false);
    expect('status' in stored.current).toBe(false); // the status bar was removed
    expect(stored.current.fft).toBe('split');
    expect(stored.mine?.docks.right).toEqual(['cursor']);
    // A layout still equal to the old default (no Marks panel) moves to the new one.
    const old = { docks: { left: [], right: ['headmap', 'cursor'], top: [], bottom: ['spectrogram'] }, toolbar: true, fft: 'merged' };
    expect(readLayouts(JSON.stringify({ current: old })).current).toEqual(DEFAULT_LAYOUT);
  });
});
