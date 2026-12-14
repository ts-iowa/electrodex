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
| Blank templates | `docs/question-template.yaml`, `docs/atlas-template.md` | copy these |

Every atlas page and question points at a Dex entry by its **id** (for example
`posterior-dominant-rhythm` or `wicket-spikes`). The ids are listed in `src/content/dex.yaml`.

**Drafts are never published.** A file with `reviewed: false` stays in the repository, but the public
site leaves it out until a physician reviewer signs it off.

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

Copy [`docs/atlas-template.md`](atlas-template.md) to `src/content/atlas/<dex-id>.md`. The header block
between the two `---` lines holds the stat block (frequency, location, state, age, prevalence), the
"commonly confused with" ids, live examples and references. Below it, use these headings in this order:

`## Definition`, `## Key features`, `## Clinical significance`, `## Don't confuse with`,
`## Pearls & pitfalls`.

Ordinary Markdown works: `**bold**`, `*italic*`, lists starting with `- `, and `> ` for a pearl.

Allowed values for `stats.state`: `awake`, `eyes closed`, `eyes open`, `drowsy`, `N1`, `N2`, `N3`,
`REM`, `any`.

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

Montage ids: `longitudinal-bipolar`, `transverse-bipolar`, `referential-ear`, `referential-cz`,
`average`, `laplacian`.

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
