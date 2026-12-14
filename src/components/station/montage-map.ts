/** A displayed channel, as far as the head map needs it. */
export interface MapChannel {
  label: string;
  input1: string[];
  input2: string[];
}

/** A shared reference has more than this many channels; it is ringed rather than joined by lines. */
const SHARED_REF = 3;
/** Above this many input-2 electrodes (the average reference) no lines are drawn. */
export const MAX_LINKS = 6;

/**
 * How a montage looks on the head: lines for each derivation (a bipolar pair), rings for shared
 * reference electrodes (ears, Cz), and the electrodes the montage uses at all.
 */
export function montageOverlay(channels: MapChannel[]) {
  const eeg = channels.filter((c) => c.input1.length > 0);
  const refUse = new Map<string, number>();
  for (const c of eeg) if (c.input2.length <= 2) for (const e of c.input2) refUse.set(e, (refUse.get(e) ?? 0) + 1);
  const refs = new Set([...refUse].filter(([, n]) => n > SHARED_REF).map(([e]) => e));
  const links = new Map<string, [string, string]>();
  const used = new Set<string>();
  for (const c of eeg) {
    for (const e of c.input1) used.add(e);
    if (c.input2.length > MAX_LINKS) continue;
    for (const e of c.input2) used.add(e);
    if (c.input2.length !== 1 || refs.has(c.input2[0])) continue;
    const a = c.input1[0];
    const b = c.input2[0];
    links.set([a, b].sort().join('|'), [a, b]);
  }
  // Average and Laplacian references are computed from many electrodes per channel.
  const computed = eeg.length > 0 && eeg.every((c) => c.input2.length > 2);
  return { links: [...links.values()], refs, used, computed };
}
