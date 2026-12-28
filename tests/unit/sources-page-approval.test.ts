// The Sources page is checked and approved like a plain page, under the key
// `data:sources-page`: what its fingerprint covers, the tools that record a
// stamp and an approval, and that the public site has the page only when it
// is approved in every language. On copies of the fixture site of
// tests/fixtures/, whose books, stamps and approvals are test data.
import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import { sitePages } from "../../src/lib/pages.ts";
import { sourcesPageView } from "../../src/lib/views.ts";
import type { ViewOptions } from "../../src/lib/views.ts";
import { visibility } from "../../src/lib/visibility.ts";
import { checkReleased } from "../../tools/check/built-site.ts";
import { publicCheckOptions } from "../../tools/check/public-build.ts";
import { checkSourcesPage } from "../../tools/check/sources-page.ts";
import { main as approve } from "../../tools/content/approve.ts";
import { main as check } from "../../tools/content/check.ts";
import { main as reviewSheet } from "../../tools/content/review-sheet.ts";
import { main as stamp } from "../../tools/content/stamp.ts";
import {
  approvalState,
  docByKey,
  fingerprint,
  formatProblem,
  loadContent,
  resolveRef,
} from "../../tools/lib/content.ts";
import type { ContentFile, ContentModel } from "../../tools/lib/content.ts";

const KEY = "data:sources-page";
const DATA = "content/data/sources-page.yaml";
const LIST = "docs/SOURCES.md";
const FIXTURE = join(process.cwd(), "tests", "fixtures", "site-content");
const LANGUAGES = ["en", "pl"];

const temporary: string[] = [];
after(() => {
  for (const directory of temporary) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function folder(): string {
  const directory = mkdtempSync(join(tmpdir(), "numina-sources-page-"));
  temporary.push(directory);
  return directory;
}

function copy(): string {
  const root = folder();
  cpSync(FIXTURE, root, { recursive: true });
  return root;
}

function edit(root: string, file: string, from: string, to: string): void {
  const path = join(root, file);
  const before = readFileSync(path, "utf8");
  assert.ok(before.includes(from), `${file} does not hold ${from}`);
  writeFileSync(path, before.replace(from, to));
}

/** The fixture without the stamps and approvals of the page. */
function unapproved(): string {
  const root = copy();
  const path = join(root, DATA);
  const text = readFileSync(path, "utf8");
  const cut = text.replace(/\nchecked:\n[^]*$/, "\n");
  assert.notEqual(cut, text);
  writeFileSync(path, cut);
  return root;
}

function pageOf(model: ContentModel): ContentFile {
  assert.deepEqual(model.problems.map(formatProblem), []);
  const doc = docByKey(model, KEY);
  assert.ok(doc !== undefined);
  return doc;
}

const quiet = (): void => undefined;

test("its fingerprint covers what a reader sees, in SOURCES.md and the labels too", () => {
  const before = pageOf(loadContent(FIXTURE));
  /** File, from, to, and the languages whose readers see the change. */
  const cases: readonly (readonly [string, string, string, string[]])[] = [
    [DATA, "en: Sources,", "en: Books,", ["en"]],
    [DATA, "pl: Źródła }", "pl: Książki }", ["pl"]],
    [DATA, "Every sentence of", "No sentence of", ["en"]],
    [DATA, "Każde zdanie próbki", "Żadne zdanie próbki", ["pl"]],
    [DATA, "is a lamp.", "is no lamp.", ["en"]],
    [DATA, "This basis has", "No basis has", ["en"]],
    [DATA, "died: 1902", "died: 1903", ["en", "pl"]],
    [DATA, "pl: angielski", "pl: angielska", ["pl"]],
    [DATA, 'i *Lampy*"\n', 'oraz *Lampy*"\n', ["pl"]],
    // SOURCES.md: a name, and the address of a scan.
    [LIST, "A. Translator (1900)", "A. Translater (1900)", ["en", "pl"]],
    [LIST, "details/handbook00mock", "details/handbook01mock", ["en", "pl"]],
    ["content/data/source-groups.yaml", "Later hand", "Last hand", ["en"]],
    ["content/data/pantheons.yaml", "pl: atrapowy", "pl: atrapny", ["pl"]],
  ];
  for (const [file, from, to, changed] of cases) {
    const root = copy();
    edit(root, file, from, to);
    const model = loadContent(root);
    const doc = pageOf(model);
    assert.deepEqual(
      LANGUAGES.filter(
        (lang) => fingerprint(doc, lang) !== fingerprint(before, lang),
      ),
      changed,
      `${from} → ${to}`,
    );
    for (const lang of changed) {
      assert.equal(approvalState(model, doc, lang), "stale", from);
    }
  }
});

test("a comment, a flag, a stamp or an approval is no part of what is read", () => {
  const before = pageOf(loadContent(FIXTURE));
  const root = unapproved();
  edit(
    root,
    DATA,
    "writtenIn: en\n",
    "# A comment.\nwrittenIn: en\nflags:\n  - { note: Is it?, date: 2026-12-24, status: open }\n",
  );
  const doc = pageOf(loadContent(root));
  for (const lang of LANGUAGES) {
    assert.equal(fingerprint(doc, lang), fingerprint(before, lang));
  }
});

test("the tools stamp and approve it, in this order and not without a condition", async () => {
  const root = unapproved();
  const options = (lang: string): string[] => [
    KEY,
    lang,
    "--root",
    root,
    "--today",
    "2026-12-24",
  ];
  const said: string[] = [];
  const err = (line: string): void => {
    said.push(line);
  };
  assert.equal(await approve(options("en"), quiet, err), 1);
  assert.match(said.join("\n"), /no checker has stamped this text/);

  // An open flag stands against the stamp.
  const flag =
    "flags:\n  - note: Is the basis right?\n    date: 2026-12-24\n    status: open\n";
  edit(root, DATA, "writtenIn: en\n", `writtenIn: en\n${flag}`);
  said.length = 0;
  assert.equal(await stamp(options("en"), quiet, err), 1);
  assert.match(said.join("\n"), /open flag on the file/);
  edit(root, DATA, "status: open\n", "status: resolved\n    answer: Yes.\n");

  for (const lang of LANGUAGES) {
    assert.equal(await stamp(options(lang), quiet, assert.fail), 0);
    assert.equal(await approve(options(lang), quiet, assert.fail), 0);
  }
  const model = loadContent(root);
  const doc = pageOf(model);
  for (const lang of LANGUAGES) {
    assert.equal(approvalState(model, doc, lang), "approved");
    assert.equal(doc.approvals?.[lang]?.by, "checks");
  }

  // Its meaning turned round: the approval no longer counts.
  edit(root, DATA, "Every sentence of", "No sentence of");
  const turned = loadContent(root);
  assert.equal(approvalState(turned, pageOf(turned), "en"), "stale");
});

test("a stamp or an approval in a wrong form is a format problem", () => {
  const cases: readonly (readonly [string, string, RegExp])[] = [
    ["checked:\n  en:", "checked:\n  de:", /checked\.de: unknown language/],
    ["    by: checks\n", "", /approvals\.en\.by/],
    ["date: 2026-12-24", "date: 2026-02-31", /not a date of the calendar/],
  ];
  for (const [from, to, expected] of cases) {
    const root = copy();
    edit(root, DATA, from, to);
    assert.match(
      loadContent(root).problems.map(formatProblem).join("\n"),
      expected,
    );
  }
});

test("--release demands its approval, and --status lists it", async () => {
  for (const [root, approved] of [
    [copy(), true],
    [unapproved(), false],
  ] as const) {
    const lines: string[] = [];
    await check(
      ["--root", root, "--release", "--status", "--today", "2026-12-24"],
      (line) => lines.push(line),
      (line) => lines.push(line),
    );
    const report = lines.join("\n");
    const from = lines.findIndex((line) => line === DATA);
    const own =
      from < 0 ? [] : lines.slice(from + 1, from + 4).filter((l) => l !== "");
    assert.equal(
      own.some((line) => /error.*\[approval-missing\]/.test(line)),
      !approved,
      report,
    );
    const row = lines.find((line) => line.startsWith(KEY)) ?? "no row";
    assert.match(row, approved ? /ready|yes/ : /not approved/, report);
  }
});

test("the public site has the page only when it is approved in every language", () => {
  const link = (model: ContentModel, lang: string): string | null =>
    resolveRef(model, "page:sources", {
      lang,
      isVisible: visibility(model, "released"),
    })?.href ?? null;
  const sources = (model: ContentModel, state: "released" | "draft") =>
    sitePages(model, state)
      .filter((page) => page.kind === "sources")
      .map((page) => page.path);
  const both = ["/en/sources/", "/pl/sources/"];

  const good = loadContent(FIXTURE);
  assert.deepEqual(sources(good, "released"), both);
  assert.equal(link(good, "en"), "/en/sources/");

  // Approved in English only: not public in either language.
  const half = copy();
  const text = readFileSync(join(half, DATA), "utf8");
  const at = text.lastIndexOf("  pl:\n");
  assert.ok(at > text.indexOf("\napprovals:\n"));
  writeFileSync(join(half, DATA), text.slice(0, at));
  for (const root of [half, unapproved()]) {
    const model = loadContent(root);
    pageOf(model);
    assert.deepEqual(sources(model, "released"), []);
    assert.equal(link(model, "en"), null);
    assert.equal(link(model, "pl"), null);
    // The preview has it all the same.
    assert.deepEqual(sources(model, "draft"), both);
  }
});

test("the preview marks the page as a draft, and a public build does not print one", () => {
  const model = loadContent(unapproved());
  const page = model.sourcesPage;
  assert.ok(page !== null);
  const view = (state: ViewOptions["state"]) =>
    sourcesPageView(
      page,
      {
        model,
        state,
        lang: "pl",
        words: loadInterfaceTexts("pl").notes,
        images: new Map(),
      },
      { died: "zm. {year}" },
    );
  assert.deepEqual(
    view("draft").drafts.map(({ key, title, shortfalls }) => [
      key,
      title,
      shortfalls.map((item) => `${item.lang}:${item.state}`),
    ]),
    [[KEY, "Źródła", ["en:unapproved", "pl:unapproved"]]],
  );
  assert.equal(
    view("draft").groups[0]?.sources[0]?.translator,
    "A. Translator (zm. 1900)",
  );
  assert.throws(() => view("released"), /data:sources-page is not ready/);
});

// ---------------------------------------------------------------------------
// The guard of the public site

/** What the guard says of one page of a released site. */
async function leaksOn(
  model: ContentModel,
  file: string,
  words: string,
): Promise<string[]> {
  const directory = folder();
  mkdirSync(dirname(join(directory, file)), { recursive: true });
  writeFileSync(
    join(directory, file),
    `<!doctype html><html lang="en"><body><main><p>${words}</p></main></body></html>`,
  );
  return (
    await checkReleased(directory, model, publicCheckOptions(model))
  ).problems
    .filter((problem) => problem.file === file)
    .map((problem) => problem.message);
}

test("on a released site an unapproved page of the sources is a leak, an approved one is not", async () => {
  const words = [
    "This basis has words of its own.",
    "Są na liście ze względu na zmyślone granice 1902 i 1892.",
    "Śmierć do 1850 (granica: 1902), wydanie do 1840 (granica: 1892).",
  ];
  const good = loadContent(FIXTURE);
  const draft = loadContent(unapproved());
  for (const sentence of words) {
    assert.deepEqual(
      await leaksOn(good, "en/sources/index.html", sentence),
      [],
    );
    const leaks = await leaksOn(draft, "en/sources/index.html", sentence);
    assert.ok(
      leaks.some((leak) => leak.includes(KEY)),
      `${sentence}: ${leaks.join(" | ") || "nothing found"}`,
    );
    // The page itself must not be there, whatever it says.
    assert.ok(leaks.some((leak) => !leak.includes(KEY)));
    // Its texts are found on another page too.
    assert.ok(
      (await leaksOn(draft, "en/about/index.html", sentence)).some((leak) =>
        leak.includes(KEY),
      ),
    );
  }
});

test("the name of a book in a citation is no leak of the page of the sources", async () => {
  const draft = loadContent(unapproved());
  for (const words of [
    "M. Mock, <cite>Handbook of Invented Gods</cite>, chapter 1",
    "Testor, <cite>Próby</cite> i <cite>Lampy</cite>",
  ]) {
    assert.deepEqual(await leaksOn(draft, "en/glossary/index.html", words), []);
  }
});

test("a sentence of the public page is no leak of a draft that says the same", async () => {
  // page:method is a draft and holds this very sentence.
  const words =
    "Every sentence of the fixture rests on one of these invented books.";
  const model = loadContent(FIXTURE);
  assert.ok(
    readFileSync(join(FIXTURE, "content/pages/method.yaml"), "utf8").includes(
      words,
    ),
  );
  assert.deepEqual(await leaksOn(model, "en/sources/index.html", words), []);
  // With no public page that says it, it is the draft's alone.
  const without = { ...model, sourcesPage: null };
  assert.match(
    (await leaksOn(without, "en/about/index.html", words)).join("\n"),
    /page:method/,
  );
});

test("the check of the page asks for it in a preview and on a public site that may have it", () => {
  const died = { en: "died {year}", pl: "zm. {year}" };
  const good = loadContent(FIXTURE);
  const draft = loadContent(unapproved());
  const site = folder();
  assert.equal(checkSourcesPage(site, { model: good, died }).length, 2);
  assert.deepEqual(checkSourcesPage(site, { model: draft, died }), []);
  mkdirSync(join(site, "preview"));
  assert.equal(checkSourcesPage(site, { model: draft, died }).length, 2);
});

test("its review sheets show every text a reader sees", () => {
  const out = folder();
  for (const lang of LANGUAGES) {
    assert.equal(
      reviewSheet(
        [KEY, "--lang", lang, "--root", FIXTURE, "--out", out],
        quiet,
        assert.fail,
      ),
      0,
    );
    const sheet = readFileSync(
      join(out, "data", `sources-page.${lang}.md`),
      "utf8",
    );
    for (const text of {
      en: ["Later handbooks", "invented limits 1902 and 1892", "words of its"],
      pl: ["Późniejsze opracowania", "granice 1902 i 1892", "ma własne słowa"],
    }[lang] ?? []) {
      assert.ok(sheet.includes(text), `${lang}: ${text}\n${sheet}`);
    }
  }
});
