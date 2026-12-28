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
// The conditions: those of `approvalConditions`
// (tools/lib/content-approvals.ts), the stamp of a checker on this very text
// among them, and no error of the format check or, by the rules of the
// release, of the content check in the file. Warnings are printed.
//
// The tool cannot see who gave the verdicts and the stamp. That the checker
// was a fresh agent, and never the drafter, is a rule for the session that
// runs it (.claude/skills/god-page/SKILL.md). It never writes a stamp.
//
// It never writes `by: owner`: an approval by the owner is the owner's own
// words, and no tool can stand in for them.
//
// Exit code: 0 recorded, or approved already; 1 refused; 2 wrong usage.

import {
  PAGE_KEY_PATTERN,
  approvalConditions,
  approvalState,
  approverWords,
  fingerprint,
} from "../lib/content.ts";
import type { ContentFile, ContentModel } from "../lib/content.ts";
import { RecordError } from "../lib/content-record.ts";
import type { ChecksApproval } from "../lib/content-record.ts";
import { refersTo, runContentRules } from "../lib/content-rules.ts";
import type { Finding, RuleCode } from "../lib/content-rules.ts";
import { glossaryHomes } from "../lib/review-parts.ts";
import type { BridgeLoader } from "./check.ts";
import {
  UsageError,
  openFile,
  parseRecordArguments,
  writeRecord,
} from "./record.ts";
import type { RecordArguments } from "./record.ts";

const USAGE = `Usage:
  node tools/content/approve.ts <file key> <language> [--with <pantheon>/<id>] [--dry-run] [--root <dir>] [--today YYYY-MM-DD]`;

/** The model with one file replaced: what the content check would then see. */
function withDoc(model: ContentModel, doc: ContentFile): ContentModel {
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
    case "sources-page":
      return { ...model, sourcesPage: doc };
    case "people":
      return { ...model, people: doc };
    case "quiz":
      return { ...model, quizzes: new Map(model.quizzes).set(doc.id, doc) };
  }
}

/** The page a glossary entry is approved with, or why there is none. */
function pageOfEntry(
  model: ContentModel,
  doc: ContentFile,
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

/**
 * Findings that say nothing new here: the conditions name the same thing, or
 * it is what this approval, or that of another file, is about to settle.
 */
const NOT_COUNTED: readonly RuleCode[] = [
  "approval-conditions",
  "approval-missing",
  "approval-order",
  "flag-open",
  "image-alt",
  "image-approval",
  "language-missing",
  "quiz-page-unapproved",
  "stamp-stale",
  "template-missing",
];

/** The same, in the default language, whose conditions ask for the verdicts. */
const VERDICT_CODES: readonly RuleCode[] = [
  "verdict-missing",
  "verdict-not-supported",
  "verdict-partly",
  "verdict-stale",
];

/**
 * True for a finding of the content check that this approval has to answer
 * for. What concerns another language has a key of that language in its path
 * (`text`, `shown`, `approvals`): a translation that waits for this approval
 * must not hold it back.
 */
function concerns(
  finding: Finding,
  model: ContentModel,
  lang: string,
): boolean {
  if (NOT_COUNTED.includes(finding.code)) return false;
  if (lang === model.defaultLanguage && VERDICT_CODES.includes(finding.code)) {
    return false;
  }
  const segments = finding.path.split(/[.[\]]+/);
  return !model.languages.some(
    ({ code }) => code !== lang && segments.includes(code),
  );
}

function findingWords(finding: Finding): string {
  const place = finding.line === undefined ? "" : `line ${finding.line}, `;
  return `${place}${finding.message} [${finding.code}]`;
}

/** Runs the tool; returns the exit code. */
export async function main(
  argv: readonly string[],
  out: (line: string) => void = console.log,
  err: (line: string) => void = console.error,
  bridge?: BridgeLoader,
): Promise<number> {
  let args: RecordArguments;
  try {
    args = parseRecordArguments(argv, true);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    err(`${error.message}\n${USAGE}`);
    return 2;
  }
  const opened = await openFile(args, err, bridge);
  if (typeof opened === "number") return opened;
  const { content, model, doc } = opened;
  const { key, lang } = args;
  if (args.with !== null && doc.fileType !== "glossary") {
    err(`--with belongs to a glossary entry, and "${key}" is none\n${USAGE}`);
    return 2;
  }

  const recorded = doc.approvals?.[lang];
  if (
    recorded !== undefined &&
    approvalState(model, doc, lang) === "approved"
  ) {
    out(
      `${key} is approved in "${lang}" already, ${approverWords(recorded.by)} on ${recorded.date}, and the approval counts: nothing written`,
    );
    return 0;
  }

  const missing = approvalConditions(model, doc, lang);
  const approval: ChecksApproval = {
    by: "checks",
    date: args.today,
    fingerprint: fingerprint(doc, lang),
  };
  if (doc.fileType === "glossary") {
    const { page, fault } = pageOfEntry(model, doc, args.with);
    if (fault !== undefined) missing.push(fault);
    if (page !== undefined) approval.with = page;
  }
  if (content.failure !== undefined) missing.push(content.failure);

  // The content check by the rules of the release, run on the file as it
  // would be with the approval: an approved file is held to more than a draft.
  const candidate = {
    ...doc,
    approvals: { ...doc.approvals, [lang]: approval },
  } as ContentFile;
  const findings = runContentRules(withDoc(model, candidate), {
    ...content.options,
    mode: "release",
    today: args.today,
  }).filter(
    (finding) =>
      finding.file === doc.sourceFile && concerns(finding, model, lang),
  );
  for (const finding of findings) {
    if (finding.severity === "error") missing.push(findingWords(finding));
  }
  if (missing.length > 0) {
    err(`${key} is not approved in "${lang}". What is missing:`);
    for (const fault of missing) err(`  - ${fault}`);
    err("nothing recorded");
    return 1;
  }

  try {
    writeRecord(
      args,
      doc,
      "approvals",
      approval,
      (after, written) => approvalState(after, written, lang) === "approved",
    );
  } catch (error) {
    if (!(error instanceof RecordError)) throw error;
    err(`${doc.sourceFile}: ${error.message}; nothing recorded`);
    return 1;
  }
  out(
    `${args.dryRun ? "would record" : "recorded"} ${key} ${lang}: by ${approval.by}, ${approval.date}, ${approval.fingerprint}${approval.with === undefined ? "" : `, with ${approval.with}`}`,
  );
  for (const finding of findings) {
    if (finding.severity === "warning") {
      out(`warning: ${findingWords(finding)}`);
    }
  }
  if (doc.fileType === "god-page" && doc.image !== undefined) {
    const image = model.images.get(doc.image);
    if (
      image !== undefined &&
      approvalState(model, image, lang) !== "approved"
    ) {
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
