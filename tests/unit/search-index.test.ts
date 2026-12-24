// The index of the search (src/lib/search-index.ts), on the fixture site of
// tests/fixtures/: what it holds in each state of the build.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import { sitePages } from "../../src/lib/pages.ts";
import { searchIndex } from "../../src/lib/search-index.ts";
import { loadContent } from "../../tools/lib/content.ts";
import { servedImage } from "../../tools/lib/images.ts";
import type { ServedImage } from "../../tools/lib/images.ts";
import { SearchIndexSchema } from "../../tools/lib/search-index.ts";
import type { SiteState } from "../../tools/lib/site.ts";

const model = loadContent(
  join(process.cwd(), "tests", "fixtures", "site-content"),
);
const images = new Map<string, ServedImage>();
for (const image of model.images.values()) {
  images.set(image.id, await servedImage(model, image));
}

const indexOf = (state: SiteState, lang: string) =>
  searchIndex(
    sitePages(model, state),
    { model, state, lang, words: loadInterfaceTexts(lang).notes, images },
    loadInterfaceTexts(lang),
  );

test("after the release the index has the public pages of its language", () => {
  assert.deepEqual(
    indexOf("released", "pl").map((entry) => entry.path),
    [
      "/pl/testian/sample-sisters/",
      "/pl/testian/testus/",
      "/pl/testian/",
      "/pl/glossary/#mock-mountain",
      "/pl/about/",
    ],
  );
});

test("before the release the index has nothing", () => {
  assert.deepEqual(indexOf("coming-soon", "en"), []);
});

test("the draft build finds the drafts, in the languages they have", () => {
  const paths = (lang: string) =>
    indexOf("draft", lang).map((entry) => entry.path);
  assert.ok(paths("en").includes("/en/testian/testia/"));
  assert.ok(!paths("pl").includes("/pl/testian/testia/"));
  assert.ok(paths("pl").includes("/pl/glossary/#spark-jar"));
});

test("an entry has the names, the facts and the texts of its page", () => {
  const index = indexOf("released", "en");
  assert.ok(SearchIndexSchema.safeParse(index).success);
  const testus = index.find((entry) => entry.path === "/en/testian/testus/");
  assert.ok(testus !== undefined);
  assert.equal(testus.name, "Testus");
  assert.deepEqual(testus.about, ["Testian mythology"]);
  assert.deepEqual(testus.kin, ["Testian", "Testian gods"]);
  assert.deepEqual(testus.names, [
    ["Original form", "Τέστος", "grc"],
    ["Other names and spellings", "Testos", "en"],
    ["Other names and spellings", "Probus", "la"],
  ]);
  assert.deepEqual(testus.facts.slice(0, 2), [
    ["Domains", "Trials", "Lamps"],
    ["Symbols", "checkered staff"],
  ]);
  // The summary comes first, sentence by sentence, without marks and links;
  // then the quotes shown with it.
  assert.deepEqual(testus.text[0]?.slice(0, 3), [
    "",
    "Testus is the first of the sample gods and the keeper of the lamp of trials.",
    "He keeps the lamp on the Mock Mountain, and his sister Testia counts the trials.",
  ]);
  assert.ok(
    testus.text
      .flat()
      .includes(
        "Testus was the first of the sample gods, and he kept the lamp of trials upon the Mock Mountain.",
      ),
  );
  // A group and a glossary entry say that they are one.
  assert.deepEqual(
    index.find((entry) => entry.path.endsWith("/sample-sisters/"))?.about,
    ["Testian mythology", "Group"],
  );
  assert.equal(
    index.find((entry) => entry.path.includes("#"))?.about.at(-1),
    "Glossary",
  );
});
