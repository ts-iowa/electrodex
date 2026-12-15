---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: vertex-wave
title: Vertex wave
summary: A sharp, surface-negative transient maximal at the vertex (Cz), of late drowsiness and light sleep; symmetric and normal, however sharp it looks.
significance: normal
stats:
  frequency: "Single transients or short runs; each under 0.5 s"
  location: "Vertex (Cz), spreading to C3/C4 and Fz/Pz; symmetric"
  state: [N1, N2]
  age: "All ages; sharpest and largest in children and young adults"
  prevalence: "Seen in almost every recording that reaches light sleep"
confused_with: [k-complex, posts, benign-sporadic-sleep-spikes]
objectives:
  - Recognise the sharp, negative transient at the vertex and its field
  - Find the vertex in the double banana and in a transverse montage
  - Separate vertex waves from K-complexes by duration and shape
  - Avoid calling sharp vertex waves central spikes

examples:
  - title: Vertex waves in N2
    caption: "Light sleep. The marks are the engine's ground truth."
    scenario: sleep-n2-n3
    seed: 5102
    start: 64
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks: auto
    notice:
      - "**Shape:** a sharp, mostly negative wave, shorter than half a second, standing clearly out of the low-voltage background [1, 4]."
      - "**Phase reversal at Cz:** Fz-Cz goes down while Cz-Pz goes up. Two channels that share Cz swinging in opposite directions mean Cz is the most negative point: the vertex [4]."
      - "**Symmetry:** the left (F3-C3, C3-P3) and right (F4-C4, C4-P4) parasagittal chains show it equally [1]."
  - title: The same vertex waves in a transverse montage
    caption: "The transverse chains run across the head, so the vertex is in the middle of the central chain."
    scenario: sleep-n2-n3
    seed: 5102
    montage: transverse-bipolar
    start: 64
    channels: [F3-Fz, Fz-F4, T7-C3, C3-Cz, Cz-C4, C4-T8, P3-Pz, Pz-P4]
    marks: auto
    notice:
      - "C3-Cz and Cz-C4 swing in opposite directions: a phase reversal at Cz, in the middle of the head. The field is symmetric about the midline [4]."
      - "A transverse montage is the quickest way to confirm that a central sharp transient is at the midline rather than at C3 or C4."

compare:
  - title: "Vertex wave or K-complex?"
    against: k-complex
    intro: "Both are negative waves at the vertex in light sleep, and a K-complex often starts with a vertex-like sharp wave [5]. Duration, shape and what follows decide. The same channels are shown at the same scale (10 µV/mm) for each."
    this:
      label: A vertex wave
      caption: "N2 sleep."
      scenario: sleep-n2-n3
      seed: 5101
      start: 54.5
      seconds: 4
      sensitivity: 10
      channels: [Fp1-F3, F3-C3, C3-P3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4]
      marks: auto
    that:
      label: A K-complex
      caption: "N2 sleep, another patient."
      scenario: sleep-n2-n3
      seed: 5102
      start: 50.9
      seconds: 4
      sensitivity: 10
      channels: [Fp1-F3, F3-C3, C3-P3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4]
      marks:
        - { start: 51.13, end: 52.53, label: "K-complex", channels: [F3-C3, C3-P3, Fz-Cz, Cz-Pz, F4-C4, C4-P4] }
    differences:
      - { feature: "Duration", this: "Under 0.5 s [3]", that: "0.5 s or more in all [3]" }
      - { feature: "Shape", this: "A sharp negative transient [1, 3]", that: "A sharp negative wave followed at once by a slower positive one [3, 5]" }
      - { feature: "Field", this: "Focused on the vertex (Cz) and central regions [1, 4]", that: "Broad, usually largest frontally [3]" }
      - { feature: "Size", this: "Often 50–150 µV; larger and sharper in children and young adults [4]", that: "Often larger, and always standing out clearly from the background; size alone does not separate them [3, 5]" }
      - { feature: "What follows", this: "Usually nothing in particular [4]", that: "Often a spindle riding on or after it [5]" }
      - { feature: "Stage", this: "Begins in N1 and continues into N2 [2]", that: "Defines N2 [2, 3]" }
    takeaway: "Measure it: a sharp vertex negativity under half a second is a vertex wave; a biphasic wave of half a second or more, often followed by a spindle, is a K-complex [3]."

identify:
  - title: "Your turn: find every vertex wave"
    prompt: "Click each vertex wave on this N2 page. Not every sharp transient is one."
    scenario: sleep-n2-n3
    seed: 5101
    start: 78
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    find: all
    hint: "Vertex waves are central: look at Fz-Cz and Cz-Pz for a phase reversal. Sharp waves at the occipital ends of the chains are something else (POSTS)."
    explanation: >-
      The vertex waves reverse phase at Cz (Fz-Cz down, Cz-Pz up) and appear symmetrically in the
      central channels of both chains [1, 4]. The sharp, upgoing transients at the very end of P3-O1 and
      P4-O2 are POSTS, positive at O1 and O2: another normal sleep transient [4].

quiz:
  - stem: "A 19-year-old's sleep record shows sharp, 200 ms, 150 µV negative transients maximal at Cz, symmetric over C3 and C4, in N2. What are they?"
    choices:
      - { id: a, text: "Vertex waves", correct: true }
      - { id: b, text: "Central spikes", why_not: "Midline, symmetric, sleep-related sharp transients are vertex waves; in young people they can be very sharp and high-voltage." }
      - { id: c, text: "K-complexes", why_not: "K-complexes last 0.5 s or more and are biphasic, with a slower positive component." }
      - { id: d, text: "POSTS", why_not: "POSTS are positive and occipital." }
    explanation: "Vertex waves are sharp, negative, maximal at Cz and symmetric. In children and young adults they can be strikingly sharp and large, which is why they are over-read [1, 4]."
  - stem: "What separates a K-complex from a vertex wave?"
    choices:
      - { id: a, text: "A K-complex lasts at least 0.5 s and has a sharp negative wave followed by a slower positive one", correct: true }
      - { id: b, text: "Only K-complexes reverse at Cz", why_not: "Vertex waves are maximal at Cz too." }
      - { id: c, text: "Vertex waves occur only in N3", why_not: "Vertex waves belong to late N1 and N2." }
    explanation: "The AASM defines the K-complex as a well-delineated negative sharp wave immediately followed by a positive component, lasting 0.5 s or more and usually maximal frontally. Vertex waves are shorter, sharper and centred at Cz [3]."
  - stem: "In the double banana, Fz-Cz deflects down and Cz-Pz deflects up at the same moment. Where is the most negative point?"
    choices:
      - { id: a, text: "Cz", correct: true }
      - { id: b, text: "Fz", why_not: "If Fz were most negative, Fz-Cz would deflect up." }
      - { id: c, text: "Pz", why_not: "If Pz were most negative, Cz-Pz would deflect down." }
    explanation: "In Fz-Cz a down deflection means input 2 (Cz) is negative relative to Fz; in Cz-Pz an up deflection means input 1 (Cz) is negative relative to Pz. The shared electrode, Cz, is the negative maximum: a phase reversal [4]."
  - stem: "What is the boxed wave?"
    tracing:
      scenario: sleep-n2-n3
      seed: 5102
      start: 50.9
      seconds: 4
      sensitivity: 10
      channels: [Fp1-F3, F3-C3, C3-P3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4]
      marks:
        - { start: 51.13, end: 52.53, label: "?" }
    choices:
      - { id: a, text: "A vertex wave", why_not: "It lasts well over half a second and has a slow positive phase after the negative one; a vertex wave is a brief sharp transient under 0.5 s." }
      - { id: b, text: "A K-complex", correct: true }
      - { id: c, text: "POSTS", why_not: "POSTS are occipital and positive; this wave is frontocentral." }
      - { id: d, text: "A run of slow-wave sleep", why_not: "This is a single wave standing out from an N2 background, not continuous slow waves filling the page." }
    explanation: "A large biphasic wave, a sharp negative followed by a slower positive component, lasting 0.5 s or more, is a K-complex [3, 5]. Vertex waves are briefer, sharper and more focal [1, 3]."

references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Silber MH, Ancoli-Israel S, Bonnet MH, et al. The visual scoring of sleep in adults. J Clin Sleep Med. 2007;3(2):121-131. PMID: 17557422."
  - "Berry RB, Quan SF, Abreu AR, et al. The AASM Manual for the Scoring of Sleep and Associated Events: Rules, Terminology and Technical Specifications. Version 2.6. American Academy of Sleep Medicine; 2020."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Colrain IM. The K-complex: a 7-decade history. Sleep. 2005;28(2):255-273. doi:10.1093/sleep/28.2.255. PMID: 16171251."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

A vertex wave (vertex sharp transient, V wave) is a sharp potential, maximal at the vertex,
negative relative to other areas, occurring spontaneously during sleep or in response to a
sensory stimulus [1]. It appears in late drowsiness (N1) and continues through N2, and its
arrival is one of the signs that the patient is falling asleep [2, 3].

## Key features

- **Shape:** sharp, mostly monophasic negative; sometimes with small positive phases before and
  after. Under 0.5 s [3, 4].
- **Amplitude:** often 50–150 µV, higher and sharper in children and young adults [4].
- **Field:** maximal at Cz, spreading to C3/C4 and Fz/Pz; bilaterally symmetric [1, 4].
- **Occurrence:** single, or in brief runs, especially as N1 deepens; may follow a sound [4].
- **State:** late N1 and N2; fewer in N3 [2].

## How it relates to the K-complex

Vertex waves and K-complexes are closely related: both are evoked by stimuli in sleep, both are
maximal near the vertex, and both are thought to reflect a widespread cortical response. The
K-complex is larger, longer, more frontal and biphasic, and belongs to N2; the vertex wave is
briefer, sharper and appears earlier in sleep [3, 5].

## Clinical significance

Vertex waves are normal. Their clinical importance is in not mistaking them for epileptiform
discharges, which happens most often:

- in young people, whose vertex waves are very sharp and high-voltage;
- in runs, which can look like repetitive spikes;
- when a montage puts the vertex at the end of a chain, so the phase reversal is not seen.

A **persistent asymmetry** of vertex waves (absent or much smaller on one side) is not normal and
suggests a lesion on the side where they are smaller [4].

## Don't confuse with

- **Central (C3/C4) spikes:** lateralised rather than midline and symmetric, and often followed by
  a slow wave.
- **K-complex:** at least 0.5 s, biphasic, usually frontal maximum [3].
- **POSTS:** positive, occipital [4].
- **Benign sporadic sleep spikes (small sharp spikes):** tiny, very brief, temporal and in light
  sleep.

## Pearls & pitfalls

> Midline, symmetric and sleep-related: three reasons a sharp central wave is a vertex wave, not a
> spike.

- Use a transverse montage to see the phase reversal at Cz in the middle of the central chain.
- Runs of vertex waves in N1 are normal, especially in young people [4].
