// Lists the sources of docs/SOURCES.md with their ranks, or checks source IDs.
//
//   node tools/sources/list.ts                  every source with its rank
//   node tools/sources/list.ts --scans          the same, plus the scans of each
//   node tools/sources/list.ts --json           the same data as JSON
//   node tools/sources/list.ts --check a b …    exit 1 if any ID is unknown
//
// Exit status: 0 fine, 1 unknown ID or a broken SOURCES.md, 2 wrong usage.

import {
  SourcesError,
  loadSourcesFile,
  unknownSourceIds,
} from "../lib/sources.ts";
import type { SourcesFile } from "../lib/sources.ts";

function printList(file: SourcesFile, withScans: boolean): void {
  const idWidth = Math.max(...file.sources.map((s) => s.id.length));
  for (const s of file.sources) {
    const rank = String(s.rank).padStart(2, " ");
    console.log(
      `${rank}  ${s.id.padEnd(idWidth, " ")}  ${s.group}  ${s.work} (${s.language}; ${s.translator}; ${s.published})`,
    );
    if (withScans) {
      const rows = file.whereToRead.filter((r) => r.sourceIds.includes(s.id));
      if (rows.length === 0) {
        console.log("      no scan listed");
      }
      for (const row of rows) {
        for (const scan of row.scans) {
          console.log(`      ${scan.label}: ${scan.url}`);
        }
        console.log(`      printing: ${row.printing}`);
      }
    }
  }
}

function main(argv: string[]): number {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const known = new Set(["--check", "--scans", "--json"]);
  for (const flag of flags) {
    if (!known.has(flag)) {
      console.error(`unknown option ${flag}`);
      console.error(
        "usage: node tools/sources/list.ts [--scans | --json | --check <id>…]",
      );
      return 2;
    }
  }
  let file: SourcesFile;
  try {
    file = loadSourcesFile();
  } catch (error) {
    if (error instanceof SourcesError) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
  if (flags.has("--check")) {
    const ids = argv.filter((a) => !a.startsWith("--"));
    if (ids.length === 0) {
      console.error("--check needs at least one source ID");
      return 2;
    }
    const unknown = unknownSourceIds(ids, file.sources);
    for (const id of ids) {
      const source = file.sources.find((s) => s.id === id);
      if (source !== undefined) {
        console.log(`${id}: rank ${source.rank}`);
      }
    }
    if (unknown.length > 0) {
      for (const id of unknown) {
        console.error(
          `unknown source ID "${id}": it is not in the ranked list of docs/SOURCES.md`,
        );
      }
      return 1;
    }
    return 0;
  }
  if (flags.has("--json")) {
    console.log(JSON.stringify(file, null, 2));
    return 0;
  }
  printList(file, flags.has("--scans"));
  return 0;
}

process.exitCode = main(process.argv.slice(2));
