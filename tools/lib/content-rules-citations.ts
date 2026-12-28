// The rules about citations and quotes (docs/PLAN.md, section 8):
//
// - the cited volume serves the cited source, and the cited pages are in it;
// - every quote is found word for word in the stored text of the cited
//   volume, on the cited scan page;
// - a quote of a volume without recognised text is marked and listed;
// - what pages show of a quote agrees with the language of the volume and,
//   as far as a script can tell, with the stored words;
// - the address of the passage agrees with the passage index.
//
// The words a page shows are compared with the stored ones one by one
// (content-shown-words.ts).
//
// The comparison of quote and page is `findQuote` of the source library, with
// its documented normalisation (sources/README.md) and nothing looser.

import { editDistance } from "./content-distance.ts";
import type { ContentModel } from "./content-model.ts";
import { isOurTranslation } from "./content-model.ts";
import type {
  Citation,
  ContentFile,
  PathSegment,
  Quote,
} from "./content-schema.ts";
import { citeLists, localise } from "./content-walk.ts";
import { collector, excerpt, passageRule } from "./content-rules-core.ts";
import type { AddFinding, Finding, RuleInput } from "./content-rules-core.ts";
import type { LibraryAccess, VolumeInfo } from "./content-rules-library.ts";
import { allFiles } from "./content-model.ts";
import { compareShownWords } from "./content-shown-words.ts";
import type { WordDifference } from "./content-shown-words.ts";
import type { ExcludedChecker } from "./excluded-text.ts";
import { findQuote, findSplitQuote } from "./library.ts";
import type { Page, Volume } from "./library.ts";
import { OPTIONAL_HYPHEN, normaliseForSearch, quotePattern } from "./text.ts";

export { editDistance };

// ---------------------------------------------------------------------------
// Volume and source

/**
 * Whether a volume may be cited for a source, and if not, why.
 *
 * A volume serves the sources its row of "Where to read" names. Two kinds of
 * source have no volumes of their own, because they are parts of the volumes
 * of other sources: the introductions and notes of the editions, and the
 * original texts. Which is which is read from the data: a source in a group
 * that we translate ourselves (`ourTranslation`) is in a language of its own,
 * so it needs a volume that holds a language other than those of the site;
 * any other source without volumes may be cited from any volume.
 */
export function volumeServes(
  model: ContentModel,
  library: LibraryAccess,
  volume: VolumeInfo,
  source: string,
): string | null {
  if (volume.sources.includes(source)) return null;
  const own = library
    .list()
    .filter((item) => item.sources.includes(source))
    .map((item) => item.id);
  if (own.length > 0) {
    return `volume "${volume.id}" does not serve the source "${source}": it serves ${volume.sources.join(", ") || "no source"}, and the volumes of "${source}" are ${own.join(", ")}`;
  }
  if (!isOurTranslation(model, source)) return null;
  const site = model.languages.map((language) => language.code);
  if (volume.languages.some((language) => !site.includes(language)))
    return null;
  return `the source "${source}" is a text in its original language, but volume "${volume.id}" holds only ${volume.languages.join(", ") || "no language"}: cite a volume that prints the original`;
}

// ---------------------------------------------------------------------------
// Finding a quote, and saying where it went wrong

/** Lower case and without marks, one character for one, so that positions stay. */
function fold(text: string): string {
  let out = "";
  for (const ch of text) {
    const bare = ch
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[łŁ]/g, "l")
      .toLowerCase();
    out += bare.length === ch.length ? bare : ch;
  }
  return out;
}

const WORD = /[\p{L}\p{N}]/u;
/** The rest of a word that a match cuts into, with a line-break hyphen in it. */
const PART_OF_WORD_BEFORE = new RegExp(
  `[\\p{L}\\p{M}\\p{N}${OPTIONAL_HYPHEN}]+$`,
  "u",
);
const PART_OF_WORD_AFTER = new RegExp(
  `^[\\p{L}\\p{M}\\p{N}${OPTIONAL_HYPHEN}]+`,
  "u",
);

/** Where the words of a text start. */
function wordStarts(text: string): number[] {
  const starts: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (
      WORD.test(text.charAt(i)) &&
      (i === 0 || !WORD.test(text.charAt(i - 1)))
    )
      starts.push(i);
  }
  return starts;
}

/**
 * A text as a pattern that matches it letter for letter. The pattern is
 * read with the `u` flag, which takes a backslash only before the marks of
 * a pattern: a hyphen is none of them, and is left as it is.
 */
function escapeForRegExp(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
}

function readable(normalised: string): string {
  return normalised.replaceAll(OPTIONAL_HYPHEN, "-");
}

function pageLabel(page: Pick<Page, "index" | "printed">): string {
  return page.printed === null
    ? `scan page ${page.index}`
    : `scan page ${page.index} (printed ${page.printed})`;
}

/**
 * The closest thing to a quote that is cheap to find, as the end of a
 * message: the same words with other capitals or marks, or the longest run
 * of its opening words and what the page reads after them.
 */
export function nearestHint(
  volume: Volume,
  quote: string,
  cited: readonly number[],
): string {
  const wanted = normaliseForSearch(quote);
  // The cited pages first: a near match there is the likeliest slip.
  const pages = [
    ...volume.pages.filter((page) => cited.includes(page.index)),
    ...volume.pages.filter((page) => !cited.includes(page.index)),
  ];
  const normalised = new Map<Page, string>();
  const textOf = (page: Page): string => {
    let text = normalised.get(page);
    if (text === undefined) {
      text = normaliseForSearch(page.text);
      normalised.set(page, text);
    }
    return text;
  };

  // The letters of the quote, but not as whole words: it starts or ends
  // inside a longer word of the page.
  const inside = quotePattern(wanted, { partWords: true });
  for (const page of pages) {
    const text = textOf(page);
    const match = inside.exec(text);
    if (match === null) continue;
    const before = PART_OF_WORD_BEFORE.exec(text.slice(0, match.index));
    const after = PART_OF_WORD_AFTER.exec(
      text.slice(match.index + match[0].length),
    );
    const stored = readable(
      `${before?.[0] ?? ""}${match[0]}${after?.[0] ?? ""}`,
    );
    return `${pageLabel(page)} has these letters only as part of longer words: "${excerpt(stored, 120)}"; a quote starts and ends with a whole word`;
  }

  const folded = quotePattern(fold(wanted));
  for (const page of pages) {
    const text = textOf(page);
    const match = folded.exec(fold(text));
    if (match !== null) {
      const stored = readable(
        text.slice(match.index, match.index + match[0].length),
      );
      return `${pageLabel(page)} has these words with other capitals or marks: "${excerpt(stored, 120)}"; a quote is copied from the stored text, letter for letter`;
    }
  }

  // The quote word by word, in the compared form and as it is written.
  const plain = quote.replace(/\s+/gu, " ").trim();
  const starts = wordStarts(wanted);
  const plainStarts = wordStarts(plain);
  const total = starts.length;
  const cut = (text: string, at: readonly number[], words: number): string =>
    text.slice(0, words < at.length ? at[words] : text.length).trimEnd();
  const patterns = new Map<number, RegExp>();
  const patternOf = (words: number): RegExp => {
    let pattern = patterns.get(words);
    if (pattern === undefined) {
      pattern = quotePattern(cut(wanted, starts, words));
      patterns.set(words, pattern);
    }
    return pattern;
  };
  let best: { page: Page; words: number } | null = null;
  for (const page of pages) {
    const text = textOf(page);
    // The opening words of a quote are found on a page up to some number of
    // them and no further, so the number can be halved in on.
    let low = 0;
    let high = total - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (patternOf(middle).test(text)) low = middle;
      else high = middle - 1;
    }
    if (low > (best?.words ?? 0)) best = { page, words: low };
  }
  if (best === null || best.words < Math.min(3, total - 1)) {
    return "no page of the volume has its opening words";
  }
  const text = textOf(best.page);
  const match = patternOf(best.words).exec(text);
  const end = match === null ? 0 : match.index + match[0].length;
  // Shown as written where the two forms have the same words; the compared
  // form drops the space after a punctuation mark.
  const [shown, shownStarts] =
    plainStarts.length === total
      ? [plain, plainStarts]
      : [readable(wanted), starts];
  const lastWords = cut(shown, shownStarts, best.words)
    .split(" ")
    .slice(-3)
    .join(" ");
  const expected = excerpt(shown.slice(shownStarts[best.words] ?? 0), 40);
  const raw = new RegExp(
    `${lastWords.split(" ").map(escapeForRegExp).join("\\s+")}\\s*([^]{0,60})`,
    "u",
  ).exec(best.page.text);
  const after =
    raw?.[1] !== undefined && raw[1].trim() !== ""
      ? excerpt(raw[1], 40)
      : readable(text.slice(end, end + 40)).trim();
  return `its first ${best.words} of ${total} words are on ${pageLabel(best.page)}; after "${lastWords}" the page reads "${after}" where the quote has "${expected}"`;
}

// ---------------------------------------------------------------------------
// A quote across a page break

/**
 * Finds a quote that starts at the foot of one page and ends at the head of
 * the next page with the same language tag, and returns the pairs of scan
 * pages.
 *
 * This is the split search of the library (`findSplitQuote`): the first
 * part must be the last words of its page and the second the first words of
 * the next; between them may stand only lines without a lower-case letter
 * (page numbers, running heads in capitals, sheet marks). Both parts are
 * whole words, and the quote may break between any two words, also after a
 * punctuation mark. Two parts that merely stand somewhere on the two pages
 * are no match, because a changed quote can meet that by chance.
 */
export function splitMatches(
  volume: Volume,
  quote: string,
): [number, number][] {
  return findSplitQuote(volume, quote).map((match): [number, number] => [
    match.pages[0] ?? -1,
    match.pages[1] ?? -1,
  ]);
}

// ---------------------------------------------------------------------------
// What pages show of a quote

/** What is wrong with the square brackets of a text; null when they pair up. */
export function bracketFault(text: string): string | null {
  let open = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch === "[") {
      if (open >= 0) return 'a "[" stands inside another pair of brackets';
      open = i;
    } else if (ch === "]") {
      if (open < 0) return 'a "]" closes nothing';
      if (text.slice(open + 1, i).trim() === "")
        return "a pair of brackets is empty";
      open = -1;
    }
  }
  return open >= 0 ? 'a "[" is not closed' : null;
}

function wordCount(text: string): number {
  return text.split(/\s+/u).filter((word) => word !== "").length;
}

function letters(text: string): string {
  return fold(text.normalize("NFC")).replace(/[^\p{L}\p{N}]/gu, "");
}

/** The longest texts whose letters are compared one by one. */
const COMPARE_LIMIT = 2000;
/** The share of the letters of a quote that its shown form may change. */
const SPELLING_SHARE = 0.25;
/** The letters one bracketed word may change on top of that. */
const BRACKET_ALLOWANCE = 12;

/**
 * Compares the words a page shows with the stored words they rewrite (a
 * modernised spelling, or a recognition error put right) as a whole: the
 * number of lines, the number of words, and whether the letters differ by
 * more than spelling could explain. `checkShownWords` compares word by word.
 */
function shownFormFaults(
  stored: string,
  shown: string,
): { code: "shown-lines" | "shown-length" | "shown-words"; message: string }[] {
  const out: {
    code: "shown-lines" | "shown-length" | "shown-words";
    message: string;
  }[] = [];
  const storedLines = stored.split("\n").length;
  const shownLines = shown.split("\n").length;
  if (storedLines > 1 && shownLines !== storedLines) {
    out.push({
      code: "shown-lines",
      message: `the shown words have ${shownLines} line${shownLines === 1 ? "" : "s"}, the stored quote has ${storedLines}: the lines of a quote stay as they are`,
    });
  }
  const storedWords = wordCount(stored);
  const shownWords = wordCount(shown);
  const slack = Math.max(2, Math.round(storedWords * 0.2));
  if (Math.abs(storedWords - shownWords) > slack) {
    out.push({
      code: "shown-length",
      message: `the shown words are ${shownWords} words, the stored quote is ${storedWords}: a shown quote changes spelling, not what is said (our own translation is marked "ours: true")`,
    });
  }
  const brackets = [...shown.matchAll(/\[[^[\]]*\]/g)].length;
  const a = letters(stored);
  const b = letters(shown.replace(/\[[^[\]]*\]/g, " "));
  if (a.length <= COMPARE_LIMIT && b.length <= COMPARE_LIMIT) {
    const distance = editDistance(a, b);
    const allowed =
      Math.ceil(a.length * SPELLING_SHARE) + brackets * BRACKET_ALLOWANCE;
    if (distance > allowed) {
      out.push({
        code: "shown-words",
        message: `the shown words differ from the stored quote in ${distance} of ${a.length} letters, more than spelling explains: show the words of the book, or mark our own translation with "ours: true"`,
      });
    }
  }
  return out;
}

/** One difference of words, for the person who has to answer it. */
function differenceMessage(found: WordDifference, pages: string): string {
  const place = found.after === "" ? "at its start" : `after "${found.after}"`;
  const look = `Look at the page image (${pages})`;
  switch (found.kind) {
    case "changed":
      return `the page shows "${excerpt(found.shown, 80)}" where the stored text has "${excerpt(found.stored, 80)}" (${place}). ${look}: only a recognition error or a spelling the content guide allows may be corrected without a mark; any other changed word stands in square brackets`;
    case "missing":
      return `the page leaves out "${excerpt(found.stored, 80)}" (${place}), and nothing marks it. ${look}: words of the book that are left out are marked "[...]"`;
    case "added":
      return `the page adds "${excerpt(found.shown, 80)}" (${place}), which the stored text does not have. ${look}: a word that is not in the book stands in square brackets`;
  }
}

/**
 * The words a page shows as the words of the edition, against the stored
 * ones, word by word. Each difference is a finding with both words: a script
 * cannot tell a recognition error that was put right from a word that was
 * changed, so a person answers it on the page image.
 */
function checkShownWords(
  add: AddFinding,
  doc: ContentFile,
  path: readonly PathSegment[],
  stored: string,
  shown: string,
  lang: string,
  pages: readonly number[],
): void {
  const where = `scan page${pages.length === 1 ? "" : "s"} ${pages.join(", ")}`;
  const compared = compareShownWords(stored, shown, lang);
  for (const found of compared.differences) {
    add("shown-differs", doc, path, differenceMessage(found, where));
  }
  for (const found of compared.bracketed) {
    add("shown-bracketed", doc, path, bracketedMessage(found));
  }
}

/** What a mark on the page stands for: a word in brackets, or words left out. */
function bracketedMessage(found: { stored: string; shown: string }): string {
  // "[...]" holds no word of its own.
  if (!/[\p{L}\p{N}]/u.test(found.shown)) {
    return found.stored === ""
      ? `the page shows "${found.shown}", but no word of the stored text is left out there`
      : `the page leaves out "${excerpt(found.stored, 400)}", and marks it "${found.shown}": make sure that the sense stays the same without these words`;
  }
  return found.stored === ""
    ? `the page shows "${found.shown}" for no word of the stored text: a word added, and marked as such`
    : `the page shows "${found.shown}" for "${excerpt(found.stored, 80)}": a word changed, and marked as such`;
}

function checkShown(
  add: AddFinding,
  doc: ContentFile,
  path: readonly PathSegment[],
  cite: Citation,
  quote: Quote,
  volume: VolumeInfo | undefined,
  foundOn: Page | null,
): void {
  for (const [code, shown] of Object.entries(quote.shown ?? {})) {
    const shownPath = [...path, "shown", code];
    const ours = shown.ours === true;
    if (shown.text !== undefined) {
      const fault = bracketFault(shown.text);
      if (fault !== null) {
        add(
          "shown-brackets",
          doc,
          [...shownPath, "text"],
          `${fault}: square brackets mark a changed word and come in pairs`,
        );
      }
    }
    if (volume !== undefined) {
      const definite =
        foundOn !== null && volume.languages.includes(foundOn.lang)
          ? foundOn.lang
          : null;
      if (!ours && !volume.languages.includes(code)) {
        add(
          "shown-language",
          doc,
          shownPath,
          `the quote is shown on "${code}" pages as the words of the edition, but volume "${volume.id}" is in ${volume.languages.join(", ")}: quote an edition in "${code}", or give our own translation with "ours: true"`,
        );
      } else if (!ours && definite !== null && definite !== code) {
        add(
          "shown-page-language",
          doc,
          shownPath,
          `the quote is shown on "${code}" pages as the words of the edition, but scan page ${foundOn?.index ?? 0} of "${volume.id}" is tagged "${definite}": look at the page`,
        );
      } else if (
        ours &&
        ((volume.languages.length === 1 && volume.languages[0] === code) ||
          definite === code)
      ) {
        add(
          "shown-ours",
          doc,
          shownPath,
          `the quote is marked as our own translation into "${code}", but the passage is in "${code}" already: show the words of the edition`,
        );
      }
    }
    if (shown.text !== undefined && !ours) {
      for (const fault of shownFormFaults(quote.text, shown.text)) {
        add(fault.code, doc, [...shownPath, "text"], fault.message);
      }
      // In another language than the edition's it is no wording of the book:
      // "shown-language" says so, and there is nothing to compare.
      if (volume === undefined || volume.languages.includes(code)) {
        checkShownWords(
          add,
          doc,
          [...shownPath, "text"],
          quote.text,
          shown.text,
          code,
          quote.page === undefined ? cite.pages : [quote.page],
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------
// One citation

/** What `locateQuote` found: the page of the quote, and what is to be said. */
export interface QuoteVerdict {
  /** The scan page the quote was accepted on; null when it was not accepted. */
  page: Page | null;
  /** What is reported. Left out for a quote found whole on a cited page. */
  finding?: {
    code:
      | "quote-not-found"
      | "quote-wrong-page"
      | "quote-split"
      | "quote-split-pages";
    message: string;
  };
}

/**
 * Looks for a quote on the cited scan pages of a stored volume, with
 * `findQuote` and its normalisation and nothing looser. The quote check of
 * the content rules and the check of the evidence files (evidence-library.ts)
 * both ask here, so that a quote is held to one rule wherever it is written.
 */
export function locateQuote(
  volume: Volume,
  cite: Pick<Citation, "volume" | "pages">,
  quote: Pick<Quote, "text" | "page">,
): QuoteVerdict {
  const cited = quote.page !== undefined ? [quote.page] : cite.pages;
  const citedText =
    quote.page !== undefined
      ? `scan page ${quote.page}`
      : `scan page${cite.pages.length === 1 ? "" : "s"} ${cite.pages.join(", ")}`;
  const words = `"${excerpt(quote.text)}"`;
  let whole;
  let split: [number, number][];
  try {
    // The cited pages first, in the order of the volume: a quote that
    // stands where it is cited needs no search of the whole volume, and the
    // answer is the one that search would give.
    for (const page of volume.pages) {
      if (!cited.includes(page.index)) continue;
      if (findQuote(volume, quote.text, { page: page.index }).length > 0)
        return { page };
    }
    whole = findQuote(volume, quote.text);
    split = whole.length > 0 ? [] : splitMatches(volume, quote.text);
  } catch (error) {
    return {
      page: null,
      finding: {
        code: "quote-not-found",
        message: `the quote ${words} cannot be searched for: ${error instanceof Error ? error.message : String(error)}`,
      },
    };
  }
  const pageOf = (index: number): Page | null =>
    volume.pages.find((page) => page.index === index) ?? null;

  if (whole.length > 0) {
    const places = whole
      .map((match) => pageOf(match.pages[0] ?? -1))
      .filter((page) => page !== null)
      .map(pageLabel);
    return {
      page: null,
      finding: {
        code: "quote-wrong-page",
        message: `the quote ${words} is not on ${citedText} of "${cite.volume}" as cited; it is found on ${places.join(" and on ")}`,
      },
    };
  }
  if (split.length > 0) {
    const accepted = split.find(
      (pages) =>
        quote.page === undefined &&
        pages.every((page) => cite.pages.includes(page)),
    );
    if (accepted !== undefined) {
      return {
        page: pageOf(accepted[0]),
        finding: {
          code: "quote-split",
          message: `the quote ${words} was found across the page break between scan pages ${accepted.join(" and ")} of "${cite.volume}", which the citation both names: accepted, but weaker evidence, because the two parts were found on two pages and not as one run of words; cite it as two quotes where that is possible`,
        },
      };
    }
    return {
      page: null,
      finding: {
        code: "quote-split-pages",
        message: `the quote ${words} runs over the page break between scan pages ${(split[0] ?? []).join(" and ")} of "${cite.volume}", but ${quote.page !== undefined ? `the quote names scan page ${quote.page} alone` : `the citation names ${citedText}`}: name both pages in the citation, or cite it as two quotes`,
      },
    };
  }
  return {
    page: null,
    finding: {
      code: "quote-not-found",
      message: `the quote ${words} is not in the stored text of "${cite.volume}" (cited: ${citedText}); ${nearestHint(volume, quote.text, cited)}`,
    },
  };
}

function checkQuote(
  add: AddFinding,
  doc: ContentFile,
  path: readonly PathSegment[],
  cite: Citation,
  quote: Quote,
  volume: Volume,
  excluded: ExcludedChecker,
): Page | null {
  const verdict = locateQuote(volume, cite, quote);
  if (verdict.finding !== undefined) {
    add(verdict.finding.code, doc, path, verdict.finding.message);
  }
  const refused = excluded(
    volume,
    quote.page === undefined ? cite.pages : [quote.page],
    quote.text,
  );
  if (refused !== null) {
    add("quote-excluded", doc, path, `"${excerpt(quote.text)}": ${refused}`);
  }
  return verdict.page;
}

function checkCitation(
  input: RuleInput,
  add: AddFinding,
  doc: ContentFile,
  path: readonly PathSegment[],
  cite: Citation,
  unreadable: Set<string>,
): void {
  const { model, library } = input;
  const info = library.volume(cite.volume);
  const quotes = cite.quotes ?? [];
  if (info === undefined) {
    const known = library.list().map((volume) => volume.id);
    add(
      "citation-volume-unknown",
      doc,
      [...path, "volume"],
      `unknown volume "${cite.volume}": it is in neither the fetch plan nor the source library (known: ${known.join(", ") || "none"})`,
    );
    quotes.forEach((quote, i) => {
      checkShown(
        add,
        doc,
        [...path, "quotes", i],
        cite,
        quote,
        undefined,
        null,
      );
    });
    return;
  }
  const refusal = volumeServes(model, library, info, cite.source);
  if (refusal !== null) {
    add("citation-volume-source", doc, [...path, "volume"], refusal);
  }

  let volume: Volume | null = null;
  if (!info.hasText) {
    quotes.forEach((quote, i) => {
      const quotePath = [...path, "quotes", i];
      if (quote.fromImage === true) {
        add(
          "quote-from-image",
          doc,
          quotePath,
          `the quote "${excerpt(quote.text)}" cannot be checked by script, because volume "${cite.volume}" has no recognised text: to be proofread against the page image (scan page${cite.pages.length === 1 && quote.page === undefined ? "" : "s"} ${quote.page ?? cite.pages.join(", ")})`,
        );
      } else {
        add(
          "quote-image-marker",
          doc,
          quotePath,
          `volume "${cite.volume}" has no recognised text, so this quote cannot be found by script: read it from the page image and mark it with "fromImage: true"`,
        );
      }
    });
  } else {
    quotes.forEach((quote, i) => {
      if (quote.fromImage === true) {
        add(
          "quote-image-marker",
          doc,
          [...path, "quotes", i, "fromImage"],
          `volume "${cite.volume}" has recognised text, so this quote is checked against it: remove "fromImage", and copy the quote from the stored text`,
        );
      }
    });
    if (!info.stored) {
      add(
        "citation-volume-pending",
        doc,
        [...path, "volume"],
        `volume "${cite.volume}" is planned but not fetched: its pages${quotes.length > 0 ? ` and ${quotes.length} quote${quotes.length === 1 ? "" : "s"}` : ""} cannot be checked yet`,
      );
    } else {
      try {
        volume = library.load(cite.volume);
      } catch (error) {
        // Said once: every citation of the volume has the same fault.
        if (!unreadable.has(cite.volume)) {
          unreadable.add(cite.volume);
          add(
            "citation-volume-unreadable",
            doc,
            [...path, "volume"],
            `volume "${cite.volume}" cannot be read, so none of its citations is checked: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
    }
  }

  if (volume !== null) {
    const stored = volume;
    const first = stored.pages[0]?.index;
    const last = stored.pages[stored.pages.length - 1]?.index;
    cite.pages.forEach((page, i) => {
      if (!stored.pages.some((item) => item.index === page)) {
        add(
          "citation-page-range",
          doc,
          [...path, "pages", i],
          `volume "${cite.volume}" has no scan page ${page}${first === undefined || last === undefined ? " (it has no pages)" : ` (it has scan pages ${first} to ${last})`}`,
        );
      }
    });
  }

  quotes.forEach((quote, i) => {
    const quotePath = [...path, "quotes", i];
    const foundOn =
      volume === null || quote.fromImage === true
        ? null
        : checkQuote(add, doc, quotePath, cite, quote, volume, input.excluded);
    checkShown(add, doc, quotePath, cite, quote, info, foundOn);
  });

  if (input.passages !== null) {
    const passage = localise(cite.passage, model.defaultLanguage);
    if (passage !== undefined) {
      const said = new Set<string>();
      for (const page of cite.pages) {
        const query = {
          source: cite.source,
          ...(cite.work === undefined ? {} : { work: cite.work }),
          passage,
          volume: cite.volume,
          page,
          pages: cite.pages,
        };
        const answer = input.passages(query);
        // Only a plain "ok" is a pass. Every other answer is said, once.
        const code = passageRule(answer);
        if (code === null || said.has(answer.message)) continue;
        said.add(answer.message);
        add(
          code,
          doc,
          [...path, "passage"],
          answer.message,
          answer.wholeVolume,
        );
      }
    }
  }
}

/** Volumes, pages, quotes and addresses of every citation of every file. */
export function citationRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const unreadable = new Set<string>();
  for (const doc of allFiles(input.model)) {
    for (const list of citeLists(doc)) {
      list.cites.forEach((cite, i) => {
        checkCitation(input, add, doc, [...list.path, i], cite, unreadable);
      });
    }
  }
  return findings;
}
