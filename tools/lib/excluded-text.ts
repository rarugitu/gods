// Stretches of a stored volume that are never quoted, translated or used as
// evidence, although the rest of the volume is: words of a translator who is
// not cleared for use, inside a book that is.
//
// They are data: `sources/passages/excluded/<volume>.json` names each
// stretch by its scan page, its first and its last words as the stored text
// has them, how sure it is that it belongs to the list, and the decision the
// list rests on. The content check and the evidence check refuse a quote
// that is taken from one of them (`quote-excluded`); the other text of the
// same page stays usable. The format is described in sources/PASSAGES.md.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { quotePlaces } from "./library.ts";
import type { Volume } from "./library.ts";

export const EXCLUDED_FOLDER = "excluded";
export const EXCLUDED_FORMAT = 1;

/**
 * How sure it is that a stretch belongs to the list:
 *   named   the book names it outright;
 *   marked  the book gives a rule, and a note at the stretch says it applies;
 *   likely  the rule applies by all signs, but no note at the stretch says so;
 *   open    it cannot be told from the volume, so it is left out to be safe.
 */
export const SURENESS = ["named", "marked", "likely", "open"] as const;
export type Sureness = (typeof SURENESS)[number];

export interface ExcludedPlace {
  /** The scan page. A stretch that runs over a page break is two places. */
  page: number;
  /** What it is, in words for a message and for the reader of the file. */
  what: string;
  sure: Sureness;
  /** The first words, as the stored text has them; they stand once on the page. */
  from: string;
  /** The last words: their first occurrence at or after `from`. */
  to: string;
}

export interface ExcludedFile {
  volume: string;
  /** What is excluded, as a message names it: "stanzas translated by …". */
  what: string;
  /** Who decided it, when, and where that is written. */
  decision: string;
  /** What the list was made from. */
  basis: string;
  places: ExcludedPlace[];
}

/** A file of excluded text that cannot be used: one line for the user. */
export class ExcludedTextError extends Error {
  override name = "ExcludedTextError";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWords(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/** Reads one file; throws an `ExcludedTextError` that names the fault. */
export function parseExcluded(value: unknown, file: string): ExcludedFile {
  const fail = (what: string): never => {
    throw new ExcludedTextError(`${file}: ${what}`);
  };
  const only = (
    record: Record<string, unknown>,
    keys: string[],
    at: string,
  ): void => {
    for (const key of Object.keys(record)) {
      if (!keys.includes(key)) fail(`${at}unknown key "${key}"`);
    }
  };
  if (!isRecord(value)) return fail("it is not an object");
  only(value, ["format", "volume", "what", "decision", "basis", "places"], "");
  if (value["format"] !== EXCLUDED_FORMAT)
    fail(`"format" must be ${EXCLUDED_FORMAT}`);
  const text = (key: string): string => {
    const found = value[key];
    return isWords(found) ? found : fail(`"${key}" must be text`);
  };
  const list = value["places"];
  if (!Array.isArray(list) || list.length === 0)
    return fail(`"places" must be a list with at least one place`);
  const places = list.map((place: unknown, i): ExcludedPlace => {
    const at = `places[${i}]: `;
    if (!isRecord(place)) return fail(`${at}it is not an object`);
    only(place, ["page", "what", "sure", "from", "to"], at);
    const { page, what, from, to } = place;
    const sure = SURENESS.find((item) => item === place["sure"]);
    if (typeof page !== "number" || !Number.isInteger(page) || page < 0)
      return fail(`${at}"page" must be a scan page`);
    if (sure === undefined)
      return fail(`${at}"sure" must be one of ${SURENESS.join(", ")}`);
    if (!isWords(what) || !isWords(from) || !isWords(to))
      return fail(`${at}"what", "from" and "to" must be text`);
    return { page, what, sure, from, to };
  });
  return {
    volume: text("volume"),
    what: text("what"),
    decision: text("decision"),
    basis: text("basis"),
    places,
  };
}

/**
 * True when the profile of a volume says `"excluded": true`: the volume must
 * have a list, or the loss of the file would free every word it guards.
 */
export function needsList(passagesRoot: string, volume: string): boolean {
  const name = `profiles/${volume}.json`;
  const path = join(passagesRoot, name);
  if (!existsSync(path)) return false;
  const profile = readJson(path, name);
  return isRecord(profile) && profile["excluded"] !== undefined;
}

/** The fault of a volume whose profile asks for a list that is not there. */
export function missingList(
  passagesRoot: string,
  volume: string,
): string | null {
  const path = join(passagesRoot, EXCLUDED_FOLDER, `${volume}.json`);
  if (existsSync(path) || !needsList(passagesRoot, volume)) return null;
  return `${EXCLUDED_FOLDER}/${volume}.json is missing: the profile of "${volume}" says that some of its text is never used`;
}

function readJson(path: string, label: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch (error) {
    throw new ExcludedTextError(
      `${label}: not JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/** The files of a passages folder, by volume. No folder: no excluded text. */
export function loadExcluded(
  passagesRoot: string,
): ReadonlyMap<string, ExcludedFile> {
  const folder = join(passagesRoot, EXCLUDED_FOLDER);
  const files = new Map<string, ExcludedFile>();
  for (const name of existsSync(folder) ? readdirSync(folder).sort() : []) {
    const label = `${EXCLUDED_FOLDER}/${name}`;
    if (!name.endsWith(".json"))
      throw new ExcludedTextError(`${label}: not a <volume>.json file`);
    const file = parseExcluded(readJson(join(folder, name), label), label);
    if (name !== `${file.volume}.json`)
      throw new ExcludedTextError(
        `${label}: it is about the volume "${file.volume}"; the file is named after its volume`,
      );
    files.set(file.volume, file);
  }
  return files;
}

/** A place with its bounds in the compared form of its page's text. */
export interface PlacedStretch {
  place: ExcludedPlace;
  start: number;
  end: number;
}

/**
 * Finds every place of a file in the stored text. A place whose words are
 * not there would be a rule that silently guards nothing, so any fault
 * throws an `ExcludedTextError`.
 */
export function placeExcluded(
  file: ExcludedFile,
  volume: Volume,
): PlacedStretch[] {
  const label = `${EXCLUDED_FOLDER}/${file.volume}.json`;
  const placed: PlacedStretch[] = [];
  file.places.forEach((place, i) => {
    const fail = (what: string): never => {
      throw new ExcludedTextError(
        `${label}: places[${i}] (${place.what}, scan page ${place.page}): ${what}`,
      );
    };
    const starts = quotePlaces(volume, place.from, [place.page]);
    const first = starts[0];
    if (first === undefined)
      return fail(`"${place.from}" is not on the page in the stored text`);
    if (starts.length > 1)
      return fail(`"${place.from}" stands there ${starts.length} times`);
    const last = quotePlaces(volume, place.to, [place.page]).find(
      (found) => found.start >= first.start && found.end >= first.end,
    );
    if (last === undefined)
      return fail(`"${place.to}" does not stand there after "${place.from}"`);
    const before = placed.find(
      (other) =>
        other.place.page === place.page &&
        other.start < last.end &&
        first.start < other.end,
    );
    if (before !== undefined) return fail(`it overlaps "${before.place.what}"`);
    placed.push({ place, start: first.start, end: last.end });
  });
  return placed;
}

/** What a refused quote is told; null for a quote that may be used. */
export type ExcludedChecker = (
  volume: Volume,
  pages: readonly number[],
  quote: string,
) => string | null;

const DOUBT: Record<Sureness, string> = {
  named: "",
  marked: "",
  likely: " (by all signs, though no note at the place says so)",
  open: " (whether it is cannot be told from the volume, so it is left out to be safe)",
};

/**
 * The check of a project root. A quote is refused when every place where
 * its words stand on the given pages touches an excluded stretch: a name
 * that also stands in the prose of the page is not taken from the stanza.
 * When the data cannot be relied on, every quote it may concern is refused:
 * a broken list must not let one pass.
 */
export function excludedCheckerFromRoot(root: string): ExcludedChecker {
  let files: ReadonlyMap<string, ExcludedFile> | null = null;
  const placed = new Map<string, PlacedStretch[]>();
  const passages = join(root, "sources", "passages");
  const free = new Set<string>();
  return (volume, pages, quote) => {
    let file: ExcludedFile | undefined;
    let stretches: PlacedStretch[] | undefined;
    try {
      const { id } = volume.meta;
      files ??= loadExcluded(passages);
      file = files.get(id);
      if (file === undefined) {
        const missing = free.has(id) ? null : missingList(passages, id);
        if (missing !== null) throw new ExcludedTextError(missing);
        free.add(id);
        return null;
      }
      stretches = placed.get(file.volume) ?? placeExcluded(file, volume);
      placed.set(file.volume, stretches);
    } catch (error) {
      if (!(error instanceof ExcludedTextError)) throw error;
      return `whether the words may be used is not known, because the list of excluded text cannot be relied on: ${error.message}`;
    }
    const found = quotePlaces(volume, quote, pages);
    const met = found.map((spot) =>
      stretches.find(
        (item) =>
          item.place.page === spot.page &&
          item.start < spot.end &&
          spot.start < item.end,
      ),
    );
    // The two halves of a quote over a page break are one quote: either
    // half is enough. Whole matches are each a reading of their own.
    const split = found.some((spot) => spot.half === true);
    const hit = met.find((item) => item !== undefined);
    if (hit === undefined || (!split && met.includes(undefined))) return null;
    return `the words are taken from ${hit.place.what} (scan page ${hit.place.page} of "${file.volume}"), which is among the ${file.what}${DOUBT[hit.place.sure]}: never quoted, translated or used as evidence. ${file.decision}`;
  };
}
