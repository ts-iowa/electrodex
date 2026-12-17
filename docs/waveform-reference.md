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

## How the engine is compared with real tracings

Looking is not enough on its own: a tracing that "looks a bit busy" can be twice too large in one
band and fine in the others. So each real example is also **measured**:

1. Take a real double-banana page (learningeeg.com atlas images are 1696 px wide, about 15 s, at
   about 7 µV/mm; the lambda examples say 10 µV/mm in the file name).
2. Digitise it: find each channel's baseline from the density of dark pixels per row, follow the
   trace column by column (the centre of the ink run nearest the previous point), and convert
   pixels to µV from the 1 s grid lines (30 mm/s assumed).
3. Band RMS per channel (Hann window): delta 1–4, theta 4–8, alpha 8–13, beta 13–30 Hz.
4. Measure the engine the same way: 14.5 s pages of the matching scenario, LFF 1 Hz, HFF 70 Hz,
   notch on, averaged over several pages (`tests/unit/_measure.test.ts`-style scratch script).

Absolute values from a picture are rough (unknown display sensitivity, thick ink hides beta,
overlapping traces at high voltage confuse the tracker), so compare **ratios** first: band against
band in one channel, channel against channel, and state against state (for example N2 against
the awake PDR). Check the montage order before labelling rows: several of the learningeeg.com
examples put the temporal chains first.

### Measured, December 2026 (band RMS, µV; real ≈ mean of the examples listed)

| State | Channel | Real δ / θ / α / β | Engine δ / θ / α / β |
| --- | --- | --- | --- |
| Awake, eyes closed (3 pages) | F3-C3 (2 pages) | 6.1 / 3.7 / 5.7 / 2.4 | 3.5 / 2.4 / 4.9 / 1.7 |
| | C3-P3 | 3.4 / 3.1 / 6.6 / 2.0 | 3.7 / 2.6 / 7.3 / 1.7 |
| | P3-O1 | 2.1 / 2.3 / 4.6 / 1.9 | 2.9 / 2.2 / 5.9 / 1.3 |
| | T7-P7 | 2.8 / 2.6 / 6.6 / 3.4 | 3.2 / 2.2 / 7.4 / 1.5 |
| Drowsy (1 page) | C3-P3 | 1.5 / 1.5 / 2.2 / 2.5 | 3.8 / 2.9 / 2.9 / 1.9 |
| | P3-O1 | 1.7 / 1.7 / 2.5 / 3.0 | 3.2 / 2.3 / 2.4 / 1.1 |
| N2 (2 pages) | Fp1-F3 | 2.9 / 1.8 / 1.3 / 0.9 | 3.7 / 2.3 / 1.2 / 1.4 |
| | F3-C3 (1 page) | 3.0 / 1.9 / 1.8 / 1.4 | 5.2 / 3.2 / 1.3 / 1.5 |
| | C3-P3 | 3.9 / 2.8 / 2.1 / 1.4 | 5.9 / 3.2 / 1.5 / 1.6 |
| | P3-O1 | 6.1 / 4.5 / 2.5 / 1.8 | 4.3 / 3.9 / 1.7 / 1.1 |
| | T7-P7 | 3.4 / 2.9 / 1.7 / 1.2 | 4.1 / 3.1 / 1.2 / 1.2 |
| N3 (1 page, overlapping traces) | all chains | delta 12–16 in every chain but Fp1-F3 (7) | delta 8–14, every chain |

Before this pass the engine's N2 was about twice the real voltage in the central channels and
more than twice too rich in theta (theta 6.2 against 2.8 in C3-P3); its PDR was confined to the
back (alpha 1.8 in F3-C3 against 5.7 real, 10.4 in P3-O1 against 4.6).

The remaining gaps: the engine's N2 central delta is still high (its K-complexes, vertex waves
and the few N2 slow waves fall in the measured pages; the real pages had few), its N2 posterior
chains are a little low, and the real examples have more beta (partly muscle).

---

## #001 Posterior dominant rhythm (PDR)

- **Frequency:** alpha band 8–13 Hz (IFCN); in alert adolescents and adults 8.5–11.5 Hz (Marcuse
  2008: below 8.5 or above 11.5 Hz is abnormal). Measure more than 1 s after eye closure, past the
  alpha squeak (ACNS 2021), with the patient clearly alert. Slows about 1 Hz in drowsiness before
  dropping out.
- **Shape:** sinusoidal to slightly sharpened, waxing and waning over 1–3 s (spindle-shaped
  envelopes).
- **Amplitude:** 20–60 µV referential at O1/O2 in most adults (can exceed 100 µV in youth);
  right often a little higher. Normal limits by side (StatPearls, after Niedermeyer 1997): right
  up to 50 % higher, left up to 35 % higher; most people differ by under 20 %.
- **Field:** maximal O1/O2, but P3/P4 and P7/P8 are nearly as large and C3/C4 carry about half;
  falls off frontally. Because O1 and P3 are much alike, **P3-O1 is often no larger than C3-P3 or
  T7-P7** in the double banana, and F3-C3 shows clear alpha too.
- **Reactivity:** attenuates by at least half on eye opening within about 0.3–0.5 s and returns on
  closure, sometimes with a brief speed-up (alpha squeak).
- **Double banana:** alpha in every parasagittal and temporal channel from F3-C3/F7-T7 back;
  largest in C3-P3 or T7-P7 in the examples measured.
- **Engine:** `posterior-dominant-rhythm` (10 ± 0.6 Hz, 12 µV, 2nd harmonic 0.12, wax/wane 0.5,
  R/L 1.15, reactivity 0.85; occipital source plus a P7/P8 share of 0.45 and a broad
  parietal-central share (`spread` 0.65) lagging by 0.5 rad).
- **Compared with real tracings:** learningeeg.com atlas "PDR 10 Hz", "PDR 9 Hz" and "Awake
  background", measured (table above). Engine changed to match in Dec 2026.

## #002 Beta activity

- **Frequency:** > 13 Hz, mostly 18–25 Hz.
- **Shape:** low-voltage, irregular, rides on everything else.
- **Amplitude:** usually < 20 µV; persistently > 25 µV is excessive (often drug effect).
- **Field:** frontal and central; sometimes widespread. Symmetric; a persistent, clear asymmetry is significant (no agreed threshold).
- **State:** more prominent in drowsiness and N1/N2, less in N3.
- **Engine:** `beta-activity` (band 20 ± 3 Hz, F3/F4 sources + diffuse).
- **Compared with real tracings:** measured on the awake examples above. Real beta reads 2–4 µV
  RMS against the engine's 1.3–1.7, but some of it is muscle; not changed.

## #003 Mu rhythm

- **Frequency:** 7–11 Hz, often near the PDR frequency; a beta component at 2× is common.
- **Shape:** arch-shaped: sharp surface-negative peaks, rounded positive troughs.
- **Amplitude:** usually < 50 µV; in bipolar chains a little larger than the surrounding background,
  not dominating it.
- **Field:** small, C3/C4 (sometimes Cz); phase reversal at C3/C4 in the parasagittal chains
  (F3-C3 against C3-P3); maximal in the centroparietal leads.
- **Occurrence:** in the examples, nearly continuous through the page; elsewhere trains lasting
  seconds. Unilateral, bilateral or alternating, often asynchronous between the sides.
- **Reactivity:** blocked by movement, touch or intention to move of the opposite limb (less on
  the same side); not by eye opening, so it is more visible with the eyes open.
- **State:** wakefulness; fades in drowsiness.
- **Engine:** `mu-rhythm` (10 µV source, field width 21°, arch 0.22, gate presence 0.85 with
  0.1 Hz gate noise for long trains, contra block to 8 %, ipsi to 55 %).
- **Compared with real tracings:** learningeeg.com atlas "Mu rhythm I" and "Mu rhythm" (very nice
  example), longitudinal bipolar with the temporal chains first: near-continuous, fairly regular
  arch-shaped trains in F3-C3, C3-P3, F4-C4 and C4-P4, about 1–1.5 times the background. The engine
  now matches (it was in trains of a few seconds, at 17 µV).

## #004 Lambda waves

- **Shape:** bi- or triphasic; dominant surface-positive, triangular (sawtooth) phase: a steep
  rise to a sharp apex and a slower fall, with a small opposite dip after; total about 160–250 ms.
- **Amplitude:** about 20–50 µV at O1/O2; in the example measured, two to three times the other
  channels of the page.
- **Field:** occipital, bilaterally synchronous, sometimes mildly asymmetric.
- **Timing:** one per saccade, peaking about 80–120 ms after the saccade ends; three to four per
  second while reading or scanning. Saccades show as opposite-polarity steps at F7/F8 (cornea
  positive toward the gaze).
- **State:** awake, eyes open, scanning a patterned scene (picture, reading). Absent with a still
  gaze, a blank field, darkness or eyes closed.
- **Double banana:** upgoing deflections in P3-O1, P4-O2, P7-O1 and P8-O2, because O1 and O2 (input
  2) are positive; no phase reversal, since the chains end at O1/O2.
- **Engine:** `lambda-waves` (POSTS-like triangle, rise 50–65 ms, fall 60–80 ms; 28–55 µV ×
  √(saccade size / 10°); fixations about 0.28 s; 4.5 µV/° at F7/F8).
- **Compared with real tracings:** learningeeg.com atlas "Lambda waves" (10 µV/mm): runs of
  sharp occipital positive waves at 3–4 per second, largest in T5-O1 and P3-O1, left a little
  larger than right. Engine made larger and more frequent to match (P-O : C3-P3 ratio 2.1, real
  about 2.5).

## #005 Photic driving

- **Procedure:** trains of about 10 s at rates from 1 Hz up to 60 Hz (European algorithm: 1, 2,
  8, 10, 15, 18, 20, 25, 40, 50, 60 Hz), with pauses between trains. Eyes closed in many labs;
  the example measured was eyes open.
- **Response:** occipital rhythmic activity time-locked to the flashes, at the flash rate or a
  harmonic (occasionally subharmonic); best near the PDR frequency and at half of it (harmonic).
  Starts within a fraction of a second, stops with the train. At 1–3 Hz, separate flash evoked
  responses (positive near 100 ms at O1/O2).
- **Amplitude:** modest: about the size of the PDR or less. Absent driving is normal.
- **Field:** confined to the back: P3-O1, P4-O2 and especially P7-O1/P8-O2 (T5-O1/T6-O2); hardly
  anything in C3-P3. Asymmetry > 50 % at several rates may lateralise.
- **Engine:** `photic-driving` (flash train convolved with a flash VEP + damped resonance at the
  PDR frequency, τ 0.16 s; gains 4.5 evoked / 3.5 resonant; field width 18°; Photic marker
  channel).
- **Compared with real tracings:** learningeeg.com atlas "Photic driving": small sinusoidal
  driving at the occipital ends of the chains (alpha band about 4–5 µV RMS in P-O, none in
  C3-P3). Engine driving reduced from about 6 to 4.5 µV RMS and narrowed to match.

## #006 Hyperventilation response

- **Procedure:** 3 minutes of deep breathing (some labs 5), usually eyes closed.
- **Response:** diffuse, bilaterally synchronous rhythmic theta, slowing into delta; first in brief
  runs after a minute or more, longer runs near the end. Frontally predominant in adults; in
  children often generalized or posterior, and very high in voltage.
- **Amplitude:** variable; often slight in adults, high in children.
- **Resolution:** within about 60 s after HV stops. Persistence or asymmetry is abnormal.
- **Double banana:** in every parasagittal channel, Fp1-F3 to P3-O1, not just the frontal ones.
- **Engine:** `hyperventilation-response` (onset 40–80 s into HV, 5 → 2.6 Hz, 55 µV source,
  recovery τ 12 s; broad field centred between Fz and Cz, width 58°, plus F3/F4 shares). A weak
  responder (source under 25 µV, used by two review-EEG cases at 10–12 µV) gets no ground-truth
  marks: its record is reported as “no significant change”, which is common and normal in adults.
- **Compared with real tracings:** learningeeg.com atlas "Hyperventilation slowing" (probably a
  child): high-voltage generalized rhythmic delta in every chain, traces overlapping. Too large to
  digitise; looked at only. The engine's field was widened so the slowing shows in all the
  parasagittal channels (it was confined to F3-C3 and C3-P3); it stays adult-sized and
  frontally predominant.

## Drowsiness

- **Background:** the PDR breaks up, slows and drops out; low-voltage mixed theta, delta and beta.
  Lower in voltage than relaxed wakefulness, not higher.
- **Engine:** PDR `drowsyAmplitude` 0.35; theta gain 0.8, delta 0.3; slow eye movements; vertex
  waves and POSTS late.
- **Compared with real tracings:** learningeeg.com atlas "Drowsiness PDR fragmentation"
  (measured, table above): all bands 1–3 µV RMS. The engine's drowsiness was 2–3 times that and was
  lowered; it is still about 1.5 to 2 times the example.

## N2 background (light-sleep theta)

- **Definition (AASM):** N2 background is low-amplitude, mixed-frequency (LAMF) activity,
  predominantly 4–7 Hz, with K-complexes and spindles.
- **Shape:** polymorphic. Theta waves differ in length and size from wave to wave, come a few at a
  time, and are mixed with delta and faster activity. No sustained trains of even, sinusoidal
  theta.
- **Band balance:** delta ≥ theta > alpha ≈ beta in every channel (real C3-P3 about 3.9 / 2.8 /
  2.1 / 1.4 µV RMS): theta is not the dominant band in a bipolar measure.
- **Field:** neighbouring channels share some waves but not all; varies from region to region.
  In the double banana the posterior chains (P3-O1, P7-O1) carry the most, helped by POSTS;
  the central ones the least.
- **Amplitude:** low, below the awake PDR channels; vertex waves and K-complexes stand clearly out
  of it.
- **Engine:** `theta-activity` 3.2 µV with gain 0.8 in N2, `irregular: 0.8` (wider band tilted
  toward delta; each source gated on and off at about 1 Hz), mostly from 26 patchy sources
  (`patchy` 1.5, slightly stronger at the back); `delta-activity` gain 0.2 in N2; POSTS 8 per
  minute.
- **Compared with real tracings:** learningeeg.com atlas "Spindles II" (stage 2 sleep) and
  "K complex, vertex, POSTS", measured (table above). Engine lowered to match in Dec 2026.

## N3 background

- **Delta:** high-voltage polymorphic delta in every chain of the double banana, posterior and
  temporal chains included; frontally predominant only in a referential montage.
- **Engine:** `slow-waves` plus `delta-activity` (gain 1.1, patchy 1.0, mild frontal weighting);
  theta gain 0.25 (less theta than N2, as asked).
- **Compared with real tracings:** learningeeg.com atlas "Slow wave sleep": delta as large in
  P3-O1, P4-O2 and the temporal chains as in F3-C3. The engine's posterior chains were about half
  the frontal ones and were brought up to about two thirds.

## Temporal spikes and sharp waves (abnormal)

The first abnormal pattern: interictal epileptiform discharges of temporal lobe epilepsy.

- **Definition (IFCN criteria):** a pointed wave, di- or triphasic; duration different from the
  background; asymmetric, with a steeper rise than fall; often an after-going slow wave; it
  disrupts the background; and a field that makes sense for a brain source. Five or more of the
  six gave over 95 % specificity against expert-confirmed epilepsy (Kural 2020).
- **Duration:** spikes 20–70 ms, sharp waves 70–200 ms. Both pointed.
- **Polarity:** surface-negative at the maximum. In the double banana, a negative phase reversal
  (the two channels either side point toward each other) at the maximum electrode.
- **Field:** anterior temporal: F7 / T7 (or F8 / T8), often maximal between them, where T1 / T2
  sit, with spread to Fp1, P7, C3 and the ear electrode on that side. When the maximum lies between
  F7 and T7 the F7-T7 channel is nearly flat and the reversal shows across it (Fp1-F7 against
  T7-P7).
- **Amplitude:** often modest: in the real examples, two to three times the background.
- **Occurrence:** sporadic; more in drowsiness and NREM sleep than awake.
- **Mimics:** POSTS and lambda waves (surface-positive, occipital, bilateral); vertex waves
  (midline, symmetric); wicket spikes (arch-shaped, in trains, no slow wave); small sharp spikes
  (tiny, brief, no slow wave, no disruption of the background; formerly BETS).
- **Engine:** `temporal-spikes` (centre polar 100°, azimuth ±70°, between F7 and T7 and a little
  below; width 24°, moved a few degrees each time; 55–120 µV referential; rise about half the fall;
  55 % spikes, the rest sharp waves; a small positive phase before and a positive swing after;
  after-going slow wave in 75 %, 150–300 ms, 0.4–0.85 of the spike; 1–1.5 a minute awake, 4–6 in
  drowsiness and N2). Recording `left-temporal-spikes`.
- **Compared with real tracings:** learningeeg.com epileptiform chapter, "spike criteria 1:
  morphology" (a right temporal spike, four temporal channels) and the quiz page "more right
  temporal spike" (full double banana with T1/T2 chains): a brief pointed wave, sharp phase about
  60–90 ms, standing two to three times above the background in the channels either side of the
  maximum (about 30 µV bipolar at 7 µV/mm), with a negative phase reversal at F8 / T2 and a modest
  slow wave after. One on a 15 s page. The engine matches the shape, size and field; its slow wave
  was made larger after this comparison. Literature for the rest.

## Lateralized rhythmic delta activity (LRDA) (abnormal)

A pattern of the ACNS critical care terminology: the first rhythmic pattern in the engine.

- **Definition (ACNS 2021, Hirsch et al.):** rhythmic delta activity (RDA): a repeated waveform of
  fairly uniform shape and duration with no interval between waves, 0.5–4 Hz, at least six
  cycles. Rhythmic means most cycles (over half of the pairs) differ in length by less than 50 %
  from the next. Lateralized (main term L): on one side, or on both sides but clearly and
  consistently larger, or leading, on one. Irregular (polymorphic) delta is not RDA.
- **Modifiers a report gives:** location (the lobe(s) most involved, here temporal), prevalence
  (continuous ≥ 90 %, abundant 50–89 %, frequent 10–49 %, occasional 1–9 %, rare < 1 %), typical
  duration of runs (brief 10–59 s; very brief under 10 s), typical frequency in 0.5 Hz steps,
  absolute amplitude in the longitudinal bipolar montage (very low < 20, low 20–49, medium 50–149,
  high ≥ 150 µV), plus modifiers (+F superimposed fast activity, +S superimposed sharp waves or
  spikes), and evolving, fluctuating or static.
- **Frequency:** usually 1–2 Hz. Seizure risk rises with frequency: in 4772 monitored adults, LRDA
  at 1.5–2 Hz went with seizures in 24 % and at 2 Hz or more in 40 % (Rodriguez Ruiz 2017). LRDA
  averaging over 1 Hz for 10 s or more with a plus modifier or fluctuation is on the
  ictal-interictal continuum (ACNS 2021).
- **Field:** regional, most often temporal or frontotemporal, on the side of the lesion.
- **Setting:** acutely ill patients, most often after intracerebral or subarachnoid haemorrhage,
  with a lesion of the cortex or the white matter just under it. Found in 4.7 % of acutely ill
  patients having EEG; often with LPDs (44 %); acute seizures in 63 %, as with LPDs (57 %) and
  unlike focal polymorphic slowing (20 %) (Gaspard 2013). Formerly called TIRDA when temporal.
- **Mimics:** focal polymorphic delta (irregular waves of uneven length and shape: not rhythmic);
  GRDA, including frontally predominant GRDA (formerly FIRDA: bilateral and symmetric, not on the
  ictal-interictal continuum); the HV response (symmetric, in an awake patient overbreathing);
  eye movements and glossokinetic artefact (frontal, both sides).
- **How it looks in the double banana:** a regional field reads by its gradient along the
  chain. With the maximum on T7 the run is largest, and about equal, in F7-T7 and T7-P7, opposite
  in direction (phase reversal at T7), and about two thirds that size in Fp1-F7 and P7-O1, in
  phase with their neighbours; the parasagittal chain carries a little of it and the right side
  none. A maximum that falls between two electrodes of a chain leaves those two equipotential, so
  their channel goes nearly flat between two large ones, which is hard to read and not what a
  teaching example of LRDA should show.
- **Engine:** `lateralized-rhythmic-delta` (field centred on T7 or T8, polar 90°, azimuth ±90°,
  width 25°, plus 0.15 of a broad hemispheric field, so C3 gets about a third of T7; 55–68 µV
  referential, one size per run with only a ±5 % swell; one frequency per run, 1.5 ± 0.2 Hz, cycle
  length varying 3 %; a little second harmonic for a slightly steeper rise; a ramp of about one
  and a half waves at each end; runs of 10–40 s with a fifth very brief, 5–8 s, separated by
  12–40 s; irregular delta from the same region between the runs only, `polymorphic` µV, gone
  during them). It must look like one even train with a field that makes sense:
  - the first version had a ±15 % swell, 8 % cycle jitter, irregular delta under the runs and too
    little lead over the background, and read as polymorphic;
  - the second centred the field between F7 and T7 (F7-T7 nearly flat beside large Fp1-F7 and
    T7-P7) at about 120 µV, which at 7 µV/mm made the channels cross into a tangle.
  
  Recording `left-temporal-lrda`: the runs fill about 40 % (frequent), 1.5 Hz, over a mildly
  slow background (PDR about 7.5 Hz and about 30 % lower on the left, more theta and some delta
  awake). Measured over seeds 1–5 (median 2 s peak to peak, 1–70 Hz, inside the runs against the
  same channel well outside them):
  - F7-T7 82–86 µV and T7-P7 83–91 µV (medium), 2.0–2.3 times outside;
  - Fp1-F7 55–61 µV and P7-O1 59–65 µV; C3-P3 and F3-C3 1.1–1.2 times outside; the right temporal
    chain unchanged (0.9–1.2);
  - correlation of F7-T7 with T7-P7, 0.5–4 Hz, −0.88 to −0.91 (phase reversal at T7); Fp1-F7
    with F7-T7 +0.70 to +0.80 and T7-P7 with P7-O1 +0.91 to +0.93;
  - in F7-T7 and T7-P7 (0.5–4 Hz) 98–100 % of cycles within 50 % of the next in length; cycle
    length varies 8–11 % and wave size 12–17 % (SD over mean), the background riding on the waves
    adding most of that;
  - runs fill 39–45 %; no spike detections, even at high sensitivity.
- **Compared with real tracings:** learningeeg.com, "Rhythmicity, Periodicity & the IIC": a right
  temporal LRDA at about 1.5 Hz with no evolution, and a left temporal LRDA at about 3 Hz under
  muscle artefact. The figures were not measured, only the text read. Literature for the rest.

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
- Kural MA, et al. Criteria for defining interictal epileptiform discharges in EEG: a clinical
  validation study. Neurology. 2020;94(20):e2139-e2147. doi:10.1212/WNL.0000000000009439.
- Hirsch LJ, et al. American Clinical Neurophysiology Society's standardized critical care EEG
  terminology: 2021 version. J Clin Neurophysiol. 2021;38(1):1-29. doi:10.1097/WNP.0000000000000806.
- Gaspard N, et al. Similarity of lateralized rhythmic delta activity to periodic lateralized
  epileptiform discharges in critically ill patients. JAMA Neurol. 2013;70(10):1288-1295.
  doi:10.1001/jamaneurol.2013.3475.
- Rodriguez Ruiz A, et al. Association of periodic and rhythmic electroencephalographic patterns
  with seizures in critically ill patients. JAMA Neurol. 2017;74(2):181-188.
  doi:10.1001/jamaneurol.2016.4990.
  PMID 32321764.
- Gotman J, Gloor P. Automatic recognition and quantification of interictal epileptic activity in
  the human scalp EEG. Electroencephalogr Clin Neurophysiol. 1976;41(5):513-529.
- Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography. 7th ed. 2017.
- Real tracings: learningeeg.com atlas (normal awake, normal asleep, normal variants), images
  measured Dec 2026: normal-awake/clean/{pdr-10hz, pdr-9hz, awake-background, drowsy-pdr-frag,
  photic-driving, hv-slowing}; normal-asleep/clean/{stage 2 sleep, K complex and vertex wave,
  Slow Wave Sleep I}; normal-variants/{very-nice-Mu, lambda-waves-at-10uV-2}; epileptiform/
  {spike-criteria-1-morphology, more-right-temporal-spike} (looked at, not digitised).
