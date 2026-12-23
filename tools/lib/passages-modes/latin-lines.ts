// Not a mode: what the numbering modes for Latin verse with a facing
// translation share (numbering-latin-facing.ts, numbering-latin-head-range.ts).
//
// The Latin pages of the Loeb Virgil and Ovid and of Frazer's Fasti differ
// from the Polish verse that ../passages-pages.ts reads: the lines open
// with a small letter, the critical notes stand at the foot in small type,
// and a manuscript mark ("MPR") can stand where a line number would.

import { PassagesError } from "../passages.ts";
import { fitLines } from "../passages-fit.ts";
import type { FitPage } from "../passages-fit.ts";
import { letterCount, ranges } from "../passages-pages.ts";
import type { PageFacts } from "../passages-pages.ts";
import type {
  BuildContext,
  NumberingInput,
  NumberingResult,
  ReadNumbering,
} from "./types.ts";

export interface LatinLine {
  /** The line, without the number printed at its end. */
  text: string;
  /** The number printed at the end of the line, if one was read. */
  number: number | null;
}

export interface LatinPage {
  /** The lines of verse above the notes. */
  lines: LatinLine[];
  /**
   * Lines below a doubtful mark: the first line that could open the notes
   * only opens with a sign that the recognition also makes of a quotation
   * mark ("*' o nimium caelo"), and these are the lines from it down to
   * the first line that is surely a note. They are lines of the work if the
   * sign was a quotation mark, and notes if it was a raised number. Empty
   * if there is no such doubt.
   */
  doubtful: LatinLine[];
}

/** A line of verse has at least this many letters; a turned-over word has fewer. */
const SHORTEST_LINE = 12;

/** No page holds more lines of verse than this. */
const MOST_LINES = 60;

/** A number at the end of a line: "… habenas, 65"; "… caelum. Q75" is not one. */
const END_NUMBER =
  /^(.*\p{L}.*?)[\s.,;:!?'’"”*)\]]+([1-9][0-9]{0,3})\s*[.,;:'’*]?$/u;

/**
 * How surely a line opens the critical notes or the footnotes at the foot
 * of a Latin page.
 *
 * "sure": the line
 * - opens with a line number ("48 omitted by MPγ", "3. voltu A"); or
 * - has a number before a word in the middle of the line ("251 super"); or
 * - has a lemma ("pinguia] singula"); or
 * - holds the mark of a manuscript and a stop ("pariter mecum P.",
 *   "onerant . . . ponunt GR,", "enim MSS,"). The marks that stand in the
 *   margin of the verse ("MPR") carry no stop.
 *
 * "maybe": the line opens with a sign that is no quotation mark, bracket
 * or dash ("* Laviniaque", "^ sinunt M"). The recognition makes such signs
 * of the raised numbers of the notes, but of quotation marks too.
 *
 * "no": a line of verse opens with a letter, a quotation mark or a bracket
 * and holds no number but the one at its end.
 */
export function opensNotes(line: string): "sure" | "maybe" | "no" {
  const trimmed = line.trim();
  const opening = /^[^\p{L}]*/u.exec(trimmed)?.[0] ?? "";
  if (/[0-9]/.test(opening)) return "sure";
  if (/[0-9][^\p{L}\s]*\s+\p{L}{4}/u.test(trimmed)) return "sure";
  if (/\p{L}\]\s*\p{L}/u.test(trimmed)) return "sure";
  if (/\s\p{Lu}{1,4}[0-9^'’*]*[.,:;](\s|$)/u.test(trimmed)) return "sure";
  if (/[^\s"'‘’“”«»([—–-]/u.test(opening)) return "maybe";
  return "no";
}

/** A line of verse: long enough, and with words in small letters. */
function isVerse(line: string): boolean {
  return letterCount(line) >= SHORTEST_LINE && /\p{Ll}{2}/u.test(line);
}

/** The line number that a line of verse ends in, if it is a fifth line. */
function fifthLineNumber(line: string): number | null {
  const match = END_NUMBER.exec(line);
  if (match?.[1] === undefined || match[2] === undefined) return null;
  const number = Number(match[2]);
  return number % 5 === 0 && letterCount(match[1]) >= SHORTEST_LINE
    ? number
    : null;
}

/**
 * The lines of Latin verse on a page: what stands between the running head
 * and the notes at the foot.
 *
 * The head is every line before the first one with words in small letters;
 * a heading in capitals ("LIBER II", "VIRGIL") never counts.
 *
 * The notes start at the first line that `opensNotes`, if at most
 * `mostNotes` lines follow it and none of them ends in the number of a
 * fifth line (lines with such numbers below it show that it was a line of
 * verse whose quotation mark was misread). If that line is only a "maybe",
 * the lines from it to the first "sure" one are given as `doubtful`.
 *
 * A short line is the turned-over end of the line before ("promptum,",
 * "novercae 765"): it is not counted, and a number printed beside it is the
 * number of that line. The few half-lines of Virgil that are as short as
 * that ("Dardanidae.") are miscounted by this; `fitReadings` then finds
 * that the lines do not reach the next number and says so.
 */
export function latinPage(facts: PageFacts, mostNotes = 14): LatinPage {
  const first = facts.lines.findIndex(isVerse);
  if (first < 0) return { lines: [], doubtful: [] };
  // The lowest line that ends in the number of a fifth line, where the
  // numbers rise as line numbers do (a note can end in a number too:
  // "Quintilian, VIII. vi. 10").
  let lastNumbered = -1;
  let highest = 0;
  facts.lines.forEach((line, at) => {
    const number = fifthLineNumber(line);
    if (number === null || number <= highest) return;
    if (highest > 0 && number - highest > MOST_LINES) return;
    highest = number;
    lastNumbered = at;
  });
  let maybe = facts.lines.length;
  let sure = facts.lines.length;
  for (let at = first + 1; at < facts.lines.length; at++) {
    if (at <= lastNumbered) continue;
    if (facts.lines.length - at > mostNotes) continue;
    const opens = opensNotes(facts.lines[at] ?? "");
    if (opens === "sure") {
      sure = at;
      break;
    }
    if (opens === "maybe" && maybe === facts.lines.length) maybe = at;
  }
  const stop = Math.min(maybe, sure);
  const read = (from: number, to: number, after?: LatinLine): LatinLine[] => {
    const lines: LatinLine[] = [];
    for (const raw of facts.lines.slice(from, to)) {
      const match = END_NUMBER.exec(raw);
      const text = match?.[1] ?? raw;
      const number = match?.[2] === undefined ? null : Number(match[2]);
      if (isVerse(text)) {
        lines.push({ text, number });
        continue;
      }
      const before = lines[lines.length - 1] ?? after;
      if (number !== null && before !== undefined && before.number === null)
        before.number = number;
    }
    return lines;
  };
  const lines = read(first, stop);
  return {
    lines,
    doubtful: maybe < sure ? read(maybe, sure, lines[lines.length - 1]) : [],
  };
}

/** Numbers of one page that point to first lines this close are one reading. */
const SAME_READING = 2;

/** What a page of verse says about its lines. */
export interface PageReading {
  /** Lines of the work on the page. */
  count: number;
  /** What the page says about the number of its first line. */
  reads: FitPage["reads"];
  /**
   * Further lines at the foot that are lines of the work if a doubtful
   * mark is a quotation mark (`LatinPage.doubtful`). `fitReadings` counts
   * them if the lines of the page then reach the first number of the next
   * page, and not otherwise.
   */
  more?: number;
}

/**
 * What the numbers at the ends of the lines of a page say.
 *
 * Each number points to a first line of the page: its own value less the
 * lines above it. Numbers that point to the same first line, or nearly
 * (a line lost or a turned-over word counted between them), are one
 * reading; its weight is the count of its numbers. The editions number
 * every fifth line, and move a number to the next line where the fifth is
 * too long ("41", "66"): a number that is no multiple of five is possible,
 * but more often misread ("483" for 485), so it counts half, and the
 * numbers of fifth lines are trusted before it.
 *
 * The first line of a reading is what its TOPMOST number says, because the
 * fewest lines stand above that one to be miscounted. The count of the
 * page is taken from the numbers too, as far as they go: from the first
 * line to the lowest number of the strongest reading, and from there to the
 * foot by counting. So a line that the recognition lost or split between
 * two numbered lines does not move the ends of the page; only the lines
 * above the first number and below the last are counted.
 */
export function latinReading(page: LatinPage): PageReading {
  const { lines } = page;
  interface Vote {
    at: number;
    number: number;
    first: number;
    weight: number;
  }
  const votes: Vote[] = [];
  lines.forEach((line, at) => {
    if (line.number === null || line.number < 2) return;
    const first = line.number - at;
    if (first < 1) return;
    votes.push({
      at,
      number: line.number,
      first,
      weight: line.number % 5 === 0 ? 1 : 0.5,
    });
  });
  const groups: Vote[][] = [];
  for (const vote of votes) {
    const group = groups.find((g) =>
      g.some((v) => Math.abs(v.first - vote.first) <= SAME_READING),
    );
    if (group === undefined) groups.push([vote]);
    else group.push(vote);
  }
  const fifths = (group: Vote[]): Vote[] => {
    const trusted = group.filter((v) => v.number % 5 === 0);
    return trusted.length > 0 ? trusted : group;
  };
  const readings = groups
    .map((group) => {
      const trusted = fifths(group);
      return {
        value: trusted[0]?.first ?? 1,
        weight: group.reduce((sum, v) => sum + v.weight, 0),
        lowest: trusted[trusted.length - 1],
      };
    })
    .sort((a, b) => b.weight - a.weight || a.value - b.value);
  const best = readings[0];
  const count =
    best?.lowest === undefined
      ? lines.length
      : best.lowest.number -
        best.value +
        1 +
        (lines.length - 1 - best.lowest.at);
  return {
    count,
    reads: readings.map(({ value, weight }) => ({ value, weight })),
    ...(page.doubtful.length > 0 ? { more: page.doubtful.length } : {}),
  };
}

// ---------------------------------------------------------------------------
// Fitting, as line-fit.ts does it, with the count of lines given by the mode

/**
 * Reads one page of the original. `before` and `after` are the pages of
 * the original that stand before and after it in the division, for a mode
 * whose pages bear each other out.
 */
export type ReadPage = (
  facts: PageFacts,
  before?: PageFacts,
  after?: PageFacts,
) => PageReading;

/**
 * Numbers the pages of a division: fits what was read on the pages to the
 * counts of their lines (../passages-fit.ts), applies the overrides
 * `firstLine` and `lines`, and reports what a person should look at. With
 * `quiet` nothing is reported: for a second run over the same pages.
 *
 * One thing is stricter here than in the fit. Where two pages that follow
 * one another both carry numbers, the fit takes each page's first line from
 * its own numbers and does not ask whether the lines counted on the first
 * page reach the second. Here that is asked: if they do not, a line was
 * lost or miscounted at the foot of the one page or at the top of the
 * other, the place where the page turns is in doubt by that many lines,
 * and both pages are marked estimated. An override `firstLine` of the
 * second page, set from the page image, settles it.
 */
export function fitReadings(
  input: NumberingInput,
  reading: ReadPage,
  quiet = false,
): NumberingResult {
  const { context, label } = input;
  const report = (line: string): void => {
    if (!quiet) context.report(line);
  };
  const pages: FitPage[] = [];
  const more = new Map<number, number>();
  const held = input.pages.filter((page) => context.facts.has(page));
  for (const [at, page] of held.entries()) {
    const facts = context.facts.get(page);
    if (facts === undefined) continue;
    const read = reading(
      facts,
      context.facts.get(held[at - 1] ?? -1),
      context.facts.get(held[at + 1] ?? -1),
    );
    const count = context.override(page, "lines");
    const first = context.override(page, "firstLine");
    if (count === undefined && read.more !== undefined)
      more.set(page, read.more);
    pages.push({
      page,
      count: count ?? read.count,
      reads: read.reads,
      ...(first === undefined ? {} : { forced: first }),
    });
  }
  // The doubtful lines at the foot of a page are lines of the work if the
  // page then reaches the first number of the next page, and only then.
  const opening = (page: FitPage, at: number): number | undefined =>
    page.forced ?? (at === 0 ? 1 : page.reads[0]?.value);
  pages.forEach((page, at) => {
    const extra = more.get(page.page);
    const next = pages[at + 1];
    if (extra === undefined || next === undefined) return;
    const from = opening(page, at);
    const to = opening(next, at + 1);
    if (from === undefined || to === undefined) return;
    if (from + page.count !== to && from + page.count + extra === to) {
      page.count += extra;
      report(
        `${label}: scan page ${page.page}: ${extra} line${extra === 1 ? "" : "s"} at the foot, below a mark that could open the notes, ${extra === 1 ? "is a line" : "are lines"} of the work: with ${extra === 1 ? "it" : "them"} the page reaches the first number of the next page`,
      );
    }
  });
  const fit = fitLines(pages);
  const given = new Map(pages.map((p) => [p.page, p]));
  const breaks = new Set(fit.breaks.map((b) => b.page));
  const doubted = new Set<number>();
  const turns: string[] = [];
  let maxError = fit.maxError;
  fit.pages.forEach((page, at) => {
    const next = fit.pages[at + 1];
    const own = given.get(page.page);
    if (next === undefined || own === undefined) return;
    if (page.basis === "estimated" || next.basis === "estimated") return;
    if (next.basis === "override" || breaks.has(next.page)) return;
    const off = next.from - (page.from + own.count);
    if (off === 0) return;
    doubted.add(page.page);
    doubted.add(next.page);
    maxError = Math.max(maxError, Math.abs(off));
    turns.push(
      `${page.page}/${next.page} (${page.from + own.count} by count, ${next.from} by the numbers)`,
    );
  });
  const result: NumberingResult = {
    spans: fit.pages.map((p) => [p.page, p.from, p.to]),
  };
  const counted = fit.pages
    .filter((p) => p.basis === "counted" && !doubted.has(p.page))
    .map((p) => p.page);
  const estimated = fit.pages
    .filter((p) => p.basis === "estimated" || doubted.has(p.page))
    .map((p) => p.page);
  if (counted.length > 0) result.counted = counted;
  if (estimated.length > 0) {
    result.estimated = estimated;
    result.maxError = maxError;
    report(
      `${label}: scan pages ${ranges(estimated)} are estimated, off by up to ${maxError} line${maxError === 1 ? "" : "s"}`,
    );
  }
  if (turns.length > 0) {
    report(
      `${label}: the lines counted do not reach the first number of the next page at scan pages ${turns.join(", ")}: look at the first line of the second page of each pair and set it with an override`,
    );
  }
  if (fit.breaks.length > 0) {
    result.breaks = fit.breaks.map((b) => [b.page, b.step]);
    for (const b of fit.breaks) {
      report(
        `${label}: the printed numbering ${b.step < 0 ? `steps back ${-b.step}` : `jumps ahead ${b.step}`} line${Math.abs(b.step) === 1 ? "" : "s"} at scan page ${b.page} (the numbers on both sides are firm: read at least twice on a page, or set by hand). If no override records it yet, look at the pages`,
      );
    }
  }
  if (fit.rejected.length > 0) {
    report(
      `${label}: numbers read but not used, because they do not fit the pages around them: ${fit.rejected.map((r) => `${r.value} on scan page ${r.page}`).join(", ")}`,
    );
  }
  return result;
}

// ---------------------------------------------------------------------------
// The translation that faces the original

/**
 * The spans of the translation pages, from the result of the original pages
 * that they face. `step` is the distance from an original page to its
 * translation: 1 or -1.
 *
 * The two pages do not break at the same word: the translation can open
 * with the end of a sentence whose Latin closed the page before, or end
 * with words whose Latin opens the next page. Every translation page is
 * therefore marked `estimated`, and `maxError` is `facingError` (the most
 * lines a translation page was seen to run over), plus the error of the
 * original pages where those are estimated themselves. A translation page
 * that faces no page of the original gets no span, and the report says so.
 */
export function facingSpans(
  input: NumberingInput,
  original: NumberingResult,
  step: number,
  facingError: number,
): NumberingResult {
  const byPage = new Map<number, number[]>();
  for (const span of original.spans) byPage.set(span[0] ?? -1, span);
  const spans: number[][] = [];
  const without: number[] = [];
  for (const page of input.pages) {
    const span = byPage.get(page - step);
    if (span === undefined) without.push(page);
    else spans.push([page, ...span.slice(1)]);
  }
  if (without.length > 0) {
    input.context.report(
      `${input.label}: scan page${without.length === 1 ? "" : "s"} ${without.join(", ")} of the translation face${without.length === 1 ? "s" : ""} no page of the original with lines of the work: no lines are given to ${without.length === 1 ? "it" : "them"}`,
    );
  }
  const held = new Set(spans.map((span) => span[0]));
  const result: NumberingResult = {
    spans,
    estimated: spans.map((span) => span[0] ?? -1),
    maxError:
      facingError +
      ((original.estimated?.length ?? 0) > 0 ? (original.maxError ?? 0) : 0),
  };
  const breaks = (original.breaks ?? [])
    .map(([page, by]) => [(page ?? -1) + step, by ?? 0])
    .filter(([page]) => held.has(page ?? -1));
  if (breaks.length > 0) result.breaks = breaks;
  return result;
}

/** Reads the option "facingError": a whole number of at least 1. */
export function readFacingError(
  raw: Record<string, unknown>,
  at: string,
  mode: string,
): number {
  const facingError = raw["facingError"];
  if (
    typeof facingError !== "number" ||
    !Number.isInteger(facingError) ||
    facingError < 1
  ) {
    throw new PassagesError(
      `${at}: the numbers "${mode}" need "facingError", a whole number of at least 1`,
    );
  }
  return facingError;
}

/**
 * Numbers both sides of a division: the original by `fitReadings`, the
 * translation by `facingSpans`.
 *
 * The layout numbers the translation first, so the original pages are
 * fitted twice, the first time without a report. The pages fitted the
 * first time are the pages that the translation faces; the second time
 * they are the pages the layout takes for the original. If the layout has
 * an original page that no translation page faces, the two fits would not
 * be the same, and the build stops.
 */
export function facingNumbering(
  reading: ReadPage,
  step: number,
  facingError: number,
): ReadNumbering {
  const faced = new WeakMap<BuildContext, Map<number, string>>();
  return {
    number(input) {
      if (input.side === "original") {
        const assumed = faced.get(input.context)?.get(input.division);
        if (assumed !== undefined) {
          const expected = new Set(assumed.split(",").map(Number));
          const lone = input.pages.filter(
            (page) => input.context.facts.has(page) && !expected.has(page),
          );
          if (lone.length > 0) {
            throw new PassagesError(
              `${input.context.volume}, ${input.label}: scan page${lone.length === 1 ? "" : "s"} ${lone.join(", ")} of the original face${lone.length === 1 ? "s" : ""} no page of the translation, so the two sides were not numbered from the same pages. Look at the pages and correct their class in the overrides of the volume`,
            );
          }
        }
        return fitReadings(input, reading);
      }
      const originals = input.pages
        .map((page) => page - step)
        .filter((page) => (input.context.facts.get(page)?.textLines ?? 0) > 0);
      let known = faced.get(input.context);
      if (known === undefined) {
        known = new Map();
        faced.set(input.context, known);
      }
      known.set(input.division, originals.join(","));
      const original = fitReadings(
        { ...input, side: "original", pages: originals },
        reading,
        true,
      );
      return facingSpans(input, original, step, facingError);
    },
  };
}
