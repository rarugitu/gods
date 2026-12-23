import assert from "node:assert/strict";
import { test } from "node:test";

import {
  chapterOpenings,
  latinLoebProseLayout,
  readHeadTail,
  romanValues,
  sectionValues,
} from "../../tools/lib/passages-modes/layout-latin-loeb-prose.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";
import type { TestContextOptions } from "../../tools/lib/passages-modes/testing.ts";
import type { Raw } from "../../tools/lib/passages-modes/types.ts";
import { PassagesError } from "../../tools/lib/passages.ts";

// The layout "latin-loeb-prose" on a few invented pages shaped like the
// Loeb Livy: the original on the even pages under the author's name, the
// translation on the odd pages under a head that names chapter and section.

const LATIN =
  "LIVY\nurbem conditam reges primo tenuere, deinde populus\nliber suis legibus vixit per multos annos";
const filler =
  "and the people of the town came down to the river in the morning\nto see what the strangers had brought with them from the sea";

/** One opening: the original page, then the translation page. */
const opening = (head: string, body = filler): string[] => [
  LATIN,
  `${head}\n${body}`,
];

const BOOK = [
  // 0, 1: the first page of the book has a title and no head
  ...opening(
    "BOOK I",
    `I. First of all, then, the wanderers came to the shore.\n${filler}`,
  ),
  // 2, 3: a chapter opens inside the page
  ...opening(
    "BOOK I. i. 4-ii. 2",
    `${filler}\nII. Then the king sent men to ask who they were.\n${filler}`,
  ),
  // 4, 5: "n" for ii, "S" for 5 or 8
  ...opening("BOOK I. n. 2-S"),
  // 6, 7: the numeral stands inside a line
  ...opening(
    "BOOK I. ii. 5-iii. 1",
    `${filler}\nand so they slew the king. III. After this the town had peace.`,
  ),
  // 8, 9: a head that was not read
  ...opening("BOOK I. :;"),
  // 10, 11
  ...opening("BOOK I. iii. 4-7"),
];

function build(
  texts: readonly string[],
  text: Raw,
  options: TestContextOptions = {},
): { parts: ReturnType<typeof run>; reports: string[]; asked: string[] } {
  const context = testContext(testPages(texts), options);
  function run() {
    return latinLoebProseLayout
      .read(
        { source: "livy", layout: "latin-loeb-prose", ...text },
        "test",
        context.modes,
      )
      .build(context, "livy");
  }
  return { parts: run(), reports: context.reports, asked: context.asked };
}

const book = (extra: Raw = {}, facingError = 0): Raw => ({
  facingError,
  divisions: [
    {
      id: "book-1",
      title: "Book 1",
      work: "history",
      division: [1],
      pages: [1, 11],
      head: "^\\W*BOOK [I1l]\\b[.,]?",
      ...extra,
    },
  ],
});

test("latin-loeb-prose: numerals as the recognition gives them", () => {
  assert.deepEqual(romanValues("iv"), [4]);
  assert.deepEqual(romanValues("xin"), [13]);
  assert.deepEqual(romanValues("xxm"), [23]);
  assert.deepEqual(romanValues("τι"), [2]);
  assert.deepEqual(romanValues("vn"), [7]);
  // An "l" can be an "i" that was misread: the order of the chapters decides.
  assert.deepEqual(romanValues("XLII"), [13, 42]);
  assert.deepEqual(romanValues("xl"), [11, 40]);
  assert.deepEqual(romanValues("Tarquinius"), []);
  assert.deepEqual(romanValues("iiii"), []);
  assert.deepEqual(sectionValues("12"), [12]);
  assert.deepEqual(sectionValues("lo"), [10]);
  assert.deepEqual(sectionValues("i3"), [13]);
  assert.deepEqual(sectionValues("n"), [11]);
  assert.deepEqual(sectionValues("y"), [7]);
  assert.deepEqual(sectionValues("S"), [5, 8]);
  assert.deepEqual(sectionValues("x"), []);
});

test("latin-loeb-prose: what follows the title in a running head", () => {
  assert.deepEqual(readHeadTail(" iv. 9-v. 5"), {
    first: [9],
    last: [5],
    twoChapters: true,
  });
  assert.deepEqual(readHeadTail(", ii. 3-6"), {
    first: [3],
    last: [6],
    twoChapters: false,
  });
  // One section; dashes of other kinds; quotation marks from specks.
  assert.deepEqual(readHeadTail(" xxxvi. 4"), {
    first: [4],
    last: [4],
    twoChapters: false,
  });
  assert.deepEqual(readHeadTail(", xxix. 5=7"), {
    first: [5],
    last: [7],
    twoChapters: false,
  });
  assert.deepEqual(readHeadTail(", ‘xvi. 6—xvit. 1"), {
    first: [6],
    last: [1],
    twoChapters: true,
  });
  // "7-1 1" is 7-11, not a second chapter.
  assert.deepEqual(readHeadTail(" ix. 7-1 1"), {
    first: [7],
    last: [11],
    twoChapters: false,
  });
  // A number that cannot be read leaves its end open.
  assert.deepEqual(readHeadTail(" ix. 2-x"), {
    first: [2],
    last: [],
    twoChapters: false,
  });
  assert.equal(readHeadTail(""), null);
  assert.equal(readHeadTail(" xv. 245 and more words"), null);
});

test("latin-loeb-prose: chapter numerals in the text, taken in order", () => {
  assert.deepEqual(chapterOpenings("III. But the story which has", 2), [
    { chapter: 3, atStart: true },
  ]);
  assert.deepEqual(chapterOpenings("slew the king. VI. At the beginning", 5), [
    { chapter: 6, atStart: false },
  ]);
  // The recognition parts a numeral: "XLI I." is XLII.
  assert.deepEqual(chapterOpenings("XLI I. Nor was it long before", 41), [
    { chapter: 42, atStart: true },
  ]);
  // Not the next chapter: a first name, or a numeral out of order.
  assert.deepEqual(chapterOpenings("L. Tarquinius was now king", 3), []);
  assert.deepEqual(chapterOpenings("V. In the same year", 2), []);
  // One numeral was lost: the chapter after the next is still taken.
  assert.deepEqual(chapterOpenings("V. In the same year", 3), [
    { chapter: 5, atStart: true },
  ]);
  // Two chapters open in one line.
  assert.deepEqual(
    chapterOpenings("II. Then he went away. III. After this he came", 1),
    [
      { chapter: 2, atStart: true },
      { chapter: 3, atStart: false },
    ],
  );
});

test("latin-loeb-prose: heads bear each other out; an unread head is estimated", () => {
  const { parts, reports } = build(BOOK, book());
  assert.equal(parts.length, 2);
  const [translation, original] = parts;
  assert.deepEqual(translation, {
    id: "book-1",
    kind: "text",
    title: "Book 1",
    pages: [1, 11],
    source: "livy",
    work: "history",
    division: [1],
    side: "translation",
    spans: [
      [1, 1, 1, 1, 4],
      [3, 1, 4, 2, 2],
      [5, 2, 2, 2, 5],
      [7, 2, 5, 3, 1],
      [9, 3, 1, 3, 4],
      [11, 3, 4, 3, 7],
    ],
    // The title page has no head of its own; page 9's was not read.
    estimated: [1, 9],
    maxError: 1,
  });
  // With "facingError" 0 an original page is as sure as the page it faces.
  assert.deepEqual(original, {
    id: "book-1-original",
    kind: "text",
    title: "Book 1",
    pages: [0, 10],
    source: "livy",
    work: "history",
    division: [1],
    side: "original",
    spans: [
      [0, 1, 1, 1, 4],
      [2, 1, 4, 2, 2],
      [4, 2, 2, 2, 5],
      [6, 2, 5, 3, 1],
      [8, 3, 1, 3, 4],
      [10, 3, 4, 3, 7],
    ],
    estimated: [0, 8],
    maxError: 1,
  });
  assert.equal(reports.length, 1);
  assert.match(reports[0] ?? "", /scan pages 1, 9 were not read/);
});

test("latin-loeb-prose: overrides settle pages; the translator is named", () => {
  const { parts, reports, asked } = build(
    BOOK,
    { ...book({ chapters: 3 }), translator: "foster" },
    {
      data: {
        1: { "book-1": { first: [1, 1], last: [1, 4] } },
        9: { "book-1": { first: [3, 1], last: [3, 4] } },
        // The override of another division on a shared page is not this one's.
        11: { preface: { first: [13], last: [13] } },
      },
    },
  );
  const [translation, original] = parts;
  assert.equal(translation?.estimated, undefined);
  assert.equal(translation?.translator, "foster");
  assert.equal(original?.estimated, undefined);
  assert.equal(original?.translator, undefined);
  assert.deepEqual(translation?.spans?.[4], [9, 3, 1, 3, 4]);
  assert.deepEqual(reports, []);
  assert.ok(asked.includes("data 1") && asked.includes("data 9"));
});

test("latin-loeb-prose: with a facing error every original page is estimated", () => {
  const { parts } = build(BOOK, book({}, 1), {
    data: {
      1: { "book-1": { first: [1, 1], last: [1, 4] } },
      9: { "book-1": { first: [3, 1], last: [3, 4] } },
      // An original page set from its image is not estimated.
      4: { "book-1": { first: [2, 2], last: [2, 4] } },
    },
  });
  const [translation, original] = parts;
  assert.equal(translation?.estimated, undefined);
  assert.deepEqual(original?.estimated, [0, 2, 6, 8, 10]);
  assert.equal(original?.maxError, 1);
  assert.deepEqual(original?.spans?.[2], [4, 2, 2, 2, 4]);
});

test("latin-loeb-prose: heads that contradict each other are reported", () => {
  const texts = [
    ...opening("BOOK I", `I. First of all the wanderers came.\n${filler}`),
    ...opening("BOOK I. i. 4-7"),
    ...opening("BOOK I. i. 9-12"),
  ];
  const { parts, reports } = build(texts, book({ pages: [1, 5] }));
  const [translation] = parts;
  assert.deepEqual(translation?.spans, [
    [1, 1, 1, 1, 4],
    [3, 1, 4, 1, 7],
    [5, 1, 9, 1, 12],
  ]);
  assert.deepEqual(translation?.estimated, [1, 3, 5]);
  assert.equal(translation?.maxError, 2);
  assert.ok(reports.some((line) => /scan pages 3 do not agree/.test(line)));
});

test("latin-loeb-prose: a short chapter inside one page; the chapter count is checked", () => {
  const texts = [
    ...opening("BOOK I", `I. First of all the wanderers came.\n${filler}`),
    ...opening(
      "BOOK I. i. 4-iii. 1",
      `${filler}\nII. A plague fell upon the land in that year.\n${filler}\nIII. The town thus gathering strength, its neighbours yielded.`,
    ),
    ...opening("BOOK I. iii. 1-4"),
  ];
  const { parts } = build(texts, book({ pages: [1, 5], chapters: 3 }));
  assert.deepEqual(parts[0]?.spans, [
    [1, 1, 1, 1, 4],
    [3, 1, 4, 3, 1],
    [5, 3, 1, 3, 4],
  ]);
  assert.throws(
    () => build(texts, book({ pages: [1, 5], chapters: 4 })),
    (error: unknown) =>
      error instanceof PassagesError &&
      /has 4 chapters by its profile, but the build found 3/.test(
        error.message,
      ),
  );
});

test("latin-loeb-prose: a chapter that opens a page", () => {
  const texts = [
    ...opening("BOOK I", `I. First of all the wanderers came.\n${filler}`),
    ...opening("BOOK I. i. 4-6"),
    // The head starts at section 1 after a page that ended in section 6.
    ...opening("BOOK I. ii. 1-3", `II. Then the king sent men.\n${filler}`),
  ];
  const { parts } = build(texts, book({ pages: [1, 5] }));
  assert.deepEqual(parts[0]?.spans, [
    [1, 1, 1, 1, 4],
    [3, 1, 4, 1, 6],
    [5, 2, 1, 2, 3],
  ]);
  assert.deepEqual(parts[0]?.estimated, [1]);
});

test("latin-loeb-prose: a piece cited by section alone", () => {
  const texts = [...opening("PREFACE"), ...opening("LIVY'S PREFACE")];
  const text: Raw = {
    facingError: 0,
    divisions: [
      {
        id: "preface",
        title: "Preface",
        work: "preface",
        levels: 1,
        pages: [1, 3],
      },
    ],
  };
  const { parts } = build(texts, text, {
    data: {
      1: { preface: { first: [1], last: [4] } },
      3: { preface: { first: [4], last: [9] } },
    },
  });
  assert.deepEqual(parts[0]?.spans, [
    [1, 1, 4],
    [3, 4, 9],
  ]);
  assert.equal(parts[0]?.estimated, undefined);
  assert.equal(parts[0]?.division, undefined);
  assert.deepEqual(parts[1]?.spans, [
    [0, 1, 4],
    [2, 4, 9],
  ]);
  // An override with the wrong number of levels is refused.
  assert.throws(
    () => build(texts, text, { data: { 1: { preface: { first: [1, 1] } } } }),
    PassagesError,
  );
});

test("latin-loeb-prose: the options are checked", () => {
  const read = (text: Raw): unknown =>
    latinLoebProseLayout.read(
      { source: "livy", layout: "latin-loeb-prose", ...text },
      "test",
      testContext([]).modes,
    );
  const division = { id: "a", title: "A", pages: [1, 3] };
  assert.doesNotThrow(() => read({ facingError: 0, divisions: [division] }));
  const refused: Raw[] = [
    { divisions: [division] },
    { facingError: -1, divisions: [division] },
    { facingError: 0, divisions: [] },
    { facingError: 0, divisions: [division], numbers: "margin" },
    { facingError: 0, divisions: [{ ...division, levels: 3 }] },
    { facingError: 0, divisions: [{ ...division, pages: [1, 4] }] },
    { facingError: 0, divisions: [{ ...division, head: "(" }] },
    { facingError: 0, divisions: [{ ...division, chapters: 0 }] },
    { facingError: 0, divisions: [{ ...division, colour: "red" }] },
    { facingError: 0, divisions: [division, division] },
  ];
  for (const text of refused) {
    assert.throws(() => read(text), PassagesError, JSON.stringify(text));
  }
  // A page that the volume does not hold.
  assert.throws(
    () => build([...opening("BOOK I")], book({ pages: [1, 5] })),
    PassagesError,
  );
});
