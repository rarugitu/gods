// Approvals (docs/CONTENT-FORMAT.md, section 10): whether the approval that a
// file carries in a language counts, and whether a checker has stamped the
// text as it is.
//
// An approval says who gave it (`by`). One by the owner counts while its
// fingerprint matches. One by the checks counts only while its conditions
// hold as well (`approvalConditions`): it stands for nothing but them, so it
// falls with them. It never means that the owner read the text.
//
// There is one question, `approvalState`, and it is always asked with the
// model: the site, the content check and the tools cannot then judge an
// approval by different conditions.

import {
  checkFingerprint,
  coversEvidence,
  fingerprint,
  textFingerprint,
} from "./content-fingerprint.ts";
import { docByKey, templateStatus } from "./content-model.ts";
import type { ContentModel } from "./content-model.ts";
import { carriesQuizStatements, filesOfQuiz, judged } from "./content-quiz.ts";
import type {
  Approver,
  ContentFile,
  Flag,
  LoadedImage,
  LoadedQuiz,
} from "./content-schema.ts";
import { citeLists, textSites } from "./content-walk.ts";

/**
 * `approved`: recorded, and what the approval was given for has not changed
 * since. `stale`: recorded, but it has changed: the text or, in the default
 * language of the site, the evidence of a citation (`approvalSubject`).
 * `unmet`: recorded by the checks for the text as it is, but one of the
 * conditions of such an approval does not hold (`approvalConditions`). Only
 * `approved` counts.
 */
export type ApprovalState = "approved" | "stale" | "unmet" | "none";

export function approvalState(
  model: ContentModel,
  doc: ContentFile,
  lang: string,
): ApprovalState {
  const approval = doc.approvals?.[lang];
  if (approval === undefined) return "none";
  if (approval.fingerprint !== fingerprint(doc, lang)) return "stale";
  if (
    approval.by === "checks" &&
    approvalConditions(model, doc, lang).length > 0
  ) {
    return "unmet";
  }
  return "approved";
}

/** True when an approval is recorded for this language and counts. */
export function isApproved(
  model: ContentModel,
  doc: ContentFile,
  lang: string,
): boolean {
  return approvalState(model, doc, lang) === "approved";
}

/**
 * True when a file may appear on the public site in a language: it is
 * approved, and so is the image a god or group page shows, and so is every
 * file that a quiz leads to.
 */
export function isPublishable(
  model: ContentModel,
  doc: ContentFile,
  lang: string,
): boolean {
  if (!isApproved(model, doc, lang)) return false;
  if (doc.fileType === "god-page" && doc.image !== undefined) {
    const image = model.images.get(doc.image);
    if (image === undefined || !isApproved(model, image, lang)) return false;
  }
  return (
    doc.fileType !== "quiz" || unapprovedFiles(model, doc, lang).length === 0
  );
}

/**
 * The files a quiz leads to that may not appear on the public site in a
 * language. A key that no question can rest on, such as that of a quiz, is one
 * of them; the format check reports it.
 */
export function unapprovedFiles(
  model: ContentModel,
  quiz: LoadedQuiz,
  lang: string,
): string[] {
  return filesOfQuiz(quiz).filter((key) => {
    const doc = docByKey(model, key);
    return (
      doc === undefined ||
      !carriesQuizStatements(doc) ||
      !isPublishable(model, doc, lang)
    );
  });
}

/** The `isVisible` of the public build: only what is approved may be linked to. */
export function publicVisibility(
  model: ContentModel,
): (doc: ContentFile, lang: string) => boolean {
  return (doc, lang) => isPublishable(model, doc, lang);
}

/** Who gave an approval, in words: "by the owner", "by the checks". */
export function approverWords(by: Approver): string {
  return `by the ${by}`;
}

/**
 * True when an approval of a file in a language is given for evidence too:
 * the language is the default one, and the file carries a citation.
 */
export function hasCoveredEvidence(doc: ContentFile, lang: string): boolean {
  return (
    coversEvidence(doc, lang) &&
    citeLists(doc).some((list) => list.cites.length > 0)
  );
}

/**
 * What an approval of a file in a language is given for, in words for a
 * message ("the … changed after its approval"): the text; for an image the
 * record and its file; and in the default language of the site, where every
 * claim is checked against its passages, also the evidence of the citations
 * (the volume, the scan pages and the stored quotes).
 */
export function approvalSubject(doc: ContentFile, lang: string): string {
  const evidence = hasCoveredEvidence(doc, lang);
  if (doc.fileType === "image") {
    return evidence
      ? "record, its image file or the evidence of its citations"
      : "record or its image file";
  }
  return evidence ? "text or the evidence of its citations" : "text";
}

// ---------------------------------------------------------------------------
// The conditions of an approval by the checks

/** The first names of a list, for a message. */
function named(refs: readonly string[]): string {
  const first = refs.slice(0, 8).join(", ");
  return refs.length > 8 ? `${first}, …` : first;
}

/**
 * What the pre-check still owes. Every statement needs a current verdict
 * "supported": what carries citations, and also a sentence without one (an
 * exempt sentence, a sentence about the site itself). Nobody else reads
 * those before they are approved, so that no citation is no way past the
 * checker.
 */
function verdictFaults(doc: ContentFile): string[] {
  const missing: string[] = [];
  const stale: string[] = [];
  const partly: string[] = [];
  const notSupported: string[] = [];
  for (const citable of judged(doc)) {
    if (citable.kind === "name") continue;
    const check = citable.item.check;
    if (check === undefined) missing.push(citable.ref);
    else if (
      check.fingerprint !== checkFingerprint(citable, doc.defaultLanguage)
    )
      stale.push(citable.ref);
    else if (check.verdict === "partly") partly.push(citable.ref);
    else if (check.verdict === "not-supported") notSupported.push(citable.ref);
  }
  const faults: string[] = [];
  if (missing.length > 0) faults.push(`no verdict on ${named(missing)}`);
  if (stale.length > 0) {
    faults.push(`changed since the verdict was given: ${named(stale)}`);
  }
  if (partly.length > 0) {
    faults.push(`only partly supported: ${named(partly)}`);
  }
  if (notSupported.length > 0) {
    faults.push(`not supported: ${named(notSupported)}`);
  }
  return faults;
}

/**
 * The open flags that stand against a language: those about its text, and
 * those that name no language, because they doubt the statement itself.
 */
function flagFaults(doc: ContentFile, lang: string): string[] {
  const open = (flags: readonly Flag[] | undefined): boolean =>
    (flags ?? []).some(
      (flag) =>
        flag.status === "open" &&
        (flag.lang === undefined || flag.lang === lang),
    );
  const refs: string[] = [];
  if (open(doc.flags)) refs.push("the file");
  for (const citable of judged(doc)) {
    if (citable.kind !== "name" && open(citable.item.flags)) {
      refs.push(citable.ref);
    }
  }
  return refs.length === 0 ? [] : [`open flag on ${named(refs)}`];
}

/** What the record of an image lacks. */
function imageFaults(image: LoadedImage): string[] {
  if (image.aiGenerated) {
    return [
      "the image is AI-generated: its record has no origin that a check could rely on, so the owner decides about it",
    ];
  }
  const faults: string[] = [];
  if (image.origin === undefined) faults.push("the record has no origin");
  if (image.institution === undefined) {
    faults.push("the record does not name the institution");
  }
  if (image.fileSha256 === null) faults.push("the image file is missing");
  return faults;
}

/** The texts a file lacks in a language. */
function textFaults(doc: ContentFile, lang: string): string[] {
  const gaps = textSites(doc).filter(
    (site) => typeof site.value !== "string" && site.value[lang] === undefined,
  ).length;
  return gaps === 0
    ? []
    : [`${gaps} text${gaps === 1 ? "" : "s"} missing in "${lang}"`];
}

/**
 * What the stamp of a checker says of the text as it is now. `current`: a
 * checker has read this very text and, for a translation, compared it with
 * the text in the default language as it is. `stale`: the text has changed
 * since. `outdated`: the translation has not, but the text it was compared
 * with has.
 */
export type StampState = "current" | "stale" | "outdated" | "none";

export function stampState(doc: ContentFile, lang: string): StampState {
  const stamp = doc.checked?.[lang];
  if (stamp === undefined) return "none";
  if (stamp.fingerprint !== fingerprint(doc, lang)) return "stale";
  if (lang !== doc.defaultLanguage && stamp.of !== textFingerprint(doc, lang)) {
    return "outdated";
  }
  return "current";
}

/** The state of a stamp in words, without the file: for notices and sheets. */
export function stampWords(doc: ContentFile, lang: string): string {
  const date = doc.checked?.[lang]?.date ?? "";
  switch (stampState(doc, lang)) {
    case "current":
      return `a checker read this very text on ${date}`;
    case "stale":
      return `the text has changed since a checker read it on ${date}`;
    case "outdated":
      return `the "${doc.defaultLanguage}" text, or a stored quote that the "${lang}" text shows, has changed since a checker compared the two on ${date}`;
    case "none":
      return "no checker has stamped this text";
  }
}

/**
 * What keeps a checker from stamping a file in a language: a text is
 * missing, a flag is open or, in the default language, a statement has no
 * current verdict "supported".
 */
export function stampConditions(doc: ContentFile, lang: string): string[] {
  return [
    ...textFaults(doc, lang),
    ...(lang === doc.defaultLanguage ? verdictFaults(doc) : []),
    ...flagFaults(doc, lang),
  ];
}

/**
 * The conditions of an approval by the checks that a file does not meet in a
 * language, in words; empty when they all hold.
 *
 * - The file holds every text of the language.
 * - No flag is open about the language or about a statement itself.
 * - In the default language: every statement has a current verdict
 *   "supported".
 * - The stamp of a checker is on the text as it is; on a translation, also
 *   on the text in the default language as it is.
 * - In any other language: the text in the default language is approved.
 * - An image: the record is complete.
 * - A god or group page: every part of the page template is filled or marked
 *   as not known.
 * - A quiz: every file its questions are about or rest on is approved in the
 *   language, with its image.
 */
export function approvalConditions(
  model: ContentModel,
  doc: ContentFile,
  lang: string,
): string[] {
  const faults = stampConditions(doc, lang);
  if (stampState(doc, lang) !== "current") faults.push(stampWords(doc, lang));
  if (lang !== doc.defaultLanguage) {
    const state = approvalState(model, doc, doc.defaultLanguage);
    if (state !== "approved") {
      faults.push(
        state === "none"
          ? `not approved in "${doc.defaultLanguage}"`
          : `the approval in "${doc.defaultLanguage}" no longer counts`,
      );
    }
  }
  if (doc.fileType === "image") faults.push(...imageFaults(doc));
  if (doc.fileType === "god-page") {
    const missing = templateStatus(model, doc)
      .filter((part) => part.state === "missing")
      .map((part) => part.field);
    if (missing.length > 0) {
      faults.push(`parts of the page template missing: ${missing.join(", ")}`);
    }
  }
  if (doc.fileType === "quiz") {
    const files = unapprovedFiles(model, doc, lang);
    if (files.length > 0) {
      faults.push(
        `the questions lead to what is not approved in "${lang}": ${named(files)}`,
      );
    }
  }
  return faults;
}
