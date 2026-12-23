import assert from "node:assert/strict";
import { test } from "node:test";

import { norsePrintedPageNumbering } from "../../tools/lib/passages-modes/numbering-norse-printed-page.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import type { TestContext } from "../../tools/lib/passages-modes/testing.ts";

// Pages shaped like those of a prose piece between the poems of an Edda
// translation: no numbers in the text, long notes at the foot that may run
// over to a page of their own. All sentences are invented.

const prose =
  "The king had three sons, and the eldest of them was the foremost\nin all things; he went to the land of the Franks and fell there.";

function number(pages: readonly number[], context: TestContext) {
  return norsePrintedPageNumbering.read({}, "test", MODES).number({
    context,
    division: 1,
    side: "translation",
    pages,
    label: "Of the death of the king's son",
  });
}

test("norse-printed-page: each page with text is cited by its printed number", () => {
  const pages = testPages(
    [
      `OF THE DEATH OF THE KING'S SON\n\n${prose}\n\n[332]`,
      `Poetic Edda\n\n${prose}\n\n[333]`,
      // An empty page between: nothing to cite.
      "",
      `Poetic Edda\n\n${prose}\n\n[334]`,
    ],
    { printed: ["332", "333", null, "334"] },
  );
  const result = number([0, 1, 2, 3], testContext(pages));
  assert.deepEqual(result.spans, [
    [0, 332, 332],
    [1, 333, 333],
    [3, 334, 334],
  ]);
  assert.equal(result.counted, undefined);
  assert.equal(result.estimated, undefined);
});

test("norse-printed-page: an override leaves out a page that holds only notes", () => {
  const pages = testPages(
    [
      `Poetic Edda\n\n${prose}\n\nProse. The note on this passage is long and runs over to the`,
      "Of the death of the king's son\n\nnext page, where it ends with a remark on the two copies of\nthe text and on the names that they give to the king's sons.",
      `Poetic Edda\n\n${prose}`,
    ],
    { printed: ["332", "333", "334"] },
  );
  assert.deepEqual(
    number([0, 1, 2], testContext(pages)).spans.map((span) => span[0]),
    [0, 1, 2],
  );
  const context = testContext(pages, { data: { 1: { holds: "notes" } } });
  assert.deepEqual(number([0, 1, 2], context).spans, [
    [0, 332, 332],
    [2, 334, 334],
  ]);
  assert.deepEqual(context.asked, ["data 1"]);
  assert.throws(
    () =>
      number([0, 1, 2], testContext(pages, { data: { 1: { holds: "text" } } })),
    /the "data" of an override must be \{"holds": "notes"\}/,
  );
});

test("norse-printed-page: a page with text needs an arabic printed number", () => {
  const pages = testPages(
    [
      `Poetic Edda\n\n${prose}`,
      `Poetic Edda\n\n${prose}`,
      `Poetic Edda\n\n${prose}`,
    ],
    { printed: ["332", null, "xiv"] },
  );
  assert.throws(
    () => number([0, 1, 2], testContext(pages)),
    /scan pages 1–2 hold text but have no printed page number/,
  );
  assert.equal(
    MODES.numbering("norse-printed-page", "test"),
    norsePrintedPageNumbering,
  );
});
