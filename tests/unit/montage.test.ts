import { describe, expect, it } from 'vitest';
import { AUX, RECORDED, SCALP } from '../../src/engine/electrodes';
import { gaussianField } from '../../src/engine/fields';
import { MONTAGES, applyMontage, averageReference, getMontage, montageChannels } from '../../src/engine/montage';
import { synthesize } from '../../src/engine/synth';
import type { Recording } from '../../src/engine/types';

const rec = synthesize('awake-reactivity', 7, { duration: 8 });

function channel(m: string, label: string, r: Recording = rec): Float32Array {
  const mont = getMontage(m);
  const i = montageChannels(mont).findIndex((c) => c.label === label);
  if (i < 0) throw new Error(`No ${label} in ${m}`);
  return applyMontage(r, mont)[i]!;
}

function raw(name: string, r: Recording = rec): Float32Array {
  return r.data[r.channels.indexOf(name)];
}

const maxAbsDiff = (a: Float32Array, b: Float32Array) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);

describe('montage definitions', () => {
  it('every montage only uses recorded channels', () => {
    for (const m of MONTAGES) {
      for (const ch of montageChannels(m)) {
        for (const [e] of ch.terms) expect([...RECORDED, ...AUX]).toContain(e);
      }
    }
  });

  it('double banana has the 18 standard derivations plus EKG and Photic', () => {
    const labels = montageChannels(getMontage('longitudinal-bipolar')).map((c) => c.label);
    expect(labels).toHaveLength(20);
    expect(labels).toContain('Fp1-F7');
    expect(labels).toContain('P8-O2');
    expect(labels).toContain('Cz-Pz');
  });
});

describe('montage math', () => {
  it('bipolar chain sums telescope to the end-to-end derivation', () => {
    const sum = new Float32Array(rec.n);
    for (const l of ['Fp1-F7', 'F7-T7', 'T7-P7', 'P7-O1']) {
      const c = channel('longitudinal-bipolar', l);
      for (let i = 0; i < rec.n; i++) sum[i] += c[i];
    }
    const direct = raw('Fp1').map((v, i) => v - raw('O1')[i]);
    expect(maxAbsDiff(sum, direct)).toBeLessThan(1e-3);
  });

  it('bipolar and average montages ignore the common reference', () => {
    // Add the same large signal to every electrode (a "bad reference").
    const common = new Float32Array(rec.n).map((_, i) => 300 * Math.sin(i / 17));
    const shifted: Recording = {
      ...rec,
      data: rec.data.map((d, k) => (rec.channels[k] === 'EKG' ? d : d.map((v, i) => v + common[i]))),
    };
    for (const [m, l] of [
      ['longitudinal-bipolar', 'F3-C3'],
      ['transverse-bipolar', 'Fp1-Fp2'],
      ['average', 'O1-Avg'],
      ['laplacian', 'Cz-Lap'],
      ['referential-cz', 'O1-Cz'],
      ['referential-ear', 'T7-A1'],
    ]) {
      expect(maxAbsDiff(channel(m, l, shifted), channel(m, l))).toBeLessThan(1e-3);
    }
  });

  it('average-reference channels sum to zero at every sample', () => {
    const avg = averageReference(rec);
    expect(avg).toHaveLength(SCALP.length);
    for (let i = 0; i < rec.n; i += 97) {
      let s = 0;
      for (const ch of avg) s += ch[i];
      expect(Math.abs(s)).toBeLessThan(1e-3);
    }
  });

  it('a vertex negativity phase-reverses at Cz in the midline chain', () => {
    const n = 256;
    const field = gaussianField('Cz', 27);
    const data = RECORDED.map((_, e) => new Float32Array(n).map((_, i) => (i === 128 ? -100 * field[e] : 0)));
    const r: Recording = { ...rec, n, data: [...data, new Float32Array(n)] };
    const fzCz = channel('longitudinal-bipolar', 'Fz-Cz', r)[128];
    const czPz = channel('longitudinal-bipolar', 'Cz-Pz', r)[128];
    // Fz-Cz = Fz − Cz > 0 (pen down); Cz-Pz < 0 (pen up): the pens point toward each other.
    expect(fzCz).toBeGreaterThan(10);
    expect(czPz).toBeLessThan(-10);
  });

  it('ear-referential midline uses the linked ears', () => {
    const c = channel('referential-ear', 'Cz-A1A2');
    const expected = raw('Cz').map((v, i) => v - 0.5 * (raw('A1')[i] + raw('A2')[i]));
    expect(maxAbsDiff(c, expected)).toBeLessThan(1e-3);
  });
});
