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
K-complexes, POSTS, N3 slow waves, eye blinks, slow roving eye movements, an EKG channel, and the
rest of Dex section 1: mu rhythm, lambda waves (with the saccades that trigger them), photic
driving and the hyperventilation response.

**Model on real tracings.** [waveform-reference.md](waveform-reference.md) describes each pattern
technically (frequency, shape, durations, amplitude, field, timing, state, reactivity) from real
tracings and published sources, and records what has been compared with real examples. Read a
pattern's entry before changing its generator, and update it afterwards. It also describes how to
measure a real page against the engine (digitise it, compare band RMS per channel), and the
measurements behind the current amplitudes: the PDR's forward spread (`spread`, so alpha shows
in C3-P3 and F3-C3 as in real double bananas), the low-voltage drowsy and N2 backgrounds, and the
sizes of mu, lambda, photic driving and HV.

**Technologist's notes and procedures.** `ctx.note(t, text)` adds a note the reader always sees
(the Reading Station draws them in the event strip along the bottom of the tracing, which the
reader's marks share, and as labelled ticks on the jump bar). The engine notes each
eye opening and closure itself; generators that model a procedure note it (`Moves right hand`,
`Scans a picture`, `Photic 9 Hz`, `HV start`). Procedures are generator parameters set in the
scenario: `movements` (mu), `scanning` (lambda), `trains` (photic; `photicSchedule()` builds a
standard one) and `start`/`duration` (HV). The photic stimulator is an auxiliary channel,
`Photic` (1 while a flash fires): a recording carries it only if a generator writes to it, and the
montages show it, unfiltered, only then.

**Mu rhythm** (`mu-rhythm`): arciform 7–11 Hz (a second harmonic sharpens the surface-negative
peaks and rounds the troughs) from small fields at C3 and C4, each side in its own long, nearly
continuous trains (as in the real examples); not blocked by eye opening; each hand movement blocks the opposite side to 8 % and the
same side to 55 %, from just before the movement until a second after. Not part of
`NORMAL_BACKGROUND` (only some adults have a visible mu).

**Lambda waves** (`lambda-waves`): while the patient scans a picture, three or four saccades a second
(gaze shown at F7/F8 and Fp1/Fp2 through the corneoretinal dipole), each followed about 0.1 s
later (85 % of the time) by a POSTS-shaped, surface-positive occipital transient sized by the
saccade. None with a still gaze.

**Photic driving** (`photic-driving`): each flash adds a flash evoked potential (P100) and a
damped ringing at the patient's alpha frequency, so trains near the PDR frequency drive best and
those near half of it drive at the second harmonic, with no driving between trains.

**Hyperventilation response** (`hyperventilation-response`): bilaterally synchronous, frontally
predominant rhythmic slowing that appears 40–80 s into HV in brief runs, grows and slows from about
5 to 2.6 Hz by the end, and decays with a 12 s time constant after HV stops.

**Light-sleep theta** is irregular (`irregular` in the band generators): a wider band tilted
toward delta, and each source gated on and off at about 1 Hz, so it comes in brief, uneven groups
like the low-amplitude mixed-frequency background of real N2, not in trains of even theta.

`tests/unit/normal-background.test.ts` checks the mu field, frequency, shape and reactivity; that
lambda waves are occipital, positive, synchronous and only present while scanning; that photic
driving is locked to the flashes, occipital and best near alpha (with harmonic driving at 5 Hz);
the build-up, frontal predominance and resolution of HV; and the irregularity of light-sleep theta.

K-complexes follow the AASM definition: a well-delineated negative sharp wave immediately followed
by a positive component, at least 0.5 s in all, maximal frontally. The negative wave (N550) has a
steep, pointed leading limb and is about 0.3 s wide at half height; the broad positive wave (P900)
peaks 0.4–0.5 s later at 50–70 % of its size. The field is diffuse and symmetric, centred just
behind Fz: Fp1/Fp2 and F3/F4 get 70–90 % of the Fz voltage, F7/F8 and C3/C4 about 60 %, the temporal
and parietal electrodes about a third and O1/O2 about a tenth, so a K-complex shows in every chain
of the double banana, not just the midline. `tests/unit/kcomplex.test.ts` measures these properties, unfiltered and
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

N3 is built wave by wave (`slow-waves`), not as filtered noise, so it is polymorphic and irregular
rather than a sine wave. Each slow wave is a surface-negative half-wave (0.2–0.6 s) and a usually
smaller, often longer positive one (0.3–1 s), with its slopes, peakedness and size drawn afresh;
about a third carry 3–7 Hz activity (notched and compound waves). Waves follow one another at
irregular intervals with only brief pauses, in runs that wax and wane, and a second stream of
smaller local waves overlaps them, so N3 is nearly continuous polymorphic delta. Slow waves are not
annotated one by one: the stage (N3) is the ground truth. About half are broad and maximal frontally (type I),
the rest smaller and local (type II; Siclari et al. 2014), starting anywhere over the head,
temporal and occipital regions included, and each travels from a mostly
prefrontal origin at 1.5–5 m/s, so posterior electrodes lag by up to about 0.1 s (Massimini et al.
2004). In F4-A1, waves over 75 µV peak to peak (measured below 4 Hz, without the theta riding on
them) fill well over the AASM's 20 % of N3; N2 has a few smaller ones, under 20 %. Between them,
irregular 0.5–3 Hz delta continues, with some theta mixed in: less than in N2, so delta dominates
(delta at least 3.5 times the theta, by RMS, in every chain).

Delta and theta are diffuse, not just a broad field: a broad field is nearly the same at
neighbouring electrodes, so it cancels in bipolar derivations and leaves the outer (temporal) and
occipital channels of the double banana flat. So the theta and the background delta also come from
26 small, independent patches spread over the whole scalp (`patchy` in the band generators; the
theta ones a little stronger at the back, the delta ones a little stronger at the front). In N3 the
temporal and occipital chains get about two thirds or more of the parasagittal chains' delta, as in
the real examples, while the delta stays frontally predominant in a referential montage.
`tests/unit/slow-waves.test.ts` checks the AASM share, the irregularity (wave-to-wave variation and
no repeating rhythm), the frontal predominance, the front-to-back lag, the spread over the double
banana and the balance of delta and theta. It measures bands from the spectrum: the display filters
are first order, like an EEG machine's, so a "4–7 Hz" display filter still passes much of the delta.

The PDR generator annotates the rhythm where a reader would measure it: in each 10 s of relaxed
eyes-closed wakefulness, the 3 s where it is best developed, labelled with its frequency and the
O1/O2 amplitude symmetry ("symmetric" under 20 %, otherwise which side is higher and by how much).
Reveal shows these labels; it also shows the stage of sleep or wakefulness on the ruler.

## Display pipeline

`pipeline.ts` applies a montage (`montage.ts`: a built-in id, or a whole definition for a custom
montage, which the main thread builds from the user's stored `CustomMontage` with `buildMontage`)
and display filters (`filters.ts`: RBJ biquads, applied
causally like clinical review software) to a recording. A montage channel may carry a line colour
(`TRACE_COLORS`; tokens `--tc-*` in `tokens.css`, one set per tracing display). A custom channel's
input 2 is an electrode or a computed reference (`REFERENCES`): `ipsi` and `contra` resolve to A1
or A2 by the side of input 1 (linked ears for a midline electrode), `ears` is (A1 + A2) / 2, `avg`
the 19-electrode average and `lap` the nearest-neighbour Laplacian. `buildReferential` makes the
channels of a referential montage from a set of electrodes, a reference and an order. The worker (`worker.ts`) keeps the recording
and returns filtered channel data as transferable arrays (`client.ts` is the main-thread wrapper).

`spectrogram.ts` computes the review spectrogram (compressed spectral array) shown under the tracing:
a 2 s Hann-windowed FFT (`fft.ts`) every second, of detrended longitudinal-bipolar chains, averaged
per hemisphere (hemispheric view) and over both (global view, the default), as power spectral density in dB re 1 µV²/Hz from 1 to 20 Hz. It ignores the display
montage and filters. The colour scale (a "turbo" rainbow, dark blue to red) runs from the 5th to the
99th percentile of the recording, shown as a vertical power gauge in the spectrogram's label column (with a tick at
the power under the pointer). The station draws the image exactly as wide as the tracing, under the
channel-label column's width, so its time axis lines up with the page and the jump bar; the
global/hemispheric switch is in the panel's title bar, and hovering shows time, frequency and power
in the axis row.

`measure.ts` backs the Reading Station's measure box: the peak-to-peak amplitude of the displayed
(montaged, filtered) samples in the box, and the dominant frequency as the peak of a detrended,
Hann-windowed, zero-padded FFT with parabolic interpolation, limited to the display filter band. No
frequency is given for stretches under 0.25 s.

## Spike detection

`spike-detect.ts` is a half-wave spike detector in the manner of clinical review software (after
Gotman & Gloor 1976 and Gotman 1982), with the IFCN criteria for what it lets through. It detects
**spikes only**: waves of 20 to under 70 ms (IFCN 2017). Sharp waves (70–200 ms) are left to the
reader. It reads the
longitudinal bipolar montage, filtered 1–70 Hz with a 60 Hz notch, whatever the display shows.

A channel candidate is a peak of either sign that:

- is the largest point within 40 ms, with both half-waves 10–130 ms long and at least 15 µV, and
  lasts 20 to under 70 ms (twice its width at half height, rounded to the millisecond as the station
  shows it): longer is a sharp wave or slower, shorter a muscle potential;
- is pointed: summed over both sides, it falls by 35 % of its height a quarter of its shorter
  half-wave away from the apex (10 ms at least), so a sharp wave is judged at its own scale;
- stands out from the activity around it: its smaller half-wave is at least 1.5 times the
  peak-to-peak range of the quieter flank (150–500 ms before or after);
- is not one wave of a rhythm: no wave of 60 % of its size one wavelength before or after (a
  broad after-going slow wave does not count, since it does not fall back within half a
  wavelength);
- scores, as smaller half-wave over the channel's background SD (median of 1 s blocks over ±2 s), at
  least the most sensitive threshold.

Candidates within 40 ms in two or more channels make one detection; so does a single channel when
a channel one or two further along its chain swings the other way by 70 % as much (a reversal, or
one across a flat channel when the maximum lies between two electrodes), at 0.85 of its score.
Events closer than 150 ms are one. Then the normal sharp transients are set aside by their
morphology, as a reader would:

- **surface-positive** at the electrode where the average-reference deflection is largest:
  dropped (POSTS, lambda waves, positive rhythm waves, blinks). Epileptiform discharges are
  surface-negative;
- **the trough after a positive wave** (a positive peak in the 200 ms before, at least 80 % of the
  dip's depth): dropped (the after-going dip of a POSTS);
- **a vertex wave**: largest at Fz, Cz or Pz with F3+C3+P3 and F4+C4+P4 both negative and within a
  factor of 2.5 of each other: dropped. A midline spike would be too; a reader finds those.

Every detection is a spike; its amplitude is the larger half-wave in the largest channel. A phase reversal is read from adjacent channels of a chain at the moment of the
peak (X-Y down and Y-Z up: Y negative), or across a flat channel ("F7–T7"). The worker runs it once
per recording and returns every candidate with its score; the station filters by sensitivity
(`SPIKE_THRESHOLDS`: low 7, medium 5, high 4), so changing it is instant.

Measured on `left-temporal-spikes`, seeds 1–5 (57 spikes and 53 sharp waves in 25 minutes): it
finds 72 % of the spikes at medium, 74 % at high and 60 % at low, each at F7 / T7, none of the sharp
waves, and nothing that is not a discharge (`tests/unit/spike-detect.test.ts` checks seeds 1–3).
Elsewhere: no POSTS (over 100 in POSTS-only N2 recordings) and no lambda waves
are detected; fewer than 15 % of vertex waves are. Across the normal recordings it gives zero to a
few detections each at medium, mostly vertex waves or K-complex onsets that are not symmetric
enough, and the odd sharply contoured background wave. Rhythmic delta (`left-temporal-lrda`) gives
none: its waves are far longer than a spike and come in a rhythm. In a review EEG the detections stay hidden
until the report is submitted, like Reveal.

## Versioning

`ENGINE_VERSION` in `synth.ts` (and `registry.json`) must be bumped whenever a change alters the
samples produced for an existing scenario and seed. Question files record the version their tracing
was reviewed with, and the content check flags questions whose tracing may have changed.

## Tests

`npm test` runs Vitest: filter responses, montage algebra (chain sums, reference independence,
phase reversal), generator determinism and basic physiological plausibility (anterior-posterior
gradient, PDR reactivity, sleep transients only in sleep).
