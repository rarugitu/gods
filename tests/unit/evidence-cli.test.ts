// The command-line tool tools/evidence/check.ts and the overview it writes
// (tools/lib/evidence-index.ts), on the invented evidence of
// tests/unit/fixtures/evidence.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { main, parseArguments } from "../../tools/evidence/check.ts";
import {
  SUMMARY_LENGTH,
  indexPath,
  renderIndex,
  summaryOf,
} from "../../tools/lib/evidence-index.ts";
import {
  checkEvidence,
  evidenceContextFromRoot,
} from "../../tools/lib/evidence-library.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const FIXTURES = fileURLToPath(new URL("./fixtures/", import.meta.url));
const TOOL = fileURLToPath(
  new URL("../../tools/evidence/check.ts", import.meta.url),
);

const GOD = "testian/testus";
const FOLDER = `evidence/${GOD}`;
const TESTAMENT = `${FOLDER}/testament.yaml`;
const BALLAD = `${FOLDER}/ballad.yaml`;
const INDEX = `${FOLDER}/index.md`;
/** The evidence of another god: one file, with a quote that is in no book. */
const OTHER = "evidence/mockish/testus/handbook.yaml";

const NO_INDEX_NOTE =
  "note: no passage index found under this root: the addresses of the passages were not checked";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

/** The sample of the evidence fixture (see tests/unit/evidence.test.ts). */
function sampleRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "evidence-cli-test-"));
  temporary.push(root);
  cpSync(join(FIXTURES, "content", "sample"), root, { recursive: true });
  cpSync(join(FIXTURES, "content-rules", "planned"), root, {
    recursive: true,
  });
  cpSync(join(FIXTURES, "evidence", "sample"), root, { recursive: true });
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

/** The sample, and beside it the faulty evidence of a second god. */
function rootWithFault(): string {
  const root = sampleRoot();
  mkdirSync(dirname(join(root, OTHER)), { recursive: true });
  cpSync(join(root, FOLDER, "handbook.yaml"), join(root, OTHER));
  edit(root, OTHER, swap("god: testian/testus", "god: mockish/testus"));
  edit(
    root,
    OTHER,
    swap("Others make Nulla his mother.", "Others make Nulla his aunt."),
  );
  return root;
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
// The check

test("evidence that passes: the summary and exit code 0", async () => {
  const result = await run("--root", sampleRoot());
  assert.deepEqual(result, {
    code: 0,
    out: [
      NO_INDEX_NOTE,
      "evidence check: 3 files, 0 errors, 0 warnings, 0 notes: passed",
    ],
    err: [],
  });
});

test("an error: the finding as file:line severity code, and exit code 1", async () => {
  const result = await run("--root", rootWithFault());
  assert.deepEqual(result, {
    code: 1,
    out: [
      `${OTHER}:40 error quote-not-found: passage "k3" quotes[0]: the quote "Others make Nulla his aunt." is not in the stored text of "handbook-1" (cited: scan page 0); its first 4 of 5 words are on scan page 0 (printed 1); after "make Nulla his" the page reads "mother." where the quote has "aunt."`,
      NO_INDEX_NOTE,
    ],
    err: ["evidence check: 4 files, 1 error, 0 warnings, 0 notes: FAILED"],
  });
});

test("warnings and notes are printed and do not fail the check", async () => {
  const root = sampleRoot();
  edit(root, BALLAD, swap("volume: ballad-1", "volume: ballad-2"));
  edit(
    root,
    BALLAD,
    swap("        page: 0", "        page: 0\n        fromImage: true"),
  );
  edit(
    root,
    `${FOLDER}/handbook.yaml`,
    swap(
      "    topics: [names]\n",
      "    topics: [names]\n    story: the-naming\n",
    ),
  );
  // The overview of the fixture is of the files as they were.
  rmSync(join(root, INDEX));
  const result = await run("--root", root);
  assert.equal(result.code, 0);
  assert.deepEqual(result.err, []);
  assert.equal(result.out.length, 4);
  assert.match(result.out[0] ?? "", /ballad\.yaml:20 note quote-from-image: /);
  assert.match(result.out[1] ?? "", /handbook\.yaml:16 warning story-unused: /);
  assert.equal(
    result.out[3],
    "evidence check: 3 files, 0 errors, 1 warning, 1 note: passed",
  );
});

test("a file that contradicts itself on its coverage fails the check", async () => {
  const root = sampleRoot();
  edit(
    root,
    `${FOLDER}/handbook.yaml`,
    swap("coverage: partial", "coverage: full"),
  );
  const result = await run("--root", root, `${FOLDER}/handbook.yaml`);
  assert.equal(result.code, 1);
  assert.match(result.out[0] ?? "", /handbook\.yaml:8 error coverage-unread: /);
  assert.deepEqual(result.err, [
    "evidence check: 1 file, 1 error, 0 warnings, 0 notes: FAILED",
  ]);
});

test("the check may be limited to a god, by key or by folder, and to a file", async () => {
  const root = rootWithFault();
  for (const limit of [GOD, FOLDER, join(root, FOLDER)]) {
    assert.deepEqual(await run("--root", root, limit), {
      code: 0,
      out: [
        NO_INDEX_NOTE,
        "evidence check: 3 files, 0 errors, 0 warnings, 0 notes: passed",
      ],
      err: [],
    });
  }
  // The folder of a pantheon is a path, though it reads like a key.
  const pantheon = await run("--root", root, "evidence/mockish");
  assert.equal(pantheon.code, 1);
  assert.deepEqual(pantheon.err, [
    "evidence check: 1 file, 1 error, 0 warnings, 0 notes: FAILED",
  ]);
  const one = await run("--root", root, TESTAMENT);
  assert.equal(one.code, 0);
  assert.equal(
    one.out[1],
    "evidence check: 1 file, 0 errors, 0 warnings, 0 notes: passed",
  );
  const two = await run("--root", root, TESTAMENT, "mockish/testus");
  assert.equal(two.code, 1);
  assert.deepEqual(two.err, [
    "evidence check: 2 files, 1 error, 0 warnings, 0 notes: FAILED",
  ]);
});

test("a path is read from the root when the working directory has the same one", () => {
  // The repository has an evidence/ folder of its own, and the tool runs in
  // it: with --root, "evidence" is the folder of the root.
  assert.ok(existsSync(join(REPOSITORY, "evidence")));
  for (const limit of ["evidence", "evidence/testian", FOLDER, TESTAMENT]) {
    const result = spawnSync(
      process.execPath,
      [TOOL, "--root", sampleRoot(), limit],
      { encoding: "utf8", cwd: REPOSITORY },
    );
    assert.equal(result.status, 0, `${limit}: ${result.stderr}`);
    assert.match(
      result.stdout,
      limit === TESTAMENT
        ? /evidence check: 1 file, 0 errors/
        : /evidence check: 3 files, 0 errors/,
      limit,
    );
  }
});

test("--json prints one document with the counts and the findings", async () => {
  const failing = await run("--root", rootWithFault(), "--json");
  assert.equal(failing.code, 1);
  assert.deepEqual(failing.err, []);
  assert.equal(failing.out.length, 1);
  const document = JSON.parse(failing.out[0] ?? "") as {
    files: number;
    count: Record<string, number>;
    findings: Record<string, unknown>[];
    addressesChecked: boolean;
  };
  assert.equal(document.files, 4);
  assert.deepEqual(document.count, { error: 1, warning: 0, note: 0 });
  assert.equal(document.addressesChecked, false);
  assert.equal(document.findings.length, 1);
  const { message, ...finding } = document.findings[0] ?? {};
  assert.deepEqual(finding, {
    code: "quote-not-found",
    severity: "error",
    file: OTHER,
    path: "passages[2].quotes[0]",
    line: 40,
    passage: "k3",
  });
  assert.match(
    String(message),
    /^the quote "Others make Nulla his aunt\." is not in the stored text/,
  );

  const passing = await run("--root", sampleRoot(), "--json");
  assert.equal(passing.code, 0);
  assert.deepEqual(JSON.parse(passing.out[0] ?? ""), {
    files: 3,
    count: { error: 0, warning: 0, note: 0 },
    findings: [],
    addressesChecked: false,
  });
});

test("a mistake in the arguments is exit code 2, with the usage", async () => {
  const root = sampleRoot();
  const cases: [string[], RegExp][] = [
    [["--root", root, "--fix"], /^unknown option "--fix"\nUsage:/],
    [["--root", root, "-j"], /^unknown option "-j"\nUsage:/],
    [["--root"], /^--root needs a value\nUsage:/],
    [["--root", root, "--index"], /^--index needs a value\nUsage:/],
    [
      ["--root", root, "--index", "testus"],
      /^--index needs the key of a god, <pantheon>\/<god>; found "testus"\nUsage:/,
    ],
    [
      ["--root", root, "--check"],
      /^--check goes with --index <pantheon>\/<god>\nUsage:/,
    ],
    [
      ["--root", root, "--index", GOD, TESTAMENT],
      /^--index names the god itself: "evidence\/testian\/testus\/testament\.yaml" is one argument too many\nUsage:/,
    ],
    [
      ["--root", root, "--index", GOD, "--json"],
      /^--json does not go with --index\nUsage:/,
    ],
    [
      ["--root", root, "testian/testia"],
      /^"testian\/testia" has no evidence: there is no evidence\/testian\/testia\/\nUsage:/,
    ],
    [
      ["--root", root, "evidence/testian/testus/saga.yaml"],
      /^"evidence\/testian\/testus\/saga\.yaml" is neither the key of a god \(<pantheon>\/<god>\) nor a path that exists\nUsage:/,
    ],
    [
      ["--root", root, "content/data/sources.yaml"],
      /^"content\/data\/sources\.yaml" is not a folder of evidence\/ or an evidence file /,
    ],
    [
      ["--root", root, INDEX],
      /^"evidence\/testian\/testus\/index\.md" is not a folder of evidence\/ or an evidence file /,
    ],
    [
      ["--root", join(root, "content")],
      /content has no evidence\/ folder\nUsage:/,
    ],
  ];
  for (const [argv, message] of cases) {
    const result = await run(...argv);
    assert.equal(result.code, 2, argv.join(" "));
    assert.deepEqual(result.out, [], argv.join(" "));
    assert.match(result.err.join("\n"), message, argv.join(" "));
  }
  assert.throws(
    () => parseArguments(["--release"]),
    /unknown option "--release"/,
  );
  assert.deepEqual(parseArguments(["--json", "greek/zeus", "--root", "x"]), {
    root: "x",
    json: true,
    index: [],
    check: false,
    limits: ["greek/zeus"],
  });
});

test("a project the evidence cannot be checked against fails with one line", async () => {
  const root = sampleRoot();
  rmSync(join(root, "sources", "names", "gods.json"));
  assert.deepEqual(await run("--root", root), {
    code: 1,
    out: [],
    err: [
      "evidence check: cannot run: the gods list cannot be read: gods.json: the file is missing",
    ],
  });
  // With no evidence file there is nothing to check it against.
  rmSync(join(root, "evidence", "testian"), { recursive: true });
  assert.deepEqual(await run("--root", root), {
    code: 0,
    out: ["evidence check: 0 files, 0 errors, 0 warnings, 0 notes: passed"],
    err: [],
  });
});

test("the tool as a command: the exit code and the output of the process", () => {
  const passing = spawnSync(process.execPath, [TOOL, "--root", sampleRoot()], {
    encoding: "utf8",
    cwd: REPOSITORY,
  });
  assert.equal(passing.status, 0, passing.stderr);
  assert.match(
    passing.stdout,
    /evidence check: 3 files, 0 errors, 0 warnings, 0 notes: passed\n$/,
  );
  const failing = spawnSync(
    process.execPath,
    [TOOL, "--root", rootWithFault()],
    {
      encoding: "utf8",
      cwd: REPOSITORY,
    },
  );
  assert.equal(failing.status, 1);
  assert.match(failing.stdout, /handbook\.yaml:40 error quote-not-found: /);
  assert.match(
    failing.stderr,
    /evidence check: 4 files, 1 error, 0 warnings, 0 notes: FAILED\n$/,
  );
  const usage = spawnSync(process.execPath, [TOOL, "--nonsense"], {
    encoding: "utf8",
    cwd: REPOSITORY,
  });
  assert.equal(usage.status, 2);
  assert.match(usage.stderr, /^unknown option "--nonsense"\nUsage:/);
});

// ---------------------------------------------------------------------------
// The overview

test("the overview of the fixture is the golden file, and is up to date", async () => {
  const root = sampleRoot();
  const golden = readFileSync(
    join(FIXTURES, "evidence", "sample", INDEX),
    "utf8",
  );
  assert.equal(indexPath(GOD), INDEX);
  const context = evidenceContextFromRoot(root);
  const check = checkEvidence(root, () => context, [FOLDER]);
  assert.equal(renderIndex(context, GOD, check.loaded), golden);
  // The order the files are handed in does not matter: the rank does.
  assert.equal(renderIndex(context, GOD, [...check.loaded].reverse()), golden);

  assert.deepEqual(await run("--root", root, "--index", GOD, "--check"), {
    code: 0,
    out: [
      "evidence check: 3 files, 0 errors, 0 warnings, 0 notes: passed",
      `unchanged    ${INDEX}`,
    ],
    err: [],
  });
});

test("what the overview holds", () => {
  const golden = readFileSync(
    join(FIXTURES, "evidence", "sample", INDEX),
    "utf8",
  );
  // Three parts, in this order.
  assert.deepEqual(
    golden.split("\n").filter((line) => line.startsWith("## ")),
    ["## Sources", "## By topic", "## By story"],
  );
  // The sources in the order of their rank, with coverage and counts.
  assert.ok(
    golden.includes(
      [
        "| Rank | Source | File | Harvested | Coverage | Passages | Quotes | Silent on |",
        "|---|---|---|---|---|---|---|---|",
        "| 1 | `testament` | [testament.yaml](testament.yaml) | 2026-12-23 | full | 5 | 6 | `consorts`, `birth` |",
        "| 2 | `ballad` | [ballad.yaml](ballad.yaml) | 2026-12-23 | full | 1 | 1 | `consorts`, `birth`, `festivals` |",
        "| 3 | `handbook` | [handbook.yaml](handbook.yaml) | 2026-12-22 | partial | 3 | 3 | `consorts`, `birth` |",
        "",
        "Not read, where the coverage is partial:",
        "",
        "- `handbook`: The other entries of the handbook were not searched for the name \\| they are not in the stored text.",
      ].join("\n"),
    ),
  );
  // The sources that cover the pantheon and were not harvested, and the
  // topics every harvested source is silent on.
  assert.ok(
    golden.includes(
      "No evidence file here yet, of the sources that cover this pantheon: `fragmenta`.",
    ),
  );
  assert.ok(
    golden.includes("Every source above is silent on: `consorts`, `birth`."),
  );
  // A topic: one line for a passage, in the order of the sources' rank, with
  // its name, its address as the file gives it, and what it says.
  assert.ok(
    golden.includes(
      [
        "### `domains`",
        "",
        "- `testament#t1` `trials 1–2`: Testus is the first of the sample gods and keeps the lamp of trials on the Mock Mountain.",
        "- `handbook#k2` `Testus`: Some say that Testia, not Testus, kept the lamp.",
        "",
        "### `symbols`",
      ].join("\n"),
    ),
  );
  // A variant says what it disagrees with.
  assert.ok(
    golden.includes(
      [
        "### `variant`",
        "",
        "- `handbook#k2` `Testus`: Some say that Testia, not Testus, kept the lamp. Note: Disagrees with testament t1, where Testus keeps the lamp.",
        "- `handbook#k3` `Testus`: Others make Nulla the mother of Testus. Note: Testament t2 names Protos alone, as the one who begat him.",
      ].join("\n"),
    ),
  );
  // The myths are listed story by story, in a part of their own.
  assert.ok(
    golden.includes(
      [
        "### `myth`",
        "",
        '2 passages in 1 story: under "By story" below.',
        "",
        "### `worship`",
      ].join("\n"),
    ),
  );
  assert.ok(
    golden.endsWith(
      [
        "## By story",
        "",
        "### `relighting-of-the-lamp`",
        "",
        "- `testament#t4` `lamps 1–2`: When the lamp goes out, Testus lights it again from a green spark, and the trials begin anew.",
        "- `ballad#b1` `1–2`: The first of the gods of trials is called Probus here. He guards the lamps on the Mock Mountain, and his sister counts the trials.",
        "",
      ].join("\n"),
    ),
  );
  // A topic without a passage, and who is silent on it.
  assert.ok(
    golden.includes(
      [
        "### `consorts`",
        "",
        "No passage.",
        "",
        "Silent:",
        "",
        "- `testament`: No page names a consort.",
        "- `ballad`: The ballad names no consort.",
        "- `handbook`: The entry names no consort.",
      ].join("\n"),
    ),
  );
  // Every passage stands under each of its topics but that of the myths,
  // and under its story: the overview leaves none out.
  const named = (part: string): string[] =>
    [...part.matchAll(/^- `([^`#]+#[^`]+)` /gm)].map((match) => match[1] ?? "");
  const stories = golden.indexOf("## By story");
  assert.deepEqual(
    [
      ...new Set([
        ...named(golden.slice(0, stories)),
        ...named(golden.slice(stories)),
      ]),
    ].sort(),
    [
      "ballad#b1",
      "handbook#k1",
      "handbook#k2",
      "handbook#k3",
      "testament#t1",
      "testament#t2",
      "testament#t3",
      "testament#t4",
      "testament#t5",
    ],
  );
  assert.equal(named(golden.slice(0, stories)).length, 14);
  assert.deepEqual(named(golden.slice(stories)), ["testament#t4", "ballad#b1"]);
});

test("a line of the overview gives the opening of what a passage says", async () => {
  assert.equal(summaryOf("  Short,\n  on two lines. "), "Short, on two lines.");
  const exact = `${"word ".repeat(29)}words`;
  assert.equal(exact.length, SUMMARY_LENGTH);
  assert.equal(summaryOf(exact), exact);
  // Cut after a whole word, and never longer than the limit and the mark.
  const long = `${"word ".repeat(29)}words and more`;
  assert.equal(summaryOf(long), `${exact}…`);
  assert.equal(
    summaryOf(`${"word ".repeat(29)}wordsandmore of it`),
    `${"word ".repeat(28)}word…`,
  );
  // One long word is cut at the limit; a character is never cut in two.
  assert.equal(summaryOf("𝔞".repeat(200)), `${"𝔞".repeat(SUMMARY_LENGTH)}…`);

  // In the overview: the opening under each topic of the passage, and an
  // address that reads like the number of a list stays as it is written.
  const root = sampleRoot();
  const says = `Testus carries a checkered staff ${"and a lamp ".repeat(20)}in his hand.`;
  edit(
    root,
    TESTAMENT,
    swap(
      "says: Testus carries a checkered staff in his hand.",
      `says: ${says}`,
    ),
  );
  edit(root, BALLAD, swap('passage: "1–2"', 'passage: "1.5"'));
  assert.equal((await run("--root", root, "--index", GOD)).code, 0);
  const written = readFileSync(join(root, INDEX), "utf8");
  const lines = written
    .split("\n")
    .filter((line) => line.startsWith("- `testament#t3` `trials 5`: "));
  assert.equal(lines.length, 2, "under symbols and under appearance");
  for (const line of lines) {
    assert.match(line, /and a lamp and a…$/);
    assert.ok(
      line.length <=
        "- `testament#t3` `trials 5`: ".length + SUMMARY_LENGTH + 1,
    );
  }
  assert.equal(written.includes(says), false);
  assert.ok(written.includes("- `ballad#b1` `1.5`: The first of the gods"));
});

test("--index writes the overview, and --check tells a stale or a missing one", async () => {
  const root = sampleRoot();
  const path = join(root, INDEX);
  const golden = readFileSync(path, "utf8");
  edit(
    root,
    TESTAMENT,
    swap(
      "says: Testus carries a checkered staff in his hand.",
      "says: Testus carries a staff.",
    ),
  );

  const stale = await run("--root", root, "--index", GOD, "--check");
  assert.equal(stale.code, 1);
  assert.deepEqual(stale.err, [
    `out of date  ${INDEX}: run the tool without --check`,
  ]);
  assert.equal(readFileSync(path, "utf8"), golden);

  assert.deepEqual(await run("--root", root, "--index", GOD), {
    code: 0,
    out: [
      "evidence check: 3 files, 0 errors, 0 warnings, 0 notes: passed",
      `written      ${INDEX}`,
    ],
    err: [],
  });
  const written = readFileSync(path, "utf8");
  assert.notEqual(written, golden);
  assert.ok(
    written.includes("- `testament#t3` `trials 5`: Testus carries a staff."),
  );
  assert.equal((await run("--root", root, "--index", GOD, "--check")).code, 0);
  assert.deepEqual(
    (await run("--root", root, "--index", GOD)).out[1],
    `unchanged    ${INDEX}`,
  );

  rmSync(path);
  const missing = await run("--root", root, "--index", GOD, "--check");
  assert.equal(missing.code, 1);
  assert.deepEqual(missing.err, [
    `missing      ${INDEX}: run the tool without --check`,
  ]);
  assert.equal(existsSync(path), false);
});

test("the check itself tells an overview that is out of date", async () => {
  const root = sampleRoot();
  edit(
    root,
    TESTAMENT,
    swap(
      "says: Testus carries a checkered staff in his hand.",
      "says: Testus carries a staff.",
    ),
  );
  const stale = `${INDEX} error index-stale: the overview is not what the evidence files give now: write it again with "node tools/evidence/check.ts --index ${GOD}"`;
  assert.deepEqual(await run("--root", root), {
    code: 1,
    out: [stale, NO_INDEX_NOTE],
    err: ["evidence check: 3 files, 1 error, 0 warnings, 0 notes: FAILED"],
  });
  // By the god too; one file of the god is not all the overview is made of.
  assert.equal((await run("--root", root, GOD)).code, 1);
  assert.equal((await run("--root", root, TESTAMENT)).code, 0);
  const json = await run("--root", root, "--json");
  assert.equal(json.code, 1);
  const document = JSON.parse(json.out[0] ?? "") as {
    count: Record<string, number>;
    findings: { code: string; file: string }[];
  };
  assert.deepEqual(document.count, { error: 1, warning: 0, note: 0 });
  assert.deepEqual(
    document.findings.map((item) => [item.code, item.file]),
    [["index-stale", INDEX]],
  );
  // An overview edited by hand is out of date as well.
  const edited = sampleRoot();
  edit(edited, INDEX, (text) => text.replace("checkered", "chequered"));
  assert.deepEqual((await run("--root", edited)).out[0], stale);
  // Files that fail give no overview to compare with: their errors are said.
  edit(root, TESTAMENT, swap("- id: t3", "- id: t1"));
  const faulty = await run("--root", root);
  assert.equal(faulty.code, 1);
  assert.equal(faulty.out.length, 2);
  assert.match(faulty.out[0] ?? "", /testament\.yaml:40 error passage-id: /);
  // Written again, the check passes; and a god without an overview passes.
  edit(
    root,
    TESTAMENT,
    swap(
      '- id: t1\n    work: trials\n    passage: "5"',
      '- id: t3\n    work: trials\n    passage: "5"',
    ),
  );
  assert.equal((await run("--root", root, "--index", GOD)).code, 0);
  assert.equal((await run("--root", root)).code, 0);
  rmSync(join(root, INDEX));
  assert.equal((await run("--root", root)).code, 0);
});

test("no overview is made of files that fail the check, or of none", async () => {
  const root = rootWithFault();
  const result = await run("--root", root, "--index", "mockish/testus");
  assert.equal(result.code, 1);
  assert.equal(result.out.length, 1);
  assert.match(
    result.out[0] ?? "",
    /handbook\.yaml:40 error quote-not-found: /,
  );
  assert.deepEqual(result.err, [
    "evidence check: 1 file, 1 error, 0 warnings, 0 notes: FAILED; evidence/mockish/testus/index.md is not written: an overview is made of files that pass",
  ]);
  assert.equal(
    existsSync(join(root, "evidence/mockish/testus/index.md")),
    false,
  );

  const none = await run("--root", root, "--index", "testian/testia");
  assert.equal(none.code, 1);
  assert.deepEqual(none.err, [
    '"testian/testia" has no evidence: there is no evidence/testian/testia/',
  ]);
  // The other god's overview is still written in the same run.
  rmSync(join(root, INDEX));
  const both = await run(
    "--root",
    root,
    "--index",
    "mockish/testus",
    "--index",
    GOD,
  );
  assert.equal(both.code, 1);
  assert.equal(both.out[both.out.length - 1], `written      ${INDEX}`);
});
