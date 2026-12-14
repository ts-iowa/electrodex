# Reviewer checklist

Use this before setting `reviewed: true`. Tick every line; if one fails, leave a comment on the pull
request instead of signing off.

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
