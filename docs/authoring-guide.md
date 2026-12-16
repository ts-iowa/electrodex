# Electrodex authoring guide

This guide is for the physicians and educators who write and review Electrodex content. You do not
need to install anything or know how to code: everything can be done on github.com in your browser.

- [How content is organised](#how-content-is-organised)
- [Editing on github.com, step by step](#editing-on-githubcom-step-by-step)
- [Writing a quiz question](#writing-a-quiz-question)
- [Writing an atlas page](#writing-an-atlas-page)
- [Choosing a tracing](#choosing-a-tracing)
- [Reviewing and signing off](#reviewing-and-signing-off)
- [When the automatic check complains](#when-the-automatic-check-complains)
- [Rules that always apply](#rules-that-always-apply)

---

## How content is organised

| What | Where | Format |
|---|---|---|
| The Dex (the numbered list of patterns) | `src/content/dex.yaml` | one line per pattern |
| Atlas pages | `src/content/atlas/<pattern-id>.md` | Markdown with a header block |
| Quiz questions | `src/content/questions/<question-id>.yaml` | one small YAML file per question |
| The EEG report form (review EEGs) | `src/content/report.yaml` | sections of multiple-choice questions |
| Review EEG cases | `src/content/cases/<pattern-id>.yaml` | one per tutorial: history, answer key, guided read |
| Blank templates | `docs/question-template.yaml`, `docs/atlas-template.md` | copy these |

Every atlas page and question points at a Dex entry by its **id** (for example
`posterior-dominant-rhythm` or `wicket-spikes`). The ids are listed in `src/content/dex.yaml`.

**Drafts are not shown to learners.** A Dex tutorial with `reviewed: false` is built into the site so
physicians can review it there, but the Dex lists it only in Physician review mode, the page carries an
"Unreviewed draft" banner and is kept out of search engines. Learners see it once a reviewer signs it
off.

## Editing on github.com, step by step

1. Open the repository: <https://github.com/ts-iowa/electrodex>.
2. Go to the folder (`src/content/questions` or `src/content/atlas`).
3. **To add a file:** click **Add file → Create new file**. Name it after its id
   (`q-wkt-0001.yaml`, or `wicket-spikes.md`). Paste the template and fill it in.
   **To change a file:** open it and click the pencil icon.
4. Click **Commit changes…**, choose **Create a new branch and start a pull request**, and give it a
   short name. Click **Propose changes**, then **Create pull request**.
5. Wait a minute for the **Check** to run at the bottom of the pull request. If something is wrong, it
   tells you what and where in plain English (also shown beside the line in the **Files changed**
   tab). Fix it by editing the file again in the same branch.
6. A maintainer merges the pull request once the check passes and a reviewer has signed off.

## Writing a quiz question

Copy [`docs/question-template.yaml`](question-template.yaml). The fields:

| Field | What to put |
|---|---|
| `id` | `q-` + short pattern code + number, e.g. `q-wkt-0003`. Must match the file name. |
| `version` | Start at `1`. **Increase by one** whenever you change the correct answer, the choices or the tracing, so learners' past results are not silently changed. |
| `tier` | `resident` (RITE / ABPN Neurology style) or `fellow` (ABPN Clinical Neurophysiology style). |
| `modes` | Quiz modes it can appear in: `[name-that-pattern, exam]`. |
| `pattern` | The Dex id of the correct answer. |
| `atlas` | (optional) The Dex id of the atlas page to link in the feedback. |
| `tracing` | What the learner reads; see [Choosing a tracing](#choosing-a-tracing). |
| `stem` | The vignette and question. Keep it short; no patient details. |
| `choices` | 2–5 options with ids `a`–`e`. Exactly one has `correct: true`. **Every wrong option needs a `why_not:`** sentence. |
| `takeaway` | One line (under 160 characters): the thing to remember. |
| `explanation` | A short paragraph: why the answer is right, pointing at what to see on the tracing. |
| `reveal` | (optional) Time spans and channels to highlight on the tracing when feedback is shown. |
| `references` | At least one full citation. |
| `author`, `reviewer`, `reviewed`, `review_date` | See [Reviewing](#reviewing-and-signing-off). |

Feedback is layered: learners see the **takeaway** first, can expand the **explanation** (with the
reveal overlay), then the **why not** notes, then the atlas link and references.

Tips:

- Write distractors that are real look-alikes (the Dex "commonly confused with" lists help).
- Use ACNS terminology (ACNS Guideline 2 electrode names: T7/T8/P7/P8).
- Resident items test recognition of common patterns; fellow items can test subtler features,
  technical points and ACNS wording.

## Writing an atlas page

Each atlas page is a **tutorial** in the Dex with up to five steps. Each step is one scrolling page,
and the outline beside it links to the sections inside it:

1. **Learn**: the summary, the stat block, the objectives, and the whole description (every `## `
   heading of the body, one after another).
2. **See it**: all the labelled example tracings.
3. **Tell apart**: the comparisons, which show the pattern beside a look-alike it is often mistaken
   for, with a table of the differences.
4. **Find it**: the exercises, where the learner clicks the pattern on a tracing.
5. **Check**: a quiz of 1 to 5 questions. When every question is answered the learner can mark the
   tutorial complete; progress is kept in their browser.

A step with nothing in it (no comparisons, say) is left out.

Copy [`docs/atlas-template.md`](atlas-template.md) to `src/content/atlas/<dex-id>.md`. The header block
between the two `---` lines holds the stat block, the objectives, the examples, the comparisons,
the exercises, the quiz and the references. Below it, write the description under these headings, in this order:

`## Definition`, `## Key features`, then any you need (for example `## How to measure it` or
`## The procedure`), `## Clinical significance`, `## Don't confuse with`, `## Pearls & pitfalls`.

Keep the description **clinical**: what the pattern looks like, how to measure and report it, when it
is normal and when it is not, and what it is mistaken for. Leave out physiology (generators,
mechanisms) unless it changes how the EEG is read; one sentence in the definition is enough.

**Terminology and definitions follow the ACNS and the IFCN.** Define the pattern as the IFCN glossary
does (Kane et al. 2017), in your own words, and use the ACNS standardized terminology (Hirsch et al.
2021) for how background features are graded: PDR frequency to the nearest 0.5 Hz, measured more
than 1 s after eye closure, and shown to attenuate with eye opening; mild and marked asymmetry
(under 50 % or 50 % or more of voltage, in a referential montage; 0.5–1 Hz or more than 1 Hz of
frequency). Where sources differ (the beta band is above 13 Hz for the ACNS and 14–30 Hz for the
IFCN; spindles are 11–16 Hz for both the IFCN and the AASM), say so. Cite a guideline only for what
you have read in it.

Ordinary Markdown works: `**bold**`, `*italic*`, lists starting with `- `, and `> ` for a pearl.

Allowed values for `stats.state`: `awake`, `eyes closed`, `eyes open`, `drowsy`, `N1`, `N2`, `N3`,
`REM`, `any`.

### Citations

Number the `references` list in the header from 1, and cite them in the text with `[1]`, `[1, 3]` or
`[2–4]`. On the page each citation becomes a link to the reference, and each step lists its
sources. Cite every factual statement in the description, the "what to notice" points and the quiz
explanations. The check reports a citation that points past the end of the list as a problem, and a
reference that is never cited as a note. Give a DOI or PubMed id in each reference where there is one.

### Examples (See it)

```yaml
examples:
  - title: The PDR with the eyes closed      # the step's heading
    caption: "Relaxed wakefulness, eyes closed."
    scenario: awake-reactivity
    seed: 2101
    start: 3                                 # first second of the figure
    seconds: 10                              # optional, default 10
    montage: longitudinal-bipolar            # optional, default longitudinal-bipolar
    channels: [P3-O1, P4-O2, P7-O1, P8-O2]   # optional, default the first 8 scalp channels
    sensitivity: 7                           # optional, µV/mm, default 7
    lff: 1                                   # optional, Hz, default 1
    hff: 35                                  # optional, Hz, default 35
    marks: auto                              # or a list of marks (below)
    notice:                                  # "What to notice" points, with citations
      - "**Frequency:** about 10 Hz [1]."
```

**Marks** label the pattern on the figure. `marks: auto` draws the signal engine's ground truth for
this page's pattern; add `mark_patterns: [vertex-wave, sleep-spindle]` to show other patterns too. Some
patterns (the PDR, lambda waves, HV slowing) are annotated by the engine in short sample windows, so
the same waves carry on unmarked beside them: for those, write the marks by hand:

```yaml
    marks:
      - { start: 3, end: 13, label: "PDR about 10 Hz", channels: [P3-O1, P4-O2] }
```

`start` and `end` are seconds in the recording, and `channels` are the rows the mark covers (leave it
out for every row). The technologist's notes run under the figure unless you add `notes: false`.

### Comparisons (Tell apart)

Learners misname a pattern most often as its look-alike, so every tutorial should show it beside the
one or two patterns it is most often mistaken for. Each comparison has two tracings, `this` (the
page's pattern) and `that` (the look-alike), and a table of differences:

```yaml
compare:
  - title: "Lambda waves or POSTS?"
    against: posts                           # Dex id of the look-alike; also list it in confused_with
    intro: "Why they are confused, with citations [1]."
    this:
      label: Lambda waves
      caption: "Awake, eyes open, scanning a picture."
      scenario: visual-scanning              # the same figure fields as an example
      seed: 4101
      start: 20
      seconds: 5
      sensitivity: 10
      channels: [Fp1-F7, P3-O1, P7-O1, Fp2-F8, P4-O2, P8-O2]
      marks:
        - { start: 20.5, end: 23.5, label: "Lambda waves", channels: [P3-O1, P7-O1, P4-O2, P8-O2] }
    that:
      label: POSTS
      caption: "N2 sleep."
      scenario: sleep-n2-n3
      seed: 5101
      start: 80
      seconds: 5
      sensitivity: 10
      channels: [Fp1-F7, P3-O1, P7-O1, Fp2-F8, P4-O2, P8-O2]
      marks: auto                            # the engine's ground truth for the look-alike
    differences:                             # at least two rows
      - { feature: "State", this: "Awake, eyes open [3]", that: "Drowsiness and light sleep [3]" }
      - { feature: "Eye channels", this: "A saccade before each wave [2]", that: "No saccades [3]" }
    takeaway: "The one thing to remember [3]."
```

Show both tracings with the **same channels, sensitivity and filters**, so the learner compares like
with like. `marks: auto` marks the page's pattern on `this` and the look-alike on `that`; add
`pattern:` to a side to mark a different engine pattern. Pick features that decide between the two
on a real tracing (state, field, reactivity, duration, what comes before and after), and cite each.

### Exercises (Find it)

```yaml
identify:
  - title: "Your turn: find the mu rhythm"
    prompt: "Click the channels where the mu is blocked."
    scenario: mu-rhythm                      # the same figure fields as an example
    seed: 3108
    start: 57
    find: one                                # one (default) or all: find every one
    target:                                  # optional; without it, the engine's ground truth
      spans:
        - { start: 63, end: 67, label: "Right central mu blocked", channels: [F4-C4, C4-P4] }
    hint: "Shown on request, and after three misses."
    explanation: "Shown when the learner finds it, or asks to be shown [2]."
```

A click counts if it falls within a quarter of a second of a target, on one of its channels. The
notes are hidden in exercises unless you add `notes: true`. Make the target cover every place on the
figure where the pattern can be seen, so a correct click is never marked as a miss.

### Quiz (Check)

```yaml
quiz:
  - stem: "Which hand should move to block a mu rhythm at C4?"
    tracing:                                 # optional figure under the stem (figure fields)
      scenario: mu-rhythm
      seed: 3108
      start: 86
      seconds: 4
    choices:
      - { id: a, text: "The left hand", correct: true }
      - { id: b, text: "The right hand", why_not: "The same-side hand blocks mu only weakly." }
    explanation: "Mu is blocked by movement of the contralateral hand [2]."
```

Write 1 to 5 questions, each with one correct choice and a `why_not` for every other choice. The
learner sees whether they were right, every why-not and the explanation.

Include at least one **look-alike question**: a tracing of the pattern or of a look-alike, with the
wave in question boxed, and the look-alikes among the choices. Label the box `"?"` so it does not give
the answer away (screen readers hear "a boxed wave"):

```yaml
    tracing:
      scenario: sleep-n2-n3
      seed: 5101
      start: 80
      seconds: 4
      marks:
        - { start: 81.93, end: 82.73, label: "?", channels: [P3-O1, P7-O1, P4-O2, P8-O2] }
```

It is often best when the right answer is the look-alike: a POSTS tracing in the lambda tutorial
teaches the learner to check the state before naming the wave.

## Review EEGs (the last step of each tutorial)

Every tutorial ends with a **review EEG**: a full routine recording (wakefulness with eye opening,
hyperventilation, photic stimulation, drowsiness and sleep, as the case needs) that opens in the
Reading Station at `station/?case=<pattern-id>`. The learner marks the waveform of the tutorial (and
the waveforms of tutorials already completed), then fills in a multiple-choice EEG report. Reveal
stays locked until the report is submitted; then each answer is marked, with its teaching note, and
the model report is written out beside the learner's own.

**The report follows ACNS Guideline 7** (Tatum 2016, still the current ACNS reporting guideline):
History, Technical description, EEG description (background, state changes and sleep, activation
procedures, epileptiform discharges, the ECG), Impression and Clinical correlation. Wording follows
it too: the impression opens with normal or abnormal; the clinical correlation states what was and
was not found ("no epileptiform abnormality", "no focal or lateralizing abnormality"), compares with
previous EEGs, and gives no treatment advice and no "clinical correlation is advised". Do not write
"a normal EEG does not exclude epilepsy" in a case or a note. Definitions follow the IFCN glossary
(Kane 2017); discharge incidence uses the ACNS 2021 terms (rare, occasional, frequent, abundant).

**The report grows with the learner.** Each question in `src/content/report.yaml` (or one of its
options) has an `unlock:` list of tutorials: it appears on the report once any of them is complete.
The case's own tutorial always counts as complete. So a learner who has only done the vertex wave
tutorial is asked about the activation procedures, the states recorded and the sleep transients they
know; once they have done the PDR tutorial the background, impression and clinical correlation
questions appear too, until every section is open.

**A case file** (`src/content/cases/<pattern-id>.yaml`) gives:

- `title` and `history`: the clinical vignette, written as a referral would be;
- `summary`: the report's History section, one or two sentences (age, sex, the problem, the
  medications);
- `technical_note`: added to the technical description, which the recording itself starts (length,
  electrodes, ECG): every procedure left out and why ("Hyperventilation was not performed because
  …"), and anything else the reader needs to know about how it was recorded;
- `prior`: the comparison with a previous EEG, when the history mentions one (empty otherwise);
- `recording`: one of the review-case recordings (`case-<pattern-id>`, defined in
  `src/engine/case-scenarios.ts`) and a seed;
- `answers`: for **every** question of the report form, the correct option id (or a list, for "choose
  all that apply"), even for questions that are locked for some learners;
- `notes`: what to notice in this recording, shown with the answer to a question: write one for
  every question where this study teaches something;
- `tour`: the guided read, shown after submitting: four to seven steps, each `at` a place
  (`{ t: seconds }`, `{ pattern: vertex-wave, n: 2 }` for the second example of a waveform, or
  `{ state: n2 }`), with a `title` and a `text` saying what is there and why it matters;
- `pitfalls`: two or three mistakes readers commonly make with this study;
- `find` (optional): how many of a waveform to ask for, instead of the form's default.

The answer key must describe the recording. `tests/unit/review-cases.test.ts` works out what each
recording contains from the signal engine's own ground truth (PDR frequency, procedures done, states
reached, which sleep transients occur, whether HV and photic produced a response) and fails if a key
disagrees, so a changed recording or seed cannot leave a wrong answer behind. It also checks that
every tour step lands in the recording, that sleep deprivation in the history is in the key, and that
every procedure left out has its reason in `technical_note`. Reviewers should still
page through the case in the station before signing it off.

## Choosing a tracing

Tracings come from the Electrodex signal engine. A tracing is fully described by a few numbers, and
the same numbers always give exactly the same tracing:

```yaml
tracing:
  source: synthetic
  scenario: awake-reactivity     # which recording (see below)
  seed: 2101                     # which example of it
  engine_version: 0.1.0          # the engine version you checked it with
  montage: longitudinal-bipolar  # what the learner sees first
  start: 12                      # page start, in seconds
  timebase: 10                   # seconds per page: 10, 15, 20 or 30
```

**To find a good tracing:** open the Reading Station, pick the recording, type a seed (or press
**New example**), page to what you want, and copy the numbers from the page address
(`?scenario=…&seed=…&montage=…&t=…`; `t` is the start).

Recordings available now: `routine-adult` (awake, eye opening, drowsy, N2), `awake-reactivity`
(repeated eye opening and closing), `sleep-n2-n3` (drowsy, N2, N3), `mu-rhythm` (eyes open, with
right- and left-hand movements), `visual-scanning` (scanning a picture, then a blank card: lambda
waves), `photic-stimulation` (10 s flash trains from 1 to 30 Hz, with a Photic channel) and
`hyperventilation` (3 minutes of HV and the recovery). The technologist's notes (eyes open, HV
start, photic rate, hand movements) run along the bottom of the tracing. Normal-variant
recordings arrive later in Phase 1.

Montage ids: `longitudinal-bipolar`, `longitudinal-paired` (the double banana as whole chains by side:
left temporal, right temporal, midline, left parasagittal, right parasagittal, then EKG; left blue,
right red, midline and EKG black), `transverse-bipolar`,
`referential-ear`, `referential-cz`, `average`, `laplacian`. Custom montages live only in the
browser that made them, so a figure cannot use one.

If the engine is updated, the check will note that `engine_version` is older than the site's; a reviewer
should look at the tracing again and then update the number.

## Reviewing and signing off

Every page and question records who wrote it and who reviewed it:

```yaml
author: Jane Doe, MD
reviewer: John Smith, MD
reviewed: true
review_date: 2027-03-14
```

A reviewer signs off by checking the content against the
[review checklist](review-checklist.md), then setting `reviewed: true` with their name and the date
(YYYY-MM-DD). Until then, leave `reviewed: false` and `reviewer: ""`.

Physicians can review the Dex tutorials in the browser with **Physician review mode**: they leave
notes on any part of a tutorial, sign each one off, and export a `.json` file of the whole review
(see [Reviewing in the browser](review-checklist.md#reviewing-in-the-browser-dex-review-mode)).
When you change a tutorial, the parts reviewers can comment on are the elements marked
`data-review-target` in `src/pages/dex/[id].astro`. Keep those names stable (`overview:summary`,
`example-1:figure`, `quiz:q2` …): an exported note finds its place again by them.

## When the automatic check complains

The check runs on every pull request. Messages look like this:

> **Problem** `src/content/questions/q-wkt-0002.yaml` line 4: The tier must be "resident" or "fellow",
> but it says "resdent". Did you mean "resident"?

- **Problems** must be fixed before merging.
- **Notes** (for example "Not reviewed yet") are information only.

Common fixes: indent with spaces (never tabs); put a space after every `:`; wrap text that itself
contains `: ` in quotes; `true`/`false` without quotes; ids must match file names.

Developers can run the same check locally with `npm run validate`.

## Rules that always apply

- **No patient information**, ever: no names, dates, record numbers or screenshots from clinical systems.
- Every factual claim should be supported by the references listed.
- Educational content only: never phrase anything as advice about a specific patient.
- Content is licensed CC BY-NC-SA 4.0; by contributing you agree to license your contribution under it.
