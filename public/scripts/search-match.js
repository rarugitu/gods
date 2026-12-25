// How the search finds: letters without their accents, names before text, and
// the piece of text around the place that matched. Pure functions over the
// index the build makes (src/lib/search-index.ts); search.js puts them on the
// page, and the unit tests run them as they are.

/**
 * @typedef {[label: string, text: string, lang: string]} IndexName
 * @typedef {string[]} IndexPart A label ("" for none), then the texts under it.
 * @typedef {object} IndexEntry
 * @property {string} path The address of the page, without the site's prefix.
 * @property {string} name
 * @property {string[]} about What the page is: its mythology and the like.
 * @property {string[]} kin Other words for its mythology, found but not shown.
 * @property {IndexName[]} names The original form and the other spellings.
 * @property {IndexPart[]} facts Short lists: domains, symbols, relatives.
 * @property {IndexPart[]} text The running text of the page.
 *
 * @typedef {object} Field
 * @property {number} tier 0 the name, 1 another name, 2 a fact or a heading, 3 text.
 * @property {boolean} beside Whether it says what the page belongs to. A result
 *   shows that beside the name, and never as the place that matched.
 * @property {boolean} endings Whether its words are found in every ending.
 * @property {boolean} fact Whether it is a fact, such as a domain or a relative.
 * @property {string} label
 * @property {string} text
 * @property {string} lang "" for the language of the page.
 * @property {string} folded
 *
 * @typedef {{ entry: IndexEntry, fields: Field[] }} Prepared
 * @typedef {{ text: string, match: boolean }} Piece
 * @typedef {{ label: string, lang: string, pieces: Piece[] }} Snippet
 * @typedef {{ entry: IndexEntry, snippet: Snippet | null }} Result
 */

/** Letters that stay whole when their accents are taken off. */
const LETTERS = new Map([
  ["ł", "l"],
  ["đ", "d"],
  ["ð", "d"],
  ["ø", "o"],
  ["ħ", "h"],
  ["ı", "i"],
  ["ſ", "s"],
  ["þ", "th"],
  ["æ", "ae"],
  ["œ", "oe"],
  ["ß", "ss"],
  ["ς", "σ"],
]);

const MARKS = /\p{M}/gu;
const WORD_CHARACTER = /[\p{L}\p{N}]/u;

/** @type {Map<string, string>} */
const known = new Map();

/**
 * One character as it is compared: small, without accents, and a space for
 * everything that is no letter and no digit.
 * @param {string} character
 */
function foldCharacter(character) {
  let folded = known.get(character);
  if (folded === undefined) {
    const bare = [...character.toLowerCase().normalize("NFD")]
      .map((part) => LETTERS.get(part) ?? part)
      .join("")
      .replace(MARKS, "");
    folded = bare === "" || WORD_CHARACTER.test(bare) ? bare : " ";
    known.set(character, folded);
  }
  return folded;
}

/**
 * A text as it is compared. It opens with a space, so every word in it has a
 * space before it.
 * @param {string} text
 */
export function fold(text) {
  let folded = " ";
  for (const character of text) folded += foldCharacter(character);
  return folded;
}

/**
 * The words of a query as they are compared. A single letter beside longer
 * words says nothing and is left out.
 * @param {string} query
 */
export function queryWords(query) {
  const words = [...new Set(fold(query).split(" "))].filter(Boolean);
  const longer = words.filter((word) => [...word].length > 1);
  return longer.length > 0 ? longer : words;
}

/**
 * The index made ready for searching, once.
 * @param {IndexEntry[]} entries
 * @returns {Prepared[]}
 */
export function prepare(entries) {
  return entries.map((entry) => {
    /** @type {Field[]} */
    const fields = [];
    /** @type {(tier: number, label: string, text: string, lang?: string) => void} */
    const add = (tier, label, text, lang = "") => {
      const folded = `${fold(text)} `;
      fields.push({
        tier,
        beside: false,
        endings: false,
        fact: false,
        label,
        text,
        lang,
        folded,
      });
    };
    add(0, "", entry.name);
    // The page of a mythology is named after it: there the other words for
    // the mythology are names of the page, and it comes before the gods.
    const isMythology = entry.about.length === 0 && entry.kin.length > 0;
    fields[0].endings = isMythology;
    for (const [label, text, lang] of entry.names) add(1, label, text, lang);
    for (const text of [...entry.about, ...entry.kin]) {
      add(isMythology ? 0 : 2, "", text);
      fields[fields.length - 1].beside = true;
      fields[fields.length - 1].endings = true;
    }
    for (const [label = "", ...items] of entry.facts) {
      add(2, label, items.join(", "));
      fields[fields.length - 1].fact = true;
    }
    for (const [heading = "", ...sentences] of entry.text) {
      if (heading !== "") add(2, "", heading);
      if (sentences.length > 0) add(3, heading, sentences.join(" "));
    }
    return { entry, fields };
  });
}

/**
 * How well a field holds a word: 0 whole, 1 as the beginning of a word, -1
 * not at all.
 * @param {Field} field
 * @param {string} word
 */
function fit(field, word) {
  if (field.folded.includes(` ${word} `)) return 0;
  return field.folded.includes(` ${word}`) ? 1 : -1;
}

/**
 * Whether a field holds one of the words, in another ending too: "rzymski"
 * is a word of "Mitologia rzymska".
 * @param {Field} field
 * @param {string[]} words
 */
function isNear(field, words) {
  const own = field.folded.split(" ").filter((word) => word.length > 5);
  return words.some(
    (word) =>
      fit(field, word) >= 0 ||
      own.some((name) => word.startsWith(name.slice(0, -1))),
  );
}

/**
 * How well a field holds a word, as `fit` says, but what a page belongs to, its
 * mythology above all, is found in every ending: who types "rzymskie" or "rzymskich" wants what is
 * "rzymski". In any other text a word is found from its beginning only.
 * @param {Field} field
 * @param {string} word
 */
function holds(field, word) {
  const how = fit(field, word);
  return how < 0 && field.endings && isNear(field, [word]) ? 1 : how;
}

/**
 * What a word costs that a field holds: the less, the better. What the page
 * is, its mythology above all, says where to look and not what for: the name
 * of a god beside that of a mythology wants the god, and not the page about
 * the mythology that names the god in its text. So it comes right after the
 * page's own name. A fact, such as a domain, says more about a page than the
 * heading of one of its sections, in which any word may stand.
 * @param {Field} field
 * @param {number} how 0 for the whole word, 1 for the beginning of one
 */
function cost(field, how) {
  if (field.beside && field.tier > 0) return 1 + how;
  return field.tier * 2 - (field.fact ? 0.5 : 0) + how;
}

/**
 * The entries that hold every word of a query, the best first: a name comes
 * before a fact, a fact before the text, and a whole word before the
 * beginning of one. Of what is equally good, the page whose own name holds
 * more of the words is put before the others, and then the order of the index
 * decides. One letter alone is looked for in names only.
 *
 * Who names a mythology, or gods at all, looks for what belongs to one: a page
 * that belongs to nothing, such as "About", then comes last, unless its name holds a word.
 * @param {Prepared[]} index
 * @param {string} query
 * @returns {Result[]}
 */
export function find(index, query) {
  const words = queryWords(query);
  if (words.length === 0) return [];
  const namesOnly = words.every((word) => [...word].length === 1);
  const whole = ` ${words.join(" ")} `;

  const found = [];
  for (const { entry, fields } of index) {
    let score = 0;
    let everyWord = true;
    for (const word of words) {
      let best = Infinity;
      for (const field of fields) {
        if (namesOnly && field.tier > 1) continue;
        const how = holds(field, word);
        if (how >= 0) best = Math.min(best, cost(field, how));
      }
      if (best === Infinity) {
        everyWord = false;
        break;
      }
      score += best;
    }
    if (!everyWord) continue;
    // The query is a name of this page, and not only a part of one.
    const named = fields.find(
      (field) => field.tier < 2 && field.folded === whole,
    );
    if (named !== undefined) score = named.tier - 2;
    const apart =
      !fields.some((field) => field.beside) &&
      !fields.some((field) => field.tier < 2 && isNear(field, words));
    const [name] = fields;
    const own = words.filter(
      (word) => name !== undefined && fit(name, word) >= 0,
    ).length;
    found.push({ entry, fields, score, apart, own });
  }
  const belonging = found.some(({ fields }) =>
    fields.some((field) => field.beside && isNear(field, words)),
  );
  return found
    .sort(
      (a, b) =>
        (belonging ? Number(a.apart) - Number(b.apart) : 0) ||
        a.score - b.score ||
        b.own - a.own,
    )
    .map(({ entry, fields }) => ({ entry, snippet: snippetOf(fields, words) }));
}

/**
 * Where a page matched: the field that holds most of the words, names first.
 * A page whose own name is what was looked for shows how its text begins, and
 * so does one that only its mythology led to: the result names that already.
 * @param {Field[]} fields
 * @param {string[]} words
 * @returns {Snippet | null}
 */
function snippetOf(fields, words) {
  const count = (/** @type {Field} */ field) =>
    words.filter((word) => fit(field, word) >= 0).length;
  const [name, ...others] = fields;
  const opening = fields.find((field) => field.tier === 3);
  if (name !== undefined && count(name) === words.length) {
    return opening === undefined ? null : cut(opening, words);
  }
  let best = opening;
  let most = 0;
  for (const field of others) {
    if (field.beside) continue;
    const held = count(field);
    if (held > most) [best, most] = [field, held];
  }
  return best === undefined ? null : cut(best, words);
}

/** How much of a text a result shows, in characters. */
const LENGTH = 170;
/** How much of it stands before the first match. */
const BEFORE = 60;

/**
 * The piece of a field around its first match, in pieces: the matches apart
 * from the words between them.
 * @param {Field} field
 * @param {string[]} words
 * @returns {Snippet}
 */
function cut(field, words) {
  const { text, label, lang } = field;
  const matches = matchesIn(text, words);
  const first = matches[0]?.start ?? 0;

  // From the beginning of a word to the end of one.
  let start = first <= BEFORE ? 0 : text.indexOf(" ", first - BEFORE) + 1;
  if (start > first) start = first;
  let end = text.length;
  if (end - start > LENGTH) {
    const last = text.lastIndexOf(" ", start + LENGTH);
    end = last > first ? last : start + LENGTH;
  }

  /** @type {Piece[]} */
  const pieces = [];
  let at = start;
  for (const match of matches) {
    if (match.start < at || match.end > end) continue;
    if (match.start > at) {
      pieces.push({ text: text.slice(at, match.start), match: false });
    }
    pieces.push({ text: text.slice(match.start, match.end), match: true });
    at = match.end;
  }
  if (at < end) pieces.push({ text: text.slice(at, end), match: false });
  if (start > 0) pieces.unshift({ text: "… ", match: false });
  if (end < text.length) pieces.push({ text: " …", match: false });
  return { label, lang, pieces };
}

/**
 * Where the words stand in a text as it is written, in order.
 * @param {string} text
 * @param {string[]} words
 */
function matchesIn(text, words) {
  // For every unit of the folded text, where its character begins and ends.
  let folded = " ";
  const starts = [0];
  const ends = [0];
  let at = 0;
  for (const character of text) {
    const next = at + character.length;
    const units = foldCharacter(character);
    // An accent written apart belongs to the letter before it.
    if (units === "") ends[ends.length - 1] = next;
    for (let i = 0; i < units.length; i += 1) {
      starts.push(at);
      ends.push(next);
    }
    folded += units;
    at = next;
  }

  /** @type {{ start: number, end: number }[]} */
  const matches = [];
  for (const word of words) {
    let place = folded.indexOf(` ${word}`);
    while (place >= 0) {
      matches.push({
        start: starts[place + 1] ?? 0,
        end: ends[place + word.length] ?? 0,
      });
      place = folded.indexOf(` ${word}`, place + word.length);
    }
  }
  return matches.sort((a, b) => a.start - b.start || b.end - a.end);
}

/**
 * The texts of one line with the space after every short word made a
 * no-break space, as every page of the site has it (src/lib/short-words.ts).
 * The texts are read as one: a short word at the end of one of them is bound
 * to the word that opens the next.
 * @param {string[]} texts
 * @param {string[]} words The short words of the language; none, no change.
 * @returns {string[]}
 */
export function bindShortWords(texts, words) {
  if (words.length === 0) return texts;
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${words.join("|")})\\s`,
    "giu",
  );
  // One space for one space, so that every text keeps its length.
  const line = texts.join("").replace(pattern, "$1\u00a0");
  let at = 0;
  return texts.map((text) => line.slice(at, (at += text.length)));
}
