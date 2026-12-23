// Turns what the scan libraries deliver into the pages of a library volume.
//
// The functions here do no network or disk access: tools/sources/fetch.ts
// downloads the files and hands them over. That keeps every step testable
// with small fixtures.

import { altoToText } from "./alto.ts";
import type { DjvuPage } from "./djvuxml.ts";
import { detectLanguage } from "./lang.ts";
import {
  TEXT_NAME,
  parsePages,
  printedNumberBreaks,
  serialisePages,
  sha256,
  stableJson,
} from "./library.ts";
import type { Page, VolumeMeta, VolumeOrigin } from "./library.ts";
import { removeNotices } from "./notices.ts";
import type { PlanVolume } from "./plan.ts";
import { cleanPageText } from "./text.ts";
import { walkXml } from "./xml.ts";

export class FetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FetchError";
  }
}

/** A page as the origin gives it: cleaned text, no language tag yet. */
export interface RawPage {
  index: number;
  printed: string | null;
  text: string;
  /** True if the text blocks of the page were put into reading order. */
  reordered?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function printedNumber(value: unknown): string | null {
  const cleaned = text(value).replace(/\s+/g, " ").trim();
  return cleaned === "" ? null : cleaned;
}

// ---------------------------------------------------------------------------
// Polona

export const POLONA = {
  contents: (id: string): string =>
    `https://polona.pl/api/library-object-query/digital-objects/${id}/contents`,
  record: (id: string): string =>
    `https://polona.pl/api/library-object-query/digital-objects/${id}/front-office-details`,
  alto: (id: string): string =>
    `https://polona.pl/api/search-service/download/library-objects/${id}/ocr_alto`,
  /** `{id}` is the page's image id from images.json, `{width}` in pixels. */
  imageTemplate: "https://polona.pl/iiif/3/{id}/full/{width},/0/default.jpg",
};

export interface PolonaPageInfo {
  /** Name of the master image file, e.g. "GC_14074_0021.tif". */
  fileName: string;
  /** The page label of the scan (the printed page number), or null. */
  printed: string | null;
  /** Id of the page image in Polona's IIIF image service, or null. */
  imageId: string | null;
  hasAlto: boolean;
}

/** Reads the page list from Polona's `…/contents` answer. */
export function polonaPageList(contents: unknown): PolonaPageInfo[] {
  if (!isRecord(contents) || !Array.isArray(contents["pages"])) {
    throw new FetchError('Polona contents: no "pages" list');
  }
  const groups: unknown[] = contents["pages"];
  const group = groups[0];
  if (
    groups.length !== 1 ||
    !isRecord(group) ||
    !Array.isArray(group["content"])
  ) {
    throw new FetchError(
      `Polona contents: expected one group of pages, found ${groups.length}`,
    );
  }
  const items: unknown[] = group["content"];
  return items.map((item, i) => {
    if (!isRecord(item)) {
      throw new FetchError(`Polona contents: page ${i} is not an object`);
    }
    const label = isRecord(item["label"]) ? item["label"] : {};
    const streams: unknown[] = Array.isArray(item["alternativeStreams"])
      ? item["alternativeStreams"]
      : [];
    const manifest = text(item["iiifImageAPIManifest"]);
    const imageId =
      /^https:\/\/polona\.pl\/iiif\/3\/([0-9a-f-]{36})\/info\.json$/.exec(
        manifest,
      )?.[1] ?? null;
    return {
      fileName: text(item["fileName"]),
      printed:
        printedNumber(label["description"]) ??
        printedNumber(label["pageNumber"]),
      imageId,
      hasAlto: streams.some(
        (s) => isRecord(s) && s["streamRole"] === "OCR_ALTO",
      ),
    };
  });
}

/**
 * Builds the pages of a Polona volume. `altoPage(n)` returns the ALTO file
 * of page n (`pages/page<n>.xml` of the ALTO zip), or null if the zip has
 * none. Page n of the ALTO zip is entry n of the page list; this is checked
 * through the image file name that each ALTO file records.
 */
export function polonaPages(
  list: readonly PolonaPageInfo[],
  altoPage: (index: number) => string | null,
): RawPage[] {
  return list.map((info, index) => {
    const xml = altoPage(index);
    if (xml === null) {
      if (info.hasAlto) {
        throw new FetchError(
          `Polona: page ${index} has recognised text, but the ALTO archive has no pages/page${index}.xml`,
        );
      }
      return { index, printed: info.printed, text: "" };
    }
    const alto = altoToText(xml);
    if (
      alto.sourceImage !== null &&
      info.fileName !== "" &&
      !alto.sourceImage.endsWith(info.fileName)
    ) {
      throw new FetchError(
        `Polona: pages/page${index}.xml was recognised from "${alto.sourceImage}", but page ${index} of the scan is "${info.fileName}"`,
      );
    }
    return {
      index,
      printed: info.printed,
      text: cleanPageText(alto.text),
      reordered: alto.reordered,
    };
  });
}

/** Content of `images.json` for a Polona volume. */
export function polonaImages(list: readonly PolonaPageInfo[]): string {
  return stableJson({
    provider: "polona",
    imageUrl: POLONA.imageTemplate,
    pages: list.map((p) => p.imageId),
  });
}

/** Fields of Polona's record that are kept in the manifest. */
export function polonaRecord(details: unknown): Record<string, string> {
  const record: Record<string, string> = {};
  if (!isRecord(details)) return record;
  const metadata = isRecord(details["metadata"]) ? details["metadata"] : {};
  for (const key of ["title", "creator", "contributor", "imprint", "rights"]) {
    const value = text(metadata[key]);
    if (value !== "") record[key] = value;
  }
  const instance = isRecord(details["instance"]) ? details["instance"] : {};
  if (text(instance["name"]) !== "") record["holder"] = text(instance["name"]);
  return record;
}

// ---------------------------------------------------------------------------
// Internet Archive
//
// How the files of an item relate was settled on the real files of the 26
// listed items (sources/FETCH-METHOD.md):
//
// - `scandata.xml` lists every leaf (camera shot) of the scan with its leaf
//   number, its kind, the printed page number the scanning operator's
//   assertions give it, and whether it is part of the book as the Archive
//   shows it (`addToAccessFormats`). Colour cards and deleted shots are not.
// - `_djvu.xml` holds one page for each leaf that is part of the book, in
//   order, and names each page by its leaf number.
// - A page image is addressed by leaf number (`…/page/leaf<N>.jpg`). The
//   Archive's reader counts differently: `…/page/n<K>` is the K-th leaf that
//   is part of the book, from 0, which is the position of the page in our
//   text file.

export const ARCHIVE = {
  metadata: (id: string): string => `https://archive.org/metadata/${id}`,
  /** `name` may be a path into an archive: "scandata.zip/scandata.xml". */
  file: (id: string, name: string): string =>
    `https://archive.org/download/${id}/${name.split("/").map(encodeURIComponent).join("/")}`,
  /**
   * The image of one leaf. The server scales by powers of two: it answers
   * with the smallest such size that is at least `width` pixels wide.
   */
  image: (id: string, leaf: number, width: number): string =>
    `https://archive.org/download/${id}/page/leaf${leaf}_w${width}.jpg`,
  /** The Archive's reader, opened at the page at `position` in the text file. */
  reader: (id: string, position: number): string =>
    `https://archive.org/details/${id}/page/n${position}/mode/1up`,
};

export interface ArchiveFiles {
  djvuXml: string;
  /**
   * The scan's own record of its leaves: `<item>_scandata.xml`, or
   * `scandata.zip/scandata.xml` for items scanned before about 2010.
   */
  scandata: string;
  /** Printed page numbers per leaf, worked out from the recognised text. */
  pageNumbers: string | null;
  record: Record<string, string>;
}

/** Picks the files to fetch from the answer of archive.org/metadata/<id>. */
export function archiveFiles(metadata: unknown): ArchiveFiles {
  if (!isRecord(metadata) || !Array.isArray(metadata["files"])) {
    throw new FetchError('archive.org metadata: no "files" list');
  }
  const files: unknown[] = metadata["files"];
  const names = files.map((f) => (isRecord(f) ? text(f["name"]) : ""));
  const djvuXml = names.filter((n) => n.endsWith("_djvu.xml"));
  const pageNumbers = names.filter((n) => n.endsWith("_page_numbers.json"));
  const first = djvuXml[0];
  if (first === undefined || djvuXml.length !== 1) {
    throw new FetchError(
      `archive.org metadata: expected one *_djvu.xml file, found ${djvuXml.length}`,
    );
  }
  let scandata = names.find((n) => n.endsWith("_scandata.xml"));
  if (scandata === undefined && names.includes("scandata.zip")) {
    scandata = "scandata.zip/scandata.xml";
  }
  if (scandata === undefined) {
    throw new FetchError(
      "archive.org metadata: the item has no scandata file, so its pages cannot be matched to leaves",
    );
  }
  const record: Record<string, string> = {};
  const item = isRecord(metadata["metadata"]) ? metadata["metadata"] : {};
  for (const key of [
    "title",
    "creator",
    "publisher",
    "date",
    "volume",
    "imagecount",
    "ocr",
  ]) {
    const value: unknown = item[key];
    const joined = Array.isArray(value) ? value.join("; ") : text(value);
    if (joined !== "") record[key] = joined;
  }
  return {
    djvuXml: first,
    scandata,
    pageNumbers: pageNumbers[0] ?? null,
    record,
  };
}

export interface ScandataLeaf {
  /** The leaf number: the address of the page image. */
  leaf: number;
  /** "Normal", "Title", "Cover", "Color Card", "Delete", …; "" if not given. */
  pageType: string;
  /** False for leaves that are no part of the book as the Archive shows it. */
  access: boolean;
  /** The printed page number the scan records for the leaf, or null. */
  pageNumber: string | null;
}

export interface Scandata {
  /** `leafCount` of the file, or null if it gives none. */
  leafCount: number | null;
  leaves: ScandataLeaf[];
}

/** Reads `scandata.xml`: the leaves of a scan, in order. */
export function parseScandata(xml: string): Scandata {
  const leaves: ScandataLeaf[] = [];
  let leafCount: number | null = null;
  let current: ScandataLeaf | null = null;
  const path: string[] = [];
  walkXml(xml, {
    tag(tag) {
      if (tag.kind === "open") {
        path.push(tag.name);
        if (tag.name === "page" && tag.attributes["leafNum"] !== undefined) {
          const leaf = tag.attributes["leafNum"];
          if (!/^[0-9]+$/.test(leaf)) {
            throw new FetchError(
              `archive.org scandata: bad leaf number "${leaf}"`,
            );
          }
          current = {
            leaf: Number(leaf),
            pageType: "",
            access: true,
            pageNumber: null,
          };
        }
      } else if (tag.kind === "close") {
        path.pop();
        if (tag.name === "page" && current !== null) {
          const last = leaves.at(-1);
          if (last !== undefined && current.leaf <= last.leaf) {
            throw new FetchError(
              `archive.org scandata: leaf ${current.leaf} follows leaf ${last.leaf}`,
            );
          }
          leaves.push(current);
          current = null;
        }
      }
    },
    text(content) {
      const name = path.at(-1);
      const parent = path.at(-2);
      const value = content.trim();
      if (current !== null && parent === "page") {
        if (name === "pageType") current.pageType = value;
        else if (name === "addToAccessFormats")
          current.access = value !== "false";
        else if (name === "pageNumber")
          current.pageNumber = printedNumber(value);
      } else if (
        name === "leafCount" &&
        parent === "bookData" &&
        /^[0-9]+$/.test(value)
      ) {
        leafCount = Number(value);
      }
    },
  });
  if (leaves.length === 0) {
    throw new FetchError("archive.org scandata: the file lists no leaves");
  }
  return { leafCount, leaves };
}

export interface ArchivePageNumbers {
  /** Leaf → printed number. */
  numbers: Map<number, string>;
  /** How sure the Archive is of the whole list, 0 to 100; null if not said. */
  confidence: number | null;
}

/**
 * Reads `<item>_page_numbers.json`: the printed page number of each leaf, as
 * the Internet Archive worked it out from the recognised text.
 */
export function archivePageNumbers(json: unknown): ArchivePageNumbers {
  if (!isRecord(json) || !Array.isArray(json["pages"])) {
    throw new FetchError('archive.org page numbers: no "pages" list');
  }
  const numbers = new Map<number, string>();
  const pages: unknown[] = json["pages"];
  for (const page of pages) {
    if (!isRecord(page) || typeof page["leafNum"] !== "number") {
      throw new FetchError('archive.org page numbers: a page has no "leafNum"');
    }
    const value: unknown = page["pageNumber"];
    const printed = printedNumber(
      typeof value === "number" ? String(value) : value,
    );
    if (printed !== null) numbers.set(page["leafNum"], printed);
  }
  const confidence = json["confidence"];
  return {
    numbers,
    confidence: typeof confidence === "number" ? confidence : null,
  };
}

export interface ArchivePrinted {
  /** Leaf → printed number. */
  numbers: Map<number, string>;
  /** How many of the numbers come from each of the two files. */
  fromScandata: number;
  fromPageNumbers: number;
  /** How many numbers of `scandata.xml` were written as roman numerals. */
  asRoman: number;
}

const ROMAN_VALUES: readonly (readonly [number, string])[] = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

/** A whole number from 1 to 3999 as a roman numeral in capitals. */
export function toRoman(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 3999) {
    throw new Error(`no roman numeral for ${value}`);
  }
  let rest = value;
  let out = "";
  for (const [amount, letters] of ROMAN_VALUES) {
    while (rest >= amount) {
      out += letters;
      rest -= amount;
    }
  }
  return out;
}

/** The value of a roman numeral, or null if the text is not a regular one. */
export function fromRoman(text: string): number | null {
  if (!/^[IVXLCDM]{1,15}$/i.test(text)) return null;
  const upper = text.toUpperCase();
  const single: Record<string, number> = {
    I: 1,
    V: 5,
    X: 10,
    L: 50,
    C: 100,
    D: 500,
    M: 1000,
  };
  let value = 0;
  for (let i = 0; i < upper.length; i++) {
    const here = single[upper.charAt(i)] ?? 0;
    const next = single[upper.charAt(i + 1)] ?? 0;
    value += here < next ? -here : here;
  }
  return value >= 1 && value <= 3999 && toRoman(value) === upper ? value : null;
}

/** Fewest pages read as roman numerals for a run to be written in them. */
export const MIN_ROMAN_READINGS = 3;

/**
 * The printed page number of each leaf, from the two files that record one:
 *
 * 1. `scandata.xml`: the numbers that follow from what the scanning operator
 *    asserted ("leaf 41 is page 1"). The Archive's reader shows these.
 * 2. `_page_numbers.json`, for leaves the first file gives no number: worked
 *    out by the Archive from the recognised text.
 *
 * Where both give a number they nearly always agree (FETCH-METHOD.md has the
 * counts); some items have numbers in only one of the two. Neither is our
 * reading of the page: both continue a run of numbers over pages on which no
 * number is printed.
 *
 * One correction is made. An operator may have typed the pages of an
 * introduction as 1, 2, 3 … although they are printed i, ii, iii … (seen on
 * `apollodoruslibra01apol`); the main text then starts again at 1 and every
 * number of the introduction would stand in the volume twice. So a run of
 * numbers of `scandata.xml` that rise by one from leaf to leaf is written in
 * roman numerals if `_page_numbers.json` read a roman numeral of the same
 * value on at least `MIN_ROMAN_READINGS` of its leaves and the same arabic
 * number on none. The numerals are in capitals, as that file writes them;
 * the page may print them in small letters.
 */
export function archivePrintedNumbers(
  scandata: Scandata,
  pageNumbers: ArchivePageNumbers | null,
): ArchivePrinted {
  const numbers = new Map<number, string>();
  let fromScandata = 0;
  let fromPageNumbers = 0;
  for (const leaf of scandata.leaves) {
    if (leaf.pageNumber !== null) {
      numbers.set(leaf.leaf, leaf.pageNumber);
      fromScandata++;
    } else {
      const other = pageNumbers?.numbers.get(leaf.leaf);
      if (other !== undefined) {
        numbers.set(leaf.leaf, other);
        fromPageNumbers++;
      }
    }
  }
  let asRoman = 0;
  if (pageNumbers !== null) {
    for (const run of arabicRuns(scandata)) {
      let roman = 0;
      let arabic = 0;
      for (const { leaf, value } of run) {
        const other = pageNumbers.numbers.get(leaf);
        if (other === undefined) continue;
        if (other === String(value)) arabic++;
        else if (fromRoman(other) === value) roman++;
      }
      if (roman < MIN_ROMAN_READINGS || arabic > 0) continue;
      for (const { leaf, value } of run) {
        numbers.set(leaf, toRoman(value));
        asRoman++;
      }
    }
  }
  return { numbers, fromScandata, fromPageNumbers, asRoman };
}

/** Runs of leaves whose numbers in `scandata.xml` rise by one from leaf to leaf. */
function arabicRuns(scandata: Scandata): { leaf: number; value: number }[][] {
  const runs: { leaf: number; value: number }[][] = [];
  let run: { leaf: number; value: number }[] = [];
  for (const leaf of scandata.leaves) {
    const value =
      leaf.pageNumber !== null && /^[1-9]\d{0,3}$/.test(leaf.pageNumber)
        ? Number(leaf.pageNumber)
        : null;
    const last = run.at(-1);
    if (value !== null && last !== undefined && value === last.value + 1) {
      run.push({ leaf: leaf.leaf, value });
      continue;
    }
    if (run.length > 0) runs.push(run);
    run = value === null ? [] : [{ leaf: leaf.leaf, value }];
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

/**
 * Builds the pages of an Internet Archive volume from the pages of the DjVu
 * XML. The scan page index is the leaf number. It is checked twice: the DjVu
 * XML must hold exactly one page for each leaf that is part of the book, in
 * order, and the number in each page's name must be that leaf's number. If
 * either fails, no page could be trusted to be the leaf it is stored as, and
 * the volume is not built.
 */
export function archivePages(
  djvuPages: readonly DjvuPage[],
  scandata: Scandata,
  printed: ReadonlyMap<number, string>,
): RawPage[] {
  if (djvuPages.length === 0) {
    throw new FetchError("archive.org: the DjVu XML holds no pages");
  }
  const leaves = scandata.leaves.filter((l) => l.access);
  if (djvuPages.length !== leaves.length) {
    throw new FetchError(
      `archive.org: the DjVu XML has ${djvuPages.length} pages, but the scan has ${leaves.length} leaves that are part of the book (${scandata.leaves.length} leaves in all)`,
    );
  }
  return djvuPages.map((page, i) => {
    const leaf = leaves[i]?.leaf ?? -1;
    if (page.leaf !== leaf) {
      throw new FetchError(
        `archive.org: page ${i} of the DjVu XML is "${page.name}", but leaf ${leaf} of the scan stands at that place`,
      );
    }
    return {
      index: leaf,
      printed: printed.get(leaf) ?? null,
      text: cleanPageText(page.text),
    };
  });
}

// ---------------------------------------------------------------------------
// Assembling a volume

export interface AssembledVolume {
  meta: VolumeMeta;
  /** File name → content, as written under sources/library/<volume>/. */
  files: Record<string, string>;
}

/** Gives a page its language tag from its text and the volume's languages. */
export type LanguageRule = (
  text: string,
  candidates: readonly string[],
) => string;

/**
 * Removes digitiser notices, tags each page with its language, and builds
 * the text file and the manifest entry. The result depends only on the
 * arguments, so fetching the same scan twice gives the same files.
 *
 * `languageRule` is the rule for the page tags: `detectLanguage` (the page as
 * a whole; the default, used for Polona) or `detectLanguageByLines` (used
 * for the Internet Archive). See tools/lib/lang.ts.
 */
export function assembleVolume(
  plan: PlanVolume,
  rawPages: readonly RawPage[],
  origin: VolumeOrigin,
  fetchedOn: string,
  extraFiles: Record<string, string> = {},
  languageRule: LanguageRule = detectLanguage,
): AssembledVolume {
  const withoutLanguage: Page[] = rawPages.map((p) => ({
    index: p.index,
    printed: p.printed,
    lang: "und",
    text: p.text,
  }));
  const { pages: cleaned, removed } = removeNotices(withoutLanguage);
  const pages = cleaned.map((p) => ({
    ...p,
    lang: languageRule(p.text, plan.languages),
  }));
  const files: Record<string, string> = {
    [TEXT_NAME]: serialisePages(pages),
    ...extraFiles,
  };
  const pagesByLanguage: Record<string, number> = {};
  for (const page of pages) {
    pagesByLanguage[page.lang] = (pagesByLanguage[page.lang] ?? 0) + 1;
  }
  const fileRecords: VolumeMeta["files"] = {};
  for (const name of Object.keys(files).sort()) {
    const content = Buffer.from(files[name] ?? "", "utf8");
    fileRecords[name] = { sha256: sha256(content), bytes: content.length };
  }
  const meta: VolumeMeta = {
    id: plan.id,
    sources: [...plan.sources],
    label: plan.label,
    printing: plan.printing,
    languages: [...plan.languages],
    origin,
    fetchedOn,
    pageCount: pages.length,
    pagesWithText: pages.filter((p) => p.text !== "").length,
    pagesWithPrintedNumber: pages.filter((p) => p.printed !== null).length,
    printedNumberBreaks: printedNumberBreaks(pages),
    pagesByLanguage: Object.fromEntries(
      Object.entries(pagesByLanguage).sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
    pagesReordered: rawPages.filter((p) => p.reordered === true).length,
    removed,
    files: fileRecords,
  };
  return { meta, files };
}

/**
 * What a new fetch would change in a volume that is already recorded: null
 * if the fetched text is the text the manifest records, else the difference
 * in lines for the user. Pages, citations and the name map and the passage
 * index are checked against the stored text, so the fetch tool does not put
 * another text in its place unless it is told to (`--force`).
 *
 * `storedText`: the text file as it is in the library now, or null if it is
 * not there or cannot be read.
 */
export function textChange(
  previous: VolumeMeta | undefined,
  storedText: string | null,
  next: AssembledVolume,
): string[] | null {
  if (previous === undefined) return null;
  const before = previous.files[TEXT_NAME];
  const after = next.meta.files[TEXT_NAME];
  if (before === undefined || after === undefined) return null;
  if (before.sha256 === after.sha256) return null;
  const lines = [
    `${TEXT_NAME}: recorded sha256 ${before.sha256} (${before.bytes} bytes, fetched ${previous.fetchedOn}), fetched now ${after.sha256} (${after.bytes} bytes)`,
  ];
  if (previous.pageCount !== next.meta.pageCount) {
    lines.push(
      `scan pages: ${previous.pageCount} recorded, ${next.meta.pageCount} fetched now`,
    );
  }
  let oldPages: Page[] | null;
  try {
    oldPages = storedText === null ? null : parsePages(storedText);
  } catch {
    oldPages = null;
  }
  if (oldPages === null) {
    lines.push("the stored text cannot be read, so the pages are not compared");
    return lines;
  }
  const newPages = parsePages(next.files[TEXT_NAME] ?? "");
  const old = new Map(oldPages.map((p) => [p.index, p]));
  const fresh = new Map(newPages.map((p) => [p.index, p]));
  const list = (pages: number[]): string =>
    `${pages.slice(0, 20).join(", ")}${pages.length > 20 ? `, … (${pages.length} in all)` : ""}`;
  const gone = oldPages.filter((p) => !fresh.has(p.index)).map((p) => p.index);
  const added = newPages.filter((p) => !old.has(p.index)).map((p) => p.index);
  const text: number[] = [];
  const marker: number[] = [];
  for (const page of newPages) {
    const was = old.get(page.index);
    if (was === undefined) continue;
    if (was.text !== page.text) text.push(page.index);
    else if (was.printed !== page.printed || was.lang !== page.lang)
      marker.push(page.index);
  }
  if (gone.length > 0) lines.push(`scan pages no longer there: ${list(gone)}`);
  if (added.length > 0) lines.push(`new scan pages: ${list(added)}`);
  if (text.length > 0)
    lines.push(`scan pages whose text differs: ${list(text)}`);
  if (marker.length > 0) {
    lines.push(
      `scan pages whose printed number or language tag differs: ${list(marker)}`,
    );
  }
  if (storedText !== null && sha256(storedText) !== before.sha256) {
    lines.push(
      "the text file in the library is not the recorded one either (see tools/sources/verify.ts)",
    );
  }
  return lines;
}
