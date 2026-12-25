// Chapters whose numbers stand in the running text of a prose translation,
// counted on from 1. Two ways of printing them ("chapterNumerals"):
//
//   "arabic"  an arabic number and a stop in front of the first word of the
//             chapter, anywhere in a line: "… I went no further. 32. Thus
//             much however I heard …" (Macaulay's Herodotus). Where the
//             chapter opens inside a sentence a comma stands for the stop:
//             "… and the Egyptians, 43, but as for …".
//   "roman"   a roman numeral at the start of a line, before the number 1
//             of the first paragraph: "VII. 1. As to sea-fish, …" (Mead's
//             Plutarch). A numeral without that 1 (a reference in a note at
//             the foot of the page) opens nothing.
//
// The last level of the address is the chapter. A page takes the chapters
// that open on it, and the one that the page before ended with if running
// text stands above the first opening. A page on which none opens carries on
// the last chapter; it is marked `counted`.
//
// The numbers are read with the sequence in mind: only the number that is
// due opens a chapter. An arabic number may be parted by a space ("1 08"). A
// roman numeral is compared by its shape, the upright strokes I, L, T, 1 and
// l taken for one another ("LIT" where LII is due), but only with the
// numeral that is due. A higher number is taken only if it is written
// cleanly, at most "chapterMaxGap" numbers were passed over, and the number
// after it, or the one after that, is read among the next openings; else it
// is a figure in the text or a misreading, and is not used.
//
// The numbers passed over were lost by the recognition. If the last number
// before them and the first after them stand on one page, they open there
// too. If not, they could open on either page or between: all these pages
// are marked `estimated` and reported, until an override says what opens on
// them.
//
// Numbers lost at the end of a piece are not noticed by the mode: nothing
// comes after them. Give the piece its "last" chapter in the profile, and
// the build fails if it is not reached.
//
// Options (keys of the "text" block):
//   chapterNumerals   "arabic" or "roman"
//   chapterMaxGap     how many numbers in a row may be lost; default 3
//
// Overrides (`data`, on a page seen on its image):
//   {"opens": [165, 166]}   the first and the last chapter that open on the
//                           page; the numbers of its text are then not read.
//   {"opens": []}           no chapter opens on the page.
//   "carries": true/false   beside "opens", or alone: whether text of the
//                           chapter before stands above the first opening.

import { PassagesError } from "../passages.ts";
import { ranges } from "../passages-pages.ts";
import type { PageFacts } from "../passages-pages.ts";
import type { NumberingMode, NumberingResult } from "./types.ts";

export type ChapterNumerals = "arabic" | "roman";

/** A place in the text that could open a chapter. */
export interface ChapterMark {
  /** Index into the lines of the page, and where in the line. */
  line: number;
  column: number;
  /** The number as it stands, without spaces: "108", "LIT". */
  token: string;
  /** True if the number stands in one piece. */
  clean: boolean;
}

const ARABIC =
  /(?<![\p{L}\p{N}.,:-])([0-9](?: ?[0-9]){0,2}) ?[.,](?=\s*$|\s*["“”‘’'([]{0,2}\p{L})/gu;

// The mark of a footnote can stand between the numeral and the 1 ("XXV.1
// 1."), and the numeral can be parted ("XL VI."), or have lost its stop.
const ROMAN =
  /^\W{0,2}([IVXLTl1!](?: ?[IVXLTl1!]){0,7})(?:[.,]\s?[0-9]?\s|\s)\s*[1Il]\s?[.,]/u;

export function chapterMarksIn(
  facts: PageFacts,
  numerals: ChapterNumerals,
): ChapterMark[] {
  const marks: ChapterMark[] = [];
  facts.lines.forEach((text, line) => {
    const found =
      numerals === "arabic"
        ? [...text.matchAll(ARABIC)]
        : [ROMAN.exec(text)].filter((match) => match !== null);
    for (const match of found) {
      const token = match[1] ?? "";
      marks.push({
        line,
        column: match.index,
        token: token.replaceAll(" ", ""),
        clean: !token.includes(" "),
      });
    }
  });
  return marks;
}

export function romanOf(value: number): string {
  const units: [number, string][] = [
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
  let rest = value;
  let numeral = "";
  for (const [worth, letters] of units) {
    while (rest >= worth) {
      numeral += letters;
      rest -= worth;
    }
  }
  return numeral;
}

const shape = (numeral: string): string => numeral.replace(/[ILTl1!]/g, "|");

/** True if the mark can stand for the number, by its shape. */
function standsFor(
  mark: ChapterMark,
  value: number,
  numerals: ChapterNumerals,
): boolean {
  return numerals === "arabic"
    ? mark.token === String(value)
    : shape(mark.token) === shape(romanOf(value));
}

/** True if the mark is the number, cleanly written. */
function isExactly(
  mark: ChapterMark,
  value: number,
  numerals: ChapterNumerals,
): boolean {
  return (
    mark.clean &&
    mark.token === (numerals === "arabic" ? String(value) : romanOf(value))
  );
}

/** A line of running text: more small letters than capitals, two words. */
function runningText(line: string): boolean {
  const small = (line.match(/\p{Ll}/gu) ?? []).length;
  const capitals = (line.match(/\p{Lu}/gu) ?? []).length;
  return small > capitals && (line.match(/\p{Ll}{2,}/gu) ?? []).length >= 2;
}

interface Told {
  opens?: [number, number] | [];
  carries?: boolean;
}

function toldOf(data: unknown, at: string): Told {
  if (data === undefined) return {};
  const bad = (): never => {
    throw new PassagesError(
      `${at}: the "data" of an override must be {"opens": [first, last]} or {"opens": []}, with or without "carries": true or false`,
    );
  };
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return bad();
  }
  const record = data as Record<string, unknown>;
  const keys = Object.keys(record);
  if (
    keys.length === 0 ||
    keys.some((key) => key !== "opens" && key !== "carries")
  ) {
    return bad();
  }
  const told: Told = {};
  const { opens, carries } = record;
  if (opens !== undefined) {
    if (!Array.isArray(opens)) return bad();
    const [first, last]: unknown[] = opens;
    if (opens.length === 0) told.opens = [];
    else if (
      opens.length === 2 &&
      typeof first === "number" &&
      typeof last === "number" &&
      Number.isInteger(first) &&
      Number.isInteger(last) &&
      first >= 1 &&
      last >= first
    ) {
      told.opens = [first, last];
    } else return bad();
  }
  if (carries !== undefined) {
    if (typeof carries !== "boolean") return bad();
    told.carries = carries;
  }
  return told;
}

interface PageRead {
  page: number;
  told: Told;
  lines: readonly string[];
  marks: ChapterMark[];
  /** The chapters that open on the page, in order. */
  opened: number[];
  /** Where the first of them was read. */
  top: ChapterMark | null;
}

export const chaptersInTextNumbering: NumberingMode = {
  name: "chapters-in-text",
  keys: ["chapterNumerals", "chapterMaxGap"],
  read(raw, at) {
    const numerals = raw["chapterNumerals"];
    if (numerals !== "arabic" && numerals !== "roman") {
      throw new PassagesError(
        `${at}: "chapterNumerals" must be "arabic" or "roman"`,
      );
    }
    const maxGap = raw["chapterMaxGap"] ?? 3;
    if (typeof maxGap !== "number" || !Number.isInteger(maxGap) || maxGap < 0) {
      throw new PassagesError(`${at}: "chapterMaxGap" must be a whole number`);
    }
    return {
      number({ context, pages, label }) {
        const where = `${context.volume}, ${label}`;
        const reads: PageRead[] = [];
        for (const page of pages) {
          const facts = context.facts.get(page);
          if (facts === undefined) continue;
          const told = toldOf(
            context.overrideData(page),
            `${where}, scan page ${page}`,
          );
          if (told.opens === undefined && !facts.lines.some(runningText)) {
            if (told.carries !== undefined) {
              throw new PassagesError(
                `${where}, scan page ${page}: the override says "carries", but the page has no running text and gets no address`,
              );
            }
            continue;
          }
          reads.push({
            page,
            told,
            lines: facts.lines,
            marks:
              told.opens === undefined ? chapterMarksIn(facts, numerals) : [],
            opened: [],
            top: null,
          });
        }

        const flat = reads.flatMap((read, at) =>
          read.marks.map((mark) => ({ mark, at })),
        );
        const estimated = new Set<number>();
        const lost: string[] = [];
        const unused: string[] = [];
        let maxError = 0;
        let last = 0;
        /** The numbers after `last` and before `next`, which opens at `at`. */
        const passOver = (next: number, at: number): void => {
          const count = next - last - 1;
          if (count === 0) return;
          const missing =
            count === 1 ? String(last + 1) : `${last + 1}–${next - 1}`;
          const here = reads[at];
          if (here === undefined) return;
          const from = reads.findLastIndex((r) => r.opened.length > 0);
          // Pages with an override open nothing but what it says.
          const open = reads
            .slice(Math.max(from, 0), at + 1)
            .filter((read) => read.told.opens === undefined);
          if (open.length === 0) {
            throw new PassagesError(
              `${where}: ${missing} would open between ${last} and ${next}, but the overrides say that no page from ${reads[Math.max(from, 0)]?.page ?? "?"} to ${here.page} opens ${count === 1 ? "it" : "them"}`,
            );
          }
          const only = open.length === 1 ? open[0] : undefined;
          // Of several pages the last one takes them until it is known.
          const holder = only ?? open.at(-1) ?? here;
          for (let n = last + 1; n < next; n++) holder.opened.push(n);
          if (only !== undefined) {
            lost.push(`${missing} on scan page ${only.page}`);
            return;
          }
          for (const read of open) estimated.add(read.page);
          maxError = Math.max(maxError, count);
          context.report(
            `${label}: ${missing} ${count === 1 ? "was" : "were"} not read; ${count === 1 ? "it opens" : "they open"} on scan pages ${ranges(open.map((read) => read.page))}, after ${last} and before ${next}. The pages are marked estimated. Look at them and set what opens on one of them ("data": {"opens": […]}) in the overrides`,
          );
        };
        let k = 0;
        reads.forEach((read, at) => {
          const { opens } = read.told;
          if (opens !== undefined) {
            const [first, final] = opens;
            if (first === undefined || final === undefined) return;
            if (first <= last) {
              throw new PassagesError(
                `${where}: the override says that chapter ${first} opens on scan page ${read.page}, but ${last} opened before that page`,
              );
            }
            passOver(first, at);
            for (let n = first; n <= final; n++) read.opened.push(n);
            last = final;
            return;
          }
          for (; k < flat.length && flat[k]?.at === at; k++) {
            const mark = flat[k]?.mark;
            if (mark === undefined) continue;
            let value: number | null = null;
            if (standsFor(mark, last + 1, numerals)) value = last + 1;
            else {
              for (let n = last + 2; n <= last + 1 + maxGap; n++) {
                if (!isExactly(mark, n, numerals)) continue;
                const confirmed = flat
                  .slice(k + 1, k + 5)
                  .some(
                    (later) =>
                      isExactly(later.mark, n + 1, numerals) ||
                      isExactly(later.mark, n + 2, numerals),
                  );
                if (confirmed) value = n;
              }
            }
            if (value === null) {
              unused.push(`${mark.token} on scan page ${read.page}`);
              continue;
            }
            passOver(value, at);
            read.opened.push(value);
            // A number lost before it on this page opens above it.
            if (read.top === null && read.opened[0] === value) read.top = mark;
            last = value;
          }
        });
        if (last === 0) {
          throw new PassagesError(
            `${where}: no chapter number was read on scan pages ${ranges(pages)}; the numbering "chapters-in-text" needs numbers in the text, from 1`,
          );
        }

        const spans: number[][] = [];
        const counted: number[] = [];
        const opening: number[] = [];
        let open = 0;
        for (const read of reads) {
          const first = read.opened[0];
          const final = read.opened[read.opened.length - 1];
          if (first === undefined || final === undefined) {
            if (open === 0) {
              throw new PassagesError(
                `${where}: scan page ${read.page} stands before chapter 1; leave it out of the pages of the text`,
              );
            }
            if (read.told.carries !== undefined) {
              throw new PassagesError(
                `${where}, scan page ${read.page}: the override says "carries", but no chapter opens on the page, so it says nothing; take it out`,
              );
            }
            spans.push([read.page, open, open]);
            counted.push(read.page);
            continue;
          }
          const { top } = read;
          const above =
            top === null ||
            read.lines.slice(0, top.line).some(runningText) ||
            /\p{Ll}{2,}/u.test(
              (read.lines[top.line] ?? "").slice(0, top.column),
            );
          const carries = open > 0 && (read.told.carries ?? above);
          if (open > 0 && !carries) opening.push(read.page);
          spans.push([read.page, carries ? open : first, final]);
          open = final;
        }
        if (lost.length > 0) {
          context.report(
            `${label}: numbers not read, but certain to open on one page: ${lost.join("; ")}`,
          );
        }
        if (unused.length > 0) {
          context.report(
            `${label}: numbers read in the text but not used, because they do not go on from the number before: ${unused.join(", ")}`,
          );
        }
        if (opening.length > 0) {
          context.report(
            `${label}: a chapter opens at the top of scan pages ${ranges(opening)}`,
          );
        }
        if (counted.length > 0) {
          context.report(
            `${label}: no chapter opens on scan pages ${ranges(counted)}; they carry on the chapter before`,
          );
        }
        const result: NumberingResult = { spans };
        const plain = counted.filter((page) => !estimated.has(page));
        if (plain.length > 0) result.counted = plain;
        if (estimated.size > 0) {
          result.estimated = [...estimated].sort((a, b) => a - b);
          result.maxError = maxError;
        }
        return result;
      },
    };
  },
};
