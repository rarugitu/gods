// The inline markup of content texts (docs/CONTENT-FORMAT.md, "Inline
// markup"). A text is one sentence with, at most, these marks in it:
//
//   [[target|words]]   a reference: a link when the target exists and may be
//                      shown, the plain words otherwise
//   {{tag|words}}      words in another language, with their language tag
//   *words*            emphasis, for the title of a work
//   \[ \{ \* \\ …      a backslash makes the next mark a plain character
//
// Marks do not nest. This module only reads the marks; whether a target
// exists is decided by the loader (content.ts).

/** What a reference points to. */
export type RefTarget =
  /** A god or group page. `pantheon` is null for the short form (same pantheon as the file). */
  | { kind: "page"; pantheon: string | null; id: string }
  | { kind: "glossary"; id: string }
  | { kind: "plain"; id: string }
  | { kind: "external"; url: string };

export type InlineNode =
  | { type: "text"; text: string }
  | { type: "em"; text: string }
  | { type: "foreign"; lang: string; text: string }
  | { type: "ref"; target: RefTarget; text: string; offset: number };

export interface InlineIssue {
  /** Position in the text, from 0. */
  offset: number;
  message: string;
}

export interface ParsedInline {
  nodes: InlineNode[];
  issues: InlineIssue[];
}

const ID = "[a-z][a-z0-9]*(?:-[a-z0-9]+)*";
const PAGE_TARGET = new RegExp(`^(?:(${ID})/)?(${ID})$`);
const GLOSSARY_TARGET = new RegExp(`^glossary:(${ID})$`);
const PLAIN_TARGET = new RegExp(`^page:(${ID})$`);
const EXTERNAL_TARGET = /^https:\/\/[^\s|\]]+$/;
const LANGUAGE_TAG = /^[a-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/;

/** Characters a backslash may stand in front of. */
const ESCAPABLE = "\\[]{}*|";

export const TARGET_FORMS =
  '"<pantheon>/<id>" or "<id>" (a god or group page), "glossary:<id>", "page:<id>" or an "https://" address';

/** Reads the target of a reference. Returns a message when it is malformed. */
export function parseTarget(target: string): RefTarget | string {
  const glossary = GLOSSARY_TARGET.exec(target);
  if (glossary !== null) return { kind: "glossary", id: glossary[1] ?? "" };
  const plain = PLAIN_TARGET.exec(target);
  if (plain !== null) return { kind: "plain", id: plain[1] ?? "" };
  if (EXTERNAL_TARGET.test(target)) return { kind: "external", url: target };
  const page = PAGE_TARGET.exec(target);
  if (page !== null) {
    return { kind: "page", pantheon: page[1] ?? null, id: page[2] ?? "" };
  }
  return `malformed target "${target}": expected ${TARGET_FORMS}`;
}

/** Writes a target the way a reference holds it. */
export function formatTarget(target: RefTarget): string {
  switch (target.kind) {
    case "page":
      return target.pantheon === null
        ? target.id
        : `${target.pantheon}/${target.id}`;
    case "glossary":
      return `glossary:${target.id}`;
    case "plain":
      return `page:${target.id}`;
    case "external":
      return target.url;
  }
}

/** Removes the backslashes of escaped marks. */
function unescape(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (
      ch === "\\" &&
      ESCAPABLE.includes(text.charAt(i + 1)) &&
      i + 1 < text.length
    ) {
      out += text.charAt(i + 1);
      i++;
    } else {
      out += ch;
    }
  }
  return out;
}

/** Position of the first unescaped `mark` at or after `from`, or -1. */
function findMark(text: string, mark: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    if (text.charAt(i) === "\\") {
      i++;
      continue;
    }
    if (text.startsWith(mark, i)) return i;
  }
  return -1;
}

/** True when the words of a mark hold a mark themselves. */
function holdsMark(words: string): boolean {
  return (
    findMark(words, "[[", 0) >= 0 ||
    findMark(words, "]]", 0) >= 0 ||
    findMark(words, "{{", 0) >= 0 ||
    findMark(words, "}}", 0) >= 0 ||
    findMark(words, "*", 0) >= 0 ||
    findMark(words, "|", 0) >= 0
  );
}

/**
 * Reads the marks of a text. Every fault is reported with its position; the
 * faulty mark is then kept as plain text, so that `nodes` always covers the
 * whole text.
 */
export function parseInline(text: string): ParsedInline {
  const nodes: InlineNode[] = [];
  const issues: InlineIssue[] = [];
  let plain = "";
  const flush = (): void => {
    if (plain !== "") nodes.push({ type: "text", text: plain });
    plain = "";
  };
  const fault = (offset: number, message: string, raw: string): void => {
    issues.push({ offset, message });
    plain += raw;
  };

  let i = 0;
  while (i < text.length) {
    const ch = text.charAt(i);

    if (ch === "\\") {
      const next = text.charAt(i + 1);
      if (i + 1 < text.length && ESCAPABLE.includes(next)) {
        plain += next;
      } else {
        fault(
          i,
          `a backslash must stand before one of ${[...ESCAPABLE].join(" ")}; write "\\\\" for a backslash`,
          ch,
        );
        i += 1;
        continue;
      }
      i += 2;
      continue;
    }

    if (text.startsWith("[[", i)) {
      const end = findMark(text, "]]", i + 2);
      if (end < 0) {
        fault(i, 'reference "[[" is not closed by "]]"', "[[");
        i += 2;
        continue;
      }
      const raw = text.slice(i, end + 2);
      const inner = text.slice(i + 2, end);
      const bar = findMark(inner, "|", 0);
      if (bar < 0) {
        fault(
          i,
          `reference ${raw} has no words to show: write [[target|words]]`,
          raw,
        );
      } else {
        const targetText = inner.slice(0, bar).trim();
        const words = inner.slice(bar + 1);
        const target = parseTarget(targetText);
        if (typeof target === "string") {
          fault(i, `reference ${raw}: ${target}`, raw);
        } else if (words.trim() === "") {
          fault(i, `reference ${raw} has no words to show after "|"`, raw);
        } else if (words !== words.trim()) {
          fault(i, `reference ${raw}: no space next to "|" or "]]"`, raw);
        } else if (holdsMark(words)) {
          fault(
            i,
            `reference ${raw}: the words to show must be plain (no marks inside; one "|" only)`,
            raw,
          );
        } else {
          flush();
          nodes.push({ type: "ref", target, text: unescape(words), offset: i });
        }
      }
      i = end + 2;
      continue;
    }

    if (text.startsWith("{{", i)) {
      const end = findMark(text, "}}", i + 2);
      if (end < 0) {
        fault(i, 'foreign words "{{" are not closed by "}}"', "{{");
        i += 2;
        continue;
      }
      const raw = text.slice(i, end + 2);
      const inner = text.slice(i + 2, end);
      const bar = findMark(inner, "|", 0);
      const lang = bar < 0 ? "" : inner.slice(0, bar);
      const words = bar < 0 ? "" : inner.slice(bar + 1);
      if (bar < 0) {
        fault(i, `${raw} has no language tag: write {{tag|words}}`, raw);
      } else if (!LANGUAGE_TAG.test(lang)) {
        fault(i, `${raw}: "${lang}" is not a language tag`, raw);
      } else if (words.trim() === "" || words !== words.trim()) {
        fault(
          i,
          `${raw}: the words must not be empty or start or end with a space`,
          raw,
        );
      } else if (holdsMark(words)) {
        fault(
          i,
          `${raw}: the words must be plain (no marks inside; one "|" only)`,
          raw,
        );
      } else {
        flush();
        nodes.push({ type: "foreign", lang, text: unescape(words) });
      }
      i = end + 2;
      continue;
    }

    if (text.startsWith("]]", i) || text.startsWith("}}", i)) {
      const mark = text.slice(i, i + 2);
      fault(
        i,
        `"${mark}" closes nothing; write "\\${mark.charAt(0)}\\${mark.charAt(1)}" for the plain characters`,
        mark,
      );
      i += 2;
      continue;
    }

    if (ch === "*") {
      const end = findMark(text, "*", i + 1);
      const words = end < 0 ? "" : text.slice(i + 1, end);
      if (end < 0) {
        fault(
          i,
          'emphasis "*" is not closed; write "\\*" for a plain asterisk',
          ch,
        );
        i += 1;
        continue;
      }
      const raw = text.slice(i, end + 1);
      if (words.trim() === "" || words !== words.trim()) {
        fault(
          i,
          `emphasis ${raw}: the words must not be empty or start or end with a space`,
          raw,
        );
      } else if (holdsMark(words)) {
        fault(
          i,
          `emphasis ${raw}: the words must be plain (no marks inside)`,
          raw,
        );
      } else {
        flush();
        nodes.push({ type: "em", text: unescape(words) });
      }
      i = end + 1;
      continue;
    }

    plain += ch;
    i += 1;
  }
  flush();
  return { nodes, issues };
}

/** The text without its marks: what a reader sees when nothing is a link. */
export function inlineToPlain(text: string): string {
  return parseInline(text)
    .nodes.map((node) => node.text)
    .join("");
}

/**
 * Finds marks in a text that must be plain (a name, a title, an alt text).
 * Returns a message, or null when the text is plain.
 */
export function markInPlainText(text: string): string | null {
  for (const mark of ["[[", "]]", "{{", "}}"]) {
    if (text.includes(mark)) {
      return `this text must be plain, but holds "${mark}" (marks are read in sentences only)`;
    }
  }
  return null;
}
