---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: mu-rhythm
title: Mu rhythm
summary: An arch-shaped alpha-frequency rhythm over the central regions that is blocked by movement of the opposite hand, not by eye opening.
significance: normal
stats:
  frequency: "7–11 Hz (alpha band), often near the PDR frequency"
  location: "Central (C3/C4), sometimes Cz; one or both sides, often asynchronous"
  state: [awake, eyes open, eyes closed]
  age: "Adolescents and adults"
  prevalence: "Seen in a minority of routine adult EEGs (roughly one in five young adults), more with Laplacian montages"
confused_with: [posterior-dominant-rhythm, wicket-spikes, breach-rhythm]
objectives:
  - Recognise the arch-shaped (µ-like) central rhythm and where its field lies
  - Use reactivity to the opposite hand, not eye opening, to identify it
  - Find which hemisphere a mu comes from by watching it block
  - Avoid reading its sharp arches as central spikes

examples:
  - title: Mu over both central regions
    caption: "Eyes open, so the PDR is attenuated and the central rhythm stands out. The marks are the engine's ground truth."
    scenario: mu-rhythm
    seed: 3108
    start: 14
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks: auto
    notice:
      - "**Field:** the rhythm sits in F3-C3, C3-P3, F4-C4 and C4-P4, the channels that contain C3 or C4. The occipital channels are quiet because the eyes are open [2]."
      - "**Phase reversal:** F3-C3 and C3-P3 swing in opposite directions: in a bipolar chain this means the field is maximal at the shared electrode, C3."
      - "**Shape:** sharp, surface-negative peaks and rounded troughs, like a row of Greek letters µ or arches (*rhythme en arceau*) [1, 4]."
  - title: The right hand moves and the left mu blocks
    caption: "The technologist asks for right-hand movement at 24 s (see the note under the tracing)."
    scenario: mu-rhythm
    seed: 3108
    start: 20
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks: auto
    notice:
      - "The left central (C3) mu disappears from F3-C3 and C3-P3 as the right hand moves: the mu is blocked by movement of the **opposite** (contralateral) hand [2, 3]."
      - "The right central mu is reduced less: the same-side block is weaker [3]."
      - "Nothing happens to the eyes. Eye opening, which blocks the PDR, does not block mu [1]."
  - title: A Laplacian montage brings out the mu
    caption: "The first example again in a Laplacian (Hjorth) montage, which subtracts the average of each electrode's neighbours and so sharpens small, local fields."
    scenario: mu-rhythm
    seed: 3108
    montage: laplacian
    start: 14
    channels: [F3-Lap, C3-Lap, P3-Lap, O1-Lap, Cz-Lap, F4-Lap, C4-Lap, P4-Lap, O2-Lap]
    marks: auto
    notice:
      - "C3-Lap and C4-Lap carry the rhythm almost alone: the mu field is small and centred on C3 and C4 [3]."
      - "This is why mu is reported more often when Laplacian or other local montages are used [4]."

compare:
  - title: "Mu rhythm or the PDR?"
    against: posterior-dominant-rhythm
    intro: "Mu and the PDR share the alpha band and both appear in C3-P3 and C4-P4 of the double banana [2]. The same six channels are shown at the same scale for each."
    this:
      label: The mu rhythm
      caption: "Eyes open, hands at rest."
      scenario: mu-rhythm
      seed: 3108
      start: 86
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 86, end: 90, label: "Mu", channels: [F3-C3, C3-P3, F4-C4, C4-P4] }
    that:
      label: The PDR
      caption: "Eyes closed, at rest."
      scenario: awake-reactivity
      seed: 2101
      start: 4
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 4, end: 8, label: "PDR", channels: [C3-P3, P3-O1, C4-P4, P4-O2] }
    differences:
      - { feature: "Where it is largest", this: "Central (C3, C4): F3-C3 and C4-P4 show it, P3-O1 and P4-O2 do not [2, 3]", that: "Occipital: largest in P3-O1 and P4-O2 [1]" }
      - { feature: "Eye opening", this: "No effect; mu is often clearest with the eyes open [2]", that: "Attenuates it [1]" }
      - { feature: "What blocks it", this: "Movement, touch or the intention to move of the opposite limb [2, 3]", that: "Eye opening and alerting [1]" }
      - { feature: "Shape", this: "Arch-shaped: sharp negative peaks, rounded positive troughs [1, 2]", that: "Rounded, near-sinusoidal, waxing and waning [4]" }
      - { feature: "Sides", this: "Often asymmetric or independent on the two sides [2]", that: "Usually symmetric, the right often slightly larger [4]" }
    takeaway: "Ask two questions: does it block when the eyes open (PDR), or when the opposite hand moves (mu) [1, 2]?"

identify:
  - title: "Your turn: which side blocks?"
    prompt: "The patient moves one hand during this page (the note is hidden). Click a channel where the mu rhythm blocks."
    scenario: mu-rhythm
    seed: 3108
    start: 57
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    target:
      spans:
        - { start: 63, end: 67, label: "Right central mu blocked (left hand moves)", channels: [F4-C4, C4-P4] }
    hint: "Compare the right parasagittal chain (F4-C4, C4-P4) in the first half of the page with the second half."
    explanation: >-
      At 63 s the left hand moves and the mu over the **right** central region (C4) blocks, visible in
      F4-C4 and C4-P4. A rhythm that blocks with movement of the opposite hand is a mu rhythm, and the
      side that blocks tells you which hemisphere it came from [2, 3].

quiz:
  - stem: "A 25-year-old has an arch-shaped 10 Hz rhythm at C4. It persists when the eyes open. What should the technologist ask the patient to do to confirm it is a mu rhythm?"
    choices:
      - { id: a, text: "Close the eyes", why_not: "Eye closure brings out the PDR; it does not test the mu." }
      - { id: b, text: "Open and close the left hand", correct: true }
      - { id: c, text: "Open and close the right hand", why_not: "The same-side hand blocks mu only weakly; test the opposite (left) hand for a C4 mu." }
      - { id: d, text: "Hyperventilate", why_not: "Hyperventilation tests for slowing and epileptiform activity, not mu reactivity." }
    explanation: "Mu is blocked by movement, touch or the intention to move of the contralateral limb, most consistently the hand [2, 3]. For a right central (C4) mu, ask for left-hand movement."
  - stem: "Which feature best separates a mu rhythm from central spikes?"
    choices:
      - { id: a, text: "Sharp, surface-negative peaks", why_not: "Mu has sharp negative peaks too; this is exactly why it is mistaken for spikes." }
      - { id: b, text: "A monotonous train at the background alpha frequency that blocks with movement", correct: true }
      - { id: c, text: "A phase reversal at C3 or C4", why_not: "Both mu and a central spike can reverse at C3/C4." }
      - { id: d, text: "Presence during wakefulness", why_not: "Central spikes can occur awake as well." }
    explanation: "Mu comes as a train of similar arches at about 7–11 Hz and is blocked by movement of the opposite hand. A spike stands out from the background, is usually followed by a slow wave and does not react in this way [1, 2]."
  - stem: "On this page the eyes are open. Where is the rhythmic alpha-frequency activity?"
    tracing:
      scenario: mu-rhythm
      seed: 3108
      start: 86
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, F4-C4, C4-P4, P4-O2]
    choices:
      - { id: a, text: "Over the occipital regions (P3-O1, P4-O2)", why_not: "With the eyes open the occipital channels are attenuated." }
      - { id: b, text: "Over the central regions (F3-C3, C3-P3, F4-C4, C4-P4)", correct: true }
      - { id: c, text: "Nowhere: the page is all beta", why_not: "Count the waves in C3-P3: about ten per second, in the alpha band." }
    explanation: "With the eyes open the PDR is gone, and the arch-shaped rhythm in the central channels is the mu [2]. It is often easier to see in this state, which is a good reason to look at eyes-open pages carefully."
  - stem: "A mu rhythm is much larger over the right central region than the left, and the right-sided beta is also larger. The patient had a right craniotomy. What is the best explanation?"
    choices:
      - { id: a, text: "A breach rhythm over the skull defect", correct: true }
      - { id: b, text: "A right hemisphere seizure", why_not: "Nothing suggests evolution; enhancement of normal rhythms over a skull defect is expected." }
      - { id: c, text: "Normal asymmetry of mu", why_not: "Some asymmetry is normal, but a large one with enhanced beta over a craniotomy is a breach effect." }
      - { id: d, text: "Left hemisphere dysfunction", why_not: "Possible in principle, but the craniotomy and enhanced fast activity on the right point to a breach effect." }
    explanation: "A skull defect lets more of the fast and alpha-frequency activity reach the scalp, so mu and beta over it look larger and sharper (a breach rhythm). It should not be mistaken for a focal abnormality [4]."
  - stem: "The eyes are closed and the patient is at rest. What is the boxed rhythm?"
    tracing:
      scenario: awake-reactivity
      seed: 2101
      start: 4
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 4, end: 8, label: "?", channels: [P3-O1, P4-O2] }
    choices:
      - { id: a, text: "The mu rhythm", why_not: "Mu is central and is not brought out by eye closure; this rhythm is largest in the P-O channels, with little in F3-C3 and F4-C4." }
      - { id: b, text: "The PDR", correct: true }
      - { id: c, text: "Beta activity", why_not: "There are about ten waves per second: alpha, not beta." }
    explanation: "An alpha rhythm that is largest occipitally with the eyes closed is the PDR [1]. Some of it reaches C3-P3 and C4-P4 because P3 and P4 are near its field; that is why the P-O channels, and a test of eye opening, decide between the PDR and mu [2, 4]."

references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Kozelka JW, Pedley TA. Beta and mu rhythms. J Clin Neurophysiol. 1990;7(2):191-207. doi:10.1097/00004691-199004000-00004. PMID: 2187020."
  - "Kuhlman WN. Functional topography of the human mu rhythm. Electroencephalogr Clin Neurophysiol. 1978;44(1):83-93. doi:10.1016/0013-4694(78)90107-4. PMID: 74329."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

The mu rhythm (also called the *rolandic*, *arceau* or *comb* rhythm in older texts) is a
rhythm at 7–11 Hz over the central regions, of arch-like shape, that is blocked or attenuated
by movement, the thought of movement or touch of the opposite limb, most consistently the
hand [1, 2]. It arises from the sensorimotor cortex around the central sulcus [3].

It is a normal rhythm. It matters because its sharp arches are easily over-read as spikes, and a
mu that is larger or present on one side only can be mistaken for a focal abnormality.

## Key features

- **Frequency:** 7–11 Hz, often close to the PDR frequency. A beta component at about twice the
  frequency is common [2].
- **Morphology:** arciform or comb-like: sharp surface-negative peaks and rounded positive
  troughs, like the Greek letter µ [1, 4].
- **Field:** small, over C3 and C4 (sometimes Cz). In the double banana it reverses phase at C3 or
  C4 in the parasagittal chains (F3-C3 against C3-P3) [4].
- **Occurrence:** trains lasting seconds to most of a page. It may be on one side at a time,
  asymmetric, and asynchronous between the hemispheres [2].
- **Reactivity:** blocked by movement of the opposite hand (less by the same-side hand), and by
  touch or the intention to move [2, 3]. **Not** blocked by eye opening; often easier to see with
  the eyes open, when the PDR is out of the way [1].
- **State:** wakefulness; fades in drowsiness [4].
- **Prevalence:** reported in a minority of routine EEGs, and more often when looked for with
  local montages; it is probably present in most people at a sub-scalp level [2, 4].

## How it arises

Mu is an *idling* rhythm of the sensorimotor cortex. When the hand region is resting, large
populations of neurons oscillate together; planning or making a movement desynchronises them, and
the rhythm disappears (event-related desynchronisation) [2]. Kuhlman mapped this topography: the
mu blocked most with contralateral hand movement and median-nerve stimulation, over the hand area
of the sensorimotor cortex [3].

## Clinical significance

A normal rhythm with no clinical significance of its own. Its importance is in not over-reading
it:

- Its sharp, negative arches can be mistaken for central spikes.
- A mu that is persistently present on one side only can be mistaken for a focal abnormality;
  over a few minutes it often appears on the other side too [2].
- A mu that is much larger on one side, with enhanced beta, may sit over a skull defect: a breach
  rhythm [4].

## Don't confuse with

- **Posterior dominant rhythm:** posterior, rounded, and blocked by eye opening rather than
  movement [1].
- **Wicket spikes:** also arciform, but temporal, in drowsiness, and in isolated bursts or single
  waves rather than central trains that react to movement [4].
- **Central spikes:** a spike stands out from the background, is usually followed by a slow wave
  and does not come in a monotonous train at the background frequency.
- **Breach rhythm:** higher-voltage, sharper mu and beta over a skull defect [4].

## Pearls & pitfalls

> Ask the patient to open and close the hand on the opposite side: mu blocks, spikes do not.

- Mu is often on only one side in a given stretch. Look over several minutes before calling it
  asymmetric [2].
- With the eyes open the PDR drops out and the mu stands out. Do not read this as new activity.
- A Laplacian or other local montage shows the small central field best [4].
