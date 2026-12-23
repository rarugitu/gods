// Every division opens on a page of its own, under a heading made of a word
// and a roman numeral: "CHAPTER XIV." (Bulfinch, The Age of Fable). The
// heading stands at the top of the page, below at most a running head, a
// page number and the caption of a picture. The page before it ends the
// division before.
//
// Options of the "text" block:
//   headingWord   the word of the heading, as printed ("CHAPTER")
//   headingLines  how many lines from the top of the page may hold the
//                 heading (default 5)
//
// The numerals are often misread ("IY" for IV, "XT" for XV, "X X 5 I V" for
// XXXIV), so a division is counted by its place in the row of headings, not
// by its numeral. The numeral is still read: one that is a well-formed
// roman numeral and is not the number of its place stops the build, because
// then a heading was missed or a line was taken for one; one that cannot be
// read is named in the report. The first number of the row comes from the
// "books" of the layout.

import { PassagesError, fromRoman } from "../passages.ts";
import { headHas, isTextLine, letterCount } from "../passages-pages.ts";
import type { DivisionStart, Separator } from "./types.ts";

const DEFAULT_LINES = 5;

/**
 * The numeral after the heading word, read strictly: spaces and the full
 * stop are dropped, "Y" is taken as "V" (the usual misreading of this
 * print). Null if what is left is not a well-formed roman numeral.
 */
export function headingNumeral(line: string, word: string): number | null {
  const at = line.toUpperCase().indexOf(word.toUpperCase());
  const rest = at < 0 ? line : line.slice(at + word.length);
  const numeral = rest.replace(/[\s.,:;]/g, "").replace(/Y/g, "V");
  if (numeral === "" || numeral !== numeral.toUpperCase()) return null;
  return fromRoman(numeral);
}

/** True if the line is the heading: the word and little else. */
function isHeading(line: string, word: string): boolean {
  if (isTextLine(line)) return false;
  if (letterCount(line) > letterCount(word) + 10) return false;
  // The word opens the line: a caption or a title that only holds a similar
  // word is not a heading.
  const opening = line.trimStart().slice(0, word.length + 2);
  return headHas(opening, word);
}

export const headingTopSeparator: Separator = {
  name: "heading-top",
  keys: ["headingWord", "headingLines"],
  read(raw, at) {
    const word = raw["headingWord"];
    if (typeof word !== "string" || word.trim() === "") {
      throw new PassagesError(
        `${at}: the separator "heading-top" needs "headingWord"`,
      );
    }
    const lines = raw["headingLines"] ?? DEFAULT_LINES;
    if (typeof lines !== "number" || !Number.isInteger(lines) || lines < 1) {
      throw new PassagesError(
        `${at}: "headingLines" must be a whole number from 1`,
      );
    }
    const books: unknown = raw["books"];
    const firstBook: unknown = Array.isArray(books) ? books[0] : undefined;
    const firstNumber = typeof firstBook === "number" ? firstBook : 1;
    return {
      find(context, pages) {
        const [start, stop] = pages;
        const starts: DivisionStart[] = [];
        for (let i = start; i <= stop; i++) {
          const facts = context.facts.get(i);
          if (facts === undefined) continue;
          const heading = facts.lines
            .slice(0, lines)
            .find((line) => isHeading(line, word));
          if (heading === undefined) continue;
          const expected = firstNumber + starts.length;
          const read = headingNumeral(heading, word);
          if (read === null) {
            context.report(
              `scan page ${i}: the heading reads "${heading.trim()}"; its numeral cannot be read, and it is taken as ${word.toLowerCase()} ${expected} by its place`,
            );
          } else if (read !== expected) {
            throw new PassagesError(
              `${context.volume}: the heading on scan page ${i} reads "${heading.trim()}" (${read}), but it is heading number ${expected} on scan pages ${start}–${stop}: a heading before it was missed, or a line was taken for a heading. Look at the pages before scan page ${i}`,
            );
          }
          starts.push({ argument: null, first: i });
        }
        return { starts, notes: [] };
      },
    };
  },
};
