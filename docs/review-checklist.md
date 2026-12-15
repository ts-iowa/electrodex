# Reviewer checklist

Use this before setting `reviewed: true`. Tick every line; if one fails, leave a comment on the pull
request instead of signing off.

## Reviewing in the browser (Dex review mode)

Dex tutorials can be reviewed on the site itself, without editing files or opening a pull request.

1. Open the Dex on the live site (or the dev server) and turn on **Physician review mode**, the
   switch at the top of the Dex or under a tutorial's outline. Adding `?review=1` to any Dex address
   does the same; `?review=0` turns it off. Review mode lists the unreviewed draft tutorials, which
   learners do not see, and adds the Review tab.
2. Open a tutorial from its card.
3. Work through each tutorial. A **✎ Note** button sits on every part of the page: each step, the
   summary and objectives, every tracing, comparison table, exercise and quiz question, the
   references and "often confused with". The Review panel beside the tutorial lists the parts of the
   step you are on. Each note has a verdict (Correct, Change, Incorrect, Question), a quote, a
   comment and suggested wording. To quote, select words on the page and press **Use selection**
   (or select them before pressing ✎). Answers, hints and explanations are all shown while
   reviewing; untick **Show every answer** to take the tutorial as a learner would.
4. Give each tutorial a **sign-off**: Ready to publish, Ready after minor edits, or Needs revision,
   with an overall comment.
5. Open the **Review** tab of the Dex to see every note, then press **Export review (.json)**. That
   file is the one to send back. Each note carries the text it was about, a link back to the step
   and, for tracings, a Reading Station link. The file also has the activity log: steps viewed, quiz
   answers and clicks in the find-it exercises. **Readable copy (.md)** is the same review as a
   document to read.

Notes are saved in the browser as you type, and stay there until you export or delete them, so
use the same browser throughout. **Import a review file** merges an export into this browser; the
newer copy of each note wins. Use it to carry on in another browser or to combine reviewers' files.

The export does not change any content. Its notes are applied to the files under
`src/content/atlas/`, and a tutorial is published only when someone sets `reviewed: true` there (below).

## Every item

- [ ] Facts are correct and current, and supported by the listed references.
- [ ] Terminology follows ACNS guidelines and the IFCN glossary (electrode names T7/T8/P7/P8).
- [ ] No patient information of any kind.
- [ ] Wording is clear to the intended tier (resident or fellow).

## Tracing (open it in the Reading Station from the page address)

- [ ] The finding is present where the text says it is.
- [ ] It looks realistic to you in **at least two montages** (e.g. double banana and a referential).
- [ ] Frequency, field, polarity and state match the pattern.
- [ ] Nothing else on the page could reasonably be the "real" answer.

## Questions

- [ ] Exactly one best answer; distractors are plausible look-alikes.
- [ ] Each distractor's `why_not` is accurate.
- [ ] The takeaway is one line and worth remembering.
- [ ] `version` was increased if the answer, choices or tracing changed.

## Atlas pages

- [ ] Stat block values are correct.
- [ ] "Commonly confused with" links point to the right look-alikes.
- [ ] Every heading is present: Definition, Key features, Clinical significance, Don't confuse with,
      Pearls & pitfalls.

When all boxes are ticked, set:

```yaml
reviewer: <Your name, credentials>
reviewed: true
review_date: <YYYY-MM-DD>
```
