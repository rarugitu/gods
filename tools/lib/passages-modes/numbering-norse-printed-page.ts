// No numbers in the text: the address ends in the printed page, as with
// "printed-page". The difference: an override can say that a page of the
// piece holds no text of the work, only notes (the end of a note carried
// over from the page before); such a page gets no span. Every other page
// with text must have an arabic printed number.
//
// Overrides:
//   data   {"holds": "notes"}: the page has no text of the work.

import { PassagesError } from "../passages.ts";
import { ranges } from "../passages-pages.ts";
import type { NumberingMode } from "./types.ts";

function onlyNotes(data: unknown, at: string): boolean {
  if (data === undefined) return false;
  if (
    typeof data !== "object" ||
    data === null ||
    (data as Record<string, unknown>)["holds"] !== "notes"
  ) {
    throw new PassagesError(
      `${at}: the "data" of an override must be {"holds": "notes"}`,
    );
  }
  return true;
}

export const norsePrintedPageNumbering: NumberingMode = {
  name: "norse-printed-page",
  keys: [],
  read() {
    return {
      number({ context, pages, label }) {
        const spans: number[][] = [];
        const unnumbered: number[] = [];
        for (const page of pages) {
          if ((context.facts.get(page)?.textLines ?? 0) === 0) continue;
          const at = `${context.volume}, ${label}, scan page ${page}`;
          if (onlyNotes(context.overrideData(page), at)) continue;
          const printed = context.printed(page);
          if (printed === null || printed.style !== "arabic")
            unnumbered.push(page);
          else
            spans.push([page, Number(printed.number), Number(printed.number)]);
        }
        if (unnumbered.length > 0) {
          throw new PassagesError(
            `${context.volume}, ${label}: scan pages ${ranges(unnumbered)} hold text but have no printed page number, which the address needs. Look at the pages and set their numbers in the overrides of the volume`,
          );
        }
        return { spans };
      },
    };
  },
};
