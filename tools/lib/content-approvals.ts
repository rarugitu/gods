// Approvals (docs/CONTENT-FORMAT.md, section 10): whether the approval that a
// file carries in a language counts.
//
// An approval says who gave it (`by`). One by the owner counts while its
// fingerprint matches. One by the checks counts only while its conditions
// hold as well (`unmetConditions`): it stands for nothing but them, so it
// falls with them. It never means that the owner read the text.
//
// Everything here is answered from one file alone. What an approval by the
// checks asks of the model too (the page template) is in content-model.ts
// (`approvalConditions`).

import {
  checkFingerprint,
  coversEvidence,
  fingerprint,
} from "./content-fingerprint.ts";
import type {
  Approver,
  ContentDoc,
  Flag,
  LoadedImage,
} from "./content-schema.ts";
import { citables, citeLists, textSites } from "./content-walk.ts";

/**
 * `approved`: recorded, and what the approval was given for has not changed
 * since. `stale`: recorded, but it has changed: the text or, in the default
 * language of the site, the evidence of a citation (`approvalSubject`).
 * `unmet`: recorded by the checks for the text as it is, but one of the
 * conditions of such an approval does not hold (`unmetConditions`). Only
 * `approved` counts.
 */
export type ApprovalState = "approved" | "stale" | "unmet" | "none";

export function approvalState(doc: ContentDoc, lang: string): ApprovalState {
  const approval = doc.approvals?.[lang];
  if (approval === undefined) return "none";
  if (approval.fingerprint !== fingerprint(doc, lang)) return "stale";
  if (approval.by === "checks" && unmetConditions(doc, lang).length > 0) {
    return "unmet";
  }
  return "approved";
}

/** True when an approval is recorded for this language and counts. */
export function isApproved(doc: ContentDoc, lang: string): boolean {
  return approvalState(doc, lang) === "approved";
}

/** Who gave an approval, in words: "by the owner", "by the checks". */
export function approverWords(by: Approver): string {
  return `by the ${by}`;
}

/**
 * True when an approval of a file in a language is given for evidence too:
 * the language is the default one, and the file carries a citation.
 */
export function hasCoveredEvidence(doc: ContentDoc, lang: string): boolean {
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
export function approvalSubject(doc: ContentDoc, lang: string): string {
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
function verdictFaults(doc: ContentDoc): string[] {
  const missing: string[] = [];
  const stale: string[] = [];
  const partly: string[] = [];
  const notSupported: string[] = [];
  for (const citable of citables(doc)) {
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
function flagFaults(doc: ContentDoc, lang: string): string[] {
  const open = (flags: readonly Flag[] | undefined): boolean =>
    (flags ?? []).some(
      (flag) =>
        flag.status === "open" &&
        (flag.lang === undefined || flag.lang === lang),
    );
  const refs: string[] = [];
  if (open(doc.flags)) refs.push("the file");
  for (const citable of citables(doc)) {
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

/**
 * The conditions of an approval by the checks that a file does not meet in a
 * language, in words; empty when they all hold.
 *
 * - The file holds every text of the language.
 * - No flag is open about the language or about a statement itself.
 * - An image: the record is complete.
 * - In the default language: every statement has a current verdict
 *   "supported".
 * - In any other language: the text in the default language is approved.
 */
export function unmetConditions(doc: ContentDoc, lang: string): string[] {
  const faults: string[] = [];
  const gaps = textSites(doc).filter(
    (site) => typeof site.value !== "string" && site.value[lang] === undefined,
  ).length;
  if (gaps > 0) {
    faults.push(`${gaps} text${gaps === 1 ? "" : "s"} missing in "${lang}"`);
  }
  if (lang === doc.defaultLanguage) {
    faults.push(...verdictFaults(doc));
  } else {
    const state = approvalState(doc, doc.defaultLanguage);
    if (state !== "approved") {
      faults.push(
        state === "none"
          ? `not approved in "${doc.defaultLanguage}"`
          : `the approval in "${doc.defaultLanguage}" no longer counts`,
      );
    }
  }
  faults.push(...flagFaults(doc, lang));
  if (doc.fileType === "image") faults.push(...imageFaults(doc));
  return faults;
}
