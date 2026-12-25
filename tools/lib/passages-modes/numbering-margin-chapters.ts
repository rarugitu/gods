// Chapters of a prose text whose arabic numbers stand in the outer margin,
// each beside the line in which the chapter begins (Bronikowski's Herodotus
// of 1862). The last level of the address is the chapter.
//
//     tysięcy sto dwadzieścia stadjów. Jeżeli więc prawdziwie
//   16 o nich sądzimy, Jończykowie fałszywie trzymają o Aegyp-
//
// The recognition puts a number at the start of its line (left-hand pages),
// at the end of it (right-hand pages), or on a line of its own, often below
// the text of the page. So a page is read as a set of numbers, without
// regard to where on the page each was found, and only the page a chapter
// opens on is known, not the line.
//
// Other numbers stand in the same places: the printed page number, the
// signature of the sheet, dates and measures in the text and the notes,
// and misread marks. The mode looks for the longest row of numbers that
// rises from page to page; what does not fit into it is reported.
//
// Chapters whose number was not read lie between two that were:
//   - both on one page, and one chapter is missing: it opens on that page,
//     and nothing is in doubt. If more are missing, or if nothing was read
//     before them, one of the numbers may be a note's or a stray mark: the
//     page is marked `estimated`;
//   - on different pages: they open somewhere on those pages. If all but
//     one of the pages were looked at (an override says what opens there),
//     they open on the one that is left, which is marked `counted`.
//     Otherwise the pages are marked `estimated`, and the report says which
//     pages to look at.
//
// A page takes the chapters that open on it, and the chapter that runs on
// from the page before, unless an override says that the page starts with a
// chapter. A page on which no chapter opens carries on the last one.
//
// Numbers lost at the end of a piece are not noticed by the mode: nothing
// comes after them. Give the piece its "last" chapter in the profile, and
// the build fails if it is not reached.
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

/** The numbers a page may have in its margin, in rising order. */
export function marginNumbersOf(facts: PageFacts): number[] {
  const found = new Set<number>();
  facts.lines.forEach((raw, at) => {
    const line = raw.trim();
    // Alone on its line. At the head of the page that is the page number.
    const alone = /^[^\p{L}\p{N}]*([1-9][0-9]{0,2})[^\p{L}\p{N}]*$/u.exec(line);
    if (alone !== null) {
      // "11*" is the signature of a sheet.
      if (at > 0 && !line.endsWith("*")) found.add(Number(alone[1]));
      return;
    }
    const start = /^[^\p{L}\p{N}]*([1-9][0-9]{0,2})(?![0-9])/u.exec(line);
    if (start !== null) found.add(Number(start[1]));
    const end = /(?<![0-9])([1-9][0-9]{0,2})[^\p{L}\p{N}]*$/u.exec(line);
    if (end !== null) found.add(Number(end[1]));
  });
  return [...found].sort((a, b) => a - b);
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
  seen: Seen | undefined;
  numbers: number[];
  /** The chapters that open on the page. */
  opened: number[];
}

interface Mark {
  /** Place in the list of pages read. */
  at: number;
  chapter: number;
}

/**
 * The longest row of marks that rises, in page order. Between two rows of
 * one length the one that leaves out fewer chapters is taken.
 */
function longestRow(marks: readonly Mark[]): Mark[] {
  interface Best {
    length: number;
    lost: number;
    before: number;
  }
  const best: Best[] = [];
  let end = -1;
  const better = (a: Best, b: Best | undefined): boolean =>
    b === undefined ||
    a.length > b.length ||
    (a.length === b.length && a.lost < b.lost);
  marks.forEach((mark, i) => {
    let own: Best = { length: 1, lost: mark.chapter - 1, before: -1 };
    for (let j = 0; j < i; j++) {
      const from = marks[j];
      const so = best[j];
      if (from === undefined || so === undefined) continue;
      if (from.chapter >= mark.chapter) continue;
      const longer = {
        length: so.length + 1,
        lost: so.lost + mark.chapter - from.chapter - 1,
        before: j,
      };
      if (better(longer, own)) own = longer;
    }
    best.push(own);
    if (better(own, best[end])) end = i;
  });
  const row: Mark[] = [];
  for (let i = end; i >= 0; i = best[i]?.before ?? -1) {
    const mark = marks[i];
    if (mark !== undefined) row.unshift(mark);
  }
  return row;
}

export const marginChaptersNumbering: NumberingMode = {
  name: "margin-chapters",
  keys: [],
  read() {
    return {
      number({ context, pages, label }) {
        const where = `${context.volume}, ${label}`;
        const reads: PageRead[] = [];
        for (const page of pages) {
          const facts = context.facts.get(page);
          if (facts === undefined || facts.textLines === 0) continue;
          const seen = seenOf(
            context.overrideData(page),
            `${where}, scan page ${page}`,
          );
          reads.push({
            page,
            seen,
            numbers: marginNumbersOf(facts),
            opened: [],
          });
        }

        // What was seen divides the pages: between two pages that were
        // looked at, only the numbers between their chapters can be right.
        const row: Mark[] = [];
        const unused: string[] = [];
        let from = 0;
        let floor = 0;
        const readBetween = (to: number, ceiling: number): void => {
          const marks: Mark[] = [];
          for (let at = from; at < to; at++) {
            // Numbers on a page that was looked at do not count.
            if (reads[at]?.seen !== undefined) continue;
            for (const chapter of reads[at]?.numbers ?? []) {
              if (chapter > floor && chapter < ceiling)
                marks.push({ at, chapter });
            }
          }
          const found = longestRow(marks);
          row.push(...found);
          for (let at = from; at < to; at++) {
            if (reads[at]?.seen !== undefined) continue;
            const left = (reads[at]?.numbers ?? []).filter(
              (n) => !found.some((m) => m.at === at && m.chapter === n),
            );
            if (left.length > 0)
              unused.push(`${left.join(", ")} (scan page ${reads[at]?.page})`);
          }
        };
        reads.forEach((read, at) => {
          if (read.seen === undefined) return;
          const opens = read.seen.opens;
          if (opens === null) return;
          const [first, last] = opens;
          if (first <= floor) {
            throw new PassagesError(
              `${where}: the override says that chapter ${first} opens on scan page ${read.page}, but chapter ${floor} opens before it by the override of an earlier page`,
            );
          }
          readBetween(at, first);
          for (let chapter = first; chapter <= last; chapter++)
            row.push({ at, chapter });
          floor = last;
          from = at + 1;
        });
        readBetween(reads.length, Infinity);
        if (row.length === 0) {
          throw new PassagesError(
            `${where}: no chapter number was read on scan pages ${ranges(pages)}; the numbering "margin-chapters" needs arabic numbers in the margin`,
          );
        }
        if (unused.length > 0) {
          context.report(
            `${label}: numbers at the ends of lines that are no chapter: ${unused.join("; ")}`,
          );
        }

        // The chapters whose number was not read.
        const estimated = new Set<number>();
        const counted = new Set<number>();
        let maxError = 0;
        let before: Mark = { at: 0, chapter: 0 };
        for (const mark of row) {
          const lost: number[] = [];
          for (let n = before.chapter + 1; n < mark.chapter; n++) lost.push(n);
          const names =
            lost.length === 1 ? `${lost[0]}` : `${lost[0]}–${lost.at(-1)}`;
          if (lost.length > 0) {
            const open: PageRead[] = [];
            for (let at = before.at; at <= mark.at; at++) {
              const read = reads[at];
              if (read !== undefined && read.seen === undefined)
                open.push(read);
            }
            const holder = open.at(-1);
            if (holder === undefined) {
              throw new PassagesError(
                `${where}: chapter ${names} should open on scan pages ${reads[before.at]?.page}–${reads[mark.at]?.page}, but the overrides of all of them leave it out`,
              );
            }
            if (
              before.at === mark.at &&
              before.chapter > 0 &&
              lost.length === 1
            ) {
              context.report(
                `${label}: the number of chapter ${names} was not read; it stands between two that were read on scan page ${holder.page}`,
              );
            } else if (open.length === 1 && before.at !== mark.at) {
              counted.add(holder.page);
              context.report(
                `${label}: the number of chapter ${names} was not read; the pages around it were looked at, so it opens on scan page ${holder.page}`,
              );
            } else {
              for (const read of open) estimated.add(read.page);
              maxError = Math.max(maxError, lost.length);
              context.report(
                `${label}: the number of chapter ${names} was not read; before chapter ${mark.chapter}, on scan pages ${ranges(open.map((r) => r.page))}, which are marked estimated. Look at them and say in the overrides which chapters open on each`,
              );
            }
            holder.opened.push(...lost);
          }
          reads[mark.at]?.opened.push(mark.chapter);
          before = mark;
        }

        const spans: number[][] = [];
        let running = 0;
        for (const read of reads) {
          read.opened.sort((a, b) => a - b);
          const first = read.opened[0];
          const last = read.opened.at(-1);
          if (first === undefined || last === undefined) {
            const value = Math.max(running, 1);
            spans.push([read.page, value, value]);
            continue;
          }
          const starts = read.seen?.top === true || running === 0;
          spans.push([read.page, starts ? first : running, last]);
          running = last;
        }
        const result: NumberingResult = { spans };
        const sure = [...counted].filter((page) => !estimated.has(page));
        if (sure.length > 0) result.counted = sure.sort((a, b) => a - b);
        if (estimated.size > 0) {
          result.estimated = [...estimated].sort((a, b) => a - b);
          result.maxError = maxError;
        }
        return result;
      },
    };
  },
};
