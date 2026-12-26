---
name: language-check
description: Step 6 of the content chain. A fresh agent with the ear of a Polish editor reads the Polish of a page, its glossary entries and its image record, corrects what is plainly wrong, flags what is to be decided, with a recommendation, and stamps each file. Use after every translation and after every change to a Polish text, before the Polish approval.
---

# Language check

**Arguments:** file keys: `<pantheon>/<god>` and the glossary entries translated with it (`glossary:<id>`), `image:<id>`, `page:<id>`, `data:sources-page`, `data:people` (its Polish names, against the guide's rules and the pages); for a re-check, the ids that changed.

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

4. **Everything a reader sees**, not the sentences alone: names and other spellings, titles, headings, terms, the names of symbols and relatives, every quote as it is shown and every translation of our own. Of an **image record**: open the picture with the Read tool and hold the Polish alt text against it, not only against the English; title, maker, date and credit against the holder's page (`origin`) or, where that turns programs away, the holder's own data service.

5. **The Sources page** (`data:sources-page`, `content/data/sources-page.yaml`): the texts are `title`, `intro`, `notes`, `basis`, and under `languages` and `cells` the translations of the cells of `docs/SOURCES.md`. A translation is held against its cell: the numbers and the names of people stay, the author and the title are those of `content/data/sources.yaml`.

## What you may change

- **Correct** the Polish where it is plainly wrong or plainly foreign and one wording is clearly better. Keep the change small and the meaning exactly that of the English.
- **Flag** (`by: checker`, `lang: pl`, today's date, `status: open`) where two readings can be defended: a short question that stands on its own, with both wordings and **one recommendation**, which the session takes. Be sparing. A matter of taste is neither corrected nor flagged.
- An error in the English is reported, not repaired.

## The stamp

Last of all, when your corrections are in and no flag about the Polish is open:

```
node tools/content/stamp.ts <file key> pl
```

By that you say that you have read all the Polish a reader sees of this file, as it is now, and compared it with the English as it is now. The tool refuses while a text is missing or a flag is open. Then report it: when the session has answered the flags, you or another fresh agent look at the changed places and the answers, and stamp. Whoever changes a Polish text afterwards, the session included, sends it back here. Never write `checked:` by hand.

If the tool refuses because of a format problem in **another file**, another agent is at work there: wait a little and run it again. Never mend a file that is not yours; if the problem stays, report it.

## Boundaries

Only `pl` texts, `shown.pl` and new flags in the files you were given. `checked:` only through the tool. Never an English text, a citation, a stored quote, `check:`, `approvals` or another flag's answer. Scratch work goes into a folder from `mktemp -d`. No commits, no subagents.

## Must pass

The English fingerprints are unchanged; `node tools/content/validate.ts` without problems; `node tools/content/check.ts` with 0 errors, no `approval-stale`, no `verdict-stale`; `node tools/check.ts --only format --only content`.

## Report

Which files are stamped, and why the others are not · a table of every change: id, before, after, why in a few words · the open questions, each in one plain English sentence with your recommendation · your judgement: does it read like good Polish, and which passages are the weakest · what you could not judge.
