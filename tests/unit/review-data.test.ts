// content/data/sources.yaml against the sources list and the passage schemes.
//
// A review sheet prints each citation as the site will print it, from
// content/data/sources.yaml. The passage tools name the same works in
// sources/passages/schemes.json. This test keeps the two in step: every
// difference is either gone or named in KNOWN below, with its reason.
// It reads files of the repository only; no network.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { loadContent } from "../../tools/lib/content.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const SCHEMES = join(REPOSITORY, "sources/passages/schemes.json");

interface Names {
  en: string;
  pl: string;
}

interface Scheme {
  source: string;
  original?: string;
  namesWork?: boolean;
  worksFrom?: string;
  delegates?: string;
  works: { id: string; names: Names }[];
}

interface SchemesFile {
  volumeNames: Record<string, Names>;
  schemes: Scheme[];
}

/**
 * Where content/data/sources.yaml knowingly differs from schemes.json. The
 * forms of the content guide (docs/CONTENT-GUIDE.md, section 11) are kept
 * until the owner settles them at gate G2.
 */
const KNOWN: Record<string, string> = {
  "homeric-hymns":
    'title: the guide cites one hymn, "Homeric Hymn 2"; the schemes name the collection "Homeric Hymns"',
  smith:
    'title: the guide\'s English form is the short "Dictionary"; the schemes give the full title in both languages',
  "edda-lelewel":
    'works: the schemes tell the editions apart as works "1807" and "1828", which are not valid keys of a content file; the guide\'s form has one title',
  "juengere-edda/gylfaginning":
    'title: the guide names the part "Gylfis Betörung"; the schemes name it "Gylfaginning"',
};

const model = loadContent(REPOSITORY);

function labelsOf(source: string) {
  const labels = model.sourceLabels.find((item) => item.id === source);
  assert.ok(labels, `content/data/sources.yaml has an entry for "${source}"`);
  return labels;
}

test("every source of the sources list has its citation forms, in every language", () => {
  const data = model.problems.filter((problem) =>
    problem.file.startsWith("content/data/"),
  );
  assert.deepEqual(data, [], "the data files pass the format check");
  assert.equal(model.sources.length, 25);
  assert.deepEqual(
    model.sourceLabels.map((item) => item.id).sort(),
    model.sources.map((item) => item.id).sort(),
  );
  const languages = model.languages.map((language) => language.code).sort();
  for (const labels of model.sourceLabels) {
    const texts = [
      labels.author,
      labels.title,
      ...Object.values(labels.works).map((work) => work.title),
    ].filter((text) => text !== undefined);
    assert.ok(texts.length > 0, labels.id);
    for (const text of texts) {
      assert.deepEqual(Object.keys(text).sort(), languages, labels.id);
    }
  }
  // A source in our own translation names no translator; the site marks it.
  for (const source of model.sources) {
    const group = model.sourceGroups.find((item) => item.id === source.group);
    if (group?.ourTranslation === true) {
      assert.equal(labelsOf(source.id).translator, undefined, source.id);
    }
  }
});

test(
  "the works of content/data/sources.yaml are the works of the passage schemes",
  {
    skip: existsSync(SCHEMES)
      ? false
      : "sources/passages/schemes.json is not there",
  },
  () => {
    const file = JSON.parse(readFileSync(SCHEMES, "utf8")) as SchemesFile;
    const used = new Set<string>();
    const known = (key: string): boolean => {
      if (KNOWN[key] === undefined) return false;
      used.add(key);
      return true;
    };
    assert.deepEqual(
      file.schemes.map((scheme) => scheme.source).sort(),
      model.sources.map((source) => source.id).sort(),
      "one scheme per source",
    );
    for (const scheme of file.schemes) {
      const labels = labelsOf(scheme.source);
      const works = Object.fromEntries(
        Object.entries(labels.works).map(([id, work]) => [id, work.title]),
      );
      if (scheme.worksFrom === "volumes") {
        // Notes are addressed by the volume they stand in.
        assert.deepEqual(works, file.volumeNames, scheme.source);
        continue;
      }
      if (scheme.delegates === "sources") {
        // An original is cited as the translated work.
        const translated = Object.fromEntries(
          file.schemes
            .filter((other) => other.original !== undefined)
            .flatMap((other) => other.works)
            .map((work) => [work.id, work.names]),
        );
        assert.deepEqual(works, translated, scheme.source);
        continue;
      }
      const only = scheme.works.length === 1 ? scheme.works[0] : undefined;
      if (only !== undefined && scheme.namesWork !== true) {
        // One work: the entry has a title and no works.
        assert.deepEqual(works, {}, scheme.source);
        if (!known(scheme.source)) {
          assert.deepEqual(labels.title, only.names, scheme.source);
        } else {
          assert.notDeepEqual(
            labels.title,
            only.names,
            `${scheme.source}: no longer differs; remove it from KNOWN`,
          );
        }
        continue;
      }
      if (known(scheme.source)) {
        assert.notDeepEqual(
          Object.keys(works),
          scheme.works.map((work) => work.id),
          `${scheme.source}: no longer differs; remove it from KNOWN`,
        );
        continue;
      }
      assert.deepEqual(
        Object.keys(works),
        scheme.works.map((work) => work.id),
        `${scheme.source}: the same works, in the same order`,
      );
      for (const work of scheme.works) {
        const key = `${scheme.source}/${work.id}`;
        if (known(key)) {
          assert.notDeepEqual(
            works[work.id],
            work.names,
            `${key}: no longer differs; remove it from KNOWN`,
          );
        } else {
          assert.deepEqual(works[work.id], work.names, key);
        }
      }
    }
    assert.deepEqual(
      Object.keys(KNOWN).filter((key) => !used.has(key)),
      [],
      "every known difference is still a difference",
    );
  },
);
