import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  PassagesError,
  addressesOnPage,
  canonicalAddress,
  checkCitation,
  formatAddress,
  fromRoman,
  loadIndex,
  loadSchemes,
  parseAddress,
  parseIndex,
  printedOf,
  resolve,
  scanPagesOfPrinted,
  toRoman,
  tryParseAddress,
} from "../../tools/lib/passages.ts";
import type { PassagesOptions, Resolution } from "../../tools/lib/passages.ts";

// The fixture: three made-up volumes with indexes built from their text
// (wiersze, dwujezyczne, strony), a dictionary indexed by hand (slownik) and
// a volume that is planned but has no index (tylko-w-planie).
const FIXTURE = fileURLToPath(new URL("./fixtures/passages/", import.meta.url));
const options: PassagesOptions = {
  root: FIXTURE,
  libraryRoot: join(FIXTURE, "library"),
  volumes: [
    { id: "wiersze", sources: ["iliada"] },
    { id: "dwujezyczne", sources: ["przemiany", "metamorphoses"] },
    { id: "strony", sources: ["odyseja"] },
    { id: "slownik", sources: ["smith"] },
    { id: "tylko-w-planie", sources: ["iliada"] },
  ],
};

/** Parses, and gives the canonical text and the two display forms. */
function forms(source: string, text: string): [string, string, string] {
  const address = parseAddress(source, text, options);
  return [
    canonicalAddress(address, options),
    formatAddress(source, address, "en", options),
    formatAddress(source, address, "pl", options),
  ];
}

function invalid(source: string, text: string): string {
  const result = tryParseAddress(source, text, options);
  assert.equal(result.ok, false, `${source} "${text}" should not parse`);
  return result.ok ? "" : result.message;
}

function places(resolution: Resolution): string[] {
  return resolution.items.flatMap((item) =>
    item.places.map((p) => `${p.volume}:${p.page}`),
  );
}

test("roman numerals", () => {
  assert.equal(toRoman(1), "i");
  assert.equal(toRoman(1949), "mcmxlix");
  assert.equal(fromRoman("xiv"), 14);
  assert.equal(fromRoman("XIV"), 14);
  assert.equal(fromRoman("iiii"), null);
  assert.equal(fromRoman("abc"), null);
  for (let n = 1; n <= 400; n++) assert.equal(fromRoman(toRoman(n)), n);
});

test("book and line: parse, canonical form, display", () => {
  assert.deepEqual(forms("iliada", "1.22–47"), [
    "1.22–47",
    "Iliada 1.22–47",
    "Iliada 1.22–47",
  ]);
  assert.deepEqual(parseAddress("iliada", "1.22–47", options).items, [
    { work: null, start: [1, 22], end: [1, 47] },
  ]);
  // A range can cross into the next book; the end names the levels that change.
  assert.deepEqual(parseAddress("iliada", "1.605–2.5", options).items, [
    { work: null, start: [1, 605], end: [2, 5] },
  ]);
  assert.equal(forms("iliada", "1.605–2.5")[0], "1.605–2.5");
  // A list of passages.
  assert.deepEqual(forms("iliada", "1.22; 2.5–9"), [
    "1.22; 2.5–9",
    "Iliada 1.22; 2.5–9",
    "Iliada 1.22; 2.5–9",
  ]);
});

test("book and line: what is refused, and why", () => {
  assert.match(invalid("iliada", "1.22-47"), /en dash/);
  assert.match(invalid("iliada", "25.1"), /book 25 is above 24/);
  assert.match(invalid("iliada", "1.0"), /line 0 is below 1/);
  assert.match(
    invalid("iliada", "1.47–22"),
    /end of a range must come after its start/,
  );
  assert.match(invalid("iliada", "01.5"), /leading zeros/);
  assert.match(invalid("iliada", "1"), /expected 2 numbers/);
  assert.match(invalid("iliada", ""), /not a valid address/);
  assert.throws(
    () => parseAddress("iliada", "1.22-47", options),
    PassagesError,
  );
  assert.throws(
    () => parseAddress("no-such-source", "1.1", options),
    /has no address scheme/,
  );
});

test("book and printed page", () => {
  assert.deepEqual(forms("odyseja", "11 p. 284"), [
    "11 p. 284",
    "Odyseja, book 11, p. 284",
    "Odyseja, pieśń 11, s. 284",
  ]);
  assert.deepEqual(forms("odyseja", "11 p. 284–286"), [
    "11 p. 284–286",
    "Odyseja, book 11, pp. 284–286",
    "Odyseja, pieśń 11, s. 284–286",
  ]);
  assert.match(invalid("odyseja", "11 p. 0"), /not a printed page number/);
  assert.match(invalid("odyseja", "11.284"), /./);
});

test("several works, several levels, stanzas, a work that is always named", () => {
  assert.deepEqual(forms("hesiod", "theogony 453–506"), [
    "theogony 453–506",
    "Theogony 453–506",
    "Teogonia 453–506",
  ]);
  assert.match(
    invalid("hesiod", "453"),
    /must start with a work \(theogony, works-and-days\)/,
  );
  assert.deepEqual(forms("apollodorus", "library 1.6.1–3"), [
    "library 1.6.1–3",
    "The Library 1.6.1–3",
    "Biblioteka 1.6.1–3",
  ]);
  assert.deepEqual(parseAddress("apollodorus", "epitome 5.1", options).items, [
    { work: "epitome", start: [5, 1], end: null },
  ]);
  assert.equal(forms("poetic-edda", "voluspo 45–46")[0], "voluspo 45–46");
  // One work in the scheme, but the address names it: more works will follow.
  assert.deepEqual(forms("heimskringla", "ynglinga-saga 4"), [
    "ynglinga-saga 4",
    "Ynglinga Saga 4",
    "Saga o Ynglingach 4",
  ]);
  assert.match(invalid("heimskringla", "4"), /must start with a work/);
});

test("dictionary entries", () => {
  const [canonical, en, pl] = forms("smith", "Zeus; Hera");
  assert.equal(canonical, "Zeus; Hera");
  assert.match(en, /s\.v\. Zeus; s\.v\. Hera$/);
  assert.match(pl, /hasło Zeus; hasło Hera$/);
});

test("what the edition adds: by printed page or by part of the volume", () => {
  assert.deepEqual(forms("edition-notes", "wiersze p. 3"), [
    "wiersze p. 3",
    "Wiersze (test), p. 3",
    "Wiersze (próba), s. 3",
  ]);
  assert.deepEqual(forms("edition-notes", "wiersze p. iv–vi"), [
    "wiersze p. iv–vi",
    "Wiersze (test), pp. iv–vi",
    "Wiersze (próba), s. iv–vi",
  ]);
  // A part is shown by its heading in the book.
  assert.deepEqual(forms("edition-notes", "wiersze preface"), [
    "wiersze preface",
    "Wiersze (test), Przedmowa",
    "Wiersze (próba), Przedmowa",
  ]);
  assert.match(
    invalid("edition-notes", "nic p. 3"),
    /must start with a volume/,
  );
});

test("the original text of a work: the address of the work, marked", () => {
  assert.deepEqual(forms("originals", "przemiany 1.31–40"), [
    "przemiany 1.31–40",
    "Przemiany 1.31–40 (Latin text)",
    "Przemiany 1.31–40 (tekst łaciński)",
  ]);
  assert.equal(
    parseAddress("originals", "przemiany 1.31–40", options).via,
    "przemiany",
  );
  // Only sources that have an original text.
  assert.match(
    invalid("originals", "iliada 1.1"),
    /source whose original text is meant/,
  );
});

test("every scheme of the project: the example parses, reads back and displays", () => {
  // The real data file, not the fixture.
  for (const scheme of loadSchemes().schemes) {
    const address = parseAddress(scheme.source, scheme.example);
    assert.equal(canonicalAddress(address), scheme.example, scheme.source);
    const again = parseAddress(scheme.source, canonicalAddress(address));
    assert.deepEqual(again, address, scheme.source);
    for (const lang of ["en", "pl"]) {
      assert.notEqual(
        formatAddress(scheme.source, address, lang),
        "",
        `${scheme.source} in ${lang}`,
      );
    }
    if (scheme.status === "provisional") {
      assert.ok(
        (scheme.toConfirm ?? []).length > 0,
        `${scheme.source} is provisional and must say what to confirm`,
      );
    }
  }
});

test("resolve: lines to volume and scan page", () => {
  const one = resolve("iliada", "2.30", options);
  assert.equal(one.status, "found");
  assert.deepEqual(one.items[0]?.places, [
    {
      volume: "wiersze",
      page: 15,
      printed: "11",
      part: "book-2",
      holds: "2.29–33",
      approximate: false,
      translator: "B. Drugi",
    },
  ]);
  // A range over the foot of a page gives both pages; the translator is the
  // one of the book.
  const two = resolve("iliada", "1.18–19", options);
  assert.deepEqual(places(two), ["wiersze:6", "wiersze:7"]);
  assert.equal(two.items[0]?.places[0]?.translator, "A. Pierwszy");
  // An address already parsed is taken too.
  assert.deepEqual(
    places(resolve("iliada", parseAddress("iliada", "1.1", options), options)),
    ["wiersze:5"],
  );
  assert.throws(
    () => resolve("odyseja", parseAddress("iliada", "1.1", options), options),
    /belongs to/,
  );
});

test("resolve: not found, and not indexed, are different answers", () => {
  // Book 1 ends at line 44, but a volume of the source has no index yet.
  const open = resolve("iliada", "1.45", options);
  assert.equal(open.status, "not-indexed");
  assert.deepEqual(open.notIndexed, ["tylko-w-planie"]);
  assert.match(open.message, /tylko-w-planie has no page index/);
  // All volumes of the source are indexed: the passage does not exist.
  const none = resolve("odyseja", "2 p. 6", options);
  assert.equal(none.status, "not-found");
  assert.match(none.message, /do not hold 2 p\. 6/);
});

test("resolve: printed pages, entries, notes and the original text", () => {
  assert.deepEqual(places(resolve("odyseja", "1 p. 6", options)), ["strony:4"]);
  assert.deepEqual(places(resolve("smith", "Zeus", options)), [
    "slownik:10",
    "slownik:11",
  ]);
  assert.deepEqual(
    places(resolve("edition-notes", "wiersze preface", options)),
    ["wiersze:2"],
  );
  assert.deepEqual(places(resolve("edition-notes", "wiersze p. 7", options)), [
    "wiersze:11",
  ]);
  // Printed page 2 is a page of the poem, not of the notes.
  const poem = resolve("edition-notes", "wiersze p. 2", options);
  assert.equal(poem.status, "not-found");
  assert.match(poem.message, /not part of an introduction or notes/);
  // The Latin page and the Polish page carry their own numbers.
  assert.deepEqual(places(resolve("originals", "przemiany 1.31–40", options)), [
    "dwujezyczne:5",
  ]);
  assert.deepEqual(places(resolve("przemiany", "1.31–40", options)), [
    "dwujezyczne:8",
  ]);
});

test("resolve: a break in the printed numbering is said", () => {
  // The Latin numbering of the fixture jumps from 20 to 31.
  const gap = resolve("originals", "przemiany 1.25", options);
  assert.equal(gap.status, "not-found");
  assert.match(
    gap.message,
    /jumps from 1\.20 \(scan page 3\) to 1\.31 \(scan page 5\)/,
  );
  const across = resolve("originals", "przemiany 1.18–33", options);
  assert.deepEqual(places(across), ["dwujezyczne:3", "dwujezyczne:5"]);
  assert.match(across.message, /no line carries the numbers between/);
});

test("what is on a page", () => {
  assert.deepEqual(addressesOnPage("wiersze", 9, options), {
    volume: "wiersze",
    page: 9,
    printed: "5",
    parts: [{ id: "book-1", kind: "text", title: "Księga 1" }],
    addresses: [
      {
        source: "iliada",
        address: "1.39–44",
        part: "book-1",
        approximate: false,
        translator: "A. Pierwszy",
      },
    ],
  });
  // An argument: cited as notes of the edition; no printed number, so by part.
  assert.deepEqual(addressesOnPage("wiersze", 4, options)?.addresses, [
    {
      source: "edition-notes",
      address: "wiersze argument-1",
      part: "argument-1",
      approximate: false,
    },
  ]);
  // A blank page between the parts.
  assert.deepEqual(addressesOnPage("wiersze", 3, options)?.parts, []);
  // The Latin side of a two-language volume.
  assert.deepEqual(addressesOnPage("dwujezyczne", 5, options)?.addresses, [
    {
      source: "originals",
      address: "przemiany 1.31–40",
      part: "book-1-original",
      approximate: false,
    },
  ]);
  assert.equal(
    addressesOnPage("strony", 5, options)?.addresses[0]?.address,
    "1 p. 7",
  );
  assert.equal(
    addressesOnPage("slownik", 10, options)?.addresses[0]?.address,
    "Zeus",
  );
  assert.equal(addressesOnPage("tylko-w-planie", 1, options), null);
  assert.throws(
    () => addressesOnPage("wiersze", 16, options),
    /has no scan page 16/,
  );
});

test("every address a page gives leads back to that page", () => {
  for (const volume of ["wiersze", "dwujezyczne", "strony", "slownik"]) {
    const index = loadIndex(volume, options);
    assert.ok(index !== null);
    for (let page = 0; page < index.pageCount; page++) {
      for (const address of addressesOnPage(volume, page, options)?.addresses ??
        []) {
        const check = checkCitation(
          { source: address.source, passage: address.address, volume, page },
          options,
        );
        assert.equal(
          check.status,
          "ok",
          `${volume} ${page}: ${address.source} ${address.address}: ${check.message}`,
        );
      }
    }
  }
});

test("checking a citation", () => {
  const cite = (
    source: string,
    passage: string,
    volume: string,
    page: number,
  ) => checkCitation({ source, passage, volume, page }, options);
  assert.deepEqual(cite("iliada", "1.20", "wiersze", 7), {
    status: "ok",
    message: "ok",
  });
  assert.deepEqual(cite("smith", "Zeus", "slownik", 11), {
    status: "ok",
    message: "ok",
  });
  assert.equal(
    cite("edition-notes", "wiersze p. 7", "wiersze", 11).status,
    "ok",
  );

  const wrongPage = cite("iliada", "1.20", "wiersze", 8);
  assert.equal(wrongPage.status, "mismatch");
  assert.equal(
    wrongPage.message,
    "iliada 1.20 sits on scan page 7 (printed 3) of wiersze, not on scan page 8, which holds iliada 1.29–38",
  );
  assert.deepEqual(
    wrongPage.places?.map((p) => p.page),
    [7],
  );

  const notIndexed = cite("iliada", "1.20", "tylko-w-planie", 8);
  assert.equal(notIndexed.status, "unchecked");
  assert.equal(
    notIndexed.message,
    "cannot be checked: volume tylko-w-planie is not indexed",
  );

  assert.match(
    cite("iliada", "1.20", "strony", 8).message,
    /strony is not a volume of iliada/,
  );
  assert.match(
    cite("iliada", "1.20", "nic", 1).message,
    /not a volume of the library or of the fetch plan/,
  );
  assert.match(
    cite("iliada", "1.20", "wiersze", 99).message,
    /has no scan page 99/,
  );
  assert.equal(cite("iliada", "9.20", "wiersze", 8).status, "mismatch");
  assert.equal(cite("iliada", "x", "wiersze", 8).status, "invalid");
  // An index that lists only some entries cannot say that an entry is absent.
  const partial = cite("smith", "Ares", "slownik", 8);
  assert.equal(partial.status, "unchecked");
  assert.match(partial.message, /lists only some entries/);
});

test("printed page numbers of an index", () => {
  const index = loadIndex("strony", options);
  assert.ok(index !== null);
  assert.equal(printedOf(index, 3), "5");
  assert.equal(printedOf(index, 0), null);
  assert.deepEqual(scanPagesOfPrinted(index, 11), [9]);
  assert.deepEqual(scanPagesOfPrinted(index, 99), []);
  const hand = loadIndex("slownik", options);
  assert.ok(hand !== null);
  assert.equal(hand.text, null);
  assert.equal(loadIndex("tylko-w-planie", options), null);
});

test("a badly formed index is refused with the place of the fault", () => {
  const good = {
    format: 1,
    volume: "x",
    text: null,
    pageCount: 3,
    printed: [{ from: 1, to: 2, first: 1, style: "arabic" }],
    people: {},
    parts: [
      {
        id: "a",
        kind: "text",
        title: "A",
        pages: [1, 2],
        source: "iliada",
        spans: [[1, 1, 5]],
      },
    ],
  };
  assert.equal(parseIndex(good, "x.json").parts.length, 1);
  assert.throws(
    () => parseIndex({ ...good, format: 2 }, "x.json"),
    /x\.json: expected an object with "format": 1/,
  );
  assert.throws(
    () => parseIndex({ ...good, printed: [{ from: 1 }] }, "x.json"),
    /printed run 1/,
  );
  assert.throws(
    () =>
      parseIndex(
        {
          ...good,
          parts: [{ id: "a", kind: "text", title: "A", pages: [1, 2] }],
        },
        "x.json",
      ),
    /a text part needs its "source"/,
  );
  assert.throws(
    () =>
      parseIndex(
        { ...good, parts: [{ ...good.parts[0], breaks: [[1, "x"]] }] },
        "x.json",
      ),
    /"breaks" must be a list/,
  );
});
