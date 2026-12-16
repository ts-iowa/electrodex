---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: posterior-dominant-rhythm
title: Posterior dominant rhythm
summary: The occipital alpha rhythm of relaxed wakefulness with eyes closed, which attenuates when the eyes open.
significance: normal
stats:
  frequency: "Alpha band (8–13 Hz); in an alert adult 8.5–11.5 Hz, and below 8.5 Hz is slow"
  location: "Occipital maximum, spreading to parietal and posterior temporal regions"
  state: [awake, eyes closed]
  age: "Slower in young children (about 8 Hz by age 3); adult values by adolescence"
  prevalence: "Seen in most normal adults"
confused_with: [mu-rhythm, slow-alpha-variant, alpha-squeak]
objectives:
  - Define the PDR by its frequency, field, morphology and reactivity
  - Measure its frequency to the nearest 0.5 Hz and say whether it is slow for an awake adult
  - Confirm reactivity to eye opening, and know what a one-sided failure to attenuate means
  - Grade an asymmetry of frequency or amplitude and decide whether it is significant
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
      - "**Frequency:** count the waves between two 1 s grid lines in P4-O2: about 10 in one second, so about 10 Hz, inside the normal adult range of 8.5–11.5 Hz [5]."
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
      - "Within a fraction of a second of eye opening the posterior alpha falls to a low-voltage mixture of faster activity. This **attenuation** (blocking) with eye opening is what makes a posterior alpha rhythm the PDR [1]."
      - "It returns promptly when the eyes close. ACNS terminology calls a rhythm a PDR only once it has been shown to attenuate with eye opening [2]."
      - "The blink at eye opening is artifact, not a cerebral response: eye-blink or muscle artifact does not count as reactivity [2]."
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
      - "Neighbouring electrodes share much of the rhythm, so bipolar channels (which subtract them) show it smaller than referential ones. Judge amplitude, and above all amplitude symmetry, in a referential montage [2, 3]."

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
      is the defining property of the PDR [1, 2], and its presence is one of the best single signs of a normal
      awake background [3].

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
    explanation: "About ten waves fit in each second, so the PDR here is about 10 Hz (the engine's ground truth for this stretch is 10.2 Hz), reported as 10 Hz to the nearest 0.5 Hz [2]. That is in the middle of the normal adult range of 8.5–11.5 Hz [5], inside the alpha band of 8–13 Hz [1]."
  - stem: "An alert 45-year-old has a symmetric posterior rhythm of 7 Hz that attenuates with eye opening. How should it be described?"
    choices:
      - { id: a, text: "A normal PDR", why_not: "In an alert adult the PDR should be at least 8.5 Hz; 7 Hz is slow." }
      - { id: b, text: "A slow PDR, a sign of mild diffuse cerebral dysfunction", correct: true }
      - { id: c, text: "A mu rhythm", why_not: "Mu is central and blocks with movement of the opposite hand, not eye opening." }
      - { id: d, text: "Normal drowsiness", why_not: "The patient is alert. In drowsiness the PDR slows by about 1 Hz and then drops out; measure it in the alert, eyes-closed state." }
    explanation: "A PDR below 8.5 Hz in an awake adult is slow [5] and suggests a mild diffuse encephalopathy [3]. Exclude drowsiness first: measure it with the patient clearly alert, more than a second after eye closure [2]."
  - stem: "An alert adult's PDR is 8 Hz over the left hemisphere and 10 Hz over the right; both attenuate with eye opening. How should this be described?"
    choices:
      - { id: a, text: "A marked frequency asymmetry, suggesting dysfunction on the left (the slower side)", correct: true }
      - { id: b, text: "Normal: a difference of up to 2 Hz is within normal limits", why_not: "A consistent difference of more than 1 Hz is a marked asymmetry; the IFCN glossary treats 1 Hz or more as abnormal in practice." }
      - { id: c, text: "A sign of dysfunction on the right (the faster side)", why_not: "The slower side is the abnormal one." }
      - { id: d, text: "Drowsiness", why_not: "Drowsiness slows both sides together; it does not make one side consistently slower." }
    explanation: "ACNS terminology grades a consistent frequency asymmetry of 0.5–1 Hz as mild and of more than 1 Hz as marked [2]; the IFCN glossary treats a PDR difference of 1 Hz or more as abnormal in practice [1]. A consistently slower PDR points to dysfunction of that hemisphere [3, 4]."
  - stem: "In an ipsilateral ear reference montage, an alert adult's PDR is 10 Hz on both sides, about 56 µV at O1 and 40 µV at O2. How should this be described?"
    choices:
      - { id: a, text: "Abnormal: lower on the right, since the left is more than 35% higher", correct: true }
      - { id: b, text: "Normal: the left is less than 50% higher", why_not: "50% is the limit when the right is the higher side. The right is normally a little larger, so a left-higher asymmetry has a stricter limit: 35%." }
      - { id: c, text: "Abnormal: lower on the left", why_not: "The left is the higher side here. The lower side is the one that may be abnormal." }
      - { id: d, text: "Normal: the right is often the lower side", why_not: "It is the other way round: the right is normally a little higher." }
    explanation: "The left is 40% higher than the right (56 against 40 µV). Because the right is normally slightly larger, the normal limits differ by side: the right may be up to 50% higher than the left, the left only up to 35% higher than the right [6]. Had the right been 40% higher, this would be normal; here the right is abnormally low. Check the electrodes, then look for something between cortex and scalp on the low side, such as a subdural collection [3]. ACNS terminology, which has one limit for both sides, would call it a mild voltage asymmetry (under 50%) [2]."
  - stem: "During eye opening the PDR attenuates normally over the right hemisphere but persists over the left. What does this suggest?"
    choices:
      - { id: a, text: "A normal asymmetry of reactivity", why_not: "Normal reactivity is bilateral; a persistent one-sided failure is not normal." }
      - { id: b, text: "A lesion on the left (the side that fails to attenuate)", correct: true }
      - { id: c, text: "A lesion on the right (the side that attenuates)", why_not: "The abnormal side is the one that fails to react." }
      - { id: d, text: "Drowsiness", why_not: "Drowsiness affects both sides; it does not cause a one-sided failure of reactivity." }
    explanation: "A one-sided failure of the PDR to attenuate (the Bancaud phenomenon) points to dysfunction on the side that fails to react, usually a parietal or temporal lesion [3, 4]."

references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Hirsch LJ, Fong MWK, Leitinger M, et al. American Clinical Neurophysiology Society's Standardized Critical Care EEG Terminology: 2021 version. J Clin Neurophysiol. 2021;38(1):1-29. doi:10.1097/WNP.0000000000000806. PMID: 33475321."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Tatum WO, ed. Handbook of EEG Interpretation. 3rd ed. Springer Publishing; 2021."
  - "Marcuse LV, Schneider M, Mortati KA, Donnelly KM, Arnedo V, Grant AC. Quantitative analysis of the EEG posterior-dominant rhythm in healthy adolescents. Clin Neurophysiol. 2008;119(8):1778-1781. doi:10.1016/j.clinph.2008.02.023. PMID: 18486545."
  - "Al Sawaf A, Gudlavalleti A, Murr NI. EEG Basal Cortical Rhythms (archived). In: StatPearls [Internet]. Treasure Island (FL): StatPearls Publishing; updated July 4, 2023. NCBI Bookshelf NBK532986. Citing Niedermeyer E. Alpha rhythms as physiological and abnormal phenomena. Int J Psychophysiol. 1997;26(1-3):31-49."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

The posterior dominant rhythm (PDR) is the rhythm over the posterior head regions in relaxed
wakefulness with the eyes closed that attenuates when the eyes open [1, 2]. The IFCN glossary's term
is the *alpha rhythm*, 8–13 Hz, and it lists PDR as a synonym; alpha-band activity with a different
field or reactivity is not called the alpha rhythm [1]. ACNS terminology counts a rhythm as a PDR
only once it has been shown to attenuate with eye opening, and gives its frequency to the nearest
0.5 Hz [2].

A PDR of normal frequency that reacts to eye opening is one of the strongest single signs that the
awake background is normal [3].

## Key features

- **Frequency:** in the alpha band, 8–13 Hz [1], but healthy adolescents and adults fall in a
  narrower range: below 8.5 Hz or above 11.5 Hz is abnormal [5]. Most are between 9 and 11 Hz. In
  healthy old age it may drift a little lower but stays at 8 Hz or more [3]. Young children are slower, reaching about
  8 Hz by age 3 [3].
- **Field:** over the posterior head regions, maximal occipitally [1], spreading to the parietal and
  posterior temporal regions [3].
  Lower-voltage, faster activity in front and higher-voltage, slower activity behind is the
  anterior–posterior gradient [2].
- **Amplitude:** mostly below 50 µV in adults, often much higher in children [1]. Judge amplitude
  and its symmetry in a referential montage [2].
- **Morphology:** rounded, sinusoidal waves that wax and wane [3].
- **Reactivity:** attenuated by eye opening, and by attention and mental effort [1]; it returns when
  the eyes close.
- **State:** relaxed wakefulness with the eyes closed. In drowsiness it slows by about 1 Hz,
  fragments and drops out [3].

## How to measure it

1. Pick relaxed wakefulness with the eyes closed, but not the first second after eye closure: the
   rhythm briefly runs faster there (the *alpha squeak*) [3]. ACNS terminology asks for a wait of
  more than a second after eye closure [2].
2. Count the waves in P3-O1 or P4-O2 over one second, or over several seconds and divide. Report it
   to the nearest 0.5 Hz [2].
3. Confirm that it attenuates with eye opening [2].
4. Compare the two sides for frequency, amplitude (in a referential montage) and reactivity [2].

## Clinical significance

- **Slow PDR:** below 8.5 Hz in an alert adult is abnormal [5]. It points to diffuse cerebral
  dysfunction, such as a toxic-metabolic or medication effect or a degenerative disease [3, 4].
  Exclude drowsiness first: measure it right after the patient is alerted, more than a second after
  eye closure [2].
- **Frequency asymmetry:** a consistent difference of 0.5–1 Hz is a mild asymmetry and of more than
  1 Hz a marked one [2]; the IFCN glossary treats 1 Hz or more as abnormal in practice [1]. The
  slower side is the abnormal one [3, 4].
- **Amplitude asymmetry:** judge it in a referential montage (O1 and O2 to the ipsilateral ear)
  [2, 6]. The right is normally slightly larger [3], so the normal limits differ by side: the right
  may be up to 50 % higher, the left only up to 35 % [6]. ACNS terminology grades a consistent
  voltage asymmetry under 50 % as mild and 50 % or more as marked [2]; the IFCN glossary treats
  more than 50 % as abnormal [1]. A lower side suggests dysfunction there, or something between cortex and
  electrode, such as a subdural collection; a higher side over a skull defect is a breach effect [2, 3].
- **One-sided failure to attenuate** (the *Bancaud phenomenon*) points to a lesion on the side that
  does not react, usually parietal or temporal [3].
- **No PDR:** on its own this is not abnormal. Some healthy adults have a low-voltage record with
  little alpha, and anxiety, poor eye closure or drowsiness can hide it [3].

## Don't confuse with

- **Mu rhythm:** also alpha frequency, but central, arch-shaped, and blocked by movement of the
  opposite hand, not by eye opening [1].
- **Slow alpha variant:** a posterior rhythm, mostly 4–5 Hz and often notched, that is harmonically
  related to the PDR and reacts like it; it is a normal variant [1].
- **Alpha squeak:** a brief speed-up in the first second after eye closure. Don't measure the PDR
  there [2].
- **Alpha coma:** alpha-frequency activity in a comatose patient, usually diffuse or frontal and
  unreactive. It is not a PDR [4].

## Pearls & pitfalls

> No attenuation with eye opening, no PDR: open the eyes, then look again.

- Drowsiness makes a normal PDR look slow. Measure it once the patient is clearly alert [3].
- Bipolar chains understate a broad posterior field. Check amplitude in a referential montage
  before you call the PDR low or asymmetric [2, 3].
