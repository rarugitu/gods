---
name: translate
description: Step 5 of the content chain. Writes the Polish text and the Polish quotes of an approved English page and its glossary entries, without touching the English or its evidence. Use only when the English approval is recorded and valid.
---

# Translate

**Arguments:** `<pantheon>/<god>` and its glossary entries (`glossary:<id>`) that have no Polish text yet. The language is `pl`; another language of `content/data/languages.yaml` works the same way once the guide has rules for it.

**Goal:** Polish that says exactly what the approved English says and reads as if it had been written in Polish.

## Read

1. `CLAUDE.md`; `docs/CONTENT-GUIDE.md`: sections 5, 6, 8, 9, 10 (all of it, if a Polish printing is quoted), 11, 12 and 13, "5 Polish" in section 15, and in section 17 the points on Polish.
2. `docs/CONTENT-FORMAT.md`: sections 3 and 5, and "Approvals and fingerprints" in section 10.
3. A finished page for the choices already made: `content/gods/greek/zeus.yaml`, and the Polish of the glossary entries. Look a name up before you choose a form: `grep -rn '<English name>' content/`. The answers in the flags count as rules: `grep -rh 'answer:' content/`.

## First

```
node tools/content/check.ts --status
node tools/content/validate.ts --fingerprint <file key> en
```

Print the English fingerprint of every file you will write in, and compare it with the one stored under `approvals.en`. If one is missing or differs, stop and report: there is nothing approved to translate.

## Steps

1. Write the `pl` of every text that the file has in `en`: sentences, titles, names of symbols and relatives, terms, and the alt text and titles of the image record if they lack it. A file holds all its Polish or none (format, section 5).
2. One Polish sentence for one English sentence, in the same order, with the same links. Nothing added, dropped, sharpened or softened. Where the English is ambiguous, read the cited passage.
3. The words inside a link stand in the case the sentence needs: `[[greek/hades|Hadesowi]]`.
4. **Names** from section 12 of the guide, declined. For a name outside the list, use the form usual in modern Polish and list it in the report with your reason. Do not name a source you have not seen.
5. **Quotes.** Every quote that the English page shows needs a Polish one:
   - If the sentence already carries a citation of a listed Polish printing, write its `shown.pl.text` by section 10 of the guide: only the spelling changes that section allows, changed names in square brackets, proofread against the page image (`node tools/sources/page-image.ts <volume> <scan page> <file.jpg>`).
   - Otherwise give our own translation on the English quote: `shown.pl: { text: …, ours: true }`.
   - **Never add a citation or a stored quote.** The English fingerprint covers them all, and the English approval would be lost. If you find a fitting Polish printing that the page does not cite, flag it once, with your recommendation, and use our own translation.
6. Read the Polish from start to end without the English, and mend what does not sound Polish. What the language checks found most often:
   - "ona" or "on" after the verb: repeat the name, or write "bogini", "bóg".
   - The subject changes between two sentences and is not named.
   - A phrase at the end belongs to the wrong word ("zjednuje sobie ludzi bez broni").
   - A participle for the English "by …ing": use "by" or "i dzięki temu".
   - The past tense after "mówili, że" for what people believed: use the present.
   - A noun of action as a title ("Powalenie"): use a participle ("Powalony").
   - "jego", "jej", "go", "niego", "tej pary" after the wrong noun: repeat the name or change the subject.
   - "X tells Y that …": "mówi bogu Ra, że …" or "Y słyszy, że …", not "zwraca się do … i mówi".
   - "At one temple": "w jednej świątyni mówiono"; "według" is for people and texts.
   - "of X" that belongs to a whole list stands at its end.

If an English sentence seems wrong, do not mend it in Polish. Translate it as it stands and report it.

## Boundaries

Only `pl` texts, `shown.pl`, and new flags (`by: translator`, `lang: pl`, `status: open`, each with one recommendation, which the session takes) in the files you were given. Never an English text, a citation, a stored quote, `check:`, `checked:`, `approvals`, or the data in `content/data/`: propose better labels in the report. Scratch work goes into a folder from `mktemp -d`. No commits, no subagents. If a host is blocked, say which page you could not proofread; do not work around it.

## Must pass

- **Every English fingerprint is the same as at the start.** This is the proof that the approval still stands.
- `node tools/content/validate.ts`: no problems, and the files are no longer listed as "not written in pl yet".
- `node tools/content/check.ts`: 0 errors, no `approval-stale`, no `verdict-stale`.
- `node tools/check.ts --only format --only content --only unit`

## Report

The whole Polish running text as plain text, to be read in one go · names chosen that are not in the guide · each quote: source, stored words, shown words, what changed, or "ours" · what you were unsure of and why · labels you would change · doubts about the English · the fingerprints before and after, and the results of the checks.
