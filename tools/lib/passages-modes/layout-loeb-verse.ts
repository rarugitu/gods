// The layout of a Loeb volume of verse: the original on one page, the
// English prose translation on the page that faces it (Iliad, Odyssey,
// Hesiod, the Homeric Hymns). The lines are those of the original; the
// prose has no lines of its own, so a translation page is given the lines
// of the original page it faces.
//
// The profile names every division (a book, a poem, a hymn) with its pages;
// the layout does not look for them. What it reads from the text is the
// numbering, in one of two ways ("numbers"):
//
//   "head-range"       The running head of a translation page gives the
//                      lines of the two facing pages: "THE ILIAD, I. 15-40",
//                      "IV.—TO HERMES, 4-35". The first page of a book has
//                      no such head: it starts at line 1 and ends before the
//                      first line of the next page. Each end of a page is
//                      thus stated twice, by its own head and by the head of
//                      the next page. The numbers printed at the ends of
//                      the lines of the original page (every fifth line) are
//                      a third witness.
//   "original-margin"  The heads carry no lines ("THEOGONY"). The first
//                      line of an original page is read from the numbers
//                      printed at the ends of its lines (every fifth line),
//                      where the Greek was recognised as Greek and at
//                      least two of the numbers agree, or set by the
//                      override "firstLine" of that page; the page ends
//                      before the first line of the next. The last page of
//                      a division needs the override "lines" (how many
//                      lines of the division it holds): nothing printed
//                      says where a poem ends.
//
// How exact the result is. A page's range is the range its head prints; a
// line inside the range is located to the page, not to a place on it. The
// prose of a translation page does not break exactly where the verse does:
// the first or last words of a page can belong to the line before or after
// its range.
//
// Keys of the "text" block:
//   numbers         "head-range" or "original-margin"
//   translator      key of "people", optional
//   head            a word that the running head of a translation page must
//                   carry for its lines to be read ("ILIAD"); optional, and
//                   a division can set its own
//   divisions       a list of
//     id            id of the translation part; the original part gets
//                   "<id>-original"
//     title         title of both parts
//     division      the levels above the line: [1] for book 1, [] for a
//                   poem that is cited by line alone
//     work          the work id, where the source's scheme has several
//     pages         [first, last] translation page; every second page
//                   between them is a translation page, and the page before
//                   each is its original
//     opens         words that must stand at the top of the first
//                   translation page ("BOOK II"), optional
//     head          as above, for this division
//     start         the first line of the division in this volume, 1 if
//                   not given
//   originalAt      {"<translation page>": <original page>} for an original
//                   page that is not the page before its translation (a
//                   leaf bound out of place)
//   leafLostBefore  translation pages before which a leaf is missing from
//                   the scan: the page before such a page is the original
//                   of the lost translation page, and the original of the
//                   page itself is lost. The lines jump there on both
//                   sides, and the index records it in "breaks"
//
// Overrides with "data", on a translation page, with "head-range":
//   {"<division id>": {"first": 130, "last": 152}}
// sets the first line, the last line or both of what the page holds of that
// division. It is needed where a head was not read and nothing else settles
// the lines, where one page holds the end of one division and the start of
// the next (the hymns), and it is used to confirm a number that was read
// only once. One page takes one override; it can name several divisions.
//
// Overrides of an original page, with "original-margin": "firstLine" and
// "lines", as above.

import { PassagesError } from "../passages.ts";
import type { IndexPart } from "../passages.ts";
import {
  headHas,
  isTextLine,
  marginFirstLines,
  ranges,
  verseLines,
} from "../passages-pages.ts";
import type { PageFacts, VerseLine } from "../passages-pages.ts";
import type { BuildContext, Layout, NumberingResult, Raw } from "./types.ts";

const KEYS = [
  "source",
  "layout",
  "numbers",
  "translator",
  "head",
  "divisions",
  "originalAt",
  "leafLostBefore",
];
const DIVISION_KEYS = [
  "id",
  "title",
  "division",
  "work",
  "pages",
  "opens",
  "head",
  "start",
];

/** No page of these editions holds more lines of verse. */
const MOST_LINES = 60;

interface DivisionOptions {
  id: string;
  title: string;
  division: number[];
  work?: string;
  pages: [number, number];
  opens?: string;
  head?: string;
  start: number;
}

interface LoebVerseOptions {
  numbers: "head-range" | "original-margin";
  translator?: string;
  divisions: DivisionOptions[];
  originalAt: Map<number, number>;
  leafLostBefore: Set<number>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWhole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function readOptions(raw: Raw, at: string): LoebVerseOptions {
  const unknown = Object.keys(raw).filter((key) => !KEYS.includes(key));
  if (unknown.length > 0) {
    throw new PassagesError(
      `${at}: "text" has keys that the layout "loeb-verse" does not know: ${unknown.join(", ")}`,
    );
  }
  const numbers = raw["numbers"];
  if (numbers !== "head-range" && numbers !== "original-margin") {
    throw new PassagesError(
      `${at}: "numbers" must be "head-range" or "original-margin"`,
    );
  }
  const translator = raw["translator"];
  if (translator !== undefined && typeof translator !== "string") {
    throw new PassagesError(`${at}: "translator" must be a key of "people"`);
  }
  const blockHead = raw["head"];
  if (blockHead !== undefined && typeof blockHead !== "string") {
    throw new PassagesError(`${at}: "head" must be a word`);
  }
  const list = raw["divisions"];
  if (!Array.isArray(list) || list.length === 0) {
    throw new PassagesError(`${at}: "divisions" must be a list`);
  }
  const divisions = list.map((item: unknown, n): DivisionOptions => {
    if (!isRecord(item) || typeof item["id"] !== "string") {
      throw new PassagesError(`${at}: division ${n + 1} needs an "id"`);
    }
    const where = `${at}, division "${item["id"]}"`;
    const extra = Object.keys(item).filter(
      (key) => !DIVISION_KEYS.includes(key),
    );
    if (extra.length > 0) {
      throw new PassagesError(`${where}: unknown keys ${extra.join(", ")}`);
    }
    if (typeof item["title"] !== "string" || item["title"] === "") {
      throw new PassagesError(`${where}: "title" is missing`);
    }
    const levels = item["division"];
    if (!Array.isArray(levels) || !levels.every(isWhole)) {
      throw new PassagesError(
        `${where}: "division" must be a list of numbers ([] for a poem cited by line alone)`,
      );
    }
    const pages = item["pages"];
    if (
      !Array.isArray(pages) ||
      pages.length !== 2 ||
      !isWhole(pages[0]) ||
      !isWhole(pages[1]) ||
      pages[0] > pages[1] ||
      (pages[1] - pages[0]) % 2 !== 0
    ) {
      throw new PassagesError(
        `${where}: "pages" must be [first, last] translation page, an even number of pages apart`,
      );
    }
    for (const key of ["work", "opens", "head"] as const) {
      if (item[key] !== undefined && typeof item[key] !== "string") {
        throw new PassagesError(`${where}: "${key}" must be text`);
      }
    }
    const start = item["start"] ?? 1;
    if (!isWhole(start) || start < 1) {
      throw new PassagesError(`${where}: "start" must be a line number`);
    }
    const head = item["head"] ?? blockHead;
    return {
      id: item["id"],
      title: item["title"],
      division: levels,
      pages: [pages[0], pages[1]],
      start,
      ...(typeof item["work"] === "string" ? { work: item["work"] } : {}),
      ...(typeof item["opens"] === "string" ? { opens: item["opens"] } : {}),
      ...(typeof head === "string" ? { head } : {}),
    };
  });
  const originalAt = new Map<number, number>();
  const moved = raw["originalAt"] ?? {};
  if (!isRecord(moved)) {
    throw new PassagesError(
      `${at}: "originalAt" must map translation pages to original pages`,
    );
  }
  for (const [key, value] of Object.entries(moved)) {
    if (!/^[0-9]+$/.test(key) || !isWhole(value)) {
      throw new PassagesError(
        `${at}: "originalAt" must map translation pages to original pages`,
      );
    }
    originalAt.set(Number(key), value);
  }
  const lost = raw["leafLostBefore"] ?? [];
  if (!Array.isArray(lost) || !lost.every(isWhole)) {
    throw new PassagesError(
      `${at}: "leafLostBefore" must be a list of translation pages`,
    );
  }
  if (numbers === "original-margin" && lost.length > 0) {
    throw new PassagesError(
      `${at}: "leafLostBefore" needs "numbers": "head-range"`,
    );
  }
  return {
    numbers,
    divisions,
    originalAt,
    leafLostBefore: new Set(lost),
    ...(translator === undefined ? {} : { translator }),
  };
}

// ---------------------------------------------------------------------------
// Reading the head of a translation page

export interface HeadRange {
  first: number;
  last: number;
  /**
   * True if letters had to be read as digits ("1g0~218" for 190-218). Such
   * a reading is used only where another witness agrees with it.
   */
  soft: boolean;
}

const HARD_RANGE =
  /(?<![0-9\p{L}])([0-9]{1,4})\s*\.?[-–—~=]{1,3}\.?\s*([0-9]{1,4})[^0-9\p{L}]{0,3}$/u;
const SOFT_RANGE =
  /(?<![0-9\p{L}])([0-9oOlIrtsSg]{1,4})\s*\.?[-–—~=]{1,3}\.?\s*([0-9oOlIrtsSg]{1,4})[^0-9\p{L}]{0,3}$/u;

function softNumber(token: string): number {
  return Number(
    token
      .replace(/[oO]/g, "0")
      .replace(/[lIrt]/g, "1")
      .replace(/[sS]/g, "5")
      .replace(/g/g, "9"),
  );
}

/**
 * The lines that the running head of a translation page states: "THE ILIAD,
 * I. 15-40" gives 15 and 40. The head is looked for in the first four lines
 * of the page, among those that are not running text; with `word`, only in
 * lines that carry that word. Null if no head states lines (the first page
 * of a book, or a head that was not recognised).
 */
export function loebHeadRange(
  facts: PageFacts,
  word?: string,
): HeadRange | null {
  for (const line of facts.lines.slice(0, 4)) {
    if (isTextLine(line)) continue;
    if (word !== undefined && !headHas(line, word)) continue;
    // Stray marks inside or before a number: "4'78-503", "'780-807".
    const cleaned = line
      .replace(/(?<=[0-9])['’‘`](?=[0-9])/g, "")
      .replace(/['’‘`«"“](?=[0-9])/g, " ");
    const hard = HARD_RANGE.exec(cleaned);
    if (hard?.[1] !== undefined && hard[2] !== undefined) {
      return { first: Number(hard[1]), last: Number(hard[2]), soft: false };
    }
    const soft = SOFT_RANGE.exec(cleaned);
    if (
      soft?.[1] !== undefined &&
      soft[2] !== undefined &&
      /[0-9]/.test(soft[1] + soft[2])
    ) {
      const first = softNumber(soft[1]);
      const last = softNumber(soft[2]);
      if (first >= 1 && last >= 1) return { first, last, soft: true };
    }
  }
  return null;
}

/** Letters and digits in capitals; what is often read for "I" becomes "I". */
function headingForm(text: string): string {
  return text
    .replace(/[l1|\]!]/g, "I")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/** True if `words` stand at the top of the page, and no roman digit follows. */
function opensWith(facts: PageFacts, words: string): boolean {
  const wanted = headingForm(words);
  if (wanted === "") return false;
  return facts.lines.slice(0, 5).some((line) => {
    const form = headingForm(line);
    const at = form.indexOf(wanted);
    if (at < 0) return false;
    const next = form.charAt(at + wanted.length);
    return !/^[IVXL]$/.test(next) || /[^IVXL]$/.test(wanted);
  });
}

// ---------------------------------------------------------------------------
// The pages of a division

interface DivisionPages {
  /** The translation pages, in order. */
  translation: number[];
  /** The original page of each translation page, or null if it is lost. */
  original: (number | null)[];
}

function pagesOf(
  division: DivisionOptions,
  options: LoebVerseOptions,
): DivisionPages {
  const translation: number[] = [];
  const original: (number | null)[] = [];
  for (let page = division.pages[0]; page <= division.pages[1]; page += 2) {
    translation.push(page);
    original.push(
      options.leafLostBefore.has(page)
        ? null
        : (options.originalAt.get(page) ?? page - 1),
    );
  }
  return { translation, original };
}

/** A line of Greek verse: twelve Greek letters or more, and no note. */
function isGreekLine(line: string): boolean {
  return (
    (line.match(/[\u0370-\u03ff\u1f00-\u1fff]/g) ?? []).length >= 12 &&
    !/^\s*[0-9]{1,2}\s/.test(line)
  );
}

/** A number at the end of a line of Greek: "… ὄρουσεν. 505". */
const MARGIN_NUMBER = /^(.*\p{L}.*?)[\s.,;:'’*]+([0-9]{1,4})\s*[.,;:'’*|)]*$/u;

interface OriginalWitness {
  /** The first line of the page, as each margin number puts it. */
  first: { value: number; weight: number }[];
  /** The last line of the page, as each margin number puts it. */
  last: Set<number>;
  /**
   * The lines of Greek on the page, 0 if the recognition gave no Greek
   * letters (it read the Greek of some volumes as Latin letters).
   */
  greek: number;
}

/**
 * What an original page says about its lines: each margin number that was
 * read, counted back to the top of the page and on to its foot, and the
 * count of its lines of Greek.
 */
function originalWitness(
  context: BuildContext,
  page: number | null | undefined,
): OriginalWitness {
  const witness: OriginalWitness = { first: [], last: new Set(), greek: 0 };
  if (page === null || page === undefined) return witness;
  const facts = context.facts.get(page);
  if (facts === undefined) return witness;
  const greek = facts.lines.filter(isGreekLine);
  // Where the Greek was read as Greek, its lines are told from the stray
  // signs and the notes around them by their letters; where it was read as
  // Latin letters, only by their shape.
  const lines: VerseLine[] =
    greek.length >= 3
      ? greek.map((line) => {
          const match = MARGIN_NUMBER.exec(line);
          return {
            text: match?.[1] ?? line,
            number: match?.[2] === undefined ? null : Number(match[2]),
          };
        })
      : verseLines(facts);
  lines.forEach((line, at) => {
    if (line.number !== null && line.number >= 5 && line.number % 5 === 0)
      witness.last.add(line.number + (lines.length - 1 - at));
  });
  witness.first = marginFirstLines(lines, 5);
  witness.greek = greek.length;
  return witness;
}

// ---------------------------------------------------------------------------
// "head-range"

interface PageOverride {
  first?: number;
  last?: number;
}

function pageOverride(
  context: BuildContext,
  page: number,
  division: DivisionOptions,
  known: ReadonlySet<string>,
): PageOverride {
  const data = context.overrideData(page);
  if (data === undefined) return {};
  const where = `${context.volume}: the override of scan page ${page}`;
  if (!isRecord(data)) {
    throw new PassagesError(
      `${where}: "data" must be {"<division id>": {"first", "last"}}`,
    );
  }
  for (const [id, value] of Object.entries(data)) {
    if (!known.has(id)) {
      throw new PassagesError(`${where} names "${id}", which is no division`);
    }
    if (
      !isRecord(value) ||
      Object.keys(value).length === 0 ||
      !Object.entries(value).every(
        ([key, n]) => (key === "first" || key === "last") && isWhole(n),
      )
    ) {
      throw new PassagesError(
        `${where}: "${id}" must be {"first"}, {"last"} or both, as line numbers`,
      );
    }
  }
  const mine = data[division.id];
  if (!isRecord(mine)) return {};
  return {
    ...(isWhole(mine["first"]) ? { first: mine["first"] } : {}),
    ...(isWhole(mine["last"]) ? { last: mine["last"] } : {}),
  };
}

interface Numbered {
  translation: NumberingResult;
  original: NumberingResult;
}

/** Where a page ends: the line, and what stands behind it. */
interface End {
  value: number | null;
  /**
   * Which witness gave the line: the page's own head, the head of the next
   * page, both, the margin numbers of the original pages, an override; or
   * none.
   */
  by: "own" | "next" | "both" | "margin" | "set" | "none";
  /** Two heads that disagree, and nothing to choose by: how far apart. */
  doubt?: number;
}

function numberByHeads(
  context: BuildContext,
  division: DivisionOptions,
  pages: DivisionPages,
  options: LoebVerseOptions,
  known: ReadonlySet<string>,
): Numbered {
  const label = division.title;
  const count = pages.translation.length;
  const reads: (HeadRange | null)[] = [];
  const forced: PageOverride[] = [];
  pages.translation.forEach((page) => {
    const facts = context.facts.get(page);
    reads.push(
      facts === undefined ? null : loebHeadRange(facts, division.head),
    );
    forced.push(pageOverride(context, page, division, known));
  });
  const scan = (k: number): number => pages.translation[k] ?? -1;
  const lostBefore = (k: number): boolean =>
    options.leafLostBefore.has(scan(k));

  const firsts = new Array<number | null>(count).fill(null);
  const ends: End[] = [];
  /** Page k starts so many lines after the page before it ends (overrides). */
  const steps = new Map<number, number>();
  const unconfirmed: string[] = [];
  const resolved: string[] = [];
  firsts[0] = forced[0]?.first ?? division.start;
  const opening = reads[0] ?? null;
  if (
    forced[0]?.first === undefined &&
    opening !== null &&
    !opening.soft &&
    opening.first !== division.start
  ) {
    context.report(
      `${label}: the head of scan page ${scan(0)} reads lines ${opening.first}-${opening.last}, but the division starts at line ${division.start}; the head was not used for the start`,
    );
  }
  for (let k = 0; k < count; k++) {
    const first = firsts[k] ?? null;
    const own = reads[k] ?? null;
    const next = k + 1 < count ? (reads[k + 1] ?? null) : null;
    const last = k === count - 1;
    const plausible = (end: number): boolean =>
      first === null ? end >= 1 : end >= first && end - first + 1 <= MOST_LINES;
    // A leaf is lost after this page: its end and the start of the next
    // page do not meet, and each must be known on its own.
    if (!last && lostBefore(k + 1)) {
      const end =
        forced[k]?.last ??
        (own !== null && !own.soft && plausible(own.last) ? own.last : null);
      const start =
        forced[k + 1]?.first ??
        (next !== null && !next.soft && next.first <= next.last
          ? next.first
          : null);
      if (end === null || start === null || start <= end + 1) {
        throw new PassagesError(
          `${context.volume}, ${label}: a leaf is lost before scan page ${scan(k + 1)}, so the last line of scan page ${scan(k)} and the first line of scan page ${scan(k + 1)} must be read from their own heads, and they were not. Look at the two pages and set {"last"} and {"first"} in the overrides`,
        );
      }
      ends.push({
        value: end,
        by: forced[k]?.last === undefined ? "own" : "set",
      });
      firsts[k + 1] = start;
      continue;
    }
    const setLast = forced[k]?.last;
    const setFirst = last ? undefined : forced[k + 1]?.first;
    if (setLast !== undefined || setFirst !== undefined) {
      const value = setLast ?? (setFirst ?? 1) - 1;
      ends.push({ value, by: "set" });
      if (!last) firsts[k + 1] = setFirst ?? value + 1;
      // Both set, and they do not meet: the numbering printed in the book
      // breaks between the two pages (a line that the edition leaves out).
      if (setFirst !== undefined && setFirst !== value + 1)
        steps.set(k + 1, setFirst - value - 1);
      continue;
    }
    // The witnesses: the page's own head, the head of the next page, and
    // the margin numbers of the original pages on both sides of the end.
    const byOwn = own === null ? null : own.last;
    const byNext = next === null ? null : next.first - 1;
    const here = originalWitness(context, pages.original[k]);
    const after = originalWitness(context, last ? null : pages.original[k + 1]);
    // Where the Greek was read as Latin letters, its lines cannot be told
    // from stray signs, and one margin number counted from them proves
    // nothing: two must agree.
    const needed = (witness: OriginalWitness): number =>
      witness.greek > 0 ? 1 : 2;
    const originalSays = (end: number): boolean =>
      (here.greek > 0 && here.last.has(end)) ||
      after.first.some(
        (v) => v.value === end + 1 && v.weight >= needed(after),
      ) ||
      (first !== null && here.greek > 0 && first + here.greek - 1 === end);
    let end: End = { value: null, by: "none" };
    if (byOwn !== null && byNext !== null && byOwn === byNext) {
      if (plausible(byOwn)) end = { value: byOwn, by: "both" };
    } else {
      const candidates: { value: number; own: boolean; soft: boolean }[] = [];
      if (byOwn !== null && own !== null && plausible(byOwn))
        candidates.push({ value: byOwn, own: true, soft: own.soft });
      if (byNext !== null && next !== null && plausible(byNext))
        candidates.push({ value: byNext, own: false, soft: next.soft });
      const backed = candidates.filter((c) => originalSays(c.value));
      const hard = candidates.filter((c) => !c.soft);
      const pick =
        backed.length === 1
          ? backed[0]
          : hard.length === 1 && backed.length === 0
            ? hard[0]
            : undefined;
      const top = after.first[0];
      if (pick !== undefined) {
        const confirmed = backed.length === 1;
        end = { value: pick.value, by: pick.own ? "own" : "next" };
        if (byOwn !== null && byNext !== null) {
          resolved.push(
            `${scan(k)}/${scan(k + 1)}: ${byOwn} and ${byNext + 1}, taken ${pick.value}${confirmed ? " (the original page agrees)" : ""}`,
          );
        }
        if (!confirmed) {
          unconfirmed.push(
            `${pick.value} (end of scan page ${scan(k)}, from the head of scan page ${pick.own ? scan(k) : scan(k + 1)})`,
          );
        }
      } else if (hard.length === 2) {
        const [a, b] = [hard[0]?.value ?? 0, hard[1]?.value ?? 0];
        end = { value: Math.min(a, b), by: "none", doubt: Math.abs(a - b) };
      } else if (
        top !== undefined &&
        top.weight >= 2 &&
        plausible(top.value - 1)
      ) {
        // No head says where the page ends: two margin numbers of the next
        // original page that agree do.
        end = { value: top.value - 1, by: "margin" };
      }
    }
    ends.push(end);
    if (!last) firsts[k + 1] = end.value === null ? null : end.value + 1;
  }

  // Ends that nothing settles. Two heads that disagree: the lower is taken
  // and both pages are an estimate. No witness at all: the lines between
  // the settled ends on both sides are shared out by the count of lines of
  // the original pages.
  const estimated = new Set<number>();
  let maxError = 0;
  ends.forEach((end, k) => {
    if (end.doubt === undefined) return;
    estimated.add(k);
    if (k + 1 < count) estimated.add(k + 1);
    maxError = Math.max(maxError, end.doubt);
    context.report(
      `${label}: the heads of scan pages ${scan(k)} and ${scan(k + 1)} disagree about where the first ends (${end.value ?? "?"} or ${(end.value ?? 0) + end.doubt}), and nothing settles it. Look at the pages and set the line in the overrides`,
    );
  });
  for (let k = 0; k < count; k++) {
    if (ends[k]?.value !== null) continue;
    let stop = k;
    while (stop < count - 1 && ends[stop]?.value === null) stop++;
    // Pages k to stop share the lines from firsts[k] to the end of `stop`.
    const from = firsts[k] ?? division.start;
    const lengths: number[] = [];
    for (let i = k; i <= stop; i++) {
      const original = pages.original[i];
      const facts =
        original === null || original === undefined
          ? undefined
          : context.facts.get(original);
      lengths.push(
        Math.max(facts === undefined ? 0 : verseLines(facts).length, 1),
      );
    }
    const settled = ends[stop]?.value ?? null;
    const counted = lengths.reduce((sum, n) => sum + n, 0);
    const total = settled === null ? counted : settled - from + 1;
    if (total < stop - k + 1) {
      throw new PassagesError(
        `${context.volume}, ${label}: scan pages ${scan(k)}–${scan(stop)} cannot share lines ${from}–${settled ?? "?"}. Look at the pages and set their lines in the overrides`,
      );
    }
    let given = 0;
    let line = from;
    for (let i = k; i <= stop; i++) {
      given += lengths[i - k] ?? 1;
      const end =
        i === stop && settled !== null
          ? settled
          : Math.max(
              line,
              Math.min(
                from + Math.round((given * total) / counted) - 1,
                from + total - 1 - (stop - i),
              ),
            );
      const entry = ends[i];
      if (entry !== undefined && entry.value === null) entry.value = end;
      if (i < count - 1) firsts[i + 1] = end + 1;
      estimated.add(i);
      line = end + 1;
    }
    maxError = Math.max(
      maxError,
      settled === null ? MOST_LINES : total - (stop - k + 1),
    );
    context.report(
      `${label}: the lines of scan pages ${scan(k)}–${scan(stop)} are an estimate (${from}–${ends[stop]?.value ?? "?"} shared out by the count of lines of the original pages): no head and no margin number settles where they end. Look at the pages and set their lines in the overrides`,
    );
    k = stop;
  }

  const translation: number[][] = [];
  const original: number[][] = [];
  const counted = new Set<number>();
  const guessed = new Set<number>();
  const breaksT: number[][] = [];
  const breaksO: number[][] = [];
  for (let k = 0; k < count; k++) {
    const first = firsts[k] ?? division.start;
    const end = ends[k]?.value ?? first;
    const page = scan(k);
    const facing = pages.original[k] ?? null;
    translation.push([page, first, end]);
    if (lostBefore(k)) {
      // The page before is the original of the lost translation page: it
      // holds the lines that the translation side has not.
      const before = ends[k - 1]?.value ?? first - 1;
      original.push([page - 1, before + 1, first - 1]);
      breaksT.push([page, first - before - 1]);
    } else if (facing !== null) {
      original.push([facing, first, end]);
      if (k > 0 && lostBefore(k - 1)) {
        breaksO.push([facing, first - (firsts[k - 1] ?? first)]);
      }
    }
    const step = steps.get(k);
    if (step !== undefined) {
      breaksT.push([page, step]);
      if (facing !== null) breaksO.push([facing, step]);
      context.report(
        `${label}: the numbering ${step > 0 ? `jumps ahead ${step}` : `steps back ${-step}`} at scan page ${page} (set by the overrides of that page and the page before)`,
      );
    }
    // A page is counted if a line of its range comes from elsewhere than
    // its own head. The first page of a book has no head of its own: its
    // end is the line before the first of the next page.
    const startBy = k === 0 ? "set" : (ends[k - 1]?.by ?? "none");
    const endBy = ends[k]?.by ?? "none";
    const derived =
      (forced[k]?.first === undefined &&
        (startBy === "own" || startBy === "margin")) ||
      (forced[k]?.last === undefined &&
        (endBy === "margin" || (endBy === "next" && k > 0)));
    for (const scanPage of [page, facing]) {
      if (scanPage === null) continue;
      if (estimated.has(k)) guessed.add(scanPage);
      else if (derived) counted.add(scanPage);
    }
    // What the margin of the original page says against the heads. Two
    // heads that agree at both ends of the page outweigh a count of
    // recognised lines.
    const top = originalWitness(context, facing).first[0];
    if (
      top !== undefined &&
      top.weight >= 3 &&
      top.value !== first &&
      Math.abs(top.value - first) < 10 &&
      forced[k]?.first === undefined &&
      !(startBy === "both" && endBy === "both") &&
      !estimated.has(k)
    ) {
      context.report(
        `${label}: ${top.weight} margin numbers of scan page ${facing ?? "?"} put its first line at ${top.value}; the heads give ${first}–${end}. Look at the page`,
      );
    }
  }
  const sideOf = (spans: number[][], breaks: number[][]): NumberingResult => {
    const mine = new Set(spans.map((s) => s[0]));
    const pick = (list: ReadonlySet<number>): number[] =>
      [...list].filter((p) => mine.has(p)).sort((a, b) => a - b);
    const countedHere = pick(counted);
    const guessedHere = pick(guessed);
    return {
      spans,
      ...(countedHere.length > 0 ? { counted: countedHere } : {}),
      ...(guessedHere.length > 0 ? { estimated: guessedHere, maxError } : {}),
      ...(breaks.length > 0 ? { breaks } : {}),
    };
  };
  if (resolved.length > 0) {
    context.report(
      `${label}: heads that disagree about where a page ends (scan pages: the two readings, and what was taken): ${resolved.join("; ")}`,
    );
  }
  if (unconfirmed.length > 0) {
    context.report(
      `${label}: line numbers read once, with no second witness (the neighbouring head was not read or disagrees, and neither the margin numbers nor the count of lines of the original pages agree): ${unconfirmed.join("; ")}`,
    );
  }
  for (const lost of pages.translation.filter((p) =>
    options.leafLostBefore.has(p),
  )) {
    context.report(
      `${label}: a leaf is missing from the scan before scan page ${lost}; the lines jump there on both sides`,
    );
  }
  return {
    translation: sideOf(translation, breaksT),
    original: sideOf(original, breaksO),
  };
}

// ---------------------------------------------------------------------------
// "original-margin"

interface FirstLine {
  value: number | null;
  by: "set" | "start" | "read" | "none";
}

/**
 * "original-margin": the first line of every original page, from its
 * margin numbers or from an override; each page ends before the next.
 */
function numberByMargin(
  context: BuildContext,
  division: DivisionOptions,
  pages: DivisionPages,
): Numbered {
  const label = division.title;
  const where = `${context.volume}, ${label}`;
  const originals = pages.original.map((page, k) => {
    if (page === null) {
      throw new PassagesError(
        `${where}: the translation page ${pages.translation[k] ?? "?"} has no original page, which "original-margin" needs`,
      );
    }
    return page;
  });
  const firsts: FirstLine[] = originals.map((page, k) => {
    const set = context.override(page, "firstLine");
    if (set !== undefined) return { value: set, by: "set" };
    if (k === 0) return { value: division.start, by: "start" };
    // Where the Greek was read as Latin letters, its lines cannot be told
    // from the stray signs around them, and a count from a margin number
    // to the top of the page is not to be trusted: such a page is not read.
    const witness = originalWitness(context, page);
    const votes = [...witness.first].sort((a, b) => b.weight - a.weight);
    const top = votes[0];
    const next = votes[1];
    return witness.greek >= 3 &&
      top !== undefined &&
      top.weight >= 2 &&
      (next === undefined || next.weight < top.weight)
      ? { value: top.value, by: "read" }
      : { value: null, by: "none" };
  });
  // A number that was read must lie between the numbers around it.
  const misfits: string[] = [];
  let floor = 0;
  firsts.forEach((first, k) => {
    if (first.value === null) return;
    const ceiling = firsts
      .slice(k + 1)
      .find((later) => later.by === "set" || later.by === "start")?.value;
    const fits =
      first.value > floor &&
      first.value - floor <= MOST_LINES * (k + 1) &&
      (ceiling === undefined || ceiling === null || first.value < ceiling);
    if (fits) {
      floor = first.value;
    } else if (first.by === "read") {
      misfits.push(`${first.value} on scan page ${originals[k] ?? "?"}`);
      firsts[k] = { value: null, by: "none" };
    } else {
      throw new PassagesError(
        `${where}: the first line ${first.value} set for scan page ${originals[k] ?? "?"} does not lie between the first lines of the pages around it`,
      );
    }
  });
  if (misfits.length > 0) {
    context.report(
      `${label}: numbers read but not used, because they do not fit the pages around them: ${misfits.join(", ")}`,
    );
  }
  const lastPage = originals[originals.length - 1] ?? -1;
  const lastFirst = firsts[firsts.length - 1]?.value ?? null;
  const lastLines = context.override(lastPage, "lines");
  if (lastFirst === null || lastLines === undefined || lastLines < 1) {
    throw new PassagesError(
      `${where}: nothing printed says where the division ends. Look at its last original page (scan page ${lastPage}) and set its "lines" in the overrides${lastFirst === null ? ', and its "firstLine"' : ""}`,
    );
  }
  // Pages whose first line is not known lie between two that are: their
  // lines are shared out by the count of the lines of each page.
  const estimated: number[] = [];
  let maxError = 0;
  const count = (k: number): number =>
    Math.max(1, originalWitness(context, originals[k]).greek);
  for (let k = 1; k < firsts.length; k += 1) {
    if (firsts[k]?.value !== null) continue;
    let end = k;
    while (firsts[end]?.value === null) end += 1;
    const from = firsts[k - 1]?.value ?? division.start;
    const to = firsts[end]?.value ?? from;
    let counted = 0;
    for (let i = k - 1; i < end; i += 1) counted += count(i);
    let lines = 0;
    for (let i = k; i < end; i += 1) {
      lines += count(i - 1);
      const value = Math.min(
        to - (end - i),
        Math.max(
          from + (i - k + 1),
          from + Math.round((lines * (to - from)) / counted),
        ),
      );
      firsts[i] = { value, by: "none" };
      estimated.push(originals[i] ?? -1);
      maxError = Math.max(
        maxError,
        value - (from + (i - k + 1)),
        to - (end - i) - value,
      );
    }
    k = end;
  }
  if (estimated.length > 0) {
    context.report(
      `${label}: the first line of scan pages ${ranges(estimated)} was not read from the margin numbers; estimated, off by up to ${maxError}. Look at the pages and set "firstLine" in the overrides`,
    );
  }
  const facing = new Map<number, number>();
  originals.forEach((page, k) => {
    facing.set(page, pages.translation[k] ?? -1);
  });
  const original: NumberingResult = {
    spans: originals.map((page, k) => [
      page,
      firsts[k]?.value ?? 0,
      k === originals.length - 1
        ? lastFirst + lastLines - 1
        : (firsts[k + 1]?.value ?? 0) - 1,
    ]),
  };
  const translation: NumberingResult = {
    spans: original.spans.map((span) => [
      facing.get(span[0] ?? -1) ?? -1,
      ...span.slice(1),
    ]),
  };
  if (estimated.length > 0) {
    original.estimated = estimated;
    original.maxError = Math.max(1, maxError);
    translation.estimated = estimated.map((page) => facing.get(page) ?? -1);
    translation.maxError = Math.max(1, maxError);
  }
  return { translation, original };
}

function textPart(
  division: DivisionOptions,
  source: string,
  side: "translation" | "original",
  pages: [number, number],
  numbered: NumberingResult,
  translator: string | undefined,
): IndexPart {
  return {
    id: side === "original" ? `${division.id}-original` : division.id,
    kind: "text",
    title: division.title,
    pages,
    source,
    ...(division.work === undefined ? {} : { work: division.work }),
    ...(division.division.length === 0 ? {} : { division: division.division }),
    side,
    ...(translator === undefined || side === "original" ? {} : { translator }),
    spans: numbered.spans,
    ...(numbered.counted === undefined ? {} : { counted: numbered.counted }),
    ...(numbered.estimated === undefined
      ? {}
      : { estimated: numbered.estimated }),
    ...(numbered.maxError === undefined ? {} : { maxError: numbered.maxError }),
    ...(numbered.breaks === undefined ? {} : { breaks: numbered.breaks }),
  };
}

export const loebVerseLayout: Layout = {
  name: "loeb-verse",
  read(raw, at) {
    const options = readOptions(raw, at);
    return {
      build(context, source) {
        const id = context.volume;
        const known = new Set(options.divisions.map((d) => d.id));
        const parts: IndexPart[] = [];
        for (const division of options.divisions) {
          const pages = pagesOf(division, options);
          const all = [
            ...pages.translation,
            ...pages.original.filter((p): p is number => p !== null),
            ...pages.translation
              .filter((p) => options.leafLostBefore.has(p))
              .map((p) => p - 1),
          ];
          const span: [number, number] = [Math.min(...all), Math.max(...all)];
          if (span[0] < 0 || span[1] >= context.pages.length) {
            throw new PassagesError(
              `${id}: division "${division.id}" names scan pages ${span[0]}–${span[1]}, which do not all exist`,
            );
          }
          const empty = pages.translation.filter(
            (p) => (context.facts.get(p)?.textLines ?? 0) === 0,
          );
          if (empty.length > 0) {
            throw new PassagesError(
              `${id}: division "${division.id}": scan pages ${ranges(empty)} should be translation pages and hold no running text`,
            );
          }
          if (division.opens !== undefined) {
            const first = context.facts.get(division.pages[0]);
            if (first === undefined || !opensWith(first, division.opens)) {
              throw new PassagesError(
                `${id}: division "${division.id}" should open on scan page ${division.pages[0]} with "${division.opens}", which is not at the top of the stored text of that page`,
              );
            }
          }
          const numbered =
            options.numbers === "head-range"
              ? numberByHeads(context, division, pages, options, known)
              : numberByMargin(context, division, pages);
          parts.push(
            textPart(
              division,
              source,
              "translation",
              span,
              numbered.translation,
              options.translator,
            ),
            textPart(
              division,
              source,
              "original",
              span,
              numbered.original,
              undefined,
            ),
          );
        }
        return parts;
      },
    };
  },
};
