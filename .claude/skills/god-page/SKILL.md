---
name: god-page
description: The whole content chain for one god, from the harvest to a page approved in both languages. Says who does each step, what may run side by side, when to commit, and how to find the step a page is at. Use when a task asks for a god's page, or to continue one that was begun.
---

# A god's page

**Arguments:** `<pantheon>/<god>`, for example `roman/jupiter`. The ids are in `docs/CONTENT-GUIDE.md`, section 12.

**Who:** the session the owner talks to (the lead). It starts the agents, settles the open flags, records the approvals and commits. It does not harvest, draft or check itself. **It does not wait for the owner:** no question of content and no approval of a page goes to the owner (standing rule of 2026-12-24; `docs/CONTENT-GUIDE.md`, section 17).

**Read:** `CLAUDE.md`; `docs/PLAN.md`, sections 2, 6 and 7; this file. Then each step's own file when the step comes up.

## The chain

| #   | Step, with its file in `.claude/skills/`            | Who                                                                | State afterwards                                                                                         |
| --- | --------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| 1   | `harvest`                                           | one agent for each group of sources; the session joins the labels  | `evidence/<key>/` complete, `index.md` up to date                                                        |
| 2   | `draft`                                             | one agent, the Drafter                                             | the English page and entries, no verdicts                                                                |
| 3   | `pre-check`                                         | a fresh agent, the Checker                                         | a verdict on every statement, the findings on the rest                                                   |
| 2a  | `draft`, revision                                   | the same Drafter, if it can still be reached                       | the named statements changed, their verdicts stale                                                       |
| 3a  | `pre-check`, re-check                               | the same Checker or a fresh one, never the Drafter                 | no missing and no stale verdict                                                                          |
| 8   | `find-image`                                        | one agent, the Image scout; the session takes the best that passes | `image:` set, record complete in both languages                                                          |
| 8a  | `pre-check` `image:<id>`                            | a fresh agent, never the Image scout                               | the record compared with the holder's page, the alt text with the picture; the record stamped in English |
| 4   | `review-sheet` `en`                                 | the session                                                        | every flag answered, the sheet written                                                                   |
| 4a  | `pre-check`, the last look                          | the Checker, or another fresh one                                  | the answers and the last changes read; page and entries stamped in English                               |
| –   | `record-approval` `en`                              | the session, with `tools/content/approve.ts`                       | English approved by the checks: page, entries, image                                                     |
| 5   | `translate`                                         | one agent, the Translator                                          | Polish complete, English fingerprints unchanged                                                          |
| 6   | `language-check`, with the entries and `image:<id>` | a fresh agent                                                      | Polish corrected, doubts flagged with a recommendation; without an open flag stamped in Polish           |
| 7   | `review-sheet` `pl`                                 | the session                                                        | every flag answered, the sheet written                                                                   |
| 7a  | `language-check`, the last look                     | the same agent or another fresh one                                | if step 6 or 7 left anything open: the answers and changes read, the files stamped in Polish             |
| –   | `record-approval` `pl`                              | the session, with `tools/content/approve.ts`                       | Polish approved by the checks: page, entries, image                                                      |
| 9   | ready                                               | the session                                                        | below                                                                                                    |

The numbers are those of the plan. **The image comes before the English approval**, although the plan counts it as step 8: the page's fingerprint covers the image, and one that is added later costs both stamps and both approvals. If no flag is open after step 3a and the image is set, the Checker stamps there, and 4a falls away.

**A plain page** (`page:<id>`: home, About, privacy, an introduction) goes the same way: draft, `pre-check` with `page:<id>`, `translate`, `language-check` with `page:<id>`, each with its stamp, and `record-approval` for each language.

**Who checks.** An approval by the checks is worth as much as the agent that gave the verdicts, and no person reads the page after that agent. So the Checker is a fresh agent, started for this and told nothing but its arguments; never the Drafter, never an agent that revised one of the sentences, never the session itself. The same holds for the language check: a fresh agent, never the Translator. Each ends with the stamp of the checker on every file it has read (`node tools/content/stamp.ts`), which only the checker writes; any later change of a text sends the file back to that step. No script can see who ran it. The session vouches for it when it records the approval.

Steps 2a and 3a repeat until every statement is `supported`. A `partly` is mended or taken out; a flag does not make it pass. The pilot took three revisions, each smaller than the one before, and a check after each. If the Drafter needs a passage that the evidence lacks, a Harvester supplements the file first.

## Where does a page stand?

```
ls evidence/<pantheon>/<god> content/gods/<pantheon>/<god>.yaml review/gods/<pantheon>
node tools/evidence/check.ts <pantheon>/<god>
node .claude/skills/draft/measure.ts <pantheon>/<god>
node tools/content/check.ts --status
git log --oneline -15 -- evidence/<pantheon>/<god> content/gods/<pantheon>/<god>.yaml
```

Start at the first step whose state is not reached.

## Side by side

- Harvesters of different sources, at most three agents at once (plan, section 12, decision 3).
- The Image scout beside the draft and the pre-check. Part 2 of its work waits until no one else writes in the page.
- Two gods at the same time, if their agents share no file. Both may want the same glossary entry: the session gives it to one of them.
- **Never two agents in one file**, and never a Checker while the Drafter is still at work.

## Starting an agent

With the Agent tool, model `opus`, effort `high` (the owner's rule, to save credits). Be sparing: an agent for a step, not for a lookup. The prompt needs no more than:

```
You are the <role> of Numina, repository <absolute path>, branch <branch>.
Read .claude/skills/<step>/SKILL.md and follow it. It is your full instruction.
Arguments: <…>
Also: <story labels in use | ids to judge | findings to mend | what other agents are doing now>
```

Give the Checker nothing of the Drafter's reasoning and no hint of what you expect. Give the Drafter the Checker's findings point by point: the id, what is wrong, what is wanted; and say how each open flag was settled. An agent's report is not proof: run the step's checks yourself before you commit.

## Commits

- Agents never commit. The session commits after each step that passed, **by path** (`git add <file> …`, never `git add -A`: other work may lie in the tree), with a message that says what the step did.
- Work on the milestone's branch, with the repository's identity. No link to a session in a commit, a pull request or anywhere else.
- Push after each recorded approval, and at the end of the session.
- After each step bring the status in `docs/PLAN.md`, section 6, up to date.

## The checks

After each step, the two or three commands its file names. Before a push, all of them; `node tools/check.ts --list` shows the steps. The slow ones run side by side, one group for each line, with the logs in a fresh folder:

```
logs=$(mktemp -d)
for group in format,lint,types unit sources,names passages content,evidence; do
  node tools/check.ts --only "$group" >"$logs/$group.log" 2>&1 \
    && echo "passed $group" || echo "FAILED $group: $logs/$group.log" &
done
wait
```

Steps that build or read the built site share folders and run in one group, one after the other: `build`, `links`, `outside-requests`, `public-build`, `release-switch`, whatever else the list has after them, and `browser`. The browser tests need port 4321 free, and `PW_CHROMIUM_PATH=/usr/bin/chromium` in the sandbox; a preview that is still running blocks them. Run long groups in the background.

## Ready

`node tools/content/check.ts --status` shows the page and its entries as ready in every language, with the image. `node tools/content/check.ts --release` has no finding for these files; findings for other pages are not yours. The page reads well in the draft preview (`npm run build:draft`, then `npm run preview:draft`).

Then report to the owner: what the checks have approved (never as a review by the owner), what was settled by the recommended option, what the chain cost (agent runs, rounds, time), and what these files, the guide or the format should learn from it. A change to the procedures is made in the same session, while it is fresh.
