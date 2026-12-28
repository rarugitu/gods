// The rule for what a build shows (src/lib/visibility.ts), the list of
// pages made with it (src/lib/pages.ts) and the refusals of a build
// (src/lib/site-content.ts), on the fixture site of tests/fixtures/.
import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { sitePages, versionsOf } from "../../src/lib/pages.ts";
import { loadSiteContent } from "../../src/lib/site-content.ts";
import {
  isReady,
  languageState,
  shortfalls,
  shownImages,
  staleApprovals,
  unmetApprovals,
  visibility,
} from "../../src/lib/visibility.ts";
import {
  allFiles,
  docByKey,
  isPublishable,
  loadContent,
  publicVisibility,
  resolveRef,
} from "../../tools/lib/content.ts";
import type { ContentFile, ContentModel } from "../../tools/lib/content.ts";
import type { BuildSettings, SiteState } from "../../tools/lib/site.ts";

const FIXTURE = join(process.cwd(), "tests", "fixtures", "site-content");
const OVERLAY = join(process.cwd(), "tests", "fixtures", "site-content-stale");

const model = loadContent(FIXTURE);
const doc = (key: string, from: ContentModel = model): ContentFile => {
  const found = docByKey(from, key);
  assert.ok(found !== undefined, `the fixture has no ${key}`);
  return found;
};

const temporary: string[] = [];
after(() => {
  for (const directory of temporary) {
    rmSync(directory, { recursive: true, force: true });
  }
});

/** A copy of the fixture with the stale page laid over it. */
function staleRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "numina-stale-"));
  temporary.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  cpSync(OVERLAY, root, { recursive: true });
  return root;
}

const settings = (
  state: SiteState,
  contentRoot: string = FIXTURE,
): BuildSettings => ({
  mode: state === "draft" ? "draft" : "public",
  released: state === "released",
  state,
  contentRoot,
  overrides: [],
});

const READY = [
  "testian/sample-sisters",
  "testian/testus",
  "glossary:mock-mountain",
  "image:testus-statue",
  "page:about",
  "page:home",
  "data:sources-page",
  "quiz:testian",
];

test("the fixture is sound", () => {
  assert.deepEqual(model.problems, []);
  assert.deepEqual(
    model.languages.map((language) => language.code),
    ["en", "pl"],
  );
  assert.equal(allFiles(model).length, 19);
});

test("a file is ready when it is approved in every language, and its image too", () => {
  assert.deepEqual(
    allFiles(model)
      .filter((item) => isReady(model, item))
      .map((item) => item.key),
    READY,
  );
  // The same answer as the loader's rule asked of every language.
  for (const item of allFiles(model)) {
    assert.equal(
      isReady(model, item),
      model.languages.every(({ code }) => isPublishable(model, item, code)),
      item.key,
    );
  }
});

test("a page approved in one language only is not ready in any", () => {
  const page = doc("mockish/testus");
  // The loader would let the English page out …
  assert.equal(isPublishable(model, page, "en"), true);
  assert.equal(publicVisibility(model)(page, "en"), true);
  // … the site does not, in either language.
  assert.equal(isReady(model, page), false);
  const released = visibility(model, "released");
  assert.equal(released(page, "en"), false);
  assert.equal(released(page, "pl"), false);
  assert.deepEqual(shortfalls(model, page), [
    { key: "mockish/testus", image: false, lang: "pl", state: "unapproved" },
  ]);
});

test("what keeps a file back is named language by language", () => {
  assert.deepEqual(shortfalls(model, doc("testian/testus")), []);
  assert.deepEqual(shortfalls(model, doc("testian/testia")), [
    { key: "testian/testia", image: false, lang: "en", state: "unapproved" },
    { key: "testian/testia", image: false, lang: "pl", state: "unwritten" },
    { key: "image:testia-lamp", image: true, lang: "en", state: "unapproved" },
    { key: "image:testia-lamp", image: true, lang: "pl", state: "unapproved" },
  ]);
  // Approved itself, held back by its image alone.
  assert.equal(languageState(model, doc("mockish/umbra"), "en"), "approved");
  assert.equal(languageState(model, doc("mockish/umbra"), "pl"), "approved");
  assert.deepEqual(shortfalls(model, doc("mockish/umbra")), [
    { key: "image:umbra-shade", image: true, lang: "en", state: "unapproved" },
    { key: "image:umbra-shade", image: true, lang: "pl", state: "unapproved" },
  ]);
  assert.equal(languageState(model, doc("testian/testia"), "pl"), "unwritten");
});

test("before the release nothing is visible", () => {
  const isVisible = visibility(model, "coming-soon");
  for (const item of allFiles(model)) {
    for (const { code } of model.languages) {
      assert.equal(isVisible(item, code), false, item.key);
    }
  }
  assert.deepEqual(sitePages(model, "coming-soon"), []);
  assert.deepEqual(shownImages(model, isVisible), []);
});

test("after the release exactly the ready files are visible, in every language", () => {
  const isVisible = visibility(model, "released");
  for (const item of allFiles(model)) {
    for (const { code } of model.languages) {
      assert.equal(isVisible(item, code), READY.includes(item.key), item.key);
    }
  }
  assert.deepEqual(
    shownImages(model, isVisible).map((image) => image.file),
    ["testus-statue.png"],
  );
});

test("the draft build shows every file in the languages it is written in", () => {
  const isVisible = visibility(model, "draft");
  for (const item of allFiles(model)) {
    assert.equal(isVisible(item, "en"), true, item.key);
    assert.equal(
      isVisible(item, "pl"),
      item.key !== "testian/testia",
      item.key,
    );
  }
  assert.deepEqual(
    shownImages(model, isVisible)
      .map((image) => image.file)
      .sort(),
    ["testia-lamp.svg", "testus-statue.png", "umbra-shade.png"],
  );
});

test("the released site has the pages of ready files, and no empty list", () => {
  const paths = sitePages(model, "released").map((page) => page.path);
  assert.deepEqual(
    paths.filter((path) => path.startsWith("/en/")),
    [
      "/en/",
      "/en/testian/",
      "/en/testian/sample-sisters/",
      "/en/testian/testus/",
      "/en/glossary/",
      "/en/about/",
      "/en/sources/",
      "/en/quiz/",
      "/en/quiz/testian/",
      "/en/gods/",
      "/en/compare/",
      "/en/search/",
    ],
  );
  assert.deepEqual(
    paths.filter((path) => path.startsWith("/pl/")),
    [
      "/pl/",
      "/pl/testian/",
      // In the alphabetical order of Polish: "Siostry Próbki", "Testus".
      "/pl/testian/sample-sisters/",
      "/pl/testian/testus/",
      "/pl/glossary/",
      "/pl/about/",
      "/pl/sources/",
      "/pl/quiz/",
      "/pl/quiz/testian/",
      "/pl/gods/",
      "/pl/compare/",
      "/pl/search/",
    ],
  );
  assert.equal(paths.length, 24);
  const pages = sitePages(model, "released");
  const pantheon = pages.find((page) => page.path === "/en/testian/");
  assert.ok(pantheon?.kind === "pantheon");
  // Its introduction is not approved, so the list has none.
  assert.equal(pantheon.intro, null);
  const glossary = pages.find((page) => page.path === "/en/glossary/");
  assert.ok(glossary?.kind === "glossary");
  assert.deepEqual(
    glossary.entries.map((entry) => entry.id),
    ["mock-mountain"],
  );
  const browse = pages.find((page) => page.path === "/en/gods/");
  assert.ok(browse?.kind === "browse");
  assert.deepEqual(
    browse.pages.map((page) => page.key),
    ["testian/sample-sisters", "testian/testus"],
  );
});

test("the glossary is in the alphabetical order of its language", () => {
  const [entry] = model.glossary.values();
  assert.ok(entry !== undefined);
  const terms = ["Święto", "Lampa", "Zorza", "Łódź", "Ster", "Żagiel", "Ławka"];
  const glossary = new Map(
    terms.map((term, i) => [
      `entry-${i}`,
      { ...entry, id: `entry-${i}`, term: { en: term, pl: term } },
    ]),
  );
  const ordered = (lang: string) => {
    const page = sitePages({ ...model, glossary }, "draft").find(
      (item) => item.kind === "glossary" && item.lang === lang,
    );
    assert.ok(page?.kind === "glossary");
    return page.entries.map((item) => (item.term as { pl: string }).pl);
  };
  // In Polish "Ł", "Ś" and "Ż" are letters of their own, after "L", "S", "Z".
  assert.deepEqual(ordered("pl"), [
    "Lampa",
    "Ławka",
    "Łódź",
    "Ster",
    "Święto",
    "Zorza",
    "Żagiel",
  ]);
  assert.notDeepEqual(ordered("en"), ordered("pl"));
});

test("without its texts there is no page of the sources, before the release neither", () => {
  const sources = (pages: ReturnType<typeof sitePages>) =>
    pages.filter((page) => page.kind === "sources").map((page) => page.path);
  assert.deepEqual(sources(sitePages(model, "draft")), [
    "/en/sources/",
    "/pl/sources/",
  ]);
  assert.deepEqual(
    sources(sitePages({ ...model, sourcesPage: null }, "draft")),
    [],
  );
  assert.deepEqual(sources(sitePages(model, "coming-soon")), []);
});

test("without a public page there is no list and no search", () => {
  const empty = { ...model, gods: new Map(), glossary: new Map() };
  const paths = (plainPages: typeof model.plainPages) =>
    sitePages({ ...empty, plainPages }, "released").map((page) => page.path);
  const none = paths(new Map());
  assert.ok(!none.some((path) => /\/(?:gods|compare|search)\/$/.test(path)));
  // One plain page can be searched, but there is still no god to list.
  const some = paths(model.plainPages);
  assert.ok(some.includes("/en/search/"));
  assert.ok(!some.includes("/en/gods/"));
});

test("the draft build has every page, and the table of drafts", () => {
  const pages = sitePages(model, "draft");
  const paths = pages.map((page) => page.path);
  for (const path of [
    "/en/",
    "/en/testian/",
    "/en/mockish/",
    "/en/samplic/",
    "/en/testian/testia/",
    "/en/mockish/testus/",
    "/en/mockish/umbra/",
    "/en/glossary/",
    "/en/method/",
    "/en/gods/",
    "/en/compare/",
    "/en/quiz/",
    "/en/quiz/testian/",
    "/pl/quiz/mixed/",
    "/pl/search/",
    "/pl/mockish/umbra/",
    "/preview/en/",
    "/preview/pl/",
  ]) {
    assert.ok(paths.includes(path), `${path} is missing`);
  }
  // An English draft has no Polish page.
  assert.ok(!paths.includes("/pl/testian/testia/"));
  // Eighteen pages in English, seventeen in Polish, two tables of drafts.
  assert.equal(paths.length, 39);
  assert.equal(new Set(paths).size, paths.length);
});

test("the language switch offers the languages a page exists in", () => {
  const pages = sitePages(model, "draft");
  const versions = (path: string): string[] => {
    const page = pages.find((item) => item.path === path);
    assert.ok(page !== undefined, path);
    return versionsOf(pages, page).map((item) => item.path);
  };
  assert.deepEqual(versions("/en/testian/testus/"), [
    "/en/testian/testus/",
    "/pl/testian/testus/",
  ]);
  assert.deepEqual(versions("/pl/glossary/"), [
    "/en/glossary/",
    "/pl/glossary/",
  ]);
  assert.deepEqual(versions("/en/testian/testia/"), ["/en/testian/testia/"]);
  assert.deepEqual(versions("/preview/pl/"), ["/preview/en/", "/preview/pl/"]);
  assert.deepEqual(versions("/en/"), ["/en/", "/pl/"]);
});

test("a stale approval is found, and stops the public build only", () => {
  const root = staleRoot();
  const stale = loadContent(root);
  assert.deepEqual(stale.problems, []);
  assert.deepEqual(staleApprovals(model), []);
  assert.deepEqual(staleApprovals(stale), [
    {
      key: "testian/sample-sisters",
      sourceFile: "content/gods/testian/sample-sisters.yaml",
      lang: "en",
    },
  ]);
  assert.equal(
    languageState(stale, doc("testian/sample-sisters", stale), "en"),
    "stale",
  );
  assert.equal(isReady(stale, doc("testian/sample-sisters", stale)), false);

  for (const state of ["coming-soon", "released"] as const) {
    assert.throws(() => loadSiteContent(settings(state, root)), {
      name: "ContentError",
      message:
        /The public build stops: 1 approval no longer matches the text\.[^]*content\/gods\/testian\/sample-sisters\.yaml: the text in "en", or the evidence of its citations, has changed since its approval/,
    });
  }
  // The preview shows the page, with its banner.
  const draft = loadSiteContent(settings("draft", root));
  assert.ok(
    sitePages(draft, "draft").some(
      (page) => page.path === "/en/testian/sample-sisters/",
    ),
  );
  // Without the stale page every build goes through.
  for (const state of ["coming-soon", "released", "draft"] as const) {
    assert.equal(loadSiteContent(settings(state)).gods.size, 5);
  }
});

test("an approval by the checks that does not hold makes nothing public, and stops the public build only", () => {
  assert.deepEqual(unmetApprovals(model), []);
  const root = mkdtempSync(join(tmpdir(), "numina-unmet-"));
  temporary.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  // The page has a statement that is only partly supported.
  const file = join(root, "content/gods/testian/testus.yaml");
  const text = readFileSync(file, "utf8");
  const changed = text.replace(
    "  en:\n    by: owner\n    date:",
    "  en:\n    by: checks\n    date:",
  );
  assert.notEqual(changed, text);
  writeFileSync(file, changed);
  const unmet = loadContent(root);
  assert.deepEqual(
    unmetApprovals(unmet).map((item) => `${item.key} ${item.lang}`),
    // The approvals of the quizzes that lead to the page fall with it.
    [
      "testian/testus en",
      "quiz:mixed en",
      "quiz:testian en",
      "quiz:testian pl",
    ],
  );
  assert.equal(
    languageState(unmet, doc("testian/testus", unmet), "en"),
    "unapproved",
  );
  assert.equal(isReady(unmet, doc("testian/testus", unmet)), false);
  for (const state of ["coming-soon", "released"] as const) {
    assert.throws(() => loadSiteContent(settings(state, root)), {
      name: "ContentError",
      message:
        /The public build stops: 4 approvals by the checks do not hold\.[^]*testus\.yaml: approved by the checks in "en", but: .*only partly supported: /,
    });
  }
  assert.equal(loadSiteContent(settings("draft", root)).gods.size, 5);
});

test("content that fails the format check stops every build", () => {
  const root = mkdtempSync(join(tmpdir(), "numina-broken-"));
  temporary.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  rmSync(join(root, "content", "images", "testus-statue.png"));
  for (const state of ["coming-soon", "released", "draft"] as const) {
    assert.throws(() => loadSiteContent(settings(state, root)), {
      name: "ContentError",
      message: /The content has \d+ problems?:[^]*testus-statue/,
    });
  }
});

test("a reference to a page the site makes itself leads there while there is one", () => {
  const link = (target: string, source = model, isVisible = () => true) =>
    resolveRef(source, target, { lang: "pl", isVisible })?.href ?? null;
  assert.equal(link("page:sources"), "/pl/sources/");
  assert.equal(link("page:glossary"), "/pl/glossary/");
  assert.equal(link("page:sources", { ...model, sourcesPage: null }), null);
  assert.equal(link("page:glossary", { ...model, glossary: new Map() }), null);
  // No entry may be shown: the build has no glossary.
  assert.equal(
    link("page:glossary", model, () => false),
    null,
  );
});
