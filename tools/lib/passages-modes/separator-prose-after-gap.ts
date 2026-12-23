// Between two books stand a half title and one page of prose (the
// argument): Iliada, Odyseja, Eneida. See separator-prose.ts.

import { findByProse } from "./separator-prose.ts";
import type { Separator } from "./types.ts";

export const proseAfterGapSeparator: Separator = {
  name: "prose-after-gap",
  keys: [],
  read() {
    return { find: (context, pages) => findByProse(context, pages, true) };
  },
};
