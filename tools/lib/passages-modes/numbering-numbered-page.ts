// No numbers in the text: the address ends in the printed page, as with
// "printed-page". The difference is what counts as a page. "printed-page"
// goes by the text: a page without running text gets no number, and a page
// with running text must have one. That is wrong for a book with plates and
// tables (Budge's Gods of the Egyptians, Breasted):
//
// - a full page of names, signs or pictures is a page of the book with its
//   own printed number, although the recognition found no line of running
//   text on it;
// - a plate that is bound in between two pages has no number, although its
//   caption can read as running text ("The Goddess MUT, the Lady of
//   Thebes").
//
// So this mode goes by the number: every page with an arabic printed number
// gets a span, also one without text. A page without a number gets none.
// If it holds running text it must be named in "plates", so that a page of
// the book whose number was lost is never passed over as a plate. If it
// holds none, the numbers on both sides of it must follow on each other.
//
// Keys of the "text" block:
//   plates   the scan pages of the plates whose caption reads as running
//            text, optional. Each was looked at on its page image. A page
//            outside every piece of the text is not seen here.
//
// The report names the plates and the numbered pages without running text.
// No overrides of its own: a wrong number is corrected with "printed".

import { PassagesError } from "../passages.ts";
import { ranges } from "../passages-pages.ts";
import type { NumberingMode } from "./types.ts";

export const numberedPageNumbering: NumberingMode = {
  name: "numbered-page",
  keys: ["plates"],
  read(raw, at) {
    const list = raw["plates"] ?? [];
    if (
      !Array.isArray(list) ||
      !list.every(
        (page): page is number =>
          typeof page === "number" && Number.isInteger(page) && page >= 0,
      )
    ) {
      throw new PassagesError(`${at}: "plates" must be a list of scan pages`);
    }
    const plates = new Set<number>(list);
    if (plates.size !== list.length) {
      throw new PassagesError(`${at}: "plates" names a scan page twice`);
    }
    return {
      number({ context, pages, label }) {
        const at = `${context.volume}, ${label}`;
        const spans: number[][] = [];
        const lost: number[] = [];
        const wrong: number[] = [];
        const passed: number[] = [];
        const bare: number[] = [];
        const stale: number[] = [];
        const jumps: string[] = [];
        let before: { page: number; number: number } | null = null;
        let passedSince = false;
        for (const page of pages) {
          const printed = context.printed(page);
          const hasText = (context.facts.get(page)?.textLines ?? 0) > 0;
          if (printed !== null && printed.style === "arabic") {
            if (plates.has(page)) wrong.push(page);
            const number = Number(printed.number);
            if (before !== null && passedSince && number !== before.number + 1)
              jumps.push(
                `${before.number} on scan page ${before.page}, then ${number} on ${page}`,
              );
            before = { page, number };
            passedSince = false;
            spans.push([page, number, number]);
            if (!hasText) bare.push(page);
            continue;
          }
          passedSince = true;
          if (hasText && !plates.has(page)) lost.push(page);
          else passed.push(page);
          if (!hasText && plates.has(page)) stale.push(page);
        }
        if (wrong.length > 0) {
          throw new PassagesError(
            `${at}: scan pages ${ranges(wrong)} are named in "plates" but have a printed page number. Look at the pages; correct "plates" or the numbers in the overrides of the volume`,
          );
        }
        if (lost.length > 0) {
          throw new PassagesError(
            `${at}: scan pages ${ranges(lost)} hold text but have no printed page number, which the address needs. Look at the pages: name a plate in "plates", set a lost number in the overrides of the volume`,
          );
        }
        if (stale.length > 0) {
          throw new PassagesError(
            `${at}: scan pages ${ranges(stale)} are named in "plates" but hold no running text, so they need no entry there`,
          );
        }
        if (jumps.length > 0) {
          throw new PassagesError(
            `${at}: the printed numbers do not go on across pages without a number: ${jumps.join("; ")}. A page between them may have lost its number. Look at the pages and set the number in the overrides of the volume`,
          );
        }
        if (passed.length > 0) {
          context.report(
            `${label}: scan pages ${ranges(passed)} carry no printed number (plates and their backs): no address`,
          );
        }
        if (bare.length > 0) {
          context.report(
            `${label}: scan pages ${ranges(bare)} have a printed number but no running text in the stored text: cited by that number`,
          );
        }
        return { spans };
      },
    };
  },
};
