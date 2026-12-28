// The content rules (docs/PLAN.md, section 8): what they report and what
// they work from. The rules themselves are in the files next to this one
// (content-rules-*.ts); content-rules.ts runs them all.
//
// A rule is a function from a `RuleInput` to a list of findings. It reads
// the model of the loader (content.ts) and nothing else: the source library,
// the passage index, the image files and the date are handed in, so that a
// test can run a rule without a library on disk.
//
// No pantheon, language or kind of relation is named in these files: they
// are data (content/data/).

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { godNamesFromRoot } from "./content-god-names.ts";
import type { GodNames } from "./content-god-names.ts";
import type { ContentModel } from "./content-model.ts";
import { excludedCheckerFromRoot } from "./excluded-text.ts";
import type { ExcludedChecker } from "./excluded-text.ts";
import type { ContentFile, PathSegment } from "./content-schema.ts";
import { pathText } from "./content-walk.ts";
import { readYaml } from "./content-yaml.ts";
import type { YamlSource } from "./content-yaml.ts";
import type { LibraryAccess } from "./content-rules-library.ts";

// ---------------------------------------------------------------------------
// Findings

/** `error` fails the check. `warning` and `note` are printed and do not. */
export type Severity = "error" | "warning" | "note";

/**
 * `draft`: pages are being written; what is merely unfinished is a note.
 * `release`: everything must be complete; what is unfinished is an error.
 * The audit before the release switch is turned on.
 * `after-release`: the site is public and new pages are being written. A file
 * that carries an approval is held to the rules of the release, any other is
 * a draft.
 */
export type Mode = "draft" | "release" | "after-release";

interface RuleDef {
  /** Severity while pages are being written; null: not reported. */
  draft: Severity | null;
  /** Severity for the release; null: not reported. */
  release: Severity | null;
  /** Severity in a file that carries an approval, when that is stricter. */
  approved?: Severity;
  /**
   * True for a rule that says that something is not written or not approved
   * yet. After the release that is a draft, also where the rest of the file
   * is approved: a page approved in one language waits for the next.
   */
  waiting?: true;
  /** What the rule guards, in one line. */
  about: string;
}

/**
 * Every finding the content rules can make: its stable code, how severe it
 * is in each mode, and what it means.
 */
export const RULES = {
  format: {
    draft: "error",
    release: "error",
    about: "a problem of the format check (docs/CONTENT-FORMAT.md)",
  },
  "rules-skipped": {
    draft: "note",
    release: "note",
    about:
      "the format check failed, so the rules below it were not run on the content",
  },
  "reference-pending": {
    draft: "note",
    release: "note",
    about:
      "a reference to a page or entry that does not exist yet; its words are shown as plain text",
  },
  "language-missing": {
    draft: "note",
    release: "error",
    waiting: true,
    about: "a page, entry or plain page is not written in a language",
  },
  "template-missing": {
    draft: "note",
    release: "error",
    about:
      "a part of the page template is neither filled nor marked as not known",
  },
  "citation-volume-unknown": {
    draft: "error",
    release: "error",
    about:
      "the cited volume is in neither the fetch plan nor the source library",
  },
  "citation-volume-source": {
    draft: "error",
    release: "error",
    about: "the cited volume does not serve the cited source",
  },
  "citation-volume-pending": {
    draft: "note",
    release: "error",
    about:
      "the cited volume is planned but not fetched; pages and quotes cannot be checked",
  },
  "citation-volume-unreadable": {
    draft: "error",
    release: "error",
    about: "the stored text of the cited volume cannot be read",
  },
  "citation-page-range": {
    draft: "error",
    release: "error",
    about: "a cited scan page is not in the stored volume",
  },
  "quote-not-found": {
    draft: "error",
    release: "error",
    about: "a quote is not in the stored text of the cited volume",
  },
  "quote-wrong-page": {
    draft: "error",
    release: "error",
    about: "a quote is in the volume, but not on the cited scan page",
  },
  "quote-excluded": {
    draft: "error",
    release: "error",
    about:
      "a quote is taken from a part of a volume that is never quoted, translated or used as evidence",
  },
  "quote-split": {
    draft: "note",
    release: "note",
    about:
      "a quote was accepted across a page break between two cited pages: weaker evidence",
  },
  "quote-split-pages": {
    draft: "error",
    release: "error",
    about:
      "a quote runs over a page break, and the citation does not name both pages",
  },
  "quote-image-marker": {
    draft: "error",
    release: "error",
    about:
      'the "fromImage" mark of a quote and the kind of its volume do not agree',
  },
  "quote-from-image": {
    draft: "note",
    release: "note",
    about:
      "a quote from a volume without recognised text: to be proofread against the page image",
  },
  "shown-language": {
    draft: "error",
    release: "error",
    about:
      "a quote is shown as the words of the edition in a language the volume is not in",
  },
  "shown-page-language": {
    draft: "warning",
    release: "warning",
    about:
      "a quote is shown as the words of the edition, but its page is tagged with another language",
  },
  "shown-ours": {
    draft: "warning",
    release: "warning",
    about:
      "a quote is marked as our own translation into the language its passage is already in",
  },
  "shown-brackets": {
    draft: "warning",
    release: "warning",
    about: "the square brackets of a shown quote do not pair up",
  },
  "shown-lines": {
    draft: "warning",
    release: "warning",
    about:
      "a shown quote has another number of lines than the stored quote it rewrites",
  },
  "shown-length": {
    draft: "warning",
    release: "warning",
    about:
      "a shown quote has clearly more or fewer words than the stored quote it rewrites",
  },
  "shown-words": {
    draft: "warning",
    release: "warning",
    about: "a shown quote differs from the stored quote by more than spelling",
  },
  "shown-differs": {
    draft: "warning",
    release: "warning",
    about:
      "a word of a shown quote is another one than in the stored quote, is missing or was added: a recognition error put right, or a changed word; only the page image can tell",
  },
  "shown-bracketed": {
    draft: "note",
    release: "note",
    about:
      "a shown quote has a word in square brackets, or the mark for words left out: which stored words it stands for",
  },
  "passage-address": {
    draft: "error",
    release: "error",
    about:
      "the passage index puts the cited passage on another scan page or in another volume",
  },
  "passage-form": {
    draft: "warning",
    release: "warning",
    about:
      "the passage of a citation is not an address the passage index can read",
  },
  "passage-unchecked": {
    draft: "note",
    release: "note",
    about:
      "the address of a citation cannot be checked, by the state of the index and not by a fault: its volume has no page index, or its source has no address scheme",
  },
  "passage-check-failed": {
    draft: "error",
    release: "error",
    about:
      "the check of an address against the passage index itself failed: the index is stale, unsealed or unreadable, or the check broke. Nothing is known about the citation until that is repaired",
  },
  "passage-approximate": {
    draft: "note",
    release: "note",
    about:
      "the passage index puts the passage on the cited scan page, but cannot be exact: the numbers of the page are an estimate, the printed numbering breaks there, or the index does not see the passage itself. To be read on the page",
  },
  "passage-not-indexed": {
    draft: "warning",
    release: "warning",
    about:
      "a dictionary headword that the index, which lists only some entries, does not hold, and that the stored text of the cited page does not show: it may be misspelt, and must be confirmed on the page image",
  },
  "exempt-listed": {
    draft: "note",
    release: "note",
    about:
      "a sentence on a page about mythology that carries a reason instead of a citation",
  },
  "exempt-reason": {
    draft: "warning",
    release: "error",
    about: "the reason of an exempt sentence tells the reader nothing",
  },
  "cites-without-quote": {
    draft: "warning",
    release: "warning",
    about:
      "none of the citations of a statement quotes its passage, so the review sheet has no text to show",
  },
  "variant-rank": {
    draft: "error",
    release: "error",
    about: "a variant cites a higher-ranked source than the main version",
  },
  "variant-uncited": {
    draft: "error",
    release: "error",
    about: "a variant cites no source at all",
  },
  "cite-order": {
    draft: "warning",
    release: "warning",
    about: "the citations of a statement are not listed in rank order",
  },
  "approval-stale": {
    draft: "error",
    release: "error",
    about:
      "the approved text, or in the default language the evidence of a citation, changed after the approval",
  },
  "approval-conditions": {
    draft: "error",
    release: "error",
    about:
      "an approval was given by the checks, and one of the conditions of such an approval does not hold",
  },
  "stamp-stale": {
    draft: "warning",
    release: "warning",
    about:
      "the text, or the text a translation was compared with, changed after a checker stamped it",
  },
  "approval-date": {
    draft: "error",
    release: "error",
    about: "an approval or the stamp of a checker is dated in the future",
  },
  "approval-order": {
    draft: "error",
    release: "error",
    about:
      "a language is approved while the language pages are drafted in is not",
  },
  "approval-with": {
    draft: "warning",
    release: "warning",
    about:
      "a glossary entry was approved with a page that does not refer to it",
  },
  "approval-missing": {
    draft: null,
    release: "error",
    waiting: true,
    about: "a file is not approved in a language",
  },
  "verdict-stale": {
    draft: "warning",
    release: "error",
    approved: "error",
    about:
      "a statement changed after the pre-check gave its verdict; an error in an approved file",
  },
  "verdict-not-supported": {
    draft: "warning",
    release: "error",
    approved: "error",
    about:
      'a statement carries the verdict "not-supported"; an error in an approved file',
  },
  "verdict-partly": {
    draft: "warning",
    release: "warning",
    about:
      'a statement carries the verdict "partly", and no flag records why it stands so',
  },
  "verdict-missing": {
    draft: null,
    release: "warning",
    approved: "error",
    about:
      "statements have no verdict of the pre-check; an error in an approved file",
  },
  "flag-open": {
    draft: "note",
    release: "warning",
    about: "a flag is still open",
  },
  "image-alt": {
    draft: "note",
    release: "error",
    waiting: true,
    about: "an image record has no alt text in a language",
  },
  "image-file": {
    draft: "error",
    release: "error",
    about:
      "an image file is empty or is not the kind of image its name says it is",
  },
  "image-ai-uncited": {
    draft: "warning",
    release: "warning",
    about: "an AI-generated image cites no passage for the attributes it shows",
  },
  "image-unused": {
    draft: "note",
    release: "note",
    about: "no page shows this image",
  },
  "image-approval": {
    draft: "warning",
    release: "error",
    waiting: true,
    about:
      "a page is approved in a language in which its image is not, so it cannot be published",
  },
  "name-other-pantheon": {
    draft: "warning",
    release: "warning",
    about:
      "a name of a god of another pantheon, tied to this one by a relation, stands in running text",
  },
  "relation-one-sided": {
    draft: "error",
    release: "error",
    about:
      "a relation to a god with a page is not on that page, and no reason is recorded",
  },
  "relation-status": {
    draft: "error",
    release: "error",
    about:
      "a relation is of the main version on one page and of a variant on the other",
  },
  "relation-other-parent": {
    draft: "error",
    release: "error",
    about:
      "nothing says who the second of the two parents is, or two pages disagree on it",
  },
  "relation-couple": {
    draft: "error",
    release: "error",
    about:
      "one variant gives parents that are no couple: one variant is one version of the family",
  },
  "variant-relative": {
    draft: "error",
    release: "error",
    about:
      "a variant is about a relative, but no relative carries it and no reason is recorded",
  },
  "relative-person": {
    draft: "error",
    release: "error",
    about:
      "a relative has no page, no glossary entry and no entry in the list of people",
  },
  "person-name": {
    draft: "error",
    release: "error",
    about:
      "two people, or a person and a page or entry, share a name, and nothing says that they are two",
  },
  "person-unused": {
    draft: "warning",
    release: "warning",
    about: "no page names a person of the list",
  },
  "glossary-pantheon": {
    draft: "error",
    release: "error",
    about: "a page refers to a glossary entry that does not list its pantheon",
  },
  "quiz-page-unapproved": {
    draft: "warning",
    release: "error",
    approved: "error",
    about:
      "a question leads to a page that is not approved, or not with its image; an error in an approved quiz",
  },
  "quiz-source": {
    draft: "error",
    release: "error",
    about:
      "versions differ on what a question rests on, and the question does not name the source it follows, or names one that the statement does not cite",
  },
  "quiz-source-shared": {
    draft: "warning",
    release: "warning",
    about:
      "the source that a question follows tells another version too, so naming it does not settle the answer: the checker sees that the wording is narrow enough",
  },
  "quiz-answer-position": {
    draft: "warning",
    release: "warning",
    about:
      "the right option stands at the same place in every question of a quiz",
  },
  "names-unreadable": {
    draft: "error",
    release: "error",
    about:
      "the name map (sources/names/) cannot be read, so the names of gods without a page were not looked for",
  },
} as const satisfies Record<string, RuleDef>;

export type RuleCode = keyof typeof RULES;

export interface Finding {
  code: RuleCode;
  severity: Severity;
  /** The file, relative to the project root, with forward slashes. */
  file: string;
  /** Line in the file, from 1, where it is known. */
  line?: number;
  /** The path inside the file, e.g. `summary[2].cites[0]`; empty for the file itself. */
  path: string;
  /** What is wrong and what was expected. */
  message: string;
  /** The volume, when the finding holds for all of it (finding-groups.ts). */
  wholeVolume?: string;
}

/** How severe a finding of a rule is; null when the rule does not report in this mode. */
export function severityOf(
  code: RuleCode,
  mode: Mode,
  approved: boolean = false,
): Severity | null {
  const rule: RuleDef = RULES[code];
  if (approved && rule.approved !== undefined) return rule.approved;
  if (mode !== "after-release") return rule[mode];
  if (rule.waiting === true) return rule.draft ?? "note";
  return approved ? rule.release : rule.draft;
}

/** One line per finding: `severity file:line path: message [code]`. */
export function formatFinding(finding: Finding): string {
  const place =
    finding.line === undefined
      ? finding.file
      : `${finding.file}:${finding.line}`;
  const where = finding.path === "" ? place : `${place} ${finding.path}`;
  return `${finding.severity}: ${where}: ${finding.message} [${finding.code}]`;
}

// ---------------------------------------------------------------------------
// What a rule works from

/** A citation as the passage index is asked about it. */
export interface PassageQuery {
  source: string;
  /** The work of the citation, when it names one. */
  work?: string;
  /** The passage, in the language pages are drafted in. */
  passage: string;
  volume: string;
  /** One cited scan page: the one the question is about. */
  page: number;
  /**
   * Every scan page the citation names, `page` among them: each item of a
   * list of passages must sit on one of them.
   */
  pages: readonly number[];
}

export interface PassageAnswer {
  /**
   * - `ok`: the passage sits on that page. With `approximate`, the index
   *   cannot be exact, and the message says why.
   * - `mismatch`: it sits elsewhere, or part of it does not exist.
   * - `invalid`: the passage is not an address the index can read.
   * - `unchecked`: by the state of the index nothing can be said: the
   *   volume has no page index, or the source no address scheme.
   * - `unlisted`: a dictionary headword that an index of only some entries
   *   does not hold.
   * - `failed`: the check itself failed (a stale or unreadable index, an
   *   error in the comparison). This is not "unchecked": it is a fault.
   */
  status: "ok" | "mismatch" | "invalid" | "unchecked" | "unlisted" | "failed";
  /** With `ok`: the answer is weaker than it looks; it is reported. */
  approximate?: boolean;
  /**
   * With `approximate`: the volume, when its line numbers are an estimate on
   * every page and nothing else is in doubt.
   */
  wholeVolume?: string;
  /** In words; printed with every answer but a plain `ok`. */
  message: string;
}

/** The finding each answer of the passage index becomes; null for a plain `ok`. */
export function passageRule(answer: PassageAnswer): RuleCode | null {
  switch (answer.status) {
    case "ok":
      return answer.approximate === true ? "passage-approximate" : null;
    case "mismatch":
      return "passage-address";
    case "invalid":
      return "passage-form";
    case "unchecked":
      return "passage-unchecked";
    case "unlisted":
      return "passage-not-indexed";
    case "failed":
      return "passage-check-failed";
  }
}

/** Checks the address of a citation against the passage index. */
export type PassageChecker = (query: PassageQuery) => PassageAnswer;

export interface RuleOptions {
  mode: Mode;
  /** The source library: which volumes there are, and their stored text. */
  library: LibraryAccess;
  /** The passage index. Left out: addresses are not checked. */
  passages?: PassageChecker;
  /**
   * The parts of volumes that are never quoted. Default: the data of the
   * root (sources/passages/excluded/).
   */
  excluded?: ExcludedChecker;
  /**
   * The gods and their recorded names. Default: the name map of the root
   * (sources/names/); null where it has none.
   */
  names?: () => GodNames | null;
  /** The project root. Default: the root the model was loaded from. */
  root?: string;
  /**
   * Reads an image file by its path relative to the project root; null when
   * there is none. Default: from the disk, under `root`.
   */
  readImage?: (file: string) => Uint8Array | null;
  /** Today as YYYY-MM-DD. Default: the date of the system clock (UTC). */
  today?: string;
  /**
   * The line of a path of a content file. Default: read from the YAML of the
   * file under `root`.
   */
  locate?: (file: string, path: readonly PathSegment[]) => number | undefined;
}

export interface RuleInput {
  model: ContentModel;
  mode: Mode;
  library: LibraryAccess;
  passages: PassageChecker | null;
  excluded: ExcludedChecker;
  /** Throws a `NamesError` when the name map cannot be read. */
  names: () => GodNames | null;
  readImage: (file: string) => Uint8Array | null;
  today: string;
  locate: (file: string, path: readonly PathSegment[]) => number | undefined;
}

export type Rule = (input: RuleInput) => Finding[];

/** Finds the line of a path in the content files under a root. */
export function yamlLocator(
  root: string,
): (file: string, path: readonly PathSegment[]) => number | undefined {
  const sources = new Map<string, YamlSource>();
  return (file, path) => {
    let source = sources.get(file);
    if (source === undefined) {
      source = readYaml(root, file, []);
      sources.set(file, source);
    }
    return source.locate(path)?.line;
  };
}

/** Fills in what the options leave out. */
export function ruleInput(
  model: ContentModel,
  options: RuleOptions,
): RuleInput {
  const root = options.root ?? model.root;
  return {
    model,
    mode: options.mode,
    library: options.library,
    passages: options.passages ?? null,
    excluded: options.excluded ?? excludedCheckerFromRoot(root),
    names: options.names ?? (() => godNamesFromRoot(root)),
    readImage:
      options.readImage ??
      ((file) => {
        const path = join(root, file);
        return existsSync(path) ? readFileSync(path) : null;
      }),
    today: options.today ?? new Date().toISOString().slice(0, 10),
    locate: options.locate ?? yamlLocator(root),
  };
}

export type AddFinding = (
  code: RuleCode,
  /** The content file the finding is about, or the path of another file. */
  where: ContentFile | string,
  path: readonly PathSegment[],
  message: string,
  /** The volume, when the finding holds for all of it. */
  wholeVolume?: string,
) => void;

/**
 * Collects the findings of one rule. The severity follows from the code, the
 * mode and whether the file carries an approval; a finding the mode does not
 * report is dropped.
 */
export function collector(input: RuleInput): {
  findings: Finding[];
  add: AddFinding;
} {
  const findings: Finding[] = [];
  const add: AddFinding = (code, where, path, message, wholeVolume) => {
    const approved =
      typeof where !== "string" &&
      Object.keys(where.approvals ?? {}).length > 0;
    const severity = severityOf(code, input.mode, approved);
    if (severity === null) return;
    const file = typeof where === "string" ? where : where.sourceFile;
    const finding: Finding = {
      code,
      severity,
      file,
      path: pathText(path),
      message,
    };
    const line =
      typeof where === "string" ? undefined : input.locate(file, path);
    if (line !== undefined) finding.line = line;
    if (wholeVolume !== undefined) finding.wholeVolume = wholeVolume;
    findings.push(finding);
  };
  return { findings, add };
}

/** `"a", "b" and "c"` for notices. */
export function quoted(values: Iterable<string>): string {
  const all = [...values].map((value) => `"${value}"`);
  if (all.length <= 1) return all.join("");
  return `${all.slice(0, -1).join(", ")} and ${all[all.length - 1] ?? ""}`;
}

/** The first words of a text, for notices. */
export function excerpt(text: string, length: number = 60): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length <= length ? line : `${line.slice(0, length - 1)}…`;
}
