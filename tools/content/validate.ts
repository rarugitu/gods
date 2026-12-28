// The format check of the content files, and the fingerprints.
//
//   node tools/content/validate.ts
//       Checks every file under content/ and prints one line per problem.
//       Exits with 1 when there is any problem.
//   node tools/content/validate.ts --complete
//       Also fails while any file lacks a language of the site.
//   node tools/content/validate.ts --status
//       After the check, lists every file with its languages and approvals.
//   node tools/content/validate.ts --fingerprint <file key> <language>
//       Prints the fingerprint an approval of that file and language stores.
//   node tools/content/validate.ts --check-fingerprint <file key> <ref>
//       Prints the fingerprint a verdict on that statement stores.
//   node tools/content/validate.ts --quiz-variants <quiz key> [question id]
//       Prints for each question the variants of its pages that no data ties
//       to it: the checker reads whether one makes another option right.
//
//   --root <dir>   the project root (the folder that holds content/ and
//                  docs/SOURCES.md) instead of the working directory
//
// A file key is `<pantheon>/<id>`, `glossary:<id>`, `image:<id>`,
// `page:<id>`, `quiz:<id>`, `data:sources-page` or `data:people`. A ref is the
// id of a claim, symbol or relative, `domain:<id>`, or the id of a question of
// a quiz. The format is described in docs/CONTENT-FORMAT.md.

import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  allFiles,
  approvalState,
  approverWords,
  checkFingerprint,
  docByKey,
  fingerprint,
  formatProblem,
  inlineToPlain,
  judged,
  languagesOf,
  loadContent,
  missingLanguages,
  untiedVariants,
} from "../lib/content.ts";
import type { ContentModel } from "../lib/content.ts";
import { listVolumes } from "../lib/library.ts";
import { loadPlan, planVolumes } from "../lib/plan.ts";
import { questionsOf, variantWords } from "../lib/review-quiz.ts";

interface Arguments {
  root: string;
  complete: boolean;
  status: boolean;
  fingerprint: [string, string] | null;
  checkFingerprint: [string, string] | null;
  quizVariants: { key: string; question?: string } | null;
}

class UsageError extends Error {
  override name = "UsageError";
}

const USAGE = `Usage:
  node tools/content/validate.ts [--root <dir>] [--complete] [--status]
  node tools/content/validate.ts [--root <dir>] --fingerprint <file key> <language>
  node tools/content/validate.ts [--root <dir>] --check-fingerprint <file key> <ref>
  node tools/content/validate.ts [--root <dir>] --quiz-variants <quiz key> [question id]`;

export function parseArguments(argv: readonly string[]): Arguments {
  const parsed: Arguments = {
    root: process.cwd(),
    complete: false,
    status: false,
    fingerprint: null,
    checkFingerprint: null,
    quizVariants: null,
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
      case "--complete":
        parsed.complete = true;
        break;
      case "--status":
        parsed.status = true;
        break;
      case "--fingerprint":
        parsed.fingerprint = [
          take(i + 1, "--fingerprint"),
          take(i + 2, "--fingerprint"),
        ];
        i += 2;
        break;
      case "--check-fingerprint":
        parsed.checkFingerprint = [
          take(i + 1, "--check-fingerprint"),
          take(i + 2, "--check-fingerprint"),
        ];
        i += 2;
        break;
      case "--quiz-variants": {
        const key = take(i + 1, "--quiz-variants");
        const question = argv[i + 2];
        i += 1;
        parsed.quizVariants = { key };
        if (question !== undefined && !question.startsWith("--")) {
          parsed.quizVariants.question = question;
          i += 1;
        }
        break;
      }
      default:
        throw new UsageError(`unknown argument "${argument ?? ""}"`);
    }
  }
  return parsed;
}

/**
 * The volume ids citations may name: every scan of the fetch plan, or, where
 * a root has no plan, every volume of its library. Undefined when the root
 * has neither; the volume of a citation is then not checked.
 */
function knownVolumes(root: string): string[] | undefined {
  const plan = join(root, "sources", "fetch-plan.json");
  if (existsSync(plan))
    return planVolumes(loadPlan(plan)).map((volume) => volume.id);
  const library = join(root, "sources", "library");
  if (existsSync(join(library, "volumes.json"))) {
    return listVolumes({ root: library }).map((volume) => volume.id);
  }
  return undefined;
}

/** The variants a script cannot hold against a question, for the checker of a quiz. */
function printQuizVariants(
  model: ContentModel,
  { key, question }: { key: string; question?: string },
  out: (line: string) => void,
  err: (line: string) => void,
): number {
  const quiz = docByKey(model, key);
  if (quiz?.fileType !== "quiz") {
    err(
      `no quiz with the key "${key}" (there are: ${[...model.quizzes.values()].map((item) => item.key).join(", ")})`,
    );
    return 1;
  }
  const questions = questionsOf(quiz).filter(
    ({ ref }) => question === undefined || ref === question,
  );
  if (questions.length === 0) {
    err(`${key} has no question "${question ?? ""}"`);
    return 1;
  }
  const lang = model.defaultLanguage;
  for (const item of questions) {
    out(`${item.ref}: ${inlineToPlain(item.item.text[lang] ?? "")}`);
    const untied = untiedVariants(model, item);
    if (untied.length === 0) out("  no other variant on its pages");
    for (const other of untied) {
      out(
        `  ${other.page} ${other.variant.id} (of ${other.variant.of}): ${variantWords(other, lang)}${other.followed ? " [cites the source the question follows]" : ""}`,
      );
    }
  }
  return 0;
}

function printStatus(model: ContentModel, out: (line: string) => void): void {
  for (const doc of allFiles(model)) {
    const languages = model.languages.map((language) => {
      if (!languagesOf(model, doc).includes(language.code))
        return `${language.code}: not written`;
      const state = approvalState(model, doc, language.code);
      const by = doc.approvals?.[language.code]?.by;
      const word =
        state === "none" || by === undefined
          ? "not approved"
          : state === "approved"
            ? `approved ${approverWords(by)}`
            : state === "stale"
              ? "CHANGED SINCE APPROVAL"
              : "APPROVAL BY THE CHECKS DOES NOT HOLD";
      return `${language.code}: ${word}`;
    });
    out(`${doc.key}  ${languages.join("; ")}`);
  }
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
  const volumes = knownVolumes(args.root);
  const model = loadContent(
    volumes === undefined ? { root: args.root } : { root: args.root, volumes },
  );

  if (args.fingerprint !== null || args.checkFingerprint !== null) {
    const [key, second] = args.fingerprint ?? args.checkFingerprint ?? ["", ""];
    const doc = docByKey(model, key);
    if (doc === undefined) {
      const faults = model.problems.map(formatProblem);
      err(
        `no content file with the key "${key}"${faults.length > 0 ? ` (the check found problems:\n${faults.join("\n")})` : ""}`,
      );
      return 1;
    }
    if (args.fingerprint !== null) {
      if (!model.languages.some((language) => language.code === second)) {
        err(`unknown language "${second}"`);
        return 1;
      }
      if (!languagesOf(model, doc).includes(second)) {
        err(`${key} does not hold every text in "${second}"`);
        return 1;
      }
      out(fingerprint(doc, second));
      return 0;
    }
    const citable = judged(doc).find((item) => item.ref === second);
    if (citable === undefined) {
      err(
        `${key} has no statement "${second}" (it has: ${judged(doc)
          .map((item) => item.ref)
          .join(", ")})`,
      );
      return 1;
    }
    out(checkFingerprint(citable, model.defaultLanguage));
    return 0;
  }

  if (args.quizVariants !== null) {
    return printQuizVariants(model, args.quizVariants, out, err);
  }

  for (const problem of model.problems) err(formatProblem(problem));
  let failures = model.problems.length;

  const incomplete = allFiles(model).filter(
    (doc) => missingLanguages(model, doc).length > 0,
  );
  for (const doc of incomplete) {
    const line = `${doc.sourceFile}: not written in ${missingLanguages(model, doc).join(", ")} yet`;
    if (args.complete) {
      err(line);
      failures += 1;
    } else {
      out(`note: ${line}`);
    }
  }
  for (const pending of model.pending) {
    const place =
      pending.line === undefined
        ? pending.file
        : `${pending.file}:${pending.line}`;
    out(
      `note: ${place} ${pending.path}: "${pending.target}" does not exist yet; "${pending.text}" is shown as plain words`,
    );
  }
  if (args.status) printStatus(model, out);

  const files = allFiles(model).length;
  if (failures > 0) {
    err(`content: ${failures} problem${failures === 1 ? "" : "s"}`);
    return 1;
  }
  out(
    `content: ${files} file${files === 1 ? "" : "s"} checked, no problems${
      volumes === undefined
        ? " (no source library found: volumes of citations not checked)"
        : ""
    }`,
  );
  return 0;
}

if (import.meta.main) {
  process.exitCode = main(process.argv.slice(2));
}
