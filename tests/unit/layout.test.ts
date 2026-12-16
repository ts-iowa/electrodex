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
  setRailWidth,
  RAIL_MAX,
  RAIL_MIN,
  RAIL_W,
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
  });

  it('docks the side panels in a strip too, beside the spectrogram', () => {
    const l = movePanel(DEFAULT_LAYOUT, 'headmap', 'bottom', 0);
    expect(l.docks.bottom).toEqual(['headmap', 'spectrogram']);
    expect(l.docks.right).toEqual(['cursor']);
  });

  it('keeps rail widths in range, and a resized preset is still that preset', () => {
    const l = setRailWidth(DEFAULT_LAYOUT, 'right', 9999);
    expect(l.widths.right).toBe(RAIL_MAX);
    expect(setRailWidth(l, 'left', 10).widths.left).toBe(RAIL_MIN);
    expect(DEFAULT_LAYOUT.widths.right).toBe(RAIL_W);
    expect(matchPreset(l)).toBe('review');
    expect(readLayouts(JSON.stringify({ current: { ...l, widths: { left: 300, right: 'x' } } })).current.widths).toEqual({ left: 300, right: RAIL_W });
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
