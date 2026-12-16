---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: drowsiness
title: Drowsiness (N1)
summary: The transition from wakefulness to sleep, marked by attenuation and break-up of the PDR, slow roving eye movements and a low-voltage mixed-frequency background.
significance: normal
stats:
  frequency: "Low-voltage mixed theta and beta; the PDR slows by about 1 Hz and drops out"
  location: "Diffuse; slow eye movements at F7/F8 and Fp1/Fp2; vertex waves at Cz late in N1"
  state: [drowsy, N1]
  age: "All ages; patterns differ in children and the elderly"
  prevalence: "Seen in most routine EEGs"
confused_with: [posterior-dominant-rhythm, vertex-wave, rmtd, wicket-spikes]
objectives:
  - Recognise the earliest sign of sleep onset, the attenuation of the PDR
  - Identify slow roving lateral eye movements by their field and polarity
  - List the other features of drowsiness, including vertex waves late in N1
  - Know why drowsiness is the state in which benign variants are most often over-read

examples:
  - title: Sleep onset
    caption: "Eyes closed. The PDR is present at the start of the page and breaks up and fades as the patient becomes drowsy. LFF 0.3 Hz to show the slow eye movements."
    scenario: sleep-n2-n3
    seed: 5101
    start: 3
    lff: 0.3
    channels: [Fp1-F7, F7-T7, Fp2-F8, F8-T8, C3-P3, P3-O1, C4-P4, P4-O2]
    marks:
      - { start: 3, end: 9.5, label: "Awake: PDR", channels: [C3-P3, P3-O1, C4-P4, P4-O2] }
      - { start: 10.5, end: 13, label: "Drowsy: PDR fades", channels: [C3-P3, P3-O1, C4-P4, P4-O2] }
    notice:
      - "**PDR attenuation** is the most reliable electrophysiological marker of sleep onset; the AASM uses it to score N1 when an alpha rhythm is present [2]."
      - "The PDR does not simply switch off: it slows, fragments and becomes intermittent before it disappears [1]."
  - title: Slow roving eye movements
    caption: "The same patient a few seconds later. LFF 0.3 Hz."
    scenario: sleep-n2-n3
    seed: 5101
    start: 10
    lff: 0.3
    channels: [Fp1-F7, F7-T7, Fp2-F8, F8-T8, C3-P3, P3-O1, C4-P4, P4-O2]
    marks:
      - { start: 10, end: 17, label: "Slow lateral eye movements", channels: [Fp1-F7, F7-T7, Fp2-F8, F8-T8] }
    notice:
      - "**Shape:** smooth, slow waves lasting a second or more, quite unlike blinks or saccades [1]."
      - "**Polarity:** the cornea is positive. When the eyes roll to the left, F7 becomes positive and F8 negative, so the left and right temporal chains swing in **opposite directions** [1, 4]."
      - "**Field:** largest in Fp1-F7, F7-T7, Fp2-F8 and F8-T8, fading toward the back of the head."
  - title: Vertex waves late in N1
    caption: "Deeper drowsiness. The marks are the engine's ground truth."
    scenario: sleep-n2-n3
    seed: 5102
    start: 10
    lff: 0.3
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    mark_patterns: [vertex-wave]
    marks: auto
    notice:
      - "Vertex waves appear in late N1, before spindles and K-complexes, and continue into N2 [2]."
      - "The background is now low-voltage and mixed: theta, some delta and beta, without a PDR [1]."

compare:
  - title: "Drowsy, or did the eyes open?"
    against: posterior-dominant-rhythm
    intro: "In both, the PDR disappears. Drowsiness and eye opening are two common reasons, and the frontal and temporal channels tell them apart [1, 3]. The same channels are shown at the same scale and filters (LFF 0.3 Hz) for each."
    this:
      label: Drowsiness
      caption: "The eyes stay closed as the patient becomes drowsy."
      scenario: sleep-n2-n3
      seed: 5101
      start: 7
      seconds: 8
      lff: 0.3
      channels: [Fp1-F7, F7-T7, Fp2-F8, F8-T8, C3-P3, P3-O1, C4-P4, P4-O2]
      marks:
        - { start: 9.6, end: 15, label: "PDR fades", channels: [C3-P3, P3-O1, C4-P4, P4-O2] }
        - { start: 10, end: 15, label: "Slow eye movements", channels: [Fp1-F7, F7-T7, Fp2-F8, F8-T8] }
    that:
      label: Eye opening
      caption: "Awake; the eyes open at 15 s (see the note)."
      scenario: awake-reactivity
      seed: 2101
      start: 11
      seconds: 8
      lff: 0.3
      channels: [Fp1-F7, F7-T7, Fp2-F8, F8-T8, C3-P3, P3-O1, C4-P4, P4-O2]
      marks:
        - { start: 14.85, end: 15.5, label: "Blink", channels: [Fp1-F7, Fp2-F8] }
        - { start: 15.3, end: 19, label: "PDR attenuated", channels: [C3-P3, P3-O1, C4-P4, P4-O2] }
    differences:
      - { feature: "How the PDR goes", this: "Gradually: it slows, breaks up and fades over seconds [1]", that: "Abruptly, within a fraction of a second of eye opening [3]" }
      - { feature: "Eye channels", this: "Slow lateral eye movements: slow, opposite deflections in Fp1-F7 and Fp2-F8 (F7 and F8 move in opposite directions) [1, 5]", that: "Blinks: brief (under half a second), the same direction in Fp1-F7 and Fp2-F8 [3]" }
      - { feature: "What replaces it", this: "Low-voltage mixed activity with more theta [2, 5]", that: "Low-voltage faster activity: beta and the eyes-open background [3]" }
      - { feature: "What comes next", this: "Vertex waves, then N2 [2]", that: "The PDR returns at once when the eyes close [3]" }
    takeaway: "When the PDR goes, look at the eye channels: blinks mean the eyes opened; slow, rolling, opposite-phase movements at F7 and F8 mean drowsiness [1, 3]."

identify:
  - title: "Your turn: when does drowsiness begin?"
    prompt: "Click a channel at the point where this patient starts to become drowsy."
    scenario: sleep-n2-n3
    seed: 5101
    start: 2
    seconds: 12
    lff: 0.3
    channels: [Fp1-F7, F7-T7, Fp2-F8, F8-T8, C3-P3, P3-O1, C4-P4, P4-O2]
    target:
      spans:
        - { start: 9.6, end: 14, label: "PDR fades: drowsiness", channels: [C3-P3, P3-O1, C4-P4, P4-O2] }
        - { start: 9.8, end: 14, label: "Slow eye movements begin", channels: [Fp1-F7, F7-T7, Fp2-F8, F8-T8] }
    hint: "Two things change at once: the posterior alpha and the eye channels at the front."
    explanation: >-
      At about 10 s the PDR in the posterior channels breaks up and fades, and slow, opposite-polarity
      waves appear at F7 and F8: slow roving eye movements. Either sign marks the move into drowsiness
      [1, 2].

quiz:
  - stem: "According to the AASM visual scoring task force, what is the most valid electrophysiological marker of sleep onset in an adult with an alpha rhythm?"
    choices:
      - { id: a, text: "Attenuation of the alpha rhythm (PDR)", correct: true }
      - { id: b, text: "The first sleep spindle", why_not: "Spindles mark N2, which comes after sleep onset." }
      - { id: c, text: "The first K-complex", why_not: "K-complexes also belong to N2." }
      - { id: d, text: "A blink", why_not: "Blinks occur in wakefulness and stop as drowsiness begins." }
    explanation: "The task force found attenuation of the alpha rhythm to be the most valid marker of sleep onset, with slow eye movements, vertex waves and slowing of the background as alternatives in people without an alpha rhythm [2]."
  - stem: "In drowsiness, slow waves in Fp1-F7 and F7-T7 go up while those in Fp2-F8 and F8-T8 go down, at the same moment. What are they?"
    choices:
      - { id: a, text: "Slow lateral eye movements", correct: true }
      - { id: b, text: "Bitemporal slowing", why_not: "Cerebral slowing does not swing in opposite directions on the two sides in step with eye position." }
      - { id: c, text: "Eye blinks", why_not: "Blinks are brief and of the same polarity at Fp1 and Fp2." }
      - { id: d, text: "Sweat artifact", why_not: "Sweat gives very slow, irregular baseline sway, not mirror-image waves at F7 and F8." }
    explanation: "The cornea is positive, so a lateral eye movement makes the electrode it moves toward positive and the opposite one negative. In the double banana that gives mirror-image, opposite-direction waves in the two temporal chains [1, 4]."
  - stem: "Why do benign variants such as wicket spikes, small sharp spikes and rhythmic temporal theta bursts of drowsiness tend to be over-read in drowsiness?"
    choices:
      - { id: a, text: "They are most common in drowsiness and light sleep, when the background is changing and sharp transients stand out", correct: true }
      - { id: b, text: "They only occur in N3", why_not: "These variants belong to drowsiness and light sleep, not deep sleep." }
      - { id: c, text: "Drowsiness raises the voltage of all spikes", why_not: "Drowsiness lowers the background voltage; it does not make true spikes bigger." }
    explanation: "Drowsiness has its own rich set of normal patterns, and the benign variants cluster in it. Recognising drowsiness first is the best protection against over-reading them [1, 3]."
  - stem: "The PDR disappears in the middle of this page (the notes are hidden). What does the boxed deflection tell you?"
    tracing:
      scenario: awake-reactivity
      seed: 2101
      start: 35
      seconds: 6
      lff: 0.3
      notes: false
      channels: [Fp1-F7, F7-T7, Fp2-F8, F8-T8, P3-O1, P7-O1, P4-O2, P8-O2]
      marks:
        - { start: 38.85, end: 39.5, label: "?", channels: [Fp1-F7, Fp2-F8] }
    choices:
      - { id: a, text: "A slow eye movement: the patient is becoming drowsy", why_not: "Slow eye movements last seconds and move F7 and F8 in opposite directions; this is brief and the same in Fp1-F7 and Fp2-F8." }
      - { id: b, text: "A blink: the eyes have opened", correct: true }
      - { id: c, text: "A vertex wave", why_not: "Vertex waves are largest at Cz in sleep; this is at the frontal poles, in an awake patient." }
      - { id: d, text: "Frontal delta slowing", why_not: "It is a single brief deflection at Fp1 and Fp2 at the moment the PDR blocks: the picture of a blink, not of slowing." }
    explanation: "A brief, symmetric deflection at Fp1 and Fp2 is a blink, and the abrupt loss of the PDR with it means the eyes opened [3]. In drowsiness the PDR fades gradually and slow lateral eye movements appear at F7 and F8 [1, 5]."

references:
  - "Santamaria J, Chiappa KH. The EEG of drowsiness in normal adults. J Clin Neurophysiol. 1987;4(4):327-382. doi:10.1097/00004691-198710000-00002. PMID: 3316272."
  - "Silber MH, Ancoli-Israel S, Bonnet MH, et al. The visual scoring of sleep in adults. J Clin Sleep Med. 2007;3(2):121-131. PMID: 17557422."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Tatum WO, ed. Handbook of EEG Interpretation. 3rd ed. Springer Publishing; 2021."
  - "Berry RB, Quan SF, Abreu AR, et al. The AASM Manual for the Scoring of Sleep and Associated Events: Rules, Terminology and Technical Specifications. Version 2.6. American Academy of Sleep Medicine; 2020."
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Drowsiness is the transition from wakefulness to sleep, stage N1 in sleep scoring: the alpha rhythm
gives way to low-amplitude, mixed-frequency activity (mostly 4–7 Hz), often with slow eye movements,
and vertex waves appear late in the stage [2, 5]. The IFCN glossary groups N1 and N2 as *light
sleep* [6]. Santamaria and Chiappa showed that drowsiness in normal adults takes many forms: it is a
family of patterns, not one [1].

## Key features

- **PDR:** slows by about 1 Hz, breaks into intermittent runs and drops out. In some people the alpha
  spreads forward before it disappears (*anterior shift*) [1].
- **Background:** low voltage, mixed theta and beta [1, 3].
- **Slow roving eye movements:** smooth lateral movements lasting a second or more, with opposite
  polarity at F7 and F8; blinks stop [1, 4].
- **Beta:** often more prominent [3].
- **Vertex waves and POSTS:** appear in late N1 and continue into N2 [2, 5].
- **Variants:** rhythmic theta in runs, and the benign variants of drowsiness (wicket spikes, small
  sharp spikes, rhythmic temporal theta bursts of drowsiness) [1, 3].

## Scoring N1

An epoch is N1 when the alpha rhythm is attenuated and replaced by low-amplitude, mixed-frequency
activity for more than half of it. In people who make no alpha rhythm, slow eye movements, vertex
waves or a slowing of the background by 1 Hz or more mark it [2, 5].

## Clinical significance

Drowsiness is normal. The report should say which states were reached [6]. It matters because:

1. **Over-reading:** the benign variants and sharp vertex waves of drowsiness are among the
   commonest sources of false "epileptiform" readings [1, 3].
2. **Diagnostic yield:** drowsiness and light sleep bring out interictal discharges, which is why a
   routine EEG tries to capture them [3].
3. **False slowing:** a drowsy record looks slow. Before calling the background or the PDR slow,
   check for slow eye movements and the loss of blinks, and measure the PDR after alerting the
   patient [1].

## Don't confuse with

- **Diffuse slowing of encephalopathy:** persists when the patient is clearly alert.
- **Slow PDR:** measure the PDR when the patient is clearly awake, not in drowsiness, when it
  normally slows [1].
- **Focal temporal slowing:** drowsy theta and rhythmic temporal theta bursts of drowsiness can look focal; they come
  and go with the state [3].
- **Eye opening:** blinks are brief, with the same polarity at Fp1 and Fp2, and the PDR stops
  abruptly; slow eye movements are lateral and slow, and the PDR fades gradually.

## Pearls & pitfalls

> Before calling a record slow or sharp, ask: is the patient drowsy? Look at the eye channels and
> for blinks.

- Use LFF 0.3–0.5 Hz to see slow eye movements; a 1 Hz LFF shrinks them.
- In older adults drowsiness may lack a clear PDR drop-out; rely on eye movements and vertex waves
  [3].
