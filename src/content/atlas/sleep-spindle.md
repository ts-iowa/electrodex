---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: sleep-spindle
title: Sleep spindle
summary: A brief, waxing and waning train of 11–16 Hz waves, maximal centrally, that defines N2 sleep together with the K-complex.
significance: normal
stats:
  frequency: "11–16 Hz, most often 12–14 Hz"
  location: "Central (C3/C4, Cz) and frontocentral; symmetric and synchronous"
  state: [N2, N3]
  age: "All ages; fewer and smaller in the elderly"
  prevalence: "In every normal N2"
confused_with: [k-complex, beta-activity, mu-rhythm]
objectives:
  - Recognise a spindle by its frequency, duration, envelope and field
  - Know the AASM definition and its role in scoring N2
  - Know where spindles come from, and the two kinds of spindle
  - Recognise when spindles are abnormal (asymmetric, absent, excessive)

examples:
  - title: Spindles in N2
    caption: "N2 sleep. The marks are the engine's ground truth, with each spindle's frequency."
    scenario: sleep-n2-n3
    seed: 5101
    start: 52
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    mark_patterns: [sleep-spindle, vertex-wave]
    marks: auto
    notice:
      - "**Frequency:** count the waves in a spindle: about 12–14 in one second [1, 4]."
      - "**Envelope:** each spindle grows and then fades over about a second, giving its spindle (fusiform) shape [2]."
      - "**Field:** largest in the central channels (F3-C3, C3-P3, Fz-Cz, F4-C4, C4-P4), symmetric and synchronous on both sides [1]."
      - "**Duration:** at least 0.5 s; most last 0.5–1.5 s [4]."
  - title: Spindles in a referential montage
    caption: "The first example referred to the ipsilateral ear."
    scenario: sleep-n2-n3
    seed: 5101
    montage: referential-ear
    start: 52
    channels: [Fp1-A1, F3-A1, C3-A1, P3-A1, O1-A1, Fp2-A2, F4-A2, C4-A2, P4-A2, O2-A2]
    mark_patterns: [sleep-spindle]
    marks: auto
    notice:
      - "C3-A1 and C4-A2 carry the largest spindles: the AASM places its central EEG derivation (C4-M1) for this reason [1, 4]."
      - "Spindles are still visible frontally; slower (about 12 Hz) spindles tend to be frontal and faster (about 14 Hz) ones centroparietal [2]."

compare:
  - title: "Sleep spindle or mu rhythm?"
    against: mu-rhythm
    intro: "Both are central, rhythmic and close in frequency, and both show in the central chains of the double banana [5]. The same channels are shown at the same scale for each."
    this:
      label: Sleep spindles
      caption: "N2 sleep."
      scenario: sleep-n2-n3
      seed: 5101
      start: 52.5
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, F4-C4, C4-P4, P4-O2]
      marks: auto
    that:
      label: The mu rhythm
      caption: "Awake, eyes open, hands at rest."
      scenario: mu-rhythm
      seed: 3108
      start: 86
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 86, end: 90, label: "Mu", channels: [F3-C3, C3-P3, F4-C4, C4-P4] }
    differences:
      - { feature: "State", this: "Sleep: defines N2 [1, 4]", that: "Awake, often clearest with the eyes open [5]" }
      - { feature: "Time course", this: "Bursts of at least 0.5 s, usually 0.5–1.5 s, that wax and wane [2, 4]", that: "Trains lasting seconds, at a steady size until blocked [5]" }
      - { feature: "Frequency", this: "11–16 Hz, most often 12–14 Hz [4]", that: "7–11 Hz [3, 5]" }
      - { feature: "Field", this: "Largest at the vertex (Fz-Cz, Cz-Pz), the same on both sides at once [1, 2]", that: "C3 and C4, often independent on the two sides [5]" }
      - { feature: "Shape", this: "Smooth, sinusoidal [5]", that: "Arch-shaped, with sharp negative peaks [3, 5]" }
    takeaway: "A sleeping patient, a burst you can time, a vertex maximum and 12–14 Hz mean a spindle; an awake patient, a steady arch-shaped train at C3 or C4 and a block with hand movement mean mu [4, 5]."

identify:
  - title: "Your turn: find every spindle"
    prompt: "Click each sleep spindle on this N2 page."
    scenario: sleep-n2-n3
    seed: 5102
    start: 102
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    find: all
    hint: "Look in the central channels (F3-C3, C3-P3, Fz-Cz) for short bursts of fast, regular waves that wax and wane. One rides just after a K-complex."
    explanation: >-
      Each spindle is a brief, fusiform burst of 12–14 Hz waves, maximal centrally and symmetric [1, 2].
      Note the spindle immediately after the K-complex at the start of the page: K-complexes are often
      followed by a spindle [4].

quiz:
  - stem: "Which is the AASM definition of a sleep spindle?"
    choices:
      - { id: a, text: "A train of distinct 11–16 Hz waves lasting at least 0.5 s, usually maximal centrally", correct: true }
      - { id: b, text: "A train of 8–12 Hz waves maximal occipitally", why_not: "That describes the PDR." }
      - { id: c, text: "A negative sharp wave followed by a positive wave, lasting at least 0.5 s", why_not: "That is the K-complex." }
      - { id: d, text: "Any 20–25 Hz activity in sleep", why_not: "That is beta." }
    explanation: "The AASM defines a spindle as a train of distinct waves at 11–16 Hz (most commonly 12–14 Hz), lasting ≥ 0.5 s, usually maximal in central derivations [4]."
  - stem: "Where are sleep spindles generated?"
    choices:
      - { id: a, text: "In thalamocortical circuits, paced by the thalamic reticular nucleus", correct: true }
      - { id: b, text: "In the occipital cortex alone", why_not: "Spindles are thalamocortical and central in field." }
      - { id: c, text: "In the brainstem reticular formation", why_not: "The brainstem modulates sleep but the spindle oscillation is thalamocortical." }
    explanation: "Spindles arise from thalamic and corticothalamic networks, with the reticular nucleus of the thalamus as pacemaker [2]."
  - stem: "Throughout a night, spindles are present over the left hemisphere but absent over the right. What does this suggest?"
    choices:
      - { id: a, text: "A right hemisphere (cortical or thalamic) lesion", correct: true }
      - { id: b, text: "A normal variant", why_not: "Spindles are normally symmetric; persistent one-sided absence is abnormal." }
      - { id: c, text: "A left hemisphere lesion", why_not: "The abnormal side is the one where the spindles are missing." }
    explanation: "Persistent asymmetry of spindles points to dysfunction on the side where they are reduced or absent, involving the hemisphere or the thalamus [3, 5]."
  - stem: "On this page, what is the frequency of the burst in the central channels?"
    tracing:
      scenario: sleep-n2-n3
      seed: 5101
      start: 59
      seconds: 3
      channels: [F3-C3, C3-P3, Fz-Cz, F4-C4, C4-P4]
    choices:
      - { id: a, text: "About 6 Hz", why_not: "Far too slow: count the waves in one second." }
      - { id: b, text: "About 12 Hz", correct: true }
      - { id: c, text: "About 25 Hz", why_not: "Too fast: these waves are spaced about 80 ms apart." }
    explanation: "About twelve waves fit into one second: a 12 Hz spindle (the engine's ground truth for this one is 12 Hz) [4]."
  - stem: "The patient is awake with the eyes open. What is the boxed central rhythm?"
    tracing:
      scenario: mu-rhythm
      seed: 3108
      start: 86
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 86, end: 90, label: "?", channels: [F3-C3, C3-P3, F4-C4, C4-P4] }
    choices:
      - { id: a, text: "Sleep spindles", why_not: "The patient is awake, and this is a steady train lasting seconds at about 10 Hz, not bursts of 0.5–1.5 s at 12–14 Hz." }
      - { id: b, text: "The mu rhythm", correct: true }
      - { id: c, text: "The PDR", why_not: "The eyes are open and the P-O channels are quiet; the PDR would be largest occipitally and blocked by eye opening." }
    explanation: "An arch-shaped central rhythm of about 10 Hz in an awake patient is the mu rhythm [5]. Spindles are faster (11–16 Hz) bursts of sleep, largest at the vertex [4]."

references:
  - "Silber MH, Ancoli-Israel S, Bonnet MH, et al. The visual scoring of sleep in adults. J Clin Sleep Med. 2007;3(2):121-131. PMID: 17557422."
  - "De Gennaro L, Ferrara M. Sleep spindles: an overview. Sleep Med Rev. 2003;7(5):423-440. doi:10.1053/smrv.2002.0252. PMID: 14573378."
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Berry RB, Quan SF, Abreu AR, et al. The AASM Manual for the Scoring of Sleep and Associated Events: Rules, Terminology and Technical Specifications. Version 2.6. American Academy of Sleep Medicine; 2020."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

A sleep spindle is a train of distinct waves at 11–16 Hz (most often 12–14 Hz) lasting at least
0.5 s, usually maximal over the central regions [4]. With the K-complex it defines stage N2, and it
persists, less often, into N3 [1, 4]. The name comes from its shape: the waves grow and then
shrink, like thread wound on a spindle [3].

## Key features

- **Frequency:** 11–16 Hz; most 12–14 Hz [4].
- **Duration:** ≥ 0.5 s; usually 0.5–1.5 s [4].
- **Envelope:** waxing and waning (fusiform) [2].
- **Field:** maximal centrally (C3/C4, Cz) and frontocentrally; bilaterally symmetric and
  synchronous in adults [1, 2].
- **Amplitude:** usually under 50 µV [5].
- **State:** N2, less in N3, absent in REM [2].
- **Two kinds:** slower (about 12 Hz) spindles with a frontal maximum and faster (about 14 Hz)
  spindles with a centroparietal maximum [2].

## How it arises

Spindles are generated by thalamocortical circuits. Neurons of the thalamic reticular nucleus
fire rhythmic bursts that inhibit thalamocortical relay cells, which rebound and drive the cortex
at spindle frequency [2]. Spindles are thought to protect sleep by gating sensory input to the
cortex, and they are linked to memory consolidation; their density falls with age [2].

## Clinical significance

Normal spindles mark N2 sleep and a functioning thalamocortical system. Abnormal:

- **Persistent asymmetry or absence on one side:** points to a lesion of the hemisphere or the
  thalamus on the side with fewer spindles [3, 5].
- **Absent spindles** in a record with apparent sleep: may reflect deep encephalopathy or
  thalamic dysfunction (in the ICU, spindles are a favourable sign) [5].
- **Excessive, fast spindles:** often a benzodiazepine or barbiturate effect [5].

## Don't confuse with

- **Beta activity:** continuous, faster, without the waxing and waning bursts or the central
  maximum [5].
- **Mu rhythm:** arch-shaped, 7–11 Hz, central, and in wakefulness.
- **Alpha intrusion in sleep:** slower (8–12 Hz), posterior, and with arousal.
- **Spindle coma:** spindle-like activity in a comatose patient; a different setting entirely [5].

## Pearls & pitfalls

> Spindle or beta? Spindles come in bursts that wax and wane; beta just keeps going.

- The first spindle (or K-complex) is the start of N2 [4].
- Spindles are often right after a K-complex: look for both together.
