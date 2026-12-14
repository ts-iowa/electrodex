---
# DRAFT: AI-assisted draft for Phase 1. Not reviewed by a physician.
id: beta-activity
title: Beta activity
summary: Low-voltage activity faster than 13 Hz over the front of the head, present in nearly every normal adult and more prominent in drowsiness.
significance: normal
stats:
  frequency: "Over 13 Hz, usually 18–25 Hz"
  location: "Frontal and central, often widespread; usually symmetric"
  state: [awake, drowsy, N2]
  age: "All ages; often more prominent in older adults"
  prevalence: "Seen in nearly all adults; usually under 20 µV"
confused_with: [breach-rhythm, mu-rhythm]
examples:
  - caption: Awake, eyes closed. The beta is low in voltage; lower the sensitivity to 3 µV/mm to see it in the frontal and central channels
    scenario: routine-adult
    seed: 1201
    montage: longitudinal-bipolar
    start: 0
  - caption: Drowsiness. The beta is a little more prominent as the PDR drops out
    scenario: routine-adult
    seed: 1201
    montage: longitudinal-bipolar
    start: 100
references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. PMID: 30214992."
  - "Kozelka JW, Pedley TA. Beta and mu rhythms. J Clin Neurophysiol. 1990;7(2):191-207. PMID: 2187020."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Beta activity is any EEG rhythm faster than 13 Hz. In the normal adult it is a low-voltage
(usually under 20 µV), fairly symmetric activity over the frontal and central regions, recorded
alongside the posterior dominant rhythm.

## Key features

- **Frequency:** most often 18–25 Hz; 14–16 Hz and 35–40 Hz bands are seen less often.
- **Field:** frontal and central (the "frontal beta" of the normal adult); sometimes widespread.
  A posterior beta is a fast variant of the alpha rhythm and reacts like it.
- **Amplitude:** low; persistently over 25 µV is excessive.
- **Symmetry:** within about 35 % between the hemispheres.
- **State:** a little more prominent in drowsiness and light sleep, less in deep sleep.

## Clinical significance

Normal frontocentral beta needs no comment in a report. **Excess beta** (higher voltage, more
widespread) is most often a medication effect, above all benzodiazepines and barbiturates, and
is not a sign of brain disease on its own. **Asymmetric beta** is more useful: beta that is
persistently lower on one side suggests cortical injury or an overlying collection on that side;
beta that is higher on one side suggests a skull defect (see *Breach rhythm*).

## Don't confuse with

- **Muscle (EMG) artifact:** faster, spiky and irregular, with no steady frequency, and
  greatest over the temporalis and frontalis; it stops when the jaw or forehead relaxes.
- **Breach rhythm:** a focal increase in beta and mu-like activity over a skull defect,
  usually sharper and higher in voltage than the rest of the background.
- **Mu rhythm:** central, in the alpha band, and blocked by movement. Mu often has a beta
  component at twice its frequency.

## Pearls & pitfalls

> Beta is the quiet rhythm: look for it at a lower sensitivity, and compare the two sides.

- Asymmetry of beta is easy to miss at routine sensitivity. Lowering the sensitivity, or using
  a referential montage, helps.
- Excess beta in a patient on benzodiazepines is a drug effect, not an abnormal finding to work up.
