// The registry of modes. To add a mode: write its module in this folder,
// then add ONE import line and ONE entry to the list of its kind below. The
// name used in profiles is the `name` of the module's export. Nothing else
// in tools/lib needs a change.
//
// Keep the imports and each list in alphabetical order of the module name:
// several people add lines here at the same time, and sorted lines merge
// without conflicts. Give each entry a comment at its end; it keeps the list
// one entry per line when the file is formatted.

import { PassagesError } from "../passages.ts";
import { firstLineHead } from "./head-first-line.ts";
import { linesBeforeHead } from "./head-lines-before.ts";
import { booksLayout } from "./layout-books.ts";
import { dictionaryHeadsLayout } from "./layout-dictionary-heads.ts";
import { headedPiecesLayout } from "./layout-headed-pieces.ts";
import { latinLoebProseLayout } from "./layout-latin-loeb-prose.ts";
import { loebVerseLayout } from "./layout-loeb-verse.ts";
import { norsePiecesLayout } from "./layout-norse-pieces.ts";
import { chaptersInTextNumbering } from "./numbering-chapters-in-text.ts";
import { latinFacingNumbering } from "./numbering-latin-facing.ts";
import { latinHeadRangeNumbering } from "./numbering-latin-head-range.ts";
import { marginChaptersNumbering } from "./numbering-margin-chapters.ts";
import { marginNumbering } from "./numbering-margin.ts";
import { norseMarginChaptersNumbering } from "./numbering-norse-margin-chapters.ts";
import { norseOpeningNumbering } from "./numbering-norse-opening.ts";
import { norsePrintedPageNumbering } from "./numbering-norse-printed-page.ts";
import { numberedPageNumbering } from "./numbering-numbered-page.ts";
import { printedPageNumbering } from "./numbering-printed-page.ts";
import { runningHeadNumbering } from "./numbering-running-head.ts";
import { headingTopSeparator } from "./separator-heading-top.ts";
import { latinHalfTitleSeparator } from "./separator-latin-half-title.ts";
import { notesHeadSeparator } from "./separator-notes-head.ts";
import { proseAfterGapSeparator } from "./separator-prose-after-gap.ts";
import { proseSeparator } from "./separator-prose.ts";
import type {
  HeadReader,
  Layout,
  Modes,
  NumberingMode,
  Separator,
} from "./types.ts";

const LAYOUTS: readonly Layout[] = [
  booksLayout, // "books": numbered books, a separator and a numbering mode
  dictionaryHeadsLayout, // "dictionary-heads": entries under column heads
  headedPiecesLayout, // "headed-pieces": numbered pieces under headings
  latinLoebProseLayout, // "latin-loeb-prose": chapter and section in heads
  norsePiecesLayout, // "norse-pieces": pieces that the profile names
  loebVerseLayout, // "loeb-verse": original and prose translation face to face
];

const SEPARATORS: readonly Separator[] = [
  headingTopSeparator, // "heading-top": a word and a numeral open a page
  latinHalfTitleSeparator, // "latin-half-title": a half title before a book
  notesHeadSeparator, // "notes-head": notes with a word in their head
  proseAfterGapSeparator, // "prose-after-gap": half title, one prose page
  proseSeparator, // "prose": pages of prose
];

const NUMBERING: readonly NumberingMode[] = [
  chaptersInTextNumbering, // "chapters-in-text": numbers in running prose
  latinFacingNumbering, // "latin-facing": Latin verse, translation facing
  latinHeadRangeNumbering, // "latin-head-range": lines named in the head
  marginChaptersNumbering, // "margin-chapters": chapter numbers in the margin
  marginNumbering, // "margin": a number at the end of every fifth line
  norseMarginChaptersNumbering, // "norse-margin-chapters": marks in the margin
  norseOpeningNumbering, // "norse-opening": a number opens each unit
  norsePrintedPageNumbering, // "norse-printed-page": pages, notes left out
  numberedPageNumbering, // "numbered-page": pages by number, plates left out
  printedPageNumbering, // "printed-page": the printed page is the address
  runningHeadNumbering, // "running-head": one line number in the head
];

const HEADS: readonly HeadReader[] = [
  firstLineHead, // "first-line": "w. 256" is the first line of the page
  linesBeforeHead, // "lines-before": "w. 256" lines stand before the page
];

// ---------------------------------------------------------------------------

function table<T extends { name: string }>(
  kind: string,
  list: readonly T[],
): Map<string, T> {
  const map = new Map<string, T>();
  for (const mode of list) {
    if (map.has(mode.name)) {
      throw new Error(
        `registry.ts: two ${kind} modes are named "${mode.name}"`,
      );
    }
    map.set(mode.name, mode);
  }
  return map;
}

function lookup<T extends { name: string }>(
  key: string,
  list: readonly T[],
): (name: unknown, at: string) => T {
  const map = table(key, list);
  return (name, at) => {
    const mode = typeof name === "string" ? map.get(name) : undefined;
    if (mode === undefined) {
      throw new PassagesError(
        `${at}: unknown "${key}" ${JSON.stringify(name)} (registered: ${[...map.keys()].sort().join(", ")})`,
      );
    }
    return mode;
  };
}

/** The layout of a "text" block that names none. */
export const DEFAULT_LAYOUT = booksLayout.name;

export const MODES: Modes = {
  layout: lookup("layout", LAYOUTS),
  separator: lookup("separator", SEPARATORS),
  numbering: lookup("numbers", NUMBERING),
  head: lookup("runningHead", HEADS),
};

/** The names of the registered modes, by kind, for documentation and tests. */
export function registeredModes(): Record<string, string[]> {
  return {
    layout: LAYOUTS.map((m) => m.name).sort(),
    separator: SEPARATORS.map((m) => m.name).sort(),
    numbers: NUMBERING.map((m) => m.name).sort(),
    runningHead: HEADS.map((m) => m.name).sort(),
  };
}
