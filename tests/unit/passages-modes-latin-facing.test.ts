import assert from "node:assert/strict";
import { test } from "node:test";

import {
  latinPage,
  latinReading,
  opensNotes,
} from "../../tools/lib/passages-modes/latin-lines.ts";
import { latinFacingNumbering } from "../../tools/lib/passages-modes/numbering-latin-facing.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import { pageFacts } from "../../tools/lib/passages-pages.ts";
import { PassagesError } from "../../tools/lib/passages.ts";

// The numbering "latin-facing" on invented pages shaped like the Loeb
// Virgil and Ovid: Latin verse with the number of every fifth line at the
// end of the line and critical notes at the foot; English prose facing it.

const WORDS = ["silvas", "montes", "campos", "fontes", "ripas", "valles"];
const line = (n: number): string =>
  `pastor agit lentas per devia rura capellas ad ${WORDS[n % WORDS.length]}${n % 5 === 0 ? ` ${n}` : ""}`;
const verse = (from: number, to: number): string =>
  Array.from({ length: to - from + 1 }, (_, i) => line(from + i)).join("\n");
const NOTES = "3 voltu A: vultu MP.\n12 pinguia] singula R.";
const ENGLISH =
  "VIRGIL\nThe shepherd drives his slow goats through the pathless fields, and\nat evening he brings them home again to the fold beside the stream.";

const facts = (text: string) => pageFacts({ index: 0, text });

test("latin-facing: where the notes at the foot open", () => {
  assert.equal(opensNotes("48 omitted by MPγ"), "sure");
  assert.equal(opensNotes("3. voltu A"), "sure");
  assert.equal(opensNotes("pinguia] singula"), "sure");
  assert.equal(opensNotes("pariter mecum P."), "sure");
  assert.equal(opensNotes("* Laviniaque venit"), "maybe");
  assert.equal(opensNotes("pastor agit lentas per devia rura capellas"), "no");
  assert.equal(opensNotes('"o nimium caelo et pelago confise sereno'), "no");
  assert.equal(opensNotes("pastor agit lentas per devia rura 65"), "no");
});

test("latin-facing: the lines of verse on a page and their numbers", () => {
  const page = latinPage(
    facts(`AENEIDOS LIBER II\nVIRGIL\n${verse(11, 22)}\n${NOTES}`),
  );
  assert.equal(page.lines.length, 12);
  assert.deepEqual(page.doubtful, []);
  assert.deepEqual(
    page.lines.filter((l) => l.number !== null).map((l) => l.number),
    [15, 20],
  );
  assert.ok(!/[0-9]/.test(page.lines[4]?.text ?? "x1"));
  assert.deepEqual(latinReading(page), {
    count: 12,
    reads: [{ value: 11, weight: 2 }],
  });
  // The turned-over end of a long line is not a line; the number printed
  // beside it is the number of the line.
  const turned = latinPage(
    facts(
      `VIRGIL\n${verse(21, 24)}\npastor agit lentas per devia rura capellas ad longinquos\nmontes 25\n${verse(26, 30)}`,
    ),
  );
  assert.equal(turned.lines.length, 10);
  assert.equal(turned.lines[4]?.number, 25);
  assert.deepEqual(latinReading(turned), {
    count: 10,
    reads: [{ value: 21, weight: 2 }],
  });
  // A page without numbers says nothing about its first line.
  assert.deepEqual(latinReading(latinPage(facts(`VIRGIL\n${verse(1, 4)}`))), {
    count: 4,
    reads: [],
  });
});

const BOOK = [
  `AENEIDOS LIBER I\n${verse(1, 12)}\n${NOTES}`, // 0
  ENGLISH,
  `VIRGIL\n${verse(13, 26)}\n${NOTES}`, // 2
  ENGLISH,
  `VIRGIL\n${verse(27, 38)}`, // 4
  ENGLISH,
];

test("latin-facing: both sides of a book", () => {
  const context = testContext(testPages(BOOK));
  const numbering = latinFacingNumbering.read(
    { facingError: 2 },
    "test",
    context.modes,
  );
  const translation = numbering.number({
    context,
    division: 1,
    side: "translation",
    pages: [1, 3, 5],
    label: "book 1",
  });
  // A translation page takes the lines of the page it faces and is always
  // estimated: the two pages do not break at the same word.
  assert.deepEqual(translation, {
    spans: [
      [1, 1, 12],
      [3, 13, 26],
      [5, 27, 38],
    ],
    estimated: [1, 3, 5],
    maxError: 2,
  });
  assert.deepEqual(context.reports, []);
  const original = numbering.number({
    context,
    division: 1,
    side: "original",
    pages: [0, 2, 4],
    label: "book 1 (original)",
  });
  assert.deepEqual(original, {
    spans: [
      [0, 1, 12],
      [2, 13, 26],
      [4, 27, 38],
    ],
  });
  assert.deepEqual(context.reports, []);
});

test("latin-facing: a line lost at a page turn puts both pages in doubt", () => {
  const texts = [...BOOK];
  // The recognition lost the last line of the first Latin page.
  texts[0] = `AENEIDOS LIBER I\n${verse(1, 11)}\n${NOTES}`;
  const context = testContext(testPages(texts));
  const numbering = latinFacingNumbering.read(
    { facingError: 2 },
    "test",
    context.modes,
  );
  const input = {
    context,
    division: 1,
    side: "original" as const,
    pages: [0, 2, 4],
    label: "book 1 (original)",
  };
  const original = numbering.number(input);
  assert.deepEqual(original.estimated, [0, 2]);
  assert.equal(original.maxError, 1);
  assert.ok(
    context.reports.some((r) =>
      /0\/2 \(12 by count, 13 by the numbers\)/.test(r),
    ),
  );
  // The translation carries the error of the original on top of its own.
  const translation = numbering.number({
    ...input,
    side: "translation",
    pages: [1, 3, 5],
    label: "book 1",
  });
  assert.equal(translation.maxError, 3);
  // Set from the page image, the page turn is settled.
  const settled = testContext(testPages(texts), { lines: { 0: 12 } });
  const again = latinFacingNumbering
    .read({ facingError: 2 }, "test", settled.modes)
    .number({ ...input, context: settled });
  assert.equal(again.estimated, undefined);
  assert.deepEqual(again.spans[0], [0, 1, 12]);
  assert.ok(settled.asked.includes("lines 0"));
});

test("latin-facing: the original after its translation", () => {
  const texts = [ENGLISH, BOOK[0] ?? "", ENGLISH, BOOK[2] ?? ""];
  const context = testContext(testPages(texts));
  const numbering = latinFacingNumbering.read(
    { facingError: 1, originalAfter: true },
    "test",
    context.modes,
  );
  const translation = numbering.number({
    context,
    division: 1,
    side: "translation",
    pages: [0, 2],
    label: "book 1",
  });
  assert.deepEqual(translation.spans, [
    [0, 1, 12],
    [2, 13, 26],
  ]);
  assert.equal(translation.maxError, 1);
});

test("latin-facing: a translation page that faces no verse; an original page that faces no translation", () => {
  const texts = [...BOOK, "", ENGLISH];
  const context = testContext(testPages(texts));
  const numbering = latinFacingNumbering.read(
    { facingError: 2 },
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
  assert.equal(translation.spans.length, 3);
  assert.ok(
    context.reports.some((r) =>
      /scan page 7 of the translation faces no page of the original/.test(r),
    ),
  );
  // The two sides must be numbered from the same pages.
  const lone = testContext(testPages(BOOK));
  const strict = latinFacingNumbering.read(
    { facingError: 2 },
    "test",
    lone.modes,
  );
  strict.number({
    context: lone,
    division: 1,
    side: "translation",
    pages: [1, 3],
    label: "book 1",
  });
  assert.throws(
    () =>
      strict.number({
        context: lone,
        division: 1,
        side: "original",
        pages: [0, 2, 4],
        label: "book 1 (original)",
      }),
    (error: unknown) =>
      error instanceof PassagesError &&
      /scan page 4 of the original faces no page of the translation/.test(
        error.message,
      ),
  );
});

test("latin-facing: the options are checked", () => {
  const modes = testContext([]).modes;
  assert.deepEqual(latinFacingNumbering.keys, ["facingError", "originalAfter"]);
  for (const raw of [
    {},
    { facingError: 0 },
    { facingError: "2" },
    { facingError: 2, originalAfter: false },
  ]) {
    assert.throws(
      () => latinFacingNumbering.read(raw, "test", modes),
      PassagesError,
    );
  }
});
