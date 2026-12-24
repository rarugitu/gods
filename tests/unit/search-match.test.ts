// How the search finds (public/scripts/search-match.js), on a small index
// written out here. The script is run as the browser gets it.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  bindShortWords,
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
  kin: [],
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
    ["Đuro Ħal ıldız", "duro hal ildiz"],
    ["ðar Straße ſo", "dar strasse so"],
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

test("who names a mythology gets what belongs to it before a plain page", () => {
  const kin = ["testyjski", "Bogowie testyjscy"];
  const site = prepare([
    entry("Testus", {
      about: ["Mitologia testyjska"],
      kin,
      text: [["", "Testus to testyjski bóg.", "Jego jest lampa."]],
    }),
    entry("Mitologia testyjska", {
      kin,
      text: [["", "Bóg testyjski to Testus."]],
    }),
    entry("O serwisie", {
      text: [["Bóg testyjski i lampa", "Testyjska jest też mitologia."]],
    }),
  ]);
  const order = (query: string) =>
    find(site, query).map((result) => result.entry.name);
  assert.deepEqual(order("testyjska bóg"), [
    "Mitologia testyjska",
    "Testus",
    "O serwisie",
  ]);
  // In another ending than the name of the mythology has.
  assert.equal(order("testyjski bóg").at(-1), "O serwisie");
  // Who looks for gods wants them, and first the page that lists them.
  for (const query of ["bóg", "bogowie", "bogowie testyjscy", "testyjski"]) {
    assert.deepEqual(
      order(query).slice(0, 2),
      ["Mitologia testyjska", "Testus"],
      query,
    );
  }
  assert.equal(order("bóg").at(-1), "O serwisie");
  // Its own name, or neither in the query: as good as it is.
  assert.equal(order("serwis testyjski")[0], "O serwisie");
  assert.equal(order("lampa")[0], "O serwisie");
});

test("a mythology is found in every ending of its name", () => {
  const kin = ["testyjski", "Bogowie testyjscy"];
  const site = prepare([
    entry("O serwisie", { text: [["", "Testyjski bóg i testyjscy bogowie."]] }),
    entry("Lampa", {
      about: ["Mitologia testyjska", "Słowniczek"],
      kin: ["testyjski"],
      text: [["", "Lampa prób."]],
    }),
    entry("Umbra", {
      about: ["Mitologia testyjska"],
      kin,
      text: [["", "Umbra chodzi za lampą."]],
    }),
    // After the gods, as in the index of the site.
    entry("Mitologia testyjska", { kin, text: [["", "Od początku."]] }),
    entry("Probus", {
      about: ["Mitologia atrapowa"],
      kin: ["atrapowy", "Bogowie atrapowi"],
      text: [["", "Probus odwiedza testyjskiego gościa."]],
    }),
  ]);
  const order = (query: string) =>
    find(site, query).map((result) => result.entry.name);
  const gods = ["Mitologia testyjska", "Umbra"];
  assert.deepEqual(order("testyjscy bogowie"), [...gods, "O serwisie"]);
  // Whose text only names the mythology comes after what belongs to it.
  assert.deepEqual(order("testyjski bóg"), [...gods, "Probus", "O serwisie"]);
  assert.deepEqual(order("testyjskich bogów"), gods);
  assert.deepEqual(order("mitologii testyjskiej"), [
    "Mitologia testyjska",
    "Lampa",
    "Umbra",
  ]);
  // Any other text is still found from the beginning of a word only.
  assert.deepEqual(order("lampie"), []);
  // What only the mythology led to shows how the page begins, and never a
  // word that no reader sees on it.
  const snippet = find(site, "testyjscy bogowie")[1]?.snippet;
  assert.equal(
    snippet?.pieces.map((piece) => piece.text).join(""),
    "Umbra chodzi za lampą.",
  );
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

/** The names found in an index of its own, in their order. */
const order = (query: string, ...entries: ReturnType<typeof entry>[]) =>
  find(prepare(entries), query).map((result) => result.entry.name);

test("a whole word comes before the beginning of one, in every kind of text", () => {
  // The better page is always the later one: only its rank puts it first.
  assert.deepEqual(order("lamp", entry("Lampyris"), entry("Old Lamp")), [
    "Old Lamp",
    "Lampyris",
  ]);
  for (const words of [
    (text: string) => ({
      names: [["", text, "la"]] as [[string, string, string]],
    }),
    (text: string) => ({ facts: [["Domains", text]] }),
    (text: string) => ({ text: [["", text]] }),
  ]) {
    assert.deepEqual(
      order("lamp", entry("A", words("lamps")), entry("B", words("a lamp"))),
      ["B", "A"],
    );
  }
});

test("a page called exactly what was looked for comes first", () => {
  assert.deepEqual(order("lamp", entry("Old Lamp"), entry("Lamp")), [
    "Lamp",
    "Old Lamp",
  ]);
  assert.deepEqual(
    order("old lamp", entry("Old Lamp Oil"), entry("Old Lamp")),
    ["Old Lamp", "Old Lamp Oil"],
  );
  // Another spelling that is exactly it comes after such a name, and before
  // a name that only holds it.
  assert.deepEqual(
    order(
      "lamp",
      entry("Old Lamp"),
      entry("Candle", { names: [["", "Lamp", "la"]] }),
      entry("Lamp"),
    ),
    ["Lamp", "Candle", "Old Lamp"],
  );
});

test("each kind of text ranks before the next, whatever the fit", () => {
  assert.deepEqual(
    order(
      "lamp",
      entry("Text", { text: [["", "a lamp"]] }),
      entry("Fact", { facts: [["Domains", "lamps"]] }),
      entry("Other", { names: [["", "old lamps", "la"]] }),
      entry("Lamps"),
    ),
    ["Lamps", "Other", "Fact", "Text"],
  );
  // A heading counts as a fact.
  assert.deepEqual(
    order(
      "lamp",
      entry("Text", { text: [["", "a lamp"]] }),
      entry("Heading", { text: [["The lamps", "Nothing."]] }),
    ),
    ["Heading", "Text"],
  );
});

test("a page is found by its mythology, alone and beside other words", () => {
  const about = ["Mock mythology"];
  const entries = [
    entry("Umbra", {
      about,
      facts: [["Domains", "Shade"]],
      text: [["", "Umbra walks behind the lamp."]],
    }),
    entry("Lampyris", { text: [["", "Nothing."]] }),
  ];
  for (const query of [
    "mock",
    "mythology mock",
    "umbra mock mythology",
    "mock shade",
  ]) {
    assert.deepEqual(order(query, ...entries), ["Umbra"], query);
  }
  // The result names the mythology beside the name, so its snippet shows
  // what else matched, or how the text begins.
  const label = (query: string) => {
    const snippet = find(prepare(entries), query)[0]?.snippet;
    return [
      snippet?.label,
      snippet?.pieces.map((piece) => piece.text).join(""),
    ];
  };
  assert.deepEqual(label("mock shade"), ["Domains", "Shade"]);
  assert.deepEqual(label("mock"), ["", "Umbra walks behind the lamp."]);
});

test("a name beside its mythology finds the god, not the page about the mythology", () => {
  const about = ["Mock mythology"];
  const entries = [
    entry("Mock mythology", { text: [["", "Umbra rules the mock gods."]] }),
    entry("Testus", { about, facts: [["Siblings", "Umbra"]] }),
    entry("Umbra", { about }),
  ];
  assert.equal(order("umbra mock mythology", ...entries)[0], "Umbra");
  // The mythology alone, in any order of its words, finds its own page first.
  assert.equal(order("mock mythology", ...entries)[0], "Mock mythology");
  assert.equal(order("mythology mock", ...entries)[0], "Mock mythology");
});

test("a heading that happens to hold a word does not beat the page about the mythology", () => {
  const about = ["Mock mythology"];
  const entries = [
    entry("Testus", {
      about,
      facts: [["Domains", "Shade"]],
      text: [["The birth of Testus", "Testus is a god."]],
    }),
    entry("Mock mythology", {
      text: [["", "A god has a birth, and some gods love the shade."]],
    }),
    entry("Umbra", { about, text: [["The shade", "Umbra is a god."]] }),
  ];
  const first = (query: string) => order(query, ...entries)[0];
  assert.equal(first("mock mythology birth"), "Mock mythology");
  assert.equal(first("mock god"), "Mock mythology");
  // A domain is what a page is about: it beats both.
  assert.deepEqual(order("mock shade", ...entries).slice(0, 1), ["Testus"]);
});

test("a short word of an excerpt keeps to the next word, in whichever piece that stands", () => {
  const bound = (texts: string[], words: string[]) =>
    bindShortWords(texts, words).map((text) => text.replaceAll("\u00a0", "~"));
  assert.deepEqual(
    bound(
      ["… mieszka w ", "Asgardzie", " z żoną i", " synem …"],
      ["i", "w", "z"],
    ),
    ["… mieszka w~", "Asgardzie", " z~żoną i", "~synem …"],
  );
  // Two in a row, a capital, and a letter inside or at the end of a word.
  assert.deepEqual(bound(["W nocy i w dzień, lew i ryż "], ["i", "w", "z"]), [
    "W~nocy i~w~dzień, lew i~ryż ",
  ]);
  // A language without such words stays as it is.
  assert.deepEqual(bound(["Zeus, i w "], []), ["Zeus, i w "]);
});
