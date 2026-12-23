// The runner behind `npm run check`: it runs a list of named steps in order,
// goes on after a failure so that one run shows everything that is wrong, and
// ends with a summary and a failing exit code if any step did not pass.
//
// The list of steps is in tools/check.ts.

import { spawnSync } from "node:child_process";
import { delimiter, join } from "node:path";

export interface Step {
  /** Short name, used in the summary and with `--only`. */
  readonly name: string;
  /** Shell command, run from the repository root. Passes when it exits with 0. */
  readonly command: string;
  /**
   * Name of an earlier step whose result this step reads (the built site),
   * or the names of several. If one of them ran and did not pass, this step
   * is skipped and counts as not passed: it would judge stale files.
   */
  readonly needs?: string | readonly string[];
}

/** The names of the steps a step needs. */
export function needsOf(step: Step): readonly string[] {
  if (step.needs === undefined) return [];
  return typeof step.needs === "string" ? [step.needs] : step.needs;
}

export type StepStatus = "passed" | "failed" | "skipped";

export interface StepResult {
  readonly step: Step;
  readonly status: StepStatus;
  readonly seconds: number;
  /** Why a step was skipped. */
  readonly reason?: string;
}

export interface Arguments {
  readonly list: boolean;
  readonly help: boolean;
  /** Names given with `--only`; empty means every step. */
  readonly only: readonly string[];
}

export class UsageError extends Error {
  override name = "UsageError";
}

export const USAGE = `Usage: node tools/check.ts [--only <name>[,<name>…]]… [--list]

Runs every check of the repository in order and prints a summary.
  --only <name>   run only the named step; may be given more than once
  --list          print the steps and their commands, run nothing
  --help          print this text`;

/** Reads the command line (without `node` and the script name). */
export function parseArguments(argv: readonly string[]): Arguments {
  const only: string[] = [];
  let list = false;
  let help = false;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] ?? "";
    if (argument === "--list") list = true;
    else if (argument === "--help" || argument === "-h") help = true;
    else if (argument === "--only" || argument.startsWith("--only=")) {
      const value =
        argument === "--only"
          ? argv[(index += 1)]
          : argument.slice("--only=".length);
      if (value === undefined || value === "" || value.startsWith("--")) {
        throw new UsageError("--only needs the name of a step");
      }
      only.push(...value.split(",").filter((name) => name !== ""));
    } else {
      throw new UsageError(`Unknown argument: ${argument}`);
    }
  }
  return { list, help, only };
}

/** Fails early on a list that could not work: a repeated or unknown name. */
export function validateSteps(steps: readonly Step[]): void {
  const seen = new Set<string>();
  for (const step of steps) {
    if (seen.has(step.name))
      throw new Error(`Two steps are named "${step.name}"`);
    for (const needed of needsOf(step)) {
      if (!seen.has(needed)) {
        throw new Error(
          `Step "${step.name}" needs "${needed}", which is not an earlier step`,
        );
      }
    }
    seen.add(step.name);
  }
}

/** The steps to run, in the order of the list. */
export function selectSteps(
  steps: readonly Step[],
  only: readonly string[],
): Step[] {
  if (only.length === 0) return [...steps];
  const names = steps.map((step) => step.name);
  const unknown = only.filter((name) => !names.includes(name));
  if (unknown.length > 0) {
    throw new UsageError(
      `No step is named ${unknown.join(", ")}. Steps: ${names.join(", ")}`,
    );
  }
  return steps.filter((step) => only.includes(step.name));
}

/** Runs a command; true when it exits with 0. */
export type Execute = (command: string) => boolean;

/** Runs the steps in order. A failure does not stop the run. */
export function runSteps(
  steps: readonly Step[],
  execute: Execute,
  log: (line: string) => void = console.log,
  now: () => number = Date.now,
): StepResult[] {
  const results: StepResult[] = [];
  for (const step of steps) {
    const needed = results.find(
      (result) =>
        needsOf(step).includes(result.step.name) && result.status !== "passed",
    );
    if (needed !== undefined) {
      const reason = `"${needed.step.name}" did not pass`;
      log(`\n━━ ${step.name}: skipped, ${reason}`);
      results.push({ step, status: "skipped", seconds: 0, reason });
      continue;
    }
    log(`\n━━ ${step.name}: ${step.command}`);
    const started = now();
    const passed = execute(step.command);
    results.push({
      step,
      status: passed ? "passed" : "failed",
      seconds: (now() - started) / 1000,
    });
  }
  return results;
}

/** True when every step passed. A skipped step is not a pass. */
export function allPassed(results: readonly StepResult[]): boolean {
  return (
    results.length > 0 && results.every((result) => result.status === "passed")
  );
}

const LABELS: Readonly<Record<StepStatus, string>> = {
  passed: "PASS",
  failed: "FAIL",
  skipped: "SKIP",
};

/** The summary printed at the end: one line per step, then the verdict. */
export function formatSummary(results: readonly StepResult[]): string {
  const width = Math.max(
    ...results.map((result) => result.step.name.length),
    0,
  );
  const lines = results.map((result) => {
    const detail =
      result.status === "skipped"
        ? (result.reason ?? "")
        : `${result.seconds.toFixed(1)} s`;
    return `  ${LABELS[result.status]}  ${result.step.name.padEnd(width)}  ${detail}`;
  });
  const notPassed = results.filter((result) => result.status !== "passed");
  const verdict =
    notPassed.length === 0
      ? `All ${results.length} steps passed.`
      : `${notPassed.length} of ${results.length} steps did not pass: ${notPassed.map((result) => result.step.name).join(", ")}.`;
  return ["Check summary", ...lines, "", verdict].join("\n");
}

/** Runs a command in a shell from the repository root, output passed through. */
export function executeInShell(command: string): boolean {
  const result = spawnSync(command, {
    shell: true,
    stdio: "inherit",
    env: {
      ...process.env,
      // Tools installed by npm are found without `npx`.
      PATH: [
        join(process.cwd(), "node_modules", ".bin"),
        process.env["PATH"] ?? "",
      ].join(delimiter),
      // The build tool sends no usage statistics.
      ASTRO_TELEMETRY_DISABLED: "1",
    },
  });
  if (result.error !== undefined) console.error(String(result.error));
  return result.status === 0;
}

/** The whole command: returns the exit code. */
export function main(steps: readonly Step[], argv: readonly string[]): number {
  validateSteps(steps);
  let selected: Step[];
  let parsed: Arguments;
  try {
    parsed = parseArguments(argv);
    selected = selectSteps(steps, parsed.only);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n\n${USAGE}`);
    return 2;
  }
  if (parsed.help) {
    console.log(USAGE);
    return 0;
  }
  if (parsed.list) {
    const width = Math.max(...selected.map((step) => step.name.length));
    for (const step of selected)
      console.log(`${step.name.padEnd(width)}  ${step.command}`);
    return 0;
  }
  const results = runSteps(selected, executeInShell);
  console.log(`\n${formatSummary(results)}`);
  return allPassed(results) ? 0 : 1;
}
