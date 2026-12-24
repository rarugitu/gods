// The check of the evidence files (evidence/README.md): step 1 of the
// content chain, "every passage is found in the library".
//
//   node tools/evidence/check.ts
//       Checks every file under evidence/: its format, that every quote
//       stands word for word on its scan page, and that every passage
//       address resolves to the scan pages given. Where a god has an
//       overview (index.md), it must be what the files give now.
//   node tools/evidence/check.ts greek/zeus
//   node tools/evidence/check.ts evidence/greek/zeus/hesiod.yaml
//       Checks the files of one god (by key, or by the path of its folder)
//       or one file. Several may be named.
//   node tools/evidence/check.ts --index greek/zeus
//       Checks the files of the god and, when none has an error, writes the
//       overview evidence/greek/zeus/index.md. May be given more than once.
//   node tools/evidence/check.ts --index greek/zeus --check
//       Writes nothing; exits with 1 when the overview on disk is missing
//       or is not what the files give now.
//   node tools/evidence/check.ts --json
//       Prints one JSON document instead: files, counts and findings.
//
//   --root <dir>   the project root (the folder that holds evidence/,
//                  content/data/, docs/SOURCES.md and sources/) instead of
//                  the working directory
//
// A finding is printed as `file:line severity code: where: message`. Where
// the line numbers of a whole volume are an estimate, the notes on its
// passages are printed as one line per file and volume; the counts and --json
// hold every one of them.
//
// Exit code: 1 when there is any error or an overview is not up to date,
// 2 for a mistake in the arguments, 0 otherwise. Warnings and notes never
// fail the check. An address that cannot be checked is an error: "passed"
// means that every address was found on its pages. The one exception is a
// root without any passage index (no sources/passages/schemes.json), as the
// fixtures of the tests are: there no address is checked, and the tool says
// so.
//
// The codes of the findings and what they mean: `EVIDENCE_RULES` in
// tools/lib/evidence.ts.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import { PAGE_KEY_PATTERN } from "../lib/content-schema.ts";
import {
  EVIDENCE_DIR,
  EVIDENCE_EXTENSION,
  countEvidenceFindings,
  evidenceFolder,
  formatEvidenceFinding,
  sortEvidenceFindings,
} from "../lib/evidence.ts";
import type { EvidenceFinding, Severity } from "../lib/evidence.ts";
import {
  EvidenceSetupError,
  checkEvidence,
  evidenceContextFromRoot,
} from "../lib/evidence-library.ts";
import type {
  EvidenceCheck,
  EvidenceContext,
} from "../lib/evidence-library.ts";
import { groupWholeVolumes } from "../lib/finding-groups.ts";

interface Arguments {
  root: string;
  json: boolean;
  /** The gods whose overview is written or checked. */
  index: string[];
  check: boolean;
  /** Keys of gods and paths, as given. */
  limits: string[];
}

class UsageError extends Error {
  override name = "UsageError";
}

const USAGE = `Usage:
  node tools/evidence/check.ts [--root <dir>] [--json] [<pantheon>/<god> | <path>]…
  node tools/evidence/check.ts [--root <dir>] --index <pantheon>/<god> [--check]`;

export function parseArguments(argv: readonly string[]): Arguments {
  const parsed: Arguments = {
    root: process.cwd(),
    json: false,
    index: [],
    check: false,
    limits: [],
  };
  const take = (index: number, option: string): string => {
    const value = argv[index];
    if (value === undefined || value.startsWith("--")) {
      throw new UsageError(`${option} needs a value`);
    }
    return value;
  };
  for (let i = 0; i < argv.length; i++) {
    const argument = argv[i] ?? "";
    switch (argument) {
      case "--root":
        parsed.root = take(i + 1, "--root");
        i += 1;
        break;
      case "--json":
        parsed.json = true;
        break;
      case "--index": {
        const key = take(i + 1, "--index");
        if (!PAGE_KEY_PATTERN.test(key)) {
          throw new UsageError(
            `--index needs the key of a god, <pantheon>/<god>; found "${key}"`,
          );
        }
        if (!parsed.index.includes(key)) parsed.index.push(key);
        i += 1;
        break;
      }
      case "--check":
        parsed.check = true;
        break;
      default:
        if (argument.startsWith("-")) {
          throw new UsageError(`unknown option "${argument}"`);
        }
        parsed.limits.push(argument);
    }
  }
  if (parsed.check && parsed.index.length === 0) {
    throw new UsageError("--check goes with --index <pantheon>/<god>");
  }
  if (parsed.index.length > 0 && parsed.limits.length > 0) {
    throw new UsageError(
      `--index names the god itself: "${parsed.limits[0] ?? ""}" is one argument too many`,
    );
  }
  if (parsed.index.length > 0 && parsed.json) {
    throw new UsageError("--json does not go with --index");
  }
  return parsed;
}

/**
 * What a limit of the command line names, as a path relative to the root:
 * the folder of a god, given by its key or by its path, or one evidence
 * file. Throws a `UsageError` for anything else.
 */
function limitOf(root: string, given: string): string {
  const isFolder = (path: string): boolean =>
    existsSync(path) && statSync(path).isDirectory();
  const keyed = PAGE_KEY_PATTERN.test(given) ? evidenceFolder(given) : null;
  if (keyed !== null && isFolder(join(root, keyed))) return keyed;
  // A path is read from the working directory, as a shell completes it, or
  // from the root: the first of the two that is there and under the
  // evidence of the root. (With --root, the same relative path may exist
  // under the working directory too, and that one is not meant.)
  const candidates = (
    isAbsolute(given) ? [given] : [resolve(given), resolve(root, given)]
  ).filter((candidate) => existsSync(candidate));
  if (candidates.length === 0) {
    throw new UsageError(
      keyed !== null
        ? `"${given}" has no evidence: there is no ${keyed}/`
        : `"${given}" is neither the key of a god (<pantheon>/<god>) nor a path that exists`,
    );
  }
  for (const path of candidates) {
    const inside = relative(resolve(root), path).split(sep).join("/");
    const parts = inside.split("/");
    const directory = statSync(path).isDirectory();
    const fits =
      parts[0] === EVIDENCE_DIR &&
      !parts.includes("..") &&
      (directory
        ? parts.length <= 3
        : parts.length === 4 && inside.endsWith(EVIDENCE_EXTENSION));
    if (fits) return inside;
  }
  throw new UsageError(
    `"${given}" is not a folder of ${EVIDENCE_DIR}/ or an evidence file (${EVIDENCE_DIR}/<pantheon>/<god>/<source>${EVIDENCE_EXTENSION})`,
  );
}

const SEVERITIES: readonly Severity[] = ["error", "warning", "note"];
const PLURAL: Record<Severity, string> = {
  error: "errors",
  warning: "warnings",
  note: "notes",
};

function summaryOf(check: EvidenceCheck): string {
  const count = countEvidenceFindings(check.findings);
  return `evidence check: ${check.files} file${check.files === 1 ? "" : "s"}, ${SEVERITIES.map((severity) => `${count[severity]} ${count[severity] === 1 ? severity : PLURAL[severity]}`).join(", ")}`;
}

function hasErrors(findings: readonly EvidenceFinding[]): boolean {
  return findings.some((finding) => finding.severity === "error");
}

/** Writes or checks the overview of each god; returns the exit code. */
async function runIndex(
  args: Arguments,
  context: () => EvidenceContext,
  out: (line: string) => void,
  err: (line: string) => void,
): Promise<number> {
  const { indexPath, renderIndex } = await import("../lib/evidence-index.ts");
  let failed = false;
  for (const god of args.index) {
    const folder = evidenceFolder(god);
    if (!existsSync(join(args.root, folder))) {
      err(`"${god}" has no evidence: there is no ${folder}/`);
      failed = true;
      continue;
    }
    const check = checkEvidence(args.root, context, [folder]);
    for (const finding of groupWholeVolumes(check.findings))
      out(formatEvidenceFinding(finding));
    const file = indexPath(god);
    if (hasErrors(check.findings)) {
      err(
        `${summaryOf(check)}: FAILED; ${file} is ${args.check ? "not checked" : "not written"}: an overview is made of files that pass`,
      );
      failed = true;
      continue;
    }
    if (check.files === 0) {
      err(`"${god}" has no evidence file: ${file} is not written`);
      failed = true;
      continue;
    }
    out(`${summaryOf(check)}: passed`);
    const text = renderIndex(context(), god, check.loaded);
    const path = join(args.root, file);
    const before = existsSync(path) ? readFileSync(path, "utf8") : null;
    if (before === text) {
      out(`unchanged    ${file}`);
    } else if (args.check) {
      failed = true;
      err(
        `${before === null ? "missing    " : "out of date"}  ${file}: run the tool without --check`,
      );
    } else {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
      out(`written      ${file}`);
    }
  }
  return failed ? 1 : 0;
}

/** Runs the tool; returns the exit code. */
export async function main(
  argv: readonly string[],
  out: (line: string) => void = console.log,
  err: (line: string) => void = console.error,
): Promise<number> {
  let args: Arguments;
  let only: string[];
  try {
    args = parseArguments(argv);
    if (!existsSync(join(args.root, EVIDENCE_DIR))) {
      throw new UsageError(`${args.root} has no ${EVIDENCE_DIR}/ folder`);
    }
    only = args.limits.map((limit) => limitOf(args.root, limit));
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    err(`${error.message}\n${USAGE}`);
    return 2;
  }

  // Made once, and only when there is a file to check.
  let made: EvidenceContext | undefined;
  const context = (): EvidenceContext =>
    (made ??= evidenceContextFromRoot(args.root));
  try {
    if (args.index.length > 0) return await runIndex(args, context, out, err);

    const check = checkEvidence(args.root, context, only);
    // An overview on disk is part of the evidence the Drafter reads: a
    // stale one is an error of the check, not only of --index --check.
    if (check.loaded.length > 0) {
      const { staleIndexFindings } = await import("../lib/evidence-index.ts");
      const stale = staleIndexFindings(args.root, context, check, only);
      if (stale.length > 0) {
        check.findings = sortEvidenceFindings([...check.findings, ...stale]);
      }
    }
    const count = countEvidenceFindings(check.findings);
    const unaddressed = made !== undefined && made.passages === null;
    if (args.json) {
      out(
        JSON.stringify(
          {
            files: check.files,
            count,
            findings: check.findings,
            addressesChecked: !unaddressed,
          },
          null,
          2,
        ),
      );
      return count.error > 0 ? 1 : 0;
    }
    for (const finding of groupWholeVolumes(check.findings))
      out(formatEvidenceFinding(finding));
    if (unaddressed) {
      out(
        "note: no passage index found under this root: the addresses of the passages were not checked",
      );
    }
    const summary = summaryOf(check);
    if (count.error > 0) {
      err(`${summary}: FAILED`);
      return 1;
    }
    out(`${summary}: passed`);
    return 0;
  } catch (error) {
    if (!(error instanceof EvidenceSetupError)) throw error;
    err(`evidence check: cannot run: ${error.message}`);
    return 1;
  }
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
