// Between two books stand one or more pages of prose (the argument), with
// no half title. With "afterGap" set by separator-prose-after-gap.ts: a
// half title, then ONE page of prose; a book starts on the page after a
// prose page that follows a blank or nearly blank page.

import type {
  BuildContext,
  DivisionStart,
  Divisions,
  Separator,
} from "./types.ts";

export function findByProse(
  context: BuildContext,
  pages: readonly [number, number],
  afterGap: boolean,
): Divisions {
  const [start, stop] = pages;
  const starts: DivisionStart[] = [];
  for (let i = start; i <= stop; i++) {
    const page = context.facts.get(i);
    if (page === undefined || page.cls !== "P") continue;
    const before = context.facts.get(i - 1);
    if (afterGap) {
      const gap =
        i === start ||
        before === undefined ||
        before.cls === "E" ||
        before.cls === "S";
      if (gap) starts.push({ argument: [i, i], first: i + 1 });
    } else {
      const last = starts[starts.length - 1];
      if (
        last !== undefined &&
        last.argument !== null &&
        last.argument[1] === i - 1
      ) {
        // The argument runs over more than one page.
        last.argument[1] = i;
        last.first = i + 1;
      } else {
        starts.push({ argument: [i, i], first: i + 1 });
      }
    }
  }
  return { starts, notes: [] };
}

export const proseSeparator: Separator = {
  name: "prose",
  keys: [],
  read() {
    return { find: (context, pages) => findByProse(context, pages, false) };
  },
};
