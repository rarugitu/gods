// What both kinds of review sheet are built from: the context of a run, the
// statements of a file with their citations and look-ups, the words for
// states and results, and the closing parts of a sheet (approval, legend).
//
// A sheet reports; it never records anything. An approval is recorded by
// tools/content/approve.ts.

import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";

import { parse } from "yaml";

import {
  ContentError,
  approvalConditions,
  approvalState,
  approvalSubject,
  approverWords,
  checkState,
  coversEvidence,
  citables,
  citationParts,
  docByKey,
  fingerprint,
  formatCitation,
  formatProblem,
  hasCoveredEvidence,
  judged,
  stampState,
  stampWords,
  languagesOf,
  localise,
  parseInline,
  parseTarget,
  targetDoc,
} from "./content.ts";
import type {
  CheckState,
  Citable,
  Citation,
  CitationWords,
  ContentFile,
  ContentModel,
  Flag,
  Judged,
  LangMap,
  LoadedGlossaryEntry,
  LoadedImage,
  LocalText,
  Quote,
  RefTarget,
} from "./content.ts";
import { volumeServes } from "./content-rules-citations.ts";
import type { LibraryAccess } from "./content-rules-library.ts";
import type { Volume } from "./library.ts";
import { lookUpQuote, openVolume, scanPage } from "./review-lookup.ts";
import type {
  Library,
  QuoteLookup,
  ScanPage,
  VolumeAccess,
} from "./review-lookup.ts";
import {
  anchor,
  anchorId,
  code,
  escapeMarkdown,
  link,
  table,
} from "./review-markdown.ts";

// ---------------------------------------------------------------------------
// The context of a run

export interface ReviewContext {
  model: ContentModel;
  library: Library;
  /**
   * The way from the folder the sheets are written to, to the project root,
   * with forward slashes: `..` for `<root>/review`.
   */
  rootFromOut: string;
  /** A note for the top of every sheet, e.g. that the content is a sample. */
  notice?: string;
  /** Per glossary entry: the key of the page whose sheet carries it, or null. */
  glossaryHomes: Map<string, string | null>;
  /** The volumes read so far. */
  volumes: Map<string, VolumeAccess>;
  /**
   * The volumes as the content check knows them, for its rule on which
   * volume may be cited for which source. Absent when they cannot be listed.
   */
  volumeList?: LibraryAccess;
}

/** The words a citation is printed with in a language. */
export interface SheetWords extends CitationWords {
  ourTranslation: string;
  /**
   * The language the words are in: the language asked for, or the default
   * language where the site has no interface texts in that language yet.
   * Null when no interface text could be read at all.
   */
  from: string | null;
}

/** Where the site keeps its interface texts, one file per language. */
const INTERFACE_TEXTS = ["src", "i18n"];
/** The repository of this tool: its interface texts serve a root without its own. */
const OWN_ROOT = fileURLToPath(new URL("../../", import.meta.url));
/** Used only when no interface text can be read: the words of this code, like the sheet itself. */
const LAST_RESORT = {
  translatedBy: "trans.",
  ourTranslation: "our translation",
};

const citationWordsCache = new Map<string, SheetWords>();

function wordsByCode(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

function interfaceWords(
  root: string,
  lang: string,
): Omit<SheetWords, "from"> | null {
  for (const base of [root, OWN_ROOT]) {
    const file = join(base, ...INTERFACE_TEXTS, `${lang}.yaml`);
    if (!existsSync(file)) continue;
    try {
      const notes: unknown = (
        parse(readFileSync(file, "utf8")) as { notes?: unknown } | null
      )?.notes;
      if (typeof notes !== "object" || notes === null) continue;
      const { translatedBy, ourTranslation, languages } = notes as Record<
        string,
        unknown
      >;
      if (
        typeof translatedBy === "string" &&
        typeof ourTranslation === "string"
      )
        return {
          translatedBy,
          ourTranslation,
          languages: wordsByCode(languages),
        };
    } catch {
      // A file that cannot be read is the site's fault to report, not the sheet's.
    }
  }
  return null;
}

/**
 * The words for "translated by", "our translation" and the languages of
 * translations in a language. They
 * are interface texts of the site (`src/i18n/<lang>.yaml`, under `notes`),
 * read here so that a sheet prints a citation as the page prints it and the
 * code names no language. `from` says when another language had to serve.
 */
export function citationWords(model: ContentModel, lang: string): SheetWords {
  const key = `${model.root}\n${lang}`;
  let words = citationWordsCache.get(key);
  if (words === undefined) {
    const own = interfaceWords(model.root, lang);
    const fallback =
      own !== null || lang === model.defaultLanguage
        ? null
        : interfaceWords(model.root, model.defaultLanguage);
    words =
      own !== null
        ? { ...own, from: lang }
        : fallback !== null
          ? { ...fallback, from: model.defaultLanguage }
          : { ...LAST_RESORT, from: null };
    citationWordsCache.set(key, words);
  }
  return words;
}

export const ICON = {
  ok: "✅",
  warn: "⚠️",
  fail: "❌",
  unknown: "❔",
} as const;

/** Shown where a text of the language is not there. */
export function gap(languageName: string): string {
  return `${ICON.warn} **no ${escapeMarkdown(languageName)} text**`;
}

/** The names of languages in one language, by its code; null where there are none. */
const displayNames = new Map<string, Intl.DisplayNames | null>();

function namesIn(lang: string): Intl.DisplayNames | null {
  let names = displayNames.get(lang);
  if (names === undefined) {
    try {
      names = new Intl.DisplayNames([lang], {
        type: "language",
        fallback: "none",
      });
    } catch {
      names = null;
    }
    displayNames.set(lang, names);
  }
  return names;
}

/**
 * The name of a language of the site as a sheet prints it. The prose of a
 * sheet is fixed in this code, but no language is named in it: a language is
 * called what the language pages are drafted in calls it (the language of
 * the claim review), and where that gives no name, what the language calls
 * itself in content/data/languages.yaml.
 */
export function languageName(model: ContentModel, lang: string): string {
  let known: string | undefined;
  try {
    known = namesIn(model.defaultLanguage)?.of(lang);
  } catch {
    known = undefined;
  }
  return (
    known ?? model.languages.find((item) => item.code === lang)?.name ?? lang
  );
}

/** The sheet of a file in a language, relative to the folder of the sheets. */
export function sheetPath(doc: ContentFile, lang: string): string {
  switch (doc.fileType) {
    case "god-page":
      return `gods/${doc.pantheon}/${doc.id}.${lang}.md`;
    case "glossary":
      return `glossary/${doc.id}.${lang}.md`;
    case "image":
      return `images/${doc.id}.${lang}.md`;
    case "plain-page":
      return `pages/${doc.id}.${lang}.md`;
    case "quiz":
      return `quizzes/${doc.id}.${lang}.md`;
    case "sources-page":
    case "people":
      return `data/${doc.id}.${lang}.md`;
  }
}

/** A link from one sheet to a file of the project (a path from its root). */
export function linkToFile(
  context: ReviewContext,
  fromSheet: string,
  file: string,
): string {
  const up = posix.relative(posix.dirname(fromSheet), ".");
  return posix.join(up, context.rootFromOut, file);
}

/** A link from one sheet to another, with an anchor in it or without. */
export function linkToSheet(
  fromSheet: string,
  toSheet: string,
  anchorName?: string,
): string {
  const path = posix.relative(posix.dirname(fromSheet), toSheet);
  return anchorName === undefined ? path : `${path}#${anchorName}`;
}

// ---------------------------------------------------------------------------
// Names of things

export function docTitle(doc: ContentFile, lang: string): string {
  switch (doc.fileType) {
    case "god-page":
      return doc.name[lang] ?? doc.id;
    case "glossary":
      return doc.term[lang] ?? doc.id;
    case "image":
      return localise(doc.title, lang) ?? doc.id;
    case "plain-page":
    case "sources-page":
      return doc.title[lang] ?? doc.id;
    case "people":
      return "People without a page";
    case "quiz":
      return `Quiz ${doc.id}`;
  }
}

/** A label of a data file in the language of the sheet's words, with its id. */
function labelOf(
  list: readonly { id: string; label?: LangMap; title?: LangMap }[],
  id: string,
  lang: string,
): string {
  const item = list.find((entry) => entry.id === id);
  return (item?.label ?? item?.title)?.[lang] ?? id;
}

export function domainLabel(
  model: ContentModel,
  id: string,
  lang: string,
): string {
  return labelOf(model.domains, id, lang);
}

export function relationLabel(
  model: ContentModel,
  id: string,
  lang: string,
): string {
  return labelOf(model.relations, id, lang);
}

export function sectionTitle(
  model: ContentModel,
  id: string,
  lang: string,
): string {
  return labelOf(model.sectionKinds, id, lang);
}

export function tagLabel(model: ContentModel, tag: string): string {
  const own = model.languages.find((item) => item.code === tag);
  if (own !== undefined) return own.name;
  return labelOf(model.foreignLanguages, tag, model.defaultLanguage);
}

/** The pantheon a short reference (`[[id|words]]`) is read in. */
export function homePantheon(doc: ContentFile): string | null {
  if (doc.fileType === "god-page") return doc.pantheon;
  if (doc.fileType === "plain-page") return doc.pantheon ?? null;
  return null;
}

function targetKey(target: RefTarget, pantheon: string | null): string {
  switch (target.kind) {
    case "page":
      return `${target.pantheon ?? pantheon ?? "?"}/${target.id}`;
    case "glossary":
      return `glossary:${target.id}`;
    case "plain":
      return `page:${target.id}`;
    case "external":
      return target.url;
  }
}

/**
 * A sentence as the reader will see it, in Markdown: a reference shows its
 * words underlined with its target after it, foreign words stand in italics
 * with their language tag, a title in italics.
 */
export function sentence(
  context: ReviewContext,
  doc: ContentFile,
  text: string,
  lang: string,
): string {
  const { model } = context;
  const pantheon = homePantheon(doc);
  let out = "";
  for (const node of parseInline(text).nodes) {
    const words = escapeMarkdown(node.text);
    if (node.type === "text") {
      out += words;
    } else if (node.type === "em") {
      out += `<em>${words}</em>`;
    } else if (node.type === "foreign") {
      out += `<em>${words}</em><sup>${escapeMarkdown(node.lang)}</sup>`;
    } else if (node.target.kind === "external") {
      out += link(words, node.target.url);
    } else {
      const key = escapeMarkdown(targetKey(node.target, pantheon));
      const target = targetDoc(model, node.target, pantheon);
      if (target === undefined) {
        out += `${words}<sup>→ ${key}, no page yet</sup>`;
      } else if (!languagesOf(model, target).includes(lang)) {
        out += `${words}<sup>→ ${key}, not in ${escapeMarkdown(languageName(model, lang))} yet</sup>`;
      } else {
        out += `<ins>${words}</ins><sup>→ ${key}</sup>`;
      }
    }
  }
  return out;
}

/** The targets of the references and the tags of the foreign words of a sentence. */
export function marksOf(text: string, pantheon: string | null): string[] {
  const marks: string[] = [];
  for (const node of parseInline(text).nodes) {
    if (node.type === "ref")
      marks.push(`link to ${targetKey(node.target, pantheon)}`);
    else if (node.type === "foreign") marks.push(`words in ${node.lang}`);
    else if (node.type === "em") marks.push("a title in italics");
  }
  return marks.sort();
}

// ---------------------------------------------------------------------------
// States

export function approvalText(
  model: ContentModel,
  doc: ContentFile,
  lang: string,
): string {
  const approval = doc.approvals?.[lang];
  const state = approvalState(model, doc, lang);
  if (approval === undefined || state === "none") return "not approved";
  const given = `approved ${approverWords(approval.by)} on ${approval.date}`;
  if (state === "approved") return given;
  if (state === "unmet") {
    return `${ICON.warn} **approval does not hold**: ${given}, but ${escapeMarkdown(approvalConditions(model, doc, lang).join("; "))}`;
  }
  return `${ICON.warn} **approval stale**: ${given}, but ${staleWords(doc, lang)}`;
}

/**
 * Whether the check of this very text is recorded: the stamp of the checker,
 * who read everything a reader of the language sees, the parts without a
 * verdict included.
 */
export function stampText(doc: ContentFile, lang: string): string {
  const mark = stampState(doc, lang) === "current" ? ICON.ok : ICON.warn;
  return `${mark} ${escapeMarkdown(stampWords(doc, lang))}`;
}

/** The line under "Needs attention" for an approval that does not count; null when there is none. */
export function approvalFault(
  model: ContentModel,
  doc: ContentFile,
  lang: string,
  /** Which file, where a sheet shows several: ` (key)`, or nothing. */
  which: string,
): string | null {
  const approval = doc.approvals?.[lang];
  if (approval === undefined) return null;
  const given = `approved ${approverWords(approval.by)} on ${approval.date}`;
  switch (approvalState(model, doc, lang)) {
    case "stale":
      return `${ICON.warn} **Approval stale**${which}: ${given}, but ${staleWords(doc, lang)}. The change is checked, and the file approved again.`;
    case "unmet":
      return `${ICON.warn} **Approval does not hold**${which}: ${given}, but ${escapeMarkdown(approvalConditions(model, doc, lang).join("; "))}.`;
    default:
      return null;
  }
}

/** What happened to an approval that no longer matches: "the text has changed since". */
export function staleWords(doc: ContentFile, lang: string): string {
  return `the ${approvalSubject(doc, lang)} has changed since`;
}

export interface VerdictCounts {
  /** Statements that can carry a verdict. */
  total: number;
  supported: number;
  partly: number;
  notSupported: number;
  none: number;
  stale: number;
}

/** True for what the pre-check gives a verdict on: a question, and everything with citations but a name form. */
export function takesVerdict(citable: Judged): boolean {
  return (
    citable.kind === "question" ||
    (citable.kind !== "name" && citable.item.cites !== undefined)
  );
}

export function verdictCounts(
  model: ContentModel,
  doc: ContentFile,
): VerdictCounts {
  const counts: VerdictCounts = {
    total: 0,
    supported: 0,
    partly: 0,
    notSupported: 0,
    none: 0,
    stale: 0,
  };
  for (const citable of judged(doc)) {
    if (citable.kind === "name") continue;
    const check = citable.item.check;
    if (check === undefined) {
      if (!takesVerdict(citable)) continue;
      counts.total += 1;
      counts.none += 1;
      continue;
    }
    counts.total += 1;
    if (check.verdict === "supported") counts.supported += 1;
    else if (check.verdict === "partly") counts.partly += 1;
    else counts.notSupported += 1;
    if (checkState(model, citable) === "stale") counts.stale += 1;
  }
  return counts;
}

/**
 * The state of a file in a language, in words: not written, draft,
 * pre-checked (the default language only), approved and by whom, approval
 * stale, approval not holding.
 */
export function stateText(
  model: ContentModel,
  doc: ContentFile,
  lang: string,
): string {
  if (!languagesOf(model, doc).includes(lang)) return "not written yet";
  if (approvalState(model, doc, lang) !== "none")
    return approvalText(model, doc, lang);
  if (lang !== model.defaultLanguage || doc.fileType === "image") {
    return "written, not approved";
  }
  const counts = verdictCounts(model, doc);
  if (counts.total === 0) return "draft, not approved";
  if (counts.none === 0 && counts.stale === 0) {
    return "pre-checked, not approved";
  }
  if (counts.none === counts.total) return "draft: the pre-check has not run";
  return "draft: the pre-check is not complete";
}

/** The state of a file in every language of the site, on one line. */
export function statesLine(model: ContentModel, doc: ContentFile): string {
  return model.languages
    .map(
      (language) =>
        `${escapeMarkdown(languageName(model, language.code))}: ${stateText(model, doc, language.code)}`,
    )
    .join(" · ");
}

// ---------------------------------------------------------------------------
// Citations and look-ups

export interface QuoteView {
  quote: Quote;
  lookup: QuoteLookup;
}

export interface CiteView {
  cite: Citation;
  /** Null for a source the sources list does not have. */
  rank: number | null;
  group: string | null;
  ourTranslation: boolean;
  access: VolumeAccess;
  pages: ScanPage[];
  /** False when the volume is not a scan of the cited source. */
  servesSource: boolean;
  quotes: QuoteView[];
}

function volumeOf(context: ReviewContext, id: string): VolumeAccess {
  let access = context.volumes.get(id);
  if (access === undefined) {
    access = openVolume(context.library, id);
    context.volumes.set(id, access);
  }
  return access;
}

/**
 * Whether the volume may be cited for the source: the rule of the content
 * check (`volumeServes`), so that the sheet warns where the check fails and
 * nowhere else. A source without volumes of its own (the notes of an
 * edition, an original text) is cited from the volumes of other sources.
 */
function servesSource(
  context: ReviewContext,
  volume: Volume,
  cite: Citation,
): boolean {
  const info = context.volumeList?.volume(cite.volume);
  if (context.volumeList === undefined || info === undefined) {
    return volume.meta.sources.includes(cite.source);
  }
  return (
    volumeServes(context.model, context.volumeList, info, cite.source) === null
  );
}

export function citeView(context: ReviewContext, cite: Citation): CiteView {
  const source = context.model.sources.find((item) => item.id === cite.source);
  const group = context.model.sourceGroups.find(
    (item) => item.id === source?.group,
  );
  const access = volumeOf(context, cite.volume);
  return {
    cite,
    rank: source?.rank ?? null,
    group: source?.group ?? null,
    ourTranslation: group?.ourTranslation === true,
    access,
    pages: cite.pages.map((index) => scanPage(access, index)),
    servesSource:
      access.volume === null || servesSource(context, access.volume, cite),
    quotes: (cite.quotes ?? []).map((quote) => ({
      quote,
      lookup: lookUpQuote(
        access,
        quote.text,
        quote.page === undefined ? cite.pages : [quote.page],
        quote.fromImage === true,
      ),
    })),
  };
}

/**
 * A citation as the site prints it in a language, in Markdown: author,
 * title, work and passage, the translator, and the mark of our own
 * translation. Falls back to the bare ids for a source without an entry.
 */
export function printedCitation(
  model: ContentModel,
  cite: Citation,
  lang: string,
): string {
  const words = citationWords(model, lang);
  const passage = localise(cite.passage, lang);
  try {
    const parts = citationParts(model, cite, lang);
    const escaped = {
      ...parts,
      // Plain spaces: a sheet is searched and compared as text, where a
      // no-break space is a difference that nobody sees.
      passage: escapeMarkdown(parts.passage.replaceAll("\u00a0", " ")),
    };
    if (parts.author !== undefined)
      escaped.author = escapeMarkdown(parts.author);
    if (parts.title !== undefined) escaped.title = escapeMarkdown(parts.title);
    if (parts.work !== undefined) escaped.work = escapeMarkdown(parts.work);
    if (parts.translator !== undefined) {
      escaped.translator = escapeMarkdown(parts.translator);
    }
    if (passage === undefined) {
      escaped.passage = `${ICON.warn} **no passage in this language**`;
    }
    return formatCitation(
      escaped,
      {
        translatedBy: escapeMarkdown(words.translatedBy),
        languages: Object.fromEntries(
          Object.entries(words.languages ?? {}).map(([code, word]) => [
            code,
            escapeMarkdown(word),
          ]),
        ),
      },
      parts.ourTranslation ? escapeMarkdown(words.ourTranslation) : undefined,
    );
  } catch (error) {
    if (!(error instanceof ContentError)) throw error;
    return `${ICON.warn} source ${code(cite.source)} has no entry in the data files: ${escapeMarkdown(passage ?? "")}`;
  }
}

function pageWords(page: ScanPage): string {
  const number = `scan page ${page.index}`;
  const linked =
    page.link === null
      ? number
      : page.link.exact
        ? link(number, page.link.url)
        : `${number} (${link("open the scan", page.link.url)} and go to the page)`;
  if (!page.exists) return linked;
  const printed =
    page.printed === null ? "" : ` (printed ${escapeMarkdown(page.printed)})`;
  return `${linked}${printed}`;
}

/** Source, rank, group, volume and scan pages of a citation, on one line. */
export function citationFacts(view: CiteView): string {
  const facts = [
    `source ${code(view.cite.source)}`,
    view.rank === null
      ? `${ICON.warn} not in the sources list`
      : `rank ${view.rank}`,
  ];
  if (view.group !== null) facts.push(`group ${escapeMarkdown(view.group)}`);
  facts.push(`volume ${code(view.cite.volume)}`);
  facts.push(view.pages.map(pageWords).join(", "));
  return facts.join(" · ");
}

/** What is wrong with the volume or the pages of a citation; empty when nothing is. */
export function citationFaults(view: CiteView): string[] {
  const faults: string[] = [];
  if (view.access.volume === null) {
    faults.push(
      escapeMarkdown(view.access.error ?? "The volume cannot be read."),
    );
    return faults;
  }
  if (!view.servesSource) {
    faults.push(
      `Volume ${code(view.cite.volume)} is not a scan of source ${code(view.cite.source)} (it serves ${view.access.volume.meta.sources.map(code).join(", ")})`,
    );
  }
  const strays = [
    ...new Set(
      (view.cite.quotes ?? [])
        .map((quote) => quote.page)
        .filter((page) => page !== undefined)
        .filter((page) => !view.cite.pages.includes(page)),
    ),
  ];
  if (strays.length > 0) {
    faults.push(
      `A quote is placed on scan page ${strays.join(", ")}, which is not among the pages of the citation (${view.cite.pages.join(", ")})`,
    );
  }
  const absent = view.pages.filter((page) => !page.exists);
  if (absent.length > 0) {
    faults.push(
      `Volume ${code(view.cite.volume)} has no scan page ${absent.map((page) => page.index).join(", ")}`,
    );
  }
  return faults;
}

function pageLinks(view: CiteView, indexes: readonly number[]): string {
  return indexes
    .map((index) => pageWords(scanPage(view.access, index)))
    .join(", ");
}

export type Level = "ok" | "warn" | "fail" | "unknown";

/** The result of one look-up, in words, with how serious it is. */
export function lookupWords(
  view: CiteView,
  lookup: QuoteLookup,
): { level: Level; words: string } {
  const detail =
    lookup.detail === undefined ? "" : ` ${escapeMarkdown(lookup.detail)}.`;
  switch (lookup.state) {
    case "cited-page":
      return {
        level: lookup.detail === undefined ? "ok" : "warn",
        words: `Found word for word on scan page ${lookup.pages.join(", ")}.${detail}`,
      };
    case "elsewhere":
      return {
        level: "warn",
        words: `Found on ${pageLinks(view, lookup.pages)}, **not on the cited page**.${detail}`,
      };
    case "split":
      return {
        level: "warn",
        words: `Found only **across a page break** (${pageLinks(view, lookup.pages)}${lookup.onCitedPage === true ? "" : "; **the citation does not name both pages**"}): weaker evidence. A quote that runs over a page break is cited as two quotes.${detail}`,
      };
    case "not-found":
      return {
        level: "fail",
        words: `**Not found** in the stored text of ${code(view.cite.volume)}.${detail}`,
      };
    case "from-image":
      return {
        level: "unknown",
        words:
          "**Read from the page image**: the scan has no recognised text, so no script can find these words. To be proofread against the image.",
      };
    case "unchecked":
      return {
        level: "unknown",
        words: `**Could not be checked**:${detail === "" ? " no reason given." : detail}`,
      };
  }
}

// ---------------------------------------------------------------------------
// Statements

export interface Reason {
  /** Lower comes first. */
  order: number;
  /** Markdown, one line. */
  words: string;
}

export interface StatementView {
  doc: ContentFile;
  citable: Citable;
  /** The id of its anchor on the sheet. */
  anchor: string;
  /** The part of the page it stands in, in words. */
  where: string;
  /** The verdict's state: current, stale or none. */
  check: CheckState;
  cites: CiteView[];
}

/**
 * The anchor of a statement: unique on a sheet that carries several files.
 *
 * An id holds no double hyphen, so a double hyphen divides the parts: the
 * claim `domain-trials` (`st-domain-trials`) and the domain `trials`
 * (`st--domain-trials`) do not meet, nor do the entry `mock` with the claim
 * `mountain-1` and the entry `mock-mountain` with the claim `1`.
 */
export function statementAnchor(doc: ContentFile, citable: Citable): string {
  const named = citable.kind === "name" || citable.kind === "domain";
  const part = named ? `-${anchorId(citable.ref)}` : citable.ref;
  return doc.fileType === "glossary" ? `g-${doc.id}--${part}` : `st-${part}`;
}

export function whereWords(
  model: ContentModel,
  doc: ContentFile,
  citable: Citable,
  lang: string,
): string {
  if (doc.fileType === "glossary") {
    return `Glossary entry: ${docTitle(doc, lang)}`;
  }
  const [part = "", id = ""] = citable.where.split(":");
  let words: string;
  switch (part) {
    case "summary":
      words = "Summary";
      break;
    case "myth": {
      const myth =
        doc.fileType === "god-page"
          ? doc.myths?.find((item) => item.id === id)
          : undefined;
      words = `Myth: ${myth?.title[lang] ?? id}`;
      break;
    }
    case "variant": {
      const variant =
        doc.fileType === "god-page"
          ? doc.variants?.find((item) => item.id === id)
          : undefined;
      words = `Variant: ${variant?.title?.[lang] ?? id}`;
      break;
    }
    case "section":
      words = sectionTitle(model, id, lang);
      break;
    case "claims":
      words = "Text";
      break;
    case "body":
      words = "Text";
      break;
    case "domains":
      words = "Domains";
      break;
    case "symbols":
      words = "Symbols";
      break;
    case "relatives":
      words = "Relatives";
      break;
    case "names":
      words = "Names";
      break;
    default:
      words = citable.where;
  }
  return words;
}

export function statementViews(
  context: ReviewContext,
  doc: ContentFile,
  lang: string,
): StatementView[] {
  return citables(doc).map((citable) => ({
    doc,
    citable,
    anchor: statementAnchor(doc, citable),
    where: whereWords(context.model, doc, citable, lang),
    check: checkState(context.model, citable),
    cites: (citable.item.cites ?? []).map((cite) => citeView(context, cite)),
  }));
}

/** What a statement says, as the reader sees it, in Markdown. */
export function statementWords(
  context: ReviewContext,
  view: StatementView,
  lang: string,
): string {
  const { model } = context;
  const citable = view.citable;
  const missing = gap(languageName(model, lang));
  switch (citable.kind) {
    case "claim": {
      const text = citable.item.text[lang];
      return text === undefined
        ? missing
        : sentence(context, view.doc, text, lang);
    }
    case "domain":
      return `Domain: ${escapeMarkdown(domainLabel(model, citable.item.domain, lang))}`;
    case "symbol": {
      const name = citable.item.name[lang];
      return `Symbol: ${name === undefined ? missing : escapeMarkdown(name)}${refNote(context, view.doc, citable.item.ref, lang)}`;
    }
    case "relative": {
      const name = citable.item.name[lang];
      const kind = escapeMarkdown(
        relationLabel(model, citable.item.kind, lang),
      );
      const other = citable.item.otherParent;
      return `${kind}: ${name === undefined ? missing : escapeMarkdown(name)}${refNote(context, view.doc, citable.item.ref, lang)}${other === undefined ? "" : ` · otherParent: ${code(other)}`}`;
    }
    case "name":
      return `${citable.ref === "original" ? "Original form" : "Other spelling"}: ${nameForm(model, citable.item)}`;
  }
}

/** A name form with its language: Τέστος (grc, and the label of that tag). */
export function nameForm(
  model: ContentModel,
  form: { text: string; lang: string },
): string {
  return `${escapeMarkdown(form.text)} (${code(form.lang)}, ${escapeMarkdown(tagLabel(model, form.lang))})`;
}

/** Where the reference of a relative or a symbol leads, as a small note. */
function refNote(
  context: ReviewContext,
  doc: ContentFile,
  ref: string | undefined,
  lang: string,
): string {
  if (ref === undefined) return "";
  const target = parseTarget(ref);
  if (typeof target === "string") return "";
  const pantheon = homePantheon(doc);
  const key = escapeMarkdown(targetKey(target, pantheon));
  const found = targetDoc(context.model, target, pantheon);
  if (found === undefined) return `<sup>→ ${key}, no page yet</sup>`;
  if (!languagesOf(context.model, found).includes(lang)) {
    return `<sup>→ ${key}, not in ${escapeMarkdown(languageName(context.model, lang))} yet</sup>`;
  }
  return `<sup>→ ${key}</sup>`;
}

/** The flags of a statement or a file that a sheet in `lang` shows. */
export function flagsFor(
  flags: readonly Flag[] | undefined,
  lang: string,
  defaultLanguage: string,
): Flag[] {
  return (flags ?? []).filter((flag) =>
    lang === defaultLanguage
      ? flag.lang === undefined || flag.lang === lang
      : flag.lang === lang,
  );
}

export function flagWords(flag: Flag): string {
  const who = [flag.by, flag.date]
    .filter((part) => part !== undefined)
    .map(escapeMarkdown)
    .join(", ");
  const note = escapeMarkdown(flag.note).replace(/\n+/g, " ");
  if (flag.status === "open") {
    return `${ICON.warn} **Open flag** (${who}): ${note}`;
  }
  const answer =
    flag.answer === undefined
      ? ""
      : ` **Answer:** ${escapeMarkdown(flag.answer).replace(/\n+/g, " ")}`;
  return `**Flag, answered** (${who}): ${note}${answer}`;
}

export function statementFlags(citable: Citable): Flag[] {
  return citable.kind === "name" ? [] : (citable.item.flags ?? []);
}

/** The quotes of a statement's citations whose look-up is not a plain success. */
export function lookupReasons(view: StatementView): Reason[] {
  const reasons: Reason[] = [];
  for (const cite of view.cites) {
    for (const fault of citationFaults(cite)) {
      reasons.push({ order: 40, words: `${ICON.warn} ${fault}` });
    }
    for (const quote of cite.quotes) {
      const { level, words } = lookupWords(cite, quote.lookup);
      if (level === "ok") continue;
      reasons.push({
        order: level === "fail" ? 30 : 35,
        words: `${ICON[level]} Quote: ${words}`,
      });
    }
  }
  return reasons;
}

// ---------------------------------------------------------------------------
// The glossary entries and the image of a page

/** The glossary entries a file refers to, in the order of their first mention. */
export function glossaryRefs(model: ContentModel, doc: ContentFile): string[] {
  const ids: string[] = [];
  const add = (target: RefTarget | string): void => {
    if (typeof target === "string" || target.kind !== "glossary") return;
    if (!ids.includes(target.id)) ids.push(target.id);
  };
  for (const citable of citables(doc)) {
    if (
      (citable.kind === "relative" || citable.kind === "symbol") &&
      citable.item.ref !== undefined
    ) {
      add(parseTarget(citable.item.ref));
    }
    if (citable.kind !== "claim") continue;
    const text = citable.item.text[model.defaultLanguage];
    if (text === undefined) continue;
    for (const node of parseInline(text).nodes) {
      if (node.type === "ref") add(node.target);
    }
  }
  return ids;
}

/**
 * Decides, for every glossary entry, the page whose sheet carries it: the
 * page it was approved with; or else the first page that refers to it and is
 * not approved yet in the default language; or else the first page that
 * refers to it. Pages are taken in the order of their pantheons, then by id,
 * and plain pages after them. Null: no page refers to the entry.
 */
export function glossaryHomes(model: ContentModel): Map<string, string | null> {
  const order = new Map(model.pantheons.map((item) => [item.id, item.order]));
  const byId = (a: { id: string }, b: { id: string }): number =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  const pages: ContentFile[] = [
    ...[...model.gods.values()].sort(
      (a, b) =>
        (order.get(a.pantheon) ?? 0) - (order.get(b.pantheon) ?? 0) ||
        byId(a, b),
    ),
    ...[...model.plainPages.values()].sort(byId),
  ];
  const users = new Map<string, ContentFile[]>();
  for (const page of pages) {
    for (const id of glossaryRefs(model, page)) {
      users.set(id, [...(users.get(id) ?? []), page]);
    }
  }
  const homes = new Map<string, string | null>();
  for (const entry of model.glossary.values()) {
    const approvedWith = model.languages
      .map((language) => entry.approvals?.[language.code]?.with)
      .find((key) => key !== undefined && docByKey(model, key) !== undefined);
    const referring = users.get(entry.id) ?? [];
    const open = referring.find(
      (page) =>
        approvalState(model, page, model.defaultLanguage) !== "approved",
    );
    homes.set(entry.id, approvedWith ?? open?.key ?? referring[0]?.key ?? null);
  }
  return homes;
}

/** The glossary entries whose review belongs to the sheet of this file. */
export function carriedEntries(
  context: ReviewContext,
  doc: ContentFile,
): LoadedGlossaryEntry[] {
  return [...context.model.glossary.values()].filter(
    (entry) => context.glossaryHomes.get(entry.id) === doc.key,
  );
}

/** The image a page shows, when its record exists. */
export function imageOf(
  model: ContentModel,
  doc: ContentFile,
): LoadedImage | undefined {
  if (doc.fileType === "image") return doc;
  if (doc.fileType !== "god-page" || doc.image === undefined) return undefined;
  return model.images.get(doc.image);
}

// ---------------------------------------------------------------------------
// Parts every sheet has

export const GENERATED_NOTE =
  "<!-- Generated by tools/content/review-sheet.ts. Do not edit: the next run overwrites this file. -->";

/** The notice of a run as a block for the top of a sheet. */
export function noticeBlock(context: ReviewContext): string[] {
  if (context.notice === undefined || context.notice.trim() === "") return [];
  return [
    "> [!IMPORTANT]",
    ...context.notice
      .trim()
      .split("\n")
      .map((line) => `> ${escapeMarkdown(line.trim())}`),
    "",
  ];
}

/** The problems the format check reports for a file. */
export function formatProblems(
  model: ContentModel,
  doc: ContentFile,
): string[] {
  return model.problems
    .filter((problem) => problem.file === doc.sourceFile)
    .map(formatProblem);
}

/** A local text in a language, escaped, or the gap mark. */
export function localWords(
  model: ContentModel,
  value: LangMap | LocalText | undefined,
  lang: string,
): string {
  const text = localise(value, lang);
  return text === undefined
    ? gap(languageName(model, lang))
    : escapeMarkdown(text).replace(/\n+/g, " ");
}

/**
 * What an approval of what this sheet shows covers, in words. The
 * fingerprint of the language of the claim review covers the evidence of
 * every citation as well as the text; that of any other language covers what
 * its readers see, because its review is of language and name forms.
 */
function coverageWords(
  model: ContentModel,
  docs: readonly ContentFile[],
  lang: string,
): string[] {
  const name = escapeMarkdown(languageName(model, lang));
  const seen =
    "the names, the sentences, the citations and the quotes the page shows";
  if (docs.some((doc) => hasCoveredEvidence(doc, lang))) {
    return [
      `An approval stores the fingerprint below. A fingerprint is computed from what a reader of the ${name} page sees (${seen}) and from the evidence each statement was checked against, as both stand on this sheet: for every citation the volume, the scan pages and every quoted passage word for word. So the approval belongs to this text and to these passages, and to no others: if a word of the text or of a quoted passage changes afterwards, or a citation is moved to another volume or scan page, the fingerprint no longer matches, the approval counts as stale and the build fails until the change is checked and approved again.`,
      "",
      "The fingerprint does not cover the checker's verdicts and the flags: they are notes on the text, not part of it. They are guarded another way: an approved file must carry a verdict that still belongs to its statement on every statement with citations, and the content check fails where one is missing, stale or *not supported*. An approval by the checks asks for more, and counts only while every verdict is *supported*, no flag is open and the stamp of the checker belongs to this very text. The stamp stands for all that has no verdict of its own: titles, names, shown quotes, the order of the page. A new verdict alone never renews an approval: after a change to the text or to a passage it is given anew.",
      "",
    ];
  }
  const plain = [
    `An approval stores the fingerprint below. A fingerprint is computed from what a reader of the ${name} page sees: ${seen}, as they stand on this sheet. So the approval belongs to this text and to no other: if a word of it changes afterwards, the fingerprint no longer matches, the approval counts as stale and the build fails until the change is checked and approved again.`,
    "",
  ];
  // The claim review of files that cite nothing: there is no evidence.
  if (docs.some((doc) => coversEvidence(doc, lang))) return plain;
  const base = escapeMarkdown(languageName(model, model.defaultLanguage));
  return [
    ...plain,
    `This review covers language and name forms only, so this fingerprint does not cover the evidence: the volume and the scan pages of a citation, and the stored passages that the ${name} page does not print. Those belong to the approval of the ${base} text, which is given claim by claim against the passages and goes stale when one of them changes; the ${name} approval then waits until the ${base} text is approved again. The stamp of the language check also names the ${base} text the translation was compared with: when a word of that text changes, or the stored words of a quote that the ${name} page shows, the ${name} text is checked again.`,
    "",
  ];
}

/**
 * The closing section "Approval": how a file is approved, the fingerprints an
 * approval of what this sheet shows would store, and what an approval by the
 * checks still lacks.
 */
export function approvalSection(
  context: ReviewContext,
  docs: readonly ContentFile[],
  lang: string,
  rootOption: string,
): string[] {
  const { model } = context;
  const name = languageName(model, lang);
  const main = docs[0];
  const rows = docs.map((doc) => {
    const written = languagesOf(model, doc).includes(lang);
    const withPage =
      doc.fileType === "glossary" && main !== undefined && main !== doc
        ? `<br>recorded with ${code(`with: ${main.key}`)}`
        : "";
    return [
      code(doc.key),
      code(lang),
      written
        ? `${code(fingerprint(doc, lang))}${withPage}`
        : `${ICON.warn} not written in ${escapeMarkdown(name)} yet: nothing to approve`,
      stateText(model, doc, lang),
      written ? stampText(doc, lang) : "–",
    ];
  });
  const lacking = docs
    .filter((doc) => approvalState(model, doc, lang) !== "approved")
    .map((doc) => ({ doc, faults: approvalConditions(model, doc, lang) }));
  const key = main?.key ?? "<file key>";
  return [
    `## ${anchor("approval")}Approval`,
    "",
    "**The owner does not review each page.** By the owner's decision of 2026-12-24 a text or an image counts as approved once a separate checker has read it as it is, has found every statement supported and has stamped it, and all checks pass. An approval says who gave it: `by: checks` or `by: owner`. This sheet records nothing. It is the readable record of what was checked.",
    "",
    `The conditions are checked, and the approval is recorded, by ${code(`node tools/content/approve.ts${rootOption} ${key} ${lang}`)}, for each file on its own. The tool refuses while one condition does not hold, and it never writes an approval in the owner's name.`,
    "",
    ...coverageWords(model, docs, lang),
    ...table(
      [
        "File",
        "Language",
        "Fingerprint an approval would record",
        "Now",
        "Check of this very text",
      ],
      rows,
    ),
    "",
    ...(lacking.length === 0
      ? []
      : [
          "What an approval by the checks still lacks:",
          "",
          ...lacking.map(
            ({ doc, faults }) =>
              `- ${code(doc.key)}: ${faults.length === 0 ? "nothing that the file itself shows, only the record; the tool runs the content check first" : escapeMarkdown(faults.join("; "))}`,
          ),
          "",
        ]),
    `To verify a fingerprint: ${code(`node tools/content/validate.ts${rootOption} --fingerprint ${key} ${lang}`)} prints it from the content file.`,
    "",
  ];
}

/** The closing section "Legend". */
export function legendSection(
  model: ContentModel,
  kind: "claims" | "language",
  lang: string,
): string[] {
  const groups = model.sourceGroups
    .map(
      (group) =>
        `${escapeMarkdown(group.id)}: ${escapeMarkdown(group.label[model.defaultLanguage] ?? group.id)}`,
    )
    .join("; ");
  const lines = [
    `## ${anchor("legend")}Legend`,
    "",
    `- ${ICON.ok} in order · ${ICON.warn} look at this · ${ICON.fail} failing · ${ICON.unknown} not known or not checked. Every mark comes with its words.`,
    "- <ins>Underlined words</ins><sup>→ target</sup> are a link on the site; the small text names the page or glossary entry it leads to. Words with a target but no underline are plain words on the site for now, because the page they would lead to is not there yet.",
    "- <em>Italic words</em><sup>la</sup> are words in another language, marked with their language tag. Italics without a tag are the title of a work.",
    "- **Scan page** is the position of a page in the scan, counted from 0; its link opens the scan at that page. **Printed** is the page number the scan library records for it, which can be wrong: the scan page is the reliable address.",
  ];
  if (kind === "claims") {
    lines.push(
      `- **Rank** is the position of the source in the sources list (\`docs/SOURCES.md\`): 1 has the most authority. **Groups**: ${groups}.`,
      "- **Checker** is the pre-check by a fresh agent that saw only the statement and its passages: *supported* (the passage says all of it), *partly* (some of it, or less strongly), *not supported*. A verdict is **stale** when the sentence, a citation or a quoted passage changed after it was given.",
      "- A quoted passage is shown word for word as the library's text of the scan has it, recognition errors included. The look-up under it searched that text again when this sheet was made.",
      "- **Exempt**: a sentence that says nothing about mythology and so carries a reason instead of a citation.",
    );
  } else {
    lines.push(
      "- **Stored** is a quote word for word as the library's text of the scan has it, recognition errors included. **Shown** is what the page prints. Where the two differ, the differing words are in **bold** on both sides.",
      `- A quote from a listed ${escapeMarkdown(languageName(model, lang))} printing is shown in modern spelling, with a changed name in square brackets. A quote marked **our translation** was translated for this site and is marked as ours on the page.`,
    );
  }
  lines.push("");
  return lines;
}
