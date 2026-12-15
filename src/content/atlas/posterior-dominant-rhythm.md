---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: posterior-dominant-rhythm
title: Posterior dominant rhythm
summary: The occipital alpha rhythm of relaxed wakefulness with eyes closed, which attenuates when the eyes open.
significance: normal
stats:
  frequency: "8–13 Hz in adults (below 8 Hz is slow for an awake adult)"
  location: "Occipital maximum, spreading to parietal and posterior temporal regions"
  state: [awake, eyes closed]
  age: "Reaches the adult range by adolescence"
  prevalence: "Seen in most normal adults"
confused_with: [mu-rhythm, slow-alpha-variant, alpha-squeak]
objectives:
  - Define the PDR by its frequency, field, morphology and reactivity
  - Measure its frequency on the tracing and judge whether it is normal for an awake adult
  - Show that it attenuates with eye opening, and know what a failure to attenuate means
  - Tell it apart from the mu rhythm and other alpha-frequency activity

examples:
  - title: The PDR with the eyes closed
    caption: "Relaxed wakefulness, eyes closed. The mark covers the PDR in the posterior channels, where it is largest."
    scenario: awake-reactivity
    seed: 2101
    start: 3
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2, P7-O1, P8-O2]
    marks:
      - { start: 3, end: 13, label: "PDR about 10 Hz, eyes closed", channels: [C3-P3, P3-O1, C4-P4, P4-O2, P7-O1, P8-O2] }
    notice:
      - "**Frequency:** count the waves between two 1 s grid lines in P4-O2: about 10 in one second, so about 10 Hz, inside the adult range of 8–13 Hz [1]."
      - "**Field:** the rhythm is in every channel from C3-P3 back, and clearly smaller in Fp1-F3 and Fp2-F4: the anterior–posterior gradient [3]."
      - "**Waxing and waning:** the amplitude rises and falls over one to two seconds, giving spindle-shaped groups rather than an even train [3]."
      - "**Symmetry:** the two sides are similar; the right is often a little larger in normal people [3]."
  - title: "Reactivity: the eyes open, then close"
    caption: "The technologist's notes run under the tracing. The eyes open at 15 s (note the blink artifact in the frontal channels) and close at 21 s."
    scenario: awake-reactivity
    seed: 2101
    start: 12
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2, P7-O1, P8-O2]
    marks:
      - { start: 12, end: 15, label: "PDR (eyes closed)", channels: [P3-O1, P4-O2, P7-O1, P8-O2] }
      - { start: 15.3, end: 21, label: "Attenuated (eyes open)", channels: [P3-O1, P4-O2, P7-O1, P8-O2] }
      - { start: 21.4, end: 22, label: "Returns", channels: [P3-O1, P4-O2, P7-O1, P8-O2] }
    notice:
      - "Within a fraction of a second of eye opening the posterior alpha falls to a low-voltage mixture of faster activity. This **attenuation** (blocking) with eye opening is what makes an alpha rhythm the PDR [1]."
      - "It returns promptly when the eyes close. Reactivity should be tested and reported in every routine EEG [2]."
  - title: The same PDR in a referential montage
    caption: "The first example again, referred to the ipsilateral ear. A referential montage shows the true size and the posterior maximum of a broad field."
    scenario: awake-reactivity
    seed: 2101
    montage: referential-ear
    start: 3
    channels: [Fp1-A1, F3-A1, C3-A1, P3-A1, O1-A1, Fp2-A2, F4-A2, C4-A2, P4-A2, O2-A2]
    marks:
      - { start: 3, end: 13, label: "PDR: largest at O1 and O2", channels: [P3-A1, O1-A1, P4-A2, O2-A2] }
    notice:
      - "Amplitude now rises steadily from Fp1-A1 to O1-A1: the PDR is largest at O1 and O2."
      - "Neighbouring electrodes share much of the rhythm, so bipolar channels (which subtract them) show it smaller than referential ones. Judge amplitude in a referential montage [3]."

compare:
  - title: "The PDR or the mu rhythm?"
    against: mu-rhythm
    intro: "Both are alpha-frequency rhythms of the awake brain, and both show in C3-P3 and C4-P4 of the double banana, so they are easily mistaken for each other [3]. The same six channels are shown at the same scale for each."
    this:
      label: The PDR
      caption: "Eyes closed, at rest."
      scenario: awake-reactivity
      seed: 2101
      start: 4
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 4, end: 8, label: "PDR", channels: [C3-P3, P3-O1, C4-P4, P4-O2] }
    that:
      label: The mu rhythm
      caption: "Eyes open, hands at rest."
      scenario: mu-rhythm
      seed: 3108
      start: 86
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 86, end: 90, label: "Mu", channels: [F3-C3, C3-P3, F4-C4, C4-P4] }
    differences:
      - { feature: "Where it is largest", this: "Occipital: biggest in P3-O1 and P4-O2 [1]", that: "Central (C3, C4): biggest in F3-C3 and C4-P4, absent from P3-O1 and P4-O2 [3]" }
      - { feature: "Eye opening", this: "Attenuates (blocks) it [1]", that: "No effect; mu is often easier to see with the eyes open [3]" }
      - { feature: "What blocks it", this: "Eye opening, alerting, mental effort [3]", that: "Movement, or the thought of movement, of the opposite hand [3]" }
      - { feature: "Shape", this: "Rounded, near-sinusoidal waves that wax and wane [3]", that: "Arch-shaped (arciform): sharp negative peaks, rounded positive troughs [3]" }
    takeaway: "Look at the P-O channels and test reactivity: a rhythm that is largest occipitally and blocks when the eyes open is the PDR; one that is central, persists with the eyes open and blocks with hand movement is mu [1, 3]."

identify:
  - title: "Your turn: when do the eyes open?"
    prompt: "The technologist's note has been hidden. Click a posterior channel at the moment the PDR attenuates."
    scenario: awake-reactivity
    seed: 2101
    start: 33
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2, P7-O1, P8-O2]
    target:
      spans:
        - { start: 39, end: 40.5, label: "PDR attenuates: eyes open", channels: [C3-P3, P3-O1, C4-P4, P4-O2, P7-O1, P8-O2] }
    hint: "Look for the point where the regular 10 Hz rhythm in P3-O1 and P4-O2 suddenly gives way to low-voltage activity. The frontal channels carry a clue too: an eye blink."
    explanation: >-
      The eyes open at 39 s. The large deflection in Fp1-F3 and Fp2-F4 just before is the blink that
      accompanies eye opening, and from then on the posterior alpha is attenuated. Reactivity to eye opening
      is the defining property of the PDR [1], and its presence is one of the best single signs of a normal
      awake background [2].

quiz:
  - stem: "Count the waves in P4-O2 between two 1 s grid lines. What is the frequency of this posterior rhythm?"
    tracing:
      scenario: awake-reactivity
      seed: 2101
      start: 74
      seconds: 5
      channels: [C3-P3, P3-O1, C4-P4, P4-O2]
    choices:
      - { id: a, text: "About 6 Hz", why_not: "There are many more than six waves in each second." }
      - { id: b, text: "About 8 Hz", why_not: "Close, but count again: about ten waves fit between two grid lines." }
      - { id: c, text: "About 10 Hz", correct: true }
      - { id: d, text: "About 14 Hz", why_not: "That would be beta; these waves are slower and larger." }
    explanation: "About ten waves fit in each second, so the PDR here is about 10 Hz (the engine's ground truth for this stretch is 10.2 Hz). That is in the middle of the adult range of 8–13 Hz [1]."
  - stem: "An alert 45-year-old has a symmetric posterior rhythm of 7 Hz that attenuates with eye opening. How should it be described?"
    choices:
      - { id: a, text: "A normal PDR", why_not: "In an alert adult the PDR should be at least 8 Hz; 7 Hz is slow." }
      - { id: b, text: "A slow PDR, a sign of mild diffuse cerebral dysfunction", correct: true }
      - { id: c, text: "A mu rhythm", why_not: "Mu is central and blocks with movement of the opposite hand, not eye opening." }
      - { id: d, text: "Normal drowsiness", why_not: "The patient is alert. In drowsiness the PDR slows by about 1 Hz and then drops out; measure it in the alert, eyes-closed state." }
    explanation: "A PDR below 8 Hz in an awake adult is slow and suggests a mild diffuse encephalopathy, though drowsiness must be excluded first by measuring it right after eye closure in a clearly alert patient [1, 3]."
  - stem: "Which manoeuvre most reliably attenuates the posterior dominant rhythm?"
    choices:
      - { id: a, text: "Eye opening", correct: true }
      - { id: b, text: "Clenching the opposite fist", why_not: "Movement of the opposite hand blocks the mu rhythm, which is central, not the PDR." }
      - { id: c, text: "Hyperventilation", why_not: "Hyperventilation can bring out slowing; it does not block the PDR." }
      - { id: d, text: "Photic stimulation at 1 Hz", why_not: "Slow flashes give separate occipital evoked responses; they do not block the rhythm the way eye opening does." }
    explanation: "The PDR is defined by its attenuation with eye opening (and, less completely, with mental effort such as arithmetic) [1]."
  - stem: "During eye opening the PDR attenuates normally over the right hemisphere but persists over the left. What does this suggest?"
    choices:
      - { id: a, text: "A normal asymmetry of reactivity", why_not: "Normal reactivity is bilateral; a persistent one-sided failure is not normal." }
      - { id: b, text: "A lesion on the left (the side that fails to attenuate)", correct: true }
      - { id: c, text: "A lesion on the right (the side that attenuates)", why_not: "The abnormal side is the one that fails to react." }
      - { id: d, text: "Drowsiness", why_not: "Drowsiness affects both sides; it does not cause a one-sided failure of reactivity." }
    explanation: "A one-sided failure of the PDR to attenuate (the Bancaud phenomenon) points to dysfunction on the side that fails to react, usually a parietal or temporal lesion [3, 4]."
  - stem: "The eyes are open. What is the boxed alpha-frequency activity?"
    tracing:
      scenario: mu-rhythm
      seed: 3108
      start: 86
      seconds: 4
      channels: [F3-C3, C3-P3, P3-O1, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 86, end: 90, label: "?", channels: [F3-C3, C3-P3, F4-C4, C4-P4] }
    choices:
      - { id: a, text: "The PDR", why_not: "The eyes are open, and P3-O1 and P4-O2 are quiet: the PDR would be largest there and attenuated by eye opening." }
      - { id: b, text: "The mu rhythm", correct: true }
      - { id: c, text: "Photic driving", why_not: "There are no flashes; photic driving appears only during photic stimulation." }
      - { id: d, text: "Beta activity", why_not: "Count the waves in C3-P3: about ten per second, in the alpha band, not beta." }
    explanation: "A central alpha-frequency rhythm that persists with the eyes open is the mu rhythm. The PDR is largest occipitally and is attenuated by eye opening [1, 3]. To confirm mu, ask the patient to move the opposite hand: mu blocks."

references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Tatum WO, Selioutski O, Ochoa JG, et al. American Clinical Neurophysiology Society Guideline 7: Guidelines for EEG reporting. J Clin Neurophysiol. 2016;33(4):328-332. doi:10.1097/WNP.0000000000000319. PMID: 27482790."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Tatum WO, ed. Handbook of EEG Interpretation. 3rd ed. Springer Publishing; 2021."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

The posterior dominant rhythm (PDR) is the alpha-frequency rhythm recorded over the back of the
head during relaxed wakefulness with the eyes closed, which attenuates when the eyes open [1]. The
IFCN glossary calls it the *alpha rhythm*; "PDR" is the usual shorthand in reports, and the ACNS
reporting guideline asks for its frequency and reactivity in every routine EEG [2].

It is the first thing to look for in an awake recording: a PDR of normal frequency that reacts to
eye opening is one of the strongest single signs that the background is normal.

## Key features

- **Frequency:** 8–13 Hz in adults [1]. Most healthy adults sit between 9 and 11 Hz, and the
  frequency stays above 8 Hz into old age in healthy people [3].
- **Field:** maximal at O1 and O2, spreading to the parietal and posterior temporal electrodes and
  falling off toward the front of the head: the *anterior–posterior gradient* [1, 3].
- **Morphology:** rounded or slightly sharpened sinusoidal waves that wax and wane in amplitude,
  forming spindle-shaped groups [3].
- **Amplitude:** usually 20–60 µV in a referential montage at O1/O2, smaller in bipolar
  chains [3]. It is often a little larger over the right hemisphere; a difference of up to about
  50 % can be normal [3, 4].
- **Reactivity:** attenuates (blocks) with eye opening, and less completely with mental effort,
  then returns on eye closure [1].
- **State:** best seen in relaxed wakefulness with the eyes closed. In drowsiness it slows by
  about 1 Hz, breaks up and then drops out [3].

## How to measure it

1. Find a stretch of relaxed wakefulness with the eyes closed, ideally the first few seconds after
   the eyes close, when the rhythm is fastest and most stable [3].
2. In a posterior channel (P3-O1, P4-O2), count the waves between two 1 s grid lines, or measure
   several consecutive waves with the caliper and divide.
3. Check reactivity: find an eye opening (the technologist's note, a blink artifact in Fp1/Fp2)
   and see whether the rhythm attenuates by at least half [1, 2].
4. Compare the two sides for frequency, amplitude and reactivity.

Report the frequency to the nearest half-hertz, the reactivity and any asymmetry [2].

## Clinical significance

A PDR of normal frequency that reacts to eye opening is a strong sign of a normal awake
background. A PDR below 8 Hz in an alert adult suggests a mild diffuse encephalopathy (for
example toxic-metabolic, medication or degenerative) [3, 4].

Asymmetries carry localising weight. A consistent frequency difference of more than about 1 Hz
between the sides, or a large amplitude asymmetry (especially when the *left* is lower), suggests
dysfunction on the slower or lower side [3, 4]. A failure of the PDR to attenuate on one side
only (the *Bancaud phenomenon*) points to a lesion on the side that fails to react [3].

## Don't confuse with

- **Mu rhythm:** also alpha frequency, but central (C3/C4), arch-shaped, and blocked by movement
  or the thought of movement of the opposite hand, not by eye opening [1].
- **Slow alpha variant:** a notched 4–5 Hz rhythm that is a subharmonic of the PDR, mixed with it
  and reacting like it [3].
- **Alpha squeak:** a brief speed-up of the PDR in the second or so after the eyes close [3].
- **Alpha coma:** alpha-frequency activity in a comatose patient, usually diffuse or frontal and
  unreactive; it is not a PDR at all [4].

## Pearls & pitfalls

> Always check reactivity before calling a rhythm the PDR: open the eyes, then look again.

- Drowsiness makes a normal PDR look slow. Measure it when the patient is clearly alert [3].
- Bipolar chains understate the amplitude of a broad posterior field: P3-O1 can look smaller than
  C3-P3. Switch to a referential montage before calling the PDR low [3].
- A small amount of right-greater-than-left amplitude asymmetry is normal [3, 4].
