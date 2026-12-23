import assert from "node:assert/strict";
import { test } from "node:test";

import type { IndexPart } from "../../tools/lib/passages.ts";
import { pageFacts } from "../../tools/lib/passages-pages.ts";
import {
  loebHeadRange,
  loebVerseLayout,
} from "../../tools/lib/passages-modes/layout-loeb-verse.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import type { TestContextOptions } from "../../tools/lib/passages-modes/testing.ts";

// Pages shaped like those of a Loeb volume of verse: the Greek on the even
// scan pages, with a number at the end of every fifth line, the English
// prose on the odd pages, under a running head that gives the lines of the
// two facing pages. The Greek and the English are invented.

const WORDS = [
  "θάλασσα",
  "ποταμὸς",
  "ἄνεμος",
  "οὐρανὸς",
  "πέτρα",
  "νῆσος",
  "ἵππος",
];
const word = (n: number): string => WORDS[n % WORDS.length] ?? "";

/** A Greek page: `count` lines from line `first`, numbered as `from` says. */
function greek(first: number, count: number, from = first): string {
  const lines: string[] = [];
  for (let k = 0; k < count; k++) {
    const n = first + k;
    const verse = `${word(n)} ${word(n + 2)} καὶ ${word(n + 3)} ${word(n + 5)}`;
    const printed = from + k;
    lines.push(printed % 5 === 0 ? `${verse} ${printed}` : verse);
  }
  return `ΙΛΙΑΔΟΣ Α\n\n${lines.join("\n")}`;
}

/**
 * A Greek page that the recognition read as Latin letters, with a number at
 * the end of every line whose number divides by `every`.
 */
function noise(first: number, count: number, every = 5): string {
  const lines: string[] = [];
  for (let k = 0; k < count; k++) {
    const n = first + k;
    const verse = "Tov & drrapeBouevos mpocedn modas wKds Ayirrevs";
    lines.push(n % every === 0 ? `${verse} ${n}` : verse);
  }
  return `IAIAAO® A\n\n${lines.join("\n")}`;
}

const PROSE =
  "So he spoke, and the old man was afraid and did as he was told.\nHe went in silence along the shore of the loud sea, and prayed.\nThen the god heard him and came down from the peaks in anger.";

const english = (head: string): string => `${head}\n\n${PROSE}`;

const iliad = (
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  source: "iliad",
  layout: "loeb-verse",
  numbers: "head-range",
  translator: "murray",
  head: "ILIAD",
  divisions: [
    {
      id: "book-1",
      title: "Book I",
      division: [1],
      pages: [1, 7],
      opens: "BOOK I",
    },
  ],
  ...extra,
});

/** Eight pages: lines 1–20, 21–45, 46–70 and 71–90 of book 1. */
function book(changes: Record<number, string> = {}): string[] {
  const texts = [
    greek(1, 20),
    english("THE ILIAD\nBOOK I"),
    greek(21, 25),
    english("THE ILIAD, I. 21-45"),
    greek(46, 25),
    english("THE ILIAD, I. 46-70"),
    greek(71, 20),
    english("THE ILIAD, I. 71-90"),
  ];
  for (const [page, text] of Object.entries(changes)) {
    texts[Number(page)] = text;
  }
  return texts;
}

function build(
  block: Record<string, unknown>,
  texts: string[],
  options: TestContextOptions = {},
): {
  parts: IndexPart[];
  reports: string[];
  asked: string[];
  part: (id: string) => IndexPart;
  /** The spans of a part: [scan page, first line, last line]. */
  spans: (id: string) => number[][];
} {
  const context = testContext(testPages(texts), options);
  const parts = loebVerseLayout
    .read(block, "test: profile", MODES)
    .build(context, String(block["source"]));
  const part = (id: string): IndexPart => {
    const found = parts.find((p) => p.id === id);
    assert.ok(found !== undefined, `no part "${id}"`);
    return found;
  };
  return {
    parts,
    reports: context.reports,
    asked: context.asked,
    part,
    spans: (id) => part(id).spans ?? [],
  };
}

const headOf = (
  text: string,
  wanted?: string,
): ReturnType<typeof loebHeadRange> =>
  loebHeadRange(pageFacts({ index: 1, text }), wanted);

test("loeb-verse: the lines in the running head of a translation page", () => {
  assert.deepEqual(headOf(english("THE ILIAD, I. 15-40")), {
    first: 15,
    last: 40,
    soft: false,
  });
  // Dashes of every kind, a stray mark inside a number, a sign after it.
  assert.deepEqual(headOf(english("THE ODYSSEY, IV. 4'78—503 ."))?.first, 478);
  assert.deepEqual(headOf(english("THE ILIAD, XI. 830~848"))?.last, 848);
  // Letters read for digits: a soft reading.
  assert.deepEqual(headOf(english("THE ILIAD, II. 1g0~218")), {
    first: 190,
    last: 218,
    soft: true,
  });
  // The first page of a book, and a head whose lines were not recognised.
  assert.equal(headOf(english("THE ILIAD\nBOOK II")), null);
  assert.equal(headOf(english("THE ILIAD, II. π")), null);
  // Only a line with the wanted word is a head.
  assert.equal(headOf(english("IV.—TO HERMES, 89-114"), "HERMES")?.first, 89);
  assert.equal(headOf(english("IV.—TO HERMES, 89-114"), "APOLLO"), null);
  // Running text is no head, whatever numbers end it.
  assert.equal(
    headOf("and they sailed for nine days, as the lines say, 15-40\n\nmore"),
    null,
  );
});

test("loeb-verse: both sides of a book from the heads, nothing flagged", () => {
  const { parts, reports, part, spans } = build(iliad(), book());
  assert.deepEqual(reports, []);
  assert.deepEqual(
    parts.map((p) => p.id),
    ["book-1", "book-1-original"],
  );
  const translation = part("book-1");
  assert.equal(translation.kind, "text");
  assert.equal(translation.side, "translation");
  assert.equal(translation.source, "iliad");
  assert.equal(translation.translator, "murray");
  assert.deepEqual(translation.division, [1]);
  assert.deepEqual(translation.pages, [0, 7]);
  assert.deepEqual(spans("book-1"), [
    [1, 1, 20],
    [3, 21, 45],
    [5, 46, 70],
    [7, 71, 90],
  ]);
  const original = part("book-1-original");
  assert.equal(original.side, "original");
  assert.equal(original.translator, undefined);
  assert.deepEqual(spans("book-1-original"), [
    [0, 1, 20],
    [2, 21, 45],
    [4, 46, 70],
    [6, 71, 90],
  ]);
  for (const side of [translation, original]) {
    assert.equal(side.counted, undefined);
    assert.equal(side.estimated, undefined);
    assert.equal(side.breaks, undefined);
  }
});

test("loeb-verse: a misread head is outvoted by the original page, and the page is counted", () => {
  const { reports, part, spans } = build(
    iliad(),
    book({ 5: english("THE ILIAD, I. 48-70") }),
  );
  assert.deepEqual(spans("book-1"), [
    [1, 1, 20],
    [3, 21, 45],
    [5, 46, 70],
    [7, 71, 90],
  ]);
  // The first line of scan page 5 does not come from its own head.
  assert.deepEqual(part("book-1").counted, [5]);
  assert.deepEqual(part("book-1-original").counted, [4]);
  assert.equal(part("book-1").estimated, undefined);
  assert.equal(reports.length, 1);
  assert.match(reports[0] ?? "", /heads that disagree/);
  assert.match(
    reports[0] ?? "",
    /3\/5: 45 and 48, taken 45 \(the original page agrees\)/,
  );
});

test("loeb-verse: a head that was not read; the heads beside it and the original fill in", () => {
  const { reports, part, spans } = build(
    iliad(),
    book({ 5: english("THE ILIAD, I. π") }),
  );
  assert.deepEqual(spans("book-1")[2], [5, 46, 70]);
  assert.deepEqual(part("book-1").counted, [5]);
  assert.deepEqual(reports, []);
});

test("loeb-verse: Greek read as Latin letters is a weak witness", () => {
  // The head of scan page 5 is misread, the Greek is noise and one margin
  // number a page was read: the lines of the noise cannot be told from stray
  // signs, so one number counted from them backs neither head.
  const texts = book({ 5: english("THE ILIAD, I. 48-70") });
  for (const [page, first, count] of [
    [0, 1, 20],
    [2, 21, 25],
    [4, 46, 25],
    [6, 71, 20],
  ] as const) {
    texts[page] = noise(first, count, 25);
  }
  const { reports, part, spans } = build(iliad(), texts);
  // Two heads that disagree and nothing to choose by: the lower line is
  // taken, both pages are an estimate, off by the difference.
  assert.deepEqual(spans("book-1")[1], [3, 21, 45]);
  assert.deepEqual(spans("book-1")[2], [5, 46, 70]);
  assert.deepEqual(part("book-1").estimated, [3, 5]);
  assert.equal(part("book-1").maxError, 2);
  assert.deepEqual(part("book-1-original").estimated, [2, 4]);
  assert.ok(
    reports.some((line) =>
      /disagree about where the first ends \(45 or 47\)/.test(line),
    ),
  );
});

test("loeb-verse: no head and no margin number: the lines are shared out and flagged", () => {
  const plain = (first: number, count: number): string =>
    greek(first, count).replace(/ [0-9]+$/gm, "");
  const { reports, part, spans } = build(
    iliad(),
    book({
      0: plain(1, 20),
      2: plain(21, 25),
      3: english("THE ILIAD, I. π"),
      4: plain(46, 25),
      5: english("THE ILIAD, I. τ"),
    }),
  );
  const translation = part("book-1");
  // Lines 1–70 over three pages, by the 20, 25 and 25 lines of their Greek.
  assert.deepEqual(spans("book-1"), [
    [1, 1, 20],
    [3, 21, 45],
    [5, 46, 70],
    [7, 71, 90],
  ]);
  assert.deepEqual(translation.estimated, [1, 3, 5]);
  assert.equal(translation.maxError, 67);
  assert.ok(
    reports.some((line) => /are an estimate \(1–70 shared out/.test(line)),
  );
});

test("loeb-verse: the margin of the original page against a head that nothing else confirms", () => {
  // The last page: its head says 71–90, four margin numbers say it starts
  // at 73.
  const { reports } = build(iliad(), book({ 6: greek(71, 20, 73) }));
  assert.ok(
    reports.some((line) =>
      /4 margin numbers of scan page 6 put its first line at 73; the heads give 71–90/.test(
        line,
      ),
    ),
  );
});

test("loeb-verse: overrides set the lines of a page, and are asked for", () => {
  const { part, asked, reports, spans } = build(
    iliad(),
    book({ 5: english("THE ILIAD, I. 48-70") }),
    { data: { 5: { "book-1": { first: 46 } } } },
  );
  assert.deepEqual(spans("book-1")[1], [3, 21, 45]);
  assert.deepEqual(spans("book-1")[2], [5, 46, 70]);
  assert.equal(part("book-1").counted, undefined);
  assert.ok(asked.includes("data 5"));
  assert.deepEqual(reports, []);
  // An override that names no division of the block is refused.
  assert.throws(
    () => build(iliad(), book(), { data: { 5: { "book-9": { first: 46 } } } }),
    /names "book-9", which is no division/,
  );
  assert.throws(
    () => build(iliad(), book(), { data: { 5: { "book-1": { from: 46 } } } }),
    /must be \{"first"\}, \{"last"\} or both/,
  );
});

test("loeb-verse: two overrides that do not meet record a break in the numbering", () => {
  // The edition leaves out line 46: scan page 3 ends at 45, 5 starts at 47.
  const { part, reports, spans } = build(iliad(), book(), {
    data: { 3: { "book-1": { last: 45 } }, 5: { "book-1": { first: 47 } } },
  });
  assert.deepEqual(spans("book-1")[2], [5, 47, 70]);
  assert.deepEqual(part("book-1").breaks, [[5, 1]]);
  assert.deepEqual(part("book-1-original").breaks, [[4, 1]]);
  assert.ok(reports.some((line) => /jumps ahead 1 at scan page 5/.test(line)));
});

test("loeb-verse: a leaf lost from the scan breaks both sides", () => {
  // The leaf with the English of 46–70 and the Greek of 71–95 is missing:
  // scan page 4 is the Greek of the lost English page.
  const texts = [
    greek(1, 20),
    english("THE ILIAD\nBOOK I"),
    greek(21, 25),
    english("THE ILIAD, I. 21-45"),
    greek(46, 25),
    english("THE ILIAD, I. 71-95"),
    greek(96, 25),
    english("THE ILIAD, I. 96-120"),
  ];
  const { part, reports, spans } = build(iliad({ leafLostBefore: [5] }), texts);
  assert.deepEqual(spans("book-1"), [
    [1, 1, 20],
    [3, 21, 45],
    [5, 71, 95],
    [7, 96, 120],
  ]);
  assert.deepEqual(part("book-1").breaks, [[5, 25]]);
  assert.deepEqual(spans("book-1-original"), [
    [0, 1, 20],
    [2, 21, 45],
    [4, 46, 70],
    [6, 96, 120],
  ]);
  assert.deepEqual(part("book-1-original").breaks, [[6, 25]]);
  assert.ok(
    reports.some((line) =>
      /a leaf is missing from the scan before scan page 5/.test(line),
    ),
  );
  // The two heads around the lost leaf must be read, or set.
  texts[5] = english("THE ILIAD, I. π");
  assert.throws(
    () => build(iliad({ leafLostBefore: [5] }), texts),
    /a leaf is lost before scan page 5/,
  );
  const set = build(iliad({ leafLostBefore: [5] }), texts, {
    data: { 5: { "book-1": { first: 71 } } },
  });
  assert.deepEqual(set.spans("book-1")[2], [5, 71, 95]);
});

test("loeb-verse: an original page bound out of place", () => {
  const texts = [...book().slice(0, 6), "", "", greek(46, 25)];
  texts[4] = "";
  const block = iliad({ originalAt: { "5": 8 } });
  (block["divisions"] as Record<string, unknown>[])[0]!["pages"] = [1, 5];
  const { part, spans } = build(block, texts);
  assert.deepEqual(spans("book-1-original"), [
    [0, 1, 20],
    [2, 21, 45],
    [8, 46, 70],
  ]);
  assert.deepEqual(part("book-1").pages, [0, 8]);
});

test("loeb-verse: the first page must open as the profile says", () => {
  // "BOOK I" is not the opening of "BOOK II"; a misread "l" is an "I".
  assert.throws(
    () => build(iliad(), book({ 1: english("THE ILIAD\nBOOK II") })),
    /should open on scan page 1 with "BOOK I"/,
  );
  const misread = build(iliad(), book({ 1: english("THE ILIAD\nBOOK l") }));
  assert.equal(misread.spans("book-1").length, 4);
  // A page of the division without running text is a wrong profile.
  assert.throws(
    () => build(iliad(), book({ 3: "THE ILIAD, I. 21-45" })),
    /scan pages 3 should be translation pages and hold no running text/,
  );
  // Pages that the volume does not have.
  assert.throws(
    () => build(iliad(), book().slice(0, 6)),
    /names scan pages 0–7, which do not all exist/,
  );
});

test("loeb-verse: short hymns that share a page take their lines from an override", () => {
  const block = {
    source: "homeric-hymns",
    layout: "loeb-verse",
    numbers: "head-range",
    divisions: [
      { id: "hymn-9", title: "Hymn 9", division: [9], pages: [1, 1] },
      { id: "hymn-10", title: "Hymn 10", division: [10], pages: [1, 1] },
    ],
  };
  const { part, reports, spans } = build(
    block,
    [greek(1, 15), english("X.—TO APHRODITE")],
    {
      data: { 1: { "hymn-9": { first: 1, last: 9 }, "hymn-10": { last: 6 } } },
    },
  );
  assert.deepEqual(spans("hymn-9"), [[1, 1, 9]]);
  assert.deepEqual(spans("hymn-9-original"), [[0, 1, 9]]);
  assert.deepEqual(spans("hymn-10"), [[1, 1, 6]]);
  assert.deepEqual(part("hymn-10").division, [10]);
  assert.deepEqual(reports, []);
});

// "original-margin": a poem cited by line alone, heads without lines.
const hesiod = (pages: [number, number]): Record<string, unknown> => ({
  source: "hesiod",
  layout: "loeb-verse",
  numbers: "original-margin",
  translator: "evelyn-white",
  divisions: [
    {
      id: "theogony",
      title: "Theogony",
      work: "theogony",
      division: [],
      pages,
    },
  ],
});

const poem = (): string[] => [
  greek(1, 20),
  english("THEOGONY"),
  greek(21, 25),
  english("THEOGONY"),
  greek(46, 10),
  english("THEOGONY"),
];

test("loeb-verse, original-margin: first lines from overrides, the end from the count of the last page", () => {
  const { part, asked, reports, spans } = build(hesiod([1, 5]), poem(), {
    firstLine: { 0: 1, 2: 21, 4: 46 },
    lines: { 4: 10 },
  });
  const original = part("theogony-original");
  assert.deepEqual(spans("theogony-original"), [
    [0, 1, 20],
    [2, 21, 45],
    [4, 46, 55],
  ]);
  assert.equal(original.work, "theogony");
  assert.equal(original.division, undefined);
  assert.equal(original.estimated, undefined);
  assert.deepEqual(spans("theogony"), [
    [1, 1, 20],
    [3, 21, 45],
    [5, 46, 55],
  ]);
  assert.equal(part("theogony").translator, "evelyn-white");
  assert.deepEqual(reports, []);
  for (const wanted of [
    "firstLine 0",
    "firstLine 2",
    "firstLine 4",
    "lines 4",
  ]) {
    assert.ok(asked.includes(wanted), wanted);
  }
});

test("loeb-verse, original-margin: margin numbers are read where the Greek is Greek", () => {
  const { part, reports, spans } = build(hesiod([1, 5]), poem(), {
    lines: { 4: 10 },
  });
  assert.deepEqual(spans("theogony-original"), [
    [0, 1, 20],
    [2, 21, 45],
    [4, 46, 55],
  ]);
  assert.equal(part("theogony-original").estimated, undefined);
  assert.deepEqual(reports, []);
});

test("loeb-verse, original-margin: Greek read as Latin letters is not read; the page is an estimate", () => {
  const texts = poem();
  texts[2] = noise(21, 25);
  const { part, reports, spans } = build(hesiod([1, 5]), texts, {
    lines: { 4: 10 },
  });
  const original = part("theogony-original");
  // The first line of scan page 2 lies somewhere between 2 and 45.
  const first = spans("theogony-original")[1]?.[1] ?? 0;
  assert.ok(first >= 2 && first <= 45, String(first));
  assert.deepEqual(spans("theogony-original")[0], [0, 1, first - 1]);
  assert.deepEqual(spans("theogony-original")[2], [4, 46, 55]);
  assert.deepEqual(original.estimated, [2]);
  assert.deepEqual(part("theogony").estimated, [3]);
  const maxError = original.maxError ?? 0;
  assert.ok(maxError >= Math.abs(first - 21), `${first} ± ${maxError}`);
  assert.ok(
    reports.some((line) =>
      /first line of scan pages 2 was not read/.test(line),
    ),
  );
  // With the first line set, nothing is estimated.
  const set = build(hesiod([1, 5]), texts, {
    firstLine: { 2: 21 },
    lines: { 4: 10 },
  });
  assert.equal(set.part("theogony-original").estimated, undefined);
  assert.deepEqual(set.spans("theogony-original")[1], [2, 21, 45]);
});

test("loeb-verse, original-margin: what the layout refuses", () => {
  // Nothing printed says where a poem ends.
  assert.throws(
    () => build(hesiod([1, 5]), poem()),
    /nothing printed says where the division ends.*scan page 4/,
  );
  // Two first lines that are set and out of order: the first of them is
  // named.
  assert.throws(
    () =>
      build(hesiod([1, 5]), poem(), {
        firstLine: { 2: 21, 4: 20 },
        lines: { 4: 10 },
      }),
    /first line 21 set for scan page 2 does not lie between/,
  );
});

test("loeb-verse: a profile block with faults is refused", () => {
  const read = (block: Record<string, unknown>): unknown =>
    loebVerseLayout.read(block, "test: profile", MODES);
  assert.throws(
    () => read(iliad({ marginEvery: 5 })),
    /does not know: marginEvery/,
  );
  assert.throws(() => read(iliad({ numbers: "margin" })), /"numbers" must be/);
  assert.throws(
    () => read(iliad({ divisions: [] })),
    /"divisions" must be a list/,
  );
  assert.throws(
    () =>
      read(
        iliad({
          divisions: [
            { id: "book-1", title: "Book I", division: [1], pages: [1, 4] },
          ],
        }),
      ),
    /an even number of pages apart/,
  );
  assert.throws(
    () =>
      read(
        iliad({
          divisions: [
            {
              id: "book-1",
              title: "Book I",
              division: [1],
              pages: [1, 3],
              lines: 5,
            },
          ],
        }),
      ),
    /unknown keys lines/,
  );
  assert.throws(
    () => read({ ...hesiod([1, 5]), leafLostBefore: [3] }),
    /"leafLostBefore" needs "numbers": "head-range"/,
  );
  assert.throws(
    () => read(iliad({ originalAt: { five: 8 } })),
    /"originalAt" must map/,
  );
});
