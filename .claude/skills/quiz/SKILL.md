---
name: quiz
description: The chain for the quiz questions of one mythology, or of the mixed quiz, from the English draft to a file approved in both languages. Says what the writer, the checker, the translator and the language checker each do. Use to write, check or translate quiz questions, or to bring them up to date after a page has changed.
---

# Quiz

**Arguments:** `quiz:<id>` and the step: `write`, `check`, `translate` or `language-check`. For a repeat, the ids of the questions.

**Read:** `CLAUDE.md`; `docs/CONTENT-GUIDE.md`, sections 5, 6, 8 and 18; `docs/CONTENT-FORMAT.md`, section 14, and section 10 for verdicts, flags and stamps.

**The chain:** write (English) · check · revise and check again until every question is `supported` · the session settles the flags and records the English approval · translate · language check · the session records the Polish approval. Each step is a fresh agent; the one who revises is the writer. Nobody but the session commits.

## Write

You write `content/quizzes/<id>.yaml`, English only, without verdict, stamp or approval.

1. Read every page the quiz is about, whole: `content/gods/<pantheon>/*.yaml`. For the mixed quiz, the pages with a relative of the kind `counterpart` first. The pages are your only source: not `evidence/`, not `sources/`, not memory.
2. Spread the questions over the pages: every god gets at least one, none more than four. A third for each level. Vary what is asked: who, what, where, how a story goes, whose child, which attribute.
3. For each question find the statement first, put it into `from`, then ask for what it says.
4. Rule out each wrong option by the pages. Search them all for its name (`grep -rn`), because a god on another page may have the same symbol, child or deed.
5. Look at the variants of the page: where one touches the statement, name the source and fill `follows`.
6. Vary the place of the right option. Give ids that say what is asked (`thor-hammer-maker`).
7. Write a line for each question into your report: id, and for each wrong option the statement or the term that rules it out. It does not go to the checker.

Must pass: `node tools/content/validate.ts`, and no error for your file in `node tools/content/check.ts --after-release`.

## Check

You are a fresh agent and never the writer. You see the quiz and the pages, not the writer's report. You change no word.

1. For each question open the pages in `about` and the statements in `from`, and go through the checklist at the end of section 18 of the guide. Answer the question yourself from the page before you look at which option is marked right.
2. Search all pages, not only those in `about`, for each wrong option.
3. Run `node tools/content/validate.ts --quiz-variants quiz:<id>` (with a question id for one question). It lists, for each question, the variants of its pages that no script ties to it: a variant may deny a fact that the page repeats in another sentence. Open each one that could touch the answer, and see that no other option is right by it. Then run `node tools/content/check.ts --after-release`: where it warns `quiz-source-shared` for your file, the followed book tells both versions, and the wording must fit one alone. A question that fails either is `partly`.
4. Give the verdict with the fingerprint that `validate.ts --check-fingerprint quiz:<id> <question id>` prints. In doubt it is `partly`, with a note that says what is wrong and what is wanted.
5. Read the file as a whole: two questions that answer each other, one god too often, levels out of balance, the right option at the same place. Such a doubt is a flag, with a recommendation.
6. When every question is `supported` and no flag is open: `node tools/content/stamp.ts quiz:<id> en`, your last act.

## Translate

You add the Polish to every question, option, explanation and `follows.words`, and change no English and nothing else. Read section 13 of the guide, and take every name as the Polish pages have it. Options fit the question in case, gender and number, and no ending gives the answer away. The English verdicts must still be current afterwards.

## Language check

You are a fresh agent and never the translator. Do as `.claude/skills/language-check/SKILL.md` says, for the file `quiz:<id>`: the Polish says what the English says, reads as Polish, and gives no answer away. Correct what is plainly wrong, flag what is to be decided, and stamp `pl` last.

## The session

`node tools/content/review-sheet.ts quiz:<id>`, then `node tools/content/approve.ts quiz:<id> <language>`. When a page changes, `node tools/content/check.ts` names the questions that went stale: they go back to Check. When a page gains or changes a variant, that is not enough: `node tools/content/validate.ts --quiz-variants quiz:<id>` lists it under the questions that rest on the page, and a checker reads those again.
