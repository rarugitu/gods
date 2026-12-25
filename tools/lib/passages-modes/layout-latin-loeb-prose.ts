// The layout of a Loeb volume of prose that is cited by chapter and
// section: the original on the left page, the English translation on the
// right (Livy, book 1; until 2026-12-24, when that source was removed, also
// Plutarch's Lives, from which some examples here come). The running head of
// a translation page names the chapters and sections of the opening:
// "BOOK I. iv. 9-v. 5", "ROMULUS, ii. 3-6". The head of the original page
// names only the author.
//
// The profile names every division (a book, a Life, a preface) with its
// translation pages; the layout does not look for them. What it reads:
//
//   chapters   from the running heads and the text together. A head that
//              names two chapters ("iv. 9-v. 5") says that a chapter opens
//              inside the page; a head that starts at section 1, after a
//              page that did not end in section 1 or above a line that
//              opens with a numeral, says that one opens the page. Which
//              chapter it is follows by counting from the first: the
//              numerals of the heads are small and often misread ("vn" for
//              vii, "xin" for xiii, "τι" for ii) and are not used. The
//              numerals in the text ("III. But the story which has the
//              widest credence") are taken in order, so a "V." or an
//              "L. Tarquinius" elsewhere is not taken for one. They stand
//              in for a head that was not read; where a head names two
//              chapters and the text shows two numerals inside the page, a
//              short chapter lies wholly inside it ("xxiii. 6-xxv. 1"); a
//              page whose text shows more openings than its head names is
//              reported. The key "chapters" checks the count at the end.
//   sections   from the running heads. The end of a page and the start of
//              the next state the same place twice: the next page starts
//              in the section where this one ends, or in the one after it.
//              A number that the recognition misread ("y" for 7, "n" for
//              11, "S" for 5 or 8) is settled by the head beside it.
//
// How exact the result is. A translation page whose head was read and
// agrees with its neighbours has the range that the head prints. A page
// whose head was not read takes the end of the page before and the start
// of the page after; it is marked `estimated`, off by at most a section.
// Where two heads contradict each other and nothing settles it, both pages
// are marked `estimated` and reported: look at the page and set an
// override. An original page takes the range of the translation page that
// faces it. With "facingError" above 0 every original page is marked
// `estimated` with that `maxError`, unless an override sets it: the two
// pages of an opening need not break at the same word. With "facingError"
// 0 (where the section numbers in the margin of the original pages were
// checked against the heads) an original page is estimated only where the
// translation page it faces is.
//
// Keys of the "text" block:
//   translator    key of "people", optional
//   facingError   whole number: the most sections an original page was
//                 seen to differ from the page that faces it
//   divisions     a list of
//     id          id of the translation part; the original part gets
//                 "<id>-original"
//     title       title of both parts
//     work        the work id, where the source's scheme has several
//     division    the levels above the chapter ([1] for book 1), optional
//     levels      2 for chapter and section (the default), 1 for a piece
//                 cited by section alone (Livy's preface)
//     pages       [first, last] translation page; every second page
//                 between them is a translation page, and the page before
//                 each is its original
//     originals   the original pages, where they are not exactly the pages
//                 before the translation pages (a list of scan pages)
//     chapters    how many chapters the division has, optional: the build
//                 fails if it finds another number
//     head        a regular expression that matches the running head of a
//                 translation page up to where the chapter begins
//                 ("^\\W*ROMULUS\\b"). Without it no head is read, and
//                 every page needs an override
//
// Overrides with "data", on a translation page or an original page:
//   {"<division id>": {"first": [4, 2], "last": [4, 9]}}
// sets where the page starts, where it ends, or both, with as many numbers
// as the division has levels. A page that is set this way is not estimated.

import { PassagesError } from "../passages.ts";
import type { IndexPart } from "../passages.ts";
import { ranges } from "../passages-pages.ts";
import type { BuildContext, Layout, Raw } from "./types.ts";

// ---------------------------------------------------------------------------
// Reading numerals and heads

const STRICT_ROMAN = /^(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/;

/** What a misread letter of a roman numeral can stand for. */
const ROMAN_LETTERS: Readonly<Record<string, readonly string[]>> = {
  x: ["x"],
  χ: ["x"],
  v: ["v"],
  ν: ["v"],
  y: ["v"],
  i: ["i"],
  ι: ["i"],
  "1": ["i"],
  "!": ["i"],
  t: ["i"],
  τ: ["i"],
  r: ["i"],
  j: ["i"],
  l: ["i", "l"],
  n: ["ii"],
  u: ["ii"],
  h: ["ii"],
  π: ["ii"],
  η: ["ii"],
  m: ["iii"],
};

function romanValue(numeral: string): number {
  const digits: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100 };
  let value = 0;
  for (let k = 0; k < numeral.length; k += 1) {
    const here = digits[numeral[k] ?? ""] ?? 0;
    const next = digits[numeral[k + 1] ?? ""] ?? 0;
    value += here < next ? -here : here;
  }
  return value;
}

/**
 * The numbers that a roman numeral can stand for as the recognition gives
 * it: "xin" is 13, "xxm" is 23, "Il" is 2, "xl" is 40 or 11. Empty if it
 * cannot be a numeral.
 */
export function romanValues(token: string): number[] {
  let variants = [""];
  for (const letter of token.toLowerCase()) {
    const stands = ROMAN_LETTERS[letter];
    if (stands === undefined) return [];
    variants = variants.flatMap((v) => stands.map((s) => v + s));
    if (variants.length > 16) return [];
  }
  const values = variants
    .filter((v) => v.length > 0 && STRICT_ROMAN.test(v))
    .map(romanValue);
  return [...new Set(values)];
}

/** What a misread figure of a section number can stand for. */
const FIGURES: Readonly<Record<string, readonly string[]>> = {
  i: ["1"],
  l: ["1"],
  I: ["1"],
  t: ["1"],
  τ: ["1"],
  "!": ["1"],
  o: ["0"],
  O: ["0"],
  ο: ["0"],
  n: ["11"],
  y: ["7"],
  S: ["5", "8"],
  s: ["5", "8"],
  B: ["8"],
  z: ["2"],
  Z: ["2"],
};

/**
 * The numbers that a section number can stand for as the recognition gives
 * it: "lo" is 10, "i3" is 13, "n" and "II" are 11, "S" is 5 or 8. Empty if
 * it cannot be a number.
 */
export function sectionValues(token: string): number[] {
  let variants = [""];
  for (const figure of token) {
    const stands = /[0-9]/.test(figure) ? [figure] : FIGURES[figure];
    if (stands === undefined) return [];
    variants = variants.flatMap((v) => stands.map((s) => v + s));
  }
  const values = variants
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 99);
  return [...new Set(values)];
}

export interface HeadReading {
  /** The numbers the first section of the page can be; empty if not read. */
  first: number[];
  /** The numbers the last section of the page can be; empty if not read. */
  last: number[];
  /** True if the head names two chapters ("iv. 9-v. 5"). */
  twoChapters: boolean;
}

/**
 * Reads what follows the title in a running head: " iv. 9-v. 5", " ii. 3-6",
 * " xxxvi. 4" (one section). Null if it has no such shape.
 */
export function readHeadTail(tail: string): HeadReading | null {
  const clean = tail
    .replace(/[‘’'"“”°»«|()[\]\\]/g, " ")
    .replace(/[—–=~+]/g, "-")
    .replace(/-[\s-]*/g, "-")
    .trim();
  const tokens = (part: string): string[] =>
    part.split(/[\s.,:;]+/).filter((t) => t.length > 0);
  const dash = clean.indexOf("-");
  const left = tokens(dash < 0 ? clean : clean.slice(0, dash));
  const right = dash < 0 ? [] : tokens(clean.slice(dash + 1));
  if (left.length !== 2) return null;
  const first = sectionValues(left[1] ?? "");
  if (dash < 0) return { first, last: first, twoChapters: false };
  if (right.length === 1) {
    return { first, last: sectionValues(right[0] ?? ""), twoChapters: false };
  }
  if (right.length !== 2) return { first, last: [], twoChapters: false };
  // "7-1 1" is 7-11: no page ends in chapter 1 of a second chapter.
  const [chapter, section] = [right[0] ?? "", right[1] ?? ""];
  if (/^[1Iil]$/.test(chapter) && /^[1Iil]$/.test(section)) {
    return { first, last: [11], twoChapters: false };
  }
  return { first, last: sectionValues(section), twoChapters: true };
}

export interface Opening {
  chapter: number;
  /** True if the numeral opens the line. */
  atStart: boolean;
}

/**
 * The chapters that open in a line: a numeral in capitals, a stop and a
 * word in capitals, at the start of the line or after the end of a sentence
 * ("XXIV. It chanced that", "slew the king. VI. At the beginning"). They
 * are taken in order: the first must be the chapter after `last` or the
 * one after that, and so on.
 */
export function chapterOpenings(line: string, last: number): Opening[] {
  const found: Opening[] = [];
  const pattern =
    /(^\W{0,2}|[.!?:;"”’')]\s+)([A-Z0-9l!]{1,8}(?: [A-Z0-9l!]{1,3}){0,3})[.,]\s+["“‘']?\p{Lu}/gu;
  let chapter = last;
  for (const match of line.trim().matchAll(pattern)) {
    // "XLI I." is XLII, "XL VI 1 1." is XLVIII: the recognition parts them.
    const values = romanValues((match[2] ?? "").replace(/ /g, ""));
    const opened = [chapter + 1, chapter + 2].find((n) => values.includes(n));
    if (opened === undefined) continue;
    found.push({ chapter: opened, atStart: match.index === 0 });
    chapter = opened;
  }
  return found;
}

// ---------------------------------------------------------------------------
// Options

interface DivisionOptions {
  id: string;
  title: string;
  work?: string;
  division: number[];
  levels: 1 | 2;
  pages: [number, number];
  originals?: number[];
  chapters?: number;
  head?: RegExp;
}

interface Options {
  translator?: string;
  facingError: number;
  divisions: DivisionOptions[];
}

const KEYS = ["source", "layout", "translator", "facingError", "divisions"];
const DIVISION_KEYS = [
  "id",
  "title",
  "work",
  "division",
  "levels",
  "pages",
  "originals",
  "chapters",
  "head",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWhole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function readOptions(raw: Raw, at: string): Options {
  const bad = (message: string): never => {
    throw new PassagesError(`${at}: ${message}`);
  };
  for (const key of Object.keys(raw)) {
    if (!KEYS.includes(key)) {
      bad(`unknown key "${key}" for the layout "latin-loeb-prose"`);
    }
  }
  const translator = raw["translator"];
  if (translator !== undefined && typeof translator !== "string") {
    bad(`"translator" must be a key of "people"`);
  }
  const facingError = raw["facingError"];
  if (!isWhole(facingError)) {
    bad(`"facingError" must be a whole number, 0 or more`);
  }
  const list = raw["divisions"];
  if (!Array.isArray(list) || list.length === 0) {
    bad(`"divisions" must be a list with at least one division`);
  }
  const divisions: DivisionOptions[] = [];
  for (const [k, entry] of (list as unknown[]).entries()) {
    const where = `"divisions"[${k}]`;
    if (!isRecord(entry)) {
      bad(`${where} must be an object`);
      continue;
    }
    for (const key of Object.keys(entry)) {
      if (!DIVISION_KEYS.includes(key)) bad(`${where}: unknown key "${key}"`);
    }
    const { id, title, work, pages, originals, chapters, head } = entry;
    if (typeof id !== "string" || id === "") bad(`${where}: "id" is missing`);
    if (typeof title !== "string" || title === "") {
      bad(`${where}: "title" is missing`);
    }
    if (work !== undefined && typeof work !== "string") {
      bad(`${where}: "work" must be a work id`);
    }
    const division = entry["division"] ?? [];
    if (!Array.isArray(division) || !division.every(isWhole)) {
      bad(`${where}: "division" must be a list of whole numbers`);
    }
    const levels = entry["levels"] ?? 2;
    if (levels !== 1 && levels !== 2) bad(`${where}: "levels" must be 1 or 2`);
    if (
      !Array.isArray(pages) ||
      pages.length !== 2 ||
      !pages.every(isWhole) ||
      (pages[1] as number) < (pages[0] as number) ||
      ((pages[1] as number) - (pages[0] as number)) % 2 !== 0
    ) {
      bad(
        `${where}: "pages" must be the first and the last translation page, an even number of pages apart`,
      );
    }
    if (
      originals !== undefined &&
      (!Array.isArray(originals) || !originals.every(isWhole))
    ) {
      bad(`${where}: "originals" must be a list of scan pages`);
    }
    if (chapters !== undefined && (!isWhole(chapters) || chapters < 1)) {
      bad(`${where}: "chapters" must be a whole number, at least 1`);
    }
    let pattern: RegExp | undefined;
    if (head !== undefined) {
      if (typeof head !== "string" || head === "") {
        bad(`${where}: "head" must be a regular expression`);
      }
      try {
        pattern = new RegExp(head as string, "u");
      } catch {
        bad(`${where}: "head" is not a regular expression`);
      }
    }
    divisions.push({
      id: id as string,
      title: title as string,
      ...(work === undefined ? {} : { work: work as string }),
      division: division as number[],
      levels: levels as 1 | 2,
      pages: pages as [number, number],
      ...(originals === undefined ? {} : { originals: originals as number[] }),
      ...(chapters === undefined ? {} : { chapters: chapters as number }),
      ...(pattern === undefined ? {} : { head: pattern }),
    });
  }
  const ids = divisions.map((d) => d.id);
  if (new Set(ids).size !== ids.length) bad(`two divisions have the same id`);
  return {
    ...(translator === undefined ? {} : { translator: translator as string }),
    facingError: facingError as number,
    divisions,
  };
}

// ---------------------------------------------------------------------------
// Building

/** A place in a division: [chapter, section], or [section]. */
type Place = number[];

interface Sure {
  first?: Place;
  last?: Place;
}

/** The override of a page for a division, checked. */
function sureOf(
  context: BuildContext,
  division: DivisionOptions,
  page: number,
): Sure {
  const data = context.overrideData(page);
  if (data === undefined) return {};
  // One page can hold the end of one division and the start of the next.
  if (isRecord(data) && data[division.id] === undefined) return {};
  const mine = isRecord(data) ? data[division.id] : undefined;
  if (!isRecord(mine)) {
    throw new PassagesError(
      `${context.volume}: the override "data" of scan page ${page} must be {"${division.id}": {"first": […], "last": […]}}`,
    );
  }
  const sure: Sure = {};
  for (const key of Object.keys(mine)) {
    const value = mine[key];
    if (
      (key !== "first" && key !== "last") ||
      !Array.isArray(value) ||
      value.length !== division.levels ||
      !value.every((n) => isWhole(n) && n >= 1)
    ) {
      throw new PassagesError(
        `${context.volume}: the override "data" of scan page ${page} for "${division.id}" takes "first" and "last", each a list of ${division.levels} whole number(s)`,
      );
    }
    sure[key] = value as number[];
  }
  return sure;
}

interface Numbered {
  spans: number[][];
  estimated: number[];
  maxError: number;
}

interface PageRead {
  page: number;
  sure: Sure;
  head: HeadReading | null;
  /** The chapters that open on the page, in order. */
  opens: number[];
  /** True if the first of them opens the page. */
  top: boolean;
  /** True if the text shows a chapter opening that the head does not name. */
  doubt: boolean;
}

/** True if the line opens with something like a numeral and a stop. */
function numeralOpens(line: string | undefined): boolean {
  return /^\W{0,2}[IVXLl1!]{1,8}(?: [IVXLl1!]{1,3}){0,3}[.,]\s+["“‘']?\p{Lu}/u.test(
    (line ?? "").trim(),
  );
}

/**
 * Where the chapters open. A head that was read says it: it names two
 * chapters where one opens inside the page, and it starts at section 1,
 * after a page that did not end in section 1, where one opens the page.
 * The numerals in the text bear the heads out where they were recognised,
 * and stand in for a head that was not read.
 */
function readPages(
  context: BuildContext,
  division: DivisionOptions,
  pages: readonly number[],
): PageRead[] {
  const raw = pages.map((page) => {
    const lines = (context.facts.get(page)?.lines ?? []).filter(
      (line) => line.trim() !== "",
    );
    let head: HeadReading | null = null;
    let headAt = -1;
    if (division.head !== undefined) {
      for (let k = 0; k < Math.min(3, lines.length) && headAt < 0; k += 1) {
        const line = lines[k] ?? "";
        const match = division.head.exec(line);
        if (match === null) continue;
        headAt = k;
        head = readHeadTail(line.slice(match.index + match[0].length));
      }
    }
    return {
      page,
      sure: sureOf(context, division, page),
      head,
      body: lines.slice(headAt + 1),
    };
  });
  let chapter = 0;
  return raw.map(({ page, sure, head, body }, at) => {
    const opens: number[] = [];
    let top = false;
    let doubt = false;
    if (division.levels === 2) {
      if (sure.first?.[0] !== undefined) chapter = sure.first[0];
      // The numerals of the text, taken strictly in order.
      const inText: Opening[] = [];
      let last = chapter;
      for (const [k, line] of body.entries()) {
        for (const opening of chapterOpenings(line, last)) {
          inText.push({ ...opening, atStart: opening.atStart && k === 0 });
          last = opening.chapter;
        }
      }
      const before = raw[at - 1]?.head ?? null;
      if (at === 0 && sure.first === undefined) {
        // The first chapter of a division opens it, under its title.
        top = true;
        opens.push((chapter += 1));
        if (head?.twoChapters === true) opens.push((chapter += 1));
        if (head === null) {
          for (const opening of inText) {
            if (opening.chapter > chapter) opens.push((chapter += 1));
          }
        }
      } else if (head !== null) {
        const startsAtOne = head.first.includes(1) && sure.first === undefined;
        const follows = before !== null && !before.last.includes(1);
        if (startsAtOne && (numeralOpens(body[0]) || follows)) {
          top = true;
          opens.push((chapter += 1));
        }
        if (head.twoChapters) {
          // A short chapter can open and end inside the page ("xxiii.
          // 6-xxv. 1"): then the text shows two numerals in order.
          const inside = inText.filter((opening) => !opening.atStart).length;
          for (let n = 0; n < Math.max(1, inside); n += 1) {
            opens.push((chapter += 1));
          }
        }
        doubt = inText.length > opens.length;
      } else {
        for (const opening of inText) {
          if (opening.chapter === chapter + 2) {
            context.report(
              `${division.id}: the numeral of chapter ${chapter + 1} was not found before chapter ${opening.chapter} opens on scan page ${page}, whose head was not read; chapter ${chapter + 1} is taken to open on that page too. Look at the page and set an override`,
            );
            opens.push((chapter += 1));
          }
          if (opens.length === 0 && opening.atStart) top = true;
          opens.push((chapter += 1));
        }
      }
      if (sure.last?.[0] !== undefined) chapter = sure.last[0];
    }
    return { page, sure, head, opens, top, doubt };
  });
}

/** The translation pages of a division, numbered. */
function numberTranslation(
  context: BuildContext,
  division: DivisionOptions,
  pages: readonly number[],
): Numbered {
  const reads = readPages(context, division, pages);
  const estimated = new Set<number>();
  const doubted: number[] = [];
  let maxError = 1;
  const firsts: Place[] = [];
  const lasts: Place[] = [];
  let chapter = 0;
  for (const [k, read] of reads.entries()) {
    const next = reads[k + 1];
    // Chapters.
    let firstChapter = read.top ? (read.opens[0] ?? chapter) : chapter;
    if (k === 0 && firstChapter === 0) firstChapter = read.opens[0] ?? 1;
    let lastChapter = read.opens.at(-1) ?? firstChapter;
    if (division.levels === 2) {
      firstChapter = read.sure.first?.[0] ?? firstChapter;
      lastChapter = read.sure.last?.[0] ?? Math.max(lastChapter, firstChapter);
    }
    chapter = lastChapter;
    // Sections: the start of this page was settled with the page before.
    const startsChapter =
      division.levels === 2 && (k === 0 || read.top) && !read.sure.first;
    const before = lasts[k - 1];
    let first: number | undefined = read.sure.first?.at(-1);
    let last: number | undefined = read.sure.last?.at(-1);
    if (first === undefined && startsChapter) first = 1;
    if (first === undefined) {
      const carried = firsts[k]?.at(-1);
      first = carried ?? read.head?.first[0] ?? before?.at(-1);
      if (carried === undefined) estimated.add(read.page);
    }
    {
      // An end set by an override still settles the start of the next page.
      const mine = last !== undefined ? [last] : (read.head?.last ?? []);
      const nextSure = next?.sure.first?.at(-1);
      const nextTop =
        division.levels === 2 &&
        next !== undefined &&
        (next.sure.first === undefined
          ? next.top
          : (next.sure.first[0] ?? 0) > lastChapter);
      const theirs =
        next === undefined || nextTop
          ? []
          : nextSure !== undefined
            ? [nextSure]
            : (next.head?.first ?? []);
      const agreed = mine.find(
        (b) => theirs.includes(b) || theirs.includes(b + 1),
      );
      if (agreed !== undefined) {
        last = agreed;
        if (next !== undefined && nextSure === undefined) {
          firsts[k + 1] = [theirs.includes(agreed) ? agreed : agreed + 1];
        }
      } else if (next === undefined || nextTop) {
        // The last page of a chapter or of the division: one witness.
        last = mine[0];
        if (last === undefined) {
          last = first;
          estimated.add(read.page);
        }
      } else if (mine.length > 0 && theirs.length === 0) {
        last = mine[0];
        if (nextSure === undefined) estimated.add(next.page);
        firsts[k + 1] = [mine[0] ?? 1];
      } else if (mine.length === 0 && theirs.length > 0) {
        last = theirs[0];
        estimated.add(read.page);
        firsts[k + 1] = [theirs[0] ?? 1];
      } else if (mine.length > 0) {
        // Two heads that contradict each other.
        last = mine[0];
        firsts[k + 1] = [theirs[0] ?? 1];
        estimated.add(read.page);
        estimated.add(next.page);
        doubted.push(read.page);
        maxError = Math.max(
          maxError,
          Math.abs((theirs[0] ?? 0) - (mine[0] ?? 0)),
        );
      } else {
        last = first;
        estimated.add(read.page);
        estimated.add(next.page);
      }
    }
    const f = first ?? 1;
    let l = last ?? f;
    if (firstChapter === lastChapter && l < f && !read.sure.last) {
      doubted.push(read.page);
      estimated.add(read.page);
      maxError = Math.max(maxError, f - l);
      l = f;
    }
    if (read.sure.first !== undefined && read.sure.last !== undefined) {
      estimated.delete(read.page);
    }
    firsts[k] = division.levels === 2 ? [firstChapter, f] : [f];
    lasts[k] = division.levels === 2 ? [lastChapter, l] : [l];
    if (read.doubt && !read.sure.last && !doubted.includes(read.page)) {
      doubted.push(read.page);
      estimated.add(read.page);
    }
  }
  const found = lasts.at(-1)?.[0];
  if (division.chapters !== undefined && found !== division.chapters) {
    throw new PassagesError(
      `${context.volume}: division "${division.id}" has ${division.chapters} chapters by its profile, but the build found ${found ?? 0}: a chapter opening was missed or taken twice. Look at the report and set overrides`,
    );
  }
  if (doubted.length > 0) {
    context.report(
      `${division.id}: the running heads of scan pages ${ranges(doubted)} do not agree with the pages beside them or with the chapters that open in the text; the pages are estimated. Look at them and set an override`,
    );
  }
  const unread = [...estimated].filter((page) => !doubted.includes(page));
  if (unread.length > 0) {
    context.report(
      `${division.id}: the sections of scan pages ${ranges(unread)} were not read from their own head; they are taken from the pages beside them and estimated, off by at most a section`,
    );
  }
  return {
    spans: reads.map((read, k) => [
      read.page,
      ...(firsts[k] ?? []),
      ...(lasts[k] ?? []),
    ]),
    estimated: [...estimated].sort((a, b) => a - b),
    maxError,
  };
}

function textPart(
  division: DivisionOptions,
  source: string,
  side: "translation" | "original",
  numbered: Numbered,
  translator: string | undefined,
): IndexPart {
  const pages = numbered.spans.map((span) => span[0] ?? 0);
  return {
    id: side === "original" ? `${division.id}-original` : division.id,
    kind: "text",
    title: division.title,
    pages: [Math.min(...pages), Math.max(...pages)],
    source,
    ...(division.work === undefined ? {} : { work: division.work }),
    ...(division.division.length === 0 ? {} : { division: division.division }),
    side,
    ...(translator === undefined || side === "original" ? {} : { translator }),
    spans: numbered.spans,
    ...(numbered.estimated.length === 0
      ? {}
      : { estimated: numbered.estimated, maxError: numbered.maxError }),
  };
}

export const latinLoebProseLayout: Layout = {
  name: "latin-loeb-prose",
  read(raw, at) {
    const options = readOptions(raw, at);
    return {
      build(context, source) {
        const parts: IndexPart[] = [];
        for (const division of options.divisions) {
          const translation: number[] = [];
          for (let p = division.pages[0]; p <= division.pages[1]; p += 2) {
            translation.push(p);
          }
          const originals = division.originals ?? translation.map((p) => p - 1);
          for (const page of [...translation, ...originals]) {
            if (!context.facts.has(page)) {
              throw new PassagesError(
                `${context.volume}: division "${division.id}" names scan page ${page}, which does not exist`,
              );
            }
          }
          const numbered = numberTranslation(context, division, translation);
          parts.push(
            textPart(
              division,
              source,
              "translation",
              numbered,
              options.translator,
            ),
          );
          // An original page takes the range of the translation page after
          // it (or, for a last original page without one, before it).
          const facing = (page: number): number[] | undefined =>
            numbered.spans.find((span) => span[0] === page + 1) ??
            numbered.spans.find((span) => span[0] === page - 1) ??
            numbered.spans.at(-1);
          const estimated: number[] = [];
          const spans = originals.map((page) => {
            const sure = sureOf(context, division, page);
            const faced = facing(page) ?? [];
            const n = division.levels;
            const set = sure.first !== undefined && sure.last !== undefined;
            const doubtful =
              options.facingError > 0 ||
              numbered.estimated.includes(faced[0] ?? -1);
            if (!set && doubtful) estimated.push(page);
            return [
              page,
              ...(sure.first ?? faced.slice(1, 1 + n)),
              ...(sure.last ?? faced.slice(1 + n)),
            ];
          });
          const worst = numbered.estimated.length > 0 ? numbered.maxError : 0;
          parts.push(
            textPart(
              division,
              source,
              "original",
              {
                spans,
                estimated,
                maxError: Math.max(1, options.facingError + worst),
              },
              undefined,
            ),
          );
        }
        return parts;
      },
    };
  },
};
