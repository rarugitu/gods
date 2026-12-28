// What the pages of the quizzes show: the page they start from, and each quiz
// with all its questions, their answers and the sources behind them. The
// script makes the rounds out of that page (public/scripts/quiz.js).
//
// A question has no citation of its own: its source is that of the statements
// its answer rests on (docs/CONTENT-FORMAT.md, section 14).

import {
  docByKey,
  filesOfQuiz,
  pathOf,
  statementsOf,
} from "../../tools/lib/content.ts";
import type {
  Citation,
  ContentFile,
  LoadedQuiz,
  Pantheon,
  Question,
  QuizLevel,
  ResolvedNode,
} from "../../tools/lib/content.ts";
import { PageBuilder, listedImage } from "./views.ts";
import type {
  CitationSegment,
  DraftNotice,
  ListedPage,
  ViewOptions,
} from "./views.ts";
import { isReady } from "./visibility.ts";

/** A page where a reader finds the answer. */
export interface AboutView {
  readonly name: string;
  readonly path: string;
  /** The name of its mythology, in a quiz that goes across several. */
  readonly mythology: string | null;
  readonly image: ListedPage["image"];
}

export interface QuestionView {
  /** The id of its heading in the page. */
  readonly id: string;
  readonly level: QuizLevel;
  readonly text: readonly ResolvedNode[];
  readonly options: readonly {
    readonly text: string;
    readonly right: boolean;
  }[];
  readonly explanation: readonly ResolvedNode[];
  readonly source: readonly CitationSegment[];
  readonly about: readonly AboutView[];
}

export interface QuizView {
  readonly questions: readonly QuestionView[];
  readonly drafts: readonly DraftNotice[];
}

/** A quiz on the page they start from. */
export interface QuizPanel {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  /** The name of its colour; none for a quiz across mythologies. */
  readonly accent: string | undefined;
  readonly count: number;
  /** True when the quiz is not ready for the public site (draft build only). */
  readonly draft: boolean;
  readonly pictures: readonly NonNullable<ListedPage["image"]>[];
}

function pantheonOf(
  { model }: ViewOptions,
  id: string | undefined,
): Pantheon | undefined {
  return model.pantheons.find((item) => item.id === id);
}

/** A quiz has the name of its mythology; `mixed` is the name of one across them. */
export function quizName(
  quiz: LoadedQuiz,
  options: ViewOptions,
  mixed: string,
): string {
  const pantheon = pantheonOf(options, quiz.pantheon);
  return pantheon?.mythology[options.lang] ?? mixed;
}

/**
 * The citations of the statements an answer rests on, each passage once and
 * the passages of one book together, in the order of the statements.
 */
function sourcesOf(quiz: LoadedQuiz, question: Question): Citation[] {
  const books = new Map<string, Map<string, Citation>>();
  for (const { citable } of statementsOf(quiz, question)) {
    for (const cite of citable.item.cites ?? []) {
      const book = JSON.stringify([cite.source, cite.work]);
      const passages = books.get(book) ?? new Map<string, Citation>();
      books.set(book, passages);
      const passage = JSON.stringify(cite.passage);
      if (!passages.has(passage)) passages.set(passage, cite);
    }
  }
  return [...books.values()].flatMap((passages) => [...passages.values()]);
}

/** The pages of a question that this build shows, as links with a picture. */
function aboutOf(
  builder: PageBuilder,
  options: ViewOptions,
  quiz: LoadedQuiz,
  question: Question,
): AboutView[] {
  return question.about.flatMap((key): AboutView[] => {
    const doc = docByKey(options.model, key);
    if (doc === undefined || !builder.isVisible(doc, options.lang)) return [];
    const path = pathOf(doc, options.lang);
    const name = nameOf(builder, doc);
    if (path === null || name === null) return [];
    const god = doc.fileType === "god-page" ? doc : null;
    const pantheon = pantheonOf(options, god?.pantheon);
    return [
      {
        name,
        path,
        mythology:
          quiz.pantheon === undefined && pantheon !== undefined
            ? builder.text(pantheon.mythology)
            : null,
        image: god === null ? null : listedImage(builder, god),
      },
    ];
  });
}

/** The name of a file that a question may be about. */
function nameOf(builder: PageBuilder, doc: ContentFile): string | null {
  switch (doc.fileType) {
    case "god-page":
      return builder.text(doc.name);
    case "glossary":
      return builder.text(doc.term);
    case "plain-page":
      return builder.text(doc.title);
    default:
      return null;
  }
}

/** `title` is the name of the page, for the notice of a draft. */
export function quizView(
  quiz: LoadedQuiz,
  options: ViewOptions,
  title: string,
): QuizView {
  const builder = new PageBuilder(options);
  builder.showable(quiz, title);
  // References in a quiz always name the pantheon.
  const inline = (text: Question["text"]) =>
    builder.inline(builder.text(text), null);
  return {
    questions: quiz.questions.map((question) => ({
      // With a "_", so that no other id of the page can be the same.
      id: `question_${question.id}`,
      level: question.level,
      text: inline(question.text),
      options: question.options.map((option) => ({
        text: builder.text(option.text),
        right: option.right === true,
      })),
      explanation: inline(question.explanation),
      source: builder.shortCitations(sourcesOf(quiz, question)),
      about: aboutOf(builder, options, quiz, question),
    })),
    drafts: builder.drafts,
  };
}

/** How many pictures a panel shows at least, when the quiz has them. */
const PICTURES = 3;

/**
 * The pictures of a panel: of the gods the quiz asks about, one of every
 * mythology first. An AI-generated image would need a label, so there is none.
 */
function picturesOf(
  quiz: LoadedQuiz,
  options: ViewOptions,
): QuizPanel["pictures"] {
  const builder = new PageBuilder(options);
  const found = filesOfQuiz(quiz).flatMap((key) => {
    const doc = docByKey(options.model, key);
    if (doc?.fileType !== "god-page") return [];
    if (!builder.isVisible(doc, options.lang)) return [];
    const image = listedImage(builder, doc);
    return image === null || image.aiGenerated
      ? []
      : [{ pantheon: doc.pantheon, image }];
  });
  const isFirst = (item: (typeof found)[number]): boolean =>
    found.find((other) => other.pantheon === item.pantheon) === item;
  const firsts = found.filter(isFirst);
  return [...firsts, ...found.filter((item) => !isFirst(item))]
    .slice(0, Math.max(PICTURES, firsts.length))
    .map(({ image }) => image);
}

export function quizPanels(
  quizzes: readonly LoadedQuiz[],
  options: ViewOptions,
  mixed: string,
): QuizPanel[] {
  return quizzes.map((quiz) => ({
    id: quiz.id,
    name: quizName(quiz, options, mixed),
    path: pathOf(quiz, options.lang) ?? "",
    accent: pantheonOf(options, quiz.pantheon)?.accent,
    count: quiz.questions.length,
    draft: !isReady(options.model, quiz),
    pictures: picturesOf(quiz, options),
  }));
}
