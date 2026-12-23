// Lines of verse without numbers of their own; the running head of each
// page carries one line number. Option "runningHead" names the head reader
// that says what the number means (see head-*.ts).

import { PassagesError } from "../passages.ts";
import { fitDivision } from "./line-fit.ts";
import type { NumberingMode } from "./types.ts";

export const runningHeadNumbering: NumberingMode = {
  name: "running-head",
  keys: ["runningHead"],
  read(raw, at, modes) {
    if (typeof raw["runningHead"] !== "string") {
      throw new PassagesError(
        `${at}: "running-head" numbers need "runningHead": "first-line" or "lines-before"`,
      );
    }
    const head = modes.head(raw["runningHead"], at);
    return {
      number: (input) =>
        fitDivision(input, (facts) => head.firstNumbers(facts)),
    };
  },
};
