// The name map (sources/names/): checks and aids. The search itself is
// tools/sources/find.ts. The procedure is in sources/NAMES.md.
//
//   node tools/sources/names.ts verify [--filled]
//       The map is well formed; every recorded form occurs in the stored
//       text; absent gods are absent; known passages are found; every god ×
//       covering source is mapped, absent or waits for its volume.
//       A source with stored volumes and no map file is listed as "to do"
//       and fails the check, unless --filled is given.
//       verify, coverage and stats without a source read every map file, and
//       a faulty file of any source stops them. The commands that name a
//       source or a volume read only the map files they need.
//   node tools/sources/names.ts stats [<source>…] [--forms] [--json]
//       Hits per god per source (with --forms: per recorded form).
//   node tools/sources/names.ts coverage [--json]
//       The state of every god × covering source.
//   node tools/sources/names.ts candidates <source> [--min N] [--unmapped]
//                                          [--grep REGEX] [--limit N] [--lang TAG|all]
//       Capitalised words by frequency, grouped by stem: a way to spot names
//       the map does not list yet.
//       (--any-case: also words without a capital.)
//   node tools/sources/names.ts grep <source> <REGEX> [--ignore-case] [--joined]
//                                    [--context N] [--limit N] [--lang TAG|all]
//       The lines of a source that match a pattern, whatever the map says.
//       --ignore-case (-i): capitals and small letters are the same.
//       --joined: each page is searched as one line, so a word cut by a
//       line-end hyphen is whole ("Jo-" / "ve" is "Jove", "War-" / "god" is
//       "Wargod") and a phrase may run over a line break.
//   node tools/sources/names.ts near <source>
//       Words one letter away from a recorded form that the search misses.
//   node tools/sources/names.ts sample <god> <source> [--seed N] [--n N] [--doubtful]
//       A seeded random draw of hits with context, for reading.
//   node tools/sources/names.ts page <volume> <page> [--source ID] [--exact]
//       One scan page with every hit marked, for the recall probe.
//   node tools/sources/names.ts report <source>
//       The verification table of a source in Markdown, for sources/NAMES.md.
//   node tools/sources/names.ts init <source> [--lang TAG]
//       Writes the skeleton of a map file for a source whose volumes are in
//       the library: every covered god as {"todo": true}.
//
// Exit status: 0 fine, 1 a problem was found, 2 wrong usage.

import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { describeError } from "../lib/errors.ts";
import { LibraryError, listVolumes, stableJson } from "../lib/library.ts";
import {
  candidates,
  coverage,
  grepSource,
  markPage,
  nearMisses,
  sampleHits,
  stats,
  verifyNameMap,
} from "../lib/names-check.ts";
import type { CoverageStatus, GodStats } from "../lib/names-check.ts";
import {
  NAMES_FORMAT,
  NAMES_ROOT,
  NamesError,
  coveredGods,
  godsOnPage,
  loadNameMap,
} from "../lib/names.ts";
import type { GodEntry, NameHit, SourceMap } from "../lib/names.ts";
import { PlanError } from "../lib/plan.ts";
import { SourcesError } from "../lib/sources.ts";

const USAGE =
  "usage: node tools/sources/names.ts verify [--filled] | stats [<source>…] | coverage | candidates <source> | grep <source> <REGEX> [--ignore-case] [--joined] | near <source> | sample <god> <source> | page <volume> <page> | report <source> | init <source>";

class UsageError extends Error {}

function wholeNumber(
  text: string | undefined,
  name: string,
  fallback: number,
): number {
  if (text === undefined) return fallback;
  if (!/^[0-9]+$/.test(text))
    throw new UsageError(`${name} needs a whole number`);
  return Number(text);
}

function place(hit: NameHit): string {
  const printed = hit.printed === null ? "" : ` (printed ${hit.printed})`;
  return `${hit.volume} p. ${hit.page}${printed} l. ${hit.line}`;
}

function indent(text: string): string {
  return text
    .split("\n")
    .map((l) => `    ${l}`)
    .join("\n");
}

function runVerify(filledOnly: boolean): number {
  const result = verifyNameMap();
  const byStatus = new Map<string, Map<CoverageStatus, number>>();
  for (const row of result.coverage) {
    const counts =
      byStatus.get(row.source) ?? new Map<CoverageStatus, number>();
    counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
    byStatus.set(row.source, counts);
  }
  for (const [source, counts] of byStatus) {
    const parts = [...counts.entries()].map(([status, n]) => `${n} ${status}`);
    console.log(`${source}: ${parts.join(", ")}`);
  }
  const pending = new Set(result.pending);
  const faults = result.errors.filter((e) => !pending.has(e));
  for (const warning of result.warnings) console.log(`warning: ${warning}`);
  for (const todo of result.pending) console.error(`to do: ${todo}`);
  for (const error of faults) console.error(`error: ${error}`);
  if (result.errors.length === 0) {
    console.log(
      `The name map verifies (${result.warnings.length} warning(s)).`,
    );
    return 0;
  }
  console.log(
    faults.length === 0
      ? `The filled sources verify (${result.warnings.length} warning(s)); ${pending.size} source(s) with stored volumes have no map yet.`
      : `${faults.length} error(s), ${result.warnings.length} warning(s), ${pending.size} source(s) to do.`,
  );
  // With --filled, sources that nobody has started do not fail the check.
  return faults.length === 0 && filledOnly ? 0 : 1;
}

/**
 * The sources asked for, or every source with a map. With sources named,
 * only their map files are read and checked.
 */
function sourcesOrAll(ids: string[]): string[] {
  const map = loadNameMap(ids.length > 0 ? { mapSources: ids } : undefined);
  for (const id of ids) {
    if (!map.ranked.some((s) => s.id === id)) {
      throw new NamesError([`unknown source ID "${id}"`]);
    }
    if (!map.sources.has(id)) {
      throw new NamesError([
        `source "${id}" has no map file in sources/names/`,
      ]);
    }
  }
  return ids.length > 0 ? ids : [...map.sources.keys()];
}

function statsLine(row: GodStats): string {
  if (row.status === "absent") return `${row.god}: absent`;
  if (row.status === "todo") return `${row.god}: to do`;
  const content = Object.entries(row.byContent)
    .map(([c, n]) => `${n} in ${c}`)
    .join(", ");
  const see = row.see === null ? "" : ` (forms listed under ${row.see})`;
  return `${row.god}: ${row.sure} sure, ${row.doubtful} to read${content === "" ? "" : `; ${content}`}${see}`;
}

function runStats(ids: string[], forms: boolean, json: boolean): number {
  const all = sourcesOrAll(ids).map((id) => ({ source: id, gods: stats(id) }));
  if (json) {
    console.log(JSON.stringify(all, null, 2));
    return 0;
  }
  for (const { source, gods } of all) {
    console.log(`## ${source}`);
    for (const row of gods) {
      console.log(statsLine(row));
      if (!forms) continue;
      for (const form of row.forms) {
        const tags = [
          form.kind === "epithet" ? "epithet" : "",
          ...form.flags,
          form.tolerant ? "" : "as written only",
        ].filter((t) => t !== "");
        console.log(
          `    ${form.word}: ${form.exact}${form.fuzzy > 0 ? ` (+${form.fuzzy} tolerant)` : ""}${tags.length > 0 ? ` [${tags.join(", ")}]` : ""}`,
        );
      }
    }
  }
  return 0;
}

function runCoverage(json: boolean): number {
  const rows = coverage();
  if (json) {
    console.log(JSON.stringify(rows, null, 2));
    return 0;
  }
  const bySource = new Map<string, Map<CoverageStatus, string[]>>();
  for (const row of rows) {
    const statuses =
      bySource.get(row.source) ?? new Map<CoverageStatus, string[]>();
    statuses.set(row.status, [...(statuses.get(row.status) ?? []), row.god]);
    bySource.set(row.source, statuses);
  }
  for (const [source, statuses] of bySource) {
    console.log(`## ${source}`);
    for (const [status, gods] of statuses) {
      console.log(`${status} (${gods.length}): ${gods.join(", ")}`);
    }
  }
  return 0;
}

function langsOption(value: string | undefined): { langs?: string[] | "all" } {
  if (value === undefined) return {};
  return { langs: value === "all" ? "all" : value.split(",") };
}

function runCandidates(
  source: string,
  options: {
    min?: string;
    unmapped?: boolean;
    grep?: string;
    limit?: string;
    lang?: string;
    "any-case"?: boolean;
  },
): number {
  sourcesOrAll([source]);
  const groups = candidates(source, {
    min: wholeNumber(options.min, "--min", 2),
    unmappedOnly: options.unmapped === true,
    anyCase: options["any-case"] === true,
    ...(options.grep === undefined
      ? {}
      : { pattern: new RegExp(options.grep, "u") }),
    ...langsOption(options.lang),
  });
  const limit = wholeNumber(options.limit, "--limit", groups.length);
  console.log(
    "# stem: occurrences (not at the start of a line) — forms, the mapped ones with their god",
  );
  for (const group of groups.slice(0, limit)) {
    const words = group.words
      .map(
        (w) =>
          `${w.word} ${w.total}/${w.midLine}${w.gods.length > 0 ? ` →${w.gods.join(",")}` : ""}`,
      )
      .join("; ");
    console.log(
      `${group.stem}*: ${group.total} (${group.midLine}) — ${words} [${group.words[0]?.first ?? ""}]`,
    );
  }
  return 0;
}

function runGrep(
  source: string,
  pattern: string,
  options: {
    context?: string;
    limit?: string;
    lang?: string;
    "ignore-case"?: boolean;
    joined?: boolean;
  },
): number {
  sourcesOrAll([source]);
  let regexp: RegExp;
  try {
    regexp = new RegExp(pattern, options["ignore-case"] === true ? "ui" : "u");
  } catch (error) {
    throw new UsageError(
      `the pattern is not a regular expression: ${String(error)}`,
    );
  }
  const joined = options.joined === true;
  const matches = grepSource(source, regexp, {
    contextLines: wholeNumber(options.context, "--context", 0),
    joined,
    ...langsOption(options.lang),
  });
  const limit = wholeNumber(options.limit, "--limit", matches.length);
  console.log(`${matches.length} ${joined ? "place(s)" : "line(s)"}`);
  for (const match of matches.slice(0, limit)) {
    const where = `${match.volume} p. ${match.page} l. ${match.line}`;
    if (match.text.includes("\n"))
      console.log(`${where}\n${indent(match.text)}`);
    else console.log(`${where}: ${match.text}`);
  }
  return matches.length > 0 ? 0 : 1;
}

function runNear(source: string, lang: string | undefined): number {
  sourcesOrAll([source]);
  for (const miss of nearMisses(source, langsOption(lang))) {
    console.log(
      `${miss.god}  ${miss.form}  ~  ${miss.word} ×${miss.count}  [${miss.first}]`,
    );
  }
  return 0;
}

function runSample(
  god: string,
  source: string,
  options: { seed?: string; n?: string; doubtful?: boolean },
): number {
  const seed = wholeNumber(options.seed, "--seed", 1);
  const count = wholeNumber(options.n, "--n", 5);
  const { hits, of } = sampleHits(god, source, {
    seed,
    count,
    doubtful: options.doubtful === true,
  });
  console.log(
    `${god} in ${source}: ${hits.length} of ${of} ${options.doubtful === true ? "hits to read" : "sure hits"}, seed ${seed}`,
  );
  for (const hit of hits) {
    console.log(
      `\n${place(hit)}  ${hit.matched.replace(/\s+/g, " ")}  [${hit.form}${hit.flags.length > 0 ? `; ${hit.flags.join(", ")}` : ""}]`,
    );
    console.log(indent(hit.context));
  }
  return 0;
}

function runPage(
  volume: string,
  pageText: string | undefined,
  options: { source?: string; exact?: boolean; lang?: string },
): number {
  const page = wholeNumber(pageText, "page", -1);
  if (page < 0)
    throw new UsageError("page <volume> <page> needs a scan page index");
  const find = {
    ...(options.source === undefined ? {} : { sources: [options.source] }),
    ocr: options.exact !== true,
    ...langsOption(options.lang),
  };
  console.log(markPage(volume, page, find));
  console.log("");
  for (const found of godsOnPage(volume, page, find)) {
    console.log(
      `# ${found.source} ${found.god}: ${found.hits.map((h) => h.matched.replace(/\s+/g, " ")).join(", ")}`,
    );
  }
  return 0;
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function runReport(source: string): number {
  sourcesOrAll([source]);
  const sourceMap = loadNameMap({ mapSources: [source] }).sources.get(
    source,
  ) as SourceMap;
  const rows = stats(source);
  console.log(
    "| God | Forms (hits) | Hits: sure / to read | Verification | Notes |",
  );
  console.log("|---|---|---|---|---|");
  for (const row of rows) {
    const entry: GodEntry = sourceMap.gods[row.god] ?? {};
    let forms: string;
    if (row.status === "absent") {
      forms = `absent; searched: ${(entry.searched ?? []).map((s) => `${s}…`).join(", ")}`;
    } else if (row.status === "todo") {
      forms = "to do";
    } else if (row.see !== null) {
      forms = `see ${row.see}`;
    } else {
      forms = row.forms
        .map((f) => {
          const tags = [
            f.kind === "epithet" ? "epithet" : "",
            ...f.flags,
            f.tolerant ? "" : "as written only",
          ].filter((t) => t !== "");
          return `${f.word} (${f.exact})${tags.length > 0 ? ` *${tags.join(", ")}*` : ""}`;
        })
        .join(", ");
    }
    const checks: string[] = [];
    for (const known of entry.known ?? []) {
      checks.push(`known: ${known.volume} p. ${known.page} — ${known.how}`);
    }
    if (entry.sample !== undefined) {
      checks.push(
        `sample (seed ${entry.sample.seed}): ${entry.sample.confirmed} of ${entry.sample.drawn} confirmed${entry.sample.note === undefined ? "" : ` — ${entry.sample.note}`}`,
      );
    }
    const hits =
      row.status === "absent" || row.status === "todo"
        ? "–"
        : `${row.sure} / ${row.doubtful}`;
    console.log(
      `| ${row.god} | ${cell(forms)} | ${hits} | ${cell(checks.join("; ") || "–")} | ${cell(entry.note ?? "")} |`,
    );
  }
  return 0;
}

function runInit(source: string, lang: string | undefined): number {
  const path = join(NAMES_ROOT, `${source}.json`);
  if (existsSync(path)) {
    console.error(`sources/names/${source}.json exists already`);
    return 1;
  }
  // Only gods.json and the ranked list are needed: no map file is read.
  const map = loadNameMap({ mapSources: [] });
  const ranked = map.ranked.find((s) => s.id === source);
  if (ranked === undefined) {
    throw new NamesError([`unknown source ID "${source}"`]);
  }
  const volumes = listVolumes().filter((v) => v.sources.includes(source));
  if (volumes.length === 0) {
    console.error(
      `no volume of "${source}" is in the library yet: a map is filled from the stored text`,
    );
    return 1;
  }
  const languages = [...new Set(volumes.flatMap((v) => v.languages))];
  if (lang === undefined && languages.length > 1) {
    throw new UsageError(
      `the volumes of "${source}" hold ${languages.join(", ")}: say which pages to search with --lang`,
    );
  }
  const gods: Record<string, GodEntry> = {};
  for (const god of coveredGods(ranked, map)) gods[god.key] = { todo: true };
  const file = {
    format: NAMES_FORMAT,
    source,
    languages: lang === undefined ? languages : lang.split(","),
    volumes: volumes.map((v) => ({ id: v.id, content: "text" })),
    gods,
  };
  writeFileSync(path, stableJson(file));
  console.log(
    `wrote sources/names/${source}.json: ${Object.keys(gods).length} gods to do`,
  );
  return 0;
}

function main(argv: string[]): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      json: { type: "boolean" },
      filled: { type: "boolean" },
      forms: { type: "boolean" },
      unmapped: { type: "boolean" },
      "any-case": { type: "boolean" },
      "ignore-case": { type: "boolean", short: "i" },
      joined: { type: "boolean" },
      context: { type: "string" },
      doubtful: { type: "boolean" },
      exact: { type: "boolean" },
      min: { type: "string" },
      limit: { type: "string" },
      grep: { type: "string" },
      lang: { type: "string" },
      seed: { type: "string" },
      n: { type: "string" },
      source: { type: "string" },
    },
  });
  const [command, first, second] = positionals;
  const need = (value: string | undefined, what: string): string => {
    if (value === undefined)
      throw new UsageError(`${command ?? ""} needs ${what}`);
    return value;
  };
  switch (command) {
    case "verify":
      return runVerify(values.filled === true);
    case "stats":
      return runStats(
        positionals.slice(1),
        values.forms === true,
        values.json === true,
      );
    case "coverage":
      return runCoverage(values.json === true);
    case "candidates":
      return runCandidates(need(first, "a source ID"), values);
    case "grep":
      return runGrep(
        need(first, "a source ID"),
        need(second, "a pattern"),
        values,
      );
    case "near":
      return runNear(need(first, "a source ID"), values.lang);
    case "sample":
      return runSample(
        need(first, "a god key"),
        need(second, "a source ID"),
        values,
      );
    case "page":
      return runPage(need(first, "a volume ID"), second, values);
    case "report":
      return runReport(need(first, "a source ID"));
    case "init":
      return runInit(need(first, "a source ID"), values.lang);
    default:
      throw new UsageError(
        command === undefined
          ? "no command given"
          : `unknown command "${command}"`,
      );
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  if (
    error instanceof UsageError ||
    (error instanceof TypeError && "code" in error)
  ) {
    console.error(error.message);
    console.error(USAGE);
    process.exitCode = 2;
  } else if (
    error instanceof NamesError ||
    error instanceof LibraryError ||
    error instanceof PlanError ||
    error instanceof SourcesError
  ) {
    console.error(describeError(error));
    process.exitCode = 1;
  } else {
    throw error;
  }
}
