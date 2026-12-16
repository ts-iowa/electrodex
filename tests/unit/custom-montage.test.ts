import { describe, expect, it } from 'vitest';
import {
  buildMontage,
  buildReferential,
  colourBySide,
  customChannel,
  describeCustom,
  mirrorChain,
  getMontage,
  montageChannels,
  sanitizeCustom,
  toCustom,
  validChannel,
  type CustomMontage,
} from '../../src/engine/montage';
import { SCALP } from '../../src/engine/electrodes';
import { derive } from '../../src/engine/pipeline';
import { synthesize } from '../../src/engine/synth';
import { exportText, mergeMontages, parseMontageFile, readCustomMontages } from '../../src/components/station/custom-montages';

const rec = synthesize('awake-reactivity', 7, { duration: 4 });
const FILTERS = { lff: 1, hff: 70, notch: 0 };

describe('the by-side longitudinal bipolar montage', () => {
  const m = getMontage('longitudinal-paired');
  const chs = montageChannels(m).filter((c) => !c.aux);

  it('runs left temporal, right temporal, midline, left parasagittal, right parasagittal, then EKG, as whole chains', () => {
    expect(chs.map((c) => c.label)).toEqual([
      'Fp1-F7', 'F7-T7', 'T7-P7', 'P7-O1',
      'Fp2-F8', 'F8-T8', 'T8-P8', 'P8-O2',
      'Fz-Cz', 'Cz-Pz',
      'Fp1-F3', 'F3-C3', 'C3-P3', 'P3-O1',
      'Fp2-F4', 'F4-C4', 'C4-P4', 'P4-O2',
    ]);
    expect(m.groups.map((g) => g.length)).toEqual([4, 4, 2, 4, 4, 2]);
    expect(montageChannels(m).find((c) => c.label === 'EKG')!.color).toBe('black');
  });

  it('draws the left blue, the right red and the midline black', () => {
    for (const c of chs) {
      const want = /^(Fp1|F3|C3|P3|F7|T7|P7)-/.test(c.label) ? 'blue' : /^(Fp2|F4|C4|P4|F8|T8|P8)-/.test(c.label) ? 'red' : 'black';
      expect(c.color, c.label).toBe(want);
    }
  });

  it('gives the same signals as the double banana', () => {
    const a = derive(rec, 'longitudinal-paired', FILTERS, false);
    const b = derive(rec, 'longitudinal-bipolar', FILTERS, false);
    for (const label of ['Fp2-F4', 'T7-P7', 'Cz-Pz']) {
      const x = a.data[a.channels.findIndex((c) => c.label === label)];
      const y = b.data[b.channels.findIndex((c) => c.label === label)];
      expect(Array.from(x)).toEqual(Array.from(y));
    }
    expect(a.channels.find((c) => c.label === 'Fp2-F4')!.color).toBe('red');
  });
});

describe('custom montages', () => {
  const spec: CustomMontage = {
    id: 'custom-test1',
    label: 'Temporal look',
    short: 'TMP',
    aux: false,
    groups: [
      [{ a: 'F7', b: 'T7', color: 'blue' }, { a: 'F8', b: 'T8', color: 'red' }],
      [{ a: 'T7', b: 'avg' }, { a: 'T8', b: 'ears' }, { a: 'Cz', b: 'lap', color: 'green' }],
    ],
  };

  it('build into montages the pipeline can derive, with their colours and gaps', () => {
    const m = buildMontage(spec);
    expect(m.custom).toBe(true);
    const d = derive(rec, m, FILTERS, false);
    expect(d.montageId).toBe('custom-test1');
    expect(d.channels.map((c) => [c.label, c.color, c.group])).toEqual([
      ['F7-T7', 'blue', 0],
      ['F8-T8', 'red', 0],
      ['T7-Avg', undefined, 1],
      ['T8-A1A2', undefined, 1],
      ['Cz-Lap', 'green', 1],
    ]);
  });

  it('match the built-in derivations', () => {
    const custom = derive(rec, buildMontage(spec), FILTERS, false);
    const avg = derive(rec, 'average', FILTERS, false);
    const lap = derive(rec, 'laplacian', FILTERS, false);
    const pick = (d: ReturnType<typeof derive>, l: string) => Array.from(d.data[d.channels.findIndex((c) => c.label === l)]);
    const close = (x: number[], y: number[]) => x.every((v, i) => Math.abs(v - y[i]) < 1e-3);
    expect(close(pick(custom, 'T7-Avg'), pick(avg, 'T7-Avg'))).toBe(true);
    expect(close(pick(custom, 'Cz-Lap'), pick(lap, 'Cz-Lap'))).toBe(true);
  });

  it('add EKG (and Photic when recorded) when asked', () => {
    const d = derive(rec, buildMontage({ ...spec, aux: true }), FILTERS, false);
    expect(d.channels.at(-1)!.label).toBe('EKG');
  });

  it('round-trip any built-in montage', () => {
    for (const id of ['longitudinal-paired', 'referential-ear', 'average', 'laplacian', 'transverse-bipolar']) {
      const m = getMontage(id);
      const copy = buildMontage(toCustom(m, 'custom-x', 'Copy'));
      // Weights per electrode (a reference may list input 1 again, as the average does).
      const weights = (t: Array<[string, number]>) => { const w = new Map<string, number>(); for (const [e, x] of t) w.set(e, (w.get(e) ?? 0) + x); return [...w].map(([e, x]) => `${e}:${x.toFixed(4)}`).sort().join(','); };
      // The EKG and Photic lines are not editable, so only the scalp channels keep their colours.
      const strip = (x: typeof m) => montageChannels(x).map((c) => [c.label, c.aux ? undefined : c.color, weights(c.terms)]);
      expect(strip(copy), id).toEqual(strip(m));
      expect(copy.groups.length).toBe(m.groups.length);
    }
  });

  it('reject channels that cannot be derived', () => {
    expect(validChannel('Fp1', 'Fp1')).toBe(false);
    expect(validChannel('A1', 'lap')).toBe(false);
    expect(validChannel('A1', 'Cz')).toBe(true);
    expect(validChannel('X9', 'Cz')).toBe(false);
    const s = sanitizeCustom({ ...spec, groups: [[{ a: 'Fp1', b: 'Fp1' }, { a: 'Fp1', b: 'F3', color: 'pink' }], []] })!;
    expect(s.groups).toEqual([[{ a: 'Fp1', b: 'F3' }]]);
    expect(sanitizeCustom({ ...spec, id: 'longitudinal-bipolar' })).toBeNull();
    expect(sanitizeCustom({ ...spec, groups: [[{ a: 'Fp1', b: 'Fp1' }]] })).toBeNull();
  });

  it('colour by side', () => {
    const c = colourBySide(spec);
    expect(c.groups.flat().map((x) => x.color)).toEqual(['blue', 'red', 'blue', 'red', 'black']);
  });

  it('export, import and merge', () => {
    const text = exportText([spec]);
    expect(JSON.parse(text).format).toBe('electrodex-montages');
    expect(parseMontageFile(text)).toEqual([spec]);
    expect(parseMontageFile(JSON.stringify(spec))).toEqual([spec]);
    expect(() => parseMontageFile('nope')).toThrow(/not JSON/);
    expect(() => parseMontageFile('{"montages":[{"id":"bad"}]}')).toThrow(/could be read/);
    const renamed = { ...spec, label: 'Renamed' };
    expect(mergeMontages([spec], [renamed])).toEqual([renamed]);
    expect(readCustomMontages(JSON.stringify({ v: 1, montages: [spec, spec] }))).toEqual([spec]);
    expect(readCustomMontages('garbage')).toEqual([]);
  });
});

describe('custom referential montages', () => {
  const sig = (m: ReturnType<typeof buildMontage>, label: string) => {
    const d = derive(rec, m, FILTERS, false);
    return Array.from(d.data[d.channels.findIndex((c) => c.label === label)]!);
  };

  it('the ipsilateral ear reference matches the built-in ear montage, channel for channel', () => {
    const { groups } = buildReferential(SCALP, 'ipsi', 'left-right-mid', 'none');
    const mine = buildMontage({ id: 'custom-ipsi', label: 'Ipsi', short: 'I', aux: false, groups });
    const builtIn = derive(rec, 'referential-ear', FILTERS, false);
    expect(montageChannels(mine).map((c) => c.label)).toEqual(builtIn.channels.filter((c) => !c.aux).map((c) => c.label));
    for (const label of ['Fp1-A1', 'O2-A2', 'Cz-A1A2']) {
      expect(sig(mine, label)).toEqual(Array.from(builtIn.data[builtIn.channels.findIndex((c) => c.label === label)]!));
    }
  });

  it('the contralateral ear goes across the head, and the midline to linked ears', () => {
    const chs = [{ a: 'F3', b: 'contra' }, { a: 'T8', b: 'contra' }, { a: 'Pz', b: 'contra' }].map(customChannel);
    expect(chs.map((c) => c.label)).toEqual(['F3-A2', 'T8-A1', 'Pz-A1A2']);
    expect(validChannel('A1', 'ipsi')).toBe(false);
    expect(validChannel('A1', 'A2')).toBe(true);
  });

  it('a copy of the ear montage reads back as the ipsilateral ear', () => {
    const c = toCustom(getMontage('referential-ear'), 'custom-e', 'E');
    expect(new Set(c.groups.flat().map((x) => x.b))).toEqual(new Set(['ipsi']));
    expect(describeCustom(c)).toBe('Referential to ipsilateral ear');
  });

  it('builds a referential montage to any electrode, leaving out the reference itself', () => {
    const { groups, skipped } = buildReferential(SCALP, 'Cz', 'left-right-mid', 'side');
    expect(skipped).toEqual(['Cz']);
    expect(groups.map((g) => g.length)).toEqual([8, 8, 2]);
    expect(groups[2].map((c) => c.a)).toEqual(['Fz', 'Pz']);
    expect(groups[0][0]).toEqual({ a: 'Fp1', b: 'Cz', color: 'blue' });
    expect(describeCustom({ id: 'custom-c', label: 'C', short: 'C', aux: true, groups })).toBe('Referential to Cz');
  });

  it('arranges the chosen electrodes in pairs, front to back, or by side', () => {
    const pick = ['Fp1', 'Fp2', 'T7', 'T8', 'O1', 'Cz', 'A1'];
    const labels = (a: Parameters<typeof buildReferential>[2]) => buildReferential(pick, 'avg', a, 'none').groups.map((g) => g.map((c) => c.a));
    expect(labels('pairs')).toEqual([['Fp1', 'Fp2', 'T7', 'T8', 'O1', 'A1'], ['Cz']]);
    expect(labels('left-mid-right')).toEqual([['Fp1', 'T7', 'O1', 'A1'], ['Cz'], ['Fp2', 'T8']]);
    expect(labels('front-back')[0].slice(0, 2)).toEqual(['Fp1', 'Fp2']);
    expect(labels('front-back')[0].at(-1)).toBe('O1');
  });

  it('mirrors a chain onto the other side', () => {
    expect(mirrorChain([{ a: 'Fp1', b: 'F7', color: 'blue' }, { a: 'T7', b: 'ipsi' }, { a: 'Cz', b: 'A1', color: 'black' }])).toEqual([
      { a: 'Fp2', b: 'F8', color: 'red' },
      { a: 'T8', b: 'ipsi' },
      { a: 'Cz', b: 'A2', color: 'black' },
    ]);
  });
});
