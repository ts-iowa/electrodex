---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: beta-activity
title: Beta activity
summary: Low-voltage activity faster than 13 Hz, most visible over the front of the head, that rides on the background of every normal adult EEG.
significance: normal
stats:
  frequency: "Above 13 Hz, mostly 18–25 Hz"
  location: "Frontal and central, sometimes widespread; symmetric"
  state: [awake, drowsy, N1, N2]
  age: "All ages; more prominent in drowsiness and with sedative drugs"
  prevalence: "Present in almost every adult EEG"
confused_with: [sleep-spindle, mu-rhythm, breach-rhythm]
objectives:
  - Recognise beta by frequency and voltage, and know where it is best seen
  - Know when beta is excessive and the commonest cause
  - Understand why the high-frequency filter matters for seeing beta
  - Interpret a beta asymmetry correctly

examples:
  - title: Beta with the eyes open
    caption: "The eyes open at 15 s. Once the posterior alpha attenuates, the low-voltage fast activity that remains is beta. HFF 70 Hz, so the fast activity is not filtered out."
    scenario: awake-reactivity
    seed: 2101
    start: 13
    hff: 70
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks:
      - { start: 15.6, end: 20.6, label: "Beta: low-voltage, > 13 Hz", channels: [Fp1-F3, F3-C3, Fp2-F4, F4-C4] }
    notice:
      - "**Frequency:** the small, fast waves in Fp1-F3 and F3-C3 run at about 20 per second, well above the alpha band [1]."
      - "**Voltage:** a few microvolts to about 10 µV here; normal beta is usually under 20 µV [3, 4]."
      - "**Field:** with the PDR gone, the fast activity is easiest to see in the frontal and central channels [2]."
  - title: The same page with HFF 15 Hz
    caption: "The first example with the high-frequency filter at 15 Hz. Compare the frontal channels."
    scenario: awake-reactivity
    seed: 2101
    start: 13
    hff: 15
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks:
      - { start: 15.6, end: 20.6, label: "Beta filtered away", channels: [Fp1-F3, F3-C3, Fp2-F4, F4-C4] }
    notice:
      - "A 15 Hz HFF removes most of the beta: the frontal channels now look smooth and quiet."
      - "Low HFF settings can hide excessive beta and, worse, can make muscle artifact look like smooth beta or even like spikes. Read routinely at HFF 70 Hz and lower it only on purpose [4]."

compare:
  - title: "Beta or a sleep spindle?"
    against: sleep-spindle
    intro: "Spindles at 13–16 Hz overlap the beta band, and both are frontocentral, so a run of fast activity can be either [3]. The same channels are shown at the same scale and filters (HFF 70 Hz) for each."
    this:
      label: Beta activity
      caption: "Awake, eyes open."
      scenario: awake-reactivity
      seed: 2101
      start: 15.5
      seconds: 5
      hff: 70
      channels: [Fp1-F3, F3-C3, C3-P3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4]
      marks:
        - { start: 15.5, end: 20.5, label: "Beta", channels: [Fp1-F3, F3-C3, Fp2-F4, F4-C4] }
    that:
      label: Sleep spindles
      caption: "N2 sleep."
      scenario: sleep-n2-n3
      seed: 5101
      start: 52
      seconds: 5
      hff: 70
      channels: [Fp1-F3, F3-C3, C3-P3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4]
      marks: auto
    differences:
      - { feature: "State", this: "Awake and drowsy; it continues into light sleep [3]", that: "Sleep only: the defining feature of N2 [3]" }
      - { feature: "Time course", this: "Continuous, low voltage, without a clear start and end [2]", that: "Discrete bursts, usually 0.5–1.5 s, that wax and wane, separated by background [3]" }
      - { feature: "Frequency", this: "Above 13 Hz, most often 18–25 Hz [1, 2]", that: "11–16 Hz, most often 12–14 Hz [3]" }
      - { feature: "Field", this: "Frontal and central [2]", that: "Central and frontocentral, largest near the vertex (Fz-Cz, Cz-Pz) [3]" }
      - { feature: "Company", this: "PDR on eye closure, blinks and eye movements of wakefulness [4]", that: "Vertex waves and K-complexes, no PDR [3]" }
    takeaway: "A spindle is an event: a burst you can put a start and an end to, in sleep. Beta is a state: a continuous fast background that runs through wakefulness and drowsiness, with no start or end [2, 3]."

identify:
  - title: "Your turn: where is the beta easiest to see?"
    prompt: "Click a frontal or central channel at a moment when beta is the main activity (not alpha)."
    scenario: awake-reactivity
    seed: 2101
    start: 35
    hff: 70
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2]
    target:
      spans:
        - { start: 39.4, end: 45, label: "Eyes open: frontal beta", channels: [Fp1-F3, F3-C3, Fp2-F4, F4-C4] }
    hint: "Beta is easiest to see when the alpha is out of the way. Find where the posterior rhythm attenuates, then look at the front of the head."
    explanation: >-
      From about 39 s the eyes are open: the posterior alpha attenuates and the low-voltage fast
      activity in Fp1-F3, F3-C3, Fp2-F4 and F4-C4 is beta. Beta is typically frontal and central in
      adults, and easiest to judge when alpha is not superimposed [2, 3].

quiz:
  - stem: "A patient on a benzodiazepine has diffuse 20–25 Hz activity of 40 µV, frontally predominant. How is this best described?"
    choices:
      - { id: a, text: "Excessive beta activity, most often a medication effect", correct: true }
      - { id: b, text: "Normal beta", why_not: "Normal beta is usually under 20 µV; persistent beta over about 25 µV is excessive." }
      - { id: c, text: "Generalized paroxysmal fast activity", why_not: "That is a burst of fast activity that starts and stops abruptly, often with other epileptiform features, not continuous drug beta." }
      - { id: d, text: "Muscle artifact", why_not: "Muscle is sharper, faster and irregular, and stops when the face relaxes; drug beta is rhythmic and sinusoidal." }
    explanation: "Benzodiazepines and barbiturates are the classic causes of excessive beta, which is diffuse, often frontally predominant and of higher voltage than normal [2, 4]."
  - stem: "Beta activity is clearly lower over the left hemisphere throughout the recording. What does this suggest?"
    choices:
      - { id: a, text: "Normal asymmetry", why_not: "Beta is normally fairly symmetric; a persistent, clear asymmetry is significant." }
      - { id: b, text: "Dysfunction or an extra-cerebral collection (for example a subdural) on the left", correct: true }
      - { id: c, text: "A skull defect on the left", why_not: "A skull defect makes beta larger on its side, not smaller." }
      - { id: d, text: "A medication effect", why_not: "Drug beta is diffuse and symmetric." }
    explanation: "Beta is usually symmetric. A persistent reduction on one side points to cortical dysfunction or to fluid or tissue between cortex and scalp on that side; a persistent increase on one side suggests a skull defect (breach) [2, 4]."
  - stem: "Why should an EEG normally be read with the high-frequency filter at 70 Hz rather than 15 Hz?"
    choices:
      - { id: a, text: "A low HFF removes beta and can make muscle artifact look like cerebral activity", correct: true }
      - { id: b, text: "A low HFF removes slow waves", why_not: "Slow waves are affected by the low-frequency filter (LFF), not the HFF." }
      - { id: c, text: "A 70 Hz HFF removes 60 Hz mains interference", why_not: "That is the job of the notch filter; a 70 Hz HFF does not remove 60 Hz." }
    explanation: "A 15 Hz HFF filters out most beta, so excessive or asymmetric beta can be missed, and it smooths fast muscle potentials into waves that can look like beta or spikes [4]."
  - stem: "The patient is asleep. What is the boxed burst of fast activity?"
    tracing:
      scenario: sleep-n2-n3
      seed: 5101
      start: 52.5
      seconds: 4
      hff: 70
      channels: [Fp1-F3, F3-C3, C3-P3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4]
      marks:
        - { start: 52.77, end: 54.04, label: "?", channels: [F3-C3, C3-P3, Fz-Cz, Cz-Pz, F4-C4, C4-P4] }
    choices:
      - { id: a, text: "Beta activity", why_not: "Beta is a continuous, low-voltage fast background, usually above 18 Hz; this is a single burst about 1 s long at about 14 Hz, in sleep." }
      - { id: b, text: "A sleep spindle", correct: true }
      - { id: c, text: "The mu rhythm", why_not: "Mu is a waking rhythm at 7–11 Hz; this burst is faster and the patient is asleep." }
      - { id: d, text: "Muscle artifact", why_not: "Muscle artifact is a burst of very fast, spiky, irregular potentials; this is a smooth, rhythmic, waxing and waning burst." }
    explanation: "A 1 s burst at about 14 Hz that waxes and wanes, largest at the vertex, during sleep is a sleep spindle [3]. Beta is a continuous background without a clear start and end [2]."

references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Kozelka JW, Pedley TA. Beta and mu rhythms. J Clin Neurophysiol. 1990;7(2):191-207. doi:10.1097/00004691-199004000-00004. PMID: 2187020."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Tatum WO, ed. Handbook of EEG Interpretation. 3rd ed. Springer Publishing; 2021."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Beta activity is any EEG activity faster than 13 Hz [1]. In adults most of it is 18–25 Hz, of low
voltage, and over the front and middle of the head. It is present in almost every normal EEG,
riding on top of the alpha and slower activity, and becomes more prominent in drowsiness and light
sleep [2, 3].

## Key features

- **Frequency:** > 13 Hz; most often 18–25 Hz, sometimes slower (14–16 Hz) or faster (up to
  about 40 Hz) [2].
- **Voltage:** usually below 20 µV. Persistent beta above about 25 µV is called excessive [3, 4].
- **Field:** frontal and central in most adults; sometimes widespread, and in some people a
  posterior beta accompanies the PDR [2].
- **Symmetry:** normally symmetric. A clear and persistent asymmetry is significant [2, 4].
- **State:** enhanced in drowsiness and N1/N2 sleep, less in N3 [3].
- **Reactivity:** the central (rolandic) beta, like mu, can block with movement of the opposite
  limb [2].

## Clinical significance

- **Excessive beta** is most often a drug effect: benzodiazepines and barbiturates especially, and
  other sedatives. It is diffuse, often frontally predominant, and rhythmic [2, 4].
- **Asymmetry:** beta that is persistently *lower* on one side suggests cortical dysfunction or a
  collection (subdural, scalp oedema) between cortex and electrodes on that side; beta that is
  *higher* on one side suggests a skull defect (breach rhythm) [2, 4].
- **Absent beta** is not an abnormality on its own.

## Seeing beta well

Beta is small and fast, so it depends on the display:

1. Read with HFF 70 Hz. A 15 Hz HFF removes most of it [4].
2. Look where alpha is not in the way: frontal channels, and the eyes-open pages.
3. Compare the two sides in the same chain (F3-C3 against F4-C4).
4. Do not mistake muscle (sharper, faster, irregular, often temporal or frontal) for beta.

## Don't confuse with

- **Muscle artifact:** spiky, very fast, irregular and stops when the face or jaw relaxes; beta is
  sinusoidal and rhythmic.
- **Mu rhythm:** arch-shaped central rhythm at 7–11 Hz; its beta harmonic can sit beside it [2].
- **Breach rhythm:** enhanced, sharper beta and mu over a skull defect [4].

## Pearls & pitfalls

> More beta than you expect? Check the medication list before calling anything else.

- A low HFF hides beta asymmetries and can turn muscle into "beta" or "spikes" [4].
- Beta is enhanced in drowsiness; compare like with like when judging asymmetry or excess.
