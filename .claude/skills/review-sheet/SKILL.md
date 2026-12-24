---
name: review-sheet
description: Steps 4 and 7 of the content chain. Settles the open flags of a page and its glossary entries by the recommended option, and writes the review sheets in English or Polish, the readable record of what was checked. Use when the pre-check or the language check has no finding left, and again after every answer or correction.
---

# Open flags and review sheet

**Arguments:** `<pantheon>/<god> <language>`: `en` for the claim review, `pl` for the language review.

**Who:** the session.

**Goal:** no open flag, and a sheet on which anyone can see what was checked, for every file that needs an approval. **No question goes to the owner** (standing rule of 2026-12-24; `docs/CONTENT-GUIDE.md`, section 17).

## Read

`review/README.md`; `docs/CONTENT-GUIDE.md`, section 15, "4 Approval" and "7 Approval", and "Standing rule" in section 17; `docs/CONTENT-FORMAT.md`, section 10, "Flags" and "Approvals and fingerprints".

## Before the sheet

- English: `node .claude/skills/draft/measure.ts <pantheon>/<god>` reports no missing and no stale verdict, for the page and for each new entry (`glossary:<id>`). Every verdict is `supported`: a `not-supported` or a `partly` goes back to the Drafter.
- The image is chosen and its id stands in the page (`.claude/skills/find-image/SKILL.md`). The fingerprint covers it, so an image added after the approval makes the approval of the page stale in every language.
- Polish: the English approval is recorded and counts; the language check has been made by a fresh agent.
- `node tools/content/check.ts`: 0 errors.

## The open flags

Collect them (`node tools/content/check.ts` prints `flag-open`), with the questions of the reports. For each:

1. Look whether it is settled already: by the guide and its section 17, the PRD, the rank of the sources, or an earlier answer (`grep -rh 'answer:' content/`). An earlier answer binds: the same question gets the same answer on every page.
2. Otherwise take the recommended option of whoever raised it. If there is none, or if two agents recommend different things, choose the option that claims less and stays closer to the cited passage.
3. Write it into the flag: `status: resolved`, `answer: "<what was decided> (standing rule of the owner, 2026-12-24)"`. The answer says what was decided and why in half a sentence. It never says that the owner decided this point.
4. If the answer changes a sentence, a citation or a quote: `draft` (revision), then `pre-check` for the changed statements. If it changes a Polish text: make the change, then `language-check` for the changed sentences and those around them. Never leave a changed text to your own eye alone.
5. An open flag holds back the stamp. When all flags of a file are answered, the checker that left it unstamped, or another fresh one, looks at the answers and the changes and stamps the file. You never run `stamp.ts` yourself.

**The rule settles choices, not facts.** A statement that its passage does not carry is mended or taken out; no answer makes it supported. An answer that settles a rule for later pages is named in the report and added to the guide.

Four things are still for the owner, because they are no questions of content: a doubt about the copyright rule, a change of the PRD or of the list of sources, an AI-generated image, and the release.

## The sheets

```
node tools/content/review-sheet.ts <pantheon>/<god> --lang en
grep -oE '`glossary:[a-z0-9-]+` \| `[a-z]+`' review/gods/<pantheon>/<god>.en.md
```

The second command lists the glossary entries in the approval table of the sheet. **An entry that is new or changed and not in that list is on no sheet**, usually because the page does not link to it. Then have the Drafter link it, or make a sheet of its own:

```
node tools/content/review-sheet.ts <pantheon>/<god> glossary:<id> --lang en
```

What is approved stands on a sheet. Never let an entry pass with a page whose sheet does not show it.

Read the sheet once from top to bottom, as a reader who doubts every sentence, above all "Needs attention". Every line there is either in order as it stands, or work for the Drafter or the Checker. The top of the sheet says whether the check of this very text is recorded; the section "Approval" says it for every file, and lists what an approval by the checks still lacks. Sheets are generated: a mistake is corrected in the content file.

Write the sheets again after every change, answers included. `node tools/content/review-sheet.ts <pantheon>/<god> --lang en --check` says whether the sheet on disk is up to date.

## Afterwards

Commit the content files and the sheets by path, then go on with `record-approval`. There is nothing to wait for. In the report to the owner, name in a line or two what was settled by the recommended option.

## Boundaries

This step writes the answers into the flags, and files under `review/`. No text, no citation, no verdict, no stamp, no `approvals`. The sheets are never published as an artifact or anywhere outside the repository.
