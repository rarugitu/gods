// Chapters that are marked in the outer margin of a prose text, by the word
// "Chapter", a roman numeral and a summary, with nothing in the text block
// itself (Laing's Heimskringla). The last level of the address is the
// chapter.
//
// The recognition puts the marks of a left-hand page before its text
// ("Chapter" on one line, "III." on the next) and scatters those of a
// right-hand page over the ends of the text lines, where the numeral is
// mostly lost ("… in Asia was Chapter"). So the mode counts the marks: each
// "Chapter" opens the next chapter. A numeral that was read beside a mark is
// the check on the count. Where it agrees, the count up to there stands.
// Where it is higher than the count, marks were lost since the last place
// that is certain: the chapters between open somewhere on those pages, which
// are marked `estimated`, and the count goes on from the numeral.
//
// A page takes the chapters that open on it, and the chapter that runs on
// from the page before, unless an override says that the page starts with a
// chapter. A page on which no chapter opens carries on the last one.
//
// Overrides (after a look at the page image):
//   data   {"opens": [first, last]}: the chapters that open on the page;
//          {"opens": []}: none opens there. Add "top": true if the first of
//          them opens at the very top of the page, so that no text of the
//          chapter before stands on it.

import { PassagesError } from "../passages.ts";
import { ranges } from "../passages-pages.ts";
import type { PageFacts } from "../passages-pages.ts";
import type { NumberingMode, NumberingResult } from "./types.ts";

/** A mark in the margin: the numeral beside it, if one was read. */
export interface ChapterMark {
  numeral: number | null;
}

// The word, as the recognition gives it: "Chapter", "Chaptek", "Chaptee".
const WORD = /\bChap[tl][eo][rkeb]\b\.?/u;
const NUMERAL = /^[IVXLC]+$/u;
const VALUES: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };

/** The value of a roman numeral in capitals, or null if it is not one. */
export function readRoman(token: string): number | null {
  if (!NUMERAL.test(token)) return null;
  let total = 0;
  for (let at = 0; at < token.length; at++) {
    const value = VALUES[token[at] ?? ""] ?? 0;
    const next = VALUES[token[at + 1] ?? ""] ?? 0;
    total += value < next ? -value : value;
  }
  // Only numerals that are written as they should be ("IIII" is not).
  return toRoman(total) === token ? total : null;
}

function toRoman(value: number): string {
  const steps: [number, string][] = [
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
  let out = "";
  for (const [step, letters] of steps) {
    while (rest >= step) {
      out += letters;
      rest -= step;
    }
  }
  return out;
}

/** The chapter marks of a page, in the order of its lines. */
export function chapterMarksOf(facts: PageFacts): ChapterMark[] {
  const marks: ChapterMark[] = [];
  facts.lines.forEach((line, at) => {
    const match = WORD.exec(line);
    if (match === null) return;
    // The numeral stands after the word on its line, or alone on the next.
    const after = line.slice(match.index + match[0].length).trim();
    const beside = /^([IVXLC]+)\.?$/u.exec(after);
    const below =
      after === ""
        ? /^([IVXLC]+)\.?$/u.exec((facts.lines[at + 1] ?? "").trim())
        : null;
    const token = beside?.[1] ?? below?.[1];
    marks.push({ numeral: token === undefined ? null : readRoman(token) });
  });
  return marks;
}

interface Seen {
  /** The chapters that open on the page: [first, last], or null for none. */
  opens: [number, number] | null;
  top: boolean;
}

function seenOf(data: unknown, at: string): Seen | undefined {
  if (data === undefined) return undefined;
  const fault = new PassagesError(
    `${at}: the "data" of an override must be {"opens": [first, last]} or {"opens": []}, with "top": true if the first chapter opens at the top of the page`,
  );
  if (typeof data !== "object" || data === null) throw fault;
  const record = data as Record<string, unknown>;
  const opens = record["opens"];
  const top = record["top"] ?? false;
  if (!Array.isArray(opens) || typeof top !== "boolean") throw fault;
  if (Object.keys(record).some((key) => key !== "opens" && key !== "top"))
    throw fault;
  if (opens.length === 0) {
    if (top) throw fault;
    return { opens: null, top: false };
  }
  const [first, last]: unknown[] = opens;
  if (
    opens.length !== 2 ||
    typeof first !== "number" ||
    typeof last !== "number" ||
    !Number.isInteger(first) ||
    !Number.isInteger(last) ||
    first < 1 ||
    last < first
  )
    throw fault;
  return { opens: [first, last], top };
}

interface PageRead {
  page: number;
  opened: number[];
  top: boolean;
  /** How the chapters of the page are known. */
  by: "seen" | "numeral" | "count";
}

export const norseMarginChaptersNumbering: NumberingMode = {
  name: "norse-margin-chapters",
  keys: ["chapterMaxGap"],
  read(raw, at) {
    const maxGap = raw["chapterMaxGap"] ?? 5;
    if (typeof maxGap !== "number" || !Number.isInteger(maxGap) || maxGap < 0) {
      throw new PassagesError(`${at}: "chapterMaxGap" must be a whole number`);
    }
    return {
      number({ context, pages, label }) {
        const where = `${context.volume}, ${label}`;
        const reads: PageRead[] = [];
        const estimated = new Set<number>();
        const misread: string[] = [];
        let maxError = 0;
        let last = 0;
        // The index in `reads` of the last page that is certain as a whole
        // (seen), or the page of the last numeral that agreed (after which
        // a mark may still have been lost on that page).
        let anchor = -1;
        let anchorWhole = true;
        const unsure = (gap: number): void => {
          const from = anchorWhole ? anchor + 1 : Math.max(anchor, 0);
          for (const read of reads.slice(from)) estimated.add(read.page);
          maxError = Math.max(maxError, gap);
        };
        for (const page of pages) {
          const facts = context.facts.get(page);
          if (facts === undefined || facts.textLines === 0) continue;
          const seen = seenOf(
            context.overrideData(page),
            `${where}, scan page ${page}`,
          );
          const read: PageRead = { page, opened: [], top: false, by: "count" };
          reads.push(read);
          if (seen !== undefined) {
            read.by = "seen";
            read.top = seen.top;
            if (seen.opens !== null) {
              const [first, final] = seen.opens;
              if (first <= last) {
                throw new PassagesError(
                  `${where}: the override says that chapter ${first} opens on scan page ${page}, but chapter ${last} opened before the page. Look at the pages before it`,
                );
              }
              if (first > last + 1) {
                // Chapters were lost on the pages before this one.
                const gap = first - last - 1;
                const before = reads.slice(0, -1);
                const from = anchorWhole ? anchor + 1 : Math.max(anchor, 0);
                const open = before.slice(from);
                if (open.length === 0) {
                  throw new PassagesError(
                    `${where}: the override says that chapter ${first} opens first on scan page ${page}, but the pages before it end with chapter ${last} and all of them were seen`,
                  );
                }
                for (const r of open) estimated.add(r.page);
                maxError = Math.max(maxError, gap);
                const holder = open[open.length - 1];
                for (let n = last + 1; n < first; n++) holder?.opened.push(n);
                context.report(
                  `${label}: chapter${gap === 1 ? "" : "s"} ${last + 1}${gap === 1 ? "" : `–${first - 1}`} must open on scan pages ${ranges(open.map((r) => r.page))}, where the mark was not read; the pages are marked estimated. Look at them and say in the overrides which chapters open on each`,
                );
              }
              for (let n = first; n <= final; n++) read.opened.push(n);
              last = final;
            }
            anchor = reads.length - 1;
            anchorWhole = true;
            continue;
          }
          for (const mark of chapterMarksOf(facts)) {
            const due = last + 1;
            if (mark.numeral === null) {
              read.opened.push(due);
              last = due;
              continue;
            }
            if (mark.numeral === due) {
              read.opened.push(due);
              last = due;
              read.by = "numeral";
              anchor = reads.length - 1;
              anchorWhole = false;
              continue;
            }
            if (mark.numeral > due && mark.numeral - due <= maxGap) {
              const gap = mark.numeral - due;
              unsure(gap);
              context.report(
                `${label}: the mark of chapter ${mark.numeral} stands on scan page ${page} where chapter ${due} is due: ${gap} mark${gap === 1 ? " was" : "s were"} lost on scan pages ${ranges(reads.slice(anchorWhole ? anchor + 1 : Math.max(anchor, 0)).map((r) => r.page))}, which are marked estimated. Look at them and say in the overrides which chapters open on each`,
              );
              for (let n = due; n <= mark.numeral; n++) read.opened.push(n);
              last = mark.numeral;
              read.by = "numeral";
              anchor = reads.length - 1;
              anchorWhole = false;
              continue;
            }
            // A numeral that cannot be right: the mark still counts.
            misread.push(
              `"${toRoman(mark.numeral)}" on scan page ${page}, where chapter ${due} is due`,
            );
            read.opened.push(due);
            last = due;
          }
        }
        if (last === 0) {
          throw new PassagesError(
            `${where}: no chapter mark was read on scan pages ${ranges(pages)}; the numbering "norse-margin-chapters" needs the word "Chapter" in the margin`,
          );
        }
        if (misread.length > 0) {
          context.report(
            `${label}: numerals beside a chapter mark that do not fit the count and were not used: ${misread.join("; ")}`,
          );
        }
        const spans: number[][] = [];
        const counted: number[] = [];
        let open = 0;
        for (const read of reads) {
          const first = read.opened[0];
          const final = read.opened[read.opened.length - 1];
          if (first === undefined || final === undefined) {
            const value = Math.max(open, 1);
            spans.push([read.page, value, value]);
          } else {
            spans.push([
              read.page,
              read.top || open === 0 ? first : open,
              final,
            ]);
            open = final;
          }
          if (read.by === "count" && !estimated.has(read.page))
            counted.push(read.page);
        }
        if (counted.length > 0) {
          context.report(
            `${label}: the chapters of scan pages ${ranges(counted)} follow by counting the marks from a page where the numeral was read or that was seen; no numeral was read on them`,
          );
        }
        const result: NumberingResult = { spans };
        if (counted.length > 0) result.counted = counted;
        const marked = [...estimated].sort((a, b) => a - b);
        if (marked.length > 0) {
          result.estimated = marked;
          result.maxError = maxError;
        }
        return result;
      },
    };
  },
};
