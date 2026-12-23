// What stands in for the rebuild where an index cannot be built again, and
// what ties a "confirmed" scheme to its sample check:
//
// - an index is written by hand only for a volume without recognised text,
//   and it must be the file that was sealed (hand-indexes.json);
// - a confirmed scheme has its sample check on file (checks/<source>.md);
// - the command line refuses what it does not know.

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

import {
  checkIndex,
  checkSampleChecks,
  readSampleCheck,
  sealHandIndex,
  verifyPassages,
} from "../../tools/lib/passages-build.ts";
import {
  PASSAGES_ROOT,
  clearPassagesCache,
  compareText,
  isHeadword,
  loadIndex,
  loadSchemes,
  loadSeals,
  sealOf,
} from "../../tools/lib/passages.ts";
import type { PassagesOptions, VolumeIndex } from "../../tools/lib/passages.ts";
import { main } from "../../tools/sources/passages.ts";

const FIXTURE = fileURLToPath(new URL("./fixtures/passages/", import.meta.url));
const VOLUMES = [
  { id: "wiersze", sources: ["iliada"] },
  { id: "dwujezyczne", sources: ["przemiany", "metamorphoses"] },
  { id: "strony", sources: ["odyseja"] },
  { id: "slownik", sources: ["smith"], text: "none" as const },
  { id: "tylko-w-planie", sources: ["iliada"] },
];
const optionsAt = (root: string): PassagesOptions => ({
  root,
  libraryRoot: join(root, "library"),
  volumes: VOLUMES,
});

const temporary: string[] = [];
function copyOfFixture(): string {
  const folder = mkdtempSync(join(tmpdir(), "numina-passages-"));
  temporary.push(folder);
  cpSync(FIXTURE, folder, { recursive: true });
  clearPassagesCache();
  return folder;
}
after(() => {
  for (const folder of temporary)
    rmSync(folder, { recursive: true, force: true });
});

function problemsOf(options: PassagesOptions): string {
  clearPassagesCache();
  return verifyPassages(options).problems.join("\n");
}

/** Runs the command line with its output held back; returns status and output. */
function command(...argv: string[]): { status: number; text: string } {
  const lines: string[] = [];
  const { log, error } = console;
  console.log = (...parts: unknown[]) => void lines.push(parts.join(" "));
  console.error = (...parts: unknown[]) => void lines.push(parts.join(" "));
  try {
    return { status: main(argv), text: lines.join("\n") };
  } finally {
    console.log = log;
    console.error = error;
  }
}

// ---------------------------------------------------------------------------
// Indexes written by hand

test("the fixture's hand index is the file that was sealed", () => {
  const seals = loadSeals(optionsAt(FIXTURE));
  assert.deepEqual(Object.keys(seals), ["slownik"]);
  assert.equal(
    seals["slownik"],
    sealOf(readFileSync(join(FIXTURE, "index", "slownik.json"), "utf8")),
  );
});

test("a hand index that was edited after it was sealed is refused, until it is sealed again", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  const path = join(root, "index", "slownik.json");
  // A sound edit: the index has no fault, only nobody vouched for it.
  writeFileSync(
    path,
    readFileSync(path, "utf8").replace('"Zeus": [10, 11]', '"Zeus": [10, 12]'),
  );
  const result = verifyPassages(options);
  assert.equal(result.problems.length, 1);
  assert.match(
    result.problems[0] ?? "",
    /^slownik\.json: the index written by hand is not the file that was sealed in hand-indexes\.json: it was edited afterwards\. .*passages\.ts seal slownik/,
  );
  assert.deepEqual(result.byHand, []);
  // No check can lean on it either.
  assert.throws(
    () => loadIndex("slownik", options),
    /the index written by hand is not the file that was sealed/,
  );

  assert.equal(sealHandIndex("slownik", options), "changed");
  assert.equal(sealHandIndex("slownik", options), "unchanged");
  assert.deepEqual(verifyPassages(options).problems, []);
  assert.deepEqual(verifyPassages(options).byHand, ["slownik"]);
  assert.deepEqual(
    loadIndex("slownik", options)?.parts[1]?.entries?.["Zeus"],
    [10, 12],
  );
});

test("a hand index without a seal, and a seal without a hand index", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  const sealsPath = join(root, "hand-indexes.json");
  rmSync(sealsPath);
  assert.match(
    problemsOf(options),
    /^slownik\.json: the index is written by hand and has no seal in hand-indexes\.json/,
  );
  assert.throws(() => loadIndex("slownik", options), /has no seal/);
  assert.equal(sealHandIndex("slownik", options), "new");
  assert.equal(problemsOf(options), "");

  const seals = JSON.parse(readFileSync(sealsPath, "utf8")) as {
    sealed: Record<string, string>;
  };
  seals.sealed["wiersze"] = "0".repeat(64);
  writeFileSync(sealsPath, JSON.stringify(seals));
  assert.match(
    problemsOf(options),
    /^hand-indexes\.json: "wiersze" is sealed, but it has no index written by hand: remove the entry$/,
  );
  writeFileSync(sealsPath, JSON.stringify({ format: 1, sealed: ["slownik"] }));
  assert.match(
    problemsOf(options),
    /hand-indexes\.json: expected \{"format": 1/,
  );
});

test("a volume with stored text cannot have an index written by hand", () => {
  // The profile is taken away and the index is marked as written by hand:
  // without the rule, nothing would build it again, and any edit would pass.
  const root = copyOfFixture();
  const options = optionsAt(root);
  rmSync(join(root, "profiles", "strony.json"));
  rmSync(join(root, "overrides", "strony.json"));
  const path = join(root, "index", "strony.json");
  const index = JSON.parse(readFileSync(path, "utf8")) as VolumeIndex;
  index.text = null;
  index.parts = index.parts.map((part) =>
    part.id === "book-1" ? { ...part, spans: [[3, 5, 5]] } : part,
  );
  writeFileSync(path, JSON.stringify(index));
  const result = verifyPassages(options);
  assert.match(
    result.problems.join("\n"),
    /^strony\.json: the volume has stored text and no profile\. An index is written by hand only for a volume without recognised text/,
  );
  assert.deepEqual(result.byHand, ["slownik"]);
  assert.deepEqual(result.verified, ["wiersze", "dwujezyczne"]);
  assert.throws(
    () => loadIndex("strony", options),
    /marked as written by hand \("text": null\), but the volume has recognised text/,
  );
  // It cannot be sealed into acceptance.
  assert.throws(
    () => sealHandIndex("strony", options),
    /an index is written by hand only for a volume that the fetch plan lists with "text": "none"/,
  );
  // Nor can a built index be sealed.
  assert.throws(
    () => sealHandIndex("wiersze", options),
    /only an index written by hand \("text": null\) is sealed/,
  );
});

test("a hand index for a volume that is planned with recognised text is refused", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  // "tylko-w-planie" is not fetched yet; its plan entry does not say "none".
  const index = JSON.parse(
    readFileSync(join(root, "index", "slownik.json"), "utf8"),
  ) as VolumeIndex;
  index.volume = "tylko-w-planie";
  index.parts = index.parts.filter((part) => part.kind !== "text");
  writeFileSync(
    join(root, "index", "tylko-w-planie.json"),
    JSON.stringify(index),
  );
  assert.match(
    problemsOf(options),
    /^tylko-w-planie\.json: an index is written by hand only for a volume that the fetch plan lists with "text": "none"; "tylko-w-planie" is planned with recognised text/,
  );
});

test("an index with faults is not sealed", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  const path = join(root, "index", "slownik.json");
  writeFileSync(
    path,
    readFileSync(path, "utf8").replace('"Zeus": [10, 11]', '"Zeus": [10, 25]'),
  );
  assert.throws(
    () => sealHandIndex("slownik", options),
    /the index has faults and was not sealed: .*the entry "Zeus" names scan page 25/,
  );
});

test("the hand indexes of the project are sealed", () => {
  // The real files: every index with "text": null has its seal.
  const folder = join(PASSAGES_ROOT, "index");
  const seals = loadSeals();
  const byHand: string[] = [];
  for (const file of readdirSync(folder)) {
    const text = readFileSync(join(folder, file), "utf8");
    if ((JSON.parse(text) as VolumeIndex).text !== null) continue;
    const id = file.replace(/\.json$/, "");
    byHand.push(id);
    assert.equal(seals[id], sealOf(text), id);
  }
  assert.deepEqual(Object.keys(seals).sort(), byHand.sort());
});

// ---------------------------------------------------------------------------
// The one form of a headword, and an order that does not depend on the machine

test("a headword in an index is written as an address writes it", () => {
  assert.ok(isHeadword("Zeus"));
  assert.ok(isHeadword("Acca Laurentia"));
  for (const text of ["zeus", "ZEUS", "Acca laurentia", "", " Zeus"]) {
    assert.ok(!isHeadword(text), text);
  }
  const index = loadIndex("slownik", optionsAt(FIXTURE));
  assert.ok(index !== null);
  const part = index.parts.find((p) => p.id === "entries");
  assert.ok(part !== undefined);
  const changed: VolumeIndex = {
    ...index,
    parts: index.parts.map((p) =>
      p === part ? { ...part, entries: { ...part.entries, ZEUS: [12] } } : p,
    ),
  };
  assert.deepEqual(checkIndex(index, optionsAt(FIXTURE)), []);
  assert.match(
    checkIndex(changed, optionsAt(FIXTURE)).join("\n"),
    /the entry "ZEUS" is not written as an address writes a headword/,
  );
});

test("ids are ordered by their code units, not by the locale of the machine", () => {
  // localeCompare puts "a" before "B" in most locales and "ä" beside "a";
  // the built indexes must come out the same everywhere.
  assert.deepEqual(["b", "a-2", "B", "a", "ä", "a-10"].sort(compareText), [
    "B",
    "a",
    "a-10",
    "a-2",
    "b",
    "ä",
  ]);
  assert.equal(compareText("x", "x"), 0);
});

// ---------------------------------------------------------------------------
// A confirmed scheme has its sample check on file

const CHECK = (rows: string): string =>
  `# \`x\`: sample check\n\n## Samples\n\nHow it was done.\n\n| Address | Volume | Scan page | Printed | Verdict | Note |\n| --- | --- | --- | --- | --- | --- |\n${rows}\n\n## After\n\n| a | Verdict |\n| --- | --- |\n| b | wrong |\n`;

test("the table of samples of a check file is read by its verdicts", () => {
  assert.deepEqual(
    readSampleCheck(
      CHECK(
        "| 1.1 | v | 3 | 1 | right | a note with a bar \\| in it |\n| 1.2 | v | 4 | – | right | |",
      ),
      "x.md",
    ),
    { right: 2, other: [] },
  );
  assert.deepEqual(
    readSampleCheck(
      CHECK("| 1.1 | v | 3 | 1 | right | |\n| 1.2 | v | 4 | 2 | wrong | |"),
      "x.md",
    ),
    { right: 1, other: ['1.2: "wrong"'] },
  );
  assert.throws(
    () => readSampleCheck("# x\n\nAll ten were right.\n", "x.md"),
    /x\.md: no "## Samples" section/,
  );
  assert.throws(
    () =>
      readSampleCheck(
        "## Samples\n\n| Address | Note |\n| --- | --- |\n",
        "x.md",
      ),
    /has no "Verdict" column/,
  );
  assert.throws(
    () => readSampleCheck("## Samples\n\nTen, all right.\n", "x.md"),
    /has no table of the checked samples/,
  );
});

test("verify fails on a confirmed scheme without its sample check", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  assert.equal(problemsOf(options), "");
  assert.deepEqual(
    verifyPassages(options).sampleChecks.map((c) => `${c.source} ${c.right}`),
    ["iliada 2", "odyseja 1", "przemiany 1", "edition-notes 1"],
  );

  // "provisional" turned into "confirmed" by hand, with nothing behind it.
  const schemesPath = join(root, "schemes.json");
  const schemes = readFileSync(schemesPath, "utf8");
  const file = JSON.parse(schemes) as {
    schemes: { source: string; status: string; toConfirm?: string[] }[];
  };
  const hesiod = file.schemes.find((s) => s.source === "hesiod");
  assert.ok(hesiod !== undefined);
  assert.equal(hesiod.status, "provisional");
  hesiod.status = "confirmed";
  delete hesiod.toConfirm;
  writeFileSync(schemesPath, JSON.stringify(file));
  assert.match(
    problemsOf(options),
    /^schemes: "hesiod" is "confirmed", but there is no sample check checks\/hesiod\.md/,
  );
  writeFileSync(schemesPath, schemes);

  // A sample that was not right; a file without the table.
  const check = join(root, "checks", "odyseja.md");
  const text = readFileSync(check, "utf8");
  writeFileSync(
    check,
    text.replace("| right |", "| wrong: the page shows 7 |"),
  );
  assert.match(
    problemsOf(options),
    /^checks\/odyseja\.md: "odyseja" is "confirmed", but 1 sample has another verdict than "right" \(1 p\. 6: "wrong: the page shows 7"\)$/,
  );
  writeFileSync(check, "# `odyseja`: sample check\n\nAll were right.\n");
  assert.match(
    problemsOf(options),
    /^checks\/odyseja\.md: no "## Samples" section/,
  );
  rmSync(check);
  assert.match(problemsOf(options), /no sample check checks\/odyseja\.md/);
});

test("every confirmed scheme of the project has its sample check on file", () => {
  // The real files, not the fixture.
  clearPassagesCache();
  const { problems, sampleChecks } = checkSampleChecks();
  assert.deepEqual(problems, []);
  assert.deepEqual(
    sampleChecks.map((check) => check.source),
    loadSchemes()
      .schemes.filter((scheme) => scheme.status === "confirmed")
      .map((scheme) => scheme.source),
  );
  for (const check of sampleChecks) assert.ok(check.right >= 1, check.source);
});

// ---------------------------------------------------------------------------
// The command line

test("the command line refuses options and arguments it does not know", () => {
  // A misspelt "--complete" must not run "verify" without the completeness
  // check and report success.
  const misspelt = command("verify", "--complet");
  assert.equal(misspelt.status, 2);
  assert.match(misspelt.text, /^unknown option --complet\nusage:/);
  for (const argv of [
    ["verify", "now"],
    ["schemes", "--all"],
    ["modes", "x"],
    ["build"],
    ["build", "--all", "wiersze"],
    ["build", "wiersze", "--dry"],
    ["build", "wiersze", "--root"],
    ["seal"],
    ["seal", "slownik", "--force"],
    ["resolve", "iliada"],
    ["resolve", "iliada", "1.1", "extra"],
    ["page", "iliada-1"],
    ["page", "iliada-1", "x"],
    ["page", "iliada-1", "5", "--verbose"],
    ["check", "iliada", "1.567", "iliada-1"],
    ["check", "iliada", "1.567", "iliada-1", "x"],
    ["check", "iliada", "1.567", "iliada-1", "46", "--strict"],
    ["sample", "iliada", "--sed", "1"],
    ["sample", "iliada", "--seed"],
    ["sample", "iliada", "--count", "0"],
    ["sample"],
    ["nothing"],
    [],
  ]) {
    const result = command(...argv);
    assert.equal(result.status, 2, argv.join(" "));
    assert.match(result.text, /usage:/, argv.join(" "));
  }
});
