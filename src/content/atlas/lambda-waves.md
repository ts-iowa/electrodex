---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: lambda-waves
title: Lambda waves
summary: Sharp, surface-positive occipital transients that follow saccades while the eyes scan a picture or read, and vanish when the gaze is still.
significance: normal
stats:
  frequency: "Single transients, one after each saccade (several a second while scanning)"
  location: "Occipital (O1/O2), bilaterally synchronous, sometimes mildly asymmetric"
  state: [awake, eyes open]
  age: "Children and young adults most often; less common with age"
  prevalence: "Common when looked for (scanning a detailed picture or reading)"
confused_with: [posts, posterior-dominant-rhythm]
objectives:
  - Recognise the triangular, surface-positive occipital transient and its polarity in the double banana
  - Link each lambda wave to the saccade before it
  - Know the conditions that bring lambda waves out and make them disappear
  - Separate them from POSTS and from occipital spikes

examples:
  - title: Scanning a picture
    caption: "The patient scans a detailed picture. Lambda waves follow the saccades. 10 µV/mm. The engine counts lambda waves in 3 s windows, so each mark samples a run that continues on either side of it."
    scenario: visual-scanning
    seed: 4101
    start: 19
    sensitivity: 10
    channels: [Fp1-F7, F7-T7, C3-P3, P3-O1, P7-O1, Fp2-F8, F8-T8, C4-P4, P4-O2, P8-O2]
    marks: auto
    notice:
      - "**Polarity:** the occipital ends of the chains (P3-O1, P7-O1, P4-O2, P8-O2) show sharp *upgoing* deflections. A channel deflects up when input 1 is negative relative to input 2, which is the same as input 2 being positive: in X-O1 an upgoing wave means O1 is positive. Lambda waves are surface-positive at O1/O2 [1, 3]."
      - "**Shape:** a steep rise to a sharp apex and a slower fall: a triangular, sawtooth wave of about 0.2 s [3]."
      - "**Saccades:** each lambda wave follows a quick step in Fp1-F7 and Fp2-F8, the eye-movement artifact of a saccade. The steps go in opposite directions on the two sides because the eyes move together left and right [2, 3]."
      - "**Synchrony:** both sides fire together, sometimes a little asymmetrically [3]."
  - title: The picture is taken away
    caption: "At 40 s the picture is removed (see the note). The eyes stay open on a blank card."
    scenario: visual-scanning
    seed: 4101
    start: 35
    sensitivity: 10
    channels: [Fp1-F7, F7-T7, C3-P3, P3-O1, P7-O1, Fp2-F8, F8-T8, C4-P4, P4-O2, P8-O2]
    marks: auto
    notice:
      - "With nothing to look at, the saccades stop and so do the lambda waves, although the eyes are still open [2]."
      - "This is the test at the bedside: lambda waves need a patterned scene and moving eyes. They disappear with a blank field, in darkness and with the eyes closed [3]."

compare:
  - title: "Lambda waves or POSTS?"
    against: posts
    intro: "Lambda waves and POSTS look almost the same: sharp, triangular, surface-positive waves at O1 and O2 that point up at the occipital end of the double banana [1, 3]. The waves alone often cannot tell them apart; the state of the patient and the eye channels can. The same channels are shown at the same scale for each."
    this:
      label: Lambda waves
      caption: "Awake, eyes open, scanning a picture. Note the saccades and a blink in Fp1-F7 and Fp2-F8."
      scenario: visual-scanning
      seed: 4101
      start: 20
      seconds: 5
      sensitivity: 10
      channels: [Fp1-F7, F7-T7, P3-O1, P7-O1, Fp2-F8, F8-T8, P4-O2, P8-O2]
      marks:
        - { start: 20.5, end: 23.5, label: "Lambda waves", channels: [P3-O1, P7-O1, P4-O2, P8-O2] }
    that:
      label: POSTS
      caption: "N2 sleep. No eye movements in Fp1-F7 and Fp2-F8."
      scenario: sleep-n2-n3
      seed: 5101
      start: 80
      seconds: 5
      sensitivity: 10
      channels: [Fp1-F7, F7-T7, P3-O1, P7-O1, Fp2-F8, F8-T8, P4-O2, P8-O2]
      marks: auto
    differences:
      - { feature: "State", this: "Awake, eyes open, looking at a patterned scene [3]", that: "Drowsiness and light sleep (late N1, N2) [3]" }
      - { feature: "Eye channels", this: "Each wave follows a saccade: a step in Fp1-F7 and Fp2-F8 about 100 ms before it [2]", that: "No saccades; the eyes are closed [3]" }
      - { feature: "What abolishes it", this: "Closing the eyes, darkness, a blank field or a still gaze [3]", that: "Waking up; fewer in deeper sleep [3]" }
      - { feature: "Background", this: "Waking: low-voltage, eyes-open activity, blinks [4]", that: "Sleep: vertex waves, spindles, no PDR [3]" }
      - { feature: "Shape and field", this: "Sharp, triangular, positive at O1/O2 [1]", that: "The same: sharp, triangular, positive at O1/O2, often in runs [1, 3]" }
    takeaway: "Do not decide on the wave: decide on the state. Eyes open and scanning means lambda; asleep means POSTS [3]."

identify:
  - title: "Your turn: find the lambda waves"
    prompt: "The patient is scanning again (the notes are hidden). Click a lambda wave."
    scenario: visual-scanning
    seed: 4101
    start: 72
    sensitivity: 10
    channels: [Fp1-F7, F7-T7, C3-P3, P3-O1, P7-O1, Fp2-F8, F8-T8, C4-P4, P4-O2, P8-O2]
    target:
      spans:
        - { start: 72, end: 82, label: "Lambda waves", channels: [P3-O1, P7-O1, P4-O2, P8-O2] }
    hint: "Look at the occipital ends of the chains for sharp, triangular, upgoing waves, and check that each follows a step in Fp1-F7 and Fp2-F8."
    explanation: >-
      The run of sharp, triangular, upgoing (occipital-positive) waves in P3-O1, P7-O1, P4-O2 and
      P8-O2, each after a saccade in the frontal-temporal channels, are lambda waves [1, 2]. They are
      a normal response of the visual cortex to the image arriving after each saccade.

quiz:
  - stem: "In the double banana, lambda waves appear as sharp deflections at the end of the P3-O1 and P4-O2 channels. Which way do they point, and why?"
    choices:
      - { id: a, text: "Upgoing, because O1 and O2 are positive", correct: true }
      - { id: b, text: "Downgoing, because O1 and O2 are positive", why_not: "Positivity at input 2 (O1) deflects the channel up, not down: up means input 1 is negative relative to input 2." }
      - { id: c, text: "Upgoing, because O1 and O2 are negative", why_not: "Lambda waves are surface-positive at O1/O2. A negative O1 (input 2) would deflect the channel down." }
    explanation: "By convention a channel deflects up when input 1 is negative relative to input 2. A positive O1 (input 2) is the same as a relatively negative P3 (input 1), so P3-O1 deflects up. Lambda waves are surface-positive at O1/O2 [1, 3]."
  - stem: "Which condition is most likely to abolish lambda waves while the eyes stay open?"
    choices:
      - { id: a, text: "Replacing the picture with a blank card", correct: true }
      - { id: b, text: "Asking the patient to read", why_not: "Reading brings out lambda waves." }
      - { id: c, text: "Hyperventilation", why_not: "Hyperventilation does not affect lambda waves directly." }
      - { id: d, text: "Moving the right hand", why_not: "Hand movement blocks the mu rhythm, not lambda waves." }
    explanation: "Lambda waves are evoked by the image that lands on the retina after each saccade; a blank field or darkness removes them even with the eyes open [2, 3]."
  - stem: "Sharp, positive occipital transients appear in a sleeping patient, bilaterally, in N2. What are they most likely to be?"
    choices:
      - { id: a, text: "Lambda waves", why_not: "Lambda waves need open eyes scanning a scene; the patient is asleep." }
      - { id: b, text: "POSTS (positive occipital sharp transients of sleep)", correct: true }
      - { id: c, text: "Occipital spikes", why_not: "Spikes are usually surface-negative and stand out from the background; these are positive and sleep-related." }
    explanation: "POSTS share the shape, polarity and field of lambda waves but occur in light NREM sleep. The state separates them [3]."
  - stem: "This page is from N2 sleep. What are the boxed occipital waves?"
    tracing:
      scenario: sleep-n2-n3
      seed: 5101
      start: 80
      seconds: 4
      sensitivity: 10
      channels: [Fp1-F7, P3-O1, P7-O1, Fp2-F8, P4-O2, P8-O2]
      marks:
        - { start: 81.93, end: 82.73, label: "?", channels: [P3-O1, P7-O1, P4-O2, P8-O2] }
    choices:
      - { id: a, text: "Lambda waves", why_not: "Lambda waves need open, scanning eyes; the patient is asleep and Fp1-F7 and Fp2-F8 show no saccades." }
      - { id: b, text: "POSTS", correct: true }
      - { id: c, text: "Vertex waves", why_not: "Vertex waves are largest at Cz and negative there; these waves are occipital and positive." }
      - { id: d, text: "Occipital spikes", why_not: "These are monotonous, positive, upgoing waves in a run during sleep, with no after-going slow wave: the picture of POSTS, not spikes, which are negative." }
    explanation: "Sharp positive occipital waves in a run during sleep are POSTS. Lambda waves have the same shape, but occur only with the eyes open and scanning [1, 3]."

references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Billings RJ. The origin of the occipital lambda wave in man. Electroencephalogr Clin Neurophysiol. 1989;72(2):95-113. doi:10.1016/0013-4694(89)90170-3. PMID: 2464491."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Tatum WO, ed. Handbook of EEG Interpretation. 3rd ed. Springer Publishing; 2021."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Lambda waves are sharp transients over the occipital regions, mainly surface-positive, that occur
in wakefulness with the eyes open while the patient scans a picture or reads [1]. They are
time-locked to saccadic eye movements: each one follows a saccade, as the visual cortex responds
to the new image that arrives on the retina [2]. They are named for their shape, like the Greek
letter λ.

## Key features

- **Shape:** bi- or triphasic, with a dominant surface-positive, triangular phase: a steep rise to
  a sharp apex and a slower return; about 160–250 ms in all [3].
- **Amplitude:** usually 20–50 µV at O1/O2; often larger than the surrounding activity [3].
- **Field:** occipital, bilaterally synchronous, sometimes mildly asymmetric [1, 3].
- **Timing:** one per saccade, about 100 ms after the eyes land. While scanning, several a second
  [2].
- **State:** awake, eyes open, looking at a patterned scene. Absent with a still gaze, a blank
  field, darkness or the eyes closed [3].
- **Age:** most common in children and young adults [4].

## How it arises

Billings averaged lambda waves on saccades and compared them with pattern-reversal visual evoked
potentials. Lambda waves behaved like a visual evoked response to the scene that reappears after
each saccade, when the brief visual suppression of the saccade ends; he proposed two components,
from the peripheral and the central visual field [2]. That is why they need both moving eyes and
something to look at.

## Clinical significance

A normal finding with no clinical significance. Its importance is in not mistaking it for:

- **Occipital spikes or sharp waves**, which are usually surface-negative, stand out irregularly
  from the background and are not tied to eye movements;
- **POSTS**, which look the same but occur in sleep [3].

## Don't confuse with

- **POSTS:** same shape, polarity and field, but in light NREM sleep [3].
- **Occipital spikes:** negative, not linked to saccades, and persist in the dark or with the eyes
  closed.
- **Posterior dominant rhythm:** a sustained rhythm with the eyes *closed*, blocked by eye
  opening; lambda waves are single transients with the eyes *open*.

## Pearls & pitfalls

> To test a suspicious occipital sharp transient, give the patient a blank card or dim the lights:
> lambda waves stop.

- Look at the frontal and temporal channels: a saccade (opposite steps at F7 and F8) just before
  each wave is the signature [2].
- Lambda waves are positive at O1/O2, so in the double banana they point *up* at the end of the
  chains.
