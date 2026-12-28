// The rules for what a built site may hold (tools/check/built-site.ts), on
// small built sites made here and on the fixture content of tests/fixtures/.
import assert from "node:assert/strict";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import { sitePages } from "../../src/lib/pages.ts";
import { searchIndex } from "../../src/lib/search-index.ts";
import {
  checkComingSoon,
  checkFileSet,
  checkNoDraftMarks,
  checkReleased,
  checkSearchIndexes,
  digestOf,
  draftMarksOf,
  fileOfPath,
  findTexts,
  framePages,
  holdsText,
  isPublic,
  needlesOf,
  normaliseForSearch,
  ownFontDigests,
  releasedFiles,
  searchableTexts,
  withoutAllowed,
  withoutTags,
} from "../../tools/check/built-site.ts";
import type { PublicCheckOptions } from "../../tools/check/built-site.ts";
import { publicCheckOptions } from "../../tools/check/public-build.ts";
import { allFiles, docByKey, loadContent } from "../../tools/lib/content.ts";
import { servedBytes, servedImage } from "../../tools/lib/images.ts";
import type { SearchEntry } from "../../tools/lib/search-index.ts";

const model = loadContent(
  join(process.cwd(), "tests", "fixtures", "site-content"),
);
/** One of the site's own fonts. */
const FONT = "src/fonts/source-sans-3/latin-normal.woff2";
const OPTIONS: PublicCheckOptions = {
  publicFiles: ["scripts/language-redirect.js"],
  fontDigests: [digestOf(FONT)],
  interfaceTexts: publicCheckOptions(model).interfaceTexts,
  comingSoonTexts: [
    "Numina – coming soon",
    "Numina: gods that do not exist. Coming soon.",
    "The site is being built.",
  ],
};

const temporary: string[] = [];
after(() => {
  for (const directory of temporary) {
    rmSync(directory, { recursive: true, force: true });
  }
});

/** Writes a built site into a temporary directory. */
function site(files: Readonly<Record<string, string | Buffer>>): string {
  const directory = mkdtempSync(join(tmpdir(), "numina-built-"));
  temporary.push(directory);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), content);
  }
  return directory;
}

const page = (body: string, head = ""): string =>
  `<!doctype html><html lang="en"><head><title>Numina</title>${head}</head><body><main>${body}</main></body></html>`;
const NOINDEX = '<meta name="robots" content="noindex">';

/** The files the build makes of the one image that is public, `testus-statue`. */
const STATUE: Readonly<Record<string, Buffer>> = await (async () => {
  const image = model.images.get("testus-statue");
  assert.ok(image !== undefined);
  const { source, files } = await servedImage(model, image);
  const built: Record<string, Buffer> = {};
  for (const file of files) {
    built[`images/${file.name}`] = await servedBytes(source, file);
  }
  return built;
})();

/** Every image of the fixture, as the site serves it. */
const SERVED = new Map(
  await Promise.all(
    [...model.images.values()].map(
      async (image) => [image.id, await servedImage(model, image)] as const,
    ),
  ),
);

/** The "coming soon" site as the build makes it. */
const COMING_SOON: Readonly<Record<string, string>> = {
  "index.html": page("Numina"),
  "404.html": page("Page not found", NOINDEX),
  "en/index.html": page("Coming soon"),
  "pl/index.html": page("Wkrótce"),
  "_astro/Base.abc123.css": "body{margin:0}",
  "scripts/language-redirect.js": "(() => {})();",
};

const messages = (problems: readonly { file?: string; message: string }[]) =>
  problems.map((problem) => `${problem.file ?? ""}: ${problem.message}`);

test("a text is found as whole words only", () => {
  assert.equal(holdsText("the hall of Hel is cold", "Hel"), true);
  assert.equal(holdsText("Help is at hand", "Hel"), false);
  assert.equal(holdsText("a Shelter", "Hel"), false);
  assert.equal(holdsText("(Hel)", "Hel"), true);
  assert.equal(holdsText("Help Hel", "Hel"), true);
  assert.equal(holdsText("Óðinn's hall", "Óðinn"), true);
  assert.equal(holdsText("Óðinns hall", "Óðinn"), false);
  // A text that ends in a full stop needs no space after it.
  assert.equal(holdsText("He sings.[1] Then", "He sings."), true);
  assert.equal(holdsText("anything", ""), false);
});

test("a tag ends a word as a space does, and is not part of the text", () => {
  // A heading and the paragraph after it, with nothing between the tags.
  const page = withoutTags(
    '<h1>Testus</h1><p><span>Testus is the <a href="/x/">first</a>, he says.</span><sup>[1]</sup></p>',
  );
  assert.equal(page.text, "TestusTestus is the first, he says.[1]");
  assert.equal(holdsText(page, "Testus"), true);
  assert.equal(holdsText(page, "Testus is the first, he says."), true);
  assert.equal(holdsText(page, "first"), true);
  assert.equal(holdsText(page, "Test"), false);
  assert.equal(holdsText(page, "he say"), false);
  // The same characters without the tags are one word.
  assert.equal(holdsText(page.text, "Testus is the first, he says."), false);
  // White space around tags is one space; references are decoded after
  // the tags are taken out, so "&lt;" makes no tag.
  const spaced = withoutTags(
    "<p> a &amp;\n <b> b </b>\t</p> <p>1 &lt; 2 &gt; 0</p>",
  );
  assert.equal(spaced.text, "a & b 1 < 2 > 0");
  assert.equal(holdsText(spaced, "a & b"), true);
});

test("an HTML file is searched as written, decoded, and as a reader sees it", () => {
  const source =
    '<p>He keeps the lamp on the <a href="/x/">Mock\n   Mountain</a>, &amp; counts.</p><img alt="A &quot;grey&quot; figure">';
  const texts = searchableTexts("en/index.html", source);
  // A sentence with a link in it is one run of text without the tags.
  assert.ok(
    texts.some((text) =>
      holdsText(text, "He keeps the lamp on the Mock Mountain, & counts."),
    ),
  );
  // An attribute is found too, with its character references decoded.
  assert.ok(texts.some((text) => holdsText(text, 'A "grey" figure')));
  assert.equal(normaliseForSearch("  a \n\t b  "), "a b");
  // Composed and decomposed letters are the same text.
  assert.equal(
    normaliseForSearch("Pro\u0301bki"),
    normaliseForSearch("Próbki"),
  );
  assert.equal(searchableTexts("x.css", "a{b:c}").length, 1);
});

test("the texts of a content file are its sentences, names, quotes, image texts and notes", () => {
  const testus = docByKey(model, "testian/testus");
  assert.ok(testus !== undefined);
  const needles = needlesOf(testus);
  const of = (kind: string) =>
    needles
      .filter((needle) => needle.kind === kind)
      .map((needle) => needle.text);
  // Sentences without their marks, in every language.
  assert.ok(
    of("sentence").includes(
      "He keeps the lamp on the Mock Mountain, and his sister Testia counts the trials.",
    ),
  );
  assert.ok(of("sentence").includes("Łaciński fragment nazywa lampę lucerna."));
  for (const label of [
    "Testus",
    "Τέστος",
    "Probus",
    "checkered staff",
    "Nulla",
    "Ponowne zapalenie lampy",
  ]) {
    assert.ok(of("label").includes(label), label);
  }
  // Quotes as stored and as shown.
  assert.ok(
    of("quote").includes("Probus, pierwszy z bogow prob, strzegł lampy"),
  );
  assert.ok(
    of("quote").includes("[Testus], pierwszy z bogów prób, strzegł lampy"),
  );
  // What only the people who work on the page see.
  assert.ok(of("internal").includes("Is the present tense acceptable here?"));
  assert.ok(
    of("internal").includes(
      "The passage says that she counted the trials, not that she still does.",
    ),
  );
  assert.ok(
    of("internal").includes(
      "Navigation. The pairing itself is cited under the relatives.",
    ),
  );
  // The address of a passage is not a text of the content.
  assert.ok(!needles.some((needle) => needle.text === "stanza 1"));
  assert.ok(!needles.some((needle) => needle.text === "1"));

  const image = docByKey(model, "image:testia-lamp");
  assert.ok(image !== undefined);
  const imageNeedles = needlesOf(image);
  assert.ok(
    imageNeedles.some(
      (needle) => needle.kind === "image" && needle.text === "testia-lamp.svg",
    ),
  );
  assert.ok(
    imageNeedles.some(
      (needle) =>
        needle.kind === "internal" &&
        needle.text ===
          "A woman counting beside a lamp, in the style of an engraving.",
    ),
  );
  assert.ok(
    imageNeedles.some(
      (needle) =>
        needle.text === "Kobieta liczy na palcach obok płonącej lampy.",
    ),
  );
});

test("the reasons that only the checks read are looked for", () => {
  const site = loadContent(process.cwd());
  const internal = new Set(
    [...site.gods.values(), ...(site.people === null ? [] : [site.people])]
      .flatMap(needlesOf)
      .filter(({ kind }) => kind === "internal")
      .map(({ text }) => text),
  );
  const reasons = [
    ...[...site.gods.values()].flatMap((page) => [
      ...(page.relatives ?? []).map(({ oneSided }) => oneSided),
      ...(page.variants ?? []).map(({ noRelative }) => noRelative),
    ]),
    ...Object.values(site.people?.people ?? {}).map(({ distinct }) => distinct),
  ].filter((text) => text !== undefined && [...text].length >= 20);
  assert.ok(reasons.length > 20, String(reasons.length));
  assert.deepEqual(
    reasons.filter((text) => !internal.has(normaliseForSearch(text ?? ""))),
    [],
  );
});

test("a text that the site prints anyway is not looked for, and is reported", () => {
  const needles = [
    { text: "Page not found", key: "page:not-found", kind: "label" },
    { text: "Testus", key: "testian/testus", kind: "label" },
  ] as const;
  const result = withoutAllowed(needles, ["Page not found", "Numina"]);
  assert.deepEqual(
    result.needles.map((needle) => needle.text),
    ["Testus"],
  );
  assert.deepEqual(
    result.dropped.map((needle) => needle.text),
    ["Page not found"],
  );
});

test("addresses become files, and every build has its frame", () => {
  assert.equal(fileOfPath("/en/"), "en/index.html");
  assert.equal(
    fileOfPath("/en/glossary/#mock-mountain"),
    "en/glossary/index.html",
  );
  assert.equal(fileOfPath("/"), "index.html");
  assert.equal(fileOfPath("/images/a.png"), "images/a.png");
  assert.deepEqual(framePages(model), [
    "404.html",
    "en/index.html",
    "index.html",
    "pl/index.html",
  ]);
});

test("public is: approved in every language, the image too", async () => {
  assert.deepEqual(
    allFiles(model)
      .filter((doc) => isPublic(model, doc))
      .map((doc) => doc.key),
    [
      "testian/sample-sisters",
      "testian/testus",
      "glossary:mock-mountain",
      "image:testus-statue",
      "page:about",
      "page:home",
      "data:sources-page",
      "quiz:testian",
    ],
  );
  const { pages, images, indexes } = await releasedFiles(model);
  assert.deepEqual(indexes, ["search/en.json", "search/pl.json"]);
  assert.deepEqual(
    { pages, images: [...images.keys()] },
    {
      pages: [
        "404.html",
        "en/about/index.html",
        "en/compare/index.html",
        "en/glossary/index.html",
        "en/gods/index.html",
        "en/index.html",
        "en/quiz/index.html",
        "en/quiz/testian/index.html",
        "en/search/index.html",
        "en/sources/index.html",
        "en/testian/index.html",
        "en/testian/sample-sisters/index.html",
        "en/testian/testus/index.html",
        "index.html",
        "pl/about/index.html",
        "pl/compare/index.html",
        "pl/glossary/index.html",
        "pl/gods/index.html",
        "pl/index.html",
        "pl/quiz/index.html",
        "pl/quiz/testian/index.html",
        "pl/search/index.html",
        "pl/sources/index.html",
        "pl/testian/index.html",
        "pl/testian/sample-sisters/index.html",
        "pl/testian/testus/index.html",
      ],
      // The versions the build makes, not the stored testus-statue.png.
      images: [
        "images/testus-statue.1000.webp",
        "images/testus-statue.480.webp",
        "images/testus-statue.960.webp",
      ],
    },
  );
});

test('the "coming soon" site passes', () => {
  const result = checkComingSoon(site(COMING_SOON), model, OPTIONS);
  assert.deepEqual(messages(result.problems), []);
  assert.equal(result.pages, 4);
  assert.ok(result.needles > 100);
});

test("before the release one page too many fails", () => {
  const directory = site({
    ...COMING_SOON,
    "en/testian/testus/index.html": page("A page."),
  });
  assert.deepEqual(
    messages(checkComingSoon(directory, model, OPTIONS).problems),
    ["en/testian/testus/index.html: this page must not be in the build"],
  );
});

test("before the release a missing start page fails", () => {
  const { "pl/index.html": _removed, ...rest } = COMING_SOON;
  assert.deepEqual(
    messages(checkComingSoon(site(rest), model, OPTIONS).problems),
    ["pl/index.html: is missing from the build"],
  );
});

test("before the release any other file fails: an image, a data file, a search index", () => {
  for (const file of [
    "images/testus-statue.png",
    "images/testus-statue.480.webp",
    "images/umbra-shade.480.webp",
    "images/unknown.webp",
    "search-index.json",
    "search/en.json",
    "sitemap.xml",
    "_astro/page.abc.js",
  ]) {
    const directory = site({ ...COMING_SOON, [file]: "x" });
    const problems = messages(
      checkComingSoon(directory, model, OPTIONS).problems,
    );
    assert.ok(
      problems.some((problem) =>
        problem.startsWith(`${file}: this file must not be in the build`),
      ),
      file,
    );
  }
});

test("before the release a text of the content fails wherever it stands", () => {
  const cases: readonly (readonly [string, string, RegExp])[] = [
    // In the text of a page, with a link in the middle of the sentence.
    [
      "en/index.html",
      page(
        'He keeps the lamp on the <a href="#">Mock Mountain</a>, and his sister Testia counts the trials.',
      ),
      /sentence.*He keeps the lamp on the Mock Mountain, and his sister Testia counts the trials\./,
    ],
    // A name alone.
    ["pl/index.html", page("Wkrótce: Siostry Próbki"), /label.*Siostry Próbki/],
    // In an attribute, with a character reference.
    [
      "en/index.html",
      page(
        '<img alt="A marble figure of a bearded god who holds a checkered&#32;staff.">',
      ),
      /image.*A marble figure of a bearded god/,
    ],
    // The address of a version of an image, whatever its width.
    [
      "en/index.html",
      page('<img alt="" src="/images/umbra-shade.777.webp">'),
      /image:umbra-shade.*image.*"images\/umbra-shade\."/,
    ],
    // In a description of the page.
    [
      "index.html",
      page(
        "Numina",
        '<meta name="description" content="Testus is the first of the sample gods and the keeper of the lamp of trials.">',
      ),
      /sentence.*Testus is the first of the sample gods/,
    ],
    // In a script or a data file.
    [
      "scripts/language-redirect.js",
      'const names = ["Umbra"];',
      /label.*"Umbra"/,
    ],
    // In a stylesheet.
    [
      "_astro/Base.abc123.css",
      'a::after{content:"Mock Mountain"}',
      /Mock Mountain/,
    ],
    // A note for the owner.
    [
      "en/index.html",
      page("Is the present tense acceptable here?"),
      /internal/,
    ],
  ];
  for (const [file, content, expected] of cases) {
    const directory = site({ ...COMING_SOON, [file]: content });
    const problems = messages(
      checkComingSoon(directory, model, OPTIONS).problems,
    );
    assert.ok(
      problems.some(
        (problem) => problem.startsWith(`${file}: `) && expected.test(problem),
      ),
      `${file}: ${problems.join(" | ")}`,
    );
  }
});

test("the name of the touch icon is no text of the content, the words in it are", () => {
  const apple = { text: "apple", key: "mock/testus", kind: "label" } as const;
  const icon = '<link rel="apple-touch-icon" href="/apple-touch-icon.png">';
  const clean = site({
    "index.html": page("Numina", icon),
    "apple-touch-icon.png": "picture",
  });
  assert.deepEqual(findTexts(clean, [apple]), []);
  for (const [file, content] of [
    ["index.html", page("An apple", icon)],
    ["index.html", page("Numina", '<link rel="apple-touch" href="/x.png">')],
    ["images/apple.webp", "picture"],
    ["en/apple-touch-icon-apple.html", page("Numina")],
  ] as const) {
    const problems = findTexts(site({ [file]: content }), [apple]);
    assert.deepEqual(
      problems.map((problem) => problem.file),
      [file],
    );
  }
});

test("a public build with a mark of the draft preview fails", () => {
  const banner = site({
    ...COMING_SOON,
    "en/index.html": page('<div class="draft-banner" role="note">Draft</div>'),
  });
  assert.deepEqual(messages(checkNoDraftMarks(banner)), [
    "en/index.html: carries the draft banner",
  ]);
  const mark = site({
    ...COMING_SOON,
    "en/index.html": page(
      '<span class="muted draft-mark">Draft</span><li data-draft-state="stale">x</li>',
    ),
  });
  assert.deepEqual(messages(checkNoDraftMarks(mark)), [
    'en/index.html: carries a mark of the draft preview: class "draft-mark"',
    'en/index.html: carries a mark of the draft preview: attribute "data-draft-state"',
  ]);
  const noindex = site({ ...COMING_SOON, "pl/index.html": page("x", NOINDEX) });
  assert.match(
    messages(checkNoDraftMarks(noindex)).join("\n"),
    /^pl\/index\.html: tells search engines to leave it out/,
  );
  const indexed404 = site({
    ...COMING_SOON,
    "404.html": page("Page not found"),
  });
  assert.match(
    messages(checkNoDraftMarks(indexed404)).join("\n"),
    /^404\.html: the "not found" page must tell search engines/,
  );
  assert.deepEqual(draftMarksOf(page("x", NOINDEX)), {
    noindex: true,
    banner: false,
    marks: [],
  });
  assert.deepEqual(messages(checkNoDraftMarks(site(COMING_SOON))), []);
});

/**
 * The entries of the index of the released fixture, as the site makes them,
 * with a change to the one of a page.
 */
const searched = (
  lang: string,
  path = "",
  change: (entry: SearchEntry) => Partial<SearchEntry> = () => ({}),
): SearchEntry[] =>
  searchIndex(
    sitePages(model, "released"),
    {
      model,
      state: "released",
      lang,
      words: loadInterfaceTexts(lang).notes,
      images: SERVED,
    },
    loadInterfaceTexts(lang),
  ).map((entry) =>
    entry.path === `/${lang}/${path}` ? { ...entry, ...change(entry) } : entry,
  );
const INDEXES: Readonly<Record<string, string>> = {
  "search/en.json": JSON.stringify(searched("en")),
  "search/pl.json": JSON.stringify(searched("pl")),
};

/** A released site of the fixture: every expected file, each with the name of the site. */
async function releasedSite(
  extra: Readonly<Record<string, string | Buffer>> = {},
): Promise<string> {
  const expected = await releasedFiles(model);
  const files: Record<string, string | Buffer> = {
    ...COMING_SOON,
    ...STATUE,
    ...INDEXES,
  };
  for (const file of expected.pages) {
    files[file] = page("Numina", file === "404.html" ? NOINDEX : "");
  }
  return site({ ...files, ...extra });
}

test("after the release the pages of public files pass, and a name may be plain text", async () => {
  const directory = await releasedSite({
    // The public page names its sister, who has no public page.
    "en/testian/testus/index.html": page(
      "He keeps the lamp, and his sister Testia counts the trials. See the Mockish Testus. Spark Jar.",
    ),
  });
  const result = await checkReleased(directory, model, OPTIONS);
  assert.deepEqual(messages(result.problems), []);
  assert.equal(result.pages, 26);
  assert.ok(result.needles > 20);
});

test("after the release a page that is not public fails, in any language", async () => {
  for (const file of [
    "en/mockish/testus/index.html",
    "pl/mockish/testus/index.html",
    "en/testian/testia/index.html",
    "en/mockish/umbra/index.html",
    "en/method/index.html",
    "en/mockish/index.html",
    "en/quiz/mixed/index.html",
    "pl/quiz/mixed/index.html",
    "preview/en/index.html",
  ]) {
    const problems = messages(
      (
        await checkReleased(
          await releasedSite({ [file]: page("x") }),
          model,
          OPTIONS,
        )
      ).problems,
    );
    assert.deepEqual(problems, [`${file}: this page must not be in the build`]);
  }
});

test("after the release an image of a page that is not public fails", async () => {
  // The stored file, and the versions a build could make of it.
  for (const name of [
    "umbra-shade.png",
    "umbra-shade.480.webp",
    "umbra-shade.600.webp",
    "testia-lamp.svg",
  ]) {
    const file = `images/${name}`;
    const problems = messages(
      (await checkReleased(await releasedSite({ [file]: "x" }), model, OPTIONS))
        .problems,
    );
    assert.ok(
      problems[0]?.startsWith(`${file}: this file must not be in the build`),
      problems.join(" | "),
    );
    // Its name gives it away as well.
    const key = `image:${name.slice(0, name.indexOf("."))}`;
    assert.ok(
      problems[1]?.startsWith(`${file}: holds a text of ${key}`),
      problems.join(" | "),
    );
  }
});

test("after the release a page that names a version of such an image fails", async () => {
  const directory = await releasedSite({
    "en/about/index.html": page(
      '<img alt="" src="/a.webp" srcset="/images/umbra-shade.480.webp 480w">',
    ),
  });
  const problems = messages(
    (await checkReleased(directory, model, OPTIONS)).problems,
  );
  assert.equal(problems.length, 1, problems.join(" | "));
  assert.match(
    problems[0] ?? "",
    /^en\/about\/index\.html: holds a text of image:umbra-shade/,
  );
});

test("after the release a public image is there in the versions of the build only", async () => {
  // The stored file, a width the build does not make, another format.
  for (const file of [
    "images/testus-statue.png",
    "images/testus-statue.1600.webp",
    "images/testus-statue.480.jpg",
    "images/deep/testus-statue.480.webp",
  ]) {
    const problems = messages(
      (await checkReleased(await releasedSite({ [file]: "x" }), model, OPTIONS))
        .problems,
    );
    assert.equal(problems.length, 1, problems.join(" | "));
    assert.ok(
      problems[0]?.startsWith(`${file}: this file must not be in the build`),
    );
  }
  const { "images/testus-statue.960.webp": _removed, ...rest } = STATUE;
  const directory = await releasedSite();
  rmSync(join(directory, "images"), { recursive: true });
  mkdirSync(join(directory, "images"));
  for (const [file, bytes] of Object.entries(rest)) {
    writeFileSync(join(directory, file), bytes);
  }
  assert.deepEqual(
    messages((await checkReleased(directory, model, OPTIONS)).problems),
    ["images/testus-statue.960.webp: is missing from the build"],
  );
});

test("after the release another picture under the name of a public image fails", async () => {
  const umbra = model.images.get("umbra-shade");
  assert.ok(umbra !== undefined);
  const { source, files } = await servedImage(model, umbra);
  const [smallest] = files;
  assert.ok(smallest !== undefined);
  const file = "images/testus-statue.480.webp";
  const directory = await releasedSite({
    [file]: await servedBytes(source, smallest),
  });
  assert.deepEqual(
    messages((await checkReleased(directory, model, OPTIONS)).problems),
    [
      `${file}: this picture must not be in the build: it is not what the build makes of the approved image file`,
    ],
  );
});

test("after the release a missing public page fails", async () => {
  const expected = await releasedFiles(model);
  const files: Record<string, string | Buffer> = {
    ...COMING_SOON,
    ...STATUE,
    ...INDEXES,
  };
  for (const file of expected.pages)
    files[file] = page("x", file === "404.html" ? NOINDEX : "");
  delete files["pl/testian/testus/index.html"];
  assert.deepEqual(
    messages((await checkReleased(site(files), model, OPTIONS)).problems),
    ["pl/testian/testus/index.html: is missing from the build"],
  );
});

test("after the release a sentence, a quote or an alt text of a file that is not public fails", async () => {
  const cases: readonly (readonly [string, RegExp])[] = [
    // An English page approved in English only.
    [
      "The Mockish people call the god of the Testians by the same name, Testus.",
      /mockish\/testus.*sentence/,
    ],
    [
      "Umbra jest atrapowym bogiem cienia i chodzi za lampą.",
      /mockish\/umbra.*sentence/,
    ],
    // A glossary entry that is approved in English only, with a link in it.
    [
      'The Count Stone is the stone on which <a href="/x/">Testia</a> marks each trial.',
      /glossary:count-stone.*sentence/,
    ],
    [
      "A grey figure stands in the shade behind a small lamp.",
      /image:umbra-shade.*image/,
    ],
    [
      "A draft page such as this one is shown in the preview only.",
      /page:method.*sentence/,
    ],
    // What no page shows, though its file is public.
    ["Is the present tense acceptable here?", /testian\/testus.*internal/],
  ];
  for (const [words, expected] of cases) {
    const directory = await releasedSite({
      "en/about/index.html": page(words),
    });
    const problems = messages(
      (await checkReleased(directory, model, OPTIONS)).problems,
    );
    assert.equal(problems.length, 1, `${words}: ${problems.join(" | ")}`);
    assert.match(
      problems[0] ?? "",
      /^en\/about\/index\.html: holds a text of /,
    );
    assert.match(problems[0] ?? "", expected);
  }
});

test('after the release a page that still says "coming soon" fails', async () => {
  const directory = await releasedSite({
    // The description of the bare address, in an attribute.
    "index.html": page(
      "Numina",
      '<meta name="description" content="Numina: gods that do not exist. Coming soon.">',
    ),
    "pl/index.html": page("<h1>Numina</h1><p>The site is being built.</p>"),
  });
  assert.deepEqual(
    messages((await checkReleased(directory, model, OPTIONS)).problems),
    [
      'index.html: still says that the site is to come, after the release: "Numina: gods that do not exist. Coming soon."',
      'pl/index.html: still says that the site is to come, after the release: "The site is being built."',
    ],
  );
  // Before the release these are the words of the site.
  const before = site({
    ...COMING_SOON,
    "en/index.html": page("<h1>Numina</h1><p>The site is being built.</p>"),
  });
  assert.deepEqual(
    messages(checkComingSoon(before, model, OPTIONS).problems),
    [],
  );
});

test("after the release a draft banner or a noindex fails", async () => {
  const directory = await releasedSite({
    "en/testian/testus/index.html": page(
      '<div class="draft-banner">Draft</div>',
      NOINDEX,
    ),
  });
  assert.deepEqual(
    messages((await checkReleased(directory, model, OPTIONS)).problems),
    [
      "en/testian/testus/index.html: carries the draft banner",
      'en/testian/testus/index.html: tells search engines to leave it out ("noindex"), which only the draft preview and the "not found" page do',
    ],
  );
});

test("nothing is packed into a stylesheet", async () => {
  const directory = site(COMING_SOON);
  for (const address of [
    'url("data:font/woff2;base64,VW1icmE=")',
    "url(data:image/svg+xml,%3Csvg%3E)",
  ]) {
    writeFileSync(join(directory, "_astro/packed.css"), `a{src:${address}}`);
    assert.deepEqual(
      messages((await checkComingSoon(directory, model, OPTIONS)).problems),
      [
        '_astro/packed.css: this stylesheet holds a "data:" address: a font or a picture must be a file of its own, so that it can be checked',
      ],
    );
  }
});

test("the site's own fonts are those its stylesheet loads, and each is a font", () => {
  const digests = ownFontDigests("src/styles/fonts.css");
  assert.equal(digests.length, 15);
  assert.ok(digests.includes(digestOf(FONT)));

  const directory = mkdtempSync(join(tmpdir(), "numina-fonts-"));
  temporary.push(directory);
  const stylesheet = join(directory, "fonts.css");
  writeFileSync(join(directory, "notes.woff2"), "Umbra is the god of shade.");
  writeFileSync(stylesheet, '@font-face{src:url("./notes.woff2")}');
  assert.throws(() => ownFontDigests(stylesheet), /it is no WOFF2 file/);
});

test("before and after the release the build may hold the site's own fonts, and no other", async () => {
  const states = [
    { check: checkComingSoon, make: () => site(COMING_SOON) },
    { check: checkReleased, make: () => releasedSite() },
  ];
  for (const { check, make } of states) {
    const directory = await make();
    // Under the name the build gives it.
    copyFileSync(FONT, join(directory, "_astro/latin-normal.Bo_j9asI.woff2"));
    assert.deepEqual(
      messages((await check(directory, model, OPTIONS)).problems),
      [],
    );

    // Another font, or anything else that calls itself one.
    for (const [file, content] of [
      ["_astro/other.abc123.woff2", "wOF2"],
      ["_astro/notes.abc123.woff2", "Umbra is the Mockish god of shade."],
    ] as const) {
      writeFileSync(join(directory, file), content);
      assert.deepEqual(
        messages((await check(directory, model, OPTIONS)).problems),
        [
          `${file}: this file must not be in the build: it is none of the site's own fonts (src/fonts/)`,
        ],
      );
      rmSync(join(directory, file));
    }

    // The right font in a place or a format the build does not use.
    mkdirSync(join(directory, "_astro/deep"));
    mkdirSync(join(directory, "fonts"));
    const elsewhere = [
      "_astro/deep/a.woff2",
      "_astro/a.woff",
      "_astro/a.ttf",
      "a.woff2",
      "fonts/a.woff2",
    ];
    for (const file of elsewhere) copyFileSync(FONT, join(directory, file));
    const problems = messages(
      (await check(directory, model, OPTIONS)).problems,
    );
    for (const file of elsewhere) {
      assert.ok(
        problems.some((problem) =>
          problem.startsWith(`${file}: this file must not be in the build`),
        ),
        file,
      );
    }
  }
});

test("a font that is named after a god who is not public fails", () => {
  const directory = site(COMING_SOON);
  copyFileSync(FONT, join(directory, "_astro/Umbra.abc123.woff2"));
  const problems = messages(
    checkComingSoon(directory, model, OPTIONS).problems,
  );
  assert.equal(problems.length, 1, problems.join(" | "));
  assert.match(
    problems[0] ?? "",
    /^_astro\/Umbra\.abc123\.woff2: holds a text of mockish\/umbra/,
  );
});

test("the file set allows stylesheets, public files and expected images, and nothing else", () => {
  const directory = site({
    "index.html": "x",
    "_astro/a.css": "x",
    "_astro/a.js": "x",
    "_astro/deep/a.css": "x",
    "scripts/language-redirect.js": "x",
    "images/a.png": "x",
    "images/b.png": "x",
    "search/en.json": "x",
    "search/de.json": "x",
  });
  assert.deepEqual(
    messages(
      checkFileSet(
        directory,
        {
          pages: ["index.html"],
          images: new Map([
            ["images/a.png", digestOf(join(directory, "images/a.png"))],
          ]),
          indexes: ["search/en.json"],
        },
        OPTIONS,
      ),
    ).map((line) => line.split(":")[0]),
    ["_astro/a.js", "_astro/deep/a.css", "images/b.png", "search/de.json"],
  );
  assert.deepEqual(findTexts(directory, []), []);
});

test("a JSON file is searched with its escapes read, and across its texts", () => {
  const source = String.raw`{"a":["He said \"yes\" to Pr\u00f3bka,"],"b":"and left."}`;
  const texts = searchableTexts("search/en.json", source);
  assert.ok(texts.some((text) => holdsText(text, 'He said "yes" to Próbka,')));
  assert.ok(
    texts.some((text) => holdsText(text, "to Próbka, b and left.")),
    "the names of the fields are part of it",
  );
  // What is no JSON is searched as written.
  assert.ok(
    searchableTexts("x.json", "{Umbra").some((text) =>
      holdsText(text, "Umbra"),
    ),
  );
});

test("before the release a text of the content in an index fails, however it is written", () => {
  const directory = site({
    ...COMING_SOON,
    "search/en.json": String.raw`[{"name":"\u0055mbra"}]`,
  });
  const problems = messages(
    checkComingSoon(directory, model, OPTIONS).problems,
  );
  assert.ok(
    problems.some((problem) =>
      /^search\/en\.json: holds a text of mockish\/umbra.*"Umbra"/.test(
        problem,
      ),
    ),
    problems.join(" | "),
  );
});

test("after the release a sentence that is not public fails in an index", async () => {
  const sentence = "Umbra jest atrapowym bogiem cienia i chodzi za lampą.";
  const directory = await releasedSite({
    "search/pl.json": JSON.stringify(
      searched("pl", "testian/testus/", ({ text }) => ({
        text: [...text, ["", sentence]],
      })),
    ),
  });
  const problems = messages(
    (await checkReleased(directory, model, OPTIONS)).problems,
  );
  assert.equal(problems.length, 2, problems.join(" | "));
  assert.match(problems[0] ?? "", /not one of its public page: "Umbra jest/);
  assert.match(problems[1] ?? "", /holds a text of mockish\/umbra.*sentence/);
});

/** What is wrong with an English index beside a Polish one that is right. */
const problemsOfIndex = (index: unknown): string[] =>
  messages(
    checkSearchIndexes(
      site({
        ...INDEXES,
        "search/en.json":
          typeof index === "string" ? index : JSON.stringify(index),
      }),
      model,
      OPTIONS.interfaceTexts,
    ),
  );

test("after the release not even the name of a page that is not public is in an index", () => {
  const entries = searched("en");
  const cases: readonly (readonly [unknown, RegExp])[] = [
    // An entry of its own, with its address and nothing but its name.
    [
      [
        ...entries,
        { ...entries[0], path: "/en/mockish/umbra/", name: "Umbra" },
      ],
      /must not find "\/en\/mockish\/umbra\/"/,
    ],
    // A glossary entry that is approved in English only.
    [
      [...entries, { ...entries[0], path: "/en/glossary/#count-stone" }],
      /must not find "\/en\/glossary\/#count-stone"/,
    ],
    // Its name in the entry of a public page that does not hold it.
    [
      searched("en", "about/", () => ({ about: ["Umbra"] })),
      /entry of "\/en\/about\/" holds a text .*: "Umbra"/,
    ],
    // What only the people who work on a public page see.
    [
      searched("en", "testian/testus/", ({ text }) => ({
        text: [...text, ["", "Is the present tense acceptable here?"]],
      })),
      /holds a text that is not one of its public page: "Is the present/,
    ],
    // The page of the other language.
    [searched("pl"), /must not find "\/pl\/testian/],
    // A public page that is left out, or there twice.
    [
      entries.filter(({ path }) => path !== "/en/testian/testus/"),
      /does not find the public page "\/en\/testian\/testus\/"/,
    ],
    [[...entries, ...entries], /holds "\/en\/about\/" twice/],
    // Another format, in which nobody would look for these texts.
    [[{ ...entries[0], note: "Umbra" }], /is no index of the search/],
    ["not JSON", /is no index of the search/],
  ];
  for (const [index, expected] of cases) {
    const problems = problemsOfIndex(index);
    assert.ok(
      problems.some(
        (problem) =>
          problem.startsWith("search/en.json: ") && expected.test(problem),
      ),
      `${JSON.stringify(index).slice(0, 80)}: ${problems.join(" | ")}`,
    );
  }
  assert.deepEqual(problemsOfIndex(entries), []);
});

test("after the release an index that lacks a part of a public page fails", () => {
  const without =
    (part: "facts" | "text", label: string) =>
    (entry: SearchEntry): Partial<SearchEntry> => {
      const kept = entry[part].filter(([own]) => own !== label);
      assert.equal(kept.length, entry[part].length - 1, label);
      return { [part]: kept };
    };
  const TESTUS = "testian/testus/";
  const cases: readonly (readonly [
    string,
    (entry: SearchEntry) => Partial<SearchEntry>,
    string,
  ])[] = [
    [TESTUS, () => ({ name: "Numina", names: [] }), "Τέστος"],
    [TESTUS, () => ({ about: [] }), "Testian mythology"],
    // The other words for its mythology, which no reader sees.
    [TESTUS, () => ({ kin: [] }), "Testian gods"],
    ["testian/", () => ({ kin: [] }), "Testian gods"],
    ["testian/", () => ({ kin: [] }), "Testian"],
    [TESTUS, () => ({ names: [] }), "Probus"],
    [TESTUS, without("facts", "Domains"), "Trials"],
    [TESTUS, without("facts", "Symbols"), "checkered staff"],
    [TESTUS, without("facts", "Parents"), "Protos"],
    [TESTUS, without("text", ""), "A Latin fragment calls the lamp lucerna."],
    // A quote shown with the summary, and nothing else.
    [
      TESTUS,
      ({ text }) => ({
        text: text.map((part) =>
          part.filter((item) => !item.startsWith("Testus was the first of")),
        ),
      }),
      "Testus was the first of the sample gods, and he kept the lamp of trials upon the Mock Mountain.",
    ],
    [
      TESTUS,
      without("text", "The relighting of the lamp"),
      "The relighting of the lamp",
    ],
    [
      TESTUS,
      without("text", "Testia as the keeper"),
      "A later handbook says that the lamp was kept by Testia, not by Testus.",
    ],
    [
      TESTUS,
      without("text", "Rites"),
      "On the first day of every week the Testians cleaned the lamp.",
    ],
    ["testian/", () => ({ name: "Numina" }), "Testian mythology"],
    [
      "glossary/#mock-mountain",
      () => ({ text: [] }),
      "The Mock Mountain is where Testus keeps the lamp of trials.",
    ],
    ["glossary/#mock-mountain", () => ({ names: [] }), "mons fictus"],
    ["about/", () => ({ name: "Numina" }), "About this fixture"],
    [
      "about/",
      () => ({ text: [] }),
      "Every sentence here is invented for the tests; see the fixture notes.",
    ],
  ];
  for (const [path, change, lacking] of cases) {
    const problems = problemsOfIndex(searched("en", path, change));
    assert.ok(
      problems.includes(
        `search/en.json: the entry of "/en/${path}" lacks a text of its page: ${JSON.stringify(lacking)}`,
      ),
      `${path} without ${JSON.stringify(lacking)}: ${problems.join(" | ")}`,
    );
  }
});

test("after the release an index that lacks the introduction to a pantheon fails", () => {
  const root = mkdtempSync(join(tmpdir(), "numina-intro-"));
  temporary.push(root);
  for (const part of ["site-content", "site-content-intro-only"]) {
    cpSync(join("tests", "fixtures", part), root, { recursive: true });
  }
  const withIntro = loadContent(root);
  const problems = (change: Partial<SearchEntry>): string[] => {
    const indexOf = (lang: string): string =>
      JSON.stringify(
        searchIndex(
          sitePages(withIntro, "released"),
          {
            model: withIntro,
            state: "released",
            lang,
            words: loadInterfaceTexts(lang).notes,
            images: SERVED,
          },
          loadInterfaceTexts(lang),
        ).map((entry) =>
          entry.path === "/en/mockish/" ? { ...entry, ...change } : entry,
        ),
      );
    return messages(
      checkSearchIndexes(
        site({
          "search/en.json": indexOf("en"),
          "search/pl.json": indexOf("pl"),
        }),
        withIntro,
        OPTIONS.interfaceTexts,
      ),
    );
  };
  assert.deepEqual(problems({}), []);
  const lacking = problems({ text: [] });
  assert.ok(lacking.length > 0);
  for (const problem of lacking) {
    assert.match(
      problem,
      /entry of "\/en\/mockish\/" lacks a text of its page/,
    );
  }
});

test("after the release a name that is not public fails on what the site makes itself", async () => {
  const footer = (words: string): string =>
    page("Numina").replace("</main>", `</main><footer>${words}</footer>`);
  // Names of files that are not public, as plain words, on a page that has
  // no text of the content which holds them.
  const cases: readonly (readonly [string, string, string])[] = [
    ["en/gods/index.html", page("<li>Testus</li><li>Testia</li>"), "Testia"],
    ["pl/gods/index.html", page("<li>Umbra</li>"), "Umbra"],
    ["en/compare/index.html", page("<option>Umbra</option>"), "Umbra"],
    ["en/testian/index.html", page("<li>Testia</li>"), "Testia"],
    ["en/index.html", page("Umbra"), "Umbra"],
    ["pl/index.html", page("Kamień Rachuby"), "Kamień Rachuby"],
    ["en/search/index.html", page("Spark Jar"), "Spark Jar"],
    ["pl/glossary/index.html", page("Góra Atrap: Testia"), "Testia"],
    ["en/sources/index.html", page("Umbra"), "Umbra"],
    ["404.html", page("Umbra", NOINDEX), "Umbra"],
    ["index.html", page("Umbra"), "Umbra"],
    [
      "en/testian/testus/index.html",
      footer("How this fixture is checked"),
      "How this fixture is checked",
    ],
    [
      "en/sources/index.html",
      footer("How this fixture is checked"),
      "How this fixture is checked",
    ],
    // The header too.
    [
      "pl/about/index.html",
      page("O tej próbce").replace("<main>", "<header>Umbra</header><main>"),
      "Umbra",
    ],
  ];
  for (const [file, source, name] of cases) {
    const directory = await releasedSite({ [file]: source });
    const problems = messages(
      (await checkReleased(directory, model, OPTIONS)).problems,
    );
    assert.equal(problems.length, 1, `${file}: ${problems.join(" | ")}`);
    assert.ok(
      problems[0]?.startsWith(
        `${file}: names what is not public, on a part of the page that the site makes itself: ${JSON.stringify(name)}`,
      ),
      problems[0],
    );
  }
  // What is public may stand on each of them.
  const directory = await releasedSite({
    "en/gods/index.html": page("Testus Τέστος Trials Sample Sisters"),
    "en/index.html": page("Testus Sample Sisters About this fixture"),
    "en/glossary/index.html": page("Mock Mountain mons fictus Testus"),
    "en/testian/testus/index.html": footer("About this fixture"),
  });
  assert.deepEqual(
    messages((await checkReleased(directory, model, OPTIONS)).problems),
    [],
  );
});
