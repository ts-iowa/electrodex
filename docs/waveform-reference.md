# Waveform reference (for the signal engine)

A technical description of each pattern the engine draws, taken from published descriptions and
real tracings, so the generators copy reality rather than an idea of it. **Before changing a
generator, read its entry here and compare it with real examples; when the engine and this page
disagree with a real tracing, the real tracing wins and both get fixed.**

Each entry gives what a reader measures (frequency, shape, durations, amplitude, field, timing,
state and reactivity), how it looks in the double banana, what the engine does, and what has been
checked against real tracings. Amplitudes are peak to peak unless marked otherwise. "Referential"
means to an ideal common reference; bipolar amplitudes depend on the field's gradient between
the two electrodes, so a broad field looks smaller in bipolar chains than in referential ones.

Sources are listed at the end. *Compared with real tracings* lists only what someone actually
looked at, with where; "literature only" means nobody has yet.

Sleep transients (vertex waves, K-complexes, spindles, POSTS, N3 slow waves) are described in
[engine.md](engine.md); move them here as they are reviewed against real examples.

---

## #001 Posterior dominant rhythm (PDR)

- **Frequency:** 8–13 Hz in adults; ≥ 8.5 Hz expected in an alert adult. Measure in the first
  seconds after eye closure. Slows about 1 Hz in drowsiness before dropping out.
- **Shape:** sinusoidal to slightly sharpened, waxing and waning over 1–3 s (spindle-shaped
  envelopes).
- **Amplitude:** 20–60 µV referential at O1/O2 in most adults (can exceed 100 µV in youth);
  right often a little higher (normal asymmetry up to about 50 %, most < 20 %).
- **Field:** maximal O1/O2, spreading to P3/P4, P7/P8 and Pz; falls off frontally
  (anterior–posterior gradient).
- **Reactivity:** attenuates by at least half on eye opening within about 0.3–0.5 s and returns on
  closure, sometimes with a brief speed-up (alpha squeak).
- **Double banana:** largest in P3-O1/P4-O2 and P7-O1/P8-O2.
- **Engine:** `posterior-dominant-rhythm` (10 ± 0.6 Hz, 2nd harmonic 0.12, wax/wane 0.5, R/L 1.15,
  reactivity 0.85).
- **Compared with real tracings:** literature only.

## #002 Beta activity

- **Frequency:** > 13 Hz, mostly 18–25 Hz.
- **Shape:** low-voltage, irregular, rides on everything else.
- **Amplitude:** usually < 20 µV; persistently > 25 µV is excessive (often drug effect).
- **Field:** frontal and central; sometimes widespread. Symmetric within about 35 %.
- **State:** more prominent in drowsiness and N1/N2, less in N3.
- **Engine:** `beta-activity` (band 20 ± 3 Hz, F3/F4 sources + diffuse).
- **Compared with real tracings:** literature only.

## #003 Mu rhythm

- **Frequency:** 7–11 Hz, often near the PDR frequency; a beta component at 2× is common.
- **Shape:** arciform / comb: sharp surface-negative peaks, rounded positive troughs.
- **Amplitude:** usually < 50 µV; in bipolar chains a little larger than the surrounding background,
  not dominating it.
- **Field:** small, C3/C4 (sometimes Cz); phase reversal at C3/C4 in the parasagittal chains
  (F3-C3 against C3-P3); maximal in the centroparietal leads.
- **Occurrence:** trains lasting seconds and sometimes much longer (near-continuous in some
  people); unilateral, bilateral or alternating, often asynchronous between the sides.
- **Reactivity:** blocked by movement, touch or intention to move of the opposite limb (less on
  the same side); not by eye opening, so it is more visible with the eyes open.
- **State:** wakefulness; fades in drowsiness.
- **Engine:** `mu-rhythm` (17 µV source, field width 21°, arch 0.22, gate presence 0.6, contra
  block to 8 %, ipsi to 55 %).
- **Compared with real tracings:** learningeeg.com atlas, "Mu rhythm I" (longitudinal bipolar):
  long, fairly regular trains in F3-C3 and C3-P3, modest amplitude. The engine's trains are
  shorter than in that example; consider raising `presence` for some seeds.

## #004 Lambda waves

- **Shape:** bi- or triphasic; dominant surface-positive, triangular (sawtooth) phase; total
  about 160–250 ms.
- **Amplitude:** about 20–50 µV at O1/O2.
- **Field:** occipital, bilaterally synchronous, often mildly asymmetric.
- **Timing:** one per saccade, peaking about 80–120 ms after the saccade ends; several per second
  while scanning. Saccades show as opposite-polarity steps at F7/F8 (cornea positive toward the
  gaze).
- **State:** awake, eyes open, scanning a patterned scene (picture, reading). Absent with a still
  gaze, a blank field, darkness or eyes closed.
- **Double banana:** upgoing (negative) deflections in P3-O1 and P4-O2 (O is input 2).
- **Engine:** `lambda-waves` (POSTS-like triangle, rise 50–65 ms, fall 60–80 ms; 18–36 µV ×
  √(saccade size / 10°); 4.5 µV/° at F7/F8).
- **Compared with real tracings:** literature only.

## #005 Photic driving

- **Procedure:** trains of about 10 s (eyes closed), rates from 1 Hz to about 30 Hz (European
  algorithm: 1, 2, 8, 10, 15, 18, 20, 25, 40, 50, 60 Hz), with pauses between trains.
- **Response:** occipital rhythmic activity time-locked to the flashes, at the flash rate or a
  harmonic (occasionally subharmonic); best near the PDR frequency and at half of it (harmonic).
  Starts within a fraction of a second, stops with the train. At 1–3 Hz, separate flash evoked
  responses (positive near 100 ms at O1/O2).
- **Amplitude:** usually no larger than the PDR. Absent driving is normal.
- **Field:** occipital, bilateral; asymmetry > 50 % at several rates may lateralise.
- **Engine:** `photic-driving` (flash train convolved with a flash VEP + damped resonance at the
  PDR frequency, τ 0.16 s; Photic marker channel).
- **Compared with real tracings:** literature only (learningeeg.com has an example of normal
  absent driving, not yet reviewed).

## #006 Hyperventilation response

- **Procedure:** 3 minutes of deep breathing (some labs 5), usually eyes closed.
- **Response:** diffuse, bilaterally synchronous, frontally predominant (adults) rhythmic theta,
  slowing into delta; first in brief runs after a minute or more, longer runs near the end.
- **Amplitude:** variable; often slight in adults, high in children.
- **Resolution:** within about 60 s after HV stops. Persistence or asymmetry is abnormal.
- **Engine:** `hyperventilation-response` (onset 40–80 s into HV, 5 → 2.6 Hz, 55 µV source,
  recovery τ 12 s).
- **Compared with real tracings:** literature only.

## N2 background (light-sleep theta)

- **Definition (AASM):** N2 background is low-amplitude, mixed-frequency (LAMF) activity,
  predominantly 4–7 Hz, with K-complexes and spindles.
- **Shape:** polymorphic. Theta waves differ in length and size from wave to wave, come a few at a
  time, and are mixed with delta and faster activity. No sustained trains of even, sinusoidal
  theta.
- **Field:** neighbouring channels share some waves but not all; varies from region to region.
  Not one broad synchronous field, and not narrower than that either: copy the real tracing.
- **Amplitude:** low relative to the transients; vertex waves and K-complexes stand clearly out of it.
- **Engine:** `theta-activity` with `irregular: 0.8` (wider band tilted toward delta; each source
  gated on and off at about 1 Hz) on 26 patchy sources.
- **Compared with real tracings:** learningeeg.com atlas, stage II sleep examples (longitudinal
  bipolar): uneven theta mixed with delta and beta; in Dec 2026 the engine's N2 was still a little
  denser and higher in voltage than those examples.

---

## Sources

- Kane N, et al. A revised glossary of terms most commonly used by clinical
  electroencephalographers… Clin Neurophysiol Pract. 2017;2:170-185. PMID 30214992.
- Kozelka JW, Pedley TA. Beta and mu rhythms. J Clin Neurophysiol. 1990;7(2):191-207. PMID 2187020.
- Kuhlman WN. Functional topography of the human mu rhythm. Electroencephalogr Clin
  Neurophysiol. 1978;44(1):83-93. PMID 74329.
- Billings RJ. The origin of the occipital lambda wave in man. Electroencephalogr Clin
  Neurophysiol. 1989;72(2):95-113. PMID 2464491.
- Kasteleijn-Nolst Trenité D, et al. Methodology of photic stimulation revisited. Epilepsia.
  2012;53(1):16-24. PMID 22091642.
- Kane N, et al. Hyperventilation during electroencephalography: safety and efficacy. Seizure.
  2014;23(2):129-134. PMID 24252807.
- Silber MH, et al. The visual scoring of sleep in adults. J Clin Sleep Med. 2007;3(2):121-131.
  PMID 17557422.
- Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography. 7th ed. 2017.
- Real tracings: learningeeg.com atlas (normal awake, normal asleep, normal variants).
