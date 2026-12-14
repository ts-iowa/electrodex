---
# DRAFT: AI-assisted draft for Phase 1. Not reviewed by a physician.
id: lambda-waves
title: Lambda waves
summary: Sharp, surface-positive occipital transients that follow saccades while the eyes scan a picture or read, and vanish when the gaze is still.
significance: normal
stats:
  frequency: "Single transients, one after each saccade (several a second while scanning)"
  location: "Occipital (O1/O2), bilaterally synchronous, sometimes mildly asymmetric"
  state: [awake, eyes open]
  age: "Children and young adults most often; less common with age"
  prevalence: "Common when looked for (scanning a detailed picture or reading)"
confused_with: [posts, posterior-dominant-rhythm]
examples:
  - caption: Scanning a picture. Sharp, upgoing (occipital-positive) transients in P3-O1 and P4-O2 follow the saccades seen at F7/F8
    scenario: visual-scanning
    seed: 4101
    montage: longitudinal-bipolar
    start: 14
  - caption: The picture is taken away at 40 s; with the eyes still open but the gaze steady, the lambda waves stop
    scenario: visual-scanning
    seed: 4101
    montage: longitudinal-bipolar
    start: 33
  - caption: Transverse montage. The occipital transients are in phase on both sides
    scenario: visual-scanning
    seed: 4101
    montage: transverse-bipolar
    start: 68
references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. PMID: 30214992."
  - "Billings RJ. The origin of the occipital lambda wave in man. Electroencephalogr Clin Neurophysiol. 1989;72(2):95-113. PMID: 2464491."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Lambda waves are sharp transients over the occipital regions of the awake patient, chiefly
positive with respect to other areas, that are time-locked to saccadic eye movements during
visual exploration, as when scanning a picture or reading. They are a visual evoked response to
the change of image on the retina at the end of each saccade.

## Key features

- **Morphology:** biphasic or triphasic, with a prominent surface-positive, triangular
  ("sawtooth") phase; about 160–250 ms long in all.
- **Polarity in the double banana:** positive at O1/O2, so the P3-O1 and P4-O2 channels deflect
  **upward** (the occipital electrode is input 2).
- **Field:** occipital, bilaterally synchronous; often mildly asymmetric.
- **Timing:** about 0.1 s after each saccade. The saccades themselves show as small, opposite
  deflections at F7 and F8 (lateral eye movements).
- **State:** awake, eyes open, *and* scanning a patterned scene. They disappear when the eyes
  close, in the dark, or when the patient stares at a blank surface.

## Clinical significance

A normal finding. Their importance is that sharp, occipital transients can be mistaken for
epileptiform discharges. Saying "lambda waves" in a report requires the eyes to be open with
visual scanning at the time.

## Don't confuse with

- **POSTS:** almost identical in shape and field, but in drowsiness and sleep, with the eyes
  closed. POSTS have been called "lambdoid" waves for this reason.
- **Occipital spikes:** stand out from the background, are usually surface-negative, are
  followed by a slow wave and do not depend on eye movements.

## Pearls & pitfalls

> Positive, occipital, eyes open, scanning: that is lambda. Have the patient look at a blank
> sheet of paper, and they should stop.

- Look at F7 and F8 for the saccades just before each lambda wave: the link to eye movements is
  the clue.
- Do not call lambda waves when the eyes are closed; that is POSTS (or something else).
