# The Electrodex signal engine (for developers)

The engine (`src/engine/`) generates synthetic EEG in the browser. It is pure TypeScript with no
dependencies, runs in a Web Worker in the Reading Station, and runs at build time for the static art
on the home page and Dex cards.

## Model

- **Electrodes** (`electrodes.ts`): the 19 scalp electrodes of the 10-20 system plus A1/A2, on a unit
  sphere. ACNS names (T7/T8/P7/P8), with classic names (T3/T4/T5/T6) available for display.
- **Fields** (`fields.ts`): a source's scalp field is a gain per electrode, usually a Gaussian
  fall-off in angular distance from a centre (radial source) or a pair of opposite-sign lobes (dipole).
- **Recording** (`synth.ts`): every electrode's referential potential (to an ideal common reference)
  is the sum over sources of `field × signal`, plus sensor noise. All montages are linear combinations
  of these, so every montage is consistent, including phase reversals.
- **Timeline** (`timeline.ts`): a recording is a sequence of states (`awake-ec`, `awake-eo`, `drowsy`,
  `n2`, `n3`). Generators read smoothed per-state gains and place events with state-dependent rates.
- **Randomness** (`rng.ts`): one seed per recording. Each generator gets its own sub-stream
  (`rng.fork(id)`), so adding or changing one generator never changes another's output.

## Generators

A generator implements `PatternGenerator` (`types.ts`):

```ts
export const myPattern: PatternGenerator<MyParams> = {
  id: 'wicket-spikes',            // = Dex id where one exists
  label: 'Wicket spikes',
  description: '…',
  kind: 'variant',
  defaults: { /* tunable parameters */ },
  generate(ctx, p) {
    // build a waveform (µV), a field, then:
    ctx.add(field, signal, startSample);
    ctx.annotate({ start, end, pattern: 'wicket-spikes', label: 'Wicket spikes', electrodes: ['T7'] });
  },
};
```

Register it in `generators/index.ts`, add its id to `registry.json` (a test checks they agree), and
use it in a scenario (`scenarios.ts`). Annotations drive the Reading Station's **Reveal** overlay and
will drive quiz feedback.

Current generators: 1/f background noise with mains interference, posterior dominant rhythm (with a
reactivity parameter and an alpha-squeak hook), beta, theta, delta, vertex waves, sleep spindles,
K-complexes, POSTS, eye blinks, slow roving eye movements and an EKG channel.

K-complexes follow the AASM definition: a well-delineated negative sharp wave immediately followed
by a positive component, at least 0.5 s in all, maximal frontally. The negative wave (N550) has a
steep, pointed leading limb and is about 0.3 s wide at half height; the broad positive wave (P900)
peaks 0.4–0.5 s later at 50–70 % of its size. The field is centred between Fz and Cz, nearer Fz,
symmetric and widespread. `tests/unit/kcomplex.test.ts` measures these properties, unfiltered and
through the default display filters, and checks that K-complexes stay broader and more frontal than
vertex waves.

Vertex waves are maximal at Cz with a broad central field: about half the Cz voltage at C3, C4, Fz
and Pz and a third at F3, F4, P3 and P4, so they appear in the parasagittal chains and reverse phase
around Cz. POSTS are modest in voltage (about 20–45 µV at O1/O2 unfiltered; 15–30 µV, mean about
23, in P3-O1 through the default filters) and confined to the occipital electrodes: P3/P4 and P7/P8
get about a tenth of the O1/O2 voltage, so C3-P3 and T7-P7 stay quiet. They are shaped like a
reversed check mark: a surface-positive triangle with straight, near-symmetric limbs (about 40–50 ms
each) to a pointed apex, whose falling limb runs on through the baseline into a small negative
trough (up to a sixth of the peak, deepened on screen by the 1 Hz low-frequency filter) before a
slower return. They are bilaterally synchronous, mildly asymmetric in some recordings, and mostly
come in short runs of 3–7 at 4–6 Hz (under 2 s); about one in five occurrences is a lone transient.
`tests/unit/sleep-transients.test.ts` checks both.

The PDR generator annotates the rhythm where a reader would measure it: in each 10 s of relaxed
eyes-closed wakefulness, the 3 s where it is best developed, labelled with its frequency and the
O1/O2 amplitude symmetry ("symmetric" under 20 %, otherwise which side is higher and by how much).
Reveal shows these labels; it also shows the stage of sleep or wakefulness on the ruler.

## Display pipeline

`pipeline.ts` applies a montage (`montage.ts`) and display filters (`filters.ts`: RBJ biquads, applied
causally like clinical review software) to a recording. The worker (`worker.ts`) keeps the recording
and returns filtered channel data as transferable arrays (`client.ts` is the main-thread wrapper).

`spectrogram.ts` computes the review spectrogram (compressed spectral array) shown under the tracing:
a 2 s Hann-windowed FFT (`fft.ts`) every second, of detrended longitudinal-bipolar chains, averaged
per hemisphere (hemispheric view) and over both (global view, the default), as power spectral density in dB re 1 µV²/Hz from 1 to 20 Hz. It ignores the display
montage and filters. The colour scale (a "turbo" rainbow, dark blue to red) runs from the 5th to the
99th percentile of the recording.

`measure.ts` backs the Reading Station's measure box: the peak-to-peak amplitude of the displayed
(montaged, filtered) samples in the box, and the dominant frequency as the peak of a detrended,
Hann-windowed, zero-padded FFT with parabolic interpolation, limited to the display filter band. No
frequency is given for stretches under 0.25 s.

## Versioning

`ENGINE_VERSION` in `synth.ts` (and `registry.json`) must be bumped whenever a change alters the
samples produced for an existing scenario and seed. Question files record the version their tracing
was reviewed with, and the content check flags questions whose tracing may have changed.

## Tests

`npm test` runs Vitest: filter responses, montage algebra (chain sums, reference independence,
phase reversal), generator determinism and basic physiological plausibility (anterior-posterior
gradient, PDR reactivity, sleep transients only in sleep).
