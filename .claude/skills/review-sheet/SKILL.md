---
name: review-sheet
description: Steps 4 and 7 of the content chain. Writes the review sheets of a page and its glossary entries, in English or Polish, and puts the open questions to the owner. Use when the pre-check or the language check has no finding left, and again after every answer or correction.
---

# Review sheet and questions

**Arguments:** `<pantheon>/<god> <language>`: `en` for the claim review, `pl` for the language review.

**Who:** the session the owner talks to. This step cannot be given to an agent, because it ends in a conversation.

**Goal:** a sheet the owner can approve from, covering every file that needs an approval, and as few questions as possible.

## Read

`review/README.md`; `docs/CONTENT-GUIDE.md`, section 15, "4 Review" and "7 Review"; `docs/CONTENT-FORMAT.md`, section 10, "Flags" and "Approvals and fingerprints".

## Before the sheet

- English: `node .claude/skills/draft/measure.ts <pantheon>/<god>` reports no missing and no stale verdict, for the page and for each new entry (`glossary:<id>`). No `not-supported` is left; a `partly` is mended or carries a flag.
- The image is chosen and its id stands in the page (`.claude/skills/find-image/SKILL.md`). The fingerprint covers it, so an image added after the approval makes the approval of the page stale in every language. If there is no image yet, tell the owner so before the review and let the owner choose: wait, or approve twice.
- Polish: the English approval is recorded and valid; the language check has no open note except those for the owner.
- `node tools/content/check.ts`: 0 errors.

## The sheets

```
node tools/content/review-sheet.ts <pantheon>/<god> --lang en
grep -oE '`glossary:[a-z0-9-]+` \| `[a-z]+`' review/gods/<pantheon>/<god>.en.md
```

The second command lists the glossary entries in the approval table of the sheet. **An entry that is new or changed and not in that list is on no sheet**, usually because the page does not link to it. Then have the Drafter link it, or make a sheet of its own:

```
node tools/content/review-sheet.ts <pantheon>/<god> glossary:<id> --lang en
```

An approval covers only what the owner has seen on a sheet. Never let an entry pass with a page whose sheet does not show it.

Read the sheet once as the owner will, above all "Needs your attention". Every line there is either in order as it stands, or a question, or work for the Drafter. Sheets are generated: a mistake is corrected in the content file.

## The questions

Collect the open flags (`node tools/content/check.ts` prints `flag-open`) and the questions of the reports. Then sort them:

1. What the guide, the PRD or an earlier answer settles is not a question. Look through section 17 of the guide and the answered flags: `grep -rh 'answer:' content/`.
2. What the rank of the sources settles is not a question either.
3. What is left goes to the owner, the weightiest first, at most five at a time.

Each question stands on its own, for a reader who has not seen the file, the flag or any report:

- the sentence as it stands now, in full;
- what the book says, in a few of its words, with the work and the passage;
- what is to be decided, in one plain sentence;
- two or three answers, the recommended one first, with the reason in half a sentence.

No ids, field names, verdict words or file paths in the question. For a question about Polish, give the Polish wordings and explain them in English. If the text would change, show the new sentence.

## The answers

1. Write each answer into its flag: `status: resolved`, `answer: "… (owner, <date>)"`. A question that had no flag and settles a rule for later pages is named in the report, so that the guide can be brought up to date with the owner's consent.
2. If the answer changes a sentence, a citation or a quote: `draft` (revision), then `pre-check` for the changed statements, then the sheet again. In Polish: the change, and a look at the sentences around it.
3. Write the sheets again after every change, answers included. `node tools/content/review-sheet.ts <pantheon>/<god> --lang en --check` says whether the sheet on disk is up to date.

## Handing it over

1. Commit the content files and the sheets by path, and push the branch: the owner reads the sheet on GitHub.
2. Keep the hash of that commit. `record-approval` compares the approval with the sheet in it.
3. Tell the owner, in a few lines: the address of the sheet on GitHub (repository, `blob`, branch, path), and of each separate sheet; what is asked, approval of which files in which language; the open questions; and what the approval does not cover. Give an example of the words: "I approve the English page of Odin and its glossary entries."
4. Wait. Silence, a friendly remark or an answer to a question is no approval. When it comes, use `record-approval`.

## Boundaries

This step writes the answers into the flags, and files under `review/`. No text, no citation, no `approvals`. The sheets are never published as an artifact or anywhere outside the repository.
