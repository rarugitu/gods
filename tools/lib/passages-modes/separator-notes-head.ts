// After each book stand pages of notes, known by a word in their running
// head (option "notesHead"; Przemiany: "PRZYPISY"). A book starts on the
// first page of text after notes, or at the start of the range.

import { PassagesError } from "../passages.ts";
import { headHas, isTextLine } from "../passages-pages.ts";
import type { DivisionStart, Separator } from "./types.ts";

/** A book of verse is longer than this many pages. */
const SHORTEST_BOOK = 4;

export const notesHeadSeparator: Separator = {
  name: "notes-head",
  keys: ["notesHead"],
  read(raw, at) {
    const word = raw["notesHead"];
    if (typeof word !== "string" || word === "") {
      throw new PassagesError(
        `${at}: the separator "notes-head" needs "notesHead"`,
      );
    }
    return {
      find(context, pages) {
        const [start, stop] = pages;
        const starts: DivisionStart[] = [];
        const notes: [number, number][] = [];
        const kind = new Map<number, "N" | "T" | "-">();
        for (let i = start; i <= stop; i++) {
          const page = context.facts.get(i);
          if (page === undefined || page.cls === "E" || page.cls === "S")
            kind.set(i, "-");
          else {
            // The head is a heading, not a line of running text that happens
            // to hold a similar word.
            const heading = page.lines
              .slice(0, 3)
              .filter((l) => !isTextLine(l));
            kind.set(i, heading.some((l) => headHas(l, word)) ? "N" : "T");
          }
        }
        // A few pages without the head, right after pages of notes, are
        // pages of notes whose head was not recognised or not printed: no
        // book is that short.
        for (let i = start + 1; i <= stop; i++) {
          if (kind.get(i) !== "T" || kind.get(i - 1) !== "N") continue;
          let end = i;
          while (end < stop && kind.get(end + 1) === "T") end++;
          if (end - i + 1 < SHORTEST_BOOK) {
            for (let k = i; k <= end; k++) kind.set(k, "N");
            context.report(
              `scan page${end > i ? "s" : ""} ${i}${end > i ? `–${end}` : ""}: no head "${word}", but taken as notes, because ${end > i ? "they follow" : "it follows"} pages of notes and no book is shorter than ${SHORTEST_BOOK} pages`,
            );
          }
        }
        // A book opens with a page of verse. Pages of prose between the
        // notes and that page are the end of the notes, without the head.
        for (let i = start + 1; i <= stop; i++) {
          if (
            kind.get(i) === "T" &&
            kind.get(i - 1) === "N" &&
            context.facts.get(i)?.cls === "P"
          ) {
            kind.set(i, "N");
            context.report(
              `scan page ${i}: no head "${word}", but taken as notes, because it is prose and follows pages of notes`,
            );
          }
        }
        let previous: "N" | "T" | "-" = "N";
        for (let i = start; i <= stop; i++) {
          const k = kind.get(i) ?? "-";
          if (k === "-") continue;
          if (k === "T" && previous === "N")
            starts.push({ argument: null, first: i });
          if (k === "N") {
            const run = notes[notes.length - 1];
            if (previous === "N" && run !== undefined) run[1] = i;
            else notes.push([i, i]);
          }
          previous = k;
        }
        return { starts, notes };
      },
    };
  },
};
