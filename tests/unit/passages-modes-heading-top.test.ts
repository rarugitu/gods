import assert from "node:assert/strict";
import { test } from "node:test";

import { booksLayout } from "../../tools/lib/passages-modes/layout-books.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  headingNumeral,
  headingTopSeparator,
} from "../../tools/lib/passages-modes/separator-heading-top.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";

// Pages shaped like Bulfinch's: a running head with the page number on
// either side, chapters that open on a page of their own, some under a
// picture with a caption.

const prose = (word: string): string =>
  `${word} was the son of the king, and the people of the country\nheld him in honour for the great deeds that he had done before\nand for the gifts that the gods had given him at his birth.`;
const head = (n: number): string =>
  n % 2 === 0
    ? `${n}\n\nSTORIES OF GODS AND HEROES.`
    : `STORIES OF GODS AND HEROES.\n\n${n}`;

test("heading-top: the numeral of a heading", () => {
  assert.equal(headingNumeral("CHAPTER XIV.", "CHAPTER"), 14);
  assert.equal(headingNumeral("CHAPTER VII .", "CHAPTER"), 7);
  // "Y" is the usual misreading of "V".
  assert.equal(headingNumeral("CHAPTER XXIY.", "CHAPTER"), 24);
  assert.equal(headingNumeral("CHAPTER X X X Y .", "CHAPTER"), 35);
  // What cannot be read is not guessed.
  assert.equal(headingNumeral("CHAPTER XT.", "CHAPTER"), null);
  assert.equal(headingNumeral("CHAPTER X X 5 I V .", "CHAPTER"), null);
  assert.equal(headingNumeral("CHAPTER", "CHAPTER"), null);
});

test("heading-top: chapters open under a heading at the top of a page", () => {
  const pages = testPages(
    [
      `STORIES OF GODS AND HEROES.\n\nCHAPTER I.\n\nINTRODUCTION.\n\n${prose("Saturn")}`,
      `${head(12)}\n\n${prose("Jupiter")}`,
      // Under a picture: head, number, caption, then the heading.
      `${head(13)}\n\nDeucalion and Pyrrha.\n\nCHAPTER II.\n\nPROMETHEUS AND PANDORA.\n\n${prose("Prometheus")}`,
      // A chapter is named in the running text: not a heading.
      `${head(14)}\n\n${prose("Pandora")}\nas was told in Chapter I. of this book, and the story of the gods\nshall be told again in the pages that follow here.`,
      // The numeral is misread.
      `${head(15)}\n\nCHAPTER XT.\n\nAPOLLO AND DAPHNE.\n\n${prose("Apollo")}`,
      `${head(16)}\n\n${prose("Daphne")}`,
    ],
    { printed: ["11", "12", "13", "14", "15", "16"] },
  );
  const context = testContext(pages);
  const found = headingTopSeparator
    .read({ headingWord: "CHAPTER", books: [1, 3] }, "test", MODES)
    .find(context, [0, 5]);
  assert.deepEqual(found, {
    starts: [
      { argument: null, first: 0 },
      { argument: null, first: 2 },
      { argument: null, first: 4 },
    ],
    notes: [],
  });
  assert.deepEqual(context.reports, [
    'scan page 4: the heading reads "CHAPTER XT."; its numeral cannot be read, and it is taken as chapter 3 by its place',
  ]);

  // Through the layout, with the printed page as the address.
  const parts = booksLayout
    .read(
      {
        source: "bulfinch",
        pages: [0, 5],
        books: [1, 3],
        bookTitle: "Chapter {n}",
        separator: "heading-top",
        headingWord: "CHAPTER",
        numbers: "printed-page",
        translators: [],
      },
      "test",
      MODES,
    )
    .build(testContext(pages), "bulfinch");
  assert.deepEqual(
    parts.map((p) => [p.id, p.title, p.pages, p.division, p.spans]),
    [
      [
        "book-1",
        "Chapter 1",
        [0, 1],
        [1],
        [
          [0, 11, 11],
          [1, 12, 12],
        ],
      ],
      [
        "book-2",
        "Chapter 2",
        [2, 3],
        [2],
        [
          [2, 13, 13],
          [3, 14, 14],
        ],
      ],
      [
        "book-3",
        "Chapter 3",
        [4, 5],
        [3],
        [
          [4, 15, 15],
          [5, 16, 16],
        ],
      ],
    ],
  );
});

test("heading-top: a numeral that contradicts its place stops the build", () => {
  // The heading of chapter II was lost by the recognition.
  const pages = testPages([
    `CHAPTER I.\n\n${prose("Saturn")}`,
    `${head(12)}\n\nPROMETHEUS AND PANDORA.\n\n${prose("Prometheus")}`,
    `${head(13)}\n\nCHAPTER III.\n\n${prose("Apollo")}`,
  ]);
  assert.throws(
    () =>
      headingTopSeparator
        .read({ headingWord: "CHAPTER" }, "test", MODES)
        .find(testContext(pages), [0, 2]),
    /the heading on scan page 2 reads "CHAPTER III\." \(3\), but it is heading number 2 on scan pages 0–2/,
  );
  // The row can start at another number: the "books" of the layout say so.
  const later = headingTopSeparator
    .read({ headingWord: "CHAPTER", books: [3, 3] }, "test", MODES)
    .find(testContext(pages), [2, 2]);
  assert.deepEqual(later.starts, [{ argument: null, first: 2 }]);
});

test("heading-top: the options are checked", () => {
  assert.throws(
    () => headingTopSeparator.read({}, "test", MODES),
    /test: the separator "heading-top" needs "headingWord"/,
  );
  assert.throws(
    () =>
      headingTopSeparator.read(
        { headingWord: "CHAPTER", headingLines: 0 },
        "test",
        MODES,
      ),
    /test: "headingLines" must be a whole number from 1/,
  );
  // The heading must stand within the lines the option allows.
  const pages = testPages([
    `${head(13)}\n\nDeucalion and Pyrrha.\n\nCHAPTER II.\n\n${prose("Prometheus")}`,
  ]);
  const near = headingTopSeparator
    .read(
      { headingWord: "CHAPTER", headingLines: 2, books: [2, 2] },
      "t",
      MODES,
    )
    .find(testContext(pages), [0, 0]);
  assert.deepEqual(near.starts, []);
});
