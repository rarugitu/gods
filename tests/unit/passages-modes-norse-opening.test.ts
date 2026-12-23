import assert from "node:assert/strict";
import { test } from "node:test";

import {
  norseOpeningNumbering,
  openingsOf,
  readOpeningNumber,
} from "../../tools/lib/passages-modes/numbering-norse-opening.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import type { TestContext } from "../../tools/lib/passages-modes/testing.ts";
import { pageFacts } from "../../tools/lib/passages-pages.ts";
import type { Page } from "../../tools/lib/library.ts";

// Pages shaped like those of two books. A translation of the Poetic Edda:
// a running head in the first line, stanzas that open with their number and
// a full stop, and notes at the foot that open with the numbers of the
// stanzas. A German
// Younger Edda without running heads: the number of a chapter alone on a
// line above its prose, the numbers of quoted stanzas alone above verse,
// the page number at the foot. All sentences are invented.

const facts = (text: string) => pageFacts({ index: 0, text });

function number(
  raw: Record<string, unknown>,
  pages: readonly Page[],
  context: TestContext,
) {
  return norseOpeningNumbering.read(raw, "test", MODES).number({
    context,
    division: 1,
    side: "translation",
    pages: pages.map((page) => page.index),
    label: "Song",
  });
}

const stanza = (n: string, word: string): string =>
  `${n} ${word} I ask of the ancient ones,\nOf high and low in the halls of old;\nThe ${word.toLowerCase()} tale as I heard it told,\nOf days long gone and deeds of men.`;

test("norse-opening: what a token reads as", () => {
  assert.equal(readOpeningNumber("12"), 12);
  assert.equal(readOpeningNumber("I"), 1);
  assert.equal(readOpeningNumber("no"), 110);
  assert.equal(readOpeningNumber("1 8"), 18);
  assert.equal(readOpeningNumber("lO"), 10);
  // Not a number of a unit: a leading zero, four digits, other letters.
  assert.equal(readOpeningNumber("0"), null);
  assert.equal(readOpeningNumber("1234"), null);
  assert.equal(readOpeningNumber("x"), null);
});

test("norse-opening: the lines that could open a unit", () => {
  const found = openingsOf(
    facts(
      [
        "[12]",
        "Poetic Edda",
        "12. Hearing I ask from all the tribes,",
        "Both high and low of the watchman's kin;",
        "I. Then sought the gods their seats of doom,",
        "I. e., the giants. The line is doubtful.",
        "I. THE SONG OF THE WISE WOMAN",
        "59- Fling back the gates of the giant's hall,",
        "no. the reading of the paper copy",
        "14.",
        "The fourteenth stands alone above its lines",
      ].join("\n"),
    ),
  );
  assert.deepEqual(
    found.map((o) => [o.line, o.value, o.plain]),
    [
      [2, 12, true],
      [4, 1, false],
      [7, 59, true],
      [9, 14, true],
    ],
  );
});

test("norse-opening: a page takes the numbers that open on it", () => {
  const pages = testPages([
    // The poem opens; the notes below repeat the numbers.
    `The Song\n\n${stanza("1.", "Hearing")}\n\n${stanza("2.", "Memory")}\n\n1. A request for silence, as in other poems of the kind.\n2. The speaker is old; the line is found in one copy only.`,
    // The end of stanza 2 stands above 3, so the page starts with 2.
    `Poetic Edda\n\nAnd the tale of old was told again.\n\n${stanza("3.", "Giants")}\n\n${stanza("4.", "Earth")}\n\n3. Some editors put this stanza after the fifth one.`,
    // Only the end of stanza 4 and notes: no number opens here.
    `The Song\n\nAnd the earth was green with growing leeks,\nAs the sun shone bright on the stones of the hall.\n\n4. The leek stands for all that grows from the ground.`,
    // A number lost by the recognition between two that were read.
    `Poetic Edda\n\n${stanza("5.", "Sun")}\n\nThe moon knew not what might was his,\nThe stars knew not where their stations were.\n\n${stanza("7.", "Gods")}`,
  ]);
  const context = testContext(pages);
  const result = number({ openingNotes: true }, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 2],
    [1, 2, 4],
    [2, 4, 4],
    [3, 5, 7],
  ]);
  assert.deepEqual(result.counted, [2]);
  assert.equal(result.estimated, undefined);
  assert.ok(
    context.reports.some((line) =>
      line.includes("6 on scan page 3 (between 5 and 7, both read there)"),
    ),
  );
  assert.ok(
    context.reports.some((line) =>
      line.includes("no number opens on scan pages 2"),
    ),
  );
});

test("norse-opening: a number lost between two pages is estimated until an override places it", () => {
  const pages = testPages([
    `Poetic Edda\n\n${stanza("1.", "Hearing")}\n\n${stanza("2.", "Memory")}`,
    // The number of stanza 3 was not recognised; it stands on this page.
    `The Song\n\n${stanza("", "Giants")}\n\n${stanza("4.", "Earth")}\n\n${stanza("5.", "Sun")}`,
  ]);
  const context = testContext(pages);
  const result = number({}, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 2],
    [1, 2, 5],
  ]);
  assert.deepEqual(result.estimated, [0, 1]);
  assert.equal(result.maxError, 1);
  assert.ok(
    context.reports.some(
      (line) =>
        line.includes("3 was not read") &&
        line.includes("scan pages 0–1") &&
        line.includes('"firstLine"'),
    ),
  );

  // After a look at the image: 3 is the first number to open on the page.
  const seen = testContext(pages, { firstLine: { 1: 3 } });
  const placed = number({}, pages, seen);
  assert.deepEqual(placed.spans, [
    [0, 1, 2],
    [1, 3, 5],
  ]);
  assert.equal(placed.estimated, undefined);
  assert.deepEqual(seen.asked, ["firstLine 1"]);
});

test("norse-opening: an override says that a page holds only notes", () => {
  const pages = testPages([
    `Poetic Edda\n\n${stanza("1.", "Hearing")}\n\n1. A long note on the first stanza that runs over to the next page`,
    `The Song\n\nof the book, where it ends with a remark on the copies of the poem\nand on the order in which the editors have set the stanzas.`,
    `Poetic Edda\n\n${stanza("2.", "Memory")}`,
  ]);
  const plain = number({ openingNotes: true }, pages, testContext(pages));
  assert.deepEqual(
    plain.spans.map((span) => span[0]),
    [0, 1, 2],
  );
  const context = testContext(pages, { data: { 1: { holds: "notes" } } });
  const result = number({ openingNotes: true }, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 1],
    [2, 2, 2],
  ]);
  assert.throws(
    () =>
      number(
        {},
        pages,
        testContext(pages, { data: { 1: { holds: "nothing" } } }),
      ),
    /\{"holds": "notes"\} or \{"holds": "text"\}/,
  );
});

test("norse-opening: numbers that stand alone above prose (openingBare)", () => {
  const prose = (opening: string): string =>
    `${opening} und fragte weiter nach den Göttern und ihren Wohnungen,\nund der Hohe gab ihm Antwort auf jede seiner Fragen, so gut\ner es vermochte, und nannte ihm die Namen der Hallen im Himmel.`;
  const pages = testPages([
    // The heading, chapter 1, a stanza without number, chapter 2.
    `Die Betörung\n\nI\n\n${prose("önig Gylfi herrschte über das Land")}\n\nGefjon zog von Gylfi,\nglückhaft und beredt.\n\n2\n${prose("önig Gylfi war ein kluger Mann")}\n\n49`,
    // Text of chapter 2 runs on; a numbered stanza; chapter 3 with a stray
    // stroke beside its number; the page number at the foot.
    `${prose("er reiste unerkannt in das Land")}\n\n3\nHerr des Landes soll hören,\nhör das Blut des Weisen.\n\n3 |\n${prose("a sagte Gangleri: Wer ist der höchste")}\n\n50`,
    // No chapter opens here.
    `${prose("und so ging die Rede lange fort")}\n\n4\nIn des Sohnes Halle,\nmanches mag ich sagen.\n\n51`,
    // Chapter 4 at the very top of the page.
    `4\n${prose("a fragte Gangleri: Was war der Anfang")}\n\n52`,
  ]);
  const context = testContext(pages);
  const result = number({ openingBare: 38 }, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 2],
    [1, 2, 3],
    [2, 3, 3],
    [3, 4, 4],
  ]);
  assert.deepEqual(result.counted, [2]);
  // Without the key such numbers are not read at all.
  assert.throws(
    () => number({}, pages, testContext(pages)),
    /no opening number was read/,
  );
});

test("norse-opening: what the mode refuses", () => {
  const pages = testPages([
    `Poetic Edda\n\n${stanza("1.", "Hearing")}\n\n${stanza("2.", "Memory")}`,
    `The Song\n\n${stanza("3.", "Giants")}`,
  ]);
  assert.throws(
    () => norseOpeningNumbering.read({ openingNotes: "yes" }, "test", MODES),
    /"openingNotes" must be true or false/,
  );
  assert.throws(
    () => norseOpeningNumbering.read({ openingMaxGap: -1 }, "test", MODES),
    /"openingMaxGap" must be a whole number/,
  );
  assert.throws(
    () => norseOpeningNumbering.read({ openingBare: "38" }, "test", MODES),
    /"openingBare" must be a whole number/,
  );
  // An override that names a number that opened before the page.
  assert.throws(
    () => number({}, pages, testContext(pages, { firstLine: { 1: 2 } })),
    /2 is the first number to open on scan page 1, but 2 opened before the page/,
  );
  assert.equal(MODES.numbering("norse-opening", "test"), norseOpeningNumbering);
});
