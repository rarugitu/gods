// Records an approval by the checks: `by: checks`, the date and the
// fingerprint, in the content file (docs/CONTENT-FORMAT.md, section 10).
//
//   node tools/content/approve.ts <file key> <language>
//       Writes the approval when all its conditions hold. Otherwise it
//       writes nothing, names what is missing and exits with 1.
//
//   --with <pantheon>/<id>  a glossary entry: the page it is approved with.
//                           Default: the page named in an approval the entry
//                           has already, or else the page whose review sheet
//                           carries the entry
//   --dry-run               say what would happen, and write nothing
//   --root <dir>            the project root instead of the working directory
//   --today YYYY-MM-DD      the date to record instead of the system clock's
//
// The conditions: those of `approvalConditions` (tools/lib/content-model.ts),
// and no error of the format check or of the content check in the file.
//
// The tool cannot see who gave the verdicts. That the checker was a fresh
// agent, and never the drafter, is a rule for the session that runs it
// (.claude/skills/god-page/SKILL.md).
//
// It never writes `by: owner`: an approval by the owner is the owner's own
// words, and no tool can stand in for them.
//
// Exit code: 0 recorded, or approved already; 1 refused; 2 wrong usage.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  PAGE_KEY_PATTERN,
  approvalConditions,
  approvalState,
  approverWords,
  docByKey,
  fingerprint,
  formatProblem,
  loadContent,
} from "../lib/content.ts";
import type { ContentDoc, ContentModel } from "../lib/content.ts";
import { ApprovalTextError, withApproval } from "../lib/content-approve.ts";
import type { ChecksApproval } from "../lib/content-approve.ts";
import { refersTo, runContentRules } from "../lib/content-rules.ts";
import type { Finding } from "../lib/content-rules.ts";
import { glossaryHomes } from "../lib/review-parts.ts";
import { isLibraryFault, openContent } from "./check.ts";
import type { OpenContent } from "./check.ts";

interface Arguments {
  key: string;
  lang: string;
  with: string | null;
  dryRun: boolean;
  root: string;
  today: string | null;
}

class UsageError extends Error {
  override name = "UsageError";
}

const USAGE = `Usage:
  node tools/content/approve.ts <file key> <language> [--with <pantheon>/<id>] [--dry-run] [--root <dir>] [--today YYYY-MM-DD]`;

export function parseArguments(argv: readonly string[]): Arguments {
  const parsed: Arguments = {
    key: "",
    lang: "",
    with: null,
    dryRun: false,
    root: process.cwd(),
    today: null,
  };
  const words: string[] = [];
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
      case "--with":
        parsed.with = take(++i, "--with");
        break;
      case "--dry-run":
        parsed.dryRun = true;
        break;
      case "--root":
        parsed.root = take(++i, "--root");
        break;
      case "--today":
        parsed.today = take(++i, "--today");
        if (
          !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(parsed.today) ||
          Number.isNaN(new Date(`${parsed.today}T00:00:00Z`).getTime())
        ) {
          throw new UsageError("--today needs a date as YYYY-MM-DD");
        }
        break;
      default:
        if (argument.startsWith("--")) {
          throw new UsageError(`unknown option "${argument}"`);
        }
        words.push(argument);
    }
  }
  const [key, lang, ...rest] = words;
  if (key === undefined || lang === undefined || rest.length > 0) {
    throw new UsageError("give one file key and one language");
  }
  return { ...parsed, key, lang };
}

/** The model with one file replaced: what the content check would then see. */
function withDoc(model: ContentModel, doc: ContentDoc): ContentModel {
  switch (doc.fileType) {
    case "god-page":
      return { ...model, gods: new Map(model.gods).set(doc.key, doc) };
    case "glossary":
      return { ...model, glossary: new Map(model.glossary).set(doc.id, doc) };
    case "image":
      return { ...model, images: new Map(model.images).set(doc.id, doc) };
    case "plain-page":
      return {
        ...model,
        plainPages: new Map(model.plainPages).set(doc.id, doc),
      };
  }
}

/** The page a glossary entry is approved with, or why there is none. */
function pageOfEntry(
  model: ContentModel,
  doc: ContentDoc,
  given: string | null,
): { page?: string; fault?: string } {
  const home = given ?? glossaryHomes(model).get(doc.id) ?? null;
  if (home === null) {
    return {
      fault:
        "no page refers to the entry: an entry is approved with the page that first needs it",
    };
  }
  if (!PAGE_KEY_PATTERN.test(home)) {
    return {
      fault: `"${home}" is not a god or group page: name one with --with <pantheon>/<id>`,
    };
  }
  const page = model.gods.get(home);
  if (page === undefined) return { fault: `no page "${home}"` };
  if (!refersTo(page, doc.key)) {
    return { fault: `the page "${home}" does not refer to "${doc.key}"` };
  }
  return { page: home };
}

/** Rules whose findings in the default language the conditions name already. */
const VERDICT_CODES: readonly string[] = [
  "verdict-missing",
  "verdict-stale",
  "verdict-not-supported",
];

/**
 * True for an error of the content check that stands against an approval in
 * `lang` and is not among its conditions. The approvals of other languages
 * do not count: a translation that waits for this approval must not hold it
 * back.
 */
function standsAgainst(
  finding: Finding,
  model: ContentModel,
  lang: string,
): boolean {
  if (finding.severity !== "error") return false;
  if (finding.path.startsWith("approvals.")) {
    return (
      finding.path.startsWith(`approvals.${lang}`) &&
      finding.code !== "approval-conditions" &&
      finding.code !== "approval-order"
    );
  }
  return !(
    lang === model.defaultLanguage && VERDICT_CODES.includes(finding.code)
  );
}

/** Runs the tool; returns the exit code. */
export async function main(
  argv: readonly string[],
  out: (line: string) => void = console.log,
  err: (line: string) => void = console.error,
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
    content = await openContent(args.root);
  } catch (error) {
    if (!isLibraryFault(error)) throw error;
    err(`the source library cannot be read: ${error.message}`);
    return 1;
  }
  const { model } = content;
  const { key, lang } = args;
  if (model.problems.length > 0) {
    for (const problem of model.problems) err(formatProblem(problem));
    err("nothing recorded: the format check fails; correct the problems above");
    return 1;
  }
  const doc = docByKey(model, key);
  if (doc === undefined) {
    err(`no content file with the key "${key}"`);
    return 1;
  }
  if (!model.languages.some((language) => language.code === lang)) {
    err(`unknown language "${lang}"`);
    return 1;
  }
  if (args.with !== null && doc.fileType !== "glossary") {
    err(`--with belongs to a glossary entry, and "${key}" is none\n${USAGE}`);
    return 2;
  }

  const recorded = doc.approvals?.[lang];
  if (recorded !== undefined && approvalState(doc, lang) === "approved") {
    out(
      `${key} is approved in "${lang}" already, ${approverWords(recorded.by)} on ${recorded.date}, and the approval counts: nothing written`,
    );
    return 0;
  }

  const missing = approvalConditions(model, doc, lang);
  const approval: ChecksApproval = {
    by: "checks",
    date: args.today ?? new Date().toISOString().slice(0, 10),
    fingerprint: fingerprint(doc, lang),
  };
  if (doc.fileType === "glossary") {
    const { page, fault } = pageOfEntry(model, doc, args.with);
    if (fault !== undefined) missing.push(fault);
    if (page !== undefined) approval.with = page;
  }
  if (content.failure !== undefined) missing.push(content.failure);

  // The content check, run on the file as it would be with the approval: an
  // approved file is held to more than a draft.
  const candidate = {
    ...doc,
    approvals: { ...doc.approvals, [lang]: approval },
  } as ContentDoc;
  const errors = runContentRules(withDoc(model, candidate), {
    ...content.options,
    mode: "draft",
    ...(args.today === null ? {} : { today: args.today }),
  }).filter(
    (finding) =>
      finding.file === doc.sourceFile && standsAgainst(finding, model, lang),
  );
  for (const finding of errors) {
    const place = finding.line === undefined ? "" : `line ${finding.line}, `;
    missing.push(`${place}${finding.message} [${finding.code}]`);
  }
  if (missing.length > 0) {
    err(`${key} is not approved in "${lang}". What is missing:`);
    for (const fault of missing) err(`  - ${fault}`);
    err("nothing recorded");
    return 1;
  }

  const file = join(args.root, doc.sourceFile);
  const before = readFileSync(file, "utf8");
  let text: string;
  try {
    text = withApproval(before, lang, approval);
  } catch (error) {
    if (!(error instanceof ApprovalTextError)) throw error;
    err(`${doc.sourceFile}: ${error.message}; nothing recorded`);
    return 1;
  }
  const words = `${key} ${lang}: by ${approval.by}, ${approval.date}, ${approval.fingerprint}${approval.with === undefined ? "" : `, with ${approval.with}`}`;
  if (args.dryRun) {
    out(`would record ${words}`);
  } else {
    writeFileSync(file, text);
    // The last word has the loader: the approval must count, as written.
    const after = docByKey(loadContent({ root: args.root }), key);
    if (after === undefined || approvalState(after, lang) !== "approved") {
      writeFileSync(file, before);
      err(
        `${doc.sourceFile}: the approval did not count once it was written; the file is as it was`,
      );
      return 1;
    }
    out(`recorded ${words}`);
  }

  if (lang === model.defaultLanguage) {
    const others = Object.keys(doc.approvals ?? {}).filter(
      (code) => code !== lang,
    );
    for (const code of others) {
      out(
        `note: "${code}" was approved before. If a sentence in "${lang}" has changed since, its translation is checked again: no fingerprint shows that a translation was left behind`,
      );
    }
  }
  if (doc.fileType === "god-page" && doc.image !== undefined) {
    const image = model.images.get(doc.image);
    if (image !== undefined && approvalState(image, lang) !== "approved") {
      out(
        `note: ${image.key}, which the page shows, is not approved in "${lang}": the page is not ready until it is`,
      );
    }
  }
  return 0;
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
