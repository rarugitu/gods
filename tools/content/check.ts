// The content checks: the format check, then every content rule of
// docs/PLAN.md, section 8.
//
//   node tools/content/check.ts
//       Draft mode. Checks every file under content/ and prints the findings
//       file by file. What is merely unfinished (a page not yet translated, a
//       part of the template not yet filled, a planned volume not yet
//       fetched) is a note.
//   node tools/content/check.ts --release
//       Release mode: nothing may be unfinished. Every file is written and
//       approved in every language, and every cited volume is in the library.
//       The audit before the release switch is turned on.
//   node tools/content/check.ts --after-release
//       For a site that is public while new pages are written (tools/check.ts
//       runs it once the switch is on): files that carry an approval are held
//       to the rules of the release, all others are drafts. What waits for a
//       text or an approval is a note, or a warning, and never an error.
//   node tools/content/check.ts --status
//       Also prints the table of files and languages with the state of each:
//       not-written, draft, pre-checked, approved, stale, unmet or ready.
//   node tools/content/check.ts --json
//       Prints one JSON document instead: mode, findings, counts and, with
//       --status, the state of every file.
//
// Where the line numbers of a whole volume are an estimate, the notes on its
// passages are printed as one line per file and volume. The counts and --json
// hold every one of them.
//
//   --root <dir>        the project root (the folder that holds content/,
//                       docs/SOURCES.md and sources/) instead of the working
//                       directory
//   --today YYYY-MM-DD  the date approvals are compared with, instead of the
//                       system clock
//
// Exit code: 1 when there is any error, 2 for a mistake in the arguments,
// 0 otherwise. Warnings and notes never fail the check. A root that has a
// passage index (sources/passages/) whose checker cannot be loaded fails
// too: the addresses of its citations were not checked.
//
// The codes of the findings and what they mean: `RULES` in
// tools/lib/content-rules-core.ts.

import { existsSync } from "node:fs";
import { join } from "node:path";

import { allFiles, loadContent } from "../lib/content.ts";
import type { ContentModel } from "../lib/content.ts";
import {
  countFindings,
  libraryFromRoot,
  readinessOfAll,
  runContentRules,
  statusTable,
} from "../lib/content-rules.ts";
import type {
  Finding,
  LibraryAccess,
  Mode,
  PassageChecker,
  RuleOptions,
  Severity,
} from "../lib/content-rules.ts";
import { groupWholeVolumes } from "../lib/finding-groups.ts";

interface Arguments {
  root: string;
  mode: Mode;
  status: boolean;
  json: boolean;
  today: string | null;
}

class UsageError extends Error {
  override name = "UsageError";
}

const USAGE = `Usage:
  node tools/content/check.ts [--root <dir>] [--release | --after-release] [--status] [--json] [--today YYYY-MM-DD]`;

export function parseArguments(argv: readonly string[]): Arguments {
  const parsed: Arguments = {
    root: process.cwd(),
    mode: "draft",
    status: false,
    json: false,
    today: null,
  };
  const take = (index: number, option: string): string => {
    const value = argv[index];
    if (value === undefined || value.startsWith("--")) {
      throw new UsageError(`${option} needs a value`);
    }
    return value;
  };
  for (let i = 0; i < argv.length; i++) {
    const argument = argv[i];
    switch (argument) {
      case "--root":
        parsed.root = take(i + 1, "--root");
        i += 1;
        break;
      case "--release":
      case "--after-release": {
        const mode = argument === "--release" ? "release" : "after-release";
        if (parsed.mode !== "draft" && parsed.mode !== mode) {
          throw new UsageError("give --release or --after-release, not both");
        }
        parsed.mode = mode;
        break;
      }
      case "--status":
        parsed.status = true;
        break;
      case "--json":
        parsed.json = true;
        break;
      case "--today": {
        const value = take(i + 1, "--today");
        if (
          !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) ||
          Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())
        ) {
          throw new UsageError(`--today needs a date as YYYY-MM-DD`);
        }
        parsed.today = value;
        i += 1;
        break;
      }
      default:
        throw new UsageError(`unknown argument "${argument ?? ""}"`);
    }
  }
  return parsed;
}

const SEVERITIES: readonly Severity[] = ["error", "warning", "note"];
const PLURAL: Record<Severity, string> = {
  error: "errors",
  warning: "warnings",
  note: "notes",
};

/** The findings file by file: a line for the file, then one line per finding. */
export function printFindings(
  findings: readonly Finding[],
  out: (line: string) => void,
): void {
  let file: string | null = null;
  for (const finding of groupWholeVolumes(findings)) {
    if (finding.file !== file) {
      file = finding.file;
      out(file);
    }
    const line = finding.line === undefined ? "" : `:${finding.line}`;
    const path = finding.path === "" ? "" : ` ${finding.path}`;
    const place = `${line}${path}`.trim();
    out(
      `  ${finding.severity}${place === "" ? "" : ` ${place}`}: ${finding.message} [${finding.code}]`,
    );
  }
}

/** Makes the checker of the passage index of a root. */
export type BridgeLoader = (
  root: string,
  library: LibraryAccess,
) => Promise<PassageChecker>;

const loadBridge: BridgeLoader = async (root, library) => {
  const bridge = await import("../lib/content-rules-passages.ts");
  return bridge.passageCheckerFromRoot(root, library);
};

/**
 * The passage index of a root, when it has one. The bridge is loaded only
 * then, so that a root without an index needs nothing of it. A root that
 * has an index whose checker cannot be made has a `failure`: the addresses
 * were not checked, and that is not a pass.
 */
async function passagesOf(
  root: string,
  library: LibraryAccess,
  load: BridgeLoader,
): Promise<{ checker?: PassageChecker; failure?: string }> {
  if (!existsSync(join(root, "sources", "passages", "schemes.json"))) return {};
  try {
    return { checker: await load(root, library) };
  } catch (error) {
    return {
      failure: `the passage index could not be loaded, so the addresses of citations were not checked (${error instanceof Error ? error.message : String(error)})`,
    };
  }
}

/** The content of a root, and what the content rules are run with. */
export interface OpenContent {
  model: ContentModel;
  /** The options of `runContentRules`, but for the mode and the date. */
  options: Omit<RuleOptions, "mode">;
  /** How many volumes the source library has. */
  volumes: number;
  /** Why the addresses of citations cannot be checked, when they cannot. */
  failure?: string;
}

/**
 * Reads the content of a root with its source library and its passage index,
 * as this check does. Throws a `PlanError` or a `LibraryError` when the
 * library cannot be read.
 */
export async function openContent(
  root: string,
  bridge: BridgeLoader = loadBridge,
): Promise<OpenContent> {
  const library = libraryFromRoot(root);
  const volumes = library.list().map((volume) => volume.id);
  const model = loadContent(
    volumes.length === 0 ? { root } : { root, volumes },
  );
  const passages = await passagesOf(root, library, bridge);
  const options: OpenContent["options"] = { library, root };
  if (passages.checker !== undefined) options.passages = passages.checker;
  return {
    model,
    options,
    volumes: volumes.length,
    ...(passages.failure === undefined ? {} : { failure: passages.failure }),
  };
}

/** True for the errors that say that the source library cannot be read. */
export function isLibraryFault(error: unknown): error is Error {
  return (
    error instanceof Error &&
    (error.name === "PlanError" || error.name === "LibraryError")
  );
}

/** Runs the tool; returns the exit code. */
export async function main(
  argv: readonly string[],
  out: (line: string) => void = console.log,
  err: (line: string) => void = console.error,
  bridge: BridgeLoader = loadBridge,
): Promise<number> {
  let args: Arguments;
  try {
    args = parseArguments(argv);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    err(`${error.message}\n${USAGE}`);
    return 2;
  }
  if (!existsSync(join(args.root, "content"))) {
    err(`${args.root} has no content/ folder\n${USAGE}`);
    return 2;
  }

  let content: OpenContent;
  try {
    content = await openContent(args.root, bridge);
  } catch (error) {
    if (!isLibraryFault(error)) throw error;
    err(`the source library cannot be read: ${error.message}`);
    return 1;
  }
  const { model, volumes, failure } = content;
  const options: RuleOptions = { ...content.options, mode: args.mode };
  if (args.today !== null) options.today = args.today;
  const findings = runContentRules(model, options);
  const count = countFindings(findings);
  const files = allFiles(model).length;
  const rows = args.status ? readinessOfAll(model, findings) : null;

  if (args.json) {
    out(
      JSON.stringify(
        {
          mode: args.mode,
          files,
          count,
          findings,
          ...(rows === null ? {} : { status: rows }),
          ...(failure === undefined ? {} : { failures: [failure] }),
        },
        null,
        2,
      ),
    );
    return count.error > 0 || failure !== undefined ? 1 : 0;
  }

  printFindings(findings, out);
  if (volumes === 0 && files > 0) {
    out(
      "note: no source library found under this root: every cited volume is unknown",
    );
  }
  if (rows !== null) {
    if (findings.length > 0) out("");
    for (const line of statusTable(model, rows)) out(line);
    out("");
  }
  for (const severity of SEVERITIES) {
    if (count[severity] > 0) out(`${PLURAL[severity]}: ${count[severity]}`);
  }
  const summary = `content check (${args.mode} mode): ${files} file${files === 1 ? "" : "s"}, ${SEVERITIES.map((severity) => `${count[severity]} ${count[severity] === 1 ? severity : PLURAL[severity]}`).join(", ")}`;
  if (failure !== undefined) err(`error: ${failure}`);
  if (count.error > 0 || failure !== undefined) {
    err(`${summary}: FAILED`);
    return 1;
  }
  out(`${summary}: passed`);
  return 0;
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
