import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  LibraryError,
  findQuote,
  findSplitQuote,
  formatMarker,
  listVolumes,
  loadVolume,
  parsePages,
  printedNumberBreaks,
  serialisePages,
  stableJson,
  verifyChecksums,
} from "../../tools/lib/library.ts";
import type { Page } from "../../tools/lib/library.ts";

const FIXTURE = fileURLToPath(new URL("./fixtures/library/", import.meta.url));
const root = { root: FIXTURE };

const temporary: string[] = [];
function copyOfFixture(): string {
  const folder = mkdtempSync(join(tmpdir(), "numina-library-"));
  temporary.push(folder);
  cpSync(FIXTURE, folder, { recursive: true });
  return folder;
}
after(() => {
  for (const folder of temporary) rmSync(folder, { recursive: true, force: true });
});

const PAGES: Page[] = [
  { index: 0, printed: null, lang: "und", text: "" },
  { index: 1, printed: "iii", lang: "en", text: "PREFACE\n\nFirst line\nsecond line" },
  { index: 2, printed: '[1] "a" \\ |x]]', lang: "grc", text: "μῆνιν ἄειδε θεά" },
  { index: 5, printed: "2", lang: "mixed", text: "[[page 9 lang=en]]\na line that looks like a marker, without the form feed, is text" },
  { index: 6, printed: null, lang: "pl", text: "ostatnia strona" },
];

test("page markers: the written form", () => {
  assert.equal(formatMarker({ index: 20, printed: "13", lang: "pl" }), '\f[[page 20 printed="13" lang=pl]]');
  assert.equal(formatMarker({ index: 0, printed: null, lang: "und" }), "\f[[page 0 lang=und]]");
  assert.throws(() => formatMarker({ index: 1, printed: null, lang: "xx" }), /unknown language tag/);
  assert.throws(() => formatMarker({ index: -1, printed: null, lang: "en" }), /whole number/);
  assert.throws(() => formatMarker({ index: 1, printed: "", lang: "en" }), /non-empty/);
  assert.throws(() => formatMarker({ index: 1, printed: "1\n2", lang: "en" }), /one non-empty line/);
});

test("pages survive writing and reading unchanged", () => {
  const written = serialisePages(PAGES);
  assert.deepEqual(parsePages(written), PAGES);
  // Reading and writing again gives the same bytes.
  assert.equal(serialisePages(parsePages(written)), written);
  // One marker per page, and text that looks like a marker stays text.
  assert.equal(written.split("\n").filter((l) => l.startsWith("\f")).length, PAGES.length);
  assert.equal(serialisePages([]), "");
  assert.deepEqual(parsePages(""), []);
});

test("writing refuses text the form cannot hold", () => {
  const page = (text: string): Page[] => [{ index: 0, printed: null, lang: "en", text }];
  assert.throws(() => serialisePages(page("a\fb")), /form feed/);
  assert.throws(() => serialisePages(page("a\r\nb")), /carriage return/);
  assert.throws(() => serialisePages(page("\na")), /empty line/);
  assert.throws(() => serialisePages(page("a\n")), /empty line/);
  assert.throws(() => serialisePages(page("e\u0301")), /NFC/);
  assert.throws(
    () => serialisePages([...page("a"), { index: 0, printed: null, lang: "en", text: "b" }]),
    /indexes must rise/,
  );
});

test("reading reports malformed files with line numbers", () => {
  const fails = (content: string, pattern: RegExp): void => {
    assert.throws(
      () => parsePages(content, "demo/text.txt"),
      (error: unknown) => error instanceof LibraryError && pattern.test(error.message),
      `expected ${String(pattern)}`,
    );
  };
  fails("text first\n", /demo\/text\.txt:1: text before the first page marker/);
  fails("\f[[page 0 lang=en]]\nx\n\f[[page zero lang=en]]\n", /demo\/text\.txt:3: malformed page marker/);
  fails("\f[[page 0 lang=en]] \n", /:1: malformed page marker/);
  fails("\f[[page 0 lang=xx]]\n", /:1: unknown language tag "xx"/);
  fails("\f[[page 3 lang=en]]\n\f[[page 3 lang=en]]\n", /:2: page 3 follows page 3/);
  fails("\f[[page 0 lang=en]]\na\fb\n", /:2: form feed inside a line/);
  fails("\f[[page 0 lang=en]]\na", /no line break/);
  fails("\f[[page 0 lang=en]]\r\na\r\n", /carriage return/);
});

test("listVolumes and loadVolume read the fixture library", () => {
  const volumes = listVolumes(root);
  assert.deepEqual(volumes.map((v) => v.id), ["demo"]);
  const volume = loadVolume("demo", root);
  assert.equal(volume.meta.sources[0], "hesiod");
  assert.equal(volume.meta.origin.provider, "archive.org");
  assert.equal(volume.pages.length, volume.meta.pageCount);
  assert.deepEqual(
    volume.pages.map((p) => [p.index, p.printed, p.lang]),
    [
      [0, null, "und"],
      [1, null, "und"],
      [2, "2", "grc"],
      [3, "3", "en"],
      [4, "4", "grc"],
      [5, "5", "en"],
      [7, "[7]", "und"],
    ],
  );
  assert.equal(volume.pages[1]?.text, "THE DEMO BOOK\n\nLONDON\n1900");
  assert.throws(() => loadVolume("nope", root), /volume "nope" is not in the library/);
  assert.deepEqual(listVolumes({ root: join(FIXTURE, "does-not-exist") }), []);
});

test("findQuote finds a quote word for word and names the page", () => {
  assert.deepEqual(findQuote("demo", "let us begin to sing, who hold the great and holy mount", root), [
    { kind: "page", pages: [3], printed: ["3"] },
  ]);
  // Line-break hyphens, in both forms the library stores.
  assert.equal(findQuote("demo", "the altar of the almighty son of the old god", root)[0]?.pages[0], 3);
  assert.equal(findQuote("demo", "bodies in the well-known stream", root)[0]?.pages[0], 3);
  assert.equal(findQuote("demo", "who walks on golden sandals, and the daughter", root)[0]?.pages[0], 5);
  // Quote marks of either kind.
  assert.equal(findQuote("demo", 'the gods, "the lord of the aegis," and his wife', root)[0]?.pages[0], 5);
  // Greek, with its diacritics.
  assert.deepEqual(
    findQuote("demo", "ὀρχεῦνται καὶ βωμὸν ἐρισθενέος Κρονίωνος", root).map((m) => m.pages[0]),
    [2, 4],
  );
});

test("findQuote does not find what is not there", () => {
  assert.deepEqual(findQuote("demo", "let us begin to sing of the great mount", root), []);
  assert.deepEqual(findQuote("demo", "From the muses of the hill", root), [], "capitals count");
  assert.deepEqual(findQuote("demo", "ορχευνται και βωμον", root), [], "diacritics count");
  assert.throws(() => findQuote("demo", "  \n ", root), /the quote is empty/);
});

test("findQuote can be held to one page or one language", () => {
  assert.equal(findQuote("demo", "the father of the gods", { ...root, page: 5 }).length, 1);
  assert.deepEqual(findQuote("demo", "the father of the gods", { ...root, page: 3 }), []);
  assert.deepEqual(
    findQuote("demo", "Κρονίωνος", { ...root, page: 4 }).map((m) => m.pages),
    [[4]],
  );
  assert.deepEqual(findQuote("demo", "DEMO", { ...root, lang: "grc" }).map((m) => m.pages[0]), [2, 4]);
  assert.deepEqual(findQuote("demo", "DEMO", { ...root, lang: "pl" }), []);
});

test("a quote across two pages is reported only on request, as a split", () => {
  // Page 3 ends "… dances upon the", page 4 is Greek, page 5 goes on.
  const quote = "they make their fair dances upon the highest hill and move with strong feet";
  assert.deepEqual(findQuote("demo", quote, root), []);
  assert.deepEqual(findQuote("demo", quote, { ...root, allowSplit: true }), [
    {
      kind: "split",
      pages: [3, 5],
      printed: ["3", "5"],
      firstPart: "they make their fair dances upon the",
    },
  ]);
  // Words that are on neither page do not match as a split either.
  assert.deepEqual(
    findQuote("demo", "dances upon the lowest hill", { ...root, allowSplit: true }),
    [],
  );
});

test("a split is no match unless one part ends its page and the other starts the next", () => {
  // Both parts are in the book, on pages 3 and 5, but "the great and holy
  // mount" stands in the middle of page 3: the quote was never printed.
  const stitched = "the great and holy mount highest hill and move with strong feet";
  assert.deepEqual(findQuote("demo", stitched, { ...root, allowSplit: true }), []);
  // The first part ends page 3, but the second is from the middle of page 5.
  assert.deepEqual(
    findQuote("demo", "their fair dances upon the father of the gods", { ...root, allowSplit: true }),
    [],
  );
  // A one-word first part that every page has is no evidence either.
  assert.deepEqual(findQuote("demo", "the highest hill and move", { ...root, allowSplit: true }).length, 1);
  assert.deepEqual(findQuote("demo", "and highest hill and move", { ...root, allowSplit: true }), []);
  // A part must be whole words: "pon the" is the end of page 3 only by its letters.
  assert.deepEqual(findQuote("demo", "pon the highest hill", { ...root, allowSplit: true }), []);
  assert.deepEqual(findQuote("demo", "dances upon the highest hil", { ...root, allowSplit: true }), []);
  // The running head "5 DEMO" may stand between the parts; held to a page,
  // the page is the one the quote starts on.
  assert.equal(findQuote("demo", "upon the highest hill", { ...root, allowSplit: true, page: 3 }).length, 1);
  assert.deepEqual(findQuote("demo", "upon the highest hill", { ...root, allowSplit: true, page: 5 }), []);
  const volume = loadVolume("demo", root);
  assert.deepEqual(
    findSplitQuote(volume, "upon the highest hill").map((match) => match.pages),
    [[3, 5]],
  );
  assert.throws(() => findSplitQuote(volume, " "), /the quote is empty/);
});

test("a quote is made of whole words", () => {
  // The letters are on page 5 ("the father of the gods"), the words are not.
  assert.deepEqual(findQuote("demo", "he father of the gods", root), []);
  assert.deepEqual(findQuote("demo", "the father of the god", root), []);
  assert.equal(findQuote("demo", "the father of the gods", root).length, 1);
  // Page 3 prints "al-" / "mighty" over two lines: "mighty son" is not a
  // quote of it, "almighty son" and "al-mighty son" are.
  assert.deepEqual(findQuote("demo", "mighty son of the old god", root), []);
  assert.deepEqual(findQuote("demo", "the altar of the al", root), []);
  assert.equal(findQuote("demo", "almighty son of the old god", root).length, 1);
  assert.equal(findQuote("demo", "al-mighty son of the old god", root).length, 1);
  // A hyphen inside a line divides words, as a dash does.
  assert.equal(findQuote("demo", "blue spring and the altar", root).length, 1);
  // A quote may start and end with a punctuation mark.
  assert.equal(findQuote("demo", '"the lord of the aegis,"', root).length, 1);
  // Greek: a word is a word there too.
  assert.deepEqual(findQuote("demo", "ρχεῦνται καὶ βωμὸν", root), []);
});

test("verifyChecksums accepts the untouched fixture", () => {
  assert.deepEqual(verifyChecksums(root), []);
});

test("verifyChecksums detects a changed, a missing and an unrecorded file", () => {
  const changed = copyOfFixture();
  const path = join(changed, "demo", "text.txt");
  // Same length, one letter changed: only the checksum can tell.
  writeFileSync(path, readFileSync(path, "utf8").replace("holy mount", "holy mound"));
  assert.deepEqual(
    verifyChecksums({ root: changed }).map((p) => [p.volume, p.file, p.problem]),
    [["demo", "text.txt", "checksum"]],
  );
  assert.throws(() => loadVolume("demo", { root: changed }), /does not match its recorded checksum/);

  const longer = copyOfFixture();
  writeFileSync(join(longer, "demo", "text.txt"), `${readFileSync(join(longer, "demo", "text.txt"), "utf8")}added\n`);
  assert.deepEqual(verifyChecksums({ root: longer }).map((p) => p.problem), ["size"]);

  const missing = copyOfFixture();
  rmSync(join(missing, "demo", "text.txt"));
  assert.deepEqual(verifyChecksums({ root: missing }).map((p) => p.problem), ["missing"]);
  assert.throws(() => loadVolume("demo", { root: missing }), /text\.txt is missing/);

  const unrecorded = copyOfFixture();
  const manifestPath = join(unrecorded, "volumes.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    volumes: { files: Record<string, unknown> }[];
  };
  const first = manifest.volumes[0];
  assert.ok(first !== undefined);
  first.files = {};
  writeFileSync(manifestPath, stableJson(manifest));
  assert.deepEqual(verifyChecksums({ root: unrecorded }).map((p) => p.problem), ["unrecorded"]);
});

test("a broken manifest is reported", () => {
  const broken = copyOfFixture();
  writeFileSync(join(broken, "volumes.json"), "{ not json");
  assert.throws(() => listVolumes({ root: broken }), /not valid JSON/);
  writeFileSync(join(broken, "volumes.json"), '{"format": 99, "volumes": []}');
  assert.throws(() => listVolumes({ root: broken }), /expected \{"format": 1/);
  writeFileSync(join(broken, "volumes.json"), '{"format": 1, "volumes": [{"id": "a"}, {"id": "a"}]}');
  assert.throws(() => listVolumes({ root: broken }), /duplicate volume id "a"/);
});

test("printedNumberBreaks finds where the printed numbers stop running on", () => {
  const pages = (labels: (string | null)[]): { index: number; printed: string | null }[] =>
    labels.map((printed, index) => ({ index, printed }));
  assert.deepEqual(printedNumberBreaks(pages([null, "[1]", "[2]", "3", "4", "5"])), []);
  // Roman numbers and empty labels are passed over.
  assert.deepEqual(printedNumberBreaks(pages(["i", "ii", null, "1", "2"])), []);
  // Two unnumbered plates between 72 and 73, 74 or 75: all possible.
  assert.deepEqual(printedNumberBreaks(pages(["72", null, null, "73", "74"])), []);
  assert.deepEqual(printedNumberBreaks(pages(["72", null, null, "75", "76"])), []);
  // The page list of the trial book: 72, two plates, "75" (wrong), 74, 75.
  assert.deepEqual(printedNumberBreaks(pages(["72", null, null, "75", "74", "75"])), [4]);
  // A jump, a repeat and a step back.
  assert.deepEqual(printedNumberBreaks(pages(["566", "573", "574"])), [1]);
  assert.deepEqual(printedNumberBreaks(pages(["5", "5", "6", "4"])), [1, 3]);
  assert.deepEqual(printedNumberBreaks(pages(["72", null, "76"])), [2]);
});

test("stableJson keeps lists of numbers on one line", () => {
  assert.equal(stableJson({ a: [1, 2, 30], b: ["x"], c: [] }), '{\n  "a": [1, 2, 30],\n  "b": [\n    "x"\n  ],\n  "c": []\n}\n');
});
