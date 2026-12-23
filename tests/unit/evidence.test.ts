// The check of the evidence files (tools/lib/evidence.ts and
// tools/lib/evidence-library.ts), on the invented evidence of
// tests/unit/fixtures/evidence: every rule of evidence/README.md with a case
// that breaks it and the message it gives, then the checks against the
// source library and the passage index.

import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { RULES } from "../../tools/lib/content-rules.ts";
import type {
  PassageAnswer,
  PassageQuery,
} from "../../tools/lib/content-rules.ts";
import { locateQuote } from "../../tools/lib/content-rules-citations.ts";
import { memoryLibrary } from "../../tools/lib/content-rules-library.ts";
import {
  EVIDENCE_RULES,
  STRICTER_THAN_CONTENT,
  TOPICS,
  formatEvidenceFinding,
  listEvidence,
} from "../../tools/lib/evidence.ts";
import type { EvidenceCode } from "../../tools/lib/evidence.ts";
import {
  EvidenceSetupError,
  checkEvidence,
  evidenceContextFromRoot,
  originalsBridge,
} from "../../tools/lib/evidence-library.ts";
import type { EvidenceContext } from "../../tools/lib/evidence-library.ts";
import { clearPassagesCache } from "../../tools/lib/passages.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const FIXTURES = fileURLToPath(new URL("./fixtures/", import.meta.url));

const FOLDER = "evidence/testian/testus";
const TESTAMENT = `${FOLDER}/testament.yaml`;
const BALLAD = `${FOLDER}/ballad.yaml`;
const HANDBOOK = `${FOLDER}/handbook.yaml`;
const PRZEMIANY = `${FOLDER}/przemiany.yaml`;
const ILIADA = `${FOLDER}/iliada.yaml`;

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

function emptyRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "evidence-test-"));
  temporary.push(root);
  return root;
}

/**
 * The sample: the invented content and library of the content tests, the
 * fetch plan of the content rules, and the gods list and evidence files of
 * the evidence fixture. It has no passage index.
 */
function sampleRoot(): string {
  const root = emptyRoot();
  cpSync(join(FIXTURES, "content", "sample"), root, { recursive: true });
  cpSync(join(FIXTURES, "content-rules", "planned"), root, {
    recursive: true,
  });
  cpSync(join(FIXTURES, "evidence", "sample"), root, { recursive: true });
  return root;
}

/**
 * The root with a passage index: the made-up volumes, schemes and indexes
 * of the passage tests, the data files of the sample, and the sources list,
 * gods list and evidence files of the evidence fixture.
 */
function bridgeRoot(): string {
  const root = emptyRoot();
  const passages = join(FIXTURES, "passages");
  cpSync(passages, join(root, "sources", "passages"), { recursive: true });
  cpSync(join(passages, "library"), join(root, "sources", "library"), {
    recursive: true,
  });
  cpSync(
    join(FIXTURES, "content", "sample", "content", "data"),
    join(root, "content", "data"),
    { recursive: true },
  );
  cpSync(join(FIXTURES, "evidence", "bridge"), root, { recursive: true });
  clearPassagesCache();
  return root;
}

function edit(root: string, file: string, change: (text: string) => string) {
  const path = join(root, file);
  writeFileSync(path, change(readFileSync(path, "utf8")));
}

/** Replaces the one place where `from` stands. */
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

type Override = (context: EvidenceContext) => EvidenceContext;

/** The findings of a root, one line each, as the tool prints them. */
function linesOf(
  root: string,
  override: Override = (context) => context,
  only: readonly string[] = [],
): string[] {
  return checkEvidence(
    root,
    () => override(evidenceContextFromRoot(root)),
    only,
  ).findings.map(formatEvidenceFinding);
}

/** The sample with one change to one file, and what the check then says. */
function changed(file: string, from: string, to: string): string[] {
  const root = sampleRoot();
  edit(root, file, swap(from, to));
  return linesOf(root);
}

// ---------------------------------------------------------------------------
// The format

test("the evidence of the fixtures passes", () => {
  const sample = sampleRoot();
  const check = checkEvidence(sample, () => evidenceContextFromRoot(sample));
  assert.deepEqual(check.findings, []);
  assert.equal(check.files, 3);
  assert.deepEqual(
    check.loaded.map((file) => `${file.god} ${file.source}`),
    [
      "testian/testus ballad",
      "testian/testus handbook",
      "testian/testus testament",
    ],
  );
  assert.deepEqual(linesOf(bridgeRoot()), []);
});

test("the topics are those of the table of evidence/README.md, in its order", () => {
  const readme = readFileSync(
    join(REPOSITORY, "evidence", "README.md"),
    "utf8",
  );
  const lines = readme.split("\n");
  const head = lines.findIndex((line) => /^\s*\| Topic \|/.test(line));
  assert.ok(head >= 0, "the README has a table of topics");
  const listed: string[] = [];
  for (const line of lines.slice(head + 2)) {
    if (!/^\s*\|/.test(line)) break;
    const cell = line.trim().split("|")[1] ?? "";
    for (const match of cell.matchAll(/`([^`]+)`/g))
      listed.push(match[1] ?? "");
  }
  assert.deepEqual(listed, [...TOPICS]);
});

test("the findings shared with the content rules have their severities, but for two that are errors here", () => {
  const shared = (Object.keys(EVIDENCE_RULES) as EvidenceCode[]).filter(
    (code) => Object.hasOwn(RULES, code),
  );
  assert.deepEqual(shared, [
    "quote-not-found",
    "quote-wrong-page",
    "quote-excluded",
    "quote-split-pages",
    "quote-image-marker",
    "quote-from-image",
    "passage-address",
    "passage-form",
    "passage-unchecked",
    "passage-check-failed",
    "passage-approximate",
    "passage-not-indexed",
  ]);
  // An address that the passage index cannot read, or cannot check, is an
  // error of the evidence and less in a content file: a file that passes is
  // one whose every address was found on its pages.
  const stricter: readonly string[] = STRICTER_THAN_CONTENT;
  assert.deepEqual(stricter, ["passage-form", "passage-unchecked"]);
  for (const code of shared) {
    const rule = RULES[code as keyof typeof RULES];
    if (stricter.includes(code)) {
      assert.equal(EVIDENCE_RULES[code].severity, "error", code);
      assert.notEqual(rule.draft, "error", code);
      assert.notEqual(rule.release, "error", code);
      continue;
    }
    assert.equal(EVIDENCE_RULES[code].severity, rule.draft, code);
    assert.equal(EVIDENCE_RULES[code].severity, rule.release, code);
  }
  // Nothing that leaves an address or a quote unproved is less than an
  // error, but the two that a person settles on the page image.
  const lenient = (Object.keys(EVIDENCE_RULES) as EvidenceCode[]).filter(
    (code) => EVIDENCE_RULES[code].severity !== "error",
  );
  assert.deepEqual(lenient, [
    "story-unused",
    "quote-from-image",
    "passage-approximate",
    "passage-not-indexed",
  ]);
});

test("an unknown key is an error with the file and the line", () => {
  assert.deepEqual(
    changed(TESTAMENT, "coverage: full", "coverage: full\ncolour: red"),
    [
      `${TESTAMENT}:8 error unknown-key: colour: unknown key "colour"; the keys allowed here are: god, source, harvested, search, coverage, unread, passages, silent`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      "    names: [Testus]",
      "    names: [Testus]\n    page: 1",
    ),
    [
      `${TESTAMENT}:24 error unknown-key: passages[0].page: unknown key "page"; the keys allowed here are: id, work, passage, volume, pages, original, topics, story, says, quotes, names, note`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      '      - text: "Protos begat them both"',
      '      - text: "Protos begat them both"\n        shown: yes',
    ),
    [
      `${TESTAMENT}:37 error unknown-key: passages[1].quotes[1].shown: unknown key "shown"; the keys allowed here are: text, page, fromImage`,
    ],
  );
});

test("a file that is not YAML, or not of the shape, is not checked further", () => {
  assert.deepEqual(
    changed(TESTAMENT, "says: Testus carries", "says: [Testus carries"),
    [
      `${TESTAMENT}:47 error yaml: not valid YAML: Flow sequence in block collection must be sufficiently indented and end with a ]`,
    ],
  );
  assert.deepEqual(changed(TESTAMENT, 'passage: "5"', "passage: 5"), [
    `${TESTAMENT}:42 error shape: passages[2].passage: expected text, found the number 5 (put it in quotes)`,
  ]);
  assert.deepEqual(changed(TESTAMENT, "god: testian/testus\n", ""), [
    `${TESTAMENT} error shape: god: missing; expected text`,
  ]);
  assert.deepEqual(changed(TESTAMENT, "pages: [2]", "pages: [second]"), [
    `${TESTAMENT}:44 error shape: passages[2].pages[0]: expected a number, found the text "second"`,
  ]);
  assert.deepEqual(changed(TESTAMENT, "- id: t5", '- id: "t 5"'), [
    `${TESTAMENT}:65 error shape: passages[4].id: expected an id of letters and digits (dots, hyphens and underscores may stand inside); found the text "t 5"`,
  ]);
});

test("the god is the key of the folder and a god of the gods list", () => {
  assert.deepEqual(
    changed(TESTAMENT, "god: testian/testus", "god: testian/testia"),
    [
      `${TESTAMENT}:1 error god: god: "god" is "testian/testia", but the file is in the folder of "testian/testus": the two agree`,
    ],
  );
  const root = sampleRoot();
  for (const [key, text] of [
    ["testian/nobody", "god: testian/nobody"],
    ["nowhere/testus", "god: nowhere/testus"],
  ] as const) {
    const file = `evidence/${key}/ballad.yaml`;
    mkdirSync(dirname(join(root, file)), { recursive: true });
    cpSync(join(root, BALLAD), join(root, file));
    edit(root, file, swap("god: testian/testus", text));
  }
  assert.deepEqual(linesOf(root), [
    'evidence/nowhere/testus/ballad.yaml:1 error god: god: "nowhere/testus" is no god of sources/names/gods.json: it has no pantheon "nowhere"',
    'evidence/testian/nobody/ballad.yaml:1 error god: god: "testian/nobody" is no god of sources/names/gods.json (it has: testian/testus, testian/testia)',
  ]);
});

test("the source is the name of the file and a source of the sources list", () => {
  assert.deepEqual(changed(BALLAD, "source: ballad", "source: handbook"), [
    `${BALLAD}:2 error source: source: "source" is "handbook", but the file is named "ballad.yaml": the two agree`,
  ]);
  const root = sampleRoot();
  const file = `${FOLDER}/apocrypha.yaml`;
  renameSync(join(root, BALLAD), join(root, file));
  edit(root, file, swap("source: ballad", "source: apocrypha"));
  // No book to compare it with: the passages of such a file are not checked.
  assert.deepEqual(linesOf(root, undefined, [file]), [
    `${file}:2 error source: source: "apocrypha" is no source ID of the sources list (it has: testament, ballad, handbook, fragmenta)`,
  ]);
});

test("the date, the search and the coverage", () => {
  assert.deepEqual(
    changed(TESTAMENT, "harvested: 2026-12-23", "harvested: 2026-02-30"),
    [
      `${TESTAMENT}:3 error harvested: harvested: "2026-02-30" is not a date of the calendar; expected YYYY-MM-DD`,
    ],
  );
  assert.deepEqual(
    changed(TESTAMENT, "harvested: 2026-12-23", "harvested: 23.12.2026"),
    [
      `${TESTAMENT}:3 error shape: harvested: expected a date as YYYY-MM-DD, in quotes or not; found the text "23.12.2026"`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      'search:\n  - how: "The four pages of the volume were read whole."',
      "search: []",
    ),
    [
      `${TESTAMENT}:5 error shape: search: the list is empty: "search" says how the source was searched, one "how" per search`,
    ],
  );
  assert.deepEqual(
    changed(TESTAMENT, '"The four pages of the volume were read whole."', '""'),
    [`${TESTAMENT}:6 error shape: search[0].how: must not be empty`],
  );
  assert.deepEqual(changed(TESTAMENT, "coverage: full", "coverage: most"), [
    `${TESTAMENT}:7 error shape: coverage: expected one of: full, partial; found the text "most"`,
  ]);
  assert.deepEqual(changed(TESTAMENT, "coverage: full", "coverage: partial"), [
    `${TESTAMENT}:8 error coverage: unread: the coverage is "partial": "unread" says which hits were not read, and why`,
  ]);
  assert.deepEqual(changed(BALLAD, "coverage: full", "coverage: partial"), [
    `${BALLAD}:7 error coverage: coverage: the coverage is "partial": "unread" says which hits were not read, and why`,
  ]);
  assert.deepEqual(changed(HANDBOOK, "coverage: partial", "coverage: full"), [
    `${HANDBOOK}:8 error coverage-unread: unread: the coverage is "full", but "unread" names something that was not read: one of the two is wrong`,
  ]);
});

test("every passage has its own id", () => {
  assert.deepEqual(changed(TESTAMENT, "- id: t3", "- id: t1"), [
    `${TESTAMENT}:40 error passage-id: passage "t1" id: the id "t1" is also the id of passages[0]: every passage of a file has its own`,
  ]);
});

test("the work: needed where the source has works, refused where it has none", () => {
  assert.deepEqual(
    changed(TESTAMENT, "  - id: t1\n    work: trials\n", "  - id: t1\n"),
    [
      `${TESTAMENT}:11 error work: passage "t1": no "work": the source "testament" has several, and a passage names the one it is in (trials, lamps)`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      "  - id: t1\n    work: trials\n",
      "  - id: t1\n    work: errors\n",
    ),
    [
      `${TESTAMENT}:12 error work: passage "t1" work: "errors" is no work of the source "testament" (its works: trials, lamps)`,
    ],
  );
  assert.deepEqual(
    changed(HANDBOOK, "  - id: k1\n", "  - id: k1\n    work: entries\n"),
    [
      `${HANDBOOK}:12 error work: passage "k1" work: the source "handbook" has no works: leave "work" out (the passage is the whole address)`,
    ],
  );
});

test("the volume is one of the source, and is in the library", () => {
  assert.deepEqual(
    changed(
      TESTAMENT,
      '    passage: "5"\n    volume: testament-1',
      '    passage: "5"\n    volume: testament-9',
    ),
    [
      `${TESTAMENT}:43 error volume-unknown: passage "t3" volume: unknown volume "testament-9": it is in neither the fetch plan nor the source library (known: testament-1, testament-2, ballad-1, ballad-2, handbook-1, fragmenta-1)`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      '    passage: "5"\n    volume: testament-1',
      '    passage: "5"\n    volume: testament-2',
    ),
    [
      `${TESTAMENT}:43 error volume-pending: passage "t3" volume: volume "testament-2" is planned but not fetched: its pages and quotes cannot be found in the library (node tools/sources/fetch.ts testament-2)`,
    ],
  );
  // The words are in the handbook, but the handbook is no volume of the ballad.
  const root = sampleRoot();
  edit(root, BALLAD, swap("volume: ballad-1", "volume: handbook-1"));
  edit(
    root,
    BALLAD,
    swap(
      '"Probus, pierwszy z bogow prob, strzegł lampy"',
      '"Others make Nulla his mother."',
    ),
  );
  assert.deepEqual(linesOf(root), [
    `${BALLAD}:12 error volume-source: passage "b1" volume: volume "handbook-1" does not serve the source "ballad": it serves handbook, and the volumes of "ballad" are ballad-1, ballad-2`,
  ]);
});

test("the scan pages: at least one, ascending, and in the stored volume", () => {
  assert.deepEqual(changed(TESTAMENT, "pages: [2]", "pages: []"), [
    `${TESTAMENT}:44 error shape: passage "t3" pages: the list is empty: a passage names at least one scan page`,
  ]);
  assert.deepEqual(changed(TESTAMENT, "pages: [2]", "pages: [2, 1]"), [
    `${TESTAMENT}:44 error pages: passage "t3" pages[1]: scan page 1 stands after 2: the pages are listed in ascending order`,
  ]);
  assert.deepEqual(changed(TESTAMENT, "pages: [2]", "pages: [2, 2]"), [
    `${TESTAMENT}:44 error pages: passage "t3" pages[1]: scan page 2 is listed twice: the pages are listed once each, in ascending order`,
  ]);
  assert.deepEqual(changed(TESTAMENT, "pages: [2]", "pages: [2, 9]"), [
    `${TESTAMENT}:44 error page-range: passage "t3" pages[1]: volume "testament-1" has no scan page 9 (it has scan pages 0 to 3)`,
  ]);
  assert.deepEqual(changed(TESTAMENT, "pages: [2]", "pages: [-1, 2]"), [
    `${TESTAMENT}:44 error shape: passages[2].pages[0]: expected a number of at least 0, found the number -1`,
  ]);
});

test("the scan pages of an original text are held to the same rules", () => {
  const original = (pages: string): string[] =>
    changed(
      HANDBOOK,
      "    pages: [0]\n    topics: [names]",
      `    pages: [0]\n    original: { passage: "Testus", pages: ${pages} }\n    topics: [names]`,
    );
  assert.deepEqual(original("[0]"), []);
  assert.deepEqual(original("[]"), [
    `${HANDBOOK}:15 error shape: passage "k1" original.pages: the list is empty: an original text names at least one scan page`,
  ]);
  assert.deepEqual(original("[0, 0]"), [
    `${HANDBOOK}:15 error pages: passage "k1" original.pages[1]: scan page 0 is listed twice: the pages are listed once each, in ascending order`,
  ]);
  assert.deepEqual(original("[0, 3]"), [
    `${HANDBOOK}:15 error page-range: passage "k1" original.pages[1]: volume "handbook-1" has no scan page 3 (it has scan pages 0 to 0)`,
  ]);
  assert.deepEqual(
    changed(
      HANDBOOK,
      "    pages: [0]\n    topics: [names]",
      '    pages: [0]\n    original: { passage: "Testus" }\n    topics: [names]',
    ),
    [
      `${HANDBOOK}:15 error shape: passages[0].original.pages: missing; expected a list`,
    ],
  );
});

test("the topics come from the list, each once", () => {
  assert.deepEqual(
    changed(TESTAMENT, "topics: [siblings, parents]", "topics: []"),
    [
      `${TESTAMENT}:31 error shape: passage "t2" topics: the list is empty: a passage has at least one topic (${TOPICS.join(", ")})`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      "topics: [siblings, parents]",
      "topics: [siblings, weather]",
    ),
    [
      `${TESTAMENT}:31 error topic: passage "t2" topics[1]: unknown topic "weather": the topics are ${TOPICS.join(", ")}`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      "topics: [siblings, parents]",
      "topics: [siblings, siblings]",
    ),
    [
      `${TESTAMENT}:31 error topic: passage "t2" topics[1]: the topic "siblings" is listed twice`,
    ],
  );
});

test("a myth names its story, and a variant what it disagrees with", () => {
  assert.deepEqual(
    changed(TESTAMENT, "    story: relighting-of-the-lamp\n", ""),
    [
      `${TESTAMENT}:51 error story: passage "t4": a passage with the topic "myth" names its story in "story": a short label in lower case, the same in every source ("birth-of-athena")`,
    ],
  );
  assert.deepEqual(
    changed(TESTAMENT, "story: relighting-of-the-lamp", 'story: ""'),
    [
      `${TESTAMENT}:57 error story: passage "t4" story: a passage with the topic "myth" names its story in "story": a short label in lower case, the same in every source ("birth-of-athena")`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      "story: relighting-of-the-lamp",
      "story: The Relighting",
    ),
    [
      `${TESTAMENT}:57 error story: passage "t4" story: badly formed story "The Relighting": expected a label in lower case, its words joined by single hyphens ("birth-of-athena")`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      "    topics: [worship, festivals]",
      "    topics: [worship, festivals]\n    story: cleaning-of-the-lamp",
    ),
    [
      `${TESTAMENT}:71 warning story-unused: passage "t5" story: the passage names the story "cleaning-of-the-lamp" but has not the topic "myth": the overview lists stories under that topic only, so add the topic or leave "story" out`,
    ],
  );
  assert.deepEqual(
    changed(
      HANDBOOK,
      '    note: "Disagrees with testament t1, where Testus keeps the lamp."\n',
      "",
    ),
    [
      `${HANDBOOK}:22 error note: passage "k2": a passage with the topic "variant" says in "note" what it disagrees with`,
    ],
  );
  assert.deepEqual(
    changed(
      HANDBOOK,
      'note: "Disagrees with testament t1, where Testus keeps the lamp."',
      'note: ""',
    ),
    [
      `${HANDBOOK}:31 error note: passage "k2" note: a passage with the topic "variant" says in "note" what it disagrees with`,
    ],
  );
});

test("what a passage says, and its quotes", () => {
  assert.deepEqual(
    changed(
      TESTAMENT,
      "says: Testus carries a checkered staff in his hand.",
      'says: " "',
    ),
    [`${TESTAMENT}:46 error shape: passages[2].says: must not be empty`],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      '    quotes:\n      - text: "In his hand Testus bore a checkered staff."\n        page: 2',
      "    quotes: []",
    ),
    [
      `${TESTAMENT}:47 error shape: passage "t3" quotes: the list is empty: a passage has at least one quote, the words that carry what "says" states`,
    ],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      '      - text: "In his hand Testus bore a checkered staff."\n        page: 2',
      '      - text: "In his hand Testus bore a checkered staff."',
    ),
    [
      `${TESTAMENT}:48 error shape: passages[2].quotes[0].page: missing; expected a number`,
    ],
  );
  // The words do stand on scan page 2, as the quote says: but scan page 2
  // is not a page of the passage.
  assert.deepEqual(changed(TESTAMENT, "pages: [2]", "pages: [1]"), [
    `${TESTAMENT}:49 error quote-page: passage "t3" quotes[0].page: scan page 2 is not one of the pages of the passage (1): a quote stands on a page the passage names`,
  ]);
});

test("a quote holds at least one word", () => {
  // Marks alone are on every page: they would pass as "found".
  for (const marks of ['"—"', '", . ;"', "'\"…\"'"]) {
    const lines = changed(
      TESTAMENT,
      '"Testus lit it again from a green spark"',
      marks,
    );
    assert.ok(
      lines.includes(
        `${TESTAMENT}:62 error shape: passage "t4" quotes[0].text: the quote holds no letter and no digit: a quote is words of the page, those that carry what "says" states`,
      ),
      `${marks}: ${lines.join("\n")}`,
    );
  }
  // One word is a quote, as far as a script can tell.
  assert.deepEqual(
    changed(TESTAMENT, '"Testus lit it again from a green spark"', '"Testus"'),
    [],
  );
});

test("the topics a source is silent on", () => {
  assert.deepEqual(
    changed(TESTAMENT, "  - topic: birth", "  - topic: weather"),
    [
      `${TESTAMENT}:77 error topic: silent[0].topic: unknown topic "weather": the topics are ${TOPICS.join(", ")}`,
    ],
  );
  assert.deepEqual(changed(TESTAMENT, '"No page names a consort."', '""'), [
    `${TESTAMENT}:80 error shape: silent[1].how: must not be empty`,
  ]);
  assert.deepEqual(
    changed(TESTAMENT, "  - topic: consorts", "  - topic: birth"),
    [
      `${TESTAMENT}:79 error silent: silent[1].topic: the topic "birth" stands twice under "silent"`,
    ],
  );
  assert.deepEqual(
    changed(TESTAMENT, "  - topic: consorts", "  - topic: symbols"),
    [
      `${TESTAMENT}:79 error silent: silent[1].topic: the topic "symbols" stands under "silent", but passage "t1" has it: a source is silent on a topic only when no passage of the file has it`,
    ],
  );
});

test("what else lies under evidence/ is reported; the README and the overview are not", () => {
  const root = sampleRoot();
  const put = (file: string, text = "x\n"): void => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  put("evidence/README.md");
  put(`${FOLDER}/index.md`);
  put("evidence/notes.txt");
  put("evidence/testian/stray.yaml");
  put("evidence/Testian/testus/ballad.yaml");
  put("evidence/testian/Testus/ballad.yaml");
  put(`${FOLDER}/notes.md`);
  put(`${FOLDER}/Bad_Name.yaml`);
  put(`${FOLDER}/drafts/ballad.yaml`);
  const listed = listEvidence(root);
  assert.deepEqual(
    listed.entries.map((entry) => entry.file),
    [BALLAD, HANDBOOK, TESTAMENT],
  );
  assert.deepEqual(listed.findings.map(formatEvidenceFinding), [
    "evidence/Testian error file: badly formed folder name: expected the id of a pantheon (an id: lower-case letters and digits in words joined by single hyphens, starting with a letter)",
    "evidence/notes.txt error file: unexpected file: evidence files are at evidence/<pantheon>/<god>/<source>.yaml",
    "evidence/testian/Testus error file: badly formed folder name: expected the id of a god (an id: lower-case letters and digits in words joined by single hyphens, starting with a letter)",
    "evidence/testian/stray.yaml error file: unexpected file: the folder of a pantheon holds one folder per god, and the evidence files are in those",
    `${FOLDER}/Bad_Name.yaml error file: badly formed file name: expected a source ID (an id: lower-case letters and digits in words joined by single hyphens, starting with a letter), then ".yaml"`,
    `${FOLDER}/drafts error file: unexpected folder`,
    `${FOLDER}/notes.md error file: unexpected file: the folder of a god holds <source>.yaml files and index.md`,
  ]);
  // A limit leaves out what lies outside it.
  assert.deepEqual(linesOf(root, undefined, [TESTAMENT]), []);
  assert.equal(linesOf(root, undefined, [FOLDER]).length, 3);
  assert.equal(linesOf(root).length, 7);
});

test("a link that leads nowhere is a finding, not a crash", () => {
  const root = sampleRoot();
  symlinkSync(join(root, "nowhere.yaml"), join(root, FOLDER, "saga.yaml"));
  symlinkSync(join(root, "nowhere"), join(root, "evidence", "lost"));
  const listed = listEvidence(root);
  assert.deepEqual(
    listed.entries.map((entry) => entry.file),
    [BALLAD, HANDBOOK, TESTAMENT],
  );
  assert.deepEqual(
    listed.findings.map((item) =>
      formatEvidenceFinding(item).replace(/: ENOENT.*$/, ""),
    ),
    [
      "evidence/lost error file: cannot be read (a link that leads nowhere?)",
      `${FOLDER}/saga.yaml error file: cannot be read (a link that leads nowhere?)`,
    ],
  );
  // The files that can be read are checked all the same.
  const check = checkEvidence(root, () => evidenceContextFromRoot(root));
  assert.equal(check.files, 3);
  assert.equal(check.findings.length, 2);
});

test("an overview in a folder without evidence files is a finding", () => {
  const root = sampleRoot();
  mkdirSync(join(root, "evidence/testian/testia"));
  writeFileSync(join(root, "evidence/testian/testia/index.md"), "# Old\n");
  assert.deepEqual(linesOf(root), [
    "evidence/testian/testia/index.md error index-stale: an overview without evidence: evidence/testian/testia/ holds no <source>.yaml file, so the overview says what no file says; remove it",
  ]);
  // A limit to another god leaves it out.
  assert.deepEqual(linesOf(root, undefined, [FOLDER]), []);
});

test("without an evidence file nothing is read of the project", () => {
  const root = emptyRoot();
  mkdirSync(join(root, "evidence"));
  writeFileSync(join(root, "evidence", "README.md"), "# Evidence\n");
  const check = checkEvidence(root, () => {
    throw new Error("not needed");
  });
  assert.deepEqual(check, { files: 0, loaded: [], findings: [] });
});

test("a project the evidence cannot be checked against says what is missing", () => {
  const noGods = sampleRoot();
  rmSync(join(noGods, "sources", "names", "gods.json"));
  assert.throws(
    () => evidenceContextFromRoot(noGods),
    (error: unknown) =>
      error instanceof EvidenceSetupError &&
      /^the gods list cannot be read: gods\.json: the file is missing$/.test(
        error.message,
      ),
  );
  const noSources = sampleRoot();
  rmSync(join(noSources, "docs", "SOURCES.md"));
  assert.throws(
    () => evidenceContextFromRoot(noSources),
    /^EvidenceSetupError: the sources list cannot be read: /,
  );
  const badData = sampleRoot();
  edit(
    badData,
    "content/data/sources.yaml",
    (text) => `${text}apocrypha:\n  translator: Nobody\n`,
  );
  assert.throws(
    () => evidenceContextFromRoot(badData),
    /^EvidenceSetupError: the data files of content\/ have problems .*\n {2}content\/data\/sources\.yaml:[0-9]+ apocrypha: unknown source id "apocrypha"/,
  );
  const badPlan = sampleRoot();
  writeFileSync(join(badPlan, "sources", "fetch-plan.json"), "{ half");
  assert.throws(
    () => evidenceContextFromRoot(badPlan),
    /^EvidenceSetupError: the source library cannot be read: .*fetch-plan\.json/,
  );
});

// ---------------------------------------------------------------------------
// Quotes against the stored text

test("a quote stands word for word on its page, by the rule of the content check", () => {
  // The stored line breaks after "kept"; the quote of the fixture runs on.
  assert.match(
    readFileSync(
      join(
        FIXTURES,
        "content",
        "sample",
        "sources",
        "library",
        "testament-1",
        "text.txt",
      ),
      "utf8",
    ),
    /and he kept\nthe lamp of trials/,
  );
  // Typographic marks and a line break in the quote are no difference.
  assert.deepEqual(
    changed(
      TESTAMENT,
      '"Testus lit it again from a green spark"',
      '"Testus lit it again\\nfrom a green spark,\\nand the trials began anew."',
    ),
    [],
  );
  assert.deepEqual(
    changed(
      TESTAMENT,
      "Testus lit it again from a green spark",
      "Testus lit it again from a red spark",
    ),
    [
      `${TESTAMENT}:62 error quote-not-found: passage "t4" quotes[0]: the quote "Testus lit it again from a red spark" is not in the stored text of "testament-1" (cited: scan page 3); its first 6 of 8 words are on scan page 3 (printed 3); after "again from a" the page reads "green spark, and the trials began anew.…" where the quote has "red spark"`,
    ],
  );
  // Capitals count.
  assert.deepEqual(
    changed(
      TESTAMENT,
      '"Testus lit it again from a green spark"',
      '"testus lit it again from a green spark"',
    ),
    [
      `${TESTAMENT}:62 error quote-not-found: passage "t4" quotes[0]: the quote "testus lit it again from a green spark" is not in the stored text of "testament-1" (cited: scan page 3); scan page 3 (printed 3) has these words with other capitals or marks: "Testus lit it again from a green spark"; a quote is copied from the stored text, letter for letter`,
    ],
  );
  // A quote is made of whole words.
  assert.deepEqual(
    changed(
      TESTAMENT,
      '"Testus lit it again from a green spark"',
      '"estus lit it again from a green spark"',
    ),
    [
      `${TESTAMENT}:62 error quote-not-found: passage "t4" quotes[0]: the quote "estus lit it again from a green spark" is not in the stored text of "testament-1" (cited: scan page 3); scan page 3 (printed 3) has these letters only as part of longer words: "Testus lit it again from a green spark"; a quote starts and ends with a whole word`,
    ],
  );
});

test("a changed quote with a hyphen in its last words that match is a finding, not a crash", () => {
  // The hint of "not found" searches the page for the last words that
  // match; a hyphen in them once made a pattern that could not be read.
  const library = memoryLibrary([
    {
      id: "hymns",
      sources: ["hymns"],
      languages: ["en"],
      pages: [
        {
          index: 4,
          lang: "en",
          printed: "2",
          text: "They praised Zeus the aegis-holder and\nqueenly Hera of Argos.",
        },
      ],
    },
  ]);
  const verdict = locateQuote(
    library.load("hymns"),
    { volume: "hymns", pages: [4] },
    { text: "praised Zeus the aegis-holder or queenly Hera", page: 4 },
  );
  assert.equal(verdict.page, null);
  assert.deepEqual(verdict.finding, {
    code: "quote-not-found",
    message:
      'the quote "praised Zeus the aegis-holder or queenly Hera" is not in the stored text of "hymns" (cited: scan page 4); its first 5 of 8 words are on scan page 4 (printed 2); after "Zeus the aegis-holder" the page reads "and queenly Hera of Argos." where the quote has "or queenly Hera"',
  });
  // Every other mark a pattern reads as its own is taken as a letter too.
  for (const marks of [
    "a.b",
    "a*b",
    "a+b",
    "a?b",
    "(a)",
    "[a]",
    "{a}",
    "a|b",
    "a^b",
    "a$b",
    "a\\b",
    "a/b",
  ]) {
    const page = `The first ${marks} word and the rest of the line.`;
    const other = memoryLibrary([
      {
        id: "marks",
        sources: ["hymns"],
        languages: ["en"],
        pages: [{ index: 0, lang: "en", text: page }],
      },
    ]);
    const found = locateQuote(
      other.load("marks"),
      { volume: "marks", pages: [0] },
      { text: `The first ${marks} word and another rest`, page: 0 },
    );
    assert.equal(found.finding?.code, "quote-not-found", marks);
  }
});

test("a quote on another page of the volume, and one that runs over a page break", () => {
  assert.deepEqual(
    changed(
      TESTAMENT,
      '"Testus lit it again from a green spark"',
      '"Prima, Secunda and Tertia were their names."',
    ),
    [
      `${TESTAMENT}:62 error quote-wrong-page: passage "t4" quotes[0]: the quote "Prima, Secunda and Tertia were their names." is not on scan page 3 of "testament-1" as cited; it is found on scan page 2 (printed 2)`,
    ],
  );
  // The foot of scan page 1 and the head of scan page 2: the strict split
  // search finds it, and a quote that names one page is refused all the same.
  const root = sampleRoot();
  edit(
    root,
    TESTAMENT,
    swap(
      "    pages: [1]\n    topics: [siblings, parents]",
      "    pages: [1, 2]\n    topics: [siblings, parents]",
    ),
  );
  edit(
    root,
    TESTAMENT,
    swap(
      '"Protos begat them both"',
      '"before the first trial was run. In his hand Testus bore a checkered staff."',
    ),
  );
  assert.deepEqual(linesOf(root), [
    `${TESTAMENT}:36 error quote-split-pages: passage "t2" quotes[1]: the quote "before the first trial was run. In his hand Testus bore a c…" runs over the page break between scan pages 1 and 2 of "testament-1", but the quote names scan page 1 alone: name both pages in the citation, or cite it as two quotes`,
  ]);
});

test("a quote of a volume without recognised text is marked, and listed to be proofread", () => {
  const withMark = sampleRoot();
  edit(withMark, BALLAD, swap("volume: ballad-1", "volume: ballad-2"));
  edit(
    withMark,
    BALLAD,
    swap("        page: 0", "        page: 0\n        fromImage: true"),
  );
  assert.deepEqual(linesOf(withMark), [
    `${BALLAD}:20 note quote-from-image: passage "b1" quotes[0]: the quote "Probus, pierwszy z bogow prob, strzegł lampy" cannot be checked by script, because volume "ballad-2" has no recognised text: to be proofread against the page image (scan page 0)`,
  ]);
  assert.deepEqual(changed(BALLAD, "volume: ballad-1", "volume: ballad-2"), [
    `${BALLAD}:20 error quote-image-marker: passage "b1" quotes[0]: volume "ballad-2" has no recognised text, so this quote cannot be found by script: read it from the page image and mark it with "fromImage: true"`,
  ]);
  // The mark is no way round the quote check.
  assert.deepEqual(
    changed(
      BALLAD,
      "        page: 0",
      "        page: 0\n        fromImage: true",
    ),
    [
      `${BALLAD}:22 error quote-image-marker: passage "b1" quotes[0].fromImage: volume "ballad-1" has recognised text, so this quote is checked against it: remove "fromImage", and copy the quote from the stored text`,
    ],
  );
  assert.deepEqual(
    changed(
      BALLAD,
      "        page: 0",
      "        page: 0\n        fromImage: false",
    ),
    [
      `${BALLAD}:22 error shape: passages[0].quotes[0].fromImage: expected one of: true; found false`,
    ],
  );
});

test("a volume that cannot be read is said once a file", () => {
  const root = sampleRoot();
  writeFileSync(
    join(root, "sources", "library", "handbook-1", "text.txt"),
    "changed after it was fetched\n",
  );
  assert.deepEqual(linesOf(root), [
    `${HANDBOOK}:13 error volume-unreadable: passage "k1" volume: volume "handbook-1" cannot be read, so none of its passages is checked: volume "handbook-1": text.txt does not match its recorded checksum`,
  ]);
});

// ---------------------------------------------------------------------------
// Addresses against the passage index

/** A passage index that answers as told, and keeps what it was asked. */
function told(answer: (query: PassageQuery) => PassageAnswer): {
  asked: PassageQuery[];
  override: Override;
} {
  const asked: PassageQuery[] = [];
  const checker = (query: PassageQuery): PassageAnswer => {
    asked.push(query);
    return answer(query);
  };
  return {
    asked,
    override: (context) => ({
      ...context,
      passages: checker,
      originals: { source: null, check: checker },
    }),
  };
}

const OK: PassageAnswer = { status: "ok", message: "ok" };

test("the passage index is asked about every page of every passage", () => {
  const root = sampleRoot();
  edit(
    root,
    HANDBOOK,
    swap(
      "    pages: [0]\n    topics: [names]",
      '    pages: [0]\n    original: { passage: "Testus (original)", pages: [0] }\n    topics: [names]',
    ),
  );
  const index = told(() => OK);
  assert.deepEqual(linesOf(root, index.override, [HANDBOOK, TESTAMENT]), []);
  assert.deepEqual(index.asked.slice(0, 4), [
    {
      source: "handbook",
      passage: "Testus",
      volume: "handbook-1",
      page: 0,
      pages: [0],
    },
    {
      source: "handbook",
      passage: "Testus (original)",
      volume: "handbook-1",
      page: 0,
      pages: [0],
    },
    {
      source: "handbook",
      passage: "Testus",
      volume: "handbook-1",
      page: 0,
      pages: [0],
    },
    {
      source: "handbook",
      passage: "Testus",
      volume: "handbook-1",
      page: 0,
      pages: [0],
    },
  ]);
  assert.deepEqual(index.asked[4], {
    source: "testament",
    work: "trials",
    passage: "1–2",
    volume: "testament-1",
    page: 1,
    pages: [1],
  });
  assert.equal(index.asked.length, 4 + 5);
});

test("the answers of the passage index become the findings of the content check, two of them as errors", () => {
  const cases: [PassageAnswer, string][] = [
    [
      { status: "mismatch", message: "it sits elsewhere" },
      "error passage-address",
    ],
    [{ status: "invalid", message: "not an address" }, "error passage-form"],
    [{ status: "unchecked", message: "no index" }, "error passage-unchecked"],
    [
      { status: "unlisted", message: "not listed" },
      "warning passage-not-indexed",
    ],
    [
      { status: "failed", message: "the index is stale" },
      "error passage-check-failed",
    ],
    [
      { status: "ok", approximate: true, message: "cannot be exact" },
      "note passage-approximate",
    ],
  ];
  for (const [answer, finding] of cases) {
    const root = sampleRoot();
    const index = told((query) => (query.passage === "5" ? answer : OK));
    assert.deepEqual(
      linesOf(root, index.override),
      [`${TESTAMENT}:42 ${finding}: passage "t3" passage: ${answer.message}`],
      answer.status,
    );
  }
});

test("one answer for several pages is said once, another for each page", () => {
  const root = sampleRoot();
  edit(
    root,
    TESTAMENT,
    swap(
      "    pages: [1]\n    topics: [siblings, parents]",
      "    pages: [1, 2]\n    topics: [siblings, parents]",
    ),
  );
  const same = told((query) =>
    query.passage === "3–4" ? { status: "unchecked", message: "no index" } : OK,
  );
  assert.deepEqual(linesOf(root, same.override), [
    `${TESTAMENT}:28 error passage-unchecked: passage "t2" passage: no index`,
  ]);
  assert.deepEqual(
    same.asked
      .filter((query) => query.passage === "3–4")
      .map((query) => [query.page, query.pages]),
    [
      [1, [1, 2]],
      [2, [1, 2]],
    ],
  );
  const each = told((query) =>
    query.passage === "3–4"
      ? { status: "mismatch", message: `not on scan page ${query.page}` }
      : OK,
  );
  assert.deepEqual(linesOf(root, each.override), [
    `${TESTAMENT}:28 error passage-address: passage "t2" passage: not on scan page 1`,
    `${TESTAMENT}:28 error passage-address: passage "t2" passage: not on scan page 2`,
  ]);
});

test("the real passage index: an address on another page is an error", () => {
  const root = bridgeRoot();
  edit(root, PRZEMIANY, swap('passage: "1.8–12"', 'passage: "1.21–30"'));
  edit(root, ILIADA, swap('passage: "1.20"', 'passage: "1.20-22"'));
  assert.deepEqual(linesOf(root), [
    `${ILIADA}:11 error passage-form: passage "i1" passage: the address cannot be checked against the passage index: iliada: "1.20-22" is not a valid address: a range is written with an en dash (–), not a hyphen`,
    `${PRZEMIANY}:22 error passage-address: passage "p2" passage: the passage index disagrees with the citation: przemiany 1.21–30 sits on scan page 6 of dwujezyczne, not on scan page 2, which holds przemiany 1.1–10`,
    `${PRZEMIANY}:22 error passage-address: passage "p2" passage: the passage index disagrees with the citation: przemiany 1.21–30 sits on scan page 6 of dwujezyczne, not on scan page 4, which holds przemiany 1.11–20`,
  ]);
});

test("the real passage index: the original text beside a translation", () => {
  // The fixture cites the Latin of 1.1–10 on scan page 1, and that passes.
  const wrong = bridgeRoot();
  edit(wrong, PRZEMIANY, swap("pages: [1] }", "pages: [3] }"));
  assert.deepEqual(linesOf(wrong), [
    `${PRZEMIANY}:14 error passage-address: passage "p1" original.passage: the passage index disagrees with the citation: originals przemiany 1.1–10 sits on scan page 1 of dwujezyczne, not on scan page 3, which holds originals przemiany 1.11–20`,
  ]);
  // The Latin numbering of the fixture jumps from 20 to 31.
  const jump = bridgeRoot();
  edit(
    jump,
    PRZEMIANY,
    swap(
      '{ passage: "1.1–10", pages: [1] }',
      '{ passage: "1.18–33", pages: [3, 5] }',
    ),
  );
  assert.deepEqual(linesOf(jump), [
    `${PRZEMIANY}:14 note passage-approximate: passage "p1" original.passage: the passage index puts the passage on scan page 3 of "dwujezyczne", but cannot be exact: the numbering printed in dwujezyczne jumps from 1.20 (scan page 3) to 1.31 (scan page 5): no line carries the numbers between`,
    `${PRZEMIANY}:14 note passage-approximate: passage "p1" original.passage: the passage index puts the passage on scan page 5 of "dwujezyczne", but cannot be exact: the numbering printed in dwujezyczne jumps from 1.20 (scan page 3) to 1.31 (scan page 5): no line carries the numbers between`,
  ]);
  // A volume in a language of the site alone prints no original, and the
  // index knows of none for this source.
  const none = bridgeRoot();
  edit(
    none,
    ILIADA,
    swap(
      "    topics: [other]",
      '    original: { passage: "1.20", pages: [7, 9] }\n    topics: [other]',
    ),
  );
  assert.deepEqual(linesOf(none), [
    `${ILIADA}:14 error volume-source: passage "i1" original: the source "originals" is a text in its original language, but volume "wiersze" holds only pl: cite a volume that prints the original`,
    `${ILIADA}:14 error passage-form: passage "i1" original.passage: the address cannot be checked against the passage index: the citation names the work "iliada", which is no work of a source that is indexed with its original text (their works: theogony, works-and-days, library, epitome, metamorphoses, przemiany)`,
  ]);
  const range = bridgeRoot();
  edit(range, PRZEMIANY, swap("pages: [1] }", "pages: [1, 40] }"));
  assert.deepEqual(
    linesOf(range).map((line) =>
      line.replace(/: the passage index disagrees.*$/, ""),
    ),
    [
      `${PRZEMIANY}:14 error page-range: passage "p1" original.pages[1]: volume "dwujezyczne" has no scan page 40 (it has scan pages 0 to 15)`,
      `${PRZEMIANY}:14 error passage-address: passage "p1" original.passage`,
    ],
  );
});

test("the real passage index: an address that is no address of the scheme is an error", () => {
  // Each of these read as a warning once, and the file passed.
  const cases: [string, RegExp][] = [
    ["99.20", /is not a valid address/],
    ["twenty", /is not a valid address/],
    ["1.20 or so", /is not a valid address/],
    ["1.30–20", /is not a valid address/],
  ];
  for (const [passage, message] of cases) {
    const root = bridgeRoot();
    edit(root, ILIADA, swap('passage: "1.20"', `passage: "${passage}"`));
    const check = checkEvidence(root, () => evidenceContextFromRoot(root));
    assert.equal(check.findings.length, 1, passage);
    const [found] = check.findings;
    assert.equal(found?.code, "passage-form", passage);
    assert.equal(found?.severity, "error", passage);
    assert.match(found?.message ?? "", message, passage);
  }
});

test("the real passage index: a volume without a page index fails the check", () => {
  const root = bridgeRoot();
  rmSync(join(root, "sources", "passages", "index", "wiersze.json"));
  clearPassagesCache();
  assert.deepEqual(linesOf(root), [
    `${ILIADA}:11 error passage-unchecked: passage "i1" passage: cannot be checked: volume wiersze is not indexed`,
  ]);
});

test("the real passage index: a check that itself failed is an error", () => {
  const root = bridgeRoot();
  writeFileSync(
    join(root, "sources", "passages", "index", "wiersze.json"),
    "{ half written",
  );
  clearPassagesCache();
  const lines = linesOf(root);
  assert.equal(lines.length, 1);
  assert.match(
    lines[0] ?? "",
    /iliada\.yaml:11 error passage-check-failed: passage "i1" passage: the check against the passage index failed, so nothing is known about this address: .*cannot be read as JSON/,
  );
});

test("the bridge for originals: the source from the schemes, the work from the passage or the scheme", () => {
  const options = { root: join(FIXTURES, "passages") };
  const asked: PassageQuery[] = [];
  const bridge = originalsBridge(options, (query) => {
    asked.push(query);
    return OK;
  });
  assert.equal(bridge.source, "originals");
  const query = { passage: "1.1", volume: "v", page: 1, pages: [1] };
  // A source of one work does not name it in its evidence files.
  assert.deepEqual(bridge.check({ ...query, source: "przemiany" }), OK);
  assert.deepEqual(
    bridge.check({ ...query, source: "hesiod", work: "theogony" }),
    OK,
  );
  assert.deepEqual(asked, [
    { ...query, source: "originals", work: "przemiany" },
    { ...query, source: "originals", work: "theogony" },
  ]);
  assert.deepEqual(bridge.check({ ...query, source: "hesiod" }), {
    status: "invalid",
    message:
      'the address cannot be checked against the passage index: the passage names no work, and "hesiod" has several',
  });
  assert.deepEqual(bridge.check({ ...query, source: "ballad" }), {
    status: "unchecked",
    message:
      'cannot be checked: source "ballad" has no address scheme in the passage index',
  });
  assert.equal(asked.length, 2);

  // Schemes that cannot be read: the check failed, and says so.
  const broken = emptyRoot();
  writeFileSync(join(broken, "schemes.json"), "[]");
  const failing = originalsBridge({ root: broken }, () => OK);
  assert.equal(failing.source, null);
  const answer = failing.check({ ...query, source: "przemiany" });
  assert.equal(answer.status, "failed");
  assert.match(answer.message, /schemes\.json: expected an object/);
});
