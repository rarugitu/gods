// Language tag of one scan page. The rule is documented in sources/README.md.
//
// The tag separates the translation from the original in two-language
// editions (Greek or Latin on one page, English on the facing page). It is a
// statistical guess about a page, not a statement about every word on it.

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
