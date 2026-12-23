// Every division after the first opens behind a half title: a page that
// holds a line or two ("FASTORUM LIBER SECUNDUS") and nothing else. The
// heading above the first lines of the division is of no use, because the
// recognition does not read it ("Ie BE Rea Ras" for LIBER TERTIUS in
// Frazer's Fasti). The first division opens on the first page of the
// "pages" of the layout.
//
// A division starts on a page with text that follows a nearly empty page.
// The nearly empty page is given to the layout as the opening of the
// division, so that the division before ends in front of it.
//
// Options of the "text" block:
//   halfTitleLines   the most lines a half title holds (default 4)

import { PassagesError } from "../passages.ts";
import type { DivisionStart, Separator } from "./types.ts";

const DEFAULT_LINES = 4;

export const latinHalfTitleSeparator: Separator = {
  name: "latin-half-title",
  keys: ["halfTitleLines"],
  read(raw, at) {
    const most = raw["halfTitleLines"] ?? DEFAULT_LINES;
    if (typeof most !== "number" || !Number.isInteger(most) || most < 1) {
      throw new PassagesError(
        `${at}: "halfTitleLines" must be a whole number of at least 1`,
      );
    }
    return {
      find(context, pages) {
        const [start, stop] = pages;
        const lines = (page: number): number =>
          context.facts.get(page)?.lines.length ?? 0;
        const starts: DivisionStart[] = [{ argument: null, first: start }];
        for (let page = start + 1; page <= stop; page++) {
          const before = lines(page - 1);
          if (lines(page) > most && before >= 1 && before <= most) {
            starts.push({ argument: [page - 1, page - 1], first: page });
          }
        }
        return { starts, notes: [] };
      },
    };
  },
};
