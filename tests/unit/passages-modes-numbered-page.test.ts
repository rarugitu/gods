import assert from "node:assert/strict";
import { test } from "node:test";

import { numberedPageNumbering } from "../../tools/lib/passages-modes/numbering-numbered-page.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import { PassagesError } from "../../tools/lib/passages.ts";

// Pages of a book with plates: text, a plate with a short caption, its empty
// back, a plate whose caption reads as running text, a numbered page of
// names only, a numbered page the recognition found nothing on.
const text =
  "THE RIVER GOD 12\nHere the text of the chapter goes on for some lines\nand here it goes on for another line of the page";
const pages = testPages(
  [
    text,
    "The Goddess ONE",
    "",
    "The Goddess TWO pouring out water from the tree",
    "NAMES 13\nAlpha\nBeta .",
    "",
    text,
  ],
  { printed: ["12", null, null, null, "13", "14", "15"] },
);

const run = (
  raw: Record<string, unknown>,
  given = pages,
): { spans: number[][]; reports: string[] } => {
  const context = testContext(given);
  const { spans } = numberedPageNumbering.read(raw, "test", MODES).number({
    context,
    division: 1,
    side: "translation",
    pages: given.map((page) => page.index),
    label: "Chapter 1",
  });
  return { spans, reports: context.reports };
};

test("numbered-page: every page with a printed number has an address, a plate has none", () => {
  const { spans, reports } = run({ plates: [3] });
  assert.deepEqual(spans, [
    [0, 12, 12],
    [4, 13, 13],
    [5, 14, 14],
    [6, 15, 15],
  ]);
  assert.equal(reports.length, 2);
  assert.match(reports[0] ?? "", /scan pages 1–3 carry no printed number/);
  assert.match(reports[1] ?? "", /scan pages 4–5 have a printed number but/);
});

test("numbered-page: a page with text and without a number is not passed over", () => {
  assert.throws(
    () => run({}),
    (error) =>
      error instanceof PassagesError &&
      /scan pages 3 hold text but have no printed page number/.test(
        error.message,
      ),
  );
  // A roman number is no address either.
  const roman = testPages([text, text], { printed: ["ii", "1"] });
  assert.throws(() => run({}, roman), /scan pages 0 hold text/);
});

test("numbered-page: a plate with a number is a contradiction", () => {
  assert.throws(
    () => run({ plates: [3, 4] }),
    /scan pages 4 are named in "plates" but have a printed page number/,
  );
});

test("numbered-page: checks its option", () => {
  const read = (plates: unknown): unknown =>
    numberedPageNumbering.read({ plates }, "here", MODES);
  assert.throws(() => read("3"), /^PassagesError: here: "plates" must be/);
  assert.throws(() => read([1.5]), /must be a list of scan pages/);
  assert.throws(() => read([3, 3]), /names a scan page twice/);
  assert.doesNotThrow(() => read([3]));
  assert.doesNotThrow(() => read(undefined));
});

test("numbered-page: registered", () => {
  assert.equal(MODES.numbering("numbered-page", "test"), numberedPageNumbering);
});

test("numbered-page: numbers that do not go on across a page without one are a fault", () => {
  const names = testPages([text, "NAMES\nIsis\nPtah", text], {
    printed: ["1", null, "3"],
  });
  assert.throws(
    () => run({}, names),
    /do not go on across pages without a number: 1 on scan page 0, then 3 on 2/,
  );
});

test("numbered-page: a plate without running text needs no entry", () => {
  assert.throws(
    () => run({ plates: [1, 3] }),
    /scan pages 1 are named in "plates" but hold no running text/,
  );
});
