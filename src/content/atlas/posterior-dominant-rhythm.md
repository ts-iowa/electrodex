---
# DRAFT: written for Phase 0 as a sample of the atlas format. Not reviewed by a physician.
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
examples:
  - caption: Eyes-closed PDR, then attenuation on eye opening at 39 s
    scenario: awake-reactivity
    seed: 2101
    montage: longitudinal-bipolar
    start: 30
  - caption: Same recording in an ear-referential montage
    scenario: awake-reactivity
    seed: 2101
    montage: referential-ear
    start: 30
references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. PMID: 30214992."
  - "Acharya JN, Hani AJ, Cheek J, Thirumala P, Tsuchida TN. American Clinical Neurophysiology Society Guideline 2: Guidelines for Standard Electrode Position Nomenclature. J Clin Neurophysiol. 2016;33(4):308-311. PMID: 27482794."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

The posterior dominant rhythm (PDR) is the alpha-frequency rhythm recorded over the back of the head
during relaxed wakefulness with the eyes closed. The IFCN glossary calls it the *alpha rhythm*; in
reports "PDR" is the usual shorthand.

## Key features

- **Frequency:** 8–13 Hz in adults. Measure it in the first seconds after eye closure, when it is
  fastest and most stable.
- **Field:** maximal at O1/O2, spreading to the parietal and posterior temporal electrodes. Amplitude
  falls off toward the front of the head (the anterior–posterior gradient).
- **Morphology:** rounded or slightly sharpened sinusoidal waves that wax and wane in amplitude.
- **Reactivity:** attenuates with eye opening and with mental effort, and returns on eye closure.
- **Symmetry:** often slightly higher over the right hemisphere. A marked, persistent asymmetry of
  amplitude or frequency deserves a closer look.
- **State:** slows by about 1 Hz in drowsiness and then drops out.

## Clinical significance

A PDR of normal frequency that reacts to eye opening is one of the strongest signs of a normal
awake background. A PDR below 8 Hz in an alert adult, or one that fails to attenuate, suggests a
diffuse encephalopathy. Failure to attenuate on one side only (the Bancaud phenomenon) points to
the side of a lesion.

## Don't confuse with

- **Mu rhythm:** also alpha frequency, but central (C3/C4), arciform, and blocked by movement or
  the thought of movement of the opposite hand, not by eye opening.
- **Slow alpha variant:** a notched 4–5 Hz rhythm that is a subharmonic of the PDR and reacts like
  it.
- **Alpha squeak:** a brief speed-up of the PDR for a second or so after the eyes close.

## Pearls & pitfalls

> Always check reactivity before calling a rhythm the PDR: open the eyes, then look again.

- Drowsy recordings can make a normal PDR look slow; measure frequency in the alert, eyes-closed state.
- An alpha-frequency rhythm in a comatose patient that does not react is a different pattern
  altogether and is not a normal PDR.

*Try it:* open the example in the Reading Station, switch from the double banana to the ear
reference, and watch how much larger the PDR looks in referential channels.
