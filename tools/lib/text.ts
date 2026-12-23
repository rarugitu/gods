// Text rules of the source library:
//
// 1. `cleanPageText` — what is done to recognised text before it is stored.
// 2. `normaliseForSearch` and `findInNormalised` — how a quote is compared
//    with stored text.
//
// Both are documented for people in sources/README.md. Change them together.

/** The sign stored for a line-break hyphen that the recognition marked as such. */
export const SOFT_BREAK = "¬";

/**
 * Stands in the normalised text for a hyphen at the end of a line. Whether
 * such a hyphen belongs to the word ("well-\nknown") or only breaks it
 * ("some-\nthing") cannot be known, so the search accepts both.
 */
export const OPTIONAL_HYPHEN = "\u0001";

/**
 * Prepares the recognised text of one scan page for storing.
 *
 * - Unicode NFC; line ends become `\n`.
 * - A soft hyphen (U+00AD) becomes the visible sign `¬`.
 * - Tabs and no-break spaces become spaces; other control characters (form
 *   feed included) and the byte-order mark are dropped.
 * - Spaces at the ends of lines are dropped, and so are empty lines at the
 *   start and the end of the page. Runs of spaces inside a line become one.
 *
 * Letters, diacritics and punctuation are never changed.
 */
export function cleanPageText(raw: string): string {
  const text = raw
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u2028\u2029\u0085]/g, "\n")
    .replace(/\u00ad/g, SOFT_BREAK)
    .replace(/[\t\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, " ")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\ufeff\u200b]/g, "");
  const lines = text.split("\n").map((l) => l.replace(/ +/g, " ").trim());
  while (lines.length > 0 && lines[0] === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}

const LIGATURES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\ufb00/g, "ff"],
  [/\ufb01/g, "fi"],
  [/\ufb02/g, "fl"],
  [/\ufb03/g, "ffi"],
  [/\ufb04/g, "ffl"],
  [/[\ufb05\ufb06]/g, "st"],
  // Long s is a form of the letter s, not another letter.
  [/\u017f/g, "s"],
];

/**
 * The form in which a quote and a page are compared.
 *
 * - Unicode NFC.
 * - Ligature signs are written out (ﬁ → fi), long s becomes s.
 * - Every kind of single quote mark, apostrophe and prime becomes `'`; every
 *   kind of double quote mark becomes `"`, and so do `''` and `,,`.
 * - Every kind of dash and hyphen becomes `-`.
 * - A hyphen, `¬` or soft hyphen that ends a line, between two letters,
 *   becomes an optional hyphen: it matches a hyphen or nothing. Any other soft
 *   hyphen is dropped.
 * - Each run of white space (line breaks included) becomes one space; white
 *   space next to a punctuation mark or at either end is dropped. So spacing
 *   only counts between two words.
 *
 * Nothing else is touched: letters, diacritics, capitals, digits and
 * punctuation marks must agree exactly.
 *
 * The control character that stands for an optional hyphen is dropped from
 * the input first: stored text never holds it, and in a quote it would be
 * read as a mark of this function.
 */
export function normaliseForSearch(input: string): string {
  let text = input.replaceAll(OPTIONAL_HYPHEN, "").normalize("NFC");
  for (const [pattern, replacement] of LIGATURES) {
    text = text.replace(pattern, replacement);
  }
  text = text
    .replace(/[\u2018\u2019\u201a\u201b\u2032\u2035`\u00b4\u02bc]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\u00ab\u00bb\u2033\u2036]/g, '"')
    .replace(/''|,,/g, '"')
    // Line-break hyphens first, so that a dash at a line end stays a dash.
    .replace(
      /(?<=\p{L})[-\u2010\u2011\u00ac\u00ad][^\S\n]*\n\s*(?=\p{L})/gu,
      OPTIONAL_HYPHEN,
    )
    .replace(/\u00ad/g, "")
    .replace(/[\u2010-\u2015\u2212\u2e3a\u2e3b]/g, "-")
    .replace(/\s+/gu, " ")
    .trim();
  // White space counts only between two word characters.
  text = text.replace(/ (?![\p{L}\p{N}])|(?<![\p{L}\p{N}]) /gu, "");
  return text;
}

function escapeForRegExp(ch: string): string {
  // Only syntax characters may be escaped in a pattern with the "u" flag.
  return /[\\^$.*+?()[\]{}|/]/.test(ch) ? `\\${ch}` : ch;
}

/** What a word is made of: letters with their marks, and digits. */
const WORD_CHARACTER = /[\p{L}\p{M}\p{N}]/u;
/**
 * What may not stand next to the first or the last word of a quote: a
 * character of a word, or the place where a line-break hyphen cut a word.
 */
const WORD_GOES_ON = `[\\p{L}\\p{M}\\p{N}${OPTIONAL_HYPHEN}]`;

export interface QuotePatternOptions {
  /**
   * Also match where the quote starts or ends inside a longer word. Never
   * for deciding that a quote is in a book: only for saying, in a message,
   * where its letters were seen.
   */
  partWords?: boolean;
}

/**
 * Builds the pattern that finds a normalised quote in normalised page text.
 * The page text may hold optional hyphens (see `OPTIONAL_HYPHEN`): each one
 * matches a hyphen of the quote or nothing at all.
 *
 * A quote is made of whole words. Where it starts or ends with a letter or
 * a digit, the word must start or end there in the text too: "mortal gods"
 * is not found in "immortal gods", nor in "im-" / "mortal gods" broken over
 * two lines. A hyphen inside a line does divide words ("known" is found in
 * "well-known"), because it cannot be told from a dash.
 */
export function quotePattern(
  normalisedQuote: string,
  options: QuotePatternOptions = {},
): RegExp {
  const optional = `${OPTIONAL_HYPHEN}?`;
  const parts: string[] = [];
  const characters = [...normalisedQuote];
  for (const ch of characters) {
    if (ch === OPTIONAL_HYPHEN) {
      // A line-break hyphen inside the quote itself: hyphen or nothing.
      parts.push(`[-${OPTIONAL_HYPHEN}]?`);
    } else if (ch === "-") {
      parts.push(`[-${OPTIONAL_HYPHEN}]`);
    } else {
      parts.push(escapeForRegExp(ch));
    }
  }
  let source = parts.join(optional);
  if (options.partWords !== true) {
    const written = characters.filter((ch) => ch !== OPTIONAL_HYPHEN);
    if (WORD_CHARACTER.test(written[0] ?? "")) {
      source = `(?<!${WORD_GOES_ON})${source}`;
    }
    if (WORD_CHARACTER.test(written[written.length - 1] ?? "")) {
      source = `${source}(?!${WORD_GOES_ON})`;
    }
  }
  return new RegExp(source, "u");
}

/** Position of the first match of the quote in normalised text, or -1. */
export function findInNormalised(
  normalisedText: string,
  normalisedQuote: string,
): number {
  if (normalisedQuote === "") return -1;
  const match = quotePattern(normalisedQuote).exec(normalisedText);
  return match === null ? -1 : match.index;
}
