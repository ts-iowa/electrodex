/** The Dex catalogue (src/content/dex.yaml), typed. */
import { parse } from 'yaml';
import raw from '../content/dex.yaml?raw';

export interface DexSection {
  id: string;
  title: string;
  phase: number;
}

export interface DexEntry {
  number: number;
  code: string;
  id: string;
  name: string;
  section: string;
  significance: 'normal' | 'benign-variant' | 'artifact' | 'abnormal';
  generator?: string;
  state?: 'awake-ec' | 'drowsy' | 'n2' | 'n3';
  channel?: string;
}

const data = parse(raw) as { sections: DexSection[]; entries: DexEntry[] };

export const DEX_SECTIONS = data.sections;
export const DEX_ENTRIES = [...data.entries].sort((a, b) => a.number - b.number);

export const entryNumber = (e: DexEntry) => `#${String(e.number).padStart(3, '0')}`;

export const SIGNIFICANCE_LABEL: Record<DexEntry['significance'], string> = {
  normal: 'Normal',
  'benign-variant': 'Benign variant',
  artifact: 'Artifact',
  abnormal: 'Abnormal',
};

export function dexEntry(id: string): DexEntry | undefined {
  return DEX_ENTRIES.find((e) => e.id === id);
}
