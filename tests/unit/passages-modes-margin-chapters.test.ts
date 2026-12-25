import assert from "node:assert/strict";
import { test } from "node:test";

import {
  marginChaptersNumbering,
  marginNumbersOf,
} from "../../tools/lib/passages-modes/numbering-margin-chapters.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import type { TestContext } from "../../tools/lib/passages-modes/testing.ts";

// Pages shaped like those of a prose translation whose chapter numbers stand
// in the outer margin: the recognition puts them at the start of a line, at
// its end, or on a line of their own. All sentences are invented.

const line = "the river rises in the summer and the people sow the land";

function number(pages: readonly number[], context: TestContext) {
  return marginChaptersNumbering.read({}, "test", MODES).number({
    context,
    division: 2,
    side: "translation",
    pages,
    label: "Book 2",
  });
}

test("margin-chapters: numbers at the start, at the end and alone on a line", () => {
  const pages = testPages([
    `117\n\n${line}\n43 ${line}\n${line} 44\n${line}\n\n45\n\n11*`,
  ]);
  const facts = testContext(pages).facts.get(0);
  assert.ok(facts);
  // Not the page number at the head, nor the signature of the sheet.
  assert.deepEqual(marginNumbersOf(facts), [43, 44, 45]);
});

test("margin-chapters: a page takes the chapter that runs on and those that open", () => {
  const pages = testPages([
    `97\n\n${line} 1\n${line}\n${line} 2`,
    `98\n\n${line}\n3 ${line}\n${line}`,
    // No chapter opens here.
    `99\n\n${line}\n${line}`,
    `100\n\n${line}\n${line}\n4 ${line}`,
  ]);
  const context = testContext(pages);
  const result = number([0, 1, 2, 3], context);
  assert.deepEqual(result.spans, [
    [0, 1, 2],
    [1, 2, 3],
    [2, 3, 3],
    [3, 3, 4],
  ]);
  assert.equal(result.counted, undefined);
  assert.equal(result.estimated, undefined);
  assert.deepEqual(context.reports, []);
});

test("margin-chapters: a number that does not rise with the others is reported, not used", () => {
  const pages = testPages([
    `97\n\n${line} 1\n${line} 2`,
    `98\n\n${line} 500\n3 ${line}\n${line}`,
    `99\n\n${line} 4\n2 ${line}`,
  ]);
  const context = testContext(pages);
  assert.deepEqual(number([0, 1, 2], context).spans, [
    [0, 1, 2],
    [1, 2, 3],
    [2, 3, 4],
  ]);
  assert.match(
    context.reports.join("\n"),
    /no chapter: 500 \(scan page 1\); 2 \(scan page 2\)/,
  );
});

test("margin-chapters: a lost number between two on one page is not in doubt", () => {
  const pages = testPages([`97\n\n1 ${line}\n${line}\n3 ${line}`]);
  const context = testContext(pages);
  const result = number([0], context);
  assert.deepEqual(result.spans, [[0, 1, 3]]);
  assert.equal(result.estimated, undefined);
  assert.match(
    context.reports.join("\n"),
    /chapter 2 was not read; it stands between two that were read on scan page 0/,
  );
});

test("margin-chapters: a lost number between two pages is estimated until the pages are looked at", () => {
  const pages = testPages([
    `97\n\n1 ${line}\n2 ${line}`,
    `98\n\n${line}\n${line}`,
    `99\n\n${line}\n4 ${line}`,
  ]);
  const context = testContext(pages);
  const doubtful = number([0, 1, 2], context);
  assert.deepEqual(doubtful.estimated, [0, 1, 2]);
  assert.equal(doubtful.maxError, 1);
  assert.match(context.reports.join("\n"), /Look at them/);

  // All pages but one were looked at: the chapter opens on the one left.
  const counted = number(
    [0, 1, 2],
    testContext(pages, {
      data: { 0: { opens: [1, 2] }, 2: { opens: [4, 4] } },
    }),
  );
  assert.deepEqual(counted.counted, [1]);
  assert.equal(counted.estimated, undefined);
  assert.deepEqual(counted.spans, [
    [0, 1, 2],
    [1, 2, 3],
    [2, 3, 4],
  ]);

  // The page itself was looked at: nothing is counted.
  const seen = number(
    [0, 1, 2],
    testContext(pages, { data: { 1: { opens: [3, 3], top: true } } }),
  );
  assert.equal(seen.counted, undefined);
  assert.equal(seen.estimated, undefined);
  assert.deepEqual(seen.spans, [
    [0, 1, 2],
    // The chapter opens at the top: nothing of chapter 2 stands on the page.
    [1, 3, 3],
    [2, 3, 4],
  ]);
});

test("margin-chapters: faults", () => {
  const pages = testPages([
    `97\n\n1 ${line}\n2 ${line}`,
    `98\n\n${line}\n${line}`,
    `99\n\n${line}\n4 ${line}`,
  ]);
  const run = (data: Record<number, unknown>) => () =>
    number([0, 1, 2], testContext(pages, { data }));
  // Every page was looked at, and a chapter is on none of them.
  assert.throws(
    run({ 0: { opens: [1, 2] }, 1: { opens: [] }, 2: { opens: [4, 4] } }),
    /chapter 3 should open on scan pages 0–2, but the overrides of all of them leave it out/,
  );
  assert.throws(
    run({ 0: { opens: [1, 3] }, 1: { opens: [2, 2] } }),
    /chapter 2 opens on scan page 1, but chapter 3 opens before it/,
  );
  for (const data of [{ opens: [2] }, { opens: [3, 2] }, { opens: "2" }, {}]) {
    assert.throws(run({ 1: data }), /the "data" of an override must be/);
  }
  assert.throws(
    () => number([0], testContext(testPages([`97\n\n${line}\n${line}`]))),
    /no chapter number was read on scan pages 0/,
  );
});

test("margin-chapters: a number on a page that opens nothing does not push out the right one", () => {
  const pages = testPages([
    `97\n\n1 ${line}`,
    // The mark of a note, seen as such.
    `98\n\n${line}\n2 ${line}`,
    `99\n\n2 ${line}\n${line}`,
  ]);
  const result = number(
    [0, 1, 2],
    testContext(pages, { data: { 1: { opens: [] } } }),
  );
  assert.deepEqual(result.spans, [
    [0, 1, 1],
    [1, 1, 1],
    [2, 1, 2],
  ]);
  assert.equal(result.estimated, undefined);
});

test("margin-chapters: several lost numbers on one page, or none read before them, are in doubt", () => {
  const several = number(
    [0],
    testContext(testPages([`97\n\n1 ${line}\n${line}\n5 ${line}`])),
  );
  assert.deepEqual(several.estimated, [0]);
  assert.equal(several.maxError, 3);

  const context = testContext(testPages([`97\n\n${line}\n2 ${line}`]));
  const start = number([0], context);
  assert.deepEqual(start.estimated, [0]);
  assert.equal(start.maxError, 1);
  assert.doesNotMatch(context.reports.join("\n"), /between two/);
});
