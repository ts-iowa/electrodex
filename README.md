# Electrodex

*Every EEG pattern worth knowing, indexed.*

Electrodex is a free, browser-based EEG learning site for adult neurology residents and clinical
neurophysiology fellows. Every tracing is live signal: switch montages, change sensitivity, filters and
timebase, and page through, as you would at a real EEG reading station.

**Site:** https://ts-iowa.github.io/electrodex/ · **Plan:** [PLAN.md](PLAN.md)

> Educational use only. Not a medical device and not for clinical decision-making.

## Status

**Phase 0 (foundations)** is built:

- **Reading Station**: canvas viewer for 19-channel 10-20 data with seven montages (double banana,
  a colour-coded double banana with each left channel above its right homologue, transverse,
  ipsilateral ear, Cz, average, Laplacian) and custom montages: bipolar or referential, with your own
  channels, chains, references (ipsilateral, contralateral or linked ears, A1, A2, Cz or any electrode,
  average, Laplacian) and line colours, a builder for referential montages and one-step re-referencing
  (kept in the browser, exportable as JSON), sensitivity, 10/15/20/30 s pages, LFF/HFF/notch
  filters in a Web Worker, keyboard shortcuts, a synchronized 10-20 head map with a voltage field at the
  cursor, a reveal overlay, the page date and time, an FFT spectrogram of the whole recording
  (global, or hemispheric left and right; as wide as the tracing, with the side panels beside it), and a measure box (Measure tool or Shift+drag) that reads
  µV peak-to-peak and the dominant frequency per channel. Reveal marks the ground truth, including the
  PDR's frequency and symmetry and the sleep stage. A spike detector marks candidate spikes (20 to under 70 ms;
  sharp waves are left to the reader) on the tracing, the jump bar and the Marks panel, setting
  aside POSTS, lambda waves and most vertex waves by their morphology (sensitivity low, medium or high; one button, or K, hides them). By default one rail on the left holds the head map
  over the marks, leaving the width to the tracing. Panels (head map, marks, cursor readout) dock in
  a rail on either side or in a strip above or below the tracing, by dragging, the title-bar buttons
  and ⋮ menu, or View → Layout; the rails can be resized by dragging their edge. Built-in layouts, a
  saved "My layout", and Reset interface to go back to the defaults. The menu bar is arranged by
  task (File, Marks, View, Montage, Filters, Help), with a setting's values in a submenu beside its
  current value, and Help → Getting started. Review
  EEGs are read in three steps (Find, Report, Results). Pages can be shared by URL.
- **Synthetic signal engine**: seeded and deterministic; normal awake adult background (PDR with
  reactivity, anterior-posterior gradient, beta, 1/f noise) and sleep (vertex waves, spindles,
  K-complexes, POSTS), the first abnormal pattern (left or right anterior temporal spikes and sharp
  waves, in the "Left temporal spikes" recording), the first rhythmic pattern (left temporal LRDA,
  in the "Left temporal LRDA" recording), and a pattern-generator interface ready for the
  Phase 1 variants.
  See [docs/engine.md](docs/engine.md).
- **Design system**: a mid-90s acquisition-workstation look: bevelled windows, menu bars and status
  bars on a dithered desktop, pixel fonts (Departure Mono, Pixelify Sans) and pixel icons. Two chrome
  skins (Day shift, Night shift) and, separately, two tracing displays: black on white (the default)
  or green on black. WCAG AA colours, colour-blind-safe region colours, reduced-motion support.
- **Content system**: atlas pages in Markdown and one YAML file per question, checked by a validator
  that explains problems in plain English on every pull request. See the
  [authoring guide](docs/authoring-guide.md).
- **The Dex**: the numbered pattern catalogue with entry cards (atlas pages appear once reviewed).

Phase 1 (normal variants, atlas pages, Name That Pattern and Exam Mode quizzes) comes next.

## Contributing content

Physicians and educators can write and review atlas pages and questions directly on github.com, with no
tools to install. Start with the [authoring guide](docs/authoring-guide.md) and the
[review checklist](docs/review-checklist.md). Nothing is published until a physician reviewer signs it off.

## Development

Requires Node.js 22.23 or newer (see `.nvmrc`).

```sh
npm install
npm run dev          # http://localhost:4321/electrodex/
npm test             # unit tests (signal engine)
npm run validate     # content check
npm run build        # content check + static build into dist/
npm run test:e2e     # Playwright smoke test (builds must exist; uses Edge locally)
```

Unreviewed draft tutorials are built everywhere, but the public Dex lists them only in Physician
review mode (the switch at the top of the Dex, or `?review=1`). The dev server, or a build with
`PUBLIC_SHOW_DRAFTS=true`, lists them for everyone.

Deployment: pushing to `main` runs `.github/workflows/deploy.yml`, which builds and publishes to
GitHub Pages (repository setting: *Pages → Source: GitHub Actions*).

## License

- Code: [MIT](LICENSE)
- Content (`src/content/`, `docs/`): [CC BY-NC-SA 4.0](LICENSE-content)
- Third-party data keeps its own license.
