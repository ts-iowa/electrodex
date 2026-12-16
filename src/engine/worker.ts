/// <reference lib="webworker" />
/**
 * Signal worker: generates recordings and applies montage + filters off the main thread.
 * Protocol: see `client.ts`.
 */
import type { FilterSettings } from './filters';
import type { Montage } from './montage';
import { derive } from './pipeline';
import { computeSpectrogram } from './spectrogram';
import { detectSpikes } from './spike-detect';
import { synthesize } from './synth';
import type { Recording } from './types';

let current: Recording | null = null;

type Msg =
  | { type: 'generate'; id: number; scenario: string; seed: number }
  | { type: 'derive'; id: number; montage: string | Montage; filters: FilterSettings };

self.onmessage = (ev: MessageEvent<Msg>) => {
  const msg = ev.data;
  try {
    if (msg.type === 'generate') {
      current = synthesize(msg.scenario, msg.seed);
      const { data: _data, ...meta } = current;
      const spectrogram = computeSpectrogram(current);
      const spikes = detectSpikes(current);
      self.postMessage(
        { type: 'generated', id: msg.id, recording: { ...meta, spectrogram, spikes } },
        { transfer: [spectrogram.left.buffer, spectrogram.right.buffer, spectrogram.both.buffer] },
      );
    } else if (msg.type === 'derive') {
      if (!current) throw new Error('No recording loaded');
      const d = derive(current, msg.montage, msg.filters);
      const transfer = [...d.data, ...d.field].map((a) => a.buffer);
      self.postMessage({ type: 'derived', id: msg.id, derived: d }, { transfer });
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: msg.id, message: err instanceof Error ? err.message : String(err) });
  }
};
