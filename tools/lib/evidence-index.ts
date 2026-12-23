// The overview of one god's evidence: evidence/<pantheon>/<god>/index.md.
//
// It is written for the Drafter and the owner from the evidence files of
// the god's folder, and from nothing else: which sources were harvested and
// how fully, and then, topic by topic and story by story, what each source
// says, in the order of the sources' rank. It holds no date of its own and
// no path of the machine, so the same files always give the same text, and
// `--index --check` of the tool can tell a stale one.
//
// No pantheon, language or source is named in this file: they are data.

import type { Citation } from "./content-schema.ts";
import {
  EVIDENCE_EXTENSION,
  INDEX_NAME,
  STORY_TOPIC,
  TOPICS,
  evidenceFolder,
} from "./evidence.ts";
import type { EvidencePassage, LoadedEvidence, Topic } from "./evidence.ts";
import type { EvidenceContext } from "./evidence-library.ts";
import { coveredGods } from "./names.ts";
import { code, escapeMarkdown, table } from "./review-markdown.ts";
import { printedCitation } from "./review-parts.ts";

/** The path of a god's overview, relative to the project root. */
export function indexPath(god: string): string {
  return `${evidenceFolder(god)}/${INDEX_NAME}`;
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** A text on one line, escaped for Markdown. */
function flat(text: string): string {
  return escapeMarkdown(text.replace(/\s+/gu, " ").trim());
}

function pagesText(pages: readonly number[]): string {
  return `scan page${pages.length === 1 ? "" : "s"} ${pages.join(", ")}`;
}

function codes(values: readonly string[]): string {
  return values.map(code).join(", ");
}

interface Placed {
  file: LoadedEvidence;
  rank: number;
  passage: EvidencePassage;
}

/** The address of a passage as its file gives it: the work, then the passage. */
function address(passage: EvidencePassage): string {
  return passage.work === undefined
    ? passage.passage
    : `${passage.work} ${passage.passage}`;
}

/**
 * A passage as a citation prints it, where the data files can name its
 * source ("Testor, *The Trials* 1–4, trans. Translator"); its bare address
 * otherwise.
 */
function citationOf(context: EvidenceContext, placed: Placed): string {
  const { model } = context;
  const { passage, file } = placed;
  if (
    model.defaultLanguage === "" ||
    !model.sourceLabels.some((labels) => labels.id === file.source)
  ) {
    return flat(address(passage));
  }
  const cite: Citation = {
    source: file.source,
    passage: passage.passage,
    volume: passage.volume,
    pages: passage.pages,
  };
  if (passage.work !== undefined) cite.work = passage.work;
  return printedCitation(model, cite, model.defaultLanguage);
}

function passageLines(
  context: EvidenceContext,
  placed: Placed,
  under: string,
): string[] {
  const { passage, file } = placed;
  const lines = [
    `- ${code(file.source)} ${code(passage.id)}: ${citationOf(context, placed)} (${code(passage.volume)}, ${pagesText(passage.pages)})`,
    `  - Says: ${flat(passage.says)}`,
  ];
  if (passage.original !== undefined) {
    lines.push(
      `  - Original text: ${flat(passage.original.passage)} (${pagesText(passage.original.pages)})`,
    );
  }
  const note = (passage.note ?? "").trim();
  if (note !== "") lines.push(`  - Note: ${flat(note)}`);
  const others = passage.topics
    .filter((topic) => topic !== under)
    .map((topic) =>
      topic === STORY_TOPIC && passage.story !== undefined
        ? `${code(topic)} (${code(passage.story)})`
        : code(topic),
    );
  if (others.length > 0) lines.push(`  - Also under: ${others.join(", ")}`);
  return lines;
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
    (file.doc.passages ?? []).map((passage) => ({
      file,
      rank: rankOf(file.source),
      passage,
    })),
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
    "An overview, in the order of the sources' rank: what each source says on each topic, in the Harvester's words. The quotes, the forms of the names and the record of each search are in the file of the source.",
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

  lines.push("", "## Passages by topic");
  for (const topic of TOPICS) {
    const here = placed.filter((item) => item.passage.topics.includes(topic));
    lines.push("", `### ${code(topic)}`, "");
    if (here.length === 0) {
      lines.push("No passage.");
    } else if (topic === STORY_TOPIC) {
      const stories = [
        ...new Set(here.map((item) => item.passage.story ?? "")),
      ].sort(compare);
      stories.forEach((story, i) => {
        if (i > 0) lines.push("");
        lines.push(`#### ${code(story)}`, "");
        for (const item of here) {
          if ((item.passage.story ?? "") !== story) continue;
          lines.push(...passageLines(context, item, topic));
        }
      });
    } else {
      for (const item of here) {
        lines.push(...passageLines(context, item, topic));
      }
    }
    const silent = ordered.flatMap((file) =>
      (file.doc.silent ?? [])
        .filter((item) => item.topic === (topic as Topic))
        .map((item) => `- ${code(file.source)}: ${flat(item.how)}`),
    );
    if (silent.length > 0) lines.push("", "Silent:", "", ...silent);
  }
  return `${lines.join("\n")}\n`;
}
