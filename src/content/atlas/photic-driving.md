---
# DRAFT: AI-assisted draft for Phase 1. Not reviewed by a physician.
id: photic-driving
title: Photic driving
summary: Occipital activity time-locked to the flashes of intermittent photic stimulation, at the flash rate or a harmonic of it; normal, as is its absence.
significance: normal
stats:
  frequency: "At the flash rate, or a harmonic or subharmonic of it; best near the PDR frequency"
  location: "Occipital, bilateral and roughly symmetric"
  state: [awake, eyes closed]
  age: "All ages"
  prevalence: "Seen in most adults at some flash rates; absent in some normal adults"
confused_with: [posterior-dominant-rhythm]
examples:
  - caption: A 9 Hz train from 92 s. The occipital channels follow the flashes in the Photic channel and stop when the train ends
    scenario: photic-stimulation
    seed: 5101
    montage: longitudinal-bipolar
    start: 90
  - caption: A 5 Hz train from 56 s drives the occipital channels at 10 Hz, twice the flash rate (harmonic driving)
    scenario: photic-stimulation
    seed: 5101
    montage: longitudinal-bipolar
    start: 54
  - caption: At 25 Hz (from 200 s) there is little or no driving. This is normal
    scenario: photic-stimulation
    seed: 5101
    montage: longitudinal-bipolar
    start: 198
references:
  - "Kane N, Acharya J, Beniczky S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170-185. PMID: 30214992."
  - "Kasteleijn-Nolst Trenité D, Rubboli G, Hirsch E, et al. Methodology of photic stimulation revisited: updated European algorithm for visual stimulation in the EEG laboratory. Epilepsia. 2012;53(1):16-24. PMID: 22091642."
  - "Sinha SR, Sullivan L, Sabau D, et al. American Clinical Neurophysiology Society Guideline 1: Minimum Technical Requirements for Performing Clinical Electroencephalography. J Clin Neurophysiol. 2016;33(4):303-307. PMID: 27482788."
  - "Schomer DL, Lopes da Silva FH, eds. Niedermeyer's Electroencephalography: Basic Principles, Clinical Applications, and Related Fields. 7th ed. Oxford University Press; 2017."
author: Electrodex drafting team (AI-assisted draft)
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

Photic driving (the *photic following* or *driving response*) is rhythmic activity over the
occipital regions that is time-locked to the flashes of intermittent photic stimulation. It
appears at the flash rate or at a harmonic (a multiple) of it, and less often at a subharmonic.

## Key features

- **Frequency:** follows the flash rate. It is usually best for flash rates near the patient's
  PDR frequency, and at about half that rate, where it appears at twice the flash rate.
- **Field:** occipital, on both sides, roughly symmetric.
- **Timing:** starts within a fraction of a second of the first flash and stops when the train
  ends. Activity that outlasts the train is not driving.
- **At slow flash rates** (1–3 Hz) each flash may give a small separate occipital response
  (a flash visual evoked potential) rather than a rhythm.
- **Procedure:** 10 s trains at rates from 1 Hz to about 30 Hz (and sometimes higher) with the
  eyes closed, with rest between trains; the Photic channel shows each flash.

## Clinical significance

Driving is a normal response, and so is its absence: many normal adults drive poorly or not at
all. A persistent, marked asymmetry (over about 50 %) at several flash rates may point to the
side of a posterior lesion, usually the side with less driving, and should be read with the rest
of the record.

The abnormal response that photic stimulation looks for is the **photoparoxysmal response**:
generalized spike-and-wave or polyspike-and-wave discharges provoked by the flashes, which may
outlast the train. This is different from driving.

## Don't confuse with

- **Posterior dominant rhythm:** not locked to the flashes. Check the Photic channel: driving
  changes frequency with each train and stops with it.
- **Photomyogenic (photomyoclonic) response:** frontal muscle spikes time-locked to the flashes,
  from the eyelids and forehead; it stops when the eyes are opened.
- **Photoparoxysmal response:** generalized epileptiform discharges, not occipital rhythmic
  activity at the flash rate.

## Pearls & pitfalls

> Driving follows the flashes. Anything that does not change with the flash rate, or outlasts
> the train, is something else.

- Absent driving is not abnormal on its own.
- Measure the driven frequency: if it is twice the flash rate, that is harmonic driving, not
  a new rhythm.
