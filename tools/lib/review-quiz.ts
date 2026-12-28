// The questions of a quiz on its review sheets (docs/CONTENT-FORMAT.md,
// section 14): in the default language each question with its options, its
// explanation, the statements the right answer rests on, with their passages,
// and the checker's verdict. The sheet in another language sets the texts side
// by side (`quizTexts`).

import {
  QUIZ_LEVELS,
  checkState,
  docByKey,
  inlineToPlain,
  judged,
  statementAddress,
  untiedVariants,
} from "./content.ts";
import type {
  CheckedQuestion,
  ContentModel,
  LangMap,
  LoadedQuiz,
  QuizStatement,
  UntiedVariant,
} from "./content.ts";
import {
  anchor,
  blockQuote,
  code,
  escapeMarkdown,
  link,
} from "./review-markdown.ts";
import {
  ICON,
  flagWords,
  flagsFor,
  gap,
  languageName,
  linkToSheet,
  localWords,
  printedCitation,
  sentence,
  sheetPath,
  statementAnchor,
  statementWords,
} from "./review-parts.ts";
import type { ReviewContext } from "./review-parts.ts";
import { excerpt } from "./content-rules-core.ts";

/** The questions of a quiz, as the checker judges them. */
export function questionsOf(quiz: LoadedQuiz): CheckedQuestion[] {
  return judged(quiz).filter((item) => item.kind === "question");
}

export const questionAnchor = (id: string): string => `q-${id}`;

function questionWords(
  context: ReviewContext,
  quiz: LoadedQuiz,
  value: LangMap,
  lang: string,
): string {
  const text = value[lang];
  return text === undefined
    ? gap(languageName(context.model, lang))
    : sentence(context, quiz, text, lang);
}

/** Where the statement stands with its look-ups: on the sheet of its page. */
function statementLink(
  context: ReviewContext,
  { page, citable }: QuizStatement,
  sheet: string,
  lang: string,
): string {
  const { model } = context;
  const words = `${code(page)} ${code(citable.ref)}`;
  const doc = docByKey(model, page);
  if (doc === undefined) return words;
  const home =
    doc.fileType === "glossary"
      ? docByKey(model, context.glossaryHomes.get(doc.id) ?? page)
      : doc;
  return link(
    words,
    linkToSheet(
      sheet,
      sheetPath(home ?? doc, lang),
      statementAnchor(doc, citable),
    ),
  );
}

function statementLines(
  context: ReviewContext,
  statement: QuizStatement,
  sheet: string,
  lang: string,
): string[] {
  const { model } = context;
  const { citable, page, versions } = statement;
  const doc = docByKey(model, page);
  if (doc === undefined) return [];
  const words = statementWords(
    context,
    { doc, citable, anchor: "", where: "", check: "none", cites: [] },
    lang,
  );
  const lines = [
    `- ${statementLink(context, statement, sheet, lang)}: ${words}`,
  ];
  if (versions.length > 0) {
    lines.push(
      "",
      `  Versions differ here: ${versions.map(({ id }) => code(id)).join(", ")}.`,
    );
  }
  for (const cite of citable.item.cites ?? []) {
    lines.push("", `  ${printedCitation(model, cite, lang)}`);
    for (const quote of cite.quotes ?? []) {
      lines.push("", ...blockQuote(quote.text, "  "));
    }
  }
  lines.push("");
  return lines;
}

/** What an untied variant is about: its title, or the first words of its first claim. */
export function variantWords({ variant }: UntiedVariant, lang: string): string {
  return (
    variant.title?.[lang] ??
    excerpt(inlineToPlain(variant.claims[0]?.text[lang] ?? ""))
  );
}

/** The variants that only the checker can hold against a question. */
function untiedLines(
  context: ReviewContext,
  question: CheckedQuestion,
  lang: string,
): string[] {
  const untied = untiedVariants(context.model, question);
  if (untied.length === 0) return [];
  return [
    "Other variants on these pages, which no script ties to the question. Does one of them make another option right?",
    "",
    ...untied.map(
      (item) =>
        `- ${code(item.page)} ${code(item.variant.id)} (of ${code(item.variant.of)}): ${escapeMarkdown(variantWords(item, lang))}${item.followed ? ` ${ICON.warn} cites the source the question follows` : ""}`,
    ),
    "",
  ];
}

function verdictLine(model: ContentModel, question: CheckedQuestion): string {
  const check = question.item.check;
  if (check === undefined)
    return `${ICON.unknown} **Checker:** no verdict yet.`;
  const icon = {
    supported: ICON.ok,
    partly: ICON.warn,
    "not-supported": ICON.fail,
  };
  const words = {
    supported: "supported",
    partly: "partly supported",
    "not-supported": "not supported",
  };
  const note =
    check.note === undefined
      ? ""
      : ` ${escapeMarkdown(check.note).replace(/\n+/g, " ")}`;
  const stale =
    checkState(model, question) === "stale"
      ? ` ${ICON.warn} **Stale**: the question, or a statement it rests on, changed after this verdict.`
      : "";
  return `${icon[check.verdict]} **Checker: ${words[check.verdict]}** (${check.date}).${note}${stale}`;
}

/** The questions in full, for the claim review. */
export function quizLines(
  context: ReviewContext,
  quiz: LoadedQuiz,
  sheet: string,
  lang: string,
): string[] {
  const { model } = context;
  return questionsOf(quiz).flatMap((question) => {
    const { item } = question;
    const known = new Set(
      question.statements.map(({ page, citable }) =>
        statementAddress({ page, statement: citable.ref }),
      ),
    );
    const lost = item.from.filter((ref) => !known.has(statementAddress(ref)));
    return [
      `### ${anchor(questionAnchor(item.id))}${code(item.id)}`,
      "",
      `<strong>${questionWords(context, quiz, item.text, lang)}</strong>`,
      "",
      ...item.options.map(
        (option) =>
          `- ${option.right === true ? `${ICON.ok} **right** ` : ""}${code(option.id)} ${localWords(model, option.text, lang)}`,
      ),
      "",
      `**Explanation:** ${questionWords(context, quiz, item.explanation, lang)}`,
      "",
      `Level: ${item.level}. About: ${item.about.map((key) => code(key)).join(", ")}.${item.follows === undefined ? "" : ` Follows ${code(item.follows.source)}${item.follows.work === undefined ? "" : ` ${code(item.follows.work)}`}, named by the words "${localWords(model, item.follows.words, lang)}".`}`,
      "",
      "The right answer rests on:",
      "",
      ...question.statements.flatMap((statement) =>
        statementLines(context, statement, sheet, lang),
      ),
      ...lost.flatMap((ref) => [
        `- ${ICON.fail} **No such statement:** ${code(statementAddress(ref))}`,
        "",
      ]),
      ...untiedLines(context, question, lang),
      verdictLine(model, question),
      "",
      ...flagsFor(item.flags, lang, model.defaultLanguage).flatMap((flag) => [
        flagWords(flag),
        "",
      ]),
    ];
  });
}

/** The questions that need attention, the most serious first: a row each. */
export function quizAttention(
  context: ReviewContext,
  quiz: LoadedQuiz,
  lang: string,
): { order: number; cells: string[] }[] {
  const { model } = context;
  return questionsOf(quiz).flatMap((question) => {
    const { item } = question;
    const reasons: { order: number; words: string }[] = [];
    const verdict = item.check?.verdict;
    if (verdict === "not-supported" || verdict === "partly") {
      reasons.push({
        order: verdict === "partly" ? 10 : 0,
        words: verdictLine(model, question),
      });
    } else if (checkState(model, question) === "stale") {
      reasons.push({
        order: 20,
        words: `${ICON.warn} **Verdict stale**: the question, or a statement it rests on, changed after the check`,
      });
    }
    for (const flag of flagsFor(item.flags, lang, model.defaultLanguage)) {
      reasons.push({
        order: flag.status === "open" ? 25 : 90,
        words: flagWords(flag),
      });
    }
    const first = reasons[0];
    if (first === undefined) return [];
    return [
      {
        order: first.order,
        cells: [
          link(code(item.id), `#${questionAnchor(item.id)}`),
          questionWords(context, quiz, item.text, lang),
          reasons.map((reason) => reason.words).join("<br>"),
        ],
      },
    ];
  });
}

/** How the questions are spread over the levels, and the right options over their places. */
export function quizCounts(quiz: LoadedQuiz): string[] {
  const { questions } = quiz;
  const levels = QUIZ_LEVELS.map(
    (level) =>
      `${questions.filter((question) => question.level === level).length} ${level}`,
  );
  const places = questions.map((question) =>
    question.options.findIndex((option) => option.right === true),
  );
  const most = Math.max(...questions.map(({ options }) => options.length));
  const spread = Array.from(
    { length: most },
    (_, i) =>
      `${places.filter((place) => place === i).length} at place ${i + 1}`,
  );
  return [
    `- **Questions:** ${questions.length} (${levels.join(", ")})`,
    `- **The right option stands:** ${spread.join(" · ")}`,
  ];
}

/** Every text of the questions: what it is, and the text in each language. */
export function quizTexts(quiz: LoadedQuiz): {
  what: string;
  value: LangMap;
  rich: boolean;
}[] {
  return quiz.questions.flatMap((question) => [
    { what: `Question ${code(question.id)}`, value: question.text, rich: true },
    ...(question.follows === undefined
      ? []
      : [
          {
            what: "Words that name the source",
            value: question.follows.words,
            rich: false,
          },
        ]),
    ...question.options.map((option) => ({
      what: `Option ${code(option.id)}${option.right === true ? " (right)" : ""}`,
      value: option.text,
      rich: false,
    })),
    { what: "Explanation", value: question.explanation, rich: true },
  ]);
}
