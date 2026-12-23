import assert from "node:assert/strict";
import { test } from "node:test";

import type { Page } from "../../tools/lib/library.ts";
import {
  chapterMarksOf,
  norseMarginChaptersNumbering,
  readRoman,
} from "../../tools/lib/passages-modes/numbering-norse-margin-chapters.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import type { TestContext } from "../../tools/lib/passages-modes/testing.ts";
import { pageFacts } from "../../tools/lib/passages-pages.ts";

// Pages shaped like those of an old English translation of the sagas of
// the kings: the chapters are marked in the outer margin only ("Chapter
// IV. Of the king's death."). The recognition puts the marks of a left
// page before the text and scatters those of a right page over the ends
// of the lines, mostly without the numeral. All sentences are invented.

const prose = (word: string): string =>
  `${word} the king ruled the land for many winters, and the\nharvests were good and there was peace in all the country.\nHe had two sons who went on war expeditions every summer.`;

function number(
  raw: Record<string, unknown>,
  pages: readonly Page[],
  context: TestContext,
) {
  return norseMarginChaptersNumbering.read(raw, "test", MODES).number({
    context,
    division: 1,
    side: "translation",
    pages: pages.map((page) => page.index),
    label: "Saga",
  });
}

test("norse-margin-chapters: roman numerals as they should be written", () => {
  assert.equal(readRoman("I"), 1);
  assert.equal(readRoman("IV"), 4);
  assert.equal(readRoman("XXVIII"), 28);
  assert.equal(readRoman("XLIX"), 49);
  assert.equal(readRoman("LV"), 55);
  // Not numerals, or not written as they should be.
  assert.equal(readRoman("IIII"), null);
  assert.equal(readRoman("VX"), null);
  assert.equal(readRoman("iv"), null);
  assert.equal(readRoman("ITT"), null);
});

test("norse-margin-chapters: the marks of a page and their numerals", () => {
  const marks = chapterMarksOf(
    pageFacts({
      index: 0,
      text: [
        "238 CHRONICLE OF THE",
        "SAGA I.",
        "Chapter",
        "IV.",
        "Of the",
        "king's death.",
        "Then the king fell sick, and his men bore him to the ship. Chapter",
        "The brothers became more famous by this deed, and Chaptek VI.",
        "Great was the fame of it in after times, it is said. Chapter",
        ". ITT",
        "The sixth part of this chapter is lost in the old books.",
      ].join("\n"),
    }),
  );
  assert.deepEqual(
    marks.map((mark) => mark.numeral),
    [4, null, 6, null],
  );
});

test("norse-margin-chapters: the marks are counted and the numerals check the count", () => {
  const pages = testPages([
    // The saga opens: the mark of chapter I with its numeral.
    `THE SAGA\n\nSAGA I.\n\nChapter\n\nI.\nOf the\nland.\n\n${prose("It is said that")}\n\n216`,
    // A right page: two marks at the ends of lines, no numerals.
    `KINGS OF NORWAY. 217\n\n${prose("After him")} Chapter\n${prose("Then his son")} Chapter\n${prose("In those days")}`,
    // No mark: the chapter runs on.
    `218 CHRONICLE OF THE\n\nSAGA I.\n\n${prose("Now it is told that")}`,
    // A left page: the numeral agrees with the count.
    `KINGS OF NORWAY. 219\n\nChapter\nIV.\nOf the\nsons.\n\n${prose("The sons of")}`,
  ]);
  const context = testContext(pages);
  const result = number({}, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 1],
    [1, 1, 3],
    [2, 3, 3],
    [3, 3, 4],
  ]);
  // The chapters of pages 1 and 2 are known from the count alone.
  assert.deepEqual(result.counted, [1, 2]);
  assert.equal(result.estimated, undefined);
  assert.ok(
    context.reports.some((line) => line.includes("follow by counting")),
  );
});

test("norse-margin-chapters: a numeral ahead of the count marks the pages as estimated", () => {
  const pages = testPages([
    `THE SAGA\n\nChapter\nI.\n\n${prose("It is said that")}`,
    // A mark was lost on this page or the next.
    `KINGS OF NORWAY. 217\n\n${prose("After him")} Chapter\n${prose("Then his son")}`,
    `218 CHRONICLE OF THE\n\n${prose("Now it is told that")}`,
    `KINGS OF NORWAY. 219\n\nChapter\nIV.\n\n${prose("The sons of")}`,
  ]);
  const context = testContext(pages);
  const result = number({}, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 1],
    [1, 1, 2],
    [2, 2, 2],
    [3, 2, 4],
  ]);
  assert.deepEqual(result.estimated, [0, 1, 2, 3]);
  assert.equal(result.maxError, 1);
  assert.ok(
    context.reports.some(
      (line) =>
        line.includes("the mark of chapter 4 stands on scan page 3") &&
        line.includes("chapter 3 is due"),
    ),
  );

  // After a look at the images: what opens on each page that was unsure.
  const seen = testContext(pages, {
    data: {
      1: { opens: [2, 2] },
      2: { opens: [3, 3], top: true },
    },
  });
  const placed = number({}, pages, seen);
  assert.deepEqual(placed.spans, [
    [0, 1, 1],
    [1, 1, 2],
    [2, 3, 3],
    [3, 3, 4],
  ]);
  assert.equal(placed.estimated, undefined);
  assert.equal(placed.counted, undefined);
  assert.deepEqual(seen.asked, ["data 1", "data 2"]);
});

test("norse-margin-chapters: a numeral that cannot be right is reported and the mark counts", () => {
  const pages = testPages([
    `THE SAGA\n\nChapter\nI.\n\n${prose("It is said that")}`,
    `218 CHRONICLE OF THE\n\nChapter\nL.\n\n${prose("After him")}`,
  ]);
  const context = testContext(pages);
  const result = number({}, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 1],
    [1, 1, 2],
  ]);
  assert.ok(
    context.reports.some((line) =>
      line.includes('"L" on scan page 1, where chapter 2 is due'),
    ),
  );
});

test("norse-margin-chapters: what the mode refuses", () => {
  const pages = testPages([
    `THE SAGA\n\nChapter\nI.\n\n${prose("It is said that")}`,
    `KINGS OF NORWAY. 217\n\n${prose("After him")} Chapter\n${prose("Then his son")}`,
  ]);
  assert.throws(
    () => norseMarginChaptersNumbering.read({ chapterMaxGap: "5" }, "t", MODES),
    /"chapterMaxGap" must be a whole number/,
  );
  // No mark at all.
  const bare = testPages([`THE SAGA\n\n${prose("It is said that")}`]);
  assert.throws(
    () => number({}, bare, testContext(bare)),
    /no chapter mark was read/,
  );
  // Overrides of the wrong shape.
  for (const data of [
    { opens: [2] },
    { opens: [3, 2] },
    { opens: [], top: true },
    { opens: [2, 2], other: 1 },
    "2",
  ]) {
    assert.throws(
      () => number({}, pages, testContext(pages, { data: { 1: data } })),
      /the "data" of an override must be/,
    );
  }
  // An override that names a chapter that opened before the page.
  assert.throws(
    () =>
      number({}, pages, testContext(pages, { data: { 1: { opens: [1, 1] } } })),
    /chapter 1 opens on scan page 1, but chapter 1 opened before the page/,
  );
  // An override that skips a chapter when every page before it was seen.
  assert.throws(
    () =>
      number(
        {},
        pages,
        testContext(pages, {
          data: { 0: { opens: [1, 1] }, 1: { opens: [3, 3] } },
        }),
      ),
    /all of them were seen/,
  );
  assert.equal(
    MODES.numbering("norse-margin-chapters", "test"),
    norseMarginChaptersNumbering,
  );
});
