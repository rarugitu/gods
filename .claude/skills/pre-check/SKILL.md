---
name: pre-check
description: Step 3 of the content chain. A fresh Checker judges every statement of an English page, a glossary entry or a plain page against the cited passages, or an image record against the holder's page and the picture, reads everything else a reader sees, and stamps the file; or checks again what changed. Use after a draft, after an image was stored and after every change to an English text, a citation or a quote.
---

# Pre-check

**Arguments:** file keys: `<pantheon>/<god>` and the glossary entries that go with it (`glossary:<id>`), `image:<id>`, `page:<id>`, `data:sources-page`, `data:people`; for a re-check, the ids to judge.

**Goal:** a verdict on every statement, so strict that the page can be approved on it. **No person reads the page after you:** a page counts as approved once you find every statement supported and the checks pass (`docs/CONTENT-GUIDE.md`, section 17). In doubt, it is `partly`.

## The discipline of the role

- **You see only claims and passages.** Do not open `evidence/`, the Drafter's report or anyone's scratch files. What you know about mythology does not count, neither for a claim nor against it: the question is only what the cited lines say.
- **You do not repair.** No word of a sentence, a citation, a quote or a `shown` form is changed. You record and report.
- **You are a fresh agent, never the Drafter.** If you wrote or revised any of these sentences, or were told what verdicts are expected, stop and say so.

## Read

`CLAUDE.md`; `docs/CONTENT-GUIDE.md`, sections 2, 3, 4.1 or 4.2 (Roman), 5 to 9, 11, 12, and "3 Pre-check" in section 15; `docs/CONTENT-FORMAT.md`, sections 5 and 10. The stored text is explained in `sources/README.md`, "The text file".

```
node .claude/skills/draft/measure.ts <pantheon>/<god>
awk 'BEGIN{RS="\f"} /^\[\[page 88 /' sources/library/<volume>/text.txt
node tools/sources/passages.ts resolve <source> "<address>"
node tools/sources/passages.ts page <volume> <scan page>
node tools/sources/page-image.ts <volume> <scan page> <file.jpg>
node tools/content/validate.ts --check-fingerprint <file key> <id>
```

The first command lists the statements without a verdict and those whose verdict is stale; the `awk` line prints one scan page. Verse is often stored in split columns there, so a quote can look broken: read on before you doubt it. For an entry, give the first command `glossary:<id>`; `node tools/content/check.ts --release` reports `verdict-missing` and `verdict-stale` for all files together, but not an exempt sentence or a sentence about the site without a verdict: `measure.ts` lists those too.

## Each statement

A statement is a sentence, a domain (`domain:<id>`), a symbol or a relative.

1. Read the sentence. Then read the cited passage in its context: enough before and after to know who "he" is, who speaks, and whether the speaker can be believed in the story.
2. Give the verdict.
   - `supported`: the cited lines say all of it, every name, relation, action, number and qualifier, in the same strength.
   - `partly`: they say some of it, or less strongly, or only by implication, or who is meant rests on something outside them. A name that stands only in the chapter heading or in the next stanza is outside them. A pronoun or a title passes if a neighbouring sentence of the page cites the lines of the same scene that name the person; a sentence of the summary and a relative stand alone.
   - `not-supported`: they do not say it, or say something else.

   Every verdict but the first has a `note`: which words are not carried, and what the passage does say.

   A sentence without citations needs a verdict too, for nobody else reads it. An exempt sentence is `supported` when the reason in `exempt` holds and it states nothing about mythology. A sentence about the site (About, privacy) is `supported` when it agrees with `docs/PRD.md`, `docs/PLAN.md` and the site as it is; the note says what you compared it with.

   For a domain, it is enough that the god acts in it or is asked for it in the cited lines; they need not call it his. _(assumed)_

3. Look on purpose for what no script can see:
   - **a wrong line number on the right page**: find the quoted words by the page's own numbering, on the image if the text does not settle it;
   - **another pantheon's name** in running text, bynames and adjectives included;
   - **an altered `shown` quote**: compare it with the stored text word by word, and with the page image where the two differ;
   - **a character's speech told as fact**, a missing attribution (guide, section 5), a variant blended into the main version;
   - **a quote that does not carry the statement**, a citation too wide, or too narrow for its quote;
   - **graphic or softened wording** (guide, section 6), judgement, a cause or motive the lines do not give.
4. By source:
   - `prose-edda`: read the same passage in `juengere-edda` yourself (guide, section 2, rule 7) and flag a disagreement; the verdict is about the cited lines alone. The chapter numbers shift: `.claude/skills/harvest/sources.md` says how;
   - `juengere-edda`: flag any use of Genzmer's stanzas (guide, sections 11 and 17, point 26). The scripts refuse a quote from them, but only you can see a sentence that retells one, or our own translation of one under another quote;
   - `hyginus`, `juengere-edda`: judge from the Latin or the German, and say in the report where your reading is uncertain;
   - a quote marked `fromImage`: read the image. `page-image.ts` does not serve Lelewel's _Edda_: `sources/passages/checks/edda-lelewel.md` says how its images are fetched;
   - an editor's footnote is not the author: it must be cited as `edition-notes`;
   - a citation of a Polish printing without `shown` is there for the Polish page: check its address and its words.

## The page as a whole

The main version follows the highest rank; no fact is told in two ways; the summary and the relatives agree with the text; first mentions are explained; stories are resolved and in the source's order; sentence length, tone, names and word targets follow the guide (all exceeded targets together are one flag on the file); `notKnown` lists nothing the page itself shows to be known.

## What has no verdict

A verdict belongs to a statement. A reader sees more, and nobody reads it after you. Go through all of it:

- the main name, the original form, the other spellings and their language tags; of an entry the term and the kind. A name form without a citation: is it found in a listed source, or in the name map?
- the titles of myths, variants and pages, and the headings: do they say no more than their sentences?
- every quote as it is shown (`shown.en`) against the stored text and the page image, and **every translation of our own** (`ours: true`) against the original words;
- for each variant, whether `of` names the statement it really departs from; the order of sentences, blocks and relatives;
- `notKnown`: is each part listed there really absent from the page, and does nothing on the page contradict it?

What is wrong there becomes a flag on the statement or on the file, with one recommendation.

## An image record

`image:<id>` has no statements. Check instead:

1. **The record against the holder's own page** (`origin`): title, maker, date, institution, credit line, and the licence in the holder's words, for this image. The holder's record names the god. Where the holder's web pages turn programs away, the holder's own data service (the API record of the object) counts as the holder's record; name the address you used. If neither can be reached, say so and do not stamp.
2. **The picture itself:** open the image file with the Read tool. The alt text says what is seen in it, and nothing that is not: count figures and attributes, left and right, material, what is broken off. Then the points of the guide's section 14.
3. A fault becomes a flag on the file (`flags:` of the record) with one recommendation.

## A plain page

`page:<id>`: a page about mythology is judged like a god's page. On a page about the site every sentence is compared with `docs/PRD.md`, `docs/PLAN.md` and the site as it is; so are its title and its headings.

## The Sources page

`data:sources-page` (`content/data/sources-page.yaml`) has no statements and takes no `check:`; your stamp is the only verdict. Read the page whole, as it is printed: `node tools/content/review-sheet.ts data:sources-page --lang en --out <folder>`. Compare every text before and after the list, and every basis, with `docs/SOURCES.md`, `docs/PRD.md` (section 8) and the site as it is. The rows are the cells of `docs/SOURCES.md`; a script compares them, but look whether each basis fits its row. A fault becomes a flag on the file with one recommendation.

## Relatives, and the people without a page

A relative is judged with everything it says: its kind, `ref`, `variant`, `otherParent` (`none` and `unknown` are statements too: look in the cited passage, and at the page of the other parent, before you pass them) and the reason in `oneSided`. `noRelative` of a variant is read with the variant.

`data:people` (`content/data/people.yaml`) holds the relatives who have no page. Each `relatives` entry is a statement about the person it stands under and takes a `check:`. Without a verdict, but read by you: each name against the pages that use it, `is`, and whether `distinct` tells the two of one name apart truly.

## A re-check

Judge only the statements that changed or are new: those you were given, and any other that the first command lists. All other verdicts stand; do not touch them. Judge the present wording before you read the old note. That you suggested a wording is no reason to pass it. Look once more at the page as a whole and at what has no verdict, briefly: what has changed there since the last stamp shows in `git diff`.

## Recording

1. Before you begin, print and keep `node tools/content/validate.ts --fingerprint <file key> en` for each file (`en` is the default language).
2. Write `check:` as in the format's section 10: verdict, note, today's date, and the fingerprint the command prints. It replaces a stale block.
3. A broken rule becomes a flag on the statement, or on the file: `by: checker`, `status: open`, in plain words, with **one recommendation**: the session takes the recommended option. A `partly` needs none: it goes back to the Drafter, and no answer to a flag makes it pass. When the present wording has settled a flag of a Checker, set it to `resolved` and say in `answer` how. Any other flag stays open until the session has answered it.
4. Insert lines; do not rewrite the file with a YAML library, which would reformat it. A note that contains double quotes stands in single quotes; `npx prettier --check <files>` tells.
5. Print the fingerprints again: they must be the same as before. That proves that you changed no text and no evidence.
6. **Last of all, stamp each file you have checked:**

   ```
   node tools/content/stamp.ts <file key> en
   ```

   By that you say that you have read everything a reader of the English sees of this file, as it is now, and stand by it. The tool refuses while a statement is not `supported`, a verdict is missing or stale, or a flag is open. Then there is no stamp yet: report it. When the findings are mended and the flags answered, you or another fresh Checker look at the changes and the answers, and stamp. Never write `checked:` by hand, and never stamp what you have not read.

   If the tool refuses because of a format problem in **another file**, another agent is at work there: wait a little and run it again. Never mend a file that is not yours; if the problem stays, report it.

## Boundaries

Only the content files you were given, and in them only `check:` and `flags:`, and `checked:` through the tool. Never `approvals`. Scratch work goes into a folder from `mktemp -d`. No commits, no subagents.

## Must pass

`node tools/content/validate.ts` without problems; `node tools/content/check.ts` with no error of your making; `measure.ts` reports no missing and no stale verdict. A `not-supported` verdict may be reported: it stays.

## Report

Which files are stamped, and why the others are not · totals: checked, supported, partly, not supported; flags new, resolved, open · a table of every statement that is not plainly supported or carries a flag: id, sentence, verdict, what the passage says, one line of advice for the Drafter · wrong or wide citations, and where you suspect a higher-ranked passage · findings on the whole page · each shown quote and what it was compared with · open questions, each with your recommendation · what you could not check. Do not paste the page.
