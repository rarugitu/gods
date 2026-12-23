// Running head "w. 256": the number counts the lines before the page, so
// the page opens with line 257 (Iliada of 1800).

import { runningHeadNumber } from "../passages-pages.ts";
import type { HeadReader } from "./types.ts";

export const linesBeforeHead: HeadReader = {
  name: "lines-before",
  firstNumbers(facts) {
    const value = runningHeadNumber(facts);
    return value === null ? [] : [{ value: value + 1, weight: 1 }];
  },
};
