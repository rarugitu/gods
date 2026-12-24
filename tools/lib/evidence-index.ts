// The overview of one god's evidence: evidence/<pantheon>/<god>/index.md.
//
// It is written for the Drafter and the Checker from the evidence files of
// the god's folder: which sources were harvested and how fully; then, topic
// by topic and story by story, one line for each passage, in the order of
// the sources' rank. A passage is named `source#id`, which leads to the
// passage in the file of its source: the overview is an index to the files
// and does not repeat them. (A first form gave every passage in full under
// each of its topics, and was as long as the files together.)
//
// Beside the evidence files it reads the rank of the sources (the sources
// list) and the sources that cover the god's pantheon (the gods list), and
// nothing else. It holds no date of its own and no path of the machine, and
// nothing in it is ordered by a locale, so the same files always give the
// same text, and the tool can tell a stale one (`staleIndexFindings`,
// `--index --check`).
//
// No pantheon, language or source is named in this file: they are data.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  EVIDENCE_EXTENSION,
  INDEX_NAME,
  STORY_TOPIC,
  TOPICS,
  VARIANT_TOPIC,
  evidenceFinding,
  evidenceFolder,
} from "./evidence.ts";
import type {
  EvidenceFinding,
  EvidencePassage,
  LoadedEvidence,
} from "./evidence.ts";
import type { EvidenceCheck, EvidenceContext } from "./evidence-library.ts";
import { coveredGods } from "./names.ts";
import { code, escapeMarkdown, table } from "./review-markdown.ts";

/** The path of a god's overview, relative to the project root. */
export function indexPath(god: string): string {
  return `${evidenceFolder(god)}/${INDEX_NAME}`;
}

/** The longest summary a line under a topic or a story prints, in characters. */
export const SUMMARY_LENGTH = 150;

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** A text on one line. */
function oneLine(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

/**
 * A text escaped for Markdown, to stand inside a line. `escapeMarkdown`
 * also escapes what would open a list or a heading at the start of a line
 * ("1." becomes "1\."); nothing here starts a line, so a letter stands in
 * front while the text is escaped.
 */
function inline(text: string): string {
  return escapeMarkdown(`a${text}`).slice(1);
}

/** A text on one line, escaped for Markdown. */
function flat(text: string): string {
  return inline(oneLine(text));
}

/**
 * The opening of a text on one line: whole when it has up to `SUMMARY_LENGTH`
 * characters, and cut after a whole word, with "…", when it is longer.
 */
export function summaryOf(text: string): string {
  // By characters, not by units of the string: none is cut in two.
  const characters = Array.from(oneLine(text));
  if (characters.length <= SUMMARY_LENGTH) return characters.join("");
  // The last space among the first characters and the one after them: what
  // stands before it is whole words.
  const space = characters.lastIndexOf(" ", SUMMARY_LENGTH);
  const kept = characters.slice(0, space > 0 ? space : SUMMARY_LENGTH).join("");
  return `${kept.replace(/[\s,;:(–—-]+$/u, "")}…`;
}

function codes(values: readonly string[]): string {
  return values.map(code).join(", ");
}

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

interface Placed {
  file: LoadedEvidence;
  passage: EvidencePassage;
}

/** The name of a passage in the overview: its source and its id in the file. */
function reference(placed: Placed): string {
  return code(`${placed.file.source}#${placed.passage.id}`);
}

/** The address of a passage as its file gives it: the work, then the passage. */
function address(passage: EvidencePassage): string {
  return passage.work === undefined
    ? passage.passage
    : `${passage.work} ${passage.passage}`;
}

/**
 * A passage on one line, under a topic or a story: its name, its address as
 * the file gives it (as code, so that it is read letter for letter and
 * "1.5" is not taken for the number of a list), and the opening of what it
 * says. Under the topic of
 * variants the line ends with the opening of the note, which says what the
 * passage disagrees with.
 */
function referenceLine(placed: Placed, withNote = false): string {
  const { passage } = placed;
  const note = (passage.note ?? "").trim();
  return `- ${reference(placed)} ${code(address(passage))}: ${inline(summaryOf(passage.says))}${withNote && note !== "" ? ` Note: ${inline(summaryOf(note))}` : ""}`;
}

/**
 * The overview of one god as Markdown. `files` are the god's evidence files
 * that passed the check.
 */
export function renderIndex(
  context: EvidenceContext,
  god: string,
  files: readonly LoadedEvidence[],
): string {
  const rankOf = (source: string): number =>
    context.sources.find((item) => item.id === source)?.rank ??
    Number.MAX_SAFE_INTEGER;
  const ordered = [...files].sort(
    (a, b) =>
      rankOf(a.source) - rankOf(b.source) || compare(a.source, b.source),
  );
  const placed: Placed[] = ordered.flatMap((file) =>
    (file.doc.passages ?? []).map((passage) => ({ file, passage })),
  );
  const silentOn = (file: LoadedEvidence): string[] =>
    TOPICS.filter((topic) =>
      (file.doc.silent ?? []).some((item) => item.topic === topic),
    );

  const lines: string[] = [
    `# Evidence for ${code(god)}`,
    "",
    `Written by \`node tools/evidence/check.ts --index ${god}\` from the evidence files of this folder. Do not edit it: change an evidence file and run the command again.`,
    "",
    `An overview in three parts: the sources that were harvested; what they have on each topic; and what they have on each story. Under a topic and under a story a passage has one line, in the order of the sources' rank: its name, its address and the opening of what it says, in the Harvester's words. The name is ${code("source#id")}: the passage with that id in the file of that source. The whole of what a passage says, its scan pages, its quotes, its note and the forms of its names are in that file, and so is the record of each search.`,
    "",
    "## Sources",
    "",
  ];
  lines.push(
    ...table(
      [
        "Rank",
        "Source",
        "File",
        "Harvested",
        "Coverage",
        "Passages",
        "Quotes",
        "Silent on",
      ],
      ordered.map((file) => {
        const passages = file.doc.passages ?? [];
        const silent = silentOn(file);
        return [
          String(rankOf(file.source)),
          code(file.source),
          `[${file.source}${EVIDENCE_EXTENSION}](${file.source}${EVIDENCE_EXTENSION})`,
          file.doc.harvested,
          file.doc.coverage,
          String(passages.length),
          String(
            passages.reduce((sum, passage) => sum + passage.quotes.length, 0),
          ),
          silent.length === 0 ? "–" : codes(silent),
        ];
      }),
    ),
  );
  lines.push("");
  const partial = ordered.filter((file) => file.doc.coverage === "partial");
  if (partial.length > 0) {
    lines.push(
      "Not read, where the coverage is partial:",
      "",
      ...partial.map(
        (file) => `- ${code(file.source)}: ${flat(file.doc.unread ?? "")}`,
      ),
      "",
    );
  }

  const covering = context.sources.filter((source) =>
    coveredGods(source, context.gods).some((item) => item.key === god),
  );
  const missing = covering
    .filter((source) => !files.some((file) => file.source === source.id))
    .map((source) => source.id);
  lines.push(
    missing.length === 0
      ? "Every source that covers this pantheon has an evidence file here."
      : `No evidence file here yet, of the sources that cover this pantheon: ${codes(missing)}.`,
  );
  const allSilent = TOPICS.filter(
    (topic) =>
      files.length > 0 && files.every((file) => silentOn(file).includes(topic)),
  );
  lines.push(
    "",
    allSilent.length === 0
      ? "No topic is one that every source above is silent on."
      : `Every source above is silent on: ${codes(allSilent)}.`,
  );

  const told = placed.filter((item) =>
    item.passage.topics.includes(STORY_TOPIC),
  );
  const stories = [
    ...new Set(told.map((item) => item.passage.story ?? "")),
  ].sort(compare);

  lines.push("", "## By topic");
  for (const topic of TOPICS) {
    const here = placed.filter((item) => item.passage.topics.includes(topic));
    lines.push("", `### ${code(topic)}`, "");
    if (here.length === 0) {
      lines.push("No passage.");
    } else if (topic === STORY_TOPIC) {
      lines.push(
        `${count(here.length, "passage", "passages")} in ${count(stories.length, "story", "stories")}: under "By story" below.`,
      );
    } else {
      lines.push(
        ...here.map((item) => referenceLine(item, topic === VARIANT_TOPIC)),
      );
    }
    const silent = ordered.flatMap((file) =>
      (file.doc.silent ?? [])
        .filter((item) => item.topic === topic)
        .map((item) => `- ${code(file.source)}: ${flat(item.how)}`),
    );
    if (silent.length > 0) lines.push("", "Silent:", "", ...silent);
  }

  lines.push("", "## By story");
  if (stories.length === 0) lines.push("", "No passage.");
  for (const story of stories) {
    lines.push(
      "",
      `### ${code(story)}`,
      "",
      ...told
        .filter((item) => (item.passage.story ?? "") === story)
        .map((item) => referenceLine(item)),
    );
  }

  return `${lines.join("\n")}\n`;
}

/**
 * The overviews on disk that are not what the evidence files give now: one
 * finding for each. An overview is compared only when every evidence file
 * of its folder was checked and none has an error, because it is made of
 * files that pass; a folder without an overview is not a finding, the
 * overview being written on request. `only` are the limits of the check.
 */
export function staleIndexFindings(
  root: string,
  context: () => EvidenceContext,
  check: EvidenceCheck,
  only: readonly string[] = [],
): EvidenceFinding[] {
  const findings: EvidenceFinding[] = [];
  const gods = [...new Set(check.loaded.map((file) => file.god))];
  for (const god of gods) {
    const folder = evidenceFolder(god);
    const whole =
      only.length === 0 ||
      only.some((limit) => folder === limit || folder.startsWith(`${limit}/`));
    if (!whole) continue;
    const faulty = check.findings.some(
      (item) => item.severity === "error" && item.file.startsWith(`${folder}/`),
    );
    if (faulty) continue;
    const file = indexPath(god);
    const path = join(root, file);
    if (!existsSync(path)) continue;
    const files = check.loaded.filter((item) => item.god === god);
    if (readFileSync(path, "utf8") === renderIndex(context(), god, files))
      continue;
    findings.push(
      evidenceFinding(
        "index-stale",
        file,
        `the overview is not what the evidence files give now: write it again with "node tools/evidence/check.ts --index ${god}"`,
      ),
    );
  }
  return findings;
}
