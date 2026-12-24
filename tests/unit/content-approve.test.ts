// Approvals by the checks: their conditions (tools/lib/content-approvals.ts),
// the text they are written into (tools/lib/content-approve.ts) and the tool
// tools/content/approve.ts, on the invented content of
// tests/unit/fixtures/content/sample.

import assert from "node:assert/strict";
import {
  cpSync,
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

import { main, parseArguments } from "../../tools/content/approve.ts";
import {
  approvalConditions,
  approvalState,
  checkFingerprint,
  citables,
  docByKey,
  fingerprint,
  isPublishable,
  loadContent,
  publicVisibility,
  unmetConditions,
} from "../../tools/lib/content.ts";
import type { ContentDoc } from "../../tools/lib/content.ts";
import {
  ApprovalTextError,
  withApproval,
} from "../../tools/lib/content-approve.ts";
import type { ChecksApproval } from "../../tools/lib/content-approve.ts";

const SAMPLE = fileURLToPath(
  new URL("./fixtures/content/sample", import.meta.url),
);
const SISTERS = "content/gods/testian/sample-sisters.yaml";
const TESTUS = "content/gods/testian/testus.yaml";
const MOUNTAIN = "content/glossary/mock-mountain.yaml";
const STATUE = "content/images/testus-statue.yaml";
const INTRO = "content/pages/intro-testian.yaml";
const TODAY = "2026-12-23";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

function copyOfSample(): string {
  const root = mkdtempSync(join(tmpdir(), "content-approve-test-"));
  temporary.push(root);
  cpSync(SAMPLE, root, { recursive: true });
  return root;
}

const read = (root: string, file: string): string =>
  readFileSync(join(root, file), "utf8");

function edit(root: string, file: string, change: (text: string) => string) {
  const before = read(root, file);
  const text = change(before);
  assert.notEqual(text, before, `nothing changed in ${file}`);
  writeFileSync(join(root, file), text);
}

function doc(root: string, key: string): ContentDoc {
  const model = loadContent(root);
  assert.deepEqual(model.problems, []);
  const found = docByKey(model, key);
  assert.ok(found !== undefined, `no ${key}`);
  return found;
}

/** Takes every approval out of a file. */
const withoutApprovals = (text: string): string =>
  text.replace(/\napprovals:\n[^]*$/, "\n");

/** Writes the verdict "supported" on the statements that have none. */
function giveVerdicts(root: string, file: string, key: string): void {
  const found = doc(root, key);
  for (const citable of citables(found)) {
    if (citable.kind === "name" || citable.item.check !== undefined) continue;
    const id = "id" in citable.item ? citable.item.id : citable.ref;
    const verdict = [
      "check:",
      "  verdict: supported",
      `  date: ${TODAY}`,
      `  fingerprint: ${checkFingerprint(citable, found.defaultLanguage)}`,
    ];
    edit(root, file, (text) =>
      text.replace(
        new RegExp(`^( *)- id: ${id}\n`, "m"),
        (line, indent: string) =>
          `${line}${verdict.map((part) => `${indent}  ${part}\n`).join("")}`,
      ),
    );
  }
}

/** The sample with the group page checked, statement by statement. */
function checkedSisters(): string {
  const root = copyOfSample();
  giveVerdicts(root, SISTERS, "testian/sample-sisters");
  return root;
}

async function run(
  root: string,
  ...argv: string[]
): Promise<{ code: number; out: string[]; err: string[] }> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(
    [...argv, "--root", root, "--today", TODAY],
    (line) => out.push(line),
    (line) => err.push(line),
  );
  return { code, out, err };
}

// ---------------------------------------------------------------------------
// The conditions

test("the default language: every statement has a current verdict 'supported'", () => {
  const bare = copyOfSample();
  assert.deepEqual(unmetConditions(doc(bare, "testian/sample-sisters"), "en"), [
    "no verdict on prima, secunda, tertia, s1",
  ]);
  const root = checkedSisters();
  assert.deepEqual(
    unmetConditions(doc(root, "testian/sample-sisters"), "en"),
    [],
  );

  const spoilt = (change: (text: string) => string): string[] => {
    const copy = checkedSisters();
    edit(copy, SISTERS, change);
    return unmetConditions(doc(copy, "testian/sample-sisters"), "en");
  };
  assert.deepEqual(
    spoilt((text) => text.replace("Sisters are three", "Sisters are four")),
    ["changed since the verdict was given: s1"],
  );
  assert.deepEqual(
    spoilt((text) =>
      text.replace(
        "verdict: supported",
        "verdict: partly\n      note: A doubt.",
      ),
    ),
    ["only partly supported: prima"],
  );
  assert.deepEqual(
    spoilt((text) =>
      text.replace(
        "verdict: supported",
        "verdict: not-supported\n      note: A doubt.",
      ),
    ),
    ["not supported: prima"],
  );
});

test("a sentence without a citation is no way past the checker", () => {
  const root = copyOfSample();
  const intro = doc(root, "page:intro-testian");
  const exempt = citables(intro).filter(
    (citable) => citable.kind === "claim" && citable.item.exempt !== undefined,
  );
  assert.equal(exempt.length, 1);
  assert.match(
    unmetConditions(intro, "en").join("; "),
    new RegExp(`no verdict on .*${exempt[0]?.ref}`),
  );
  giveVerdicts(root, INTRO, "page:intro-testian");
  assert.deepEqual(unmetConditions(doc(root, "page:intro-testian"), "en"), []);
});

test("an open flag stands against its own language, and one about the statement against all", () => {
  const conditions = (flag: string): string[][] => {
    const root = copyOfSample();
    edit(root, MOUNTAIN, (text) =>
      text.replace(
        "    check:\n",
        `    flags:\n      - { note: A doubt., date: "${TODAY}", ${flag} }\n    check:\n`,
      ),
    );
    const found = doc(root, "glossary:mock-mountain");
    return ["en", "pl"].map((lang) => unmetConditions(found, lang));
  };
  const open = ["open flag on g1"];
  assert.deepEqual(conditions("status: open, lang: pl"), [[], open]);
  assert.deepEqual(conditions("status: open, lang: en"), [open, []]);
  assert.deepEqual(conditions("status: open"), [open, open]);
  assert.deepEqual(conditions("status: resolved, answer: Settled."), [[], []]);
});

test("another language: every text exists, and the default language is approved", () => {
  const root = checkedSisters();
  assert.deepEqual(unmetConditions(doc(root, "testian/sample-sisters"), "pl"), [
    'not approved in "en"',
  ]);
  // No verdict is asked for: the evidence belongs to the default language.
  const bare = copyOfSample();
  assert.deepEqual(unmetConditions(doc(bare, "testian/sample-sisters"), "pl"), [
    'not approved in "en"',
  ]);
  assert.match(
    unmetConditions(doc(bare, "testian/testia"), "pl")[0] ?? "",
    /^[0-9]+ texts missing in "pl"$/,
  );
  // A default language that no longer counts takes the translation with it.
  edit(root, MOUNTAIN, (text) =>
    text.replace("keeps the lamp of trials.", "keeps the lamp."),
  );
  const mountain = doc(root, "glossary:mock-mountain");
  assert.equal(approvalState(mountain, "en"), "stale");
  assert.equal(approvalState(mountain, "pl"), "unmet");
  assert.deepEqual(unmetConditions(mountain, "pl"), [
    'the approval in "en" no longer counts',
  ]);
});

test("an image: the record is complete, and no AI-generated image passes", () => {
  const root = copyOfSample();
  assert.deepEqual(unmetConditions(doc(root, "image:testus-statue"), "en"), []);
  assert.match(
    unmetConditions(doc(root, "image:testia-lamp"), "en").join("; "),
    /^the image is AI-generated: .* the owner decides about it$/,
  );
  // The loader refuses a record without these; the conditions do not rely
  // on that.
  const statue = doc(root, "image:testus-statue");
  assert.ok(statue.fileType === "image");
  const { origin: _origin, institution: _institution, ...rest } = statue;
  assert.deepEqual(unmetConditions({ ...rest, fileSha256: null }, "en"), [
    "the record has no origin",
    "the record does not name the institution",
    "the image file is missing",
  ]);
});

test("a page is not approved by the checks while a part of the template is missing", () => {
  const model = loadContent(SAMPLE);
  const testia = docByKey(model, "testian/testia");
  assert.ok(testia !== undefined);
  assert.ok(
    approvalConditions(model, testia, "en").includes(
      "parts of the page template missing: image",
    ),
  );
  const sisters = docByKey(model, "testian/sample-sisters");
  assert.ok(sisters !== undefined);
  assert.deepEqual(
    approvalConditions(model, sisters, "en"),
    unmetConditions(sisters, "en"),
  );
});

test("an approval by the checks counts only while its conditions hold; the owner's stands on its own", () => {
  const root = copyOfSample();
  // The page has a statement that is only partly supported.
  assert.equal(approvalState(doc(root, "testian/testus"), "en"), "approved");
  edit(root, TESTUS, (text) =>
    text.replace("  en:\n    by: owner", "  en:\n    by: checks"),
  );
  const model = loadContent(root);
  const testus = docByKey(model, "testian/testus");
  assert.ok(testus !== undefined);
  assert.equal(approvalState(testus, "en"), "unmet");
  assert.equal(isPublishable(model, testus, "en"), false);
  assert.equal(publicVisibility(model)(testus, "en"), false);
});

// ---------------------------------------------------------------------------
// The text of the file

const APPROVAL: ChecksApproval = {
  by: "checks",
  date: TODAY,
  fingerprint: `sha256:${"a".repeat(64)}`,
};
const WRITTEN = `    by: checks\n    date: ${TODAY}\n    fingerprint: ${APPROVAL.fingerprint}\n`;
const OLD = `    by: owner\n    date: 2026-12-01\n    fingerprint: sha256:${"0".repeat(64)}\n`;

test("an approval is written at the end, after another language, or in the place of the old one", () => {
  const head = "# A comment.\nid:   x # odd spacing\n\nname: { en: X }\n";
  assert.equal(
    withApproval(head, "en", APPROVAL),
    `${head}approvals:\n  en:\n${WRITTEN}`,
  );
  // Anything may follow the block, and its comments stay where they are.
  const tail = "\n# About what follows.\nnotKnown: [image]\n";
  assert.equal(
    withApproval(`${head}approvals:\n  en:\n${OLD}${tail}`, "pl", APPROVAL),
    `${head}approvals:\n  en:\n${OLD}  pl:\n${WRITTEN}${tail}`,
  );
  assert.equal(
    withApproval(
      `${head}approvals:\n  en:\n${OLD}  pl:\n${OLD}${tail}`,
      "en",
      APPROVAL,
    ),
    `${head}approvals:\n  en:\n${WRITTEN}  pl:\n${OLD}${tail}`,
  );
  assert.equal(
    withApproval(head, "en", { ...APPROVAL, with: "testian/testus" }),
    `${head}approvals:\n  en:\n${WRITTEN}    with: testian/testus\n`,
  );
});

test("an approval block in a form the tool does not write into is refused", () => {
  assert.throws(
    () =>
      withApproval("id: x\napprovals: { en: { by: owner } }\n", "pl", APPROVAL),
    ApprovalTextError,
  );
  assert.throws(
    () => withApproval("{ id: x }\n", "en", APPROVAL),
    ApprovalTextError,
  );
});

// ---------------------------------------------------------------------------
// The tool

test("the tool records an approval by the checks, and changes nothing else in the file", async () => {
  const root = checkedSisters();
  const before = read(root, SISTERS);
  const key = "testian/sample-sisters";
  const text = fingerprint(doc(root, key), "en");

  const dry = await run(root, key, "en", "--dry-run");
  assert.equal(dry.code, 0);
  assert.match(dry.out[0] ?? "", /^would record testian\/sample-sisters en:/);
  assert.equal(read(root, SISTERS), before);

  const english = await run(root, key, "en");
  assert.deepEqual(english.err, []);
  assert.deepEqual(english, {
    code: 0,
    out: [`recorded ${key} en: by checks, ${TODAY}, ${text}`],
    err: [],
  });
  assert.equal(
    read(root, SISTERS),
    `${before}approvals:\n  en:\n    by: checks\n    date: ${TODAY}\n    fingerprint: ${text}\n`,
  );
  assert.equal((await run(root, key, "pl")).code, 0);
  const found = doc(root, key);
  assert.equal(approvalState(found, "en"), "approved");
  assert.equal(approvalState(found, "pl"), "approved");
  assert.deepEqual(
    Object.values(found.approvals ?? {}).map((approval) => approval.by),
    ["checks", "checks"],
  );

  // Once more: nothing is written.
  const written = read(root, SISTERS);
  const again = await run(root, key, "en");
  assert.equal(again.code, 0);
  assert.match(
    again.out[0] ?? "",
    /approved in "en" already, by the checks on 2026-12-23/,
  );
  assert.equal(read(root, SISTERS), written);
});

test("the tool refuses while a condition does not hold, names it and writes nothing", async () => {
  const refused = async (
    root: string,
    key: string,
    lang: string,
    file: string,
  ): Promise<string> => {
    const before = read(root, file);
    const result = await run(root, key, lang);
    assert.equal(result.code, 1);
    assert.deepEqual(result.out, []);
    assert.equal(result.err.at(-1), "nothing recorded");
    assert.equal(read(root, file), before);
    return result.err.join("\n");
  };
  const sisters = "testian/sample-sisters";
  assert.match(
    await refused(copyOfSample(), sisters, "en", SISTERS),
    / {2}- no verdict on prima, secunda, tertia, s1\n/,
  );
  assert.match(
    await refused(checkedSisters(), sisters, "pl", SISTERS),
    / {2}- not approved in "en"\n/,
  );
  // An error of the content check: a quote that is not in the book.
  const root = copyOfSample();
  edit(root, SISTERS, (text) =>
    text.replace("three in number, sang", "four in number, sang"),
  );
  giveVerdicts(root, SISTERS, sisters);
  assert.deepEqual(unmetConditions(doc(root, sisters), "en"), []);
  assert.match(await refused(root, sisters, "en", SISTERS), /\[quote-/);
  // An approval of the owner that has become stale is not renewed either
  // while a statement is only partly supported.
  const changed = copyOfSample();
  edit(changed, TESTUS, (text) =>
    text.replace("en: Testus is the first", "en: Testus is the second"),
  );
  assert.match(
    await refused(changed, "testian/testus", "en", TESTUS),
    /changed since the verdict was given: s1/,
  );
});

test("the tool leaves an approval by the owner alone while it counts, and replaces one that does not", async () => {
  const root = copyOfSample();
  const before = read(root, MOUNTAIN);
  const kept = await run(root, "glossary:mock-mountain", "en");
  assert.equal(kept.code, 0);
  assert.match(kept.out[0] ?? "", /already, by the owner on 2026-12-23/);
  assert.equal(read(root, MOUNTAIN), before);

  // The text changes and is checked again: the new approval is the checks'.
  edit(root, MOUNTAIN, (text) =>
    text
      .replace("keeps the lamp of trials.", "keeps the lamp.")
      .replace(/ {4}check:\n(?: {6}.*\n)+/, ""),
  );
  giveVerdicts(root, MOUNTAIN, "glossary:mock-mountain");
  const renewed = await run(root, "glossary:mock-mountain", "en");
  assert.deepEqual(renewed.err, []);
  assert.equal(renewed.code, 0);
  assert.match(renewed.out[0] ?? "", /by checks, .*, with testian\/testus$/);
  assert.match(renewed.out[1] ?? "", /^note: "pl" was approved before\./);
  const approval = doc(root, "glossary:mock-mountain").approvals?.["en"];
  assert.equal(approval?.by, "checks");
});

test("a glossary entry is approved with a page that refers to it", async () => {
  const root = copyOfSample();
  edit(root, MOUNTAIN, withoutApprovals);
  const wrong = await run(
    root,
    "glossary:mock-mountain",
    "en",
    "--with",
    "testian/sample-sisters",
  );
  assert.equal(wrong.code, 1);
  assert.match(
    wrong.err.join("\n"),
    /the page "testian\/sample-sisters" does not refer to "glossary:mock-mountain"/,
  );
  const missing = await run(
    root,
    "glossary:mock-mountain",
    "en",
    "--with",
    "testian/nobody",
  );
  assert.match(missing.err.join("\n"), /no page "testian\/nobody"/);
  // Without --with it is the page whose sheet carries the entry.
  const right = await run(root, "glossary:mock-mountain", "en");
  assert.deepEqual(right.err, []);
  assert.match(right.out[0] ?? "", /, with testian\/testus$/);
  assert.match(
    read(root, MOUNTAIN),
    /\n {4}by: checks\n {4}date: 2026-12-23\n {4}fingerprint: sha256:[0-9a-f]{64}\n {4}with: testian\/testus\n$/,
  );
});

test("an image is approved when its record is complete, and an AI-generated one is not", async () => {
  const root = copyOfSample();
  edit(root, STATUE, withoutApprovals);
  for (const lang of ["en", "pl"]) {
    const result = await run(root, "image:testus-statue", lang);
    assert.deepEqual(result.err, []);
    assert.equal(result.code, 0);
  }
  const refused = await run(root, "image:testia-lamp", "en");
  assert.equal(refused.code, 1);
  assert.match(refused.err.join("\n"), /the image is AI-generated/);
});

test("wrong usage, unknown keys and a broken file are refused", async () => {
  const root = copyOfSample();
  assert.equal((await run(root)).code, 2);
  assert.equal((await run(root, "testian/testus")).code, 2);
  assert.equal((await run(root, "testian/testus", "en", "--by")).code, 2);
  assert.equal(
    (await run(root, "testian/testia", "en", "--with", "testian/testus")).code,
    2,
  );
  assert.match(
    (await run(root, "testian/nobody", "en")).err[0] ?? "",
    /^no content file with the key "testian\/nobody"$/,
  );
  assert.match(
    (await run(root, "testian/testus", "de")).err[0] ?? "",
    /^unknown language "de"$/,
  );
  edit(root, MOUNTAIN, (text) => text.replace("    by: owner\n", ""));
  const broken = await run(root, "testian/testus", "en");
  assert.equal(broken.code, 1);
  assert.match(broken.err[0] ?? "", /approvals\.en\.by: expected one of/);
});

test("the tool has no way to write an approval by the owner", () => {
  assert.deepEqual(Object.keys(parseArguments(["a/b", "en"])).sort(), [
    "dryRun",
    "key",
    "lang",
    "root",
    "today",
    "with",
  ]);
  const folder = new URL("../../tools/", import.meta.url);
  const files = readdirSync(folder, { recursive: true, encoding: "utf8" });
  for (const file of files) {
    if (!file.endsWith(".ts")) continue;
    const code = readFileSync(new URL(file, folder), "utf8").replace(
      /^\s*(?:\/\/|\*|\/\*).*$/gm,
      "",
    );
    assert.doesNotMatch(code, /\bby: "owner"/, file);
  }
});
