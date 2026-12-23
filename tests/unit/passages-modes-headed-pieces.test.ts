import assert from "node:assert/strict";
import { test } from "node:test";

import {
  headedPiecesLayout,
  readHeading,
} from "../../tools/lib/passages-modes/layout-headed-pieces.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";

// Pages shaped like those of M. Schmidt's Hyginus: the page number, short
// fables under a numeral and a title, critical notes at the foot. The
// fables keep their traditional numbers but stand in the editor's order.
// The sentences are invented.

const lines = (word: string): string =>
  `${word} regis filius cum in silvam venisset ad fontem quendam\nconsedit atque ibi a pastoribus inventus in regiam deductus est.`;
const notes =
  "3 regi F corr Comm 5 silva F corr Mu 7 fontem] cf. fab. CXL et CLV";

const block = {
  source: "fables",
  layout: "headed-pieces",
  work: "fabulae",
  pages: [0, 3],
  order: [
    [155, 156],
    [138, 140],
    [1, 1],
  ],
  pieceId: "fable-{n}",
  pieceTitle: "Fabula {n}",
};

const pages = testPages(
  [
    // Two fables on a page; headings between bars, with the numeral misread.
    `13\n\n|CLV Regis filii|\n\n${lines("Alpha")}\n\nICLVI Solis filii|\n\n${lines("Beta")}\n\n${notes}`,
    // The fable runs over; then one whose numeral is misread ("m" for III).
    `14\n\n${lines("Gamma")}\n\nCXXXVm Philyra\n\n${lines("Delta")}\n\n${notes}`,
    // A page that opens with a heading: the fable before ended on the page
    // before. A line of the notes that opens with a numeral is no heading.
    `15\n\n|CXXXIX Curetes|\n\n${lines("Epsilon")}\n\n|CXL Python|\n\n${lines("Zeta")}\n\n${notes}\n\nCXXXIX Curetes add Mic 4 regi F corr Mu`,
    // The first fable is headed in words; an override names its line.
    `16\n\n${lines("Eta")}\n\nFabula prima\nThemisto\n\n${lines("Theta")}`,
  ],
  { printed: ["13", "14", "15", "16"] },
);

test("headed-pieces: what a line can mean as a heading", () => {
  assert.deepEqual(readHeading("CXL Python")?.numbers, [140]);
  assert.equal(readHeading("CXL Python")?.title, "Python");
  // The additive forms of the manuscripts.
  assert.deepEqual(readHeading("CLXXIIII Icarius")?.numbers, [174]);
  assert.deepEqual(
    readHeading("XXXXII Theseus apud Minotaurum")?.numbers,
    [42],
  );
  // Misread numerals: "n" for II, "m" for III, "G" for C.
  assert.ok(readHeading("CLXXn Oeneus")?.numbers.includes(172));
  assert.ok(readHeading("XXm Absyrtus")?.numbers.includes(23));
  assert.ok(readHeading("GXXVI Ulyssis cognitio")?.numbers.includes(126));
  // A bar read as "I": the number with and without it.
  const barred = readHeading("ICLVI Solis filii|");
  assert.ok(barred !== null && barred.bracketed.includes(156));
  // No numeral, no title, or a line of the critical notes: not a heading.
  assert.equal(readHeading("Themisto"), null);
  assert.equal(readHeading("CXL"), null);
  assert.equal(readHeading("XCV Ulyxes Comm 2 ulyxem F 5 pilleum F"), null);
  assert.equal(
    readHeading(
      "Midas rex Mygdonius filius matris deae a Tymolo iudex est sumptus eo tempore",
    ),
    null,
  );
});

test("headed-pieces: one part for each piece, in the order of the profile", () => {
  const context = testContext(pages, {
    data: { 3: { headings: [{ number: 1, line: "Themisto" }] } },
  });
  const parts = headedPiecesLayout
    .read(block, "test", MODES)
    .build(context, "fables");
  assert.deepEqual(
    parts.map((part) => [part.id, part.division, part.pages, part.spans]),
    [
      ["fable-155", [155], [0, 0], [[0, 13, 13]]],
      // Text above the first heading of the next page belongs to the fable.
      [
        "fable-156",
        [156],
        [0, 1],
        [
          [0, 13, 13],
          [1, 14, 14],
        ],
      ],
      // The next page opens with a heading: the fable ends on its own page.
      ["fable-138", [138], [1, 1], [[1, 14, 14]]],
      ["fable-139", [139], [2, 2], [[2, 15, 15]]],
      [
        "fable-140",
        [140],
        [2, 3],
        [
          [2, 15, 15],
          [3, 16, 16],
        ],
      ],
      ["fable-1", [1], [3, 3], [[3, 16, 16]]],
    ],
  );
  const first = parts[0];
  assert.equal(first?.kind, "text");
  assert.equal(first?.work, "fabulae");
  assert.equal(first?.source, "fables");
  assert.equal(first?.title, "Fabula 155");
  assert.deepEqual(context.asked, ["data 3"]);
  // The numerals that were not in clean capitals are named for a person.
  assert.ok(
    context.reports.some((line) =>
      line.includes('piece 138 was read from "CXXXVm Philyra"'),
    ),
  );
  // The line of the notes that repeats a heading is not taken for one.
  assert.ok(!context.reports.some((line) => line.includes("add Mic")));
  assert.ok(
    context.reports.some((line) => line.startsWith("6 headings found")),
  );
});

test("headed-pieces: a piece without a heading stops the build", () => {
  // Without the override the heading of piece 1 cannot be found.
  assert.throws(
    () =>
      headedPiecesLayout
        .read(block, "test", MODES)
        .build(testContext(pages), "fables"),
    /no heading was found for pieces? 1 \(between scan pages 2 and 3\)/,
  );
  // A heading the profile does not name is reported, not lost in silence.
  const shorter = {
    ...block,
    order: [
      [155, 156],
      [138, 139],
      [1, 1],
    ],
  };
  const context = testContext(pages, {
    data: { 3: { headings: [{ number: 1, line: "Themisto" }] } },
  });
  const parts = headedPiecesLayout
    .read(shorter, "test", MODES)
    .build(context, "fables");
  assert.equal(parts.length, 5);
  assert.ok(
    context.reports.some(
      (line) =>
        line.includes('"|CXL Python|"') &&
        line.includes('not in the "order" of the profile'),
    ),
  );
});

test("headed-pieces: a page of a piece needs its printed number", () => {
  const unnumbered = testPages(
    pages.map((page) => page.text),
    { printed: ["13", null, "15", "16"] },
  );
  assert.throws(
    () =>
      headedPiecesLayout.read(block, "test", MODES).build(
        testContext(unnumbered, {
          data: { 3: { headings: [{ number: 1, line: "Themisto" }] } },
        }),
        "fables",
      ),
    /scan pages 1 hold text of the pieces but have no printed page number/,
  );
});

test("headed-pieces: the options and the overrides are checked", () => {
  const read = (change: Record<string, unknown>): unknown =>
    headedPiecesLayout.read({ ...block, ...change }, "test", MODES);
  assert.throws(() => read({ order: [] }), /order/);
  assert.throws(() => read({ order: [[3, 2]] }), /order/);
  assert.throws(
    () =>
      read({
        order: [
          [1, 3],
          [2, 4],
        ],
      }),
    /order/,
  );
  assert.throws(() => read({ pieceId: "fable" }), /pieceId/);
  assert.throws(() => read({ numbers: "printed-page" }), /numbers/);
  const withData = (data: unknown): unknown =>
    headedPiecesLayout
      .read(block, "test", MODES)
      .build(testContext(pages, { data: { 3: data } }), "fables");
  assert.throws(() => withData({ headings: [] }), /headings/);
  assert.throws(
    () => withData({ headings: [{ number: 1, line: "Nothing such" }] }),
    /Nothing such/,
  );
  assert.throws(
    () => withData({ headings: [{ number: 7, line: "Themisto" }] }),
    /not in the "order"/,
  );
});
