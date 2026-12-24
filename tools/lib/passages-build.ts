// Builds the page index of a volume (sources/passages/index/<volume>.json)
// from its stored text, and verifies the stored indexes.
//
//   sources/passages/profiles/<volume>.json   what the volume contains and
//                                             how its pages are laid out
//   sources/passages/overrides/<volume>.json  corrections where the
//                                             recognition of a page failed,
//                                             each justified by a page image
//
// Both are written by hand, one file per volume, so that people who index
// different volumes never edit the same file.
//
// How a volume is laid out and numbered is the business of the modes in
// passages-modes/: this file hands them the pages and puts together what
// they return. A new layout, separator, numbering or running head is a new
// module there and one entry in passages-modes/registry.ts; this file needs
// no change for it.
//
// The build is deterministic: the same text, profile and overrides give the
// same index, byte for byte. `verifyPassages` fails when a stored index is
// not what the build gives now. The method is described for people in
// sources/PASSAGES.md.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

import {
  ExcludedTextError,
  loadExcluded,
  missingList,
  needsList,
  placeExcluded,
} from "./excluded-text.ts";
import { TEXT_NAME, listVolumes, loadVolume, stableJson } from "./library.ts";
import type { LibraryOptions, Page, Volume } from "./library.ts";
import { DEFAULT_LAYOUT, MODES } from "./passages-modes/registry.ts";
import type { BuildContext } from "./passages-modes/types.ts";
import {
  headOfPageHas,
  pageAt,
  pageFacts,
  pagesByIndex,
  verseLines,
} from "./passages-pages.ts";
import type { PageClass, PageFacts } from "./passages-pages.ts";
import {
  INDEX_FOLDER,
  INDEX_FORMAT,
  PASSAGES_ROOT,
  PassagesError,
  SEALS_FORMAT,
  SEALS_NAME,
  canonicalAddress,
  clearPassagesCache,
  compareLevels,
  compareText,
  formatAddress,
  fromRoman,
  handIndexFault,
  indexPath,
  isHeadword,
  knownVolumes,
  letteredLevels,
  letteredNumber,
  loadIndex,
  loadSchemes,
  loadSeals,
  parseAddress,
  parseIndex,
  printedOf,
  resolve,
  sealOf,
  sealsPath,
} from "./passages.ts";
import type {
  IndexPart,
  LetteredRun,
  LevelDef,
  PassagesOptions,
  PrintedRun,
  Scheme,
  VolumeIndex,
} from "./passages.ts";

// The helpers that the modes share are part of this module's face too.
export { fitLines } from "./passages-fit.ts";
export type { FitPage, FitResult, FittedPage } from "./passages-fit.ts";
export { registeredModes } from "./passages-modes/registry.ts";
export {
  headHas,
  pageAt,
  pageBound,
  pageFacts,
  pagesByIndex,
  verseLines,
} from "./passages-pages.ts";
export type { PageClass, PageFacts, VerseLine } from "./passages-pages.ts";

export const PROFILES_FOLDER = "profiles";
export const OVERRIDES_FOLDER = "overrides";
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

/**
 * One "text" block of a profile: text of a listed work, and the layout that
 * knows how to find and number it. All keys but these two belong to the
 * layout and to the modes it uses (passages-modes/), which check them.
 */
export interface TextBlock {
  source: string;
  layout: string;
  /** The block as written, with every key. */
  raw: Record<string, unknown>;
}

export interface VolumeProfile {
  /** Names of the translators and authors this profile names, by key. */
  people: Record<string, string>;
  parts: ProfilePart[];
  /** The "text" of the profile: one block, or a list of blocks. */
  texts: TextBlock[];
}

/** All profiles of a folder, read together. */
export interface ProfilesFile {
  format: number;
  /** The people of all profiles. A key means the same person everywhere. */
  people: Record<string, string>;
  volumes: Record<string, VolumeProfile>;
}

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
  /** Sets how many numbers the page takes up. */
  lines?: number;
  /**
   * For a numbering mode that needs to be told something else about the
   * page. The mode that reads it says what it means.
   */
  data?: unknown;
  /**
   * The lines (or sections) of the page that the edition numbers with a
   * letter, by part of the index: `{"theogony": ["929a", "929q"]}`, first
   * and last, written with the levels below the part's division. The core
   * enters them in the part (`IndexPart.lettered`); no mode reads them.
   */
  lettered?: Record<string, [string, string]>;
  /**
   * Sets the printed numbers of a run of scan pages: scan page `from`
   * carries `first`. `first: null` says that the pages carry none.
   */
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

/** One file of overrides: those of one volume. */
export interface VolumeOverridesFile extends OverridesFile {
  volume: string;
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

function parseTextBlock(raw: unknown, at: string): TextBlock {
  if (!isRecord(raw) || typeof raw["source"] !== "string") {
    throw new PassagesError(`${at}: "text" needs a "source"`);
  }
  const layout = raw["layout"] ?? DEFAULT_LAYOUT;
  // The layout checks the rest, and the modes it uses check theirs.
  const mode = MODES.layout(layout, at);
  mode.read(raw, at, MODES);
  return { source: raw["source"], layout: mode.name, raw };
}

/**
 * Reads one profile file: `{"format": 1, "volume", "people", "parts",
 * "text"}`. "text" is one block or a list of blocks; a volume without text
 * of a listed work has none.
 */
export function parseVolumeProfile(
  value: unknown,
  file: string,
): { volume: string; profile: VolumeProfile } {
  if (!isRecord(value) || value["format"] !== PROFILES_FORMAT) {
    throw new PassagesError(
      `${file}: expected an object with "format": ${PROFILES_FORMAT}`,
    );
  }
  if (typeof value["volume"] !== "string" || value["volume"] === "") {
    throw new PassagesError(`${file}: "volume" must be the volume id`);
  }
  const people = value["people"] ?? {};
  if (
    !isRecord(people) ||
    !Object.values(people).every((n) => typeof n === "string" && n !== "")
  ) {
    throw new PassagesError(`${file}: "people" must map keys to names`);
  }
  if (!Array.isArray(value["parts"])) {
    throw new PassagesError(`${file}: "parts" must be a list`);
  }
  if (value["excluded"] !== undefined && value["excluded"] !== true) {
    throw new PassagesError(`${file}: "excluded" can only be true`);
  }
  const text = value["text"];
  const blocks: unknown[] =
    text === undefined ? [] : Array.isArray(text) ? text : [text];
  return {
    volume: value["volume"],
    profile: {
      people: people as Record<string, string>,
      parts: value["parts"].map((p) => parseProfilePart(p, file)),
      texts: blocks.map((block, n) =>
        parseTextBlock(
          block,
          blocks.length === 1 ? file : `${file}, text block ${n + 1}`,
        ),
      ),
    },
  };
}

/**
 * Reads one overrides file: `{"format": 1, "volume", "overrides": […]}`.
 * Every override is of that volume.
 */
export function parseOverrides(
  value: unknown,
  file: string,
): VolumeOverridesFile {
  if (
    !isRecord(value) ||
    value["format"] !== OVERRIDES_FORMAT ||
    typeof value["volume"] !== "string" ||
    value["volume"] === "" ||
    !Array.isArray(value["overrides"])
  ) {
    throw new PassagesError(
      `${file}: expected {"format": ${OVERRIDES_FORMAT}, "volume": "<id>", "overrides": […]}`,
    );
  }
  const volume = value["volume"];
  const overrides = value["overrides"].map((raw, i) => {
    const at = `${file}: override ${i + 1}`;
    if (!isRecord(raw)) throw new PassagesError(`${at}: must be an object`);
    if (raw["volume"] !== undefined && raw["volume"] !== volume) {
      throw new PassagesError(
        `${at}: names volume ${JSON.stringify(raw["volume"])} in the file of "${volume}"`,
      );
    }
    for (const key of ["reason", "seen"] as const) {
      const field = raw[key];
      if (typeof field !== "string" || field.trim() === "") {
        throw new PassagesError(
          `${at}: "${key}" is missing: say what the page shows and what was looked at`,
        );
      }
    }
    const override: Override = {
      volume,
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
    if (raw["data"] !== undefined) {
      override.data = raw["data"];
      kinds++;
    }
    if (raw["lettered"] !== undefined) {
      const runs = raw["lettered"];
      if (!isRecord(runs) || Object.keys(runs).length === 0) {
        throw new PassagesError(
          `${at}: "lettered" must map part ids to [first, last]`,
        );
      }
      override.lettered = {};
      for (const [part, run] of Object.entries(runs)) {
        const [first, last]: unknown[] = Array.isArray(run) ? run : [];
        if (
          !Array.isArray(run) ||
          run.length !== 2 ||
          typeof first !== "string" ||
          typeof last !== "string" ||
          letteredLevels(first) === null ||
          letteredLevels(last) === null
        ) {
          throw new PassagesError(
            `${at}: "lettered" of part "${part}" must be [first, last], two numbers with a letter ("929a")`,
          );
        }
        override.lettered[part] = [first, last];
      }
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
        `${at}: must set exactly one of "class", "firstLine", "lines", "data", "lettered", "printed"`,
      );
    }
    return override;
  });
  return { format: OVERRIDES_FORMAT, volume, overrides };
}

function folderOf(name: string, options?: PassagesOptions): string {
  return join(options?.root ?? PASSAGES_ROOT, name);
}

/** The ids that have a file in a folder of per-volume files, sorted. */
function idsIn(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
    .sort();
}

/** The volumes that have a profile, sorted. */
export function profiledVolumes(options?: PassagesOptions): string[] {
  return idsIn(folderOf(PROFILES_FOLDER, options));
}

/** The volumes that have a file of overrides, sorted. */
export function overriddenVolumes(options?: PassagesOptions): string[] {
  return idsIn(folderOf(OVERRIDES_FOLDER, options));
}

/** The profile of one volume, or null if it has none. */
export function loadVolumeProfile(
  volumeId: string,
  options?: PassagesOptions,
): VolumeProfile | null {
  const path = join(folderOf(PROFILES_FOLDER, options), `${volumeId}.json`);
  if (!existsSync(path)) return null;
  const { volume, profile } = parseVolumeProfile(readJson(path), path);
  if (volume !== volumeId) {
    throw new PassagesError(
      `${path}: the profile is of volume "${volume}", the file is named after "${volumeId}"`,
    );
  }
  return profile;
}

/** The overrides of one volume; none if it has no file. */
export function loadVolumeOverrides(
  volumeId: string,
  options?: PassagesOptions,
): Override[] {
  const path = join(folderOf(OVERRIDES_FOLDER, options), `${volumeId}.json`);
  if (!existsSync(path)) return [];
  const { volume, overrides } = parseOverrides(readJson(path), path);
  if (volume !== volumeId) {
    throw new PassagesError(
      `${path}: the overrides are of volume "${volume}", the file is named after "${volumeId}"`,
    );
  }
  return overrides;
}

/** All profiles. Throws at the first file that is not in order. */
export function loadProfiles(options?: PassagesOptions): ProfilesFile {
  const people: Record<string, string> = {};
  const volumes: Record<string, VolumeProfile> = {};
  for (const id of profiledVolumes(options)) {
    const profile = loadVolumeProfile(id, options);
    if (profile === null) continue;
    for (const [key, name] of Object.entries(profile.people)) {
      if (people[key] !== undefined && people[key] !== name) {
        throw new PassagesError(
          `${PROFILES_FOLDER}/${id}.json: "${key}" is "${name}" here and "${people[key]}" in another profile; one key is one person`,
        );
      }
      people[key] = name;
    }
    volumes[id] = profile;
  }
  return { format: PROFILES_FORMAT, people, volumes };
}

/** All overrides. Throws at the first file that is not in order. */
export function loadOverrides(options?: PassagesOptions): OverridesFile {
  const overrides: Override[] = [];
  for (const id of overriddenVolumes(options)) {
    overrides.push(...loadVolumeOverrides(id, options));
  }
  return { format: OVERRIDES_FORMAT, overrides };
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
// Building an index

export interface BuildResult {
  index: VolumeIndex;
  /** The index as it is stored. */
  json: string;
  /** What a person should know about the build. Does not go into the index. */
  report: string[];
}

/**
 * Builds the page index of a volume from its stored text. `overrides` may
 * hold those of other volumes; they are ignored. Throws a `PassagesError`
 * when the text does not have the shape the profile states.
 *
 * The core does what every volume needs: the classes of the pages, the
 * printed page numbers, the parts a person named, and the check that every
 * override was used. The "text" blocks are handed to their layouts.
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
  // From here on a page is found by its scan page index. Leaves that are
  // not stored (see `pagesByIndex`) are pages without text.
  let pages: Page[];
  try {
    pages = pagesByIndex(volume.pages);
  } catch (error) {
    throw new PassagesError(`${id}: ${(error as Error).message}`);
  }
  const pageCount = pages.length;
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
  for (const page of pages) {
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

  const printed = derivePrinted(pages, mine, used);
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
  const person = (key: string | undefined): void => {
    if (key === undefined) return;
    if (people[key] === undefined) {
      throw new PassagesError(
        `${id}: the profile names "${key}", who is not in "people"`,
      );
    }
    peopleUsed.add(key);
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
    person(part.by);
    parts.push({
      id: part.id,
      kind: part.kind,
      title: part.title,
      pages: part.pages,
      ...(part.role === undefined ? {} : { role: part.role }),
      ...(part.by === undefined ? {} : { by: part.by }),
    });
  }

  const context: BuildContext = {
    volume: id,
    pages,
    facts,
    printed(page) {
      const run = draft.printed.find((r) => page >= r.from && page <= r.to);
      const number = printedOf(draft, page);
      return run === undefined || number === null
        ? null
        : { number, style: run.style };
    },
    override(page, kind) {
      const override = mine.find(
        (o) => o.page === page && o[kind] !== undefined,
      );
      if (override === undefined) return undefined;
      if (!used.has(override)) {
        used.add(override);
        report.push(
          `override: scan page ${page} ${kind === "lines" ? `holds ${override.lines ?? "?"} lines` : `starts at line ${override.firstLine ?? "?"}`} (${override.reason})`,
        );
      }
      return override[kind];
    },
    overrideData(page) {
      const override = mine.find(
        (o) => o.page === page && o.data !== undefined,
      );
      if (override === undefined) return undefined;
      if (!used.has(override)) {
        used.add(override);
        report.push(
          `override: scan page ${page}: ${JSON.stringify(override.data)} (${override.reason})`,
        );
      }
      return override.data;
    },
    report(line) {
      report.push(line);
    },
    modes: MODES,
  };
  profile.texts.forEach((block, n) => {
    const at =
      profile.texts.length === 1
        ? `${id}: the profile`
        : `${id}: the profile, text block ${n + 1}`;
    const layout = MODES.layout(block.layout, at).read(block.raw, at, MODES);
    for (const part of layout.build(context, block.source)) {
      person(part.translator);
      person(part.by);
      parts.push(part);
    }
  });
  const ids = new Set<string>();
  for (const part of parts) {
    if (ids.has(part.id)) {
      throw new PassagesError(
        `${id}: two parts have the id "${part.id}"; ids must differ within a volume`,
      );
    }
    ids.add(part.id);
  }
  for (const override of mine) {
    if (override.lettered === undefined || override.page === undefined)
      continue;
    used.add(override);
    for (const [partId, [first, last]] of Object.entries(override.lettered)) {
      const part = parts.find((p) => p.id === partId && p.kind === "text");
      if (part === undefined) {
        throw new PassagesError(
          `${id}: the override of scan page ${override.page} names lettered lines of "${partId}", which is no text part of the volume`,
        );
      }
      part.lettered = [
        ...(part.lettered ?? []),
        [override.page, first, last] satisfies LetteredRun,
      ].sort((a, b) => a[0] - b[0]);
      report.push(
        `override: scan page ${override.page} holds ${first === last ? first : `${first}–${last}`} of ${partId} (${override.reason})`,
      );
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
      compareText(a.id, b.id),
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
 * What is wrong with the lettered lines of a part. They follow the number
 * they are named after, so they stand on a page that holds that number or
 * opens with the next one; and the letters run from "a" without a gap, also
 * over the foot of a page.
 */
function letteredFaults(
  part: IndexPart,
  depth: number,
  level: LevelDef | undefined,
  whole: boolean,
): string[] {
  const faults: string[] = [];
  const reached = new Map<string, string>();
  for (const [page, first, last] of part.lettered ?? []) {
    const at = `the lettered lines ${first}–${last} of scan page ${page}`;
    if (level?.lettered !== true) {
      faults.push(`${at}: the scheme allows no numbers with a letter there`);
      continue;
    }
    const [from, to] = [letteredLevels(first), letteredLevels(last)];
    const [low, high] = [
      letteredNumber(from?.[depth - 1]),
      letteredNumber(to?.[depth - 1]),
    ];
    if (
      from?.length !== depth ||
      to?.length !== depth ||
      low === null ||
      high === null
    ) {
      faults.push(`${at}: they should have ${depth} level(s)`);
      continue;
    }
    const upper = from.slice(0, -1).join(".");
    if (
      upper !== to.slice(0, -1).join(".") ||
      low.number !== high.number ||
      low.letter > high.letter
    ) {
      faults.push(`${at}: a run has one number, and its letters rise`);
      continue;
    }
    const base = [...from.slice(0, -1).map(Number), low.number];
    const span = part.spans?.find((s) => s[0] === page);
    const start = span?.slice(1, 1 + depth) ?? [];
    const end = span?.slice(1 + depth) ?? [];
    const next = [...base.slice(0, -1), low.number + 1];
    if (
      span === undefined ||
      compareLevels(base, end) > 0 ||
      (compareLevels(base, start) < 0 && compareLevels(next, start) !== 0)
    ) {
      faults.push(
        `${at}: the page holds neither the number before them nor the one after`,
      );
    }
    const key = base.join(".");
    const before = reached.get(key);
    const expected =
      before === undefined
        ? ["a"]
        : [
            String.fromCharCode(before.charCodeAt(0) + 1),
            // A section can run over the foot of a page; a line cannot.
            ...(whole ? [] : [before]),
          ];
    if (!expected.includes(low.letter)) {
      faults.push(
        `${at}: they should start with "${expected[0] ?? ""}"${before === undefined ? "" : `, after ${key}${before} on a page before`}`,
      );
    }
    reached.set(key, high.letter);
  }
  return faults;
}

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
      if (!isHeadword(headword)) {
        say(
          `${at}: the entry "${headword}" is not written as an address writes a headword: a capital first letter in every word, the rest in lower case ("Acca Laurentia")`,
        );
      }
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
    for (const fault of letteredFaults(part, depth, lastLevel, whole))
      say(`${at}: ${fault}`);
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
  /** Volumes whose index was written by hand, is sealed and has no faults. */
  byHand: string[];
  /**
   * The confirmed schemes and the samples their check file records as
   * right: `checks/<source>.md`.
   */
  sampleChecks: { source: string; right: number }[];
  /** The lists of excluded text, each found place by place in the stored text. */
  excluded: { volume: string; places: number }[];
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

export const CHECKS_FOLDER = "checks";

/**
 * Reads the samples of a check file (`checks/<source>.md`): the rows of the
 * table under the heading "## Samples", by their "Verdict" column. Throws a
 * `PassagesError` when the file has no such table.
 */
export function readSampleCheck(
  text: string,
  file: string,
): { right: number; other: string[] } {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.trim() === "## Samples");
  if (start < 0) {
    throw new PassagesError(
      `${file}: no "## Samples" section with the table of the checked samples`,
    );
  }
  let end = lines.findIndex((line, i) => i > start && /^## /.test(line));
  if (end < 0) end = lines.length;
  // A cell can hold an escaped bar ("\|").
  const cells = (line: string): string[] =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split(/(?<!\\)\|/)
      .map((cell) => cell.trim());
  let verdictAt = -1;
  let right = 0;
  const other: string[] = [];
  for (const line of lines.slice(start + 1, end)) {
    if (!line.trim().startsWith("|")) {
      // A table ends at the first line that is not a row.
      if (verdictAt >= 0 && line.trim() !== "") break;
      continue;
    }
    const row = cells(line);
    if (verdictAt < 0) {
      verdictAt = row.indexOf("Verdict");
      if (verdictAt < 0) {
        throw new PassagesError(
          `${file}: the table under "## Samples" has no "Verdict" column`,
        );
      }
      continue;
    }
    if (row.every((cell) => /^:?-+:?$/.test(cell))) continue;
    const verdict = row[verdictAt] ?? "";
    if (verdict === "right") right++;
    else other.push(`${row[0] ?? "?"}: "${verdict}"`);
  }
  if (verdictAt < 0) {
    throw new PassagesError(
      `${file}: the "## Samples" section has no table of the checked samples`,
    );
  }
  return { right, other };
}

/**
 * A scheme is `confirmed` by a sample check against page images, and the
 * check is on file: `checks/<source>.md`, with its table of samples, each
 * with the verdict "right". Without that file anybody could write
 * "confirmed" into the schemes.
 */
export function checkSampleChecks(options?: PassagesOptions): {
  problems: string[];
  sampleChecks: { source: string; right: number }[];
} {
  const problems: string[] = [];
  const sampleChecks: { source: string; right: number }[] = [];
  const folder = join(options?.root ?? PASSAGES_ROOT, CHECKS_FOLDER);
  for (const scheme of loadSchemes(options).schemes) {
    if (scheme.status !== "confirmed") continue;
    const name = `${CHECKS_FOLDER}/${scheme.source}.md`;
    const path = join(folder, `${scheme.source}.md`);
    if (!existsSync(path)) {
      problems.push(
        `schemes: "${scheme.source}" is "confirmed", but there is no sample check ${name}: a scheme is confirmed by samples checked against page images, and the check is kept on file`,
      );
      continue;
    }
    try {
      const { right, other } = readSampleCheck(
        readFileSync(path, "utf8"),
        name,
      );
      if (other.length > 0) {
        problems.push(
          `${name}: "${scheme.source}" is "confirmed", but ${other.length} sample${other.length === 1 ? " has" : "s have"} another verdict than "right" (${other.join("; ")})`,
        );
      } else if (right === 0) {
        problems.push(
          `${name}: "${scheme.source}" is "confirmed", but the table of samples is empty`,
        );
      } else {
        sampleChecks.push({ source: scheme.source, right });
      }
    } catch (error) {
      if (!(error instanceof PassagesError)) throw error;
      problems.push(error.message);
    }
  }
  return { problems, sampleChecks };
}

/**
 * Seals the index of a volume that was written by hand: records the
 * checksum of the file in `hand-indexes.json`, so that `verify` and every
 * reader of the index notice a later edit. A seal is a person's word that
 * the index, as it is now, was checked against the page images; the command
 * is run for that reason and for no other.
 */
export function sealHandIndex(
  volumeId: string,
  options?: PassagesOptions,
): "new" | "changed" | "unchanged" {
  const path = indexPath(volumeId, options);
  if (!existsSync(path)) {
    throw new PassagesError(`${volumeId}: no index is stored (${path})`);
  }
  const file = readFileSync(path, "utf8");
  const index = parseIndex(readJson(path), path);
  if (index.volume !== volumeId) {
    throw new PassagesError(
      `${path}: the index is of volume "${index.volume}"`,
    );
  }
  if (index.text !== null) {
    throw new PassagesError(
      `${volumeId}: the index was built from the stored text and is verified by building it again; only an index written by hand ("text": null) is sealed`,
    );
  }
  const planned = knownVolumes(options).find((v) => v.id === volumeId);
  if (
    planned?.text !== "none" ||
    listVolumes(libraryOptions(options)).some((v) => v.id === volumeId)
  ) {
    throw new PassagesError(
      `${volumeId}: an index is written by hand only for a volume that the fetch plan lists with "text": "none"${planned === undefined ? "; this volume is not in the fetch plan" : "; this volume has recognised text, so its index is built from a profile"}`,
    );
  }
  const seals = { ...loadSeals(options) };
  const before = seals[volumeId];
  const sum = sealOf(file);
  if (before !== sum) {
    seals[volumeId] = sum;
    // An index with faults is not sealed.
    const faults = checkIndex(index, options);
    if (faults.length > 0) {
      throw new PassagesError(
        `${volumeId}: the index has faults and was not sealed: ${faults.join("; ")}`,
      );
    }
    const sealed = Object.fromEntries(
      Object.keys(seals)
        .sort(compareText)
        .map((id) => [id, seals[id] ?? ""]),
    );
    const target = sealsPath(options);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, stableJson({ format: SEALS_FORMAT, sealed }));
    clearPassagesCache();
  }
  return before === undefined
    ? "new"
    : before === sum
      ? "unchanged"
      : "changed";
}

/**
 * Verifies the schemes and every page index: each index is built again from
 * the stored text and must come out exactly as stored; no index may refer to
 * pages that do not exist or to an unknown source. An index that cannot be
 * built again, because it was written by hand for a volume without
 * recognised text, must be the file that was sealed.
 */
export function verifyPassages(options?: VerifyOptions): VerifyResult {
  const result: VerifyResult = {
    problems: [],
    notIndexed: [],
    verified: [],
    byHand: [],
    sampleChecks: [],
    excluded: [],
  };
  const guard = (what: string, run: () => void): void => {
    try {
      run();
    } catch (error) {
      if (
        !(error instanceof PassagesError) &&
        !(error instanceof ExcludedTextError) &&
        !(error instanceof Error && error.name === "LibraryError")
      )
        throw error;
      result.problems.push(`${what}: ${error.message}`);
    }
  };
  guard("schemes", () => {
    result.problems.push(...checkSchemes(options));
    const checks = checkSampleChecks(options);
    result.problems.push(...checks.problems);
    result.sampleChecks = checks.sampleChecks;
  });
  guard("excluded text", () => {
    const root = options?.root ?? PASSAGES_ROOT;
    for (const file of loadExcluded(root).values()) {
      if (!needsList(root, file.volume))
        result.problems.push(
          `excluded text: "${file.volume}" has a list, but its profile does not say "excluded": true, so the loss of the list would go unnoticed`,
        );
      const placed = placeExcluded(
        file,
        loadVolume(file.volume, libraryOptions(options)),
      );
      result.excluded.push({ volume: file.volume, places: placed.length });
    }
  });
  // Each volume has its own files, and a fault in one of them is a problem
  // of that volume only.
  const profiled = new Set(profiledVolumes(options));
  const stored = listVolumes(libraryOptions(options));
  const plan = knownVolumes(options);
  for (const id of profiled) {
    if (!plan.some((v) => v.id === id))
      result.problems.push(
        `profiles: "${id}" is not a volume of the fetch plan`,
      );
    else if (!stored.some((v) => v.id === id))
      result.problems.push(`profiles: volume "${id}" is not in the library`);
  }
  for (const id of overriddenVolumes(options)) {
    if (!profiled.has(id)) {
      result.problems.push(`overrides: volume "${id}" has no profile`);
    }
  }
  for (const meta of stored) {
    if (!profiled.has(meta.id)) {
      // Without a profile the volume has no index. If an index file is
      // there all the same, it is refused below: a volume with stored text
      // cannot have an index written by hand.
      if (!existsSync(indexPath(meta.id, options)))
        result.notIndexed.push(meta.id);
      continue;
    }
    guard(meta.id, () => {
      const profile = loadVolumeProfile(meta.id, options);
      if (profile === null) return;
      const missing = missingList(options?.root ?? PASSAGES_ROOT, meta.id);
      if (missing !== null) result.problems.push(`excluded text: ${missing}`);
      const built = buildIndex(
        loadVolume(meta.id, libraryOptions(options)),
        profile,
        profile.people,
        loadVolumeOverrides(meta.id, options),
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
  // without recognised text, or left over. Nothing can build such an index
  // again, so two things stand in for the rebuild: only a volume that the
  // fetch plan lists without recognised text may have one, and the file
  // must be the one that was sealed.
  const folder = join(options?.root ?? PASSAGES_ROOT, INDEX_FOLDER);
  const files = existsSync(folder)
    ? readdirSync(folder)
        .filter((f) => f.endsWith(".json"))
        .sort()
    : [];
  const byHand = new Set<string>();
  for (const file of files) {
    const id = file.slice(0, -".json".length);
    if (profiled.has(id) && stored.some((v) => v.id === id)) continue;
    byHand.add(id);
    guard(id, () => {
      const before = result.problems.length;
      const text = readFileSync(join(folder, file), "utf8");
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
      const planned = plan.find((v) => v.id === id);
      if (stored.some((v) => v.id === id)) {
        result.problems.push(
          `${file}: the volume has stored text and no profile. An index is written by hand only for a volume without recognised text; this one needs a profile (profiles/${id}.json), and its index is built from the stored text`,
        );
      } else if (planned?.text !== "none") {
        result.problems.push(
          `${file}: an index is written by hand only for a volume that the fetch plan lists with "text": "none"; ${planned === undefined ? `"${id}" is not in the fetch plan` : `"${id}" is planned with recognised text: fetch it, give it a profile and build its index`}`,
        );
      } else if (index.text === null) {
        const fault = handIndexFault(id, text, options);
        if (fault !== null) result.problems.push(`${file}: ${fault}`);
      }
      result.problems.push(...checkIndex(index, options));
      if (result.problems.length === before) result.byHand.push(id);
    });
  }
  guard(SEALS_NAME, () => {
    for (const id of Object.keys(loadSeals(options))) {
      if (!byHand.has(id)) {
        result.problems.push(
          `${SEALS_NAME}: "${id}" is sealed, but it has no index written by hand: remove the entry`,
        );
      }
    }
  });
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
  const page = pageAt(volume.pages, sample.page);
  if (page === null) return "";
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
