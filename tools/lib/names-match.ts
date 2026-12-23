// The matcher of the name map: finds recorded name forms in the recognised
// text of one scan page.
//
// It is built for recall on recognised text, which the library's `findQuote`
// (exact by design) is not:
//
// - A page is cut into words (runs of letters). A form matches whole words
//   only, so "Mars" does not hit "marsz" or "Marsowi".
// - A word that a line-break hyphen (`¬`, `-`) splits over two lines is also
//   read as one word ("Jo¬" / "wisz" → "Jowisz").
// - The tolerant search compares words in a folded form that ignores the
//   usual recognition errors (lost diacritics, `ł` read as `l` or `!`, long s
//   read as `f`, `J` read as `I` or `l`).
//
// The rules are documented for people in sources/NAMES.md. Nothing here knows
// about gods: the forms carry an opaque reference.

/** How the capitals of a form are compared with the page. */
export type CaseRule = "exact" | "initial" | "any";

/** A hyphen sign that can end a line inside a word. */
const BREAK_HYPHENS = "-¬\u00ad\u2010\u2011";
/** Signs the recognition puts for a letter inside a word ("Pa!las"). */
const STRAY_SIGNS = "!1|";

const LIGATURES: Readonly<Record<string, string>> = {
  "\ufb00": "ff",
  "\ufb01": "fi",
  "\ufb02": "fl",
  "\ufb03": "ffi",
  "\ufb04": "ffl",
  "\ufb05": "st",
  "\ufb06": "st",
  // Long s is a form of the letter s, not another letter.
  "\u017f": "s",
};

/** Writes out ligature signs and long s, as `normaliseForSearch` does. */
export function plainLetters(text: string): string {
  return text.replace(/[\ufb00-\ufb06\u017f]/g, (ch) => LIGATURES[ch] ?? ch);
}

// Signs that the tolerant search treats as the same letter. Diacritics are
// dropped before this table is used.
const FOLD: Readonly<Record<string, string>> = {
  ł: "l",
  Ł: "L",
  // A thin upright stroke: l, ł, I, J, i, j and the signs read for them.
  "!": "l",
  "1": "l",
  "|": "l",
  I: "l",
  J: "l",
  i: "l",
  j: "l",
  ı: "l",
  // Long s is often read as f.
  f: "s",
  "0": "o",
  æ: "ae",
  Æ: "Ae",
  œ: "oe",
  Œ: "Oe",
  ø: "o",
  Ø: "O",
  ð: "d",
  Ð: "D",
};

/**
 * The folded form of a word, for the tolerant search: diacritics are dropped
 * and the letters that recognition confuses become one letter. Capitals stay
 * capitals, except that I and J join the upright strokes.
 */
export function fold(word: string): string {
  let out = "";
  for (const ch of plainLetters(word).normalize("NFD")) {
    if (/\p{M}/u.test(ch)) continue;
    out += FOLD[ch] ?? ch;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Words of a page

export interface Token {
  /** The letters of the word; long s and ligatures written out. */
  text: string;
  /** Offsets in the page text: first character, and one past the last. */
  start: number;
  end: number;
  /** Line on the page, from 1, and character in the line, from 1. */
  line: number;
  column: number;
  /** The word is the first word of its line (in verse: always a capital). */
  lineStart: boolean;
  /** A line-break hyphen stands directly before or after the word. */
  breakBefore: boolean;
  breakAfter: boolean;
  /** A stray sign ("!", "1", "|") joins the word to more letters. */
  broken: boolean;
}

export interface PageTokens {
  text: string;
  /** The words of the page, in order. */
  words: Token[];
  /** `joined.get(i)`: words `i` and `i + 1` read as one word across a line break. */
  joined: Map<number, Token>;
  /** Letter runs that hold a stray sign ("Pa!las"); for the tolerant search. */
  loose: Token[];
  /** Offset of the first character of each line. */
  lineStarts: number[];
}

const LOOSE_WORD = new RegExp(
  `[\\p{L}\\p{M}]+(?:[${STRAY_SIGNS}]+[\\p{L}\\p{M}]+)*`,
  "gu",
);
const STRICT_WORD = /[\p{L}\p{M}]+/gu;
/** What may stand inside a word that the recognition cut in two on a line. */
const CUT_GAP = /^(?: |['’] ?)$/;
/** A word cut in two is joined only when it has at least this many letters. */
const MIN_CUT_WORD = 5;
/**
 * What may stand between the words of a phrase: spaces and line breaks, or
 * one hyphen ("cloud-gatherer" for the form "cloud gatherer"), or one
 * apostrophe of any shape ("Laufey’s son" for the form "Laufey's son").
 */
const PHRASE_GAP = /^(?:\s+|[-'’‘ʼ`´])$/;
/**
 * An apostrophe of any shape and the letters that follow it directly. After
 * a name this is a genitive ("Thor's", "VESTA’S") or the rest of another
 * word: the stress mark of a dictionary headword ("APOLLO'NIUS",
 * "HERA'CLIUS"), or two words the recognition ran together ("Thor'sday").
 */
const APOSTROPHE_TAIL = /^['’‘ʼ`´]([\p{L}\p{M}]+)/u;

/** True if the text at `end` joins what stands before it to more letters. */
function joinedByApostrophe(text: string, end: number): boolean {
  const tail = APOSTROPHE_TAIL.exec(text.slice(end, end + 64));
  return tail !== null && tail[1]?.toLowerCase() !== "s";
}

const LINE_BREAK_GAP = new RegExp(`^[${BREAK_HYPHENS}][^\\S\\n]*\\n\\s*$`, "u");

/** Cuts the text of one page into words. */
export function tokenise(text: string): PageTokens {
  const lineStarts: number[] = [0];
  for (let i = 0; i < text.length; i++) {
    if (text.charAt(i) === "\n") lineStarts.push(i + 1);
  }
  let lineIndex = 0;
  let lastWordLine = -1;
  const place = (
    start: number,
  ): { line: number; column: number; lineStart: boolean } => {
    while (
      lineIndex + 1 < lineStarts.length &&
      (lineStarts[lineIndex + 1] ?? Infinity) <= start
    ) {
      lineIndex++;
    }
    const lineStart = lastWordLine !== lineIndex;
    lastWordLine = lineIndex;
    return {
      line: lineIndex + 1,
      column: start - (lineStarts[lineIndex] ?? 0) + 1,
      lineStart,
    };
  };

  const words: Token[] = [];
  const loose: Token[] = [];
  for (const run of text.matchAll(LOOSE_WORD)) {
    const runStart = run.index;
    const runText = run[0];
    const parts = [...runText.matchAll(STRICT_WORD)];
    const broken = parts.length > 1;
    let first: Token | undefined;
    for (const part of parts) {
      const start = runStart + part.index;
      const token: Token = {
        text: plainLetters(part[0]),
        start,
        end: start + part[0].length,
        ...place(start),
        breakBefore: false,
        breakAfter: false,
        broken,
      };
      first ??= token;
      words.push(token);
    }
    if (broken && first !== undefined) {
      loose.push({
        ...first,
        text: plainLetters(runText),
        end: runStart + runText.length,
        broken: false,
      });
    }
  }

  const joined = new Map<number, Token>();
  for (let i = 0; i + 1 < words.length; i++) {
    const a = words[i];
    const b = words[i + 1];
    if (a === undefined || b === undefined) continue;
    if (!LINE_BREAK_GAP.test(text.slice(a.end, b.start))) continue;
    a.breakAfter = true;
    b.breakBefore = true;
    joined.set(i, {
      ...a,
      text: a.text + b.text,
      end: b.end,
      breakAfter: false,
      broken: a.broken || b.broken,
    });
  }
  return { text, words, joined, loose, lineStarts };
}

/** A page read as one line: see `joinLines`. */
export interface JoinedText {
  /** The text with its line breaks taken out. */
  text: string;
  /** For each character of `text`, its offset in the page text. */
  offsets: number[];
}

const JOINED_BREAK = new RegExp(
  `(?<=[\\p{L}\\p{M}])[${BREAK_HYPHENS}][^\\S\\n]*\\n\\s*(?=[\\p{L}\\p{M}])|[^\\S\\n]*\\n\\s*`,
  "gu",
);

/**
 * The text of a page as one line, the way the matcher reads words across
 * line ends: a word cut by a line-end hyphen is joined ("Jo¬" / "wisz" →
 * "Jowisz", and "War-" / "god" → "Wargod"), and every other line break, with
 * the spaces around it, becomes one space.
 */
export function joinLines(text: string): JoinedText {
  let out = "";
  const offsets: number[] = [];
  const copy = (from: number, to: number): void => {
    for (let i = from; i < to; i++) offsets.push(i);
    out += text.slice(from, to);
  };
  let at = 0;
  for (const gap of text.matchAll(JOINED_BREAK)) {
    copy(at, gap.index);
    at = gap.index + gap[0].length;
    if (/^\s/u.test(gap[0])) {
      out += " ";
      offsets.push(gap.index);
    }
  }
  copy(at, text.length);
  return { text: out, offsets };
}

// ---------------------------------------------------------------------------
// Forms

export interface MatchForm<T> {
  /** The form as recorded: one word, or words separated by single spaces. */
  text: string;
  /** Default `exact`: as written, or all in capitals. */
  case?: CaseRule;
  /** The form may be followed by more letters ("Jowisz" finds "Jowiszowy"). */
  prefix?: boolean;
  /**
   * `false`: the form is found only as written, never by the tolerant search.
   * For a form whose folded shape is a common word ("Jove" folds to "love").
   * Default true.
   */
  tolerant?: boolean;
  ref: T;
}

interface Variant<T> {
  form: MatchForm<T>;
  /** The words of the form, in the shape the lookup compares. */
  words: string[];
}

export interface Matcher<T> {
  exact: Map<string, Variant<T>[]>;
  lower: Map<string, Variant<T>[]>;
  folded: Map<string, Variant<T>[]>;
  prefixes: Variant<T>[];
  lowerPrefixes: Variant<T>[];
  foldedPrefixes: Variant<T>[];
}

function wordsOf(text: string): string[] {
  return plainLetters(text.normalize("NFC")).split(/[ ']/);
}

/**
 * A form must be words of letters, separated by single spaces. A straight
 * apostrophe may stand between two words in place of the space ("Laufey's
 * son" is the three words Laufey, s, son).
 */
export function isWellFormedForm(text: string): boolean {
  return /^[\p{L}\p{M}]+(?:[ '][\p{L}\p{M}]+)*$/u.test(text);
}

function toggleInitial(text: string): string {
  const first = text.charAt(0);
  const upper = first.toUpperCase();
  const other = first === upper ? first.toLowerCase() : upper;
  return other + text.slice(1);
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list === undefined) map.set(key, [value]);
  else list.push(value);
}

/** Prepares forms for `matchPage`. */
export function compileForms<T>(forms: readonly MatchForm<T>[]): Matcher<T> {
  const matcher: Matcher<T> = {
    exact: new Map(),
    lower: new Map(),
    folded: new Map(),
    prefixes: [],
    lowerPrefixes: [],
    foldedPrefixes: [],
  };
  for (const form of forms) {
    if (!isWellFormedForm(form.text)) {
      throw new Error(`"${form.text}" is not a form the matcher can search`);
    }
    const rule = form.case ?? "exact";
    const written = wordsOf(form.text).join(" ");
    const shapes = new Set<string>();
    if (rule === "any") {
      shapes.add(written.toLowerCase());
    } else {
      shapes.add(written);
      shapes.add(written.toUpperCase());
      if (rule === "initial") shapes.add(toggleInitial(written));
    }
    const tolerant = form.tolerant !== false;
    const foldedShapes = new Set<string>();
    for (const shape of shapes) {
      const words = shape.split(" ");
      const variant: Variant<T> = { form, words };
      const first = words[0] ?? "";
      if (form.prefix === true) {
        (rule === "any" ? matcher.lowerPrefixes : matcher.prefixes).push(
          variant,
        );
      } else {
        push(rule === "any" ? matcher.lower : matcher.exact, first, variant);
      }
      // A form that opts out of the tolerant search has no folded shapes: the
      // three tolerant passes of `matchPage` all look forms up by those.
      if (!tolerant) continue;
      // The tolerant search keeps the capitals of the form, whatever the rule
      // (a form with `any` is searched in lower case and with a capital).
      for (const s of rule === "any"
        ? [shape, toggleInitial(shape)]
        : [shape]) {
        foldedShapes.add(s.split(" ").map(fold).join(" "));
      }
    }
    for (const shape of foldedShapes) {
      const words = shape.split(" ");
      const variant: Variant<T> = { form, words };
      if (form.prefix === true) matcher.foldedPrefixes.push(variant);
      else push(matcher.folded, words[0] ?? "", variant);
    }
  }
  return matcher;
}

// ---------------------------------------------------------------------------
// Matching

export interface RawHit<T> {
  ref: T;
  /** The form that matched, as recorded. */
  form: string;
  /** Offsets in the page text. */
  start: number;
  end: number;
  line: number;
  column: number;
  lineStart: boolean;
  /** The characters of the page that matched, as stored. */
  matched: string;
  /** `exact`: letter for letter. `fold`: only in the tolerant form. */
  via: "exact" | "fold";
  /** The match runs across a line-break hyphen ("Jo¬" / "wisz"). */
  split: boolean;
  /**
   * A line-break hyphen stands directly before or after the match, so the
   * match may be a piece of a longer word ("Hel-" / "ena").
   */
  lineBreak: boolean;
  /**
   * A stray sign joins the match to more letters ("Hel!ena"), or an
   * apostrophe does and what follows is not a genitive "s" ("APOLLO'NIUS",
   * the headword of another entry, is not Apollo).
   */
  brokenWord: boolean;
}

export interface MatchOptions {
  /** Also search in the folded form (default true). */
  ocr?: boolean;
}

interface Reading {
  token: Token;
  /** Index of the next word after this reading. */
  next: number;
  split: boolean;
}

const identity = (s: string): string => s;
const lowerCase = (s: string): string => s.toLowerCase();

/** Finds every recorded form on a page. The hits are in page order. */
export function matchPage<T>(
  matcher: Matcher<T>,
  page: PageTokens,
  options: MatchOptions = {},
): RawHit<T>[] {
  const ocr = options.ocr ?? true;
  const { words, joined, text } = page;
  const hits: RawHit<T>[] = [];

  const readingAt = (index: number): Reading[] => {
    const out: Reading[] = [];
    const both = joined.get(index);
    if (both !== undefined)
      out.push({ token: both, next: index + 2, split: true });
    const single = words[index];
    if (single !== undefined)
      out.push({ token: single, next: index + 1, split: false });
    return out;
  };

  /** Follows the further words of a phrase; returns the end offset or -1. */
  const follow = (
    variant: Variant<T>,
    from: Reading,
    shape: (s: string) => string,
  ): number => {
    let end = from.token.end;
    let next = from.next;
    for (let w = 1; w < variant.words.length; w++) {
      const wanted = variant.words[w];
      const found = readingAt(next).find(
        (r) =>
          shape(r.token.text) === wanted &&
          PHRASE_GAP.test(text.slice(end, r.token.start)),
      );
      if (found === undefined) return -1;
      end = found.token.end;
      next = found.next;
    }
    return end;
  };

  const record = (
    variant: Variant<T>,
    reading: Reading,
    end: number,
    via: "exact" | "fold",
  ): void => {
    const token = reading.token;
    const phrase = variant.words.length > 1;
    hits.push({
      ref: variant.form.ref,
      form: variant.form.text,
      start: token.start,
      end,
      line: token.line,
      column: token.column,
      lineStart: token.lineStart,
      matched: text.slice(token.start, end),
      via,
      split: reading.split,
      lineBreak:
        !reading.split && (token.breakBefore || (!phrase && token.breakAfter)),
      brokenWord: token.broken || joinedByApostrophe(text, end),
    });
  };

  const tryShape = (
    reading: Reading,
    shape: (s: string) => string,
    whole: Map<string, Variant<T>[]>,
    prefixes: readonly Variant<T>[],
    via: "exact" | "fold",
  ): boolean => {
    const key = shape(reading.token.text);
    let found = false;
    for (const variant of whole.get(key) ?? []) {
      const end = follow(variant, reading, shape);
      if (end < 0) continue;
      record(variant, reading, end, via);
      found = true;
    }
    for (const variant of prefixes) {
      if (!key.startsWith(variant.words[0] ?? "\u0000")) continue;
      record(variant, reading, reading.token.end, via);
      found = true;
    }
    return found;
  };

  for (let i = 0; i < words.length; i++) {
    for (const reading of readingAt(i)) {
      const exact = tryShape(
        reading,
        identity,
        matcher.exact,
        matcher.prefixes,
        "exact",
      );
      const lower = tryShape(
        reading,
        lowerCase,
        matcher.lower,
        matcher.lowerPrefixes,
        "exact",
      );
      if (ocr && !exact && !lower) {
        tryShape(reading, fold, matcher.folded, matcher.foldedPrefixes, "fold");
      }
    }
  }
  if (ocr) {
    for (const token of page.loose) {
      for (const variant of matcher.folded.get(fold(token.text)) ?? []) {
        if (variant.words.length !== 1) continue;
        record(variant, { token, next: -1, split: false }, token.end, "fold");
      }
    }
  }

  if (ocr) {
    // A word that the recognition cut in two on one line ("Miner wy",
    // "Jow'iszu"): tried only where neither piece is a hit by itself.
    const covered = (token: Token): boolean =>
      hits.some((h) => h.start <= token.start && token.end <= h.end);
    for (let i = 0; i + 1 < words.length; i++) {
      const a = words[i];
      const b = words[i + 1];
      if (a === undefined || b === undefined) continue;
      if (!CUT_GAP.test(text.slice(a.end, b.start))) continue;
      // Two short words side by side ("ią na") read as a name too easily.
      if (a.text.length + b.text.length < MIN_CUT_WORD) continue;
      const variants = matcher.folded.get(fold(a.text + b.text));
      if (variants === undefined || covered(a) || covered(b)) continue;
      for (const variant of variants) {
        if (variant.words.length !== 1) continue;
        record(
          variant,
          {
            token: { ...a, end: b.end, broken: false },
            next: i + 2,
            split: false,
          },
          b.end,
          "fold",
        );
      }
    }
  }

  // A piece of a word that was read whole is not a hit of its own: "Mars-" /
  // "owi" is "Marsowi", not "Mars", and "Pa!las" is not "Pa".
  const wholes = hits.filter((h) => h.split || /[!1|]/.test(h.matched));
  const kept = hits.filter(
    (h) =>
      !(h.lineBreak || h.brokenWord) ||
      !wholes.some((w) => w !== h && w.start <= h.start && h.end <= w.end),
  );
  return kept.sort((a, b) => a.start - b.start || a.end - b.end);
}
