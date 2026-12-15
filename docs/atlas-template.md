---
# Electrodex atlas page template: one Dex tutorial.
# Copy to src/content/atlas/<dex-id>.md and replace everything in <angle brackets>.
# See docs/authoring-guide.md, "Writing an atlas page", for every field.
id: <dex-id, e.g. wicket-spikes>
title: <Pattern name>
summary: "<One sentence: what it is and why it matters.>"
significance: <normal | benign-variant | artifact | abnormal>
stats:
  frequency: "<e.g. 6–11 Hz>"
  location: "<e.g. Temporal, independent left and right>"
  state: [<drowsy>, <N1>]
  age: "<e.g. Adults, more often over 30>"
  prevalence: "<e.g. Uncommon>"
confused_with: [<dex-id>, <dex-id>]

objectives:
  - <Recognise ... by its frequency, field and morphology>
  - <Tell it apart from ...>

examples:
  - title: <Example heading>
    caption: "<One or two sentences under the figure>"
    scenario: <routine-adult | awake-reactivity | sleep-n2-n3 | mu-rhythm | visual-scanning | photic-stimulation | hyperventilation>
    seed: <whole number>
    start: <seconds>
    channels: [<channel>, <channel>]
    marks: auto
    notice:
      - "**<Feature>:** <what to look at on this figure> [1]."

compare:
  - title: "<Pattern> or <look-alike>?"
    against: <dex-id of the look-alike, also in confused_with>
    intro: "<Why they are confused> [1]."
    this:
      label: <Pattern name>
      caption: "<State, what is shown>"
      scenario: <scenario>
      seed: <whole number>
      start: <seconds>
      channels: [<channel>, <channel>]
      marks: auto
    that:
      label: <Look-alike name>
      caption: "<State, what is shown>"
      scenario: <scenario>
      seed: <whole number>
      start: <seconds>
      channels: [<the same channels>]
      marks: auto
    differences:
      - { feature: "<e.g. State>", this: "<...> [1]", that: "<...> [1]" }
      - { feature: "<e.g. Field>", this: "<...> [1]", that: "<...> [1]" }
    takeaway: "<The one thing to remember> [1]."

identify:
  - title: "Your turn: find the <pattern>"
    prompt: "<What to click>"
    scenario: <scenario>
    seed: <whole number>
    start: <seconds>
    find: one
    target:
      spans:
        - { start: <seconds>, end: <seconds>, label: "<label>", channels: [<channel>, <channel>] }
    hint: "<Where to look>"
    explanation: "<What it was and why> [1]."

quiz:
  - stem: "<Question>"
    choices:
      - { id: a, text: "<Right answer>", correct: true }
      - { id: b, text: "<Distractor>", why_not: "<Why it is wrong>" }
      - { id: c, text: "<Distractor>", why_not: "<Why it is wrong>" }
    explanation: "<The teaching point> [1]."
  - stem: "<A look-alike question: what is the boxed wave?>"
    tracing:
      scenario: <scenario>
      seed: <whole number>
      start: <seconds>
      seconds: 4
      marks:
        - { start: <seconds>, end: <seconds>, label: "?", channels: [<channel>] }
    choices:
      - { id: a, text: "<This pattern>", why_not: "<...>" }
      - { id: b, text: "<The look-alike>", correct: true }
    explanation: "<What decides between them> [1]."

references:
  - "<Authors. Title. Journal. Year;Volume:pages. doi:...>"
author: <Your name, credentials>
reviewer: ""
reviewed: false
review_date: ""
---

## Definition

<The IFCN glossary definition in your own words, and the ACNS term where there is one [1].>

## Key features

- **Frequency:** <...> [1]
- **Field:** <...>
- **Morphology:** <...>
- **State:** <...>

## Clinical significance

<When it is normal, when it is abnormal, and how to report it. Clinical points only.>

## Don't confuse with

- **<Look-alike>:** <how to tell them apart>

## Pearls & pitfalls

> <One memorable pearl.>

- <Pitfall>
