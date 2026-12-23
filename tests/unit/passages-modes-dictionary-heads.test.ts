import assert from "node:assert/strict";
import { test } from "node:test";

import {
  columnHeads,
  dictionaryHeadsLayout,
  headWord,
  openingWord,
} from "../../tools/lib/passages-modes/layout-dictionary-heads.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";

// Pages shaped like those of W. Smith's dictionary in the recognised text:
// the head of the left column, its text, the head of the right column on a
// line by itself, its text. The entries are invented.

const body = (word: string): string =>
  `was a son of ${word} and a king of the island, who is said to have\nbuilt the walls of the town and to have given laws to its people.\n(Paus. ii. 4. § 3 ; Apollod. iii. 1. § 2.) [L. S.]`;
const entry = (opening: string, word: string): string =>
  `${opening}, a hero of the old songs, who\n${body(word)}`;

/** A page of two columns: [head, lines of the column] twice. */
const page = (left: [string, string[]], right: [string, string[]]): string =>
  `${left[0]}\n\n${left[1].join("\n")}\n\n${right[0]}\n\n${right[1].join("\n")}`;

const pages = testPages([
  // 0: BELUS is the last entry of the page and runs on to the next.
  page(
    ["2 BATON.", [entry("BASSUS", "Tros"), entry("BA'TON (Barcov)", "Ilus")]],
    [
      "BELUS.",
      [
        entry("BAUCIS (BavKis)", "Dymas"),
        entry("BELUS (B^Aos)", "Libya").replace(" [L. S.]", ""),
      ],
    ],
  ),
  // 1: text of BELUS at the top; the head of the right column is misread;
  // an opening whose capitals are misread ("BIIRENICE").
  page(
    ["BENDIS.", [body("Agenor"), entry("BENDIS (BeVSts)", "Thrax")]],
    [
      "BERKNICE. 3",
      [
        entry("BIIRENICE (BepeviKT])", "Magas"),
        entry("BEROE (Bep6r))", "Oceanus"),
      ],
    ],
  ),
  // 2: a head of two words; J is filed as I; a cross-reference.
  page(
    [
      "4 BONA DEA.",
      [entry("BITON (Birav)", "Cydippe"), entry("BONA DEA", "Faunus")],
    ],
    [
      "JANUS.",
      [
        "BRISEUS. [Dionysus.]",
        entry("JANUS and JANA", "Coelus"),
        "As regards the worship of the god, it is said that the gates of his",
        "temple were open in time of war and closed in time of peace.",
      ],
    ],
  ),
  // 3: no entry opens in the left column, whose head names the entry that
  // runs through it.
  page(
    ["JANUS.", [body("Saturnus"), body("Camese"), body("Tiberinus")]],
    [
      "ICARIUS.",
      [entry("IASUS (*lacros)", "Argus"), entry("ICA'RIUS", "Perieres")],
    ],
  ),
]);

const block = {
  source: "dict",
  layout: "dictionary-heads",
  pages: [0, 3],
  id: "dictionary",
  title: "The dictionary",
  interfiled: [
    ["J", "I"],
    ["V", "U"],
  ],
  entries: ["Baucis", "Briseus"],
};

test("dictionary-heads: heads and openings", () => {
  assert.equal(headWord("2 ABELLIO."), "ABELLIO");
  assert.equal(headWord("ACASTUS. 5"), "ACASTUS");
  assert.equal(headWord("ACCA LAURENTIA."), "ACCA LAURENTIA");
  assert.equal(headWord("CAR AC ALL A"), "CAR AC ALL A");
  assert.equal(headWord("revolted, whom he had subdued"), null);
  assert.equal(headWord("A"), null);
  assert.equal(
    openingWord("ABDE'RUS (\"AgoT/pos), a son of Hennes, or"),
    "ABDERUS",
  );
  assert.equal(openingWord("JANUS and JANA, a pair of ancient Latin"), "JANUS");
  assert.equal(
    openingWord("ACCA LAURE'NTIA or LARE'NTIA, a mythical"),
    "ACCA LAURENTIA",
  );
  assert.equal(
    openingWord("HEPHAESTUS Cn<pai(rros\\ the god of fire,"),
    "HEPHAESTUS",
  );
  assert.equal(openingWord("CERES. [Demeter.]"), "CERES");
  // A running head, a misread head, running text, a numeral.
  assert.equal(openingWord("APHRODITE."), null);
  assert.equal(openingWord("POSEIDON I us."), null);
  assert.equal(
    openingWord("revolted, whom he had subdued, they were put"),
    null,
  );
  assert.equal(
    openingWord("II. The second of the name was a son of the first"),
    null,
  );
});

test("dictionary-heads: the heads of the two columns", () => {
  const lines = (pages[0]?.text ?? "").split("\n");
  const kept = lines.filter((line) => line.trim() !== "");
  const afterGap = kept.map(
    (line) => lines[lines.indexOf(line) - 1]?.trim() === "",
  );
  const heads = columnHeads(kept, afterGap);
  assert.equal(heads.left, "BATON");
  assert.equal(heads.right, "BELUS");
  assert.equal(heads.rightLine, kept.indexOf("BELUS."));
});

test("dictionary-heads: entries that two readings agree on, and those asked for", () => {
  const context = testContext(pages);
  const parts = dictionaryHeadsLayout
    .read(block, "test", MODES)
    .build(context, "dict");
  assert.equal(parts.length, 1);
  const part = parts[0];
  assert.equal(part?.id, "dictionary");
  assert.equal(part?.kind, "text");
  assert.equal(part?.partial, true);
  assert.deepEqual(part?.pages, [0, 3]);
  assert.deepEqual(part?.entries, {
    // Opening and head agree.
    Baton: [0],
    // Asked for by the profile; the heads around allow it.
    Baucis: [0],
    // The last entry of its page; the next page starts with its text.
    Belus: [0, 1],
    Bendis: [1],
    // A head of two words, read with the same space in the opening.
    "Bona Dea": [2],
    // A cross-reference that the profile asks for.
    Briseus: [2],
    // Filed as "IANUS"; runs through the left column of the next page.
    Janus: [2, 3],
    Icarius: [3],
  });
  // "BIIRENICE" under the head "BERKNICE": two readings that differ.
  assert.ok(
    !Object.keys(part?.entries ?? {}).some((key) => /^B.r.nice/.test(key)),
  );
  assert.ok(
    context.reports.some((line) =>
      line.startsWith("entry Baucis: opens on scan page 0 column 2"),
    ),
  );
  assert.ok(
    context.reports.some((line) => line.includes("heads read on 4 of 4 pages")),
  );
});

test("dictionary-heads: a headword asked for must be found, or named", () => {
  const asking = { ...block, entries: ["Berenice"] };
  assert.throws(
    () =>
      dictionaryHeadsLayout
        .read(asking, "test", MODES)
        .build(testContext(pages), "dict"),
    /no line opens with the headword of Berenice/,
  );
  const context = testContext(pages, {
    data: { 1: { entries: [{ headword: "Berenice", line: "BIIRENICE" }] } },
  });
  const parts = dictionaryHeadsLayout
    .read(asking, "test", MODES)
    .build(context, "dict");
  assert.deepEqual(parts[0]?.entries?.["Berenice"], [1]);
  assert.deepEqual(context.asked, ["data 1"]);
  // A line that opens with a headword where the alphabet does not allow
  // it (four pages either way are looked at) is not taken.
  const stray = testPages(
    pages.map((item, index) =>
      index === 0
        ? item.text.replace("BASSUS, a hero", "ZEUXIS, a hero")
        : item.text,
    ),
  );
  const strayContext = testContext(stray);
  assert.throws(
    () =>
      dictionaryHeadsLayout
        .read({ ...block, entries: ["Zeuxis"] }, "test", MODES)
        .build(strayContext, "dict"),
    /no line opens with the headword of Zeuxis/,
  );
  assert.ok(
    strayContext.reports.some(
      (line) => line.includes('"ZEUXIS"') && line.includes("not taken"),
    ),
  );
});

test("dictionary-heads: the options and the overrides are checked", () => {
  const read = (change: Record<string, unknown>): unknown =>
    dictionaryHeadsLayout.read({ ...block, ...change }, "test", MODES);
  assert.throws(() => read({ pages: [3, 0] }), /pages/);
  assert.throws(() => read({ title: "" }), /title/);
  assert.throws(() => read({ interfiled: [["j", "i"]] }), /interfiled/);
  assert.throws(() => read({ entries: ["zeus"] }), /entries/);
  assert.throws(() => read({ entries: ["Zeus", "Zeus"] }), /twice/);
  assert.throws(() => read({ numbers: "printed-page" }), /numbers/);
  const withData = (data: unknown): unknown =>
    dictionaryHeadsLayout
      .read(block, "test", MODES)
      .build(testContext(pages, { data: { 1: data } }), "dict");
  assert.throws(() => withData({ entries: [] }), /entries/);
  assert.throws(
    () => withData({ entries: [{ headword: "Berenice", line: "No such" }] }),
    /No such/,
  );
});
