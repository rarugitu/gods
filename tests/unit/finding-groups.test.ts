// One note for a volume whose line numbers are all an estimate
// (tools/lib/finding-groups.ts), from the passage index of the repository to
// the lines that the content check and the evidence check print.

import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  main as contentCheck,
  printFindings,
} from "../../tools/content/check.ts";
import { main as evidenceCheck } from "../../tools/evidence/check.ts";
import { libraryFromRoot } from "../../tools/lib/content-rules.ts";
import type { Finding } from "../../tools/lib/content-rules.ts";
import { passageCheckerFromRoot } from "../../tools/lib/content-rules-passages.ts";
import { groupWholeVolumes } from "../../tools/lib/finding-groups.ts";
import { resolve } from "../../tools/lib/passages.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));

const note = (
  file: string,
  line: number,
  message: string,
  wholeVolume?: string,
): Finding => ({
  code: "passage-approximate",
  severity: "note",
  file,
  line,
  path: `summary[${line}].cites[0].passage`,
  message,
  ...(wholeVolume === undefined ? {} : { wholeVolume }),
});

test("the notes on a whole volume are printed as one per file and volume", () => {
  const findings = [
    note("a.yaml", 1, "estimate", "verse-1"),
    note("a.yaml", 2, "the numbering jumps"),
    note("a.yaml", 3, "estimate", "verse-1"),
    // A second note on the same passage: a note more, no passage more.
    note("a.yaml", 3, "estimate of the next page", "verse-1"),
    note("a.yaml", 4, "estimate", "verse-2"),
    note("b.yaml", 1, "estimate", "verse-1"),
    note("b.yaml", 2, "estimate", "verse-1"),
  ];
  const lines: string[] = [];
  printFindings(findings, (line) => lines.push(line));
  assert.deepEqual(
    lines.map((line) => line.replace(/: all line numbers .*\[/u, ": … [")),
    [
      "a.yaml",
      '  note: 2 passages from "verse-1" (3 notes): … [passage-approximate]',
      "  note :2 summary[2].cites[0].passage: the numbering jumps [passage-approximate]",
      // One alone keeps its place in the file.
      "  note :4 summary[4].cites[0].passage: estimate [passage-approximate]",
      "b.yaml",
      '  note: 2 passages from "verse-1": … [passage-approximate]',
    ],
  );
  // It says what to do, and where the single ones are.
  assert.match(lines[1] ?? "", /Read each passage on its scan page.*--json/u);
  // The findings themselves are untouched.
  assert.equal(findings.length, 7);
  assert.equal(findings[0]?.message, "estimate");
});

test("only an estimate of the whole volume counts as one", () => {
  const checker = passageCheckerFromRoot(
    REPOSITORY,
    libraryFromRoot(REPOSITORY),
  );
  const ask = (source: string, passage: string, volume: string) => {
    const page = resolve(source, passage)
      .items.flatMap((item) => item.places)
      .find((place) => place.volume === volume)?.page;
    assert.ok(page !== undefined, `${source} ${passage}`);
    return checker({ source, passage, volume, page, pages: [page] });
  };
  // Every page of the English lines is an estimate.
  const throughout = ask("fasti", "1.1", "fasti-1");
  assert.equal(throughout.approximate, true);
  assert.equal(throughout.wholeVolume, "fasti-1");
  // The index has the passage on the next page, and only its margin of error
  // allows this one: a note about this passage, in the same volume.
  const margin = checker({
    source: "fasti",
    passage: "4.203–206",
    volume: "fasti-1",
    page: 229,
    pages: [229],
  });
  assert.equal(margin.approximate, true);
  assert.match(margin.message, /the index itself puts .* on scan page 231/u);
  assert.equal(margin.wholeVolume, undefined);
  // Two pages of this book are: the note says something about the passage.
  const single = ask("eneida", "3.390", "eneida");
  assert.equal(single.approximate, true);
  assert.match(single.message, /are an estimate/u);
  assert.equal(single.wholeVolume, undefined);
});

for (const [name, check] of [
  ["evidence", evidenceCheck],
  ["content", contentCheck],
] as const) {
  test(`the ${name} check prints one line per volume, and every note in --json`, async () => {
    const run = async (...argv: string[]): Promise<string[]> => {
      const lines: string[] = [];
      await check(["--root", REPOSITORY, ...argv], (line) => lines.push(line));
      return lines.flatMap((line) => line.split("\n"));
    };
    const json = JSON.parse((await run("--json")).join("\n")) as {
      findings: Finding[];
    };
    const whole = json.findings.filter(
      (finding) => finding.wholeVolume !== undefined,
    );
    const volumes = new Set(
      whole.map((finding) => `${finding.file} ${finding.wholeVolume}`),
    );
    assert.ok(whole.length > volumes.size, "the repository has such volumes");
    const printed = (await run()).filter((line) =>
      line.includes("passage-approximate"),
    );
    const others = json.findings.filter(
      (finding) =>
        finding.code === "passage-approximate" &&
        finding.wholeVolume === undefined,
    );
    assert.equal(printed.length, volumes.size + others.length);
    assert.equal(
      groupWholeVolumes(json.findings).length,
      json.findings.length - whole.length + volumes.size,
    );
  });
}
