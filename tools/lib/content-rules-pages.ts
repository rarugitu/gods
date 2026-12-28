// The rules about whole files (docs/PLAN.md, section 8; docs/PRD.md,
// sections 7, 9 and 10): languages, the page template, sentences without a
// citation, the rank of the sources of the main version, approvals and
// verdicts against the text, flags, and image records.

import {
  approvalConditions,
  approvalState,
  approvalSubject,
  approverWords,
  stampState,
  stampWords,
} from "./content-approvals.ts";
import {
  allFiles,
  bestRank,
  checkState,
  docByKey,
  missingLanguages,
  rankOf,
  templateStatus,
  variantStatements,
  variantTargets,
} from "./content-model.ts";
import { fingerprint } from "./content-fingerprint.ts";
import { judged } from "./content-quiz.ts";
import { parseInline, parseTarget } from "./content-inline.ts";
import type { RefTarget } from "./content-inline.ts";
import type { ContentModel } from "./content-model.ts";
import type {
  Approval,
  Citation,
  ContentFile,
  GlossaryApproval,
  Judged,
  LoadedGodPage,
  LoadedImage,
} from "./content-schema.ts";
import {
  citableText,
  citables,
  citeLists,
  claimLists,
  textSites,
} from "./content-walk.ts";
import { collector, excerpt, quoted } from "./content-rules-core.ts";
import type { Finding, RuleInput } from "./content-rules-core.ts";

// ---------------------------------------------------------------------------
// Languages and the page template

/** Every page, entry and plain page is written in every language of the site. */
export function languageRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const { model } = input;
  for (const doc of allFiles(model)) {
    const missing = missingLanguages(model, doc);
    if (missing.length === 0) continue;
    if (doc.fileType === "image") {
      add(
        "image-alt",
        doc,
        ["alt"],
        `the image has no alt text in ${quoted(missing)}: every image has its alt text in every language of the site (${model.languages.map((language) => language.code).join(", ")})`,
      );
    } else {
      add(
        "language-missing",
        doc,
        [],
        `not written in ${quoted(missing)} yet: every page exists in every language of the site (${model.languages.map((language) => language.code).join(", ")})`,
      );
    }
  }
  return findings;
}

/** A reference to a page that does not exist yet is listed, so that a mistyped id shows. */
export function pendingRules(input: RuleInput): Finding[] {
  const { findings } = collector(input);
  for (const pending of input.model.pending) {
    const finding: Finding = {
      code: "reference-pending",
      severity: "note",
      file: pending.file,
      path: pending.path,
      message: `"${pending.target}" does not exist yet; "${pending.text}" is shown as plain words`,
    };
    if (pending.line !== undefined) finding.line = pending.line;
    findings.push(finding);
  }
  return findings;
}

/** Every part of the page template is filled or marked as not known from the sources. */
export function templateRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  for (const page of input.model.gods.values()) {
    const missing = templateStatus(input.model, page)
      .filter((part) => part.state === "missing")
      .map((part) => part.field);
    if (missing.length > 0) {
      add(
        "template-missing",
        page,
        [],
        `the page template lacks ${quoted(missing)}: fill each part, or list it in "notKnown" when the listed sources say nothing about it`,
      );
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Sentences and their citations

/** True for a file whose sentences are statements about mythology. */
function aboutMythology(doc: ContentFile): boolean {
  return (
    doc.fileType === "god-page" ||
    doc.fileType === "glossary" ||
    doc.fileType === "people" ||
    (doc.fileType === "plain-page" && doc.subject === "mythology")
  );
}

/** The fewest letters a reason for an exemption may have. */
const REASON_LETTERS = 4;
/** Words that stand where a reason was meant to be written later. */
const REASON_PLACEHOLDERS: readonly string[] = [
  "todo",
  "tbd",
  "fixme",
  "none",
  "reason",
  "exempt",
  "later",
];

/** True when a reason for an exemption tells the reader nothing. */
export function emptyReason(reason: string): boolean {
  const bare = reason.toLowerCase().replace(/[^\p{L}]/gu, "");
  return bare.length < REASON_LETTERS || REASON_PLACEHOLDERS.includes(bare);
}

/**
 * Every sentence about mythology has a citation. The format check demands
 * `cites` or `exempt`; here every exempt sentence is listed,
 * a reason that says nothing is refused, and a statement none of whose
 * citations quotes its passage is pointed out.
 */
export function claimRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const { model } = input;
  for (const doc of allFiles(model)) {
    if (aboutMythology(doc)) {
      for (const list of claimLists(doc)) {
        list.claims.forEach((claim, i) => {
          if (claim.exempt === undefined) return;
          const path = [...list.path, i, "exempt"];
          const sentence =
            claim.text[model.defaultLanguage] ??
            Object.values(claim.text)[0] ??
            "";
          add(
            "exempt-listed",
            doc,
            path,
            `"${claim.id}" has no citation, for the reason "${claim.exempt}": "${excerpt(sentence, 100)}"`,
          );
          if (emptyReason(claim.exempt)) {
            add(
              "exempt-reason",
              doc,
              path,
              `the reason "${claim.exempt}" says nothing: say in a few words why the sentence "${claim.id}" states nothing about mythology, so that the checker can judge it`,
            );
          }
        });
      }
    }
    for (const citable of citables(doc)) {
      const cites = citable.item.cites;
      if (cites === undefined) continue;
      if (cites.every((cite) => cite.quotes === undefined)) {
        add(
          "cites-without-quote",
          doc,
          [...citable.path, "cites"],
          `${cites.length === 1 ? "the citation" : `none of the ${cites.length} citations`} of "${citable.ref}" quotes ${cites.length === 1 ? "no" : "a"} passage: give at least one quote, so that the review sheet can show the passage next to the statement`,
        );
      }
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Ranks

function bestSource(
  input: RuleInput,
  cites: readonly Citation[],
): { source: string; rank: number } | null {
  const best = bestRank(input.model, cites);
  if (best === null) return null;
  const cite = cites.find((item) => rankOf(input.model, item.source) === best);
  return cite === undefined ? null : { source: cite.source, rank: best };
}

/**
 * Where versions differ, the main version cites the highest-ranked source:
 * the best rank among the citations of what a variant differs from is at
 * least as good as the best rank among the variant's own citations. Within
 * one statement, citations are listed in rank order.
 */
export function rankRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const { model } = input;
  for (const page of model.gods.values()) {
    (page.variants ?? []).forEach((variant, i) => {
      const path = ["variants", i];
      const targets = variantTargets(page, variant);
      const main = bestSource(
        input,
        targets.flatMap((citable) => citable.item.cites ?? []),
      );
      const own = bestSource(
        input,
        variantStatements(page, variant).flatMap(
          (citable) => citable.item.cites ?? [],
        ),
      );
      if (own === null) {
        add(
          "variant-uncited",
          page,
          path,
          `the variant "${variant.id}" cites no source: every other version is cited`,
        );
        return;
      }
      const mainName = `the main version ("${variant.of}")`;
      if (main === null) {
        add(
          "variant-rank",
          page,
          path,
          `${mainName} cites no source, while the variant "${variant.id}" cites "${own.source}" (rank ${own.rank}): the highest-ranked source gives the main version`,
        );
      } else if (main.rank > own.rank) {
        add(
          "variant-rank",
          page,
          path,
          `${mainName} rests on "${main.source}" (rank ${main.rank}), but the variant "${variant.id}" cites "${own.source}" (rank ${own.rank}), which ranks higher: the highest-ranked source gives the main version, and the others follow as variants`,
        );
      }
    });
  }
  for (const doc of allFiles(model)) {
    for (const list of citeLists(doc)) {
      list.cites.forEach((cite, i) => {
        const previous = list.cites[i - 1];
        if (previous === undefined) return;
        const rank = rankOf(model, cite.source);
        const before = rankOf(model, previous.source);
        if (rank !== undefined && before !== undefined && rank < before) {
          add(
            "cite-order",
            doc,
            [...list.path, i],
            `"${cite.source}" (rank ${rank}) is listed after "${previous.source}" (rank ${before}): the citations of a statement are listed in rank order, the highest-ranked source first`,
          );
        }
      });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Approvals

function dayAfter(date: string): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

/** The key of the file a reference points to; null for an outside address. */
export function keyOfTarget(
  target: RefTarget,
  pantheon: string,
): string | null {
  switch (target.kind) {
    case "glossary":
      return `glossary:${target.id}`;
    case "plain":
      return `page:${target.id}`;
    case "page":
      return `${target.pantheon ?? pantheon}/${target.id}`;
    case "external":
      return null;
  }
}

/** True when a page refers to a key in a sentence, as a relative or as a symbol. */
export function refersTo(page: LoadedGodPage, key: string): boolean {
  for (const named of [...(page.relatives ?? []), ...(page.symbols ?? [])]) {
    if (named.ref === undefined) continue;
    const target = parseTarget(named.ref);
    if (
      typeof target !== "string" &&
      keyOfTarget(target, page.pantheon) === key
    )
      return true;
  }
  for (const site of textSites(page)) {
    if (!site.rich || typeof site.value === "string") continue;
    for (const text of Object.values(site.value)) {
      for (const node of parseInline(text).nodes) {
        if (
          node.type === "ref" &&
          keyOfTarget(node.target, page.pantheon) === key
        )
          return true;
      }
    }
  }
  return false;
}

/**
 * Every approval matches the current text and, in the language pages are
 * drafted in, the evidence of the citations it was checked against. An
 * approval whose fingerprint no longer matches is an error until the file
 * is approved again, and so is an approval by the checks while one of its
 * conditions does not hold. An approval is not dated in the future, a language other than the one pages are drafted
 * in is approved only after that one, and in release mode every file is
 * approved in every language.
 */
export function approvalRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const { model } = input;
  // An approval given late in the evening may carry the date of a time zone
  // ahead of UTC, so the day after today is not yet "the future".
  const limit = dayAfter(input.today);
  for (const doc of allFiles(model)) {
    const approvals: Record<string, Approval | GlossaryApproval> =
      doc.approvals ?? {};
    for (const [code, approval] of Object.entries(approvals)) {
      const path = ["approvals", code];
      if (approvalState(model, doc, code) === "stale") {
        add(
          "approval-stale",
          doc,
          path,
          `approved text changed: the approval ${approverWords(approval.by)} of ${approval.date} in "${code}" was given for ${approval.fingerprint.slice(0, 19)}…, and the ${approvalSubject(doc, code)} now gives ${fingerprint(doc, code).slice(0, 19)}…; have the change checked, then approve again (node tools/content/approve.ts ${doc.key} ${code})`,
        );
      }
      if (approval.by === "checks") {
        const unmet = approvalConditions(model, doc, code);
        if (unmet.length > 0) {
          add(
            "approval-conditions",
            doc,
            path,
            `approved by the checks in "${code}", but the conditions do not hold: ${unmet.join("; ")}. Such an approval counts only while they all do`,
          );
        }
      }
      if (approval.date > limit) {
        add(
          "approval-date",
          doc,
          [...path, "date"],
          `the approval in "${code}" is dated ${approval.date}, which is after today (${input.today}): an approval is recorded on the day it is given`,
        );
      }
      if (
        code !== model.defaultLanguage &&
        approvalState(model, doc, model.defaultLanguage) !== "approved"
      ) {
        const state = approvalState(model, doc, model.defaultLanguage);
        add(
          "approval-order",
          doc,
          path,
          `approved in "${code}", but ${state === "stale" ? `the "${model.defaultLanguage}" ${approvalSubject(doc, model.defaultLanguage)} changed after its approval` : state === "unmet" ? `the approval in "${model.defaultLanguage}" does not hold` : `not approved in "${model.defaultLanguage}"`}: a translation is made from the approved "${model.defaultLanguage}" text, and approved after it`,
        );
      }
      if ("with" in approval) {
        const page = docByKey(model, approval.with);
        if (
          page !== undefined &&
          page.fileType === "god-page" &&
          !refersTo(page, doc.key)
        ) {
          add(
            "approval-with",
            doc,
            [...path, "with"],
            `the entry was approved in "${code}" with "${approval.with}", but that page does not refer to "${doc.key}": name the page that first needed the entry`,
          );
        }
      }
    }
    for (const [code, stamp] of Object.entries(doc.checked ?? {})) {
      const path = ["checked", code];
      const state = stampState(doc, code);
      if (state === "stale" || state === "outdated") {
        add(
          "stamp-stale",
          doc,
          path,
          `${stampWords(doc, code)}: a checker reads it again and stamps it anew (node tools/content/stamp.ts ${doc.key} ${code})`,
        );
      }
      if (stamp.date > limit) {
        add(
          "approval-date",
          doc,
          [...path, "date"],
          `the stamp of the checker in "${code}" is dated ${stamp.date}, which is after today (${input.today})`,
        );
      }
    }
    const unapproved = model.languages
      .map((language) => language.code)
      .filter((code) => approvalState(model, doc, code) === "none");
    if (unapproved.length > 0) {
      add(
        "approval-missing",
        doc,
        [],
        `not approved in ${quoted(unapproved)}: for the release every file is approved in every language`,
      );
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Verdicts and flags

/** True for what the pre-check must judge: a statement with citations, or a question. */
export function needsVerdict(item: Judged): boolean {
  return (
    item.kind === "question" ||
    (item.kind !== "name" && item.item.cites !== undefined)
  );
}

/** The statements of a file, or the questions of a quiz, that the pre-check gives a verdict on. */
export function checkedStatements(doc: ContentFile): Judged[] {
  return judged(doc).filter(needsVerdict);
}

export interface VerdictCount {
  /** Statements that carry citations. */
  total: number;
  /** Statements with a verdict that still belongs to their text. */
  current: number;
  stale: number;
  missing: number;
  /** Statements whose verdict is "not-supported", stale or not. */
  notSupported: number;
}

export function verdictCount(
  model: ContentModel,
  doc: ContentFile,
): VerdictCount {
  const count: VerdictCount = {
    total: 0,
    current: 0,
    stale: 0,
    missing: 0,
    notSupported: 0,
  };
  for (const citable of checkedStatements(doc)) {
    count.total += 1;
    const state = checkState(model, citable);
    if (state === "none") count.missing += 1;
    else if (state === "stale") count.stale += 1;
    else count.current += 1;
    if (
      citable.kind !== "name" &&
      citable.item.check?.verdict === "not-supported"
    )
      count.notSupported += 1;
  }
  return count;
}

/**
 * The verdicts of the pre-check belong to the text as it is. A verdict whose
 * statement changed is a warning while the page is written, and an error in
 * a file that carries an approval; so is the verdict "not-supported". A
 * statement with citations and no verdict is not reported while the page is
 * written, and is an error in a file that carries an approval: a page is
 * approved when the pre-check has compared every statement with its
 * passages, and taking a verdict out must not be a way to hide a stale one.
 */
export function verdictRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const { model } = input;
  for (const doc of allFiles(model)) {
    const unchecked: string[] = [];
    for (const citable of judged(doc)) {
      if (citable.kind === "name") continue;
      const check = citable.item.check;
      if (check === undefined) {
        if (needsVerdict(citable)) unchecked.push(citable.ref);
        continue;
      }
      const path = [...citable.path, "check"];
      const words = citableText(citable, model.defaultLanguage) ?? "";
      if (checkState(model, citable) === "stale") {
        add(
          "verdict-stale",
          doc,
          path,
          `"${citable.ref}" changed after the pre-check of ${check.date} gave the verdict "${check.verdict}" ("${excerpt(words)}"): ${citable.kind === "question" ? "the question, or a statement it rests on" : "the statement, a citation or a quote"} is no longer what was checked; check it again`,
        );
      }
      if (check.verdict === "not-supported") {
        add(
          "verdict-not-supported",
          doc,
          path,
          `the pre-check found "${citable.ref}" not supported by its passages${check.note === undefined ? "" : ` (${excerpt(check.note, 100)})`}: correct the statement or take it out; no such claim is left on a page`,
        );
      }
      if (
        check.verdict === "partly" &&
        (citable.item.flags ?? []).length === 0
      ) {
        add(
          "verdict-partly",
          doc,
          path,
          `the pre-check found "${citable.ref}" only partly supported${check.note === undefined ? "" : ` (${excerpt(check.note, 100)})`}: correct the statement until it is supported, or take it out; no flag makes it pass`,
        );
      }
    }
    if (unchecked.length > 0) {
      const approved = Object.keys(doc.approvals ?? {}).length > 0;
      const quiz = doc.fileType === "quiz";
      const what = quiz ? "question" : "statement that carries citations";
      add(
        "verdict-missing",
        doc,
        [],
        `${unchecked.length} of ${checkedStatements(doc).length} ${quiz ? "questions" : "statements"} have no verdict of the pre-check (${unchecked.slice(0, 8).join(", ")}${unchecked.length > 8 ? ", …" : ""}): ${approved ? `an approved file has a current verdict on every ${what}; run the pre-check on them` : `a ${quiz ? "quiz" : "page"} is pre-checked before it is approved`}`,
      );
    }
  }
  return findings;
}

/** Open flags are listed: each is a question that is not settled yet. */
export function flagRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  for (const doc of allFiles(input.model)) {
    (doc.flags ?? []).forEach((flag, i) => {
      if (flag.status === "open") {
        add(
          "flag-open",
          doc,
          ["flags", i],
          `open flag on the file: ${excerpt(flag.note, 120)}`,
        );
      }
    });
    for (const citable of judged(doc)) {
      if (citable.kind === "name") continue;
      (citable.item.flags ?? []).forEach((flag, i) => {
        if (flag.status === "open") {
          add(
            "flag-open",
            doc,
            [...citable.path, "flags", i],
            `open flag on "${citable.ref}": ${excerpt(flag.note, 120)}`,
          );
        }
      });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Images

/** The folder of a content file, with its last slash. */
function folderOf(file: string): string {
  return file.slice(0, file.lastIndexOf("/") + 1);
}

function ascii(bytes: Uint8Array, from: number, to: number): string {
  return String.fromCharCode(...bytes.subarray(from, to));
}

/** What is wrong with the content of an image file, judged by its first bytes; null when it fits its name. */
export function imageFileFault(name: string, bytes: Uint8Array): string | null {
  if (bytes.length === 0) return "the file is empty";
  const extension = name.slice(name.lastIndexOf(".") + 1);
  const starts = (...values: number[]): boolean =>
    values.every((value, i) => bytes[i] === value);
  switch (extension) {
    case "png":
      return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
        ? null
        : "the file is not a PNG image";
    case "jpg":
    case "jpeg":
      return starts(0xff, 0xd8, 0xff) ? null : "the file is not a JPEG image";
    case "webp":
      return ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP"
        ? null
        : "the file is not a WebP image";
    case "avif":
      return ascii(bytes, 4, 8) === "ftyp" &&
        /avif|avis/.test(ascii(bytes, 8, 32))
        ? null
        : "the file is not an AVIF image";
    case "svg":
      return /<svg[\s>]/.test(new TextDecoder().decode(bytes.subarray(0, 4096)))
        ? null
        : 'the file is not an SVG image (no "<svg" near its start)';
    default:
      return null;
  }
}

function pagesShowing(input: RuleInput, image: LoadedImage): LoadedGodPage[] {
  return [...input.model.gods.values()].filter(
    (page) => page.image === image.id,
  );
}

/**
 * Every image has an origin, a licence and alt text in every language. The
 * format check demands the record (title, creator, date, licence from the
 * data file, credit, origin and institution, or the AI record) and the file
 * next to it; `languageRules` demands the alt text in every language. Here:
 * the file is the kind of image its name says, an AI image cites what it
 * shows, and a page is approved only in languages its image is approved in.
 */
export function imageRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const { model } = input;
  for (const image of model.images.values()) {
    const bytes = input.readImage(`${folderOf(image.sourceFile)}${image.file}`);
    if (bytes !== null) {
      const fault = imageFileFault(image.file, bytes);
      if (fault !== null) {
        add(
          "image-file",
          image,
          ["file"],
          `"${image.file}": ${fault}; the record needs the image itself next to it`,
        );
      }
    }
    if (image.aiGenerated && image.ai?.cites === undefined) {
      add(
        "image-ai-uncited",
        image,
        ["ai"],
        "the AI-generated image cites no passage: an AI image shows only attributes described in the listed sources, so cite the passages that describe them",
      );
    }
    if (pagesShowing(input, image).length === 0) {
      add("image-unused", image, [], "no page shows this image");
    }
  }
  for (const page of model.gods.values()) {
    if (page.image === undefined) continue;
    const image = model.images.get(page.image);
    if (image === undefined) continue;
    for (const language of model.languages) {
      if (
        approvalState(model, page, language.code) === "approved" &&
        approvalState(model, image, language.code) !== "approved"
      ) {
        add(
          "image-approval",
          page,
          ["image"],
          `the page is approved in "${language.code}", but its image "${image.id}" is ${approvalState(model, image, language.code) === "stale" ? "changed since its approval" : "not approved"} in "${language.code}": the page cannot be published in "${language.code}" until the image is approved`,
        );
      }
    }
  }
  return findings;
}
