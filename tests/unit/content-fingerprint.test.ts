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
  Citation,
  LoadedGlossaryEntry,
  LoadedGodPage,
  LoadedImage,
  LoadedPlainPage,
} from "../../tools/lib/content-schema.ts";
import { citables } from "../../tools/lib/content-walk.ts";

// An invented page: Testus is not a god of any mythology. The site it is
// loaded for has two languages, and drafts its pages in the first.
const DEFAULT = "en";
const OTHER = "pl";

function page(): LoadedGodPage {
  return {
    fileType: "god-page",
    defaultLanguage: DEFAULT,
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
          en: {
            by: "owner",
            date: "2026-12-23",
            fingerprint: `sha256:${"0".repeat(64)}`,
          },
        }),
    ],
    [
      "the reason a claim is exempt",
      (doc) => (doc.summary[1]!.exempt = "A link."),
    ],
    ["where the file is", (doc) => (doc.sourceFile = "elsewhere.yaml")],
  ];
  for (const [what, change] of changes) {
    assert.equal(fingerprint(changed(change), "en"), before, what);
    assert.equal(
      fingerprint(changed(change), "pl"),
      fingerprint(page(), "pl"),
      what,
    );
  }
});

// ---------------------------------------------------------------------------
// The evidence: covered in the default language, whose review is the claim
// review, and in no other

/** Every way to change the evidence of the invented page. */
const EVIDENCE_CHANGES: [string, (doc: LoadedGodPage) => void][] = [
  ["volume", (doc) => (doc.summary[0]!.cites![0]!.volume = "testament-2")],
  ["scan pages", (doc) => (doc.summary[0]!.cites![0]!.pages = [7])],
  ["one more scan page", (doc) => doc.summary[0]!.cites![0]!.pages.push(2)],
  [
    "a stored quote that no page shows",
    (doc) =>
      (doc.summary[0]!.cites![0]!.quotes![1]!.text = "upon the mountain"),
  ],
  [
    "one letter of a stored quote",
    (doc) =>
      (doc.summary[0]!.cites![0]!.quotes![1]!.text = "upon the Mock Mountains"),
  ],
  [
    "a stored quote is taken out",
    (doc) => doc.summary[0]!.cites![0]!.quotes!.pop(),
  ],
  [
    "a stored quote is added",
    (doc) =>
      doc.summary[0]!.cites![0]!.quotes!.push({ text: "and none was lost" }),
  ],
  [
    "the order of the stored quotes",
    (doc) => doc.summary[0]!.cites![0]!.quotes!.reverse(),
  ],
  [
    "the scan page of a quote",
    (doc) => (doc.summary[0]!.cites![0]!.quotes![1]!.page = 1),
  ],
  [
    "the mark of a quote read from the page image",
    (doc) => (doc.summary[0]!.cites![0]!.quotes![1]!.fromImage = true),
  ],
  [
    "the volume of a symbol's citation",
    (doc) => (doc.symbols![0]!.cites[0]!.volume = "testament-2"),
  ],
  [
    "the scan page of a symbol's citation",
    (doc) => (doc.symbols![0]!.cites[0]!.pages = [3]),
  ],
  [
    "a quote is given where there was none",
    (doc) => (doc.symbols![0]!.cites[0]!.quotes = [{ text: "a staff" }]),
  ],
];

test("in the default language the fingerprint covers the evidence of every citation", () => {
  const before = fingerprint(page(), DEFAULT);
  const seen = new Set([before]);
  for (const [what, change] of EVIDENCE_CHANGES) {
    const after = fingerprint(changed(change), DEFAULT);
    assert.notEqual(after, before, what);
    seen.add(after);
  }
  // No two of the changes give the same fingerprint either.
  assert.equal(seen.size, EVIDENCE_CHANGES.length + 1);
});

test("the evidence leaves the fingerprint of another language alone", () => {
  const before = fingerprint(page(), OTHER);
  for (const [what, change] of EVIDENCE_CHANGES) {
    // The order of the quotes is the order in which the page prints those it
    // shows; with one shown quote it changes nothing a reader sees.
    assert.equal(fingerprint(changed(change), OTHER), before, what);
  }
});

test("a text of the default language leaves the fingerprint of another language alone", () => {
  const before = fingerprint(page(), OTHER);
  const changes: [string, (doc: LoadedGodPage) => void][] = [
    ["main name", (doc) => (doc.name[DEFAULT] = "Testos")],
    [
      "sentence",
      (doc) =>
        (doc.summary[0]!.text[DEFAULT] = "Testus kept the lamp of trials."),
    ],
    ["symbol", (doc) => (doc.symbols![0]!.name[DEFAULT] = "striped staff")],
    [
      "passage",
      (doc) =>
        (doc.summary[0]!.cites![0]!.passage = { en: "line 2", pl: "wers 1" }),
    ],
    [
      "what its pages show of a quote",
      (doc) =>
        (doc.summary[0]!.cites![0]!.quotes![0]!.shown![DEFAULT] = {
          text: "he kept the lamp",
        }),
    ],
  ];
  for (const [what, change] of changes) {
    assert.equal(fingerprint(changed(change), OTHER), before, what);
    assert.notEqual(
      fingerprint(changed(change), DEFAULT),
      fingerprint(page(), DEFAULT),
      what,
    );
  }
});

test("which language covers the evidence is the default language of the site, not a name in the code", () => {
  // The same page, loaded for a site that drafts its pages in the other
  // language: now that language's fingerprint covers the evidence.
  const swapped = (change?: (doc: LoadedGodPage) => void): LoadedGodPage =>
    changed((doc) => {
      doc.defaultLanguage = OTHER;
      change?.(doc);
    });
  const volume = (doc: LoadedGodPage): void => {
    doc.summary[0]!.cites![0]!.volume = "testament-2";
  };
  assert.notEqual(
    fingerprint(swapped(volume), OTHER),
    fingerprint(swapped(), OTHER),
  );
  assert.equal(
    fingerprint(swapped(volume), DEFAULT),
    fingerprint(swapped(), DEFAULT),
  );
  // An approval given for a language while it was not the default one never
  // covered the evidence, and does not pass for one that does.
  assert.notEqual(fingerprint(swapped(), OTHER), fingerprint(page(), OTHER));
  assert.notEqual(
    fingerprint(swapped(), DEFAULT),
    fingerprint(page(), DEFAULT),
  );
});

test("the canonical form keeps the evidence apart from what the page shows", () => {
  const cites = (doc: LoadedGodPage, lang: string): Record<string, unknown> => {
    const visible = visibleContent(doc, lang) as {
      summary: { cites: Record<string, unknown>[] }[];
    };
    const cite = visible.summary[0]?.cites[0];
    assert.ok(cite !== undefined);
    return cite;
  };
  assert.deepEqual(cites(page(), DEFAULT), {
    source: "testament",
    work: "trials",
    passage: "line 1",
    quotes: [{ text: "he kept the lamp of trials", ours: false }],
    evidence: {
      volume: "testament-1",
      pages: [1],
      quotes: [
        { text: "he kept the lamp of trials", page: null, fromImage: false },
        { text: "upon the Mock Mountain", page: null, fromImage: false },
      ],
    },
  });
  // Another language: what its pages print, and no evidence.
  assert.deepEqual(cites(page(), OTHER), {
    source: "testament",
    work: "trials",
    passage: "wers 1",
    quotes: [{ text: "strzegł lampy prób", ours: true }],
  });
  // A quote on scan page 0 is not a quote without a page, and a quote that
  // is no longer shown is not the same as one that was never stored.
  const onPage = fingerprint(
    changed((doc) => (doc.summary[0]!.cites![0]!.quotes![1]!.page = 0)),
    DEFAULT,
  );
  assert.notEqual(onPage, fingerprint(page(), DEFAULT));
  const hidden = changed(
    (doc) => delete doc.summary[0]!.cites![0]!.quotes![0]!.shown![DEFAULT],
  );
  const dropped = changed((doc) => doc.summary[0]!.cites![0]!.quotes!.shift());
  assert.deepEqual(cites(hidden, DEFAULT)["quotes"], []);
  assert.deepEqual(cites(dropped, DEFAULT)["quotes"], []);
  assert.notEqual(fingerprint(hidden, DEFAULT), fingerprint(dropped, DEFAULT));
});

test("the evidence is covered wherever a file carries citations", () => {
  const cite = (): Citation => ({
    source: "handbook",
    passage: "entry 1",
    volume: "handbook-1",
    pages: [0],
    quotes: [{ text: "An invented passage." }],
  });
  const swaps: [string, (item: Citation) => void][] = [
    ["volume", (item) => (item.volume = "handbook-2")],
    ["scan page", (item) => (item.pages = [1])],
    ["stored quote", (item) => (item.quotes![0]!.text = "Another passage.")],
  ];
  // One citation in every place a file can carry one.
  const makers: [
    string,
    (
      item: Citation,
    ) => LoadedGodPage | LoadedGlossaryEntry | LoadedImage | LoadedPlainPage,
  ][] = [
    [
      "the original form of a name",
      (item) => ({
        ...page(),
        original: { text: "Τέστος", lang: "grc", cites: [item] },
      }),
    ],
    [
      "another spelling",
      (item) => ({
        ...page(),
        otherNames: [{ text: "Probus", lang: "la", cites: [item] }],
      }),
    ],
    [
      "a domain",
      (item) => ({ ...page(), domains: [{ domain: "trials", cites: [item] }] }),
    ],
    [
      "a relative",
      (item) => ({
        ...page(),
        relatives: [
          {
            id: "rel-testia",
            kind: "sibling",
            name: { en: "Testia", pl: "Testia" },
            cites: [item],
          },
        ],
      }),
    ],
    [
      "a claim of a myth",
      (item) => ({
        ...page(),
        myths: [
          {
            id: "relighting",
            title: { en: "The relighting", pl: "Zapalenie" },
            claims: [{ id: "m1", text: { en: "A.", pl: "B." }, cites: [item] }],
          },
        ],
      }),
    ],
    [
      "a claim of a variant",
      (item) => ({
        ...page(),
        variants: [
          {
            id: "other",
            of: "s1",
            claims: [{ id: "v1", text: { en: "A.", pl: "B." }, cites: [item] }],
          },
        ],
      }),
    ],
    [
      "a claim of a section",
      (item) => ({
        ...page(),
        sections: [
          {
            kind: "rites",
            claims: [{ id: "r1", text: { en: "A.", pl: "B." }, cites: [item] }],
          },
        ],
      }),
    ],
    [
      "a claim of a glossary entry",
      (item) => ({
        fileType: "glossary",
        defaultLanguage: DEFAULT,
        key: "glossary:mock-mountain",
        sourceFile: "content/glossary/mock-mountain.yaml",
        id: "mock-mountain",
        kind: "place",
        term: { en: "Mock Mountain", pl: "Góra Atrap" },
        claims: [{ id: "g1", text: { en: "A.", pl: "B." }, cites: [item] }],
      }),
    ],
    [
      "a spelling of a glossary entry",
      (item) => ({
        fileType: "glossary",
        defaultLanguage: DEFAULT,
        key: "glossary:mock-mountain",
        sourceFile: "content/glossary/mock-mountain.yaml",
        id: "mock-mountain",
        kind: "place",
        term: { en: "Mock Mountain", pl: "Góra Atrap" },
        otherNames: [{ text: "mons fictus", lang: "la", cites: [item] }],
        claims: [
          { id: "g1", text: { en: "A.", pl: "B." }, exempt: "Invented." },
        ],
      }),
    ],
    [
      "a claim of a plain page about mythology",
      (item) => ({
        fileType: "plain-page",
        defaultLanguage: DEFAULT,
        key: "page:intro-testian",
        sourceFile: "content/pages/intro-testian.yaml",
        id: "intro-testian",
        place: "pantheon",
        pantheon: "testian",
        subject: "mythology",
        title: { en: "Testian mythology", pl: "Mitologia testyjska" },
        body: [
          {
            type: "paragraph",
            claims: [{ id: "i1", text: { en: "A.", pl: "B." }, cites: [item] }],
          },
        ],
      }),
    ],
    [
      "an AI-generated image",
      (item) => ({
        fileType: "image",
        defaultLanguage: DEFAULT,
        key: "image:testia-lamp",
        sourceFile: "content/images/testia-lamp.yaml",
        fileSha256: "a".repeat(64),
        id: "testia-lamp",
        file: "testia-lamp.png",
        title: { en: "Testia", pl: "Testia" },
        creator: "Fixture Workshop",
        date: "2026",
        licence: "cc0",
        credit: "Made for the tests",
        alt: { en: "A woman.", pl: "Kobieta." },
        aiGenerated: true,
        ai: {
          tool: "Fixture Painter 1",
          date: "2026-12-23",
          prompt: "A woman.",
          cites: [item],
        },
      }),
    ],
  ];
  for (const [where, make] of makers) {
    const before = make(cite());
    for (const [what, swap] of swaps) {
      const item = cite();
      swap(item);
      const after = make(item);
      assert.notEqual(
        fingerprint(after, DEFAULT),
        fingerprint(before, DEFAULT),
        `${where}: ${what}`,
      );
      assert.equal(
        fingerprint(after, OTHER),
        fingerprint(before, OTHER),
        `${where}: ${what}`,
      );
    }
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
    defaultLanguage: DEFAULT,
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

test("the reference of a symbol is covered where there is one, and only there", () => {
  const linked = (ref: string): LoadedGodPage =>
    changed((doc) => (doc.symbols![0]!.ref = ref));
  // Pinned before symbols could have a reference: a file without one keeps
  // its approvals and its verdicts.
  assert.equal(
    fingerprint(page(), "en"),
    "sha256:4ae42445baf163f2a48f7e68cc4b456e938be5c8f3a556e63fbc4dbe968da39e",
  );
  assert.equal(
    fingerprint(page(), "pl"),
    "sha256:86b706d83c614e1867dd2f6b584c3b36a378c255dae80bcc89e8007ba4361074",
  );
  assert.equal(
    checkFingerprint(claim(page(), "staff"), "en"),
    "sha256:277aef08cfcac382",
  );
  for (const lang of ["en", "pl"]) {
    const seen = [
      page(),
      linked("glossary:staff"),
      linked("glossary:stick"),
    ].map((doc) => fingerprint(doc, lang));
    assert.equal(new Set(seen).size, 3, lang);
  }
  assert.notEqual(
    checkFingerprint(claim(linked("glossary:staff"), "staff"), "en"),
    checkFingerprint(claim(page(), "staff"), "en"),
  );
});

test("statements of different kinds have different check fingerprints", () => {
  const doc = page();
  const all = citables(doc).map((item) => checkFingerprint(item, "en"));
  assert.equal(new Set(all).size, all.length);
});
