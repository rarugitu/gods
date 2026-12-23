// The scan links and the Markdown helpers of the review sheets. The volumes
// here are invented; no test uses the network or the real source library.

import assert from "node:assert/strict";
import { test } from "node:test";

import type { Volume, VolumeMeta } from "../../tools/lib/library.ts";
import { lookUpQuote, scanPage } from "../../tools/lib/review-lookup.ts";
import type { VolumeAccess } from "../../tools/lib/review-lookup.ts";
import {
  anchorId,
  blockQuote,
  cell,
  code,
  diffCell,
  diffQuote,
  diffWords,
  escapeMarkdown,
  link,
  table,
} from "../../tools/lib/review-markdown.ts";
import {
  archivePageUrl,
  plannedScanPageUrl,
  polonaPageUrl,
  scanPageUrl,
} from "../../tools/lib/scan-links.ts";

function meta(provider: "archive.org" | "polona", id: string): VolumeMeta {
  return {
    id: "invented-1",
    sources: ["invented"],
    label: "An invented volume",
    printing: "Nowhere, 1900",
    languages: ["en"],
    origin: {
      provider,
      id,
      scanUrl:
        provider === "polona"
          ? `https://polona.pl/preview/${id}`
          : `https://archive.org/details/${id}`,
      textFormat: provider === "polona" ? "alto" : "djvu-xml",
      fetched: [],
      record: { title: "An invented volume (not a real book)" },
    },
    fetchedOn: "2026-12-23",
    pageCount: 3,
    pagesWithText: 3,
    pagesWithPrintedNumber: 3,
    printedNumberBreaks: [],
    pagesByLanguage: { en: 3 },
    pagesReordered: 0,
    removed: [],
    files: {},
  };
}

/** A volume whose first leaf (index 0) is not part of the book, as on the Internet Archive. */
function volume(provider: "archive.org" | "polona", id: string): Volume {
  return {
    meta: meta(provider, id),
    pages: [
      { index: 1, printed: "i", lang: "en", text: "A title page." },
      {
        index: 2,
        printed: "1",
        lang: "en",
        text: "The first line of the book\nruns over two lines of print.",
      },
      { index: 3, printed: "2", lang: "en", text: "The second page." },
    ],
  };
}

const POLONA_ID = "00000000-0000-4000-8000-00000000000a";

test("a Polona page is addressed by its index, counted from 0", () => {
  assert.equal(
    polonaPageUrl(POLONA_ID, 57),
    `https://polona.pl/item-view/${POLONA_ID}?page=57`,
  );
  // With the volume or with its record alone: the index is enough.
  assert.deepEqual(scanPageUrl(volume("polona", POLONA_ID), 2), {
    url: `https://polona.pl/item-view/${POLONA_ID}?page=2`,
    exact: true,
  });
  assert.deepEqual(scanPageUrl(meta("polona", POLONA_ID), 0), {
    url: `https://polona.pl/item-view/${POLONA_ID}?page=0`,
    exact: true,
  });
});

test("an Internet Archive page is addressed by its position in the volume, not by its leaf number", () => {
  assert.equal(
    archivePageUrl("invented00book", 20),
    "https://archive.org/details/invented00book/page/n20/mode/1up",
  );
  const book = volume("archive.org", "invented00book");
  // Leaf 2 is the second page of the volume: n1.
  assert.deepEqual(scanPageUrl(book, 2), {
    url: "https://archive.org/details/invented00book/page/n1/mode/1up",
    exact: true,
  });
  assert.deepEqual(scanPageUrl(book, 1), {
    url: "https://archive.org/details/invented00book/page/n0/mode/1up",
    exact: true,
  });
  // Without the list of pages the position is not known: the scan as a whole.
  assert.deepEqual(scanPageUrl(book.meta, 2), {
    url: "https://archive.org/details/invented00book",
    exact: false,
  });
});

test("a page the volume does not hold gets no made-up address", () => {
  const whole = {
    url: "https://archive.org/details/invented00book",
    exact: false,
  };
  const book = volume("archive.org", "invented00book");
  assert.deepEqual(scanPageUrl(book, 0), whole);
  assert.deepEqual(scanPageUrl(book, 99), whole);
  assert.deepEqual(scanPageUrl(book, -1), whole);
  assert.deepEqual(scanPageUrl(book, 1.5), whole);
  assert.deepEqual(scanPageUrl(volume("polona", POLONA_ID), 99), {
    url: `https://polona.pl/preview/${POLONA_ID}`,
    exact: false,
  });
});

test("a scan that is only in the fetch plan is addressed as far as its provider allows", () => {
  assert.deepEqual(
    plannedScanPageUrl(
      {
        provider: "polona",
        originId: POLONA_ID,
        scanUrl: "https://polona.pl/preview/x",
      },
      12,
    ),
    { url: `https://polona.pl/item-view/${POLONA_ID}?page=12`, exact: true },
  );
  assert.deepEqual(
    plannedScanPageUrl(
      {
        provider: "archive.org",
        originId: "invented00book",
        scanUrl: "https://archive.org/details/invented00book",
      },
      12,
    ),
    { url: "https://archive.org/details/invented00book", exact: false },
  );
});

test("a quote stitched from two pages is not reported as found across a page break", () => {
  const access: VolumeAccess = {
    id: "invented-1",
    volume: volume("archive.org", "invented00book"),
  };
  // "The first line" opens page 2 and "The second page." is page 3: both
  // parts are in the book, but the book never says this.
  const stitched = lookUpQuote(
    access,
    "The first line The second page.",
    [2, 3],
  );
  assert.equal(stitched.state, "not-found");
  assert.deepEqual(stitched.pages, []);
  // The real thing: the last words of page 2 and the first words of page 3.
  const real = lookUpQuote(
    access,
    "two lines of print. The second page.",
    [2, 3],
  );
  assert.equal(real.state, "split");
  assert.deepEqual(real.pages, [2, 3]);
  assert.equal(real.onCitedPage, true);
  // The content check accepts a split only when the citation names both
  // pages; the sheet says the same.
  assert.equal(
    lookUpQuote(access, "two lines of print. The second page.", [2])
      .onCitedPage,
    false,
  );
  // Words cut out of longer words are not found either.
  assert.equal(
    lookUpQuote(access, "he first line of the book", [2]).state,
    "not-found",
  );
});

test("a quote is looked up on the cited page first, then in the whole volume", () => {
  const access: VolumeAccess = {
    id: "invented-1",
    volume: volume("archive.org", "invented00book"),
  };
  assert.equal(
    lookUpQuote(access, "The first line of the book runs over two lines", [2])
      .state,
    "cited-page",
  );
  const elsewhere = lookUpQuote(access, "The second page.", [2]);
  assert.equal(elsewhere.state, "elsewhere");
  assert.deepEqual(elsewhere.pages, [3]);
  assert.equal(lookUpQuote(access, "No such words.", [2]).state, "not-found");
  // A mark "read from the page image" is no way round the look-up when the
  // volume has a text.
  const marked = lookUpQuote(access, "No such words.", [2], true);
  assert.equal(marked.state, "not-found");
  assert.match(marked.detail ?? "", /marked as read from the page image/u);
  // A scan without recognised text is in the fetch plan only: its quotes are
  // read from the page image, and the sheet says that they were not checked.
  const planned: VolumeAccess = {
    id: "imageonly-1",
    volume: null,
    error: 'volume "imageonly-1" is not in the library',
    planned: {
      provider: "polona",
      originId: POLONA_ID,
      scanUrl: `https://polona.pl/preview/${POLONA_ID}`,
      hasText: false,
    },
  };
  assert.equal(
    lookUpQuote(planned, "Słowa z obrazu strony.", [7], true).state,
    "from-image",
  );
  assert.equal(
    lookUpQuote(planned, "Słowa z obrazu strony.", [7]).state,
    "unchecked",
  );
  assert.equal(
    scanPage(planned, 7).link?.url,
    `https://polona.pl/item-view/${POLONA_ID}?page=7`,
  );
  const missing: VolumeAccess = {
    id: "nowhere-1",
    volume: null,
    error: 'volume "nowhere-1" is not in the library',
  };
  assert.equal(lookUpQuote(missing, "Anything.", [0]).state, "unchecked");
  assert.deepEqual(scanPage(missing, 4), {
    index: 4,
    exists: false,
    printed: null,
    hasText: false,
    link: null,
  });
  assert.equal(
    scanPage(access, 2).link?.url.endsWith("/page/n1/mode/1up"),
    true,
  );
  assert.equal(scanPage(access, 2).printed, "1");
});

test("text is escaped so that it stays text", () => {
  assert.equal(
    escapeMarkdown("a *b* _c_ [d](e) <f> & g | h `i` $j$ ~k~ \\l"),
    "a \\*b\\* \\_c\\_ \\[d\\](e) &lt;f&gt; &amp; g \\| h \\`i\\` \\$j\\$ \\~k\\~ \\\\l",
  );
  // What would start a block at the start of a line.
  assert.equal(
    escapeMarkdown("# a\n- b\n+ c\n1. d\n12) e\n> f\n= g"),
    ["\\# a", "\\- b", "\\+ c", "1\\. d", "12\\) e", "&gt; f", "\\= g"].join(
      "\n",
    ),
  );
  assert.equal(
    escapeMarkdown("Zażółć gęślą jaźń: „tak”, 1–2."),
    "Zażółć gęślą jaźń: „tak”, 1–2.",
  );
  assert.equal(code("testian/testus"), "`testian/testus`");
  assert.equal(code("a`b"), "``a`b``");
  assert.equal(
    link("scan page 3", "https://example.org/a b"),
    "[scan page 3](https://example.org/a%20b)",
  );
});

test("a table cell holds no raw line break and no bare pipe", () => {
  assert.equal(cell("one\ntwo"), "one<br>two");
  assert.equal(cell(""), " ");
  const lines = table(
    ["A", "B"],
    [
      [escapeMarkdown("x | y"), "first\nsecond"],
      ["", "z"],
    ],
  );
  assert.deepEqual(lines, [
    "| A | B |",
    "|---|---|",
    "| x \\| y | first<br>second |",
    "|   | z |",
  ]);
});

test("a quote keeps its lines in a block quote, also inside a list item", () => {
  assert.deepEqual(blockQuote("First line,\nsecond *line*.", "  "), [
    "  > First line,\\",
    "  > second \\*line\\*.",
  ]);
  assert.deepEqual(blockQuote("One line."), ["> One line."]);
  assert.equal(anchorId("st", "other-name:1"), "st-other-name-1");
  assert.equal(anchorId("g", "mock-mountain", "g1"), "g-mock-mountain-g1");
});

test("two forms of a quote are compared word by word, punctuation apart", () => {
  const { a, b } = diffWords(
    "Probus, pierwszy z bogow prob,\nstrzegł lampy",
    "[Testus], pierwszy z bogów prób,\nstrzegł lampy",
  );
  assert.equal(
    diffCell(a),
    "<strong>Probus</strong>, pierwszy z <strong>bogow</strong> <strong>prob</strong>,<br>strzegł lampy",
  );
  assert.equal(
    diffCell(b),
    "<strong>\\[Testus\\]</strong>, pierwszy z <strong>bogów</strong> <strong>prób</strong>,<br>strzegł lampy",
  );
  assert.deepEqual(diffQuote(b, "  "), [
    "  > <strong>\\[Testus\\]</strong>, pierwszy z <strong>bogów</strong> <strong>prób</strong>,\\",
    "  > strzegł lampy",
  ]);
  // The same text: nothing is marked.
  const same = diffWords("Bez zmian.", "Bez zmian.");
  assert.equal(diffCell(same.a), "Bez zmian.");
  assert.equal(diffCell(same.b), "Bez zmian.");
  // A word that one form lacks is marked in the other only.
  const added = diffWords("strzegł lampy", "strzegł tej lampy");
  assert.equal(diffCell(added.a), "strzegł lampy");
  assert.equal(diffCell(added.b), "strzegł <strong>tej</strong> lampy");
});
