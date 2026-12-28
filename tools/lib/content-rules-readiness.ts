// Whether a file is ready for the release (docs/PLAN.md, section 7, step 9
// "Ready"; docs/PRD.md, section 7, "Definition of done"), language by
// language, and the table `check.ts --status` prints.
//
// "Ready" is stricter than the loader's `isPublishable`, which the public
// build uses: `isPublishable` asks only for the approval of the file and of
// the image it shows. A file is READY in a language when it is publishable
// there AND nothing else stands against it: every part of the template is
// filled or marked, every statement that carries citations has a verdict, no
// verdict is stale or "not-supported", and the content rules found no error
// in the file or in its image. So ready always implies
// publishable, and never the other way round; `languageReadiness.publishable`
// keeps the loader's answer next to the stricter one.

import {
  approvalState,
  approvalSubject,
  isPublishable,
  approvalConditions,
} from "./content-approvals.ts";
import type { ApprovalState } from "./content-approvals.ts";
import { allFiles, languagesOf, templateStatus } from "./content-model.ts";
import type { ContentModel } from "./content-model.ts";
import type { Approver, ContentFile } from "./content-schema.ts";
import type { Finding } from "./content-rules-core.ts";
import { verdictCount } from "./content-rules-pages.ts";
import type { VerdictCount } from "./content-rules-pages.ts";

/**
 * `not-written`: the file lacks texts in the language.
 * `draft`: written, not approved, and not (wholly) pre-checked.
 * `pre-checked`: written, not approved; every statement that carries
 *   citations has a verdict that still belongs to its text, and none is
 *   "not-supported". Verdicts are given on the text in the language pages
 *   are drafted in, so only that language can be in this state.
 * `approved`: the approval matches the text, but something else stands
 *   against the release (`blockers` says what).
 * `stale`: the text changed after its approval or, in the language pages
 *   are drafted in, the evidence of a citation did.
 * `unmet`: approved by the checks for the text as it is, but a condition of
 *   such an approval does not hold.
 * `ready`: approved, and nothing stands against the release.
 */
export type ReadyState =
  | "not-written"
  | "draft"
  | "pre-checked"
  | "approved"
  | "stale"
  | "unmet"
  | "ready";

export interface LanguageReadiness {
  lang: string;
  /** The file holds every text in the language. */
  written: boolean;
  approval: ApprovalState;
  /** Who gave the recorded approval; null where there is none. */
  approvedBy: Approver | null;
  /**
   * Whether the image the page shows is approved in the language; null when
   * the file shows no image.
   */
  imageApproved: boolean | null;
  /** The loader's answer: may the public build show the file in this language. */
  publishable: boolean;
  state: ReadyState;
  /** What stands against the release in this language; empty when ready. */
  blockers: string[];
}

export interface Readiness {
  key: string;
  file: string;
  /** No part of the page template is missing (always true for other files). */
  templateComplete: boolean;
  verdicts: VerdictCount;
  /**
   * No verdict is stale, and none is "not-supported". A statement without a
   * verdict does not count here: `verdicts.missing` says how many there are.
   */
  checksClean: boolean;
  /** Errors the content rules found in the file or in the image it shows. */
  errors: number;
  languages: LanguageReadiness[];
  /** Ready in every language of the site. */
  ready: boolean;
}

/**
 * The state of one file, per language. `findings` are the findings of
 * `runContentRules` on the same model; without them, the errors of the
 * rules do not count against the file.
 */
export function readiness(
  model: ContentModel,
  doc: ContentFile,
  findings: readonly Finding[] = [],
): Readiness {
  const image =
    doc.fileType === "god-page" && doc.image !== undefined
      ? (model.images.get(doc.image) ?? null)
      : null;
  const showsImage = doc.fileType === "god-page" && doc.image !== undefined;
  const files = new Set([doc.sourceFile]);
  if (image !== null) files.add(image.sourceFile);
  const errors = findings.filter(
    (finding) => finding.severity === "error" && files.has(finding.file),
  ).length;
  const missingParts =
    doc.fileType === "god-page"
      ? templateStatus(model, doc)
          .filter((part) => part.state === "missing")
          .map((part) => part.field)
      : [];
  const verdicts = verdictCount(model, doc);
  const checksClean = verdicts.stale === 0 && verdicts.notSupported === 0;
  const preChecked =
    checksClean && verdicts.missing === 0 && verdicts.total > 0;
  const written = languagesOf(model, doc);
  const judgedAs = doc.fileType === "quiz" ? "question" : "statement";

  const languages = model.languages.map((language): LanguageReadiness => {
    const lang = language.code;
    const approval = approvalState(model, doc, lang);
    const imageApproved = !showsImage
      ? null
      : image !== null && approvalState(model, image, lang) === "approved";
    const blockers: string[] = [];
    if (!written.includes(lang)) blockers.push("not written");
    else if (approval === "none") blockers.push("not approved");
    else if (approval === "stale")
      blockers.push(
        `the ${approvalSubject(doc, lang)} changed after its approval`,
      );
    else if (approval === "unmet")
      blockers.push(
        `the approval by the checks does not hold: ${approvalConditions(model, doc, lang).join(", ")}`,
      );
    if (imageApproved === false) blockers.push("the image is not approved");
    if (missingParts.length > 0)
      blockers.push(`template parts missing: ${missingParts.join(", ")}`);
    if (verdicts.missing > 0)
      blockers.push(
        `${verdicts.missing} ${judgedAs}${verdicts.missing === 1 ? "" : "s"} without a verdict`,
      );
    if (verdicts.stale > 0)
      blockers.push(
        `${verdicts.stale} stale verdict${verdicts.stale === 1 ? "" : "s"}`,
      );
    if (verdicts.notSupported > 0)
      blockers.push(
        `${verdicts.notSupported} ${judgedAs}${verdicts.notSupported === 1 ? "" : "s"} not supported`,
      );
    if (errors > 0)
      blockers.push(
        `${errors} error${errors === 1 ? "" : "s"} of the content rules`,
      );
    const state: ReadyState = !written.includes(lang)
      ? "not-written"
      : approval === "stale" || approval === "unmet"
        ? approval
        : approval === "approved"
          ? blockers.length === 0
            ? "ready"
            : "approved"
          : preChecked && lang === model.defaultLanguage
            ? "pre-checked"
            : "draft";
    return {
      lang,
      written: written.includes(lang),
      approval,
      approvedBy: doc.approvals?.[lang]?.by ?? null,
      imageApproved,
      publishable: isPublishable(model, doc, lang),
      state,
      blockers,
    };
  });
  return {
    key: doc.key,
    file: doc.sourceFile,
    templateComplete: missingParts.length === 0,
    verdicts,
    checksClean,
    errors,
    languages,
    ready: languages.every((language) => language.state === "ready"),
  };
}

/** The state of every file of the model. */
export function readinessOfAll(
  model: ContentModel,
  findings: readonly Finding[] = [],
): Readiness[] {
  return allFiles(model).map((doc) => readiness(model, doc, findings));
}

/**
 * The table of files and languages, one line per file, columns aligned:
 * the key, the state in each language, and what stands against the release.
 */
export function statusTable(
  model: ContentModel,
  rows: readonly Readiness[],
): string[] {
  const codes = model.languages.map((language) => language.code);
  const cells = rows.map((row) => [
    row.key,
    ...row.languages.map((language) => language.state),
    [...new Set(row.languages.flatMap((language) => language.blockers))].join(
      "; ",
    ),
  ]);
  const head = ["file", ...codes, "against the release"];
  const widths = head.map((title, i) =>
    Math.max(title.length, ...cells.map((cell) => (cell[i] ?? "").length)),
  );
  const line = (cell: readonly string[]): string =>
    cell
      .map((text, i) =>
        i === cell.length - 1 ? text : text.padEnd(widths[i] ?? 0),
      )
      .join("  ")
      .trimEnd();
  const count = rows.filter((row) => row.ready).length;
  return [
    line(head),
    ...cells.map(line),
    `${count} of ${rows.length} file${rows.length === 1 ? "" : "s"} ready for the release`,
  ];
}
