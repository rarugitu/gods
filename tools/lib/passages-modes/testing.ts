// For the unit tests of a mode: a build context over a handful of pages,
// without a stored volume, a profile or the core. See
// tests/unit/passages-modes.test.ts for how it is used.

import type { Page } from "../library.ts";
import { pageFacts, pagesByIndex } from "../passages-pages.ts";
import type { PageClass, PageFacts } from "../passages-pages.ts";
import { MODES } from "./registry.ts";
import type { BuildContext, Modes } from "./types.ts";

export interface TestContextOptions {
  volume?: string;
  /** Overrides by scan page, as the mode would be given them. */
  firstLine?: Record<number, number>;
  lines?: Record<number, number>;
  data?: Record<number, unknown>;
  /** Classes set by hand, as a class override would. */
  classes?: Record<number, PageClass>;
  /** Other modes than the registered ones, to try a mode before it is entered. */
  modes?: Partial<Modes>;
}

export interface TestContext extends BuildContext {
  /** The lines the mode reported. */
  reports: string[];
  /** The overrides the mode asked for: "firstLine 7", "lines 9", "data 3". */
  asked: string[];
}

/**
 * A context over the given pages. As in the real build, scan page indexes
 * that are not given are pages without text, so `context.pages[i].index`
 * is `i` whatever was passed in. The printed
 * number of a page is its label, taken as it is (the real build checks the
 * labels against the heads of the pages first).
 */
export function testContext(
  given: readonly Page[],
  options: TestContextOptions = {},
): TestContext {
  const pages = pagesByIndex(given);
  const facts = new Map<number, PageFacts>();
  for (const page of pages) {
    const fact = pageFacts(page);
    const cls = options.classes?.[page.index];
    if (cls !== undefined) fact.cls = cls;
    facts.set(page.index, fact);
  }
  const reports: string[] = [];
  const asked: string[] = [];
  return {
    volume: options.volume ?? "test",
    pages,
    facts,
    printed(page) {
      const label = pages[page]?.printed ?? null;
      if (label === null) return null;
      return {
        number: label,
        style: /^[1-9][0-9]*$/.test(label) ? "arabic" : "roman",
      };
    },
    override(page, kind) {
      const value = options[kind]?.[page];
      if (value !== undefined) asked.push(`${kind} ${page}`);
      return value;
    },
    overrideData(page) {
      const value = options.data?.[page];
      if (value !== undefined) asked.push(`data ${page}`);
      return value;
    },
    report(line) {
      reports.push(line);
    },
    modes: { ...MODES, ...options.modes },
    reports,
    asked,
  };
}

/** Pages from their texts: page `i` gets the label `printed[i]`, if given. */
export function testPages(
  texts: readonly string[],
  settings: { lang?: string; printed?: readonly (string | null)[] } = {},
): Page[] {
  return texts.map((text, index) => ({
    index,
    printed: settings.printed?.[index] ?? null,
    lang: settings.lang ?? "und",
    text,
  }));
}
