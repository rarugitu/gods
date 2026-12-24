// How the search finds (public/scripts/search-match.js), on a small index
// written out here. The script is run as the browser gets it.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  find,
  fold,
  prepare,
  queryWords,
} from "../../public/scripts/search-match.js";

const entry = (
  name: string,
  rest: Partial<Parameters<typeof prepare>[0][number]> = {},
) => ({
  path: `/en/${fold(name).trim()}/`,
  name,
  about: [],
  names: [],
  facts: [],
  text: [],
  ...rest,
});

const index = prepare([
  entry("Testus", {
    names: [
      ["Original form", "Τέστος", "grc"],
      ["Other spellings", "Þéstr", "non"],
    ],
    facts: [
      ["Domains", "Lamps", "Trials"],
      ["Siblings", "Umbra"],
    ],
    text: [
      ["", "Testus keeps the lamp.", "He is the first of the gods."],
      [
        "The lost staff",
        "Długa opowieść, w której mowa o wielu rzeczach, zanim wreszcie nadchodzi śmierć bohatera na Górze Atrap, a po niej jeszcze wiele innych zdarzeń, o których nikt już dziś nie pamięta ani słowa.",
      ],
    ],
  }),
  entry("Umbra", { text: [["", "Umbra follows the lamp of Testus."]] }),
  entry("Lampyris", { text: [["", "Nothing more is known."]] }),
  entry("Testusia"),
]);

const names = (query: string) =>
  find(index, query).map((result) => result.entry.name);

/** The snippet of a result, its matches in `<…>`. */
const snippet = (query: string, name: string) => {
  const found = find(index, query).find((item) => item.entry.name === name);
  assert.ok(found?.snippet, `${query}: ${name}`);
  const { label, pieces } = found.snippet;
  return `${label}|${pieces
    .map((piece) => (piece.match ? `<${piece.text}>` : piece.text))
    .join("")}`;
};

test("accents, capitals and the letters of the names are folded", () => {
  for (const [text, folded] of [
    ["Óðinn", "odinn"],
    ["Ζεύς", "ζευσ"],
    ["ΖΕΥΣ", "ζευσ"],
    ["ᾍδης", "αδησ"],
    ["Śmierć Łódź żółć", "smierc lodz zolc"],
    ["Þórr", "thorr"],
    ["Æsir Ǽ œ Ø ǫ", "aesir ae oe o o"],
    ["Iūnō", "iuno"],
    // An accent written apart from its letter.
    ["o\u0301", "o"],
    ["O’er-throw!", "o er throw "],
  ] as const) {
    assert.equal(fold(text), ` ${folded}`, text);
  }
});

test("a query is its words; a single letter beside a word is left out", () => {
  assert.deepEqual(queryWords("  The  LAMP, the lamp "), ["the", "lamp"]);
  assert.deepEqual(queryWords("Testus’s"), ["testus"]);
  assert.deepEqual(queryWords("ł"), ["l"]);
  assert.deepEqual(queryWords(" … "), []);
});

test("a page is found by its name, its other spellings and its text", () => {
  assert.deepEqual(names("τεστοσ"), ["Testus"]);
  assert.deepEqual(names("thestr"), ["Testus"]);
  assert.deepEqual(names("SMIERC"), ["Testus"]);
  assert.deepEqual(names("staff"), ["Testus"]);
  assert.deepEqual(names("nowhere"), []);
  assert.deepEqual(names(" "), []);
});

test("names come before facts, facts before text, whole words before beginnings", () => {
  // The name itself, a longer name, then a page that mentions it.
  assert.deepEqual(names("testus"), ["Testus", "Testusia", "Umbra"]);
  // The name first, then the sibling of that name.
  assert.deepEqual(names("umbra"), ["Umbra", "Testus"]);
  // The beginning of a name, of a domain, a word of the text.
  assert.deepEqual(names("lamp"), ["Lampyris", "Testus", "Umbra"]);
});

test("every word must be on the page, wherever it stands there", () => {
  assert.deepEqual(names("umbra lamp"), ["Umbra", "Testus"]);
  assert.deepEqual(names("umbra nothing"), []);
});

test("a word is found from its beginning, not in the middle of another", () => {
  assert.deepEqual(names("est"), []);
  assert.deepEqual(names("follo"), ["Umbra"]);
});

test("one letter looks in the names only", () => {
  assert.deepEqual(names("l"), ["Lampyris"]);
  // "k" begins a word of the text, and no name.
  assert.deepEqual(names("k"), []);
});

test("a result shows where it matched, in the words of the page", () => {
  assert.equal(snippet("τεστ", "Testus"), "Original form|<Τέστ>ος");
  assert.equal(snippet("th", "Testus"), "Other spellings|<Þ>éstr");
  assert.equal(snippet("trials", "Testus"), "Domains|Lamps, <Trials>");
  assert.equal(
    snippet("follows lamp", "Umbra"),
    "|Umbra <follows> the <lamp> of Testus.",
  );
  // A page found by its name shows how its text begins.
  assert.equal(
    snippet("testus", "Testus"),
    "|<Testus> keeps the lamp. He is the first of the gods.",
  );
  assert.equal(find(index, "testusia")[0]?.snippet, null);
});

test("of a long text a result shows the words around the match, uncut", () => {
  const shown = snippet("smierc", "Testus");
  assert.match(shown, /^The lost staff\|… .*<śmierć> bohatera .* …$/);
  assert.ok(shown.length < 210, shown);
  const page = index[0]?.fields.find(
    (field) => field.tier === 3 && field.label,
  );
  const words = new Set(page?.text.split(" "));
  for (const word of shown.slice(shown.indexOf("|") + 1).split(" ")) {
    const bare = word.replace(/[<>]/g, "");
    assert.ok(bare === "…" || words.has(bare), `"${bare}" is cut`);
  }
});

test("the language of a foreign name goes with its snippet", () => {
  assert.equal(find(index, "τεστος")[0]?.snippet?.lang, "grc");
  assert.equal(find(index, "trials")[0]?.snippet?.lang, "");
});
