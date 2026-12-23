import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { altoToText, readingOrder } from "../../tools/lib/alto.ts";
import { parseDjvuXml } from "../../tools/lib/djvuxml.ts";
import {
  FetchError,
  archiveFiles,
  archivePageNumbers,
  archivePages,
  assembleVolume,
  polonaImages,
  polonaPageList,
  polonaPages,
} from "../../tools/lib/fetchers.ts";
import type { RawPage } from "../../tools/lib/fetchers.ts";
import { parsePages, sha256 } from "../../tools/lib/library.ts";
import type { VolumeOrigin } from "../../tools/lib/library.ts";
import { NOTICE_RULES, removeNotices } from "../../tools/lib/notices.ts";
import { checkPlan, loadPlan, parsePlan, planVolumes } from "../../tools/lib/plan.ts";
import type { PlanVolume } from "../../tools/lib/plan.ts";
import { loadSourcesFile } from "../../tools/lib/sources.ts";
import { decodeEntities } from "../../tools/lib/xml.ts";
import { ZipError, readZip } from "../../tools/lib/zip.ts";

function fixture(name: string): Buffer {
  return readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)));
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
  assert.deepEqual(readingOrder(placed).map((b) => b.top), [0, 20, 50]);
});

test("XML entities are decoded", () => {
  assert.equal(decodeEntities("a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos; &#243; &#xF3; &unknown;"), "a & b <c> \"d\" 'e' ó ó &unknown;");
});

test("Polona: page list, printed numbers and image ids", () => {
  const list = polonaPageList(JSON.parse(fixture("polona-contents.json").toString("utf8")));
  assert.deepEqual(list, [
    { fileName: "GC_14074_0020.tif", printed: null, imageId: "11111111-1111-4111-8111-111111111111", hasAlto: false },
    { fileName: "GC_14074_0021.tif", printed: "13", imageId: "22222222-2222-4222-8222-222222222222", hasAlto: true },
  ]);
  const images = JSON.parse(polonaImages(list)) as { imageUrl: string; pages: string[] };
  assert.equal(images.pages.length, 2);
  assert.match(images.imageUrl, /^https:\/\/polona\.pl\/iiif\/3\/\{id\}\/full\/\{width\},\/0\/default\.jpg$/);
  assert.throws(() => polonaPageList({}), FetchError);
  assert.throws(() => polonaPageList({ pages: [{ content: [] }, { content: [] }] }), /expected one group of pages, found 2/);
});

test("Polona: pages are built from ALTO and checked against the page list", () => {
  const list = polonaPageList(JSON.parse(fixture("polona-contents.json").toString("utf8")));
  const alto = fixture("alto-page.xml").toString("utf8");
  const pages = polonaPages(list, (index) => (index === 1 ? alto : null));
  assert.equal(pages.length, 2);
  assert.deepEqual(pages[0], { index: 0, printed: null, text: "" });
  assert.equal(pages[1]?.printed, "13");
  assert.equal(pages[1]?.reordered, true);
  assert.match(pages[1]?.text ?? "", /^O HOMERZE I ODYSSEI\.\n\n13\n\nże poemata/);
  // A page that should have text but has no ALTO file.
  assert.throws(() => polonaPages(list, () => null), /page 1 has recognised text, but the ALTO archive has no pages\/page1\.xml/);
  // An ALTO file that belongs to another image: the pages are out of step.
  assert.throws(
    () => polonaPages(list, () => alto),
    /pages\/page0\.xml was recognised from ".*0021\.tif", but page 0 of the scan is "GC_14074_0020\.tif"/,
  );
});

// --- DjVu XML (Internet Archive) -------------------------------------------

test("DjVu XML: pages by leaf number, lines and paragraphs", () => {
  const pages = parseDjvuXml(fixture("sample_djvu.xml").toString("utf8"));
  assert.deepEqual(
    pages.map((p) => [p.leaf, p.name]),
    [
      [0, "demo00demo_0000.djvu"],
      [1, "demo00demo_0001.djvu"],
      [3, "demo00demo_0003.djvu"],
    ],
  );
  assert.equal(pages[0]?.text, "");
  assert.equal(pages[2]?.text, "THE POETIC EDDA\n\nHearing I ask from the holy ra¬\nces, & Heimdall's sons");
});

test("DjVu XML: damaged files are reported", () => {
  assert.throws(() => parseDjvuXml('<DjVuXML><BODY><OBJECT data="x"><HIDDENTEXT/></OBJECT></BODY></DjVuXML>'), /no PAGE parameter/);
  assert.throws(() => parseDjvuXml('<OBJECT><PARAM name="PAGE" value="cover.djvu"/></OBJECT>'), /does not end with a leaf number/);
  assert.throws(() => parseDjvuXml('<OBJECT><PARAM name="PAGE" value="a_0001.djvu"/>'), /ends inside a page/);
});

test("Internet Archive: files to fetch, page numbers, pages", () => {
  const files = archiveFiles({
    metadata: { title: "The demo book", date: "1900", language: ["eng", "grc"], imagecount: "4" },
    files: [
      { name: "demo00demo_djvu.txt" },
      { name: "demo00demo_djvu.xml" },
      { name: "demo00demo_page_numbers.json" },
      { name: "demo00demo_scandata.xml" },
    ],
  });
  assert.equal(files.djvuXml, "demo00demo_djvu.xml");
  assert.equal(files.pageNumbers, "demo00demo_page_numbers.json");
  assert.deepEqual(files.record, { title: "The demo book", date: "1900", imagecount: "4" });
  assert.throws(() => archiveFiles({ files: [{ name: "a.pdf" }] }), /expected one \*_djvu\.xml file, found 0/);
  assert.equal(archiveFiles({ files: [{ name: "a_djvu.xml" }] }).pageNumbers, null);

  const numbers = archivePageNumbers(JSON.parse(fixture("sample_page_numbers.json").toString("utf8")));
  assert.deepEqual([...numbers], [
    [2, "ii"],
    [3, "1"],
  ]);
  assert.throws(() => archivePageNumbers({ pages: [{ pageNumber: "1" }] }), /no "leafNum"/);

  const pages = archivePages(fixture("sample_djvu.xml").toString("utf8"), numbers);
  assert.deepEqual(
    pages.map((p) => [p.index, p.printed]),
    [
      [0, null],
      [1, null],
      [3, "1"],
    ],
  );
  assert.throws(() => archivePages("<DjVuXML></DjVuXML>", numbers), /holds no pages/);
});

// --- digitiser notices -----------------------------------------------------

function pagesOf(texts: string[]): { index: number; printed: null; lang: string; text: string }[] {
  return texts.map((text, index) => ({ index, printed: null, lang: "und", text }));
}

test("notices: the Internet Archive leaf is removed and recorded", () => {
  const { pages, removed } = removeNotices(
    pagesOf([
      "Division\nSection",
      "Digitized by the Internet Archive\nin 2019 with funding from\nPrinceton Theological Seminary Library\n\nhttps://archive.org/details/poeticeddaOOedda",
      "THE POETIC EDDA",
    ]),
  );
  assert.deepEqual(pages.map((p) => p.text), ["Division\nSection", "", "THE POETIC EDDA"]);
  assert.deepEqual(removed, [
    { rule: "internet-archive-notice", pages: [1], lines: 4, characters: 144 },
  ]);
});

test("notices: Google's front pages and page stamps are removed", () => {
  const boilerplate =
    "Google\n\nThis is a digitai copy of a book that was prcscrvod for gcncrations on library shclvcs bcforc it was carcfully scannod by Google as pan of a project\nGoogle is proud to partner with libraries\nAbout Google Book Search";
  const { pages, removed } = removeNotices(
    pagesOf([
      "Google",
      boilerplate,
      "HYGINI FABULAE\n\nDigitized by Google",
      "Ex Chao et Caligine Nox Dies Erebus Aether.\nDigitized by VjOOQlC",
      "Digitized by Microsoft ®\nfinis",
    ]),
  );
  assert.deepEqual(pages.map((p) => p.text), [
    "",
    "",
    "HYGINI FABULAE",
    "Ex Chao et Caligine Nox Dies Erebus Aether.",
    "finis",
  ]);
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

test("notices: text of the book is left alone", () => {
  const texts = [
    "The manuscript was digitized by the monks of the abbey, so the story goes.",
    "Digitized by the Internet Archive", // no address line: not the notice
    "He searched, as one might say today, with Google and found nothing.",
  ];
  const many = [...texts, ...Array.from({ length: 40 }, () => "plain text of the book")];
  const { pages, removed } = removeNotices(pagesOf(many));
  assert.deepEqual(pages.map((p) => p.text), many);
  assert.deepEqual(removed, []);
  // A page in the middle of a book that names Google three times is kept.
  const middle = Array.from({ length: 41 }, (_, i) => (i === 20 ? "Google Google Google and more" : "plain text"));
  assert.deepEqual(removeNotices(pagesOf(middle)).removed, []);
  assert.deepEqual(NOTICE_RULES, [
    "google-notice-page",
    "internet-archive-notice",
    "digitized-by-line",
    "google-logo-line",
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
  { index: 0, printed: null, text: "Digitized by the Internet Archive\nin 2019\nhttps://archive.org/details/demo00demo" },
  { index: 1, printed: "1", text: "And the father of the gods was there with them, and they were glad of it, for he had not been seen by the others." },
  { index: 2, printed: "2", text: "Μουσάων Ἑλικωνιάδων ἀρχώμεθ᾽ ἀείδειν, αἵ θ᾽ Ἑλικῶνος ἔχουσιν ὄρος μέγα τε ζάθεόν τε" },
];

test("assembleVolume builds the text file and the manifest entry", () => {
  const built = assembleVolume(PLAN, RAW, ORIGIN, "2026-12-23", { "images.json": "{}\n" });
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
  assert.deepEqual(meta.removed.map((r) => [r.rule, r.pages]), [["internet-archive-notice", [0]]]);
  assert.deepEqual(Object.keys(meta.files), ["images.json", "text.txt"]);
  assert.equal(meta.files["text.txt"]?.sha256, sha256(text));
  assert.equal(meta.files["text.txt"]?.bytes, Buffer.byteLength(text, "utf8"));
  assert.equal(meta.fetchedOn, "2026-12-23");
});

test("assembleVolume gives the same files for the same input", () => {
  const first = assembleVolume(PLAN, RAW, ORIGIN, "2026-12-23");
  const second = assembleVolume(PLAN, RAW, ORIGIN, "2026-12-23");
  assert.deepEqual(first, second);
  const changed = assembleVolume(PLAN, [...RAW.slice(0, 2), { index: 2, printed: "2", text: "x" }], ORIGIN, "2026-12-23");
  assert.notEqual(changed.meta.files["text.txt"]?.sha256, first.meta.files["text.txt"]?.sha256);
});

// --- zip -------------------------------------------------------------------

test("zip: stored and deflated entries are read and checked", () => {
  const entries = readZip(fixture("sample.zip"));
  assert.deepEqual(entries.map((e) => e.name), ["pages/", "pages/page0.txt", "pages/page1.txt"]);
  assert.equal(entries[1]?.read().toString("utf8"), "zażółć gęślą jaźń\n");
  assert.equal(entries[2]?.read().toString("utf8"), "The quick brown fox. ".repeat(200));
  assert.equal(entries[2]?.size, 4200);
});

test("zip: damage is detected", () => {
  assert.throws(() => readZip(Buffer.from("this is not a zip archive at all")), ZipError);
  const damaged = Buffer.from(fixture("sample.zip"));
  // Flip a byte inside the stored entry's content.
  const at = damaged.indexOf(Buffer.from("zażółć", "utf8"));
  assert.ok(at > 0);
  damaged[at] = (damaged[at] ?? 0) ^ 0xff;
  const entry = readZip(damaged)[1];
  assert.throws(() => entry?.read(), /size or checksum is wrong/);
});

// --- the fetch plan --------------------------------------------------------

test("the real fetch plan agrees with SOURCES.md and covers every scan", () => {
  const plan = loadPlan();
  const sources = loadSourcesFile();
  assert.deepEqual(checkPlan(plan, sources), []);
  const volumes = planVolumes(plan);
  assert.equal(volumes.length, 36);
  assert.equal(new Set(volumes.map((v) => v.id)).size, 36);
  assert.deepEqual(
    volumes.filter((v) => v.text === "none").map((v) => v.id),
    ["edda-lelewel-1807", "edda-lelewel-1828"],
  );
  assert.deepEqual(volumes.find((v) => v.id === "hesiod-hymns")?.sources, ["hesiod", "homeric-hymns"]);
  assert.deepEqual(
    volumes.filter((v) => v.sources.includes("iliad")).map((v) => [v.id, v.printing]),
    [
      ["iliad-1", "1928 reprint"],
      ["iliad-2", "1947 reprint of the 1925 text"],
    ],
  );
});

test("checkPlan reports every kind of disagreement with SOURCES.md", () => {
  const sources = loadSourcesFile();
  const change = (edit: (plan: ReturnType<typeof loadPlan>) => void): string[] => {
    const plan = structuredClone(loadPlan());
    edit(plan);
    return checkPlan(plan, sources);
  };
  assert.match(change((p) => p.rows.pop()).join("\n"), /the plan has 21 rows, "Where to read" has 22/);
  assert.match(
    change((p) => {
      const volume = p.rows[0]?.volumes[0];
      if (volume) volume.scanUrl = "https://archive.org/details/hesiodhomerichym1914hesi";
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
  assert.match(change((p) => p.rows[1]?.volumes.pop()).join("\n"), /1 volumes, the table links 2 scans/);
});

test("parsePlan rejects malformed plans", () => {
  const volume = { id: "a", label: "A", provider: "polona", originId: "x", scanUrl: "u", printing: "1800", languages: ["pl"], text: "recognised" };
  const plan = (v: Record<string, unknown>): unknown => ({ format: 1, rows: [{ row: "1", sources: ["s"], printing: "1800", volumes: [v] }] });
  assert.doesNotThrow(() => parsePlan(plan(volume)));
  assert.throws(() => parsePlan({ format: 2, rows: [] }), /"format": 1/);
  assert.throws(() => parsePlan(plan({ ...volume, id: "Bad Id" })), /badly formed volume id/);
  assert.throws(() => parsePlan(plan({ ...volume, languages: ["xx"] })), /"languages" must list/);
  assert.throws(() => parsePlan(plan({ ...volume, text: "none" })), /needs a "reason"/);
  assert.throws(() => parsePlan(plan({ ...volume, text: "pending" })), /"text" must be "recognised" or "none"/);
  assert.throws(() => parsePlan(plan({ ...volume, reason: "later" })), /"reason" is only for volumes with "text": "none"/);
  assert.throws(
    () => parsePlan({ format: 1, rows: [{ row: "1", sources: ["s"], printing: "p", volumes: [volume, volume] }] }),
    /duplicate volume id "a"/,
  );
});
