// Lines of verse with a number printed at the end of every fifth line (or
// every "marginEvery"th).

import { PassagesError } from "../passages.ts";
import { marginFirstLines } from "../passages-pages.ts";
import { fitDivision } from "./line-fit.ts";
import type { NumberingMode } from "./types.ts";

export const marginNumbering: NumberingMode = {
  name: "margin",
  keys: ["marginEvery"],
  read(raw, at) {
    const every = raw["marginEvery"] ?? 5;
    if (typeof every !== "number" || !Number.isInteger(every) || every < 1) {
      throw new PassagesError(`${at}: "marginEvery" must be a whole number`);
    }
    return {
      number: (input) =>
        fitDivision(input, (_facts, lines) => marginFirstLines(lines, every)),
    };
  },
};
