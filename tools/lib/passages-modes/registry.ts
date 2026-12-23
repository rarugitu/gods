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
import { marginNumbering } from "./numbering-margin.ts";
import { printedPageNumbering } from "./numbering-printed-page.ts";
import { runningHeadNumbering } from "./numbering-running-head.ts";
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
];

const SEPARATORS: readonly Separator[] = [
  notesHeadSeparator, // "notes-head": notes with a word in their head
  proseAfterGapSeparator, // "prose-after-gap": half title, one prose page
  proseSeparator, // "prose": pages of prose
];

const NUMBERING: readonly NumberingMode[] = [
  marginNumbering, // "margin": a number at the end of every fifth line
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
