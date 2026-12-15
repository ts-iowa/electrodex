import { SCALP } from './electrodes';
import { applyFilters, type FilterSettings } from './filters';
import { applyMontage, averageReference, getMontage, type Montage, type TraceColor } from './montage';
import type { Recording } from './types';

export interface DerivedChannel {
  label: string;
  input1: string[];
  input2: string[];
  aux: boolean;
  /** On/off marker channel (Photic): values 0..1, unfiltered. */
  marker: boolean;
  /** Index of the group (chain) this channel belongs to, for spacing. */
  group: number;
  /** Line colour, if the montage gives one. */
  color?: TraceColor;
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

/**
 * Montage + display filters. Pure; runs in the worker or (for tests) on the main thread. The
 * montage is a built-in id or a whole definition (a custom montage the worker does not know).
 */
export function derive(rec: Recording, montage: string | Montage, filters: FilterSettings, withField = true): Derived {
  const m = typeof montage === 'string' ? getMontage(montage) : montage;
  const raw = applyMontage(rec, m);
  const channels: DerivedChannel[] = [];
  const data: Float32Array[] = [];
  let k = 0;
  m.groups.forEach((g, gi) =>
    g.forEach((ch) => {
      const x = raw[k++];
      // An auxiliary channel the recording does not have (Photic, usually) is left out.
      if (!x && ch.aux) return;
      channels.push({ label: ch.label, input1: ch.input1, input2: ch.input2, aux: !!ch.aux, marker: !!ch.marker, group: gi, ...(ch.color ? { color: ch.color } : {}) });
      if (!x) data.push(new Float32Array(0));
      // The stimulator marker is shown as recorded.
      else if (ch.marker) data.push(x);
      // Auxiliary channels (EKG) keep a fixed 0.5 Hz LFF; HFF and notch follow the display.
      else data.push(applyFilters(x, ch.aux ? { ...filters, lff: 0.5 } : filters, rec.fs));
    }),
  );
  const field = withField ? averageReference(rec).map((x) => applyFilters(x, filters, rec.fs)) : [];
  return { montageId: m.id, channels, data, field, fieldElectrodes: [...SCALP] };
}
