import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  SourcesError,
  loadSources,
  loadSourcesFile,
  parseSources,
  rankOf,
  scansOf,
  sourceById,
  unknownSourceIds,
} from "../../tools/lib/sources.ts";

const EXPECTED_IDS = [
  "hesiod",
  "iliad",
  "iliada",
  "odyssey",
  "odyseja",
  "homeric-hymns",
  "apollodorus",
  "aeneid",
  "eneida",
  "fasti",
  "metamorphoses",
  "przemiany",
  "livy",
  "poetic-edda",
  "prose-edda",
  "edda-lelewel",
  "saxo",
  "heimskringla",
  "book-of-the-dead",
  "book-of-the-dead-renouf",
  "legends-of-the-gods",
  "egipt-starozytny",
  "isis-and-osiris",
  "golden-ass",
  "herodotus",
  "herodot",
  "diodorus",
  "edition-notes",
  "smith",
  "bulfinch",
  "gods-of-the-egyptians",
  "breasted",
  "mueller",
  "swiecicki",
  "originals",
  "hyginus",
  "juengere-edda",
];

/** A small, well-formed file in the shape of SOURCES.md. */
const GOOD = `# Source materials

## Ranked list

| # | ID | Group | Work | Language | Translator or editor (died) | Published | Covers |
|---|---|---|---|---|---|---|---|
| 1 | \`alpha\` | A | First, *Work* | English | A. Translator (1900) | 1890 | Greek |
| 2 | \`beta-2\` | B | Second | Polish | B. Translator (1901) | 1891 | Norse |
| 3 | \`gamma\` | C | Third | Latin | C. Editor (1902) | 1892 | Roman |

## Where to read

Some words before the table.

| # | Work | Scan | Printing |
|---|---|---|---|
| 1, 3 | First and third | [Internet Archive](https://archive.org/details/first00work) | 1890 |
| 2 | Second | Polona: [vol. 1](https://polona.pl/preview/062eb9ac-f91c-4482-8b56-dec602eee69b), [vol. 2](https://polona.pl/preview/1dc46930-dec0-4b7d-a5a2-723744a654e0) | 1891, 1892 |

After the table.
`;

function failsWith(markdown: string, pattern: RegExp): void {
  assert.throws(
    () => parseSources(markdown, "fixture.md"),
    (error: unknown) => {
      assert.ok(error instanceof SourcesError, String(error));
      assert.match(error.message, pattern);
      return true;
    },
  );
}

test("the real SOURCES.md has 37 sources with the expected IDs and ranks", () => {
  const sources = loadSources();
  assert.equal(sources.length, 37);
  assert.deepEqual(
    sources.map((s) => s.id),
    EXPECTED_IDS,
  );
  assert.deepEqual(
    sources.map((s) => s.rank),
    EXPECTED_IDS.map((_, i) => i + 1),
  );
  const hesiod = sourceById("hesiod");
  assert.equal(hesiod?.work, "Hesiod, Theogony and Works and Days");
  assert.equal(hesiod?.workMarkdown, "Hesiod, *Theogony* and *Works and Days*");
  assert.equal(hesiod?.group, "A");
  assert.equal(hesiod?.language, "English");
  assert.equal(hesiod?.translator, "H. G. Evelyn-White (1924)");
  assert.equal(hesiod?.published, "1914");
  assert.equal(hesiod?.covers, "Greek");
});

test("rankOf gives the rank and rejects an unknown ID", () => {
  assert.equal(rankOf("hesiod"), 1);
  assert.equal(rankOf("poetic-edda"), 14);
  assert.equal(rankOf("juengere-edda"), 37);
  assert.ok(
    rankOf("iliad") < rankOf("iliada"),
    "English Iliad outranks the Polish one",
  );
  assert.throws(() => rankOf("zeus"), /unknown source ID "zeus"/);
  assert.equal(sourceById("zeus"), undefined);
});

test("unknownSourceIds names every ID that is not in the list, once", () => {
  assert.deepEqual(unknownSourceIds(["hesiod", "nope", "iliad", "nope", "x"]), [
    "nope",
    "x",
  ]);
  assert.deepEqual(unknownSourceIds(EXPECTED_IDS), []);
});

test('the real "Where to read" table maps scans to sources', () => {
  const file = loadSourcesFile();
  assert.equal(file.whereToRead.length, 34);
  const first = file.whereToRead[0];
  assert.deepEqual(first?.ranks, [1, 6]);
  assert.deepEqual(first?.sourceIds, ["hesiod", "homeric-hymns"]);
  assert.equal(first?.scans[0]?.originId, "hesiodhomerichym00hesi_0");
  assert.equal(first?.printing, "1914");
  // One scan serves two sources.
  assert.deepEqual(scansOf("hesiod"), scansOf("homeric-hymns"));
  // One source has several volumes, in table order.
  assert.deepEqual(
    scansOf("iliada").map((s) => [s.label, s.provider]),
    [
      ["vol. 1", "polona"],
      ["vol. 2", "polona"],
      ["vol. 3", "polona"],
    ],
  );
  assert.deepEqual(
    scansOf("iliad").map((s) => s.originId),
    ["iliadmurray01homeuoft", "in.ernet.dli.2015.57762"],
  );
  // Sources without a scan of their own.
  assert.deepEqual(scansOf("edition-notes"), []);
  assert.deepEqual(scansOf("originals"), []);
  assert.throws(() => scansOf("zeus"), /unknown source ID/);
  const scans = file.whereToRead.flatMap((r) => r.scans);
  assert.equal(scans.length, 51);
  assert.equal(scans.filter((s) => s.provider === "polona").length, 12);
});

test("a well-formed fixture parses", () => {
  const file = parseSources(GOOD, "fixture.md");
  assert.deepEqual(
    file.sources.map((s) => [s.rank, s.id, s.line]),
    [
      [1, "alpha", 7],
      [2, "beta-2", 8],
      [3, "gamma", 9],
    ],
  );
  assert.equal(file.sources[0]?.work, "First, Work");
  assert.deepEqual(file.whereToRead[0]?.sourceIds, ["alpha", "gamma"]);
  assert.equal(file.whereToRead[1]?.scans.length, 2);
  assert.equal(file.whereToRead[1]?.line, 18);
});

test("a duplicate ID fails with both line numbers", () => {
  failsWith(
    GOOD.replace("`gamma`", "`alpha`"),
    /fixture\.md:9: duplicate ID "alpha" \(first used on line 7\)/,
  );
});

test("a badly formed ID fails", () => {
  failsWith(
    GOOD.replace("`beta-2`", "`Beta_2`"),
    /fixture\.md:8: badly formed ID/,
  );
  failsWith(
    GOOD.replace("`beta-2`", "beta-2"),
    /fixture\.md:8: badly formed ID/,
  );
  failsWith(GOOD.replace("`beta-2`", "``"), /fixture\.md:8: badly formed ID/);
  failsWith(
    GOOD.replace("`beta-2`", "`beta--2`"),
    /fixture\.md:8: badly formed ID/,
  );
});

test("a malformed row fails with its line number", () => {
  // A cell is missing.
  failsWith(
    GOOD.replace("| 2 | `beta-2` | B | Second |", "| 2 | `beta-2` | B |"),
    /fixture\.md:8: malformed table row: 7 cells, but the header has 8/,
  );
  // The closing bar is missing.
  failsWith(
    GOOD.replace("| 1892 | Roman |", "| 1892 | Roman"),
    /fixture\.md:9: malformed table row: it must start and end with "\|"/,
  );
  // Text runs into the table.
  failsWith(
    GOOD.replace("| 3 | `gamma`", "oops\n| 3 | `gamma`"),
    /fixture\.md:9: malformed table row/,
  );
});

test("ranks must run 1, 2, 3 in row order", () => {
  failsWith(
    GOOD.replace("| 3 | `gamma`", "| 4 | `gamma`"),
    /fixture\.md:9: the "#" cell is "4", expected 3/,
  );
  failsWith(
    GOOD.replace("| 2 | `beta-2`", "| two | `beta-2`"),
    /fixture\.md:8/,
  );
});

test("a missing ID column or table fails", () => {
  failsWith(
    GOOD.replace("| # | ID | Group |", "| # | Key | Group |"),
    /fixture\.md:5: the table has no "ID" column/,
  );
  failsWith(
    GOOD.replace("## Ranked list", "## Ranking"),
    /heading "## Ranked list" not found/,
  );
  failsWith(
    GOOD.replace("|---|---|---|---|---|---|---|---|\n", ""),
    /fixture\.md:6: malformed delimiter row/,
  );
});

test('"Where to read" rejects unknown ranks, unknown hosts and repeats', () => {
  failsWith(
    GOOD.replace("| 1, 3 | First", "| 1, 9 | First"),
    /fixture\.md:17: rank 9 is not in the ranked list/,
  );
  failsWith(
    GOOD.replace("| 2 | Second | Polona", "| 3 | Second | Polona"),
    /fixture\.md:18: rank 3 already has a row on line 17/,
  );
  failsWith(
    GOOD.replace(
      "https://archive.org/details/first00work",
      "https://example.org/book",
    ),
    /fixture\.md:17: scan link "https:\/\/example\.org\/book" is not/,
  );
  failsWith(
    GOOD.replace(
      "1dc46930-dec0-4b7d-a5a2-723744a654e0",
      "062eb9ac-f91c-4482-8b56-dec602eee69b",
    ),
    /fixture\.md:18: scan .* is already listed on line 18/,
  );
  failsWith(
    GOOD.replace(
      "[Internet Archive](https://archive.org/details/first00work)",
      "none",
    ),
    /fixture\.md:17: the "Scan" cell has no link/,
  );
});

test("list.ts prints every rank and fails on an unknown ID", () => {
  const tool = fileURLToPath(
    new URL("../../tools/sources/list.ts", import.meta.url),
  );
  const list = spawnSync(process.execPath, [tool], { encoding: "utf8" });
  assert.equal(list.status, 0, list.stderr);
  const lines = list.stdout.trim().split("\n");
  assert.equal(lines.length, 37);
  EXPECTED_IDS.forEach((id, i) => {
    assert.match(lines[i] ?? "", new RegExp(`^ ?${i + 1}  ${id} `));
  });
  const good = spawnSync(
    process.execPath,
    [tool, "--check", "hesiod", "saxo"],
    {
      encoding: "utf8",
    },
  );
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /saxo: rank 17/);
  const bad = spawnSync(process.execPath, [tool, "--check", "hesiod", "zeus"], {
    encoding: "utf8",
  });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /unknown source ID "zeus"/);
});
