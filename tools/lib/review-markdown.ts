// Markdown for the review sheets, written for the way GitHub renders it:
// escaping of text that comes from the content, table cells, anchors, quoted
// passages, and a word-by-word comparison of two forms of a quote.
//
// Text from the content is never trusted to be free of Markdown: a quote may
// hold an asterisk, a square bracket, a pipe or a line that starts with a
// number and a full stop. Everything that is not written by this tool goes
// through `escapeMarkdown` (or `escapeAttribute` inside an HTML tag).

/**
 * Escapes text so that GitHub shows it character for character.
 *
 * - `&`, `<`, `>` become entities, so that no tag and no entity is read.
 * - `\`, `` ` ``, `*`, `_`, `[`, `]`, `|`, `~` and `$` get a backslash. The
 *   pipe matters in tables, the dollar sign because GitHub reads `$…$` as a
 *   formula.
 * - At the start of a line, the characters that would open a heading, a list
 *   or a rule (`#`, `+`, `-`, `=`, and a number before `.` or `)`) are
 *   escaped too.
 *
 * Line breaks are kept; the caller decides what a line break becomes.
 */
export function escapeMarkdown(text: string): string {
  return text
    .split("\n")
    .map((line) =>
      line
        .replace(/[\\`*_[\]|~$]/g, (ch) => `\\${ch}`)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/^(\s*)([#+\-=])/, "$1\\$2")
        .replace(/^(\s*[0-9]+)([.)])/, "$1\\$2"),
    )
    .join("\n");
}

/** Escapes text for the value of an HTML attribute in double quotes. */
export function escapeAttribute(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\s+/g, " ");
}

/**
 * Text as inline code, for ids, keys, paths and fingerprints. The fence is
 * longer than any run of backticks in the text, and a line break becomes a
 * space, so the code never ends early. Not for text that may hold a pipe and
 * goes into a table.
 */
export function code(text: string): string {
  const flat = text.replace(/\s+/g, " ");
  let longest = 0;
  for (const run of flat.match(/`+/g) ?? []) {
    longest = Math.max(longest, run.length);
  }
  const fence = "`".repeat(longest + 1);
  const pad = flat.startsWith("`") || flat.endsWith("`") ? " " : "";
  return `${fence}${pad}${flat}${pad}${fence}`;
}

/** The lines of a stored text: runs of spaces are one space, ends are trimmed. */
export function textLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line, i, all) => line !== "" || (i > 0 && i < all.length - 1));
}

/**
 * A passage as a block quote, word for word, each line of the passage on a
 * line of its own. `indent` is put before every line, for a quote inside a
 * list item.
 */
export function blockQuote(text: string, indent = ""): string[] {
  const lines = textLines(text);
  return lines.map((line, i) => {
    if (line === "") return `${indent}>`;
    // A backslash at the end of a line is a line break that GitHub keeps.
    const more = i < lines.length - 1 && lines[i + 1] !== "";
    return `${indent}> ${escapeMarkdown(line)}${more ? "\\" : ""}`;
  });
}

/** Markdown for one table cell: no line break and no bare pipe may be left. */
export function cell(markdown: string): string {
  const flat = markdown
    .split("\n")
    .map((line) => line.trim())
    .join("<br>");
  return flat === "" ? " " : flat;
}

/** A table: the header row, then the rows. Every cell is already Markdown. */
export function table(
  header: readonly string[],
  rows: readonly (readonly string[])[],
): string[] {
  const line = (cells: readonly string[]): string =>
    `| ${cells.map(cell).join(" | ")} |`;
  return [line(header), `|${header.map(() => "---").join("|")}|`].concat(
    rows.map(line),
  );
}

/** An id for an anchor: lower-case letters, digits and hyphens. */
export function anchorId(...parts: string[]): string {
  return parts
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The target of an in-page link: put it inside a heading or a table cell. */
export function anchor(id: string): string {
  return `<a id="${escapeAttribute(id)}"></a>`;
}

/** A link. The words are Markdown already; the address is escaped here. */
export function link(words: string, url: string): string {
  const safe = url.replace(/[\s()<>\\]/g, (ch) => encodeURIComponent(ch));
  return `[${words}](${safe})`;
}

// ---------------------------------------------------------------------------
// Comparing two forms of a quote

export interface DiffToken {
  /** A word, a run of punctuation marks, or `\n` for a line break. */
  text: string;
  /** True when a space stands before it. */
  spaced: boolean;
  /** True when the other form has no such piece at this place. */
  changed: boolean;
}

/** Marks that open a word and marks that close it; a bracket belongs to its word. */
const PIECES = /^([„“”"«»‘’'(]*)(.*?)([,.;:!?…„“”"«»‘’')—–-]*)$/u;

/**
 * Cuts a text into the pieces that are compared: words, and the punctuation
 * before and after a word on its own, so that "lampy," and "lampy" differ by
 * the comma alone.
 */
function pieces(text: string): Omit<DiffToken, "changed">[] {
  const out: Omit<DiffToken, "changed">[] = [];
  textLines(text).forEach((line, i) => {
    if (i > 0) out.push({ text: "\n", spaced: false });
    for (const word of line.split(" ")) {
      if (word === "") continue;
      const match = PIECES.exec(word);
      const parts = [match?.[1], match?.[2], match?.[3]].filter(
        (part) => part !== undefined && part !== "",
      );
      (parts.length === 0 ? [word] : parts).forEach((part, n) => {
        out.push({ text: part ?? "", spaced: n === 0 });
      });
    }
  });
  return out;
}

/**
 * Compares two forms of one quote piece by piece and marks, in each, the
 * pieces the other form does not have at that place (longest common run).
 */
export function diffWords(
  a: string,
  b: string,
): { a: DiffToken[]; b: DiffToken[] } {
  const left = pieces(a);
  const right = pieces(b);
  // lengths[i][j]: the longest common run of left[i…] and right[j…].
  const lengths: number[][] = [];
  for (let i = 0; i <= left.length; i++) {
    lengths.push(new Array<number>(right.length + 1).fill(0));
  }
  const at = (i: number, j: number): number => lengths[i]?.[j] ?? 0;
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      const row = lengths[i];
      if (row === undefined) continue;
      row[j] =
        left[i]?.text === right[j]?.text
          ? at(i + 1, j + 1) + 1
          : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }
  const outA: DiffToken[] = [];
  const outB: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    const pieceA = left[i];
    const pieceB = right[j];
    if (
      pieceA !== undefined &&
      pieceB !== undefined &&
      pieceA.text === pieceB.text
    ) {
      outA.push({ ...pieceA, changed: false });
      outB.push({ ...pieceB, changed: false });
      i++;
      j++;
    } else if (
      pieceB !== undefined &&
      (pieceA === undefined || at(i, j + 1) >= at(i + 1, j))
    ) {
      outB.push({ ...pieceB, changed: pieceB.text !== "\n" });
      j++;
    } else if (pieceA !== undefined) {
      outA.push({ ...pieceA, changed: pieceA.text !== "\n" });
      i++;
    }
  }
  return { a: outA, b: outB };
}

/** One form of a compared quote as lines of Markdown: changed pieces in bold. */
function diffMarkdown(form: readonly DiffToken[]): string[] {
  const lines: string[] = [];
  let line = "";
  let bold = false;
  const close = (): void => {
    if (bold) line += "</strong>";
    bold = false;
  };
  for (const token of form) {
    if (token.text === "\n") {
      close();
      lines.push(line);
      line = "";
      continue;
    }
    // One pair of tags for pieces that changed side by side.
    if (bold && (!token.changed || token.spaced)) close();
    if (token.spaced && line !== "") line += " ";
    if (token.changed && !bold) {
      line += "<strong>";
      bold = true;
    }
    line += escapeMarkdown(token.text);
  }
  close();
  lines.push(line);
  return lines;
}

/** One form of a compared quote for a table cell. */
export function diffCell(form: readonly DiffToken[]): string {
  return diffMarkdown(form).join("<br>");
}

/** One form of a compared quote as a block quote. */
export function diffQuote(form: readonly DiffToken[], indent = ""): string[] {
  const lines = diffMarkdown(form);
  return lines.map(
    (line, i) => `${indent}> ${line}${i < lines.length - 1 ? "\\" : ""}`,
  );
}
