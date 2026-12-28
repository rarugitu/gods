// The rules about the quizzes (docs/CONTENT-FORMAT.md, section 14) that need
// more than the shape of the file: are the pages a question rests on
// approved, does a question name the source it follows where versions differ,
// and does the place of the right option give it away.

import { unapprovedFiles } from "./content-approvals.ts";
import { variantStatements, variantTargets } from "./content-model.ts";
import type { ContentModel } from "./content-model.ts";
import { citesFollowed, statementsOf } from "./content-quiz.ts";
import type { Follows, QuizStatement } from "./content-quiz.ts";
import { collector, quoted } from "./content-rules-core.ts";
import type { Finding, RuleInput } from "./content-rules-core.ts";
import type { Citable } from "./content-schema.ts";

/** With fewer questions than this, one place for every right option is chance. */
const FEWEST_QUESTIONS = 3;

/** True when a statement cites the source, and the work, that a question follows. */
function cites(statement: QuizStatement, follows: Follows): boolean {
  return citesFollowed([statement.citable], follows);
}

/** What tells it differently from a statement: a name for the message, and what it says. */
interface Rival {
  name: string;
  statements: Citable[];
}

/**
 * The versions that stand against a statement. Of a statement of the main
 * version: its variants. Of a statement of a variant: the main version that
 * the variant is `of`, and the other variants of the same thing.
 */
function rivalsOf(model: ContentModel, statement: QuizStatement): Rival[] {
  const page = model.gods.get(statement.page);
  const variants = page?.variants ?? [];
  const own = variants.find((variant) =>
    statement.versions.some(
      (version) =>
        version.id === variant.id &&
        version.statements.some((item) => item.ref === statement.citable.ref),
    ),
  );
  if (page === undefined || own === undefined) {
    return statement.versions.map(({ id, statements }) => ({
      name: `the variant "${id}"`,
      statements,
    }));
  }
  return [
    { name: "the main version", statements: variantTargets(page, own) },
    ...variants
      .filter((variant) => variant.of === own.of && variant.id !== own.id)
      .map((variant) => ({
        name: `the variant "${variant.id}"`,
        statements: variantStatements(page, variant),
      })),
  ];
}

/** The sources a statement cites, each with its work, for a message. */
function citedSources(statement: QuizStatement): string {
  return [
    ...new Set(
      (statement.citable.item.cites ?? []).map((cite) =>
        cite.work === undefined
          ? `source: ${cite.source}`
          : `source: ${cite.source}, work: ${cite.work}`,
      ),
    ),
  ].join("; ");
}

/**
 * Every quiz: the files its questions lead to are approved; a question that
 * rests on one of several versions names the source it follows, that source is
 * one the statement cites, and where it tells another version too, the checker
 * is asked to look at the wording; and the right option does not always
 * stand at the same place, because the site may print the options in the
 * order of the file.
 */
export function quizRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const { model } = input;
  for (const quiz of model.quizzes.values()) {
    for (const { code } of model.languages) {
      const files = unapprovedFiles(model, quiz, code);
      if (files.length === 0) continue;
      // A quiz that is not approved in a language yet may wait for the page.
      if (
        code !== model.defaultLanguage &&
        quiz.approvals?.[code] === undefined
      ) {
        continue;
      }
      const resting = quiz.questions.filter((question) =>
        [...question.about, ...question.from.map((ref) => ref.page)].some(
          (key) => files.includes(key),
        ),
      );
      add(
        "quiz-page-unapproved",
        quiz,
        [],
        `not approved in "${code}", or not with its image: ${quoted(files)}, which ${quoted(resting.map((question) => question.id))} ${resting.length === 1 ? "rests" : "rest"} on; a question rests on approved statements only`,
      );
    }

    quiz.questions.forEach((question, i) => {
      const path = ["questions", i];
      const { follows } = question;
      const statements = statementsOf(quiz, question);
      const differing = statements.filter(
        (statement) => statement.versions.length > 0,
      );
      if (follows === undefined) {
        for (const statement of differing) {
          add(
            "quiz-source",
            quiz,
            path,
            `versions differ on "${statement.page}" "${statement.citable.ref}" (variants: ${quoted(statement.versions.map(({ id }) => id))}): the question "${question.id}" names the source it follows, in its own words and under "follows" (the statement cites ${citedSources(statement)})`,
          );
        }
        return;
      }
      const named = `"${follows.source}"${follows.work === undefined ? "" : `, "${follows.work}"`}`;
      // Where versions differ, every such statement is told by that source;
      // elsewhere it is enough that one of them is.
      const missing = differing.filter(
        (statement) => !cites(statement, follows),
      );
      const strays =
        differing.length > 0
          ? missing
          : statements.some((statement) => cites(statement, follows))
            ? []
            : statements;
      for (const statement of strays) {
        add(
          "quiz-source",
          quiz,
          [...path, "follows"],
          `the question "${question.id}" follows ${named}, which "${statement.page}" "${statement.citable.ref}" does not cite (it cites ${citedSources(statement)})`,
        );
      }
      // A rival counts though it stands in `from` itself: it may be there to
      // carry the explanation.
      const shared = differing
        .filter((statement) => cites(statement, follows))
        .flatMap((statement) =>
          rivalsOf(model, statement)
            .filter((rival) => citesFollowed(rival.statements, follows))
            .map(
              ({ name }) =>
                `${name} against "${statement.page}" "${statement.citable.ref}"`,
            ),
        );
      if (shared.length > 0) {
        add(
          "quiz-source-shared",
          quiz,
          [...path, "follows"],
          `the question "${question.id}" follows ${named}, which is cited for more than one version (${shared.join("; ")}): naming the source does not settle the answer, so the checker sees that the wording fits one version alone`,
        );
      }
    });

    const places = new Set(
      quiz.questions.map((question) =>
        question.options.findIndex((option) => option.right === true),
      ),
    );
    if (quiz.questions.length >= FEWEST_QUESTIONS && places.size === 1) {
      add(
        "quiz-answer-position",
        quiz,
        ["questions"],
        `the right option is number ${([...places][0] ?? 0) + 1} in all ${quiz.questions.length} questions: the site may print the options in the order of the file, so vary the place`,
      );
    }
  }
  return findings;
}
