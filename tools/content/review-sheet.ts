// Makes the review sheets: a page file turned into a Markdown sheet that is
// read on GitHub, the record of what was checked (docs/PLAN.md, task 2.4;
// review/README.md).
//
//   node tools/content/review-sheet.ts <file key>…
//       Writes the sheets of these files. A file key is `<pantheon>/<id>`,
//       `page:<id>`, `glossary:<id>`, `image:<id>` or `quiz:<id>`.
//   node tools/content/review-sheet.ts --all
//       Writes the sheet of every god and group page, plain page and quiz,
//       and of the glossary entries and images that no page's sheet carries.
//
//   --lang <code>    only this language (may be given more than once);
//                    default: every language of the site the file is written in
//   --with-missing   also write a sheet in a language the file is not written
//                    in yet; it shows every missing text as a gap
//   --root <dir>     the project root (the folder that holds content/,
//                    docs/SOURCES.md and sources/); default: the working directory
//   --out <dir>      where the sheets go; default: <root>/review
//   --notice <text>  a note for the top of every sheet
//   --check          write nothing; exit with 1 when a sheet on disk is not
//                    what this run would write
//
// The sheet in the default language is the claim review; in another language
// it is the language review, with both texts side by side. A sheet is a
// report: this tool writes to no content file and records no approval
// (tools/content/approve.ts does).

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

import { formatProblem } from "../lib/content.ts";
import {
  SHEET_FOLDERS,
  createContext,
  planSheets,
  problemsOnNoSheet,
  readable,
  renderSheet,
} from "../lib/review.ts";

interface Arguments {
  keys: string[];
  all: boolean;
  langs: string[];
  withMissing: boolean;
  root: string | null;
  out: string | null;
  notice: string | null;
  check: boolean;
}

class UsageError extends Error {
  override name = "UsageError";
}

const USAGE = `Usage:
  node tools/content/review-sheet.ts <file key>… [options]
  node tools/content/review-sheet.ts --all [options]
Options:
  --lang <code>  --with-missing  --root <dir>  --out <dir>  --notice <text>  --check`;

export function parseArguments(argv: readonly string[]): Arguments {
  const parsed: Arguments = {
    keys: [],
    all: false,
    langs: [],
    withMissing: false,
    root: null,
    out: null,
    notice: null,
    check: false,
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
      case "--all":
        parsed.all = true;
        break;
      case "--with-missing":
        parsed.withMissing = true;
        break;
      case "--check":
        parsed.check = true;
        break;
      case "--lang":
        parsed.langs.push(take(i + 1, "--lang"));
        i += 1;
        break;
      case "--root":
        parsed.root = take(i + 1, "--root");
        i += 1;
        break;
      case "--out":
        parsed.out = take(i + 1, "--out");
        i += 1;
        break;
      case "--notice":
        parsed.notice = take(i + 1, "--notice");
        i += 1;
        break;
      default:
        if (argument.startsWith("--")) {
          throw new UsageError(`unknown option "${argument}"`);
        }
        parsed.keys.push(argument);
    }
  }
  if (parsed.all && parsed.keys.length > 0) {
    throw new UsageError("give file keys or --all, not both");
  }
  if (!parsed.all && parsed.keys.length === 0) {
    throw new UsageError("name the files to make sheets for, or give --all");
  }
  return parsed;
}

/** Every sheet under the folders this tool writes, relative to `outDir`. */
function sheetsOnDisk(outDir: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".md")) {
        found.push(relative(outDir, path).split(sep).join("/"));
      }
    }
  };
  for (const folder of SHEET_FOLDERS) walk(join(outDir, folder));
  return found.sort();
}

/** Runs the tool; returns the exit code. */
export function main(
  argv: readonly string[],
  out: (line: string) => void = console.log,
  err: (line: string) => void = console.error,
): number {
  let args: Arguments;
  try {
    args = parseArguments(argv);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    err(`${error.message}\n${USAGE}`);
    return 2;
  }
  const root = resolve(args.root ?? ".");
  const outDir = resolve(args.out ?? join(root, "review"));
  const context = createContext({
    root,
    outDir,
    ...(args.notice === null ? {} : { notice: args.notice }),
  });
  const { model } = context;
  if (!readable(model)) {
    for (const problem of model.problems) err(formatProblem(problem));
    err(
      "review sheets: the content cannot be read; correct the problems above",
    );
    return 1;
  }
  const plan = planSheets(
    context,
    args.all ? "all" : args.keys,
    args.langs.length === 0 ? undefined : args.langs,
    args.withMissing,
  );
  for (const error of plan.errors) err(error);
  if (plan.errors.length > 0) return 1;
  // With --all, a file that cannot be read gets no sheet. That must not pass
  // for "every file has its sheet": the run says so and fails.
  const unseen = args.all ? problemsOnNoSheet(model) : [];

  // The commands a sheet prints name the root the way this run was given it.
  const commandRoot = args.root === null ? "" : ` --root ${args.root}`;
  let stale = 0;
  let leftOver = 0;
  let written = 0;
  for (const sheet of plan.sheets) {
    const text = renderSheet(context, sheet.doc, sheet.lang, commandRoot);
    const file = join(outDir, sheet.path);
    const shown = relative(process.cwd(), file).split(sep).join("/");
    const before = existsSync(file) ? readFileSync(file, "utf8") : null;
    if (before === text) {
      out(`unchanged  ${shown}`);
    } else if (args.check) {
      stale += 1;
      err(`${before === null ? "missing    " : "out of date"}  ${shown}`);
    } else {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, text);
      written += 1;
      out(`written    ${shown}`);
    }
  }
  for (const note of plan.skipped) out(`note: no sheet: ${note}`);
  const faulty = [
    ...new Set(
      model.problems
        .map((problem) => problem.file)
        .filter((file) =>
          plan.sheets.some((sheet) => sheet.doc.sourceFile === file),
        ),
    ),
  ];
  for (const file of faulty) {
    out(
      `note: ${file} fails the format check; its sheet lists the problems first`,
    );
  }
  if (args.all && args.langs.length === 0) {
    const expected = new Set(plan.sheets.map((sheet) => sheet.path));
    for (const path of sheetsOnDisk(outDir)) {
      if (expected.has(path)) continue;
      const shown = relative(process.cwd(), join(outDir, path))
        .split(sep)
        .join("/");
      if (args.check) {
        leftOver += 1;
        err(`left over    ${shown}: no file of the content gives this sheet`);
      } else {
        out(
          `note: left over: ${shown} (no file of the content gives this sheet; remove it by hand)`,
        );
      }
    }
  }
  for (const problem of unseen) err(formatProblem(problem));
  if (unseen.length > 0) {
    err(
      `review sheets: ${unseen.length === 1 ? "1 problem of the format check is" : `${unseen.length} problems of the format check are`} on no sheet, because the file could not be read: run node tools/content/validate.ts`,
    );
  }
  if (args.check) {
    if (stale > 0) {
      err(
        `review sheets: ${stale} not up to date; run the tool without --check`,
      );
    }
    if (leftOver > 0) {
      err(
        `review sheets: ${leftOver} left over; the tool removes none, delete them by hand`,
      );
    }
    if (stale + leftOver > 0) return 1;
    out(`review sheets: ${plan.sheets.length} up to date`);
    return unseen.length > 0 ? 1 : 0;
  }
  out(
    `review sheets: ${plan.sheets.length} made, ${written} written, ${plan.sheets.length - written} unchanged`,
  );
  return unseen.length > 0 ? 1 : 0;
}

if (import.meta.main) {
  process.exitCode = main(process.argv.slice(2));
}
