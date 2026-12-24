// The translator of a passage (tools/lib/content-translators.ts): which name
// a citation prints for a source that several people translated.

import assert from "node:assert/strict";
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

import {
  passageSpans,
  translatorsOf,
} from "../../tools/lib/content-translators.ts";
import {
  citationParts,
  formatCitation,
  formatProblem,
  loadContent,
} from "../../tools/lib/content.ts";
import type { Citation } from "../../tools/lib/content.ts";

const SAMPLE = fileURLToPath(
  new URL("./fixtures/content/sample", import.meta.url),
);
const SOURCES = "content/data/sources.yaml";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

/** The sample content with one text of its sources.yaml replaced. */
function sampleWith(from: string, to: string): string {
  const root = mkdtempSync(join(tmpdir(), "translators-"));
  temporary.push(root);
  cpSync(SAMPLE, root, { recursive: true });
  const path = join(root, SOURCES);
  const before = readFileSync(path, "utf8");
  assert.ok(before.includes(from), from);
  writeFileSync(path, before.replace(from, to));
  return root;
}

const problemsOf = (root: string): string[] =>
  loadContent(root)
    .problems.map(formatProblem)
    // The loader adds that it stopped at the data files.
    .filter((line) => !line.startsWith("content: "));

test("a translation in another language than the page says so, in the one pair of brackets that closes the line", () => {
  const printed = (
    root: string,
    lang: string,
    languages: Record<string, string>,
    remark?: string,
  ): string =>
    formatCitation(
      citationParts(
        loadContent(root),
        {
          source: "testament",
          work: "trials",
          passage: "1",
          volume: "x",
          pages: [0],
        },
        lang,
      ),
      { translatedBy: "by", languages },
      remark,
    );
  const root = sampleWith(
    "  translator: Translator\n",
    "  translator: Translator\n  language: en\n",
  );
  assert.deepEqual(problemsOf(root), []);
  const words = { en: "ang.", pl: "Polish" };
  assert.equal(
    printed(root, "en", words),
    "Testor, *The Trials* 1, by Translator",
  );
  assert.equal(
    printed(root, "pl", words),
    "Testor, *Próby* 1, by Translator (ang.)",
  );
  assert.equal(
    printed(root, "pl", words, "ours"),
    "Testor, *Próby* 1, by Translator (ang.; ours)",
  );
  assert.equal(
    printed(root, "en", words, "ours"),
    "Testor, *The Trials* 1, by Translator (ours)",
  );
  // Without a word for it the code stands there: it is never left out.
  assert.equal(
    printed(root, "pl", {}),
    "Testor, *Próby* 1, by Translator (en)",
  );
  // A source that says nothing about its language gets no such word.
  assert.equal(
    printed(SAMPLE, "pl", words),
    "Testor, *Próby* 1, by Translator",
  );
});

test("the language of a translation is a language of the site, beside a translator", () => {
  const [unknown] = problemsOf(
    sampleWith(
      "  translator: Translator\n",
      "  translator: Translator\n  language: xx\n",
    ),
  );
  assert.match(unknown ?? "", /testament\.language: unknown language "xx"/u);
  const [alone] = problemsOf(
    sampleWith("  translator: Translator\n", "  language: en\n"),
  );
  assert.match(
    alone ?? "",
    /testament\.language: .*stands beside its "translator"/u,
  );
});

test("the numbers of an address are read on every level", () => {
  const read = (passage: string): unknown =>
    passageSpans(passage)?.map((span) => [span.start, span.end]);
  assert.deepEqual(read("10.111"), [
    [
      [10, 111],
      [10, 111],
    ],
  ]);
  assert.deepEqual(read("10.111–115"), [
    [
      [10, 111],
      [10, 115],
    ],
  ]);
  assert.deepEqual(read("9.800–10.5"), [
    [
      [9, 800],
      [10, 5],
    ],
  ]);
  assert.deepEqual(read("11 p. 284–285"), [
    [
      [11, 284],
      [11, 285],
    ],
  ]);
  assert.deepEqual(read("p. 33–45"), [[[33], [45]]]);
  assert.deepEqual(read("929a–929t"), [[[929], [929]]]);
  assert.deepEqual(read("1.5; 2.7"), [
    [
      [1, 5],
      [1, 5],
    ],
    [
      [2, 7],
      [2, 7],
    ],
  ]);
  for (const passage of ["Zeus", "stanza 1", "", "5–3", "1–2.3", "p. xiv"]) {
    assert.equal(passageSpans(passage), null, passage);
  }
});

test("a passage has the translator of its part, and both where it runs over", () => {
  const books = {
    translator: "First",
    otherTranslators: [{ passages: "10–12", translator: "Second" }],
  };
  const cases: [string, string[] | null][] = [
    ["1.90–94", ["First"]],
    ["9.802", ["First"]],
    ["10.1", ["Second"]],
    ["12.952", ["Second"]],
    ["10", ["Second"]],
    ["10–12", ["Second"]],
    ["13.1", ["First"]],
    ["9.800–10.5", ["First", "Second"]],
    ["12.950–13.2", ["Second", "First"]],
    ["9.1–13.1", ["First", "Second"]],
    ["11.5; 2.7", ["Second", "First"]],
    ["the end", null],
  ];
  for (const [passage, names] of cases) {
    assert.deepEqual(translatorsOf(books, undefined, passage), names, passage);
  }
  const pages = {
    translator: "First",
    otherTranslators: [
      { work: "new", passages: "p. 33–45", translator: "Second" },
      { work: "new", passages: "p. 46–50", translator: "Third" },
    ],
  };
  assert.deepEqual(translatorsOf(pages, "new", "p. 32–33"), [
    "First",
    "Second",
  ]);
  assert.deepEqual(translatorsOf(pages, "new", "p. 45"), ["Second"]);
  // Two parts that touch leave nothing between them to the main translator.
  assert.deepEqual(translatorsOf(pages, "new", "p. 40–48"), [
    "Second",
    "Third",
  ]);
  assert.deepEqual(translatorsOf(pages, "old", "p. 40"), ["First"]);
  // A part of a book: its first lines are not the whole of it.
  const lines = {
    translator: "First",
    otherTranslators: [{ passages: "4.10–20", translator: "Second" }],
  };
  assert.deepEqual(translatorsOf(lines, undefined, "4"), ["First", "Second"]);
  assert.deepEqual(translatorsOf(lines, undefined, "4.12"), ["Second"]);
  // One translator, or none: any passage will do.
  assert.deepEqual(translatorsOf({ translator: "A" }, undefined, "x"), ["A"]);
  assert.deepEqual(translatorsOf({}, undefined, "1"), []);
});

const TRANSLATOR = "  translator: Translator\n";
const withPart = (part: string): string =>
  sampleWith(TRANSLATOR, `${TRANSLATOR}  otherTranslators:\n${part}`);
const PART =
  '    - { work: trials, passages: "2", translator: Second Translator }\n';

test("a citation prints the translator of the passage it cites", () => {
  const model = loadContent(withPart(PART));
  assert.deepEqual(model.problems, []);
  const printed = (work: string, passage: Citation["passage"]): string =>
    formatCitation(
      citationParts(
        model,
        {
          source: "testament",
          work,
          passage,
          volume: "testament-1",
          pages: [1],
        },
        "pl",
      ),
      { translatedBy: "przeł." },
    );
  assert.equal(printed("trials", "1"), "Testor, *Próby* 1, przeł. Translator");
  assert.equal(
    printed("trials", "2"),
    "Testor, *Próby* 2, przeł. Second Translator",
  );
  assert.equal(
    printed("trials", "1–2"),
    "Testor, *Próby* 1–2, przeł. Translator, Second Translator",
  );
  assert.equal(printed("lamps", "2"), "Testor, *Lampy* 2, przeł. Translator");
  // Written in the words of each language, the passage is read in the
  // default one; unreadable, it names nobody alone.
  assert.equal(
    printed("trials", { en: "2", pl: "druga" }),
    "Testor, *Próby*, druga, przeł. Second Translator",
  );
  assert.equal(
    printed("trials", "the end"),
    "Testor, *Próby*, the end, przeł. Translator, Second Translator",
  );
});

test("a passage whose translator cannot be told is a problem", () => {
  // The sample cites the ballad as "stanza 1": fine with one translator.
  const line = "  translator: Tłumacz\n";
  const root = sampleWith(
    line,
    `${line}  otherTranslators:\n    - { passages: "3–4", translator: Drugi }\n`,
  );
  const problems = problemsOf(root);
  assert.ok(problems.length > 0);
  for (const problem of problems) {
    assert.match(
      problem,
      /cites\[\d\]\.passage: cannot tell from "stanza \d+" who translated it: "ballad" has several translators/,
    );
  }
});

test("the parts of other translators are checked", () => {
  const cases: [string, RegExp][] = [
    [
      '    - { passages: "2", translator: B }\n',
      /testament\.otherTranslators\[0\]: the source holds several works: name one with "work" \(trials, lamps\)$/,
    ],
    [
      '    - { work: riddles, passages: "2", translator: B }\n',
      /otherTranslators\[0\]\.work: unknown work "riddles" \(this source has: trials, lamps\)$/,
    ],
    [
      '    - { work: trials, passages: "books 1 to 3", translator: B }\n',
      /otherTranslators\[0\]\.passages: cannot read "books 1 to 3"/,
    ],
    [
      `${PART}    - { work: trials, passages: "1–3", translator: B }\n`,
      /otherTranslators\[1\]\.passages: "1–3" and "2" share a passage: each passage has one translator$/,
    ],
  ];
  for (const [part, pattern] of cases) {
    const problems = problemsOf(withPart(part));
    assert.equal(problems.length, 1, problems.join("\n"));
    assert.match(problems[0] ?? "", pattern);
  }
  const alone = problemsOf(
    sampleWith(TRANSLATOR, `  otherTranslators:\n${PART}`),
  );
  assert.equal(alone.length, 1, alone.join("\n"));
  assert.match(
    alone[0] ?? "",
    /otherTranslators: parts by other translators need a "translator" for the rest of the source$/,
  );
});
