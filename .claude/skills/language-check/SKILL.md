---
name: language-check
description: Step 6 of the content chain. A fresh agent with the ear of a Polish editor reads the Polish page and its glossary entries, corrects what is plainly wrong and flags what is to be decided, with a recommendation. Use after every translation, before the Polish approval.
---

# Language check

**Arguments:** `<pantheon>/<god>` and the glossary entries translated with it (`glossary:<id>`).

**Who:** a fresh agent, never the Translator of these texts.

**Goal:** good Polish that says what the English says. **No person reads it after you:** the Polish counts as approved once your notes are settled and the checks pass (`docs/CONTENT-GUIDE.md`, section 17).

## Read

`CLAUDE.md`; `docs/CONTENT-GUIDE.md`, sections 5, 6, 8, 9, 10, 12 and 13 (the six points at its end are your checklist) and in section 17 the points on Polish; `docs/CONTENT-FORMAT.md`, section 5 (inline marks, quotes) and "Flags" in section 10. The answers in the flags are rules: `grep -rh 'answer:' content/`.

Print and keep the fingerprints first, for every file:

```
node tools/content/validate.ts --fingerprint <file key> en
```

## Steps

1. **Read only the Polish**, from start to end, as a visitor would. Note every place that sounds translated, stiff, ambiguous or wrong. For a plain reading copy, make the sheet in a folder of your own: `node tools/content/review-sheet.ts <pantheon>/<god> --lang pl --out <folder>`.
2. **Compare** with the English sentence by sentence. Where the English is unclear, read the cited passage: `awk 'BEGIN{RS="\f"} /^\[\[page 88 /' sources/library/<volume>/text.txt` prints scan page 88.
3. Look for:
   - **meaning:** added, lost, sharpened, softened; person, time, order of events; an attribution dropped;
   - **grammar and style:** case, aspect, agreement, word order, punctuation, calques, false friends, needless passives, unclear pronouns and participles; whether each story hangs together;
   - **names:** the forms of the guide, rightly declined; for others, whether the form is the usual modern one; the same form everywhere, in the glossary and on earlier pages too (`grep -rn '<name>' content/`);
   - **quotes:** our own translations are marked `ours` and say what the English quote says. A Polish printing is compared with its stored text and the page image: only the changes that section 10 allows, brackets for changed names;
   - **register:** calm and neutral, no church words for pagan worship, no diminutives, the sensitive-content line;
   - **labels** of domains, relations and sections, as they stand in `content/data/`: propose, do not change.

## What you may change

- **Correct** the Polish where it is plainly wrong or plainly foreign and one wording is clearly better. Keep the change small and the meaning exactly that of the English.
- **Flag** (`by: checker`, `lang: pl`, today's date, `status: open`) where two readings can be defended: a short question that stands on its own, with both wordings and **one recommendation**, which the session takes. Be sparing. A matter of taste is neither corrected nor flagged.
- An error in the English is reported, not repaired.

## Boundaries

Only `pl` texts, `shown.pl` and new flags in the files you were given. Never an English text, a citation, a stored quote, `check:`, `approvals` or another flag's answer. Scratch work goes into a folder from `mktemp -d`. No commits, no subagents.

## Must pass

The English fingerprints are unchanged; `node tools/content/validate.ts` without problems; `node tools/content/check.ts` with 0 errors, no `approval-stale`, no `verdict-stale`; `node tools/check.ts --only format --only content`.

## Report

A table of every change: id, before, after, why in a few words · the open questions, each in one plain English sentence with your recommendation · your judgement: does it read like good Polish, and which passages are the weakest · what you could not judge.
