// Evidence files: the passages that one source has about one god
// (evidence/README.md). This file knows their format: where the files are,
// their shape, and the rules that need no book: the god and the source of
// the file, the ids, works, pages, topics, stories, notes and quotes of its
// passages, and the topics the source is silent on.
//
//   evidence/<pantheon>/<god>/<source>.yaml   one file per god and source
//   evidence/<pantheon>/<god>/index.md        written by the tool
//
// The checks against the source library (volumes, scan pages, quotes and
// passage addresses) are in evidence-library.ts, the overview of one god in
// evidence-index.ts, and the command-line tool in tools/evidence/check.ts.
//
// No pantheon, language or source is named in this file: they are data.

import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { z } from "zod";

import {
  DATE_PATTERN,
  ID_EXPECTED,
  ID_PATTERN,
  PAGE_KEY_PATTERN,
} from "./content-schema.ts";
import type { PathSegment } from "./content-schema.ts";
import { pathText } from "./content-walk.ts";
import {
  adder,
  checkShape,
  isRealDate,
  listOf,
  readYaml,
} from "./content-yaml.ts";
import type { Problem } from "./content-yaml.ts";

// ---------------------------------------------------------------------------
// Where the files are

export const EVIDENCE_DIR = "evidence";
export const EVIDENCE_EXTENSION = ".yaml";
/** The overview of one god, written by the tool next to the evidence files. */
export const INDEX_NAME = "index.md";
const README_NAME = "README.md";

// ---------------------------------------------------------------------------
// Topics

/**
 * The topics of a passage, in the order of the table of evidence/README.md.
 * A test holds this list to that table.
 */
export const TOPICS = [
  "names",
  "domains",
  "symbols",
  "parents",
  "siblings",
  "consorts",
  "children",
  "birth",
  "myth",
  "worship",
  "festivals",
  "appearance",
  "variant",
  "other",
] as const;

export type Topic = (typeof TOPICS)[number];

/** A passage with this topic names its story in `story`. */
export const STORY_TOPIC: Topic = "myth";
/** A passage with this topic says in `note` what it disagrees with. */
export const VARIANT_TOPIC: Topic = "variant";

function isTopic(value: string): value is Topic {
  return (TOPICS as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Findings

/** `error` fails the check. `warning` and `note` are printed and do not. */
export type Severity = "error" | "warning" | "note";

interface RuleDef {
  severity: Severity;
  /** What the rule guards, in one line. */
  about: string;
}

/**
 * Every finding the evidence check can make: its stable code, how severe it
 * is, and what it means. The codes of the quote and address checks are those
 * of the content rules (content-rules-core.ts), with the same severities but
 * for the two of `STRICTER_THAN_CONTENT`.
 */
export const EVIDENCE_RULES = {
  yaml: { severity: "error", about: "the file is not valid YAML" },
  file: {
    severity: "error",
    about:
      "a file or folder that does not belong under evidence/, or a file that cannot be read",
  },
  shape: {
    severity: "error",
    about:
      "a key is missing, a value is of the wrong kind, or a text or list that must hold something is empty",
  },
  "unknown-key": {
    severity: "error",
    about: "a key the format does not know",
  },
  god: {
    severity: "error",
    about:
      '"god" is not the key of the folder the file is in, or is no god of the gods list',
  },
  source: {
    severity: "error",
    about:
      '"source" is not the name of the file, or is no source ID of the sources list',
  },
  harvested: { severity: "error", about: '"harvested" is not a real date' },
  coverage: {
    severity: "error",
    about: 'the coverage is "partial" and "unread" does not say what was left',
  },
  "coverage-unread": {
    severity: "error",
    about:
      'the coverage is "full", but "unread" names something not read: the file contradicts itself on what "nothing found" is worth',
  },
  "passage-id": {
    severity: "error",
    about: "two passages of a file have the same id",
  },
  work: {
    severity: "error",
    about:
      "the work of a passage is missing for a source that has works, given for one that has none, or no work of the source",
  },
  pages: {
    severity: "error",
    about: "the scan pages of a passage are not in ascending order",
  },
  topic: {
    severity: "error",
    about: "a topic that is not in the list, or that a passage names twice",
  },
  story: {
    severity: "error",
    about:
      "a passage about a myth names no story, or the story is not a label in lower case",
  },
  "story-unused": {
    severity: "warning",
    about:
      "a passage names a story without the topic of myths, so the overview would not list it under that story",
  },
  note: {
    severity: "error",
    about: "a variant does not say in its note what it disagrees with",
  },
  "quote-page": {
    severity: "error",
    about: "the page of a quote is not one of the scan pages of its passage",
  },
  silent: {
    severity: "error",
    about:
      "a topic stands twice under the silent topics, or a passage of the file has it",
  },
  "volume-unknown": {
    severity: "error",
    about: "the volume is in neither the fetch plan nor the source library",
  },
  "volume-source": {
    severity: "error",
    about: "the volume does not serve the source of the file",
  },
  "volume-pending": {
    severity: "error",
    about:
      "the volume is planned but not fetched: nothing of the passage can be found in the library",
  },
  "volume-unreadable": {
    severity: "error",
    about: "the stored text of the volume cannot be read",
  },
  "page-range": {
    severity: "error",
    about: "a scan page is not in the stored volume",
  },
  "quote-not-found": {
    severity: "error",
    about: "a quote is not in the stored text of the volume",
  },
  "quote-wrong-page": {
    severity: "error",
    about: "a quote is in the volume, but not on the scan page it names",
  },
  "quote-excluded": {
    severity: "error",
    about:
      "a quote is taken from a part of a volume that is never quoted, translated or used as evidence",
  },
  "quote-split-pages": {
    severity: "error",
    about:
      "a quote runs over a page break: a quote of an evidence file stands on one page",
  },
  "quote-image-marker": {
    severity: "error",
    about:
      'the "fromImage" mark of a quote and the kind of its volume do not agree',
  },
  "quote-from-image": {
    severity: "note",
    about:
      "a quote from a volume without recognised text: to be proofread against the page image",
  },
  "passage-address": {
    severity: "error",
    about:
      "the passage index puts the passage on another scan page or in another volume",
  },
  "passage-form": {
    severity: "error",
    about:
      "the passage is not an address the passage index can read: the passage of an evidence file is the address of the scheme",
  },
  "passage-unchecked": {
    severity: "error",
    about:
      "the address cannot be checked: the volume has no page index, or the source no address scheme. Nothing is known about the address until the index has it",
  },
  "passage-check-failed": {
    severity: "error",
    about:
      "the check of an address against the passage index itself failed: nothing is known about the address until that is repaired",
  },
  "passage-approximate": {
    severity: "note",
    about:
      "the passage index puts the passage on the scan page, but cannot be exact: to be read on the page",
  },
  "passage-not-indexed": {
    severity: "warning",
    about:
      "a dictionary headword that the index does not hold and the stored text of the page does not show: to be confirmed on the page image",
  },
  "index-stale": {
    severity: "error",
    about:
      "the overview of a god (index.md) is not what its evidence files give now, or stands in a folder without evidence files",
  },
} as const satisfies Record<string, RuleDef>;

export type EvidenceCode = keyof typeof EVIDENCE_RULES;

/**
 * The findings that are errors here and less in the content rules, and why.
 * A test holds every other shared code to the severity of the content rules.
 *
 * The evidence check is a gate: the Drafter writes from a file that passed
 * and from nothing else, so a "passed" must mean that every address was
 * found on its pages. A content file may write a passage in a form the
 * index cannot read, and its format does not forbid that; the passage of an
 * evidence file is the address of the scheme (evidence/README.md, rule 3),
 * so one the index cannot read breaks the rule. And an address that cannot
 * be checked at all, because the volume has no page index, is one of which
 * nothing is known: the file waits for the index.
 */
export const STRICTER_THAN_CONTENT = [
  "passage-form",
  "passage-unchecked",
] as const satisfies readonly EvidenceCode[];

export interface EvidenceFinding {
  code: EvidenceCode;
  severity: Severity;
  /** The file, relative to the project root, with forward slashes. */
  file: string;
  /** Line in the file, from 1, where it is known. */
  line?: number;
  /** The path inside the file, e.g. `passages[2].quotes[0]`; empty for the file itself. */
  path: string;
  /** The id of the passage the finding is about, where it is about one. */
  passage?: string;
  /** What is wrong and what was expected. */
  message: string;
  /** The volume, when the finding holds for all of it (finding-groups.ts). */
  wholeVolume?: string;
}

const SEVERITY_ORDER: Record<Severity, number> = {
  error: 0,
  warning: 1,
  note: 2,
};

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Findings by file, then by line, then errors before warnings before notes. */
export function sortEvidenceFindings(
  findings: readonly EvidenceFinding[],
): EvidenceFinding[] {
  return [...findings].sort(
    (a, b) =>
      compare(a.file, b.file) ||
      (a.line ?? 0) - (b.line ?? 0) ||
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      compare(a.path, b.path) ||
      compare(a.code, b.code) ||
      compare(a.message, b.message),
  );
}

/**
 * One line per finding: `file:line severity code: where: message`. A finding
 * about a passage names it by its id, as the Harvester does.
 */
export function formatEvidenceFinding(finding: EvidenceFinding): string {
  const place =
    finding.line === undefined
      ? finding.file
      : `${finding.file}:${finding.line}`;
  let where = finding.path;
  if (finding.passage !== undefined) {
    const rest = /^passages\[[0-9]+\]\.?(.*)$/.exec(finding.path)?.[1] ?? "";
    where = `passage "${finding.passage}"${rest === "" ? "" : ` ${rest}`}`;
  }
  return `${place} ${finding.severity} ${finding.code}: ${where === "" ? "" : `${where}: `}${finding.message}`;
}

/** How many findings there are of each severity. */
export function countEvidenceFindings(
  findings: readonly EvidenceFinding[],
): Record<Severity, number> {
  const count: Record<Severity, number> = { error: 0, warning: 0, note: 0 };
  for (const finding of findings) count[finding.severity] += 1;
  return count;
}

/** A finding about a file, with the severity of its code. */
export function evidenceFinding(
  code: EvidenceCode,
  file: string,
  message: string,
  more: {
    line?: number;
    path?: string;
    passage?: string;
    wholeVolume?: string;
  } = {},
): EvidenceFinding {
  const out: EvidenceFinding = {
    code,
    severity: EVIDENCE_RULES[code].severity,
    file,
    path: more.path ?? "",
    message,
  };
  if (more.line !== undefined) out.line = more.line;
  if (more.passage !== undefined) out.passage = more.passage;
  if (more.wholeVolume !== undefined) out.wholeVolume = more.wholeVolume;
  return out;
}

// ---------------------------------------------------------------------------
// The shape of a file

/** The id of a passage: letters and digits, with dots, hyphens and underscores inside. */
export const PASSAGE_ID_PATTERN: RegExp = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*)$/;

const text = z.string().min(1, "must not be empty");
const line = z
  .string()
  .regex(/^[^\n]+$/, "must be one line of text, and not empty");
const sourceId = z.string().regex(ID_PATTERN, `expected ${ID_EXPECTED}`);
const pageIndex = z.number().int().min(0);

const QuoteSchema = z.strictObject({
  /** Word for word as the stored text of the page has it. */
  text,
  /** The scan page it stands on: one of the pages of the passage. */
  page: pageIndex,
  /** True when the words were read from the page image of a volume without recognised text. */
  fromImage: z.literal(true).optional(),
});

const OriginalSchema = z.strictObject({
  /** The address of the original text, as the translation is addressed. */
  passage: line,
  /** The scan pages of the original text, in the same volume. */
  pages: z.array(pageIndex),
});

const PassageSchema = z.strictObject({
  id: z
    .string()
    .regex(
      PASSAGE_ID_PATTERN,
      "expected an id of letters and digits (dots, hyphens and underscores may stand inside)",
    ),
  /** A work of the source, as in content/data/sources.yaml. */
  work: sourceId.optional(),
  /** The address a citation would give. */
  passage: line,
  volume: sourceId,
  /** Scan pages of the translation, counted from 0. */
  pages: z.array(pageIndex),
  original: OriginalSchema.optional(),
  topics: z.array(z.string()),
  /** The story of a passage about a myth. */
  story: z.string().optional(),
  /** What the passage says, in the Harvester's words. */
  says: text,
  quotes: z.array(QuoteSchema),
  /** The forms of names this passage prints. */
  names: z.array(line).optional(),
  /** A doubt, a variant reading, a footnote of the editor. May be empty. */
  note: z.string().optional(),
});

const SilentSchema = z.strictObject({
  topic: z.string(),
  /** How the topic was looked for. */
  how: text,
});

export const EVIDENCE_COVERAGE = ["full", "partial"] as const;

export const EvidenceSchema = z.strictObject({
  /** The key of the god's page: `<pantheon>/<id>`. */
  god: z
    .string()
    .regex(PAGE_KEY_PATTERN, "expected the key of a page: <pantheon>/<id>"),
  /** A source ID of docs/SOURCES.md. */
  source: sourceId,
  harvested: z
    .string()
    .regex(DATE_PATTERN, "expected a date as YYYY-MM-DD, in quotes or not"),
  /** How the source was searched. */
  search: z.array(z.strictObject({ how: text })),
  coverage: z.enum(EVIDENCE_COVERAGE),
  /** With partial coverage: what was not read, and why. May be empty otherwise. */
  unread: z.string().optional(),
  passages: z.array(PassageSchema).optional(),
  silent: z.array(SilentSchema).optional(),
});

export type EvidenceQuote = z.infer<typeof QuoteSchema>;
export type EvidencePassage = z.infer<typeof PassageSchema>;
export type EvidenceDoc = z.infer<typeof EvidenceSchema>;

// ---------------------------------------------------------------------------
// Finding the files

export interface EvidenceEntry {
  /** The file, relative to the project root, with forward slashes. */
  file: string;
  /** The key the folder gives: `<pantheon>/<god>`. */
  god: string;
  /** The source the file name gives. */
  source: string;
}

/** The folder of a god's evidence, relative to the project root. */
export function evidenceFolder(god: string): string {
  return `${EVIDENCE_DIR}/${god}`;
}

function words(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Every evidence file under a project root, by path. What else lies under
 * `evidence/` is a finding: the folder holds the README, one folder per
 * pantheon, in it one folder per god, and in that the evidence files and
 * the overview the tool writes. So is an overview without evidence files,
 * and a name that cannot be read (a link that leads nowhere).
 */
export function listEvidence(root: string): {
  entries: EvidenceEntry[];
  findings: EvidenceFinding[];
} {
  const entries: EvidenceEntry[] = [];
  const findings: EvidenceFinding[] = [];
  const unexpected = (file: string, message: string): void => {
    findings.push(evidenceFinding("file", file, message));
  };
  /**
   * The names in a folder, sorted, without those that start with a full
   * stop. A name that cannot be read is a finding, and is left out.
   */
  const entriesOf = (dir: string): { name: string; directory: boolean }[] => {
    const path = join(root, dir);
    if (!existsSync(path)) return [];
    const out: { name: string; directory: boolean }[] = [];
    let names: string[];
    try {
      names = readdirSync(path);
    } catch (error) {
      unexpected(dir, `the folder cannot be read: ${words(error)}`);
      return [];
    }
    for (const name of names.filter((item) => !item.startsWith(".")).sort()) {
      try {
        out.push({
          name,
          directory: statSync(join(path, name)).isDirectory(),
        });
      } catch (error) {
        unexpected(
          `${dir}/${name}`,
          `cannot be read (a link that leads nowhere?): ${words(error)}`,
        );
      }
    }
    return out;
  };
  for (const pantheon of entriesOf(EVIDENCE_DIR)) {
    const pantheonDir = `${EVIDENCE_DIR}/${pantheon.name}`;
    if (!pantheon.directory) {
      if (pantheon.name !== README_NAME) {
        unexpected(
          pantheonDir,
          `unexpected file: evidence files are at ${EVIDENCE_DIR}/<pantheon>/<god>/<source>${EVIDENCE_EXTENSION}`,
        );
      }
      continue;
    }
    if (!ID_PATTERN.test(pantheon.name)) {
      unexpected(
        pantheonDir,
        `badly formed folder name: expected the id of a pantheon (${ID_EXPECTED})`,
      );
      continue;
    }
    for (const god of entriesOf(pantheonDir)) {
      const godDir = `${pantheonDir}/${god.name}`;
      if (!god.directory) {
        unexpected(
          godDir,
          `unexpected file: the folder of a pantheon holds one folder per god, and the evidence files are in those`,
        );
        continue;
      }
      if (!ID_PATTERN.test(god.name)) {
        unexpected(
          godDir,
          `badly formed folder name: expected the id of a god (${ID_EXPECTED})`,
        );
        continue;
      }
      const before = entries.length;
      let overview = false;
      for (const item of entriesOf(godDir)) {
        const file = `${godDir}/${item.name}`;
        if (!item.directory && item.name === INDEX_NAME) overview = true;
        if (item.directory) {
          unexpected(file, "unexpected folder");
        } else if (item.name.endsWith(EVIDENCE_EXTENSION)) {
          const source = item.name.slice(0, -EVIDENCE_EXTENSION.length);
          if (!ID_PATTERN.test(source)) {
            unexpected(
              file,
              `badly formed file name: expected a source ID (${ID_EXPECTED}), then "${EVIDENCE_EXTENSION}"`,
            );
          } else {
            entries.push({
              file,
              god: `${pantheon.name}/${god.name}`,
              source,
            });
          }
        } else if (item.name !== INDEX_NAME) {
          unexpected(
            file,
            `unexpected file: the folder of a god holds <source>${EVIDENCE_EXTENSION} files and ${INDEX_NAME}`,
          );
        }
      }
      if (overview && entries.length === before) {
        findings.push(
          evidenceFinding(
            "index-stale",
            `${godDir}/${INDEX_NAME}`,
            `an overview without evidence: ${godDir}/ holds no <source>${EVIDENCE_EXTENSION} file, so the overview says what no file says; remove it`,
          ),
        );
      }
    }
  }
  return { entries, findings };
}

// ---------------------------------------------------------------------------
// Reading one file

export interface LoadedEvidence extends EvidenceEntry {
  doc: EvidenceDoc;
  /** The line of a path of the file, from 1. */
  locate: (path: readonly PathSegment[]) => number | undefined;
}

function fromProblem(problem: Problem): EvidenceFinding {
  const code: EvidenceCode =
    problem.code === "yaml" ||
    problem.code === "file" ||
    problem.code === "unknown-key"
      ? problem.code
      : "shape";
  const more: { line?: number; path: string } = { path: problem.path };
  if (problem.line !== undefined) more.line = problem.line;
  return evidenceFinding(code, problem.file, problem.message, more);
}

/**
 * Reads one evidence file and checks its shape. A file that is not valid
 * YAML, or that fails the shape check, gives findings and no `loaded`: the
 * rules below read the typed file, and are not run on a faulty one.
 */
export function readEvidence(
  root: string,
  entry: EvidenceEntry,
): { loaded?: LoadedEvidence; findings: EvidenceFinding[] } {
  const problems: Problem[] = [];
  const source = readYaml(root, entry.file, problems);
  const doc = checkShape(EvidenceSchema, source, adder(source, problems));
  const findings = problems.map(fromProblem);
  if (doc === undefined) return { findings };
  return {
    loaded: {
      ...entry,
      doc,
      locate: (path) => source.locate(path)?.line,
    },
    findings,
  };
}

// ---------------------------------------------------------------------------
// The rules that need no book

/** What the format rules compare a file with. */
export interface EvidenceLists {
  /** The keys of the gods (`<pantheon>/<id>`), as the gods list has them. */
  gods: readonly string[];
  /** Where the gods are listed, for messages. */
  godsFile: string;
  /** The sources, with the works of each as content/data/sources.yaml has them. */
  sources: ReadonlyMap<string, { works: readonly string[] }>;
}

export type AddEvidenceFinding = (
  code: EvidenceCode,
  path: readonly PathSegment[],
  message: string,
  /** The volume, when the finding holds for all of it. */
  wholeVolume?: string,
) => void;

/** Collects the findings of one file, each with its line and its passage. */
export function evidenceCollector(loaded: LoadedEvidence): {
  findings: EvidenceFinding[];
  add: AddEvidenceFinding;
} {
  const findings: EvidenceFinding[] = [];
  const add: AddEvidenceFinding = (code, path, message, wholeVolume) => {
    const more: Parameters<typeof evidenceFinding>[3] = {
      path: pathText(path),
    };
    if (wholeVolume !== undefined) more.wholeVolume = wholeVolume;
    const line = loaded.locate(path);
    if (line !== undefined) more.line = line;
    if (path[0] === "passages" && typeof path[1] === "number") {
      const id = loaded.doc.passages?.[path[1]]?.id;
      if (id !== undefined) more.passage = id;
    }
    findings.push(evidenceFinding(code, loaded.file, message, more));
  };
  return { findings, add };
}

function checkPages(
  add: AddEvidenceFinding,
  path: readonly PathSegment[],
  pages: readonly number[],
  what: string,
): void {
  if (pages.length === 0) {
    add("shape", path, `the list is empty: ${what} at least one scan page`);
    return;
  }
  for (let i = 1; i < pages.length; i++) {
    const before = pages[i - 1] ?? 0;
    const here = pages[i] ?? 0;
    if (here <= before) {
      add(
        "pages",
        [...path, i],
        here === before
          ? `scan page ${here} is listed twice: the pages are listed once each, in ascending order`
          : `scan page ${here} stands after ${before}: the pages are listed in ascending order`,
      );
      return;
    }
  }
}

function checkTopics(
  add: AddEvidenceFinding,
  path: readonly PathSegment[],
  passage: EvidencePassage,
): void {
  const topicsPath = [...path, "topics"];
  if (passage.topics.length === 0) {
    add(
      "shape",
      topicsPath,
      `the list is empty: a passage has at least one topic (${TOPICS.join(", ")})`,
    );
  }
  passage.topics.forEach((topic, i) => {
    if (!isTopic(topic)) {
      add(
        "topic",
        [...topicsPath, i],
        `unknown topic "${topic}": the topics are ${TOPICS.join(", ")}`,
      );
    } else if (passage.topics.indexOf(topic) !== i) {
      add("topic", [...topicsPath, i], `the topic "${topic}" is listed twice`);
    }
  });

  const story = passage.story ?? "";
  if (passage.topics.includes(STORY_TOPIC)) {
    if (story === "") {
      add(
        "story",
        passage.story === undefined ? path : [...path, "story"],
        `a passage with the topic "${STORY_TOPIC}" names its story in "story": a short label in lower case, the same in every source ("birth-of-athena")`,
      );
    }
  } else if (story !== "") {
    add(
      "story-unused",
      [...path, "story"],
      `the passage names the story "${story}" but has not the topic "${STORY_TOPIC}": the overview lists stories under that topic only, so add the topic or leave "story" out`,
    );
  }
  if (story !== "" && !ID_PATTERN.test(story)) {
    add(
      "story",
      [...path, "story"],
      `badly formed story "${story}": expected a label in lower case, its words joined by single hyphens ("birth-of-athena")`,
    );
  }
  if (
    passage.topics.includes(VARIANT_TOPIC) &&
    (passage.note ?? "").trim() === ""
  ) {
    add(
      "note",
      passage.note === undefined ? path : [...path, "note"],
      `a passage with the topic "${VARIANT_TOPIC}" says in "note" what it disagrees with`,
    );
  }
}

/**
 * The rules of evidence/README.md that need no book: the god and the source
 * of the file, the date, the search and the coverage, and of every passage
 * its id, work, pages, topics, story, note and quotes; then the topics the
 * source is silent on.
 */
export function formatRules(
  loaded: LoadedEvidence,
  lists: EvidenceLists,
): EvidenceFinding[] {
  const { findings, add } = evidenceCollector(loaded);
  const { doc } = loaded;

  if (doc.god !== loaded.god) {
    add(
      "god",
      ["god"],
      `"god" is "${doc.god}", but the file is in the folder of "${loaded.god}": the two agree`,
    );
  }
  if (!lists.gods.includes(loaded.god)) {
    const pantheon = loaded.god.split("/")[0] ?? "";
    const known = lists.gods.filter((key) => key.startsWith(`${pantheon}/`));
    add(
      "god",
      ["god"],
      known.length > 0
        ? `"${loaded.god}" is no god of ${lists.godsFile} (it has: ${known.join(", ")})`
        : `"${loaded.god}" is no god of ${lists.godsFile}: it has no pantheon "${pantheon}"`,
    );
  }
  if (doc.source !== loaded.source) {
    add(
      "source",
      ["source"],
      `"source" is "${doc.source}", but the file is named "${loaded.source}${EVIDENCE_EXTENSION}": the two agree`,
    );
  }
  const source = lists.sources.get(loaded.source);
  if (source === undefined) {
    add(
      "source",
      ["source"],
      `"${loaded.source}" is no source ID of the sources list (it has: ${listOf(lists.sources.keys())})`,
    );
  }
  if (!isRealDate(doc.harvested)) {
    add(
      "harvested",
      ["harvested"],
      `"${doc.harvested}" is not a date of the calendar; expected YYYY-MM-DD`,
    );
  }
  if (doc.search.length === 0) {
    add(
      "shape",
      ["search"],
      'the list is empty: "search" says how the source was searched, one "how" per search',
    );
  }
  const unread = (doc.unread ?? "").trim();
  if (doc.coverage === "partial" && unread === "") {
    add(
      "coverage",
      doc.unread === undefined ? ["coverage"] : ["unread"],
      'the coverage is "partial": "unread" says which hits were not read, and why',
    );
  } else if (doc.coverage === "full" && unread !== "") {
    add(
      "coverage-unread",
      ["unread"],
      'the coverage is "full", but "unread" names something that was not read: one of the two is wrong',
    );
  }

  const passages = doc.passages ?? [];
  const firstWithId = new Map<string, number>();
  const withTopic = new Map<string, string>();
  passages.forEach((passage, i) => {
    const path: PathSegment[] = ["passages", i];
    const earlier = firstWithId.get(passage.id);
    if (earlier !== undefined) {
      add(
        "passage-id",
        [...path, "id"],
        `the id "${passage.id}" is also the id of passages[${earlier}]: every passage of a file has its own`,
      );
    } else firstWithId.set(passage.id, i);

    if (source !== undefined) {
      if (source.works.length === 0) {
        if (passage.work !== undefined) {
          add(
            "work",
            [...path, "work"],
            `the source "${loaded.source}" has no works: leave "work" out (the passage is the whole address)`,
          );
        }
      } else if (passage.work === undefined) {
        add(
          "work",
          path,
          `no "work": the source "${loaded.source}" has several, and a passage names the one it is in (${source.works.join(", ")})`,
        );
      } else if (!source.works.includes(passage.work)) {
        add(
          "work",
          [...path, "work"],
          `"${passage.work}" is no work of the source "${loaded.source}" (its works: ${source.works.join(", ")})`,
        );
      }
    }

    checkPages(add, [...path, "pages"], passage.pages, "a passage names");
    if (passage.original !== undefined) {
      checkPages(
        add,
        [...path, "original", "pages"],
        passage.original.pages,
        "an original text names",
      );
    }
    checkTopics(add, path, passage);
    for (const topic of passage.topics) {
      if (!withTopic.has(topic)) withTopic.set(topic, passage.id);
    }

    if (passage.quotes.length === 0) {
      add(
        "shape",
        [...path, "quotes"],
        'the list is empty: a passage has at least one quote, the words that carry what "says" states',
      );
    }
    passage.quotes.forEach((quote, q) => {
      if (!/[\p{L}\p{N}]/u.test(quote.text)) {
        add(
          "shape",
          [...path, "quotes", q, "text"],
          'the quote holds no letter and no digit: a quote is words of the page, those that carry what "says" states',
        );
      }
      if (passage.pages.length > 0 && !passage.pages.includes(quote.page)) {
        add(
          "quote-page",
          [...path, "quotes", q, "page"],
          `scan page ${quote.page} is not one of the pages of the passage (${passage.pages.join(", ")}): a quote stands on a page the passage names`,
        );
      }
    });
  });

  const silent = doc.silent ?? [];
  silent.forEach((item, i) => {
    const path: PathSegment[] = ["silent", i, "topic"];
    if (!isTopic(item.topic)) {
      add(
        "topic",
        path,
        `unknown topic "${item.topic}": the topics are ${TOPICS.join(", ")}`,
      );
      return;
    }
    if (silent.findIndex((other) => other.topic === item.topic) !== i) {
      add(
        "silent",
        path,
        `the topic "${item.topic}" stands twice under "silent"`,
      );
    }
    const holder = withTopic.get(item.topic);
    if (holder !== undefined) {
      add(
        "silent",
        path,
        `the topic "${item.topic}" stands under "silent", but passage "${holder}" has it: a source is silent on a topic only when no passage of the file has it`,
      );
    }
  });
  return findings;
}
