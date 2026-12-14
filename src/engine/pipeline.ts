import { SCALP } from './electrodes';
import { applyFilters, type FilterSettings } from './filters';
import { applyMontage, averageReference, getMontage, montageChannels } from './montage';
import type { Recording } from './types';

export interface DerivedChannel {
  label: string;
  input1: string[];
  input2: string[];
  aux: boolean;
  /** Index of the group (chain) this channel belongs to, for spacing. */
  group: number;
}

export interface Derived {
  montageId: string;
  channels: DerivedChannel[];
  /** Filtered montage data, one array per channel (missing inputs → empty array). */
  data: Float32Array[];
  /** Filtered common-average data for the 19 scalp electrodes (head-map voltage field). */
  field: Float32Array[];
  fieldElectrodes: string[];
}

/** Montage + display filters. Pure; runs in the worker or (for tests) on the main thread. */
export function derive(rec: Recording, montageId: string, filters: FilterSettings, withField = true): Derived {
  const m = getMontage(montageId);
  const raw = applyMontage(rec, m);
  const channels: DerivedChannel[] = [];
  m.groups.forEach((g, gi) =>
    g.forEach((ch) =>
      channels.push({ label: ch.label, input1: ch.input1, input2: ch.input2, aux: !!ch.aux, group: gi }),
    ),
  );
  const flat = montageChannels(m);
  const data = raw.map((x, i) => {
    if (!x) return new Float32Array(0);
    // Auxiliary channels (EKG) keep a fixed 0.5 Hz LFF; HFF and notch follow the display.
    const s = flat[i].aux ? { ...filters, lff: 0.5 } : filters;
    return applyFilters(x, s, rec.fs);
  });
  const field = withField ? averageReference(rec).map((x) => applyFilters(x, filters, rec.fs)) : [];
  return { montageId, channels, data, field, fieldElectrodes: [...SCALP] };
}
