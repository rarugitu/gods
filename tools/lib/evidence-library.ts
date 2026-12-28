// The evidence files against the source library: step 1 of the content
// chain (docs/PLAN.md, section 7), "every passage is found in the library".
//
// - the volume of a passage serves the source of the file, and its scan
//   pages are in the stored volume;
// - every quote stands word for word on its page;
// - the address of the passage agrees with the passage index, and so does
//   the address of an original text read beside it.
//
// Nothing is compared here by a rule of its own. The quote is looked up by
// `locateQuote` of the content rules (the `findQuote` of the library, with
// its normalisation and its strictness), the volume is judged by their
// `volumeServes`, and the address is checked by the bridge of the content
// rules to the passage index (content-rules-passages.ts), whose answers
// become the same findings with the same severities.
//
// No pantheon, language or source is named in this file: they are data.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { loadData } from "./content-data.ts";
import type { ContentModel, SourceInfo } from "./content-model.ts";
import type { PathSegment } from "./content-schema.ts";
import { formatProblem } from "./content-yaml.ts";
import type { Problem } from "./content-yaml.ts";
import { locateQuote, volumeServes } from "./content-rules-citations.ts";
import { excerpt, passageRule } from "./content-rules-core.ts";
import type {
  PassageAnswer,
  PassageChecker,
  PassageQuery,
} from "./content-rules-core.ts";
import { libraryFromRoot } from "./content-rules-library.ts";
import type { LibraryAccess, VolumeInfo } from "./content-rules-library.ts";
import { passageCheckerFromRoot } from "./content-rules-passages.ts";
import {
  evidenceCollector,
  formatRules,
  listEvidence,
  readEvidence,
  sortEvidenceFindings,
} from "./evidence.ts";
import type {
  AddEvidenceFinding,
  EvidenceCode,
  EvidenceEntry,
  EvidenceFinding,
  EvidenceLists,
  EvidencePassage,
  LoadedEvidence,
} from "./evidence.ts";
import { excludedCheckerFromRoot } from "./excluded-text.ts";
import type { ExcludedChecker } from "./excluded-text.ts";
import type { Volume } from "./library.ts";
import { GODS_NAME, loadGodsFile } from "./names.ts";
import type { GodsFile } from "./names.ts";
import { SCHEMES_NAME, loadSchemes } from "./passages.ts";
import type { PassagesOptions } from "./passages.ts";
import { parseSources } from "./sources.ts";
import type { Source } from "./sources.ts";

// ---------------------------------------------------------------------------
// What the check works from

/** The original text of a work, as the passage index is asked about it. */
export interface OriginalsBridge {
  /**
   * The source under which original texts are cited; null when the passage
   * index has no such source, or cannot be read.
   */
  source: string | null;
  /**
   * Checks the address of an original text. The query names the source of
   * the evidence file and, where the passage has one, its work: the bridge
   * asks the passage index for that work under the source of the originals.
   */
  check: PassageChecker;
}

export interface EvidenceContext {
  root: string;
  /** The data files of the content and the sources list; it holds no page. */
  model: ContentModel;
  /** The rows of the sources list, in ranked order. */
  sources: readonly Source[];
  /** The pantheons and gods of the gods list. */
  gods: GodsFile;
  /** Where the gods are listed, relative to the root. */
  godsFile: string;
  library: LibraryAccess;
  /** The passage index. Null: the root has none, and addresses are not checked. */
  passages: PassageChecker | null;
  /** The passage index for original texts. Null with `passages`. */
  originals: OriginalsBridge | null;
  /** The parts of volumes that are never used (sources/passages/excluded/). */
  excluded: ExcludedChecker;
}

/** A project root that the evidence cannot be checked against. One line for the user. */
export class EvidenceSetupError extends Error {
  override name = "EvidenceSetupError";
}

const SOURCES_FILE = "docs/SOURCES.md";
const CONTENT_DIR = "content";
const NAMES_DIR = ["sources", "names"];
const PASSAGES_DIR = ["sources", "passages"];
const LIBRARY_DIR = ["sources", "library"];

function words(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * The model of the data files alone: the languages, the groups and the
 * labels of the sources, which the rules shared with the content check read.
 * No content file is read, so a faulty page does not stop the evidence check.
 */
function dataModel(root: string, listed: readonly Source[]): ContentModel {
  const sources: SourceInfo[] = listed.map((source) => ({
    id: source.id,
    rank: source.rank,
    group: source.group,
  }));
  const problems: Problem[] = [];
  const data = loadData(root, CONTENT_DIR, sources, problems);
  if (problems.length > 0) {
    throw new EvidenceSetupError(
      `the data files of ${CONTENT_DIR}/ have problems (node tools/content/validate.ts):\n${problems.map((problem) => `  ${formatProblem(problem)}`).join("\n")}`,
    );
  }
  return {
    root,
    contentDir: CONTENT_DIR,
    ...data,
    sourcesPage: null,
    people: null,
    defaultLanguage:
      data.languages.find((language) => language.default)?.code ?? "",
    sources,
    gods: new Map(),
    glossary: new Map(),
    images: new Map(),
    plainPages: new Map(),
    quizzes: new Map(),
    docLanguages: new Map(),
    pending: [],
    unreadable: [],
    problems,
  };
}

function failed(error: unknown): PassageAnswer {
  return {
    status: "failed",
    message: `the check against the passage index failed, so nothing is known about this address: ${words(error)}`,
  };
}

/**
 * The bridge for original texts. A content file cites an original under the
 * source of the originals, with the work that is meant; an evidence file
 * notes it beside the translation, in the file of the translated source. So
 * the source of the originals is read from the schemes (the one that
 * delegates to the others), and the work from the passage or, for a source
 * of one work that its file does not name, from the scheme of that source.
 */
export function originalsBridge(
  options: PassagesOptions,
  checker: PassageChecker,
): OriginalsBridge {
  let source: string | null = null;
  try {
    source =
      loadSchemes(options).schemes.find(
        (scheme) => scheme.delegates === "sources",
      )?.source ?? null;
  } catch {
    // Said by `check`, for every address that could not be checked.
  }
  return {
    source,
    check: (query: PassageQuery): PassageAnswer => {
      let schemes;
      try {
        schemes = loadSchemes(options).schemes;
      } catch (error) {
        return failed(error);
      }
      const originals = schemes.find(
        (scheme) => scheme.delegates === "sources",
      );
      if (originals === undefined) {
        return {
          status: "unchecked",
          message:
            "cannot be checked: the passage index has no address scheme for original texts",
        };
      }
      const own = schemes.find((scheme) => scheme.source === query.source);
      const work =
        query.work ?? (own?.works.length === 1 ? own.works[0]?.id : undefined);
      if (work === undefined) {
        return own === undefined
          ? {
              status: "unchecked",
              message: `cannot be checked: source "${query.source}" has no address scheme in the passage index`,
            }
          : {
              status: "invalid",
              message: `the address cannot be checked against the passage index: the passage names no work, and "${query.source}" has ${own.works.length === 0 ? "none of its own" : "several"}`,
            };
      }
      return checker({ ...query, source: originals.source, work });
    },
  };
}

/**
 * What the evidence of a project root is checked against: its sources list,
 * the data files of its content, its gods list, its source library and,
 * where it has one, its passage index. Throws an `EvidenceSetupError` when
 * one of them cannot be read.
 */
export function evidenceContextFromRoot(root: string): EvidenceContext {
  let sources: Source[];
  try {
    sources = parseSources(
      readFileSync(join(root, SOURCES_FILE), "utf8"),
      SOURCES_FILE,
    ).sources;
  } catch (error) {
    throw new EvidenceSetupError(
      `the sources list cannot be read: ${words(error)}`,
    );
  }
  const model = dataModel(root, sources);
  let gods: GodsFile;
  try {
    gods = loadGodsFile({ namesRoot: join(root, ...NAMES_DIR) });
  } catch (error) {
    if (!(error instanceof Error) || error.name !== "NamesError") throw error;
    throw new EvidenceSetupError(
      `the gods list cannot be read: ${error.message}`,
    );
  }
  let library: LibraryAccess;
  try {
    library = libraryFromRoot(root);
  } catch (error) {
    if (
      !(error instanceof Error) ||
      (error.name !== "PlanError" && error.name !== "LibraryError")
    )
      throw error;
    throw new EvidenceSetupError(
      `the source library cannot be read: ${error.message}`,
    );
  }
  const context: EvidenceContext = {
    root,
    model,
    sources,
    gods,
    godsFile: [...NAMES_DIR, GODS_NAME].join("/"),
    library,
    passages: null,
    originals: null,
    excluded: excludedCheckerFromRoot(root),
  };
  if (existsSync(join(root, ...PASSAGES_DIR, SCHEMES_NAME))) {
    const options: PassagesOptions = {
      root: join(root, ...PASSAGES_DIR),
      libraryRoot: join(root, ...LIBRARY_DIR),
      volumes: library.list().map((volume) => ({
        id: volume.id,
        sources: volume.sources,
        text: volume.hasText ? "recognised" : "none",
      })),
    };
    context.passages = passageCheckerFromRoot(root, library);
    context.originals = originalsBridge(options, context.passages);
  }
  return context;
}

/** The lists the format rules compare a file with. */
export function listsOf(context: EvidenceContext): EvidenceLists {
  const works = new Map(
    context.model.sourceLabels.map((labels) => [
      labels.id,
      Object.keys(labels.works),
    ]),
  );
  return {
    gods: context.gods.gods.map((god) => god.key),
    godsFile: context.godsFile,
    sources: new Map(
      context.sources.map((source) => [
        source.id,
        { works: works.get(source.id) ?? [] },
      ]),
    ),
  };
}

// ---------------------------------------------------------------------------
// One passage

/** The findings an answer of the passage index can become. */
const ADDRESS_CODES = [
  "passage-address",
  "passage-form",
  "passage-unchecked",
  "passage-check-failed",
  "passage-approximate",
  "passage-not-indexed",
] as const satisfies readonly EvidenceCode[];

/**
 * The finding an answer of the passage index becomes: the one the content
 * rules make of it (`passageRule`); null for a plain "ok".
 */
function addressCode(answer: PassageAnswer): EvidenceCode | null {
  const code = passageRule(answer);
  if (code === null) return null;
  const known = ADDRESS_CODES.find((item) => item === code);
  if (known === undefined) {
    throw new Error(`the evidence check has no finding "${code}"`);
  }
  return known;
}

function checkAddress(
  add: AddEvidenceFinding,
  path: readonly PathSegment[],
  checker: PassageChecker,
  query: Omit<PassageQuery, "page">,
): void {
  const said = new Set<string>();
  for (const page of query.pages) {
    const answer = checker({ ...query, page });
    // Only a plain "ok" is a pass. Every other answer is said, once.
    const code = addressCode(answer);
    if (code === null || said.has(answer.message)) continue;
    said.add(answer.message);
    add(code, path, answer.message, answer.wholeVolume);
  }
}

function checkPageRange(
  add: AddEvidenceFinding,
  path: readonly PathSegment[],
  stored: Volume,
  pages: readonly number[],
): void {
  const first = stored.pages[0]?.index;
  const last = stored.pages[stored.pages.length - 1]?.index;
  pages.forEach((page, i) => {
    if (stored.pages.some((item) => item.index === page)) return;
    add(
      "page-range",
      [...path, i],
      `volume "${stored.meta.id}" has no scan page ${page}${first === undefined || last === undefined ? " (it has no pages)" : ` (it has scan pages ${first} to ${last})`}`,
    );
  });
}

function checkPassage(
  context: EvidenceContext,
  add: AddEvidenceFinding,
  loaded: LoadedEvidence,
  path: readonly PathSegment[],
  passage: EvidencePassage,
  unreadable: Set<string>,
): void {
  const { model, library } = context;
  const info: VolumeInfo | undefined = library.volume(passage.volume);
  if (info === undefined) {
    const known = library.list().map((volume) => volume.id);
    add(
      "volume-unknown",
      [...path, "volume"],
      `unknown volume "${passage.volume}": it is in neither the fetch plan nor the source library (known: ${known.join(", ") || "none"})`,
    );
    return;
  }
  const refusal = volumeServes(model, library, info, loaded.source);
  if (refusal !== null) add("volume-source", [...path, "volume"], refusal);
  const originals = context.originals?.source ?? null;
  if (passage.original !== undefined && originals !== null) {
    const unfit = volumeServes(model, library, info, originals);
    if (unfit !== null) add("volume-source", [...path, "original"], unfit);
  }

  let volume: Volume | null = null;
  if (!info.hasText) {
    passage.quotes.forEach((quote, i) => {
      const quotePath = [...path, "quotes", i];
      if (quote.fromImage === true) {
        add(
          "quote-from-image",
          quotePath,
          `the quote "${excerpt(quote.text)}" cannot be checked by script, because volume "${passage.volume}" has no recognised text: to be proofread against the page image (scan page ${quote.page})`,
        );
      } else {
        add(
          "quote-image-marker",
          quotePath,
          `volume "${passage.volume}" has no recognised text, so this quote cannot be found by script: read it from the page image and mark it with "fromImage: true"`,
        );
      }
    });
  } else {
    passage.quotes.forEach((quote, i) => {
      if (quote.fromImage === true) {
        add(
          "quote-image-marker",
          [...path, "quotes", i, "fromImage"],
          `volume "${passage.volume}" has recognised text, so this quote is checked against it: remove "fromImage", and copy the quote from the stored text`,
        );
      }
    });
    if (!info.stored) {
      add(
        "volume-pending",
        [...path, "volume"],
        `volume "${passage.volume}" is planned but not fetched: its pages and quotes cannot be found in the library (node tools/sources/fetch.ts ${passage.volume})`,
      );
    } else {
      try {
        volume = library.load(passage.volume);
      } catch (error) {
        // Said once a file: every passage of the volume has the same fault.
        if (!unreadable.has(passage.volume)) {
          unreadable.add(passage.volume);
          add(
            "volume-unreadable",
            [...path, "volume"],
            `volume "${passage.volume}" cannot be read, so none of its passages is checked: ${words(error)}`,
          );
        }
      }
    }
  }

  if (volume !== null) {
    const stored = volume;
    checkPageRange(add, [...path, "pages"], stored, passage.pages);
    if (passage.original !== undefined) {
      checkPageRange(
        add,
        [...path, "original", "pages"],
        stored,
        passage.original.pages,
      );
    }
    passage.quotes.forEach((quote, i) => {
      if (quote.fromImage === true) return;
      const verdict = locateQuote(
        stored,
        { volume: passage.volume, pages: passage.pages },
        quote,
      );
      // A quote of an evidence file names its page, so the quote check
      // never accepts one across a page break ("quote-split").
      if (
        verdict.finding !== undefined &&
        verdict.finding.code !== "quote-split"
      ) {
        add(
          verdict.finding.code,
          [...path, "quotes", i],
          verdict.finding.message,
        );
      }
      const refused = context.excluded(
        stored,
        quote.page === undefined ? passage.pages : [quote.page],
        quote.text,
      );
      if (refused !== null) {
        add("quote-excluded", [...path, "quotes", i], refused);
      }
    });
  }

  if (context.passages !== null && passage.pages.length > 0) {
    checkAddress(add, [...path, "passage"], context.passages, {
      source: loaded.source,
      ...(passage.work === undefined ? {} : { work: passage.work }),
      passage: passage.passage,
      volume: passage.volume,
      pages: passage.pages,
    });
  }
  if (
    context.originals !== null &&
    passage.original !== undefined &&
    passage.original.pages.length > 0
  ) {
    checkAddress(
      add,
      [...path, "original", "passage"],
      context.originals.check,
      {
        source: loaded.source,
        ...(passage.work === undefined ? {} : { work: passage.work }),
        passage: passage.original.passage,
        volume: passage.volume,
        pages: passage.original.pages,
      },
    );
  }
}

/**
 * The passages of one file against the source library and the passage
 * index. A file of a source the sources list does not have is not checked:
 * the format rules say so, and there is no book to compare it with.
 */
export function libraryRules(
  context: EvidenceContext,
  loaded: LoadedEvidence,
): EvidenceFinding[] {
  const { findings, add } = evidenceCollector(loaded);
  if (!context.sources.some((source) => source.id === loaded.source))
    return findings;
  const unreadable = new Set<string>();
  (loaded.doc.passages ?? []).forEach((passage, i) => {
    checkPassage(context, add, loaded, ["passages", i], passage, unreadable);
  });
  return findings;
}

// ---------------------------------------------------------------------------
// All of it

export interface EvidenceCheck {
  /** How many files were checked. */
  files: number;
  /** The files that passed the shape check, in the order of their paths. */
  loaded: LoadedEvidence[];
  findings: EvidenceFinding[];
}

/** Whether a path under evidence/ is of a god or of one file. */
function within(file: string, limits: readonly string[]): boolean {
  return limits.some((limit) => file === limit || file.startsWith(`${limit}/`));
}

/**
 * Checks the evidence files under a root: the format of every file, then
 * its passages against the library. `only` limits the check to the files
 * and folders named, as paths relative to the root with forward slashes.
 * `context` is made only when there is a file to check.
 */
export function checkEvidence(
  root: string,
  context: () => EvidenceContext,
  only: readonly string[] = [],
): EvidenceCheck {
  const listed = listEvidence(root);
  const wanted = (file: string): boolean =>
    only.length === 0 || within(file, only);
  const entries: EvidenceEntry[] = listed.entries.filter((entry) =>
    wanted(entry.file),
  );
  const findings = listed.findings.filter((item) => wanted(item.file));
  const loaded: LoadedEvidence[] = [];
  if (entries.length > 0) {
    const made = context();
    const lists = listsOf(made);
    for (const entry of entries) {
      const read = readEvidence(root, entry);
      findings.push(...read.findings);
      if (read.loaded === undefined) continue;
      loaded.push(read.loaded);
      findings.push(...formatRules(read.loaded, lists));
      findings.push(...libraryRules(made, read.loaded));
    }
  }
  return {
    files: entries.length,
    loaded,
    findings: sortEvidenceFindings(findings),
  };
}
