import assert from "node:assert/strict";
import { test } from "node:test";

import type { Page } from "../../tools/lib/library.ts";
import {
  chapterMarksIn,
  chaptersInTextNumbering,
  romanOf,
} from "../../tools/lib/passages-modes/numbering-chapters-in-text.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import type { TestContext } from "../../tools/lib/passages-modes/testing.ts";
import { pageFacts } from "../../tools/lib/passages-pages.ts";

// Pages shaped like those of two old translations: one prints the number of
// a chapter in the running text ("… no further. 3. Now the river …"), the
// other a roman numeral and the number of the first paragraph at the start
// of a line ("III. 1. Now the river …"). All sentences are invented.

const FILL =
  "and the people of that land hold the river in great honour,\nand they bring to it the first fruits of every harvest";

function number(
  raw: Record<string, unknown>,
  pages: readonly Page[],
  context: TestContext,
) {
  return chaptersInTextNumbering.read(raw, "test", MODES).number({
    context,
    division: 2,
    side: "translation",
    pages: pages.map((page) => page.index),
    label: "Book II",
  });
}

const ARABIC = { chapterNumerals: "arabic" };
const ROMAN = { chapterNumerals: "roman" };

test("chapters-in-text: where a chapter can open in a line", () => {
  const tokens = (text: string, numerals: "arabic" | "roman") =>
    chapterMarksIn(pageFacts({ index: 0, text }), numerals).map(
      (mark) => mark.token,
    );
  assert.deepEqual(tokens("we went no further. 32.", "arabic"), ["32"]);
  assert.deepEqual(tokens("so they say : 40, but the manner", "arabic"), [
    "40",
  ]);
  assert.deepEqual(tokens("of the god. 1 08. Then the king", "arabic"), [
    "108",
  ]);
  // The mark of a note, a date, a reference and a number in the text.
  assert.deepEqual(tokens("the temple 57 but lately built", "arabic"), []);
  assert.deepEqual(tokens("see iii. 27 and the note", "arabic"), []);
  assert.deepEqual(tokens("VII. 1. As to the fish", "roman"), ["VII"]);
  assert.deepEqual(tokens("XXV.1 1. They do better", "roman"), ["XXV"]);
  assert.deepEqual(tokens("XL VI.1 1. And this is", "roman"), ["XLVI"]);
  assert.deepEqual(tokens("1. I.2 While all men", "roman"), ["1"]);
  // A second paragraph, a reference in a note, a heading.
  assert.deepEqual(tokens("2. And the priests say", "roman"), []);
  assert.deepEqual(tokens("Cf. IX. 2. The name is", "roman"), []);
  assert.deepEqual(tokens("IX. The name is older", "roman"), []);
});

test("chapters-in-text: roman numerals", () => {
  assert.deepEqual([1, 4, 9, 14, 40, 49, 52, 80, 99].map(romanOf), [
    "I",
    "IV",
    "IX",
    "XIV",
    "XL",
    "XLIX",
    "LII",
    "LXXX",
    "XCIX",
  ]);
});

test("chapters-in-text: a page holds the chapter carried over and those that open on it", () => {
  const pages = testPages([
    `BOOK II\nTHE SECOND BOOK\n1. When the king had died ${FILL}`,
    `12 HISTORY\n${FILL} until evening. 2. Now the river ${FILL}: 3, but the hills\n${FILL}`,
    `BOOK II 13\n${FILL}`,
    `14 HISTORY\n4. After him the son ${FILL}`,
  ]);
  const context = testContext(pages);
  const result = number(ARABIC, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 1],
    [1, 1, 3],
    [2, 3, 3],
    [3, 4, 4],
  ]);
  assert.deepEqual(result.counted, [2]);
  assert.equal(result.estimated, undefined);
  assert.match(context.reports.join("\n"), /at the top of scan pages 3/);
});

test("chapters-in-text: a number lost inside a page opens there", () => {
  const pages = testPages([
    `1. When the king had died ${FILL}. 2. Now the river ${FILL}`,
    `${FILL}. 3. The hills ${FILL}. i6$. The marsh ${FILL}. 5. The sea ${FILL}`,
    `${FILL}. 6. The isles ${FILL}`,
  ]);
  const context = testContext(pages);
  const result = number(ARABIC, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 2],
    [1, 2, 5],
    [2, 5, 6],
  ]);
  assert.equal(result.estimated, undefined);
  assert.match(context.reports.join("\n"), /4 on scan page 1/);
});

test("chapters-in-text: a number lost at a page break is estimated until an override settles it", () => {
  const pages = testPages([
    `1. When the king had died ${FILL}. 2. Now the river ${FILL}`,
    `${FILL}. 4. The marsh ${FILL}. 5. The sea ${FILL}`,
  ]);
  const doubtful = testContext(pages);
  const guess = number(ARABIC, pages, doubtful);
  assert.deepEqual(guess.estimated, [0, 1]);
  assert.equal(guess.maxError, 1);
  assert.match(doubtful.reports.join("\n"), /3 was not read/);

  const told = testContext(pages, { data: { 0: { opens: [1, 3] } } });
  const sure = number(ARABIC, pages, told);
  assert.deepEqual(sure.spans, [
    [0, 1, 3],
    [1, 3, 5],
  ]);
  assert.equal(sure.estimated, undefined);
  assert.deepEqual(told.asked, ["data 0"]);

  // Told that the page opens 1 and 2 only, the other page has the third.
  const other = testContext(pages, { data: { 0: { opens: [1, 2] } } });
  const settled = number(ARABIC, pages, other);
  assert.deepEqual(settled.spans, [
    [0, 1, 2],
    [1, 2, 5],
  ]);
  assert.equal(settled.estimated, undefined);
});

test("chapters-in-text: a figure in the text opens nothing", () => {
  const pages = testPages([
    `1. When the king had died ${FILL}. 2. Now the river ${FILL}`,
    `${FILL}. 4. of the priests came and 90. of the people ${FILL}`,
    `${FILL}. 3. The hills ${FILL}`,
  ]);
  const context = testContext(pages);
  const result = number(ARABIC, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 2],
    [1, 2, 2],
    [2, 2, 3],
  ]);
  assert.match(
    context.reports.join("\n"),
    /not used.*4 on scan page 1, 90 on scan page 1/,
  );
});

test("chapters-in-text: roman numerals are read by their shape where they are due", () => {
  const pages = testPages([
    `ADDRESS\n1. I.2 While all men ${FILL}\n2. And yet ${FILL}`,
    `ON FISH\nIL 1. As to the fish ${FILL}\n1 Cf. IV. 1. The name is old and strange`,
    `${FILL}\nIIL 1. The hills ${FILL}\n2. And yet ${FILL}`,
  ]);
  const context = testContext(pages);
  const result = number(ROMAN, pages, context);
  assert.deepEqual(result.spans, [
    [0, 1, 1],
    [1, 2, 2],
    [2, 2, 3],
  ]);
});

test("chapters-in-text: overrides are checked", () => {
  const pages = testPages([
    `1. When the king had died ${FILL}. 2. Now the river ${FILL}`,
    `${FILL}. 3. The hills ${FILL}`,
  ]);
  const run = (data: Record<number, unknown>) =>
    number(ARABIC, pages, testContext(pages, { data }));
  assert.throws(() => run({ 1: { holds: "notes" } }), /must be \{"opens"/);
  assert.throws(() => run({ 1: { opens: [3, 2] } }), /must be \{"opens"/);
  assert.throws(() => run({ 1: {} }), /must be \{"opens"/);
  assert.throws(() => run({ 1: { opens: [2, 3] } }), /but 2 opened before/);
  assert.throws(
    () => run({ 0: { opens: [1, 1] }, 1: { opens: [3, 3] } }),
    /2 would open between 1 and 3/,
  );
  assert.deepEqual(run({ 1: { opens: [] } }).spans, [
    [0, 1, 2],
    [1, 2, 2],
  ]);
  assert.deepEqual(run({ 1: { carries: false } }).spans, [
    [0, 1, 2],
    [1, 3, 3],
  ]);
});

test("chapters-in-text: options and texts it cannot number are refused", () => {
  const read = (raw: Record<string, unknown>) =>
    chaptersInTextNumbering.read(raw, "test", MODES);
  assert.throws(() => read({}), /"chapterNumerals" must be/);
  assert.throws(
    () => read({ ...ARABIC, chapterMaxGap: -1 }),
    /"chapterMaxGap" must be/,
  );
  const none = testPages([`${FILL}. ${FILL}`]);
  assert.throws(
    () => number(ARABIC, none, testContext(none)),
    /no chapter number was read/,
  );
  const early = testPages([`${FILL}`, `1. When the king had died ${FILL}`]);
  assert.throws(
    () => number(ARABIC, early, testContext(early)),
    /stands before chapter 1/,
  );
});

test("chapters-in-text: a lost number never lands on a page whose override leaves it out", () => {
  const pages = testPages([
    `1. When the king had died ${FILL}. 2. Now the river ${FILL}`,
    `${FILL}`,
    `4. The marsh ${FILL}. 5. The sea ${FILL}`,
  ]);
  const result = number(
    ARABIC,
    pages,
    testContext(pages, { data: { 2: { opens: [4, 5], carries: false } } }),
  );
  assert.deepEqual(result.spans, [
    [0, 1, 2],
    [1, 2, 3],
    [2, 4, 5],
  ]);
  assert.deepEqual(result.estimated, [0, 1]);
});

test("chapters-in-text: an override that says nothing is refused", () => {
  const pages = testPages([
    `1. When the king had died ${FILL}. 2. Now the river ${FILL}`,
    `${FILL}`,
    "A PLATE",
  ]);
  const run = (data: Record<number, unknown>) => () =>
    number(ARABIC, pages, testContext(pages, { data }));
  assert.throws(run({ 1: { carries: false } }), /no chapter opens on the page/);
  assert.throws(
    run({ 1: { opens: [], carries: false } }),
    /no chapter opens on the page/,
  );
  assert.throws(run({ 2: { carries: false } }), /has no running text/);
});
