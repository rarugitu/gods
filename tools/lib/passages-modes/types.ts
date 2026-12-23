// What a mode is. A mode is one way a volume can be laid out or numbered;
// each lives in its own module of this folder and is entered in registry.ts.
// The core (../passages-build.ts) knows the modes only through this file.
//
// Four kinds:
//
//   layout      turns one "text" block of a profile into parts of the index.
//               "books" is the layout of the Polish editions: it finds the
//               books with a separator and numbers their pages with a
//               numbering mode. A volume that fits neither can have a layout
//               of its own.
//   separator   finds where the divisions (books) of a text start.
//   numbering   gives the pages of one division their first and last number.
//   head        reads the first number of a page from its running head.
//
// A mode module imports from this file, from ../passages-pages.ts,
// ../passages-fit.ts, ../passages.ts and ../library.ts. It never imports
// ../passages-build.ts or registry.ts; other modes are reached through
// `Modes`, which the core hands over.
//
// Every mode checks its own options in `read`, which runs when a profile is
// loaded and again when the volume is built. `read` throws a `PassagesError`
// that starts with `at` (the file and the block) and says what is wrong.

import type { Page } from "../library.ts";
import type { PageFacts } from "../passages-pages.ts";
import type { IndexPart } from "../passages.ts";

/** A "text" block of a profile, or the options of a mode, as written. */
export type Raw = Readonly<Record<string, unknown>>;

/** The registered modes, by name. An unknown name throws, naming `at`. */
export interface Modes {
  layout(name: unknown, at: string): Layout;
  separator(name: unknown, at: string): Separator;
  numbering(name: unknown, at: string): NumberingMode;
  head(name: unknown, at: string): HeadReader;
}

/** What a build gives a mode to work with. */
export interface BuildContext {
  /** The volume id. */
  volume: string;
  /**
   * The scan pages of the volume by their index: `pages[i].index === i`,
   * from 0 to the last scan page. The build fills in the indexes that the
   * library does not store (the scans of the Internet Archive start at leaf
   * 1 and leave leaves out) with pages without text (`printed` null, `lang`
   * "und"), so a mode may take `pages[n]` for scan page `n` and never needs
   * to know which leaves are stored. Each page has `index`, `printed` (the
   * label of the scan library, not checked), `lang` and `text`.
   */
  pages: readonly Page[];
  /**
   * The same pages as the build sees them: lines, lines of running text and
   * class (E, S, V, P), with the class overrides applied.
   */
  facts: ReadonlyMap<number, PageFacts>;
  /**
   * The printed number of a scan page as the index will have it (checked
   * against the heads of the pages, with the overrides applied), or null.
   */
  printed(page: number): { number: string; style: "arabic" | "roman" } | null;
  /**
   * The override of one kind for a scan page, if there is one: `firstLine`
   * is the first number of the page, `lines` how many numbers it takes up.
   * Asking marks the override as used and reports it.
   */
  override(page: number, kind: "firstLine" | "lines"): number | undefined;
  /**
   * The free-form override of a scan page (`"data"` in the overrides file),
   * for what the two kinds above cannot say. Its meaning belongs to the mode
   * that asks; the mode checks it and documents it. Asking marks it as used.
   */
  overrideData(page: number): unknown;
  /** Adds a line to the build report: what a person should look at. */
  report(line: string): void;
  modes: Modes;
}

// ---------------------------------------------------------------------------
// Layouts

export interface Layout {
  name: string;
  /**
   * Checks a "text" block. `raw` holds every key of the block, also
   * "source" and "layout", which the core has checked. Keys that neither the
   * layout nor the modes it uses know must be refused.
   */
  read(raw: Raw, at: string, modes: Modes): ReadLayout;
}

export interface ReadLayout {
  /**
   * The parts that the block adds to the index: parts of kind "text" with
   * `source`, `division`, `spans` and the flags `counted`, `estimated` with
   * `maxError`, `breaks` (or `entries` and `partial` for a dictionary), and
   * the parts of kind "notes" that belong to them (arguments, notes).
   * `translator` and `by` are keys of the profile's "people"; the core
   * checks them. The core sorts the parts and checks the whole index
   * (`checkIndex`) when it is verified.
   */
  build(context: BuildContext, source: string): IndexPart[];
}

// ---------------------------------------------------------------------------
// Separators

export interface Separator {
  name: string;
  /** The keys of the "text" block that are this mode's options. */
  keys: readonly string[];
  read(raw: Raw, at: string, modes: Modes): ReadSeparator;
}

export interface DivisionStart {
  /** The pages of prose that open the division (its argument), if any. */
  argument: [number, number] | null;
  /** The first scan page with text of the division. */
  first: number;
}

export interface Divisions {
  /** In page order. The layout checks their number against the profile. */
  starts: DivisionStart[];
  /** Runs of pages of notes between or after the divisions. */
  notes: [number, number][];
}

export interface ReadSeparator {
  /** Looks for the divisions on scan pages `pages[0]` to `pages[1]`. */
  find(context: BuildContext, pages: readonly [number, number]): Divisions;
}

// ---------------------------------------------------------------------------
// Numbering

export interface NumberingMode {
  name: string;
  /** The keys of the "text" block that are this mode's options. */
  keys: readonly string[];
  read(raw: Raw, at: string, modes: Modes): ReadNumbering;
}

export interface NumberingInput {
  context: BuildContext;
  /** The number of the division (the book). */
  division: number;
  side: "translation" | "original";
  /**
   * The scan pages of the division that belong to this side, in order. In a
   * volume with two languages these are every other page.
   */
  pages: readonly number[];
  /** How reports name the division: "book 3", "book 3 (original)". */
  label: string;
}

/** What goes into the part of the index, under the same names. */
export interface NumberingResult {
  /**
   * `[scan page, first, last]`: the first and last number of the last level
   * of the address on that page, for every page that holds text.
   */
  spans: number[][];
  /** Pages whose numbers follow by counting from a page where one was read. */
  counted?: number[];
  /** Pages whose numbers are an estimate; needs `maxError`. */
  estimated?: number[];
  /** The most an estimated page can be off. */
  maxError?: number;
  /** `[scan page, step]`: where the printed numbering itself breaks. */
  breaks?: number[][];
}

export interface ReadNumbering {
  number(input: NumberingInput): NumberingResult;
}

// ---------------------------------------------------------------------------
// Running heads

export interface HeadReader {
  name: string;
  /**
   * What the running head of a page says about the first number of the
   * page: each value it could mean, with a weight (1 for a single reading;
   * 2 or more makes the number firm enough to prove a break). Empty when the
   * head gives nothing.
   */
  firstNumbers(facts: PageFacts): { value: number; weight: number }[];
}
