// Writes an approval by the checks into the text of a content file
// (tools/content/approve.ts). Only the lines of that one approval are
// written; every other line of the file stays as it is, comments included. A
// YAML library would write the whole file anew, so the lines are placed by
// hand, and the result is read back and compared before anyone uses it.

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

/** The file is written in a form this module does not write into. */
export class ApprovalTextError extends Error {
  override name = "ApprovalTextError";
}

function entryLines(
  lang: string,
  approval: ChecksApproval,
  indent: string,
): string[] {
  const inner = `${indent}${indent}`;
  return [
    `${indent}${lang}:`,
    `${inner}by: ${approval.by}`,
    `${inner}date: ${approval.date}`,
    `${inner}fingerprint: ${approval.fingerprint}`,
    ...(approval.with === undefined ? [] : [`${inner}with: ${approval.with}`]),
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

/** The value of a file without one approval: what must not change. */
function without(text: string, lang: string): unknown {
  const value = parse(text) as Record<string, unknown>;
  const { [lang]: _gone, ...others } = (value["approvals"] ?? {}) as Record<
    string,
    unknown
  >;
  return { ...value, approvals: others };
}

/**
 * The text of a content file with the approval of a language set: added, or
 * put in the place of the one that is there. Throws an `ApprovalTextError`
 * when the approvals are not written one key to a line, or when anything but
 * that approval would read differently afterwards.
 */
export function withApproval(
  text: string,
  lang: string,
  approval: ChecksApproval,
): string {
  const counter = new LineCounter();
  const document = parseDocument(text, { lineCounter: counter });
  const contents = document.contents;
  if (document.errors.length > 0 || !isMap(contents) || contents.flow) {
    throw new ApprovalTextError("the file is not a plain block of keys");
  }
  /** The index of the line a key stands on. */
  const lineOfKey = (key: unknown): number => {
    const offset = isScalar(key) ? key.range?.[0] : undefined;
    if (offset === undefined) {
      throw new ApprovalTextError("a key has no place in the file");
    }
    return counter.linePos(offset).line - 1;
  };
  const nameOf = (key: unknown): string =>
    isScalar(key) ? String(key.value) : "";

  const lines = text.replace(/\n+$/, "").split("\n");
  const pair = contents.items.find((item) => nameOf(item.key) === "approvals");
  if (pair === undefined) {
    lines.push("approvals:", ...entryLines(lang, approval, "  "));
  } else {
    const block = pair.value;
    const first = isMap(block) ? block.items[0] : undefined;
    if (!isMap(block) || block.flow === true || first === undefined) {
      throw new ApprovalTextError(
        '"approvals" is not written as a block, one key to a line',
      );
    }
    const firstLine = lines[lineOfKey(first.key)] ?? "";
    const indent = firstLine.slice(
      0,
      firstLine.length - firstLine.trimStart().length,
    );
    const old = block.items.find((item) => nameOf(item.key) === lang);
    if (old === undefined) {
      const end = endOfBlock(lines, lineOfKey(pair.key), 0);
      lines.splice(end, 0, ...entryLines(lang, approval, indent));
    } else {
      const start = lineOfKey(old.key);
      const end = endOfBlock(lines, start, indent.length);
      lines.splice(start, end - start, ...entryLines(lang, approval, indent));
    }
  }
  const result = `${lines.join("\n")}\n`;

  const written = (
    parse(result) as { approvals?: Record<string, unknown> } | null
  )?.approvals?.[lang];
  if (
    !isDeepStrictEqual(written, { ...approval }) ||
    !isDeepStrictEqual(without(result, lang), without(text, lang))
  ) {
    throw new ApprovalTextError(
      "the approval cannot be written without changing something else in the file",
    );
  }
  return result;
}
