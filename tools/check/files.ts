// Helpers the checks of the built site share: listing the files of `dist/`
// and printing what a check found.

import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/** One thing a check found wrong in the built site. */
export interface Problem {
  /** File the problem is in, relative to the checked directory, with "/". */
  readonly file: string;
  /** Line in that file, counted from 1, when it is known. */
  readonly line?: number;
  /** The address the problem is about, as the file writes it. */
  readonly url: string;
  readonly message: string;
}

/** Every file below `directory`, relative to it, with "/", in sorted order. */
export function listFiles(directory: string): string[] {
  const found: string[] = [];
  const walk = (relative: string): void => {
    const absolute = relative === "" ? directory : join(directory, relative);
    for (const entry of readdirSync(absolute, { withFileTypes: true })) {
      const child = relative === "" ? entry.name : `${relative}/${entry.name}`;
      if (entry.isDirectory()) walk(child);
      else if (entry.isFile()) found.push(child);
    }
  };
  walk("");
  return found.sort();
}

export function isDirectory(path: string): boolean {
  return existsSync(path) && statSync(path).isDirectory();
}

export function compareProblems(a: Problem, b: Problem): number {
  return (
    a.file.localeCompare(b.file) ||
    (a.line ?? 0) - (b.line ?? 0) ||
    a.url.localeCompare(b.url) ||
    a.message.localeCompare(b.message)
  );
}

/** One line per problem: `dist/en/index.html:12  <address>  <what is wrong>`. */
export function formatProblem(directory: string, problem: Problem): string {
  const place = `${directory}/${problem.file}${problem.line === undefined ? "" : `:${problem.line}`}`;
  return `${place}\n    ${problem.url}\n    ${problem.message}`;
}
