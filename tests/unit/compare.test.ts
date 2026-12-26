// The pairings of Compare (tools/lib/compare.ts) and what its page prints
// (src/lib/compare-view.ts), on the invented sample and on the site's own
// pages.

import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { compareState, compareView } from "../../src/lib/compare-view.ts";
import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import type { ViewOptions } from "../../src/lib/views.ts";
import { COMPARE_SEGMENT, pairingsOf } from "../../tools/lib/compare.ts";
import { loadContent } from "../../tools/lib/content.ts";
import type {
  Citation,
  ContentModel,
  LoadedGodPage,
} from "../../tools/lib/content.ts";
import { sitePages } from "../../src/lib/pages.ts";

const sample = loadContent(
  fileURLToPath(new URL("./fixtures/content/sample", import.meta.url)),
);
const site = loadContent(process.cwd());

const options = (model: ContentModel, lang = "en"): ViewOptions => ({
  model,
  state: "draft",
  lang,
  words: loadInterfaceTexts(lang).notes,
  images: new Map(),
});
const god = (model: ContentModel, key: string): LoadedGodPage => {
  const page = model.gods.get(key);
  assert.ok(page !== undefined, key);
  return page;
};
const named = (pairings: ReturnType<typeof pairingsOf>): string[] =>
  pairings.map(({ gods }) => gods.map(({ key }) => key).join(" + "));

test("a pairing that two pages tell is one, with the citations of both by rank", () => {
  const one = god(sample, "testian/testus");
  const two = god(sample, "mockish/testus");
  const [found, ...more] = pairingsOf(sample, [one, two]);
  assert.deepEqual(more, []);
  assert.deepEqual(
    found?.gods.map(({ key }) => key),
    ["testian/testus", "mockish/testus"],
  );
  // Both pages cite the same passage: it stands there once.
  assert.equal(found?.cites.length, 1);

  const other = sample.sources.find(({ id }) => id !== found?.cites[0]?.source);
  assert.ok(other !== undefined);
  const changed: LoadedGodPage = {
    ...two,
    relatives: (two.relatives ?? []).map((entry) => ({
      ...entry,
      cites: (entry.cites ?? []).map((cite): Citation => ({
        ...cite,
        source: other.id,
      })),
    })),
  };
  const rank = (id: string): number =>
    sample.sources.find((source) => source.id === id)?.rank ?? Infinity;
  const ranks = pairingsOf(sample, [one, changed])[0]?.cites.map((cite) =>
    rank(cite.source),
  );
  assert.equal(ranks?.length, 2);
  assert.deepEqual(
    ranks,
    [...(ranks ?? [])].sort((a, b) => a - b),
  );
});

test("one page is enough for a pairing, and both gods must have a page", () => {
  const one = god(sample, "testian/testus");
  const silent: LoadedGodPage = {
    ...god(sample, "mockish/testus"),
    relatives: [],
  };
  assert.deepEqual(named(pairingsOf(sample, [one, silent])), [
    "testian/testus + mockish/testus",
  ]);
  assert.deepEqual(pairingsOf(sample, [one]), []);
});

test("the site suggests every recorded counterpart with a page, and nothing else", () => {
  const pages = [...site.gods.values()];
  // The kind is named here, in a test of the site's own data, and nowhere in
  // the code.
  const recorded = new Set(
    pages.flatMap((page) =>
      (page.relatives ?? [])
        .filter(
          ({ kind, ref }) =>
            kind === "counterpart" && ref !== undefined && site.gods.has(ref),
        )
        .map(({ ref }) => [page.key, ref].sort().join(" + ")),
    ),
  );
  const suggested = pairingsOf(site, pages);
  assert.deepEqual(
    suggested
      .map(({ gods }) =>
        gods
          .map(({ key }) => key)
          .sort()
          .join(" + "),
      )
      .sort(),
    [...recorded].sort(),
  );
  assert.ok(suggested.length >= 23);
  for (const { gods, cites } of suggested) {
    assert.ok(cites.length > 0);
    assert.notEqual(gods[0].pantheon, gods[1].pantheon);
  }
});

test("the page offers every god once, and each pair with its source and its address", () => {
  for (const { code } of site.languages) {
    const page = sitePages(site, "draft").find(
      (item) => item.lang === code && item.kind === "compare",
    );
    assert.ok(page?.kind === "compare");
    assert.equal(page.path, `/${code}/${COMPARE_SEGMENT}/`);
    const view = compareView(page.pages, options(site, code));
    const keys = view.choices.flatMap(({ gods }) => gods.map(({ key }) => key));
    assert.deepEqual([...keys].sort(), [...site.gods.keys()].sort());
    for (const { gods, state, source } of view.pairings.flatMap(
      ({ pairs }) => pairs,
    )) {
      assert.ok(source.some(({ title }) => title));
      const written = new URLSearchParams(state);
      assert.deepEqual(
        [written.get("first"), written.get("second")],
        gods.map(({ key }) => key),
      );
    }
  }
});

test("the address holds three gods at most", () => {
  assert.equal(compareState(["a/b"]), "first=a%2Fb");
  assert.equal(
    compareState(["a/b", "c/d", "e/f", "g/h"]),
    "first=a%2Fb&second=c%2Fd&third=e%2Ff",
  );
});

test("one god is nobody to compare with: there is no page", () => {
  const one = god(sample, "testian/testus");
  const alone: ContentModel = { ...sample, gods: new Map([[one.key, one]]) };
  const kinds = (model: ContentModel) =>
    sitePages(model, "draft").map(({ kind }) => kind);
  assert.ok(kinds(sample).includes("compare"));
  assert.ok(!kinds(alone).includes("compare"));
});
