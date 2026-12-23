// Builds the page index of a volume (sources/passages/index/<volume>.json)
// from its stored text, and verifies the stored indexes.
//
//   sources/passages/profiles.json   what each volume contains and how its
//                                    pages are laid out (written by hand)
//   sources/passages/overrides.json  corrections where the recognition of a
//                                    page failed (written by hand, each one
//                                    justified by a page image)
//
// The build is deterministic: the same text, profile and overrides give the
// same index, byte for byte. `verifyPassages` fails when a stored index is
// not what the build gives now. The method is described for people in
// sources/PASSAGES.md.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { TEXT_NAME, listVolumes, loadVolume, stableJson } from "./library.ts";
import type { LibraryOptions, Page, Volume } from "./library.ts";
import {
  INDEX_FOLDER,
  INDEX_FORMAT,
  PASSAGES_ROOT,
  PassagesError,
  canonicalAddress,
  formatAddress,
  fromRoman,
  indexPath,
  knownVolumes,
  loadIndex,
  loadSchemes,
  parseAddress,
  parseIndex,
  printedOf,
  resolve,
} from "./passages.ts";
import type {
  IndexPart,
  PassagesOptions,
  PrintedRun,
  Scheme,
  VolumeIndex,
} from "./passages.ts";

export const PROFILES_NAME = "profiles.json";
export const OVERRIDES_NAME = "overrides.json";
export const PROFILES_FORMAT = 1;
export const OVERRIDES_FORMAT = 1;

// ---------------------------------------------------------------------------
// Profiles and overrides

/** A part of a volume that a person named: front matter, a preface, an essay. */
export interface ProfilePart {
  id: string;
  kind: "notes" | "other";
  title: string;
  pages: [number, number];
  role?: string;
  by?: string;
  /**
   * A word of the part's heading. The build fails unless it is found, letter
   * for letter or nearly so, at the top of the part's first page.
   */
  head?: string;
}

export interface TextProfile {
  source: string;
  /** The scan pages that hold the books: from the first to the last. */
  pages: [number, number];
  /** Number of the first and of the last book in the volume. */
  books: [number, number];
  /** Title of a book part; `{n}` is the number of the book. */
  bookTitle: string;
  /**
   * What stands between two books.
   * - `prose-after-gap`: a half title, then one page of prose (the argument).
   *   A book starts on the page after a prose page that follows a blank or
   *   nearly blank page.
   * - `prose`: one or more pages of prose (the argument), with no half title.
   * - `notes-head`: pages of notes, known by a word in their running head.
   */
  separator: "prose-after-gap" | "prose" | "notes-head";
  /**
   * Where the numbers of the address are printed.
   * - `running-head`: the head of each page gives a line number ("W. 256"):
   *   see `runningHead`.
   * - `margin`: every fifth (or `marginEvery`th) line has its number at the
   *   end of the line.
   * - `printed-page`: no line numbers; the address is book and printed page.
   */
  numbers: "running-head" | "margin" | "printed-page";
  marginEvery?: number;
  /**
   * For `running-head`: what the number in the head is. `first-line`: the
   * number of the first line of the page. `lines-before`: the number of
   * lines before the page, so the page starts one line later.
   */
  runningHead?: "first-line" | "lines-before";
  /** For `notes-head`: the word in the running head of the notes pages. */
  notesHead?: string;
  /**
   * For a volume with the original facing the translation: the language tag
   * of each side.
   */
  sides?: { translation: string; original: string };
  /** Who translated which books. */
  translators: { books: [number, number]; by: string }[];
  /** The prose pages before each book. `{n}` is the number of the book. */
  argument?: { title: string; by?: string };
  /** The notes after each book (`notes-head`). */
  notes?: { title: string; by?: string };
}

export interface VolumeProfile {
  parts: ProfilePart[];
  text?: TextProfile;
}

export interface ProfilesFile {
  format: number;
  /** Names of translators and authors, by key. */
  people: Record<string, string>;
  volumes: Record<string, VolumeProfile>;
}

export type PageClass = "E" | "S" | "V" | "P";

/**
 * One correction. `reason` says what the page shows; `seen` says what was
 * looked at (a page image and the day).
 */
export interface Override {
  volume: string;
  reason: string;
  seen: string;
  /** The scan page the correction is about (all kinds but `printed`). */
  page?: number;
  /** Sets the class of the page: empty, short, verse or prose. */
  class?: PageClass;
  /** Sets the number of the first line of the page. */
  firstLine?: number;
  /** Sets the number of lines of the work on the page. */
  lines?: number;
  /** Sets the printed numbers of a run of scan pages; `first: null`: none. */
  printed?: {
    from: number;
    to: number;
    first: number | null;
    style?: "arabic" | "roman";
  };
}

export interface OverridesFile {
  format: number;
  overrides: Override[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWhole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function pair(value: unknown): value is [number, number] {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [first, last]: unknown[] = value;
  return isWhole(first) && isWhole(last) && first <= last;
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

function parseProfilePart(raw: unknown, at: string): ProfilePart {
  if (!isRecord(raw) || typeof raw["id"] !== "string") {
    throw new PassagesError(`${at}: a part needs an "id"`);
  }
  const where = `${at}, part "${raw["id"]}"`;
  if (raw["kind"] !== "notes" && raw["kind"] !== "other") {
    throw new PassagesError(`${where}: "kind" must be "notes" or "other"`);
  }
  if (typeof raw["title"] !== "string" || raw["title"] === "") {
    throw new PassagesError(`${where}: "title" is missing`);
  }
  if (!pair(raw["pages"])) {
    throw new PassagesError(`${where}: "pages" must be [first, last]`);
  }
  const part: ProfilePart = {
    id: raw["id"],
    kind: raw["kind"],
    title: raw["title"],
    pages: raw["pages"],
  };
  for (const key of ["role", "by", "head"] as const) {
    const field = raw[key];
    if (field === undefined) continue;
    if (typeof field !== "string" || field === "") {
      throw new PassagesError(`${where}: "${key}" must be text`);
    }
    part[key] = field;
  }
  return part;
}

function parseTextProfile(raw: unknown, at: string): TextProfile {
  if (!isRecord(raw) || typeof raw["source"] !== "string") {
    throw new PassagesError(`${at}: "text" needs a "source"`);
  }
  if (!pair(raw["pages"]) || !pair(raw["books"])) {
    throw new PassagesError(
      `${at}: "text" needs "pages" and "books" as [first, last]`,
    );
  }
  if (typeof raw["bookTitle"] !== "string") {
    throw new PassagesError(`${at}: "text" needs a "bookTitle"`);
  }
  const separator = raw["separator"];
  if (
    separator !== "prose-after-gap" &&
    separator !== "prose" &&
    separator !== "notes-head"
  ) {
    throw new PassagesError(
      `${at}: unknown "separator" ${JSON.stringify(separator)}`,
    );
  }
  const numbers = raw["numbers"];
  if (
    numbers !== "running-head" &&
    numbers !== "margin" &&
    numbers !== "printed-page"
  ) {
    throw new PassagesError(
      `${at}: unknown "numbers" ${JSON.stringify(numbers)}`,
    );
  }
  const translators = raw["translators"];
  if (
    !Array.isArray(translators) ||
    !translators.every(
      (t) => isRecord(t) && pair(t["books"]) && typeof t["by"] === "string",
    )
  ) {
    throw new PassagesError(
      `${at}: "translators" must be a list of {"books": [first, last], "by"}`,
    );
  }
  const text: TextProfile = {
    source: raw["source"],
    pages: raw["pages"],
    books: raw["books"],
    bookTitle: raw["bookTitle"],
    separator,
    numbers,
    translators: translators as TextProfile["translators"],
  };
  if (raw["marginEvery"] !== undefined) {
    if (!isWhole(raw["marginEvery"]) || raw["marginEvery"] < 1) {
      throw new PassagesError(`${at}: "marginEvery" must be a whole number`);
    }
    text.marginEvery = raw["marginEvery"];
  }
  if (numbers === "running-head") {
    const gives = raw["runningHead"];
    if (gives !== "first-line" && gives !== "lines-before") {
      throw new PassagesError(
        `${at}: "running-head" numbers need "runningHead": "first-line" or "lines-before"`,
      );
    }
    text.runningHead = gives;
  }
  if (separator === "notes-head") {
    if (typeof raw["notesHead"] !== "string" || raw["notesHead"] === "") {
      throw new PassagesError(
        `${at}: the separator "notes-head" needs "notesHead"`,
      );
    }
    text.notesHead = raw["notesHead"];
  }
  const sides = raw["sides"];
  if (sides !== undefined) {
    if (
      !isRecord(sides) ||
      typeof sides["translation"] !== "string" ||
      typeof sides["original"] !== "string"
    ) {
      throw new PassagesError(
        `${at}: "sides" must be {"translation", "original"}`,
      );
    }
    text.sides = {
      translation: sides["translation"],
      original: sides["original"],
    };
  }
  for (const key of ["argument", "notes"] as const) {
    const field = raw[key];
    if (field === undefined) continue;
    if (!isRecord(field) || typeof field["title"] !== "string") {
      throw new PassagesError(`${at}: "${key}" must be {"title", "by"}`);
    }
    text[key] = {
      title: field["title"],
      ...(typeof field["by"] === "string" ? { by: field["by"] } : {}),
    };
  }
  return text;
}

export function parseProfiles(
  value: unknown,
  file: string = PROFILES_NAME,
): ProfilesFile {
  if (!isRecord(value) || value["format"] !== PROFILES_FORMAT) {
    throw new PassagesError(
      `${file}: expected an object with "format": ${PROFILES_FORMAT}`,
    );
  }
  const people = value["people"];
  if (
    !isRecord(people) ||
    !Object.values(people).every((n) => typeof n === "string")
  ) {
    throw new PassagesError(`${file}: "people" must map keys to names`);
  }
  if (!isRecord(value["volumes"])) {
    throw new PassagesError(
      `${file}: "volumes" must map volume ids to profiles`,
    );
  }
  const volumes: Record<string, VolumeProfile> = {};
  for (const [id, raw] of Object.entries(value["volumes"])) {
    const at = `${file}: volume "${id}"`;
    if (!isRecord(raw) || !Array.isArray(raw["parts"])) {
      throw new PassagesError(`${at}: "parts" must be a list`);
    }
    const profile: VolumeProfile = {
      parts: raw["parts"].map((p) => parseProfilePart(p, at)),
    };
    if (raw["text"] !== undefined)
      profile.text = parseTextProfile(raw["text"], at);
    volumes[id] = profile;
  }
  return {
    format: PROFILES_FORMAT,
    people: people as Record<string, string>,
    volumes,
  };
}

export function parseOverrides(
  value: unknown,
  file: string = OVERRIDES_NAME,
): OverridesFile {
  if (
    !isRecord(value) ||
    value["format"] !== OVERRIDES_FORMAT ||
    !Array.isArray(value["overrides"])
  ) {
    throw new PassagesError(
      `${file}: expected {"format": ${OVERRIDES_FORMAT}, "overrides": […]}`,
    );
  }
  const overrides = value["overrides"].map((raw, i) => {
    const at = `${file}: override ${i + 1}`;
    if (!isRecord(raw) || typeof raw["volume"] !== "string") {
      throw new PassagesError(`${at}: needs a "volume"`);
    }
    for (const key of ["reason", "seen"] as const) {
      if (typeof raw[key] !== "string" || raw[key].trim() === "") {
        throw new PassagesError(
          `${at}: "${key}" is missing: say what the page shows and what was looked at`,
        );
      }
    }
    const override: Override = {
      volume: raw["volume"],
      reason: raw["reason"] as string,
      seen: raw["seen"] as string,
    };
    let kinds = 0;
    if (raw["class"] !== undefined) {
      const cls = raw["class"];
      if (cls !== "E" && cls !== "S" && cls !== "V" && cls !== "P") {
        throw new PassagesError(`${at}: "class" must be E, S, V or P`);
      }
      override.class = cls;
      kinds++;
    }
    for (const key of ["firstLine", "lines"] as const) {
      if (raw[key] === undefined) continue;
      if (!isWhole(raw[key]))
        throw new PassagesError(`${at}: "${key}" must be a whole number`);
      override[key] = raw[key];
      kinds++;
    }
    if (raw["printed"] !== undefined) {
      const run = raw["printed"];
      if (
        !isRecord(run) ||
        !isWhole(run["from"]) ||
        !isWhole(run["to"]) ||
        run["from"] > run["to"] ||
        !(
          run["first"] === null ||
          (isWhole(run["first"]) && run["first"] >= 1)
        ) ||
        !(
          run["style"] === undefined ||
          run["style"] === "arabic" ||
          run["style"] === "roman"
        )
      ) {
        throw new PassagesError(
          `${at}: "printed" must be {"from", "to", "first", "style"}`,
        );
      }
      override.printed = {
        from: run["from"],
        to: run["to"],
        first: run["first"],
        ...(run["style"] === undefined ? {} : { style: run["style"] }),
      };
      kinds++;
    } else {
      if (!isWhole(raw["page"]))
        throw new PassagesError(`${at}: needs a "page"`);
      override.page = raw["page"];
    }
    if (kinds !== 1) {
      throw new PassagesError(
        `${at}: must set exactly one of "class", "firstLine", "lines", "printed"`,
      );
    }
    return override;
  });
  return { format: OVERRIDES_FORMAT, overrides };
}

export function loadProfiles(options?: PassagesOptions): ProfilesFile {
  const path = join(options?.root ?? PASSAGES_ROOT, PROFILES_NAME);
  if (!existsSync(path))
    return { format: PROFILES_FORMAT, people: {}, volumes: {} };
  return parseProfiles(readJson(path), path);
}

export function loadOverrides(options?: PassagesOptions): OverridesFile {
  const path = join(options?.root ?? PASSAGES_ROOT, OVERRIDES_NAME);
  if (!existsSync(path)) return { format: OVERRIDES_FORMAT, overrides: [] };
  return parseOverrides(readJson(path), path);
}

// ---------------------------------------------------------------------------
// What a page looks like

/** A line that reads as running text: at least three words of small letters. */
function isTextLine(line: string): boolean {
  return (line.match(/\p{Ll}{3,}/gu) ?? []).length >= 3;
}

function letterCount(text: string): number {
  return (text.match(/\p{L}/gu) ?? []).length;
}

export interface PageFacts {
  index: number;
  /** The lines of the page that are not empty. */
  lines: string[];
  /**
   * For each of `lines`, whether an empty line stood before it in the stored
   * text.
   */
  afterGap: boolean[];
  /** Lines that read as running text. */
  textLines: number;
  /**
   * E: empty or nearly so. S: short (a half title, a plate with stray
   * signs). V: verse (three quarters of its text lines start with a
   * capital). P: prose.
   */
  cls: PageClass;
}

export function pageFacts(page: Pick<Page, "index" | "text">): PageFacts {
  const lines: string[] = [];
  const afterGap: boolean[] = [];
  let gap = false;
  for (const line of page.text.split("\n")) {
    if (line.trim() === "") {
      gap = true;
      continue;
    }
    lines.push(line);
    afterGap.push(gap);
    gap = false;
  }
  const text = lines.filter(isTextLine);
  const capitals = text.filter((l) => /^[^\p{L}]{0,3}\p{Lu}/u.test(l)).length;
  let cls: PageClass;
  if (letterCount(page.text) < 15) cls = "E";
  else if (text.length < 2) cls = "S";
  else if (capitals / text.length >= 0.75) cls = "V";
  else cls = "P";
  return { index: page.index, lines, afterGap, textLines: text.length, cls };
}

/** Letters only, in capitals, without diacritics: "X I Ę G A" → "XIEGA". */
function bare(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[łŁ]/g, "L")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * True if `word` stands in `line` letter for letter or nearly so: spacing,
 * case and diacritics are ignored, and one letter in four may be misread.
 */
export function headHas(line: string, word: string): boolean {
  const [text, wanted] = [bare(line), bare(word)];
  if (wanted === "") return false;
  const allowed = Math.floor(wanted.length / 4);
  // Sellers' algorithm: the smallest edit distance between `wanted` and any
  // stretch of `text`.
  let previous = new Array<number>(text.length + 1).fill(0);
  for (let i = 1; i <= wanted.length; i++) {
    const current = [i];
    for (let j = 1; j <= text.length; j++) {
      const cost = wanted.charAt(i - 1) === text.charAt(j - 1) ? 0 : 1;
      current.push(
        Math.min(
          (previous[j - 1] ?? 0) + cost,
          (previous[j] ?? 0) + 1,
          (current[j - 1] ?? 0) + 1,
        ),
      );
    }
    previous = current;
  }
  return Math.min(...previous) <= allowed;
}

function headOfPageHas(facts: PageFacts, word: string, lines: number): boolean {
  return facts.lines.slice(0, lines).some((l) => headHas(l, word));
}

// ---------------------------------------------------------------------------
// Printed page numbers

interface Numbering {
  style: "arabic" | "roman";
  /** Printed number minus scan page index. */
  offset: number;
}

interface WorkRun extends Numbering {
  from: number;
  to: number;
}

function labelOf(page: Pick<Page, "index" | "printed">): Numbering | null {
  if (page.printed === null) return null;
  const bareLabel = page.printed.replace(/^\[(.*)\]$/, "$1");
  if (/^[1-9][0-9]*$/.test(bareLabel)) {
    return { style: "arabic", offset: Number(bareLabel) - page.index };
  }
  const roman = fromRoman(bareLabel);
  return roman === null ? null : { style: "roman", offset: roman - page.index };
}

/** The numbers that the top and the foot of a page could carry as its own. */
function headNumbers(facts: PageFacts): {
  arabic: Set<number>;
  roman: Set<number>;
} {
  const arabic = new Set<number>();
  const roman = new Set<number>();
  const top = facts.lines.slice(0, 3);
  const foot = facts.lines.length > 3 ? facts.lines.slice(-1) : [];
  for (const line of [...top, ...foot]) {
    for (const match of line.matchAll(
      /(?<![\p{L}\p{N}])[1-9][0-9]{0,2}(?![\p{L}\p{N}])/gu,
    )) {
      arabic.add(Number(match[0]));
    }
  }
  for (const line of top) {
    for (const match of line.matchAll(
      /(?<![\p{L}\p{N}])[IVXLCivxlc]+(?![\p{L}\p{N}])/gu,
    )) {
      const value = fromRoman(match[0]);
      if (value !== null) roman.add(value);
    }
  }
  return { arabic, roman };
}

export interface PrintedResult {
  runs: PrintedRun[];
  /** What was changed against the scan library's own page labels, and why. */
  notes: string[];
}

/**
 * Works out the printed page numbers of a volume.
 *
 * The scan library's page labels are the starting point, but they have
 * errors, so each run of labels is compared with the numbers recognised at
 * the top and the foot of the pages:
 *
 * 1. A run of labels that no page confirms is given the numbering of the
 *    neighbouring run if a page of it reads that way; otherwise it is
 *    dropped (the pages count as unnumbered).
 * 2. Neighbouring runs with the same numbering are joined, across pages
 *    without a label.
 * 3. A run is extended backwards over pages that carry no confirmed number
 *    of their own, as far as a page that reads in its numbering, and on to
 *    its page 1 if nothing stands in the way.
 * 4. Overrides are applied last.
 */
export function derivePrinted(
  pages: readonly Pick<Page, "index" | "printed" | "text">[],
  overrides: readonly Override[] = [],
  used?: Set<Override>,
): PrintedResult {
  const notes: string[] = [];
  const read = new Map<number, { arabic: Set<number>; roman: Set<number> }>();
  for (const page of pages) read.set(page.index, headNumbers(pageFacts(page)));
  const supports = (index: number, numbering: Numbering): boolean =>
    read.get(index)?.[numbering.style].has(index + numbering.offset) === true;
  const support = (from: number, to: number, numbering: Numbering): number => {
    let count = 0;
    for (let i = from; i <= to; i++) if (supports(i, numbering)) count++;
    return count;
  };
  const same = (a: Numbering, b: Numbering): boolean =>
    a.style === b.style && a.offset === b.offset;
  const firstOf = (run: WorkRun): number => run.from + run.offset;
  const show = (run: WorkRun): string =>
    `scan pages ${run.from}–${run.to} (${run.style} ${firstOf(run)}–${run.to + run.offset})`;

  // The runs of the library's labels.
  let runs: WorkRun[] = [];
  for (const page of pages) {
    const label = labelOf(page);
    if (label === null) continue;
    const last = runs[runs.length - 1];
    if (last !== undefined && last.to === page.index - 1 && same(last, label))
      last.to = page.index;
    else runs.push({ ...label, from: page.index, to: page.index });
  }

  // 1. Confirm each run, give it its neighbour's numbering, or drop it.
  const confirmed: WorkRun[] = [];
  runs.forEach((run, at) => {
    const own = support(run.from, run.to, run);
    const length = run.to - run.from + 1;
    if (own >= 2 || (own >= 1 && length <= 10)) {
      confirmed.push(run);
      return;
    }
    for (const neighbour of [runs[at - 1], runs[at + 1]]) {
      if (neighbour === undefined || same(neighbour, run)) continue;
      const moved: WorkRun = {
        ...run,
        style: neighbour.style,
        offset: neighbour.offset,
      };
      if (firstOf(moved) >= 1 && support(run.from, run.to, moved) > own) {
        notes.push(
          `labels of ${show(run)} are not confirmed by the pages; they read as ${moved.style} ${firstOf(moved)}–${moved.to + moved.offset}, in the numbering of the neighbouring pages`,
        );
        confirmed.push(moved);
        return;
      }
    }
    if (own >= 1) {
      confirmed.push(run);
      return;
    }
    notes.push(
      `labels of ${show(run)} are not confirmed by any page: treated as unnumbered`,
    );
  });

  // 2. Join neighbours with the same numbering.
  runs = [];
  for (const run of confirmed) {
    const last = runs[runs.length - 1];
    if (last !== undefined && same(last, run)) last.to = run.to;
    else runs.push({ ...run });
  }

  // 3. Extend a run backwards.
  runs.forEach((run, at) => {
    const before = runs[at - 1];
    const floor = before === undefined ? 0 : before.from;
    let reach = run.from;
    let farthest: number | null = null;
    for (let i = run.from - 1; i >= floor && i + run.offset >= 1; i--) {
      if (before !== undefined && i <= before.to && supports(i, before)) break;
      reach = i;
      if (supports(i, run)) farthest = i;
    }
    if (farthest === null) return;
    const start = reach + run.offset === 1 ? reach : farthest;
    if (start >= run.from) return;
    notes.push(
      `scan pages ${start}–${run.from - 1} read as ${run.style} ${start + run.offset}–${run.from - 1 + run.offset}, in the numbering of the pages after them${before !== undefined && start <= before.to ? `; their labels (${before.style} ${start + before.offset}–${before.to + before.offset}) are not confirmed by the pages` : ""}`,
    );
    run.from = start;
    if (before !== undefined && before.to >= start) before.to = start - 1;
  });
  runs = runs.filter((run) => run.from <= run.to);

  // 4. Overrides.
  for (const override of overrides) {
    const forced = override.printed;
    if (forced === undefined) continue;
    used?.add(override);
    const cut: WorkRun[] = [];
    for (const run of runs) {
      if (run.to < forced.from || run.from > forced.to) {
        cut.push(run);
        continue;
      }
      if (run.from < forced.from) cut.push({ ...run, to: forced.from - 1 });
      if (run.to > forced.to) cut.push({ ...run, from: forced.to + 1 });
    }
    if (forced.first !== null) {
      cut.push({
        from: forced.from,
        to: forced.to,
        style: forced.style ?? "arabic",
        offset: forced.first - forced.from,
      });
    }
    runs = cut.sort((a, b) => a.from - b.from);
    notes.push(
      `override: scan pages ${forced.from}–${forced.to} ${forced.first === null ? "carry no printed number" : `are ${forced.style ?? "arabic"} ${forced.first}–${forced.first + forced.to - forced.from}`} (${override.reason})`,
    );
  }

  // Join what the steps above left side by side.
  const joined: WorkRun[] = [];
  for (const run of runs) {
    const last = joined[joined.length - 1];
    if (last !== undefined && same(last, run) && last.to === run.from - 1)
      last.to = run.to;
    else joined.push({ ...run });
  }
  return {
    runs: joined.map((run) => ({
      from: run.from,
      to: run.to,
      first: firstOf(run),
      style: run.style,
    })),
    notes,
  };
}

// ---------------------------------------------------------------------------
// Lines of verse and their numbers

export interface VerseLine {
  /** The line, without the number printed at its end. */
  text: string;
  /** The number printed at the end of the line, if one was read. */
  number: number | null;
}

/**
 * Where a note in prose at the foot of a page of verse starts, as an index
 * into `lines`, or `last` + 1 if there is none. Lines of prose open with a
 * small letter or end in a divided word, which lines of verse seldom do; a
 * note is a run of lines down to the foot of the page of which at least half
 * do, and at least two, one of them with a divided word (letters misread at
 * the worn foot of a page also give lines that open with a small letter, but
 * no divided words). Its first line (a new sentence, often after a mark
 * such as "(1)") is the line before the run, if a mark or an empty line says
 * so.
 */
function footNoteStart(facts: PageFacts, first: number, last: number): number {
  const divided = (at: number): boolean => {
    const line = facts.lines[at] ?? "";
    return letterCount(line) >= 12 && /\p{L}[¬-]\s*$/u.test(line);
  };
  const prose = (at: number): boolean => {
    const line = facts.lines[at] ?? "";
    if (letterCount(line) < 12) return false;
    return /^[^\p{L}]*\p{Ll}/u.test(line) || divided(at);
  };
  let inRun = 0;
  const proseFrom: number[] = [];
  for (let at = last; at >= first; at--) {
    if (prose(at)) inRun++;
    proseFrom[at] = inRun;
  }
  for (let at = first + 2; at <= last - 1; at++) {
    if (!prose(at)) continue;
    const length = last - at + 1;
    const share = proseFrom[at] ?? 0;
    if (share < 2 || share * 2 < length) continue;
    let anyDivided = false;
    for (let k = at; k < last; k++) anyDivided ||= divided(k);
    if (!anyDivided) continue;
    const before = facts.lines[at - 1] ?? "";
    const marked = /^\s*(\(\s*[0-9*]+\s*\)|[0-9]\)|\*)/.test(before);
    const opens =
      facts.afterGap[at - 1] === true && facts.afterGap[at] !== true;
    return marked || opens ? at - 1 : at;
  }
  return last + 1;
}

/** A number at the end of a line of verse: "260", "3oo", "27 5", "2.85". */
const LINE_NUMBER =
  /^(.*?\p{L}.*?)[\s.,;:'’*]+([0-9](?:[ .]?[0-9oO]){0,3})\s*[.,;:'’*]?$/u;

/**
 * The lines of verse on a page: what stands between the running head and
 * the foot, without stray signs and without a note in prose at the foot. A
 * short line that carries on the line before (a turned-over word) is not
 * counted.
 */
export function verseLines(facts: PageFacts): VerseLine[] {
  const first = facts.lines.findIndex(isTextLine);
  if (first < 0) return [];
  let last = facts.lines.length - 1;
  while (last > first && !isTextLine(facts.lines[last] ?? "")) last--;
  last = footNoteStart(facts, first, last) - 1;
  const lines: VerseLine[] = [];
  for (const raw of facts.lines.slice(first, last + 1)) {
    const match = LINE_NUMBER.exec(raw);
    const text = match?.[1] ?? raw;
    if (letterCount(text) < 12) continue;
    // A turned-over end of the line before: short, and not opened by a capital.
    if (lines.length > 0 && text.length < 24 && /^[^\p{L}]*\p{Ll}/u.test(text))
      continue;
    const digits = match?.[2]?.replace(/[ .]/g, "").replace(/[oO]/g, "0");
    lines.push({ text, number: digits === undefined ? null : Number(digits) });
  }
  return lines;
}

/** The line number in a running head such as "W. 256 X I Ę G A I. 13". */
function runningHeadNumber(facts: PageFacts): number | null {
  const first = facts.lines.findIndex(isTextLine);
  const head = facts.lines.slice(0, first < 0 ? 4 : Math.min(first, 4));
  for (const line of head) {
    const match =
      /(?<![\p{L}\p{N}])[Ww]\s?[.,:*'’>-]{1,2}\s?([0-9]{1,4})(?![\p{L}\p{N}]|\s[0-9])/u.exec(
        line,
      );
    if (match?.[1] !== undefined) return Number(match[1]);
  }
  return null;
}

/**
 * What the numbers at the ends of the lines of a page say about the number
 * of its first line: each value they point to, with the count of numbers
 * that point to it. Numbers are misread and, in some books, printed a line
 * too high or too low, so a page can point to more than one value.
 */
function marginFirstLines(
  lines: VerseLine[],
  every: number,
): { value: number; weight: number }[] {
  const votes = new Map<number, number>();
  lines.forEach((line, at) => {
    if (
      line.number === null ||
      line.number < every ||
      line.number % every !== 0
    )
      return;
    const first = line.number - at;
    if (first >= 1) votes.set(first, (votes.get(first) ?? 0) + 1);
  });
  return [...votes]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .map(([value, weight]) => ({ value, weight }));
}

/** See `fitLines`: what a link between two numbers costs if the count disagrees. */
const INEXACT_COST = 0.75;
/**
 * See `fitLines`: what a break in the printed numbering costs. A page whose
 * numbers were misread the same way twice needs two breaks, one into it and
 * one out of it, and is dropped instead; a stretch of the book that is
 * misnumbered also needs two, but more numbers stand behind it.
 */
const BREAK_COST = 1.5;
/** See `fitLines`: a number read this many times on one page is firm. */
const FIRM_WEIGHT = 2;

export interface FitPage {
  page: number;
  /** Lines of the work counted on the page. */
  count: number;
  /**
   * What was read on the page about the number of its first line: each
   * value with its weight (how many numbers on the page point to it). At
   * most one of them is used.
   */
  reads: { value: number; weight: number }[];
  /** The first line number set by an override. */
  forced?: number;
}

export interface FittedPage {
  page: number;
  from: number;
  to: number;
  /**
   * `read`: the number was read on the page. `start`: the first page of a
   * book. `counted`: counted on from the nearest page where it was read, in
   * agreement with the next such page. `estimated`: the count disagrees
   * with the numbers read, or a number read twice on the page itself was
   * not used, so the lines of the page are an estimate. `override`: set by
   * hand.
   */
  basis: "read" | "start" | "counted" | "estimated" | "override";
}

export interface FitResult {
  pages: FittedPage[];
  /** The largest disagreement between count and numbers, in lines. */
  maxError: number;
  /** Numbers that were read but do not fit the pages around them. */
  rejected: { page: number; value: number }[];
  /**
   * Where the printed numbering itself does not run on: the page that starts
   * `step` lines later (or, if negative, earlier) than the lines before it
   * end.
   */
  breaks: { page: number; step: number }[];
}

/**
 * Gives every page of a book its first and last line number.
 *
 * The numbers read on the pages are the evidence; the count of lines joins
 * them. The largest set of numbers that agree with one another and with the
 * counts is kept (a number is misread more often than a line is miscounted),
 * and the pages between them are filled in by counting.
 *
 * The numbering printed in a book can itself be faulty: it steps back or
 * jumps ahead, and from there on runs on regularly again. Such a break is
 * accepted only between two firm numbers, each set by hand or read at least
 * twice on its page (two numbers of one margin that agree), and it is
 * reported, so that a person can look at the pages.
 */
export function fitLines(input: readonly FitPage[]): FitResult {
  const pages = input.filter((p) => p.count > 0 || p.forced !== undefined);
  if (pages.length === 0)
    return { pages: [], maxError: 0, rejected: [], breaks: [] };
  const sums = [0];
  for (const page of pages)
    sums.push((sums[sums.length - 1] ?? 0) + page.count);
  const counted = (i: number, j: number): number =>
    (sums[j] ?? 0) - (sums[i] ?? 0);

  interface Anchor {
    at: number;
    value: number;
    weight: number;
    /** Always kept: the start of the book or an override. */
    fixed: boolean;
    /** Trusted enough to prove a break in the printed numbering. */
    firm: boolean;
  }
  const anchors: Anchor[] = [];
  pages.forEach((page, at) => {
    if (page.forced !== undefined)
      anchors.push({
        at,
        value: page.forced,
        weight: 1,
        fixed: true,
        firm: true,
      });
    else if (at === 0)
      anchors.push({ at, value: 1, weight: 1, fixed: true, firm: true });
    else {
      for (const { value, weight } of page.reads) {
        anchors.push({
          at,
          value,
          weight,
          fixed: false,
          firm: weight >= FIRM_WEIGHT,
        });
      }
    }
  });
  // The usual number of lines on a page of this book, and the most a page
  // can hold.
  const tally = new Map<number, number>();
  for (const page of pages)
    tally.set(page.count, (tally.get(page.count) ?? 0) + 1);
  const usual =
    [...tally].sort((x, y) => y[1] - x[1] || y[0] - x[0])[0]?.[0] ?? 0;
  const most = usual + 2;
  // Two numbers agree if the lines between them can be the lines counted.
  // The count may be two lines too high on a page (a note, a line broken in
  // two by the recognition); it may be much too low, because the recognition
  // loses lines, but a page never holds more than `most`.
  type Link = "exact" | "inexact" | "break" | "none";
  const link = (a: Anchor, b: Anchor): Link => {
    const gap = b.at - a.at;
    const lines = counted(a.at, b.at);
    const between = b.value - a.value;
    if (between === lines) return "exact";
    const slack = 2 * gap + (a.at === 0 ? 3 : 0);
    if (
      between > 0 &&
      between >= lines - slack &&
      between <= Math.max(lines + slack, most * gap)
    ) {
      return "inexact";
    }
    // Out by a whole hundred: the first digit of the numbers was lost or
    // misread ("55" for 155), which happens to all numbers of a page alike.
    if ((between - lines) % 100 === 0) return "none";
    return a.firm && b.firm ? "break" : "none";
  };
  // The heaviest chain of anchors in which each agrees with the one before.
  // Fixed anchors (the start of the book, overrides) are always in it.
  const best: number[] = [];
  const from: number[] = [];
  anchors.forEach((anchor, j) => {
    let score = j === 0 ? anchor.weight : Number.NEGATIVE_INFINITY;
    let source = -1;
    for (let i = j - 1; i >= 0; i--) {
      const earlier = anchors[i];
      if (earlier === undefined || earlier.at === anchor.at) continue;
      const reached = best[i] ?? Number.NEGATIVE_INFINITY;
      // Two links whose numbers and count differ cost more than one number
      // read once is worth: of three numbers in a row, the middle one is
      // dropped if it disagrees with the count on both sides and the outer
      // two agree with it (a misread or misprinted head). One such link
      // costs less, so the last number of a book is kept.
      const kind = link(earlier, anchor);
      const cost =
        kind === "exact" ? 0 : kind === "inexact" ? INEXACT_COST : BREAK_COST;
      const gain = reached + anchor.weight - cost;
      if (kind !== "none" && gain > score) {
        score = gain;
        source = i;
      }
      if (earlier.fixed) break;
    }
    best.push(score);
    from.push(source);
  });
  let lastFixed = 0;
  anchors.forEach((anchor, j) => {
    if (anchor.fixed) lastFixed = j;
  });
  let end = lastFixed;
  for (let j = lastFixed + 1; j < anchors.length; j++) {
    if (
      (best[j] ?? Number.NEGATIVE_INFINITY) >
      (best[end] ?? Number.NEGATIVE_INFINITY)
    )
      end = j;
  }
  const chain: Anchor[] = [];
  for (let j = end; j >= 0; j = from[j] ?? -1) {
    const anchor = anchors[j];
    if (anchor === undefined) break;
    chain.unshift(anchor);
    if (j === 0) break;
  }
  // Of a page that gave no number to the chain, the value most numbers
  // pointed to is reported.
  const kept = new Set(chain.map((a) => a.at));
  const rejected: { page: number; value: number }[] = [];
  const reported = new Set<number>();
  const doubted = new Map<number, number>();
  for (const anchor of anchors) {
    if (kept.has(anchor.at) || reported.has(anchor.at)) continue;
    reported.add(anchor.at);
    rejected.push({ page: pages[anchor.at]?.page ?? -1, value: anchor.value });
    // A firm number that was not used: the page says one thing and the
    // pages around it another.
    if (anchor.firm) doubted.set(anchor.at, anchor.value);
  }

  const uncertainEnd = new Set<number>();
  const breakAt = new Map<number, number>();
  const firsts = new Array<number>(pages.length).fill(0);
  const basis = new Array<FittedPage["basis"]>(pages.length).fill("counted");
  let maxError = 0;
  chain.forEach((anchor, c) => {
    firsts[anchor.at] = anchor.value;
    basis[anchor.at] =
      pages[anchor.at]?.forced !== undefined
        ? "override"
        : anchor.at === 0
          ? "start"
          : "read";
    const next = chain[c + 1];
    const stop = next === undefined ? pages.length : next.at;
    const total = next === undefined ? null : next.value - anchor.value;
    const lines = counted(anchor.at, stop);
    const kind = next === undefined ? "exact" : link(anchor, next);
    if (kind === "exact" || kind === "break" || total === null) {
      for (let k = anchor.at + 1; k < stop; k++) {
        firsts[k] = anchor.value + counted(anchor.at, k);
        basis[k] = "counted";
      }
      if (kind === "break" && next !== undefined && total !== null) {
        // The numbering breaks somewhere between the two numbers. It is put
        // before the later one; if pages lie between, they may be on the
        // wrong side of it.
        breakAt.set(next.at, total - lines);
        if (stop - anchor.at > 1) {
          maxError = Math.max(maxError, Math.abs(total - lines));
          for (let k = anchor.at + 1; k < stop; k++) basis[k] = "estimated";
          uncertainEnd.add(anchor.at);
        }
      }
      return;
    }
    if (stop - anchor.at > 1)
      maxError = Math.max(maxError, Math.abs(total - lines));
    // The count and the numbers disagree. Lines the recognition lost are
    // given back to the pages that fall short of the usual number; lines
    // counted too many are taken from the pages that exceed it; what is left
    // is spread evenly.
    const lengths = pages.slice(anchor.at, stop).map((p) => p.count);
    let owed = total - lines;
    const step = owed > 0 ? 1 : -1;
    for (let i = 0; i < lengths.length && owed !== 0; i++) {
      const room = Math.max((usual - (lengths[i] ?? 0)) * step, 0);
      const give = Math.min(Math.abs(owed), room);
      lengths[i] = (lengths[i] ?? 0) + step * give;
      owed -= step * give;
    }
    for (
      let i = 0, idle = 0;
      owed !== 0 && idle < lengths.length;
      i = (i + 1) % lengths.length
    ) {
      if (step < 0 && (lengths[i] ?? 0) <= 1) {
        idle++;
        continue;
      }
      idle = 0;
      lengths[i] = (lengths[i] ?? 0) + step;
      owed -= step;
    }
    let first = anchor.value;
    for (let k = anchor.at + 1; k < stop; k++) {
      first += lengths[k - anchor.at - 1] ?? 0;
      firsts[k] = first;
      basis[k] = "estimated";
    }
    // The last line of the anchor's own page is an estimate too.
    if (stop - anchor.at > 1) uncertainEnd.add(anchor.at);
  });
  for (const [at, value] of doubted) {
    const off = Math.abs(value - (firsts[at] ?? value));
    // Not a doubt: the number agrees after all, or its first digit was lost.
    if (off % 100 === 0) continue;
    maxError = Math.max(maxError, off);
    uncertainEnd.add(at);
  }
  const fitted = pages.map((page, at): FittedPage => {
    const first = firsts[at] ?? 1;
    const next = firsts[at + 1];
    const byCount = first + Math.max(page.count, 1) - 1;
    return {
      page: page.page,
      from: first,
      to:
        next === undefined || breakAt.has(at + 1)
          ? byCount
          : Math.max(next - 1, first),
      basis: uncertainEnd.has(at) ? "estimated" : (basis[at] ?? "counted"),
    };
  });
  const breaks = [...breakAt].map(([at, step]) => ({
    page: pages[at]?.page ?? -1,
    step,
  }));
  return { pages: fitted, maxError, rejected, breaks };
}

// ---------------------------------------------------------------------------
// The books of a volume

interface BookPages {
  number: number;
  /** The prose pages before the book. */
  argument: [number, number] | null;
  first: number;
  last: number;
  /** The notes pages after the book. */
  notes: [number, number] | null;
}

/** A book of verse is longer than this many pages; see `findBooks`. */
const SHORTEST_BOOK = 4;

function findBooks(
  facts: Map<number, PageFacts>,
  text: TextProfile,
  volume: string,
  report: string[],
): BookPages[] {
  const [start, stop] = text.pages;
  const at = (i: number): PageFacts | undefined => facts.get(i);
  const starts: { argument: [number, number] | null; first: number }[] = [];
  const notesRuns: [number, number][] = [];

  if (text.separator === "notes-head") {
    const word = text.notesHead ?? "";
    const kind = new Map<number, "N" | "T" | "-">();
    for (let i = start; i <= stop; i++) {
      const page = at(i);
      if (page === undefined || page.cls === "E" || page.cls === "S")
        kind.set(i, "-");
      else {
        // The head is a heading, not a line of running text that happens to
        // hold a similar word.
        const heading = page.lines.slice(0, 3).filter((l) => !isTextLine(l));
        kind.set(i, heading.some((l) => headHas(l, word)) ? "N" : "T");
      }
    }
    // A few pages without the head, right after pages of notes, are pages of
    // notes whose head was not recognised or not printed: no book is that
    // short.
    for (let i = start + 1; i <= stop; i++) {
      if (kind.get(i) !== "T" || kind.get(i - 1) !== "N") continue;
      let end = i;
      while (end < stop && kind.get(end + 1) === "T") end++;
      if (end - i + 1 < SHORTEST_BOOK) {
        for (let k = i; k <= end; k++) kind.set(k, "N");
        report.push(
          `scan page${end > i ? "s" : ""} ${i}${end > i ? `–${end}` : ""}: no head "${word}", but taken as notes, because ${end > i ? "they follow" : "it follows"} pages of notes and no book is shorter than ${SHORTEST_BOOK} pages`,
        );
      }
    }
    // A book opens with a page of verse. Pages of prose between the notes
    // and that page are the end of the notes, without the head.
    for (let i = start + 1; i <= stop; i++) {
      if (
        kind.get(i) === "T" &&
        kind.get(i - 1) === "N" &&
        at(i)?.cls === "P"
      ) {
        kind.set(i, "N");
        report.push(
          `scan page ${i}: no head "${word}", but taken as notes, because it is prose and follows pages of notes`,
        );
      }
    }
    let previous: "N" | "T" | "-" = "N";
    for (let i = start; i <= stop; i++) {
      const k = kind.get(i) ?? "-";
      if (k === "-") continue;
      if (k === "T" && previous === "N")
        starts.push({ argument: null, first: i });
      if (k === "N") {
        const run = notesRuns[notesRuns.length - 1];
        if (previous === "N" && run !== undefined) run[1] = i;
        else notesRuns.push([i, i]);
      }
      previous = k;
    }
  } else {
    for (let i = start; i <= stop; i++) {
      const page = at(i);
      if (page === undefined || page.cls !== "P") continue;
      const before = at(i - 1);
      if (text.separator === "prose-after-gap") {
        const gap =
          i === start ||
          before === undefined ||
          before.cls === "E" ||
          before.cls === "S";
        if (gap) starts.push({ argument: [i, i], first: i + 1 });
      } else {
        const last = starts[starts.length - 1];
        if (
          last !== undefined &&
          last.argument !== null &&
          last.argument[1] === i - 1
        ) {
          // The argument runs over more than one page.
          last.argument[1] = i;
          last.first = i + 1;
        } else {
          starts.push({ argument: [i, i], first: i + 1 });
        }
      }
    }
  }

  const expected = text.books[1] - text.books[0] + 1;
  if (starts.length !== expected) {
    throw new PassagesError(
      `${volume}: found ${starts.length} book${starts.length === 1 ? "" : "s"} on scan pages ${start}–${stop}, the profile expects ${expected} (books ${text.books[0]}–${text.books[1]}). Starts found at scan pages ${starts.map((s) => s.first).join(", ") || "none"}. Look at the pages around a wrong or a missing start and correct the class of the page in ${OVERRIDES_NAME}`,
    );
  }
  return starts.map((book, n): BookPages => {
    const next = starts[n + 1];
    const notes =
      notesRuns.find(
        (run) =>
          run[0] > book.first && (next === undefined || run[0] < next.first),
      ) ?? null;
    const limit =
      notes !== null
        ? notes[0] - 1
        : next === undefined
          ? stop
          : (next.argument?.[0] ?? next.first) - 1;
    let last = limit;
    while (last > book.first && (at(last)?.textLines ?? 0) === 0) last--;
    return {
      number: text.books[0] + n,
      argument: book.argument,
      first: book.first,
      last,
      notes,
    };
  });
}

// ---------------------------------------------------------------------------
// Building an index

export interface BuildResult {
  index: VolumeIndex;
  /** The index as it is stored. */
  json: string;
  /** What a person should know about the build. Does not go into the index. */
  report: string[];
}

function title(template: string, n: number): string {
  return template.replaceAll("{n}", String(n));
}

function translatorOf(text: TextProfile, book: number): string | undefined {
  return text.translators.find((t) => book >= t.books[0] && book <= t.books[1])
    ?.by;
}

function ranges(pages: number[]): string {
  const out: string[] = [];
  let run: [number, number] | null = null;
  for (const page of [...pages].sort((a, b) => a - b)) {
    if (run !== null && page === run[1] + 1) run[1] = page;
    else {
      if (run !== null)
        out.push(run[0] === run[1] ? String(run[0]) : `${run[0]}–${run[1]}`);
      run = [page, page];
    }
  }
  if (run !== null)
    out.push(run[0] === run[1] ? String(run[0]) : `${run[0]}–${run[1]}`);
  return out.join(", ");
}

/**
 * Builds the page index of a volume from its stored text. `overrides` are
 * all overrides; those of other volumes are ignored. Throws a
 * `PassagesError` when the text does not have the shape the profile states.
 */
export function buildIndex(
  volume: Volume,
  profile: VolumeProfile,
  people: Record<string, string>,
  overrides: readonly Override[] = [],
): BuildResult {
  const id = volume.meta.id;
  const report: string[] = [];
  const mine = overrides.filter((o) => o.volume === id);
  const used = new Set<Override>();
  const pageCount = volume.pages.length;
  const lastPage = volume.pages[pageCount - 1]?.index ?? -1;
  if (lastPage !== pageCount - 1) {
    throw new PassagesError(
      `${id}: the scan pages are not numbered 0 to ${pageCount - 1} without gaps`,
    );
  }
  for (const override of mine) {
    const pages =
      override.printed !== undefined
        ? [override.printed.from, override.printed.to]
        : [override.page ?? -1];
    if (pages.some((p) => p < 0 || p >= pageCount)) {
      throw new PassagesError(
        `${id}: an override names scan page ${pages.join("–")}, which does not exist`,
      );
    }
  }

  const facts = new Map<number, PageFacts>();
  for (const page of volume.pages) {
    const fact = pageFacts(page);
    const forced = mine.find(
      (o) => o.page === page.index && o.class !== undefined,
    );
    if (forced?.class !== undefined) {
      used.add(forced);
      report.push(
        `override: scan page ${page.index} is class ${forced.class}, not ${fact.cls} (${forced.reason})`,
      );
      fact.cls = forced.class;
    }
    facts.set(page.index, fact);
  }

  const printed = derivePrinted(volume.pages, mine, used);
  for (const note of printed.notes) report.push(`printed numbers: ${note}`);
  const draft: VolumeIndex = {
    format: INDEX_FORMAT,
    volume: id,
    text: {
      sha256: volume.meta.files[TEXT_NAME]?.sha256 ?? "",
      pages: pageCount,
    },
    pageCount,
    printed: printed.runs,
    people: {},
    parts: [],
  };
  const parts: IndexPart[] = [];
  const peopleUsed = new Set<string>();
  const person = (key: string | undefined): string | undefined => {
    if (key === undefined) return undefined;
    if (people[key] === undefined) {
      throw new PassagesError(
        `${id}: the profile names "${key}", who is not in "people"`,
      );
    }
    peopleUsed.add(key);
    return key;
  };

  for (const part of profile.parts) {
    if (part.pages[1] >= pageCount) {
      throw new PassagesError(
        `${id}: part "${part.id}" names scan page ${part.pages[1]}, which does not exist`,
      );
    }
    if (part.head !== undefined) {
      const first = facts.get(part.pages[0]);
      if (first === undefined || !headOfPageHas(first, part.head, 6)) {
        throw new PassagesError(
          `${id}: part "${part.id}" should open on scan page ${part.pages[0]} with the heading "${part.head}", which is not in the stored text of that page`,
        );
      }
    }
    const by = person(part.by);
    parts.push({
      id: part.id,
      kind: part.kind,
      title: part.title,
      pages: part.pages,
      ...(part.role === undefined ? {} : { role: part.role }),
      ...(by === undefined ? {} : { by }),
    });
  }

  const text = profile.text;
  if (text !== undefined) {
    if (text.pages[1] >= pageCount) {
      throw new PassagesError(
        `${id}: the profile's text pages end at ${text.pages[1]}, which does not exist`,
      );
    }
    const books = findBooks(facts, text, id, report);
    const every = text.marginEvery ?? 5;
    for (const book of books) {
      const translator = person(translatorOf(text, book.number));
      if (book.argument !== null && text.argument !== undefined) {
        const by = person(text.argument.by);
        parts.push({
          id: `argument-${book.number}`,
          kind: "notes",
          title: title(text.argument.title, book.number),
          pages: book.argument,
          role: "argument",
          ...(by === undefined ? {} : { by }),
          about: [book.number],
        });
      }
      const bookPages: number[] = [];
      for (let i = book.first; i <= book.last; i++) bookPages.push(i);
      const sides: { side: "translation" | "original"; pages: number[] }[] = [];
      if (text.sides === undefined) {
        sides.push({ side: "translation", pages: bookPages });
      } else {
        // The two languages face each other, so they alternate page by page.
        // The language tags are a guess per page; the side of a page is
        // taken from the tag that most pages of its parity carry.
        const withText = bookPages.filter(
          (i) => (facts.get(i)?.textLines ?? 0) > 0,
        );
        const tagOf = (i: number): string => volume.pages[i]?.lang ?? "und";
        const originalAt = [0, 1].map(
          (parity) =>
            withText.filter(
              (i) => i % 2 === parity && tagOf(i) === text.sides?.original,
            ).length,
        );
        const originalParity =
          (originalAt[0] ?? 0) >= (originalAt[1] ?? 0) ? 0 : 1;
        const original = withText.filter((i) => i % 2 === originalParity);
        const translation = withText.filter((i) => i % 2 !== originalParity);
        const odd = [
          ...original.filter((i) => tagOf(i) === text.sides?.translation),
          ...translation.filter((i) => tagOf(i) === text.sides?.original),
        ];
        if (odd.length > 0) {
          report.push(
            `book ${book.number}: scan pages ${ranges(odd)} carry the language tag of the other side; they were placed by their position (the two languages alternate)`,
          );
        }
        if (odd.length * 10 > withText.length) {
          throw new PassagesError(
            `${id}, book ${book.number}: the two languages do not alternate page by page on scan pages ${book.first}–${book.last} (${odd.length} of ${withText.length} pages are out of step)`,
          );
        }
        sides.push(
          { side: "translation", pages: translation },
          { side: "original", pages: original },
        );
      }

      for (const { side, pages } of sides) {
        const part: IndexPart = {
          id: `book-${book.number}${side === "original" ? "-original" : ""}`,
          kind: "text",
          title: title(text.bookTitle, book.number),
          pages: [book.first, book.last],
          source: text.source,
          division: [book.number],
          side,
          ...(translator === undefined || side === "original"
            ? {}
            : { translator }),
        };
        if (text.numbers === "printed-page") {
          const spans: number[][] = [];
          const unnumbered: number[] = [];
          for (const page of pages) {
            if ((facts.get(page)?.textLines ?? 0) === 0) continue;
            const number = printedOf(draft, page);
            const run = draft.printed.find(
              (r) => page >= r.from && page <= r.to,
            );
            if (number === null || run?.style !== "arabic")
              unnumbered.push(page);
            else spans.push([page, Number(number), Number(number)]);
          }
          if (unnumbered.length > 0) {
            throw new PassagesError(
              `${id}, book ${book.number}: scan pages ${ranges(unnumbered)} hold text but have no printed page number, which the address needs. Look at the pages and set their numbers in ${OVERRIDES_NAME}`,
            );
          }
          part.spans = spans;
        } else {
          const input: FitPage[] = [];
          for (const page of pages) {
            const fact = facts.get(page);
            if (fact === undefined) continue;
            const lines = verseLines(fact);
            const countOverride = mine.find(
              (o) => o.page === page && o.lines !== undefined,
            );
            const firstOverride = mine.find(
              (o) => o.page === page && o.firstLine !== undefined,
            );
            for (const override of [countOverride, firstOverride]) {
              if (override === undefined) continue;
              used.add(override);
              report.push(
                `override: scan page ${page} ${override.lines !== undefined ? `holds ${override.lines} lines` : `starts at line ${override.firstLine ?? "?"}`} (${override.reason})`,
              );
            }
            let reads: FitPage["reads"] = [];
            if (text.numbers === "running-head") {
              const value = runningHeadNumber(fact);
              if (value !== null) {
                reads = [
                  {
                    value:
                      value + (text.runningHead === "lines-before" ? 1 : 0),
                    weight: 1,
                  },
                ];
              }
            } else {
              reads = marginFirstLines(lines, every);
            }
            input.push({
              page,
              count: countOverride?.lines ?? lines.length,
              reads,
              ...(firstOverride?.firstLine === undefined
                ? {}
                : { forced: firstOverride.firstLine }),
            });
          }
          const fit = fitLines(input);
          part.spans = fit.pages.map((p) => [p.page, p.from, p.to]);
          const counted = fit.pages
            .filter((p) => p.basis === "counted")
            .map((p) => p.page);
          const estimated = fit.pages
            .filter((p) => p.basis === "estimated")
            .map((p) => p.page);
          if (counted.length > 0) part.counted = counted;
          if (estimated.length > 0) {
            part.estimated = estimated;
            part.maxError = fit.maxError;
            report.push(
              `book ${book.number}${side === "original" ? " (original)" : ""}: scan pages ${ranges(estimated)} are estimated, off by up to ${fit.maxError} line${fit.maxError === 1 ? "" : "s"}`,
            );
          }
          if (fit.breaks.length > 0) {
            part.breaks = fit.breaks.map((b) => [b.page, b.step]);
            for (const b of fit.breaks) {
              report.push(
                `book ${book.number}${side === "original" ? " (original)" : ""}: the printed numbering ${b.step < 0 ? `steps back ${-b.step}` : `jumps ahead ${b.step}`} line${Math.abs(b.step) === 1 ? "" : "s"} at scan page ${b.page} (the numbers on both sides are firm: read at least twice on a page, or set by hand). If no override records it yet, look at the pages`,
              );
            }
          }
          if (fit.rejected.length > 0) {
            report.push(
              `book ${book.number}${side === "original" ? " (original)" : ""}: numbers read but not used, because they do not fit the pages around them: ${fit.rejected.map((r) => `${r.value} on scan page ${r.page}`).join(", ")}`,
            );
          }
        }
        parts.push(part);
      }
      if (book.notes !== null && text.notes !== undefined) {
        const by = person(text.notes.by);
        parts.push({
          id: `notes-${book.number}`,
          kind: "notes",
          title: title(text.notes.title, book.number),
          pages: book.notes,
          role: "notes",
          ...(by === undefined ? {} : { by }),
          about: [book.number],
        });
      }
    }
  }

  const unused = mine.filter((o) => !used.has(o));
  if (unused.length > 0) {
    throw new PassagesError(
      `${id}: ${unused.length} override${unused.length === 1 ? " is" : "s are"} not used by the build (scan page${unused.length === 1 ? "" : "s"} ${unused.map((o) => o.page ?? o.printed?.from ?? "?").join(", ")}): remove ${unused.length === 1 ? "it" : "them"} or correct the page`,
    );
  }

  parts.sort(
    (a, b) =>
      a.pages[0] - b.pages[0] ||
      a.pages[1] - b.pages[1] ||
      a.id.localeCompare(b.id),
  );
  const index: VolumeIndex = {
    ...draft,
    people: Object.fromEntries(
      [...peopleUsed].sort().map((key) => [key, people[key] ?? key]),
    ),
    parts,
  };
  return { index, json: stableJson(index), report };
}

// ---------------------------------------------------------------------------
// Checking an index against itself

/**
 * Looks for faults inside an index: pages that do not exist, parts and runs
 * that overlap wrongly, line numbers that do not run on. Returns one message
 * per fault.
 */
export function checkIndex(
  index: VolumeIndex,
  options?: PassagesOptions,
): string[] {
  const problems: string[] = [];
  const say = (message: string): void => {
    problems.push(`${index.volume}: ${message}`);
  };
  const exists = (page: number): boolean => page >= 0 && page < index.pageCount;
  if (index.text !== null && index.text.pages !== index.pageCount) {
    say(
      `"text.pages" is ${index.text.pages}, "pageCount" is ${index.pageCount}`,
    );
  }
  let previousRun: PrintedRun | undefined;
  for (const run of index.printed) {
    if (!exists(run.from) || !exists(run.to) || run.from > run.to) {
      say(`printed run ${run.from}–${run.to} names pages that do not exist`);
    }
    if (run.first < 1) say(`printed run ${run.from}–${run.to} starts below 1`);
    if (previousRun !== undefined && run.from <= previousRun.to) {
      say(
        `printed runs ${previousRun.from}–${previousRun.to} and ${run.from}–${run.to} overlap or are out of order`,
      );
    }
    previousRun = run;
  }
  const schemes = loadSchemes(options).schemes;
  const serves = knownVolumes(options).find(
    (v) => v.id === index.volume,
  )?.sources;
  if (serves === undefined) say("the volume is not in the fetch plan");
  const ids = new Set<string>();
  for (const part of index.parts) {
    const at = `part "${part.id}"`;
    if (ids.has(part.id)) say(`${at}: the id is used twice`);
    ids.add(part.id);
    if (
      !exists(part.pages[0]) ||
      !exists(part.pages[1]) ||
      part.pages[0] > part.pages[1]
    ) {
      say(`${at}: its pages ${part.pages[0]}–${part.pages[1]} do not exist`);
      continue;
    }
    for (const key of [part.by, part.translator]) {
      if (key !== undefined && index.people[key] === undefined)
        say(`${at}: "${key}" is not in "people"`);
    }
    const inside = (page: number): boolean =>
      page >= part.pages[0] && page <= part.pages[1];
    if (part.kind !== "text") {
      if (part.spans !== undefined || part.entries !== undefined)
        say(`${at}: only a text part has spans or entries`);
      continue;
    }
    const scheme: Scheme | undefined = schemes.find(
      (s) => s.source === part.source,
    );
    if (
      scheme === undefined ||
      scheme.delegates !== undefined ||
      scheme.worksFrom !== undefined
    ) {
      say(
        `${at}: "${String(part.source)}" is not a source with works of its own`,
      );
      continue;
    }
    if (serves !== undefined && !serves.includes(scheme.source)) {
      say(`${at}: the volume does not serve source "${scheme.source}"`);
    }
    const work =
      scheme.works.length === 1
        ? scheme.works[0]
        : scheme.works.find((w) => w.id === part.work);
    if (
      work === undefined ||
      (scheme.works.length === 1 && part.work !== undefined)
    ) {
      say(
        `${at}: its work "${String(part.work)}" is not a work of "${scheme.source}"`,
      );
      continue;
    }
    if (part.side === "original" && scheme.original === undefined) {
      say(`${at}: the scheme of "${scheme.source}" names no original language`);
    }
    for (const [headword, pages] of Object.entries(part.entries ?? {})) {
      for (const page of pages) {
        if (!inside(page))
          say(
            `${at}: the entry "${headword}" names scan page ${page}, which is outside the part`,
          );
      }
    }
    if (work.levels[0]?.type === "entry") {
      if (part.entries === undefined)
        say(`${at}: a part of a dictionary needs "entries"`);
      continue;
    }
    const division = part.division ?? [];
    const depth = work.levels.length - division.length;
    if (depth < 1) {
      say(`${at}: "division" has as many levels as the work`);
      continue;
    }
    division.forEach((value, i) => {
      const level = work.levels[i];
      if (level === undefined) return;
      if (
        value < (level.min ?? 1) ||
        (level.max !== undefined && value > level.max)
      ) {
        say(
          `${at}: ${level.name} ${value} is outside the scheme of "${scheme.source}"`,
        );
      }
    });
    if (part.spans === undefined || part.spans.length === 0) {
      say(`${at}: a text part needs "spans"`);
      continue;
    }
    const lastLevel = work.levels[work.levels.length - 1];
    const spanPages = new Set<number>();
    let previous: number[] | undefined;
    const breaks = new Map<number, number>();
    for (const entry of part.breaks ?? []) {
      const [page, step] = entry;
      if (
        entry.length !== 2 ||
        page === undefined ||
        step === undefined ||
        step === 0
      ) {
        say(
          `${at}: a break is [scan page, lines stepped], and the step is not 0`,
        );
        continue;
      }
      breaks.set(page, step);
    }
    // A line stands on one page; a section, a chapter or a stanza can run
    // over the foot of a page onto the next.
    const whole = lastLevel?.name === "line";
    for (const span of part.spans) {
      const page = span[0] ?? -1;
      if (span.length !== 1 + 2 * depth) {
        say(
          `${at}: the span of scan page ${page} should have ${1 + 2 * depth} numbers`,
        );
        continue;
      }
      if (!inside(page))
        say(`${at}: scan page ${page} of a span is outside the part`);
      if (spanPages.has(page)) say(`${at}: scan page ${page} has two spans`);
      spanPages.add(page);
      const from = span.slice(1, 1 + depth);
      const to = span.slice(1 + depth);
      const order = (a: number[], b: number[]): number => {
        for (let i = 0; i < depth; i++) {
          const d = (a[i] ?? 0) - (b[i] ?? 0);
          if (d !== 0) return d;
        }
        return 0;
      };
      if (order(from, to) > 0)
        say(
          `${at}: on scan page ${page} the first passage comes after the last`,
        );
      if (previous !== undefined) {
        const before = previous.slice(1 + depth);
        if ((previous[0] ?? -1) >= page)
          say(`${at}: the spans are not in page order at scan page ${page}`);
        if (lastLevel?.type === "page") {
          if (order(before, from) >= 0)
            say(
              `${at}: the printed page numbers do not rise at scan page ${page}`,
            );
        } else if (depth === 1) {
          const step = (from[0] ?? 0) - ((before[0] ?? 0) + 1);
          const allowed = breaks.get(page) ?? 0;
          if (
            breaks.has(page)
              ? step !== allowed
              : step !== 0 && (whole || step !== -1)
          ) {
            say(
              `${at}: scan page ${page} starts at ${from[0] ?? "?"}, the page before ends at ${before[0] ?? "?"}${breaks.has(page) ? `, and the break recorded there is of ${allowed}` : ""}`,
            );
          }
        } else if (order(before, from) > 0) {
          say(`${at}: the passages do not rise at scan page ${page}`);
        }
      } else if (
        depth === 1 &&
        lastLevel?.type === "number" &&
        from[0] !== (lastLevel.min ?? 1)
      ) {
        say(
          `${at}: the part starts at ${lastLevel.name} ${from[0] ?? "?"}, not at ${lastLevel.min ?? 1}`,
        );
      }
      previous = span;
    }
    for (const page of [
      ...(part.counted ?? []),
      ...(part.estimated ?? []),
      ...breaks.keys(),
    ]) {
      if (!spanPages.has(page))
        say(
          `${at}: scan page ${page} is marked counted, estimated or as a break but has no span`,
        );
    }
    if ((part.estimated?.length ?? 0) > 0 && part.maxError === undefined) {
      say(`${at}: estimated pages need "maxError"`);
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Verifying everything

export interface VerifyResult {
  problems: string[];
  /** Volumes of the library that have no profile, so no index. */
  notIndexed: string[];
  /** Volumes whose index was rebuilt and found unchanged. */
  verified: string[];
  /** Volumes whose index was written by hand and has no faults. */
  byHand: string[];
}

export interface VerifyOptions extends PassagesOptions {
  /** The source IDs of SOURCES.md. Default: not checked. */
  sourceIds?: readonly string[];
}

function libraryOptions(options?: PassagesOptions): LibraryOptions | undefined {
  return options?.libraryRoot === undefined
    ? undefined
    : { root: options.libraryRoot };
}

/** Checks the schemes file against the sources and the volumes. */
export function checkSchemes(options?: VerifyOptions): string[] {
  const problems: string[] = [];
  const file = loadSchemes(options);
  const volumes = knownVolumes(options);
  if (options?.sourceIds !== undefined) {
    const known = new Set(options.sourceIds);
    for (const id of options.sourceIds) {
      if (!file.schemes.some((s) => s.source === id))
        problems.push(`schemes: source "${id}" has no scheme`);
    }
    for (const scheme of file.schemes) {
      if (!known.has(scheme.source))
        problems.push(
          `schemes: "${scheme.source}" is not a source of SOURCES.md`,
        );
    }
  }
  for (const volume of volumes) {
    const names = file.volumeNames[volume.id];
    if (
      names === undefined ||
      names["en"] === undefined ||
      names["pl"] === undefined
    ) {
      problems.push(
        `schemes: volume "${volume.id}" needs a name in English and in Polish ("volumeNames")`,
      );
    }
  }
  for (const id of Object.keys(file.volumeNames)) {
    if (!volumes.some((v) => v.id === id))
      problems.push(
        `schemes: "volumeNames" names "${id}", which is not a volume`,
      );
  }
  for (const scheme of file.schemes) {
    for (const work of scheme.works) {
      if (work.names["pl"] === undefined) {
        problems.push(
          `schemes: work "${work.id}" of "${scheme.source}" has no Polish name`,
        );
      }
    }
    try {
      const address = parseAddress(scheme.source, scheme.example, options);
      const back = canonicalAddress(address, options);
      if (back !== scheme.example) {
        problems.push(
          `schemes: the example of "${scheme.source}" is not in canonical form (it reads back as "${back}")`,
        );
      }
      for (const lang of ["en", "pl"]) {
        if (formatAddress(scheme.source, address, lang, options) === "") {
          problems.push(
            `schemes: the example of "${scheme.source}" has no display form in "${lang}"`,
          );
        }
      }
    } catch (error) {
      if (!(error instanceof PassagesError)) throw error;
      problems.push(
        `schemes: the example of "${scheme.source}" does not parse: ${error.message}`,
      );
    }
  }
  return problems;
}

/**
 * Verifies the schemes and every page index: each index is built again from
 * the stored text and must come out exactly as stored; no index may refer to
 * pages that do not exist or to an unknown source.
 */
export function verifyPassages(options?: VerifyOptions): VerifyResult {
  const result: VerifyResult = {
    problems: [],
    notIndexed: [],
    verified: [],
    byHand: [],
  };
  const guard = (what: string, run: () => void): void => {
    try {
      run();
    } catch (error) {
      if (
        !(error instanceof PassagesError) &&
        !(error instanceof Error && error.name === "LibraryError")
      )
        throw error;
      result.problems.push(`${what}: ${error.message}`);
    }
  };
  guard("schemes", () => {
    result.problems.push(...checkSchemes(options));
  });
  let profiles: ProfilesFile = {
    format: PROFILES_FORMAT,
    people: {},
    volumes: {},
  };
  let overrides: Override[] = [];
  guard("profiles", () => {
    profiles = loadProfiles(options);
  });
  guard("overrides", () => {
    overrides = loadOverrides(options).overrides;
  });
  const stored = listVolumes(libraryOptions(options));
  const plan = knownVolumes(options);
  for (const id of Object.keys(profiles.volumes)) {
    if (!plan.some((v) => v.id === id))
      result.problems.push(
        `profiles: "${id}" is not a volume of the fetch plan`,
      );
    else if (!stored.some((v) => v.id === id))
      result.problems.push(`profiles: volume "${id}" is not in the library`);
  }
  for (const override of overrides) {
    if (profiles.volumes[override.volume] === undefined) {
      result.problems.push(
        `overrides: volume "${override.volume}" has no profile`,
      );
    }
  }
  for (const meta of stored) {
    const profile = profiles.volumes[meta.id];
    if (profile === undefined) {
      // Without a profile the volume has no index, or one written by hand,
      // which is checked below.
      if (!existsSync(indexPath(meta.id, options)))
        result.notIndexed.push(meta.id);
      continue;
    }
    guard(meta.id, () => {
      const built = buildIndex(
        loadVolume(meta.id, libraryOptions(options)),
        profile,
        profiles.people,
        overrides,
      );
      const path = indexPath(meta.id, options);
      if (!existsSync(path)) {
        result.problems.push(
          `${meta.id}: no index is stored (run "node tools/sources/passages.ts build ${meta.id}")`,
        );
        return;
      }
      if (readFileSync(path, "utf8") !== built.json) {
        result.problems.push(
          `${meta.id}: the stored index is not what the build gives from the stored text, the profile and the overrides (run "node tools/sources/passages.ts build ${meta.id}" and look at the difference)`,
        );
        return;
      }
      const faults = checkIndex(built.index, options);
      result.problems.push(...faults);
      if (faults.length === 0) result.verified.push(meta.id);
    });
  }
  // Indexes that were not rebuilt above: written by hand for a volume
  // without recognised text, or left over.
  const folder = join(options?.root ?? PASSAGES_ROOT, INDEX_FOLDER);
  const files = existsSync(folder)
    ? readdirSync(folder)
        .filter((f) => f.endsWith(".json"))
        .sort()
    : [];
  for (const file of files) {
    const id = file.slice(0, -".json".length);
    if (profiles.volumes[id] !== undefined && stored.some((v) => v.id === id))
      continue;
    guard(id, () => {
      const index = parseIndex(readJson(join(folder, file)), file);
      if (index.volume !== id)
        result.problems.push(
          `${file}: the index is of volume "${index.volume}"`,
        );
      if (index.text !== null) {
        result.problems.push(
          `${file}: the index says it was built from a text, but the volume has no profile or is not in the library`,
        );
      }
      const held = stored.find((v) => v.id === id);
      if (held !== undefined && held.pageCount !== index.pageCount) {
        result.problems.push(
          `${file}: the index counts ${index.pageCount} scan pages, the stored volume has ${held.pageCount}`,
        );
      }
      const faults = checkIndex(index, options);
      result.problems.push(...faults);
      if (faults.length === 0) result.byHand.push(id);
    });
  }
  return result;
}

// ---------------------------------------------------------------------------
// Sample citations for the check against page images

export interface Sample {
  source: string;
  /** Canonical address. */
  address: string;
  volume: string;
  /** Scan page, as `resolve` gives it. */
  page: number;
  printed: string | null;
  part: string;
  approximate: boolean;
  /** What the stored text has at that address: the line, or the page head. */
  expect: string;
}

/** mulberry32: a small seeded generator of numbers in [0, 1). */
export function seededRandom(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Draws sample citations of a source, spread over its indexed volumes and
 * their divisions, and resolves each with `resolve`. The draw is seeded: the
 * same seed gives the same samples as long as the indexes do not change in
 * shape. For `edition-notes` the samples are pages of introductions and
 * notes of the volumes named in `volumes`.
 */
export function drawSamples(
  sourceId: string,
  settings: { seed: number; count: number; volumes?: readonly string[] },
  options?: PassagesOptions,
): Sample[] {
  const random = seededRandom(settings.seed);
  const pick = <T>(list: readonly T[]): T => {
    const item = list[Math.floor(random() * list.length)];
    if (item === undefined) throw new PassagesError("nothing to draw from");
    return item;
  };
  const schemes = loadSchemes(options).schemes;
  const scheme = schemes.find((s) => s.source === sourceId);
  if (scheme === undefined)
    throw new PassagesError(`source "${sourceId}" has no address scheme`);
  const notes = scheme.worksFrom === "volumes";
  if (scheme.delegates !== undefined) {
    throw new PassagesError(
      `samples of "${sourceId}" are drawn from the source whose original is meant`,
    );
  }
  const volumeIds = notes
    ? (settings.volumes ?? knownVolumes(options).map((v) => v.id))
    : knownVolumes(options)
        .filter((v) => v.sources.includes(sourceId))
        .map((v) => v.id);
  // The candidates of each volume: one list of [address, expected page] per part.
  const perVolume: { volume: string; parts: IndexPart[] }[] = [];
  for (const volume of volumeIds) {
    const index = loadIndex(volume, options);
    if (index === null) continue;
    const parts = index.parts.filter((p) =>
      notes
        ? p.kind === "notes"
        : p.kind === "text" &&
          p.source === sourceId &&
          (p.side ?? "translation") === "translation" &&
          (p.spans?.length ?? 0) > 0,
    );
    if (parts.length > 0) perVolume.push({ volume, parts: [...parts] });
  }
  if (perVolume.length === 0) {
    throw new PassagesError(
      `no volume of "${sourceId}" is indexed: nothing to draw from`,
    );
  }
  const samples: Sample[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (samples.length < settings.count && guard++ < settings.count * 50) {
    const slot = perVolume[samples.length % perVolume.length];
    if (slot === undefined) break;
    if (slot.parts.length === 0) {
      // Every part of this volume was drawn once: start again.
      const index = loadIndex(slot.volume, options);
      slot.parts.push(
        ...(index?.parts.filter((p) =>
          notes
            ? p.kind === "notes"
            : p.kind === "text" &&
              p.source === sourceId &&
              (p.side ?? "translation") === "translation" &&
              (p.spans?.length ?? 0) > 0,
        ) ?? []),
      );
    }
    const part = pick(slot.parts);
    slot.parts.splice(slot.parts.indexOf(part), 1);
    const index = loadIndex(slot.volume, options);
    if (index === null) continue;
    let address: string;
    if (notes) {
      const page =
        part.pages[0] +
        Math.floor(random() * (part.pages[1] - part.pages[0] + 1));
      const printed = printedOf(index, page);
      address =
        printed === null
          ? `${slot.volume} ${part.id}`
          : `${slot.volume} p. ${printed}`;
    } else {
      const span = pick(part.spans ?? []);
      const depth = (span.length - 1) / 2;
      const from = span.slice(1, 1 + depth);
      const to = span.slice(1 + depth);
      const lastAt = depth - 1;
      const sameUpper = from.slice(0, lastAt).every((v, i) => v === to[i]);
      const low = from[lastAt] ?? 1;
      const high = sameUpper ? (to[lastAt] ?? low) : low;
      const value = low + Math.floor(random() * (high - low + 1));
      const levels = [
        ...(part.division ?? []),
        ...from.slice(0, lastAt),
        value,
      ];
      const work =
        scheme.works.length === 1
          ? scheme.works[0]
          : scheme.works.find((w) => w.id === part.work);
      const lastLevel = work?.levels[work.levels.length - 1];
      const locator =
        lastLevel?.type === "page"
          ? `${levels.slice(0, -1).join(".")}${levels.length > 1 ? " " : ""}p. ${value}`
          : levels.join(".");
      const named = scheme.works.length !== 1 || scheme.namesWork === true;
      address = named ? `${part.work ?? work?.id ?? ""} ${locator}` : locator;
    }
    if (seen.has(address)) continue;
    seen.add(address);
    const resolved = resolve(sourceId, address, options);
    const place = resolved.items[0]?.places[0];
    if (resolved.status !== "found" || place === undefined) {
      throw new PassagesError(
        `sample ${sourceId} ${address} does not resolve: ${resolved.message}`,
      );
    }
    samples.push({
      source: sourceId,
      address,
      volume: place.volume,
      page: place.page,
      printed: place.printed,
      part: place.part,
      approximate: place.approximate,
      expect: "",
    });
  }
  return samples;
}

/**
 * What the stored text has at a sample's address: for a line address the
 * line itself, otherwise the first lines of the page.
 */
export function expectedText(
  sample: Sample,
  volume: Volume,
  index: VolumeIndex,
): string {
  const page = volume.pages[sample.page];
  if (page === undefined) return "";
  const facts = pageFacts(page);
  const part = index.parts.find((p) => p.id === sample.part);
  const span = part?.spans?.find((s) => s[0] === sample.page);
  const head = facts.lines.slice(0, 2).join(" | ");
  if (part?.kind !== "text" || span === undefined || span.length !== 3)
    return `page opens: ${head}`;
  const line = Number(sample.address.split(".").pop());
  const first = span[1] ?? 1;
  if (!Number.isInteger(line) || sample.address.includes("p. "))
    return `page opens: ${head}`;
  const lines = verseLines(facts);
  const found = lines[line - first];
  return found === undefined
    ? `page opens: ${head}`
    : `line ${line - first + 1} of the page (the page starts at ${first}): ${found.text}`;
}
