// Readiness (tools/lib/content-rules-readiness.ts) and the command-line tool
// tools/content/check.ts, on the invented content of
// tests/unit/fixtures/content/sample.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { main, parseArguments } from "../../tools/content/check.ts";
import {
  allFiles,
  approvalState,
  checkFingerprint,
  checkState,
  citables,
  docByKey,
  fingerprint,
  isApproved,
  isPublishable,
  loadContent,
} from "../../tools/lib/content.ts";
import type { ContentModel } from "../../tools/lib/content.ts";
import {
  libraryFromRoot,
  readiness,
  readinessOfAll,
  runContentRules,
  splitMatches,
  statusTable,
  memoryLibrary,
} from "../../tools/lib/content-rules.ts";
import type { Finding, Mode } from "../../tools/lib/content-rules.ts";
import { findQuote } from "../../tools/lib/library.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const SAMPLE = fileURLToPath(
  new URL("./fixtures/content/sample", import.meta.url),
);
const OVERLAYS = fileURLToPath(
  new URL("./fixtures/content-rules", import.meta.url),
);
const TOOL = fileURLToPath(
  new URL("../../tools/content/check.ts", import.meta.url),
);

const TESTUS = "content/gods/testian/testus.yaml";
const SISTERS = "content/gods/testian/sample-sisters.yaml";
const STATUE = "content/images/testus-statue.yaml";
const TODAY = "2026-12-23";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

function copyOfSample(overlay?: string): string {
  const root = mkdtempSync(join(tmpdir(), "content-check-test-"));
  temporary.push(root);
  cpSync(SAMPLE, root, { recursive: true });
  if (overlay !== undefined) {
    cpSync(join(OVERLAYS, overlay), root, { recursive: true });
  }
  return root;
}

function edit(root: string, file: string, change: (text: string) => string) {
  const path = join(root, file);
  writeFileSync(path, change(readFileSync(path, "utf8")));
}

function swap(from: string, to: string): (text: string) => string {
  return (text) => {
    assert.equal(
      text.split(from).length - 1,
      1,
      `expected exactly one ${JSON.stringify(from)}`,
    );
    return text.replace(from, () => to);
  };
}

/**
 * A copy of the sample that holds only what is finished: one page approved
 * in both languages, its image and the glossary entry it needs.
 */
function finishedRoot(): string {
  const root = copyOfSample();
  for (const file of [
    "content/gods/testian/testia.yaml",
    "content/gods/testian/sample-sisters.yaml",
    "content/gods/mockish/testus.yaml",
    "content/images/testia-lamp.yaml",
    "content/images/testia-lamp.svg",
  ]) {
    rmSync(join(root, file));
  }
  for (const name of readdirSync(join(root, "content/pages"))) {
    rmSync(join(root, "content/pages", name));
  }
  return root;
}

function check(
  root: string,
  mode: Mode = "draft",
): { model: ContentModel; findings: Finding[] } {
  const model = loadContent(root);
  const findings = runContentRules(model, {
    mode,
    library: libraryFromRoot(root),
    today: TODAY,
  });
  return { model, findings };
}

function states(model: ContentModel, findings: Finding[]): string[] {
  return readinessOfAll(model, findings).map(
    (row) =>
      `${row.key}: ${row.languages.map((language) => `${language.lang} ${language.state}`).join(", ")}`,
  );
}

async function run(...argv: string[]): Promise<{
  code: number;
  out: string[];
  err: string[];
}> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(
    argv,
    (line) => out.push(line),
    (line) => err.push(line),
  );
  return { code, out, err };
}

// ---------------------------------------------------------------------------
// Readiness

test("the state of every file of the sample, language by language", () => {
  const { model, findings } = check(SAMPLE);
  assert.deepEqual(states(model, findings), [
    "mockish/testus: en draft, pl draft",
    "testian/sample-sisters: en draft, pl draft",
    "testian/testia: en draft, pl not-written",
    "testian/testus: en ready, pl ready",
    "glossary:mock-mountain: en ready, pl ready",
    "image:testia-lamp: en draft, pl draft",
    "image:testus-statue: en ready, pl ready",
    "page:about: en draft, pl draft",
    "page:home: en draft, pl draft",
    "page:intro-testian: en draft, pl draft",
    "page:not-found: en draft, pl draft",
  ]);
  const testus = docByKey(model, "testian/testus");
  assert.ok(testus !== undefined);
  const ready = readiness(model, testus, findings);
  assert.equal(ready.ready, true);
  assert.equal(ready.templateComplete, true);
  assert.equal(ready.checksClean, true);
  assert.equal(ready.errors, 0);
  assert.deepEqual(ready.verdicts, {
    total: 15,
    current: 15,
    stale: 0,
    missing: 0,
    notSupported: 0,
  });
  assert.deepEqual(ready.languages[1], {
    lang: "pl",
    written: true,
    approval: "approved",
    approvedBy: "owner",
    imageApproved: true,
    publishable: true,
    state: "ready",
    blockers: [],
  });
  const testia = docByKey(model, "testian/testia");
  assert.ok(testia !== undefined);
  const draft = readiness(model, testia, findings);
  assert.equal(draft.ready, false);
  assert.equal(draft.templateComplete, false);
  assert.deepEqual(draft.languages[0]?.blockers, [
    "not approved",
    "template parts missing: image",
    "3 statements without a verdict",
  ]);
  assert.deepEqual(draft.languages[1]?.blockers, [
    "not written",
    "template parts missing: image",
    "3 statements without a verdict",
  ]);
  assert.equal(draft.languages[0]?.imageApproved, null);
});

test("a page is ready in a language only when its image is approved there", () => {
  const root = copyOfSample();
  edit(
    root,
    STATUE,
    swap(
      "  pl:\n    by: owner\n    date: 2026-12-23\n    fingerprint: sha256:71adf811eb54bc70a9f1d7339c744870bab1870522b7648f8fb29cd9cff5ad84\n",
      "",
    ),
  );
  const { model, findings } = check(root);
  const testus = docByKey(model, "testian/testus");
  assert.ok(testus !== undefined);
  const row = readiness(model, testus, findings);
  assert.equal(row.ready, false);
  assert.equal(row.languages[0]?.state, "ready");
  assert.deepEqual(row.languages[1], {
    lang: "pl",
    written: true,
    approval: "approved",
    approvedBy: "owner",
    imageApproved: false,
    publishable: false,
    state: "approved",
    blockers: ["the image is not approved"],
  });
});

test("a changed text is stale, and neither ready nor publishable", () => {
  const root = copyOfSample();
  edit(
    root,
    TESTUS,
    swap(
      "pl: Testus jest pierwszym z bogów prób",
      "pl: Testus jest drugim z bogów prób",
    ),
  );
  const { model, findings } = check(root);
  const testus = docByKey(model, "testian/testus");
  assert.ok(testus !== undefined);
  const row = readiness(model, testus, findings);
  assert.equal(row.languages[1]?.state, "stale");
  assert.equal(row.languages[1]?.publishable, false);
  assert.deepEqual(row.languages[1]?.blockers, [
    "the text changed after its approval",
    "1 error of the content rules",
  ]);
  // The error stands against the other language too: the file is not clean.
  assert.equal(row.languages[0]?.state, "approved");
  assert.equal(row.languages[0]?.publishable, true);
});

test("ready is stricter than publishable: a verdict that is not in order holds an approved page back", () => {
  // The loader's isPublishable asks for the approvals only, and a verdict is
  // no part of an approved text. So a verdict changed to "not-supported"
  // leaves the approvals valid and the page publishable, and still the page
  // is not ready.
  const root = copyOfSample();
  edit(root, TESTUS, swap("verdict: partly", "verdict: not-supported"));
  const { model, findings } = check(root);
  const testus = docByKey(model, "testian/testus");
  assert.ok(testus !== undefined);
  const row = readiness(model, testus, findings);
  assert.equal(row.checksClean, false);
  assert.equal(row.errors, 1);
  for (const language of row.languages) {
    assert.equal(language.approval, "approved");
    assert.equal(language.publishable, true);
    assert.equal(isPublishable(model, testus, language.lang), true);
    assert.equal(language.state, "approved");
    assert.deepEqual(language.blockers, [
      "1 statement not supported",
      "1 error of the content rules",
    ]);
  }
  assert.equal(row.ready, false);
  // Without the findings, readiness still sees the verdict.
  assert.deepEqual(readiness(model, testus).languages[0]?.blockers, [
    "1 statement not supported",
  ]);
});

// ---------------------------------------------------------------------------
// The evidence behind an approval. A page is approved in the
// language pages are drafted in claim by claim, against the quoted passages.
// Three ways to change such a passage under an approved claim, and what
// stops each.

/** The stored quote of the claim "m2" of Testus, which no page shows. */
const M2_QUOTE = "              - text: and the trials began anew.\n";
/**
 * Another passage of the same scan page of the same volume: the quote check
 * finds it, so nothing but the approval and the verdict can notice the swap.
 */
const M2_SWAPPED =
  "              - text: On the first day of every week the Testians cleaned the lamp.\n";

/** The verdict of a statement of Testus as the fixture stores it. */
function storedVerdict(ref: string): string {
  const testus = docByKey(loadContent(SAMPLE), "testian/testus");
  assert.ok(testus !== undefined);
  const citable = citables(testus).find((item) => item.ref === ref);
  assert.ok(citable !== undefined && citable.kind !== "name");
  const print = citable.item.check?.fingerprint;
  assert.ok(print !== undefined, `${ref} has a verdict`);
  return print;
}

function codesOf(findings: Finding[], file: string, severity: string) {
  return findings
    .filter((finding) => finding.file === file && finding.severity === severity)
    .map((finding) => `${finding.path} ${finding.code}`);
}

test("the evidence of an approved claim is swapped: the approval is stale", () => {
  const swaps: [string, (text: string) => string][] = [
    ["another passage of the same page", swap(M2_QUOTE, M2_SWAPPED)],
    [
      "another scan page",
      swap(
        `            passage: "2"\n            volume: testament-1\n            pages: [3]\n`,
        `            passage: "2"\n            volume: testament-1\n            pages: [2, 3]\n`,
      ),
    ],
    [
      "another volume",
      swap(
        `            passage: "2"\n            volume: testament-1\n`,
        `            passage: "2"\n            volume: ballad-1\n`,
      ),
    ],
  ];
  // Before the swap the page is approved and ready in every language.
  const before = check(SAMPLE);
  const approved = docByKey(before.model, "testian/testus");
  assert.ok(approved !== undefined);
  assert.equal(approvalState(before.model, approved, "en"), "approved");
  assert.equal(readiness(before.model, approved, before.findings).ready, true);
  for (const [what, change] of swaps) {
    const root = copyOfSample();
    edit(root, TESTUS, change);
    const { model, findings } = check(root);
    const testus = docByKey(model, "testian/testus");
    assert.ok(testus !== undefined);
    // The approval in the language of the claim review no longer stands …
    assert.equal(
      approvalState(model, testus, model.defaultLanguage),
      "stale",
      what,
    );
    assert.equal(
      isPublishable(model, testus, model.defaultLanguage),
      false,
      what,
    );
    const errors = codesOf(findings, TESTUS, "error");
    assert.ok(errors.includes("approvals.en approval-stale"), what);
    // … and the translation, which was approved after it, is held with it.
    assert.ok(errors.includes("approvals.pl approval-order"), what);
    const row = readiness(model, testus, findings);
    assert.equal(row.ready, false, what);
    assert.equal(row.languages[0]?.state, "stale", what);
    assert.equal(row.languages[1]?.state, "approved", what);
    // The text of the other language did not change: its fingerprint covers
    // language and name forms only.
    assert.equal(approvalState(model, testus, "pl"), "approved", what);
  }
});

test("a verdict is deleted from an approved file: an error, and the file is not ready", () => {
  for (const mode of ["draft", "release"] as const) {
    const root = copyOfSample();
    edit(
      root,
      TESTUS,
      swap(
        `${M2_QUOTE}        check:\n          verdict: supported\n          date: 2026-12-23\n          fingerprint: ${storedVerdict("m2")}\n`,
        M2_QUOTE,
      ),
    );
    const { model, findings } = check(root, mode);
    const testus = docByKey(model, "testian/testus");
    assert.ok(testus !== undefined);
    // A verdict is no part of the approved text: the approvals stand.
    assert.equal(approvalState(model, testus, "en"), "approved");
    assert.equal(approvalState(model, testus, "pl"), "approved");
    assert.deepEqual(codesOf(findings, TESTUS, "error"), [" verdict-missing"]);
    const row = readiness(model, testus, findings);
    assert.equal(row.ready, false);
    assert.equal(row.verdicts.missing, 1);
    for (const language of row.languages) {
      assert.equal(language.publishable, true);
      assert.equal(language.state, "approved");
      assert.deepEqual(language.blockers, [
        "1 statement without a verdict",
        "1 error of the content rules",
      ]);
    }
    // Without the findings, readiness still sees the missing verdict.
    assert.deepEqual(readiness(model, testus).languages[0]?.blockers, [
      "1 statement without a verdict",
    ]);
  }
});

test("the evidence is swapped and its stale verdict deleted: both are caught", () => {
  const root = copyOfSample();
  edit(
    root,
    TESTUS,
    swap(
      `${M2_QUOTE}        check:\n          verdict: supported\n          date: 2026-12-23\n          fingerprint: ${storedVerdict("m2")}\n`,
      M2_SWAPPED,
    ),
  );
  const { model, findings } = check(root);
  const testus = docByKey(model, "testian/testus");
  assert.ok(testus !== undefined);
  assert.equal(approvalState(model, testus, "en"), "stale");
  assert.deepEqual(codesOf(findings, TESTUS, "error"), [
    " verdict-missing",
    "approvals.en approval-stale",
    "approvals.pl approval-order",
  ]);
  assert.equal(readiness(model, testus, findings).ready, false);
});

test("the evidence is swapped and a fresh verdict recorded: the approval is still stale", () => {
  // What a new pre-check would do: it compares the claim with the new
  // passage and records its verdict. The verdict is then current and the
  // quote is found, so no rule about verdicts or quotes has anything to say.
  // A verdict does not renew an approval: it is given anew.
  const root = copyOfSample();
  edit(root, TESTUS, swap(M2_QUOTE, M2_SWAPPED));
  const swapped = loadContent(root);
  const page = docByKey(swapped, "testian/testus");
  assert.ok(page !== undefined);
  const m2 = citables(page).find((item) => item.ref === "m2");
  assert.ok(m2 !== undefined);
  assert.equal(checkState(swapped, m2), "stale");
  const fresh = checkFingerprint(m2, swapped.defaultLanguage);
  edit(root, TESTUS, swap(storedVerdict("m2"), fresh));

  const { model, findings } = check(root);
  const testus = docByKey(model, "testian/testus");
  assert.ok(testus !== undefined);
  const again = citables(testus).find((item) => item.ref === "m2");
  assert.ok(again !== undefined);
  assert.equal(checkState(model, again), "current");
  const row = readiness(model, testus, findings);
  assert.deepEqual(row.verdicts, {
    total: 15,
    current: 15,
    stale: 0,
    missing: 0,
    notSupported: 0,
  });
  assert.equal(row.checksClean, true);
  // And still the approval is stale, and the page is neither publishable in
  // the language of the claim review nor ready.
  assert.equal(approvalState(model, testus, "en"), "stale");
  assert.equal(isApproved(model, testus, "en"), false);
  assert.equal(isPublishable(model, testus, "en"), false);
  assert.deepEqual(codesOf(findings, TESTUS, "error"), [
    "approvals.en approval-stale",
    "approvals.pl approval-order",
  ]);
  assert.equal(row.ready, false);
  assert.equal(row.languages[0]?.state, "stale");
  assert.deepEqual(row.languages[0]?.blockers, [
    "the text or the evidence of its citations changed after its approval",
    "2 errors of the content rules",
  ]);
});

test("a page whose every statement has a current verdict is pre-checked in the drafted language", () => {
  const { model } = check(SAMPLE);
  const sisters = model.gods.get("testian/sample-sisters");
  assert.ok(sisters !== undefined);
  assert.equal(readiness(model, sisters).languages[0]?.state, "draft");
  for (const citable of citables(sisters)) {
    if (citable.kind === "name") continue;
    citable.item.check = {
      verdict: "supported",
      date: TODAY,
      fingerprint: checkFingerprint(citable, model.defaultLanguage),
    };
  }
  const row = readiness(model, sisters);
  assert.deepEqual(row.verdicts, {
    total: 4,
    current: 4,
    stale: 0,
    missing: 0,
    notSupported: 0,
  });
  assert.equal(row.languages[0]?.state, "pre-checked");
  // Verdicts are given on the drafted text; a translation is a draft until it is approved.
  assert.equal(row.languages[1]?.state, "draft");

  const first = citables(sisters).find((citable) => citable.ref === "s1");
  assert.ok(first !== undefined && first.kind === "claim");
  assert.ok(first.item.check !== undefined);
  first.item.check.verdict = "not-supported";
  const refused = readiness(model, sisters);
  assert.equal(refused.languages[0]?.state, "draft");
  assert.deepEqual(refused.languages[0]?.blockers, [
    "not approved",
    "1 statement not supported",
  ]);
});

test("whatever is ready is publishable, and never the other way round", () => {
  const roots = [SAMPLE, finishedRoot()];
  const broken = copyOfSample();
  edit(broken, TESTUS, swap("verdict: partly", "verdict: not-supported"));
  roots.push(broken);
  const imageless = copyOfSample();
  rmSync(join(imageless, STATUE));
  rmSync(join(imageless, "content/images/testus-statue.png"));
  edit(imageless, TESTUS, swap("image: testus-statue\n", ""));
  roots.push(imageless);
  let ready = 0;
  let held = 0;
  for (const root of roots) {
    for (const mode of ["draft", "release"] as const) {
      const { model, findings } = check(root, mode);
      for (const doc of allFiles(model)) {
        for (const language of readiness(model, doc, findings).languages) {
          assert.equal(
            language.publishable,
            isPublishable(model, doc, language.lang),
          );
          if (language.state === "ready") {
            ready += 1;
            assert.equal(language.publishable, true, doc.key);
            assert.deepEqual(language.blockers, []);
          } else {
            assert.ok(language.blockers.length > 0, doc.key);
            if (language.publishable) held += 1;
          }
        }
      }
    }
  }
  assert.ok(ready > 0, "some file is ready");
  assert.ok(held > 0, "some file is publishable and still not ready");
});

test("the status table lines its columns up and counts what is ready", () => {
  const { model, findings } = check(SAMPLE);
  const table = statusTable(model, readinessOfAll(model, findings));
  assert.deepEqual(table, [
    "file                    en     pl           against the release",
    "mockish/testus          draft  draft        not approved; 2 statements without a verdict",
    "testian/sample-sisters  draft  draft        not approved; 4 statements without a verdict",
    "testian/testia          draft  not-written  not approved; template parts missing: image; 3 statements without a verdict; not written",
    "testian/testus          ready  ready",
    "glossary:mock-mountain  ready  ready",
    "image:testia-lamp       draft  draft        not approved",
    "image:testus-statue     ready  ready",
    "page:about              draft  draft        not approved",
    "page:home               draft  draft        not approved",
    "page:intro-testian      draft  draft        not approved; 1 statement without a verdict",
    "page:not-found          draft  draft        not approved",
    "3 of 11 files ready for the release",
  ]);
});

// ---------------------------------------------------------------------------
// A quote across a page break

test("a split quote is accepted only at the foot of one page and the head of the next", () => {
  const library = memoryLibrary([
    {
      id: "book",
      sources: ["testament"],
      languages: ["en"],
      pages: [
        {
          index: 4,
          lang: "en",
          text: "THE LAMPS 43\nTestia stood by. When the lamp went out,\nTestus lit it again from",
        },
        {
          index: 5,
          lang: "en",
          text: "44 THE LAMPS\na green spark, and the trials began anew.\nTestia counted them.",
        },
      ],
    },
  ]);
  const volume = library.load("book");
  // Across the break, past the running head of the second page.
  assert.deepEqual(
    splitMatches(
      volume,
      "Testus lit it again from a green spark, and the trials began anew.",
    ),
    [[4, 5]],
  );
  // The break may fall after a punctuation mark.
  assert.deepEqual(
    splitMatches(volume, "Testus lit it again from a green spark,"),
    [[4, 5]],
  );
  // One word changed: not found.
  assert.deepEqual(
    splitMatches(
      volume,
      "Testus lit it again from a red spark, and the trials began anew.",
    ),
    [],
  );
  // The first part ends a word early: "from" is left out.
  assert.deepEqual(
    splitMatches(
      volume,
      "Testus lit it again a green spark, and the trials began anew.",
    ),
    [],
  );

  // A first word that only stands SOMEWHERE on the first page: neither the
  // search of the library nor the content rule takes that for a split.
  const far = memoryLibrary([
    {
      id: "book",
      sources: ["testament"],
      languages: ["en"],
      pages: [
        {
          index: 4,
          lang: "en",
          text: `Testia stood by the lamp.\n${"The trials went on and on. ".repeat(8)}\nSo it was told`,
        },
        { index: 5, lang: "en", text: "a green spark lit the lamp again." },
      ],
    },
  ]).load("book");
  const altered = "Testia a green spark lit the lamp again.";
  assert.deepEqual(findQuote(far, altered, { allowSplit: true }), []);
  assert.deepEqual(splitMatches(far, altered), []);
  assert.deepEqual(
    splitMatches(far, "So it was told a green spark lit the lamp again."),
    [[4, 5]],
  );
  // A part that would start or end inside a word is no part.
  assert.deepEqual(
    splitMatches(far, "told a green spark lit the lamp again."),
    [[4, 5]],
  );
  assert.deepEqual(
    splitMatches(far, "old a green spark lit the lamp again."),
    [],
  );
  assert.deepEqual(
    splitMatches(far, "So it was told a green spark lit the lam"),
    [],
  );
});

// ---------------------------------------------------------------------------
// The command-line tool

test("the content of the repository passes while it is written", async () => {
  const result = await run("--root", REPOSITORY);
  assert.deepEqual(result.err, []);
  assert.equal(result.code, 0);
  assert.match(
    result.out[result.out.length - 1] ?? "",
    /^content check \(draft mode\): [0-9]+ files?, 0 errors, [0-9]+ warnings?, [0-9]+ notes?: passed$/,
  );
});

test("the sample passes in draft mode, with its findings file by file", async () => {
  const result = await run("--root", SAMPLE, "--today", TODAY);
  assert.deepEqual(result.err, []);
  assert.equal(result.code, 0);
  assert.deepEqual(result.out.slice(0, 5), [
    "content/gods/mockish/testus.yaml",
    '  note :39 summary[1].exempt: "s2" has no citation, for the reason "Navigation to the page that tells the stories.": "For his stories see [[testian/testus|the Testian Testus]]." [exempt-listed]',
    "content/gods/testian/testia.yaml",
    '  note: not written in "pl" yet: every page exists in every language of the site (en, pl) [language-missing]',
    '  note: the page template lacks "image": fill each part, or list it in "notKnown" when the listed sources say nothing about it [template-missing]',
  ]);
  assert.deepEqual(result.out.slice(-3), [
    "warnings: 2",
    "notes: 12",
    "content check (draft mode): 11 files, 0 errors, 2 warnings, 12 notes: passed",
  ]);
});

test("a passage index whose checker cannot be loaded fails the check", async () => {
  // The root has a passage index, so its addresses are to be checked. If
  // the checker cannot be made, they were not, and that is not a pass.
  const root = mkdtempSync(join(tmpdir(), "content-check-test-"));
  temporary.push(root);
  cpSync(SAMPLE, root, { recursive: true });
  mkdirSync(join(root, "sources", "passages"), { recursive: true });
  writeFileSync(join(root, "sources", "passages", "schemes.json"), "{}");
  const run = async (...more: string[]) => {
    const out: string[] = [];
    const err: string[] = [];
    const code = await main(
      ["--root", root, "--today", TODAY, ...more],
      (line) => out.push(line),
      (line) => err.push(line),
      () => Promise.reject(new Error("the bridge is broken")),
    );
    return { code, out, err };
  };
  const text = await run();
  assert.equal(text.code, 1);
  assert.deepEqual(text.err, [
    "error: the passage index could not be loaded, so the addresses of citations were not checked (the bridge is broken)",
    "content check (draft mode): 11 files, 0 errors, 2 warnings, 12 notes: FAILED",
  ]);
  const json = await run("--json");
  assert.equal(json.code, 1);
  assert.deepEqual(
    (JSON.parse(json.out.join("\n")) as { failures: string[] }).failures,
    [
      "the passage index could not be loaded, so the addresses of citations were not checked (the bridge is broken)",
    ],
  );
});

test("a passage index that cannot be read fails every citation it was asked about", async () => {
  // The real bridge on a root whose schemes file is not one: each address
  // is an error of its own, in draft mode as well.
  const root = mkdtempSync(join(tmpdir(), "content-check-test-"));
  temporary.push(root);
  cpSync(SAMPLE, root, { recursive: true });
  mkdirSync(join(root, "sources", "passages"), { recursive: true });
  writeFileSync(join(root, "sources", "passages", "schemes.json"), "{}");
  const result = await run("--root", root, "--today", TODAY);
  assert.equal(result.code, 1);
  const failed = result.out.filter((line) =>
    line.endsWith("[passage-check-failed]"),
  );
  assert.ok(failed.length > 0);
  for (const line of failed) {
    assert.match(
      line,
      /^ {2}error .*: the check against the passage index failed, so nothing is known about this address: .*schemes\.json: expected an object with "format": 1 \[passage-check-failed\]$/,
    );
  }
});

test("the sample fails in release mode: files are unwritten and unapproved", async () => {
  const result = await run("--root", SAMPLE, "--release", "--today", TODAY);
  assert.equal(result.code, 1);
  assert.deepEqual(result.err, [
    "content check (release mode): 11 files, 10 errors, 6 warnings, 10 notes: FAILED",
  ]);
  assert.ok(result.out.includes("errors: 10"));
  assert.ok(
    result.out.includes(
      '  error: not written in "pl" yet: every page exists in every language of the site (en, pl) [language-missing]',
    ),
  );
  assert.ok(
    result.out.includes(
      '  error: not approved in "en" and "pl": for the release every file is approved in every language [approval-missing]',
    ),
  );
});

test("after the release a new draft does not fail the check, an unfinished approved file does", async () => {
  const flags = ["--after-release", "--today", TODAY];
  const drafts = await run("--root", SAMPLE, ...flags);
  assert.deepEqual(drafts.err, []);
  assert.equal(drafts.code, 0);
  assert.ok(
    drafts.out.some((line) =>
      /^ {2}note: not approved in "en" and "pl".*\[approval-missing\]$/.test(
        line,
      ),
    ),
  );
  assert.match(
    drafts.out.at(-1) ?? "",
    /^content check \(after-release mode\): 11 files, 0 errors, .*: passed$/,
  );

  // The same page with an approval in one language, while its translation is
  // still to come: the missing part of the template now counts, the missing
  // translation does not.
  const root = copyOfSample();
  const page = docByKey(loadContent(root), "testian/testia");
  assert.ok(page !== undefined);
  edit(
    root,
    page.sourceFile,
    (text) =>
      `${text}approvals:\n  en: { by: owner, date: "${TODAY}", fingerprint: "${fingerprint(page, "en")}" }\n`,
  );
  const result = await run("--root", root, "--json", ...flags);
  assert.equal(result.code, 1);
  const { findings } = JSON.parse(result.out.join("\n")) as {
    findings: Finding[];
  };
  const severity = (code: string) =>
    findings.find(
      (finding) => finding.code === code && finding.file === page.sourceFile,
    )?.severity;
  assert.equal(severity("template-missing"), "error");
  assert.equal(severity("language-missing"), "note");
  assert.equal(severity("approval-missing"), "note");

  assert.equal((await run("--release", "--after-release")).code, 2);
});

test("a root where everything is finished passes in release mode", async () => {
  const root = finishedRoot();
  const result = await run(
    "--root",
    root,
    "--release",
    "--status",
    "--today",
    TODAY,
  );
  assert.deepEqual(result.err, []);
  assert.equal(result.code, 0);
  assert.ok(result.out.includes("3 of 3 files ready for the release"));
  assert.equal(
    result.out[result.out.length - 1],
    "content check (release mode): 3 files, 0 errors, 2 warnings, 13 notes: passed",
  );
});

test("an altered quote fails the check, with the file, the line and the code", async () => {
  const root = copyOfSample();
  edit(
    root,
    SISTERS,
    swap(
      "three in number, sang when a trial passed",
      "four in number, sang when a trial passed",
    ),
  );
  const result = await run("--root", root, "--today", TODAY);
  assert.equal(result.code, 1);
  assert.deepEqual(result.err, [
    "content check (draft mode): 11 files, 1 error, 2 warnings, 12 notes: FAILED",
  ]);
  const at = result.out.indexOf(SISTERS);
  assert.ok(at >= 0);
  assert.equal(
    result.out[at + 1],
    '  error :57 summary[0].cites[0].quotes[0]: the quote "The Sample Sisters, four in number, sang when a trial passed" is not in the stored text of "testament-1" (cited: scan page 2); its first 3 of 11 words are on scan page 2 (printed 2); after "The Sample Sisters," the page reads "three in number, sang when a trial pass…" where the quote has "four in number, sang when a trial passed" [quote-not-found]',
  );
});

test("a problem of the format check fails the check before the rules run", async () => {
  const root = copyOfSample("planned");
  edit(
    root,
    SISTERS,
    swap(
      "volume: testament-1\n        pages: [2]\n        quotes:\n          - text: The Sample Sisters",
      "volume: testament-9\n        pages: [2]\n        quotes:\n          - text: The Sample Sisters",
    ),
  );
  const result = await run("--root", root, "--today", TODAY);
  assert.equal(result.code, 1);
  assert.deepEqual(result.out.slice(0, 4), [
    SISTERS,
    '  error :54 summary[0].cites[0].volume: unknown volume "testament-9" (the source library has: testament-1, testament-2, ballad-1, ballad-2, handbook-1, fragmenta-1) [format]',
    "content",
    "  note: the content rules were not run on 11 files: correct the problem of the format check first [rules-skipped]",
  ]);
});

test("--status prints the table of files and languages", async () => {
  const result = await run("--root", SAMPLE, "--status", "--today", TODAY);
  assert.equal(result.code, 0);
  const at = result.out.indexOf(
    "file                    en     pl           against the release",
  );
  assert.ok(at > 0);
  assert.equal(result.out[at - 1], "");
  assert.equal(result.out[at + 4], "testian/testus          ready  ready");
  assert.equal(result.out[at + 12], "3 of 11 files ready for the release");
});

test("--json prints one document with the findings, the counts and the status", async () => {
  const result = await run(
    "--root",
    SAMPLE,
    "--json",
    "--status",
    "--release",
    "--today",
    TODAY,
  );
  assert.equal(result.code, 1);
  assert.deepEqual(result.err, []);
  assert.equal(result.out.length, 1);
  const parsed = JSON.parse(result.out[0] ?? "") as {
    mode: string;
    files: number;
    count: Record<string, number>;
    findings: Finding[];
    status: { key: string; ready: boolean }[];
  };
  assert.equal(parsed.mode, "release");
  assert.equal(parsed.files, 11);
  assert.deepEqual(parsed.count, { error: 10, warning: 6, note: 10 });
  assert.equal(parsed.findings.length, 26);
  assert.deepEqual(
    parsed.findings.find((finding) => finding.code === "approval-missing"),
    {
      code: "approval-missing",
      severity: "error",
      file: "content/gods/mockish/testus.yaml",
      path: "",
      message:
        'not approved in "en" and "pl": for the release every file is approved in every language',
    },
  );
  assert.deepEqual(
    parsed.status.filter((row) => row.ready).map((row) => row.key),
    ["testian/testus", "glossary:mock-mountain", "image:testus-statue"],
  );
  const draft = await run("--root", SAMPLE, "--json", "--today", TODAY);
  assert.equal(draft.code, 0);
  assert.equal("status" in (JSON.parse(draft.out[0] ?? "") as object), false);
});

test("a root without a library reports every cited volume as unknown", async () => {
  const root = copyOfSample();
  rmSync(join(root, "sources"), { recursive: true });
  const result = await run("--root", root, "--today", TODAY);
  assert.equal(result.code, 1);
  assert.ok(
    result.out.some((line) =>
      line.endsWith(
        'unknown volume "testament-1": it is in neither the fetch plan nor the source library (known: none) [citation-volume-unknown]',
      ),
    ),
  );
  assert.ok(
    result.out.includes(
      "note: no source library found under this root: every cited volume is unknown",
    ),
  );
});

test("a fetch plan that cannot be read fails the check in one line", async () => {
  const root = copyOfSample();
  mkdirSync(join(root, "sources"), { recursive: true });
  writeFileSync(join(root, "sources/fetch-plan.json"), "{ not json");
  const result = await run("--root", root);
  assert.equal(result.code, 1);
  assert.equal(result.err.length, 1);
  assert.match(
    result.err[0] ?? "",
    /^the source library cannot be read: .*fetch-plan\.json: cannot be read as JSON/,
  );
});

test("mistakes in the arguments exit with 2", async () => {
  for (const argv of [
    ["--frobnicate"],
    ["--root"],
    ["--root", "--release"],
    ["--today", "tomorrow"],
    ["--today", "2026-99-99"],
  ]) {
    const result = await run(...argv);
    assert.equal(result.code, 2, argv.join(" "));
    assert.match(
      result.err[0] ?? "",
      /\nUsage:\n {2}node tools\/content\/check\.ts/,
    );
  }
  const empty = mkdtempSync(join(tmpdir(), "content-check-test-"));
  temporary.push(empty);
  const result = await run("--root", empty);
  assert.equal(result.code, 2);
  assert.match(result.err[0] ?? "", /has no content\/ folder/);
  assert.deepEqual(
    parseArguments([
      "--release",
      "--status",
      "--json",
      "--root",
      "x",
      "--today",
      TODAY,
    ]),
    {
      root: "x",
      mode: "release",
      status: true,
      json: true,
      today: TODAY,
    },
  );
  assert.equal(parseArguments([]).mode, "draft");
});

test("the tool runs as a script and sets the exit code", () => {
  const passing = spawnSync(
    process.execPath,
    [TOOL, "--root", SAMPLE, "--today", TODAY],
    {
      encoding: "utf8",
    },
  );
  assert.equal(passing.status, 0, passing.stderr);
  assert.match(
    passing.stdout,
    /content check \(draft mode\): 11 files, 0 errors, 2 warnings, 12 notes: passed\n$/,
  );
  const failing = spawnSync(
    process.execPath,
    [TOOL, "--root", SAMPLE, "--release", "--today", TODAY],
    { encoding: "utf8" },
  );
  assert.equal(failing.status, 1);
  assert.match(
    failing.stderr,
    /^content check \(release mode\): 11 files, 10 errors, 6 warnings, 10 notes: FAILED\n$/,
  );
  const usage = spawnSync(process.execPath, [TOOL, "--frobnicate"], {
    encoding: "utf8",
  });
  assert.equal(usage.status, 2);
});
