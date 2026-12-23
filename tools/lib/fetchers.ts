// Turns what the scan libraries deliver into the pages of a library volume.
//
// The functions here do no network or disk access: tools/sources/fetch.ts
// downloads the files and hands them over. That keeps every step testable
// with small fixtures.

import { altoToText } from "./alto.ts";
import { parseDjvuXml } from "./djvuxml.ts";
import { detectLanguage } from "./lang.ts";
import {
  TEXT_NAME,
  printedNumberBreaks,
  serialisePages,
  sha256,
  stableJson,
} from "./library.ts";
import type { Page, VolumeMeta, VolumeOrigin } from "./library.ts";
import { removeNotices } from "./notices.ts";
import type { PlanVolume } from "./plan.ts";
import { cleanPageText } from "./text.ts";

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
  if (groups.length !== 1 || !isRecord(group) || !Array.isArray(group["content"])) {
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
        printedNumber(label["description"]) ?? printedNumber(label["pageNumber"]),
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

export const ARCHIVE = {
  metadata: (id: string): string => `https://archive.org/metadata/${id}`,
  file: (id: string, name: string): string =>
    `https://archive.org/download/${id}/${encodeURIComponent(name)}`,
  /** The image of one leaf, scaled to a width in pixels. */
  image: (id: string, leaf: number, width: number): string =>
    `https://archive.org/download/${id}/page/leaf${leaf}_w${width}.jpg`,
};

export interface ArchiveFiles {
  djvuXml: string;
  /** Printed page numbers per leaf; not every item has the file. */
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
  const record: Record<string, string> = {};
  const item = isRecord(metadata["metadata"]) ? metadata["metadata"] : {};
  for (const key of ["title", "creator", "publisher", "date", "volume", "imagecount", "ocr"]) {
    const value: unknown = item[key];
    const joined = Array.isArray(value) ? value.join("; ") : text(value);
    if (joined !== "") record[key] = joined;
  }
  return { djvuXml: first, pageNumbers: pageNumbers[0] ?? null, record };
}

/**
 * Reads `<item>_page_numbers.json`: the printed page number of each leaf, as
 * the Internet Archive worked it out. Returns leaf → printed number.
 */
export function archivePageNumbers(json: unknown): Map<number, string> {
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
    const printed = printedNumber(typeof value === "number" ? String(value) : value);
    if (printed !== null) numbers.set(page["leafNum"], printed);
  }
  return numbers;
}

/** Builds the pages of an Internet Archive volume from its DjVu XML. */
export function archivePages(
  djvuXml: string,
  pageNumbers: ReadonlyMap<number, string>,
): RawPage[] {
  const pages = parseDjvuXml(djvuXml);
  if (pages.length === 0) {
    throw new FetchError("archive.org: the DjVu XML holds no pages");
  }
  let previous = -1;
  return pages.map((page) => {
    if (page.leaf <= previous) {
      throw new FetchError(
        `archive.org: leaf ${page.leaf} follows leaf ${previous} in the DjVu XML`,
      );
    }
    previous = page.leaf;
    return {
      index: page.leaf,
      printed: pageNumbers.get(page.leaf) ?? null,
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

/**
 * Removes digitiser notices, tags each page with its language, and builds
 * the text file and the manifest entry. The result depends only on the
 * arguments, so fetching the same scan twice gives the same files.
 */
export function assembleVolume(
  plan: PlanVolume,
  rawPages: readonly RawPage[],
  origin: VolumeOrigin,
  fetchedOn: string,
  extraFiles: Record<string, string> = {},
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
    lang: detectLanguage(p.text, plan.languages),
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
