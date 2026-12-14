import { describe, expect, it } from 'vitest';
import { getMontage, montageChannels } from '../../src/engine/montage';
import { montageOverlay } from '../../src/components/station/montage-map';

const overlay = (id: string) => montageOverlay(montageChannels(getMontage(id)));
const pairs = (o: ReturnType<typeof overlay>) => o.links.map(([a, b]) => `${a}-${b}`).sort();

describe('montage on the head map', () => {
  it('draws the double banana as its 18 bipolar pairs and leaves out the ears', () => {
    const o = overlay('longitudinal-bipolar');
    expect(o.links).toHaveLength(18);
    expect(pairs(o)).toContain('P3-O1');
    expect(pairs(o)).toContain('Fz-Cz');
    expect(o.refs.size).toBe(0);
    expect(o.used.has('A1')).toBe(false);
    expect(o.used.has('O2')).toBe(true);
    expect(o.computed).toBe(false);
  });

  it('includes the ears in the transverse chain', () => {
    const o = overlay('transverse-bipolar');
    expect(pairs(o)).toContain('A1-T7');
    expect(o.used.has('A2')).toBe(true);
  });

  it('rings a shared reference instead of drawing a line to it', () => {
    const ear = overlay('referential-ear');
    expect([...ear.refs].sort()).toEqual(['A1', 'A2']);
    expect(ear.links).toHaveLength(0);
    const cz = overlay('referential-cz');
    expect([...cz.refs]).toEqual(['Cz']);
    expect(cz.links).toHaveLength(0);
  });

  it('marks average and Laplacian as computed references, with no lines', () => {
    for (const id of ['average', 'laplacian']) {
      const o = overlay(id);
      expect(o.computed).toBe(true);
      expect(o.links).toHaveLength(0);
      expect(o.refs.size).toBe(0);
    }
  });
});
