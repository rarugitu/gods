// The command-line tool tools/content/validate.ts, on the invented content
// of tests/unit/fixtures/content/.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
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

import { main, parseArguments } from "../../tools/content/validate.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const SAMPLE = fileURLToPath(
  new URL("./fixtures/content/sample", import.meta.url),
);
const TOOL = fileURLToPath(
  new URL("../../tools/content/validate.ts", import.meta.url),
);
const TESTUS = "content/gods/testian/testus.yaml";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

function copyOfSample(): string {
  const root = mkdtempSync(join(tmpdir(), "content-cli-test-"));
  temporary.push(root);
  cpSync(SAMPLE, root, { recursive: true });
  return root;
}

function run(...argv: string[]): {
  code: number;
  out: string[];
  err: string[];
} {
  const out: string[] = [];
  const err: string[] = [];
  const code = main(
    argv,
    (line) => out.push(line),
    (line) => err.push(line),
  );
  return { code, out, err };
}

test("the sample passes, with notes on what is not written or does not exist yet", () => {
  const result = run("--root", SAMPLE);
  assert.deepEqual(result.err, []);
  assert.equal(result.code, 0);
  assert.deepEqual(result.out, [
    "note: content/gods/testian/testia.yaml: not written in pl yet",
    `note: content/gods/testian/testus.yaml:${lineOfSample("    ref: nulla")} relatives[2].ref: "testian/nulla" does not exist yet; "Nulla / Nulla" is shown as plain words`,
    `note: content/gods/testian/testus.yaml:${lineOfSample("en: The same handbook makes")} variants[1].claims[0].text.en: "testian/nulla" does not exist yet; "Nulla" is shown as plain words`,
    `note: content/gods/testian/testus.yaml:${lineOfSample("pl: To samo opracowanie")} variants[1].claims[0].text.pl: "testian/nulla" does not exist yet; "Nullę" is shown as plain words`,
    'note: content/pages/about.yaml:17 body[0].claims[1].text.en: "page:privacy" does not exist yet; "the privacy note" is shown as plain words',
    'note: content/pages/about.yaml:18 body[0].claims[1].text.pl: "page:privacy" does not exist yet; "nota o prywatności" is shown as plain words',
    "content: 11 files checked, no problems",
  ]);
});

function lineOfSample(needle: string): number {
  const text = readFileSync(join(SAMPLE, TESTUS), "utf8");
  const index = text.indexOf(needle);
  assert.ok(index >= 0, needle);
  return text.slice(0, index).split("\n").length;
}

test("--complete fails while a file lacks a language", () => {
  const result = run("--root", SAMPLE, "--complete");
  assert.equal(result.code, 1);
  assert.deepEqual(result.err, [
    "content/gods/testian/testia.yaml: not written in pl yet",
    "content: 1 problem",
  ]);
});

test("a broken file fails with one line per problem", () => {
  const root = copyOfSample();
  const path = join(root, TESTUS);
  writeFileSync(
    path,
    readFileSync(path, "utf8").replace(
      "type: god\n",
      "type: god\ncolour: green\n",
    ),
  );
  const result = run("--root", root);
  assert.equal(result.code, 1);
  assert.equal(result.err.length, 2);
  assert.match(
    result.err[0] ?? "",
    /^content\/gods\/testian\/testus\.yaml:6 colour: unknown key "colour"; the keys allowed here are: id, pantheon, /,
  );
  assert.equal(result.err[1], "content: 1 problem");
});

test("a citation of a volume that the library does not have fails", () => {
  const root = copyOfSample();
  const path = join(root, TESTUS);
  writeFileSync(
    path,
    readFileSync(path, "utf8").replace("volume: ballad-1", "volume: ballad-9"),
  );
  const result = run("--root", root);
  assert.equal(result.code, 1);
  assert.match(
    result.err[0] ?? "",
    /otherNames\[1\]\.cites\[0\]\.volume: unknown volume "ballad-9" \(the source library has: testament-1, ballad-1, handbook-1, fragmenta-1\)$/,
  );
});

test("--status lists every file with its languages and approvals", () => {
  const root = copyOfSample();
  const path = join(root, TESTUS);
  writeFileSync(
    path,
    readFileSync(path, "utf8").replace(
      "pl: Testus jest pierwszym",
      "pl: Testus jest najstarszym",
    ),
  );
  const result = run("--root", root, "--status");
  assert.equal(result.code, 0);
  assert.ok(
    result.out.includes(
      "testian/testus  en: approved by the owner; pl: CHANGED SINCE APPROVAL",
    ),
  );
  assert.ok(
    result.out.includes("testian/testia  en: not approved; pl: not written"),
  );
  assert.ok(
    result.out.includes(
      "glossary:mock-mountain  en: approved by the owner; pl: approved by the checks",
    ),
  );
  assert.ok(
    result.out.includes("page:home  en: not approved; pl: not approved"),
  );
});

test("--fingerprint prints what an approval stores", () => {
  const result = run("--root", SAMPLE, "--fingerprint", "testian/testus", "pl");
  assert.equal(result.code, 0);
  assert.equal(result.out.length, 1);
  assert.match(result.out[0] ?? "", /^sha256:[0-9a-f]{64}$/);
  // The approval of the Polish text is the last fingerprint of the file.
  const stored = [
    ...readFileSync(join(SAMPLE, TESTUS), "utf8").matchAll(
      /fingerprint: (sha256:[0-9a-f]{64})\n/g,
    ),
  ].pop();
  assert.equal(result.out[0], stored?.[1]);

  const image = run(
    "--root",
    SAMPLE,
    "--fingerprint",
    "image:testus-statue",
    "en",
  );
  assert.equal(image.code, 0);
  assert.match(image.out[0] ?? "", /^sha256:[0-9a-f]{64}$/);

  const missing = run(
    "--root",
    SAMPLE,
    "--fingerprint",
    "testian/nobody",
    "en",
  );
  assert.equal(missing.code, 1);
  assert.deepEqual(missing.err, [
    'no content file with the key "testian/nobody"',
  ]);

  const language = run(
    "--root",
    SAMPLE,
    "--fingerprint",
    "testian/testus",
    "de",
  );
  assert.equal(language.code, 1);
  assert.deepEqual(language.err, ['unknown language "de"']);

  const unwritten = run(
    "--root",
    SAMPLE,
    "--fingerprint",
    "testian/testia",
    "pl",
  );
  assert.equal(unwritten.code, 1);
  assert.deepEqual(unwritten.err, [
    'testian/testia does not hold every text in "pl"',
  ]);
});

test("--check-fingerprint prints what a verdict stores", () => {
  const result = run(
    "--root",
    SAMPLE,
    "--check-fingerprint",
    "testian/testus",
    "s1",
  );
  assert.equal(result.code, 0);
  assert.match(result.out[0] ?? "", /^sha256:[0-9a-f]{16}$/);
  assert.ok(
    readFileSync(join(SAMPLE, TESTUS), "utf8").includes(
      `fingerprint: ${result.out[0] ?? ""}\n`,
    ),
  );

  const domain = run(
    "--root",
    SAMPLE,
    "--check-fingerprint",
    "testian/testus",
    "domain:lamps",
  );
  assert.equal(domain.code, 0);

  const missing = run(
    "--root",
    SAMPLE,
    "--check-fingerprint",
    "testian/testia",
    "s9",
  );
  assert.equal(missing.code, 1);
  assert.deepEqual(missing.err, [
    'testian/testia has no statement "s9" (it has: domain:trials, rel-testus, s1)',
  ]);
});

test("a wrong call prints the usage and exits with 2", () => {
  for (const argv of [
    ["--nonsense"],
    ["--root"],
    ["--fingerprint", "testian/testus"],
  ]) {
    const result = run(...argv);
    assert.equal(result.code, 2, argv.join(" "));
    assert.match(
      result.err[0] ?? "",
      /\nUsage:\n {2}node tools\/content\/validate\.ts/,
    );
  }
  assert.deepEqual(parseArguments(["--root", "x", "--complete", "--status"]), {
    root: "x",
    complete: true,
    status: true,
    fingerprint: null,
    checkFingerprint: null,
    quizVariants: null,
  });
});

test("the tool runs as a command, on the sample and on the repository", () => {
  const sample = spawnSync(process.execPath, [TOOL, "--root", SAMPLE], {
    encoding: "utf8",
  });
  assert.equal(sample.stderr, "");
  assert.equal(sample.status, 0);
  assert.match(sample.stdout, /content: 11 files checked, no problems\n$/);

  const broken = copyOfSample();
  writeFileSync(join(broken, "content/pages/about.yaml"), "id: [about\n");
  const failed = spawnSync(process.execPath, [TOOL, "--root", broken], {
    encoding: "utf8",
  });
  assert.equal(failed.status, 1);
  assert.match(
    failed.stderr,
    /^content\/pages\/about\.yaml:\d+: not valid YAML: /,
  );

  const repository = spawnSync(process.execPath, [TOOL], {
    cwd: REPOSITORY,
    encoding: "utf8",
  });
  assert.equal(repository.stderr, "");
  assert.equal(repository.status, 0);
  assert.match(
    repository.stdout,
    /content: \d+ files? checked, no problems\n$/,
  );
});
