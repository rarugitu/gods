// Not a mode: the work that the numbering modes for lines of verse share.
// Counts the lines of each page, takes what the page says about its first
// line from the mode, fits the two together (../passages-fit.ts) and
// reports what a person should look at.

import { fitLines } from "../passages-fit.ts";
import type { FitPage } from "../passages-fit.ts";
import { ranges, verseLines } from "../passages-pages.ts";
import type { PageFacts, VerseLine } from "../passages-pages.ts";
import type { NumberingInput, NumberingResult } from "./types.ts";

/**
 * Numbers the pages of a division of verse. `reads` gives, for one page,
 * the values its first line could have (see `FitPage.reads`). The overrides
 * `firstLine` and `lines` of a page are applied.
 */
export function fitDivision(
  input: NumberingInput,
  reads: (facts: PageFacts, lines: VerseLine[]) => FitPage["reads"],
): NumberingResult {
  const { context, label } = input;
  const pages: FitPage[] = [];
  for (const page of input.pages) {
    const facts = context.facts.get(page);
    if (facts === undefined) continue;
    const lines = verseLines(facts);
    const count = context.override(page, "lines");
    const first = context.override(page, "firstLine");
    pages.push({
      page,
      count: count ?? lines.length,
      reads: reads(facts, lines),
      ...(first === undefined ? {} : { forced: first }),
    });
  }
  const fit = fitLines(pages);
  const result: NumberingResult = {
    spans: fit.pages.map((p) => [p.page, p.from, p.to]),
  };
  const counted = fit.pages
    .filter((p) => p.basis === "counted")
    .map((p) => p.page);
  const estimated = fit.pages
    .filter((p) => p.basis === "estimated")
    .map((p) => p.page);
  if (counted.length > 0) result.counted = counted;
  if (estimated.length > 0) {
    result.estimated = estimated;
    result.maxError = fit.maxError;
    context.report(
      `${label}: scan pages ${ranges(estimated)} are estimated, off by up to ${fit.maxError} line${fit.maxError === 1 ? "" : "s"}`,
    );
  }
  if (fit.breaks.length > 0) {
    result.breaks = fit.breaks.map((b) => [b.page, b.step]);
    for (const b of fit.breaks) {
      context.report(
        `${label}: the printed numbering ${b.step < 0 ? `steps back ${-b.step}` : `jumps ahead ${b.step}`} line${Math.abs(b.step) === 1 ? "" : "s"} at scan page ${b.page} (the numbers on both sides are firm: read at least twice on a page, or set by hand). If no override records it yet, look at the pages`,
      );
    }
  }
  if (fit.rejected.length > 0) {
    context.report(
      `${label}: numbers read but not used, because they do not fit the pages around them: ${fit.rejected.map((r) => `${r.value} on scan page ${r.page}`).join(", ")}`,
    );
  }
  return result;
}
