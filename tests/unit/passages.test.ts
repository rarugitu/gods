import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { parsePages, serialisePages, sha256 } from "../../tools/lib/library.ts";
import type { Manifest } from "../../tools/lib/library.ts";
import {
  PassagesError,
  addressesOnPage,
  canonicalAddress,
  checkCitation,
  clearPassagesCache,
  formatAddress,
  fromRoman,
  loadIndex,
  loadSchemes,
  parseAddress,
  parseIndex,
  parseSchemes,
  printedOf,
  resolve,
  scanPagesOfPrinted,
  toRoman,
  tryParseAddress,
} from "../../tools/lib/passages.ts";
import type {
  CitationCheck,
  PassagesOptions,
  Resolution,
  VolumeRef,
} from "../../tools/lib/passages.ts";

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
    { id: "slownik", sources: ["smith"], text: "none" },
    { id: "tylko-w-planie", sources: ["iliada"] },
  ],
};

const temporary: string[] = [];
after(() => {
  for (const folder of temporary)
    rmSync(folder, { recursive: true, force: true });
});

/**
 * A copy of the fixture with further volumes: each is given by its index,
 * as a built index of a volume that is not in the library (so there is no
 * stored text to hold its checksum against).
 */
function fixtureWith(
  volumes: readonly VolumeRef[],
  indexes: readonly Record<string, unknown>[],
): PassagesOptions {
  const root = mkdtempSync(join(tmpdir(), "numina-passages-"));
  temporary.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  for (const index of indexes) {
    writeFileSync(
      join(root, "index", `${String(index["volume"])}.json`),
      JSON.stringify({
        format: 1,
        text: { sha256: "0".repeat(64), pages: index["pageCount"] },
        printed: [],
        people: {},
        ...index,
      }),
    );
  }
  clearPassagesCache();
  return {
    root,
    libraryRoot: join(root, "library"),
    volumes: [...(options.volumes ?? []), ...volumes],
  };
}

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
  // An index that lists only some entries cannot say that an entry is
  // absent. That is not "the volume has no index": it has an answer of its
  // own, which the content check reports as a warning.
  const partial = cite("smith", "Ares", "slownik", 8);
  assert.equal(partial.status, "unlisted");
  assert.match(partial.message, /lists only some entries/);
});

// ---------------------------------------------------------------------------
// What the check must not let pass

test("a roman page number is no page of a text that is cited by arabic pages", () => {
  // It reads as an address, so it must resolve to nothing, not throw.
  const none = resolve("odyseja", "1 p. xiv", options);
  assert.equal(none.status, "not-found");
  assert.match(none.message, /do not hold 1 p\. xiv/);
  assert.equal(resolve("odyseja", "1 p. iv–vi", options).status, "not-found");
  const check = checkCitation(
    { source: "odyseja", passage: "1 p. xiv", volume: "strony", page: 4 },
    options,
  );
  assert.equal(check.status, "mismatch");
  assert.match(check.message, /^odyseja 1 p\. xiv was not found in strony/);
});

test("every item of a list must exist and sit on one of the cited pages", () => {
  // The Polish side of the fixture: book 1 on scan pages 2, 4, 6 and 8
  // (lines 1–10, 11–20, 21–30, 31–45), book 2 on 12 and 14 (1–10, 11–16).
  const cite = (
    passage: string,
    page: number,
    pages?: number[],
  ): CitationCheck =>
    checkCitation(
      {
        source: "przemiany",
        passage,
        volume: "dwujezyczne",
        page,
        ...(pages === undefined ? {} : { pages }),
      },
      options,
    );
  const ok = { status: "ok", message: "ok" };
  assert.deepEqual(cite("1.1–7", 2), ok);

  // An item that exists nowhere is not carried by one that sits on the page.
  const ghost = cite("1.1–7; 1.9999", 2);
  assert.equal(ghost.status, "mismatch");
  assert.match(
    ghost.message,
    /^przemiany 1\.9999 \(of "1\.1–7; 1\.9999"\) was not found in dwujezyczne/,
  );

  // Nor is an item that sits on a page the citation does not name.
  const far = cite("1.1–7; 2.12", 2);
  assert.equal(far.status, "mismatch");
  assert.equal(
    far.message,
    'przemiany 2.12 (of "1.1–7; 2.12") sits on scan page 14 of dwujezyczne, not on the cited scan page 2',
  );
  // With both pages cited, each page holds its item.
  assert.deepEqual(cite("1.1–7; 2.12", 2, [2, 14]), ok);
  assert.deepEqual(cite("1.1–7; 2.12", 14, [2, 14]), ok);

  // One passage over the foot of a page: cited with both pages, or with one.
  assert.deepEqual(cite("1.8–12", 2, [2, 4]), ok);
  assert.deepEqual(cite("1.8–12", 4, [2, 4]), ok);
  assert.deepEqual(cite("1.8–12", 4), ok);
  // A cited page that holds nothing of the passage is still a mismatch.
  const extra = cite("1.8–12", 6, [2, 4, 6]);
  assert.equal(extra.status, "mismatch");
  assert.match(
    extra.message,
    /sits on scan pages 2, 4 of dwujezyczne, not on scan page 6,/,
  );
});

test("an item of a list that sits in another volume of the source", () => {
  const two = fixtureWith(
    [{ id: "wiersze-2", sources: ["iliada"] }],
    [
      {
        volume: "wiersze-2",
        pageCount: 3,
        parts: [
          {
            id: "book-3",
            kind: "text",
            title: "Księga 3",
            pages: [1, 2],
            source: "iliada",
            division: [3],
            spans: [
              [1, 1, 10],
              [2, 11, 20],
            ],
          },
        ],
      },
    ],
  );
  const check = checkCitation(
    { source: "iliada", passage: "1.20; 3.5", volume: "wiersze", page: 7 },
    two,
  );
  assert.equal(check.status, "mismatch");
  assert.equal(
    check.message,
    'iliada 3.5 (of "1.20; 3.5") sits on scan page 1 of wiersze-2, not in wiersze',
  );
});

test("both ends of a range must be passages the index holds", () => {
  const cite = (source: string, passage: string, page: number): CitationCheck =>
    checkCitation({ source, passage, volume: "dwujezyczne", page }, options);
  // Book 1 of the Polish side ends at line 45, and the index knows it.
  const beyond = cite("przemiany", "1.40–9999", 8);
  assert.equal(beyond.status, "mismatch");
  assert.equal(
    beyond.message,
    "przemiany 1.40–9999: the range ends at 1.9999, which the index does not hold: in the index, book 1 ends at 1.45 (scan page 8 of dwujezyczne)",
  );
  assert.deepEqual(cite("przemiany", "1.40–45", 8), {
    status: "ok",
    message: "ok",
  });
  // A range that starts on a number no line carries (the Latin numbering of
  // the fixture jumps from 20 to 31).
  const hole = cite("originals", "przemiany 1.25–33", 5);
  assert.equal(hole.status, "mismatch");
  assert.match(
    hole.message,
    /^originals przemiany 1\.25–33: the range starts at przemiany 1\.25, which the index does not hold: .*jumps from 1\.20 \(scan page 3\) to 1\.31/,
  );

  // Where a volume of the source has no index, the end may be in it: the
  // answer cannot be "wrong", and it is not a plain "ok" either.
  const open = checkCitation(
    { source: "iliada", passage: "1.40–9999", volume: "wiersze", page: 9 },
    options,
  );
  assert.equal(open.status, "ok");
  assert.equal(open.approximate, true);
  assert.match(
    open.doubts?.join("\n") ?? "",
    /^the end of the range, 1\.9999, could not be looked up: it is in no indexed volume, and tylko-w-planie has no page index$/,
  );
  assert.match(open.message, /^ok, but the end of the range/);
});

test("an answer that is not exact says so: a break in the numbering, an estimate", () => {
  // The Latin numbering of the fixture jumps from 20 to 31 between scan
  // pages 3 and 5. The citation is right, and the break is part of the answer.
  const across = checkCitation(
    {
      source: "originals",
      passage: "przemiany 1.18–33",
      volume: "dwujezyczne",
      page: 3,
      pages: [3, 5],
    },
    options,
  );
  assert.equal(across.status, "ok");
  assert.equal(across.approximate, true);
  assert.deepEqual(across.doubts, [
    "the numbering printed in dwujezyczne jumps from 1.20 (scan page 3) to 1.31 (scan page 5): no line carries the numbers between",
  ]);

  // A page whose numbers are an estimate, at most two lines off. Every
  // volume of this source is indexed, so the index knows where a book ends.
  const estimated = fixtureWith(
    [{ id: "wiersze-2", sources: ["metamorphoses"] }],
    [
      {
        volume: "wiersze-2",
        pageCount: 3,
        parts: [
          {
            id: "book-3",
            kind: "text",
            title: "Księga 3",
            pages: [1, 2],
            source: "metamorphoses",
            division: [3],
            spans: [
              [1, 1, 10],
              [2, 11, 20],
            ],
            estimated: [2],
            maxError: 2,
          },
        ],
      },
    ],
  );
  const cite = (passage: string, page: number): CitationCheck =>
    checkCitation(
      { source: "metamorphoses", passage, volume: "wiersze-2", page },
      estimated,
    );
  const estimate =
    "the line numbers of scan page 2 of wiersze-2 are an estimate: look at the page";
  assert.deepEqual(cite("3.5", 1), { status: "ok", message: "ok" });
  assert.deepEqual(cite("3.12", 2), {
    status: "ok",
    message: `ok, but ${estimate}`,
    approximate: true,
    doubts: [estimate],
  });
  // Inside the margin of error of the page, but the index has another page.
  assert.deepEqual(cite("3.10", 2).doubts, [
    estimate,
    "the index itself puts metamorphoses 3.10 on scan page 1 of wiersze-2, and only the margin of error of the estimate allows scan page 2",
  ]);
  // The end of a range that only the margin of error reaches.
  const edge = cite("3.15–22", 2);
  assert.equal(edge.status, "ok");
  assert.deepEqual(edge.doubts, [
    estimate,
    "the end of the range, 3.22, is not in the index itself: it is within the margin of error of scan page 2 of wiersze-2, whose numbers are an estimate",
  ]);
  // Beyond the margin, the index knows that the book has ended.
  const beyond = cite("3.15–23", 2);
  assert.equal(beyond.status, "mismatch");
  assert.match(
    beyond.message,
    /the range ends at 3\.23, which the index does not hold: in the index, book 3 ends at 3\.20/,
  );
});

test("a section that the index places but does not see is not a plain ok", () => {
  // Chapter and section: a page is indexed by its first and last passage.
  // Scan page 2 runs from 1.1.3 into chapter 2, so the index does not know
  // where chapter 1 ends.
  const prose = fixtureWith(
    [{ id: "biblioteka", sources: ["apollodorus"] }],
    [
      {
        volume: "biblioteka",
        pageCount: 4,
        parts: [
          {
            id: "book-1",
            kind: "text",
            title: "Book 1",
            pages: [1, 3],
            source: "apollodorus",
            work: "library",
            division: [1],
            spans: [
              [1, 1, 1, 1, 3],
              [2, 1, 3, 2, 1],
              [3, 2, 1, 2, 4],
            ],
          },
        ],
      },
    ],
  );
  const cite = (passage: string, page: number): CitationCheck =>
    checkCitation(
      { source: "apollodorus", passage, volume: "biblioteka", page },
      prose,
    );
  const ok = { status: "ok", message: "ok" };
  assert.deepEqual(cite("library 1.1.2", 1), ok);
  // Section 3 opens scan page 2: the index has seen it.
  assert.deepEqual(cite("library 1.1.3", 2), ok);
  // The first section of the chapter the page runs into is there.
  assert.deepEqual(cite("library 1.2.1", 2), ok);
  const unseen = cite("library 1.1.9", 2);
  assert.equal(unseen.status, "ok");
  assert.equal(unseen.approximate, true);
  assert.deepEqual(unseen.doubts, [
    "the index cannot tell whether library 1.1.9 exists: it lies inside the range of scan page 2 of biblioteka (library 1.1.3–2.1), but the last section of chapter 1.1 that the index has seen is 3; confirm it on the page",
  ]);
  // The end of a range is held to the same.
  assert.equal(cite("library 1.1.2–9", 2).approximate, true);
  // Past the last passage of the book the index knows better.
  assert.equal(cite("library 1.2.9", 3).status, "mismatch");
});

test("a headword that an index of only some entries does not list", () => {
  // The dictionary of the fixture has no stored text: nothing can bear a
  // headword out, and a misspelt one must not pass as "cannot be checked".
  for (const headword of ["Ares", "Zeuss"]) {
    const check = checkCitation(
      { source: "smith", passage: headword, volume: "slownik", page: 10 },
      options,
    );
    assert.equal(check.status, "unlisted", headword);
    assert.match(
      check.message,
      new RegExp(
        `lists only some entries, and "${headword}" is not among them; no line of the stored text of scan page 10 opens with that headword either`,
      ),
    );
  }

  // A dictionary with stored text: the page itself can show the headword,
  // as an entry opens with it ("A'RES (…)") or as the head of a column.
  const root = mkdtempSync(join(tmpdir(), "numina-passages-"));
  temporary.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  const textPath = join(root, "library", "strony", "text.txt");
  const pages = parsePages(readFileSync(textPath, "utf8"));
  const last = pages.find((p) => p.index === 9);
  assert.ok(last !== undefined);
  last.text += "\nA'RES (\"Αρης), the god of war and one of the great gods";
  const text = serialisePages(pages);
  writeFileSync(textPath, text);
  const manifestPath = join(root, "library", "volumes.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;
  const meta = manifest.volumes.find((v) => v.id === "strony");
  assert.ok(meta !== undefined);
  meta.files["text.txt"] = {
    sha256: sha256(text),
    bytes: Buffer.byteLength(text),
  };
  writeFileSync(manifestPath, JSON.stringify(manifest));
  const indexFile = join(root, "index", "strony.json");
  const index = JSON.parse(readFileSync(indexFile, "utf8")) as {
    text: { sha256: string };
    parts: unknown[];
  };
  index.text.sha256 = sha256(text);
  index.parts.push({
    id: "entries",
    kind: "text",
    title: "Dictionary",
    pages: [9, 9],
    source: "smith",
    entries: { Hera: [9] },
    partial: true,
  });
  writeFileSync(indexFile, JSON.stringify(index));
  clearPassagesCache();
  const withText: PassagesOptions = {
    root,
    libraryRoot: join(root, "library"),
    volumes: [{ id: "strony", sources: ["odyseja", "smith"] }],
  };
  const cite = (passage: string): CitationCheck =>
    checkCitation(
      { source: "smith", passage, volume: "strony", page: 9 },
      withText,
    );
  assert.deepEqual(cite("Hera"), { status: "ok", message: "ok" });
  const shown = cite("Ares");
  assert.equal(shown.status, "ok");
  assert.equal(shown.approximate, true);
  assert.deepEqual(shown.doubts, [
    'the index of strony lists only some entries, and "Ares" is not among them: the stored text of scan page 9 has a line that opens with that headword, which is one reading and not the index',
  ]);
  // A longer or another word at the start of the line is not that headword.
  assert.equal(cite("Are").status, "unlisted");
  assert.equal(cite("Aress").status, "unlisted");
});

test("numbers too long to be read back, and the one form of a headword", () => {
  // Twenty digits read back as another number; no passage has such a line.
  assert.match(
    invalid("iliada", "1.99999999999999999999"),
    /"99999999999999999999" is too long for a line: a number of an address has at most 6 digits/,
  );
  assert.match(invalid("iliada", "1.1234567"), /too long for a line/);
  assert.equal(forms("iliada", "1.123456")[0], "1.123456");
  assert.match(
    invalid("odyseja", "1 p. 99999999999999999999"),
    /not a printed page number/,
  );
  // A headword has one spelling, the one the index has, so that it is
  // compared letter for letter.
  for (const text of ["zeus", "ZEUS", "Zeus hera", "acca Laurentia"]) {
    assert.match(
      invalid("smith", text),
      /a headword is written with a capital first letter in every word and the rest in lower case/,
      text,
    );
  }
  // The one work of the dictionary is not named: this is not a headword.
  assert.match(
    invalid("smith", "dictionary Zeus"),
    /the work \("dictionary"\) is not named in the address/,
  );
  assert.equal(forms("smith", "Acca Laurentia")[0], "Acca Laurentia");
  assert.equal(resolve("smith", "Zeus", options).status, "found");
});

test("a page that two parts share is named once", () => {
  // One part ends on scan page 1 and the next begins there.
  const shared = fixtureWith(
    [{ id: "strony-2", sources: ["odyseja"] }],
    [
      {
        volume: "strony-2",
        pageCount: 3,
        parts: [
          {
            id: "book-3-a",
            kind: "text",
            title: "Pieśń 3, część pierwsza",
            pages: [1, 1],
            source: "odyseja",
            division: [3],
            spans: [[1, 5, 5]],
          },
          {
            id: "book-3-b",
            kind: "text",
            title: "Pieśń 3, część druga",
            pages: [1, 2],
            source: "odyseja",
            division: [3],
            spans: [
              [1, 5, 5],
              [2, 6, 6],
            ],
          },
        ],
      },
    ],
  );
  const check = checkCitation(
    { source: "odyseja", passage: "3 p. 5", volume: "strony-2", page: 2 },
    shared,
  );
  assert.equal(
    check.message,
    "odyseja 3 p. 5 sits on scan page 1 of strony-2, not on scan page 2, which holds odyseja 3 p. 6",
  );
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

test("the word before a range has the languages of the word before one number", () => {
  const withLevel = (level: Record<string, unknown>): unknown => ({
    ...loadSchemes(options),
    schemes: [
      {
        source: "poem",
        status: "confirmed",
        cited: "x",
        numbering: "x",
        basis: "x",
        example: "1",
        works: [{ id: "poem", names: { en: "Poem" }, levels: [level] }],
      },
    ],
  });
  const label = { en: "line", pl: "w." };
  const labelRange = { en: "lines", pl: "w." };
  const level = { name: "line", label, labelRange };
  assert.deepEqual(
    parseSchemes(withLevel(level)).schemes[0]?.works[0]?.levels[0]?.labelRange,
    labelRange,
  );
  // Otherwise a page in the language left out would print the English word.
  for (const wrong of [
    { name: "line", label, labelRange: { en: "lines" } },
    { name: "line", labelRange },
    { name: "line", label, labelRange: "lines" },
  ]) {
    assert.throws(
      () => parseSchemes(withLevel(wrong)),
      /"labelRange" must map the languages of "label" to words/,
    );
  }
});
