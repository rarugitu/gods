// No line numbers: the address ends in the printed page. Every page with
// text of the work must have an arabic printed number.

import { PassagesError } from "../passages.ts";
import { ranges } from "../passages-pages.ts";
import type { NumberingMode } from "./types.ts";

export const printedPageNumbering: NumberingMode = {
  name: "printed-page",
  keys: [],
  read() {
    return {
      number({ context, pages, label }) {
        const spans: number[][] = [];
        const unnumbered: number[] = [];
        for (const page of pages) {
          if ((context.facts.get(page)?.textLines ?? 0) === 0) continue;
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
