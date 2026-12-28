// The quizzes: content/quizzes/<id>.yaml (docs/CONTENT-FORMAT.md, section
// 14). One file for each mythology, and files that go across them.
//
// A question carries no citation. It names the statements of the pages that
// its right answer rests on (`from`), and the site takes the notes from
// there. So a question is only as good as those statements: the loader puts
// them next to it (`QuizStatement`), and the verdict on a question covers
// them too (content-fingerprint.ts).
//
// Where versions differ, a question says whose version it asks for
// (`follows`). As far as the data of a page tells that they differ, it is read
// here (`versionsOf`) and asked for by the content check
// (content-rules-quiz.ts). What the data does not tell, a claim that repeats a
// disputed fact or a domain, is put before the checker (`untiedVariants`).

import { z } from "zod";

import {
  ApprovalSchema,
  CheckSchema,
  FlagSchema,
  ID_EXPECTED,
  ID_PATTERN,
  StampSchema,
} from "./content-schema.ts";
import type {
  Citable,
  ContentFile,
  Judged,
  LoadedGodPage,
  LoadedQuiz,
  PathSegment,
  Variant,
} from "./content-schema.ts";
import { docByKey, variantStatements } from "./content-model.ts";
import type { ContentModel, RelationKind } from "./content-model.ts";
import { citables } from "./content-walk.ts";

/** How hard a question is. The site has the words for them. */
export const QUIZ_LEVELS = ["easy", "medium", "hard"] as const;

/** How many options a question may have. */
export const QUIZ_OPTIONS = { least: 3, most: 4 } as const;

const id = z.string().regex(ID_PATTERN, `expected ${ID_EXPECTED}`);
const line = z
  .string()
  .regex(/^[^\n]+$/, "must be one line of text, and not empty");
/** One line of text per language. */
const langLines = z.record(z.string(), line);

export const QuizOptionSchema = z.strictObject({
  /** Unique in the question. */
  id,
  /** Plain text. */
  text: langLines,
  /** On the one right option, and on no other. */
  right: z.literal(true).optional(),
});

export const StatementRefSchema = z.strictObject({
  /** The key of a god or group page, a glossary entry or an introduction. */
  page: line,
  /** A claim, a relative or a symbol by its id, or `domain:<id>`. */
  statement: line,
});

export const FollowsSchema = z.strictObject({
  /** A source that the statement cites. */
  source: id,
  /** The work, where the citation names one. */
  work: id.optional(),
  /** The words of the question that name it to the reader. */
  words: langLines,
});

export const QuestionSchema = z.strictObject({
  id,
  /** The keys of the files it is about: where a reader finds the answer. */
  about: z.array(line).min(1),
  level: z.enum(QUIZ_LEVELS),
  /** The question. May hold inline marks, but no reference. */
  text: langLines,
  options: z.array(QuizOptionSchema).min(1),
  /** Shown after the answer. May hold inline marks. */
  explanation: langLines,
  /** The statements the right answer rests on. */
  from: z.array(StatementRefSchema).min(1),
  /** Whose version the question asks for. Needed where versions differ. */
  follows: FollowsSchema.optional(),
  check: CheckSchema.optional(),
  flags: z.array(FlagSchema).min(1).optional(),
});

export const QuizFileSchema = z.strictObject({
  id,
  /** The mythology the quiz is about; left out for a quiz across several. */
  pantheon: id.optional(),
  questions: z.array(QuestionSchema).min(1),
  flags: z.array(FlagSchema).min(1).optional(),
  checked: z.record(z.string(), StampSchema).optional(),
  approvals: z.record(z.string(), ApprovalSchema).optional(),
});

export type QuizLevel = (typeof QUIZ_LEVELS)[number];
export type QuizOption = z.infer<typeof QuizOptionSchema>;
export type StatementRef = z.infer<typeof StatementRefSchema>;
export type Follows = z.infer<typeof FollowsSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type QuizFile = z.infer<typeof QuizFileSchema>;

/** A variant that makes a statement a matter of versions. */
export interface QuizVersion {
  /** The id of the variant on the page of the statement. */
  id: string;
  /** What the variant says: its claims, and the relatives that belong to it. */
  statements: Citable[];
}

/** A statement that a question rests on, as it stands on its page. */
export interface QuizStatement {
  /** The key of the file it is on. */
  page: string;
  citable: Citable;
  /** The variants of that page that make it a matter of versions (`versionsOf`). */
  versions: QuizVersion[];
}

/** The address of a statement among all content: `testian/testus s1`. */
export function statementAddress(ref: StatementRef): string {
  return `${ref.page} ${ref.statement}`;
}

/** True for a file whose statements a question may rest on. */
export function carriesQuizStatements(doc: ContentFile): boolean {
  return (
    doc.fileType === "god-page" ||
    doc.fileType === "glossary" ||
    (doc.fileType === "plain-page" && doc.subject === "mythology")
  );
}

/** The statements of a file that a question may rest on: what the pre-check has judged against a passage. */
export function quizStatementsOf(doc: ContentFile): Citable[] {
  if (!carriesQuizStatements(doc)) return [];
  return citables(doc).filter(
    (citable) => citable.kind !== "name" && citable.item.cites !== undefined,
  );
}

/**
 * True when a variant gives the god other parents than the one that a
 * statement of the main version names. A god has two at most, so another one
 * stands against those of the main version. A variant that names one, `of` one
 * of the main version, replaces that one and leaves the other as it is; in any
 * other case nothing says which is meant.
 *
 * Relatives of any other kind are open lists: one more of them takes nothing
 * from those of the main version.
 */
function givesOtherParent(
  page: LoadedGodPage,
  variant: Variant,
  citable: Citable,
  relations: readonly RelationKind[],
): boolean {
  if (citable.kind !== "relative" || citable.item.variant !== undefined) {
    return false;
  }
  const { kind } = citable.item;
  // Which kind leads to the parents is said in the data, as in family.ts.
  if (
    !relations.some(
      (relation) =>
        relation.otherParent !== undefined && relation.inverse === kind,
    )
  ) {
    return false;
  }
  const parents = (page.relatives ?? []).filter((item) => item.kind === kind);
  const others = parents.filter((item) => item.variant === variant.id);
  const replacesOne =
    others.length === 1 && parents.some((item) => item.id === variant.of);
  return others.length > 0 && !replacesOne;
}

/**
 * The ids of the variants that a statement of a page is a matter of, as far as
 * the data tells: the variant it belongs to; every variant `of` the statement
 * or of the myth it stands in; and for one of the parents in the main version
 * every variant with others. Empty does not mean that nobody tells it
 * differently: a claim may repeat what a variant of another statement denies
 * (`untiedVariants`).
 */
export function versionsOf(
  doc: ContentFile,
  citable: Citable,
  relations: readonly RelationKind[],
): string[] {
  if (doc.fileType !== "god-page") return [];
  return (doc.variants ?? [])
    .filter(
      (variant) =>
        citable.where === `variant:${variant.id}` ||
        (citable.kind === "relative" && citable.item.variant === variant.id) ||
        citable.ref === variant.of ||
        citable.where === `myth:${variant.of}` ||
        givesOtherParent(doc, variant, citable, relations),
    )
    .map((variant) => variant.id);
}

/** The same variants, each with what it says. */
function quizVersions(
  doc: ContentFile,
  citable: Citable,
  relations: readonly RelationKind[],
): QuizVersion[] {
  if (doc.fileType !== "god-page") return [];
  const ids = versionsOf(doc, citable, relations);
  return (doc.variants ?? [])
    .filter((variant) => ids.includes(variant.id))
    .map((variant) => ({
      id: variant.id,
      statements: variantStatements(doc, variant),
    }));
}

/**
 * The statements that the questions of a quiz rest on, by their address. A
 * reference that leads nowhere has no entry; the format check reports it.
 */
export function findQuizStatements(
  quiz: QuizFile,
  docOf: (key: string) => ContentFile | undefined,
  relations: readonly RelationKind[],
): Record<string, QuizStatement> {
  const found: Record<string, QuizStatement> = {};
  for (const ref of quiz.questions.flatMap((question) => question.from)) {
    const doc = docOf(ref.page);
    if (doc === undefined) continue;
    const citable = quizStatementsOf(doc).find(
      (item) => item.ref === ref.statement,
    );
    if (citable === undefined) continue;
    found[statementAddress(ref)] = {
      page: doc.key,
      citable,
      versions: quizVersions(doc, citable, relations),
    };
  }
  return found;
}

/** The statements a question rests on, as far as they exist, in its order. */
export function statementsOf(
  quiz: LoadedQuiz,
  question: Question,
): QuizStatement[] {
  return question.from
    .map((ref) => quiz.statements[statementAddress(ref)])
    .filter((statement) => statement !== undefined);
}

/** The keys of every file a quiz leads to: those its questions are about and rest on. */
export function filesOfQuiz(quiz: LoadedQuiz): string[] {
  return [
    ...new Set(
      quiz.questions.flatMap((question) => [
        ...question.about,
        ...question.from.map((ref) => ref.page),
      ]),
    ),
  ];
}

/** A question of a quiz, as the pre-check judges it. */
export interface CheckedQuestion {
  kind: "question";
  /** Its id. */
  ref: string;
  where: "questions";
  path: PathSegment[];
  item: Question;
  statements: QuizStatement[];
}

/**
 * Everything of a file that takes a verdict and flags: the questions of a
 * quiz, and of any other file whatever states something.
 */
export function judged(doc: ContentFile): Judged[] {
  if (doc.fileType !== "quiz") return citables(doc);
  return doc.questions.map((item, i) => ({
    kind: "question",
    ref: item.id,
    where: "questions",
    path: ["questions", i],
    item,
    statements: statementsOf(doc, item),
  }));
}

/** A variant on a page of a question that no data ties to the question. */
export interface UntiedVariant {
  /** The key of the page. */
  page: string;
  variant: Variant;
  /** True when it cites the very source and work that the question follows. */
  followed: boolean;
}

/** True when one of the statements cites the source, and the work, that a question follows. */
export function citesFollowed(
  statements: readonly Citable[],
  follows: Follows,
): boolean {
  return statements.some((citable) =>
    (citable.item.cites ?? []).some(
      (cite) => cite.source === follows.source && cite.work === follows.work,
    ),
  );
}

/**
 * The variants of the pages a question rests on that touch none of its
 * statements by the data: `versionsOf` does not name them. Whether one of them
 * makes another option right all the same, only a reader can tell; so the
 * review sheet and `validate.ts --quiz-variants` print them for the checker.
 */
export function untiedVariants(
  model: ContentModel,
  question: CheckedQuestion,
): UntiedVariant[] {
  const { follows } = question.item;
  const pages = new Set(question.statements.map(({ page }) => page));
  return [...pages].flatMap((page) => {
    const doc = docByKey(model, page);
    if (doc?.fileType !== "god-page") return [];
    const tied = question.statements
      .filter((statement) => statement.page === page)
      .flatMap(({ versions }) => versions.map(({ id }) => id));
    return (doc.variants ?? [])
      .filter((variant) => !tied.includes(variant.id))
      .map((variant) => ({
        page,
        variant,
        followed:
          follows !== undefined &&
          citesFollowed(variantStatements(doc, variant), follows),
      }));
  });
}
