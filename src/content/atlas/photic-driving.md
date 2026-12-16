---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: photic-driving
title: Photic driving
summary: Occipital rhythmic activity time-locked to repetitive flashes, at the flash rate or a harmonic of it; a normal response to photic stimulation.
significance: normal
stats:
  frequency: "The flash rate, or a harmonic (multiple) of it"
  location: "Occipital (O1/O2), bilateral and roughly symmetric"
  state: [awake, eyes closed]
  age: "All ages"
  prevalence: "Common, but its absence is normal"
confused_with: [posterior-dominant-rhythm, lambda-waves]
objectives:
  - Recognise a driving response and check that it is time-locked to the flashes
  - Know which flash rates drive best, and what harmonic driving looks like
  - Know that absent or asymmetric driving needs care before it is called abnormal
  - Separate driving from the photoparoxysmal and photomyogenic responses

examples:
  - title: Driving at the flash rate
    caption: "Flashes at 9 Hz start at 92 s (the Photic channel shows the stimulator). The marks are the engine's ground truth."
    scenario: photic-stimulation
    seed: 6101
    start: 89
    channels: [C3-P3, P3-O1, P7-O1, C4-P4, P4-O2, P8-O2, Photic]
    marks: auto
    notice:
      - "**Time-locked:** the occipital rhythm starts within a fraction of a second of the first flash, runs at the flash rate, and stops with the train [1, 3]."
      - "**Field:** P3-O1, P7-O1, P4-O2 and P8-O2 carry it; C3-P3 and C4-P4 hardly at all. Driving is confined to the back of the head [3]."
      - "**Size:** about the size of the PDR or smaller. Driving does not have to be large to be real."
  - title: Harmonic driving
    caption: "Flashes at 5 Hz from 56 s. Count the occipital waves between two flashes."
    scenario: photic-stimulation
    seed: 6101
    start: 53
    channels: [C3-P3, P3-O1, P7-O1, C4-P4, P4-O2, P8-O2, Photic]
    marks: auto
    notice:
      - "Two occipital waves follow each flash: the response is at 10 Hz, twice the 5 Hz flash rate. Driving at a **harmonic** (a multiple) of the flash rate is normal and common, especially when the harmonic is near the patient's own alpha frequency [3]."
  - title: No driving at a high flash rate
    caption: "Flashes at 18 Hz from 164 s."
    scenario: photic-stimulation
    seed: 6101
    start: 162
    channels: [C3-P3, P3-O1, P7-O1, C4-P4, P4-O2, P8-O2, Photic]
    marks: auto
    notice:
      - "The background is unchanged: there is no driving at this rate. That is normal. Driving is variable from person to person and from rate to rate, and its absence on its own is not an abnormality [3, 4]."

compare:
  - title: "Photic driving or the PDR?"
    against: posterior-dominant-rhythm
    intro: "At flash rates near the patient's alpha frequency, driving and the PDR are both posterior rhythms of about the same frequency, so the occipital channels alone can look identical [3]. Here the flashes are at 9 Hz and this patient's PDR is about 9.5 Hz. The same channels, with the Photic channel, are shown at the same scale for each."
    this:
      label: Photic driving at 9 Hz
      caption: "The 9 Hz train starts at 92 s (see the Photic channel)."
      scenario: photic-stimulation
      seed: 6101
      start: 91
      seconds: 5
      channels: [P3-O1, P7-O1, P4-O2, P8-O2, Photic]
      marks: auto
    that:
      label: The PDR
      caption: "The same recording between two flash trains: eyes closed, no flashes."
      scenario: photic-stimulation
      seed: 6101
      start: 84
      seconds: 5
      channels: [P3-O1, P7-O1, P4-O2, P8-O2, Photic]
      marks:
        - { start: 84.3, end: 89, label: "PDR", channels: [P3-O1, P7-O1, P4-O2, P8-O2] }
    differences:
      - { feature: "The Photic channel", this: "Flashing [2]", that: "Flat: no stimulus [2]" }
      - { feature: "Onset and offset", this: "Starts within a fraction of a second of the train and stops with it [3]", that: "Present before, between and after the trains [3]" }
      - { feature: "Frequency", this: "Exactly the flash rate, or a harmonic of it [1, 3]", that: "The patient's own frequency, whatever the flash rate [1]" }
      - { feature: "Waxing and waning", this: "Steady while the train lasts [3]", that: "Waxes and wanes over one to two seconds [3]" }
    takeaway: "Driving is time-locked to the stimulus: count the waves between two flashes and check that the rhythm starts and stops with the train [3]."

identify:
  - title: "Your turn: when does the driving start?"
    prompt: "A flash train starts on this page. Click an occipital channel where the rhythm follows the flashes."
    scenario: photic-stimulation
    seed: 6101
    start: 71
    channels: [C3-P3, P3-O1, P7-O1, C4-P4, P4-O2, P8-O2, Photic]
    hint: "Use the Photic channel to find the train, then look at the P-O channels for a rhythm at the same rate."
    explanation: >-
      The 7 Hz train starts at 74 s and the occipital channels follow it at the flash rate until it
      stops: photic driving [1]. The central channels are unchanged, as expected for a response of
      the visual cortex [3].

quiz:
  - stem: "During photic stimulation at 6 Hz the occipital channels show rhythmic activity at 12 Hz. What is this?"
    choices:
      - { id: a, text: "Harmonic photic driving, a normal response", correct: true }
      - { id: b, text: "A photoparoxysmal response", why_not: "A photoparoxysmal response is spikes or spike-and-wave, often generalized, not a sinusoidal rhythm at a multiple of the flash rate." }
      - { id: c, text: "Muscle artifact", why_not: "Photomyogenic (muscle) activity is frontal, very fast and spiky, not a 12 Hz occipital rhythm." }
      - { id: d, text: "An unrelated alpha rhythm", why_not: "It is time-locked to the flashes at exactly twice their rate, which makes it driving." }
    explanation: "Driving can occur at the flash rate or at a harmonic. 12 Hz is the second harmonic of 6 Hz [1, 3]."
  - stem: "A healthy adult shows no photic driving at any flash rate. How should this be reported?"
    choices:
      - { id: a, text: "As normal; absent driving is not an abnormality", correct: true }
      - { id: b, text: "As bilateral occipital dysfunction", why_not: "Absent driving on both sides is common in normal people and has no meaning on its own." }
      - { id: c, text: "As a technical failure that invalidates the EEG", why_not: "The rest of the record is unaffected." }
    explanation: "Driving is variable and its absence on both sides is normal [3, 4]. A consistent, marked asymmetry across several rates is more meaningful, and then the side with less driving deserves a look."
  - stem: "During 18 Hz flashes, high-voltage spikes and polyspike-and-wave appear over both hemispheres and outlast the train. What is this?"
    choices:
      - { id: a, text: "A photoparoxysmal response", correct: true }
      - { id: b, text: "Photic driving", why_not: "Driving is sinusoidal, occipital, at the flash rate or a harmonic, and stops with the train." }
      - { id: c, text: "A photomyogenic response", why_not: "That is anterior muscle activity, time-locked to the flashes, that stops promptly when they stop; it is not cerebral spike-and-wave." }
    explanation: "A photoparoxysmal response is spike-and-wave or polyspike-and-wave provoked by the flashes. The generalized types, including those that outlast the train by a few seconds, are the ones strongly associated with epilepsy; occipital responses are much less strongly associated [1]. The European algorithm stops the train as soon as a photoparoxysmal response appears, to avoid provoking a seizure [2]."
  - stem: "Which stimulus settings are part of a standard photic stimulation protocol?"
    choices:
      - { id: a, text: "Trains of about 10 s at a series of rates from about 1 Hz up to 60 Hz", correct: true }
      - { id: b, text: "One continuous minute of 20 Hz flashes", why_not: "Short trains with pauses are used, and a single long train at the most provocative rate is unsafe." }
      - { id: c, text: "Flashes only in darkness with eyes open, at 1 Hz", why_not: "A range of rates is needed, with eye closure and eyes-closed conditions included." }
    explanation: "The updated European algorithm uses trains of about 10 s at rates from 1 Hz to 60 Hz, in a set order, with eye-opening, eye-closure and eyes-closed conditions, and stops the train when a photoparoxysmal response appears [2]."
  - stem: "This page is from the photic stimulation part of the recording, between two flash trains. What is the boxed posterior rhythm?"
    tracing:
      scenario: photic-stimulation
      seed: 6101
      start: 84
      seconds: 4
      channels: [P3-O1, P7-O1, P4-O2, P8-O2, Photic]
      marks:
        - { start: 84.3, end: 88, label: "?", channels: [P3-O1, P7-O1, P4-O2, P8-O2] }
    choices:
      - { id: a, text: "Photic driving", why_not: "The Photic channel is flat: there are no flashes to drive the rhythm." }
      - { id: b, text: "The PDR", correct: true }
      - { id: c, text: "A photoparoxysmal response", why_not: "A photoparoxysmal response is spikes or spike-and-wave provoked by the flashes; this is a smooth alpha rhythm with no stimulus." }
    explanation: "With no flashes, a posterior alpha rhythm with the eyes closed is the PDR. Photic driving is time-locked to a flash train and stops when it ends [2, 3]."

references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Kasteleijn-Nolst Trenité D, Rubboli G, Hirsch E, et al. Methodology of photic stimulation revisited: updated European algorithm for visual stimulation in the EEG laboratory. Epilepsia. 2012;53(1):16-24. doi:10.1111/j.1528-1167.2011.03319.x. PMID: 22091642."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Tatum WO, ed. Handbook of EEG Interpretation. 3rd ed. Springer Publishing; 2021."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Photic driving is the physiological response to repetitive flashes: periodic activity over the
posterior regions, time-locked to the stimulus, at the flash rate or a harmonic of it [1]. It is
usually seen at flash rates of about 1–30 Hz. Separate visual evoked responses to single flashes, or
to flashes below about 5 Hz, are not called driving [1]. Driving is the normal response to
intermittent photic stimulation (IPS), a standard activation procedure [1, 2].

## The procedure

IPS uses a stroboscopic lamp about 30 cm in front of the eyes. The updated European algorithm gives
trains of about 10 s at a fixed series of rates (1, 2, 8, 10, 15, 18, 20, 25, 40, 50 and 60 Hz), and
tests the moment of eye closure, the eyes-closed state and the eyes open [2]. Its clinical purpose is
to detect photosensitivity; the train is stopped as soon as a photoparoxysmal response appears [2].
Driving itself is the normal by-product.

## Key features

- **Frequency:** at the flash rate or a harmonic of it [1]; best at rates near the patient's alpha
  frequency [3].
- **Time-locking:** starts within a fraction of a second of the train and stops with it [3].
- **Field:** occipital (O1/O2), spreading a little to the posterior temporal and parietal
  electrodes; bilateral and roughly symmetric [1, 3].
- **Low rates:** below about 5 Hz, separate evoked responses to each flash rather than a rhythm
  [1, 3].
- **Absence:** common and normal, on both sides [3, 4].

## Clinical significance

Driving is normal, and so is its absence; report either without calling it abnormal [3]. What
matters clinically:

- **Photoparoxysmal response (PPR):** spike-and-wave or polyspike-and-wave provoked by the flashes,
  the abnormal response IPS is looking for. It ranges from occipital spikes time-locked to the
  flashes to generalized discharges that can outlast the train by a few seconds. Only the
  generalized types are strongly associated with epilepsy [1].
- **Photomyogenic response:** brief, repetitive muscle spikes over the front of the head, time-locked
  to the flashes. They often build up in size, stop promptly when the flashes stop, and come with
  eyelid flutter. It is a physiological artifact, not epileptiform [1].
- **Asymmetry:** driving is variable; a consistent, marked difference across several rates may point
  to the side with less driving, but read it with the rest of the EEG [3, 4].

## Don't confuse with

- **Posterior dominant rhythm:** present without flashes and not time-locked to them. Compare the
  occipital rhythm's frequency with the flash rate.
- **Photoparoxysmal response:** epileptiform discharges, not a sinusoidal rhythm at the flash rate
  [1].
- **Photomyogenic response:** anterior muscle spikes that stop with the flashes [1].
- **Electroretinogram or photocell artifact:** very brief deflections at the frontal electrodes with
  each flash, from the retina or the lamp itself.

## Pearls & pitfalls

> Read photic stimulation with the stimulator channel on screen: driving is defined by its timing.

- Count waves per flash: one per flash is fundamental driving, two is the second harmonic.
- Absent driving is normal. Do not report it as an abnormality [3].
