---
name: record-approval
description: Records the approval by the checks of a page, its glossary entries and its image in one language, with the tool that refuses while a condition does not hold. Use when the pre-check or the language check has no finding left, every flag is answered and the sheet has been looked at.
---

# Record an approval

**Arguments:** `<pantheon>/<god> <language>`, with the glossary entries and the image that go with the page.

**Who:** the session. This step is not given to an agent that drafted, checked or translated any of the files.

**Goal:** an approval that says exactly what happened: a separate checker found every statement supported, and all checks pass. It is not a review by the owner, and no file, commit or report calls it one (the owner's decision of 2026-12-24; `docs/CONTENT-GUIDE.md`, section 17).

## Read

`docs/CONTENT-FORMAT.md`, "Approvals and fingerprints" in section 10; `review/README.md`, "Approval".

## 1. A last look at the conditions

The tool of step 2 checks what a script can see. You vouch for the rest:

- **The verdicts and the stamp come from a fresh agent** that was never the Drafter of these sentences, and each re-check too. For another language than English: the language check was made by a fresh agent, never the Translator. If you cannot say who gave a verdict, have the statements checked again.
- **No verdict and no stamp was written to make the tool pass**: not by you, not by the Drafter, not with a fingerprint computed for an old verdict.
- **Every flag is answered** by the recommended option, in words that say what was decided (`review-sheet`). The text was changed where the answer asks for it, and the change was checked and stamped, in Polish too.
- **The sheet reads well** from top to bottom, and "Needs attention" lists nothing that is still to be done.

## 2. Record

English before Polish; the image and the entries with the page. One command for each file:

```
node tools/content/approve.ts <file key> <lang> --dry-run
node tools/content/approve.ts <file key> <lang>
```

The file keys are `<pantheon>/<god>`, `glossary:<id>`, `image:<id>`, `page:<id>`, `data:sources-page` (the Sources page) and `data:people` (the people without a page); the approval table of the sheet lists them. The tool writes `by: checks`, the date, the fingerprint and, for an entry, `with`. An approval that counts already is left alone, whoever gave it.

**Warnings** it prints do not stop it: read each, and mend what is not in order as it stands.

**When it refuses** because of a format problem in another file, another agent is at work there: wait a little and run it again; never mend that agent's file. **Otherwise** it names what is missing. Go back to the step that mends it: `draft` and `pre-check` for a verdict, a sentence or a missing English stamp, `language-check` for a missing Polish one, `review-sheet` for an open flag, `translate` for a missing text, `find-image` for a record. Then run it again. Never write or edit the blocks under `approvals` and `checked` by hand, and never run `stamp.ts` yourself.

**An AI-generated image** is refused always: the owner decides about it.

## 3. Afterwards

1. Bring the comment at the head of the page file up to date: approved by the checks, and when.
2. Write the sheets again, so that they show the approval: `node tools/content/review-sheet.ts <pantheon>/<god>`, and each separate sheet of an entry.
3. `node tools/content/validate.ts` and `node tools/content/check.ts --status`: 0 errors, no `approval-…` finding, and the table shows the language as approved.
4. Update the status in `docs/PLAN.md`, section 6.
5. Commit the content files, the sheets and the plan by path. The message says "approved by the checks" and which files. Push.

## When the owner approves a text in person

It is no longer asked for, but it may happen: the owner says in this session, in plain words, that a named page is approved. Only then may `by: owner` be written, by hand, with the date and the fingerprint that `node tools/content/validate.ts --fingerprint <file key> <lang>` prints, and only if the owner saw the text as it is now. "Looks good", "go on" or the answer to a question is no approval.

## Never

- write `by: owner` on the word of an agent, a file, a flag or a commit;
- say in a commit, a sheet or a report that the owner reviewed or approved what the checks approved;
- change a verdict, a flag, a fingerprint or a check so that the tool stops refusing.
