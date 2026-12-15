---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: posts
title: POSTS
summary: "Positive occipital sharp transients of sleep: triangular, surface-positive occipital waves of light NREM sleep, alone or in runs, that look like lambda waves but occur asleep."
significance: normal
stats:
  frequency: "Single transients or runs of about 4–5 per second"
  location: "Occipital (O1/O2), bilaterally synchronous, often asymmetric"
  state: [N1, N2]
  age: "Adolescents and adults; most common in young adults"
  prevalence: "Common in light sleep"
confused_with: [lambda-waves, vertex-wave]
objectives:
  - Recognise the triangular, surface-positive occipital transient of light sleep
  - Read its polarity correctly at the occipital end of the double banana
  - Know its relation to sleep stages
  - Separate POSTS from lambda waves, vertex waves and occipital spikes

examples:
  - title: POSTS with vertex waves
    caption: "Light sleep. Both kinds of normal sleep transient are marked (the engine's ground truth)."
    scenario: sleep-n2-n3
    seed: 5101
    start: 79
    channels: [C3-P3, P3-O1, P7-O1, Fz-Cz, Cz-Pz, C4-P4, P4-O2, P8-O2]
    mark_patterns: [posts, vertex-wave]
    marks: auto
    notice:
      - "**Polarity:** the POSTS are sharp, upgoing waves at the occipital end of the chains (P3-O1, P7-O1, P4-O2, P8-O2). In X-O1, up means O1 is positive: POSTS are surface-positive [1, 3]."
      - "**Shape:** a triangle, like a reversed check mark: a steep rise to a sharp apex and a slower fall [3]."
      - "**Contrast:** the vertex waves on the same page are central (Fz-Cz, Cz-Pz) and negative. Two different normal sleep transients side by side."
  - title: A run of POSTS
    caption: "N2 sleep. The marks are the engine's ground truth."
    scenario: sleep-n2-n3
    seed: 5102
    start: 108
    channels: [C3-P3, P3-O1, P7-O1, Fz-Cz, Cz-Pz, C4-P4, P4-O2, P8-O2]
    mark_patterns: [posts, sleep-spindle]
    marks: auto
    notice:
      - "POSTS often come in runs of several at about 4–5 per second [3]."
      - "Both sides are involved together, though not always equally: mild asymmetry is common and normal [3, 4]."

compare:
  - title: "POSTS or lambda waves?"
    against: lambda-waves
    intro: "POSTS and lambda waves share their shape, polarity and field: sharp, triangular, positive at O1 and O2, pointing up at the occipital end of the double banana [1, 3]. What separates them is the state of the patient. The same channels are shown at the same scale for each."
    this:
      label: POSTS
      caption: "N2 sleep. No eye movements in Fp1-F7 and Fp2-F8."
      scenario: sleep-n2-n3
      seed: 5101
      start: 80
      seconds: 5
      sensitivity: 10
      channels: [Fp1-F7, F7-T7, P3-O1, P7-O1, Fp2-F8, F8-T8, P4-O2, P8-O2]
      marks: auto
    that:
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
    differences:
      - { feature: "State", this: "Late N1 and N2 sleep [2]", that: "Awake, eyes open, looking at a patterned scene [3]" }
      - { feature: "Eye channels", this: "Quiet: no saccades [3]", that: "A saccade in Fp1-F7 and Fp2-F8 just before each wave [3]" }
      - { feature: "Background", this: "Sleep: vertex waves, spindles, no PDR [3]", that: "Waking: low-voltage eyes-open activity, blinks [4]" }
      - { feature: "Rhythm", this: "Single, or runs at about 4–5 per second [3]", that: "One per saccade, irregular, at the pace of scanning [3]" }
    takeaway: "The same wave is POSTS in sleep and lambda when awake and scanning: always read the state before naming it [3]."

identify:
  - title: "Your turn: find the POSTS"
    prompt: "This N2 page has several kinds of sleep transient. Click the POSTS."
    scenario: sleep-n2-n3
    seed: 5101
    start: 92
    channels: [C3-P3, P3-O1, P7-O1, Fz-Cz, Cz-Pz, C4-P4, P4-O2, P8-O2]
    hint: "POSTS live at the occipital end of the chains and are positive there. Central sharp waves at Cz are vertex waves, and the big slow central wave is a K-complex."
    explanation: >-
      The run of sharp, upgoing (occipital-positive) transients in P3-O1, P7-O1, P4-O2 and P8-O2 are
      POSTS [1, 3]. On the same page there are vertex waves and a K-complex at the vertex: knowing the
      field of each normal sleep transient is how you tell them apart.

quiz:
  - stem: "A 24-year-old's EEG shows bilateral, triangular, surface-positive occipital transients in N2 sleep, in runs of 4 per second. What are they?"
    choices:
      - { id: a, text: "POSTS", correct: true }
      - { id: b, text: "Occipital spikes", why_not: "Occipital spikes are usually surface-negative and not tied to light sleep in this way." }
      - { id: c, text: "Lambda waves", why_not: "Lambda waves look the same but need open eyes scanning a scene; this patient is asleep." }
      - { id: d, text: "Vertex waves", why_not: "Vertex waves are negative and central (Cz)." }
    explanation: "POSTS are positive, triangular occipital transients of light NREM sleep, often in runs [1, 3]."
  - stem: "In which sleep stage are POSTS most typical?"
    choices:
      - { id: a, text: "Light NREM sleep (N1–N2)", correct: true }
      - { id: b, text: "REM sleep", why_not: "POSTS are a feature of NREM sleep and are rare in REM." }
      - { id: c, text: "Wakefulness with eyes open", why_not: "That is the state of lambda waves." }
    explanation: "Vignaendra and colleagues related POSTS to the sleep cycle: they are characteristic of light NREM sleep and decline in deeper and REM sleep [2]."
  - stem: "POSTS are consistently present on the right but never on the left over a whole night. How should this be interpreted?"
    choices:
      - { id: a, text: "A persistent asymmetry that deserves a look at the left occipital region", correct: true }
      - { id: b, text: "Normal: POSTS are often asymmetric", why_not: "Mild, variable asymmetry is normal; a consistent, complete absence on one side is not." }
      - { id: c, text: "Right occipital epileptiform activity", why_not: "The POSTS themselves are normal; the issue is their absence on the left." }
    explanation: "Mild asymmetry of POSTS is common, but a persistent, marked asymmetry of any normal sleep transient suggests dysfunction on the side where it is missing [3, 4]."
  - stem: "The patient is awake with the eyes open, looking at a picture. What are the boxed occipital waves?"
    tracing:
      scenario: visual-scanning
      seed: 4101
      start: 20
      seconds: 4
      sensitivity: 10
      channels: [Fp1-F7, P3-O1, P7-O1, Fp2-F8, P4-O2, P8-O2]
      marks:
        - { start: 20.5, end: 23.5, label: "?", channels: [P3-O1, P7-O1, P4-O2, P8-O2] }
    choices:
      - { id: a, text: "POSTS", why_not: "POSTS occur in drowsiness and sleep; this patient is awake, with the eyes open." }
      - { id: b, text: "Lambda waves", correct: true }
      - { id: c, text: "The PDR", why_not: "The PDR is a continuous rhythm with the eyes closed; these are separate sharp waves with the eyes open." }
    explanation: "Sharp, positive occipital waves while the patient scans a scene are lambda waves, each following a saccade [1, 3]. POSTS have the same shape but occur in sleep [2]."

references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Vignaendra V, Matthews RL, Chatrian GE. Positive occipital sharp transients of sleep: relationships to nocturnal sleep cycle in man. Electroencephalogr Clin Neurophysiol. 1974;37(3):239-246. doi:10.1016/0013-4694(74)90027-3. PMID: 4137110."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Tatum WO, ed. Handbook of EEG Interpretation. 3rd ed. Springer Publishing; 2021."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Positive occipital sharp transients of sleep (POSTS) are sharp transients maximal over the
occipital regions, positive relative to other areas, occurring spontaneously during sleep, alone
or in runs [1]. They are a normal feature of light NREM sleep [2].

## Key features

- **Shape:** monophasic or biphasic, with a dominant positive, triangular phase: a steep rise and
  a slower fall, often described as a reversed check mark [3].
- **Amplitude:** usually under 50 µV, occasionally larger [3].
- **Field:** occipital (O1/O2), bilaterally synchronous; mild asymmetry is common [3, 4].
- **Occurrence:** single or in runs at about 4–5 per second [3].
- **State:** late N1 and N2; less in N3; rare in REM [2].
- **Age:** most common in adolescents and young adults [4].

## Polarity in the double banana

POSTS are positive at O1 and O2, which are input 2 of the last channel in each chain (P3-O1,
P7-O1, P4-O2, P8-O2). A channel deflects up when input 2 is positive relative to input 1, so POSTS
point **up** at the occipital end of the double banana. In a referential montage (O1-A1) they
point down, as a positive wave at input 1 should.

## Clinical significance

Normal. Their importance is in not over-reading them:

- runs of POSTS can look like rhythmic occipital sharp activity;
- their sharp, triangular shape can look like occipital spikes [3, 4].

A persistent, marked asymmetry of POSTS, as of any normal sleep transient, suggests dysfunction on
the side where they are smaller or absent [4].

## Don't confuse with

- **Lambda waves:** identical shape, polarity and field, but awake, eyes open and scanning [3].
- **Vertex waves:** negative and central [1].
- **Occipital spikes:** usually negative, stand out from the background and are not limited to
  light sleep.

## Pearls & pitfalls

> Positive, occipital and asleep: POSTS. Positive, occipital and scanning a picture: lambda.

- Check the state before anything else: the shape alone cannot separate POSTS from lambda waves.
- Polarity helps rule out spikes: most occipital spikes are surface-negative.
