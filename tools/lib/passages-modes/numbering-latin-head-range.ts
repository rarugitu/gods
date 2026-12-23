// Latin verse whose running head names the lines of the page, with the
// English prose translation on the page facing it: Frazer's Fasti of 1929
// ("12 JANUARY I. 163-194" above the Latin, "OMENS AT NEW YEAR 13" above
// the English). Used with the layout "books" and "sides".
//
// The original side: the head gives the first and the last line of the
// page. The recognition misreads some heads ("505-590" for 565-590,
// "MARCH ills BBs"), so a range is believed only if it is about as long as
// the lines of verse counted on the page. A page whose head is not
// believed, and the first page of a book, which has a heading and no range,
// is counted on from its neighbours. The margin numbers of this edition are
// of no use: they stand in the LEFT margin, and the recognition puts them
// in a heap above the page or in front of their lines ("165 post ea
// mirabar"). The critical notes at the foot open with the number of a line
// and a stop ("165. post haec scitabar Bentley."); everything from the
// first such line down is notes.
//
// The translation side takes the lines of the original page it faces, as
// in numbering-latin-facing.ts, and is marked `estimated` with the option
// "facingError" as its `maxError`.
//
// Options:
//   facingError   whole number, at least 1: the most lines a translation
//                 page was seen to run over the page it faces
//
// The overrides `firstLine` and `lines` are those of the ORIGINAL pages;
// the translation follows them.

import { letterCount } from "../passages-pages.ts";
import type { PageFacts } from "../passages-pages.ts";
import { facingNumbering, readFacingError } from "./latin-lines.ts";
import type { PageReading } from "./latin-lines.ts";
import type { NumberingMode } from "./types.ts";

/** A line of verse has at least this many letters. */
const SHORTEST_LINE = 12;

/** No line of verse is longer than this; the small type of the notes is. */
const LONGEST_VERSE = 64;

/** A line opens with a number and a stop: "293. utrumque", "170, nec". */
const NUMBERED = /^[^\p{L}0-9]{0,2}([0-9IlOo$]{1,4})\s?[.,:;-]\s*\p{L}/u;

/** No page holds more lines of verse than this. */
const MOST_LINES = 60;

/** A range in the head may differ this much from the lines counted. */
const TOLERANCE = 3;

/** The weight of a range that was read: firm (../passages-fit.ts). */
const FIRM = 3;

/** "… 163-194", "… 27—60", "… 9II-940" at the end of a head. */
const RANGE =
  /(?:^|[\s.,])([0-9IlOo]{1,4})\s*[-–—~]+\s*([0-9IlOo]{1,4})\s*\.?$/u;

function digits(text: string): number {
  return Number(text.replace(/[Il]/g, "1").replace(/[Oo$]/g, "0"));
}

/**
 * The two numbers that the running head of a page ends in: the last line
 * above the verse that ends in a range ("12 JANUARY I. 163-194"). Null if
 * there is none. The numbers are as the recognition gives
 * them: `headRangeReading` decides which of them to believe.
 */
export function headRange(head: readonly string[]): [number, number] | null {
  for (const line of [...head].reverse()) {
    const match = RANGE.exec(line.trim());
    if (match?.[1] === undefined || match[2] === undefined) continue;
    const from = digits(match[1]);
    if (from >= 1) return [from, digits(match[2])];
  }
  return null;
}

/**
 * True if the line holds the mark of a manuscript: a short word with two
 * capitals ("AUMm:", "dUDXM"), or a figure and up to three letters ("4S:",
 * "m1"). No word of the verse looks like that; a word of four letters or
 * more that is all capitals is a word ("DIDO").
 */
export function hasSiglum(line: string): boolean {
  return line.split(/\s+/).some((raw) => {
    const token = raw.replace(/[:.,;)\]?!'’*]+$/u, "");
    if (token.length < 2 || token.length > 8) return false;
    if (/^\p{Lu}{4,}$/u.test(token)) return false;
    return (
      /\p{Lu}.*\p{Lu}/u.test(token) ||
      /^[0-9]\p{Lu}{1,3}$/u.test(token) ||
      /^\p{L}{1,3}[0-9]$/u.test(token)
    );
  });
}

/**
 * True if the line looks like a line of the notes at the foot: it opens
 * with the number of a line and a stop ("165. post haec", "31-32. These
 * two lines"), or with the stop alone where the recognition put the number
 * elsewhere (". anno A: annum U"); or it holds the mark of a manuscript; or
 * it is longer than a line of verse, as lines in the small type are.
 */
export function noteLike(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length > LONGEST_VERSE) return true;
  if (/^\.\s*\p{L}/u.test(trimmed)) return true;
  if (/^[0-9]{1,4}\s*[-–—,]\s*[0-9]{1,4}\s*[.,]/u.test(trimmed)) return true;
  const token = NUMBERED.exec(trimmed)?.[1];
  if (token !== undefined && /[0-9]/.test(token)) return true;
  return hasSiglum(trimmed);
}

/**
 * A page in two: what stands above its first line of verse (the running
 * head, the heading of a book, the heap of margin numbers), and its lines
 * of verse down to the notes.
 *
 * The notes start at the first line that looks like a note, unless the
 * three lines after it are plain lines of verse: then it was a line of
 * verse whose margin number was read with a speck ("685; dixerat. illa
 * deum promisso", "66, nec foret Othryades").
 */
export function headAndVerse(facts: PageFacts): {
  head: string[];
  verse: string[];
} {
  const isVerse = (line: string): boolean =>
    letterCount(line) >= SHORTEST_LINE && /\p{Ll}{2}/u.test(line);
  const plain = (line: string): boolean => isVerse(line) && !noteLike(line);
  const { lines } = facts;
  const opensNotes = (at: number): boolean => {
    if (!noteLike(lines[at] ?? "")) return false;
    const next = lines.slice(at + 1, at + 4);
    return !(next.length === 3 && next.every(plain));
  };
  const first = lines.findIndex((line, at) => isVerse(line) && !opensNotes(at));
  if (first < 0) return { head: [...lines], verse: [] };
  const notes = lines.findIndex((_, at) => at > first && opensNotes(at));
  return {
    head: lines.slice(0, first),
    verse: lines.slice(first, notes < 0 ? lines.length : notes).filter(isVerse),
  };
}

/**
 * What a page says about its lines.
 *
 * The first number of its head is believed if the page before ends, by its
 * own head, on the line before it, or if its two numbers span about as
 * many lines as were counted on the page. The count of the page is then
 * the span of the two numbers, if that is about what was counted or the
 * head of the page after starts on the line after the second number; and
 * the lines counted otherwise ("873-8384").
 *
 * Where only the second number is borne out, by the page after, and the
 * page before says where this one starts ("505-590" between "535-564" and
 * "591-618"), the first line is taken from the page before.
 */
export function headRangeReading(
  facts: PageFacts,
  before?: PageFacts,
  after?: PageFacts,
): PageReading {
  const { head, verse } = headAndVerse(facts);
  const counted = verse.length;
  const own = headRange(head);
  if (own === null) return { count: counted, reads: [] };
  const near = (from: number, to: number): boolean =>
    Math.abs(to - from + 1 - counted) <= TOLERANCE;
  const range = (page: PageFacts | undefined): [number, number] | null =>
    page === undefined ? null : headRange(headAndVerse(page).head);
  const prev = range(before);
  const next = range(after);
  const [from, to] = own;
  const spans = near(from, to);
  const follows = prev !== null && prev[1] + 1 === from;
  const leads = next !== null && to + 1 === next[0];
  if (spans || follows) {
    // The second number is believed if the page after bears it out, or if
    // this is the last page of the book and the span could be a page.
    const whole =
      spans ||
      leads ||
      (after === undefined && to >= from && to - from < MOST_LINES);
    return {
      count: whole ? to - from + 1 : counted,
      reads: [{ value: from, weight: FIRM }],
    };
  }
  if (leads && prev !== null) {
    const start = prev[1] + 1;
    if (near(start, to)) {
      return { count: to - start + 1, reads: [{ value: start, weight: FIRM }] };
    }
  }
  return { count: counted, reads: [] };
}

export const latinHeadRangeNumbering: NumberingMode = {
  name: "latin-head-range",
  keys: ["facingError"],
  read(raw, at) {
    return facingNumbering(
      headRangeReading,
      1,
      readFacingError(raw, at, "latin-head-range"),
    );
  },
};
