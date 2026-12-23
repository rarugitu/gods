// Reads docs/SOURCES.md: the "Ranked list" table (the sources, in order of
// authority) and the "Where to read" table (the scans of each source).
//
// SOURCES.md is the single place where sources and their order are defined.
// Everything else (citations, the fetch plan, the library manifest) refers to
// sources by the ID column of the ranked list.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const SOURCES_PATH: string = fileURLToPath(
  new URL("../../docs/SOURCES.md", import.meta.url),
);

/** Lower-case words of letters and digits, joined by single hyphens. */
export const SOURCE_ID_PATTERN: RegExp = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export interface Source {
  /** Position in the ranked list, from 1. A lower rank has more authority. */
  rank: number;
  id: string;
  group: string;
  /** The work, without Markdown emphasis marks. */
  work: string;
  /** The work as written in the table (Markdown). */
  workMarkdown: string;
  language: string;
  translator: string;
  published: string;
  covers: string;
  /** Line of the row in SOURCES.md, from 1. */
  line: number;
}

export type ScanProvider = "archive.org" | "polona";

export interface ScanLink {
  /** Link text in the table, e.g. "vol. 1" or "Internet Archive". */
  label: string;
  url: string;
  provider: ScanProvider;
  /** archive.org item identifier, or Polona object UUID. */
  originId: string;
}

export interface ReadingRow {
  /** Ranks named in the "#" cell, e.g. [1, 6]. */
  ranks: number[];
  /** The source IDs of those ranks, in the same order. */
  sourceIds: string[];
  work: string;
  workMarkdown: string;
  /** Text of the "Scan" cell (Markdown). */
  scanMarkdown: string;
  scans: ScanLink[];
  /** The "Printing" cell, exactly as written. */
  printing: string;
  line: number;
}

export interface SourcesFile {
  sources: Source[];
  whereToRead: ReadingRow[];
}

export class SourcesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SourcesError";
  }
}

interface TableRow {
  cells: string[];
  line: number;
}

interface Table {
  header: string[];
  headerLine: number;
  rows: TableRow[];
}

/** Splits one Markdown table row into trimmed cells. `\|` is a literal bar. */
function splitRow(text: string, line: number, file: string): string[] {
  const trimmed = text.trim();
  if (
    !trimmed.startsWith("|") ||
    !trimmed.endsWith("|") ||
    trimmed.length < 2
  ) {
    throw new SourcesError(
      `${file}:${line}: malformed table row: it must start and end with "|"`,
    );
  }
  const cells: string[] = [];
  let current = "";
  const inner = trimmed.slice(1, -1);
  for (let i = 0; i < inner.length; i++) {
    const ch = inner.charAt(i);
    if (ch === "\\" && inner.charAt(i + 1) === "|") {
      current += "|";
      i++;
    } else if (ch === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (inner.endsWith("\\")) {
    throw new SourcesError(
      `${file}:${line}: malformed table row: the closing "|" is escaped`,
    );
  }
  cells.push(current.trim());
  return cells;
}

/** Reads the first table that follows the heading `## <heading>`. */
function readTable(lines: string[], heading: string, file: string): Table {
  const wanted = `## ${heading}`;
  const start = lines.findIndex((l) => l.trim() === wanted);
  if (start < 0) {
    throw new SourcesError(`${file}: heading "${wanted}" not found`);
  }
  let i = start + 1;
  for (; i < lines.length; i++) {
    const text = (lines[i] ?? "").trim();
    if (text.startsWith("## ")) break;
    if (text.startsWith("|")) break;
  }
  const headerText = lines[i];
  if (headerText === undefined || !headerText.trim().startsWith("|")) {
    throw new SourcesError(
      `${file}:${start + 1}: no table found under "${wanted}"`,
    );
  }
  const headerLine = i + 1;
  const header = splitRow(headerText, headerLine, file);
  const delimiterText = lines[i + 1] ?? "";
  const delimiterLine = i + 2;
  if (!delimiterText.trim().startsWith("|")) {
    throw new SourcesError(
      `${file}:${delimiterLine}: the table header must be followed by a delimiter row`,
    );
  }
  const delimiter = splitRow(delimiterText, delimiterLine, file);
  if (
    delimiter.length !== header.length ||
    !delimiter.every((c) => /^:?-+:?$/.test(c))
  ) {
    throw new SourcesError(
      `${file}:${delimiterLine}: malformed delimiter row: expected ${header.length} cells of dashes`,
    );
  }
  const rows: TableRow[] = [];
  for (let j = i + 2; j < lines.length; j++) {
    const text = lines[j] ?? "";
    if (text.trim() === "") break;
    const line = j + 1;
    if (!text.trim().startsWith("|")) {
      throw new SourcesError(
        `${file}:${line}: malformed table row: expected a row starting with "|" or a blank line after the table`,
      );
    }
    const cells = splitRow(text, line, file);
    if (cells.length !== header.length) {
      throw new SourcesError(
        `${file}:${line}: malformed table row: ${cells.length} cells, but the header has ${header.length}`,
      );
    }
    rows.push({ cells, line });
  }
  if (rows.length === 0) {
    throw new SourcesError(`${file}:${headerLine}: the table has no rows`);
  }
  return { header, headerLine, rows };
}

function columnIndex(table: Table, name: string, file: string): number {
  const index = table.header.indexOf(name);
  if (index < 0) {
    throw new SourcesError(
      `${file}:${table.headerLine}: the table has no "${name}" column (found: ${table.header.join(", ")})`,
    );
  }
  if (table.header.indexOf(name, index + 1) >= 0) {
    throw new SourcesError(
      `${file}:${table.headerLine}: the table has two "${name}" columns`,
    );
  }
  return index;
}

function cell(row: TableRow, index: number): string {
  return row.cells[index] ?? "";
}

/** Removes Markdown emphasis marks (`*`) and code marks (`` ` ``). */
export function plainText(markdown: string): string {
  return markdown.replace(/[*`]/g, "");
}

function parseRanked(lines: string[], file: string): Source[] {
  const table = readTable(lines, "Ranked list", file);
  const col = {
    rank: columnIndex(table, "#", file),
    id: columnIndex(table, "ID", file),
    group: columnIndex(table, "Group", file),
    work: columnIndex(table, "Work", file),
    language: columnIndex(table, "Language", file),
    translator: columnIndex(table, "Translator or editor (died)", file),
    published: columnIndex(table, "Published", file),
    covers: columnIndex(table, "Covers", file),
  };
  const sources: Source[] = [];
  const seen = new Map<string, number>();
  for (const row of table.rows) {
    const at = `${file}:${row.line}`;
    const expectedRank = sources.length + 1;
    const rankText = cell(row, col.rank);
    if (!/^[0-9]+$/.test(rankText) || Number(rankText) !== expectedRank) {
      throw new SourcesError(
        `${at}: the "#" cell is "${rankText}", expected ${expectedRank} (ranks must run 1, 2, 3… in row order)`,
      );
    }
    const idCell = cell(row, col.id);
    const idMatch = /^`([^`]*)`$/.exec(idCell);
    const id = idMatch?.[1] ?? "";
    if (idMatch === null || !SOURCE_ID_PATTERN.test(id)) {
      throw new SourcesError(
        `${at}: badly formed ID "${idCell}": expected a code span such as \`poetic-edda\` (lower-case letters, digits and single hyphens, starting with a letter)`,
      );
    }
    const earlier = seen.get(id);
    if (earlier !== undefined) {
      throw new SourcesError(
        `${at}: duplicate ID "${id}" (first used on line ${earlier})`,
      );
    }
    seen.set(id, row.line);
    const group = cell(row, col.group);
    if (!/^[A-Z]$/.test(group)) {
      throw new SourcesError(
        `${at}: the "Group" cell is "${group}", expected one capital letter`,
      );
    }
    const workMarkdown = cell(row, col.work);
    if (workMarkdown === "") {
      throw new SourcesError(`${at}: the "Work" cell is empty`);
    }
    sources.push({
      rank: expectedRank,
      id,
      group,
      work: plainText(workMarkdown),
      workMarkdown,
      language: cell(row, col.language),
      translator: cell(row, col.translator),
      published: cell(row, col.published),
      covers: cell(row, col.covers),
      line: row.line,
    });
  }
  return sources;
}

function parseScanLinks(markdown: string, at: string): ScanLink[] {
  const scans: ScanLink[] = [];
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  for (const match of markdown.matchAll(pattern)) {
    const label = match[1] ?? "";
    const url = match[2] ?? "";
    const archiveId =
      /^https:\/\/archive\.org\/details\/([A-Za-z0-9._-]+)$/.exec(url)?.[1];
    const polonaId =
      /^https:\/\/polona\.pl\/preview\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.exec(
        url,
      )?.[1];
    if (archiveId !== undefined) {
      scans.push({ label, url, provider: "archive.org", originId: archiveId });
    } else if (polonaId !== undefined) {
      scans.push({ label, url, provider: "polona", originId: polonaId });
    } else {
      throw new SourcesError(
        `${at}: scan link "${url}" is not an archive.org/details/… or polona.pl/preview/… address`,
      );
    }
  }
  if (scans.length === 0) {
    throw new SourcesError(`${at}: the "Scan" cell has no link`);
  }
  return scans;
}

function parseWhereToRead(
  lines: string[],
  sources: Source[],
  file: string,
): ReadingRow[] {
  const table = readTable(lines, "Where to read", file);
  const col = {
    ranks: columnIndex(table, "#", file),
    work: columnIndex(table, "Work", file),
    scan: columnIndex(table, "Scan", file),
    printing: columnIndex(table, "Printing", file),
  };
  const rows: ReadingRow[] = [];
  const rankSeen = new Map<number, number>();
  const urlSeen = new Map<string, number>();
  for (const row of table.rows) {
    const at = `${file}:${row.line}`;
    const ranksText = cell(row, col.ranks);
    if (!/^[0-9]+(?:\s*,\s*[0-9]+)*$/.test(ranksText)) {
      throw new SourcesError(
        `${at}: the "#" cell is "${ranksText}", expected one or more ranks separated by commas`,
      );
    }
    const ranks = ranksText.split(",").map((r) => Number(r.trim()));
    const sourceIds: string[] = [];
    for (const rank of ranks) {
      const source = sources[rank - 1];
      if (source === undefined) {
        throw new SourcesError(
          `${at}: rank ${rank} is not in the ranked list (it has ${sources.length} rows)`,
        );
      }
      const earlier = rankSeen.get(rank);
      if (earlier !== undefined) {
        throw new SourcesError(
          `${at}: rank ${rank} already has a row on line ${earlier}`,
        );
      }
      rankSeen.set(rank, row.line);
      sourceIds.push(source.id);
    }
    const scanMarkdown = cell(row, col.scan);
    const scans = parseScanLinks(scanMarkdown, at);
    for (const scan of scans) {
      const earlier = urlSeen.get(scan.url);
      if (earlier !== undefined) {
        throw new SourcesError(
          `${at}: scan ${scan.url} is already listed on line ${earlier}`,
        );
      }
      urlSeen.set(scan.url, row.line);
    }
    const workMarkdown = cell(row, col.work);
    rows.push({
      ranks,
      sourceIds,
      work: plainText(workMarkdown),
      workMarkdown,
      scanMarkdown,
      scans,
      printing: cell(row, col.printing),
      line: row.line,
    });
  }
  return rows;
}

/** Parses the text of SOURCES.md. `file` is only used in error messages. */
export function parseSources(
  markdown: string,
  file: string = "docs/SOURCES.md",
): SourcesFile {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const sources = parseRanked(lines, file);
  const whereToRead = parseWhereToRead(lines, sources, file);
  return { sources, whereToRead };
}

const cache = new Map<string, SourcesFile>();

/** Reads and parses SOURCES.md (cached per path). */
export function loadSourcesFile(path: string = SOURCES_PATH): SourcesFile {
  let parsed = cache.get(path);
  if (parsed === undefined) {
    const label = path === SOURCES_PATH ? "docs/SOURCES.md" : path;
    parsed = parseSources(readFileSync(path, "utf8"), label);
    cache.set(path, parsed);
  }
  return parsed;
}

/** The sources in ranked order (rank 1 first). */
export function loadSources(path: string = SOURCES_PATH): Source[] {
  return loadSourcesFile(path).sources;
}

/** The rows of "Where to read", with the scans of each row. */
export function loadWhereToRead(path: string = SOURCES_PATH): ReadingRow[] {
  return loadSourcesFile(path).whereToRead;
}

export function sourceById(
  id: string,
  sources: Source[] = loadSources(),
): Source | undefined {
  return sources.find((s) => s.id === id);
}

/** Rank of a source (1 is the highest authority). Throws on an unknown ID. */
export function rankOf(id: string, sources: Source[] = loadSources()): number {
  const source = sourceById(id, sources);
  if (source === undefined) {
    throw new SourcesError(
      `unknown source ID "${id}": it is not in the ranked list of SOURCES.md`,
    );
  }
  return source.rank;
}

/** The IDs from `ids` that are not in the ranked list, without repeats. */
export function unknownSourceIds(
  ids: Iterable<string>,
  sources: Source[] = loadSources(),
): string[] {
  const known = new Set(sources.map((s) => s.id));
  const unknown = new Set<string>();
  for (const id of ids) {
    if (!known.has(id)) unknown.add(id);
  }
  return [...unknown];
}

/** The scans that serve a source, from "Where to read". Empty if none. */
export function scansOf(
  id: string,
  file: SourcesFile = loadSourcesFile(),
): ScanLink[] {
  rankOf(id, file.sources);
  return file.whereToRead
    .filter((row) => row.sourceIds.includes(id))
    .flatMap((row) => row.scans);
}
