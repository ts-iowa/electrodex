# Electrodex: Master Plan (v0.4)

*Every EEG pattern worth knowing, indexed.*

> v0.4 renames the toolkit **Electrodex** (electrode + index/codex) and adapts the brand ideas to
> it (§5.2, §11). §12 is the decision log.

---

## 1. Vision

A free, static, browser-based EEG learning platform for neurology residents and clinical
neurophysiology fellows that feels like sitting at a real EEG reading station rather than paging
through screenshots.

**The main idea: every EEG on the site is live signal, not a picture.** Learners switch
montages, change sensitivity, filters and timebase, page through and measure, the same way they
would in clinical review software. The quiz, atlas and lessons all use one shared viewer.

Guiding principles

1. **Read, don't memorize.** Each concept is taught by working with a tracing.
2. **Benign before abnormal.** Over-reading normal variants is a common source of EEG
   misdiagnosis, so the first release covers normal EEG and its variants in depth.
3. **Standard language.** Terminology follows ACNS guidelines and the IFCN glossary.
4. **Zero friction.** No login, no install, no tracking. Runs on GitHub Pages; progress stays in the browser.
5. **Clinically credible.** Every page and question carries references and a named reviewer.

---

## 2. Audience & Scope

| Learner | Tier | Needs |
|---|---|---|
| Adult neurology residents | **Resident tier** (RITE / ABPN Neurology style) | Normal EEG, variants, systematic reading, board practice |
| Clinical neurophysiology & epilepsy fellows | **Fellow tier** (ABPN Clinical Neurophysiology style) | Subtle variants, ICU/ACNS terminology, ictal patterns, depth |

- **Adults only.** Pediatric and neonatal EEG are out of scope.
- **Desktop-first.** Phones get a landscape "lite" viewer (fewer channels per screen).

---

## 3. Components

### 3.1 The Reading Station (interactive EEG viewer): the engine everything else uses
- Canvas 2D renderer for 19-channel 10-20 recordings plus EKG/EOG/EMG channels.
- **Montages:** longitudinal bipolar (double banana), transverse bipolar, referential (ipsilateral
  ear, Cz), average reference, Laplacian.
- **Controls:** sensitivity (µV/mm), timebase (10/15/20/30 s per page), LFF/HFF/notch filters,
  page forward/back, channel hide/highlight.
- **Tools:** caliper (frequency & duration), amplitude ruler, annotation pins.
- **Synchronized 10-20 head map:** hovering a channel lights its electrodes; an optional voltage
  map at the cursor shows the field.
- Keyboard shortcuts similar to clinical software (arrows page, +/− sensitivity, M cycles montage).
- **"Reveal" overlay:** highlights the finding with a short label, used by the atlas and by quiz feedback.

### 3.2 Pattern Atlas (reference library)
Each pattern page uses the same template:
- Definition and key features (frequency, morphology, amplitude, field, state, age)
- **Live examples** in the Reading Station with the reveal overlay
- Clinical significance
- **"Don't confuse with…"** side-by-side comparison (e.g., wicket spikes vs. temporal sharp waves)
- Pearls & pitfalls, references, reviewer and review date

**MVP categories (Normal + Variants):**
1. **Normal adult background**: posterior dominant rhythm and reactivity, anterior-posterior
   gradient, beta, mu, lambda, photic driving, hyperventilation response, drowsiness, N1–N3 sleep
   (vertex waves, POSTS, spindles, K-complexes), REM, arousal.
2. **Normal variants / benign patterns**: wicket spikes, benign sporadic sleep spikes (BSSS/BETS),
   14 & 6 Hz positive spikes, 6 Hz phantom spike-and-wave, rhythmic mid-temporal theta of drowsiness
   (RMTD), SREDA, midline theta (Ciganek), breach rhythm, slow and fast alpha variants, alpha
   squeak, hypnagogic hypersynchrony in adults (rare), low-voltage EEG.

Later categories follow in the Phase 2–5 order (artifacts, epileptiform, ICU/ACNS).

### 3.3 Quiz Arena
**MVP modes**

| Mode | What the learner does |
|---|---|
| **Name That Pattern** | Reads a live tracing and identifies the pattern (multiple choice, resident or fellow tier). |
| **Exam Mode** | Timed mixed block (e.g., 20 or 40 items), no feedback until the end, then a full review with score by category and tier. |

**Later modes:** Benign or Not? (normal / variant / artifact / abnormal), Point to It (click the
waveform or the electrode of maximal negativity), Find the Phase Reversal, ACNS Builder, Artifact
Hunter, Case Rounds.

**Feedback (layered):**
1. One-line takeaway ("Wicket spikes: arciform, no after-going slow wave, drowsiness, temporal").
2. Expandable detail paragraph, with the reveal overlay on the trace.
3. "Why not the others?" note for each distractor.
4. Link to the atlas page and the references.

**Engine features:** confidence rating (sure / unsure / guess) to catch *confident errors*;
review queue for missed items; tier and category filters; deep links to single questions for
teaching conferences; question versioning so a correction does not silently change past results.

**MVP bank target: ~150 questions** (about 15 patterns × ~10 varied examples, split across tiers).

### 3.4 Progress dashboard (local)
Accuracy by category and tier, confident-error count, exam history, and a mastery heat-map drawn
on a 10-20 head. Stored in `localStorage`, with JSON export/import so progress can move between
computers. No accounts.

### 3.5 Quick Reference
Printable one-page cards: normal variants table (location, state, frequency, key features,
mimics), normal sleep architecture, band definitions, montage diagrams.

### 3.6 Glossary & Search
Static client-side search across atlas, glossary and lessons (Pagefind).

### 3.7 About / Credits / Disclaimer
Educational-use disclaimer (not for clinical decision-making), data provenance and licenses,
reviewers, references, "report a problem" route.

### 3.8 Later components
- **Fundamentals course**: 10-20 system, montages and polarity (a "phase-reversal playground"
  where the learner drags a dipole and watches the channels respond), filters and sensitivity,
  measuring, a systematic reading checklist, writing the report.
- **Report Trainer**: structured report builder compared with an expert model report.
- **Case Rounds**: clinical vignette, EEG, stepwise questions.

---

## 4. EEG Data Strategy (hybrid)

**A. Synthetic signal engine (in-browser), phases 0–1**
- Generates referential signals for all 19 electrodes from modeled scalp sources (background
  rhythms + pattern "generators" with realistic fields), so every montage is mathematically
  consistent, including phase reversals.
- Each pattern generator has tunable parameters (frequency, amplitude, field, jitter, state) and a
  **seed**, so one pattern can produce many distinct but reproducible quiz examples.
- Background noise model: 1/f spectrum, state-dependent rhythms, occasional benign artifacts for realism.
- Realism is reviewed by the physician reviewers before any pattern goes live.

**B. Real de-identified clips from public datasets, starting in phase 1**
- Openly licensed sources only (candidates: PhysioNet-hosted sets such as the Siena Scalp EEG
  database and CHB-MIT, which is pediatric and therefore only useful for adult-like segments;
  each license to be verified per dataset). The TUH EEG corpus has redistribution limits and is
  not suitable for a public site unless its terms allow it.
- Pipeline: EDF → Python script (MNE) → confirm no identifiers → trim → resample to 256 Hz →
  Int16 binary + JSON metadata (channels, annotations, source, license).
  ~10 s × 21 ch × 256 Hz × 2 bytes ≈ 108 KB per clip.
- Normal variants are rarely labeled in public data, so reviewers mark them by hand; expect real
  examples to grow slowly.
- Institutional clips can be added later if an IRB/privacy approval exists.

---

## 5. Design Direction

### 5.1 Concept: "Acquisition workstation" (revised after Phase 0)
The site looks like mid-90s desktop software, like the review program on an EEG cart: bevelled
grey windows with title bars, menu bars (File, View, Montage, Filters, Help), toolbars, group boxes
and status bars on a dithered desktop, with pixel icons and pixel fonts (Departure Mono for data and
chrome, Pixelify Sans for headings, the system Verdana/Tahoma for running text). Original styling:
no real operating-system logos, names or artwork.

Two chrome skins, following the operating-system light/dark setting until the user picks one:

- **Day shift:** beige chrome, red-pen annotations.
- **Night shift:** dark chrome, amber annotations.

The tracing has its own setting, independent of the skin:

- **Black on white (default for everyone):** black traces on a white background with a faint grey
  grid and red-pen marks.
- **Green on black (chosen by the user):** green traces on black with amber marks.

This replaces the first "Paper + Reading Room" concept (soft cards, serif text, scrolling trace
dividers), which read as a generic modern template.

### 5.2 Signature elements
- **The Dex (from the name):** the atlas is a numbered catalog of EEG patterns, like a field
  guide. Each pattern gets an **entry card**:
  - entry number and short code (e.g., `#014 · WKT` wicket spikes, `#003 · MU` mu rhythm,
    `#021 · PH6` 6 Hz phantom), with a tiny live trace as the card's "portrait";
  - a stat block: frequency, location/field, state (awake, drowsy, N2…), typical age, prevalence;
  - "commonly confused with" links to rival entries, and a significance badge (normal / benign
    variant / artifact / abnormal).
  Entries start **unlogged** (outline only). An entry is **logged** once the learner has
  identified it correctly several times in quizzes, so completing the Electrodex is the
  progress system. Entries are grouped into sections (normal background, sleep, benign variants,
  then artifacts, epileptiform, ICU) that open as phases ship.
  *Style guardrail:* a clinical card-file look in the workstation skins, with no
  game-character or handheld-device imagery, so it never resembles an existing game franchise.
- **Logo:** a cup electrode seen from above, with its lead wire running out as an EEG trace
  that ends in a spike-and-wave, drawn as a 16 × 16 pixel icon (also the favicon); the wordmark is
  set in the pixel monospace channel-label face.
- **Head-map navigation:** an interactive 10-20 head stays as a second way in: click a region to
  see the patterns that live there.
- **Timebase progress bar:** quiz progress drawn as a 1-second tick ruler; exam timer as a sweeping page.
- **Channel-label typography:** pixel monospace labels (`Fp1-F7`) as a motif, with the system
  sans for running text.
- **Region colors:** one color-blind-safe hue per region (frontal, central, temporal, parietal,
  occipital), with light/dark shades for left vs. right, used on the head map, channel labels and
  heat-map.

### 5.3 UX rules
- The viewer stays visible during questions; the question panel is a side rail.
- One-key answers (1–5), Enter to continue, `?` for shortcuts.
- WCAG 2.2 AA contrast, full keyboard navigation, screen-reader text describing each tracing's key finding.
- Fast: static pages, lazy-loaded clips, small JavaScript on first load.

---

## 6. Technical Architecture

- **Framework:** Astro (static output, suited to GitHub Pages) with Preact islands for the viewer
  and quiz, written in TypeScript.
- **Signal engine:** typed arrays, IIR biquad filters and montage math in a Web Worker; Canvas 2D rendering.
- **Content as plain text files, editable by non-coders:**
  - Atlas pages: Markdown with a short header block.
  - Questions: one YAML file per question, with a fill-in template and an authoring guide.
  - Reviewers can edit on github.com in the browser; no local tools needed.
  - CI validates every file (required fields, valid pattern IDs, references present) and reports
    problems in plain English on the pull request.
  - GitHub issue templates for "report a problem with this question" and "propose a new question".
- **Search:** Pagefind index built at deploy time.
- **State:** `localStorage` + JSON export/import. No backend, no analytics.
- **CI/CD:** GitHub Actions → build → deploy to GitHub Pages (public repo, default
  `username.github.io/repo-name` URL).
- **Testing:** Vitest for the signal engine (filters, montage math, generator determinism);
  Playwright smoke tests for the viewer and a quiz run.

```
/src
  /components   Viewer, HeadMap, QuizCard, Caliper, Reveal, ThemeToggle ...
  /engine       generators/, montage.ts, filters.ts, clipLoader.ts
  /content
     /atlas/*.md
     /questions/*.yaml
     /glossary/*.md
  /data/clips/*.bin + *.json
  /pages
/scripts        EDF → clip converter (Python/MNE), content validator
/docs           Authoring guide for reviewers
```

---

## 7. Roadmap

| Phase | Deliverable |
|---|---|
| **0: Foundations** | Design system (both themes), Astro skeleton, Pages deploy, Reading Station v1 (montages, sensitivity, timebase, filters, head map), synthetic engine core (background + sleep), content schema + validator + authoring guide |
| **1: Normal & Variants MVP** | Generators for normal background + ~15 variants; first public-dataset clips; Atlas pages; **Name That Pattern** + **Exam Mode** (resident & fellow tiers); ~150 questions; layered feedback; progress dashboard; quick-reference cards |
| **2: Artifacts** | Artifact generators and clips, atlas pages, Artifact Hunter, Benign or Not? |
| **3: Epileptiform** | Interictal and ictal patterns, Point to It, Find the Phase Reversal |
| **4: ICU / ACNS** | Periodic and rhythmic patterns, IIC, burst suppression, ACNS Builder, Case Rounds |
| **5: Fundamentals course** | Interactive lessons incl. phase-reversal playground; Report Trainer |

---

## 8. Content Quality & Governance
- Every atlas page and question records author, reviewer, review date and references.
- Nothing is published without reviewer sign-off (a `reviewed: true` field the CI checks).
- "Report a problem" link on every question opens a prefilled GitHub issue.
- Primary references: ACNS guidelines (terminology, reporting), IFCN glossary, standard texts
  (e.g., Ebersole's *Current Practice of Clinical EEG*, Tatum's *Handbook of EEG Interpretation*),
  and peer-reviewed papers on benign variants.

## 9. Legal / Ethics
- Educational disclaimer; not a medical device; no clinical decision support.
- Only openly licensed, de-identified data with documented provenance; no PHI ever enters the repo.
- **Licenses:** code under MIT; content under CC BY-NC-SA 4.0; third-party data keeps its own license.
- No analytics, cookies or personal data collection.

## 10. Risks
| Risk | Mitigation |
|---|---|
| Synthetic EEG looks fake to experts | Reviewer realism checks; real clips where available; prefer real clips for fellow-tier exam items |
| Few labeled normal variants in public data | Hand-labeling by reviewers; synthetic fills the gaps |
| Reviewer time is the bottleneck | Batch review checklists; ~150-question target; review status visible in the repo |
| Scope creep | Ship Phase 1 before starting new categories |
| 21-channel traces on phones | Landscape lite mode with channel subsets |

---

## 11. Name: Electrodex

**Why it works:** *electrode* + *index* / *codex*: a complete, numbered catalog of EEG patterns,
read through the electrodes. It is a single coined word, which makes it easier to own in search than
an everyday phrase, and it leads straight to the Dex entry-card atlas and the "log every
pattern" progress system (§5.2).

**Tagline options:** *Every EEG pattern worth knowing, indexed.* · *Log every wave.*

**Checks (2026-12-13):**
- **EEG / medical education:** no app, site or course called Electrodex found.
- **Trademark** (via third-party trademark listings, not USPTO directly): one US registration for
  ELECTRODEX (serial 73776729, Tele-Art Marketing USA), for portable data storage and
  retrieval units, registered 1989 and **cancelled in 1996** (dead). Nothing live found.
  Confirm in USPTO's search before any formal launch.
- **Domains** (a DNS lookup only shows a name is in use, not who owns it):
  electrodex.com is in use; **electrodex.org, .io, .app, .dev, .net and .education** have no DNS
  records and may be available. Not needed for now (default github.io address).
- **Repo:** `ts-iowa/electrodex` (personal account; not created yet) → `https://ts-iowa.github.io/electrodex/`

**Search caveat and mitigation:** search engines currently fill results for "electrodex" with
pages about *Electrode*, a Pokémon. To rank for the name:
- Always write it as one word, **Electrodex**, and pair it with "EEG" in the page title and
  description (e.g., "Electrodex — EEG pattern atlas & quiz").
- Add structured data (schema.org `WebSite` / `LearningResource`) and a sitemap.
- Get links from residency program pages, society resource lists (e.g., the Rutgers EEG
  resources list) and the GitHub repo description.

**Wordplay kept for quiz modes:** Beta Testers (practice), Inkblot (Name That Pattern), Read
Herring (Benign or Not?), Sharpshooter (Point to It), Overreaders Anonymous (common over-calls).

---

## 12. Decision log

| Topic | Decision |
|---|---|
| Audience | Adult neurology residents + clinical neurophysiology/epilepsy fellows |
| Data | Hybrid: synthetic engine + public-dataset clips first; institutional later if approved |
| Viewer | Live, manipulable signal viewer |
| Content authorship | Claude drafts with references; user recruits physician reviewers |
| Visual direction | Retro acquisition-workstation UI (90s desktop software), Day shift + Night shift skins (revised Dec 2026; replaced Paper + Reading Room) |
| Devices | Desktop-first, landscape lite mode on phones |
| MVP scope | Normal background + normal variants |
| Peds / neonatal | Out of scope (adults only) |
| MVP quiz modes | Name That Pattern + Exam Mode |
| Exam style | Both RITE/ABPN Neurology (resident tier) and ABPN Clinical Neurophysiology (fellow tier) |
| Accounts | None; local progress with export/import |
| Hosting | Public repo `ts-iowa/electrodex` on the personal account; site at `ts-iowa.github.io/electrodex` |
| Maintenance | Non-coders edit content as text files on GitHub |
| License | MIT (code) + CC BY-NC-SA 4.0 (content) |
| Next phases | Artifacts → Epileptiform → ICU/ACNS → Fundamentals course |
| MVP bank | ~150 questions |
| Analytics | None |
| Feedback | Layered: takeaway → detail + overlay → distractor notes → references |
| Name | **Electrodex** (repo `electrodex`) |

## 13. Remaining open questions
1. Confirm the Dex entry-card atlas, the "logged" progress system and the electrode logo (§5.2).
2. Should reviewers be credited publicly by name on each page?
3. Exam block lengths and time per item (proposal: 20 or 40 items, 90 s each).
4. Any institutional branding to include or avoid (e.g., a residency program logo)?
