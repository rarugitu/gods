// The words a page shows of a quote, compared with the stored words, one by
// one: a word that is another one, that is missing or that was added.
//
// What is no difference of words, and passes without a finding:
//
// - signs: punctuation, the shape of quote marks, apostrophes and dashes,
//   note marks, ligatures, the long s, a hyphen at the end of a line;
// - the spelling changes a language allows (content-spelling.json, the
//   closed list of the content guide, section 10.1).
//
// Words left out where the guide's mark for it stands (`[...]`) and words in
// square brackets are no difference either. The reader sees that something
// was changed, but not what: a "not" can go either way. So the caller is
// told, and the stored words can be listed (`bracketed`).
//
// Everything else is a difference. A script cannot tell a recognition error
// that was put right from a word that was changed, so it does not guess: it
// gives both words, and a person looks at the page image.

import { readFileSync } from "node:fs";

import { editDistance } from "./content-distance.ts";

// ---------------------------------------------------------------------------
// The spelling changes of a language (data)

interface SpellingRule {
  /** Matches at one place of the stored word, in lower case. */
  from: RegExp;
  to: string;
  /** Only for a letter that is a capital in the stored word. */
  capital: boolean;
}

export interface Spelling {
  rules: readonly SpellingRule[];
  /** A word that is printed with a capital may be shown without it. */
  smallForCapital: boolean;
  /** Words may be written together or apart, when no letter differs. */
  wordBreaks: boolean;
  /** Words that are not joined to the next one all the same, in lower case. */
  keptApart: readonly string[];
}

interface SpellingFile {
  languages: Record<
    string,
    {
      smallForCapital?: number;
      wordBreaks?: number[];
      keptApart?: string[];
      rules: { row: number; from: string; to: string; capital?: boolean }[];
    }
  >;
}

const PLAIN: Spelling = {
  rules: [],
  smallForCapital: false,
  wordBreaks: false,
  keptApart: [],
};

let spellings: ReadonlyMap<string, Spelling> | undefined;

/** What may change in the spelling of a language; nothing where no rule is written. */
export function spellingOf(lang: string): Spelling {
  if (spellings === undefined) {
    const file = JSON.parse(
      readFileSync(new URL("./content-spelling.json", import.meta.url), "utf8"),
    ) as SpellingFile;
    spellings = new Map(
      Object.entries(file.languages).map(([code, entry]) => [
        code,
        {
          rules: entry.rules.map((rule) => ({
            from: new RegExp(rule.from, "uy"),
            to: rule.to,
            capital: rule.capital === true,
          })),
          smallForCapital: entry.smallForCapital !== undefined,
          wordBreaks: entry.wordBreaks !== undefined,
          keptApart: entry.keptApart ?? [],
        },
      ]),
    );
  }
  return spellings.get(lang) ?? PLAIN;
}

// ---------------------------------------------------------------------------
// Words

interface Word {
  kind: "word";
  /** As it is written, with a hyphen at its end, for messages. */
  written: string;
  /** Letters, digits and the apostrophes between them. */
  text: string;
  /** A part of the word stands in brackets: `[T]he`. */
  touched: boolean;
  /** Nothing but space parts it from the next word. */
  spaced: boolean;
}

type Piece =
  | Word
  /** `[...]`: words were left out here. */
  | { kind: "gap"; written: string }
  /** `[words]`: they stand for other words, or were added. */
  | { kind: "bracket"; written: string; words: number };

/** "&" is a word: it stands for "and". */
const CHARACTER = "\\p{L}\\p{M}\\p{N}&";
const PIECES = new RegExp(
  // a pair of brackets that no letter touches ("[Zeus]", "[Zeus]'s") …
  `(?<![${CHARACTER}])\\[([^\\[\\]]*)\\](?![${CHARACTER}])(?:['-][${CHARACTER}]+)?` +
    // … or a run of letters, with brackets, hyphens and apostrophes in it
    `|\\[?[${CHARACTER}](?:[${CHARACTER}'\\[\\]-]*[${CHARACTER}\\]])?['-]*`,
  "gu",
);
const NOTE_MARKS = /[\u00b9\u00b2\u00b3\u2070-\u2079*†‡§]/gu;
const HAS_CHARACTER = new RegExp(`[${CHARACTER}]`, "u");
const SPACE_AND_WORD = new RegExp(`^\\s+[${CHARACTER}]`, "u");
/** The mark for words left out, with or without space beside it. */
const OMISSION = /\[\s*(?:\u2026|\.\s*\.\s*\.)\s*\]/gu;
const GAP = "[...]";

/** The signs of one form: only what the two forms may write differently. */
function plainSigns(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[\ufb00-\ufb06\u017f]/g, (sign) => sign.normalize("NFKC"))
    .replace(/[\u2018\u2019\u201b\u2032\u02bc`\u00b4]/g, "'")
    .replace(/[\u00ac\u00ad\u2010\u2011]/g, "-")
    .replace(/[\u2012-\u2015\u2212]|--+/g, " \u2014 ")
    .replace(NOTE_MARKS, " ");
}

function word(written: string, spaced: boolean): Word {
  return {
    kind: "word",
    written: written.replace(/'+$/, ""),
    text: written.replace(/[[\]-]/g, "").replace(/^'+|'+$/g, ""),
    touched: /[[\]]/.test(written),
    spaced,
  };
}

/** True when a hyphen or an apostrophe stands in the word after so many letters. */
function hasSeamAt(one: Word, letters: number): boolean {
  let before = 0;
  for (const character of one.written.replace(/[[\]]/g, "")) {
    if (character !== "'" && character !== "-") before += character.length;
    else if (before === letters) return true;
  }
  return false;
}

function piecesOf(text: string, brackets: boolean): Piece[] {
  const plain = brackets
    ? plainSigns(text).replace(OMISSION, ` ${GAP} `)
    : plainSigns(text.replace(/[[\]]/g, " "));
  return [...plain.matchAll(PIECES)].flatMap((match): Piece[] => {
    const written = match[0];
    const inside = match[1];
    if (inside === undefined) {
      const rest = plain.slice(match.index + written.length);
      return [word(written, SPACE_AND_WORD.test(rest))];
    }
    if (written === GAP) return [{ kind: "gap", written }];
    const words = inside
      .split(/\s+/u)
      .filter((part) => HAS_CHARACTER.test(part)).length;
    // Brackets round a sign alone stand for no word, and hide none.
    return words === 0 ? [] : [{ kind: "bracket", written, words }];
  });
}

/** True when the stored word may be spelt as the shown one, letter by letter. */
function mayBeSpelt(
  stored: string,
  shown: string,
  spelling: Spelling,
): boolean {
  const from = stored.toLowerCase();
  const to = shown.toLowerCase();
  if (from === to) return true;
  if (spelling.rules.length === 0) return false;
  // reached[i]: how far into the shown word the first i letters may lead.
  const reached = Array.from(
    { length: from.length + 1 },
    () => new Set<number>(),
  );
  reached[0]?.add(0);
  for (let i = 0; i < from.length; i++) {
    const ends = reached[i];
    if (ends === undefined || ends.size === 0) continue;
    const steps: [number, string][] = [[1, from.charAt(i)]];
    for (const rule of spelling.rules) {
      if (rule.capital && stored.charAt(i) === from.charAt(i)) continue;
      rule.from.lastIndex = i;
      const match = rule.from.exec(from);
      if (match !== null) steps.push([match[0].length, rule.to]);
    }
    for (const at of ends) {
      for (const [length, letters] of steps) {
        if (to.startsWith(letters, at)) {
          reached[i + length]?.add(at + letters.length);
        }
      }
    }
  }
  return reached[from.length]?.has(to.length) === true;
}

type Capitals = "none" | "first" | "all" | "mixed";

function capitalsOf(text: string): Capitals {
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (letters === letters.toLowerCase()) return "none";
  const first = letters.slice(0, 1);
  const rest = letters.slice(1);
  if (first === first.toUpperCase() && rest === rest.toLowerCase())
    return "first";
  return letters === letters.toUpperCase() ? "all" : "mixed";
}

/** True when the shown text is the stored one, or a spelling of it that is allowed. */
function sameWord(
  stored: string,
  shown: string,
  spelling: Spelling,
  /** The case of the letters was changed openly, in brackets. */
  anyCapitals: boolean,
): boolean {
  if (stored === shown) return true;
  if (!mayBeSpelt(stored, shown, spelling)) return false;
  if (anyCapitals) return true;
  const before = capitalsOf(stored);
  const after = capitalsOf(shown);
  return before === after || (spelling.smallForCapital && after === "none");
}

// ---------------------------------------------------------------------------
// The comparison

export interface WordDifference {
  /** `changed`: other words. `missing`: left out. `added`: put in. */
  kind: "changed" | "missing" | "added";
  /** The stored words at this place, as they are written; empty for `added`. */
  stored: string;
  /** The shown words at this place; empty for `missing`. */
  shown: string;
  /** Up to three shown words before the place; empty at the start. */
  after: string;
}

export interface ShownComparison {
  differences: WordDifference[];
  /**
   * Words in brackets and marks for words left out (`[...]`), each with the
   * stored words it stands for (may be none).
   */
  bracketed: { stored: string; shown: string }[];
}

interface Step {
  /** How many pieces of each form the step takes. */
  stored: number;
  shown: number;
  cost: number;
  kind: "same" | "gap" | "bracket" | "different";
}

/** Less than any real difference: only to choose between equal alignments. */
const TINY = 0.001;
/** The letters agree, but they are other words: "now here", "nowhere". */
const OTHER_BREAK = 0.6;

/**
 * Lays the two forms side by side with the fewest differences, and gives
 * each stretch where they differ.
 */
export function compareShownWords(
  stored: string,
  shown: string,
  lang: string,
): ShownComparison {
  const spelling = spellingOf(lang);
  const left = piecesOf(stored, false).filter((piece) => piece.kind === "word");
  const right = piecesOf(shown, true);
  /** The best way from here to the end, and what it costs. */
  const best: { cost: number; step: Step | null }[][] = Array.from(
    { length: left.length + 1 },
    () => new Array<{ cost: number; step: Step | null }>(right.length + 1),
  );

  /** One word on the one side that is two on the other. */
  const splitStep = (
    one: Word,
    first: Word,
    second: Word,
    taken: Pick<Step, "stored" | "shown">,
    storedIsOne: boolean,
  ): Step | null => {
    const bare = (text: string): string => text.replaceAll("'", "");
    const start = bare(first.text);
    const two = start + bare(second.text);
    const same = storedIsOne
      ? sameWord(bare(one.text), two, spelling, false)
      : sameWord(two, bare(one.text), spelling, false);
    if (!same) return null;
    // The language lets words be joined and parted, or a hyphen or an
    // apostrophe marks the seam on one side.
    const free =
      (spelling.wordBreaks &&
        (storedIsOne || !spelling.keptApart.includes(start.toLowerCase()))) ||
      first.written.endsWith("-") ||
      hasSeamAt(one, start.length);
    return {
      ...taken,
      cost: free ? TINY : OTHER_BREAK,
      kind: free ? "same" : "different",
    };
  };

  /** A word cut in two at the end of a line, shown as two words. */
  const isParted = (a: Word, b: Word): boolean =>
    !spelling.wordBreaks &&
    a.written.endsWith("-") &&
    !b.written.endsWith("-") &&
    b.spaced;

  for (let i = left.length; i >= 0; i--) {
    for (let j = right.length; j >= 0; j--) {
      const steps: Step[] = [];
      const a = left[i];
      const b = right[j];
      if (b?.kind === "gap") {
        steps.push({ stored: 0, shown: 1, cost: 0, kind: "gap" });
        if (a !== undefined)
          steps.push({ stored: 1, shown: 0, cost: 0, kind: "gap" });
      } else if (b?.kind === "bracket") {
        for (let n = Math.min(b.words, left.length - i); n >= 0; n--) {
          steps.push({
            stored: n,
            shown: 1,
            cost: TINY * (b.words - n),
            kind: "bracket",
          });
        }
      }
      if (a !== undefined && b?.kind === "word") {
        if (sameWord(a.text, b.text, spelling, b.touched)) {
          const parted = isParted(a, b);
          steps.push({
            stored: 1,
            shown: 1,
            cost: parted ? OTHER_BREAK : 0,
            kind: parted ? "different" : "same",
          });
        } else {
          // Words that look alike stand for each other.
          const unlike =
            editDistance(a.text.toLowerCase(), b.text.toLowerCase()) /
            Math.max(a.text.length, b.text.length, 1);
          steps.push({
            stored: 1,
            shown: 1,
            cost: 1 + unlike / 2,
            kind: "different",
          });
        }
        const nextA = left[i + 1];
        const nextB = right[j + 1];
        const apart =
          nextB?.kind === "word"
            ? splitStep(a, b, nextB, { stored: 1, shown: 2 }, true)
            : null;
        const together =
          nextA === undefined
            ? null
            : splitStep(b, a, nextA, { stored: 2, shown: 1 }, false);
        if (apart !== null) steps.push(apart);
        if (together !== null) steps.push(together);
      }
      if (a !== undefined)
        steps.push({ stored: 1, shown: 0, cost: 1, kind: "different" });
      if (b?.kind === "word")
        steps.push({ stored: 0, shown: 1, cost: 1, kind: "different" });

      let chosen: { cost: number; step: Step | null } = { cost: 0, step: null };
      for (const step of steps) {
        const rest = best[i + step.stored]?.[j + step.shown];
        if (rest === undefined) continue;
        const cost = step.cost + rest.cost;
        if (chosen.step === null || cost < chosen.cost) chosen = { cost, step };
      }
      const row = best[i];
      if (row !== undefined) row[j] = chosen;
    }
  }

  const written = (pieces: readonly Piece[]): string =>
    pieces.map((piece) => piece.written).join(" ");
  const out: ShownComparison = { differences: [], bracketed: [] };
  let i = 0;
  let j = 0;
  let from: [number, number] | null = null;
  /** The first of the stored words that an omission mark stands for. */
  let gapFrom: number | null = null;
  const close = (): void => {
    if (from === null) return;
    const [i0, j0] = from;
    from = null;
    const difference = {
      stored: written(left.slice(i0, i)),
      shown: written(right.slice(j0, j)),
      after: written(right.slice(Math.max(0, j0 - 3), j0)),
    };
    out.differences.push({
      kind:
        difference.shown === ""
          ? "missing"
          : difference.stored === ""
            ? "added"
            : "changed",
      ...difference,
    });
  };
  for (;;) {
    const step: Step | null = best[i]?.[j]?.step ?? null;
    if (step === null) break;
    if (step.kind === "different") from ??= [i, j];
    else close();
    if (step.kind === "gap") {
      gapFrom ??= i;
      if (step.shown === 1) {
        out.bracketed.push({
          stored: written(left.slice(gapFrom, i)),
          shown: GAP,
        });
        gapFrom = null;
      }
    }
    if (step.kind === "bracket") {
      const pair = {
        stored: written(left.slice(i, i + step.stored)),
        shown: written(right.slice(j, j + 1)),
      };
      // Brackets that the book itself prints change nothing.
      if (pair.stored !== pair.shown.replace(/[[\]]/g, ""))
        out.bracketed.push(pair);
    }
    i += step.stored;
    j += step.shown;
  }
  close();
  return out;
}
