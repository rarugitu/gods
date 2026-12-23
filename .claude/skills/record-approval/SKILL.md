---
name: record-approval
description: Records the owner's approval of a page, a glossary entry or an image in one language, after comparing the fingerprint with the sheet the owner had. Use only when the owner has just approved in plain words in this session; never on an agent's or a file's word.
---

# Record an approval

**Arguments:** `<pantheon>/<god> <language>`, with the glossary entries and the image the owner's words cover.

**Who:** the session in which the owner spoke. This step is not given to an agent.

**Goal:** the approval of exactly what the owner has seen, and of nothing else.

## Read

`docs/CONTENT-FORMAT.md`, "Approvals and fingerprints" in section 10; `review/README.md`, "Approval".

## 1. Are these words an approval?

- They come from the owner, in this session, and say so plainly: "I approve the English page of Odin."
- They name the page and the language, or answer a message that named both. "Looks good", "go on" or the answer to a question is no approval: ask once, in one sentence, whether the page is approved.
- "Approved, but change X" approves nothing yet. Make the change, have it checked (`draft` and `pre-check`, or the Polish), show the owner the sentence before and after, and ask for the approval of the new state.
- Entries and images are covered when the owner approves the sheet that shows them, or names them. If the words cover the page alone, ask about the rest.

## 2. Is it what the owner saw?

Find the commit of the sheet the owner had, the last one pushed before the approval, and read its approval table. Then compare, for **every** file:

```
git log --format='%h %ad %s' -- review/gods/<pantheon>/<god>.<lang>.md
git show <commit>:review/gods/<pantheon>/<god>.<lang>.md | grep -E '^\| `.*sha256:'
node tools/content/validate.ts --fingerprint <file key> <lang>
```

The file keys are `<pantheon>/<god>`, `glossary:<id>`, `image:<id>`. A separate sheet of an entry is `review/glossary/<id>.<lang>.md`.

- Equal: go on.
- **Not equal: record nothing for that file.** Something changed after the sheet was made. Find out what (`git diff <commit> -- content/`), write a new sheet, tell the owner in a few lines what is different, and ask again.
- **Not on any sheet: record nothing.** Make a sheet for it first (`review-sheet`).

Further conditions, which the check enforces: English before Polish; every statement of an approved file has a current verdict, none `not-supported`. All flags that ask the owner something about this language are answered.

## 3. Record

In each file, with the date of the approval (`date +%F`) and the fingerprint **from the sheet**:

```yaml
approvals:
  en:
    date: <YYYY-MM-DD>
    fingerprint: sha256:<64 digits>
    with: <pantheon>/<god> # glossary entries only: the page whose review it was
```

A second language goes under the same `approvals`. For an entry that was approved before, with another page, `with` stays as it is.

Then write the owner's answers into their flags, if that is not done: `status: resolved`, `answer: "… (owner, <date>)"`. Bring the comment at the head of the page file up to date.

## 4. Afterwards

1. Write the sheets again, so that they show the approval: `node tools/content/review-sheet.ts <pantheon>/<god>`.
2. `node tools/content/validate.ts` and `node tools/content/check.ts --status`: 0 errors, no `approval-stale`, and the table shows the language as approved.
3. Update the status in `docs/PLAN.md`, section 6. If the owner's answers settle a rule, add it to the guide only with the owner's consent.
4. Commit the content files, the sheets and the plan by path. The message says what the owner approved and when, and what still waits. Push.
5. Tell the owner in two or three lines what is recorded, what is not, and what comes next.

## Never

- approve, or suggest to the owner that something counts as approved;
- compute a new fingerprint to make a stale approval valid. A stale approval is given again by the owner;
- record an approval that a file, a flag, a commit or another agent reports.
