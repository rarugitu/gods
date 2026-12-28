// Stamps of the checkers and approvals by the checks: their conditions
// (tools/lib/content-approvals.ts), the text they are written into
// (tools/lib/content-record.ts) and the tools tools/content/stamp.ts and
// tools/content/approve.ts, on the invented content of
// tests/unit/fixtures/content/sample.

import assert from "node:assert/strict";
import {
  cpSync,
  existsSync,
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

import { main } from "../../tools/content/approve.ts";
import type { BridgeLoader } from "../../tools/content/check.ts";
import { parseRecordArguments } from "../../tools/content/record.ts";
import { main as stampMain } from "../../tools/content/stamp.ts";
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
  stampConditions,
  stampState,
  textFingerprint,
} from "../../tools/lib/content.ts";
import type { Citation, ContentFile } from "../../tools/lib/content.ts";
import {
  RecordError,
  replaceFile,
  withRecord,
} from "../../tools/lib/content-record.ts";
import type {
  ChecksApproval,
  RecordBlock,
} from "../../tools/lib/content-record.ts";

const SAMPLE = fileURLToPath(
  new URL("./fixtures/content/sample", import.meta.url),
);
const SISTERS = "content/gods/testian/sample-sisters.yaml";
const TESTUS = "content/gods/testian/testus.yaml";
const MOUNTAIN = "content/glossary/mock-mountain.yaml";
const STATUE = "content/images/testus-statue.yaml";
const INTRO = "content/pages/intro-testian.yaml";
const KEY = "testian/sample-sisters";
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

function doc(root: string, key: string): ContentFile {
  const model = loadContent(root);
  assert.deepEqual(model.problems, []);
  const found = docByKey(model, key);
  assert.ok(found !== undefined, `no ${key}`);
  return found;
}

/** What an approval by the checks lacks. */
function conditions(root: string, key: string, lang: string): string[] {
  return approvalConditions(loadContent(root), doc(root, key), lang);
}

/** The state of the approval a file carries. */
const stateOf = (root: string, key: string, lang: string) =>
  approvalState(loadContent(root), doc(root, key), lang);

/** Takes every stamp and every approval out of a file. */
const withoutApprovals = (text: string): string =>
  text.replace(/\n(?:checked|approvals):\n[^]*$/, "\n");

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

interface Result {
  code: number;
  out: string[];
  err: string[];
}

async function stamp(root: string, ...argv: string[]): Promise<Result> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await stampMain(
    [...argv, "--root", root, "--today", TODAY],
    (line) => out.push(line),
    (line) => err.push(line),
  );
  return { code, out, err };
}

/** The group page as it is when the whole chain has run: checked, stamped, approved. */
async function approvedSisters(): Promise<string> {
  const root = checkedSisters();
  for (const lang of ["en", "pl"]) {
    assert.equal((await stamp(root, KEY, lang)).code, 0);
    assert.deepEqual((await run(root, KEY, lang)).err, []);
    assert.equal(stateOf(root, KEY, lang), "approved");
  }
  return root;
}

async function run(root: string, ...argv: string[]): Promise<Result> {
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
  assert.deepEqual(stampConditions(doc(bare, "testian/sample-sisters"), "en"), [
    "no verdict on prima, secunda, tertia, s1",
  ]);
  const root = checkedSisters();
  assert.deepEqual(
    stampConditions(doc(root, "testian/sample-sisters"), "en"),
    [],
  );

  const spoilt = (change: (text: string) => string): string[] => {
    const copy = checkedSisters();
    edit(copy, SISTERS, change);
    return stampConditions(doc(copy, "testian/sample-sisters"), "en");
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
    stampConditions(intro, "en").join("; "),
    new RegExp(`no verdict on .*${exempt[0]?.ref}`),
  );
  giveVerdicts(root, INTRO, "page:intro-testian");
  assert.deepEqual(stampConditions(doc(root, "page:intro-testian"), "en"), []);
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
    return ["en", "pl"].map((lang) => stampConditions(found, lang));
  };
  const open = ["open flag on g1"];
  assert.deepEqual(conditions("status: open, lang: pl"), [[], open]);
  assert.deepEqual(conditions("status: open, lang: en"), [open, []]);
  assert.deepEqual(conditions("status: open"), [open, open]);
  assert.deepEqual(conditions("status: resolved, answer: Settled."), [[], []]);
});

test("another language: every text exists, and the default language is approved", () => {
  const root = checkedSisters();
  // No verdict is asked for: the evidence belongs to the default language.
  assert.deepEqual(conditions(root, KEY, "pl"), [
    "no checker has stamped this text",
    'not approved in "en"',
  ]);
  assert.match(
    conditions(copyOfSample(), "testian/testia", "pl")[0] ?? "",
    /^[0-9]+ texts missing in "pl"$/,
  );
  // A default language that no longer counts takes the translation with it.
  edit(root, MOUNTAIN, (text) =>
    text.replace("keeps the lamp of trials.", "keeps the lamp."),
  );
  assert.equal(stateOf(root, "glossary:mock-mountain", "en"), "stale");
  assert.equal(stateOf(root, "glossary:mock-mountain", "pl"), "unmet");
  assert.deepEqual(conditions(root, "glossary:mock-mountain", "pl"), [
    'the "en" text, or a stored quote that the "pl" text shows, has changed since a checker compared the two on 2026-12-23',
    'the approval in "en" no longer counts',
  ]);
});

test("an image: the record is complete and stamped, and no AI-generated image passes", async () => {
  const root = copyOfSample();
  assert.deepEqual(conditions(root, "image:testus-statue", "en"), [
    "no checker has stamped this text",
  ]);
  assert.equal((await stamp(root, "image:testus-statue", "en")).code, 0);
  assert.deepEqual(conditions(root, "image:testus-statue", "en"), []);
  assert.match(
    conditions(root, "image:testia-lamp", "en").join("; "),
    /the image is AI-generated: .* the owner decides about it$/,
  );
  // The loader refuses a record without these; the conditions do not rely
  // on that.
  const statue = doc(root, "image:testus-statue");
  assert.ok(statue.fileType === "image");
  const { origin: _origin, institution: _institution, ...rest } = statue;
  assert.deepEqual(
    approvalConditions(
      loadContent(root),
      { ...rest, fileSha256: null },
      "en",
    ).slice(-3),
    [
      "the record has no origin",
      "the record does not name the institution",
      "the image file is missing",
    ],
  );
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
  assert.ok(
    !conditions(SAMPLE, KEY, "en").some((fault) => fault.includes("template")),
  );
});

test("an approval by the checks counts only while its conditions hold; the owner's stands on its own", () => {
  const root = copyOfSample();
  // The page has a statement that is only partly supported.
  assert.equal(stateOf(root, "testian/testus", "en"), "approved");
  edit(root, TESTUS, (text) =>
    text.replace("  en:\n    by: owner", "  en:\n    by: checks"),
  );
  const model = loadContent(root);
  const testus = docByKey(model, "testian/testus");
  assert.ok(testus !== undefined);
  assert.equal(approvalState(model, testus, "en"), "unmet");
  assert.equal(isPublishable(model, testus, "en"), false);
  assert.equal(publicVisibility(model)(testus, "en"), false);
});

// ---------------------------------------------------------------------------
// The text of the file

const withApprovalOf = (
  text: string,
  lang: string,
  approval: ChecksApproval,
  block: RecordBlock = "approvals",
): string => withRecord(text, block, lang, approval);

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
    withApprovalOf(head, "en", APPROVAL),
    `${head}approvals:\n  en:\n${WRITTEN}`,
  );
  // Anything may follow the block, and its comments stay where they are.
  const tail = "\n# About what follows.\nnotKnown: [image]\n";
  assert.equal(
    withApprovalOf(`${head}approvals:\n  en:\n${OLD}${tail}`, "pl", APPROVAL),
    `${head}approvals:\n  en:\n${OLD}  pl:\n${WRITTEN}${tail}`,
  );
  assert.equal(
    withApprovalOf(
      `${head}approvals:\n  en:\n${OLD}  pl:\n${OLD}${tail}`,
      "en",
      APPROVAL,
    ),
    `${head}approvals:\n  en:\n${WRITTEN}  pl:\n${OLD}${tail}`,
  );
  assert.equal(
    withApprovalOf(head, "en", { ...APPROVAL, with: "testian/testus" }),
    `${head}approvals:\n  en:\n${WRITTEN}    with: testian/testus\n`,
  );
});

test("a new block of stamps stands above the approvals", () => {
  const stamped = { date: TODAY, fingerprint: APPROVAL.fingerprint };
  assert.equal(
    withRecord(`id: x\napprovals:\n  en:\n${OLD}`, "checked", "en", stamped),
    `id: x\nchecked:\n  en:\n    date: ${TODAY}\n    fingerprint: ${APPROVAL.fingerprint}\napprovals:\n  en:\n${OLD}`,
  );
});

test("a file with an end mark is refused in words, and does not crash the tool", () => {
  assert.throws(
    () => withApprovalOf("id: x\n...\n", "en", APPROVAL),
    /RecordError: the record cannot be written without/,
  );
});

test("a file is replaced in one step, and never over an edit made meanwhile", () => {
  const root = copyOfSample();
  const file = join(root, MOUNTAIN);
  const before = read(root, MOUNTAIN);
  const waiting = join(root, "content/glossary/.mock-mountain.yaml.unfinished");
  replaceFile(file, before, `${before}# new\n`);
  assert.equal(read(root, MOUNTAIN), `${before}# new\n`);
  assert.throws(
    () => replaceFile(file, before, "lost: true\n"),
    /RecordError: the file was edited in the meantime/,
  );
  assert.equal(read(root, MOUNTAIN), `${before}# new\n`);
  assert.equal(existsSync(waiting), false);
  // Another run is at it: hands off, and its file is not taken away.
  writeFileSync(waiting, "");
  assert.throws(
    () => replaceFile(file, `${before}# new\n`, before),
    /another run is changing this file/,
  );
  assert.equal(existsSync(waiting), true);
  // The loader does not trip over it.
  assert.deepEqual(loadContent(root).problems, []);
});

test("an approval block in a form the tool does not write into is refused", () => {
  assert.throws(
    () =>
      withApprovalOf(
        "id: x\napprovals: { en: { by: owner } }\n",
        "pl",
        APPROVAL,
      ),
    RecordError,
  );
  assert.throws(
    () => withApprovalOf("{ id: x }\n", "en", APPROVAL),
    RecordError,
  );
});

// ---------------------------------------------------------------------------
// The tool

test("the tool records an approval by the checks, and changes nothing else in the file", async () => {
  const root = checkedSisters();
  const before = read(root, SISTERS);
  const key = "testian/sample-sisters";
  const text = fingerprint(doc(root, key), "en");
  assert.equal((await stamp(root, key, "en")).code, 0);
  assert.equal((await stamp(root, key, "pl")).code, 0);
  const stamped = read(root, SISTERS);
  assert.ok(stamped.startsWith(`${before}checked:\n  en:\n`));

  const dry = await run(root, key, "en", "--dry-run");
  assert.equal(dry.code, 0);
  assert.match(dry.out[0] ?? "", /^would record testian\/sample-sisters en:/);
  assert.equal(read(root, SISTERS), stamped);

  const english = await run(root, key, "en");
  assert.deepEqual(english.err, []);
  assert.deepEqual(english, {
    code: 0,
    out: [`recorded ${key} en: by checks, ${TODAY}, ${text}`],
    err: [],
  });
  assert.equal(
    read(root, SISTERS),
    `${stamped}approvals:\n  en:\n    by: checks\n    date: ${TODAY}\n    fingerprint: ${text}\n`,
  );
  assert.equal((await run(root, key, "pl")).code, 0);
  const found = doc(root, key);
  assert.equal(stateOf(root, key, "en"), "approved");
  assert.equal(stateOf(root, key, "pl"), "approved");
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
  assert.equal((await stamp(root, sisters, "en")).code, 0);
  assert.deepEqual(conditions(root, sisters, "en"), []);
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
  assert.equal((await stamp(root, "glossary:mock-mountain", "en")).code, 0);
  const renewed = await run(root, "glossary:mock-mountain", "en");
  assert.deepEqual(renewed.err, []);
  assert.equal(renewed.code, 0);
  assert.match(renewed.out[0] ?? "", /by checks, .*, with testian\/testus$/);
  // The translation was compared with the old sentence, and falls.
  assert.equal(stateOf(root, "glossary:mock-mountain", "pl"), "unmet");
  const approval = doc(root, "glossary:mock-mountain").approvals?.["en"];
  assert.equal(approval?.by, "checks");
});

test("a glossary entry is approved with a page that refers to it", async () => {
  const root = copyOfSample();
  edit(root, MOUNTAIN, withoutApprovals);
  assert.equal((await stamp(root, "glossary:mock-mountain", "en")).code, 0);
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
    assert.equal((await stamp(root, "image:testus-statue", lang)).code, 0);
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
  assert.deepEqual(
    Object.keys(parseRecordArguments(["a/b", "en"], true)).sort(),
    ["dryRun", "key", "lang", "root", "today", "with"],
  );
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

// ---------------------------------------------------------------------------
// The stamp of a checker

test("a stamp is refused while a statement, a text or a flag is open, and says what is missing", async () => {
  const bare = copyOfSample();
  const before = read(bare, SISTERS);
  const missing = await stamp(bare, KEY, "en");
  assert.equal(missing.code, 1);
  assert.match(
    missing.err.join("\n"),
    / {2}- no verdict on prima, secunda, tertia, s1\n/,
  );
  assert.match(
    (await stamp(bare, "testian/testus", "en")).err.join("\n"),
    /only partly supported: s2/,
  );
  assert.match(
    (await stamp(bare, "testian/testia", "pl")).err.join("\n"),
    /texts missing in "pl"/,
  );
  assert.equal(read(bare, SISTERS), before);

  const flagged = checkedSisters();
  edit(
    flagged,
    SISTERS,
    (text) =>
      `${text}flags:\n  - { note: A doubt., date: "${TODAY}", status: open, lang: pl }\n`,
  );
  assert.equal((await stamp(flagged, KEY, "en")).code, 0);
  assert.match(
    (await stamp(flagged, KEY, "pl")).err.join("\n"),
    /open flag on the file/,
  );
});

test("a stamp is given once for a text; a dry run writes nothing", async () => {
  const root = checkedSisters();
  const before = read(root, SISTERS);
  const dry = await stamp(root, KEY, "pl", "--dry-run");
  assert.match(dry.out[0] ?? "", /^would stamp .* of sha256:[0-9a-f]{64}$/);
  assert.equal(read(root, SISTERS), before);
  await stamp(root, KEY, "pl");
  const once = read(root, SISTERS);
  const again = await stamp(root, KEY, "pl");
  assert.equal(again.code, 0);
  assert.match(again.out[0] ?? "", /stamped in "pl" already/);
  assert.equal(read(root, SISTERS), once);
  assert.equal(
    doc(root, KEY).checked?.["pl"]?.of,
    textFingerprint(doc(root, KEY), "pl"),
  );
  assert.equal((await stamp(root, KEY)).code, 2);
  assert.equal((await stamp(root, KEY, "pl", "--with", "a/b")).code, 2);
});

test("a stamp does not hide a verdict or a flag that changed under it", async () => {
  const root = checkedSisters();
  for (const lang of ["en", "pl"]) await stamp(root, KEY, lang);
  edit(root, SISTERS, (text) =>
    text.replace(
      "verdict: supported",
      "verdict: partly\n      note: The lines do not name her.",
    ),
  );
  // The text is the one that was stamped, so the stamp itself is current.
  assert.equal(stampState(doc(root, KEY), "en"), "current");
  const partly = await stamp(root, KEY, "en");
  assert.equal(partly.code, 1);
  assert.match(partly.err.join("\n"), /only partly supported: prima/);
  edit(
    root,
    SISTERS,
    (text) =>
      `${text}flags:\n  - { note: A doubt., date: "${TODAY}", status: open, lang: pl }\n`,
  );
  assert.equal(stampState(doc(root, KEY), "pl"), "current");
  const flagged = await stamp(root, KEY, "pl");
  assert.equal(flagged.code, 1);
  assert.match(flagged.err.join("\n"), /open flag on the file/);
  assert.deepEqual([...partly.out, ...flagged.out], []);
});

test("a stored quote that a translation shows in words of its own sends it back when it changes", () => {
  const root = copyOfSample();
  const before = doc(root, "testian/testus");
  const stamps = Object.fromEntries(
    ["en", "pl"].map((lang) => [
      lang,
      {
        date: TODAY,
        fingerprint: fingerprint(before, lang),
        ...(lang === "en" ? {} : { of: textFingerprint(before, lang) }),
      },
    ]),
  );
  /** The state of the Polish stamp after a change to one citation. */
  const after = (change: (cites: Citation[]) => void): string => {
    const changed = structuredClone(before);
    assert.ok(changed.fileType === "god-page");
    change(
      [...changed.summary, ...(changed.variants ?? [])].flatMap((item) =>
        "claims" in item
          ? item.claims.flatMap((claim) => claim.cites ?? [])
          : (item.cites ?? []),
      ),
    );
    assert.notEqual(
      fingerprint(changed, "en"),
      fingerprint(before, "en"),
      "the change is one of the evidence",
    );
    assert.equal(fingerprint(changed, "pl"), fingerprint(before, "pl"));
    return stampState({ ...changed, checked: stamps }, "pl");
  };
  const quoteWith = (cites: Citation[], words: string) => {
    const quote = cites
      .flatMap((cite) => cite.quotes ?? [])
      .find((item) => item.text.includes(words));
    assert.ok(quote !== undefined, words);
    return quote;
  };
  // A printing in the language, shown in modern spelling: the stored quote
  // is shortened.
  assert.equal(
    after((cites) => {
      const quote = quoteWith(cites, "pierwszy z bogow prob");
      assert.equal(quote.shown?.["pl"]?.ours, undefined);
      quote.text = "Probus, pierwszy z bogow prob";
    }),
    "outdated",
  );
  // Our own translation: the words it was made from change.
  assert.equal(
    after((cites) => {
      const quote = quoteWith(cites, "lucernam custodit");
      assert.equal(quote.shown?.["pl"]?.ours, true);
      quote.text = "Testus lucernam amisit in monte ficto.";
    }),
    "outdated",
  );
  // The place in the library, and a quote the translation does not show.
  assert.equal(
    after((cites) => {
      for (const cite of cites) {
        cite.pages = [9];
        cite.volume = "elsewhere";
        for (const quote of cite.quotes ?? []) quote.page = 9;
      }
    }),
    "current",
  );
  assert.equal(
    after((cites) => {
      const quote = cites
        .flatMap((cite) => cite.quotes ?? [])
        .find((item) => item.shown?.["pl"] === undefined);
      assert.ok(quote !== undefined);
      quote.text = "Other words";
    }),
    "current",
  );
});

test("an approval is refused without a stamp, and approve.ts writes none", async () => {
  const root = checkedSisters();
  const before = read(root, SISTERS);
  const result = await run(root, KEY, "en");
  assert.equal(result.code, 1);
  assert.match(result.err.join("\n"), /no checker has stamped this text/);
  assert.equal(read(root, SISTERS), before);
});

/** What a change to an approved file does to its two approvals. */
async function attack(
  file: string,
  key: string,
  root: string,
  change: (text: string) => string,
): Promise<{ en: string; pl: string }> {
  edit(root, file, change);
  for (const lang of ["en", "pl"]) {
    if (stateOf(root, key, lang) === "approved") continue;
    // The approval cannot be given again without a checker, even where the
    // verdicts still stand.
    const refused = await run(root, key, lang);
    assert.equal(refused.code, 1, lang);
    assert.match(
      refused.err.join("\n"),
      /has changed since a checker|no longer counts|changed since the verdict/,
    );
  }
  return {
    en: stampState(doc(root, key), "en"),
    pl: stampState(doc(root, key), "pl"),
  };
}

test("text that no checker has read is not approved: sentences, titles, headings, order", async () => {
  const swapText = (from: string, to: string) => (text: string) =>
    text.replace(from, () => to);
  // A changed sentence of the translation.
  let root = await approvedSisters();
  assert.deepEqual(
    await attack(
      SISTERS,
      KEY,
      root,
      swapText("pl: Siostry Próbki są trzy", "pl: Siostry Próbki są cztery"),
    ),
    { en: "current", pl: "stale" },
  );
  assert.equal(stateOf(root, KEY, "en"), "approved");
  // A changed name, which carries no verdict.
  root = await approvedSisters();
  assert.deepEqual(
    await attack(
      SISTERS,
      KEY,
      root,
      swapText("en: Sample Sisters\n", "en: Sample Brothers\n"),
    ),
    { en: "stale", pl: "outdated" },
  );
  // A judged relative moved to another place.
  root = await approvedSisters();
  assert.deepEqual(
    await attack(SISTERS, KEY, root, (text) => {
      const parts =
        /( {2}- id: prima\n[^]*?)( {2}- id: secunda\n[^]*?)(?= {2}- id: tertia)/;
      return text.replace(parts, "$2$1");
    }),
    { en: "stale", pl: "stale" },
  );
});

test("a changed English text takes the approved translation with it, a corrected scan page does not", async () => {
  const root = await approvedSisters();
  edit(root, SISTERS, (text) =>
    text.replace(
      "en: The Sample Sisters are three",
      "en: The sisters are three",
    ),
  );
  // The English is judged, stamped and approved again; the Polish waits.
  edit(root, SISTERS, (text) =>
    text.replace(/( {2}- id: s1\n) {4}check:\n(?: {6}.*\n)+/, "$1"),
  );
  giveVerdicts(root, SISTERS, KEY);
  assert.equal((await stamp(root, KEY, "en")).code, 0);
  assert.equal((await run(root, KEY, "en")).code, 0);
  assert.equal(stateOf(root, KEY, "en"), "approved");
  assert.equal(stateOf(root, KEY, "pl"), "unmet");
  assert.equal(stampState(doc(root, KEY), "pl"), "outdated");
  assert.equal((await stamp(root, KEY, "pl")).code, 0);
  assert.equal(stateOf(root, KEY, "pl"), "approved");

  // The evidence alone: the English is checked again, the Polish stands.
  const page = doc(root, KEY);
  const moved = structuredClone(page);
  assert.ok(moved.fileType === "god-page");
  const cite = moved.summary[0]?.cites?.[0];
  assert.ok(cite !== undefined);
  cite.pages = [1, 2];
  assert.equal(stampState(moved, "en"), "stale");
  assert.equal(stampState(moved, "pl"), "current");
});

test("every part of a file without a verdict makes its stamp stale: titles, headings, quotes, terms, alt texts", () => {
  const stampAll = (item: ContentFile): ContentFile => ({
    ...item,
    checked: {
      en: { date: TODAY, fingerprint: fingerprint(item, "en") },
      pl: {
        date: TODAY,
        fingerprint: fingerprint(item, "pl"),
        of: textFingerprint(item, "pl"),
      },
    },
  });
  const cases: {
    what: string;
    file: string;
    key: string;
    change: (text: string) => string;
    en: string;
    pl: string;
  }[] = [
    {
      what: "the title of a myth",
      file: TESTUS,
      key: "testian/testus",
      change: (text) =>
        text.replace("title: { en: The relighting", "title: { en: The loss"),
      en: "stale",
      pl: "outdated",
    },
    {
      what: "the title of a variant",
      file: TESTUS,
      key: "testian/testus",
      change: (text) =>
        text.replace("pl: Testia jako strażniczka", "pl: Testia jako bogini"),
      en: "current",
      pl: "stale",
    },
    {
      what: "the statement a variant departs from",
      file: TESTUS,
      key: "testian/testus",
      change: (text) => text.replace("    of: s1\n", "    of: s2\n"),
      en: "stale",
      pl: "stale",
    },
    {
      what: "our own English translation of a quote",
      file: TESTUS,
      key: "testian/testus",
      change: (text) =>
        text.replace(
          "text: Testus keeps the lamp on the feigned",
          "text: Testus hides the lamp on the feigned",
        ),
      en: "stale",
      pl: "outdated",
    },
    {
      what: "our own Polish translation of a quote",
      file: TESTUS,
      key: "testian/testus",
      change: (text) =>
        text.replace(
          "text: Testus strzeże lampy na",
          "text: Testus chowa lampę na",
        ),
      en: "current",
      pl: "stale",
    },
    {
      what: "the original form of the name",
      file: TESTUS,
      key: "testian/testus",
      change: (text) => text.replace("text: Τέστος", "text: Τέστωρ"),
      en: "stale",
      pl: "stale",
    },
    {
      what: "what is not known",
      file: SISTERS,
      key: "testian/sample-sisters",
      change: (text) => text.replace(", rites]", "]"),
      en: "stale",
      pl: "stale",
    },
    {
      what: "a heading",
      file: "content/pages/home.yaml",
      key: "page:home",
      change: (text) =>
        text.replace("en: What is here", "en: What is not here"),
      en: "stale",
      pl: "outdated",
    },
    {
      what: "another spelling",
      file: MOUNTAIN,
      key: "glossary:mock-mountain",
      change: (text) => text.replace("mons fictus", "mons falsus"),
      en: "stale",
      pl: "stale",
    },
    {
      what: "the term of an entry",
      file: MOUNTAIN,
      key: "glossary:mock-mountain",
      change: (text) => text.replace("pl: Góra Atrap\n", "pl: Szczyt Atrap\n"),
      en: "current",
      pl: "stale",
    },
    {
      what: "an alt text",
      file: STATUE,
      key: "image:testus-statue",
      change: (text) =>
        text.replace("en: A marble figure", "en: A bronze figure"),
      en: "stale",
      pl: "outdated",
    },
    {
      what: "the title of a plain page",
      file: INTRO,
      key: "page:intro-testian",
      change: (text) => text.replace(/(\ntitle:\n {2}en: )/, "$1Not "),
      en: "stale",
      pl: "outdated",
    },
  ];
  for (const item of cases) {
    const root = copyOfSample();
    const stamps = stampAll(doc(root, item.key)).checked;
    edit(root, item.file, item.change);
    const changed = { ...doc(root, item.key), checked: stamps } as ContentFile;
    assert.equal(stampState(changed, "en"), item.en, `${item.what}, en`);
    assert.equal(stampState(changed, "pl"), item.pl, `${item.what}, pl`);
  }
});

test("a wrong alt text cannot be approved after the record was stamped", async () => {
  const root = copyOfSample();
  edit(root, STATUE, withoutApprovals);
  await stamp(root, "image:testus-statue", "en");
  edit(root, STATUE, (text) =>
    text.replace("en: A marble figure", "en: A bronze figure"),
  );
  const result = await run(root, "image:testus-statue", "en");
  assert.equal(result.code, 1);
  assert.match(result.err.join("\n"), /the text has changed since a checker/);
});

test("a new required section takes a page off the site that the checks approved", async () => {
  const root = await approvedSisters();
  edit(root, SISTERS, (text) => text.replace(", rites]", "]"));
  // Stamps and approvals made anew by hand: only the template is against it.
  const page = doc(root, KEY);
  const renewed = {
    ...page,
    checked: {
      en: { date: TODAY, fingerprint: fingerprint(page, "en") },
      pl: {
        date: TODAY,
        fingerprint: fingerprint(page, "pl"),
        of: textFingerprint(page, "pl"),
      },
    },
    approvals: Object.fromEntries(
      ["en", "pl"].map((lang) => [
        lang,
        {
          by: "checks" as const,
          date: TODAY,
          fingerprint: fingerprint(page, lang),
        },
      ]),
    ),
  } as ContentFile;
  const model = loadContent(root);
  assert.equal(approvalState(model, renewed, "en"), "unmet");
  assert.equal(isPublishable(model, renewed, "en"), false);
  assert.deepEqual(approvalConditions(model, renewed, "en"), [
    "parts of the page template missing: rites",
  ]);
});

// ---------------------------------------------------------------------------
// The content check by the rules of the release, and what happens meanwhile

test("the rules of the release hold for the file: an empty reason is refused, a warning is printed", async () => {
  const root = copyOfSample();
  edit(root, INTRO, (text) =>
    text.replace("exempt: Navigation.", "exempt: TODO"),
  );
  giveVerdicts(root, INTRO, "page:intro-testian");
  assert.equal((await stamp(root, "page:intro-testian", "en")).code, 0);
  const refused = await run(root, "page:intro-testian", "en");
  assert.equal(refused.code, 1);
  assert.match(refused.err.join("\n"), /says nothing.* \[exempt-reason\]/);

  // The page itself passes: that its translation waits is not its fault.
  const sound = copyOfSample();
  giveVerdicts(sound, INTRO, "page:intro-testian");
  await stamp(sound, "page:intro-testian", "en");
  assert.deepEqual((await run(sound, "page:intro-testian", "en")).err, []);

  const warned = checkedSisters();
  edit(warned, SISTERS, (text) =>
    text.replace(/(\n {2}- id: s1\n[^]*?) {8}quotes:\n.*\n/, "$1"),
  );
  edit(warned, SISTERS, (text) =>
    text.replace(/( {2}- id: s1\n) {4}check:\n(?: {6}.*\n)+/, "$1"),
  );
  giveVerdicts(warned, SISTERS, KEY);
  await stamp(warned, KEY, "en");
  const recorded = await run(warned, KEY, "en");
  assert.deepEqual(recorded.err, []);
  assert.match(
    recorded.out.join("\n"),
    /\nwarning: line [0-9]+, .* \[cites-without-quote\]/,
  );
});

/** Runs approve.ts on a root with a passage index, whose checker is `bridge`. */
async function runWith(root: string, bridge: BridgeLoader): Promise<Result> {
  mkdirSync(join(root, "sources/passages"), { recursive: true });
  writeFileSync(join(root, "sources/passages/schemes.json"), "{}");
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(
    [KEY, "en", "--root", root, "--today", TODAY],
    (line) => out.push(line),
    (line) => err.push(line),
    bridge,
  );
  return { code, out, err };
}

test("nothing is approved when the passage index cannot be loaded", async () => {
  const root = checkedSisters();
  await stamp(root, KEY, "en");
  const before = read(root, SISTERS);
  const result = await runWith(root, () =>
    Promise.reject(new Error("the bridge is broken")),
  );
  assert.equal(result.code, 1);
  assert.match(
    result.err.join("\n"),
    /the passage index could not be loaded.*the bridge is broken/,
  );
  assert.equal(read(root, SISTERS), before);
});

test("a file edited while the tool runs is read again, and left as it was edited", async () => {
  const root = checkedSisters();
  await stamp(root, KEY, "en");
  let edited = "";
  // The passage checker is made after the content was read: an editor saves
  // the file at that moment.
  const result = await runWith(root, () => {
    edit(root, SISTERS, (text) =>
      text.replace("Sisters are three", "Sisters are four"),
    );
    edited = read(root, SISTERS);
    return Promise.resolve(() => ({ status: "ok", message: "" }) as const);
  });
  assert.equal(result.code, 1);
  assert.match(
    result.err.join("\n"),
    /the content has changed since it was read.*nothing recorded/,
  );
  assert.equal(read(root, SISTERS), edited);
});
