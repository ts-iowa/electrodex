---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: slow-wave-sleep
title: Slow-wave sleep (N3)
summary: Deep NREM sleep, scored when high-voltage 0.5–2 Hz slow waves fill at least a fifth of the epoch; polymorphic delta, frontally predominant, in every chain.
significance: normal
stats:
  frequency: "0.5–2 Hz slow waves, polymorphic, with theta and spindles riding on them"
  location: "Diffuse; maximal frontally (Fz, F3/F4) in a referential montage"
  state: [N3]
  age: "Abundant in children and young adults; declines steadily with age"
  prevalence: "Normal in overnight sleep; less often reached in a routine EEG"
confused_with: [hyperventilation-response, k-complex, drowsiness]
objectives:
  - Know the AASM criteria for N3 and how they are measured
  - Recognise the polymorphic, high-voltage delta of deep sleep
  - Understand what slow waves are (the cortical slow oscillation)
  - Separate N3 from pathological delta

examples:
  - title: N3 sleep
    caption: "Deep NREM sleep. 15 µV/mm, LFF 0.5 Hz: slow waves this large crash into each other at 7 µV/mm."
    scenario: sleep-n2-n3
    seed: 5101
    start: 155
    sensitivity: 15
    lff: 0.5
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks:
      - { start: 155, end: 165, label: "N3: high-voltage polymorphic delta" }
    notice:
      - "**Frequency:** most waves last 0.5–2 s each (0.5–2 Hz) [1, 2]."
      - "**Voltage:** well over 75 µV peak to peak frontally; at 15 µV/mm a 75 µV wave is 5 mm tall [2]."
      - "**Shape:** polymorphic: no two waves alike, with faster activity riding on some of them [5]."
      - "**Field:** in every chain of the double banana, both sides together."
  - title: N2 deepening into N3
    caption: "Fifteen seconds across the change from N2 to N3. 15 µV/mm, LFF 0.5 Hz."
    scenario: sleep-n2-n3
    seed: 5101
    start: 134
    seconds: 15
    sensitivity: 15
    lff: 0.5
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks:
      - { start: 134, end: 140, label: "N2" }
      - { start: 140, end: 149, label: "Slow waves build up: N3" }
    notice:
      - "Slow waves increase gradually: N3 is scored once they fill at least 20 % of a 30 s epoch, that is 6 s of slow waves [2]."
      - "Spindles can continue in N3, riding on the slow waves [1]."

compare:
  - title: "N3 slow waves or HV slowing?"
    against: hyperventilation-response
    intro: "Late in hyperventilation the slowing reaches delta and can be as large as the slow waves of N3; both are diffuse and frontally predominant [5]. The same channels are shown at the same scale and filters (15 µV/mm, LFF 0.5 Hz) for each."
    this:
      label: N3 slow waves
      caption: "Deep NREM sleep."
      scenario: sleep-n2-n3
      seed: 5101
      start: 155
      seconds: 8
      sensitivity: 15
      lff: 0.5
      channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 155, end: 163, label: "N3 slow waves" }
    that:
      label: HV slowing
      caption: "Two and a half minutes into hyperventilation, awake."
      scenario: hyperventilation
      seed: 7101
      start: 181
      seconds: 8
      sensitivity: 15
      lff: 0.5
      channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2]
      marks: auto
    differences:
      - { feature: "State", this: "Asleep, after N1 and N2 [1]", that: "Awake and over-breathing; the technologist's notes record HV [5]" }
      - { feature: "Shape", this: "Polymorphic: waves of varying size and length, 0.5–2 Hz [1, 5]", that: "Rhythmic, fairly regular waves in runs [4, 5]" }
      - { feature: "Between the slow waves", this: "No PDR; theta and sometimes spindles ride on them [1, 5]", that: "The waking background: the PDR returns between runs [5]" }
      - { feature: "Course", this: "Long stretches; scored N3 when slow waves fill at least 20 % of the epoch [2]", that: "Runs that lengthen with HV and resolve within about a minute after it stops [5]" }
    takeaway: "Delta alone does not mean N3: first establish that the patient is asleep, then look for polymorphic slow waves filling at least a fifth of the epoch [1, 2]."

identify:
  - title: "Your turn: where does N3 begin?"
    prompt: "Sleep deepens across this page. Click where high-voltage slow waves take over."
    scenario: sleep-n2-n3
    seed: 5101
    start: 132
    seconds: 15
    sensitivity: 15
    lff: 0.5
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    target:
      spans:
        - { start: 140, end: 147, label: "High-voltage slow waves: N3" }
    hint: "Compare the first and second halves of the page in the frontal and central channels."
    explanation: >-
      From about 140 s large, polymorphic waves of 0.5–2 Hz fill more and more of the page, in every
      chain: the transition to N3. Stage N3 is scored when such waves, over 75 µV frontally, occupy at
      least 20 % of an epoch [1, 2].

quiz:
  - stem: "Which criteria define stage N3 in the AASM manual?"
    choices:
      - { id: a, text: "Slow waves of 0.5–2 Hz, > 75 µV peak to peak frontally, in at least 20 % of the epoch", correct: true }
      - { id: b, text: "Any delta activity in at least 50 % of the epoch", why_not: "The threshold is 20 %, and the waves must be 0.5–2 Hz and over 75 µV." }
      - { id: c, text: "Spindles and K-complexes in every epoch", why_not: "Those define N2." }
      - { id: d, text: "Theta activity with vertex waves", why_not: "That describes late N1." }
    explanation: "N3 requires slow-wave activity (0.5–2 Hz, > 75 µV peak to peak, measured over the frontal regions) in ≥ 20 % of the epoch. The old stages 3 and 4 were merged, since no evidence justified dividing them [1, 2]."
  - stem: "How does the amount of N3 change with age in healthy people?"
    choices:
      - { id: a, text: "It declines steadily from childhood through adulthood", correct: true }
      - { id: b, text: "It increases with age", why_not: "The reverse: older adults have much less slow-wave sleep." }
      - { id: c, text: "It is stable across the lifespan", why_not: "Slow-wave sleep falls markedly with age." }
    explanation: "Slow-wave sleep is abundant in children and declines steadily with age, partly because slow-wave amplitude falls; the AASM kept the 75 µV criterion for all ages [1, 5]."
  - stem: "A patient has continuous, polymorphic 1 Hz delta, does not react to noise or pain and has no sleep architecture. Why is this not N3?"
    choices:
      - { id: a, text: "Sleep is reactive and has spindles, K-complexes and cycling; unreactive continuous delta suggests encephalopathy", correct: true }
      - { id: b, text: "N3 delta is always faster than 2 Hz", why_not: "N3 slow waves are 0.5–2 Hz." }
      - { id: c, text: "N3 delta is always occipital", why_not: "N3 slow waves are frontally predominant." }
    explanation: "Normal deep sleep is part of a cycling sleep architecture and can be interrupted by stimulation. Continuous, unreactive delta is a sign of severe diffuse dysfunction [5]."
  - stem: "What are the slow waves of N3, physiologically?"
    choices:
      - { id: a, text: "The scalp expression of the cortical slow oscillation, travelling waves that mostly start frontally", correct: true }
      - { id: b, text: "Artifact from slow breathing", why_not: "They are cerebral; respiratory artifact is a separate thing." }
      - { id: c, text: "A thalamic spindle rhythm slowed down", why_not: "Spindles and slow waves are different oscillations, though they interact." }
    explanation: "Each cycle of the slow oscillation is a travelling wave that starts at a definite site, most often prefrontal–orbitofrontal, and spreads front to back at about 1–7 m/s [3]."
  - stem: "The patient is awake and has been over-breathing for two and a half minutes. What is the boxed frontal delta?"
    tracing:
      scenario: hyperventilation
      seed: 7101
      start: 179
      seconds: 8
      sensitivity: 15
      lff: 0.5
      channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 180.88, end: 184.88, label: "?", channels: [Fp1-F3, F3-C3, Fp2-F4, F4-C4] }
    choices:
      - { id: a, text: "Slow-wave sleep (N3)", why_not: "The patient is awake and hyperventilating; the waves are rhythmic and come in a run, with the waking background around them." }
      - { id: b, text: "The hyperventilation response", correct: true }
      - { id: c, text: "K-complexes", why_not: "K-complexes are single biphasic waves in N2 sleep; this is a rhythmic run in an awake patient." }
    explanation: "Rhythmic, bilaterally synchronous, frontally predominant delta during HV is the normal hyperventilation response; it should resolve within about a minute after HV stops [5]. N3 needs sleep, and polymorphic slow waves filling at least 20 % of the epoch [2]."

references:
  - "Silber MH, Ancoli-Israel S, Bonnet MH, et al. The visual scoring of sleep in adults. J Clin Sleep Med. 2007;3(2):121-131. PMID: 17557422."
  - "Berry RB, Quan SF, Abreu AR, et al. The AASM Manual for the Scoring of Sleep and Associated Events: Rules, Terminology and Technical Specifications. Version 2.6. American Academy of Sleep Medicine; 2020."
  - "Massimini M, Huber R, Ferrarelli F, Hill S, Tononi G. The sleep slow oscillation as a traveling wave. J Neurosci. 2004;24(31):6862-6870. doi:10.1523/JNEUROSCI.1318-04.2004. PMID: 15295020."
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Slow-wave sleep is stage N3 of NREM sleep. It is scored when slow waves (0.5–2 Hz, more than 75 µV
peak to peak, measured over the frontal regions) occupy at least 20 % of a 30 s epoch [1, 2]. The
former stages 3 and 4 were merged into N3 in 2007, as no evidence justified keeping them apart
[1].

## Key features

- **Frequency:** 0.5–2 Hz slow waves, polymorphic, with theta and sometimes spindles riding on
  them [1, 5].
- **Voltage:** > 75 µV peak to peak frontally; often 100–200 µV in young adults [2, 5].
- **Field:** diffuse and bilateral (the glossary's *delta activity* [4]), maximal frontally in a referential montage; in the double
  banana, present in every chain [1].
- **Proportion:** ≥ 20 % of the epoch for N3 [2].
- **Course:** mostly in the first third of the night; declines steadily with age [1, 5].

## What slow waves are

During deep NREM sleep almost every cortical neuron cycles slowly (below about 1 Hz) between a
silent, hyperpolarised *down state* and a depolarised *up state* of intense firing: the slow
oscillation. With high-density EEG Massimini and colleagues showed that each cycle is a travelling
wave, starting at a definite site (most often prefrontal–orbitofrontal) and sweeping front to
back across the scalp at about 1.2–7 m/s; the waves become more frequent as sleep deepens [3].

## Clinical significance

N3 is normal. Points that matter:

- **Reactivity:** deep sleep can be interrupted, and is part of a cycling architecture with N2,
  spindles and K-complexes. Delta without these features, or unreactive, is not sleep [5].
- **Age:** a lot of N3 is normal in the young; little or none is common in older adults [1, 5].
- **Parasomnias:** sleepwalking and night terrors arise from N3 [5].

## Don't confuse with

- **Diffuse delta of encephalopathy:** continuous, without sleep architecture, often unreactive.
- **Frontal intermittent rhythmic delta (FIRDA):** rhythmic, monomorphic bursts in an awake or
  drowsy patient, not polymorphic delta of deep sleep.
- **Sweat and movement artifact:** very slow (below 0.5 Hz), irregular sway, often at a few
  electrodes.
- **K-complexes:** single biphasic events of N2; N3 is continuous slow-wave activity.

## Pearls & pitfalls

> Turn the sensitivity down (15–20 µV/mm) to read N3: the waves are meant to be big.

- Measure slow-wave amplitude in a frontal referential derivation (the AASM uses F4-M1) [2].
- Do not over-read the riding theta and sharp-looking waves on top of slow waves as discharges.
