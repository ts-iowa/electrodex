/** Small waveform building blocks shared by generators. All times are in seconds. */

/**
 * Asymmetric Gaussian pulse sampled at `fs`, peak 1 at `peakAt` seconds into the returned
 * array. `rise` and `fall` are the standard deviations before and after the peak.
 */
export function pulse(fs: number, rise: number, fall: number, padBefore = 4, padAfter = 4): {
  wave: Float32Array;
  peakIndex: number;
} {
  const before = Math.ceil(rise * padBefore * fs);
  const after = Math.ceil(fall * padAfter * fs);
  const wave = new Float32Array(before + after + 1);
  for (let i = 0; i < wave.length; i++) {
    const t = (i - before) / fs;
    const s = t < 0 ? rise : fall;
    wave[i] = Math.exp(-0.5 * (t / s) ** 2);
  }
  return { wave, peakIndex: before };
}

/**
 * Like `pulse`, but each side is a generalised Gaussian exp(-½|t/σ|^p). A power below 2 gives a
 * steeper limb and a more pointed apex (a "sharp" wave); 2 is an ordinary Gaussian side.
 */
export function shapedPulse(
  fs: number,
  rise: number,
  fall: number,
  risePower = 2,
  fallPower = 2,
): { wave: Float32Array; peakIndex: number } {
  // Pad each side until the shape has decayed below 0.05 % of its peak.
  const reach = (sd: number, p: number) => sd * Math.pow(2 * Math.log(2000), 1 / p);
  const before = Math.ceil(reach(rise, risePower) * fs);
  const after = Math.ceil(reach(fall, fallPower) * fs);
  const wave = new Float32Array(before + after + 1);
  for (let i = 0; i < wave.length; i++) {
    const t = (i - before) / fs;
    const [sd, p] = t < 0 ? [rise, risePower] : [fall, fallPower];
    wave[i] = Math.exp(-0.5 * Math.pow(Math.abs(t) / sd, p));
  }
  return { wave, peakIndex: before };
}

/** Hann-shaped (raised-cosine) window of `duration` seconds. */
export function hann(fs: number, duration: number): Float32Array {
  const n = Math.max(2, Math.round(duration * fs));
  const w = new Float32Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  return w;
}

/** Add `src` × `gain` into `dst` starting at sample `offset` (clipped to the array). */
export function addInto(dst: Float32Array, src: Float32Array, offset: number, gain = 1): void {
  const i0 = Math.max(0, offset);
  const i1 = Math.min(dst.length, offset + src.length);
  for (let i = i0; i < i1; i++) dst[i] += src[i - offset] * gain;
}

/**
 * Oscillator with a time-varying frequency (Hz, per sample). Returns the running phase in
 * radians so callers can build harmonics that stay locked to the fundamental.
 */
export function phaseFromFrequency(freq: Float32Array | ((i: number) => number), fs: number, n: number, phase0 = 0): Float64Array {
  const ph = new Float64Array(n);
  let p = phase0;
  const get = typeof freq === 'function' ? freq : (i: number) => freq[i];
  for (let i = 0; i < n; i++) {
    ph[i] = p;
    p += (2 * Math.PI * get(i)) / fs;
  }
  return ph;
}

/** A spindle-like burst: sinusoid at `freq` Hz under a smooth window, peak amplitude 1. */
export function burst(fs: number, freq: number, duration: number, phase = 0, chirp = 0): Float32Array {
  const w = hann(fs, duration);
  const out = new Float32Array(w.length);
  let p = phase;
  for (let i = 0; i < w.length; i++) {
    const f = freq + chirp * (i / w.length - 0.5);
    out[i] = w[i] * Math.sin(p);
    p += (2 * Math.PI * f) / fs;
  }
  return out;
}
