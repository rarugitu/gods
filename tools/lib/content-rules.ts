// The content checks (docs/PLAN.md, section 8): everything a script can
// prove about the content files beyond their format.
//
//   import { loadContent } from "./content.ts";
//   import { libraryFromRoot, runContentRules } from "./content-rules.ts";
//
//   const model = loadContent(root);
//   const findings = runContentRules(model, {
//     mode: "draft",
//     library: libraryFromRoot(root),
//   });
//
// Each finding has a stable code (`RULES` lists them all with their
// severities), the file, the line where the file gives one, the path inside
// the file and a message that says what was expected. Errors fail the check;
// warnings and notes do not.
//
// The rules are split by subject: content-rules-citations.ts (volumes, pages,
// quotes, passage addresses), content-rules-pages.ts (languages, template,
// exempt sentences, ranks, approvals, verdicts, flags, images),
// content-rules-names.ts (names of another pantheon),
// content-rules-relations.ts (do the pages agree on who is whose relative),
// content-rules-quiz.ts (the questions of the quizzes) and
// content-rules-readiness.ts (is a file ready for the release).

import { allFiles } from "./content-model.ts";
import type { ContentModel } from "./content-model.ts";
import { citationRules } from "./content-rules-citations.ts";
import { ruleInput } from "./content-rules-core.ts";
import type {
  Finding,
  Rule,
  RuleOptions,
  Severity,
} from "./content-rules-core.ts";
import { nameRules } from "./content-rules-names.ts";
import { quizRules } from "./content-rules-quiz.ts";
import { relationRules } from "./content-rules-relations.ts";
import {
  approvalRules,
  claimRules,
  flagRules,
  imageRules,
  languageRules,
  pendingRules,
  rankRules,
  templateRules,
  verdictRules,
} from "./content-rules-pages.ts";

export * from "./content-rules-citations.ts";
export * from "./content-rules-core.ts";
export * from "./content-rules-library.ts";
export * from "./content-rules-names.ts";
export * from "./content-rules-pages.ts";
export * from "./content-rules-quiz.ts";
export * from "./content-rules-readiness.ts";
export * from "./content-rules-relations.ts";

/** Every rule, in the order of section 8 of the plan. */
export const CONTENT_RULES: readonly Rule[] = [
  languageRules,
  templateRules,
  citationRules,
  claimRules,
  rankRules,
  approvalRules,
  verdictRules,
  flagRules,
  imageRules,
  nameRules,
  relationRules,
  quizRules,
  pendingRules,
];

const SEVERITY_ORDER: Record<Severity, number> = {
  error: 0,
  warning: 1,
  note: 2,
};

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Findings by file, then by line, then errors before warnings before notes. */
export function sortFindings(findings: readonly Finding[]): Finding[] {
  return [...findings].sort(
    (a, b) =>
      compare(a.file, b.file) ||
      (a.line ?? 0) - (b.line ?? 0) ||
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      compare(a.path, b.path) ||
      compare(a.code, b.code),
  );
}

/** The problems of the format check, as findings. */
export function formatFindings(model: ContentModel): Finding[] {
  return model.problems.map((problem) => {
    const finding: Finding = {
      code: "format",
      severity: "error",
      file: problem.file,
      path: problem.path,
      message: problem.message,
    };
    if (problem.line !== undefined) finding.line = problem.line;
    return finding;
  });
}

/**
 * Runs every content rule on a loaded model.
 *
 * The problems of the format check come first, as errors with the code
 * `format`. While there is any, the rules are not run: they read the model,
 * and a model with format problems is not to be relied on. A note says so.
 */
export function runContentRules(
  model: ContentModel,
  options: RuleOptions,
): Finding[] {
  const format = formatFindings(model);
  if (format.length > 0) {
    return [
      ...sortFindings(format),
      {
        code: "rules-skipped",
        severity: "note",
        file: model.contentDir,
        path: "",
        message: `the content rules were not run on ${allFiles(model).length} files: correct the ${format.length === 1 ? "problem" : `${format.length} problems`} of the format check first`,
      },
    ];
  }
  const input = ruleInput(model, options);
  return sortFindings(CONTENT_RULES.flatMap((rule) => rule(input)));
}

/** How many findings there are of each severity. */
export function countFindings(
  findings: readonly Finding[],
): Record<Severity, number> {
  const count: Record<Severity, number> = { error: 0, warning: 0, note: 0 };
  for (const finding of findings) count[finding.severity] += 1;
  return count;
}
