import type { FilterSettings } from './filters';
import type { Montage } from './montage';
import type { Derived } from './pipeline';
import type { Spectrogram } from './spectrogram';
import type { SpikeDetection } from './spike-detect';
import type { Recording } from './types';

/**
 * Recording without its sample arrays (those stay in the worker), plus its spectrogram and the
 * spike detector's findings (every candidate down to the most sensitive setting).
 */
export type RecordingInfo = Omit<Recording, 'data'> & { spectrogram: Spectrogram; spikes: SpikeDetection[] };

/**
 * Main-thread handle on the signal worker. Falls back to running the engine on the main
 * thread if workers are unavailable.
 */
export class SignalClient {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  private local: Recording | null = null;

  constructor() {
    try {
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (ev) => {
        const m = ev.data;
        const p = this.pending.get(m.id);
        if (!p) return;
        this.pending.delete(m.id);
        if (m.type === 'error') p.reject(new Error(m.message));
        else p.resolve(m.type === 'generated' ? m.recording : m.derived);
      };
      this.worker.onerror = (e) => {
        for (const p of this.pending.values()) p.reject(new Error(e.message || 'Signal worker failed'));
        this.pending.clear();
      };
    } catch {
      this.worker = null;
    }
  }

  private call<T>(msg: Record<string, unknown>): Promise<T> {
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker!.postMessage({ ...msg, id });
    });
  }

  async generate(scenario: string, seed: number): Promise<RecordingInfo> {
    if (this.worker) return this.call<RecordingInfo>({ type: 'generate', scenario, seed });
    const { synthesize } = await import('./synth');
    const { computeSpectrogram } = await import('./spectrogram');
    const { detectSpikes } = await import('./spike-detect');
    this.local = synthesize(scenario, seed);
    const { data: _d, ...info } = this.local;
    return { ...info, spectrogram: computeSpectrogram(this.local), spikes: detectSpikes(this.local) };
  }

  async derive(montage: string | Montage, filters: FilterSettings): Promise<Derived> {
    if (this.worker) return this.call<Derived>({ type: 'derive', montage, filters });
    const { derive } = await import('./pipeline');
    if (!this.local) throw new Error('No recording loaded');
    return derive(this.local, montage, filters);
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
  }
}
