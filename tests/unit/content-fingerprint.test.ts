import assert from "node:assert/strict";
import { test } from "node:test";

import {
  canonicalJson,
  checkFingerprint,
  fingerprint,
  normaliseText,
  shownQuotes,
  visibleContent,
} from "../../tools/lib/content-fingerprint.ts";
import type {
  Citable,
  LoadedGodPage,
  LoadedImage,
} from "../../tools/lib/content-schema.ts";
import { citables } from "../../tools/lib/content-walk.ts";

// An invented page: Testus is not a god of any mythology.
function page(): LoadedGodPage {
  return {
    fileType: "god-page",
    key: "testian/testus",
    sourceFile: "content/gods/testian/testus.yaml",
    id: "testus",
    pantheon: "testian",
    type: "god",
    name: { en: "Testus", pl: "Testus" },
    original: { text: "Τέστος", lang: "grc" },
    symbols: [
      {
        id: "staff",
        name: { en: "checkered staff", pl: "laska w kratę" },
        cites: [
          {
            source: "testament",
            passage: "2",
            volume: "testament-1",
            pages: [2],
          },
        ],
      },
    ],
    summary: [
      {
        id: "s1",
        text: {
          en: "Testus keeps the lamp of trials.",
          pl: "Testus strzeże lampy prób.",
        },
        cites: [
          {
            source: "testament",
            work: "trials",
            passage: { en: "line 1", pl: "wers 1" },
            volume: "testament-1",
            pages: [1],
            quotes: [
              {
                text: "he kept the lamp of trials",
                shown: {
                  en: {},
                  pl: { text: "strzegł lampy prób", ours: true },
                },
              },
              { text: "upon the Mock Mountain" },
            ],
          },
        ],
        check: {
          verdict: "supported",
          date: "2026-12-23",
          fingerprint: "sha256:0000000000000000",
        },
      },
      {
        id: "s2",
        text: { en: "See the other page.", pl: "Zobacz drugą stronę." },
        exempt: "Navigation.",
      },
    ],
    image: "testus-statue",
  };
}

function changed(change: (doc: LoadedGodPage) => void): LoadedGodPage {
  const doc = page();
  change(doc);
  return doc;
}

function claim(doc: LoadedGodPage, id: string): Citable {
  const found = citables(doc).find((item) => item.ref === id);
  assert.ok(found, `no statement ${id}`);
  return found;
}

test("texts are compared in NFC, without white space at the ends of lines", () => {
  assert.equal(normaliseText("  a \r\nb\t\n"), "a\nb");
  assert.equal(normaliseText("e\u0301"), "\u00e9");
});

test("canonical JSON does not depend on the order of keys", () => {
  assert.equal(
    canonicalJson({ b: 1, a: [true, null, "x"], c: { z: "e\u0301", y: 2 } }),
    '{"a":[true,null,"x"],"b":1,"c":{"y":2,"z":"\u00e9"}}',
  );
  assert.equal(canonicalJson({ a: 1, b: 2 }), canonicalJson({ b: 2, a: 1 }));
});

test("a fingerprint is 64 hex digits and the same for the same text", () => {
  assert.match(fingerprint(page(), "en"), /^sha256:[0-9a-f]{64}$/);
  assert.equal(fingerprint(page(), "en"), fingerprint(page(), "en"));
});

test("the fingerprints of two languages differ", () => {
  assert.notEqual(fingerprint(page(), "en"), fingerprint(page(), "pl"));
});

test("a change to what readers of the language see changes the fingerprint", () => {
  const before = fingerprint(page(), "en");
  const changes: [string, (doc: LoadedGodPage) => void][] = [
    ["main name", (doc) => (doc.name["en"] = "Testos")],
    [
      "original form",
      (doc) => (doc.original = { text: "Τέστους", lang: "grc" }),
    ],
    [
      "language tag of the original form",
      (doc) => (doc.original = { text: "Τέστος", lang: "la" }),
    ],
    [
      "another spelling",
      (doc) => (doc.otherNames = [{ text: "Testos", lang: "en" }]),
    ],
    [
      "sentence",
      (doc) => (doc.summary[0]!.text["en"] = "Testus kept the lamp of trials."),
    ],
    [
      "one letter of a sentence",
      (doc) => (doc.summary[1]!.text["en"] = "See the other page!"),
    ],
    ["order of sentences", (doc) => doc.summary.reverse()],
    ["symbol", (doc) => (doc.symbols![0]!.name["en"] = "striped staff")],
    ["cited source", (doc) => (doc.summary[0]!.cites![0]!.source = "handbook")],
    ["cited work", (doc) => (doc.summary[0]!.cites![0]!.work = "lamps")],
    [
      "passage",
      (doc) =>
        (doc.summary[0]!.cites![0]!.passage = { en: "line 2", pl: "wers 1" }),
    ],
    [
      "shown quote",
      (doc) =>
        (doc.summary[0]!.cites![0]!.quotes![0]!.text = "he kept the lamp"),
    ],
    [
      "a quote is no longer shown",
      (doc) => delete doc.summary[0]!.cites![0]!.quotes![0]!.shown,
    ],
    [
      "another quote is shown",
      (doc) => (doc.summary[0]!.cites![0]!.quotes![1]!.shown = { en: {} }),
    ],
    ["a citation is removed", (doc) => (doc.summary[0]!.cites = undefined)],
    ["image", (doc) => (doc.image = "another-image")],
    ["not known from the sources", (doc) => (doc.notKnown = ["myths"])],
    ["type of page", (doc) => (doc.type = "group")],
  ];
  for (const [what, change] of changes) {
    assert.notEqual(fingerprint(changed(change), "en"), before, what);
  }
});

test("a change to the other language leaves the fingerprint alone", () => {
  const before = fingerprint(page(), "en");
  const changes: [string, (doc: LoadedGodPage) => void][] = [
    ["main name", (doc) => (doc.name["pl"] = "Testusz")],
    [
      "sentence",
      (doc) => (doc.summary[0]!.text["pl"] = "Testus pilnuje lampy prób."),
    ],
    ["symbol", (doc) => (doc.symbols![0]!.name["pl"] = "laska w paski")],
    [
      "passage",
      (doc) =>
        (doc.summary[0]!.cites![0]!.passage = { en: "line 1", pl: "wiersz 1" }),
    ],
    [
      "shown quote",
      (doc) =>
        (doc.summary[0]!.cites![0]!.quotes![0]!.shown!["pl"] = {
          text: "pilnował lampy",
          ours: true,
        }),
    ],
    ["the other language is removed", (doc) => delete doc.name["pl"]],
  ];
  for (const [what, change] of changes) {
    assert.equal(fingerprint(changed(change), "en"), before, what);
  }
  assert.notEqual(
    fingerprint(
      changed((doc) => (doc.name["pl"] = "Testusz")),
      "pl",
    ),
    fingerprint(page(), "pl"),
  );
});

test("what readers do not see leaves the fingerprint alone", () => {
  const before = fingerprint(page(), "en");
  const changes: [string, (doc: LoadedGodPage) => void][] = [
    [
      "verdict",
      (doc) =>
        (doc.summary[0]!.check = {
          verdict: "partly",
          note: "x",
          date: "2026-12-24",
          fingerprint: "sha256:1111111111111111",
        }),
    ],
    [
      "flag",
      (doc) =>
        (doc.summary[0]!.flags = [
          { note: "A doubt.", date: "2026-12-23", status: "open" },
        ]),
    ],
    [
      "approval",
      (doc) =>
        (doc.approvals = {
          en: { date: "2026-12-23", fingerprint: `sha256:${"0".repeat(64)}` },
        }),
    ],
    ["volume", (doc) => (doc.summary[0]!.cites![0]!.volume = "testament-2")],
    ["scan pages", (doc) => (doc.summary[0]!.cites![0]!.pages = [7])],
    [
      "a quote that is not shown",
      (doc) =>
        (doc.summary[0]!.cites![0]!.quotes![1]!.text = "upon the mountain"),
    ],
    [
      "the reason a claim is exempt",
      (doc) => (doc.summary[1]!.exempt = "A link."),
    ],
    ["where the file is", (doc) => (doc.sourceFile = "elsewhere.yaml")],
  ];
  for (const [what, change] of changes) {
    assert.equal(fingerprint(changed(change), "en"), before, what);
  }
});

test("a shown quote is printed in its own words unless the language gives others", () => {
  const cite = page().summary[0]!.cites![0]!;
  assert.deepEqual(shownQuotes(cite, "en"), [
    { text: "he kept the lamp of trials", ours: false },
  ]);
  assert.deepEqual(shownQuotes(cite, "pl"), [
    { text: "strzegł lampy prób", ours: true },
  ]);
  assert.deepEqual(shownQuotes(cite, "de"), []);
  // The stored words of a quote do not matter to a language that prints its own.
  const before = fingerprint(page(), "pl");
  const after = fingerprint(
    changed(
      (doc) =>
        (doc.summary[0]!.cites![0]!.quotes![0]!.text = "he kept the lamp"),
    ),
    "pl",
  );
  assert.equal(after, before);
});

test("white space at the ends and the form of letters do not change the fingerprint", () => {
  const before = fingerprint(page(), "pl");
  const after = fingerprint(
    changed((doc) => {
      doc.summary[0]!.text["pl"] =
        "  Testus strzez\u0307e lampy pro\u0301b.  \n";
    }),
    "pl",
  );
  assert.equal(after, before);
});

test("the visible content names its language and the rules it was made by", () => {
  const visible = visibleContent(page(), "en") as Record<string, unknown>;
  assert.equal(visible["lang"], "en");
  assert.equal(visible["fingerprint"], 1);
  assert.equal(visible["name"], "Testus");
  assert.equal(JSON.stringify(visible).includes("strzeże"), false);
});

test("the fingerprint of an image covers the image file", () => {
  const image: LoadedImage = {
    fileType: "image",
    key: "image:testus-statue",
    sourceFile: "content/images/testus-statue.yaml",
    fileSha256: "a".repeat(64),
    id: "testus-statue",
    file: "testus-statue.png",
    title: { en: "Testus with his staff", pl: "Testus z laską" },
    creator: "Fixture Workshop",
    date: "about 1650",
    origin: "https://museum.example/objects/1",
    licence: "public-domain",
    institution: "Example Museum of Fixtures",
    credit: "Example Museum of Fixtures, object 1",
    alt: { en: "A marble figure.", pl: "Marmurowa figura." },
    aiGenerated: false,
  };
  const before = fingerprint(image, "en");
  assert.notEqual(
    fingerprint({ ...image, fileSha256: "b".repeat(64) }, "en"),
    before,
  );
  assert.notEqual(
    fingerprint({ ...image, alt: { ...image.alt, en: "A figure." } }, "en"),
    before,
  );
  assert.notEqual(fingerprint({ ...image, licence: "cc0" }, "en"), before);
  assert.notEqual(
    fingerprint({ ...image, credit: "Another credit" }, "en"),
    before,
  );
  assert.equal(
    fingerprint({ ...image, alt: { ...image.alt, pl: "Figura." } }, "en"),
    before,
  );
});

test("a check fingerprint is 16 hex digits and covers the statement and its evidence", () => {
  const before = checkFingerprint(claim(page(), "s1"), "en");
  assert.match(before, /^sha256:[0-9a-f]{16}$/);
  const changes: [string, (doc: LoadedGodPage) => void][] = [
    [
      "sentence",
      (doc) => (doc.summary[0]!.text["en"] = "Testus kept the lamp of trials."),
    ],
    ["source", (doc) => (doc.summary[0]!.cites![0]!.source = "handbook")],
    ["volume", (doc) => (doc.summary[0]!.cites![0]!.volume = "testament-2")],
    ["scan pages", (doc) => (doc.summary[0]!.cites![0]!.pages = [2])],
    [
      "quoted passage",
      (doc) =>
        (doc.summary[0]!.cites![0]!.quotes![1]!.text = "upon the mountain"),
    ],
  ];
  for (const [what, change] of changes) {
    assert.notEqual(
      checkFingerprint(claim(changed(change), "s1"), "en"),
      before,
      what,
    );
  }
});

test("a check fingerprint ignores translations, flags and the verdict itself", () => {
  const before = checkFingerprint(claim(page(), "s1"), "en");
  const changes: [string, (doc: LoadedGodPage) => void][] = [
    [
      "translation",
      (doc) => (doc.summary[0]!.text["pl"] = "Testus pilnuje lampy prób."),
    ],
    [
      "shown quote",
      (doc) => (doc.summary[0]!.cites![0]!.quotes![0]!.shown = { en: {} }),
    ],
    [
      "verdict",
      (doc) =>
        (doc.summary[0]!.check = {
          verdict: "partly",
          note: "x",
          date: "2026-12-24",
          fingerprint: "sha256:1111111111111111",
        }),
    ],
    [
      "flag",
      (doc) =>
        (doc.summary[0]!.flags = [
          { note: "A doubt.", date: "2026-12-23", status: "open" },
        ]),
    ],
    ["another claim", (doc) => (doc.summary[1]!.text["en"] = "See there.")],
  ];
  for (const [what, change] of changes) {
    assert.equal(
      checkFingerprint(claim(changed(change), "s1"), "en"),
      before,
      what,
    );
  }
});

test("statements of different kinds have different check fingerprints", () => {
  const doc = page();
  const all = citables(doc).map((item) => checkFingerprint(item, "en"));
  assert.equal(new Set(all).size, all.length);
});
