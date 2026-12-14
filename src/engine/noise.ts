import type { Rng } from './rng';

/** In-place iterative radix-2 complex FFT. `inverse` scales by 1/n. Length must be a power of 2. */
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  if ((n & (n - 1)) !== 0) throw new Error('FFT length must be a power of two');
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (sign * 2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k;
        const b = a + half;
        const xr = re[b] * cr - im[b] * ci;
        const xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

export function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** Amplitude response as a function of frequency (Hz). */
export type SpectralShape = (f: number) => number;

/** 1/f^alpha amplitude spectrum (power ∝ 1/f^alpha), flattened below `fFloor`. */
export const pink = (alpha = 1, fFloor = 0.3): SpectralShape => (f) =>
  f <= 0 ? 0 : Math.pow(Math.max(f, fFloor), -alpha / 2);

/** Smooth band: Gaussian bump in frequency centred on `fc` with standard deviation `bw` Hz. */
export const band = (fc: number, bw: number): SpectralShape => (f) =>
  Math.exp(-0.5 * ((f - fc) / bw) ** 2);

/**
 * Two independent real noise signals with the given spectral shapes, produced with a single
 * inverse FFT (spectrum A goes in the real part, B in the imaginary part). Each output has
 * unit RMS. Deterministic for a given Rng state.
 */
export function shapedNoisePair(
  n: number,
  fs: number,
  rng: Rng,
  shapeA: SpectralShape,
  shapeB: SpectralShape = shapeA,
): [Float32Array, Float32Array] {
  const N = nextPow2(n);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  // Build Hermitian spectra Ak and Bk, then combine Z = A + iB.
  for (let k = 1; k < N / 2; k++) {
    const f = (k * fs) / N;
    const ga = shapeA(f);
    const gb = shapeB(f);
    const ar = rng.gauss() * ga, ai = rng.gauss() * ga;
    const br = rng.gauss() * gb, bi = rng.gauss() * gb;
    // Z[k] = A[k] + i B[k];  Z[N-k] = conj(A[k]) + i conj(B[k])
    re[k] = ar - bi;
    im[k] = ai + br;
    re[N - k] = ar + bi;
    im[N - k] = -ai + br;
  }
  fft(re, im, true);
  const a = new Float32Array(n);
  const b = new Float32Array(n);
  let sa = 0, sb = 0;
  for (let i = 0; i < n; i++) {
    sa += re[i] * re[i];
    sb += im[i] * im[i];
  }
  const ka = sa > 0 ? 1 / Math.sqrt(sa / n) : 0;
  const kb = sb > 0 ? 1 / Math.sqrt(sb / n) : 0;
  for (let i = 0; i < n; i++) {
    a[i] = re[i] * ka;
    b[i] = im[i] * kb;
  }
  return [a, b];
}

/** One unit-RMS shaped noise signal. */
export function shapedNoise(n: number, fs: number, rng: Rng, shape: SpectralShape): Float32Array {
  return shapedNoisePair(n, fs, rng, shape)[0];
}

/**
 * Slowly varying positive envelope around 1 (for waxing and waning rhythms).
 * `depth` is the relative modulation (0.3 → roughly ±30 %), `rate` the modulation bandwidth in Hz.
 */
export function slowEnvelope(n: number, fs: number, rng: Rng, depth: number, rate: number): Float32Array {
  const raw = shapedNoise(n, fs, rng, band(0, rate));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.max(0.05, 1 + depth * raw[i]);
  return out;
}
