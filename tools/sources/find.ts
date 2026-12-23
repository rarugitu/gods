// Finds every place where the sources name a god, with the name map
// (sources/names/). This is the Harvester's search; see sources/NAMES.md.
//
//   node tools/sources/find.ts <pantheon>/<id> [options]
//
//   --source ID     search this source only (may be repeated)
//   --volume ID     search this volume only (may be repeated)
//   --page N        search this scan page only (with one --volume)
//   --context N     lines of context around the line of a hit (default 1)
//   --content KIND  only hits on pages of this kind: text, notes
//   --only WHICH    "sure": hits without a doubt flag; "check": the others
//   --exact         no tolerant search for recognition errors
//   --lang TAGS     page language tags to search, e.g. "la", "en,und"; "all"
//   --count         print the numbers only
//   --json          print the hits as JSON
//
// Hits come in book order. Hits that have to be read before use (ambiguous
// or unsure forms, tolerant matches, pieces of words at a line break) are
// listed apart, under "To read".
//
// With --source only the map files of those sources are read, so a faulty
// map file of another source does not stop the search. Without it every map
// file is read.
//
// Exit status: 0 hits found, 1 no hit or a problem, 2 wrong usage.

import { parseArgs } from "node:util";

import { describeError } from "../lib/errors.ts";
import { LibraryError } from "../lib/library.ts";
import { NamesError, findGod, isDoubtful, loadNameMap } from "../lib/names.ts";
import type { FindOptions, NameHit } from "../lib/names.ts";
import { PlanError } from "../lib/plan.ts";
import { SourcesError } from "../lib/sources.ts";

const USAGE =
  "usage: node tools/sources/find.ts <pantheon>/<id> [--source ID]… [--volume ID]… [--page N] [--context N] [--content text|notes] [--only sure|check] [--exact] [--lang TAGS|all] [--count] [--json]";

class UsageError extends Error {}

function wholeNumber(text: string, name: string): number {
  if (!/^[0-9]+$/.test(text))
    throw new UsageError(`${name} needs a whole number`);
  return Number(text);
}

function printHit(hit: NameHit): void {
  const printed = hit.printed === null ? "" : ` (printed ${hit.printed})`;
  const tags = [
    hit.kind === "epithet" ? "epithet" : "",
    hit.content === "text" ? "" : hit.content,
    ...hit.flags,
    hit.lang,
  ].filter((t) => t !== "");
  const form = hit.matched.replace(/\s+/g, " ");
  const recorded = form === hit.form ? "" : ` = ${hit.form}`;
  console.log(
    `${hit.source} ${hit.volume} p. ${hit.page}${printed} l. ${hit.line}: ${form}${recorded} [${tags.join(", ")}]`,
  );
  if (
    hit.note !== null &&
    hit.flags.some((f) => f === "ambiguous" || f === "unsure")
  ) {
    console.log(`    note: ${hit.note}`);
  }
  for (const line of hit.context.split("\n")) console.log(`    ${line}`);
}

function main(argv: string[]): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      source: { type: "string", multiple: true },
      volume: { type: "string", multiple: true },
      page: { type: "string" },
      context: { type: "string" },
      content: { type: "string" },
      only: { type: "string" },
      lang: { type: "string" },
      exact: { type: "boolean" },
      count: { type: "boolean" },
      json: { type: "boolean" },
    },
  });
  const god = positionals[0];
  if (god === undefined || positionals.length !== 1) {
    throw new UsageError("give one god, e.g. greek/zeus");
  }
  if (
    values.only !== undefined &&
    values.only !== "sure" &&
    values.only !== "check"
  ) {
    throw new UsageError('--only takes "sure" or "check"');
  }
  if (values.page !== undefined && values.volume?.length !== 1) {
    throw new UsageError("--page needs one --volume");
  }
  const options: FindOptions = {
    ocr: values.exact !== true,
    contextLines:
      values.context === undefined
        ? 1
        : wholeNumber(values.context, "--context"),
  };
  if (values.source !== undefined) options.sources = values.source;
  if (values.volume !== undefined) options.volumes = values.volume;
  if (values.page !== undefined)
    options.page = wholeNumber(values.page, "--page");
  if (values.lang !== undefined) {
    options.langs = values.lang === "all" ? "all" : values.lang.split(",");
  }

  let hits = findGod(god, options);
  if (values.content !== undefined)
    hits = hits.filter((h) => h.content === values.content);
  if (values.only !== undefined) {
    hits = hits.filter((h) => isDoubtful(h) === (values.only === "check"));
  }
  if (values.json === true) {
    console.log(JSON.stringify(hits, null, 2));
    return hits.length > 0 ? 0 : 1;
  }

  const map = loadNameMap(
    options.sources === undefined ? undefined : { mapSources: options.sources },
  );
  const sure = hits.filter((h) => !isDoubtful(h));
  const check = hits.filter((h) => isDoubtful(h));
  console.log(
    `${god}: ${hits.length} hits (${sure.length} sure, ${check.length} to read)`,
  );
  for (const sourceMap of map.sources.values()) {
    if (
      options.sources !== undefined &&
      !options.sources.includes(sourceMap.source)
    )
      continue;
    const entry = sourceMap.gods[god];
    const own = hits.filter((h) => h.source === sourceMap.source);
    let state = `${own.length} hits`;
    if (entry === undefined) state = "does not cover this god";
    else if (entry.absent === true)
      state = "recorded as absent from this source";
    else if (entry.todo === true) state = "not searched yet (to do)";
    else if (entry.see !== undefined) {
      state += ` (forms shared with ${entry.see}: the same name serves both gods here)`;
    }
    console.log(`  ${sourceMap.source}: ${state}`);
  }
  if (values.count === true) return hits.length > 0 ? 0 : 1;
  if (sure.length > 0) console.log("\n# Hits\n");
  for (const hit of sure) printHit(hit);
  if (check.length > 0) {
    console.log("\n# To read (each has a flag that says why)\n");
  }
  for (const hit of check) printHit(hit);
  return hits.length > 0 ? 0 : 1;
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
