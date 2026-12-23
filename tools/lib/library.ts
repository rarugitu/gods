// The source library: the listed printings as text, page by page.
//
//   sources/library/volumes.json        the manifest (one entry per volume)
//   sources/library/<volume>/text.txt   the text, one marker line per scan page
//   sources/library/<volume>/images.json  where the page images are (Polona)
//
// The format is described for people in sources/README.md.

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { LANGUAGE_TAGS } from "./lang.ts";
import { OPTIONAL_HYPHEN, normaliseForSearch, quotePattern } from "./text.ts";

export const LIBRARY_ROOT: string = fileURLToPath(
  new URL("../../sources/library/", import.meta.url),
);
export const MANIFEST_NAME = "volumes.json";
export const TEXT_NAME = "text.txt";
export const IMAGES_NAME = "images.json";
export const MANIFEST_FORMAT = 1;

export const VOLUME_ID_PATTERN: RegExp = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export class LibraryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LibraryError";
  }
}

// ---------------------------------------------------------------------------
// Pages and the text file

export interface Page {
  /**
   * Position of the page in the scan, from 0: the leaf number of an Internet
   * Archive scan, the page index of a Polona scan.
   */
  index: number;
  /** The page number printed on the page, as the scan records it, or null. */
  printed: string | null;
  /** Language tag: one of `LANGUAGE_TAGS`. */
  lang: string;
  /** The recognised text; lines joined by `\n`, no line break at the end. */
  text: string;
}

/** Every marker line starts with a form feed, which page text never holds. */
export const MARKER_START = "\f[[page ";

const MARKER_PATTERN =
  /^\f\[\[page (0|[1-9][0-9]*)(?: printed=("(?:[^"\\]|\\.)*"))? lang=([a-z]+)\]\]$/;

export function formatMarker(page: Omit<Page, "text">): string {
  if (!Number.isInteger(page.index) || page.index < 0) {
    throw new LibraryError(`page index ${page.index} is not a whole number`);
  }
  if (!LANGUAGE_TAGS.includes(page.lang)) {
    throw new LibraryError(
      `page ${page.index}: unknown language tag "${page.lang}"`,
    );
  }
  let printed = "";
  if (page.printed !== null) {
    if (page.printed === "" || /[\n\r\f]/.test(page.printed)) {
      throw new LibraryError(
        `page ${page.index}: a printed page number must be one non-empty line`,
      );
    }
    printed = ` printed=${JSON.stringify(page.printed)}`;
  }
  return `\f[[page ${page.index}${printed} lang=${page.lang}]]`;
}

/** Writes pages in the form of `text.txt`. Fails on text the form cannot hold. */
export function serialisePages(pages: readonly Page[]): string {
  const out: string[] = [];
  let previous = -1;
  for (const page of pages) {
    if (page.index <= previous) {
      throw new LibraryError(
        `page ${page.index} follows page ${previous}: indexes must rise`,
      );
    }
    previous = page.index;
    if (/[\f\r]/.test(page.text)) {
      throw new LibraryError(
        `page ${page.index}: the text holds a form feed or carriage return (clean it with cleanPageText first)`,
      );
    }
    if (page.text !== page.text.normalize("NFC")) {
      throw new LibraryError(`page ${page.index}: the text is not in NFC`);
    }
    if (/^\n|\n$/.test(page.text)) {
      throw new LibraryError(
        `page ${page.index}: the text starts or ends with an empty line`,
      );
    }
    out.push(formatMarker(page));
    if (page.text !== "") out.push(page.text);
  }
  return out.length === 0 ? "" : `${out.join("\n")}\n`;
}

/** Reads the form of `text.txt`. `file` is only used in error messages. */
export function parsePages(content: string, file: string = TEXT_NAME): Page[] {
  if (content === "") return [];
  if (content.includes("\r")) {
    throw new LibraryError(
      `${file}: carriage return found; lines end with \\n`,
    );
  }
  if (!content.endsWith("\n")) {
    throw new LibraryError(`${file}: the last line has no line break`);
  }
  const lines = content.slice(0, -1).split("\n");
  const pages: Page[] = [];
  let current: { page: Page; lines: string[] } | null = null;
  const close = (): void => {
    if (current !== null) {
      current.page.text = current.lines.join("\n");
      pages.push(current.page);
    }
  };
  lines.forEach((line, i) => {
    const at = `${file}:${i + 1}`;
    if (line.startsWith("\f")) {
      const match = MARKER_PATTERN.exec(line);
      if (match === null) {
        throw new LibraryError(`${at}: malformed page marker`);
      }
      const index = Number(match[1]);
      const lang = match[3] ?? "";
      if (!LANGUAGE_TAGS.includes(lang)) {
        throw new LibraryError(`${at}: unknown language tag "${lang}"`);
      }
      const last = current?.page.index ?? -1;
      if (index <= last) {
        throw new LibraryError(
          `${at}: page ${index} follows page ${last}: indexes must rise`,
        );
      }
      close();
      const printed =
        match[2] === undefined ? null : (JSON.parse(match[2]) as string);
      current = { page: { index, printed, lang, text: "" }, lines: [] };
    } else if (line.includes("\f")) {
      throw new LibraryError(`${at}: form feed inside a line`);
    } else if (current === null) {
      throw new LibraryError(`${at}: text before the first page marker`);
    } else {
      current.lines.push(line);
    }
  });
  close();
  return pages;
}

/**
 * Finds the places where the printed page numbers stop running on. Only
 * numbers in plain digits count ("13", and "[13]" for a number that is not
 * printed on the page). A page breaks the run when
 *
 * - it follows a numbered page directly and its number is not one higher, or
 * - it follows a numbered page after pages without a number, and its number
 *   is not higher, or is higher by more than the pages in between allow.
 *
 * Returns the scan page indexes of the pages that break the run.
 */
export function printedNumberBreaks(
  pages: readonly Pick<Page, "index" | "printed">[],
): number[] {
  const breaks: number[] = [];
  let previous: { index: number; number: number } | null = null;
  for (const page of pages) {
    const digits = /^\[?([0-9]+)\]?$/.exec(page.printed ?? "")?.[1];
    if (digits === undefined) continue;
    const current = { index: page.index, number: Number(digits) };
    if (previous !== null) {
      const step = current.number - previous.number;
      const distance = current.index - previous.index;
      if (step < 1 || step > distance) breaks.push(page.index);
    }
    previous = current;
  }
  return breaks;
}

// ---------------------------------------------------------------------------
// The manifest

export interface FileRecord {
  sha256: string;
  bytes: number;
}

export interface Removal {
  /** Name of the rule in tools/lib/notices.ts. */
  rule: string;
  /** Scan pages the rule removed text from. */
  pages: number[];
  lines: number;
  characters: number;
}

export interface VolumeOrigin {
  provider: "archive.org" | "polona";
  /** archive.org item identifier, or Polona object UUID. */
  id: string;
  /** The scan as SOURCES.md links it. */
  scanUrl: string;
  /** What the recognised text was built from, e.g. "alto" or "djvu-xml". */
  textFormat: string;
  /** Every address that was fetched to build the volume. */
  fetched: string[];
  /** Title and imprint from the library's record, as the library gives them. */
  record: Record<string, string>;
}

export interface VolumeMeta {
  id: string;
  /** Source IDs of SOURCES.md that this scan serves. */
  sources: string[];
  label: string;
  /** The printing of this scan, as SOURCES.md states it. */
  printing: string;
  /** Languages the volume holds (candidates for the page tags). */
  languages: string[];
  origin: VolumeOrigin;
  /** Day the text was fetched (UTC, YYYY-MM-DD). */
  fetchedOn: string;
  /** Scan pages in `text.txt` (pages without text included). */
  pageCount: number;
  pagesWithText: number;
  /** Pages for which the scan records a printed page number. */
  pagesWithPrintedNumber: number;
  /**
   * Scan pages whose printed number does not continue the numbers before it
   * (see `printedNumberBreaks`). Each is a place to look at the page image:
   * the book's own numbering may jump there, or the scan library's page list
   * may be wrong.
   */
  printedNumberBreaks: number[];
  /** Number of pages per language tag. */
  pagesByLanguage: Record<string, number>;
  /**
   * Pages whose text blocks were put into reading order because the scan's
   * file lists them in another order (see tools/lib/alto.ts).
   */
  pagesReordered: number;
  /** Digitiser notices that were removed from the text. */
  removed: Removal[];
  /** The stored files of the volume, by name. */
  files: Record<string, FileRecord>;
}

export interface Manifest {
  format: number;
  volumes: VolumeMeta[];
}

export interface LibraryOptions {
  /** Folder that holds `volumes.json`. Default: `sources/library/`. */
  root?: string;
}

function rootOf(options: LibraryOptions | undefined): string {
  return options?.root ?? LIBRARY_ROOT;
}

export function sha256(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export function loadManifest(options?: LibraryOptions): Manifest {
  const path = join(rootOf(options), MANIFEST_NAME);
  if (!existsSync(path)) return { format: MANIFEST_FORMAT, volumes: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new LibraryError(`${path}: not valid JSON (${String(error)})`);
  }
  const manifest = parsed as Partial<Manifest>;
  if (manifest.format !== MANIFEST_FORMAT || !Array.isArray(manifest.volumes)) {
    throw new LibraryError(
      `${path}: expected {"format": ${MANIFEST_FORMAT}, "volumes": […]}`,
    );
  }
  const seen = new Set<string>();
  for (const volume of manifest.volumes as unknown[]) {
    const id: unknown = isRecord(volume) ? volume["id"] : undefined;
    if (typeof id !== "string" || !VOLUME_ID_PATTERN.test(id)) {
      throw new LibraryError(`${path}: badly formed volume id ${String(id)}`);
    }
    if (seen.has(id)) {
      throw new LibraryError(`${path}: duplicate volume id "${id}"`);
    }
    seen.add(id);
  }
  for (const volume of manifest.volumes as unknown[]) {
    const fault = volumeFault(volume);
    if (fault !== null) {
      const id = String((volume as { id: unknown }).id);
      throw new LibraryError(`${path}: volume "${id}": ${fault}`);
    }
  }
  return { format: MANIFEST_FORMAT, volumes: manifest.volumes };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isList(
  value: unknown,
  item: (v: unknown) => boolean,
): value is unknown[] {
  return Array.isArray(value) && value.every(item);
}

const isText = (value: unknown): boolean => typeof value === "string";

/**
 * A file of a volume is named by a plain name: it lies in the volume's own
 * folder, and its name is no path.
 */
export const FILE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Says what is wrong with the shape of a manifest entry; null if nothing.
 * Every tool reads the manifest through `loadManifest`, so an entry that
 * lacks a field is reported here, by name, and nowhere as a crash.
 */
function volumeFault(volume: unknown): string | null {
  if (!isRecord(volume)) return "not an object";
  for (const key of ["label", "printing", "fetchedOn"]) {
    if (!isText(volume[key])) return `"${key}" must be text`;
  }
  if (!isList(volume["sources"], isText) || volume["sources"].length === 0) {
    return `"sources" must be a list of source IDs, at least one`;
  }
  if (!isList(volume["languages"], isText)) {
    return `"languages" must be a list of language tags`;
  }
  for (const key of [
    "pageCount",
    "pagesWithText",
    "pagesWithPrintedNumber",
    "pagesReordered",
  ]) {
    if (!isCount(volume[key])) return `"${key}" must be a whole number`;
  }
  if (!isList(volume["printedNumberBreaks"], isCount)) {
    return `"printedNumberBreaks" must be a list of scan pages`;
  }
  const byLanguage = volume["pagesByLanguage"];
  if (!isRecord(byLanguage) || !Object.values(byLanguage).every(isCount)) {
    return `"pagesByLanguage" must give a number of pages per language tag`;
  }
  const origin = volume["origin"];
  if (!isRecord(origin)) return `"origin" is missing`;
  if (origin["provider"] !== "archive.org" && origin["provider"] !== "polona") {
    return `"origin.provider" must be "archive.org" or "polona"`;
  }
  for (const key of ["id", "scanUrl", "textFormat"]) {
    if (!isText(origin[key])) return `"origin.${key}" must be text`;
  }
  if (!isList(origin["fetched"], isText)) {
    return `"origin.fetched" must be a list of addresses`;
  }
  if (
    !isRecord(origin["record"]) ||
    !Object.values(origin["record"]).every(isText)
  ) {
    return `"origin.record" must map names to text`;
  }
  const removed = volume["removed"];
  if (
    !isList(
      removed,
      (r) =>
        isRecord(r) &&
        isText(r["rule"]) &&
        isList(r["pages"], isCount) &&
        isCount(r["lines"]) &&
        isCount(r["characters"]),
    )
  ) {
    return `"removed" must be a list of {"rule", "pages", "lines", "characters"}`;
  }
  const files = volume["files"];
  if (!isRecord(files)) return `"files" is missing`;
  for (const [name, record] of Object.entries(files)) {
    if (!FILE_NAME_PATTERN.test(name)) {
      return `"files" names ${JSON.stringify(name)}, which is not a plain file name`;
    }
    if (
      !isRecord(record) ||
      typeof record["sha256"] !== "string" ||
      !/^[0-9a-f]{64}$/.test(record["sha256"]) ||
      !isCount(record["bytes"])
    ) {
      return `the record of ${name} must be {"sha256", "bytes"}`;
    }
  }
  return null;
}

/** JSON as the manifest is written: 2 spaces, lists of numbers on one line. */
export function stableJson(value: unknown): string {
  const text = JSON.stringify(value, null, 2);
  return `${text.replace(/\[\n\s+(-?[0-9][0-9\s,.-]*)\n\s+\]/g, (_all, inner: string) => `[${inner.replace(/\s+/g, " ").trim()}]`)}\n`;
}

/** The volumes that are in the library, in manifest order. */
export function listVolumes(options?: LibraryOptions): VolumeMeta[] {
  return loadManifest(options).volumes;
}

// ---------------------------------------------------------------------------
// Reading a volume

export interface Volume {
  meta: VolumeMeta;
  pages: Page[];
}

const volumeCache = new Map<string, Volume>();

/** Reads a volume. The text file's checksum is verified first. */
export function loadVolume(id: string, options?: LibraryOptions): Volume {
  const root = rootOf(options);
  const key = `${root}\n${id}`;
  const cached = volumeCache.get(key);
  if (cached !== undefined) return cached;
  const meta = listVolumes(options).find((v) => v.id === id);
  if (meta === undefined) {
    throw new LibraryError(`volume "${id}" is not in the library`);
  }
  const path = join(root, id, TEXT_NAME);
  const record = meta.files[TEXT_NAME];
  if (record === undefined || !existsSync(path)) {
    throw new LibraryError(`volume "${id}": ${TEXT_NAME} is missing`);
  }
  const bytes = readFileSync(path);
  if (sha256(bytes) !== record.sha256) {
    throw new LibraryError(
      `volume "${id}": ${TEXT_NAME} does not match its recorded checksum`,
    );
  }
  const pages = parsePages(bytes.toString("utf8"), `${id}/${TEXT_NAME}`);
  const volume = { meta, pages };
  volumeCache.set(key, volume);
  return volume;
}

/** Forgets volumes read earlier (used after the library is rewritten). */
export function clearVolumeCache(): void {
  volumeCache.clear();
}

// ---------------------------------------------------------------------------
// Finding a quote

export interface QuoteOptions extends LibraryOptions {
  /** Search this scan page only. */
  page?: number;
  /** Search pages with this language tag only. */
  lang?: string;
  /**
   * Also report a quote that starts at the foot of one page and ends at the
   * head of the next page of the same language (see `QuoteMatch.kind`). Off
   * by default.
   */
  allowSplit?: boolean;
}

export interface QuoteMatch {
  /**
   * `page`: the whole quote stands on one page. `split`: its first words
   * are the last words of one page and the rest are the first words of the
   * next page with the same language tag. Between the two parts may stand
   * only lines without a lower-case letter (page numbers, running heads in
   * capitals, sheet marks): a line of running text or of a note cannot be
   * told from words the quote leaves out. A split match is still weaker
   * evidence than one run of words, and is reported only on request.
   */
  kind: "page" | "split";
  /** Scan page indexes: one for `page`, two for `split`. */
  pages: number[];
  /** The printed page numbers of those pages. */
  printed: (string | null)[];
  /** For `split`: the part of the normalised quote found on the first page. */
  firstPart?: string;
}

/** How many scan pages after the first part a split quote may end. */
export const SPLIT_REACH = 4;

const normalisedCache = new WeakMap<Page, string>();

function normalisedPage(page: Page): string {
  let text = normalisedCache.get(page);
  if (text === undefined) {
    text = normaliseForSearch(page.text);
    normalisedCache.set(page, text);
  }
  return text;
}

/**
 * Finds a quote word for word in a volume and reports the pages it is on.
 * The quote and the page text are compared in the form `normaliseForSearch`
 * gives them. An empty result means the quote is not in the stored text.
 */
export function findQuote(
  volume: string | Volume,
  quote: string,
  options: QuoteOptions = {},
): QuoteMatch[] {
  const loaded =
    typeof volume === "string" ? loadVolume(volume, options) : volume;
  const wanted = normaliseForSearch(quote);
  if (wanted === "") {
    throw new LibraryError("the quote is empty");
  }
  let pages = loaded.pages;
  if (options.lang !== undefined) {
    pages = pages.filter((p) => p.lang === options.lang);
  }
  const pattern = quotePattern(wanted);
  const matches: QuoteMatch[] = [];
  for (const page of pages) {
    if (options.page !== undefined && page.index !== options.page) continue;
    if (pattern.test(normalisedPage(page))) {
      matches.push({
        kind: "page",
        pages: [page.index],
        printed: [page.printed],
      });
    }
  }
  if (matches.length > 0 || options.allowSplit !== true) return matches;
  return splitMatchesIn(pages, wanted, options.page);
}

const LOWER_CASE = /\p{Ll}/u;
const WORD = /[\p{L}\p{M}\p{N}]/u;

/**
 * The text of a page in the compared form, as it is and without the lines
 * at one of its edges that hold no lower-case letter: page numbers, running
 * heads in capitals, sheet marks. Only such lines may stand between the two
 * parts of a split quote.
 */
function edgeTexts(page: Page, edge: "foot" | "head"): string[] {
  const lines = page.text.split("\n");
  const body = [...lines];
  if (edge === "foot") {
    while (body.length > 0 && !LOWER_CASE.test(body[body.length - 1] ?? ""))
      body.pop();
  } else {
    while (body.length > 0 && !LOWER_CASE.test(body[0] ?? "")) body.shift();
  }
  const texts = [normalisedPage(page)];
  if (body.length !== lines.length)
    texts.push(normaliseForSearch(body.join("\n")));
  return texts;
}

function matchesOf(
  text: string,
  pattern: RegExp,
): { start: number; end: number }[] {
  const all = new RegExp(pattern.source, "gu");
  const out: { start: number; end: number }[] = [];
  for (;;) {
    const match = all.exec(text);
    if (match === null) break;
    out.push({ start: match.index, end: match.index + match[0].length });
    all.lastIndex = match.index + 1;
  }
  return out;
}

/** Where the words of a quote stand: positions in the compared form of the page's text. */
export interface QuotePlace {
  page: number;
  start: number;
  end: number;
  /** True for the half of a quote that runs over a page break. */
  half?: true;
}

/**
 * Every place where a quote stands on the given scan pages. When it stands
 * whole on none of them, the two halves of a quote that runs over the break
 * between two of them (see `QuoteMatch.kind`).
 */
export function quotePlaces(
  volume: Volume,
  quote: string,
  pages: readonly number[],
): QuotePlace[] {
  const wanted = normaliseForSearch(quote);
  if (wanted === "") return [];
  const at = (index: number): string => {
    const page = volume.pages.find((item) => item.index === index);
    return page === undefined ? "" : normalisedPage(page);
  };
  const pattern = quotePattern(wanted);
  const whole = pages.flatMap((page) =>
    matchesOf(at(page), pattern).map((match) => ({ page, ...match })),
  );
  if (whole.length > 0) return whole;
  const halves: QuotePlace[] = [];
  for (const split of findQuote(volume, quote, { allowSplit: true })) {
    const [first, second] = split.pages;
    if (first === undefined || second === undefined) continue;
    if (!pages.includes(first) || !pages.includes(second)) continue;
    const head = split.firstPart ?? "";
    const tail = wanted.slice(head.length).trim();
    const foot = matchesOf(at(first), quotePattern(head)).pop();
    const top = matchesOf(at(second), quotePattern(tail))[0];
    if (foot !== undefined) halves.push({ page: first, ...foot, half: true });
    if (top !== undefined) halves.push({ page: second, ...top, half: true });
  }
  return halves;
}

/**
 * The split search. The quote may break between any two of its words, also
 * after a punctuation mark; the longest first part is tried first. The
 * first part must END its page and the second must START the next page
 * with the same language tag, at most `SPLIT_REACH` scan pages further on
 * (see `edgeTexts` for what may stand between them). Two parts that are
 * merely somewhere on the two pages are no match: a changed quote meets
 * that by chance.
 */
function splitMatchesIn(
  pages: readonly Page[],
  wanted: string,
  firstPage: number | undefined,
): QuoteMatch[] {
  const cuts: { head: string; first: RegExp; second: RegExp }[] = [];
  for (let i = wanted.length - 1; i > 0; i--) {
    const here = wanted.charAt(i);
    const before = wanted.charAt(i - 1);
    let head: string;
    let tail: string;
    if (here === " ") {
      head = wanted.slice(0, i);
      tail = wanted.slice(i + 1);
    } else if (before === " " || (WORD.test(before) && WORD.test(here))) {
      continue;
    } else {
      // White space next to a punctuation mark is not in the compared form.
      head = wanted.slice(0, i);
      tail = wanted.slice(i);
    }
    if (!WORD.test(head) || !WORD.test(tail)) continue;
    cuts.push({
      head,
      first: quotePattern(head),
      second: quotePattern(tail),
    });
  }
  const matches: QuoteMatch[] = [];
  for (let p = 0; p < pages.length; p++) {
    const first = pages[p];
    if (first === undefined) continue;
    if (firstPage !== undefined && first.index !== firstPage) continue;
    const second = pages
      .slice(p + 1, p + 1 + SPLIT_REACH)
      .find(
        (candidate) =>
          candidate.lang === first.lang &&
          candidate.index - first.index <= SPLIT_REACH,
      );
    if (second === undefined) continue;
    const feet = edgeTexts(first, "foot");
    const heads = edgeTexts(second, "head");
    const part = cuts.find(
      (cut) =>
        feet.some((foot) =>
          matchesOf(foot, cut.first).some((match) => match.end === foot.length),
        ) &&
        heads.some((head) =>
          matchesOf(head, cut.second).some((match) => match.start === 0),
        ),
    );
    if (part !== undefined) {
      matches.push({
        kind: "split",
        pages: [first.index, second.index],
        printed: [first.printed, second.printed],
        firstPart: part.head.replaceAll(OPTIONAL_HYPHEN, "-"),
      });
    }
  }
  return matches;
}

/**
 * Finds a quote that runs over a page break, whether or not it also stands
 * whole on some page: the same search `findQuote` makes with `allowSplit`
 * when it finds no whole match.
 */
export function findSplitQuote(volume: Volume, quote: string): QuoteMatch[] {
  const wanted = normaliseForSearch(quote);
  if (wanted === "") {
    throw new LibraryError("the quote is empty");
  }
  return splitMatchesIn(volume.pages, wanted, undefined);
}

// ---------------------------------------------------------------------------
// Checksums

export interface ChecksumProblem {
  volume: string;
  file: string;
  problem: "missing" | "checksum" | "size" | "unrecorded";
  message: string;
}

/**
 * Compares every stored file with the checksum in the manifest (of one
 * volume, if `volume` is given). An empty result means every file is present
 * and unchanged.
 */
export function verifyChecksums(
  options?: LibraryOptions & { volume?: string },
): ChecksumProblem[] {
  const root = rootOf(options);
  const problems: ChecksumProblem[] = [];
  for (const meta of listVolumes(options)) {
    if (options?.volume !== undefined && meta.id !== options.volume) continue;
    if (meta.files[TEXT_NAME] === undefined) {
      problems.push({
        volume: meta.id,
        file: TEXT_NAME,
        problem: "unrecorded",
        message: `${meta.id}: the manifest records no ${TEXT_NAME}`,
      });
    }
    for (const [name, record] of Object.entries(meta.files)) {
      const path = join(root, meta.id, name);
      if (!existsSync(path)) {
        problems.push({
          volume: meta.id,
          file: name,
          problem: "missing",
          message: `${meta.id}/${name}: the file is missing`,
        });
        continue;
      }
      const bytes = readFileSync(path);
      if (bytes.length !== record.bytes) {
        problems.push({
          volume: meta.id,
          file: name,
          problem: "size",
          message: `${meta.id}/${name}: ${bytes.length} bytes, the manifest records ${record.bytes}`,
        });
      } else if (sha256(bytes) !== record.sha256) {
        problems.push({
          volume: meta.id,
          file: name,
          problem: "checksum",
          message: `${meta.id}/${name}: the content does not match the recorded sha256`,
        });
      }
    }
  }
  return problems;
}
