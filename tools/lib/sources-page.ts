// The texts of the Sources page: what the page needs besides the tables of
// docs/SOURCES.md (docs/CONTENT-FORMAT.md, "sources-page.yaml").
//
// SOURCES.md stays the authority. It is written in one language; the data
// file holds, for every other language of the site, a translation of each
// cell of its tables, under the words of the cell. So a cell that changes in
// SOURCES.md has no translation any more, and the content check and every
// build stop until it has one: the page cannot go on saying the old thing.
//
// The file is checked, stamped and approved like a plain page, under the key
// `SOURCES_PAGE_KEY` (docs/CONTENT-FORMAT.md, section 10).
//
// `readSourcesPage` reports everything that is wrong with the file. What the
// page shows is worked out in tools/lib/sources-view.ts, and
// tools/check/sources-page.ts compares the built page with SOURCES.md.
//
// No pantheon, language or source is named here: they are data.

import { z } from "zod";

import { inlineToPlain, parseInline } from "./content-inline.ts";
import { RESERVED_IDS } from "./content-model.ts";
import {
  ApprovalSchema,
  FlagSchema,
  LANGUAGE_TAG_PATTERN,
  StampSchema,
} from "./content-schema.ts";
import type { LangMap, Loaded, PathSegment } from "./content-schema.ts";
import { adder, checkShape, listOf } from "./content-yaml.ts";
import type { Problem, YamlSource } from "./content-yaml.ts";
import { sourcesView } from "./sources-view.ts";
import type { SourcesView } from "./sources-view.ts";
import { parseSources, plainText } from "./sources.ts";
import type { Source, SourcesFile } from "./sources.ts";

/** The id of the file among the data files, and its key among all content. */
export const SOURCES_PAGE_ID = "sources-page";
export const SOURCES_PAGE_KEY = `data:${SOURCES_PAGE_ID}`;

const line = z
  .string()
  .regex(/^[^\n]+$/, "must be one line of text, and not empty");
const langLines = z.record(z.string(), line);
const year = z.number().int().min(1000).max(9999);
const block = z.strictObject({
  /** The heading over the paragraphs. */
  title: langLines.optional(),
  text: z.array(langLines).min(1),
});

export const SourcesPageFileSchema = z.strictObject({
  /** The heading of the page, and the name of every link to it. */
  title: langLines,
  /** The language SOURCES.md is written in. */
  writtenIn: line,
  /** The last years the public-domain rule allows (docs/PRD.md, section 8). */
  limits: z.strictObject({
    /** The last year in which a contributor may have died, for the EU. */
    died: year,
    /** The last year in which an edition may have been published, for the US. */
    published: year,
  }),
  /** What stands before the list, and after it. */
  intro: z.array(block).min(1),
  notes: z.array(block),
  basis: z.strictObject({
    /** For a source whose cells give the years: see `BASIS_VALUES`. */
    dates: langLines,
    /** In place of it, for a source whose basis needs words of its own, by id. */
    own: z.record(z.string(), langLines),
  }),
  /** The name of each library that holds the scans, by the name code has for it. */
  providers: z.record(z.string(), line),
  /** The names of languages in SOURCES.md: their tag, and their translations. */
  languages: z.record(
    z.string(),
    z.strictObject({ tag: line, label: langLines }),
  ),
  /** The translations of the other cells of its tables, by the words there. */
  cells: z.record(z.string(), langLines),
  flags: z.array(FlagSchema).min(1).optional(),
  checked: z.record(z.string(), StampSchema).optional(),
  approvals: z.record(z.string(), ApprovalSchema).optional(),
});

export type SourcesPageFile = z.infer<typeof SourcesPageFileSchema>;
export type SourcesPageBlock = SourcesPageFile["intro"][number];

/** The texts of the file with the tables they belong to. */
export interface SourcesPageTexts extends SourcesPageFile {
  /** The tables of SOURCES.md. */
  readonly tables: SourcesFile;
}

/** The file as the loader returns it. */
export type SourcesPage = SourcesPageTexts &
  Loaded<"sources-page"> & {
    id: string;
    /** What a reader sees between the header and the footer, by language. */
    views: Record<string, SourcesView>;
  };

/** What a text of `basis`, `intro` and `notes` may name in braces. */
export const LIMIT_VALUES = ["diedLimit", "publishedLimit"] as const;
/** What `basis.dates` may name besides: the last years of the source itself. */
export const BASIS_VALUES = ["died", "published", ...LIMIT_VALUES] as const;

/** Puts the values into a text: "{died}" becomes the value of that name. */
export function fillIn(
  text: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return text.replace(/\{([A-Za-z]+)\}/g, (whole, name: string) =>
    String(values[name] ?? whole),
  );
}

/** A person of the "Translator or editor (died)" cell. */
export interface Person {
  readonly name: string;
  readonly died: number;
}

/** The people a cell names with a year of death, in its order. */
export function peopleOf(cell: string): Person[] {
  return [...cell.matchAll(/([^(),;]+) \((\d{4})\)/g)].map((match) => ({
    name: (match[1] ?? "").trim(),
    died: Number(match[2]),
  }));
}

/** The last year a cell names, "1924–25" being 1924 and 1925; null for none. */
export function lastYear(cell: string): number | null {
  const years: number[] = [];
  for (const match of cell.matchAll(/(\d{4})(?:[–-](\d{4}|\d{2})(?!\d))?/g)) {
    const first = match[1] ?? "";
    const second = match[2];
    years.push(Number(first));
    if (second !== undefined) {
      years.push(Number(first.slice(0, 4 - second.length) + second));
    }
  }
  return years.length === 0 ? null : Math.max(...years);
}

/** The years a source's basis rests on; null when its cells do not give both. */
export function basisYears(
  source: Source,
): { died: number; published: number } | null {
  const people = peopleOf(source.translator);
  const published = lastYear(source.published);
  if (people.length === 0 || published === null) return null;
  return { died: Math.max(...people.map((person) => person.died)), published };
}

/** The parts of a cell that lists several things, with a comma between them. */
export function partsOf(cell: string): string[] {
  return cell.split(",").map((part) => part.trim());
}

/** A cell that only names people, each with a year, is the same in every language. */
function isNamesOnly(cell: string): boolean {
  return (
    peopleOf(cell)
      .map((person) => `${person.name} (${person.died})`)
      .join(", ") === cell
  );
}

const hasLetters = (cell: string): boolean => /\p{L}/u.test(cell);

/**
 * The cells that need a translation, each with its line in SOURCES.md: every
 * one with words in it, but for names of people, of languages, of pantheons
 * and of the libraries that hold the scans, which are translated elsewhere
 * or not at all.
 */
function cellsToTranslate(
  tables: SourcesFile,
  given: { pantheonNames: readonly string[]; providers: readonly string[] },
): Map<string, number> {
  const cells = new Map<string, number>();
  const add = (cell: string, at: number): void => {
    if (hasLetters(cell) && !cells.has(cell)) cells.set(cell, at);
  };
  for (const source of tables.sources) {
    add(source.workMarkdown, source.line);
    if (!isNamesOnly(source.translator)) add(source.translator, source.line);
    add(source.published, source.line);
    if (
      !partsOf(source.covers).every((part) =>
        given.pantheonNames.includes(part),
      )
    ) {
      add(source.covers, source.line);
    }
  }
  for (const row of tables.whereToRead) {
    add(row.printing, row.line);
    for (const scan of row.scans) {
      if (!given.providers.includes(scan.label)) add(scan.label, row.line);
    }
  }
  return cells;
}

const numbersOf = (text: string): string =>
  (text.match(/\d+/g) ?? []).sort().join(" ");
const namesInBraces = (text: string): string[] =>
  [...text.matchAll(/\{([A-Za-z]+)\}/g)].map((match) => match[1] ?? "").sort();

/** What the file is checked against: the other data of the site. */
export interface SourcesPageContext {
  readonly languages: readonly { readonly code: string }[];
  readonly pantheons: readonly { readonly name: LangMap }[];
  readonly sourceGroups: readonly {
    readonly id: string;
    readonly label: LangMap;
  }[];
  readonly foreignLanguages: readonly { readonly id: string }[];
  readonly sourceLabels: readonly {
    readonly id: string;
    readonly author?: LangMap;
    readonly title?: LangMap;
    readonly language?: string;
  }[];
}

/**
 * Reads the texts of the Sources page and compares them with SOURCES.md.
 * Everything that is wrong is added to `problems`, and then there is no page.
 * Flags, stamps and approvals are checked with those of the other files.
 */
export function readSourcesPage(
  source: YamlSource,
  sourcesMarkdown: string,
  context: SourcesPageContext,
  defaultLanguage: string,
  problems: Problem[],
): SourcesPage | null {
  const before = problems.length;
  const add = adder(source, problems);
  const data = checkShape(SourcesPageFileSchema, source, add);
  if (data === undefined) return null;

  const tables = parseSources(sourcesMarkdown);
  const codes = context.languages.map((language) => language.code);
  if (!codes.includes(data.writtenIn)) {
    add(
      "language",
      ["writtenIn"],
      `unknown language "${data.writtenIn}" (the site has: ${listOf(codes)})`,
    );
    return null;
  }
  const others = codes.filter((code) => code !== data.writtenIn);
  const tags = [
    ...codes,
    ...context.foreignLanguages.map((language) => language.id),
    ...Object.values(data.languages).map((language) => language.tag),
  ];

  const inLanguages = (
    path: readonly PathSegment[],
    texts: LangMap,
    wanted: readonly string[],
  ): void => {
    for (const code of Object.keys(texts)) {
      if (wanted.includes(code)) continue;
      add(
        "language",
        [...path, code],
        code === data.writtenIn
          ? `SOURCES.md is written in "${code}": its own words are printed there, so they are not repeated here`
          : `unknown language "${code}" (expected: ${listOf(wanted)})`,
      );
    }
    for (const code of wanted) {
      if (texts[code] === undefined) {
        add("language", path, `no text in "${code}"`);
      }
    }
  };
  const marks = (path: readonly PathSegment[], text: string): void => {
    const { nodes, issues } = parseInline(text);
    for (const issue of issues) add("inline", path, issue.message);
    for (const node of nodes) {
      if (node.type === "ref") {
        add("inline", path, "a text of this page holds no reference");
      } else if (node.type === "foreign" && !tags.includes(node.lang)) {
        add(
          "inline",
          path,
          `unknown language tag "${node.lang}" (known: ${listOf(new Set(tags))})`,
        );
      }
    }
  };
  // "1844–49" stands for 1849 too.
  const known = new Set([
    ...(sourcesMarkdown.match(/\d+/g) ?? []),
    ...tables.sources.map((item) => String(lastYear(item.published))),
  ]);
  /** A text of our own, in every language: the same numbers and values in each. */
  const prose = (
    path: readonly PathSegment[],
    texts: LangMap,
    values: readonly string[],
  ): void => {
    inLanguages(path, texts, codes);
    const first = texts[data.writtenIn] ?? "";
    for (const [code, text] of Object.entries(texts)) {
      marks([...path, code], text);
      for (const name of namesInBraces(text)) {
        if (!values.includes(name)) {
          add(
            "rule",
            [...path, code],
            `unknown value "{${name}}" (known here: ${listOf(values)})`,
          );
        }
      }
      for (const number of text.match(/\d+/g) ?? []) {
        if (!known.has(number)) {
          add(
            "rule",
            [...path, code],
            `the number ${number} is not in SOURCES.md`,
          );
        }
      }
      if (
        numbersOf(text) !== numbersOf(first) ||
        namesInBraces(text).join() !== namesInBraces(first).join()
      ) {
        add(
          "rule",
          [...path, code],
          `its numbers are not those of the text in "${data.writtenIn}"`,
        );
      }
    }
  };

  // The title, the texts before and after the list, and the basis.
  prose(["title"], data.title, []);
  for (const part of ["intro", "notes"] as const) {
    data[part].forEach((item, i) => {
      if (item.title !== undefined) prose([part, i, "title"], item.title, []);
      item.text.forEach((paragraph, j) => {
        prose([part, i, "text", j], paragraph, LIMIT_VALUES);
      });
    });
  }
  prose(["basis", "dates"], data.basis.dates, BASIS_VALUES);
  const ids = tables.sources.map((item) => item.id);
  for (const [id, texts] of Object.entries(data.basis.own)) {
    if (!ids.includes(id)) {
      add(
        "source",
        ["basis", "own", id],
        `unknown source id "${id}" (known: ${listOf(ids)})`,
      );
    }
    prose(["basis", "own", id], texts, LIMIT_VALUES);
  }

  // Every source passes the rule by the years of its own row.
  for (const item of tables.sources) {
    const at = `SOURCES.md, line ${item.line}, "${item.id}"`;
    if (RESERVED_IDS.includes(item.id)) {
      add(
        "id",
        [],
        `${at}: every page of the site uses the id "${item.id}" itself, and a source has its id as the fragment of its address; choose another id`,
      );
    }
    if (basisYears(item) === null && data.basis.own[item.id] === undefined) {
      add(
        "rule",
        ["basis", "own"],
        `${at}: the row does not give a year of death and a year of publication, so its basis needs words of its own here`,
      );
    }
    for (const person of peopleOf(item.translator)) {
      if (person.died > data.limits.died) {
        add(
          "rule",
          ["limits", "died"],
          `${at}: ${person.name} died in ${person.died}, after ${data.limits.died}`,
        );
      }
    }
    const published = lastYear(item.published);
    if (published !== null && published > data.limits.published) {
      add(
        "rule",
        ["limits", "published"],
        `${at}: published in ${published}, after ${data.limits.published}`,
      );
    }
  }

  // The names of languages.
  const named = new Set(
    tables.sources.flatMap((item) => partsOf(item.language)),
  );
  for (const [name, language] of Object.entries(data.languages)) {
    if (!LANGUAGE_TAG_PATTERN.test(language.tag)) {
      add(
        "shape",
        ["languages", name, "tag"],
        `"${language.tag}" is not a language tag`,
      );
    }
    inLanguages(["languages", name, "label"], language.label, others);
    if (!named.has(name)) {
      add(
        "rule",
        ["languages", name],
        `no source of SOURCES.md is in "${name}": take the entry out`,
      );
    }
  }
  for (const name of named) {
    if (data.languages[name] === undefined) {
      add(
        "rule",
        ["languages"],
        `SOURCES.md names the language "${name}", which has no entry here`,
      );
    }
  }

  // The libraries of the scans.
  const providers = new Set<string>(
    tables.whereToRead.flatMap((row) => row.scans.map((scan) => scan.provider)),
  );
  for (const provider of providers) {
    if (data.providers[provider] === undefined) {
      add("rule", ["providers"], `no name for "${provider}"`);
    }
  }

  // Every cell with words in it has its translation, and nothing else has.
  const cells = cellsToTranslate(tables, {
    pantheonNames: context.pantheons.flatMap(
      (pantheon) => pantheon.name[data.writtenIn] ?? [],
    ),
    providers: Object.values(data.providers),
  });
  for (const [cell, at] of cells) {
    if (others.length > 0 && data.cells[cell] === undefined) {
      add(
        "rule",
        ["cells"],
        `SOURCES.md, line ${at}: no translation of ${JSON.stringify(cell)}. The key is the cell as it stands there`,
      );
    }
  }
  for (const [cell, texts] of Object.entries(data.cells)) {
    if (!cells.has(cell)) {
      add(
        "rule",
        ["cells", cell],
        "no cell of SOURCES.md needs this translation: the cell has changed, or the entry is not needed",
      );
      continue;
    }
    inLanguages(["cells", cell], texts, others);
    for (const [code, text] of Object.entries(texts)) {
      marks(["cells", cell, code], text);
      if (numbersOf(text) !== numbersOf(cell)) {
        add(
          "rule",
          ["cells", cell, code],
          `its numbers are not those of the cell: ${numbersOf(cell) || "none"}`,
        );
      }
      for (const person of peopleOf(cell)) {
        if (!text.includes(`${person.name} (${person.died})`)) {
          add(
            "rule",
            ["cells", cell, code],
            `it does not name "${person.name} (${person.died})"`,
          );
        }
      }
    }
  }

  // An author and a title are named as the citations name them, and the
  // language of a translation is that of its row.
  for (const labels of context.sourceLabels) {
    const row = tables.sources.find((item) => item.id === labels.id);
    if (row === undefined) continue;
    const tags = partsOf(row.language).map(
      (name) => data.languages[name]?.tag ?? name,
    );
    if (labels.language !== undefined && !tags.includes(labels.language)) {
      add(
        "rule",
        ["languages"],
        `citations of "${row.id}" say that the translation is in "${labels.language}" (sources.yaml), and SOURCES.md, line ${row.line}, says ${row.language}`,
      );
    }
    for (const code of codes) {
      const own = code === data.writtenIn;
      const work = own
        ? plainText(row.workMarkdown)
        : inlineToPlain(data.cells[row.workMarkdown]?.[code] ?? "");
      if (work === "") continue;
      for (const words of [labels.author?.[code], labels.title?.[code]]) {
        if (words !== undefined && !work.includes(words)) {
          add(
            "rule",
            own ? [] : ["cells", row.workMarkdown, code],
            `citations of "${row.id}" say "${words}" (sources.yaml), and "${work}" does not`,
          );
        }
      }
    }
  }
  if (problems.length > before) return null;
  const texts: SourcesPageTexts = { ...data, tables };
  return {
    ...texts,
    fileType: "sources-page",
    id: SOURCES_PAGE_ID,
    key: SOURCES_PAGE_KEY,
    sourceFile: source.file,
    defaultLanguage,
    views: Object.fromEntries(
      codes.map((code) => [code, sourcesView(context, texts, code)]),
    ),
  };
}

/** A cell in a language: as it stands, or its translation where it needs one. */
export function cellIn(
  page: SourcesPageTexts,
  cell: string,
  lang: string,
): string {
  if (lang === page.writtenIn) return cell;
  return page.cells[cell]?.[lang] ?? cell;
}
