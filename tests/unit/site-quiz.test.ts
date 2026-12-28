// What the pages of the quizzes show (src/lib/quiz-view.ts) and when a quiz
// is public, on the fixture site of tests/fixtures/.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import { sitePages } from "../../src/lib/pages.ts";
import { quizName, quizPanels, quizView } from "../../src/lib/quiz-view.ts";
import type { QuestionView } from "../../src/lib/quiz-view.ts";
import type { ViewOptions } from "../../src/lib/views.ts";
import { isReady, shortfalls } from "../../src/lib/visibility.ts";
import { loadContent } from "../../tools/lib/content.ts";
import type {
  ContentModel,
  LoadedQuiz,
  ResolvedNode,
} from "../../tools/lib/content.ts";
import { servedImage } from "../../tools/lib/images.ts";
import type { ServedImage } from "../../tools/lib/images.ts";
import type { SiteState } from "../../tools/lib/site.ts";

const model = loadContent(
  join(process.cwd(), "tests", "fixtures", "site-content"),
);
const images = new Map<string, ServedImage>();
for (const image of model.images.values()) {
  images.set(image.id, await servedImage(model, image));
}

const options = (
  state: SiteState,
  lang: string,
  from: ContentModel = model,
): ViewOptions => ({
  model: from,
  state,
  lang,
  words: loadInterfaceTexts(lang).notes,
  images,
});

function quiz(id: string, from: ContentModel = model): LoadedQuiz {
  const found = from.quizzes.get(id);
  assert.ok(found !== undefined, id);
  return found;
}

/** The questions of a quiz as a page shows them, by their ids. */
function questions(
  id: string,
  given: ViewOptions,
): ReadonlyMap<string, QuestionView> {
  const view = quizView(quiz(id, given.model), given, "Quiz");
  return new Map(view.questions.map((question) => [question.id, question]));
}

function question(id: string, given: ViewOptions, name = "testian") {
  const found = questions(name, given).get(`question_${id}`);
  assert.ok(found !== undefined, id);
  return found;
}

const words = (nodes: readonly ResolvedNode[]): string =>
  nodes
    .map((node) =>
      node.type === "link" ? `<${node.text}|${node.link.href}>` : node.text,
    )
    .join("");

const source = (view: QuestionView): string =>
  view.source.map((segment) => segment.text).join("");

test("a question shows its text, its options and one right answer", () => {
  const view = question("q-keeper", options("released", "en"));
  assert.equal(view.level, "hard");
  assert.equal(
    words(view.text),
    "Who keeps the lamp of trials in The Trials of Testor?",
  );
  assert.deepEqual(
    view.options.map((option) => `${option.text}${option.right ? " *" : ""}`),
    ["Testus *", "Testia", "Protos", "Nulla"],
  );
});

test("every question of every quiz has exactly one right option, in every language", () => {
  const content = loadContent(process.cwd());
  // Any picture will do: this is about the words.
  const [picture] = images.values();
  assert.ok(picture !== undefined);
  const any = new Map([...content.images.keys()].map((id) => [id, picture]));
  for (const { code } of content.languages) {
    const given = { ...options("draft", code, content), images: any };
    for (const item of content.quizzes.values()) {
      const view = quizView(item, given, "Quiz");
      assert.equal(view.questions.length, item.questions.length);
      for (const one of view.questions) {
        const where = `${item.key} ${one.id} ${code}`;
        assert.equal(
          one.options.filter((option) => option.right).length,
          1,
          where,
        );
        assert.equal(
          new Set(one.options.map((option) => option.text)).size,
          one.options.length,
          where,
        );
        assert.ok(words(one.explanation) !== "", where);
        assert.ok(source(one) !== "", where);
        assert.ok(one.about.length > 0, where);
      }
    }
  }
});

test("the source of a question is that of the statements it rests on, each passage once", () => {
  const given = options("released", "en");
  // Its two statements cite the same passage.
  const mountain = source(question("q-mountain", given));
  assert.match(mountain, /The Trials/);
  assert.doesNotMatch(mountain, /;|,.*1.*1/);
  // Three books say it: they stand one after the other.
  assert.equal(source(question("q-keeper", given)).split("; ").length, 2);
  assert.notEqual(
    source(question("q-mountain", options("released", "pl"))),
    "",
  );
});

test("a name leads to its page where the build has one, and is plain text elsewhere", () => {
  const explanation = (state: SiteState) =>
    words(question("q-keeper", options(state, "en")).explanation);
  assert.match(explanation("released"), /names Testia instead/);
  assert.match(
    explanation("draft"),
    /names <Testia\|\/en\/testian\/testia\/> instead/,
  );
});

test("a question leads to the pages it is about, with their picture", () => {
  const staff = question("q-staff", options("released", "pl"));
  assert.deepEqual(
    staff.about.map(({ name, path, mythology }) => ({ name, path, mythology })),
    [{ name: "Testus", path: "/pl/testian/testus/", mythology: null }],
  );
  assert.match(staff.about[0]?.image?.src ?? "", /^\/images\/testus-statue\./);
  // An entry of the glossary has its place in the list, and no picture.
  const mountain = question("q-mountain", options("released", "en"));
  assert.deepEqual(
    mountain.about.map(({ name, path, image }) => ({ name, path, image })),
    [
      {
        name: "Mock Mountain",
        path: "/en/glossary/#mock-mountain",
        image: null,
      },
    ],
  );
});

test("a quiz across mythologies says which one a picture is of", () => {
  const [namesake] = questions("mixed", options("draft", "en")).values();
  assert.equal(namesake?.about[0]?.mythology, "Testian mythology");
});

test("a quiz has the name of its mythology", () => {
  const given = options("draft", "pl");
  assert.equal(quizName(quiz("testian"), given, "All"), "Mitologia testyjska");
  assert.equal(quizName(quiz("mixed"), given, "All"), "All");
});

test("the start page has the public quizzes, the one across mythologies last", () => {
  const panels = (state: SiteState) => {
    const page = sitePages(model, state).find(
      (item) => item.path === "/en/quiz/",
    );
    assert.ok(page?.kind === "quizzes");
    return quizPanels(page.quizzes, options(state, "en"), "All mythologies");
  };
  assert.deepEqual(
    panels("released").map(({ name, path, accent, count, draft }) => ({
      name,
      path,
      accent,
      count,
      draft,
    })),
    [
      {
        name: "Testian mythology",
        path: "/en/quiz/testian/",
        accent: "accent-one",
        count: 3,
        draft: false,
      },
    ],
  );
  assert.deepEqual(
    panels("draft").map(({ name, draft }) => [name, draft]),
    [
      ["Testian mythology", false],
      ["All mythologies", true],
    ],
  );
  assert.equal(panels("released")[0]?.pictures.length, 1);
});

test("a quiz is public only when every file it leads to is", () => {
  assert.equal(isReady(model, quiz("testian")), true);
  assert.deepEqual(shortfalls(model, quiz("mixed")), [
    { key: "quiz:mixed", image: false, lang: "pl", state: "unapproved" },
  ]);

  // The picture of a god it asks about loses its approval.
  const statue = model.images.get("testus-statue");
  assert.ok(statue !== undefined);
  const { approvals: _gone, ...record } = statue;
  const without: ContentModel = {
    ...model,
    images: new Map(model.images).set("testus-statue", record),
  };
  assert.equal(isReady(without, quiz("testian")), false);
  assert.ok(
    shortfalls(without, quiz("testian")).some(
      (item) =>
        item.key === "image:testus-statue" && item.through === "testian/testus",
    ),
  );
  const paths = (from: ContentModel, state: SiteState) =>
    sitePages(from, state)
      .map((page) => page.path)
      .filter((path) => path.startsWith("/en/quiz/"));
  assert.deepEqual(paths(model, "released"), [
    "/en/quiz/",
    "/en/quiz/testian/",
  ]);
  // Without a public quiz there is no start page either.
  assert.deepEqual(paths(without, "released"), []);
  assert.deepEqual(paths(without, "draft"), [
    "/en/quiz/",
    "/en/quiz/testian/",
    "/en/quiz/mixed/",
  ]);

  // The page itself is gone.
  const orphan: ContentModel = { ...model, gods: new Map() };
  assert.equal(isReady(orphan, quiz("testian")), false);
});

test("no page prints a quiz that is not public", () => {
  assert.throws(
    () => quizView(quiz("mixed"), options("released", "en"), "Quiz"),
    /quiz:mixed/,
  );
});
