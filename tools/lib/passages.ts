// Passage addresses: how a passage of each source is cited, and on which scan
// page of which volume it sits.
//
//   sources/passages/schemes.json         the address scheme of every source
//   sources/passages/index/<volume>.json  the page index of a volume (generated)
//
// This file reads both: it parses and formats addresses, resolves an address
// to scan pages, lists the addresses on a page and checks a citation. The
// indexes are built by tools/lib/passages-build.ts. The format is described
// for people in sources/PASSAGES.md.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { TEXT_NAME, VOLUME_ID_PATTERN, listVolumes } from "./library.ts";
import { loadPlan, planVolumes } from "./plan.ts";

export const PASSAGES_ROOT: string = fileURLToPath(
  new URL("../../sources/passages/", import.meta.url),
);
export const SCHEMES_NAME = "schemes.json";
export const INDEX_FOLDER = "index";
export const SCHEMES_FORMAT = 1;
export const INDEX_FORMAT = 1;

/** The sign between the two ends of a range: an en dash. */
export const RANGE_SIGN = "–";
/** What separates the items of a list of passages. */
export const LIST_SEPARATOR = "; ";
/** What opens a printed page number in an address. */
export const PAGE_MARK = "p. ";

export class PassagesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PassagesError";
  }
}

export interface PassagesOptions {
  /** Folder that holds `schemes.json` and `index/`. Default: `sources/passages/`. */
  root?: string;
  /** Folder of the source library. Default: `sources/library/`. */
  libraryRoot?: string;
  /**
   * The volumes that exist and the sources each serves. Default: the fetch
   * plan (`sources/fetch-plan.json`), which also lists volumes that are not
   * in the library yet.
   */
  volumes?: readonly VolumeRef[];
}

export interface VolumeRef {
  id: string;
  sources: readonly string[];
}

function rootOf(options: PassagesOptions | undefined): string {
  return options?.root ?? PASSAGES_ROOT;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new PassagesError(
      `${path}: cannot be read as JSON (${String(error)})`,
    );
  }
}

// ---------------------------------------------------------------------------
// Roman numerals (printed page numbers of front matter)

const ROMAN_DIGITS: ReadonlyArray<readonly [number, string]> = [
  [1000, "m"],
  [900, "cm"],
  [500, "d"],
  [400, "cd"],
  [100, "c"],
  [90, "xc"],
  [50, "l"],
  [40, "xl"],
  [10, "x"],
  [9, "ix"],
  [5, "v"],
  [4, "iv"],
  [1, "i"],
];

/** 14 → "xiv". Whole numbers from 1 to 3999. */
export function toRoman(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 3999) {
    throw new PassagesError(`${value} cannot be written as a roman numeral`);
  }
  let rest = value;
  let out = "";
  for (const [amount, sign] of ROMAN_DIGITS) {
    while (rest >= amount) {
      out += sign;
      rest -= amount;
    }
  }
  return out;
}

/** "xiv" or "XIV" → 14; null if the text is not a well-formed roman numeral. */
export function fromRoman(text: string): number | null {
  const lower = text.toLowerCase();
  if (!/^[ivxlcdm]+$/.test(lower)) return null;
  let rest = lower;
  let value = 0;
  for (const [amount, sign] of ROMAN_DIGITS) {
    while (rest.startsWith(sign)) {
      value += amount;
      rest = rest.slice(sign.length);
      if (value > 3999) return null;
    }
  }
  return rest === "" && toRoman(value) === lower ? value : null;
}

// ---------------------------------------------------------------------------
// Schemes

/**
 * One level of an address.
 *
 * - `number`: a whole number (book, line, chapter, section, stanza, hymn…).
 * - `page`: a printed page number, arabic (`284`) or roman (`xxii`).
 * - `entry`: the headword of a dictionary entry.
 */
export interface LevelDef {
  /** What the level is called: "book", "line", "stanza"… */
  name: string;
  type: "number" | "page" | "entry";
  /** Smallest and largest number allowed (number levels). Default: from 1. */
  min?: number;
  max?: number;
  /**
   * The word put before the number in the display form, per language
   * ("book" / "pieśń"). Levels without a label are joined with full stops.
   */
  label?: Record<string, string>;
}

export interface WorkDef {
  /** Written in the address when the scheme has more than one work. */
  id: string;
  /** Display name per language. `en` is required. */
  names: Record<string, string>;
  levels: LevelDef[];
  note?: string;
}

export interface Scheme {
  source: string;
  /**
   * `confirmed`: checked against page images of the stored volumes.
   * `provisional`: written from SOURCES.md and the reachable text; `toConfirm`
   * says what must be looked at when the volumes are fetched.
   */
  status: "confirmed" | "provisional";
  /** How the source is cited, in words. */
  cited: string;
  /** Whose numbers the address uses, in words. */
  numbering: string;
  /** What the scheme was decided from. */
  basis: string;
  works: WorkDef[];
  /** `volumes`: the works are the volumes of the library (`edition-notes`). */
  worksFrom?: "volumes";
  /**
   * The address names the work even though the scheme has only one (a
   * source to which more works may be added).
   */
  namesWork?: boolean;
  /** The address may name a part of a volume instead of a page. */
  parts?: boolean;
  /**
   * `sources`: the address names another source and then a passage in that
   * source's scheme (`originals`).
   */
  delegates?: "sources";
  /** Language of the original text printed in the volumes, if any. */
  original?: string;
  /** One valid address. */
  example: string;
  toConfirm?: string[];
}

export interface SchemesFile {
  format: number;
  /** Per language: the mark for one printed page and for several. */
  pageMarks: Record<string, [string, string]>;
  /** Per language: what is put before a dictionary headword. */
  entryMarks: Record<string, string>;
  /** Per original language, per display language: "Greek text". */
  originalNotes: Record<string, Record<string, string>>;
  /** Display names of the volumes, per language (`edition-notes`). */
  volumeNames: Record<string, Record<string, string>>;
  schemes: Scheme[];
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function stringMap(value: unknown): value is Record<string, string> {
  return (
    isRecord(value) && Object.values(value).every((v) => typeof v === "string")
  );
}

function parseLevel(value: unknown, at: string): LevelDef {
  if (
    !isRecord(value) ||
    typeof value["name"] !== "string" ||
    value["name"] === ""
  ) {
    throw new PassagesError(`${at}: a level needs a "name"`);
  }
  const type = value["type"] ?? "number";
  if (type !== "number" && type !== "page" && type !== "entry") {
    throw new PassagesError(
      `${at}: unknown level type ${JSON.stringify(type)}`,
    );
  }
  const level: LevelDef = { name: value["name"], type };
  for (const key of ["min", "max"] as const) {
    const bound = value[key];
    if (bound === undefined) continue;
    if (
      type !== "number" ||
      typeof bound !== "number" ||
      !Number.isInteger(bound) ||
      bound < 0
    ) {
      throw new PassagesError(
        `${at}: "${key}" must be a whole number on a number level`,
      );
    }
    level[key] = bound;
  }
  if (value["label"] !== undefined) {
    if (!stringMap(value["label"])) {
      throw new PassagesError(`${at}: "label" must map languages to words`);
    }
    level.label = value["label"];
  }
  return level;
}

function checkLevels(levels: LevelDef[], at: string): void {
  if (levels.length === 0) throw new PassagesError(`${at}: no levels`);
  levels.forEach((level, i) => {
    const last = i === levels.length - 1;
    if (level.type === "page" && !last) {
      throw new PassagesError(`${at}: a page can only be the last level`);
    }
    if (level.type === "entry" && levels.length !== 1) {
      throw new PassagesError(`${at}: an entry is the only level of its work`);
    }
  });
}

function parseWork(value: unknown, at: string): WorkDef {
  if (
    !isRecord(value) ||
    typeof value["id"] !== "string" ||
    !SLUG.test(value["id"])
  ) {
    throw new PassagesError(
      `${at}: a work needs an "id" of lower-case words joined by hyphens`,
    );
  }
  const where = `${at} "${value["id"]}"`;
  if (!stringMap(value["names"]) || typeof value["names"]["en"] !== "string") {
    throw new PassagesError(
      `${where}: "names" must give at least the English name`,
    );
  }
  if (!Array.isArray(value["levels"])) {
    throw new PassagesError(`${where}: "levels" must be a list`);
  }
  const levels = value["levels"].map((l, i) =>
    parseLevel(l, `${where}, level ${i + 1}`),
  );
  checkLevels(levels, where);
  const work: WorkDef = { id: value["id"], names: value["names"], levels };
  if (typeof value["note"] === "string") work.note = value["note"];
  return work;
}

function parseScheme(value: unknown, at: string): Scheme {
  if (!isRecord(value) || typeof value["source"] !== "string") {
    throw new PassagesError(`${at}: a scheme needs a "source"`);
  }
  const where = `${at} "${value["source"]}"`;
  const status = value["status"];
  if (status !== "confirmed" && status !== "provisional") {
    throw new PassagesError(
      `${where}: "status" must be "confirmed" or "provisional"`,
    );
  }
  for (const key of ["cited", "numbering", "basis", "example"] as const) {
    if (typeof value[key] !== "string" || value[key] === "") {
      throw new PassagesError(`${where}: "${key}" is missing`);
    }
  }
  const worksFrom = value["worksFrom"];
  if (worksFrom !== undefined && worksFrom !== "volumes") {
    throw new PassagesError(`${where}: "worksFrom" can only be "volumes"`);
  }
  const delegates = value["delegates"];
  if (delegates !== undefined && delegates !== "sources") {
    throw new PassagesError(`${where}: "delegates" can only be "sources"`);
  }
  const rawWorks = value["works"] ?? [];
  if (!Array.isArray(rawWorks)) {
    throw new PassagesError(`${where}: "works" must be a list`);
  }
  const works = rawWorks.map((w) => parseWork(w, `${where}, work`));
  if (
    works.length === 0 &&
    worksFrom === undefined &&
    delegates === undefined
  ) {
    throw new PassagesError(`${where}: no works`);
  }
  if (new Set(works.map((w) => w.id)).size !== works.length) {
    throw new PassagesError(`${where}: a work id is used twice`);
  }
  const toConfirm = value["toConfirm"];
  if (
    toConfirm !== undefined &&
    !(Array.isArray(toConfirm) && toConfirm.every((t) => typeof t === "string"))
  ) {
    throw new PassagesError(
      `${where}: "toConfirm" must be a list of sentences`,
    );
  }
  if (
    status === "provisional" &&
    (toConfirm === undefined || toConfirm.length === 0)
  ) {
    throw new PassagesError(
      `${where}: a provisional scheme must say what is to be confirmed`,
    );
  }
  const scheme: Scheme = {
    source: value["source"],
    status,
    cited: value["cited"] as string,
    numbering: value["numbering"] as string,
    basis: value["basis"] as string,
    works,
    example: value["example"] as string,
  };
  if (worksFrom !== undefined) scheme.worksFrom = worksFrom;
  if (delegates !== undefined) scheme.delegates = delegates;
  if (value["parts"] === true) scheme.parts = true;
  if (value["namesWork"] === true) scheme.namesWork = true;
  if (typeof value["original"] === "string")
    scheme.original = value["original"];
  if (toConfirm !== undefined) scheme.toConfirm = toConfirm as string[];
  return scheme;
}

/** Checks the shape of a parsed schemes file. `file` is used in messages. */
export function parseSchemes(
  value: unknown,
  file: string = SCHEMES_NAME,
): SchemesFile {
  if (!isRecord(value) || value["format"] !== SCHEMES_FORMAT) {
    throw new PassagesError(
      `${file}: expected an object with "format": ${SCHEMES_FORMAT}`,
    );
  }
  const pageMarks = value["pageMarks"];
  if (
    !isRecord(pageMarks) ||
    !Object.values(pageMarks).every(
      (m) =>
        Array.isArray(m) &&
        m.length === 2 &&
        m.every((s) => typeof s === "string"),
    ) ||
    pageMarks["en"] === undefined
  ) {
    throw new PassagesError(
      `${file}: "pageMarks" must give [one page, several pages] per language, at least for "en"`,
    );
  }
  if (
    !stringMap(value["entryMarks"]) ||
    value["entryMarks"]["en"] === undefined
  ) {
    throw new PassagesError(
      `${file}: "entryMarks" must give a mark per language, at least for "en"`,
    );
  }
  const nested = (key: string): Record<string, Record<string, string>> => {
    const map = value[key];
    if (!isRecord(map) || !Object.values(map).every(stringMap)) {
      throw new PassagesError(
        `${file}: "${key}" must map ids to names per language`,
      );
    }
    return map as Record<string, Record<string, string>>;
  };
  if (!Array.isArray(value["schemes"])) {
    throw new PassagesError(`${file}: "schemes" must be a list`);
  }
  const schemes = value["schemes"].map((s, i) =>
    parseScheme(s, `${file}: scheme ${i + 1}`),
  );
  if (new Set(schemes.map((s) => s.source)).size !== schemes.length) {
    throw new PassagesError(`${file}: a source has two schemes`);
  }
  return {
    format: SCHEMES_FORMAT,
    pageMarks: pageMarks as Record<string, [string, string]>,
    entryMarks: value["entryMarks"],
    originalNotes: nested("originalNotes"),
    volumeNames: nested("volumeNames"),
    schemes,
  };
}

const schemesCache = new Map<string, SchemesFile>();

export function loadSchemes(options?: PassagesOptions): SchemesFile {
  const path = join(rootOf(options), SCHEMES_NAME);
  let file = schemesCache.get(path);
  if (file === undefined) {
    file = parseSchemes(readJson(path), path);
    schemesCache.set(path, file);
  }
  return file;
}

/** The scheme of a source. Throws on a source that has none. */
export function schemeOf(sourceId: string, options?: PassagesOptions): Scheme {
  const scheme = loadSchemes(options).schemes.find(
    (s) => s.source === sourceId,
  );
  if (scheme === undefined) {
    throw new PassagesError(`source "${sourceId}" has no address scheme`);
  }
  return scheme;
}

const planCache: { volumes: VolumeRef[] | null } = { volumes: null };

/** The volumes that exist, stored or not, with the sources each serves. */
export function knownVolumes(options?: PassagesOptions): readonly VolumeRef[] {
  if (options?.volumes !== undefined) return options.volumes;
  if (planCache.volumes === null) {
    planCache.volumes = planVolumes(loadPlan()).map((v) => ({
      id: v.id,
      sources: v.sources,
    }));
  }
  return planCache.volumes;
}

/** Forgets schemes, indexes and the plan read earlier (after files change). */
export function clearPassagesCache(): void {
  schemesCache.clear();
  indexCache.clear();
  planCache.volumes = null;
}

const PAGE_LEVELS: LevelDef[] = [{ name: "page", type: "page" }];

/** True if addresses of the scheme start with the id of a work. */
function namesWork(scheme: Scheme): boolean {
  return (
    scheme.works.length !== 1 ||
    scheme.worksFrom !== undefined ||
    scheme.namesWork === true
  );
}

/** The works of a scheme; for `edition-notes` these are the volumes. */
function worksOf(scheme: Scheme, options?: PassagesOptions): WorkDef[] {
  if (scheme.worksFrom !== "volumes") return scheme.works;
  const names = loadSchemes(options).volumeNames;
  return knownVolumes(options).map((v) => ({
    id: v.id,
    names: names[v.id] ?? { en: v.id },
    levels: PAGE_LEVELS,
  }));
}

// ---------------------------------------------------------------------------
// Addresses

/** A number, a roman page number in lower case, or a headword. */
export type LevelValue = number | string;

export interface AddressItem {
  /** The work, when the scheme has several; otherwise null. */
  work: string | null;
  /** One value per level of the work. Empty when `part` is set. */
  start: LevelValue[];
  /** The last passage of a range, with all its levels; null for one passage. */
  end: LevelValue[] | null;
  /** A named part of a volume (`edition-notes` only), in place of a page. */
  part?: string;
}

export interface Address {
  source: string;
  /** For `originals`: the source whose original text is meant. */
  via?: string;
  items: AddressItem[];
}

function fail(sourceId: string, text: string, reason: string): never {
  throw new PassagesError(
    `${sourceId}: "${text}" is not a valid address: ${reason}`,
  );
}

function pageValue(text: string): LevelValue | null {
  if (/^[1-9][0-9]*$/.test(text)) return Number(text);
  if (text === text.toLowerCase() && fromRoman(text) !== null) return text;
  return null;
}

/** Order of two values of one level; throws if they cannot be compared. */
function compareValues(a: LevelValue, b: LevelValue): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "string" && typeof b === "string") {
    const [ra, rb] = [fromRoman(a), fromRoman(b)];
    if (ra !== null && rb !== null) return ra - rb;
    return a.localeCompare(b);
  }
  throw new PassagesError(
    "an arabic and a roman page number cannot be compared",
  );
}

function sameKind(a: LevelValue, b: LevelValue): boolean {
  return typeof a === typeof b;
}

/** Order of two passages with the same number of levels. */
export function compareLevels(
  a: readonly LevelValue[],
  b: readonly LevelValue[],
): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const [x, y] = [a[i], b[i]];
    if (x === undefined || y === undefined) break;
    const order = compareValues(x, y);
    if (order !== 0) return order;
  }
  return a.length - b.length;
}

function numberValue(token: string, level: LevelDef): number | string {
  if (!/^(?:0|[1-9][0-9]*)$/.test(token)) {
    return `"${token}" is not a whole number without leading zeros`;
  }
  const value = Number(token);
  const min = level.min ?? 1;
  if (value < min) return `${level.name} ${value} is below ${min}`;
  if (level.max !== undefined && value > level.max) {
    return `${level.name} ${value} is above ${level.max}, the last ${level.name}`;
  }
  return value;
}

function parseNumbers(tokens: string[], levels: LevelDef[]): number[] | string {
  const values: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const [token, level] = [tokens[i], levels[i]];
    if (token === undefined || level === undefined) return "too many levels";
    const value = numberValue(token, level);
    if (typeof value === "string") return value;
    values.push(value);
  }
  return values;
}

function levelNames(levels: LevelDef[]): string {
  return levels.map((l) => l.name).join(", ");
}

function parseLocator(
  text: string,
  work: WorkDef,
  scheme: Scheme,
): Pick<AddressItem, "start" | "end" | "part"> | string {
  const levels = work.levels;
  const last = levels[levels.length - 1];
  if (last === undefined) return "the work has no levels";
  if (text.includes("-") && !SLUG.test(text) && last.type !== "entry") {
    return `a range is written with an en dash (${RANGE_SIGN}), not a hyphen`;
  }

  if (last.type === "entry") {
    if (!/^\p{L}[\p{L}\p{M}'’. -]*$/u.test(text) || text !== text.trim()) {
      return "a headword is made of letters, spaces, hyphens, apostrophes and full stops";
    }
    return { start: [text], end: null };
  }

  if (last.type === "page") {
    const upper = levels.slice(0, -1);
    const pageAt = text.indexOf(PAGE_MARK);
    const isPage =
      pageAt === 0 || (pageAt > 0 && text.charAt(pageAt - 1) === " ");
    if (!isPage) {
      if (scheme.parts === true && upper.length === 0 && SLUG.test(text)) {
        return { start: [], end: null, part: text };
      }
      return `expected ${upper.length > 0 ? `${levelNames(upper)} and then ` : ""}"${PAGE_MARK}" and a printed page number`;
    }
    const head = pageAt === 0 ? "" : text.slice(0, pageAt - 1);
    const pages = text.slice(pageAt + PAGE_MARK.length).split(RANGE_SIGN);
    if (pages.length > 2) return "a range has two ends";
    let prefix: number[] = [];
    if (upper.length > 0) {
      const tokens = head.split(".");
      if (head === "" || tokens.length !== upper.length) {
        return `expected ${levelNames(upper)} before "${PAGE_MARK}"`;
      }
      const numbers = parseNumbers(tokens, upper);
      if (typeof numbers === "string") return numbers;
      prefix = numbers;
    } else if (head !== "") {
      return `nothing may stand before "${PAGE_MARK}"`;
    }
    const values: LevelValue[] = [];
    for (const token of pages) {
      const value = pageValue(token);
      if (value === null) {
        return `"${token}" is not a printed page number (arabic, or roman in lower case)`;
      }
      values.push(value);
    }
    const [first, second] = values;
    if (first === undefined) return "the page number is missing";
    if (second === undefined) return { start: [...prefix, first], end: null };
    if (!sameKind(first, second))
      return "a range cannot run from a roman to an arabic page number";
    if (compareValues(first, second) >= 0)
      return "the end of a range must come after its start";
    return { start: [...prefix, first], end: [...prefix, second] };
  }

  const ends = text.split(RANGE_SIGN);
  if (ends.length > 2) return "a range has two ends";
  const [startText, endText] = ends;
  if (startText === undefined || startText === "")
    return "the passage is missing";
  const startTokens = startText.split(".");
  if (startTokens.length !== levels.length) {
    return `expected ${levels.length} number${levels.length === 1 ? "" : "s"} joined by full stops (${levelNames(levels)})`;
  }
  const start = parseNumbers(startTokens, levels);
  if (typeof start === "string") return start;
  if (endText === undefined) return { start, end: null };
  const endTokens = endText.split(".");
  if (endText === "" || endTokens.length > levels.length) {
    return "the end of the range has too many levels";
  }
  const tail = parseNumbers(
    endTokens,
    levels.slice(levels.length - endTokens.length),
  );
  if (typeof tail === "string") return tail;
  const end = [...start.slice(0, levels.length - endTokens.length), ...tail];
  if (compareLevels(start, end) >= 0)
    return "the end of a range must come after its start";
  return { start, end };
}

function parseItems(
  sourceId: string,
  scheme: Scheme,
  text: string,
  whole: string,
  options?: PassagesOptions,
): AddressItem[] {
  const works = worksOf(scheme, options);
  const named = namesWork(scheme);
  const items: AddressItem[] = [];
  let current: WorkDef | undefined = named ? undefined : works[0];
  for (const itemText of text.split(LIST_SEPARATOR)) {
    if (itemText === "" || itemText !== itemText.trim()) {
      fail(
        sourceId,
        whole,
        `the items of a list are separated by "${LIST_SEPARATOR}"`,
      );
    }
    let locator = itemText;
    if (named) {
      const space = itemText.indexOf(" ");
      const word = space < 0 ? itemText : itemText.slice(0, space);
      const work = works.find((w) => w.id === word);
      if (work !== undefined) {
        if (space < 0)
          fail(
            sourceId,
            whole,
            `"${word}" names the work; the passage is missing`,
          );
        current = work;
        locator = itemText.slice(space + 1);
      } else if (current === undefined) {
        const what = scheme.worksFrom === "volumes" ? "a volume" : "a work";
        fail(
          sourceId,
          whole,
          `it must start with ${what} (${works
            .slice(0, 6)
            .map((w) => w.id)
            .join(", ")}${works.length > 6 ? ", …" : ""})`,
        );
      }
    }
    if (current === undefined) fail(sourceId, whole, "the source has no works");
    const parsed = parseLocator(locator, current, scheme);
    if (typeof parsed === "string") fail(sourceId, whole, parsed);
    const item: AddressItem = {
      work: named ? current.id : null,
      start: parsed.start,
      end: parsed.end,
    };
    if (parsed.part !== undefined) item.part = parsed.part;
    items.push(item);
  }
  return items;
}

/**
 * Reads an address in its canonical form, e.g. `parseAddress("hesiod",
 * "theogony 453–506")`. Throws a `PassagesError` that says what is wrong.
 */
export function parseAddress(
  sourceId: string,
  text: string,
  options?: PassagesOptions,
): Address {
  const scheme = schemeOf(sourceId, options);
  if (text === "" || text !== text.trim()) {
    fail(sourceId, text, "it is empty or has spaces at its ends");
  }
  if (text !== text.normalize("NFC"))
    fail(sourceId, text, "it is not in Unicode form NFC");
  if (/\s\s|[^\S ]/.test(text))
    fail(sourceId, text, "words are separated by one space");
  if (scheme.delegates === "sources") {
    const space = text.indexOf(" ");
    const via = space < 0 ? text : text.slice(0, space);
    const target = loadSchemes(options).schemes.find((s) => s.source === via);
    if (target === undefined || target.original === undefined) {
      const allowed = loadSchemes(options)
        .schemes.filter((s) => s.original !== undefined)
        .map((s) => s.source);
      fail(
        sourceId,
        text,
        `it must start with the source whose original text is meant (${allowed.join(", ")})`,
      );
    }
    if (space < 0) fail(sourceId, text, "the passage is missing");
    return {
      source: sourceId,
      via,
      items: parseItems(sourceId, target, text.slice(space + 1), text, options),
    };
  }
  return {
    source: sourceId,
    items: parseItems(sourceId, scheme, text, text, options),
  };
}

export type ParseResult =
  { ok: true; address: Address } | { ok: false; message: string };

/** Like `parseAddress`, but reports a bad address instead of throwing. */
export function tryParseAddress(
  sourceId: string,
  text: string,
  options?: PassagesOptions,
): ParseResult {
  try {
    return { ok: true, address: parseAddress(sourceId, text, options) };
  } catch (error) {
    if (error instanceof PassagesError)
      return { ok: false, message: error.message };
    throw error;
  }
}

function canonicalLocator(item: AddressItem, levels: LevelDef[]): string {
  if (item.part !== undefined) return item.part;
  const last = levels[levels.length - 1];
  if (last?.type === "entry") return String(item.start[0] ?? "");
  if (last?.type === "page") {
    const upper = item.start.slice(0, -1).join(".");
    const page = String(item.start[item.start.length - 1] ?? "");
    const endPage =
      item.end === null
        ? ""
        : `${RANGE_SIGN}${String(item.end[item.end.length - 1] ?? "")}`;
    return `${upper === "" ? "" : `${upper} `}${PAGE_MARK}${page}${endPage}`;
  }
  const start = item.start.join(".");
  if (item.end === null) return start;
  let same = 0;
  while (same < item.start.length - 1 && item.start[same] === item.end[same])
    same++;
  return `${start}${RANGE_SIGN}${item.end.slice(same).join(".")}`;
}

function workOfItem(
  works: WorkDef[],
  item: AddressItem,
  sourceId: string,
): WorkDef {
  const work =
    item.work === null ? works[0] : works.find((w) => w.id === item.work);
  if (work === undefined) {
    throw new PassagesError(`${sourceId}: unknown work "${String(item.work)}"`);
  }
  return work;
}

/** The scheme whose works and levels the items of an address follow. */
function itemScheme(address: Address, options?: PassagesOptions): Scheme {
  return schemeOf(address.via ?? address.source, options);
}

/** The canonical form of an address: what `parseAddress` reads. */
export function canonicalAddress(
  address: Address,
  options?: PassagesOptions,
): string {
  const scheme = itemScheme(address, options);
  const works = worksOf(scheme, options);
  let previous: string | null = null;
  const parts = address.items.map((item) => {
    const work = workOfItem(works, item, address.source);
    const locator = canonicalLocator(item, work.levels);
    const named = item.work !== null && item.work !== previous;
    previous = item.work;
    return named ? `${work.id} ${locator}` : locator;
  });
  const text = parts.join(LIST_SEPARATOR);
  return address.via === undefined ? text : `${address.via} ${text}`;
}

function nameIn(names: Record<string, string>, lang: string): string {
  return names[lang] ?? names["en"] ?? "";
}

function displayLocator(
  item: AddressItem,
  work: WorkDef,
  lang: string,
  file: SchemesFile,
  partTitle: string | null,
): { text: string; dotted: boolean } {
  const levels = work.levels;
  if (item.part !== undefined)
    return { text: partTitle ?? item.part, dotted: false };
  const last = levels[levels.length - 1];
  if (last?.type === "entry") {
    return {
      text: `${nameIn(file.entryMarks, lang)} ${String(item.start[0] ?? "")}`,
      dotted: false,
    };
  }
  const labelled = levels.some(
    (l) => l.type === "page" || l.label !== undefined,
  );
  if (!labelled) return { text: canonicalLocator(item, levels), dotted: true };

  const marks = file.pageMarks[lang] ?? file.pageMarks["en"] ?? ["p.", "pp."];
  const one = (
    values: LevelValue[],
    from: number,
    range: LevelValue | null,
  ): string =>
    values
      .slice(from)
      .map((value, offset) => {
        const i = from + offset;
        const level = levels[i];
        const isLast = i === values.length - 1;
        const span =
          isLast && range !== null
            ? `${String(value)}${RANGE_SIGN}${String(range)}`
            : String(value);
        if (level?.type === "page")
          return `${isLast && range !== null ? marks[1] : marks[0]} ${span}`;
        const label =
          level?.label === undefined ? "" : nameIn(level.label, lang);
        return label === "" ? span : `${label} ${span}`;
      })
      .join(", ");
  if (item.end === null)
    return { text: one(item.start, 0, null), dotted: false };
  const lastAt = item.start.length - 1;
  const samePrefix = item.start
    .slice(0, lastAt)
    .every((v, i) => v === item.end?.[i]);
  if (samePrefix) {
    return {
      text: one(item.start, 0, item.end[lastAt] ?? null),
      dotted: false,
    };
  }
  return {
    text: `${one(item.start, 0, null)} ${RANGE_SIGN} ${one(item.end, 0, null)}`,
    dotted: false,
  };
}

/**
 * The form of an address shown to readers, in English (`en`) or Polish
 * (`pl`): the name of the work and the passage, e.g. "Theogony 453–506" or
 * "Odyseja, pieśń 11, s. 284". The author and the translator are not part of
 * it; they come from SOURCES.md and from `resolve`.
 */
export function formatAddress(
  sourceId: string,
  address: Address,
  lang: string,
  options?: PassagesOptions,
): string {
  if (address.source !== sourceId) {
    throw new PassagesError(
      `the address belongs to "${address.source}", not to "${sourceId}"`,
    );
  }
  const file = loadSchemes(options);
  const scheme = itemScheme(address, options);
  const works = worksOf(scheme, options);
  let previous: string | null | undefined;
  const parts = address.items.map((item) => {
    const work = workOfItem(works, item, sourceId);
    let partTitle: string | null = null;
    if (item.part !== undefined && item.work !== null) {
      const part = loadIndex(item.work, options)?.parts.find(
        (p) => p.id === item.part,
      );
      partTitle = part?.title ?? null;
    }
    const locator = displayLocator(item, work, lang, file, partTitle);
    const named = previous === undefined || item.work !== previous;
    previous = item.work;
    if (!named) return locator.text;
    return `${nameIn(work.names, lang)}${locator.dotted ? " " : ", "}${locator.text}`;
  });
  const text = parts.join(LIST_SEPARATOR);
  if (address.via === undefined) return text;
  const note = file.originalNotes[scheme.original ?? ""];
  return note === undefined ? text : `${text} (${nameIn(note, lang)})`;
}

// ---------------------------------------------------------------------------
// The page index of a volume

/** Scan pages `from`–`to` carry the printed numbers `first`, `first` + 1, … */
export interface PrintedRun {
  from: number;
  to: number;
  first: number;
  style: "arabic" | "roman";
}

export type PartKind = "text" | "notes" | "other";

export interface IndexPart {
  /** Unique in the volume; `edition-notes` addresses can name it. */
  id: string;
  /**
   * `text`: the work itself. `notes`: what the edition adds (introduction,
   * arguments, notes, essays, indexes), cited as `edition-notes`. `other`:
   * title pages, lists of subscribers, library stamps.
   */
  kind: PartKind;
  /** The heading of the part, in the language of the book. */
  title: string;
  /** First and last scan page. */
  pages: [number, number];
  /** For notes: preface, argument, notes, essay, index… */
  role?: string;
  /** Who wrote the part (a key of `people`). */
  by?: string;
  /** For notes about one division of the work: that division. */
  about?: number[];

  // Text parts:
  source?: string;
  /** The work, when the source's scheme has several. */
  work?: string;
  /** The levels that are the same for the whole part, e.g. `[1]` for book 1. */
  division?: number[];
  /** `original`: the Greek, Latin or Old Norse text of a two-language volume. */
  side?: "translation" | "original";
  /** Who translated the part (a key of `people`). */
  translator?: string;
  /**
   * One entry per scan page that holds text of the part: the scan page, then
   * the first and the last passage on it, each written with the levels below
   * `division` (for book and line: `[page, first line, last line]`).
   */
  spans?: number[][];
  /**
   * Scan pages whose first number was not read from the page itself but
   * follows from counting the lines since the nearest page where it was read;
   * the count agrees with the numbers read before and after.
   */
  counted?: number[];
  /**
   * Scan pages where the count and the printed numbers disagree: their
   * ranges may be off by up to `maxError`.
   */
  estimated?: number[];
  maxError?: number;
  /**
   * Where the numbering printed in the book does not run on: `[scan page,
   * step]`, the page starting `step` lines later (if negative: earlier) than
   * the page before it ends. After a step back some numbers stand for two
   * lines, on two pages; a jump ahead leaves numbers that no line carries.
   */
  breaks?: number[][];
  /** Dictionary entries: headword → the scan pages the entry stands on. */
  entries?: Record<string, number[]>;
  /** True if `entries` lists only some of the entries of these pages. */
  partial?: boolean;
}

export interface VolumeIndex {
  format: number;
  volume: string;
  /**
   * The text the index was built from: checksum of `text.txt` and number of
   * scan pages. Null for a volume without recognised text, indexed by hand.
   */
  text: { sha256: string; pages: number } | null;
  /** The number of scan pages of the volume. */
  pageCount: number;
  /** The printed page numbers, as runs. Pages outside every run have none. */
  printed: PrintedRun[];
  /** Names of translators and authors, by key. */
  people: Record<string, string>;
  parts: IndexPart[];
}

function isWhole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function wholeList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(isWhole);
}

/** Checks the shape of a parsed index. `file` is used in messages. */
export function parseIndex(value: unknown, file: string): VolumeIndex {
  const bad = (what: string): never => {
    throw new PassagesError(`${file}: ${what}`);
  };
  if (!isRecord(value) || value["format"] !== INDEX_FORMAT) {
    return bad(`expected an object with "format": ${INDEX_FORMAT}`);
  }
  if (
    typeof value["volume"] !== "string" ||
    !VOLUME_ID_PATTERN.test(value["volume"])
  ) {
    return bad(`"volume" is missing or badly formed`);
  }
  if (!isWhole(value["pageCount"]))
    return bad(`"pageCount" must be a whole number`);
  const text = value["text"];
  if (
    text !== null &&
    !(
      isRecord(text) &&
      typeof text["sha256"] === "string" &&
      isWhole(text["pages"])
    )
  ) {
    return bad(`"text" must be null or {"sha256", "pages"}`);
  }
  if (!Array.isArray(value["printed"])) return bad(`"printed" must be a list`);
  const printed = value["printed"].map((run: unknown, i): PrintedRun => {
    const style = isRecord(run) ? run["style"] : undefined;
    if (
      !isRecord(run) ||
      !isWhole(run["from"]) ||
      !isWhole(run["to"]) ||
      !isWhole(run["first"]) ||
      (style !== "arabic" && style !== "roman")
    ) {
      return bad(
        `printed run ${i + 1} must be {"from", "to", "first", "style"}`,
      );
    }
    return { from: run["from"], to: run["to"], first: run["first"], style };
  });
  if (!stringMap(value["people"]))
    return bad(`"people" must map keys to names`);
  if (!Array.isArray(value["parts"])) return bad(`"parts" must be a list`);
  const parts = value["parts"].map((raw, i) => {
    if (
      !isRecord(raw) ||
      typeof raw["id"] !== "string" ||
      !SLUG.test(raw["id"])
    ) {
      return bad(
        `part ${i + 1} needs an "id" of lower-case words joined by hyphens`,
      );
    }
    const at = `part "${raw["id"]}"`;
    const kind = raw["kind"];
    if (kind !== "text" && kind !== "notes" && kind !== "other") {
      return bad(`${at}: "kind" must be "text", "notes" or "other"`);
    }
    if (typeof raw["title"] !== "string")
      return bad(`${at}: "title" is missing`);
    const pages = raw["pages"];
    if (!wholeList(pages) || pages.length !== 2) {
      return bad(`${at}: "pages" must be [first, last]`);
    }
    const part: IndexPart = {
      id: raw["id"],
      kind,
      title: raw["title"],
      pages: [pages[0] ?? 0, pages[1] ?? 0],
    };
    for (const key of ["role", "by", "source", "work", "translator"] as const) {
      const field = raw[key];
      if (field === undefined) continue;
      if (typeof field !== "string") return bad(`${at}: "${key}" must be text`);
      part[key] = field;
    }
    for (const key of ["about", "division", "counted", "estimated"] as const) {
      const field = raw[key];
      if (field === undefined) continue;
      if (!wholeList(field))
        return bad(`${at}: "${key}" must be a list of whole numbers`);
      part[key] = field;
    }
    if (raw["side"] !== undefined) {
      if (raw["side"] !== "translation" && raw["side"] !== "original") {
        return bad(`${at}: "side" must be "translation" or "original"`);
      }
      part.side = raw["side"];
    }
    if (raw["maxError"] !== undefined) {
      if (!isWhole(raw["maxError"]))
        return bad(`${at}: "maxError" must be a whole number`);
      part.maxError = raw["maxError"];
    }
    if (raw["breaks"] !== undefined) {
      const breaks = raw["breaks"];
      if (
        !Array.isArray(breaks) ||
        !breaks.every(
          (b) => Array.isArray(b) && b.every((n) => Number.isInteger(n)),
        )
      ) {
        return bad(`${at}: "breaks" must be a list of [scan page, step]`);
      }
      part.breaks = breaks;
    }
    if (raw["spans"] !== undefined) {
      const spans = raw["spans"];
      if (!Array.isArray(spans) || !spans.every(wholeList)) {
        return bad(`${at}: "spans" must be a list of lists of whole numbers`);
      }
      part.spans = spans;
    }
    if (raw["entries"] !== undefined) {
      const entries = raw["entries"];
      if (!isRecord(entries) || !Object.values(entries).every(wholeList)) {
        return bad(
          `${at}: "entries" must map headwords to lists of scan pages`,
        );
      }
      part.entries = entries as Record<string, number[]>;
    }
    if (raw["partial"] === true) part.partial = true;
    if (kind === "text" && part.source === undefined) {
      return bad(`${at}: a text part needs its "source"`);
    }
    return part;
  });
  return {
    format: INDEX_FORMAT,
    volume: value["volume"],
    text:
      text === null
        ? null
        : { sha256: text["sha256"] as string, pages: text["pages"] as number },
    pageCount: value["pageCount"],
    printed,
    people: value["people"],
    parts,
  };
}

export function indexPath(volumeId: string, options?: PassagesOptions): string {
  return join(rootOf(options), INDEX_FOLDER, `${volumeId}.json`);
}

const indexCache = new Map<string, VolumeIndex | null>();

/**
 * Reads the page index of a volume; null if the volume has none. Throws if
 * the index was built from another text than the one in the library (it is
 * stale: build it again).
 */
export function loadIndex(
  volumeId: string,
  options?: PassagesOptions,
): VolumeIndex | null {
  const path = indexPath(volumeId, options);
  const key = `${path}\n${options?.libraryRoot ?? ""}`;
  const cached = indexCache.get(key);
  if (cached !== undefined) return cached;
  let index: VolumeIndex | null = null;
  if (VOLUME_ID_PATTERN.test(volumeId) && existsSync(path)) {
    index = parseIndex(readJson(path), path);
    if (index.volume !== volumeId) {
      throw new PassagesError(
        `${path}: the index is of volume "${index.volume}"`,
      );
    }
    const library =
      options?.libraryRoot === undefined
        ? undefined
        : { root: options.libraryRoot };
    const stored = listVolumes(library).find((v) => v.id === volumeId);
    const sha = stored?.files[TEXT_NAME]?.sha256;
    // An index written by hand ("text": null) does not depend on the text.
    if (
      stored !== undefined &&
      index.text !== null &&
      index.text.sha256 !== sha
    ) {
      throw new PassagesError(
        `${path}: the index is stale: it was not built from the ${TEXT_NAME} that is in the library now (run "node tools/sources/passages.ts build ${volumeId}")`,
      );
    }
  }
  indexCache.set(key, index);
  return index;
}

/** The printed number of a scan page, or null: "284", "xxii". */
export function printedOf(index: VolumeIndex, page: number): string | null {
  for (const run of index.printed) {
    if (page >= run.from && page <= run.to) {
      const number = run.first + (page - run.from);
      return run.style === "roman" ? toRoman(number) : String(number);
    }
  }
  return null;
}

/** The scan pages that carry a printed page number (usually one). */
export function scanPagesOfPrinted(
  index: VolumeIndex,
  printed: LevelValue,
): number[] {
  const style = typeof printed === "number" ? "arabic" : "roman";
  const number = typeof printed === "number" ? printed : fromRoman(printed);
  if (number === null) return [];
  const pages: number[] = [];
  for (const run of index.printed) {
    const page = run.from + (number - run.first);
    if (run.style === style && page >= run.from && page <= run.to)
      pages.push(page);
  }
  return pages;
}

// ---------------------------------------------------------------------------
// Resolving an address

export interface Place {
  volume: string;
  /** Scan page index. */
  page: number;
  /** The printed number of that page, or null. */
  printed: string | null;
  /** The part of the volume the page belongs to. */
  part: string;
  /** What the page holds of the work, as a canonical address; null for notes. */
  holds: string | null;
  /**
   * True if the page's range is an estimate (see `IndexPart.estimated`): the
   * passage may stand on the page before or after.
   */
  approximate: boolean;
  /** The translator of the part, by name, where the index records one. */
  translator?: string;
}

export interface ItemResolution {
  /** The item, in canonical form. */
  item: string;
  places: Place[];
}

export interface Resolution {
  /**
   * `found`: every item was found. `not-found`: all volumes of the source
   * are indexed and an item is in none of them. `not-indexed`: an item was
   * not found and a volume that may hold it has no index.
   */
  status: "found" | "not-found" | "not-indexed";
  items: ItemResolution[];
  /** Volumes of the source that have no index. */
  notIndexed: string[];
  message: string;
}

function levelsOfSpan(
  part: IndexPart,
  span: number[],
  depth: number,
): [number[], number[]] | null {
  if (span.length !== 1 + 2 * depth) return null;
  const division = part.division ?? [];
  return [
    [...division, ...span.slice(1, 1 + depth)],
    [...division, ...span.slice(1 + depth)],
  ];
}

function itemText(
  scheme: Scheme,
  item: AddressItem,
  options?: PassagesOptions,
): string {
  const work = workOfItem(worksOf(scheme, options), item, scheme.source);
  const locator = canonicalLocator(item, work.levels);
  return item.work === null ? locator : `${work.id} ${locator}`;
}

function holdsText(
  scheme: Scheme,
  part: IndexPart,
  from: number[],
  to: number[],
  options?: PassagesOptions,
): string {
  const item: AddressItem = {
    work: namesWork(scheme) ? (part.work ?? scheme.works[0]?.id ?? null) : null,
    start: from,
    end: compareLevels(from, to) === 0 ? null : to,
  };
  return itemText(scheme, item, options);
}

function placesInVolume(
  index: VolumeIndex,
  scheme: Scheme,
  side: "translation" | "original",
  item: AddressItem,
  widen: boolean,
  options?: PassagesOptions,
): Place[] {
  const work = workOfItem(worksOf(scheme, options), item, scheme.source);
  const places: Place[] = [];
  const wantedWork = scheme.works.length === 1 ? undefined : work.id;
  for (const part of index.parts) {
    if (part.kind !== "text" || part.source !== scheme.source) continue;
    if ((part.side ?? "translation") !== side) continue;
    if (part.work !== wantedWork) continue;
    const translator =
      part.translator === undefined
        ? undefined
        : (index.people[part.translator] ?? part.translator);
    const place = (
      page: number,
      holds: string | null,
      approximate: boolean,
    ): Place => ({
      volume: index.volume,
      page,
      printed: printedOf(index, page),
      part: part.id,
      holds,
      approximate,
      ...(translator === undefined ? {} : { translator }),
    });
    if (work.levels[0]?.type === "entry") {
      const wanted = String(item.start[0] ?? "").toLowerCase();
      for (const [headword, pages] of Object.entries(part.entries ?? {})) {
        if (headword.toLowerCase() !== wanted) continue;
        for (const page of pages) places.push(place(page, headword, false));
      }
      continue;
    }
    const depth = work.levels.length - (part.division?.length ?? 0);
    const start = item.start;
    const end = item.end ?? item.start;
    for (const span of part.spans ?? []) {
      const range = levelsOfSpan(part, span, depth);
      const page = span[0];
      if (range === null || page === undefined) continue;
      const [from, to] = range;
      const estimated = part.estimated?.includes(page) === true;
      let [low, high] = [from, to];
      if (widen && estimated && part.maxError !== undefined) {
        const lastAt = from.length - 1;
        low = [
          ...from.slice(0, lastAt),
          Math.max(0, (from[lastAt] ?? 0) - part.maxError),
        ];
        high = [...to.slice(0, lastAt), (to[lastAt] ?? 0) + part.maxError];
      }
      if (compareLevels(low, end) <= 0 && compareLevels(start, high) <= 0) {
        places.push(
          place(page, holdsText(scheme, part, from, to, options), estimated),
        );
      }
    }
  }
  return places;
}

/**
 * What the breaks in the printed numbering of a volume mean for an item:
 * numbers that stand for two lines, or numbers that no line carries.
 */
function breakNotes(
  index: VolumeIndex,
  scheme: Scheme,
  side: "translation" | "original",
  item: AddressItem,
  options?: PassagesOptions,
): string[] {
  const work = workOfItem(worksOf(scheme, options), item, scheme.source);
  const notes: string[] = [];
  for (const part of index.parts) {
    if (
      part.kind !== "text" ||
      part.source !== scheme.source ||
      part.breaks === undefined
    )
      continue;
    if ((part.side ?? "translation") !== side) continue;
    const division = part.division ?? [];
    if (work.levels.length - division.length !== 1) continue;
    const end = item.end ?? item.start;
    if (
      division.some((value, i) => item.start[i] !== value || end[i] !== value)
    )
      continue;
    const from = Number(item.start[division.length]);
    const to = Number(end[division.length]);
    const spans = part.spans ?? [];
    for (const [page, step] of part.breaks) {
      const at = spans.findIndex((span) => span[0] === page);
      const here = spans[at];
      const before = spans[at - 1];
      if (here === undefined || before === undefined || step === undefined)
        continue;
      const [first, last] = [here[1] ?? 0, before[2] ?? 0];
      const prefix = division.length > 0 ? `${division.join(".")}.` : "";
      if (step < 0 && from <= last && to >= first) {
        notes.push(
          `the numbering printed in ${index.volume} steps back at scan page ${page}: ${prefix}${first}${RANGE_SIGN}${last} stand for two lines each, on scan pages ${before[0] ?? "?"} and ${page}`,
        );
      }
      if (step > 0 && from < first && to > last) {
        notes.push(
          `the numbering printed in ${index.volume} jumps from ${prefix}${last} (scan page ${before[0] ?? "?"}) to ${prefix}${first} (scan page ${page}): no line carries the numbers between`,
        );
      }
    }
  }
  return notes;
}

function notesPlaces(
  index: VolumeIndex,
  item: AddressItem,
): { places: Place[]; reason: string | null } {
  const notesParts = index.parts.filter((p) => p.kind === "notes");
  const place = (page: number, part: IndexPart): Place => ({
    volume: index.volume,
    page,
    printed: printedOf(index, page),
    part: part.id,
    holds: null,
    approximate: false,
    ...(part.by === undefined
      ? {}
      : { translator: index.people[part.by] ?? part.by }),
  });
  if (item.part !== undefined) {
    const part = index.parts.find((p) => p.id === item.part);
    if (part === undefined) {
      return {
        places: [],
        reason: `volume ${index.volume} has no part "${item.part}"`,
      };
    }
    if (part.kind !== "notes") {
      return {
        places: [],
        reason: `part "${part.id}" of ${index.volume} is not an introduction or notes`,
      };
    }
    const pages: Place[] = [];
    for (let page = part.pages[0]; page <= part.pages[1]; page++)
      pages.push(place(page, part));
    return { places: pages, reason: null };
  }
  const first = item.start[0];
  const last = item.end?.[0] ?? first;
  if (first === undefined || last === undefined)
    return { places: [], reason: "the page is missing" };
  const scanPages = new Set<number>();
  const firstPages = scanPagesOfPrinted(index, first);
  const lastPages = scanPagesOfPrinted(index, last);
  for (const from of firstPages) {
    const to = lastPages.find((p) => p >= from);
    if (to === undefined) continue;
    for (let page = from; page <= to; page++) scanPages.add(page);
  }
  if (scanPages.size === 0) {
    return {
      places: [],
      reason: `volume ${index.volume} has no printed page ${String(first)}${item.end === null ? "" : `${RANGE_SIGN}${String(last)}`}`,
    };
  }
  const places: Place[] = [];
  for (const page of [...scanPages].sort((a, b) => a - b)) {
    const part = notesParts.find(
      (p) => page >= p.pages[0] && page <= p.pages[1],
    );
    if (part !== undefined) places.push(place(page, part));
  }
  if (places.length === 0) {
    return {
      places,
      reason: `printed page ${String(first)} of ${index.volume} is not part of an introduction or notes`,
    };
  }
  return { places, reason: null };
}

interface Lookup {
  scheme: Scheme;
  side: "translation" | "original";
  /** The volumes that may hold the passage. */
  volumes: string[];
}

function lookupOf(address: Address, options?: PassagesOptions): Lookup {
  const scheme = itemScheme(address, options);
  const volumes = knownVolumes(options)
    .filter((v) => v.sources.includes(scheme.source))
    .map((v) => v.id);
  return {
    scheme,
    side: address.via === undefined ? "translation" : "original",
    volumes,
  };
}

function resolveAddress(
  address: Address,
  onlyVolume: string | null,
  widen: boolean,
  options?: PassagesOptions,
): Resolution {
  const top = schemeOf(address.source, options);
  const { scheme, side, volumes } = lookupOf(address, options);
  const notIndexed = new Set<string>();
  const reasons: string[] = [];
  const breaks: string[] = [];
  const items: ItemResolution[] = [];
  for (const item of address.items) {
    let places: Place[] = [];
    if (top.worksFrom === "volumes") {
      const volume = item.work ?? "";
      if (onlyVolume === null || onlyVolume === volume) {
        const index = loadIndex(volume, options);
        if (index === null) {
          notIndexed.add(volume);
        } else {
          const found = notesPlaces(index, item);
          places = found.places;
          if (found.reason !== null) reasons.push(found.reason);
        }
      }
    } else {
      for (const volume of volumes) {
        if (onlyVolume !== null && onlyVolume !== volume) continue;
        const index = loadIndex(volume, options);
        if (index === null) {
          notIndexed.add(volume);
          continue;
        }
        places.push(
          ...placesInVolume(index, scheme, side, item, widen, options),
        );
        breaks.push(...breakNotes(index, scheme, side, item, options));
      }
    }
    items.push({ item: itemText(scheme, item, options), places });
  }
  const missing = items.filter((i) => i.places.length === 0);
  const missingVolumes = [...notIndexed];
  let status: Resolution["status"] = "found";
  let message = "found";
  if (missing.length > 0) {
    const what = missing.map((i) => i.item).join(LIST_SEPARATOR);
    if (missingVolumes.length > 0) {
      status = "not-indexed";
      message = `not indexed: ${what} was not found, and ${missingVolumes.join(", ")} ${missingVolumes.length === 1 ? "has" : "have"} no page index`;
    } else {
      status = "not-found";
      message =
        reasons.length > 0
          ? reasons.join("; ")
          : `not found: the indexed volumes of ${scheme.source} (${volumes.join(", ") || "none"}) do not hold ${what}`;
    }
  }
  if (breaks.length > 0)
    message = `${message}; ${[...new Set(breaks)].join("; ")}`;
  return { status, items, notIndexed: missingVolumes, message };
}

/**
 * Finds the volume and the scan pages on which a passage sits. `address` is
 * a parsed address or its canonical text.
 */
export function resolve(
  sourceId: string,
  address: Address | string,
  options?: PassagesOptions,
): Resolution {
  const parsed =
    typeof address === "string"
      ? parseAddress(sourceId, address, options)
      : address;
  if (parsed.source !== sourceId) {
    throw new PassagesError(
      `the address belongs to "${parsed.source}", not to "${sourceId}"`,
    );
  }
  return resolveAddress(parsed, null, false, options);
}

// ---------------------------------------------------------------------------
// What is on a page

export interface PageAddress {
  source: string;
  /** Canonical address of what the page holds. */
  address: string;
  part: string;
  approximate: boolean;
  translator?: string;
}

export interface PageInfo {
  volume: string;
  page: number;
  printed: string | null;
  /** The parts of the volume the page lies in. Empty: a page outside every part. */
  parts: Pick<IndexPart, "id" | "kind" | "title" | "role">[];
  addresses: PageAddress[];
}

/**
 * The addresses that sit on a scan page: the passage of the work, and the
 * `edition-notes` address if the page belongs to an introduction or notes.
 * Null if the volume has no index.
 */
export function addressesOnPage(
  volumeId: string,
  page: number,
  options?: PassagesOptions,
): PageInfo | null {
  const index = loadIndex(volumeId, options);
  if (index === null) return null;
  if (!Number.isInteger(page) || page < 0 || page >= index.pageCount) {
    throw new PassagesError(
      `${volumeId} has no scan page ${page} (it has pages 0 to ${index.pageCount - 1})`,
    );
  }
  const printed = printedOf(index, page);
  const info: PageInfo = {
    volume: volumeId,
    page,
    printed,
    parts: [],
    addresses: [],
  };
  const schemes = loadSchemes(options);
  const originals = schemes.schemes.find((s) => s.delegates === "sources");
  const notes = schemes.schemes.find((s) => s.worksFrom === "volumes");
  for (const part of index.parts) {
    if (page < part.pages[0] || page > part.pages[1]) continue;
    const translator =
      part.translator === undefined
        ? undefined
        : (index.people[part.translator] ?? part.translator);
    const extra = translator === undefined ? {} : { translator };
    if (part.kind === "text" && part.source !== undefined) {
      const scheme = schemeOf(part.source, options);
      const original = (part.side ?? "translation") === "original";
      const source = original
        ? (originals?.source ?? part.source)
        : part.source;
      const prefix = original ? `${part.source} ` : "";
      const work =
        scheme.works.find((w) => w.id === part.work) ?? scheme.works[0];
      if (work === undefined) continue;
      let found = false;
      const depth = work.levels.length - (part.division?.length ?? 0);
      for (const span of part.spans ?? []) {
        if (span[0] !== page) continue;
        const range = levelsOfSpan(part, span, depth);
        if (range === null) continue;
        found = true;
        info.addresses.push({
          source,
          address: `${prefix}${holdsText(scheme, part, range[0], range[1], options)}`,
          part: part.id,
          approximate: part.estimated?.includes(page) === true,
          ...extra,
        });
      }
      for (const [headword, pages] of Object.entries(part.entries ?? {})) {
        if (!pages.includes(page)) continue;
        found = true;
        info.addresses.push({
          source,
          address: `${prefix}${headword}`,
          part: part.id,
          approximate: false,
          ...extra,
        });
      }
      // A page inside the part that holds none of its text: a plate, a blank
      // page, or the facing page of the other language.
      if (!found) continue;
    } else if (part.kind === "notes" && notes !== undefined) {
      const by =
        part.by === undefined
          ? {}
          : { translator: index.people[part.by] ?? part.by };
      info.addresses.push({
        source: notes.source,
        address:
          printed === null
            ? `${volumeId} ${part.id}`
            : `${volumeId} ${PAGE_MARK}${printed}`,
        part: part.id,
        approximate: false,
        ...by,
      });
    }
    info.parts.push({
      id: part.id,
      kind: part.kind,
      title: part.title,
      ...(part.role === undefined ? {} : { role: part.role }),
    });
  }
  return info;
}

// ---------------------------------------------------------------------------
// Checking a citation

export interface Citation {
  /** Source ID of SOURCES.md. */
  source: string;
  /** The passage, in the canonical form of the source's scheme. */
  passage: string;
  /** The volume the citation points to. */
  volume: string;
  /** The scan page the citation points to. */
  page: number;
}

export interface CitationCheck {
  /**
   * `ok`: the passage sits on that page. `mismatch`: it does not; the message
   * says where it is. `invalid`: the passage is not a valid address of the
   * source. `unchecked`: the volume has no page index.
   */
  status: "ok" | "mismatch" | "invalid" | "unchecked";
  message: string;
  /** With `ok`: the page's range is an estimate, so the check is weaker. */
  approximate?: boolean;
  /** With `mismatch`: where the passage is, if it was found. */
  places?: Place[];
}

function describePlaces(places: Place[]): string {
  const byVolume = new Map<string, Place[]>();
  for (const place of places) {
    byVolume.set(place.volume, [...(byVolume.get(place.volume) ?? []), place]);
  }
  return [...byVolume]
    .map(([volume, list]) => {
      const pages = list.map(
        (p) =>
          `${p.page}${p.printed === null ? "" : ` (printed ${p.printed})`}`,
      );
      return `scan page${pages.length === 1 ? "" : "s"} ${pages.join(", ")} of ${volume}`;
    })
    .join(" and ");
}

/**
 * Checks that a cited passage sits on the cited scan page of the cited
 * volume. A citation whose volume has no index yet cannot be checked, and
 * the answer says so.
 */
export function checkCitation(
  citation: Citation,
  options?: PassagesOptions,
): CitationCheck {
  const { source, passage, volume, page } = citation;
  const parsed = tryParseAddress(source, passage, options);
  if (!parsed.ok) return { status: "invalid", message: parsed.message };
  const address = parsed.address;
  const top = schemeOf(source, options);
  const { scheme, volumes } = lookupOf(address, options);
  const serving =
    top.worksFrom === "volumes"
      ? address.items.map((i) => i.work ?? "")
      : volumes;
  if (!knownVolumes(options).some((v) => v.id === volume)) {
    return {
      status: "mismatch",
      message: `"${volume}" is not a volume of the library or of the fetch plan`,
    };
  }
  if (!serving.includes(volume)) {
    return {
      status: "mismatch",
      message:
        top.worksFrom === "volumes"
          ? `the passage names ${serving.join(", ")}, the citation points to ${volume}`
          : `${volume} is not a volume of ${scheme.source} (its volumes: ${volumes.join(", ") || "none"})`,
    };
  }
  const index = loadIndex(volume, options);
  if (index === null) {
    return {
      status: "unchecked",
      message: `cannot be checked: volume ${volume} is not indexed`,
    };
  }
  if (!Number.isInteger(page) || page < 0 || page >= index.pageCount) {
    return {
      status: "mismatch",
      message: `${volume} has no scan page ${page} (it has pages 0 to ${index.pageCount - 1})`,
    };
  }
  const here = resolveAddress(address, volume, true, options);
  const places = here.items.flatMap((i) => i.places);
  const hit = places.find((p) => p.page === page);
  if (hit !== undefined) {
    const exact = resolveAddress(address, volume, false, options)
      .items.flatMap((i) => i.places)
      .some((p) => p.page === page);
    if (!hit.approximate && exact) return { status: "ok", message: "ok" };
    return {
      status: "ok",
      message: `ok, but the line numbers of scan page ${page} of ${volume} are an estimate: look at the page`,
      approximate: true,
    };
  }
  const info = addressesOnPage(volume, page, options);
  const holds =
    info?.addresses
      .map((a) => `${a.source} ${a.address}`)
      .join(LIST_SEPARATOR) ?? "";
  const pageHolds =
    holds === "" ? "which holds no indexed text" : `which holds ${holds}`;
  if (places.length > 0) {
    return {
      status: "mismatch",
      message: `${source} ${passage} sits on ${describePlaces(places)}, not on scan page ${page}, ${pageHolds}`,
      places,
    };
  }
  const everywhere = resolveAddress(address, null, false, options);
  const elsewhere = everywhere.items.flatMap((i) => i.places);
  if (elsewhere.length > 0) {
    return {
      status: "mismatch",
      message: `${source} ${passage} sits on ${describePlaces(elsewhere)}, not in ${volume}`,
      places: elsewhere,
    };
  }
  const entryPartial = index.parts.some(
    (p) =>
      p.kind === "text" && p.source === scheme.source && p.partial === true,
  );
  if (entryPartial) {
    return {
      status: "unchecked",
      message: `cannot be checked: the index of ${volume} lists only some entries, and "${passage}" is not among them`,
    };
  }
  return {
    status: "mismatch",
    message: `${source} ${passage} was not found in ${volume}: ${everywhere.status === "not-found" ? everywhere.message : `the index of ${volume} holds no such passage`}; scan page ${page} is a page ${pageHolds}`,
  };
}
