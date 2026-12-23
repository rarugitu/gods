import assert from "node:assert/strict";
import { test } from "node:test";

import {
  hasSiglum,
  headAndVerse,
  headRange,
  headRangeReading,
  latinHeadRangeNumbering,
  noteLike,
} from "../../tools/lib/passages-modes/numbering-latin-head-range.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import { pageFacts } from "../../tools/lib/passages-pages.ts";
import { PassagesError } from "../../tools/lib/passages.ts";

// The numbering "latin-head-range" on invented pages shaped like Frazer's
// Fasti: the head of a Latin page names its lines, the notes stand at the
// foot, and the English page facing it carries no verse numbers.

const WORDS = [
  "tempora",
  "sidera",
  "munera",
  "carmina",
  "nomina",
  "flumina",
  "limina",
];
const line = (n: number): string =>
  `${WORDS[n % WORDS.length]} cum causis canimus per annum ${WORDS[(n * 3 + 1) % WORDS.length]}`;
const verse = (from: number, to: number): string =>
  Array.from({ length: to - from + 1 }, (_, i) => line(from + i)).join("\n");
const NOTES =
  "165. post haec scitabar Bentley.\n. anno A: annum U.\n170, nec tamen AUMm: non tamen D.";
const ENGLISH =
  "OMENS AT NEW YEAR 13\nThen I asked why the first day was not free of lawsuits, and he\ntold me the cause in a few words which I have kept in mind.";

const facts = (text: string) => pageFacts({ index: 0, text });

test("latin-head-range: the two numbers a head ends in", () => {
  assert.deepEqual(headRange(["12 JANUARY I. 163-194"]), [163, 194]);
  assert.deepEqual(headRange(["OVID", "FASTI, II. 27—60"]), [27, 60]);
  assert.deepEqual(headRange(["224 APRIL IV. 9II-940."]), [911, 940]);
  assert.deepEqual(
    headRange(["165 170 175", "58 MARCH III. lO5~l32"]),
    [105, 132],
  );
  // The numbers are given as they were read, also where they cannot be right.
  assert.deepEqual(headRange(["MAY V. 505-590"]), [505, 590]);
  assert.equal(headRange(["OVID"]), null);
  assert.equal(headRange(["MARCH ills BBs"]), null);
  assert.equal(headRange([]), null);
});

test("latin-head-range: lines of the notes at the foot", () => {
  assert.ok(noteLike("165. post haec scitabar Bentley."));
  assert.ok(noteLike(". anno A: annum U."));
  assert.ok(noteLike("31-32. These two lines are omitted by some."));
  assert.ok(noteLike("nec tamen AUMm: non tamen D."));
  assert.ok(
    noteLike(
      "this line of small type runs on much further than any line of the verse above it could",
    ),
  );
  assert.ok(!noteLike("tempora cum causis latium digesta per annum"));
  assert.ok(!noteLike("DIDO regina venit ad litora nostra"));
  assert.ok(hasSiglum("omitted by AUMm:"));
  assert.ok(hasSiglum("so 4S: others"));
  assert.ok(!hasSiglum("Caesar Germanice voltu DIDO"));
});

test("latin-head-range: head, verse and notes of a page", () => {
  const page = facts(
    `165 170\n12 JANUARY I. 163-168\n${verse(163, 168)}\n${NOTES}`,
  );
  const { head, verse: lines } = headAndVerse(page);
  assert.deepEqual(head, ["165 170", "12 JANUARY I. 163-168"]);
  assert.equal(lines.length, 6);
  assert.equal(lines[0], line(163));
  // A margin number read in front of its line does not open the notes if
  // plain verse follows it.
  const speck = facts(
    `OVID\n${verse(1, 2)}\n685; ${line(3)}\n${verse(4, 8)}\n${NOTES}`,
  );
  assert.equal(headAndVerse(speck).verse.length, 8);
});

test("latin-head-range: a range is believed if the page or its neighbours bear it out", () => {
  const p = (head: string, from: number, to: number) =>
    facts(`${head}\n${verse(from, to)}\n${NOTES}`);
  const first = p("12 JANUARY I. 1-10", 1, 10);
  const second = p("14 JANUARY I. 11-20", 11, 20);
  const third = p("16 JANUARY I. 21-30", 21, 30);
  assert.deepEqual(headRangeReading(second, first, third), {
    count: 10,
    reads: [{ value: 11, weight: 3 }],
  });
  // "15-20" for 11-20: neither the lines counted nor the page before agree,
  // but the page after bears out the end and the page before the start.
  const misread = p("14 JANUARY I. 15-20", 11, 20);
  assert.deepEqual(headRangeReading(misread, first, third), {
    count: 10,
    reads: [{ value: 11, weight: 3 }],
  });
  // Without neighbours the same head says nothing: the lines are counted.
  assert.deepEqual(headRangeReading(misread), { count: 10, reads: [] });
  // "11-80" for 11-20: the start follows the page before; the end is
  // not believed, so the lines are counted.
  const longEnd = p("14 JANUARY I. 11-80", 11, 20);
  assert.deepEqual(headRangeReading(longEnd, first, p("16 JANUARY", 21, 30)), {
    count: 10,
    reads: [{ value: 11, weight: 3 }],
  });
  // A line lost by the recognition: the head still gives the whole count.
  const lost = facts(`14 JANUARY I. 11-20\n${verse(11, 19)}\n${NOTES}`);
  assert.deepEqual(headRangeReading(lost, first, third), {
    count: 10,
    reads: [{ value: 11, weight: 3 }],
  });
  // No range in the head: the first page of a book.
  assert.deepEqual(headRangeReading(p("FASTORUM LIBER PRIMUS", 1, 10)), {
    count: 10,
    reads: [],
  });
});

test("latin-head-range: both sides of a book", () => {
  const texts = [
    `FASTORUM LIBER PRIMUS\n${verse(1, 8)}\n${NOTES}`, // 0: no range
    ENGLISH,
    `4 JANUARY I. 9-18\n${verse(9, 18)}\n${NOTES}`, // 2
    ENGLISH,
    `6 JANUARY I. 1g-2B\n${verse(19, 28)}`, // 4: the range was not read
    ENGLISH,
    `8 JANUARY I. 29-36\n${verse(29, 36)}\n${NOTES}`, // 6
    ENGLISH,
  ];
  const context = testContext(testPages(texts));
  const numbering = latinHeadRangeNumbering.read(
    { facingError: 1 },
    "test",
    context.modes,
  );
  const translation = numbering.number({
    context,
    division: 1,
    side: "translation",
    pages: [1, 3, 5, 7],
    label: "book 1",
  });
  assert.deepEqual(translation, {
    spans: [
      [1, 1, 8],
      [3, 9, 18],
      [5, 19, 28],
      [7, 29, 36],
    ],
    estimated: [1, 3, 5, 7],
    maxError: 1,
  });
  // Nothing is reported for the run that the translation makes.
  assert.deepEqual(context.reports, []);
  const original = numbering.number({
    context,
    division: 1,
    side: "original",
    pages: [0, 2, 4, 6],
    label: "book 1 (original)",
  });
  assert.deepEqual(original.spans, [
    [0, 1, 8],
    [2, 9, 18],
    [4, 19, 28],
    [6, 29, 36],
  ]);
  assert.equal(original.estimated, undefined);
  // A book starts at line 1, so its first page needs no number. The page
  // whose head was not read is counted on from the pages beside it.
  assert.deepEqual(original.counted, [4]);
  assert.deepEqual(context.reports, []);
});

test("latin-head-range: overrides are those of the original pages", () => {
  const texts = [
    `MARCH ills BBs\n${verse(1, 10)}`, // 0: no range read
    ENGLISH,
    `OVID\n${verse(11, 20)}`, // 2: none either
    ENGLISH,
  ];
  const context = testContext(testPages(texts), {
    firstLine: { 0: 85 },
    lines: { 0: 10 },
  });
  const numbering = latinHeadRangeNumbering.read(
    { facingError: 1 },
    "test",
    context.modes,
  );
  const translation = numbering.number({
    context,
    division: 2,
    side: "translation",
    pages: [1, 3],
    label: "book 2",
  });
  assert.deepEqual(translation.spans, [
    [1, 85, 94],
    [3, 95, 104],
  ]);
  assert.ok(context.asked.includes("firstLine 0"));
});

test("latin-head-range: the facing error is required", () => {
  const modes = testContext([]).modes;
  assert.deepEqual(latinHeadRangeNumbering.keys, ["facingError"]);
  for (const raw of [{}, { facingError: 0 }, { facingError: 1.5 }]) {
    assert.throws(
      () => latinHeadRangeNumbering.read(raw, "test", modes),
      PassagesError,
    );
  }
});
