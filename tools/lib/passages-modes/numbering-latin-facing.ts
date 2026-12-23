// Latin verse on one page with the English prose translation facing it, as
// in the Loeb Virgil and Ovid. Used with the layout "books" and "sides".
//
// The original side: every fifth line carries its number at the end of the
// line (sometimes the line after, where the fifth is too long); the lines
// are counted and fitted to the numbers that were read. The critical notes
// at the foot are cut off (latin-lines.ts).
//
// The translation side is prose and prints no line numbers that the
// recognition keeps. A translation page takes the lines of the original
// page that it faces: the scan page before it, or after it with
// "originalAfter". Every translation page is marked `estimated`, with the
// option "facingError" as its `maxError` (see `facingSpans` in
// latin-lines.ts).
//
// Options:
//   facingError     whole number, at least 1: the most lines a translation
//                   page was seen to run over the page it faces
//   originalAfter   true if the original stands on the page after its
//                   translation; left out otherwise
//
// The overrides `firstLine` and `lines` are those of the ORIGINAL pages;
// the translation follows them.

import { PassagesError } from "../passages.ts";
import {
  facingNumbering,
  latinPage,
  latinReading,
  readFacingError,
} from "./latin-lines.ts";
import type { NumberingMode } from "./types.ts";

export const latinFacingNumbering: NumberingMode = {
  name: "latin-facing",
  keys: ["facingError", "originalAfter"],
  read(raw, at) {
    const facingError = readFacingError(raw, at, "latin-facing");
    const after = raw["originalAfter"];
    if (after !== undefined && after !== true) {
      throw new PassagesError(`${at}: "originalAfter" is true or left out`);
    }
    return facingNumbering(
      (facts) => latinReading(latinPage(facts)),
      after === true ? -1 : 1,
      facingError,
    );
  },
};
