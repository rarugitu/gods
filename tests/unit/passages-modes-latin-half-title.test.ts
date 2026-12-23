import assert from "node:assert/strict";
import { test } from "node:test";

import { latinHalfTitleSeparator } from "../../tools/lib/passages-modes/separator-latin-half-title.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import { PassagesError } from "../../tools/lib/passages.ts";

// The separator "latin-half-title" on invented pages shaped like Frazer's
// Fasti: a book opens behind a page that holds its half title alone.

const page = (first: string): string =>
  [
    first,
    "tempora cum causis latium digesta per annum",
    "lapsaque sub terras ortaque signa canam",
    "excipe pacato caesar germanice voltu",
    "hoc opus et timidae dirige navis iter",
    "officioque levem non aversatus honorem",
  ].join("\n");

const TEXTS = [
  "OVID'S FASTI\nBOOK I", // 0: half title of the first book
  page("FASTORUM LIBER PRIMUS"), // 1
  page("OVID"), // 2
  page("12 JANUARY I. 7-12"), // 3
  "FASTORUM LIBER SECUNDUS", // 4: half title
  page("Ie BE Rea Ras"), // 5: the heading was not read
  page("OVID"), // 6
  "", // 7: an empty page opens nothing
  page("58 FEBRUARY II. 7-12"), // 8
];

test("latin-half-title: a division opens after a nearly empty page", () => {
  const context = testContext(testPages(TEXTS));
  const separator = latinHalfTitleSeparator.read({}, "test", context.modes);
  assert.deepEqual(separator.find(context, [1, 8]), {
    starts: [
      { argument: null, first: 1 },
      { argument: [4, 4], first: 5 },
    ],
    notes: [],
  });
  assert.deepEqual(context.reports, []);
});

test("latin-half-title: how many lines a half title may hold", () => {
  const texts = [
    page("OVID"),
    "FASTORUM\nLIBER\nSECUNDUS\nFEBRUARIUS\nBOOK II",
    page("OVID"),
  ];
  const context = testContext(testPages(texts));
  const four = latinHalfTitleSeparator.read({}, "test", context.modes);
  assert.equal(four.find(context, [0, 2]).starts.length, 1);
  const five = latinHalfTitleSeparator.read(
    { halfTitleLines: 5 },
    "test",
    context.modes,
  );
  assert.deepEqual(five.find(context, [0, 2]).starts, [
    { argument: null, first: 0 },
    { argument: [1, 1], first: 2 },
  ]);
  assert.deepEqual(latinHalfTitleSeparator.keys, ["halfTitleLines"]);
  for (const bad of [0, 2.5, "4"]) {
    assert.throws(
      () =>
        latinHalfTitleSeparator.read(
          { halfTitleLines: bad },
          "test",
          context.modes,
        ),
      PassagesError,
    );
  }
});
