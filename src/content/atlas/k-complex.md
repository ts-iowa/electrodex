---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: k-complex
title: K-complex
summary: A large, biphasic wave of N2 sleep, a sharp negative wave followed by a slower positive one lasting at least 0.5 s, usually frontocentral and often followed by a spindle.
significance: normal
stats:
  frequency: "Single events, spontaneous or evoked by stimuli"
  location: "Frontal and central (Fz, Cz, F3/F4), bilaterally symmetric"
  state: [N2]
  age: "All ages; smaller and less frequent in the elderly"
  prevalence: "In every normal N2"
confused_with: [vertex-wave, sleep-spindle]
objectives:
  - Recognise the K-complex by its two phases, duration and field
  - Know the AASM definition and its role in scoring N2
  - Know how to report K-complexes, and when they are abnormal
  - Separate K-complexes from vertex waves and from frontal epileptiform discharges

examples:
  - title: A K-complex at the start of N2
    caption: "Early N2. 10 µV/mm. The marks are the engine's ground truth."
    scenario: sleep-n2-n3
    seed: 5102
    start: 47
    sensitivity: 10
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    mark_patterns: [k-complex, vertex-wave]
    marks: auto
    notice:
      - "**Two phases:** a sharp negative wave immediately followed by a slower, broader positive wave, more than half a second in all [3, 4]."
      - "**Size:** it stands clearly out of the background, larger than the vertex wave just before it [4]."
      - "**Field:** broad and frontocentral, symmetric [1, 4]. In the double banana a broad field shows best where the voltage changes most between neighbouring electrodes, so here the K-complex is clearest in Cz-Pz, C3-P3 and C4-P4, at the back edge of the field; the frontal channels, whose electrodes all sit inside the field, show it less."
  - title: K-complex followed by a spindle
    caption: "Later in N2. 10 µV/mm."
    scenario: sleep-n2-n3
    seed: 5102
    start: 99
    sensitivity: 10
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    mark_patterns: [k-complex, sleep-spindle]
    marks: auto
    notice:
      - "A spindle follows the K-complex on its positive phase: the two belong together, and either one marks N2 [1, 4]."
      - "A K-complex with a spindle is sometimes called a *K-spindle complex*."

compare:
  - title: "K-complex or vertex wave?"
    against: vertex-wave
    intro: "Both are negative at the vertex in light sleep, and a K-complex often begins with a vertex-like sharp wave [2]. The same channels are shown at the same scale (10 µV/mm) for each."
    this:
      label: A K-complex
      caption: "N2 sleep."
      scenario: sleep-n2-n3
      seed: 5102
      start: 50.9
      seconds: 4
      sensitivity: 10
      channels: [Fp1-F3, F3-C3, C3-P3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4]
      marks:
        - { start: 51.13, end: 52.53, label: "K-complex", channels: [F3-C3, C3-P3, Fz-Cz, Cz-Pz, F4-C4, C4-P4] }
    that:
      label: A vertex wave
      caption: "N2 sleep, another patient."
      scenario: sleep-n2-n3
      seed: 5101
      start: 54.5
      seconds: 4
      sensitivity: 10
      channels: [Fp1-F3, F3-C3, C3-P3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4]
      marks: auto
    differences:
      - { feature: "Duration", this: "0.5 s or more in all [4]", that: "Under 0.5 s [4]" }
      - { feature: "Shape", this: "A sharp negative wave followed at once by a slower positive one [2, 4]", that: "A single sharp negative transient [5]" }
      - { feature: "Field", this: "Broad, usually largest frontally [4]", that: "Focused on the vertex and central regions [5]" }
      - { feature: "What follows", this: "Often a spindle; sometimes an arousal [2, 3]", that: "Usually nothing in particular [5]" }
      - { feature: "Stage", this: "Defines N2 [1, 4]", that: "From N1 on; does not by itself define N2 [1]" }
    takeaway: "Half a second is the line: shorter and sharp is a vertex wave; longer and biphasic is a K-complex [4]."

identify:
  - title: "Your turn: find the K-complex"
    prompt: "Click the K-complex on this N2 page."
    scenario: sleep-n2-n3
    seed: 5101
    start: 92
    sensitivity: 10
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    hint: "Vertex waves are on this page too. The K-complex is longer (at least half a second) and has a slow positive phase after the sharp negative one."
    explanation: >-
      The K-complex is the large biphasic wave in the frontal and central channels: a sharp negative
      wave and a slower positive one, lasting more than 0.5 s [4]. The briefer, sharper transients
      either side of it are vertex waves [3].

quiz:
  - stem: "Which features define a K-complex in the AASM manual?"
    choices:
      - { id: a, text: "A well-delineated negative sharp wave immediately followed by a positive component, standing out from the background, lasting ≥ 0.5 s, usually maximal frontally", correct: true }
      - { id: b, text: "A sharp negative wave under 0.2 s, maximal at Cz", why_not: "That is closer to a vertex wave." }
      - { id: c, text: "A train of 11–16 Hz waves", why_not: "That is a spindle." }
      - { id: d, text: "Rhythmic 2 Hz delta over the frontal regions", why_not: "Rhythmic delta is not a K-complex." }
    explanation: "This is the AASM definition [4]. Duration (≥ 0.5 s) and the slow positive component separate it from the vertex wave."
  - stem: "A sudden noise during N2 is followed within a second by a large frontocentral biphasic wave. What is it?"
    choices:
      - { id: a, text: "An evoked K-complex", correct: true }
      - { id: b, text: "A frontal sharp-and-slow-wave discharge", why_not: "A biphasic, symmetric frontocentral wave after a stimulus in N2 is an evoked K-complex; epileptiform discharges do not have this relation to stimuli." }
      - { id: c, text: "An arousal", why_not: "An arousal is an abrupt shift to faster frequencies (alpha, theta, beta), though a K-complex can come with one." }
    explanation: "K-complexes occur spontaneously and in response to sensory stimuli, especially sounds. They are thought to protect sleep by damping the response to the stimulus, though some come with a brief arousal [2, 3]."
  - stem: "On this page, which transient is the K-complex?"
    tracing:
      scenario: sleep-n2-n3
      seed: 5102
      start: 50
      seconds: 4
      sensitivity: 10
      channels: [Fp1-F3, F3-C3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4]
    choices:
      - { id: a, text: "The brief sharp wave near the start of the page", why_not: "That brief sharp wave, maximal at Cz, is a vertex wave." }
      - { id: b, text: "The large, longer biphasic wave about 1 s into the page", correct: true }
      - { id: c, text: "There is no K-complex", why_not: "Look for a wave of more than 0.5 s with a slow positive phase." }
    explanation: "The vertex wave comes first; the K-complex follows: larger, longer (more than 0.5 s), with a sharp negative and a slow positive phase, frontocentral [3, 4]."
  - stem: "What is the boxed wave?"
    tracing:
      scenario: sleep-n2-n3
      seed: 5101
      start: 54.5
      seconds: 4
      sensitivity: 10
      channels: [Fp1-F3, F3-C3, C3-P3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4]
      marks:
        - { start: 55.68, end: 56.02, label: "?", channels: [F3-C3, C3-P3, Fz-Cz, Cz-Pz, F4-C4, C4-P4] }
    choices:
      - { id: a, text: "A K-complex", why_not: "It lasts about a third of a second and has no slow positive phase after it; a K-complex lasts 0.5 s or more." }
      - { id: b, text: "A vertex wave", correct: true }
      - { id: c, text: "A sleep spindle", why_not: "A spindle is a burst of 11–16 Hz waves lasting at least half a second; this is a single sharp wave." }
    explanation: "A sharp negative transient at the vertex, under 0.5 s, is a vertex wave [4, 5]. A K-complex is biphasic and lasts 0.5 s or more [4]."

references:
  - "Silber MH, Ancoli-Israel S, Bonnet MH, et al. The visual scoring of sleep in adults. J Clin Sleep Med. 2007;3(2):121-131. PMID: 17557422."
  - "Colrain IM. The K-complex: a 7-decade history. Sleep. 2005;28(2):255-273. doi:10.1093/sleep/28.2.255. PMID: 16171251."
  - "Halász P. K-complex, a reactive EEG graphoelement of NREM sleep: an old chap in a new garment. Sleep Med Rev. 2005;9(5):391-412. doi:10.1016/j.smrv.2005.04.003. PMID: 16122950."
  - "Berry RB, Quan SF, Abreu AR, et al. The AASM Manual for the Scoring of Sleep and Associated Events: Rules, Terminology and Technical Specifications. Version 2.6. American Academy of Sleep Medicine; 2020."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Hirsch LJ, Fong MWK, Leitinger M, et al. American Clinical Neurophysiology Society's Standardized Critical Care EEG Terminology: 2021 version. J Clin Neurophysiol. 2021;38(1):1-29. doi:10.1097/WNP.0000000000000806. PMID: 33475321."
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

The K-complex is a well-delineated negative sharp wave followed at once by a positive component,
standing out from the background, lasting 0.5 s or more in all, usually maximal over the frontal
regions [4]; the IFCN glossary adds that it is often accompanied by a sleep spindle and is usually
maximal fronto-centrally [7]. With the spindle it defines N2 [1, 4]. It occurs spontaneously or in
response to a sudden stimulus, usually a sound [2, 3].

## Key features

- **Shape:** biphasic: a sharp surface-negative wave, then a slower, broader positive wave; often
  followed by a spindle [4, 7].
- **Duration:** at least 0.5 s [4, 7].
- **Amplitude:** large, standing clearly out of the N2 background [5].
- **Field:** frontal and central (Fz, Cz, F3/F4), bilaterally symmetric and synchronous [1, 2].
- **Occurrence:** spontaneous, or evoked within about a second by a sound or other stimulus [2, 3].
- **State:** N2. The first K-complex not linked to an arousal can mark the start of N2 [4].

## Clinical significance

Normal K-complexes mark N2. Report them (with spindles) as present and normal, present but abnormal
(asymmetric, wrong location, poorly formed), or absent [6]. Clinically:

- **Over-reading:** the sharp negative component, especially frontally, can be mistaken for an
  epileptiform discharge.
- **Asymmetry:** a persistent asymmetry suggests dysfunction on the side where they are smaller [5].
- **Arousal:** a K-complex followed by alpha is a sign of a brief arousal [4].
- **Epilepsy:** in the idiopathic generalized epilepsies, K-complexes and other arousal transients
  can trigger generalized spike-and-wave [3].

## Don't confuse with

- **Vertex wave:** shorter (under 0.5 s), sharper and centred at Cz [4, 7], and mostly monophasic [5].
- **Frontal sharp waves or spikes:** not tied to stimuli or to N2 architecture, often lateralised,
  and usually briefer.
- **Slow-wave sleep delta:** the continuous polymorphic delta of N3, not single biphasic events.

## Pearls & pitfalls

> Biphasic, longer than half a second, fronto-central and symmetric: a K-complex.

- Use a sensitivity of 10 µV/mm or more: at 7 µV/mm, K-complexes run into the neighbouring channels.
