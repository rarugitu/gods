// The check of the Sources page: the built page and docs/SOURCES.md agree.
//
//   node tools/check/sources-page.ts [directory …]      (default: dist-draft)
//
// It reads the page of every language in each built site and compares it with
// the tables of SOURCES.md, row by row:
//
//   - every source is there once, in the order of the list, with its rank,
//     under the heading of its group and no other;
//   - its title, translators with their years of death, language, year and
//     pantheons are the cells of its row; in another language, the
//     translations that content/data/sources-page.yaml has under those cells;
//   - its basis is the one of that file, with the years of the row;
//   - its links are the scans of "Where to read", in order, and no others,
//     and the printing is the one the table names;
//   - it names no year that is not in its row or one of the two limits.
//
// What an entry must say is worked out here, from the tables, and not by the
// code that makes the page (tools/lib/sources-view.ts): a mistake there is then
// a disagreement here.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

import { formatProblem, inlineToPlain, loadContent } from "../lib/content.ts";
import type { ContentModel } from "../lib/content.ts";
import { basisYears } from "../lib/sources-page.ts";
import type { SourcesPage } from "../lib/sources-page.ts";
import { plainText } from "../lib/sources.ts";
import type { Source } from "../lib/sources.ts";
import { isPublic } from "./built-site.ts";
import { isDirectory } from "./files.ts";
import { decodeCharacterReferences } from "./html.ts";

export interface SourcesPageCheckOptions {
  readonly model: ContentModel;
  /** The word for "died" on the page of each language, with "{year}" in it. */
  readonly died: Readonly<Record<string, string>>;
}

/** One entry of the built page: what it says, by the name of the fact. */
interface Entry {
  readonly id: string;
  readonly rank: string;
  readonly facts: ReadonlyMap<string, string>;
  readonly links: readonly string[];
  readonly text: string;
}

/** One space for every space, line break and no-break space. */
const evenSpaces = (text: string): string => text.replace(/\s+/g, " ").trim();

const textOf = (html: string): string =>
  evenSpaces(decodeCharacterReferences(html.replace(/<[^>]*>/g, "")));

/** Reads the entries of a page; each ends where the next begins, the last with its list. */
export function readEntries(html: string): Entry[] {
  const starts = [...html.matchAll(/<li\b[^>]*\bdata-source="([^"]*)"[^>]*>/g)];
  return starts.map((start, i) => {
    const from = start.index + start[0].length;
    const next = starts[i + 1]?.index ?? html.length;
    const listEnd = html.indexOf("</ol>", from);
    const chunk = html.slice(
      from,
      listEnd >= 0 && listEnd < next ? listEnd : next,
    );
    const facts = new Map<string, string>();
    for (const fact of chunk.matchAll(
      /<(h3|dd)\b[^>]*\bdata-fact="([^"]*)"[^>]*>([\s\S]*?)<\/\1>/g,
    )) {
      const name = fact[2] ?? "";
      // Two of one name: neither is taken for the right one.
      const text = textOf((fact[3] ?? "").replace(/<\/a>/g, "</a> "));
      facts.set(
        name,
        facts.has(name) ? `${facts.get(name) ?? ""} | ${text}` : text,
      );
    }
    return {
      id: start[1] ?? "",
      rank: /\bvalue="([^"]*)"/.exec(start[0])?.[1] ?? "",
      facts,
      links: [...chunk.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map((link) =>
        decodeCharacterReferences(link[1] ?? ""),
      ),
      text: textOf(chunk.replace(/<a\b[^>]*>/g, " ").replace(/></g, "> <")),
    };
  });
}

/** The sources that stand under one heading. */
interface Group {
  readonly heading: string;
  readonly ids: readonly string[];
}

/** The headings of a page that have sources under them, each with its sources. */
export function readGroups(html: string): Group[] {
  const groups: { heading: string; ids: string[] }[] = [
    { heading: "", ids: [] },
  ];
  for (const found of html.matchAll(
    /<h2\b[^>]*>([\s\S]*?)<\/h2>|<li\b[^>]*\bdata-source="([^"]*)"/g,
  )) {
    if (found[2] === undefined) {
      groups.push({ heading: textOf(found[1] ?? ""), ids: [] });
    } else {
      groups.at(-1)?.ids.push(found[2]);
    }
  }
  return groups.filter((group) => group.ids.length > 0);
}

/** The groups as the list has them: sources of one group that follow each other. */
function expectedGroups(
  model: ContentModel,
  page: SourcesPage,
  lang: string,
): Group[] {
  const groups: { id: string; heading: string; ids: string[] }[] = [];
  for (const { id, group } of page.tables.sources) {
    let last = groups.at(-1);
    if (last?.id !== group) {
      const label = model.sourceGroups.find((item) => item.id === group);
      last = { id: group, heading: label?.label[lang] ?? "", ids: [] };
      groups.push(last);
    }
    last.ids.push(id);
  }
  return groups;
}

const groupsText = (groups: readonly Group[]): string =>
  groups
    .map(({ heading, ids }) => `${JSON.stringify(heading)}: ${ids.join(", ")}`)
    .join("; ") || "none";

/** What the entry of a source must say in a language, straight from the tables. */
function expectedFacts(
  model: ContentModel,
  page: SourcesPage,
  source: Source,
  lang: string,
  died: string,
): { facts: Map<string, string>; links: string[] } {
  const own = lang === page.writtenIn;
  const cell = (text: string): string =>
    own
      ? plainText(text)
      : inlineToPlain(page.cells[text]?.[lang] ?? plainText(text));
  const list = (text: string, name: (part: string) => string | undefined) => {
    const parts = text.split(", ").map(name);
    return parts.includes(undefined) ? cell(text) : parts.join(", ");
  };
  const facts = new Map<string, string>();
  facts.set("work", cell(source.workMarkdown));
  facts.set(
    "translator",
    cell(source.translator).replace(
      /\((\d{4})\)/g,
      (_, year: string) => `(${died.replace("{year}", year)})`,
    ),
  );
  facts.set(
    "language",
    list(source.language, (part) =>
      own ? part : page.languages[part]?.label[lang],
    ),
  );
  if (/\w/.test(source.published)) {
    facts.set("published", cell(source.published));
  }
  facts.set(
    "covers",
    list(
      source.covers,
      (part) =>
        model.pantheons.find(({ name }) => name[page.writtenIn] === part)?.name[
          lang
        ],
    ),
  );
  const years = basisYears(source);
  const values: Record<string, number | undefined> = {
    died: years?.died,
    published: years?.published,
    diedLimit: page.limits.died,
    publishedLimit: page.limits.published,
  };
  facts.set(
    "basis",
    inlineToPlain(
      ((page.basis.own[source.id] ?? page.basis.dates)[lang] ?? "").replace(
        /\{(\w+)\}/g,
        (whole, name: string) => String(values[name] ?? whole),
      ),
    ),
  );
  const rows = page.tables.whereToRead.filter((row) =>
    row.sourceIds.includes(source.id),
  );
  const scans = rows.flatMap((row) => row.scans);
  if (rows.length > 0) {
    facts.set(
      "read",
      scans
        .map((scan) => {
          const library = page.providers[scan.provider] ?? "";
          return scan.label === library
            ? library
            : `${library}, ${cell(scan.label)}`;
        })
        .join(" "),
    );
    facts.set("printing", rows.map((row) => cell(row.printing)).join("; "));
  }
  return {
    // As the texts of the page are read (`textOf`).
    facts: new Map([...facts].map(([name, text]) => [name, evenSpaces(text)])),
    links: scans.map((scan) => scan.url),
  };
}

/** Compares one page with SOURCES.md; returns what disagrees, in words. */
export function checkSourcesPageHtml(
  html: string,
  lang: string,
  options: SourcesPageCheckOptions,
): string[] {
  const { model } = options;
  const page = model.sourcesPage;
  if (page === null) return ["the content has no texts for a Sources page"];
  const problems: string[] = [];
  const entries = readEntries(html);
  const expected = page.tables.sources;

  const shown = entries.map((entry) => entry.id).join(", ");
  const wanted = expected.map((source) => source.id).join(", ");
  if (shown !== wanted) {
    problems.push(
      `the sources are not those of SOURCES.md in its order\n    page: ${shown || "none"}\n    list: ${wanted}`,
    );
  }
  const under = groupsText(readGroups(html));
  const groups = groupsText(expectedGroups(model, page, lang));
  if (under !== groups) {
    problems.push(
      `the sources do not stand under the headings of their groups\n    page: ${under}\n    list: ${groups}`,
    );
  }
  for (const source of expected) {
    const entry = entries.find((item) => item.id === source.id);
    if (entry === undefined) continue;
    const report = (message: string): void => {
      problems.push(
        `"${source.id}" (SOURCES.md, line ${source.line}): ${message}`,
      );
    };
    if (entry.rank !== String(source.rank)) {
      report(`has the rank "${entry.rank}", not ${source.rank}`);
    }
    const { facts, links } = expectedFacts(
      model,
      page,
      source,
      lang,
      options.died[lang] ?? "",
    );
    for (const name of new Set([...facts.keys(), ...entry.facts.keys()])) {
      const has = entry.facts.get(name);
      const should = facts.get(name);
      if (has !== should) {
        report(
          `its "${name}" disagrees\n    page: ${has ?? "nothing"}\n    list: ${should ?? "nothing"}`,
        );
      }
    }
    if (entry.links.join("\n") !== links.join("\n")) {
      report(
        `its links are not the scans of "Where to read"\n    page: ${entry.links.join(" ") || "none"}\n    list: ${links.join(" ") || "none"}`,
      );
    }
    // Whatever stands outside the facts: no year may come from nowhere.
    const known = new Set(
      [...facts.values()].flatMap((text) => text.match(/\d{4}/g) ?? []),
    );
    for (const year of new Set(entry.text.match(/\b\d{4}\b/g) ?? [])) {
      if (!known.has(year)) {
        report(`names the year ${year}, which is not in its row`);
      }
    }
  }
  return problems;
}

/** True when a built site must have the page: it is a preview, or the page is public. */
function hasSourcesPage(directory: string, model: ContentModel): boolean {
  return (
    isDirectory(join(directory, "preview")) ||
    model.sourcesPage === null ||
    isPublic(model, model.sourcesPage) ||
    model.languages.some(({ code }) =>
      existsSync(join(directory, code, "sources", "index.html")),
    )
  );
}

/**
 * Checks the Sources page of every language in a built site. A preview always
 * has it; the public site has it once its file is approved in every language,
 * and before that it is no fault that the page is not there. (That it must not
 * be there then is the business of tools/check/public-build.ts.)
 */
export function checkSourcesPage(
  directory: string,
  options: SourcesPageCheckOptions,
): string[] {
  const { model } = options;
  if (!hasSourcesPage(directory, model)) return [];
  return model.languages.flatMap(({ code }) => {
    const file = `${code}/sources/index.html`;
    const path = join(directory, file);
    if (!existsSync(path)) return [`${file}: the build has no such page`];
    return checkSourcesPageHtml(readFileSync(path, "utf8"), code, options).map(
      (problem) => `${file}: ${problem}`,
    );
  });
}

/** The word for "died" in every language, from the interface texts. */
export function diedWords(
  model: ContentModel,
  textsDirectory = "src/i18n",
): Record<string, string> {
  return Object.fromEntries(
    model.languages.map(({ code }) => {
      const texts = parse(
        readFileSync(join(textsDirectory, `${code}.yaml`), "utf8"),
      ) as { sources?: { died?: unknown } };
      const died = texts.sources?.died;
      if (typeof died !== "string") {
        throw new Error(`${textsDirectory}/${code}.yaml has no "sources.died"`);
      }
      return [code, died];
    }),
  );
}

function main(argv: readonly string[]): number {
  const directories = argv.length === 0 ? ["dist-draft"] : argv;
  const model = loadContent();
  if (model.problems.length > 0) {
    console.error(
      `Sources page check: the content has problems:\n${model.problems.map(formatProblem).join("\n")}`,
    );
    return 1;
  }
  const options = { model, died: diedWords(model) };
  let failed = false;
  for (const directory of directories) {
    const problems = checkSourcesPage(directory, options);
    if (problems.length > 0) {
      failed = true;
      console.error(
        `Sources page check: ${problems.length} disagreement(s) with docs/SOURCES.md in "${directory}":\n`,
      );
      for (const problem of problems) console.error(`${problem}\n`);
      continue;
    }
    if (!hasSourcesPage(directory, model)) {
      console.log(
        `Sources page check: "${directory}" has no Sources page, and needs none: its file is not approved in every language.`,
      );
      continue;
    }
    console.log(
      `Sources page check: ${model.sourcesPage?.tables.sources.length ?? 0} sources in ${model.languages.length} languages of "${directory}" agree with docs/SOURCES.md.`,
    );
  }
  return failed ? 1 : 0;
}

if (import.meta.main) {
  process.exitCode = main(process.argv.slice(2));
}
