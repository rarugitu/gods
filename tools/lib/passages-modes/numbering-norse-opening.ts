// A number opens each unit of the text and the units are numbered on from
// 1: the stanzas of a poem ("12. Hearing I ask …", Bellows's Poetic Edda),
// the paragraphs of a prose work ("12. Then said Ganglere …", Anderson's
// Younger Edda). The last level of the address is that number.
//
// A page takes the numbers that open on it. Text that stands before the
// first of them carries on the unit that the page before ended with, so the
// span of such a page starts one number earlier. Text before number 1 (a
// prose introduction) belongs to number 1. A page with text but without an
// opening number carries on the last unit; it is marked `counted`.
//
// The numbers are read with the sequence in mind: a line opens a unit if it
// starts with the next number, a full stop and text. Letters that the
// recognition puts for digits are read as the digits they stand for ("no."
// for 110, "1 8." for 18, "I." for 1), but only where exactly that number
// is due. A number that was not read between two that were, on one page, is
// taken as lost by the recognition: it opens between them. Numbers lost
// between the last number of one page and the first of a later page could
// open on either: those pages are marked `estimated`, until an override
// says which number is the first to open on the later page.
//
// Options (keys of the "text" block):
//   openingNotes   true where notes at the foot of the page open with the
//                  numbers of the units they belong to (Bellows): the first
//                  number on a page that does not go on from the one before
//                  starts the notes, and nothing below it is read.
//   openingMaxGap  how many numbers in a row may be lost; default 3.
//   openingBare    for a text whose numbers stand alone on a line of their
//                  own, without a full stop, above the unit (the chapters of
//                  Neckel and Niedner's Edda): such a number opens a unit if
//                  the line below it has at least this many characters, that
//                  is, if running prose follows. This tells the chapter
//                  numbers from the numbers of quoted stanzas, which stand
//                  the same way above short lines of verse, and from the
//                  page number at the foot. With the key no other number
//                  opens a unit, and the first line of a page is taken as
//                  text (such a book has no running head); without it a
//                  number needs its full stop.
//
// Overrides:
//   firstLine      the first number that OPENS on the page (not the number
//                  of a unit carried over from the page before).
//   data           {"holds": "notes"}: the page has no text of the work,
//                  only notes (the end of a note carried over); no span.
//                  {"holds": "text"}: the page has text of the work although
//                  the build sees none (a short page).

import { PassagesError } from "../passages.ts";
import { ranges } from "../passages-pages.ts";
import type { PageFacts } from "../passages-pages.ts";
import type { NumberingMode, NumberingResult } from "./types.ts";

/** A line that could open a unit: where it stands and what it reads as. */
export interface Opening {
  /** Index into the lines of the page. */
  line: number;
  value: number;
  /** True if the number is written in digits only, without spaces. */
  plain: boolean;
}

const TOKEN =
  /^[\s■•·*'’.]{0,3}([0-9IilnoO](?: ?[0-9IilnoO]){0,4}) ?([.,*:-])\s*(\S?)/u;

// A number alone on its line, without a mark: "12", "II" (for 11). The
// recognition may put a stray stroke beside it ("5 |", ": I2").
const BARE = /^[\s|:.'*-]{0,3}([0-9IilO]{1,3})[\s|:.'*-]{0,3}$/u;

/** What a token of digits and look-alike letters reads as, or null. */
export function readOpeningNumber(token: string): number | null {
  let digits = "";
  for (const char of token) {
    if (char === " ") continue;
    if (/[0-9]/.test(char)) digits += char;
    else if (char === "I" || char === "l" || char === "i") digits += "1";
    else if (char === "o" || char === "O") digits += "0";
    else if (char === "n") digits += "11";
    else return null;
  }
  if (digits === "" || digits.startsWith("0") || digits.length > 3) return null;
  return Number(digits);
}

/**
 * The lines of a page that start with a number, a full stop and text, or
 * hold a number and a full stop alone.
 */
export function openingsOf(facts: PageFacts, bare = 0): Opening[] {
  const found: Opening[] = [];
  facts.lines.forEach((line, at) => {
    if (bare > 0) {
      const alone = BARE.exec(line);
      if (alone !== null) {
        const value = readOpeningNumber(alone[1] ?? "");
        const below = facts.lines[at + 1] ?? "";
        if (value !== null && below.trim().length >= bare) {
          found.push({
            line: at,
            value,
            plain: /^[0-9]+$/.test(alone[1] ?? ""),
          });
        }
      }
      // With the key, only such numbers open a unit.
      return;
    }
    const match = TOKEN.exec(line);
    if (match === null) return;
    const [, token = "", mark = "", next = ""] = match;
    const plain = /^[0-9]+$/.test(token);
    const digits = /[0-9]/.test(token);
    // A hyphen for the full stop ("59- Fling back") only after digits.
    if (mark === "-" && !digits) return;
    if (next === "") {
      // The number stands alone on its line, as it does where the two
      // halves of the lines of a stanza are set in two columns.
      if (!digits) return;
    } else if (
      !digits &&
      // Letters alone are a number only before a full stop ("I. Hearing"),
      // never before a small letter ("I. e.", "no. the"), and not in a
      // heading in capitals ("I. GROUGALDR").
      (mark !== "." ||
        !/[\p{Lu}"“‘'(]/u.test(next) ||
        !/\p{Ll}/u.test(line.slice(match[0].length)))
    )
      return;
    const value = readOpeningNumber(token);
    if (value === null) return;
    found.push({ line: at, value, plain });
  });
  return found;
}

/** A line of running text: more small letters than capitals, two words. */
function runningText(line: string): boolean {
  const small = (line.match(/\p{Ll}/gu) ?? []).length;
  const capitals = (line.match(/\p{Lu}/gu) ?? []).length;
  return small > capitals && (line.match(/\p{Ll}{2,}/gu) ?? []).length >= 2;
}

function holdsOf(data: unknown, at: string): "notes" | "text" | undefined {
  if (data === undefined) return undefined;
  const holds =
    typeof data === "object" && data !== null
      ? (data as Record<string, unknown>)["holds"]
      : undefined;
  if (holds !== "notes" && holds !== "text") {
    throw new PassagesError(
      `${at}: the "data" of an override must be {"holds": "notes"} or {"holds": "text"}`,
    );
  }
  return holds;
}

interface PageRead {
  page: number;
  /** The numbers that open on the page, in order; empty if none does. */
  opened: number[];
  /** True if text of the unit before stands above the first opening. */
  carries: boolean;
  /** The last number opened before the page. */
  before: number;
}

export const norseOpeningNumbering: NumberingMode = {
  name: "norse-opening",
  keys: ["openingNotes", "openingMaxGap", "openingBare"],
  read(raw, at) {
    const notes = raw["openingNotes"] ?? false;
    if (typeof notes !== "boolean") {
      throw new PassagesError(`${at}: "openingNotes" must be true or false`);
    }
    const maxGap = raw["openingMaxGap"] ?? 3;
    if (typeof maxGap !== "number" || !Number.isInteger(maxGap) || maxGap < 0) {
      throw new PassagesError(`${at}: "openingMaxGap" must be a whole number`);
    }
    const bare = raw["openingBare"] ?? 0;
    if (typeof bare !== "number" || !Number.isInteger(bare) || bare < 0) {
      throw new PassagesError(`${at}: "openingBare" must be a whole number`);
    }
    return {
      number({ context, pages, label }) {
        const where = `${context.volume}, ${label}`;
        // The pages that hold text of the work, with their openings.
        const held: { page: number; facts: PageFacts; openings: Opening[] }[] =
          [];
        for (const page of pages) {
          const facts = context.facts.get(page);
          if (facts === undefined) continue;
          const holds = holdsOf(
            context.overrideData(page),
            `${where}, scan page ${page}`,
          );
          if (holds === "notes") continue;
          if (holds !== "text" && !facts.lines.some(runningText)) continue;
          held.push({ page, facts, openings: openingsOf(facts, bare) });
        }

        const reads: PageRead[] = [];
        const lost: string[] = [];
        const unused: string[] = [];
        const estimated = new Set<number>();
        let maxError = 0;
        let last = 0;
        held.forEach(({ page, facts, openings }, at) => {
          const before = last;
          const opened: number[] = [];
          let firstLine: number | null = null;
          let firstValue: number | null = null;
          const forced = context.override(page, "firstLine");
          if (forced !== undefined) {
            if (forced <= last) {
              throw new PassagesError(
                `${where}: the override says that ${forced} is the first number to open on scan page ${page}, but ${last} opened before the page`,
              );
            }
            // What was lost before it opened on the page before. If no
            // number opens on that page, it could be any page since the last
            // one that has a number.
            const previous = reads[reads.length - 1];
            if (previous === undefined) {
              if (forced !== 1) {
                throw new PassagesError(
                  `${where}: the override says that ${forced} is the first number to open on scan page ${page}, the first page of the text`,
                );
              }
            } else if (forced > last + 1) {
              if (previous.opened.length === 0 && reads.length > 1) {
                const from = reads.findLast((r) => r.opened.length > 0);
                for (const r of reads) {
                  if (from === undefined || r.page >= from.page)
                    estimated.add(r.page);
                }
                maxError = Math.max(maxError, forced - last - 1);
              }
              for (let n = last + 1; n < forced; n++) previous.opened.push(n);
            }
            last = forced - 1;
          }
          const accept = (value: number, line: number): void => {
            for (let n = last + 1; n <= value; n++) opened.push(n);
            if (firstLine === null) {
              firstLine = line;
              firstValue = value;
            }
            last = value;
          };
          openings.every((opening, k) => {
            if (opening.value === last + 1) {
              accept(opening.value, opening.line);
              return true;
            }
            if (opening.value <= last) {
              // With notes below the text, this is where they start.
              return !notes;
            }
            // A number that is too high: some were lost, or it is misread.
            const gap = opening.value - last - 1;
            const rest = openings.slice(k + 1);
            const next = held
              .slice(at + 1)
              .find((later) => later.openings.length > 0)?.openings[0];
            const confirmed =
              rest[0]?.value === opening.value + 1 ||
              (notes && rest.some((later) => later.value === opening.value)) ||
              next?.value === opening.value + 1 ||
              (next === undefined &&
                rest.every((later) => later.value <= opening.value));
            if (!opening.plain || gap > maxGap || !confirmed) {
              if (opening.plain)
                unused.push(`${opening.value} on scan page ${page}`);
              return true;
            }
            const missing =
              gap === 1 ? String(last + 1) : `${last + 1}–${opening.value - 1}`;
            if (opened.length > 0) {
              lost.push(
                `${missing} on scan page ${page} (between ${last} and ${opening.value}, both read there)`,
              );
            } else if (forced !== undefined) {
              lost.push(
                `${missing} on scan page ${page} (after ${last}, set by the override, and before ${opening.value})`,
              );
            } else if (reads.length === 0) {
              lost.push(
                `${missing} on scan page ${page} (the first page of the text, before ${opening.value})`,
              );
            } else {
              // Between the last number of an earlier page and the first of
              // this one: they could open on either.
              const from = reads.findLast((r) => r.opened.length > 0);
              const uncertain = [
                ...reads
                  .filter((r) => from === undefined || r.page >= from.page)
                  .map((r) => r.page),
                page,
              ];
              for (const p of uncertain) estimated.add(p);
              maxError = Math.max(maxError, gap);
              context.report(
                `${label}: ${missing} ${gap === 1 ? "was" : "were"} not read; ${gap === 1 ? "it opens" : "they open"} on scan page${uncertain.length === 1 ? "" : "s"} ${ranges(uncertain)}, after ${last} and before ${opening.value}. The pages are marked estimated. Look at them and set the first number that opens on scan page ${page} ("firstLine") in the overrides`,
              );
            }
            accept(opening.value, opening.line);
            return true;
          });
          const readForced = firstValue === forced;
          if (forced !== undefined && opened[0] !== forced) {
            // The override names a number that was not read on the page.
            if (opened.length === 0) {
              opened.push(forced);
              last = forced;
            } else {
              throw new PassagesError(
                `${where}: the override says that ${forced} is the first number to open on scan page ${page}, but the page reads ${opened[0] ?? "?"} first`,
              );
            }
          }
          const top = firstLine ?? facts.lines.length;
          // The first line is the running head, except in a book whose
          // numbers stand alone ("openingBare"): it has none.
          const carries = facts.lines
            .slice(bare > 0 ? 0 : 1, top)
            .some((line) => runningText(line));
          reads.push({
            page,
            opened,
            // A first number that is set by hand and was not read: the page
            // is taken to start with it.
            carries: forced !== undefined && !readForced ? false : carries,
            before,
          });
        });

        if (last === 0) {
          throw new PassagesError(
            `${where}: no opening number was read on scan pages ${ranges(pages)}; the numbering "norse-opening" needs lines that start with "1.", "2." and so on`,
          );
        }
        const spans: number[][] = [];
        const counted: number[] = [];
        let open = 0;
        for (const read of reads) {
          const first = read.opened[0];
          const final = read.opened[read.opened.length - 1];
          if (first === undefined || final === undefined) {
            // No number opens here: the page carries on the last unit, or
            // stands before number 1.
            const value = Math.max(open, 1);
            spans.push([read.page, value, value]);
            counted.push(read.page);
            continue;
          }
          const from = read.carries && open >= 1 ? open : first;
          spans.push([read.page, Math.min(from, first), final]);
          open = final;
        }
        if (lost.length > 0) {
          context.report(
            `${label}: numbers not read, each between two that were: ${lost.join("; ")}`,
          );
        }
        if (unused.length > 0) {
          context.report(
            `${label}: numbers read at the start of a line but not used, because they do not go on from the number before: ${unused.join(", ")}`,
          );
        }
        if (counted.length > 0) {
          context.report(
            `${label}: no number opens on scan pages ${ranges(counted)}; they are taken to carry on the unit before (or to stand before number 1). If one of them holds only notes, say so in the overrides`,
          );
        }
        const result: NumberingResult = { spans };
        const marked = [...estimated]
          .filter((page) => spans.some((span) => span[0] === page))
          .sort((a, b) => a - b);
        const plain = counted.filter((page) => !estimated.has(page));
        if (plain.length > 0) result.counted = plain;
        if (marked.length > 0) {
          result.estimated = marked;
          result.maxError = maxError;
        }
        return result;
      },
    };
  },
};
