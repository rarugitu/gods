// The content loader and its format check, on invented content
// (tests/unit/fixtures/content/: Testus and the other sample gods exist in no
// mythology).

import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  approvalState,
  assertNoProblems,
  bestRank,
  checkFingerprint,
  checkState,
  citables,
  citationParts,
  citationTitles,
  ContentError,
  docByKey,
  fingerprint,
  formatCitation,
  formatProblem,
  introductionOf,
  isApproved,
  isOurTranslation,
  isPublishable,
  languagesOf,
  loadContent,
  missingLanguages,
  pagesOfPantheon,
  pathOf,
  publicVisibility,
  resolveInline,
  resolveRef,
  restsOnOurTranslation,
  shownQuotesOf,
  templateStatus,
  variantStatements,
  variantTargets,
} from "../../tools/lib/content.ts";
import type {
  CitationParts,
  ContentFile,
  ContentModel,
  LoadedGodPage,
} from "../../tools/lib/content.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const FIXTURES = fileURLToPath(new URL("./fixtures/content/", import.meta.url));
const SAMPLE = join(FIXTURES, "sample");
const EXTENDED = join(FIXTURES, "extended");

const TESTUS = "content/gods/testian/testus.yaml";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

/** A copy of the sample root, with further folders laid over it. */
function copyOfSample(...layers: string[]): string {
  const root = mkdtempSync(join(tmpdir(), "content-test-"));
  temporary.push(root);
  cpSync(SAMPLE, root, { recursive: true });
  for (const layer of layers) cpSync(layer, root, { recursive: true });
  return root;
}

/** Changes one file of a root. Fails when the change changes nothing. */
function edit(
  root: string,
  file: string,
  change: (text: string) => string,
): void {
  const path = join(root, file);
  const before = readFileSync(path, "utf8");
  const afterChange = change(before);
  assert.notEqual(afterChange, before, `the edit of ${file} changed nothing`);
  writeFileSync(path, afterChange);
}

/** Replaces the first occurrence of a text. Fails when it is not there. */
function swap(from: string, to: string): (text: string) => string {
  return (text) => {
    assert.ok(text.includes(from), `"${from}" is not in the file`);
    return text.replace(from, to);
  };
}

/** The line, from 1, of the first occurrence of a text in a file. */
function lineOf(root: string, file: string, needle: string): number {
  const text = readFileSync(join(root, file), "utf8");
  const index = text.indexOf(needle);
  assert.ok(index >= 0, `"${needle}" is not in ${file}`);
  return text.slice(0, index).split("\n").length;
}

function lines(model: ContentModel): string[] {
  return model.problems.map(formatProblem);
}

/** The sample with one change; returns the problems as lines. */
function broken(file: string, change: (text: string) => string): string[] {
  const root = copyOfSample();
  edit(root, file, change);
  return lines(loadContent(root));
}

function assertOneProblem(found: string[], pattern: RegExp): void {
  assert.equal(
    found.filter((line) => pattern.test(line)).length,
    1,
    `expected one problem like ${String(pattern)}, found:\n${found.join("\n")}`,
  );
}

function god(model: ContentModel, key: string): LoadedGodPage {
  const page = model.gods.get(key);
  assert.ok(page, `no page ${key}`);
  return page;
}

function doc(model: ContentModel, key: string): ContentFile {
  const found = docByKey(model, key);
  assert.ok(found, `no file ${key}`);
  return found;
}

const sample = loadContent(SAMPLE);

// ---------------------------------------------------------------------------
// The sample set passes

test("the sample set passes the format check", () => {
  assert.deepEqual(lines(sample), []);
  assert.doesNotThrow(() => {
    assertNoProblems(sample);
  });
});

test("the model holds the data files in their order", () => {
  assert.deepEqual(sample.languages, [
    { code: "en", name: "English", default: true },
    { code: "pl", name: "Polski", default: false },
  ]);
  assert.equal(sample.defaultLanguage, "en");
  assert.deepEqual(
    sample.pantheons.map((pantheon) => pantheon.id),
    ["testian", "mockish", "samplic"],
  );
  assert.deepEqual(sample.pantheons[0], {
    id: "testian",
    name: { en: "Testian", pl: "testyjski" },
    mythology: { en: "Testian mythology", pl: "Mitologia testyjska" },
    gods: { en: "Testian gods", pl: "Bogowie testyjscy" },
    order: 1,
    accent: "accent-one",
    sections: ["rites"],
  });
  assert.deepEqual(
    sample.domains.map((domain) => domain.id),
    ["trials", "lamps"],
  );
  assert.deepEqual(
    sample.relations.find((relation) => relation.id === "member"),
    {
      id: "member",
      label: { en: "Members", pl: "Skład grupy" },
      inverse: "member-of",
    },
  );
  assert.deepEqual(
    sample.foreignLanguages.map((language) => language.id),
    ["grc", "la"],
  );
  assert.deepEqual(
    sample.sources.map(
      (source) => `${source.rank} ${source.id} ${source.group}`,
    ),
    ["1 testament A", "2 ballad A", "3 handbook B", "4 fragmenta C"],
  );
});

test("the model holds every content file under its key", () => {
  assert.deepEqual([...sample.gods.keys()].sort(), [
    "mockish/testus",
    "testian/sample-sisters",
    "testian/testia",
    "testian/testus",
  ]);
  assert.deepEqual([...sample.glossary.keys()], ["mock-mountain"]);
  assert.deepEqual([...sample.images.keys()].sort(), [
    "testia-lamp",
    "testus-statue",
  ]);
  assert.deepEqual([...sample.plainPages.keys()].sort(), [
    "about",
    "home",
    "intro-testian",
    "not-found",
  ]);
  const testus = god(sample, "testian/testus");
  assert.equal(testus.fileType, "god-page");
  assert.equal(testus.key, "testian/testus");
  assert.equal(testus.sourceFile, TESTUS);
  assert.equal(testus.name["pl"], "Testus");
  assert.deepEqual(testus.original, { text: "Τέστος", lang: "grc" });
  assert.equal(god(sample, "testian/sample-sisters").type, "group");
  assert.equal(doc(sample, "glossary:mock-mountain").fileType, "glossary");
  assert.equal(doc(sample, "image:testus-statue").fileType, "image");
  assert.equal(doc(sample, "page:about").fileType, "plain-page");
  assert.match(
    sample.images.get("testus-statue")?.fileSha256 ?? "",
    /^[0-9a-f]{64}$/,
  );
});

test("two gods with the same id in two pantheons do not clash", () => {
  const testian = god(sample, "testian/testus");
  const mockish = god(sample, "mockish/testus");
  assert.notEqual(testian, mockish);
  assert.equal(pathOf(testian, "en"), "/en/testian/testus/");
  assert.equal(pathOf(mockish, "pl"), "/pl/mockish/testus/");
});

test("every kind of page has its address", () => {
  assert.equal(
    pathOf(doc(sample, "glossary:mock-mountain"), "pl"),
    "/pl/glossary/#mock-mountain",
  );
  assert.equal(pathOf(doc(sample, "page:home"), "en"), "/en/");
  assert.equal(pathOf(doc(sample, "page:about"), "en"), "/en/about/");
  assert.equal(pathOf(doc(sample, "page:intro-testian"), "pl"), "/pl/testian/");
  assert.equal(pathOf(doc(sample, "page:not-found"), "en"), null);
  assert.equal(pathOf(doc(sample, "image:testus-statue"), "en"), null);
  assert.equal(introductionOf(sample, "testian")?.id, "intro-testian");
  assert.equal(introductionOf(sample, "mockish"), undefined);
});

test("the pages of a pantheon are listed by id, or by name in a language", () => {
  assert.deepEqual(
    pagesOfPantheon(sample, "testian").map((page) => page.id),
    ["sample-sisters", "testia", "testus"],
  );
  assert.deepEqual(
    pagesOfPantheon(sample, "testian", "en").map((page) => page.name["en"]),
    ["Sample Sisters", "Testia", "Testus"],
  );
  assert.deepEqual(
    pagesOfPantheon(sample, "mockish").map((page) => page.key),
    ["mockish/testus"],
  );
  assert.deepEqual(pagesOfPantheon(sample, "samplic"), []);
});

test("a draft in one language passes, and the model says which languages are missing", () => {
  const testia = god(sample, "testian/testia");
  assert.deepEqual(languagesOf(sample, testia), ["en"]);
  assert.deepEqual(missingLanguages(sample, testia), ["pl"]);
  const testus = god(sample, "testian/testus");
  assert.deepEqual(languagesOf(sample, testus), ["en", "pl"]);
  assert.deepEqual(missingLanguages(sample, testus), []);
});

// ---------------------------------------------------------------------------
// References

test("a god with no page yet is named in plain words and listed as pending", () => {
  assert.deepEqual(
    sample.pending
      .map((pending) => `${pending.file} ${pending.path} ${pending.target}`)
      .sort(),
    [
      "content/gods/testian/testus.yaml relatives[2].ref testian/nulla",
      "content/gods/testian/testus.yaml variants[1].claims[0].text.en testian/nulla",
      "content/gods/testian/testus.yaml variants[1].claims[0].text.pl testian/nulla",
      "content/pages/about.yaml body[0].claims[1].text.en page:privacy",
      "content/pages/about.yaml body[0].claims[1].text.pl page:privacy",
    ],
  );
  const pending = sample.pending.find(
    (item) => item.path === "variants[1].claims[0].text.pl",
  );
  assert.equal(pending?.text, "Nullę");
  assert.equal(
    pending?.line,
    lineOf(SAMPLE, TESTUS, "pl: To samo opracowanie"),
  );
  const claim = god(sample, "testian/testus").variants?.[1]?.claims[0];
  assert.deepEqual(
    resolveInline(sample, claim?.text["en"] ?? "", {
      lang: "en",
      pantheon: "testian",
    }),
    [{ type: "text", text: "The same handbook makes Nulla his mother." }],
  );
  assert.equal(resolveRef(sample, "testian/nulla", { lang: "en" }), null);
  assert.equal(
    resolveRef(sample, "nulla", { lang: "en", pantheon: "testian" }),
    null,
  );
});

test("a reference to a page that exists becomes a link", () => {
  const testus = god(sample, "testian/testus");
  const sentence = testus.summary[1]?.text["en"] ?? "";
  assert.deepEqual(
    resolveInline(sample, sentence, { lang: "en", pantheon: testus.pantheon }),
    [
      { type: "text", text: "He keeps the lamp on the " },
      {
        type: "link",
        text: "Mock Mountain",
        link: {
          kind: "glossary",
          key: "glossary:mock-mountain",
          href: "/en/glossary/#mock-mountain",
        },
      },
      { type: "text", text: ", and his sister " },
      {
        type: "link",
        text: "Testia",
        link: {
          kind: "page",
          key: "testian/testia",
          href: "/en/testian/testia/",
        },
      },
      { type: "text", text: " counts the trials." },
    ],
  );
  assert.deepEqual(resolveRef(sample, "mockish/testus", { lang: "en" }), {
    kind: "page",
    key: "mockish/testus",
    href: "/en/mockish/testus/",
  });
  assert.deepEqual(resolveRef(sample, "page:about", { lang: "pl" }), {
    kind: "plain",
    key: "page:about",
    href: "/pl/about/",
  });
  assert.deepEqual(
    resolveRef(sample, "https://example.org/fixtures", { lang: "en" }),
    {
      kind: "external",
      key: null,
      href: "https://example.org/fixtures",
    },
  );
  // A page that is not written in the language of the reader is not linked
  // to: the draft of Testia has no Polish text yet.
  assert.deepEqual(
    resolveInline(sample, testus.summary[1]?.text["pl"] ?? "", {
      lang: "pl",
      pantheon: "testian",
    }),
    [
      { type: "text", text: "Strzeże lampy na " },
      {
        type: "link",
        text: "Górze Atrap",
        link: {
          kind: "glossary",
          key: "glossary:mock-mountain",
          href: "/pl/glossary/#mock-mountain",
        },
      },
      { type: "text", text: ", a jego siostra Testia liczy próby." },
    ],
  );
  assert.equal(resolveRef(sample, "testian/testia", { lang: "pl" }), null);
  // The short form needs the pantheon of the file it stands in.
  assert.equal(resolveRef(sample, "testia", { lang: "en" }), null);
  assert.equal(
    resolveRef(sample, "testia", { lang: "en", pantheon: "mockish" }),
    null,
  );
});

test("foreign words and titles keep their marks when a sentence is resolved", () => {
  const testus = god(sample, "testian/testus");
  assert.deepEqual(
    resolveInline(sample, testus.summary[2]?.text["en"] ?? "", {
      lang: "en",
      pantheon: "testian",
    }),
    [
      { type: "text", text: "A Latin fragment calls the lamp " },
      { type: "foreign", lang: "la", text: "lucerna" },
      { type: "text", text: "." },
    ],
  );
  assert.deepEqual(
    resolveInline(sample, testus.myths?.[0]?.claims[1]?.text["en"] ?? "", {
      lang: "en",
    }),
    [
      { type: "text", text: "Then the trials began anew, as " },
      { type: "em", text: "The Lamps" },
      { type: "text", text: " tells." },
    ],
  );
});

test("a page that may not be shown is named in plain words", () => {
  const sentence = god(sample, "testian/testus").summary[1]?.text["en"] ?? "";
  const hidden = resolveInline(sample, sentence, {
    lang: "en",
    pantheon: "testian",
    isVisible: () => false,
  });
  assert.deepEqual(hidden, [
    {
      type: "text",
      text: "He keeps the lamp on the Mock Mountain, and his sister Testia counts the trials.",
    },
  ]);
  // The public build links only to what is approved: the glossary entry is,
  // the draft page of Testia is not.
  const visible = resolveInline(sample, sentence, {
    lang: "en",
    pantheon: "testian",
    isVisible: publicVisibility(sample),
  });
  assert.deepEqual(
    visible.map((node) => node.type),
    ["text", "link", "text"],
  );
});

// ---------------------------------------------------------------------------
// Approvals and fingerprints

test("the approvals of the sample match their texts", () => {
  const approved = [
    "testian/testus",
    "glossary:mock-mountain",
    "image:testus-statue",
  ];
  for (const key of approved) {
    for (const lang of ["en", "pl"]) {
      const file = doc(sample, key);
      assert.equal(
        approvalState(sample, file, lang),
        "approved",
        `${key} ${lang}: the fixture should store ${fingerprint(file, lang)}`,
      );
      assert.equal(isApproved(sample, file, lang), true);
    }
  }
  assert.equal(
    approvalState(sample, god(sample, "testian/testia"), "en"),
    "none",
  );
  assert.equal(isApproved(sample, god(sample, "testian/testia"), "pl"), false);
});

test("a change to an approved text makes the approval stale in that language only", () => {
  const root = copyOfSample();
  edit(
    root,
    TESTUS,
    swap(
      "en: Testus is the first of the sample gods",
      "en: Testus is the eldest of the sample gods",
    ),
  );
  const model = loadContent(root);
  assert.deepEqual(lines(model), []);
  const testus = god(model, "testian/testus");
  assert.equal(approvalState(model, testus, "en"), "stale");
  assert.equal(isApproved(model, testus, "en"), false);
  assert.equal(approvalState(model, testus, "pl"), "approved");
});

test("a page is publishable only when its image is approved too", () => {
  const testus = god(sample, "testian/testus");
  assert.equal(isPublishable(sample, testus, "en"), true);
  assert.equal(
    isPublishable(sample, god(sample, "testian/testia"), "en"),
    false,
  );

  const root = copyOfSample();
  edit(
    root,
    "content/images/testus-statue.yaml",
    swap("en: A marble figure", "en: A stone figure"),
  );
  const model = loadContent(root);
  assert.deepEqual(lines(model), []);
  const changed = god(model, "testian/testus");
  assert.equal(isApproved(model, changed, "en"), true);
  assert.equal(isPublishable(model, changed, "en"), false);
  assert.equal(isPublishable(model, changed, "pl"), true);
});

test("a changed image file makes the approval of its record stale", () => {
  const root = copyOfSample();
  writeFileSync(
    join(root, "content/images/testus-statue.png"),
    "not the approved image",
  );
  const model = loadContent(root);
  assert.deepEqual(lines(model), []);
  assert.equal(
    approvalState(model, doc(model, "image:testus-statue"), "en"),
    "stale",
  );
  assert.equal(
    approvalState(model, doc(model, "image:testus-statue"), "pl"),
    "stale",
  );
});

test("the fingerprint does not depend on the order of keys or the white space of the YAML", () => {
  const root = copyOfSample();
  // The same page as content/gods/mockish/testus.yaml, written another way:
  // keys in another order, quoted and folded texts, other indentation.
  writeFileSync(
    join(root, "content/gods/mockish/testus.yaml"),
    `notKnown:
    - original
    - otherNames
    - domains
    - symbols
    - myths
    - variants
    - image
summary:
    - cites:
          - pages: [ 0 ]
            quotes: [ { text: "The Mockish people called him by the same name." } ]
            volume: "handbook-1"
            passage:
                pl: 'hasło „Testus”'
                en: 'entry "Testus"'
            source: handbook
      text:
          pl: >-
              Lud atrap nazywa boga Testyjczyków
              tym samym imieniem, Testus.
          en: "The Mockish people call the god of the Testians by the same name, Testus."
      id: s1
    - exempt: "Navigation to the page that tells the stories.   "
      id: s2
      text: { pl: "Jego historie opisuje strona [[testian/testus|Testusa testyjskiego]].", en: "For his stories see [[testian/testus|the Testian Testus]]." }
relatives:
    - cites:
          - source: handbook
            passage: { pl: hasło „Testus”, en: entry "Testus" }
            volume: handbook-1
            pages:
                - 0
            quotes:
                - text: |
                      The Mockish people called him by the same name.
      ref: testian/testus
      name: { pl: Testus, en: Testus }
      kind: counterpart
      id: rel-testian


name: { pl: "Testus", en: "Testus" }
type: god
pantheon: mockish
id: testus
`,
  );
  const model = loadContent(root);
  assert.deepEqual(lines(model), []);
  const original = god(sample, "mockish/testus");
  const rewritten = god(model, "mockish/testus");
  for (const lang of ["en", "pl"]) {
    assert.equal(
      fingerprint(rewritten, lang),
      fingerprint(original, lang),
      lang,
    );
  }
  for (const citable of citables(original)) {
    const other = citables(rewritten).find((item) => item.ref === citable.ref);
    assert.ok(other, citable.ref);
    assert.equal(
      checkFingerprint(other, "en"),
      checkFingerprint(citable, "en"),
      citable.ref,
    );
  }
});

/** Every leaf of a value with its path, e.g. `summary.0.text.en`. */
function leaves(
  value: unknown,
  path: string[] = [],
): { path: string[]; value: unknown }[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => leaves(item, [...path, String(i)]));
  }
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, item]) =>
      leaves(item, [...path, key]),
    );
  }
  return [{ path, value }];
}

function setLeaf(root: unknown, path: string[], value: unknown): void {
  let target = root as Record<string, unknown>;
  for (const key of path.slice(0, -1))
    target = target[key] as Record<string, unknown>;
  target[path[path.length - 1] ?? ""] = value;
}

test("every value of a page changes the fingerprint, except those the format leaves out", () => {
  const page = god(sample, "testian/testus");
  const base = sample.defaultLanguage;
  const languages = sample.languages.map((language) => language.code);
  assert.equal(languages.length, 2);
  for (const lang of languages) {
    const others = languages.filter((code) => code !== lang);
    // What `fingerprint(page, lang)` must NOT cover, as paths of the file.
    const leftOut: RegExp[] = [
      /^(key|sourceFile)$/, // added by the loader, not in the file
      ...others.flatMap((code) => [
        new RegExp(`(^|\\.)${code}$`), // a text of the other language
        new RegExp(`\\.shown\\.${code}\\.`), // what its pages show of a quote
      ]),
      /(^|\.)check\./, // verdicts
      /(^|\.)flags\./, // flags
      /^checked\./, // the stamps of the checkers
      /^approvals\./, // approvals
      /\.exempt$/, // the reason a claim needs no citation
    ];
    // The evidence of a citation: where the passage is in the library, and
    // the scan page of a quote. Covered in the default language only, whose
    // review is the claim review.
    const evidence: RegExp[] = [
      /\.cites\.\d+\.(volume|pages\.\d+)$/,
      /\.quotes\.\d+\.(page|fromImage)$/,
    ];
    const before = fingerprint(page, lang);
    let covered = 0;
    let skipped = 0;
    let evidenceLeaves = 0;
    let storedQuotes = 0;
    for (const leaf of leaves(page)) {
      const path = leaf.path.join(".");
      // The loader sets the kind of file and the default language of the
      // site; they are not values of the file.
      if (path === "fileType" || path === "defaultLanguage") continue;
      const copy = structuredClone(page);
      setLeaf(
        copy,
        leaf.path,
        typeof leaf.value === "string"
          ? `${leaf.value} changed`
          : typeof leaf.value === "number"
            ? leaf.value + 1
            : leaf.value !== true,
      );
      const changed = fingerprint(copy, lang) !== before;
      let expected = !leftOut.some((pattern) => pattern.test(path));
      if (evidence.some((pattern) => pattern.test(path))) {
        expected = lang === base;
        evidenceLeaves += 1;
      }
      // The stored words of a quote are evidence: covered in the default
      // language always. Another language covers them only where its pages
      // print them: it shows the quote without words of its own.
      if (/\.quotes\.\d+\.text$/.test(path)) {
        const quote = leaf.path
          .slice(0, -1)
          .reduce<unknown>(
            (value, key) => (value as Record<string, unknown>)[key],
            page,
          ) as {
          shown?: Record<string, { text?: string }>;
        };
        const shown = quote.shown?.[lang];
        expected =
          lang === base || (shown !== undefined && shown.text === undefined);
        storedQuotes += 1;
      }
      assert.equal(
        changed,
        expected,
        `${lang}: ${path}: ${changed ? "changes" : "does not change"} the fingerprint`,
      );
      if (expected) covered++;
      else skipped++;
    }
    assert.ok(evidenceLeaves > 30, `only ${evidenceLeaves} values of evidence`);
    assert.ok(storedQuotes > 12, `only ${storedQuotes} stored quotes`);
    assert.ok(covered > 60, `${lang}: only ${covered} values are covered`);
    assert.ok(skipped > 40, `${lang}: only ${skipped} values are left out`);
  }
});

test("the verdicts of the sample belong to their statements as they are", () => {
  const testus = god(sample, "testian/testus");
  const states = citables(testus).map(
    (citable) => `${citable.ref} ${checkState(sample, citable)}`,
  );
  assert.deepEqual(
    states.filter((state) => !state.endsWith(" none")),
    [
      "domain:trials current",
      "domain:lamps current",
      "staff current",
      "rel-testia current",
      "rel-protos current",
      "rel-nulla current",
      "rel-mockish current",
      "s1 current",
      "s2 current",
      "s3 current",
      "m1 current",
      "m2 current",
      "v1 current",
      "v2 current",
      "r1 current",
    ],
    `the fixture should store: ${citables(testus)
      .filter((citable) => checkState(sample, citable) !== "none")
      .map((citable) => `${citable.ref} ${checkFingerprint(citable, "en")}`)
      .join(", ")}`,
  );

  const root = copyOfSample();
  edit(
    root,
    TESTUS,
    swap(
      "en: Testus is the first of the sample gods",
      "en: Testus is the eldest of the sample gods",
    ),
  );
  const model = loadContent(root);
  const changed = citables(god(model, "testian/testus")).find(
    (citable) => citable.ref === "s1",
  );
  assert.ok(changed);
  assert.equal(checkState(model, changed), "stale");
});

// ---------------------------------------------------------------------------
// What the content checks and the review sheets build on

test("every statement of a page is listed with its place and its citations", () => {
  const testus = god(sample, "testian/testus");
  assert.deepEqual(
    citables(testus).map(
      (citable) => `${citable.where} ${citable.kind} ${citable.ref}`,
    ),
    [
      "names name original",
      "names name other-name:0",
      "names name other-name:1",
      "domains domain domain:trials",
      "domains domain domain:lamps",
      "symbols symbol staff",
      "relatives relative rel-testia",
      "relatives relative rel-protos",
      "relatives relative rel-nulla",
      "relatives relative rel-mockish",
      "summary claim s1",
      "summary claim s2",
      "summary claim s3",
      "summary claim s4",
      "myth:relighting claim m1",
      "myth:relighting claim m2",
      "variant:keeper-testia claim v1",
      "variant:mother-nulla claim v2",
      "section:rites claim r1",
    ],
  );
  assert.deepEqual(
    citables(doc(sample, "page:home")).map(
      (citable) => `${citable.where} ${citable.ref}`,
    ),
    ["body:0 p1", "body:0 p2", "body:2 l1", "body:2 l2"],
  );
});

test("a citation is printed from the sources list and the data files", () => {
  const testus = god(sample, "testian/testus");
  const cite = testus.summary[0]?.cites?.[0];
  assert.ok(cite);
  assert.deepEqual(citationParts(sample, cite, "pl"), {
    source: "testament",
    rank: 1,
    group: "A",
    author: "Testor",
    work: "Próby",
    passage: "1",
    translator: "Translator",
    ourTranslation: false,
  });
  assert.equal(
    formatCitation(citationParts(sample, cite, "en"), {
      translatedBy: "trans.",
    }),
    "Testor, *The Trials* 1, trans. Translator",
  );
  const ballad = testus.summary[0]?.cites?.[1];
  assert.ok(ballad);
  assert.equal(
    formatCitation(citationParts(sample, ballad, "pl"), {
      translatedBy: "przeł.",
    }),
    "*Ballada o próbach*, strofa 1, przeł. Tłumacz",
  );
  const handbook = testus.variants?.[0]?.claims[0]?.cites?.[0];
  assert.ok(handbook);
  assert.equal(
    formatCitation(citationParts(sample, handbook, "en"), {
      translatedBy: "trans.",
    }),
    'Mock, *Handbook of Invented Gods*, entry "Testus"',
  );
});

test("a citation joins title and passage by what the passage opens with", () => {
  const base: CitationParts = {
    source: "x",
    rank: 1,
    group: "A",
    passage: "453–506",
    ourTranslation: false,
  };
  const words = { translatedBy: "trans." };
  // A passage that opens with a number follows the title after a space.
  assert.equal(
    formatCitation(
      { ...base, author: "Author", work: "Work", translator: "T." },
      words,
    ),
    "Author, *Work* 453–506, trans. T.",
  );
  // A passage that opens with a word follows after a comma.
  assert.equal(
    formatCitation(
      { ...base, author: "Author", title: "Book", passage: "pieśń 11, s. 284" },
      words,
    ),
    "Author, *Book*, pieśń 11, s. 284",
  );
  assert.equal(
    formatCitation({ ...base, title: "Book", passage: "p. 45" }, words),
    "*Book*, p. 45",
  );
  // The work of a source that has a title of its own is a part of that
  // book: it is printed plain, after the title of the book.
  assert.deepEqual(citationTitles({ ...base, title: "Book", work: "Part" }), [
    { text: "Book", marked: true },
    { text: "Part", marked: false },
  ]);
  assert.equal(
    formatCitation(
      { ...base, title: "Book", work: "Part", passage: "45–46" },
      words,
    ),
    "*Book*, Part 45–46",
  );
  assert.equal(
    formatCitation(
      { ...base, title: "Book", work: "Part", passage: "p. 448" },
      words,
    ),
    "*Book*, Part, p. 448",
  );
  // The work of a source without one stands alone and is set off.
  assert.deepEqual(citationTitles({ ...base, work: "Work" }), [
    { text: "Work", marked: true },
  ]);
  // No title at all: the passage alone. No passage: the title alone.
  assert.equal(
    formatCitation({ ...base, author: "Author" }, words),
    "Author, 453–506",
  );
  assert.equal(
    formatCitation(
      { ...base, title: "Book", passage: "", translator: "T." },
      words,
    ),
    "*Book*, trans. T.",
  );
});

test("a statement that rests only on our own translation is marked", () => {
  const testus = god(sample, "testian/testus");
  assert.equal(isOurTranslation(sample, "fragmenta"), true);
  assert.equal(isOurTranslation(sample, "testament"), false);
  assert.equal(restsOnOurTranslation(sample, testus.summary[2]?.cites), true);
  assert.equal(restsOnOurTranslation(sample, testus.summary[0]?.cites), false);
  assert.equal(restsOnOurTranslation(sample, testus.summary[3]?.cites), false);
});

test("the quotes a language shows are listed with the words it prints", () => {
  const testus = god(sample, "testian/testus");
  assert.deepEqual(
    shownQuotesOf(testus, "en").map(
      (quote) => `${quote.cite.source}: ${quote.text} (${quote.ours})`,
    ),
    [
      "testament: Testus was the first of the sample gods, and he kept the lamp of trials upon the Mock Mountain. (false)",
      "fragmenta: Testus keeps the lamp on the feigned mountain. (true)",
    ],
  );
  assert.deepEqual(
    shownQuotesOf(testus, "pl").map(
      (quote) => `${quote.cite.source}: ${quote.text} (${quote.ours})`,
    ),
    [
      "testament: Testus był pierwszym z bogów prób i strzegł lampy prób na Górze Atrap. (true)",
      "ballad: [Testus], pierwszy z bogów prób, strzegł lampy (false)",
      "fragmenta: Testus strzeże lampy na zmyślonej górze. (true)",
    ],
  );
});

test("a variant can be compared with the main version by the rank of its sources", () => {
  const testus = god(sample, "testian/testus");
  const [keeper, mother] = testus.variants ?? [];
  assert.ok(keeper && mother);
  const main = variantTargets(testus, keeper);
  assert.deepEqual(
    main.map((citable) => citable.ref),
    ["s1"],
  );
  const mainRank = bestRank(
    sample,
    main.flatMap((citable) => citable.item.cites ?? []),
  );
  const own = variantStatements(testus, keeper);
  assert.deepEqual(
    own.map((citable) => citable.ref),
    ["v1"],
  );
  const variantRank = bestRank(
    sample,
    own.flatMap((citable) => citable.item.cites ?? []),
  );
  assert.equal(mainRank, 1);
  assert.equal(variantRank, 3);

  assert.deepEqual(
    variantTargets(testus, mother).map((citable) => citable.ref),
    ["rel-protos"],
  );
  assert.deepEqual(
    variantStatements(testus, mother).map((citable) => citable.ref),
    ["rel-nulla", "v2"],
  );
  assert.equal(bestRank(sample, []), null);
});

test("a variant of a myth is compared with every claim of the myth", () => {
  const root = copyOfSample();
  edit(root, TESTUS, swap("    of: s1\n", "    of: relighting\n"));
  const model = loadContent(root);
  assert.deepEqual(lines(model), []);
  const testus = god(model, "testian/testus");
  const variant = testus.variants?.[0];
  assert.ok(variant);
  assert.deepEqual(
    variantTargets(testus, variant).map((citable) => citable.ref),
    ["m1", "m2"],
  );
});

test("every part of the page template is filled, marked as not known, or missing", () => {
  assert.deepEqual(templateStatus(sample, god(sample, "testian/testus")), [
    { field: "original", state: "filled" },
    { field: "otherNames", state: "filled" },
    { field: "domains", state: "filled" },
    { field: "symbols", state: "filled" },
    { field: "relatives", state: "filled" },
    { field: "myths", state: "filled" },
    { field: "variants", state: "filled" },
    { field: "image", state: "filled" },
    { field: "rites", state: "filled" },
  ]);
  const testia = templateStatus(sample, god(sample, "testian/testia"));
  assert.deepEqual(
    testia
      .filter((part) => part.state === "not-known")
      .map((part) => part.field),
    ["original", "otherNames", "symbols", "myths", "variants", "rites"],
  );
  assert.deepEqual(
    testia.filter((part) => part.state === "missing").map((part) => part.field),
    ["image"],
  );
  // The other pantheon has no "rites" in its template.
  assert.equal(
    templateStatus(sample, god(sample, "mockish/testus")).some(
      (part) => part.field === "rites",
    ),
    false,
  );
});

// ---------------------------------------------------------------------------
// Broken samples fail with a clear message

test("an unknown source id is reported with file, line, path and the known ids", () => {
  const root = copyOfSample();
  edit(
    root,
    TESTUS,
    swap("      - source: testament\n", "      - source: testamant\n"),
  );
  const found = lines(loadContent(root));
  assert.deepEqual(found, [
    `content/gods/testian/testus.yaml:${lineOf(root, TESTUS, "source: testamant")} domains[0].cites[0].source: unknown source id "testamant" (known: testament, ballad, handbook, fragmenta)`,
  ]);
});

test("the model of a broken sample cannot be used by mistake", () => {
  const root = copyOfSample();
  edit(
    root,
    TESTUS,
    swap("      - source: testament\n", "      - source: testamant\n"),
  );
  assert.throws(
    () => {
      assertNoProblems(loadContent(root));
    },
    (error: unknown) =>
      error instanceof ContentError &&
      /^The content has 1 problem:\ncontent\/gods\/testian\/testus\.yaml:\d+ domains\[0\]/.test(
        error.message,
      ),
  );
});

test("an unknown key is an error that names the keys allowed", () => {
  const top = broken(TESTUS, swap("type: god\n", "type: god\ncolour: green\n"));
  assert.equal(top.length, 1);
  assert.match(
    top[0] ?? "",
    /^content\/gods\/testian\/testus\.yaml:6 colour: unknown key "colour"; the keys allowed here are: id, pantheon, type, name, original, otherNames, domains, symbols, relatives, summary, myths, variants, sections, notKnown, image, flags, checked, approvals$/,
  );

  const nested = broken(
    TESTUS,
    swap("  - id: s1\n    text:\n", "  - id: s1\n    txt:\n"),
  );
  assertOneProblem(
    nested,
    /testus\.yaml:\d+ summary\[0\]\.txt: unknown key "txt"; the keys allowed here are: id, text, cites, exempt, check, flags$/,
  );
  assertOneProblem(
    nested,
    /testus\.yaml:\d+ summary\[0\]\.text: missing; expected a map of keys and values$/,
  );
  assert.equal(nested.length, 2);

  const inCitation = broken(
    TESTUS,
    swap(
      "        volume: testament-1\n",
      "        volume: testament-1\n        page: 1\n",
    ),
  );
  assertOneProblem(
    inCitation,
    /domains\[0\]\.cites\[0\]\.page: unknown key "page"; the keys allowed here are: source, work, passage, volume, pages, quotes$/,
  );
});

test("a file that fails the shape check is left out of the model", () => {
  const root = copyOfSample();
  edit(
    root,
    "content/gods/testian/testia.yaml",
    swap("type: god\n", "type: god\ncolour: green\n"),
  );
  const model = loadContent(root);
  assert.equal(model.gods.has("testian/testia"), false);
  assert.deepEqual(model.unreadable, ["testian/testia"]);
  // The fault is reported once: references to the file are neither problems
  // nor listed as pages that do not exist yet.
  assert.equal(model.problems.length, 1);
  assert.equal(
    model.pending.some((pending) => pending.target === "testian/testia"),
    false,
  );
});

test("a missing part and a value of the wrong kind say what was expected", () => {
  const missing = broken(
    "content/gods/testian/testia.yaml",
    (text) =>
      text.slice(0, text.indexOf("summary:")) + "notKnown: [original]\n",
  );
  assert.deepEqual(missing, [
    "content/gods/testian/testia.yaml summary: missing; expected a list",
  ]);

  const number = broken(TESTUS, swap('passage: "1"', "passage: 1"));
  assertOneProblem(
    number,
    /domains\[0\]\.cites\[0\]\.passage: expected one line of text, or one line per language; found the number 1$/,
  );

  const text = broken(TESTUS, swap("pages: [1]", "pages: one"));
  assertOneProblem(
    text,
    /domains\[0\]\.cites\[0\]\.pages: expected a list, found the text "one"$/,
  );

  const type = broken(TESTUS, swap("type: god", "type: hero"));
  assertOneProblem(
    type,
    /testus\.yaml:5 type: expected one of: god, group; found the text "hero"$/,
  );

  const id = broken(TESTUS, swap("  - id: staff", "  - id: Checkered Staff"));
  assertOneProblem(
    id,
    /symbols\[0\]\.id: expected an id: lower-case letters and digits in words joined by single hyphens, starting with a letter; found the text "Checkered Staff"$/,
  );

  const empty = broken(
    TESTUS,
    swap(
      "      en: Testus is the first of the sample gods and the keeper of the lamp of trials.",
      '      en: ""',
    ),
  );
  assertOneProblem(
    empty,
    /summary\[0\]\.text\.en: must be one line of text, and not empty; found the text ""$/,
  );

  const emptyList = broken(
    TESTUS,
    swap(
      "otherNames:\n  - text: Testos\n    lang: en\n  - text: Probus\n    lang: la\n    cites:\n      - source: ballad\n        passage: { en: stanza 1, pl: strofa 1 }\n        volume: ballad-1\n        pages: [0]\n",
      "otherNames: []\n",
    ),
  );
  assertOneProblem(
    emptyList,
    /otherNames: the list is empty; it needs at least 1 item \(leave the key out when there is nothing to list\)$/,
  );

  const twoLines = broken(
    TESTUS,
    swap(
      "      en: Testus is the first of the sample gods and the keeper of the lamp of trials.",
      "      en: |\n        Testus is the first.\n        He keeps the lamp.",
    ),
  );
  assertOneProblem(
    twoLines,
    /summary\[0\]\.text\.en: must be one line of text/,
  );
});

test("broken YAML is reported with its line", () => {
  const indent = broken(
    TESTUS,
    swap("name:\n  en: Testus\n", "name:\n  en: Testus\n pl: x\n"),
  );
  assert.equal(indent.length >= 1, true);
  assert.match(
    indent[0] ?? "",
    /^content\/gods\/testian\/testus\.yaml:\d+: not valid YAML: /,
  );

  const twice = broken(TESTUS, swap("type: god\n", "type: god\ntype: group\n"));
  assertOneProblem(
    twice,
    /^content\/gods\/testian\/testus\.yaml:6: not valid YAML: Map keys must be unique/,
  );

  const alias = broken(TESTUS, (text) =>
    text
      .replace(
        "name: { en: Testia, pl: Testia }",
        "name: &same { en: Testia, pl: Testia }",
      )
      .replace("name: { en: Protos, pl: Protos }", "name: *same"),
  );
  assertOneProblem(
    alias,
    /testus\.yaml: not valid YAML: .*anchors and aliases are not used in content files/,
  );

  const unquoted = broken(
    TESTUS,
    swap(
      "      en: Testus is the first of the sample gods",
      "      en: [[testia|Testia]] and Testus are the first of the sample gods",
    ),
  );
  assert.equal(unquoted.length, 1);
  assert.match(
    unquoted[0] ?? "",
    /testus\.yaml:\d+: not valid YAML: .* \(a text that starts with \[, \{, \* or & must stand in quotes\)$/,
  );

  // A tag turns a value into something the file does not show.
  const tag = broken(TESTUS, swap("type: god\n", "type: !made-up god\n"));
  assertOneProblem(
    tag,
    /^content\/gods\/testian\/testus\.yaml:5: not valid YAML: Unresolved tag: !made-up$/,
  );

  const list = broken("content/pages/about.yaml", () => "- id: about\n");
  assert.deepEqual(list, [
    "content/pages/about.yaml: expected a map of keys and values, found a list",
  ]);
});

test("a key or a character that would vanish unseen is an error", () => {
  // JavaScript does not keep this key in a map: without a check it would be
  // dropped, and the file would pass with a line nobody reads.
  const inside = broken(
    TESTUS,
    swap(
      "name: { en: Testia, pl: Testia }\n    ref: testia",
      "name: { en: Testia, pl: Testia, __proto__: Hidden }\n    ref: testia",
    ),
  );
  assertOneProblem(
    inside,
    /testus\.yaml:\d+ relatives\[0\]\.name\.__proto__: unknown key "__proto__": this key cannot be used in a content file$/,
  );
  const top = broken(TESTUS, (text) => `${text}__proto__:\n  secret: yes\n`);
  assertOneProblem(
    top,
    /testus\.yaml:\d+ __proto__: unknown key "__proto__": this key cannot be used in a content file$/,
  );

  // A control character is in no book and on no page; in a quote it could
  // stand for the mark of a line-break hyphen.
  const control = broken(
    TESTUS,
    swap(
      "      en: Testus is the first of the sample gods and the keeper of the lamp of trials.",
      '      en: "Testus is the first\\x01 of the sample gods and the keeper of the lamp of trials."',
    ),
  );
  assert.equal(control.length, 1);
  assert.match(
    control[0] ?? "",
    /testus\.yaml:\d+ summary\[0\]\.text\.en: the text holds the control character U\+0001: a text is made of letters, marks, spaces and line breaks$/,
  );
  const line = broken(
    "content/pages/about.yaml",
    swap("title:\n", 'note: "one\\u0085two"\ntitle:\n'),
  );
  assert.match(
    line.join("\n"),
    /about\.yaml:\d+ note: the text holds the control character U\+0085/,
  );
});

test("every text of a language is present, or none", () => {
  const root = copyOfSample();
  edit(
    root,
    TESTUS,
    swap(
      "      pl: Testus jest pierwszym z bogów prób i strażnikiem lampy prób.\n",
      "",
    ),
  );
  const found = lines(loadContent(root));
  assert.deepEqual(found, [
    `content/gods/testian/testus.yaml:${lineOf(root, TESTUS, "en: Testus is the first") - 1} summary[0].text: no text in "pl", though the file has "pl" texts (the first is name.pl); a file holds every text of a language, or none`,
    `content/gods/testian/testus.yaml:${lineOf(root, TESTUS, "approvals:") + 5} approvals.pl: approved in "pl", but the file does not hold every text in "pl"`,
  ]);

  const unknown = broken(
    TESTUS,
    swap("name:\n  en: Testus\n", "name:\n  en: Testus\n  de: Testus\n"),
  );
  assert.deepEqual(unknown, [
    'content/gods/testian/testus.yaml:9 name.de: unknown language "de" (languages.yaml has: en, pl)',
  ]);

  const passage = broken(
    TESTUS,
    swap(
      "passage: { en: stanza 1, pl: strofa 1 }",
      "passage: { en: stanza 1 }",
    ),
  );
  assertOneProblem(
    passage,
    /otherNames\[1\]\.cites\[0\]\.passage: no text in "pl", though the file has "pl" texts/,
  );
});

test("the id and the pantheon of a page agree with its place among the files", () => {
  const id = broken(TESTUS, swap("id: testus\n", "id: testos\n"));
  assertOneProblem(
    id,
    /testus\.yaml:3 id: the id is "testos", but the file is named "testus\.yaml"; the two must agree$/,
  );

  const pantheon = broken(
    TESTUS,
    swap("pantheon: testian\n", "pantheon: mockish\n"),
  );
  assertOneProblem(
    pantheon,
    /testus\.yaml:4 pantheon: the pantheon is "mockish", but the file is in the folder "testian"; the two must agree$/,
  );

  const root = copyOfSample();
  mkdirSync(join(root, "content/gods/nowhere"));
  cpSync(
    join(root, "content/gods/mockish/testus.yaml"),
    join(root, "content/gods/nowhere/testus.yaml"),
  );
  assert.deepEqual(lines(loadContent(root)), [
    'content/gods/nowhere: unknown pantheon "nowhere" (pantheons.yaml has: testian, mockish, samplic)',
  ]);

  const stray = copyOfSample();
  writeFileSync(join(stray, "content/gods/testian/Notes.yaml"), "id: notes\n");
  writeFileSync(join(stray, "content/glossary/notes.txt"), "notes\n");
  writeFileSync(join(stray, "content/images/orphan.png"), "x");
  assert.deepEqual(lines(loadContent(stray)).sort(), [
    'content/glossary/notes.txt: unexpected file: content files end in ".yaml"',
    'content/gods/testian/Notes.yaml: badly formed file name: expected an id: lower-case letters and digits in words joined by single hyphens, starting with a letter, then ".yaml"',
    "content/images/orphan.png: no image record names this file: every image has a record next to it",
  ]);
});

test("ids are unique in a file", () => {
  const found = broken(TESTUS, swap("      - id: m2\n", "      - id: s1\n"));
  assert.deepEqual(found, [
    `content/gods/testian/testus.yaml:${lineOf(SAMPLE, TESTUS, "      - id: m2")} myths[0].claims[1].id: the id "s1" is already used at summary[0]; ids are unique in a file`,
  ]);
  const myth = broken(TESTUS, swap("  - id: relighting\n", "  - id: staff\n"));
  assertOneProblem(
    myth,
    /symbols\[0\]\.id: the id "staff" is already used at myths\[0\]; ids are unique in a file$/,
  );
  const domain = broken(
    TESTUS,
    swap("  - domain: lamps\n", "  - domain: trials\n"),
  );
  assertOneProblem(
    domain,
    /domains\[1\]\.domain: the domain "trials" is listed twice$/,
  );
});

test("references to the data files must resolve", () => {
  const cases: [string, (text: string) => string, RegExp][] = [
    [
      TESTUS,
      swap("  - domain: lamps\n", "  - domain: lanterns\n"),
      /domains\[1\]\.domain: unknown domain "lanterns" \(domains\.yaml has: trials, lamps\)$/,
    ],
    [
      TESTUS,
      swap("    kind: sibling\n", "    kind: cousin\n"),
      /relatives\[0\]\.kind: unknown kind of relation "cousin" \(relations\.yaml has: parent, child, sibling, member, member-of, counterpart\)$/,
    ],
    [
      TESTUS,
      swap("  - kind: rites\n", "  - kind: feasts\n"),
      /sections\[0\]\.kind: unknown kind of section "feasts" \(sections\.yaml has: rites\)$/,
    ],
    [
      TESTUS,
      swap("image: testus-statue\n", "image: testus-bust\n"),
      /image: no image record "testus-bust" \(images\/ has: testia-lamp, testus-statue\)$/,
    ],
    [
      TESTUS,
      swap("  lang: grc\n", "  lang: xx\n"),
      /original\.lang: unknown language tag "xx" \(known: grc, la, en, pl; new tags are added in foreign-languages\.yaml\)$/,
    ],
    [
      "content/glossary/mock-mountain.yaml",
      swap("kind: place\n", "kind: river\n"),
      /kind: unknown kind "river" \(glossary-kinds\.yaml has: place, object\)$/,
    ],
    [
      "content/glossary/mock-mountain.yaml",
      swap("pantheons: [testian]", "pantheons: [testic]"),
      /pantheons\[0\]: unknown pantheon "testic" \(known: testian, mockish, samplic\)$/,
    ],
    [
      "content/glossary/mock-mountain.yaml",
      swap("    with: testian/testus\n", "    with: testian/nobody\n"),
      /approvals\.en\.with: no page "testian\/nobody": an entry is approved with the page that first needs it$/,
    ],
    [
      "content/images/testus-statue.yaml",
      swap("licence: public-domain\n", "licence: all-rights-reserved\n"),
      /licence: unknown licence "all-rights-reserved" \(licences\.yaml has: public-domain, cc0\)$/,
    ],
    [
      "content/pages/intro-testian.yaml",
      swap("pantheon: testian\n", "pantheon: testic\n"),
      /pantheon: unknown pantheon "testic" \(known: testian, mockish, samplic\)$/,
    ],
  ];
  for (const [file, change, pattern] of cases) {
    assertOneProblem(broken(file, change), pattern);
  }
});

test("citations are checked against the sources list and the data file of sources", () => {
  const work = broken(
    TESTUS,
    swap("        work: trials\n", "        work: trails\n"),
  );
  assertOneProblem(
    work,
    /domains\[0\]\.cites\[0\]\.work: unknown work "trails" of source "testament" \(sources\.yaml has: trials, lamps\)$/,
  );

  // A name every object of the language has is not a work of the source.
  const inherited = broken(
    TESTUS,
    swap("        work: trials\n", "        work: constructor\n"),
  );
  assertOneProblem(
    inherited,
    /domains\[0\]\.cites\[0\]\.work: unknown work "constructor" of source "testament" \(sources\.yaml has: trials, lamps\)$/,
  );

  const noWork = broken(TESTUS, swap("        work: trials\n", ""));
  assertOneProblem(
    noWork,
    /domains\[0\]\.cites\[0\]: source "testament" holds several works: name one with "work" \(trials, lamps\)$/,
  );

  const root = copyOfSample();
  edit(root, "content/data/sources.yaml", (text) =>
    text.slice(0, text.indexOf("fragmenta:")),
  );
  assert.deepEqual(lines(loadContent(root)), [
    `content/gods/testian/testus.yaml:${lineOf(root, TESTUS, "source: fragmenta")} summary[2].cites[0].source: source "fragmenta" has no entry in sources.yaml, which says how its citations are printed`,
  ]);

  const pages = broken(TESTUS, swap("pages: [1]", "pages: [3, 1]"));
  assertOneProblem(
    pages,
    /domains\[0\]\.cites\[0\]\.pages\[1\]: scan page 1 follows 3: pages are listed once each, in rising order$/,
  );

  const quotePage = broken(
    TESTUS,
    swap("                page: 3\n", "                page: 4\n"),
  );
  assertOneProblem(
    quotePage,
    /myths\[0\]\.claims\[0\]\.cites\[0\]\.quotes\[0\]\.page: scan page 4 is not among the pages of the citation \(3\)$/,
  );

  const ours = broken(
    TESTUS,
    swap(
      "                text: Testus keeps the lamp on the feigned mountain.\n",
      "",
    ),
  );
  assertOneProblem(
    ours,
    /summary\[2\]\.cites\[0\]\.quotes\[0\]\.shown\.en: a quote in our own translation \("ours: true"\) needs its "text"$/,
  );

  const shown = broken(
    TESTUS,
    swap("              en: {}\n", "              de: {}\n"),
  );
  assertOneProblem(
    shown,
    /summary\[0\]\.cites\[0\]\.quotes\[0\]\.shown\.de: unknown language "de" \(languages\.yaml has: en, pl\)$/,
  );
});

test("the volume of a citation is checked when the volumes are given", () => {
  const all = ["testament-1", "ballad-1", "handbook-1", "fragmenta-1"];
  assert.deepEqual(lines(loadContent({ root: SAMPLE, volumes: all })), []);
  const found = lines(loadContent({ root: SAMPLE, volumes: all.slice(1) }));
  assert.ok(found.length > 5);
  assert.equal(
    found[0],
    `content/images/testia-lamp.yaml:${lineOf(SAMPLE, "content/images/testia-lamp.yaml", "volume:")} ai.cites[0].volume: unknown volume "testament-1" (the source library has: ballad-1, handbook-1, fragmenta-1)`,
  );
});

test("a sentence about mythology needs a citation or a reason", () => {
  const root = copyOfSample();
  edit(
    root,
    TESTUS,
    swap(
      "    exempt: Navigation. The pairing itself is cited under the relatives.\n",
      "",
    ),
  );
  assert.deepEqual(lines(loadContent(root)), [
    `content/gods/testian/testus.yaml:${lineOf(root, TESTUS, "  - id: s4")} summary[3]: the claim has no citation: give "cites" with at least one citation, or "exempt" with the reason the sentence says nothing about mythology`,
  ]);

  const both = broken(
    "content/gods/testian/testia.yaml",
    swap("  - id: s1\n", "  - id: s1\n    exempt: Navigation.\n"),
  );
  assertOneProblem(
    both,
    /summary\[0\]: the claim has both "cites" and "exempt"/,
  );

  const intro = broken(
    "content/pages/intro-testian.yaml",
    swap("        exempt: Navigation.\n", ""),
  );
  assertOneProblem(
    intro,
    /intro-testian\.yaml:\d+ body\[0\]\.claims\[1\]: the claim has no citation/,
  );

  // A page about the site itself needs none: the sample's home page has none.
  assert.equal(doc(sample, "page:home").fileType, "plain-page");
});

test("inline marks are checked in every sentence", () => {
  const cases: [string, string, RegExp][] = [
    [
      "[[testia|Testia]] counts",
      "[[testia]] counts",
      /summary\[1\]\.text\.en: reference \[\[testia\]\] has no words to show: write \[\[target\|words\]\] \(at character \d+\)$/,
    ],
    [
      "[[testia|Testia]] counts",
      "[[nowhere/testia|Testia]] counts",
      /summary\[1\]\.text\.en: unknown pantheon "nowhere" in the reference "nowhere\/testia" \(known: testian, mockish, samplic\)$/,
    ],
    [
      "{{la|lucerna}}.\n      pl",
      "{{xx|lucerna}}.\n      pl",
      /summary\[2\]\.text\.en: unknown language tag "xx" \(known: grc, la, en, pl; new tags are added in foreign-languages\.yaml\)$/,
    ],
    [
      "as *The Lamps* tells",
      "as *The Lamps tells",
      /myths\[0\]\.claims\[1\]\.text\.en: emphasis "\*" is not closed; write "\\\*" for a plain asterisk \(at character \d+\)$/,
    ],
    [
      "name: { en: checkered staff, pl: laska w kratę }",
      'name: { en: "the [[glossary:staff|staff]]", pl: laska w kratę }',
      /symbols\[0\]\.name\.en: this text must be plain, but holds "\[\["/,
    ],
  ];
  for (const [from, to, pattern] of cases) {
    assertOneProblem(broken(TESTUS, swap(from, to)), pattern);
  }
  const short = broken(
    "content/glossary/mock-mountain.yaml",
    swap("[[testian/testus|Testus]] keeps", "[[testus|Testus]] keeps"),
  );
  assertOneProblem(
    short,
    /claims\[0\]\.text\.en: the reference "testus" names no pantheon, and this file belongs to none: write <pantheon>\/testus$/,
  );
});

test("relatives, variants and the template marks are checked", () => {
  const name = broken(
    TESTUS,
    swap(
      "name: { en: Testia, pl: Testia }\n    ref: testia",
      "name: { en: Testya, pl: Testia }\n    ref: testia",
    ),
  );
  assertOneProblem(
    name,
    /relatives\[0\]\.name\.en: the relative is named "Testya", but "testia" has the name "Testia" in "en"; the two must agree$/,
  );

  const ref = broken(
    TESTUS,
    swap("    ref: testia\n", "    ref: page:about\n"),
  );
  assertOneProblem(
    ref,
    /relatives\[0\]\.ref: a relative is a god or group page .* or a glossary entry .*, not "page:about"$/,
  );

  const of = broken(TESTUS, swap("    of: s1\n", "    of: s9\n"));
  assertOneProblem(
    of,
    /variants\[0\]\.of: "s9" is not the id of a claim, myth, symbol or relative of the main version in this file$/,
  );

  const ofVariant = broken(TESTUS, swap("    of: s1\n", "    of: v2\n"));
  assertOneProblem(
    ofVariant,
    /variants\[0\]\.of: "v2" is not the id of a claim, myth, symbol or relative of the main version/,
  );

  // A relative that belongs to a variant is not the main version: a variant
  // that named it would be compared with its own sources, and the rule "the
  // main version cites the highest-ranked source" would never fire.
  const ofOwnRelative = broken(
    TESTUS,
    swap("    of: rel-protos\n", "    of: rel-nulla\n"),
  );
  assertOneProblem(
    ofOwnRelative,
    /variants\[1\]\.of: "rel-nulla" is a relative of the variant "mother-nulla", not of the main version: "of" names what the main version says$/,
  );
  const testus = sample.gods.get("testian/testus");
  assert.ok(testus !== undefined);
  assert.deepEqual(
    variantTargets(testus, {
      id: "mother-nulla",
      of: "rel-nulla",
      claims: testus.summary,
    }),
    [],
  );

  const variant = broken(
    TESTUS,
    swap("    variant: mother-nulla\n", "    variant: mother-nobody\n"),
  );
  assertOneProblem(
    variant,
    /relatives\[2\]\.variant: no variant "mother-nobody" in this file \(variants: keeper-testia, mother-nulla\)$/,
  );

  const filled = broken(
    "content/gods/testian/testia.yaml",
    swap("notKnown: [original,", "notKnown: [domains, original,"),
  );
  assertOneProblem(
    filled,
    /notKnown\[0\]: "domains" is marked as not known from the sources, but the file fills it; it is one or the other$/,
  );

  const unknown = broken(
    "content/gods/mockish/testus.yaml",
    swap("notKnown: [original,", "notKnown: [rites, original,"),
  );
  assertOneProblem(
    unknown,
    /notKnown\[0\]: "rites" is not a part of the page template \(parts: original, otherNames, domains, symbols, relatives, myths, variants, image\)$/,
  );
});

test("a symbol may link to a glossary entry, checked like a relative", () => {
  const NAME = "    name: { en: checkered staff, pl: laska w kratę }\n";
  const withRef = (ref: string, name = NAME): ((text: string) => string) =>
    swap(NAME, `${name}    ref: ${ref}\n`);
  const symbolProblems = (ref: string, name = NAME): string[] =>
    broken(TESTUS, withRef(ref, name)).filter((line) =>
      line.includes("symbols["),
    );
  assertOneProblem(
    symbolProblems("testia"),
    /symbols\[0\]\.ref: a symbol is a glossary entry \("glossary:<id>"\), not "testia"$/,
  );
  assertOneProblem(
    symbolProblems("page:about"),
    /symbols\[0\]\.ref: a symbol is a glossary entry/,
  );
  assertOneProblem(symbolProblems("glossary:Not An Id"), /symbols\[0\]\.ref: /);
  // The name is the entry's term, in each language.
  const mountain = "    name: { en: Mock Mountain, pl: Góra Atrap }\n";
  assert.deepEqual(symbolProblems("glossary:mock-mountain", mountain), []);
  assertOneProblem(
    symbolProblems(
      "glossary:mock-mountain",
      "    name: { en: Mock Mountain, pl: Góra Prób }\n",
    ),
    /symbols\[0\]\.name\.pl: the symbol is named "Góra Prób", but "glossary:mock-mountain" has the name "Góra Atrap" in "pl"; the two must agree$/,
  );
  // An entry that does not exist yet is a note, not a problem.
  const root = copyOfSample();
  edit(root, TESTUS, withRef("glossary:staff"));
  const model = loadContent(root);
  assert.deepEqual(model.problems, []);
  assert.ok(
    model.pending.some(
      (item) =>
        item.path === "symbols[0].ref" && item.target === "glossary:staff",
    ),
  );
  assert.equal(
    god(model, "testian/testus").symbols?.[0]?.ref,
    "glossary:staff",
  );
});

test("verdicts, flags and approvals are checked", () => {
  const note = broken(
    TESTUS,
    swap(
      "      note: The passage says that she counted the trials, not that she still does.\n",
      "",
    ),
  );
  assertOneProblem(
    note,
    /summary\[1\]\.check: the verdict "partly" needs a "note" that says what is not supported$/,
  );

  const verdict = broken(
    TESTUS,
    swap("      verdict: partly\n", "      verdict: maybe\n"),
  );
  assertOneProblem(
    verdict,
    /summary\[1\]\.check\.verdict: expected one of: supported, partly, not-supported; found the text "maybe"$/,
  );

  const date = broken(
    TESTUS,
    swap(
      "        date: 2026-12-23\n        status: resolved",
      "        date: 2026-02-30\n        status: resolved",
    ),
  );
  assertOneProblem(
    date,
    /summary\[1\]\.flags\[0\]\.date: "2026-02-30" is not a date of the calendar$/,
  );

  const fingerprintShape = broken(TESTUS, (text) =>
    text.replace(
      /fingerprint: sha256:[0-9a-f]{64}\n/,
      "fingerprint: approved\n",
    ),
  );
  assertOneProblem(
    fingerprintShape,
    /approvals\.en\.fingerprint: expected sha256: and 64 hex digits, as `validate\.ts --fingerprint` prints them; found the text "approved"$/,
  );

  const language = broken(
    "content/gods/testian/testia.yaml",
    (text) =>
      `${text}\napprovals:\n  pl:\n    by: owner\n    date: 2026-12-23\n    fingerprint: sha256:${"0".repeat(64)}\n`,
  );
  assertOneProblem(
    language,
    /approvals\.pl: approved in "pl", but the file does not hold every text in "pl"$/,
  );
});

test("image records are checked", () => {
  const root = copyOfSample();
  rmSync(join(root, "content/images/testus-statue.png"));
  assert.deepEqual(lines(loadContent(root)), [
    'content/images/testus-statue.yaml:3 file: the image file "testus-statue.png" is not next to its record',
  ]);

  // Two files that differ in the ending only would share their versions.
  const renamed = copyOfSample();
  renameSync(
    join(renamed, "content/images/testus-statue.png"),
    join(renamed, "content/images/other.png"),
  );
  const record = join(renamed, "content/images/testus-statue.yaml");
  writeFileSync(
    record,
    swap(
      "file: testus-statue.png\n",
      "file: other.png\n",
    )(readFileSync(record, "utf8")),
  );
  assert.deepEqual(lines(loadContent(renamed)), [
    'content/images/testus-statue.yaml:3 file: the image file "other.png" must have the id as its name: "testus-statue" and the ending',
  ]);

  const origin = broken(
    "content/images/testus-statue.yaml",
    swap("origin: https://museum.example/objects/1\n", ""),
  );
  assertOneProblem(
    origin,
    /testus-statue\.yaml: missing "origin": the address the image was taken from$/,
  );

  const http = broken(
    "content/images/testus-statue.yaml",
    swap("origin: https://", "origin: http://"),
  );
  assertOneProblem(
    http,
    /origin: expected an https:\/\/ address; found the text "http:\/\/museum\.example\/objects\/1"$/,
  );

  const alt = broken(
    "content/images/testus-statue.yaml",
    swap(
      "  pl: Marmurowa figura brodatego boga, który trzyma laskę w kratę.\n",
      "",
    ),
  );
  assertOneProblem(alt, /alt: no text in "pl", though the file has "pl" texts/);

  const ai = broken(
    "content/images/testia-lamp.yaml",
    swap("aiGenerated: true\n", "aiGenerated: false\n"),
  );
  assertOneProblem(
    ai,
    /ai: "ai" describes an AI-generated image, but "aiGenerated" is false$/,
  );

  const noAi = broken(
    "content/images/testus-statue.yaml",
    swap("aiGenerated: false\n", "aiGenerated: true\n"),
  );
  assertOneProblem(
    noAi,
    /aiGenerated: an AI-generated image needs "ai" with the tool, the date and the prompt$/,
  );

  const file = broken(
    "content/images/testus-statue.yaml",
    swap("file: testus-statue.png\n", "file: ../secret.png\n"),
  );
  assertOneProblem(
    file,
    /file: expected a file name: an id and \.jpg, \.jpeg, \.png, \.webp, \.avif or \.svg; found/,
  );
});

test("no glossary entry takes an id that every page uses itself", () => {
  const root = copyOfSample();
  cpSync(
    join(root, "content/glossary/mock-mountain.yaml"),
    join(root, "content/glossary/main.yaml"),
  );
  edit(
    root,
    "content/glossary/main.yaml",
    swap("id: mock-mountain\n", "id: main\n"),
  );
  assertOneProblem(
    lines(loadContent(root)),
    /^content\/glossary\/main\.yaml:2 id: every page of the site uses the id "main" itself/,
  );
});

test("plain pages are checked", () => {
  const twoHomes = broken(
    "content/pages/about.yaml",
    swap("place: page\n", "place: home\n"),
  );
  assertOneProblem(
    twoHomes,
    /content\/pages\/home\.yaml:3 place: content\/pages\/about\.yaml already takes this place; one page per place$/,
  );

  const root = copyOfSample();
  cpSync(
    join(root, "content/pages/about.yaml"),
    join(root, "content/pages/mockish.yaml"),
  );
  edit(
    root,
    "content/pages/mockish.yaml",
    swap("id: about\n", "id: mockish\n"),
  );
  assert.deepEqual(lines(loadContent(root)), [
    'content/pages/mockish.yaml:2 id: a page with the id "mockish" would have the address of a pantheon; choose another id',
  ]);

  // The addresses of the pages the site makes itself.
  for (const id of [
    "glossary",
    "sources",
    "gods",
    "search",
    "quiz",
    "compare",
  ]) {
    const own = copyOfSample();
    cpSync(
      join(own, "content/pages/about.yaml"),
      join(own, `content/pages/${id}.yaml`),
    );
    edit(own, `content/pages/${id}.yaml`, swap("id: about\n", `id: ${id}\n`));
    assertOneProblem(
      lines(loadContent(own)),
      new RegExp(
        `^content/pages/${id}\\.yaml:2 id: a page with the id "${id}" would have the address of the `,
      ),
    );
    assertOneProblem(
      broken("content/data/pantheons.yaml", swap("samplic:", `${id}:`)),
      new RegExp(`"${id}" is the address of the .* and cannot be a pantheon$`),
    );
  }

  const heading = broken(
    "content/pages/home.yaml",
    swap(
      "  - type: heading\n    text:\n      en: What is here\n      pl: Co tu jest\n",
      "  - type: heading\n",
    ),
  );
  assertOneProblem(
    heading,
    /home\.yaml:\d+ body\[1\]: a heading needs its "text"$/,
  );

  // The introduction to a mythology cannot be declared a page about the
  // site: its sentences would need no citation.
  const subject = broken(
    "content/pages/intro-testian.yaml",
    swap("subject: mythology\n", "subject: site\n"),
  );
  assertOneProblem(
    subject,
    /intro-testian\.yaml:6 subject: the introduction to a mythology is about mythology: a page with "place: pantheon" has "subject: mythology", so that every sentence of it is cited or carries a reason$/,
  );

  const place = broken(
    "content/pages/about.yaml",
    swap("place: page\n", "place: page\npantheon: testian\n"),
  );
  assertOneProblem(
    place,
    /pantheon: "pantheon" belongs to a page with "place: pantheon", not "place: page"$/,
  );
});

test("broken data files are reported, and the content files are then not checked", () => {
  const label = broken(
    "content/data/domains.yaml",
    swap("  label: { en: Lamps, pl: Lampy }", "  label: { en: Lamps }"),
  );
  assert.deepEqual(label, [
    'content/data/domains.yaml:5 lamps.label: no text in "pl"; a data file gives every text in every language (en, pl)',
    "content: the content files were not checked: correct the problems above first",
  ]);

  const inverse = broken(
    "content/data/relations.yaml",
    swap(
      "child:\n  label: { en: Children, pl: Dzieci }\n  inverse: parent",
      "child:\n  label: { en: Children, pl: Dzieci }\n  inverse: sibling",
    ),
  );
  assertOneProblem(
    inverse,
    /relations\.yaml:3 parent\.inverse: the inverse of "parent" is "child", but the inverse of "child" is "sibling"; the two must name each other$/,
  );

  const defaults = broken(
    "content/data/languages.yaml",
    swap("pl:\n  name: Polski\n", "pl:\n  name: Polski\n  default: true\n"),
  );
  // A fault in the languages is reported alone: every other data file is
  // checked against them and would only repeat it.
  assert.deepEqual(defaults, [
    'content/data/languages.yaml: exactly one language must have "default: true", found 2',
    "content: the content files were not checked: correct the problems above first",
  ]);

  const order = broken(
    "content/data/pantheons.yaml",
    swap("order: 2", "order: 1"),
  );
  assertOneProblem(
    order,
    /pantheons\.yaml:\d+ mockish\.order: order 1 is already used by "testian"$/,
  );

  const key = broken(
    "content/data/pantheons.yaml",
    swap("mockish:\n", "Mockish Gods:\n"),
  );
  assertOneProblem(
    key,
    /pantheons\.yaml:\d+ Mockish Gods: badly formed key "Mockish Gods": expected an id/,
  );

  const group = broken("content/data/source-groups.yaml", (text) =>
    text.slice(0, text.indexOf("C:")),
  );
  assertOneProblem(
    group,
    /source-groups\.yaml: group "C" of the sources list has no entry$/,
  );

  const source = broken(
    "content/data/sources.yaml",
    swap("ballad:\n", "balad:\n"),
  );
  assertOneProblem(
    source,
    /sources\.yaml:\d+ balad: unknown source id "balad" \(known: testament, ballad, handbook, fragmenta\)$/,
  );

  const unknownKey = broken(
    "content/data/pantheons.yaml",
    swap("  accent: accent-two\n", "  accent: accent-two\n  colour: red\n"),
  );
  assertOneProblem(
    unknownKey,
    /pantheons\.yaml:\d+ mockish\.colour: unknown key "colour"; the keys allowed here are: name, mythology, gods, order, accent, sections, familyNote$/,
  );

  const root = copyOfSample();
  rmSync(join(root, "content/data/licences.yaml"));
  assertOneProblem(
    lines(loadContent(root)),
    /^content\/data\/licences\.yaml: the file is missing or cannot be read$/,
  );

  const sources = copyOfSample();
  edit(
    sources,
    "docs/SOURCES.md",
    swap("| 2 | `ballad` |", "| 2 | `Ballad` |"),
  );
  assertOneProblem(
    lines(loadContent(sources)),
    /^docs\/SOURCES\.md:\d+: badly formed ID/,
  );
});

// ---------------------------------------------------------------------------
// A fourth pantheon and a third language need no change to the code

test("a fourth pantheon and a third language are added with data files and content alone", () => {
  const root = copyOfSample(EXTENDED);
  const model = loadContent(root);
  assert.deepEqual(lines(model), []);
  assert.deepEqual(
    model.languages.map((language) => language.code),
    ["en", "pl", "de"],
  );
  assert.deepEqual(
    model.pantheons.map((pantheon) => pantheon.id),
    ["testian", "mockish", "samplic", "fixturian"],
  );
  assert.equal(model.pantheons[3]?.mythology["de"], "Fixturische Mythologie");
  assert.equal(
    model.relations.some((relation) => relation.id === "rival"),
    true,
  );

  const fixtus = god(model, "fixturian/fixtus");
  assert.deepEqual(languagesOf(model, fixtus), ["en", "pl", "de"]);
  assert.equal(pathOf(fixtus, "de"), "/de/fixturian/fixtus/");
  assert.deepEqual(
    pagesOfPantheon(model, "fixturian", "de").map((page) => page.name["de"]),
    ["Fixtus"],
  );
  assert.deepEqual(
    resolveInline(model, fixtus.summary[0]?.text["pl"] ?? "", { lang: "pl" }),
    [
      { type: "text", text: "Fikstus jest rywalem " },
      {
        type: "link",
        text: "Testusa",
        link: {
          kind: "page",
          key: "testian/testus",
          href: "/pl/testian/testus/",
        },
      },
      { type: "text", text: "." },
    ],
  );
  // Testus is not written in the new language yet, so its name is plain there.
  assert.deepEqual(
    resolveInline(model, fixtus.summary[0]?.text["de"] ?? "", { lang: "de" }),
    [{ type: "text", text: "Fixtus ist der Rivale des Testus." }],
  );
  assert.match(fingerprint(fixtus, "de"), /^sha256:[0-9a-f]{64}$/);
  assert.notEqual(fingerprint(fixtus, "de"), fingerprint(fixtus, "en"));
  assert.deepEqual(
    shownQuotesOf(fixtus, "de").map((quote) => quote.text),
    ["Ein Gott der Testier."],
  );
  const cite = fixtus.summary[0]?.cites?.[0];
  assert.ok(cite);
  assert.equal(
    formatCitation(citationParts(model, cite, "de"), {
      translatedBy: "übers. von",
    }),
    "Mock, *Handbook of Invented Gods*, Eintrag „Testus“",
  );

  // The pages of the sample are simply not written in the new language yet.
  const testus = god(model, "testian/testus");
  assert.deepEqual(missingLanguages(model, testus), ["de"]);
  assert.equal(
    isApproved(model, testus, "en"),
    true,
    "an approval survives a new language",
  );
  assert.equal(isApproved(model, testus, "pl"), true);
});

test("the new language is checked like the others", () => {
  const root = copyOfSample(EXTENDED);
  edit(
    root,
    "content/gods/fixturian/fixtus.yaml",
    swap(
      "      de: Fixtus ist der Rivale des [[testian/testus|Testus]].\n",
      "",
    ),
  );
  assert.deepEqual(lines(loadContent(root)), [
    `content/gods/fixturian/fixtus.yaml:${lineOf(root, "content/gods/fixturian/fixtus.yaml", "  - id: s1") + 1} summary[0].text: no text in "de", though the file has "de" texts (the first is name.de); a file holds every text of a language, or none`,
  ]);
  const data = copyOfSample(EXTENDED);
  edit(data, "content/data/sections.yaml", swap(", de: Riten", ""));
  assertOneProblem(
    lines(loadContent(data)),
    /sections\.yaml:2 rites\.title: no text in "de"; a data file gives every text in every language \(en, pl, de\)$/,
  );
});

test("the code names no pantheon and no language", () => {
  // The loader, the checks and the fingerprints (content*.ts), the review
  // sheets (review*.ts), the links to the scans and the tools built on them.
  const folders = [
    join(REPOSITORY, "tools/lib"),
    join(REPOSITORY, "tools/content"),
  ];
  const files = folders.flatMap((folder) =>
    readdirSync(folder)
      .filter(
        (name) =>
          name.endsWith(".ts") &&
          (folder.endsWith("content") ||
            name.startsWith("content") ||
            name.startsWith("review") ||
            name === "sources-page.ts" ||
            name === "sources-view.ts" ||
            name === "scan-links.ts"),
      )
      .map((name) => join(folder, name)),
  );
  assert.ok(files.length >= 6, `found only ${files.length} files`);
  for (const name of [
    "content-fingerprint.ts",
    "sources-page.ts",
    "sources-view.ts",
    "review-parts.ts",
    "review-claims.ts",
    "review-language.ts",
    "review.ts",
    "scan-links.ts",
    "review-sheet.ts",
  ]) {
    assert.ok(
      files.some((file) => file.endsWith(`/${name}`)),
      `${name} is among the files`,
    );
  }
  const real = loadContent(REPOSITORY);
  const names = [
    ...real.pantheons.map((pantheon) => pantheon.id),
    ...real.domains.map((domain) => domain.id),
    ...real.relations.map((relation) => relation.id),
  ];
  assert.ok(
    names.includes("greek") &&
      names.includes("norse") &&
      names.includes("parent"),
  );
  const codes = real.languages.map((language) => language.code);
  assert.deepEqual(codes, ["en", "pl"]);
  // What a language is called: by itself (the data file), and in the
  // language pages are drafted in, which is how the review sheets name it.
  const inDefault = new Intl.DisplayNames([real.defaultLanguage], {
    type: "language",
  });
  const languageNames = [
    ...new Set(
      real.languages.flatMap((language) => [
        language.name,
        inDefault.of(language.code) ?? language.name,
      ]),
    ),
  ];
  assert.deepEqual(languageNames, ["English", "Polski", "Polish"]);
  for (const file of files) {
    const code = readFileSync(file, "utf8");
    for (const name of [...names, ...languageNames]) {
      assert.equal(
        new RegExp(`(?<![A-Za-z-])${name}(?![A-Za-z-])`, "i").test(code),
        false,
        `${file} names "${name}"`,
      );
    }
    for (const lang of codes) {
      assert.equal(
        new RegExp(`["'\`/]${lang}["'\`/]`).test(code),
        false,
        `${file} names the language "${lang}"`,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// The data files of the site itself

test("the data files of the repository pass", () => {
  const real = loadContent(REPOSITORY);
  assert.deepEqual(lines(real), []);
  assert.deepEqual(
    real.pantheons.map((pantheon) => pantheon.id),
    ["greek", "roman", "norse", "egyptian"],
  );
  assert.deepEqual(
    real.sourceGroups.map(
      (group) => `${group.id}${group.ourTranslation ? " (ours)" : ""}`,
    ),
    ["A", "B", "C (ours)"],
  );
  assert.ok(real.sources.length >= 24);
});
