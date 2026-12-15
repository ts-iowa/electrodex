---
# DRAFT: AI-assisted draft. Not reviewed by a physician.
id: hyperventilation-response
title: Hyperventilation response
summary: Diffuse, bilaterally synchronous theta and delta slowing that builds up during voluntary over-breathing and resolves within about a minute after it stops.
significance: normal
stats:
  frequency: "Theta, slowing into delta (about 2–5 Hz)"
  location: "Diffuse and bilaterally synchronous; frontally predominant in adults"
  state: [awake, eyes closed]
  age: "Most marked in children and young adults; often slight in older adults"
  prevalence: "Common; absent or minimal in many adults"
confused_with: [slow-wave-sleep, posterior-dominant-rhythm]
objectives:
  - Describe the normal build-up of slowing during hyperventilation and its resolution
  - Know which features of the response are abnormal
  - Know what hyperventilation is for, and who should not do it
  - Read the response alongside the technologist's notes on timing and effort

examples:
  - title: Slowing appears after two minutes
    caption: "Two minutes into hyperventilation (HV started at 30 s). 10 µV/mm. The marks are the engine's ground truth."
    scenario: hyperventilation
    seed: 7101
    start: 147
    sensitivity: 10
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks: auto
    notice:
      - "**Build-up:** runs of rhythmic theta appear in every parasagittal channel, on both sides at once, and are largest frontally [1, 3]."
      - "**Synchrony:** the two sides rise and fall together. That bilateral synchrony and symmetry is what makes the response normal [3]."
  - title: Late in hyperventilation
    caption: "Near the end of the three minutes. The slowing is slower (delta) and longer."
    scenario: hyperventilation
    seed: 7101
    start: 179
    sensitivity: 10
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks: auto
    notice:
      - "As over-breathing continues the slowing becomes slower (here about 2–3 Hz) and comes in longer runs [3]."
      - "The background between runs is normal, and the PDR is still there."
  - title: Resolution after HV ends
    caption: "Hyperventilation stops at 210 s (see the note)."
    scenario: hyperventilation
    seed: 7101
    start: 208
    sensitivity: 10
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    marks: auto
    notice:
      - "The slowing fades within seconds to about a minute after normal breathing resumes. Slowing that persists well beyond that, or reappears, is not a normal response [3, 4]."

compare:
  - title: "HV slowing or the slow waves of N3?"
    against: slow-wave-sleep
    intro: "Late in hyperventilation the slowing reaches delta and can be as large as the slow waves of deep sleep. Both are diffuse and frontally predominant [3]. The same channels are shown at the same scale and filters (15 µV/mm, LFF 0.5 Hz) for each."
    this:
      label: HV slowing
      caption: "Two and a half minutes into hyperventilation, awake."
      scenario: hyperventilation
      seed: 7101
      start: 181
      seconds: 8
      sensitivity: 15
      lff: 0.5
      channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2]
      marks: auto
    that:
      label: N3 slow waves
      caption: "Deep NREM sleep."
      scenario: sleep-n2-n3
      seed: 5101
      start: 155
      seconds: 8
      sensitivity: 15
      lff: 0.5
      channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2]
      marks:
        - { start: 155, end: 163, label: "N3 slow waves" }
    differences:
      - { feature: "State", this: "Awake and over-breathing; the technologist's notes record HV [2]", that: "Asleep, after N1 and N2 [3]" }
      - { feature: "Shape", this: "Rhythmic, fairly regular waves in runs [1, 3]", that: "Irregular, polymorphic waves of varying size and length [3]" }
      - { feature: "Between the slow waves", this: "The waking background: the PDR returns between runs [3]", that: "No PDR; spindles may ride on the slow waves [3]" }
      - { feature: "Course", this: "Comes in runs that lengthen with HV and resolve within about a minute after it stops [3, 4]", that: "Continuous for long stretches, until the patient lightens or wakes [3]" }
    takeaway: "Check the state and the notes first: delta during HV that resolves after it stops is the HV response; continuous polymorphic delta with no PDR in a sleeping patient is N3 [3]."

identify:
  - title: "Your turn: find the HV slowing"
    prompt: "This page is from late in hyperventilation (the notes are hidden). Click a run of HV slowing."
    scenario: hyperventilation
    seed: 7101
    start: 194
    sensitivity: 10
    channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4, C4-P4, P4-O2]
    target:
      spans:
        - { start: 194, end: 201.6, label: "HV slowing", channels: [Fp1-F3, F3-C3, Fz-Cz, Cz-Pz, Fp2-F4, F4-C4] }
    hint: "Look for rhythmic waves slower than the background, at the same time on both sides, largest in the frontal channels."
    explanation: >-
      The run of rhythmic, bilaterally synchronous delta, largest in Fp1-F3, Fp2-F4 and Fz-Cz, is the
      hyperventilation response [1]. It is symmetric and comes and goes with the over-breathing, as
      a normal response should [3].

quiz:
  - stem: "A 20-year-old has high-voltage, bilaterally synchronous 3 Hz slowing in the last minute of hyperventilation that disappears within 30 seconds after HV ends. How is this best described?"
    choices:
      - { id: a, text: "A normal hyperventilation response", correct: true }
      - { id: b, text: "Generalized slowing indicating encephalopathy", why_not: "The slowing is provoked by HV and resolves promptly; the resting background is not slow." }
      - { id: c, text: "An absence seizure", why_not: "An absence shows 3 Hz spike-and-wave, usually with impaired responsiveness; this is slowing without spikes." }
      - { id: d, text: "Frontal intermittent rhythmic delta activity (FIRDA)", why_not: "FIRDA appears without HV; HV-provoked slowing that resolves on time is normal." }
    explanation: "High-voltage, bilaterally synchronous slowing, especially in young people, is a normal response, provided it is symmetric and resolves within about a minute [1, 3]."
  - stem: "Which finding during hyperventilation is abnormal?"
    choices:
      - { id: a, text: "Slowing over one hemisphere only", correct: true }
      - { id: b, text: "No change at all", why_not: "A minimal or absent response is common in adults." }
      - { id: c, text: "Frontally predominant theta that builds up gradually", why_not: "That is the typical normal adult response." }
      - { id: d, text: "Slowing that resolves 40 seconds after HV ends", why_not: "Resolution within about a minute is normal." }
    explanation: "Asymmetric or focal slowing brought out by HV, slowing that persists well after HV ends, and epileptiform discharges are abnormal [3, 4]."
  - stem: "In a large prospective study of HV during routine EEG in patients with suspected epilepsy, how often did HV provoke a seizure?"
    choices:
      - { id: a, text: "About 2 % of patients", correct: true }
      - { id: b, text: "About 25 % of patients", why_not: "Far too high." }
      - { id: c, text: "Never", why_not: "Seizures (mostly absences) were provoked in a small proportion." }
    explanation: "In 3,475 patients, HV provoked seizures in 2.2 % of those with suspected epilepsy (only one tonic-clonic) and brought out or increased interictal discharges in 12.2 %; serious adverse events were not seen [2]."
  - stem: "In which patient should hyperventilation usually be omitted?"
    choices:
      - { id: a, text: "A patient with a recent subarachnoid haemorrhage", correct: true }
      - { id: b, text: "A child with suspected absence epilepsy", why_not: "HV is especially useful here: it often provokes absences." }
      - { id: c, text: "A young adult with a first unprovoked seizure", why_not: "HV is routinely performed in this setting." }
    explanation: "HV is usually avoided in recent stroke or subarachnoid haemorrhage, significant cardiac or respiratory disease, sickle cell disease or trait, moyamoya and raised intracranial pressure, because the cerebral vasoconstriction it causes may be harmful [4]."
  - stem: "There is no note of hyperventilation, and there is no alpha rhythm anywhere. What is this high-voltage delta?"
    tracing:
      scenario: sleep-n2-n3
      seed: 5101
      start: 155
      seconds: 6
      sensitivity: 15
      lff: 0.5
      channels: [Fp1-F3, F3-C3, C3-P3, P3-O1, Fp2-F4, F4-C4, C4-P4, P4-O2]
    choices:
      - { id: a, text: "The hyperventilation response", why_not: "Nothing records HV, the waves are irregular and polymorphic rather than rhythmic, and there is no waking background between them." }
      - { id: b, text: "Slow-wave sleep (N3)", correct: true }
      - { id: c, text: "Eye movement artifact", why_not: "Eye movements are largest at Fp1, Fp2, F7 and F8; these slow waves are in every channel, front to back." }
    explanation: "Continuous, polymorphic, high-voltage delta in all channels, with no PDR, is the slow-wave sleep of N3 [3]. HV slowing occurs in an awake, over-breathing patient and resolves within about a minute after HV stops [3, 4]."

references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. doi:10.1016/j.cnp.2017.07.002. PMID: 30214992."
  - "Kane N, Grocott L, Kandler R, Lawrence S, Pang C. Hyperventilation during electroencephalography: safety and efficacy. Seizure. 2014;23(2):129-134. doi:10.1016/j.seizure.2013.10.010. PMID: 24252807."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
  - "Tatum WO, ed. Handbook of EEG Interpretation. 3rd ed. Springer Publishing; 2021."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Hyperventilation (HV) is deep, regular breathing for several minutes, used as an activation
procedure [1]. The normal HV response is a build-up of diffuse, bilaterally synchronous theta, and
later delta, that resolves after over-breathing stops [3]. HV is done mainly because it provokes
absence seizures and other epileptiform activity [2].

## The procedure

The patient breathes deeply and regularly, usually for 3 minutes (some laboratories use 5), most
often with the eyes closed, and is recorded for at least a minute afterwards. The technologist notes
the start, each minute, the end, the patient's effort and any clinical change [4]. The fall in
carbon dioxide constricts cerebral vessels; low blood glucose and young age make the response larger
[3].

## Key features

- **Build-up:** brief runs at first, often after a minute or more, then longer runs near the end
  [3].
- **Frequency:** theta, slowing into delta as HV continues.
- **Field:** diffuse and bilaterally synchronous; frontally predominant in adults, often posterior and
  very high-voltage in children [3].
- **Amplitude:** varies with age and effort; often slight or absent in older adults [3, 4].
- **Resolution:** within about a minute after HV stops [3, 4].

## Clinical significance

A symmetric response that resolves on time is normal at any size, and so is no response. Abnormal
are:

- **asymmetric or focal** slowing brought out by HV;
- slowing that **persists** well beyond a minute after HV, or comes back;
- **epileptiform** discharges, above all generalized 3 Hz spike-and-wave with impaired
  responsiveness (an absence seizure) [3, 4].

HV provokes absence seizures in most untreated children with absence epilepsy. In a large
prospective series it provoked seizures in 2.2 % and brought out or increased interictal discharges
in 12.2 % of patients with suspected epilepsy, with no serious adverse events [2].

Report whether HV was done, for how long and with what effort, the response and its resolution [1, 4].
A weak effort makes a normal result unreliable.

## Safety

HV is usually omitted in recent stroke or subarachnoid haemorrhage, significant cardiac or
respiratory disease, sickle cell disease or trait, moyamoya disease, raised intracranial pressure,
late pregnancy, and in patients unable to cooperate [4].

## Don't confuse with

- **Encephalopathy (generalized slowing):** present at rest and not tied to HV.
- **Frontal intermittent rhythmic delta (FIRDA):** occurs without HV.
- **Absence seizure:** 3 Hz *spike*-and-wave. During a run, ask the patient to remember a word or keep
  counting [4].
- **Drowsiness or sleep:** patients who stop over-breathing may drift off. Check the technologist's
  notes, the eye channels and the PDR.

## Pearls & pitfalls

> Judge symmetry and resolution, not size: a huge, symmetric response that resolves is normal.

- Slowing that lasts minutes after HV, especially in an adult, is not normal: check the glucose and
  look for a focal cause.
