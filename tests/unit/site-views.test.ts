// What a page shows (src/lib/views.ts), on the fixture site of
// tests/fixtures/: links and plain names, notes, quotes, and the refusal to
// print a file that is not ready.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import {
  isLongName,
  citationSegments,
  glossaryView,
  godView,
  imageSizes,
  listedPages,
  plainView,
  shownSize,
  statusRows,
  titleLanguages,
} from "../../src/lib/views.ts";
import type { GodView, ViewOptions } from "../../src/lib/views.ts";
import {
  ID_PATTERN,
  RESERVED_IDS,
  allFiles,
  citationParts,
  citeLists,
  fingerprint,
  formatCitation,
  loadContent,
  pathOf,
} from "../../tools/lib/content.ts";
import type { LoadedGodPage, ResolvedNode } from "../../tools/lib/content.ts";
import { servedImage } from "../../tools/lib/images.ts";
import type { ServedImage } from "../../tools/lib/images.ts";
import type { SiteState } from "../../tools/lib/site.ts";

const model = loadContent(
  join(process.cwd(), "tests", "fixtures", "site-content"),
);

const images = new Map<string, ServedImage>();
for (const image of model.images.values()) {
  images.set(image.id, await servedImage(model, image));
}

const options = (state: SiteState, lang: string): ViewOptions => ({
  model,
  state,
  lang,
  words: loadInterfaceTexts(lang).notes,
  images,
});

function god(key: string): LoadedGodPage {
  const page = model.gods.get(key);
  assert.ok(page !== undefined, key);
  return page;
}

/** The sentence with the given id, as text with its links in `<…>`. */
function sentence(view: GodView, id: string): string {
  const all = [
    ...view.summary.sentences,
    ...(view.myths.state === "filled"
      ? view.myths.value.flatMap((myth) => myth.claims.sentences)
      : []),
    ...(view.variants.state === "filled"
      ? view.variants.value.flatMap((variant) => variant.claims.sentences)
      : []),
  ];
  const found = all.find((item) => item.id === id);
  assert.ok(found !== undefined, id);
  return found.nodes
    .map((node: ResolvedNode) =>
      node.type === "link" ? `<${node.text}|${node.link.href}>` : node.text,
    )
    .join("");
}

test("a citation in pieces is the loader's line, with its titles marked", () => {
  let seen = 0;
  for (const doc of allFiles(model)) {
    for (const list of citeLists(doc)) {
      for (const cite of list.cites) {
        for (const lang of ["en", "pl"]) {
          const parts = citationParts(model, cite, lang);
          const words = { translatedBy: lang === "pl" ? "przeł." : "trans." };
          const segments = citationSegments(parts, words);
          assert.equal(
            segments
              .map((item) => (item.title ? `*${item.text}*` : item.text))
              .join(""),
            formatCitation(parts, words),
          );
          assert.ok(segments.some((item) => item.title));
          seen += 1;
        }
      }
    }
  }
  assert.ok(seen > 50);
  // A source with a title of its own: the work is a part of that book, and
  // only the title of the book is marked.
  assert.deepEqual(
    citationSegments(
      {
        source: "x",
        rank: 1,
        group: "A",
        author: "Author",
        title: "Collected",
        work: "Part",
        passage: "3",
        translator: "T.",
        ourTranslation: false,
      },
      { translatedBy: "trans." },
    ),
    [
      { text: "Author, ", title: false },
      { text: "Collected", title: true },
      { text: ", Part 3, trans. T.", title: false },
    ],
  );
  // A source without one: the work stands alone and is marked. A passage in
  // words follows after a comma.
  assert.deepEqual(
    citationSegments(
      {
        source: "x",
        rank: 1,
        group: "A",
        author: "Author",
        work: "Work",
        passage: "book 3, p. 9",
        ourTranslation: false,
      },
      { translatedBy: "trans." },
    ),
    [
      { text: "Author, ", title: false },
      { text: "Work", title: true },
      { text: ", book 3, p. 9", title: false },
    ],
  );
});

test("the released site links only to what is public; other names stay plain", () => {
  const view = godView(god("testian/testus"), options("released", "en"));
  // The glossary entry is public: a link. Testia is a draft: plain.
  assert.equal(
    sentence(view, "s2"),
    "He keeps the lamp on the <Mock Mountain|/en/glossary/#mock-mountain>, and his sister Testia counts the trials.",
  );
  // Approved in English only.
  assert.equal(
    sentence(view, "s4"),
    "The Mockish people knew him too: see the Mockish Testus.",
  );
  // An entry that is not approved, and a page that does not exist.
  assert.match(sentence(view, "m1"), /kept in the Spark Jar\.$/);
  assert.equal(
    sentence(view, "v2"),
    "The same handbook makes Nulla his mother.",
  );

  assert.ok(view.relatives.state === "filled");
  const relatives = view.relatives.value.flatMap((group) => group.relatives);
  assert.deepEqual(
    relatives.map((relative) => [relative.id, relative.name, relative.link]),
    [
      ["rel-protos", "Protos", null],
      ["rel-nulla", "Nulla", null],
      ["rel-testia", "Testia", null],
      ["rel-mockish", "Testus", null],
    ],
  );
  assert.deepEqual(view.drafts, []);
});

test("the draft build links to every page that is written in the language", () => {
  const english = godView(god("testian/testus"), options("draft", "en"));
  assert.equal(
    sentence(english, "s2"),
    "He keeps the lamp on the <Mock Mountain|/en/glossary/#mock-mountain>, and his sister <Testia|/en/testian/testia/> counts the trials.",
  );
  assert.match(
    sentence(english, "s4"),
    /<the Mockish Testus\|\/en\/mockish\/testus\/>/,
  );
  assert.match(
    sentence(english, "m1"),
    /<Spark Jar\|\/en\/glossary\/#spark-jar>/,
  );
  // Nulla has no page in any build.
  assert.equal(
    sentence(english, "v2"),
    "The same handbook makes Nulla his mother.",
  );
  // Testia is not written in Polish: plain there, even in the preview.
  const polish = godView(god("testian/testus"), options("draft", "pl"));
  assert.match(sentence(polish, "s2"), /a jego siostra Testia liczy próby\.$/);
  assert.ok(polish.relatives.state === "filled");
  assert.equal(
    polish.relatives.value
      .flatMap((group) => group.relatives)
      .find((relative) => relative.id === "rel-testia")?.link,
    null,
  );
  // Every link of a view is an address of the loader.
  assert.equal(pathOf(god("testian/testia"), "en"), "/en/testian/testia/");
});

test("every cited statement has one numbered note, in the order of the page", () => {
  const view = godView(god("testian/testus"), options("released", "en"));
  assert.deepEqual(
    view.notes.map((note) => note.number),
    Array.from({ length: 16 }, (_unused, index) => index + 1),
  );
  // Ids of notes hold a "_": no id of the content can be the same.
  for (const note of view.notes) {
    assert.doesNotMatch(note.id, ID_PATTERN);
    assert.doesNotMatch(note.markId, ID_PATTERN);
  }
  for (const id of RESERVED_IDS) assert.match(id, ID_PATTERN);
  // The summary comes first; a sentence without a citation has no note.
  assert.deepEqual(
    view.summary.sentences.map((item) => item.note?.number ?? null),
    [1, 2, 3, null],
  );
  // The first sentence rests on two passages; both are in its note.
  assert.deepEqual(
    view.notes[0]?.citations.map((citation) =>
      citation.map((item) => item.text).join(""),
    ),
    [
      "Testor, The Trials 1, trans. Translator",
      "Ballada o próbach, stanza 1, trans. Tłumacz (Polish)",
    ],
  );
  // Only the statement that rests on our own translation alone says so.
  assert.deepEqual(
    view.notes.filter((note) => note.ourTranslation).map((note) => note.number),
    [3],
  );
  // Domains, symbols, names and relatives are cited too, in this order.
  assert.ok(view.otherNames.state === "filled");
  assert.deepEqual(
    view.otherNames.value.map((name) => [
      name.text,
      name.lang,
      name.note?.number,
    ]),
    [
      ["Testos", "en", undefined],
      ["Probus", "la", 7],
    ],
  );
  assert.ok(view.original.state === "filled");
  assert.deepEqual(
    [
      view.original.value.text,
      view.original.value.lang,
      view.original.value.language,
    ],
    ["Τέστος", "grc", "Ancient Greek"],
  );
});

test("the note of the original form comes first, as the form does", () => {
  const doc = god("testian/testus");
  assert.ok(doc.original !== undefined);
  const cites = doc.summary[0]?.cites;
  assert.ok(cites !== undefined);
  const cited = { ...doc, original: { ...doc.original, cites } };
  const view = godView(cited, options("draft", "en"));
  assert.ok(view.original.state === "filled");
  assert.equal(view.original.value.note?.number, 1);
  assert.equal(view.summary.sentences[0]?.note?.number, 2);
});

test("a name with a word of more than six letters is a long one", () => {
  assert.equal(isLongName("Hermes"), false);
  assert.equal(isLongName("Testus and Testia"), false);
  assert.equal(isLongName("Þórrinn"), true);
  assert.equal(isLongName("The Sampler Sisters"), true);
  assert.equal(
    godView(god("testian/testus"), options("released", "en")).longName,
    false,
  );
});

test("a page shows the quotes of its language, ours marked as ours", () => {
  const english = godView(god("testian/testus"), options("released", "en"));
  assert.deepEqual(
    english.summary.quotes.map((quote) => [quote.text, quote.ours]),
    [
      [
        "Testus was the first of the sample gods, and he kept the lamp of trials upon the Mock Mountain.",
        false,
      ],
      ["Testus keeps the lamp on the feigned mountain.", true],
    ],
  );
  const polish = godView(god("testian/testus"), options("released", "pl"));
  assert.deepEqual(
    polish.summary.quotes.map((quote) => [
      quote.text,
      quote.ours,
      quote.citation.map((item) => item.text).join(""),
    ]),
    [
      [
        "Testus był pierwszym z bogów prób i strzegł lampy prób na Górze Atrap.",
        true,
        "Testor, Próby 1, przeł. Translator (ang.; cytat w przekładzie własnym)",
      ],
      [
        "[Testus], pierwszy z bogów prób, strzegł lampy",
        false,
        "Ballada o próbach, strofa 1, przeł. Tłumacz",
      ],
      [
        "Testus strzeże lampy na zmyślonej górze.",
        true,
        "Fragmenta ficta 1 (przekład własny)",
      ],
    ],
  );
  // A quote that is evidence only is on no page.
  assert.ok(english.myths.state === "filled");
  assert.deepEqual(
    english.myths.value.flatMap((myth) => myth.claims.quotes),
    [],
  );
});

test("verse keeps its lines, and prose stays one text", () => {
  const page = structuredClone(god("testian/testus"));
  const quote = page.summary[0]?.cites?.[0]?.quotes?.[0];
  assert.ok(quote !== undefined);
  const linesOf = (lang: string) =>
    godView(page, options("draft", lang)).summary.quotes[0]?.lines;
  // Prose, whether the page shows the stored words or words of its own.
  assert.deepEqual(linesOf("en"), [quote.text]);
  assert.deepEqual(linesOf("pl"), [quote.shown?.["pl"]?.text]);
  // Our own translation of verse has lines too.
  quote.shown = {
    en: { text: "Testus was the first,\n  and he kept the lamp\n" },
    pl: { text: "Testus był pierwszy\ni strzegł lampy", ours: true },
  };
  assert.deepEqual(linesOf("en"), [
    "Testus was the first,",
    "and he kept the lamp",
  ]);
  assert.deepEqual(linesOf("pl"), ["Testus był pierwszy", "i strzegł lampy"]);
  // The line breaks of the scan in a stored passage are no verse.
  quote.text = "Testus was the first\nof the sample gods";
  quote.shown = { en: {} };
  assert.deepEqual(linesOf("en"), [quote.text]);
});

test("the parts of the template are filled, not known, or missing", () => {
  const view = godView(god("mockish/testus"), options("draft", "en"));
  assert.equal(view.original.state, "not-known");
  assert.equal(view.myths.state, "not-known");
  assert.equal(view.image.state, "not-known");
  assert.equal(view.relatives.state, "filled");
  const group = godView(
    god("testian/sample-sisters"),
    options("released", "pl"),
  );
  assert.equal(group.group, true);
  assert.equal(group.name, "Siostry Próbki");
  assert.deepEqual(
    group.sections.map((section) => [
      section.kind,
      section.title,
      section.part.state,
    ]),
    [["rites", "Obrzędy", "not-known"]],
  );
  const image = godView(god("testian/testus"), options("released", "en")).image;
  assert.ok(image.state === "filled");
  assert.equal(image.value.aiGenerated, false);
  assert.equal(image.value.licence.label, "Public domain");
  const ai = godView(god("testian/testia"), options("draft", "en")).image;
  assert.ok(ai.state === "filled");
  assert.equal(ai.value.aiGenerated, true);
  assert.equal(ai.value.origin, null);
  assert.ok(ai.value.note !== null);
});

test("an image is offered in every version, with the size it is shown at", () => {
  const statue = godView(
    god("testian/testus"),
    options("released", "en"),
  ).image;
  assert.ok(statue.state === "filled");
  assert.equal(statue.value.src, "/images/testus-statue.1000.webp");
  assert.deepEqual(statue.value.versions, [
    { path: "/images/testus-statue.480.webp", width: 480 },
    { path: "/images/testus-statue.960.webp", width: 960 },
    { path: "/images/testus-statue.1000.webp", width: 1000 },
  ]);
  // Stored with 1000 × 1250 pixels, and no higher than 640 on the page.
  assert.equal(statue.value.width, 512);
  assert.equal(statue.value.height, 640);
  assert.equal(statue.value.sizes, imageSizes(512));
  // An SVG is one file, served as it is: there is nothing to choose from.
  const lamp = godView(god("testian/testia"), options("draft", "en")).image;
  assert.ok(lamp.state === "filled");
  assert.equal(lamp.value.src, "/images/testia-lamp.svg");
  assert.deepEqual(lamp.value.versions, []);
  // A build that has no file of an image does not print an address of one.
  assert.throws(
    () =>
      godView(god("testian/testus"), {
        ...options("draft", "en"),
        images: new Map(),
      }),
    /image:testus-statue: the build has no file of this image/,
  );
});

test("an image keeps its shape and is never shown larger than it is", () => {
  assert.deepEqual(shownSize({ width: 2583, height: 2442 }), {
    width: 677,
    height: 640,
  });
  assert.deepEqual(shownSize({ width: 900, height: 2700 }), {
    width: 213,
    height: 640,
  });
  assert.deepEqual(shownSize({ width: 300, height: 200 }), {
    width: 300,
    height: 200,
  });
  assert.deepEqual(shownSize({ width: 1, height: 5000 }), {
    width: 1,
    height: 640,
  });
});

test("a public build refuses to print a file that is not ready", () => {
  for (const key of ["testian/testia", "mockish/testus", "mockish/umbra"]) {
    assert.throws(
      () => godView(god(key), options("released", "en")),
      new RegExp(`${key} is not ready for the public site`),
    );
    assert.throws(
      () => listedPages([god(key)], options("released", "en")),
      /is not ready for the public site/,
    );
  }
  // Before the release it refuses everything, ready or not.
  assert.throws(
    () => godView(god("testian/testus"), options("coming-soon", "en")),
    /the coming-soon build would print it/,
  );
  assert.throws(
    () => glossaryView([...model.glossary.values()], options("released", "en")),
    /glossary:(count-stone|spark-jar) is not ready/,
  );
  const method = model.plainPages.get("method");
  assert.ok(method !== undefined);
  assert.throws(
    () => plainView(method, options("released", "pl")),
    /page:method is not ready/,
  );
});

test("the draft build says what each file on a page lacks", () => {
  assert.deepEqual(
    godView(god("testian/testus"), options("draft", "en")).drafts,
    [],
  );
  const umbra = godView(god("mockish/umbra"), options("draft", "pl"));
  assert.deepEqual(
    umbra.drafts.map((notice) => [
      notice.title,
      notice.shortfalls.map(
        (item) => `${item.image ? "image " : ""}${item.lang}:${item.state}`,
      ),
    ]),
    [["Umbra", ["image en:unapproved", "image pl:unapproved"]]],
  );
  const glossary = glossaryView(
    [...model.glossary.values()],
    options("draft", "en"),
  );
  assert.deepEqual(
    glossary.entries.map((entry) => [entry.id, entry.draft !== null]),
    [
      ["count-stone", true],
      ["mock-mountain", false],
      ["spark-jar", true],
    ],
  );
  assert.deepEqual(
    glossary.drafts.map((notice) => notice.title),
    ["Count Stone", "Spark Jar"],
  );
  assert.deepEqual(
    listedPages(
      [god("testian/testus"), god("testian/testia")],
      options("draft", "en"),
    ).map((item) => [item.name, item.path, item.draft]),
    [
      ["Testus", "/en/testian/testus/", false],
      ["Testia", "/en/testian/testia/", true],
    ],
  );
});

test("a list shows of each god the original form, the domains and the smallest artwork", () => {
  const [testus, testia, sisters] = listedPages(
    [
      god("testian/testus"),
      god("testian/testia"),
      god("testian/sample-sisters"),
    ],
    options("draft", "en"),
  );
  assert.deepEqual(testus?.original, { text: "Τέστος", lang: "grc" });
  assert.deepEqual(testus.domains, [
    { id: "trials", label: "Trials" },
    { id: "lamps", label: "Lamps" },
  ]);
  assert.equal(testus.pantheon, "testian");
  assert.deepEqual(testus.image, {
    src: "/images/testus-statue.480.webp",
    width: 480,
    height: 600,
    aiGenerated: false,
  });
  assert.equal(testia?.image?.aiGenerated, true);
  assert.equal(sisters?.image, null);
  assert.equal(sisters.group, true);
});

test("the table of drafts has every file with its state in each language", () => {
  const rows = statusRows(model, "pl", allFiles(model), (doc) =>
    pathOf(doc, "pl"),
  );
  assert.equal(rows.length, 19);
  const row = (key: string) => {
    const found = rows.find((item) => item.key === key);
    assert.ok(found !== undefined, key);
    return [
      found.title,
      found.states.map((item) => `${item.lang}:${item.state}`).join(" "),
      found.ready,
    ];
  };
  assert.deepEqual(row("testian/testus"), [
    "Testus",
    "en:approved pl:approved",
    true,
  ]);
  // Not written in Polish: named by its English name.
  assert.deepEqual(row("testian/testia"), [
    "Testia",
    "en:unapproved pl:unwritten",
    false,
  ]);
  assert.deepEqual(row("mockish/testus"), [
    "Testus",
    "en:approved pl:unapproved",
    false,
  ]);
  // The states are the file's own; its image keeps it back.
  assert.deepEqual(row("mockish/umbra"), [
    "Umbra",
    "en:approved pl:approved",
    false,
  ]);
  assert.deepEqual(row("glossary:count-stone"), [
    "Kamień Rachuby",
    "en:approved pl:unapproved",
    false,
  ]);
  assert.deepEqual(row("image:testus-statue"), [
    "Testus z laską",
    "en:approved pl:approved",
    true,
  ]);
  // A quiz has the name of its mythology, or its id.
  assert.deepEqual(row("quiz:testian"), [
    "Mitologia testyjska",
    "en:approved pl:approved",
    true,
  ]);
  assert.deepEqual(row("quiz:mixed"), [
    "mixed",
    "en:approved pl:unapproved",
    false,
  ]);
});

test("a symbol with an entry leads to it, a symbol without one is plain", () => {
  const testus = god("testian/testus");
  const symbols = (testus.symbols ?? []).map((symbol, index) =>
    index === 0 ? { ...symbol, ref: "glossary:mock-mountain" } : symbol,
  );
  const linksOf = (doc: typeof testus, given = options("draft", "en")) => {
    const view = godView(doc, given);
    assert.ok(view.symbols.state === "filled");
    return view.symbols.value.map((symbol) => symbol.link);
  };
  assert.deepEqual(new Set(linksOf(testus)), new Set([null]));
  assert.equal(
    linksOf({ ...testus, symbols })[0],
    "/en/glossary/#mock-mountain",
  );
  // The released site links to the entry only when the entry is public.
  const linked = { ...testus, symbols };
  const inRelease = (entry: object): string | null | undefined => {
    const doc = {
      ...linked,
      approvals: Object.fromEntries(
        ["en", "pl"].map((lang) => [
          lang,
          {
            by: "owner" as const,
            date: "2026-12-23",
            fingerprint: fingerprint(linked, lang),
          },
        ]),
      ),
    };
    const mountain = model.glossary.get("mock-mountain");
    assert.ok(mountain !== undefined);
    const glossary = new Map(model.glossary);
    glossary.set("mock-mountain", { ...mountain, ...entry });
    const gods = new Map(model.gods).set("testian/testus", doc);
    return linksOf(doc, {
      ...options("released", "en"),
      model: { ...model, glossary, gods },
    })[0];
  };
  assert.equal(inRelease({}), "/en/glossary/#mock-mountain");
  assert.equal(inRelease({ approvals: {} }), null);
});

test("an entry names its mythology, which has to agree with no kind", () => {
  const entry = glossaryView(
    [...model.glossary.values()].filter(({ id }) => id === "mock-mountain"),
    options("draft", "pl"),
  ).entries[0];
  assert.deepEqual(entry?.pantheons, ["Mitologia testyjska"]);
});

test("an entry names the pages and the entries that lead to it", () => {
  const uses = (state: SiteState, lang: string, source = model) =>
    Object.fromEntries(
      glossaryView(
        [...source.glossary.values()].filter(
          (entry) => state === "draft" || entry.id === "mock-mountain",
        ),
        { ...options(state, lang), model: source },
      ).entries.map((entry) => [
        entry.id,
        [...entry.usedOn, ...entry.usedIn].map(
          (use) => `${use.title}: ${use.path}`,
        ),
      ]),
    );
  // The public page of the public entry, and no draft.
  const released = uses("released", "en")["mock-mountain"] ?? [];
  assert.ok(released.includes("Testus: /en/testian/testus/"));
  const publicPaths = new Set([
    "/en/testian/testus/",
    "/en/testian/sample-sisters/",
    "/en/about/",
    "/en/",
  ]);
  for (const use of released) {
    assert.ok(publicPaths.has(use.split(": ")[1] ?? ""), use);
  }
  // A draft leads to it as well, and is named in the draft preview only.
  assert.ok(!released.some((use) => use.startsWith("Testia")));
  assert.ok(
    uses("draft", "en")["mock-mountain"]?.includes(
      "Testia: /en/testian/testia/",
    ),
  );
  // Every reference is there in the draft, resolved for the language.
  const draft = uses("draft", "pl");
  assert.ok(
    draft["spark-jar"]?.some((use) => use.endsWith("/pl/testian/testus/")),
  );
  // Two pages of one name are told apart by their pantheon.
  const renamed = new Map(model.gods);
  const sisters = god("testian/sample-sisters");
  const other = god("mockish/testus");
  const claims = sisters.summary ?? [];
  renamed.set("mockish/testus", {
    ...other,
    summary: [
      ...(other.summary ?? []),
      ...claims.slice(0, 1).map((claim) => ({
        ...claim,
        text: {
          en: "See [[glossary:mock-mountain|it]].",
          pl: "Zobacz [[glossary:mock-mountain|to]].",
        },
      })),
    ],
  });
  const both = uses("draft", "en", { ...model, gods: renamed })[
    "mock-mountain"
  ];
  assert.ok(
    both?.includes("Testus · Testian mythology: /en/testian/testus/"),
    both?.join(),
  );
  assert.ok(
    both?.includes("Testus · Mockish mythology: /en/mockish/testus/"),
    both?.join(),
  );
});

test("a title in another language than the page carries that language", () => {
  // The repository's own data: the fixture has no book with such a title.
  const own = loadContent(process.cwd());
  const languages = (source: string, work: string | undefined, lang: string) =>
    titleLanguages(
      own,
      citationParts(
        own,
        {
          source,
          passage: "1",
          volume: "1",
          pages: [1],
          ...(work === undefined ? {} : { work }),
        },
        lang,
      ),
      lang,
    );
  // A name nobody translated is in the language of the book.
  assert.deepEqual(languages("prose-edda", "gylfe", "pl"), { work: "en" });
  assert.deepEqual(languages("prose-edda", "gylfe", "en"), {});
  assert.deepEqual(languages("juengere-edda", "skaldskaparmal", "en"), {
    title: "de",
    work: "de",
  });
  // A title as the page of the sources marks it.
  assert.deepEqual(languages("smith", undefined, "pl"), { title: "en" });
  assert.deepEqual(languages("smith", undefined, "en"), {});
  assert.deepEqual(languages("eneida", undefined, "en"), { title: "pl" });
  assert.deepEqual(languages("eneida", undefined, "pl"), {});
  // With a volume after it, the title alone is in that language.
  assert.deepEqual(languages("gods-of-the-egyptians", "vol-1", "pl"), {
    work: "en",
    workWords: "The Gods of the Egyptians",
  });
  assert.deepEqual(languages("gods-of-the-egyptians", "vol-1", "en"), {});
  // A translated title is in the language of the page, and so is what no data
  // says anything about.
  assert.deepEqual(languages("hesiod", "theogony", "pl"), {});
  assert.deepEqual(languages("apollodorus", "epitome", "pl"), {});
});

test("the pieces of a citation carry the languages, and nothing else changes", () => {
  const parts = {
    source: "x",
    rank: 1,
    group: "A",
    title: "Titel",
    work: "Teil",
    passage: "3",
    ourTranslation: false,
  };
  assert.deepEqual(
    citationSegments(
      parts,
      { translatedBy: "trans." },
      { title: "de", work: "de" },
    ),
    [
      { text: "Titel", title: true, lang: "de" },
      { text: ", ", title: false },
      { text: "Teil", title: false, lang: "de" },
      { text: " 3", title: false },
    ],
  );
});
