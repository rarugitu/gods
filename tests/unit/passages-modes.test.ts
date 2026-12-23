import assert from "node:assert/strict";
import { test } from "node:test";

import { firstLineHead } from "../../tools/lib/passages-modes/head-first-line.ts";
import { linesBeforeHead } from "../../tools/lib/passages-modes/head-lines-before.ts";
import { booksLayout } from "../../tools/lib/passages-modes/layout-books.ts";
import { marginNumbering } from "../../tools/lib/passages-modes/numbering-margin.ts";
import { printedPageNumbering } from "../../tools/lib/passages-modes/numbering-printed-page.ts";
import { runningHeadNumbering } from "../../tools/lib/passages-modes/numbering-running-head.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import { notesHeadSeparator } from "../../tools/lib/passages-modes/separator-notes-head.ts";
import { proseAfterGapSeparator } from "../../tools/lib/passages-modes/separator-prose-after-gap.ts";
import { proseSeparator } from "../../tools/lib/passages-modes/separator-prose.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import type {
  Modes,
  NumberingMode,
} from "../../tools/lib/passages-modes/types.ts";
import { pageFacts } from "../../tools/lib/passages-pages.ts";
import { PassagesError } from "../../tools/lib/passages.ts";

// How a mode is tested: on a few pages written out here, through
// `testContext`, without a stored volume. Each mode has its test next to
// the others in this file or in a file of its own
// (tests/unit/passages-modes-<name>.test.ts).

const verse = (from: number, to: number, every = 0): string =>
  Array.from({ length: to - from + 1 }, (_, i) => {
    const n = from + i;
    return `Wiersz numer ${n} stoi tutaj cały${every > 0 && n % every === 0 ? ` ${n}` : ""}`;
  }).join("\n");
const prose =
  "Tu idzie treść księgi, pisana prozą w kilku słowach\ndalej idzie treść księgi, pisana prozą w kilku słowach\ni jeszcze dalej to samo, pisane prozą w kilku słowach";

test("head readers: what the number in the running head means", () => {
  const facts = pageFacts({
    index: 0,
    text: `w. 256 X I Ę G A I. 13\n${verse(1, 4)}`,
  });
  assert.deepEqual(firstLineHead.firstNumbers(facts), [
    { value: 256, weight: 1 },
  ]);
  assert.deepEqual(linesBeforeHead.firstNumbers(facts), [
    { value: 257, weight: 1 },
  ]);
  const bare = pageFacts({ index: 0, text: verse(1, 4) });
  assert.deepEqual(firstLineHead.firstNumbers(bare), []);
});

test("numbering: one line number in the running head", () => {
  const pages = testPages([
    `KSIĘGA I.\n${verse(1, 8)}`,
    `w. 8 KSIĘGA I. 2\n${verse(9, 18)}`,
    verse(19, 28),
    `w. 28 KSIĘGA I. 4\n${verse(29, 34)}`,
  ]);
  const context = testContext(pages);
  const numbering = runningHeadNumbering.read(
    { runningHead: "lines-before" },
    "test",
    context.modes,
  );
  const result = numbering.number({
    context,
    division: 1,
    side: "translation",
    pages: [0, 1, 2, 3],
    label: "book 1",
  });
  assert.deepEqual(result, {
    spans: [
      [0, 1, 8],
      [1, 9, 18],
      [2, 19, 28],
      [3, 29, 34],
    ],
    counted: [2],
  });
  assert.deepEqual(context.reports, []);
});

test("numbering: numbers at the ends of lines, with overrides", () => {
  const pages = testPages([verse(1, 10, 5), verse(11, 20, 5), verse(21, 30)]);
  const number = (context: ReturnType<typeof testContext>) =>
    marginNumbering.read({}, "test", context.modes).number({
      context,
      division: 2,
      side: "original",
      pages: [0, 1, 2],
      label: "book 2 (original)",
    });
  assert.deepEqual(number(testContext(pages)).spans, [
    [0, 1, 10],
    [1, 11, 20],
    [2, 21, 30],
  ]);
  // The first line of the last page set by hand: the numbering jumps there.
  const context = testContext(pages, { firstLine: { 2: 26 } });
  const jumped = number(context);
  assert.deepEqual(jumped.spans[2], [2, 26, 35]);
  assert.deepEqual(jumped.breaks, [[2, 5]]);
  assert.deepEqual(context.asked, ["firstLine 2"]);
  assert.match(
    context.reports.join("\n"),
    /book 2 \(original\): the printed numbering jumps ahead 5 lines at scan page 2/,
  );
});

test("numbering: the printed page is the address", () => {
  const pages = testPages([verse(1, 5), verse(6, 10), "", verse(11, 15)], {
    printed: ["7", "8", null, null],
  });
  const numbering = printedPageNumbering.read({}, "test", MODES);
  const input = {
    division: 1,
    side: "translation" as const,
    label: "book 1",
  };
  const context = testContext(pages);
  assert.deepEqual(
    numbering.number({ ...input, context, pages: [0, 1, 2] }).spans,
    [
      [0, 7, 7],
      [1, 8, 8],
    ],
  );
  // A page with text and no printed number cannot be addressed.
  assert.throws(
    () => numbering.number({ ...input, context, pages: [0, 1, 2, 3] }),
    /test, book 1: scan pages 3 hold text but have no printed page number/,
  );
});

test("separators: where the books start", () => {
  // A half title, the argument, the book; twice.
  const halfTitled = testContext(
    testPages([
      "KSIĘGA PIERWSZA.",
      prose,
      verse(1, 9),
      "",
      prose,
      verse(1, 9),
      prose,
    ]),
  );
  assert.deepEqual(
    proseAfterGapSeparator.read({}, "test", MODES).find(halfTitled, [0, 5]),
    {
      starts: [
        { argument: [1, 1], first: 2 },
        { argument: [4, 4], first: 5 },
      ],
      notes: [],
    },
  );
  // Without half titles; an argument can run over two pages.
  const plain = testContext(
    testPages([prose, prose, verse(1, 9), prose, verse(1, 9)]),
  );
  assert.deepEqual(
    proseSeparator.read({}, "test", MODES).find(plain, [0, 4]).starts,
    [
      { argument: [0, 1], first: 2 },
      { argument: [3, 3], first: 4 },
    ],
  );
  // Notes after each book, known by their head.
  const book = [1, 2, 3, 4].map((n) => verse(n * 10, n * 10 + 8));
  const noted = testContext(
    testPages([...book, `PRZYPISY.\n${prose}`, prose, ...book, "PRZYPISY."]),
  );
  const found = notesHeadSeparator
    .read({ notesHead: "PRZYPISY" }, "test", MODES)
    .find(noted, [0, 10]);
  assert.deepEqual(found, {
    starts: [
      { argument: null, first: 0 },
      { argument: null, first: 6 },
    ],
    notes: [[4, 5]],
  });
  assert.match(noted.reports.join("\n"), /scan page 5: no head "PRZYPISY"/);
});

test("a new mode is tried through the layout before it is registered", () => {
  // A made-up numbering mode: every page holds as many numbers as it has
  // lines, and the option "startAt" gives the first.
  const countingNumbering: NumberingMode = {
    name: "counting",
    keys: ["startAt"],
    read(raw, at) {
      const startAt = raw["startAt"] ?? 1;
      if (typeof startAt !== "number") {
        throw new PassagesError(`${at}: "startAt" must be a number`);
      }
      return {
        number({ context, pages }) {
          let next = startAt;
          const spans: number[][] = [];
          for (const page of pages) {
            const lines = context.facts.get(page)?.textLines ?? 0;
            if (lines === 0) continue;
            spans.push([page, next, next + lines - 1]);
            next += lines;
          }
          return { spans, counted: spans.slice(1).map((s) => s[0] ?? -1) };
        },
      };
    },
  };
  const modes: Modes = {
    ...MODES,
    numbering: (name, at) =>
      name === "counting" ? countingNumbering : MODES.numbering(name, at),
  };
  const block = {
    source: "iliada",
    pages: [0, 4],
    books: [3, 4],
    bookTitle: "Księga {n}",
    separator: "prose",
    numbers: "counting",
    startAt: 5,
    translators: [{ books: [3, 4], by: "ktos" }],
    argument: { title: "Treść księgi {n}" },
  };
  const context = testContext(
    testPages([prose, verse(1, 9), verse(10, 12), prose, verse(1, 4)]),
    { modes },
  );
  const parts = booksLayout.read(block, "test", modes).build(context, "iliada");
  assert.deepEqual(
    parts.map((p) => [p.id, p.pages, p.spans ?? null]),
    [
      ["argument-3", [0, 0], null],
      [
        "book-3",
        [1, 2],
        [
          [1, 5, 13],
          [2, 14, 16],
        ],
      ],
      ["argument-4", [3, 3], null],
      ["book-4", [4, 4], [[4, 5, 8]]],
    ],
  );
  assert.deepEqual(parts[1]?.counted, [2]);
  assert.equal(parts[1]?.translator, "ktos");
  assert.deepEqual(parts[1]?.division, [3]);
  // The mode checks its own option; the layout refuses keys nobody knows.
  assert.throws(
    () => booksLayout.read({ ...block, startAt: "x" }, "test", modes),
    /test: "startAt" must be a number/,
  );
  assert.throws(
    () => booksLayout.read({ ...block, startsAt: 5 }, "test", modes),
    /know: startsAt/,
  );
});
