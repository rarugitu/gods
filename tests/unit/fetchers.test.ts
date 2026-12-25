import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

import { altoToText, readingOrder } from "../../tools/lib/alto.ts";
import { parseDjvuXml, readDjvuXmlFile } from "../../tools/lib/djvuxml.ts";
import {
  ARCHIVE,
  FetchError,
  archiveFiles,
  archivePageNumbers,
  archivePages,
  archivePrintedNumbers,
  assembleVolume,
  fromRoman,
  parseScandata,
  polonaImages,
  polonaPageList,
  polonaPages,
  textChange,
  toRoman,
} from "../../tools/lib/fetchers.ts";
import type { RawPage } from "../../tools/lib/fetchers.ts";
import { parsePages, sha256 } from "../../tools/lib/library.ts";
import type { VolumeOrigin } from "../../tools/lib/library.ts";
import { NOTICE_RULES, removeNotices } from "../../tools/lib/notices.ts";
import {
  checkPlan,
  loadPlan,
  parsePlan,
  planVolumes,
} from "../../tools/lib/plan.ts";
import type { PlanVolume } from "../../tools/lib/plan.ts";
import { loadSourcesFile } from "../../tools/lib/sources.ts";
import { cleanPageText } from "../../tools/lib/text.ts";
import { decodeEntities } from "../../tools/lib/xml.ts";
import { MAX_ENTRY_BYTES, ZipError, readZip } from "../../tools/lib/zip.ts";

function fixture(name: string): Buffer {
  return readFileSync(
    fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)),
  );
}

// --- ALTO (Polona) ---------------------------------------------------------

test("ALTO: lines, spaces, entities and the line-break sign", () => {
  const page = altoToText(fixture("alto-page.xml").toString("utf8"));
  assert.equal(page.sourceImage, "145969012_635895089\\21-GC_14074_0021.tif");
  assert.equal(
    page.text,
    [
      "O HOMERZE I ODYSSEI.",
      "",
      "13",
      "",
      "że poemata te są zlepkiem pieśni pochodzą¬",
      'cych od ludzi "różnych"',
      "talentem.",
      "",
      "Tak mówił, i rachował",
      "złoto & nalewki;",
    ].join("\n"),
  );
});

test("ALTO: blocks of a one-column page are put into reading order", () => {
  // In the file the last two lines of the page come first, and the page
  // number comes before the heading that stands to its left.
  const page = altoToText(fixture("alto-page.xml").toString("utf8"));
  assert.equal(page.reordered, true);
  assert.ok(page.text.indexOf("talentem.") < page.text.indexOf("Tak mówił"));
  assert.ok(page.text.indexOf("ODYSSEI.") < page.text.indexOf("13"));
});

test("ALTO: a page with columns keeps the order of the file", () => {
  const page = altoToText(fixture("alto-columns.xml").toString("utf8"));
  assert.equal(page.reordered, false);
  assert.equal(
    page.text,
    "right one\nright two\nright three\n\nleft one\nleft two\nleft three\n\nHEAD",
  );
  assert.equal(page.sourceImage, null);
});

test("readingOrder leaves a block without a position where it is", () => {
  const block = (top: number, placed: boolean) => ({
    lines: ["x"],
    left: 0,
    top,
    width: 10,
    height: 10,
    placed,
  });
  const blocks = [block(50, true), block(0, false), block(20, true)];
  assert.deepEqual(readingOrder(blocks), blocks);
  const placed = [block(50, true), block(0, true), block(20, true)];
  assert.deepEqual(
    readingOrder(placed).map((b) => b.top),
    [0, 20, 50],
  );
});

test("XML entities are decoded", () => {
  assert.equal(
    decodeEntities(
      "a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos; &#243; &#xF3; &unknown;",
    ),
    "a & b <c> \"d\" 'e' ó ó &unknown;",
  );
  // A number that names no character is left as written; it does not stop the fetch.
  assert.equal(
    decodeEntities("x &#x110000; &#99999999999; &#0; &#xD800; &#x1F600; y"),
    "x &#x110000; &#99999999999; &#0; &#xD800; \u{1F600} y",
  );
});

test("Polona: page list, printed numbers and image ids", () => {
  const list = polonaPageList(
    JSON.parse(fixture("polona-contents.json").toString("utf8")),
  );
  assert.deepEqual(list, [
    {
      fileName: "GC_14074_0020.tif",
      printed: null,
      imageId: "11111111-1111-4111-8111-111111111111",
      hasAlto: false,
    },
    {
      fileName: "GC_14074_0021.tif",
      printed: "13",
      imageId: "22222222-2222-4222-8222-222222222222",
      hasAlto: true,
    },
  ]);
  const images = JSON.parse(polonaImages(list)) as {
    imageUrl: string;
    pages: string[];
  };
  assert.equal(images.pages.length, 2);
  assert.match(
    images.imageUrl,
    /^https:\/\/polona\.pl\/iiif\/3\/\{id\}\/full\/\{width\},\/0\/default\.jpg$/,
  );
  assert.throws(() => polonaPageList({}), FetchError);
  assert.throws(
    () => polonaPageList({ pages: [{ content: [] }, { content: [] }] }),
    /expected one group of pages, found 2/,
  );
});

test("Polona: pages are built from ALTO and checked against the page list", () => {
  const list = polonaPageList(
    JSON.parse(fixture("polona-contents.json").toString("utf8")),
  );
  const alto = fixture("alto-page.xml").toString("utf8");
  const pages = polonaPages(list, (index) => (index === 1 ? alto : null));
  assert.equal(pages.length, 2);
  assert.deepEqual(pages[0], { index: 0, printed: null, text: "" });
  assert.equal(pages[1]?.printed, "13");
  assert.equal(pages[1]?.reordered, true);
  assert.match(
    pages[1]?.text ?? "",
    /^O HOMERZE I ODYSSEI\.\n\n13\n\nże poemata/,
  );
  // A page that should have text but has no ALTO file.
  assert.throws(
    () => polonaPages(list, () => null),
    /page 1 has recognised text, but the ALTO archive has no pages\/page1\.xml/,
  );
  // An ALTO file that belongs to another image: the pages are out of step.
  assert.throws(
    () => polonaPages(list, () => alto),
    /pages\/page0\.xml was recognised from ".*0021\.tif", but page 0 of the scan is "GC_14074_0020\.tif"/,
  );
});

// --- DjVu XML (Internet Archive) -------------------------------------------
//
// The files under fixtures/ia/ are excerpts of the real files of three listed
// items, fetched on 2026-12-23: the XML head and foot of each file with the
// elements of a few leaves, nothing else changed.
//   odyssey01home               leaves 0, 10–13, 24, 26, 27
//   poeticedda00edda            leaves 0, 1, 7, 8, 41, 637
//   youngereddaalsoc00snoruoft  leaves 1, 9, 11, 318, 320 (scandata from scandata.zip)

function iaFixture(item: string, name: string): string {
  return fixture(`ia/${item}/${name}`).toString("utf8");
}

function iaPath(item: string, name: string): string {
  return fileURLToPath(
    new URL(`./fixtures/ia/${item}/${name}`, import.meta.url),
  );
}

test("DjVu XML: pages by leaf number, lines and paragraphs", () => {
  const pages = parseDjvuXml(iaFixture("poeticedda00edda", "djvu.xml"));
  assert.deepEqual(
    pages.map((p) => [p.leaf, p.name]),
    [
      [1, "poeticedda00edda_0001.djvu"],
      [7, "poeticedda00edda_0007.djvu"],
      [8, "poeticedda00edda_0008.djvu"],
      [41, "poeticedda00edda_0041.djvu"],
    ],
  );
  // A leaf without recognised text is a page without text.
  assert.equal(pages[0]?.text, "");
  // Words carry their own trailing space in the file; cleaning puts it right.
  assert.equal(
    cleanPageText(pages[2]?.text ?? ""),
    [
      "This series of Scandinavian Classics is published",
      "by The American -Scandinavian Foundation in the",
      "belief that greater familiarity with the chief literary",
      "monuments of the North will help Americans to a",
      "better understanding of Scandinavians, and thus serve",
      "to stimulate their sympathetic cooperation to good ends",
    ].join("\n"),
  );
  // Paragraphs are parted by an empty line; a word broken at a line end
  // keeps the recognition's sign.
  const first = cleanPageText(pages[3]?.text ?? "");
  assert.ok(
    first.startsWith(
      "VOLUSPO\n\nThe Wise-Woman s Prophecy\n\nIntroductory Note\n\nAt the beginning of the collection in the Codex Regius stands\nthe Voluspo,",
    ),
  );
  assert.match(first, /On the whole, how¬\never, and allowing/);
});

test("DjVu XML: a file read from disk in pieces gives the same pages", () => {
  for (const item of [
    "odyssey01home",
    "poeticedda00edda",
    "youngereddaalsoc00snoruoft",
  ]) {
    assert.deepEqual(
      readDjvuXmlFile(iaPath(item, "djvu.xml")),
      parseDjvuXml(iaFixture(item, "djvu.xml")),
    );
  }
});

test("DjVu XML: damaged files are reported", () => {
  assert.throws(
    () =>
      parseDjvuXml(
        '<DjVuXML><BODY><OBJECT data="x"><HIDDENTEXT/></OBJECT></BODY></DjVuXML>',
      ),
    /no PAGE parameter/,
  );
  assert.throws(
    () =>
      parseDjvuXml('<OBJECT><PARAM name="PAGE" value="cover.djvu"/></OBJECT>'),
    /does not end with a leaf number/,
  );
  assert.throws(
    () => parseDjvuXml('<OBJECT><PARAM name="PAGE" value="a_0001.djvu"/>'),
    /ends inside a page/,
  );
});

test("Internet Archive: the files to fetch", () => {
  const files = archiveFiles({
    metadata: {
      title: "The demo book",
      date: "1900",
      language: ["eng", "grc"],
      imagecount: "4",
    },
    files: [
      { name: "demo00demo_djvu.txt" },
      { name: "demo00demo_djvu.xml" },
      { name: "demo00demo_page_numbers.json" },
      { name: "demo00demo_scandata.xml" },
    ],
  });
  assert.equal(files.djvuXml, "demo00demo_djvu.xml");
  assert.equal(files.pageNumbers, "demo00demo_page_numbers.json");
  assert.equal(files.scandata, "demo00demo_scandata.xml");
  assert.deepEqual(files.record, {
    title: "The demo book",
    date: "1900",
    imagecount: "4",
  });
  // Items scanned before about 2010 keep the leaf list inside scandata.zip.
  const old = archiveFiles({
    files: [{ name: "a_djvu.xml" }, { name: "scandata.zip" }],
  });
  assert.equal(old.scandata, "scandata.zip/scandata.xml");
  assert.equal(old.pageNumbers, null);
  assert.equal(
    ARCHIVE.file("youngereddaalsoc00snoruoft", old.scandata),
    "https://archive.org/download/youngereddaalsoc00snoruoft/scandata.zip/scandata.xml",
  );
  assert.equal(
    ARCHIVE.file(
      "in.ernet.dli.2015.57762",
      "2015.57762.Homer-The-Iliad-Vol-2_djvu.xml",
    ),
    "https://archive.org/download/in.ernet.dli.2015.57762/2015.57762.Homer-The-Iliad-Vol-2_djvu.xml",
  );
  assert.throws(
    () => archiveFiles({ files: [{ name: "a.pdf" }] }),
    /expected one \*_djvu\.xml file, found 0/,
  );
  assert.throws(
    () => archiveFiles({ files: [{ name: "a_djvu.xml" }] }),
    /no scandata file/,
  );
});

test("Internet Archive: the leaves of a scan", () => {
  const scandata = parseScandata(iaFixture("odyssey01home", "scandata.xml"));
  assert.equal(scandata.leafCount, 498);
  assert.deepEqual(
    scandata.leaves.map((l) => [l.leaf, l.pageType, l.access, l.pageNumber]),
    [
      [0, "Color Card", false, null],
      [10, "Normal", true, null],
      [11, "Tissue", false, null],
      [12, "Tissue", false, null],
      [13, "Normal", true, null],
      [24, "Title", true, null],
      [26, "Normal", true, "2"],
      [27, "Normal", true, null],
    ],
  );
  // The older form of the file: a namespace, leaves counted from 1, and an
  // empty pageNumber element where the leaf has no number.
  const old = parseScandata(
    iaFixture("youngereddaalsoc00snoruoft", "scandata.xml"),
  );
  assert.equal(old.leafCount, 322);
  assert.deepEqual(
    old.leaves.map((l) => [l.leaf, l.pageType, l.access, l.pageNumber]),
    [
      [1, "Cover", true, null],
      [9, "Title Page", true, null],
      [11, "Normal", true, "3"],
      [318, "Cover", true, null],
      [320, "Color Card", false, null],
    ],
  );
  assert.throws(
    () => parseScandata("<book><pageData></pageData></book>"),
    /lists no leaves/,
  );
  assert.throws(
    () =>
      parseScandata(
        '<book><pageData><page leafNum="2"></page><page leafNum="1"></page></pageData></book>',
      ),
    /leaf 1 follows leaf 2/,
  );
});

test("Internet Archive: printed page numbers come from scandata first", () => {
  const scandata = parseScandata(iaFixture("odyssey01home", "scandata.xml"));
  const pageNumbers = archivePageNumbers(
    JSON.parse(iaFixture("odyssey01home", "page_numbers.json")),
  );
  assert.equal(pageNumbers.confidence, 96);
  // Leaf 26 (page 2) has its number in scandata only, leaf 27 in this file only.
  assert.deepEqual([...pageNumbers.numbers], [[27, "3"]]);
  const printed = archivePrintedNumbers(scandata, pageNumbers);
  assert.deepEqual(
    [...printed.numbers],
    [
      [26, "2"],
      [27, "3"],
    ],
  );
  assert.deepEqual(
    [printed.fromScandata, printed.fromPageNumbers, printed.asRoman],
    [1, 1, 0],
  );
  assert.deepEqual(
    [...archivePrintedNumbers(scandata, null).numbers],
    [[26, "2"]],
  );
  // Where the two files disagree, the scan's own record is taken.
  const other = archivePrintedNumbers(scandata, {
    numbers: new Map([[26, "II"]]),
    confidence: 50,
  });
  assert.equal(other.numbers.get(26), "2");
  // The Poetic Edda has its numbers in scandata only.
  const edda = archivePageNumbers(
    JSON.parse(iaFixture("poeticedda00edda", "page_numbers.json")),
  );
  assert.equal(edda.confidence, 0);
  assert.equal(edda.numbers.size, 0);
  assert.throws(
    () => archivePageNumbers({ pages: [{ pageNumber: "1" }] }),
    /no "leafNum"/,
  );
});

test("Internet Archive: an introduction typed as 1, 2, 3 gets its roman numerals back", () => {
  // The numbers of apollodoruslibra01apol, leaves 17 to 22 and 63 to 68: the
  // scan's record counts the introduction 13, 14, 15 …, the recognition read
  // XV, XVI … on its pages; the main text starts again at 1.
  const leaf = (n: number, pageNumber: string | null) => ({
    leaf: n,
    pageType: "Normal",
    access: true,
    pageNumber,
  });
  const scandata = {
    leafCount: 12,
    leaves: [
      leaf(17, "13"),
      leaf(18, "14"),
      leaf(19, "15"),
      leaf(20, "16"),
      leaf(21, "17"),
      leaf(22, "18"),
      leaf(63, "59"),
      leaf(64, "60"),
      leaf(65, "1"),
      leaf(66, "2"),
      leaf(67, "3"),
      leaf(68, "4"),
    ],
  };
  const read = new Map([
    [19, "XV"],
    [20, "XVI"],
    [21, "XVII"],
    [22, "XVIII"],
    [66, "2"],
    [67, "3"],
    [68, "4"],
  ]);
  const printed = archivePrintedNumbers(scandata, {
    numbers: read,
    confidence: 97,
  });
  assert.deepEqual(
    [...printed.numbers.values()],
    [
      "XIII",
      "XIV",
      "XV",
      "XVI",
      "XVII",
      "XVIII",
      "59",
      "60",
      "1",
      "2",
      "3",
      "4",
    ],
  );
  // 59 and 60 are a run of their own here (the leaves between were left out
  // of this excerpt) with no reading: they stay as the record has them.
  assert.equal(printed.asRoman, 6);
  assert.deepEqual([printed.fromScandata, printed.fromPageNumbers], [12, 0]);
  // Two readings are not enough, and one arabic reading in the run forbids it.
  const two = archivePrintedNumbers(scandata, {
    numbers: new Map([
      [19, "XV"],
      [20, "XVI"],
    ]),
    confidence: 97,
  });
  assert.equal(two.asRoman, 0);
  assert.equal(two.numbers.get(19), "15");
  const mixed = archivePrintedNumbers(scandata, {
    numbers: new Map([...read, [18, "14"]]),
    confidence: 97,
  });
  assert.equal(mixed.asRoman, 0);
  // Without the second file nothing is changed.
  assert.equal(archivePrintedNumbers(scandata, null).asRoman, 0);
});

test("roman numerals are written and read", () => {
  assert.equal(toRoman(1), "I");
  assert.equal(toRoman(34), "XXXIV");
  assert.equal(toRoman(59), "LIX");
  assert.equal(toRoman(1947), "MCMXLVII");
  assert.throws(() => toRoman(0), /no roman numeral/);
  assert.equal(fromRoman("XXXIV"), 34);
  assert.equal(fromRoman("xlv"), 45);
  assert.equal(fromRoman("MCMLVIII"), 1958);
  // Not regular numerals, and not numerals at all.
  assert.equal(fromRoman("IIII"), null);
  assert.equal(fromRoman("VX"), null);
  assert.equal(fromRoman("34"), null);
  assert.equal(fromRoman(""), null);
});

test("Internet Archive: pages are matched to leaves, and the match is checked", () => {
  const scandata = parseScandata(iaFixture("odyssey01home", "scandata.xml"));
  const djvu = parseDjvuXml(iaFixture("odyssey01home", "djvu.xml"));
  const printed = archivePrintedNumbers(
    scandata,
    archivePageNumbers(
      JSON.parse(iaFixture("odyssey01home", "page_numbers.json")),
    ),
  );
  const pages = archivePages(djvu, scandata, printed.numbers);
  // Leaves 0, 11 and 12 (a colour card and two tissue leaves) are no part of
  // the book: they have no page, and the indexes jump over them.
  assert.deepEqual(
    pages.map((p) => [p.index, p.printed]),
    [
      [10, null],
      [13, null],
      [24, null],
      [26, "2"],
      [27, "3"],
    ],
  );
  assert.ok(
    pages[1]?.text.startsWith(
      "HOMER\n\nTHE ODYSSEY\n\nWITH AN ENGLISH TRANSLATION BY\nA. T. MURRAY",
    ),
  );
  assert.match(
    pages[3]?.text ?? "",
    /Ἄνδρα μοι ἔννεπε, μοῦσα, πολύτροπον, ὃς μάλα πολλὰ/,
  );
  assert.match(pages[4]?.text ?? "", /^THE ODYSSEY\n\nBOOK I\n/);
  // A text file with a page too few or too many is not built into a volume.
  assert.throws(
    () => archivePages(djvu.slice(1), scandata, printed.numbers),
    /the DjVu XML has 4 pages, but the scan has 5 leaves that are part of the book \(8 leaves in all\)/,
  );
  // Nor is one whose pages are not the leaves that stand at their places.
  const shifted = djvu.map((p, i) =>
    i === 2 ? { ...p, leaf: 25, name: "odyssey01home_0025.djvu" } : p,
  );
  assert.throws(
    () => archivePages(shifted, scandata, printed.numbers),
    /page 2 of the DjVu XML is "odyssey01home_0025\.djvu", but leaf 24 of the scan stands at that place/,
  );
  assert.throws(
    () => archivePages([], scandata, printed.numbers),
    /holds no pages/,
  );
});

test("Internet Archive: addresses of page images and of the reader", () => {
  assert.equal(
    ARCHIVE.image("poeticedda00edda", 41, 1000),
    "https://archive.org/download/poeticedda00edda/page/leaf41_w1000.jpg",
  );
  assert.equal(
    ARCHIVE.reader("poeticedda00edda", 40),
    "https://archive.org/details/poeticedda00edda/page/n40/mode/1up",
  );
});

// --- digitiser notices -----------------------------------------------------

function pagesOf(
  texts: string[],
): { index: number; printed: null; lang: string; text: string }[] {
  return texts.map((text, index) => ({
    index,
    printed: null,
    lang: "und",
    text,
  }));
}

// The notice lines in these tests are quoted from the recognised text of the
// listed scans (item and leaf in the comments), as fetched on 2026-12-23.

test("notices: the Internet Archive leaf is removed and recorded", () => {
  const { pages, removed } = removeNotices(
    pagesOf([
      "Division\nSection",
      // poeticedda00edda, leaf 7
      "Digitized by the Internet Archive\nin 2019 with funding from\nPrinceton Theological Seminary Library\n\nhttps://archive.org/details/poeticeddaOOedda",
      "THE POETIC EDDA",
    ]),
  );
  assert.deepEqual(
    pages.map((p) => p.text),
    ["Division\nSection", "", "THE POETIC EDDA"],
  );
  assert.deepEqual(removed, [
    { rule: "internet-archive-notice", pages: [1], lines: 4, characters: 144 },
  ]);
});

test("notices: the Internet Archive leaf as the recognition misreads it", () => {
  const { pages, removed } = removeNotices(
    pagesOf([
      // dictionaryofgre01smituoft, leaf 8: a comma in the address
      "Digitized by the Internet Archive\n\nin 2008 with funding from\n\nIVIicrosoft Corporation\n\nhttp://www.archive,org/details/dictionaryofgre01smituoft",
      // odyssey01home, leaf 5: a stray mark before, stray characters after
      "᾿ Digitized by the Internet Archive\nin 2014\n\nhttps://archive.org/details/odyssey01 home\n\nfr lyase tn ? ,",
      // heimskringlaorch03snor, leaf 7
      "Digitized by the Internet Archive\nin 2011 with funding from\nBrigham Young University\n\nhttp://www.archive.org/details/heimsl<ringlaorch03snor",
      // virgil0002hrus, leaf 10
      "Digitized by the Internet Archive\nin 2024\n\nhttps://archive.org/details/virgilO002hrus",
    ]),
  );
  // What the recognition made of marks on the leaf is no notice and stays.
  assert.deepEqual(
    pages.map((p) => p.text),
    ["", "fr lyase tn ? ,", "", ""],
  );
  assert.deepEqual(
    removed.map((r) => [r.rule, r.pages, r.lines]),
    [["internet-archive-notice", [0, 1, 2, 3], 14]],
  );
});

test("notices: Google's front pages and page stamps are removed", () => {
  // hyginifabulaeed01hygigoog, leaf 1 (shortened)
  const boilerplate =
    "Google\n\nThis is a digitai copy of a book that was prcscrvod for gcncrations on library shclvcs bcforc it was carcfully scannod by Google as pan of a project\nGoogle is proud to partner with libraries to digitize public domain materials and make them widely accessible.\nAbout Google Book Search";
  const { pages, removed } = removeNotices(
    pagesOf([
      "Google",
      boilerplate,
      "HYGINI FABULAE\n\nDigitized by Google",
      "Ex Chao et Caligine Nox Dies Erebus Aether.\nDigitized by VjOOQlC",
      "Digitized by Microsoft ®\nfinis",
    ]),
  );
  assert.deepEqual(
    pages.map((p) => p.text),
    [
      "",
      "",
      "HYGINI FABULAE",
      "Ex Chao et Caligine Nox Dies Erebus Aether.",
      "finis",
    ],
  );
  assert.deepEqual(
    removed.map((r) => [r.rule, r.pages, r.lines]),
    [
      ["google-notice-page", [1], 4],
      ["digitized-by-line", [2, 3, 4], 3],
      ["google-logo-line", [0], 1],
    ],
  );
  assert.equal(pages.length, 5, "pages are emptied, never dropped");
});

test("notices: the stamp of a Google scan from a library's copy", () => {
  // diejungereeddamitdemsogeneckel: leaves 2, 3, 4, 9, 371, 6, 20 (foot), 243, 15
  const { pages, removed } = removeNotices(
    pagesOf([
      "Digitized by Go: gle\n\nOriginal from\n\nUNIVERSITY OF MICHIGAN",
      "Original from\n\nBigitized by Google UNIVERSITY OF MICHIGAN",
      "Original from\n\nDu Google UNIVERSITY OF MICHIGAN",
      "Original from\n\nDigitized by Google UNIVERSITY OF MICHIGAN",
      "Pe\n* »\n\nDigitized by Google\n\nOriginal from\n\nUNIVERSITY OF MICHIGAN",
      "| n\nF Original fro\ngti by GOc gle UNIVERSITY OF MICHIGAN",
      "das phantafievolle Lehrgefpräd in „Bylfis Betörung“. Der\n14\n\nGoogle",
      "von Poefie.\n\nGo gle",
      "Strophe willen unwefentlich geändert werden mußte.\n8\n\n„Gongle",
    ]),
  );
  assert.deepEqual(
    pages.map((p) => p.text),
    [
      "",
      "",
      "",
      "",
      "Pe\n* »",
      // A part of the stamp that was misread beyond the patterns stays.
      "| n\nF Original fro",
      "das phantafievolle Lehrgefpräd in „Bylfis Betörung“. Der\n14",
      "von Poefie.",
      "Strophe willen unwefentlich geändert werden mußte.\n8",
    ],
  );
  assert.deepEqual(
    removed.map((r) => [r.rule, r.pages, r.lines]),
    [
      ["google-library-stamp", [0, 1, 2, 3, 4, 5], 11],
      ["digitized-by-line", [0, 4], 2],
      ["google-logo-line", [6, 7, 8], 3],
    ],
  );
});

test("notices: the watermark of RCIN is removed, also misread", () => {
  // Lines of the scan of Bronikowski's Herodotus (volume `herodot`).
  const { pages, removed } = removeNotices(
    pagesOf([
      "HERODOTA\nhttp://rcin.org.pl",
      "a\nhttp://rcin.org.pl |\nhttp://rein.org.pl\nhttp://rcin.org-pl",
      "http://rcin.org.pl d-ro\nhttp://rcin.org.pl E\nz http://rcin.org.pl",
      "http://polona.pl\nHerodot",
    ]),
  );
  assert.deepEqual(
    pages.map((p) => p.text),
    [
      "HERODOTA",
      "a",
      "http://rcin.org.pl d-ro\nhttp://rcin.org.pl E\nz http://rcin.org.pl",
      "http://polona.pl\nHerodot",
    ],
  );
  assert.deepEqual(
    removed.map((r) => [r.rule, r.pages, r.lines]),
    [["rcin-watermark", [0, 1], 4]],
  );
});

test("notices: text of the book is left alone", () => {
  const texts = [
    "The manuscript was digitized by the monks of the abbey, so the story goes.",
    "Digitized by the Internet Archive", // no address line: not the notice
    "He searched, as one might say today, with Google and found nothing.",
    // The name of a library alone is not a stamp: it could be a title page.
    "STUDIES\n\nUNIVERSITY OF MICHIGAN\n\nANN ARBOR",
    // Words like the misread logo, but not as the last line of the page.
    "Gogle\nwas the name he gave",
    "the text differs in the original from\nwhich it was copied",
    // hyginifabulaeed01hygigoog, leaf 71: a name in a list
    "Aegle\nHesperie",
  ];
  const many = [
    ...texts,
    ...Array.from({ length: 40 }, () => "plain text of the book"),
  ];
  const { pages, removed } = removeNotices(pagesOf(many));
  assert.deepEqual(
    pages.map((p) => p.text),
    many,
  );
  assert.deepEqual(removed, []);
  // A page in the middle of a book that names Google three times is kept.
  const middle = Array.from({ length: 41 }, (_, i) =>
    i === 20 ? "Google Google Google and more" : "plain text",
  );
  assert.deepEqual(removeNotices(pagesOf(middle)).removed, []);
  assert.deepEqual(NOTICE_RULES, [
    "google-notice-page",
    "internet-archive-notice",
    "google-library-stamp",
    "digitized-by-line",
    "google-logo-line",
    "rcin-watermark",
  ]);
});

// --- assembling ------------------------------------------------------------

const PLAN: PlanVolume = {
  id: "demo",
  label: "Demo",
  provider: "archive.org",
  originId: "demo00demo",
  scanUrl: "https://archive.org/details/demo00demo",
  printing: "1900",
  languages: ["en", "grc"],
  text: "recognised",
  sources: ["hesiod", "homeric-hymns"],
  row: "1, 6",
};
const ORIGIN: VolumeOrigin = {
  provider: "archive.org",
  id: "demo00demo",
  scanUrl: PLAN.scanUrl,
  textFormat: "djvu-xml",
  fetched: ["https://archive.org/download/demo00demo/demo00demo_djvu.xml"],
  record: {},
};
const RAW: RawPage[] = [
  {
    index: 0,
    printed: null,
    text: "Digitized by the Internet Archive\nin 2019\nhttps://archive.org/details/demo00demo",
  },
  {
    index: 1,
    printed: "1",
    text: "And the father of the gods was there with them, and they were glad of it, for he had not been seen by the others.",
  },
  {
    index: 2,
    printed: "2",
    text: "Μουσάων Ἑλικωνιάδων ἀρχώμεθ᾽ ἀείδειν, αἵ θ᾽ Ἑλικῶνος ἔχουσιν ὄρος μέγα τε ζάθεόν τε",
  },
];

test("assembleVolume builds the text file and the manifest entry", () => {
  const built = assembleVolume(PLAN, RAW, ORIGIN, "2026-12-23", {
    "images.json": "{}\n",
  });
  const text = built.files["text.txt"] ?? "";
  const pages = parsePages(text);
  assert.deepEqual(
    pages.map((p) => [p.index, p.printed, p.lang, p.text.length > 0]),
    [
      [0, null, "und", false],
      [1, "1", "en", true],
      [2, "2", "grc", true],
    ],
  );
  const meta = built.meta;
  assert.deepEqual(meta.sources, ["hesiod", "homeric-hymns"]);
  assert.equal(meta.pageCount, 3);
  assert.equal(meta.pagesWithText, 2);
  assert.equal(meta.pagesWithPrintedNumber, 2);
  assert.equal(meta.pagesReordered, 0);
  assert.deepEqual(meta.printedNumberBreaks, []);
  assert.deepEqual(meta.pagesByLanguage, { en: 1, grc: 1, und: 1 });
  assert.deepEqual(
    meta.removed.map((r) => [r.rule, r.pages]),
    [["internet-archive-notice", [0]]],
  );
  assert.deepEqual(Object.keys(meta.files), ["images.json", "text.txt"]);
  assert.equal(meta.files["text.txt"]?.sha256, sha256(text));
  assert.equal(meta.files["text.txt"]?.bytes, Buffer.byteLength(text, "utf8"));
  assert.equal(meta.fetchedOn, "2026-12-23");
});

test("assembleVolume gives the same files for the same input", () => {
  const first = assembleVolume(PLAN, RAW, ORIGIN, "2026-12-23");
  const second = assembleVolume(PLAN, RAW, ORIGIN, "2026-12-23");
  assert.deepEqual(first, second);
  const changed = assembleVolume(
    PLAN,
    [...RAW.slice(0, 2), { index: 2, printed: "2", text: "x" }],
    ORIGIN,
    "2026-12-23",
  );
  assert.notEqual(
    changed.meta.files["text.txt"]?.sha256,
    first.meta.files["text.txt"]?.sha256,
  );
});

test("a fetch that brings another text than the recorded one is described, page by page", () => {
  const first = assembleVolume(PLAN, RAW, ORIGIN, "2026-12-23");
  const stored = first.files["text.txt"] ?? "";
  // No record yet, or the same text again: nothing to say.
  assert.equal(textChange(undefined, null, first), null);
  assert.equal(
    textChange(
      first.meta,
      stored,
      assembleVolume(PLAN, RAW, ORIGIN, "2027-01-05"),
    ),
    null,
  );
  // The scan library changed the text of one page and added a page.
  const raw = [...RAW];
  const second = raw[1];
  assert.ok(second !== undefined);
  raw[1] = { ...second, text: `${second.text}\nOne more line.` };
  raw.push({ index: 7, printed: null, text: "A new leaf." });
  const changed = assembleVolume(PLAN, raw, ORIGIN, "2027-01-05");
  const lines = textChange(first.meta, stored, changed);
  assert.ok(lines !== null);
  const report = lines.join("\n");
  assert.match(
    report,
    new RegExp(
      `text\\.txt: recorded sha256 ${first.meta.files["text.txt"]?.sha256} .*fetched 2026-12-23\\), fetched now ${changed.meta.files["text.txt"]?.sha256}`,
    ),
  );
  assert.match(
    report,
    new RegExp(
      `scan pages: ${RAW.length} recorded, ${RAW.length + 1} fetched now`,
    ),
  );
  assert.match(report, /new scan pages: 7$/m);
  assert.match(
    report,
    new RegExp(`scan pages whose text differs: ${second.index}$`, "m"),
  );
  // Only a language tag differs (the plan names other languages now).
  const retagged = assembleVolume(
    { ...PLAN, languages: ["en"] },
    RAW,
    ORIGIN,
    "2027-01-05",
  );
  const tags = textChange(first.meta, stored, retagged);
  assert.ok(tags !== null);
  assert.match(
    tags.join("\n"),
    /scan pages whose printed number or language tag differs: /,
  );
  assert.doesNotMatch(tags.join("\n"), /whose text differs/);
  // The file in the library is damaged or gone: the difference is still reported.
  assert.match(
    (textChange(first.meta, null, changed) ?? []).join("\n"),
    /the stored text cannot be read/,
  );
  assert.match(
    (
      textChange(
        first.meta,
        stored.replace("father of the gods", "mother of the gods"),
        changed,
      ) ?? []
    ).join("\n"),
    /the text file in the library is not the recorded one either/,
  );
});

test("the fetch tool keeps downloads out of the repository, also in a folder named with two dots", () => {
  const tool = fileURLToPath(
    new URL("../../tools/sources/fetch.ts", import.meta.url),
  );
  const repository = fileURLToPath(new URL("../../", import.meta.url));
  const run = (cache: string): { status: number | null; output: string } => {
    const result = spawnSync(
      process.execPath,
      [tool, `--cache=${cache}`, "--list"],
      { encoding: "utf8" },
    );
    return { status: result.status, output: result.stdout + result.stderr };
  };
  for (const inside of [
    repository,
    join(repository, "sources", "raw"),
    join(repository, "..raw"),
    `${repository}/tools/../..cache/raw`,
  ]) {
    const result = run(inside);
    assert.equal(result.status, 2, inside);
    assert.match(
      result.output,
      /--cache must name a folder outside the repository/,
    );
  }
  // A folder beside the repository is outside; --list fetches nothing.
  const outside = run(join(repository, "..", "numina-raw-downloads"));
  assert.equal(outside.status, 0, outside.output);
  assert.match(outside.output, /iliad-1 +archive\.org/);
});

// --- zip -------------------------------------------------------------------

test("zip: stored and deflated entries are read and checked", () => {
  const entries = readZip(fixture("sample.zip"));
  assert.deepEqual(
    entries.map((e) => e.name),
    ["pages/", "pages/page0.txt", "pages/page1.txt"],
  );
  assert.equal(entries[1]?.read().toString("utf8"), "zażółć gęślą jaźń\n");
  assert.equal(
    entries[2]?.read().toString("utf8"),
    "The quick brown fox. ".repeat(200),
  );
  assert.equal(entries[2]?.size, 4200);
});

test("zip: damage is detected", () => {
  assert.throws(
    () => readZip(Buffer.from("this is not a zip archive at all")),
    ZipError,
  );
  const damaged = Buffer.from(fixture("sample.zip"));
  // Flip a byte inside the stored entry's content.
  const at = damaged.indexOf(Buffer.from("zażółć", "utf8"));
  assert.ok(at > 0);
  damaged[at] = (damaged[at] ?? 0) ^ 0xff;
  const entry = readZip(damaged)[1];
  assert.throws(() => entry?.read(), /size or checksum is wrong/);
});

/** A zip archive with one deflated entry; `stated` is what its records say. */
function zipOf(
  content: Buffer,
  stated: { size?: number; count?: number } = {},
): Buffer {
  const name = Buffer.from("pages/page0.xml");
  const packed = deflateRawSync(content);
  const size = stated.size ?? content.length;
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(crc32(content), 14);
  local.writeUInt32LE(packed.length, 18);
  local.writeUInt32LE(size, 22);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(crc32(content), 16);
  central.writeUInt32LE(packed.length, 20);
  central.writeUInt32LE(size, 24);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(stated.count ?? 1, 8);
  end.writeUInt16LE(stated.count ?? 1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(local.length + name.length + packed.length, 16);
  return Buffer.concat([local, name, packed, central, name, end]);
}

test("zip: an entry is not unpacked beyond the size it states", () => {
  const page = Buffer.from("<alto>strona</alto>\n".repeat(50));
  assert.ok(readZip(zipOf(page))[0]?.read().equals(page));
  // 20 MB of zeros in 20 kB, in an entry that states 100 bytes.
  const bomb = zipOf(Buffer.alloc(20 * 1024 * 1024), { size: 100 });
  assert.ok(bomb.length < 40_000);
  const entry = readZip(bomb)[0];
  assert.throws(
    () => entry?.read(),
    (error: unknown) =>
      error instanceof ZipError &&
      /unpacks to more than the 100 bytes it states/.test(error.message),
  );
  // An entry that states more than any file of a scan holds is not unpacked at all.
  const huge = readZip(zipOf(page, { size: MAX_ENTRY_BYTES + 1 }))[0];
  assert.throws(
    () => huge?.read(),
    (error: unknown) =>
      error instanceof ZipError &&
      /more than the \d+ an entry may hold/.test(error.message),
  );
});

test("zip: records that run past the end of the file are damage, not a crash", () => {
  const page = Buffer.from("<alto/>");
  // The end record counts three entries; the directory holds one.
  assert.throws(() => readZip(zipOf(page, { count: 3 })), ZipError);
  // The directory names a place for the entry that is not in the file.
  const moved = zipOf(page);
  moved.writeUInt32LE(0x00ffffff, moved.length - 22 - 15 - 46 + 42);
  const entry = readZip(moved)[0];
  assert.throws(() => entry?.read(), ZipError);
  // Packed data that is not deflate.
  const garbled = zipOf(Buffer.from("x".repeat(400)));
  garbled.fill(0xff, 30 + 15, 30 + 15 + 4);
  const bad = readZip(garbled)[0];
  assert.throws(() => bad?.read(), ZipError);
});

// --- the fetch plan --------------------------------------------------------

test("the real fetch plan agrees with SOURCES.md and covers every scan", () => {
  const plan = loadPlan();
  const sources = loadSourcesFile();
  assert.deepEqual(checkPlan(plan, sources), []);
  const volumes = planVolumes(plan);
  assert.equal(volumes.length, 51);
  assert.equal(new Set(volumes.map((v) => v.id)).size, 51);
  assert.deepEqual(
    volumes.filter((v) => v.text === "none").map((v) => v.id),
    ["edda-lelewel-1807", "edda-lelewel-1828"],
  );
  assert.deepEqual(volumes.find((v) => v.id === "hesiod-hymns")?.sources, [
    "hesiod",
    "homeric-hymns",
  ]);
  assert.deepEqual(
    volumes
      .filter((v) => v.sources.includes("iliad"))
      .map((v) => [v.id, v.printing]),
    [
      ["iliad-1", "1928 reprint"],
      ["iliad-2", "1947 reprint of the 1925 text"],
    ],
  );
});

test("checkPlan reports every kind of disagreement with SOURCES.md", () => {
  const sources = loadSourcesFile();
  const change = (
    edit: (plan: ReturnType<typeof loadPlan>) => void,
  ): string[] => {
    const plan = structuredClone(loadPlan());
    edit(plan);
    return checkPlan(plan, sources);
  };
  assert.match(
    change((p) => p.rows.pop()).join("\n"),
    /the plan has 33 rows, "Where to read" has 34/,
  );
  assert.match(
    change((p) => {
      const volume = p.rows[0]?.volumes[0];
      if (volume)
        volume.scanUrl = "https://archive.org/details/hesiodhomerichym1914hesi";
    }).join("\n"),
    /volume "hesiod-hymns" points to .*hesiodhomerichym1914hesi, the table links .*hesiodhomerichym00hesi_0/,
  );
  assert.match(
    change((p) => {
      const row = p.rows[0];
      if (row) row.sources = ["hesiod"];
    }).join("\n"),
    /sources are hesiod, the table gives hesiod, homeric-hymns/,
  );
  assert.match(
    change((p) => {
      const row = p.rows[0];
      if (row) row.printing = "1936";
    }).join("\n"),
    /printing is "1936", the table says "1914"/,
  );
  assert.match(
    change((p) => {
      const volume = p.rows[1]?.volumes[0];
      if (volume) volume.printing = "1924";
    }).join("\n"),
    /volume "iliad-1" has printing "1924", which is not part of the row's/,
  );
  assert.match(
    change((p) => p.rows[1]?.volumes.pop()).join("\n"),
    /1 volumes, the table links 2 scans/,
  );
});

test("parsePlan rejects malformed plans", () => {
  const volume = {
    id: "a",
    label: "A",
    provider: "polona",
    originId: "x",
    scanUrl: "u",
    printing: "1800",
    languages: ["pl"],
    text: "recognised",
  };
  const plan = (v: Record<string, unknown>): unknown => ({
    format: 1,
    rows: [{ row: "1", sources: ["s"], printing: "1800", volumes: [v] }],
  });
  assert.doesNotThrow(() => parsePlan(plan(volume)));
  assert.throws(() => parsePlan({ format: 2, rows: [] }), /"format": 1/);
  assert.throws(
    () => parsePlan(plan({ ...volume, id: "Bad Id" })),
    /badly formed volume id/,
  );
  assert.throws(
    () => parsePlan(plan({ ...volume, languages: ["xx"] })),
    /"languages" must list/,
  );
  assert.throws(
    () => parsePlan(plan({ ...volume, text: "none" })),
    /needs a "reason"/,
  );
  assert.throws(
    () => parsePlan(plan({ ...volume, text: "pending" })),
    /"text" must be "recognised" or "none"/,
  );
  assert.throws(
    () => parsePlan(plan({ ...volume, reason: "later" })),
    /"reason" is only for volumes with "text": "none"/,
  );
  assert.throws(
    () =>
      parsePlan({
        format: 1,
        rows: [
          {
            row: "1",
            sources: ["s"],
            printing: "p",
            volumes: [volume, volume],
          },
        ],
      }),
    /duplicate volume id "a"/,
  );
});
