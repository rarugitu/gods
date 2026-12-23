// The layout of a work made of short numbered pieces, each under a heading
// of its own: a roman numeral and a title on a line by itself ("CXL
// Python"). The pieces need not stand in the order of their numbers: M.
// Schmidt's Hyginus (1872) keeps the traditional numbers of the fables but
// prints the fables in an order of the editor's own (CLV–CLXIII, then
// CXXXVIII–CXL, then CLXIV …). Several pieces share a page, and a piece can
// run over two or more pages.
//
// The address of such a work is the number of the piece and the printed
// page: each piece becomes one part of the index, with `division` [number]
// and one span per scan page that holds text of the piece. A page that
// holds the end of one piece and the start of the next belongs to both.
//
// Keys of the "text" block:
//   work        the work of the source's scheme, where it has several
//   pages       [first, last] scan page of the pieces
//   order       the numbers of the pieces in the order the book prints
//               them, as runs: [[155, 163], [138, 140], [164, 164], …]
//   pieceId     id of a part; {n} is the number ("fable-{n}")
//   pieceTitle  title of a part; {n} is the number ("Fabula {n}")
//
// How the headings are found. A line can be a heading if an empty line or
// a very short line stands before it (or it is one of the first two lines
// of the page), it is short, it opens with signs that can be read as a roman numeral, and a
// title follows. The numerals are printed in the additive forms of the
// manuscripts as well ("CLXXIIII") and are misread in many ways ("LUI" for
// LIII, "evi" for CVI, "XXm" for XXIII; a bracket before the numeral reads
// as "I" or "l"), so a line gives a set of numbers it could mean. The row
// of such lines is then laid beside the order of the profile, and the
// longest run of agreements is taken: a line that fits nowhere is no
// heading, and a number of the order for which no line is found stops the
// build, with the pages between which its heading must stand.
//
// Overrides (`data`), for a heading that the recognition lost or garbled:
//   {"headings": [{"number": 1, "line": "Themisto"}]}
// says that the first line of that scan page that contains the text "line"
// is the heading of piece "number". Such a line is taken as a heading
// whatever it looks like. An empty list ({"headings": []}) is not allowed.
//
// What the layout cannot see: whether the lines above the first heading of
// a page are text of the piece before or only critical notes that ran over.
// It takes every line of twelve letters or more above the first heading as
// text of the piece before; the critical notes stand at the foot of the
// page in the books this was written for.

import { PassagesError } from "../passages.ts";
import type { IndexPart } from "../passages.ts";
import { letterCount, ranges } from "../passages-pages.ts";
import type { BuildContext, Layout, Raw } from "./types.ts";

const KEYS = [
  "source",
  "layout",
  "work",
  "pages",
  "order",
  "pieceId",
  "pieceTitle",
];

/** A heading is shorter than this many signs. */
const LONGEST_HEADING = 64;

/** What the signs of a recognised numeral can stand for. */
const SIGNS: Readonly<Record<string, string>> = {
  I: "I",
  i: "I",
  l: "I",
  "1": "I",
  T: "I",
  "|": "I",
  "!": "I",
  n: "II",
  H: "II",
  h: "II",
  U: "II",
  u: "II",
  m: "III",
  V: "V",
  v: "V",
  Y: "V",
  y: "V",
  X: "X",
  x: "X",
  L: "L",
  C: "C",
  c: "C",
  G: "C",
  O: "C",
  e: "C",
};

const VALUES: Readonly<Record<string, number>> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
};

/**
 * The value of a numeral in additive or subtractive form (IIII, IV, XXXX,
 * XL), or null if the signs do not make a numeral: the values must not
 * rise, except in the pairs IV, IX, XL and XC.
 */
function numeralValue(numeral: string): number | null {
  let total = 0;
  let previous = Infinity;
  for (let i = 0; i < numeral.length; i++) {
    const here = VALUES[numeral.charAt(i)];
    if (here === undefined) return null;
    const next = VALUES[numeral.charAt(i + 1)] ?? 0;
    let unit = here;
    if (here < next) {
      if (next !== here * 5 && next !== here * 10) return null;
      unit = next - here;
      i++;
    }
    if (unit > previous) return null;
    previous = here < next ? here : unit;
    total += unit;
  }
  return total > 0 ? total : null;
}

/** The signs of a recognised numeral as a roman numeral, or null. */
function numeralOf(token: string): string | null {
  let numeral = "";
  for (const sign of token.replace(/[\s.,]/g, "")) {
    const meant = SIGNS[sign];
    if (meant === undefined) return null;
    numeral += meant;
  }
  return numeral === "" ? null : numeral;
}

export interface HeadingReading {
  /** The numbers the numeral could mean, the plain reading first. */
  numbers: number[];
  /** Those of `numbers` that rest on taking a first "I" for a bracket. */
  bracketed: number[];
  /** What follows the first word of the line. */
  title: string;
}

/**
 * Reads a line as a heading: a numeral, then a title. Null if the line
 * cannot be one. A first sign that reads as "I" may be the bracket that the
 * edition puts around a heading it has supplied, and a numeral can be
 * recognised as two words ("XX Vini" for XXVIIII), so every such reading
 * counts.
 */
export function readHeading(line: string): HeadingReading | null {
  const text = line.trim();
  if (text.length < 3 || text.length > LONGEST_HEADING) return null;
  const match =
    /^[[(|!«»*^.'"]{0,2}\s?(\S{1,12})\s+((\S{1,4})\s+)?([[(|]?\p{L}.*)$/u.exec(
      text,
    );
  if (match === null) return null;
  const [, first = "", , second, rest = ""] = match;
  const title = second === undefined ? rest : `${second} ${rest}`;
  // A title is in small letters (a line of capitals is a quotation from a
  // manuscript); lines of the critical notes name their witnesses ("F",
  // "corr", "coni") and cite lines by number.
  const small = (title.match(/\p{Ll}/gu) ?? []).length;
  const capitals = (title.match(/\p{Lu}/gu) ?? []).length;
  if (small < 2 || small < capitals) return null;
  if (/[0-9]/.test(title)) return null;
  if (/(?<!\p{L})(F|corr|coni|add|secl|cf)(?!\p{L})/u.test(title)) return null;
  const numbers: number[] = [];
  const bracketed: number[] = [];
  const tokens = second === undefined ? [first] : [first, first + second];
  for (const token of tokens) {
    const numeral = numeralOf(token);
    if (numeral === null) continue;
    const plain = numeralValue(numeral);
    if (plain !== null && !numbers.includes(plain)) numbers.push(plain);
    if (!numeral.startsWith("I")) continue;
    const inside = numeralValue(numeral.slice(1));
    if (inside !== null && !numbers.includes(inside)) {
      numbers.push(inside);
      bracketed.push(inside);
    }
  }
  return numbers.length === 0 ? null : { numbers, bracketed, title };
}

/** A line that opens with a numeral in capitals, as the book prints it. */
const CLEAN_NUMERAL = /^[[(|]{0,2}[IVXLC]+\s/;

interface Options {
  work?: string;
  pages: [number, number];
  order: number[];
  pieceId: string;
  pieceTitle: string;
}

function whole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function pair(value: unknown): value is [number, number] {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [first, last]: unknown[] = value;
  return whole(first) && whole(last) && first <= last;
}

function readOptions(raw: Raw, at: string): Options {
  const unknown = Object.keys(raw).filter((key) => !KEYS.includes(key));
  if (unknown.length > 0) {
    throw new PassagesError(
      `${at}: "text" has keys that the layout "headed-pieces" does not know: ${unknown.join(", ")}`,
    );
  }
  if (!pair(raw["pages"])) {
    throw new PassagesError(`${at}: "text" needs "pages" as [first, last]`);
  }
  const runs = raw["order"];
  if (!Array.isArray(runs) || runs.length === 0 || !runs.every(pair)) {
    throw new PassagesError(
      `${at}: "order" must be a list of runs [first, last] of the numbers of the pieces, in the order the book prints them`,
    );
  }
  const order: number[] = [];
  for (const [first, last] of runs as [number, number][]) {
    for (let n = first; n <= last; n++) order.push(n);
  }
  const twice = order.filter((n, i) => n < 1 || order.indexOf(n) !== i);
  if (twice.length > 0) {
    throw new PassagesError(
      `${at}: "order" names ${twice.join(", ")} twice or below 1`,
    );
  }
  for (const key of ["pieceId", "pieceTitle"] as const) {
    const value = raw[key];
    if (typeof value !== "string" || !value.includes("{n}")) {
      throw new PassagesError(`${at}: "${key}" must be text with {n} in it`);
    }
  }
  const work = raw["work"];
  if (work !== undefined && typeof work !== "string") {
    throw new PassagesError(`${at}: "work" must be the id of a work`);
  }
  return {
    pages: raw["pages"],
    order,
    pieceId: raw["pieceId"] as string,
    pieceTitle: raw["pieceTitle"] as string,
    ...(work === undefined ? {} : { work }),
  };
}

interface Candidate {
  page: number;
  /** Index into the lines of the page. */
  line: number;
  text: string;
  numbers: number[];
  bracketed: number[];
}

interface Heading {
  number: number;
  page: number;
  line: number;
}

function namedHeadings(
  context: BuildContext,
  page: number,
): { number: number; line: string }[] {
  const data = context.overrideData(page);
  if (data === undefined) return [];
  const list =
    typeof data === "object" && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)["headings"]
      : undefined;
  const good =
    Array.isArray(list) &&
    list.length > 0 &&
    list.every(
      (item: unknown) =>
        typeof item === "object" &&
        item !== null &&
        whole((item as Record<string, unknown>)["number"]) &&
        typeof (item as Record<string, unknown>)["line"] === "string" &&
        (item as Record<string, unknown>)["line"] !== "",
    );
  if (!good) {
    throw new PassagesError(
      `${context.volume}: the override of scan page ${page} must be {"headings": [{"number", "line"}, …]}`,
    );
  }
  return list as { number: number; line: string }[];
}

/**
 * Lays the candidates beside the order: the row of candidates, in page
 * order, that are the numbers of the order, in the order of the order, and
 * agree best. A plain reading counts three, a reading that takes a first
 * "I" for a bracket counts two: of two ways to lay "II" and "III" beside 1,
 * 2, 3 the one that reads them plainly wins. Returns for each number of the
 * order the candidate that is its heading.
 */
function align(
  order: readonly number[],
  candidates: readonly Candidate[],
): Map<number, Candidate> {
  const rows = order.length;
  const columns = candidates.length;
  const fit = (i: number, j: number): number => {
    const candidate = candidates[j];
    const number = order[i];
    if (candidate === undefined || number === undefined) return 0;
    if (!candidate.numbers.includes(number)) return 0;
    return candidate.bracketed.includes(number) ? 2 : 3;
  };
  // best[i][j]: the most agreements of order[i…] with candidates[j…].
  const best: Uint32Array[] = [];
  for (let i = 0; i <= rows; i++) best.push(new Uint32Array(columns + 1));
  const at = (i: number, j: number): number => best[i]?.[j] ?? 0;
  for (let i = rows - 1; i >= 0; i--) {
    const row = best[i];
    if (row === undefined) continue;
    for (let j = columns - 1; j >= 0; j--) {
      const weight = fit(i, j);
      row[j] = Math.max(
        at(i + 1, j),
        at(i, j + 1),
        weight > 0 ? at(i + 1, j + 1) + weight : 0,
      );
    }
  }
  const found = new Map<number, Candidate>();
  let [i, j] = [0, 0];
  while (i < rows && j < columns) {
    const candidate = candidates[j];
    const number = order[i];
    if (candidate === undefined || number === undefined) break;
    const weight = fit(i, j);
    if (weight > 0 && at(i, j) === at(i + 1, j + 1) + weight) {
      found.set(number, candidate);
      i++;
      j++;
    } else if (at(i, j + 1) >= at(i + 1, j)) j++;
    else i++;
  }
  return found;
}

function findHeadings(context: BuildContext, options: Options): Heading[] {
  const [start, stop] = options.pages;
  const candidates: Candidate[] = [];
  const named: Heading[] = [];
  for (let page = start; page <= stop; page++) {
    const facts = context.facts.get(page);
    if (facts === undefined) continue;
    const taken = new Set<number>();
    for (const { number, line } of namedHeadings(context, page)) {
      const index = facts.lines.findIndex(
        (text, at) => !taken.has(at) && text.includes(line),
      );
      if (index < 0) {
        throw new PassagesError(
          `${context.volume}: the override of scan page ${page} names the line "${line}", which is not in the stored text of that page`,
        );
      }
      if (!options.order.includes(number)) {
        throw new PassagesError(
          `${context.volume}: the override of scan page ${page} names piece ${number}, which is not in the "order" of the profile`,
        );
      }
      taken.add(index);
      named.push({ number, page, line: index });
    }
    facts.lines.forEach((text, index) => {
      if (taken.has(index)) return;
      // A heading stands by itself: at the top of the page, after an empty
      // line, or after a short line or a single word such as "(desunt)".
      const before = (facts.lines[index - 1] ?? "").trim();
      const alone =
        index <= 1 ||
        facts.afterGap[index] === true ||
        letterCount(before) < 12 ||
        !/\s/.test(before);
      if (!alone) return;
      const reading = readHeading(text);
      if (reading === null) return;
      candidates.push({
        page,
        line: index,
        text: text.trim(),
        numbers: reading.numbers,
        bracketed: reading.bracketed,
      });
    });
  }
  const fixed = new Set(named.map((heading) => heading.number));
  const open = options.order.filter((number) => !fixed.has(number));
  const found = align(open, candidates);
  const headings: Heading[] = [...named];
  for (const [number, candidate] of found) {
    headings.push({ number, page: candidate.page, line: candidate.line });
    // A numeral that is not in clean capitals was read with some good
    // will: a person should see what it was read from.
    if (!CLEAN_NUMERAL.test(candidate.text)) {
      context.report(
        `scan page ${candidate.page}: the heading of piece ${number} was read from "${candidate.text}"`,
      );
    }
  }
  headings.sort((a, b) => a.page - b.page || a.line - b.line);

  // Every number of the order needs its heading.
  const missing = options.order.filter(
    (number) => !headings.some((heading) => heading.number === number),
  );
  if (missing.length > 0) {
    const where = missing.map((number) => {
      const place = options.order.indexOf(number);
      const near = (step: number): Heading | undefined => {
        for (
          let k = place + step;
          k >= 0 && k < options.order.length;
          k += step
        ) {
          const heading = headings.find((h) => h.number === options.order[k]);
          if (heading !== undefined) return heading;
        }
        return undefined;
      };
      const [before, after] = [near(-1), near(1)];
      return `${number} (between scan pages ${before?.page ?? start} and ${after?.page ?? stop})`;
    });
    throw new PassagesError(
      `${context.volume}: no heading was found for ${missing.length === 1 ? "piece" : "pieces"} ${where.join(", ")}. Look at the pages and name the line of each heading in the overrides of the volume ({"headings": [{"number", "line"}]}), or correct the "order" of the profile`,
    );
  }
  // And the headings must stand in the order of the profile.
  headings.forEach((heading, place) => {
    const expected = options.order[place];
    if (heading.number !== expected) {
      throw new PassagesError(
        `${context.volume}: on scan page ${heading.page} stands the heading of piece ${heading.number}, where the "order" of the profile has ${expected ?? "nothing"}: correct the order or the override that names the heading`,
      );
    }
  });
  // Lines that open with a numeral in clean capitals and were not used: a
  // person should see them. (Lines that only could be read as a numeral,
  // such as "Cum …" or "In …", are many, and are not named.)
  const used = new Set(headings.map((h) => `${h.page}:${h.line}`));
  for (const candidate of candidates) {
    if (used.has(`${candidate.page}:${candidate.line}`)) continue;
    const plain = candidate.numbers[0];
    if (
      plain === undefined ||
      !/^[[(|]{0,2}[IVXLC]{2,}\s/.test(candidate.text)
    ) {
      continue;
    }
    if (!options.order.includes(plain)) {
      context.report(
        `scan page ${candidate.page}: the line "${candidate.text}" reads like the heading of a piece ${plain}, which is not in the "order" of the profile`,
      );
      continue;
    }
    context.report(
      `scan page ${candidate.page}: the line "${candidate.text}" reads like the heading of piece ${plain} but was not taken for one; the heading of piece ${plain} was found on scan page ${headings.find((h) => h.number === plain)?.page ?? "?"}`,
    );
  }
  return headings;
}

/** True if lines of text stand above line `line` of the page. */
function textAbove(context: BuildContext, page: number, line: number): boolean {
  const lines = context.facts.get(page)?.lines ?? [];
  return lines.slice(0, line).some((text) => letterCount(text) >= 12);
}

export const headedPiecesLayout: Layout = {
  name: "headed-pieces",
  read(raw, at) {
    const options = readOptions(raw, at);
    return {
      build(context, source) {
        const id = context.volume;
        const [, stop] = options.pages;
        if (context.facts.get(stop) === undefined) {
          throw new PassagesError(
            `${id}: the profile's text pages end at ${stop}, which does not exist`,
          );
        }
        const headings = findHeadings(context, options);
        const parts: IndexPart[] = [];
        const unnumbered: number[] = [];
        headings.forEach((heading, place) => {
          const next = headings[place + 1];
          let last = stop;
          if (next !== undefined) {
            last =
              next.page > heading.page &&
              !textAbove(context, next.page, next.line)
                ? next.page - 1
                : next.page;
          }
          // The last piece ends with the last page that holds text.
          while (
            last > heading.page &&
            (context.facts.get(last)?.lines.length ?? 0) === 0
          )
            last--;
          const spans: number[][] = [];
          for (let page = heading.page; page <= last; page++) {
            if ((context.facts.get(page)?.lines.length ?? 0) === 0) continue;
            const printed = context.printed(page);
            if (printed === null || printed.style !== "arabic") {
              unnumbered.push(page);
              continue;
            }
            spans.push([page, Number(printed.number), Number(printed.number)]);
          }
          const title = (template: string): string =>
            template.replaceAll("{n}", String(heading.number));
          parts.push({
            id: title(options.pieceId),
            kind: "text",
            title: title(options.pieceTitle),
            pages: [heading.page, last],
            source,
            ...(options.work === undefined ? {} : { work: options.work }),
            division: [heading.number],
            spans,
          });
        });
        if (unnumbered.length > 0) {
          throw new PassagesError(
            `${id}: scan pages ${ranges([...new Set(unnumbered)])} hold text of the pieces but have no printed page number, which the address needs. Look at the pages and set their numbers in the overrides of the volume`,
          );
        }
        const first = headings[0];
        context.report(
          `${headings.length} headings found on scan pages ${first?.page ?? "?"}–${headings[headings.length - 1]?.page ?? "?"}, in the order of the profile`,
        );
        return parts;
      },
    };
  },
};
