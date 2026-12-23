// What the build knows about a stored page before any numbering mode looks
// at it: its lines, its class, the words of its head, its lines of verse and
// the numbers printed with them. Shared by the core (passages-build.ts) and
// by the modes (passages-modes/); it must not import either of them.

import type { Page } from "./library.ts";

/** E: empty or nearly so. S: short. V: verse. P: prose. See `PageFacts`. */
export type PageClass = "E" | "S" | "V" | "P";

// ---------------------------------------------------------------------------
// Scan pages by their index
//
// A page is known by its scan page index (`Page.index`), never by its place
// in the list of stored pages. The two differ: the index is the leaf number
// of the scan, the scans of the Internet Archive start at leaf 1, and leaves
// that the scan record leaves out are not stored, so the indexes of a volume
// can start above 0 and have gaps.

/** A leaf that is not stored: a page without text. */
function missingPage(index: number): Page {
  return { index, printed: null, lang: "und", text: "" };
}

/**
 * The pages of a volume as a list in which place and index are the same:
 * `result[i].index === i`, from 0 to the highest index. Indexes that are
 * not stored (before the first page, and leaves that were left out) are
 * filled with pages without text. `stored` must be in rising order of
 * index, as the library keeps it.
 */
export function pagesByIndex(stored: readonly Page[]): Page[] {
  const pages: Page[] = [];
  for (const page of stored) {
    if (!Number.isInteger(page.index) || page.index < pages.length) {
      throw new Error(
        `scan page ${page.index} is out of order: the stored pages must rise by index`,
      );
    }
    while (pages.length < page.index) pages.push(missingPage(pages.length));
    pages.push(page);
  }
  return pages;
}

/**
 * One more than the highest scan page index of a volume: what an index
 * records as `pageCount`. Every scan page index is below it.
 */
export function pageBound(stored: readonly Page[]): number {
  return (stored[stored.length - 1]?.index ?? -1) + 1;
}

/** The stored page with a scan page index, or null if it is not stored. */
export function pageAt(stored: readonly Page[], index: number): Page | null {
  // The usual case first: no gaps before it, or a start at 0 or 1.
  for (const guess of [index, index - 1]) {
    const page = stored[guess];
    if (page?.index === index) return page;
  }
  return stored.find((page) => page.index === index) ?? null;
}

// ---------------------------------------------------------------------------
// What a page looks like

/** A line that reads as running text: at least three words of small letters. */
export function isTextLine(line: string): boolean {
  return (line.match(/\p{Ll}{3,}/gu) ?? []).length >= 3;
}

export function letterCount(text: string): number {
  return (text.match(/\p{L}/gu) ?? []).length;
}

export interface PageFacts {
  index: number;
  /** The lines of the page that are not empty. */
  lines: string[];
  /**
   * For each of `lines`, whether an empty line stood before it in the stored
   * text.
   */
  afterGap: boolean[];
  /** Lines that read as running text. */
  textLines: number;
  /**
   * E: empty or nearly so. S: short (a half title, a plate with stray
   * signs). V: verse (three quarters of its text lines start with a
   * capital). P: prose.
   */
  cls: PageClass;
}

export function pageFacts(page: Pick<Page, "index" | "text">): PageFacts {
  const lines: string[] = [];
  const afterGap: boolean[] = [];
  let gap = false;
  for (const line of page.text.split("\n")) {
    if (line.trim() === "") {
      gap = true;
      continue;
    }
    lines.push(line);
    afterGap.push(gap);
    gap = false;
  }
  const text = lines.filter(isTextLine);
  const capitals = text.filter((l) => /^[^\p{L}]{0,3}\p{Lu}/u.test(l)).length;
  let cls: PageClass;
  if (letterCount(page.text) < 15) cls = "E";
  else if (text.length < 2) cls = "S";
  else if (capitals / text.length >= 0.75) cls = "V";
  else cls = "P";
  return { index: page.index, lines, afterGap, textLines: text.length, cls };
}

/** Letters only, in capitals, without diacritics: "X I Ę G A" → "XIEGA". */
function bare(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[łŁ]/g, "L")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * True if `word` stands in `line` letter for letter or nearly so: spacing,
 * case and diacritics are ignored, and one letter in four may be misread.
 */
export function headHas(line: string, word: string): boolean {
  const [text, wanted] = [bare(line), bare(word)];
  if (wanted === "") return false;
  const allowed = Math.floor(wanted.length / 4);
  // Sellers' algorithm: the smallest edit distance between `wanted` and any
  // stretch of `text`.
  let previous = new Array<number>(text.length + 1).fill(0);
  for (let i = 1; i <= wanted.length; i++) {
    const current = [i];
    for (let j = 1; j <= text.length; j++) {
      const cost = wanted.charAt(i - 1) === text.charAt(j - 1) ? 0 : 1;
      current.push(
        Math.min(
          (previous[j - 1] ?? 0) + cost,
          (previous[j] ?? 0) + 1,
          (current[j - 1] ?? 0) + 1,
        ),
      );
    }
    previous = current;
  }
  return Math.min(...previous) <= allowed;
}

export function headOfPageHas(
  facts: PageFacts,
  word: string,
  lines: number,
): boolean {
  return facts.lines.slice(0, lines).some((l) => headHas(l, word));
}

// ---------------------------------------------------------------------------
// Lines of verse and their numbers

export interface VerseLine {
  /** The line, without the number printed at its end. */
  text: string;
  /** The number printed at the end of the line, if one was read. */
  number: number | null;
}

/**
 * Where a note in prose at the foot of a page of verse starts, as an index
 * into `lines`, or `last` + 1 if there is none. Lines of prose open with a
 * small letter or end in a divided word, which lines of verse seldom do; a
 * note is a run of lines down to the foot of the page of which at least half
 * do, and at least two, one of them with a divided word (letters misread at
 * the worn foot of a page also give lines that open with a small letter, but
 * no divided words). Its first line (a new sentence, often after a mark
 * such as "(1)") is the line before the run, if a mark or an empty line says
 * so.
 */
function footNoteStart(facts: PageFacts, first: number, last: number): number {
  const divided = (at: number): boolean => {
    const line = facts.lines[at] ?? "";
    return letterCount(line) >= 12 && /\p{L}[¬-]\s*$/u.test(line);
  };
  const prose = (at: number): boolean => {
    const line = facts.lines[at] ?? "";
    if (letterCount(line) < 12) return false;
    return /^[^\p{L}]*\p{Ll}/u.test(line) || divided(at);
  };
  let inRun = 0;
  const proseFrom: number[] = [];
  for (let at = last; at >= first; at--) {
    if (prose(at)) inRun++;
    proseFrom[at] = inRun;
  }
  for (let at = first + 2; at <= last - 1; at++) {
    if (!prose(at)) continue;
    const length = last - at + 1;
    const share = proseFrom[at] ?? 0;
    if (share < 2 || share * 2 < length) continue;
    let anyDivided = false;
    for (let k = at; k < last; k++) anyDivided ||= divided(k);
    if (!anyDivided) continue;
    const before = facts.lines[at - 1] ?? "";
    const marked = /^\s*(\(\s*[0-9*]+\s*\)|[0-9]\)|\*)/.test(before);
    const opens =
      facts.afterGap[at - 1] === true && facts.afterGap[at] !== true;
    return marked || opens ? at - 1 : at;
  }
  return last + 1;
}

/** A number at the end of a line of verse: "260", "3oo", "27 5", "2.85". */
const LINE_NUMBER =
  /^(.*?\p{L}.*?)[\s.,;:'’*]+([0-9](?:[ .]?[0-9oO]){0,3})\s*[.,;:'’*]?$/u;

/**
 * The lines of verse on a page: what stands between the running head and
 * the foot, without stray signs and without a note in prose at the foot. A
 * short line that carries on the line before (a turned-over word) is not
 * counted.
 */
export function verseLines(facts: PageFacts): VerseLine[] {
  const first = facts.lines.findIndex(isTextLine);
  if (first < 0) return [];
  let last = facts.lines.length - 1;
  while (last > first && !isTextLine(facts.lines[last] ?? "")) last--;
  last = footNoteStart(facts, first, last) - 1;
  const lines: VerseLine[] = [];
  for (const raw of facts.lines.slice(first, last + 1)) {
    const match = LINE_NUMBER.exec(raw);
    const text = match?.[1] ?? raw;
    if (letterCount(text) < 12) continue;
    // A turned-over end of the line before: short, and not opened by a capital.
    if (lines.length > 0 && text.length < 24 && /^[^\p{L}]*\p{Ll}/u.test(text))
      continue;
    const digits = match?.[2]?.replace(/[ .]/g, "").replace(/[oO]/g, "0");
    lines.push({ text, number: digits === undefined ? null : Number(digits) });
  }
  return lines;
}

/** The line number in a running head such as "W. 256 X I Ę G A I. 13". */
export function runningHeadNumber(facts: PageFacts): number | null {
  const first = facts.lines.findIndex(isTextLine);
  const head = facts.lines.slice(0, first < 0 ? 4 : Math.min(first, 4));
  for (const line of head) {
    const match =
      /(?<![\p{L}\p{N}])[Ww]\s?[.,:*'’>-]{1,2}\s?([0-9]{1,4})(?![\p{L}\p{N}]|\s[0-9])/u.exec(
        line,
      );
    if (match?.[1] !== undefined) return Number(match[1]);
  }
  return null;
}

/**
 * What the numbers at the ends of the lines of a page say about the number
 * of its first line: each value they point to, with the count of numbers
 * that point to it. Numbers are misread and, in some books, printed a line
 * too high or too low, so a page can point to more than one value.
 */
export function marginFirstLines(
  lines: VerseLine[],
  every: number,
): { value: number; weight: number }[] {
  const votes = new Map<number, number>();
  lines.forEach((line, at) => {
    if (
      line.number === null ||
      line.number < every ||
      line.number % every !== 0
    )
      return;
    const first = line.number - at;
    if (first >= 1) votes.set(first, (votes.get(first) ?? 0) + 1);
  });
  return [...votes]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .map(([value, weight]) => ({ value, weight }));
}

// ---------------------------------------------------------------------------
// For reports

/** Scan pages as text: "3, 5–7, 12". */
export function ranges(pages: readonly number[]): string {
  const out: string[] = [];
  let run: [number, number] | null = null;
  for (const page of [...pages].sort((a, b) => a - b)) {
    if (run !== null && page === run[1] + 1) run[1] = page;
    else {
      if (run !== null)
        out.push(run[0] === run[1] ? String(run[0]) : `${run[0]}–${run[1]}`);
      run = [page, page];
    }
  }
  if (run !== null)
    out.push(run[0] === run[1] ? String(run[0]) : `${run[0]}–${run[1]}`);
  return out.join(", ");
}
