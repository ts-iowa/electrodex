import { describe, expect, it } from 'vitest';
import { bodySections, buildFigure, buildTargets, citationNumbers, citedIn, renderInline } from '../../src/lib/tutorial';

const refs = ['Ref one.', 'Ref two.', 'Ref three.', 'Ref four.'];

describe('citations', () => {
  it('expands lists and ranges', () => {
    expect(citationNumbers('1')).toEqual([1]);
    expect(citationNumbers('1, 3')).toEqual([1, 3]);
    expect(citationNumbers('2–4')).toEqual([2, 3, 4]);
    expect(citationNumbers('a')).toEqual([]);
  });

  it('finds every cited number', () => {
    expect(citedIn('A [1]. B [2–3]. C [1, 4].')).toEqual([1, 2, 3, 4]);
  });

  it('links citations to the reference list, leaving out-of-range ones alone', () => {
    const html = renderInline('Alpha [2]. Beta [9].', refs);
    expect(html).toContain('<sup class="cite">[<a href="#ref-2" data-cite="2" title="Ref two.">2</a>]</sup>');
    expect(html).toContain('[9]');
  });
});

describe('body sections', () => {
  it('splits on level-2 headings and records citations per section', () => {
    const s = bodySections('## Definition\n\nA rhythm [1].\n\n## Key features\n\nIt blocks [2, 3].', refs);
    expect(s.map((x) => x.title)).toEqual(['Definition', 'Key features']);
    expect(s[0].slug).toBe('definition');
    expect(s[1].cites).toEqual([2, 3]);
    expect(s[1].html).toContain('<p>');
  });
});

describe('figures', () => {
  it('draws the requested channels and the engine ground truth as marks', () => {
    const spec = { scenario: 'awake-reactivity', seed: 2101, start: 3, channels: ['P3-O1', 'P4-O2'], marks: 'auto' as const };
    const fig = buildFigure(spec, 'posterior-dominant-rhythm');
    expect(fig.rows.map((r) => r.label)).toEqual(['P3-O1', 'P4-O2']);
    expect(fig.rows[0].path.startsWith('M0 ')).toBe(true);
    expect(fig.marks.length).toBeGreaterThan(0);
    for (const m of fig.marks) {
      expect(m.t0).toBeGreaterThanOrEqual(0);
      expect(m.t1).toBeLessThanOrEqual(10);
      expect(m.rows).toEqual([0, 1]);
    }
  });

  it('matches referential rows on their own electrode only', () => {
    const spec = { scenario: 'awake-reactivity', seed: 2101, start: 3, montage: 'laplacian', channels: ['F3-Lap', 'O1-Lap'], marks: 'auto' as const };
    const fig = buildFigure(spec, 'posterior-dominant-rhythm');
    expect(fig.marks.every((m) => !m.rows.includes(0))).toBe(true);
  });

  it('builds exercise targets from hand-written spans', () => {
    const spec = { scenario: 'awake-reactivity', seed: 2101, start: 33, channels: ['P3-O1', 'P4-O2'] };
    const fig = buildFigure(spec, 'posterior-dominant-rhythm');
    const t = buildTargets(spec, fig, { spans: [{ start: 39, end: 40.5, label: 'x', channels: ['P4-O2'] }] }, 'posterior-dominant-rhythm');
    expect(t).toHaveLength(1);
    expect(t[0].t0).toBeCloseTo(6);
    expect(t[0].rows).toEqual([1]);
  });
});
