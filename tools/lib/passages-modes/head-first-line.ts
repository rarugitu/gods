// Running head "w. 256": the number is the first line of the page.

import { runningHeadNumber } from "../passages-pages.ts";
import type { HeadReader } from "./types.ts";

export const firstLineHead: HeadReader = {
  name: "first-line",
  firstNumbers(facts) {
    const value = runningHeadNumber(facts);
    return value === null ? [] : [{ value, weight: 1 }];
  },
};
