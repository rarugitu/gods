// The passage of a citation in words (tools/lib/content-passages.ts), with
// the address schemes and the names of the real data files: every kind of
// address, in both languages. "~" stands for a no-break space.
// It reads files of the repository only; no network.

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { printedPassage } from "../../tools/lib/content-passages.ts";
import {
  checkFingerprint,
  citables,
  citationParts,
  loadContent,
} from "../../tools/lib/content.ts";
import { PassagesError, loadSchemes } from "../../tools/lib/passages.ts";
import { printedCitation } from "../../tools/lib/review-parts.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const model = loadContent(REPOSITORY);

const temporary: string[] = [];
after(() => {
  for (const folder of temporary)
    rmSync(folder, { recursive: true, force: true });
});

function printed(
  source: string,
  work: string | undefined,
  passage: string,
): [string, string] {
  const cite = {
    source,
    passage,
    volume: "any",
    pages: [0],
    ...(work === undefined ? {} : { work }),
  };
  const [en = "", pl = ""] = ["en", "pl"].map((lang) =>
    citationParts(model, cite, lang).passage.replaceAll("\u00a0", "~"),
  );
  return [en, pl];
}

test("a printed page, alone and in a range", () => {
  assert.deepEqual(printed("edda-lelewel", "ed-1828", "p. 45"), [
    "p.~45",
    "s.~45",
  ]);
  assert.deepEqual(printed("edda-lelewel", "ed-1828", "p. 23–24"), [
    "pp.~23–24",
    "s.~23–24",
  ]);
  assert.deepEqual(printed("poetic-edda", "drap-niflunga", "p. 448"), [
    "p.~448",
    "s.~448",
  ]);
  assert.deepEqual(printed("hyginus", "genealogies", "p. 11"), [
    "p.~11",
    "s.~11",
  ]);
  // Notes of an edition: arabic and roman pages, and a part by its heading.
  assert.deepEqual(printed("edition-notes", "iliada-3", "p. 159"), [
    "p.~159",
    "s.~159",
  ]);
  assert.deepEqual(printed("edition-notes", "poetic-edda", "p. xv–xvii"), [
    "pp.~xv–xvii",
    "s.~xv–xvii",
  ]);
  assert.deepEqual(printed("edition-notes", "iliada-1", "preface"), [
    "Przedmowa",
    "Przedmowa",
  ]);
});

test("a book, a chapter or a fable before a page", () => {
  assert.deepEqual(printed("odyseja", undefined, "11 p. 284"), [
    "book~11, p.~284",
    "pieśń~11, s.~284",
  ]);
  assert.deepEqual(printed("odyseja", undefined, "11 p. 284–286"), [
    "book~11, pp.~284–286",
    "pieśń~11, s.~284–286",
  ]);
  assert.deepEqual(printed("saxo", undefined, "2 p. 54"), [
    "book~2, p.~54",
    "księga~2, s.~54",
  ]);
  assert.deepEqual(printed("bulfinch", undefined, "3 p. 40"), [
    "ch.~3, p.~40",
    "rozdz.~3, s.~40",
  ]);
  assert.deepEqual(printed("hyginus", "fabulae", "139 p. 17"), [
    "fab.~139, p.~17",
    "fab.~139, s.~17",
  ]);
});

test("a headword, and a list of them", () => {
  assert.deepEqual(printed("smith", undefined, "Zeus"), [
    "s.v.~Zeus",
    "hasło~Zeus",
  ]);
  assert.deepEqual(printed("smith", undefined, "Acca Laurentia; Zeus"), [
    "s.v.~Acca Laurentia; s.v.~Zeus",
    "hasło~Acca Laurentia; hasło~Zeus",
  ]);
});

test("a translator's own line count: one line, a range, over two books, a list", () => {
  for (const source of ["iliada", "eneida", "przemiany"]) {
    assert.deepEqual(printed(source, undefined, "1.22"), [
      "book~1, line~22",
      "ks.~1, w.~22",
    ]);
    assert.deepEqual(printed(source, undefined, "1.22–47"), [
      "book~1, lines~22–47",
      "ks.~1, w.~22–47",
    ]);
    assert.deepEqual(printed(source, undefined, "1.605–2.5"), [
      "book~1, line~605 – book~2, line~5",
      "ks.~1, w.~605 – ks.~2, w.~5",
    ]);
    assert.deepEqual(printed(source, undefined, "1.22; 2.5–9"), [
      "book~1, line~22; book~2, lines~5–9",
      "ks.~1, w.~22; ks.~2, w.~5–9",
    ]);
  }
});

test("the numbers of an original stay in figures, the same in every language", () => {
  for (const [source, work, passage] of [
    ["hesiod", "theogony", "929a–929t"],
    ["iliad", undefined, "1.1–7"],
    ["homeric-hymns", undefined, "2.1–3"],
    ["apollodorus", "library", "1.6.1–3"],
    ["livy", "preface", "6"],
    ["poetic-edda", "voluspo", "45–46"],
    ["heimskringla", "ynglinga-saga", "4"],
    ["juengere-edda", "gylfaginning", "26"],
    // The Latin beside a translation that has a line count of its own.
    ["originals", "przemiany", "1.76–88"],
    ["originals", "theogony", "453–506"],
  ] as const) {
    assert.deepEqual(printed(source, work, passage), [passage, passage]);
  }
});

test("a passage that names its work itself", () => {
  // The citation names no work: the name is not lost.
  assert.deepEqual(printed("poetic-edda", undefined, "voluspo 45–46"), [
    "Voluspo 45–46",
    "Voluspo 45–46",
  ]);
  assert.deepEqual(printed("edition-notes", undefined, "iliada-3 p. 159"), [
    "Iliada (Dmochowski), vol. 3, p.~159",
    "Iliada (Dmochowski), t. 3, s.~159",
  ]);
  // The citation names it too: it is printed once, and the passage in words.
  assert.deepEqual(printed("hyginus", "fabulae", "fabulae 139 p. 17"), [
    "fab.~139, p.~17",
    "fab.~139, s.~17",
  ]);
  assert.deepEqual(printed("originals", "przemiany", "przemiany 1.76–88"), [
    "1.76–88",
    "1.76–88",
  ]);
  // A list that goes on in another work names that one.
  assert.deepEqual(printed("poetic-edda", "voluspo", "45; hovamol 3"), [
    "45; Hovamol 3",
    "45; Hovamol 3",
  ]);
  // Another work than the cited one is a fault, and stays as it is stored.
  assert.deepEqual(printed("poetic-edda", "voluspo", "hovamol 45"), [
    "hovamol 45",
    "hovamol 45",
  ]);
});

test("the address schemes have their words in every language of the site", () => {
  const languages = model.languages.map((language) => language.code).sort();
  const file = loadSchemes();
  const maps = [
    file.pageMarks,
    file.entryMarks,
    ...file.schemes.flatMap((scheme) =>
      scheme.works.flatMap((work) =>
        work.levels.flatMap((level) => [level.label, level.labelRange]),
      ),
    ),
  ].filter((map) => map !== undefined);
  assert.ok(maps.length > 10);
  for (const map of maps) {
    assert.deepEqual(Object.keys(map).sort(), languages);
  }
});

test("a passage without words is printed as it is stored", () => {
  // Not an address of the scheme: the content check reports it.
  assert.deepEqual(printed("odyseja", undefined, "the eleventh song"), [
    "the eleventh song",
    "the eleventh song",
  ]);
  assert.deepEqual(printed("originals", "no-such-work", "1.1"), ["1.1", "1.1"]);
  const cite = { work: undefined, passage: "11 p. 284", works: [] };
  // A source without a scheme.
  assert.equal(
    printedPassage(REPOSITORY, { ...cite, source: "no-such-source" }, "en"),
    "11 p. 284",
  );
  // A root without schemes; and one whose schemes cannot be read, which
  // stops the build instead of printing something else.
  const root = mkdtempSync(join(tmpdir(), "numina-content-passages-"));
  temporary.push(root);
  const query = { ...cite, source: "odyseja" };
  assert.equal(printedPassage(root, query, "en"), "11 p. 284");
  mkdirSync(join(root, "sources", "passages"), { recursive: true });
  writeFileSync(join(root, "sources", "passages", "schemes.json"), "{}");
  assert.throws(() => printedPassage(root, query, "en"), PassagesError);
});

test("the translator and the fingerprint follow the stored address", () => {
  const cite = {
    source: "eneida",
    passage: "9.800–10.5",
    volume: "eneida",
    pages: [0],
  };
  const parts = citationParts(model, cite, "pl");
  assert.equal(parts.translator, "Dmochowski, Jakubowski");
  assert.equal(cite.passage, "9.800–10.5");
  // Every verdict that was given is still the verdict on its statement.
  let verdicts = 0;
  for (const page of model.gods.values()) {
    for (const citable of citables(page)) {
      if (citable.kind === "name" || citable.item.check === undefined) continue;
      assert.equal(
        citable.item.check.fingerprint,
        checkFingerprint(citable, model.defaultLanguage),
        `${page.key} ${citable.ref}`,
      );
      verdicts += 1;
    }
  }
  assert.ok(verdicts > 100, `${verdicts} verdicts`);
});

test("a review sheet prints the same words, with plain spaces", () => {
  assert.equal(
    printedCitation(
      model,
      {
        source: "odyseja",
        passage: "11 p. 284",
        volume: "odyseja",
        pages: [0],
      },
      "pl",
    ),
    "Homer, *Odyseja*, pieśń 11, s. 284, przeł. Siemieński",
  );
});
