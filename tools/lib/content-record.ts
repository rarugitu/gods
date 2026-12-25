// Writes one record, the stamp of a checker or an approval by the checks,
// into the text of a content file (tools/content/stamp.ts,
// tools/content/approve.ts). Only the lines of that one record are written;
// every other line of the file stays as it is, comments included. A YAML
// library would write the whole file anew, so the lines are placed by hand,
// and the result is read back and compared before anyone uses it.

import {
  closeSync,
  chmodSync,
  fsyncSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";

import { LineCounter, isMap, isScalar, parse, parseDocument } from "yaml";

/**
 * What the tool records. `by` has one value only: an approval by the owner
 * is never written by a tool.
 */
export interface ChecksApproval {
  by: "checks";
  date: string;
  fingerprint: string;
  /** Glossary entries only: the page the entry is approved with. */
  with?: string;
}

/** The last act of a checker (`StampSchema`). */
export interface CheckerStamp {
  date: string;
  fingerprint: string;
  /** A translation only: the text it was compared with. */
  of?: string;
}

/** The parts of a content file that hold records, one for each language. */
export type RecordBlock = "checked" | "approvals";

/** A record cannot be written, or not without touching something else. */
export class RecordError extends Error {
  override name = "RecordError";
}

function entryLines(
  lang: string,
  record: ChecksApproval | CheckerStamp,
  indent: string,
): string[] {
  const inner = `${indent}${indent}`;
  return [
    `${indent}${lang}:`,
    ...Object.entries(record).map(([key, value]) => `${inner}${key}: ${value}`),
  ];
}

/** True for a line that belongs to no entry: empty, or a comment alone. */
function isLoose(line: string): boolean {
  return /^\s*(?:#.*)?$/.test(line);
}

/** The index after the last line of a block that starts at `start`, without the loose lines at its end. */
function endOfBlock(
  lines: readonly string[],
  start: number,
  indent: number,
): number {
  let end = start + 1;
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (isLoose(line)) continue;
    if (line.length - line.trimStart().length <= indent) break;
    end = i + 1;
  }
  return end;
}

/** The value of a file without one record: what must not change. */
function without(text: string, block: RecordBlock, lang: string): unknown {
  const value = parse(text) as Record<string, unknown>;
  const { [lang]: _gone, ...others } = (value[block] ?? {}) as Record<
    string,
    unknown
  >;
  return { ...value, [block]: others };
}

/**
 * The text of a content file with the record of a language set in a block:
 * added, or put in the place of the one that is there. The fields are
 * written in the order they have in `record`. Throws a `RecordError` when
 * the block is not written one key to a line, or when anything but that
 * record would read differently afterwards.
 */
export function withRecord(
  text: string,
  block: RecordBlock,
  lang: string,
  record: ChecksApproval | CheckerStamp,
): string {
  const counter = new LineCounter();
  const document = parseDocument(text, { lineCounter: counter });
  const contents = document.contents;
  if (document.errors.length > 0 || !isMap(contents) || contents.flow) {
    throw new RecordError("the file is not a plain block of keys");
  }
  /** The index of the line a key stands on. */
  const lineOfKey = (key: unknown): number => {
    const offset = isScalar(key) ? key.range?.[0] : undefined;
    if (offset === undefined) {
      throw new RecordError("a key has no place in the file");
    }
    return counter.linePos(offset).line - 1;
  };
  const nameOf = (key: unknown): string =>
    isScalar(key) ? String(key.value) : "";

  const lines = text.replace(/\n+$/, "").split("\n");
  const pair = contents.items.find((item) => nameOf(item.key) === block);
  if (pair === undefined) {
    // A new block goes to the end, but a stamp stands above the approvals
    // that rest on it.
    const next = contents.items.find(
      (item) => nameOf(item.key) === "approvals",
    );
    lines.splice(
      next === undefined ? lines.length : lineOfKey(next.key),
      0,
      `${block}:`,
      ...entryLines(lang, record, "  "),
    );
  } else {
    const map = pair.value;
    const first = isMap(map) ? map.items[0] : undefined;
    if (!isMap(map) || map.flow === true || first === undefined) {
      throw new RecordError(
        `"${block}" is not written as a block, one key to a line`,
      );
    }
    const firstLine = lines[lineOfKey(first.key)] ?? "";
    const indent = firstLine.slice(
      0,
      firstLine.length - firstLine.trimStart().length,
    );
    const old = map.items.find((item) => nameOf(item.key) === lang);
    if (old === undefined) {
      const end = endOfBlock(lines, lineOfKey(pair.key), 0);
      lines.splice(end, 0, ...entryLines(lang, record, indent));
    } else {
      const start = lineOfKey(old.key);
      const end = endOfBlock(lines, start, indent.length);
      lines.splice(start, end - start, ...entryLines(lang, record, indent));
    }
  }
  const result = `${lines.join("\n")}\n`;

  // Read back as anyone will read it. Lines after the end mark of a document
  // (`...`), for one, make a file that cannot be read at all.
  const readBack = parseDocument(result);
  const written =
    readBack.errors.length > 0
      ? undefined
      : (
          readBack.toJS() as Partial<
            Record<RecordBlock, Record<string, unknown>>
          > | null
        )?.[block]?.[lang];
  if (
    written === undefined ||
    !isDeepStrictEqual(written, { ...record }) ||
    !isDeepStrictEqual(without(result, block, lang), without(text, block, lang))
  ) {
    throw new RecordError(
      "the record cannot be written without changing something else in the file",
    );
  }
  return result;
}

/**
 * Puts a new text in the place of a file in one step. The text is written to
 * a file of its own beside it, which then takes its name: nobody ever reads
 * half a file, and a run that breaks off leaves the old one. That second file
 * also keeps two runs apart, because only one can make it.
 *
 * `before` is the text the new one was made from. When the file holds
 * another text by now, somebody has edited it: it is left alone, and a
 * `RecordError` says so.
 */
export function replaceFile(file: string, before: string, after: string): void {
  const target = realpathSync(file);
  // The loader passes over names that begin with a full stop.
  const waiting = join(dirname(target), `.${basename(target)}.unfinished`);
  let handle: number;
  try {
    handle = openSync(waiting, "wx");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    throw new RecordError(
      `another run is changing this file; if none is, delete ${waiting}`,
    );
  }
  let renamed = false;
  try {
    try {
      writeFileSync(handle, after);
      fsyncSync(handle);
    } finally {
      closeSync(handle);
    }
    chmodSync(waiting, statSync(target).mode);
    if (readFileSync(target, "utf8") !== before) {
      throw new RecordError(
        "the file was edited in the meantime, and is left as it is now",
      );
    }
    renameSync(waiting, target);
    renamed = true;
  } finally {
    // Once it has taken the name, a file that waits is that of another run.
    if (!renamed) rmSync(waiting, { force: true });
  }
}
