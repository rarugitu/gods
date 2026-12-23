// Language tag of one scan page. The rules are documented in sources/README.md.
//
// The tag separates the translation from the original in two-language
// editions (Greek or Latin on one page, English on the facing page). It is a
// statistical guess about a page, not a statement about every word on it.
//
// There are two rules. `detectLanguage` looks at the page as a whole; the
// Polona volumes were tagged with it. `detectLanguageByLines` decides line by
// line and then weighs the lines; the Internet Archive volumes are tagged
// with it, because their two-language pages need it: a Latin page of a Loeb
// volume often carries notes in English, and an English page is full of
// Latin names.

/** Tags a page can carry. `und`: undetermined. `mixed`: two languages. */
export const LANGUAGE_TAGS: readonly string[] = [
  "en",
  "pl",
  "la",
  "de",
  "grc",
  "non",
  "mixed",
  "und",
];

/** Languages the rule can tell apart (the tags without `mixed` and `und`). */
export const DETECTABLE_LANGUAGES: readonly string[] = [
  "en",
  "pl",
  "la",
  "de",
  "grc",
  "non",
];

// Frequent short words of each language. No word is in two lists, and words
// that are frequent in two of the languages ("in", "a", "to", "i", "do", "er",
// "an", "so", "um", "at", "war") are in none, so a hit counts for one language.
const STOP_WORDS: Readonly<Record<string, readonly string[]>> = {
  en: "the of and that was with for as on by which from but not be had her him they this are were all have their thou thy thee who when then she them there been would what will upon into said or one no we you my our he".split(
    " ",
  ),
  la: "et est non cum ut qui quae quod sed si nec per atque ex hic haec hoc ille illa tum iam aut ab se te sic nunc quam erat esse sunt neque enim quoque inter ne ac ad nam tamen ubi ipse mihi tibi sibi eius quid dum ante post sub pro sine".split(
    " ",
  ),
  pl: "się nie że jak na w z lecz jego gdy był już ich jej tam też który która które od po za mu co tak czy bo aż ty mnie tych tym jest są była było przez pod nad przy lub ale gdzie kiedy więc jeszcze tylko".split(
    " ",
  ),
  de: "der die das und den von zu mit sich des auf für ist im dem nicht ein eine als auch es hat aus bei nach wie sie ihn ihr daß dass aber oder wenn wird sind einen einem durch über unter ich wir da zum zur noch nur".split(
    " ",
  ),
  non: "ok í á hann var til þá með þat sem hón þeir því eigi hans af þar þú ek mér sér eða né enn svá hinn hafði mælti konungr skal vera hefir fyrir eptir þeim þess þik mik hví nú".split(
    " ",
  ),
};

/** A page with fewer letters than this is tagged `und`. */
export const MIN_LETTERS = 40;
/** Share of Greek letters from which a page counts as Greek. */
export const GREEK_SHARE = 0.5;
/** Share of Greek letters from which a page can no longer be one language. */
export const GREEK_MIXED_SHARE = 0.25;
/**
 * Share of a page's words that must be stop words of a language for the
 * language to count as present. Set from the listed books (2026-12-23, see
 * sources/FETCH-METHOD.md): running English has 25–38 %, German 15–32 %,
 * Polish verse 12–25 %, Latin 7–20 %; text in another language, or Greek
 * recognised as Latin-letter noise, mostly stays under 5 %. The value for
 * Old Norse is an estimate.
 */
export const MIN_STOP_SHARE: Readonly<Record<string, number>> = {
  en: 0.12,
  de: 0.1,
  pl: 0.08,
  la: 0.06,
  non: 0.1,
};

export interface LanguageScores {
  letters: number;
  greekShare: number;
  words: number;
  /** Per candidate language: stop-word hits divided by Latin-script words. */
  stopShare: Record<string, number>;
}

export function languageScores(
  text: string,
  candidates: readonly string[],
): LanguageScores {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const greek = text.match(/\p{Script=Greek}/gu)?.length ?? 0;
  const words = (text.toLowerCase().match(/[\p{Script=Latin}]+/gu) ?? []).map(
    (w) => w.normalize("NFC"),
  );
  const stopShare: Record<string, number> = {};
  for (const lang of candidates) {
    const list = STOP_WORDS[lang];
    if (list === undefined) continue;
    const set = new Set(list);
    let hits = 0;
    for (const word of words) {
      if (set.has(word)) hits++;
    }
    stopShare[lang] = words.length === 0 ? 0 : hits / words.length;
  }
  return {
    letters,
    greekShare: letters === 0 ? 0 : greek / letters,
    words: words.length,
    stopShare,
  };
}

/**
 * Tags a page with one of the volume's languages, or `mixed`, or `und`.
 *
 * `candidates` are the languages the volume is known to contain (from the
 * fetch plan). The rule:
 *
 * 1. Fewer than `MIN_LETTERS` letters: `und`.
 * 2. A volume with one language: that language. No statistics are used.
 * 3. If `grc` is a candidate and Greek letters are at least `GREEK_SHARE` of
 *    all letters: `grc`. From `GREEK_MIXED_SHARE` up: `mixed`.
 * 4. Otherwise each Latin-script candidate counts as present if the share of
 *    the page's words that are among its stop words reaches its
 *    `MIN_STOP_SHARE`. One language present: that language. Two or more:
 *    `mixed`. None: `und`.
 *
 * So `und` also covers pages of names and numbers (indexes, contents) in
 * two-language volumes, and Greek pages whose letters were recognised as
 * Latin-letter noise.
 */
export function detectLanguage(
  text: string,
  candidates: readonly string[],
): string {
  for (const lang of candidates) {
    if (!DETECTABLE_LANGUAGES.includes(lang)) {
      throw new Error(`language "${lang}" cannot be detected`);
    }
  }
  const only = candidates[0];
  if (only === undefined) {
    throw new Error("detectLanguage needs at least one candidate language");
  }
  const scores = languageScores(text, candidates);
  if (scores.letters < MIN_LETTERS) return "und";
  if (candidates.length === 1) return only;
  if (candidates.includes("grc")) {
    if (scores.greekShare >= GREEK_SHARE) return "grc";
    if (scores.greekShare >= GREEK_MIXED_SHARE) return "mixed";
  }
  const present = candidates.filter((lang) => {
    const minimum = MIN_STOP_SHARE[lang];
    const share = scores.stopShare[lang];
    return minimum !== undefined && share !== undefined && share >= minimum;
  });
  if (present.length > 1) return "mixed";
  return present[0] ?? "und";
}

// ---------------------------------------------------------------------------
// The rule by lines

/**
 * More English words for the rule by lines. None is a Latin word; words that
 * are both ("is", "it", "his", "has", "at", "an", "a", "in", "me", "do") are
 * left out.
 */
const ENGLISH_MORE: readonly string[] =
  "to its your these those such than thus shall should could where while after before over out any some more most other only also very great own".split(
    " ",
  );

const ENGLISH_WORDS: ReadonlySet<string> = new Set([
  ...(STOP_WORDS["en"] ?? []),
  ...ENGLISH_MORE,
]);
const LATIN_WORDS: ReadonlySet<string> = new Set(STOP_WORDS["la"] ?? []);

/** A word that looks English by its letters: a "w", or an English ending. */
function looksEnglish(word: string): boolean {
  if (word.length >= 3 && word.includes("w")) return true;
  return word.length >= 4 && /(?:ing|ed|ly|th|ght)$/.test(word);
}

/**
 * A word that looks Latin by its ending. English words with these endings
 * are kept out where they are frequent: "-ous" (famous), "-our" (honour),
 * "-eam" (stream). Latin names in an English sentence do count ("Turnus",
 * "Latium"); the English words around them outweigh them.
 */
function looksLatin(word: string): boolean {
  if (word.length < 4) return false;
  if (/(?:que|um|ae|ibus|orum|arum|unt|em|isse)$/.test(word)) return true;
  if (/us$/.test(word)) return !/ous$/.test(word);
  if (/ur$/.test(word)) return !/our$/.test(word);
  if (/am$/.test(word)) return !/eam$/.test(word);
  return word.length >= 5 && /(?:is|it)$/.test(word);
}

/** A line needs this many signs of a language to count as that language. */
export const MIN_LINE_SIGNS = 2;
/** Share of a page's letters in lines of a language for it to be present. */
export const PRESENT_SHARE = 0.15;
/** Share of a page's letters in lines of a language for it to be the tag. */
export const MAIN_SHARE = 0.5;

/**
 * The language of one line among the candidates, or null if it shows too
 * little.
 *
 * - If Greek is a candidate and at least half of the line's letters are
 *   Greek letters: Greek.
 * - Otherwise each word can be a sign of one language: a frequent short word
 *   of it; for English also a word with a "w" or an English ending; for Latin
 *   also a word with a Latin ending. The line has the language with the most
 *   signs, if there are at least `MIN_LINE_SIGNS` and more than for any
 *   other candidate.
 */
export function lineLanguage(
  line: string,
  candidates: readonly string[],
): string | null {
  const letters = line.match(/\p{L}/gu)?.length ?? 0;
  if (letters === 0) return null;
  if (candidates.includes("grc")) {
    const greek = line.match(/\p{Script=Greek}/gu)?.length ?? 0;
    if (greek * 2 >= letters && greek >= 4) return "grc";
  }
  const words = (line.toLowerCase().match(/[\p{Script=Latin}]+/gu) ?? []).map(
    (w) => w.normalize("NFC"),
  );
  const signs = new Map<string, number>();
  const count = (lang: string): void => {
    signs.set(lang, (signs.get(lang) ?? 0) + 1);
  };
  const english = candidates.includes("en");
  const latin = candidates.includes("la");
  // The shape of a word is only asked where English stands against Latin.
  // Next to Greek it would mislead: Greek that the recognition turned into
  // Latin letters is full of "w" (for omega).
  const shapes = english && latin;
  for (const word of words) {
    if (english && ENGLISH_WORDS.has(word)) count("en");
    else if (latin && LATIN_WORDS.has(word)) count("la");
    else if (shapes && looksEnglish(word)) count("en");
    else if (latin && looksLatin(word)) count("la");
    else {
      for (const lang of candidates) {
        if (lang === "en" || lang === "la" || lang === "grc") continue;
        if (STOP_WORDS[lang]?.includes(word) === true) count(lang);
      }
    }
  }
  let best: string | null = null;
  let bestSigns = 0;
  let second = 0;
  for (const [lang, n] of signs) {
    if (n > bestSigns) {
      second = bestSigns;
      best = lang;
      bestSigns = n;
    } else if (n > second) {
      second = n;
    }
  }
  return bestSigns >= MIN_LINE_SIGNS && bestSigns > second ? best : null;
}

export interface LineShares {
  /** Letters on the page. */
  letters: number;
  /** Per language: the share of the page's letters in lines of it. */
  share: Record<string, number>;
}

export function lineShares(
  text: string,
  candidates: readonly string[],
): LineShares {
  let letters = 0;
  const byLanguage: Record<string, number> = {};
  for (const line of text.split("\n")) {
    const n = line.match(/\p{L}/gu)?.length ?? 0;
    if (n === 0) continue;
    letters += n;
    const lang = lineLanguage(line, candidates);
    if (lang !== null) byLanguage[lang] = (byLanguage[lang] ?? 0) + n;
  }
  const share: Record<string, number> = {};
  for (const [lang, n] of Object.entries(byLanguage)) share[lang] = n / letters;
  return { letters, share };
}

/** A line with fewer letters than this says nothing about how a page opens. */
export const OPENING_LINE_LETTERS = 12;
/**
 * Share of a page's letters in lines of the language the page opens with,
 * from which the page gets that language although another one is present.
 */
export const OPENING_SHARE = 0.6;

/**
 * The language a page opens with: the language of at least two of its first
 * three lines that have a language (lines with fewer than
 * `OPENING_LINE_LETTERS` letters are passed over), or null.
 *
 * In a two-language edition the main text stands at the top of the page and
 * the notes below it, so this is the language of the main text.
 */
export function openingLanguage(
  text: string,
  candidates: readonly string[],
): string | null {
  const first: string[] = [];
  for (const line of text.split("\n")) {
    if ((line.match(/\p{L}/gu)?.length ?? 0) < OPENING_LINE_LETTERS) continue;
    const lang = lineLanguage(line, candidates);
    if (lang === null) continue;
    first.push(lang);
    if (first.length === 3) break;
  }
  for (const lang of first) {
    if (first.filter((l) => l === lang).length >= 2) return lang;
  }
  return null;
}

/**
 * Tags a page by its lines.
 *
 * 1. Fewer than `MIN_LETTERS` letters: `und`.
 * 2. A volume with one language: that language.
 * 3. Each line is given a language or none (`lineLanguage`). A language is
 *    present on the page if its lines hold at least `PRESENT_SHARE` of the
 *    page's letters. None present: `und`.
 * 4. Two or more present: the language the page opens with
 *    (`openingLanguage`), if its lines hold at least `OPENING_SHARE` of the
 *    page's letters; otherwise `mixed`. So a translation page with critical
 *    notes in Latin below it is `en`, and a Latin page with a few notes in
 *    English is `la`.
 * 5. One present: `mixed` if the page opens with another language (a page of
 *    the original with two lines of Greek and a long English note below
 *    them); otherwise that language, if its lines hold at least `MAIN_SHARE`
 *    of the page's letters; otherwise `und`.
 *
 * So a page is `en` only if most of it is English and it does not open with
 * the other language of the volume. Greek that the recognition turned into
 * Latin-letter noise has no language: such a page is `und`; the rule cannot
 * see that it opens with Greek.
 */
export function detectLanguageByLines(
  text: string,
  candidates: readonly string[],
): string {
  for (const lang of candidates) {
    if (!DETECTABLE_LANGUAGES.includes(lang)) {
      throw new Error(`language "${lang}" cannot be detected`);
    }
  }
  const only = candidates[0];
  if (only === undefined) {
    throw new Error(
      "detectLanguageByLines needs at least one candidate language",
    );
  }
  const shares = lineShares(text, candidates);
  if (shares.letters < MIN_LETTERS) return "und";
  if (candidates.length === 1) return only;
  const present = Object.entries(shares.share).filter(
    ([, s]) => s >= PRESENT_SHARE,
  );
  const main = present[0];
  if (main === undefined) return "und";
  const opening = openingLanguage(text, candidates);
  if (present.length > 1) {
    const share = opening === null ? 0 : (shares.share[opening] ?? 0);
    return opening !== null && share >= OPENING_SHARE ? opening : "mixed";
  }
  if (opening !== null && opening !== main[0]) return "mixed";
  return main[1] >= MAIN_SHARE ? main[0] : "und";
}
