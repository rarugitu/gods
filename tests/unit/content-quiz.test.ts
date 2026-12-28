// The quizzes (docs/CONTENT-FORMAT.md, section 14): their format, the verdict
// that reaches into the pages, their stamp and approval, their review sheet
// and the check of the public build. On the invented quiz of
// tests/unit/fixtures/content-rules/quiz. The content rules on them are in
// content-rules.test.ts.

import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { loadSiteContent } from "../../src/lib/site-content.ts";
import { staleApprovals, unmetApprovals } from "../../src/lib/visibility.ts";
import {
  checkComingSoon,
  checkReleased,
  needlesOf,
} from "../../tools/check/built-site.ts";
import type { PublicCheckOptions } from "../../tools/check/built-site.ts";
import { main as approveMain } from "../../tools/content/approve.ts";
import { main as stampMain } from "../../tools/content/stamp.ts";
import { main as validateMain } from "../../tools/content/validate.ts";
import {
  allDocs,
  allFiles,
  approvalConditions,
  approvalState,
  checkFingerprint,
  checkState,
  citables,
  fingerprint,
  isPublishable,
  judged,
  loadContent,
  pathOf,
  stampConditions,
  unapprovedFiles,
  versionsOf,
} from "../../tools/lib/content.ts";
import type {
  Citable,
  ContentModel,
  LoadedQuiz,
} from "../../tools/lib/content.ts";
import {
  libraryFromRoot,
  runContentRules,
} from "../../tools/lib/content-rules.ts";
import { createContext, renderSheet } from "../../tools/lib/review.ts";
import type { BuildSettings } from "../../tools/lib/site.ts";

const FIXTURES = fileURLToPath(new URL("./fixtures/", import.meta.url));
const QUIZ = "content/quizzes/testian.yaml";
const TESTUS = "content/gods/testian/testus.yaml";
const KEY = "quiz:testian";
const TODAY = "2026-12-23";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

/** The sample with the quiz laid over it. */
function quizRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "content-quiz-test-"));
  temporary.push(root);
  cpSync(join(FIXTURES, "content/sample"), root, { recursive: true });
  cpSync(join(FIXTURES, "content-rules/quiz"), root, { recursive: true });
  return root;
}

function edit(root: string, file: string, change: (text: string) => string) {
  const path = join(root, file);
  const before = readFileSync(path, "utf8");
  const text = change(before);
  assert.notEqual(text, before, `nothing changed in ${file}`);
  writeFileSync(path, text);
}

const swap =
  (from: string, to: string) =>
  (text: string): string => {
    assert.equal(text.split(from).length, 2, `exactly one ${from}`);
    return text.replace(from, () => to);
  };

function quizOf(model: ContentModel, id = "testian"): LoadedQuiz {
  const quiz = model.quizzes.get(id);
  assert.ok(quiz !== undefined, `no quiz ${id}`);
  return quiz;
}

function open(root: string): { model: ContentModel; quiz: LoadedQuiz } {
  const model = loadContent(root);
  assert.deepEqual(model.problems, []);
  return { model, quiz: quizOf(model) };
}

/** Writes the verdict "supported" on every question that has none. */
function giveVerdicts(root: string): void {
  const { quiz } = open(root);
  for (const question of judged(quiz)) {
    edit(
      root,
      QUIZ,
      swap(
        `  - id: ${question.ref}\n`,
        `  - id: ${question.ref}\n    check:\n      verdict: supported\n      date: ${TODAY}\n      fingerprint: ${checkFingerprint(question, "en")}\n`,
      ),
    );
  }
}

type Tool = typeof stampMain;

async function run(tool: Tool, root: string, ...argv: string[]) {
  const err: string[] = [];
  const code = await tool(
    [...argv, "--root", root, "--today", TODAY],
    () => {},
    (line) => err.push(line),
  );
  return { code, err: err.join("\n") };
}

/** The quiz when the whole chain has run: judged, stamped, approved. */
async function approvedQuiz(): Promise<string> {
  const root = quizRoot();
  giveVerdicts(root);
  for (const lang of ["en", "pl"]) {
    assert.deepEqual(await run(stampMain, root, KEY, lang), {
      code: 0,
      err: "",
    });
    assert.deepEqual(await run(approveMain, root, KEY, lang), {
      code: 0,
      err: "",
    });
  }
  return root;
}

// ---------------------------------------------------------------------------
// The format

test("the sample quiz has no problems, and is a file like the others but for its address", () => {
  const { model, quiz } = open(quizRoot());
  assert.equal(quiz.key, KEY);
  assert.ok(allFiles(model).includes(quiz));
  assert.equal(pathOf(quiz, "en"), null);
  // The site is not handed what it has no page for.
  assert.equal(
    allDocs(model).some((doc) => doc.key === KEY),
    false,
  );
  // It states nothing of its own: its questions are judged.
  assert.deepEqual(citables(quiz), []);
  assert.deepEqual(
    judged(quiz).map((item) => item.ref),
    ["q-staff", "q-keeper", "q-mountain"],
  );
});

/** A change of the sample quiz, and the one problem it makes. */
const FAULTS: {
  name: string;
  change: (text: string) => string;
  problem: RegExp;
}[] = [
  {
    name: "an unknown page",
    change: (text) =>
      text.replaceAll("glossary:mock-mountain", "glossary:gone"),
    problem: /no content file with the key "glossary:gone"/,
  },
  {
    name: "an unknown statement",
    change: swap("statement: staff", "statement: club"),
    problem: /"testian\/testus" has no cited statement "club"/,
  },
  {
    name: "a file that states nothing about mythology",
    change: swap("page: glossary:mock-mountain", "page: page:about"),
    problem: /"page:about" is no page a question can rest on/,
  },
  {
    name: "no right option",
    change: swap(
      "      - id: staff\n        right: true\n",
      "      - id: staff\n",
    ),
    problem: /"q-staff" has no right option; exactly one/,
  },
  {
    name: "two right options",
    change: swap(
      "      - id: spark\n",
      "      - id: spark\n        right: true\n",
    ),
    problem: /"q-staff" has 2 right options \(staff, spark\); exactly one/,
  },
  {
    name: "two options",
    change: swap(
      "      - id: spark\n        text: { en: A green spark, pl: Zieloną iskrę }\n",
      "",
    ),
    problem: /"q-staff" has 2 options; it needs 3 or 4/,
  },
  {
    name: "five options",
    change: swap(
      "      - id: spark\n",
      "      - id: bell\n        text: { en: A bell, pl: Dzwon }\n      - id: ring\n        text: { en: A ring, pl: Pierścień }\n      - id: spark\n",
    ),
    problem: /"q-staff" has 5 options; it needs 3 or 4/,
  },
  {
    name: "two options with the same text in one language",
    change: swap("pl: Zieloną iskrę", "pl: srebrną  lampę."),
    problem: /the options "lamp" and "spark" are the same answer in "pl"/,
  },
  {
    name: "two options with one id",
    change: swap("      - id: spark\n", "      - id: lamp\n"),
    problem: /the option "lamp" stands twice in the question "q-staff"/,
  },
  {
    name: "two questions with one id",
    change: swap("  - id: q-mountain\n", "  - id: q-staff\n"),
    problem: /the id "q-staff" is already used at questions\[0\]/,
  },
  {
    name: "a statement listed twice",
    change: swap(
      "        statement: staff\n",
      "        statement: staff\n      - page: testian/testus\n        statement: staff\n",
    ),
    problem: /"testian\/testus staff" is listed twice/,
  },
  {
    name: "a page the answer does not rest on",
    change: swap(
      "about: [glossary:mock-mountain]",
      "about: [glossary:mock-mountain, testian/testia]",
    ),
    problem: /about "testian\/testia", but rests on no statement of it/,
  },
  {
    name: "a reference in the question",
    change: swap(
      "en: What does Testus carry",
      'en: "What does [[testian/testus|Testus]] carry',
    ),
    problem: /a question holds no reference/,
  },
  {
    name: "words that are not in the question",
    change: swap("pl: w Próbach Testora }", "pl: według Testora }"),
    problem: /the question does not hold the words "według Testora"/,
  },
  {
    name: "a statement without a citation",
    change: swap("statement: staff", "statement: s4"),
    problem: /"testian\/testus" has no cited statement "s4"/,
  },
  {
    name: "a verdict without the note it needs",
    change: swap(
      "  - id: q-staff\n",
      "  - id: q-staff\n    check:\n      verdict: partly\n      date: 2026-12-23\n      fingerprint: sha256:0123456789abcdef\n",
    ),
    problem: /the verdict "partly" needs a "note"/,
  },
  {
    name: "a flag of a question about an unknown language",
    change: swap(
      "  - id: q-staff\n",
      "  - id: q-staff\n    flags:\n      - { note: A doubt., lang: xx, date: 2026-12-23, status: open }\n",
    ),
    problem: /unknown language "xx"/,
  },
  {
    name: "an unknown pantheon",
    change: swap("pantheon: testian\n", "pantheon: gone\n"),
    problem: /unknown pantheon "gone"/,
  },
  {
    name: "a quiz of a pantheon under another id",
    change: swap(
      "id: testian\npantheon: testian\n",
      "id: testian\npantheon: mockish\n",
    ),
    problem: /the quiz of the pantheon "mockish" has the id "testian"/,
  },
  {
    name: "a quiz across mythologies under the id of a pantheon",
    change: swap("pantheon: testian\n", ""),
    problem: /"testian" is a pantheon: its quiz states "pantheon: testian"/,
  },
];

for (const { name, change, problem } of FAULTS) {
  test(`the format check reports ${name}`, () => {
    const root = quizRoot();
    edit(root, QUIZ, (text) => {
      const next = change(text);
      // The line that opened with a quote mark also has to close with one.
      return next.replace(/^( *en: "What does .*\?)$/m, '$1"');
    });
    const { problems } = loadContent(root);
    assert.ok(
      problems.some((item) => item.file === QUIZ && problem.test(item.message)),
      JSON.stringify(problems, null, 2),
    );
  });
}

test("a quiz across mythologies names no pantheon, and may be about pages of several", () => {
  const root = quizRoot();
  const text = readFileSync(join(root, QUIZ), "utf8");
  mkdirSync(join(root, "content/quizzes"), { recursive: true });
  writeFileSync(
    join(root, "content/quizzes/mixed.yaml"),
    text.replace("id: testian\npantheon: testian\n", "id: mixed\n"),
  );
  const { model } = open(root);
  assert.equal(quizOf(model, "mixed").pantheon, undefined);

  // The same pages in the quiz of another pantheon are a fault.
  writeFileSync(
    join(root, "content/quizzes/mockish.yaml"),
    text.replace(
      "id: testian\npantheon: testian\n",
      "id: mockish\npantheon: mockish\n",
    ),
  );
  assert.ok(
    loadContent(root).problems.some((item) =>
      /"testian\/testus" does not belong to "mockish"/.test(item.message),
    ),
  );
});

test("a glossary entry belongs to the quiz of a pantheon it lists", () => {
  const root = quizRoot();
  edit(
    root,
    "content/glossary/mock-mountain.yaml",
    swap("pantheons: [testian]", "pantheons: [mockish]"),
  );
  assert.ok(
    loadContent(root).problems.some(
      (item) =>
        item.file === QUIZ &&
        /"glossary:mock-mountain" does not belong to "testian"/.test(
          item.message,
        ),
    ),
  );
});

test("a language is there in full or not at all, and the release wants every one", async () => {
  const partly = quizRoot();
  edit(partly, QUIZ, swap(", pl: Zieloną iskrę }", " }"));
  assert.match(
    loadContent(partly)
      .problems.map((item) => `${item.file} ${item.path}: ${item.message}`)
      .join("\n"),
    /^content\/quizzes\/testian\.yaml questions\[0\]\.options\[2\]\.text: no text in "pl"/,
  );

  const root = quizRoot();
  giveVerdicts(root);
  edit(root, QUIZ, (text) =>
    text.replace(/^ +pl: .*\n/gm, "").replace(/, pl: [^}]*\}/g, " }"),
  );
  const { model } = open(root);
  const result = await run(stampMain, root, KEY, "pl");
  assert.equal(result.code, 1);
  const severity = (mode: "draft" | "release") =>
    runContentRules(model, {
      mode,
      library: libraryFromRoot(root),
      today: TODAY,
    }).find((item) => item.file === QUIZ && item.code === "language-missing")
      ?.severity;
  assert.equal(severity("release"), "error");
  assert.notEqual(severity("draft"), "error");
});

// ---------------------------------------------------------------------------
// Versions

test("versions differ on a statement, a relative and what stands in a variant", () => {
  const { model } = open(quizRoot());
  const testus = model.gods.get("testian/testus");
  assert.ok(testus !== undefined);
  const versions = (ref: string): string[] => {
    const citable = citables(testus).find((item) => item.ref === ref);
    assert.ok(citable !== undefined, ref);
    return versionsOf(testus, citable, model.relations);
  };
  assert.deepEqual(versions("s1"), ["keeper-testia"]);
  assert.deepEqual(versions("v1"), ["keeper-testia"]);
  assert.deepEqual(versions("rel-protos"), ["mother-nulla"]);
  assert.deepEqual(versions("rel-nulla"), ["mother-nulla"]);
  assert.deepEqual(versions("staff"), []);
  assert.deepEqual(versions("s2"), []);
});

test("versions differ on every claim of the myth that a variant is of", () => {
  const root = quizRoot();
  edit(root, TESTUS, swap("    of: rel-protos\n", "    of: relighting\n"));
  const { model } = open(root);
  const testus = model.gods.get("testian/testus");
  assert.ok(testus !== undefined);
  const expected: [string, string[]][] = [
    ["m1", ["mother-nulla"]],
    ["m2", ["mother-nulla"]],
    ["s2", []],
  ];
  for (const [ref, ids] of expected) {
    const citable: Citable | undefined = citables(testus).find(
      (item) => item.ref === ref,
    );
    assert.ok(citable !== undefined, ref);
    assert.deepEqual(versionsOf(testus, citable, model.relations), ids, ref);
  }
});

test("a variant with other parents makes the parents of the main version a matter of versions", () => {
  const { model } = open(quizRoot());
  const testus = model.gods.get("testian/testus");
  const protos = testus?.relatives?.find((item) => item.id === "rel-protos");
  const variant = testus?.variants?.find((item) => item.id === "mother-nulla");
  assert.ok(testus && protos && variant);
  // As in the data of a site with family trees: which kind leads to children.
  const relations = model.relations.map((kind) =>
    kind.inverse === "parent" ? { ...kind, otherParent: "consort" } : kind,
  );
  type Relative = typeof protos;
  const relative = (id: string, more: Partial<Relative>): Relative => {
    const made = { ...protos, ...more, id };
    return made;
  };
  /** The variants that differ on each relative of the main version. */
  const differing = (
    of: string,
    relatives: Relative[],
    kinds = relations,
  ): Record<string, string[]> => {
    const page = {
      ...testus,
      relatives,
      variants: [{ ...variant, id: "v", of }],
    };
    return Object.fromEntries(
      citables(page)
        .filter(
          (item) => item.kind === "relative" && item.item.variant === undefined,
        )
        .map((item) => [item.ref, versionsOf(page, item, kinds)]),
    );
  };
  const father = relative("father", {});
  const mother = relative("mother", {});
  const other = relative("other", { variant: "v" });
  const second = relative("second", { variant: "v" });
  // One parent in the place of one: the other parent stays as it is.
  assert.deepEqual(differing("mother", [father, mother, other]), {
    father: [],
    mother: ["v"],
  });
  // Two parents, or a variant of a sentence: nothing says which one stays.
  assert.deepEqual(differing("mother", [father, mother, other, second]), {
    father: ["v"],
    mother: ["v"],
  });
  assert.deepEqual(differing("s1", [father, mother, other]), {
    father: ["v"],
    mother: ["v"],
  });
  // One more child or sibling takes nothing from the others.
  for (const kind of ["child", "sibling"]) {
    assert.deepEqual(
      differing("s1", [
        relative("first", { kind }),
        relative("another", { kind, variant: "v" }),
      ]),
      { first: [] },
      kind,
    );
  }
  // A variant without a relative says nothing about the parents.
  assert.deepEqual(differing("s1", [father, mother]), {
    father: [],
    mother: [],
  });
});

test("the variants that no data ties to a question are listed for the checker", () => {
  const root = quizRoot();
  const list = (...argv: string[]) => {
    const out: string[] = [];
    const err: string[] = [];
    const code = validateMain(
      ["--quiz-variants", ...argv, "--root", root],
      (line) => out.push(line),
      (line) => err.push(line),
    );
    return { code, out, err };
  };
  assert.deepEqual(list(KEY, "q-keeper"), {
    code: 0,
    err: [],
    out: [
      "q-keeper: Who keeps the lamp of trials in The Trials of Testor?",
      // Not "keeper-testia", which the question answers with "follows".
      "  testian/testus mother-nulla (of rel-protos): The same handbook makes Nulla his mother.",
    ],
  });
  const all = list(KEY);
  assert.equal(all.out.filter((line) => /^q-/.test(line)).length, 3);
  assert.ok(
    all.out.includes(
      "  testian/testus keeper-testia (of s1): Testia as the keeper",
    ),
  );
  assert.equal(list(KEY, "q-gone").code, 1);
  assert.equal(list("testian/testus").code, 1);

  // One that cites the very source the question follows is marked.
  edit(root, TESTUS, (text) => {
    const at = text.indexOf("  - id: mother-nulla\n");
    return (
      text.slice(0, at) +
      text
        .slice(at)
        .replace(
          /- source: handbook\n +passage: .*\n( +)volume: handbook-1\n/,
          '- source: testament\n$1work: trials\n$1passage: "1"\n$1volume: testament-1\n',
        )
    );
  });
  assert.match(
    list(KEY, "q-keeper").out.join("\n"),
    /mother-nulla .*\[cites the source the question follows\]$/,
  );
});

// ---------------------------------------------------------------------------
// The verdict

test("a verdict covers the question, its options, its explanation and its source, not its level", () => {
  const changes: [string, string, string, boolean][] = [
    ["q-staff", "What does Testus carry", "What did Testus carry", true],
    ["q-staff", "A green spark", "A red spark", true],
    ["q-staff", "known by his checkered", "seen with his checkered", true],
    ["q-staff", "level: easy", "level: medium", false],
    // The translation belongs to the stamp of its language.
    ["q-staff", "pl: Zieloną iskrę", "pl: Czerwoną iskrę", false],
    ["q-keeper", "      work: trials\n", "", true],
    // Another option is right.
    [
      "q-staff",
      "        right: true\n        text: { en: A checkered staff, pl: Laskę w kratę }\n      - id: spark\n",
      "        text: { en: A checkered staff, pl: Laskę w kratę }\n      - id: spark\n        right: true\n",
      true,
    ],
    // It rests on one statement more, or on another.
    [
      "q-staff",
      "        statement: staff\n",
      "        statement: staff\n      - page: testian/testus\n        statement: r1\n",
      true,
    ],
    ["q-mountain", "statement: domain:lamps", "statement: domain:trials", true],
  ];
  for (const [ref, from, to, stale] of changes) {
    const root = quizRoot();
    giveVerdicts(root);
    edit(root, QUIZ, swap(from, to));
    const { model, quiz } = open(root);
    assert.deepEqual(
      judged(quiz)
        .filter((item) => checkState(model, item) === "stale")
        .map((item) => item.ref),
      stale ? [ref] : [],
      `${from} -> ${to}`,
    );
  }
});

test("a change of a statement, of its quote or of its variants makes the verdict of the question stale", () => {
  const staleAfter = (change: (text: string) => string): string[] => {
    const root = quizRoot();
    giveVerdicts(root);
    edit(root, TESTUS, change);
    const model = loadContent(root);
    return judged(quizOf(model))
      .filter((item) => checkState(model, item) === "stale")
      .map((item) => item.ref);
  };
  assert.deepEqual(
    staleAfter((text) =>
      text.replace("Testus is the first", "Testus is the last"),
    ),
    ["q-keeper"],
  );
  assert.deepEqual(
    staleAfter((text) =>
      text.replace(
        "In his hand Testus bore a checkered staff",
        "In his hand Testus bore a plain staff",
      ),
    ),
    ["q-staff"],
  );
  assert.deepEqual(
    staleAfter((text) => text.replaceAll("keeper-testia", "keeper-other")),
    ["q-keeper"],
  );
  // The variant says something else, under the same id.
  assert.deepEqual(
    staleAfter((text) =>
      text.replace(
        "A later handbook says that the lamp was kept by",
        "A later handbook says that the staff was kept by",
      ),
    ),
    ["q-keeper"],
  );
  assert.deepEqual(
    staleAfter((text) =>
      text.replace(
        "Some say that the lamp was kept not by Testus but by Testia.",
        "Some say that the lamp was kept by Testia.",
      ),
    ),
    ["q-keeper"],
  );
  // What no question rests on moves nothing.
  assert.deepEqual(
    staleAfter((text) =>
      text.replace(
        "Others make Nulla his mother",
        "Some make Nulla his mother",
      ),
    ),
    [],
  );
});

// ---------------------------------------------------------------------------
// Stamp and approval

test("no stamp and no approval without a verdict on every question", async () => {
  const root = quizRoot();
  assert.deepEqual(stampConditions(open(root).quiz, "en"), [
    "no verdict on q-staff, q-keeper, q-mountain",
  ]);
  const stamped = await run(stampMain, root, KEY, "en");
  assert.equal(stamped.code, 1);
  const approved = await run(approveMain, root, KEY, "en");
  assert.equal(approved.code, 1);
  assert.match(approved.err, /no verdict on q-staff/);
});

test("a quiz is judged, stamped and approved like a page", async () => {
  const root = await approvedQuiz();
  const { model, quiz } = open(root);
  for (const lang of ["en", "pl"]) {
    assert.equal(approvalState(model, quiz, lang), "approved");
    assert.equal(isPublishable(model, quiz, lang), true);
    assert.equal(quiz.approvals?.[lang]?.by, "checks");
  }
  assert.deepEqual(
    runContentRules(model, {
      mode: "release",
      library: libraryFromRoot(root),
      today: TODAY,
    }).filter((item) => item.file === QUIZ && item.severity === "error"),
    [],
  );
});

test("an approved quiz falls with the page it rests on", async () => {
  const root = await approvedQuiz();
  edit(root, TESTUS, (text) =>
    text.replace(
      "In his hand Testus bore a checkered staff",
      "In his hand Testus bore a plain staff",
    ),
  );
  const model = loadContent(root);
  const quiz = quizOf(model);
  assert.equal(approvalState(model, quiz, "en"), "unmet");
  assert.equal(isPublishable(model, quiz, "en"), false);
  const errors = runContentRules(model, {
    mode: "draft",
    library: libraryFromRoot(root),
    today: TODAY,
  }).filter((item) => item.file === QUIZ && item.severity === "error");
  assert.ok(errors.some((item) => item.code === "verdict-stale"));
});

test("an approved quiz without the verdict of a question is an error", async () => {
  const root = await approvedQuiz();
  edit(root, QUIZ, (text) => text.replace(/ {4}check:\n(?: {6}.*\n)+/, ""));
  const errors = runContentRules(loadContent(root), {
    mode: "draft",
    library: libraryFromRoot(root),
    today: TODAY,
  }).filter((item) => item.file === QUIZ && item.severity === "error");
  assert.ok(
    errors.some(
      (item) =>
        item.code === "verdict-missing" &&
        /^1 of 3 questions have no verdict/.test(item.message),
    ),
    JSON.stringify(errors),
  );
});

test("no approval while a page of the quiz is not approved", async () => {
  const root = quizRoot();
  giveVerdicts(root);
  assert.equal((await run(stampMain, root, KEY, "en")).code, 0);
  edit(root, TESTUS, (text) => text.replace(/\napprovals:\n[^]*$/, "\n"));
  const { model, quiz } = open(root);
  assert.deepEqual(approvalConditions(model, quiz, "en"), [
    'the questions lead to what is not approved in "en": testian/testus',
  ]);
  const result = await run(approveMain, root, KEY, "en");
  assert.equal(result.code, 1);
  assert.match(result.err, /not approved in "en": testian\/testus/);
});

test("an open flag on a question stands against the stamp and the approval", async () => {
  const flagged = (flag: string): ((text: string) => string) =>
    swap(
      "  - id: q-staff\n",
      `  - id: q-staff\n    flags:\n      - { note: A doubt., date: ${TODAY}, ${flag} }\n`,
    );
  const root = quizRoot();
  giveVerdicts(root);
  edit(root, QUIZ, flagged("status: open"));
  assert.match(stampConditions(open(root).quiz, "en").join("; "), /flag/);
  assert.equal((await run(stampMain, root, KEY, "en")).code, 1);

  // Raised after the approval, it takes the approval away.
  const approved = await approvedQuiz();
  edit(approved, QUIZ, flagged("status: open"));
  const { model, quiz } = open(approved);
  assert.equal(approvalState(model, quiz, "en"), "unmet");
  assert.equal(approvalState(model, quiz, "pl"), "unmet");

  const settled = await approvedQuiz();
  edit(settled, QUIZ, flagged("status: resolved, answer: It holds."));
  const after = open(settled);
  assert.equal(approvalState(after.model, after.quiz, "en"), "approved");
});

test("a quiz is not publishable while a page, or the image of a page, is not", async () => {
  const root = await approvedQuiz();
  // An approval by the owner has no conditions, so only the question whether
  // the quiz is publishable looks at the pages.
  edit(root, QUIZ, (text) => text.replaceAll("by: checks", "by: owner"));
  assert.equal(isPublishable(open(root).model, open(root).quiz, "en"), true);
  edit(root, "content/images/testus-statue.yaml", (text) =>
    text.replace(/\napprovals:\n[^]*$/, "\n"),
  );
  const { model, quiz } = open(root);
  assert.equal(approvalState(model, quiz, "en"), "approved");
  assert.deepEqual(unapprovedFiles(model, quiz, "en"), ["testian/testus"]);
  assert.equal(isPublishable(model, quiz, "en"), false);
});

test("a quiz that names itself is a fault, and never approved", () => {
  const root = quizRoot();
  edit(
    root,
    QUIZ,
    swap("about: [glossary:mock-mountain]", `about: ["${KEY}"]`),
  );
  const model = loadContent(root);
  assert.ok(
    model.problems.some((item) =>
      /"quiz:testian" is no page a question can rest on/.test(item.message),
    ),
  );
  // With an approval that fits its text, the question would lead back to itself.
  const quiz = quizOf(model);
  for (const by of ["checks", "owner"] as const) {
    quiz.approvals = {
      en: { by, date: TODAY, fingerprint: fingerprint(quiz, "en") },
    };
    assert.deepEqual(unapprovedFiles(model, quiz, "en"), [KEY]);
    assert.equal(isPublishable(model, quiz, "en"), false);
  }
});

test("an approval of a quiz that no longer holds stops the public build", async () => {
  const settings = (contentRoot: string): BuildSettings => ({
    mode: "public",
    released: true,
    state: "released",
    contentRoot,
    overrides: [],
  });
  const good = await approvedQuiz();
  assert.deepEqual(staleApprovals(open(good).model), []);
  assert.deepEqual(unmetApprovals(open(good).model), []);
  assert.equal(loadSiteContent(settings(good)).quizzes.size, 1);

  const stale = await approvedQuiz();
  edit(stale, QUIZ, swap("level: easy", "level: medium"));
  assert.deepEqual(
    staleApprovals(open(stale).model).map((item) => `${item.key} ${item.lang}`),
    [`${KEY} en`, `${KEY} pl`],
  );
  assert.throws(
    () => loadSiteContent(settings(stale)),
    /The public build stops: 2 approvals no longer match[^]*content\/quizzes\/testian\.yaml/,
  );

  const unmet = await approvedQuiz();
  edit(unmet, QUIZ, (text) => text.replace(/ {4}check:\n(?: {6}.*\n)+/, ""));
  assert.throws(
    () => loadSiteContent(settings(unmet)),
    /The public build stops: 2 approvals by the checks do not hold[^]*content\/quizzes\/testian\.yaml/,
  );
});

test("validate prints the fingerprint for the verdict on a question", () => {
  const root = quizRoot();
  const { quiz } = open(root);
  const question = judged(quiz)[0];
  assert.ok(question !== undefined);
  const out: string[] = [];
  const code = validateMain(
    ["--check-fingerprint", KEY, question.ref, "--root", root],
    (line) => out.push(line),
    () => {},
  );
  assert.equal(code, 0);
  assert.deepEqual(out, [checkFingerprint(question, "en")]);
});

test("the statements a question rests on are part of the quiz's fingerprint", () => {
  const { quiz } = open(quizRoot());
  const before = fingerprint(quiz, "en");
  const from = quiz.questions[0]?.from;
  assert.ok(from !== undefined);
  from.push({ page: "testian/testus", statement: "s1" });
  assert.notEqual(fingerprint(quiz, "en"), before);
});

test("a quiz changes no fingerprint of the files it rests on", () => {
  const plain = loadContent(join(FIXTURES, "content/sample"));
  const { model } = open(quizRoot());
  for (const doc of allFiles(plain)) {
    const same = allFiles(model).find((item) => item.key === doc.key);
    assert.ok(same !== undefined);
    assert.equal(fingerprint(same, "en"), fingerprint(doc, "en"), doc.key);
  }
});

// ---------------------------------------------------------------------------
// The review sheet

test("the sheets show each question with its options, its statements and its verdict", () => {
  const root = quizRoot();
  giveVerdicts(root);
  const context = createContext({ root, outDir: join(root, "review") });
  const quiz = quizOf(context.model);
  const claims = renderSheet(context, quiz, "en");
  assert.match(claims, /- ✅ \*\*right\*\* `staff` A checkered staff/);
  assert.match(claims, /> In his hand Testus bore a checkered staff\./);
  assert.match(claims, /Versions differ here: `keeper-testia`\./);
  assert.match(
    claims,
    /which no script ties to the question\. Does one of them make another option right\?\n\n- `testian\/testus` `keeper-testia` \(of `s1`\): Testia as the keeper\n/,
  );
  assert.match(claims, /\*\*Checker: supported\*\* \(2026-12-23\)/);
  assert.match(claims, /3 \(1 easy, 1 medium, 1 hard\)/);
  const language = renderSheet(context, quiz, "pl");
  assert.match(
    language,
    /\| Option `staff` \(right\) \| A checkered staff \| Laskę w kratę \|/,
  );
});

// ---------------------------------------------------------------------------
// The public build

const OPTIONS: PublicCheckOptions = {
  publicFiles: [],
  fontDigests: [],
  interfaceTexts: [],
  comingSoonTexts: [],
};

/** A built site of one page. */
function built(body: string): string {
  const directory = mkdtempSync(join(tmpdir(), "content-quiz-built-"));
  temporary.push(directory);
  writeFileSync(
    join(directory, "index.html"),
    `<!doctype html><html lang="en"><body><main>${body}</main></body></html>`,
  );
  return directory;
}

test("the public build may hold no text of a quiz that is not approved", async () => {
  const { model, quiz } = open(quizRoot());
  const held = async (body: string): Promise<string[]> =>
    (await checkReleased(built(body), model, OPTIONS)).problems
      .map(({ message }) => message)
      .filter((message) => message.includes(KEY) || message.includes(QUIZ));
  assert.deepEqual(await held("<p>Nothing of it.</p>"), []);
  for (const text of [
    "What does Testus carry in his hand?",
    "Who keeps the lamp of trials in <em>The Trials</em> of Testor?",
    "Góra jest miejscem lampy prób.",
  ]) {
    assert.notDeepEqual(await held(`<p>${text}</p>`), [], text);
  }
  // Before the release an option gives it away too.
  assert.ok(
    needlesOf(quiz).some(
      ({ kind, text }) => kind === "option" && text === "A green spark",
    ),
  );
  assert.ok(
    checkComingSoon(
      built("<p>A green spark</p>"),
      model,
      OPTIONS,
    ).problems.some(({ message }) => message.includes("A green spark")),
  );
});

test("the texts of an approved quiz may be public, the notes on it never", async () => {
  const root = await approvedQuiz();
  edit(root, QUIZ, (text) =>
    text.replace(
      "      verdict: supported\n",
      "      verdict: supported\n      note: An invented note that only the people who work on it may read.\n",
    ),
  );
  edit(
    root,
    QUIZ,
    swap(
      "  - id: q-staff\n",
      `  - id: q-staff\n    flags:\n      - { note: An invented doubt about the staff of the god., date: ${TODAY}, status: resolved, answer: An invented answer to the doubt about it. }\n`,
    ),
  );
  const { model } = open(root);
  const problems = async (body: string): Promise<string> =>
    (await checkReleased(built(body), model, OPTIONS)).problems
      .map(({ message }) => message)
      .join("\n");
  assert.doesNotMatch(
    await problems("<p>What does Testus carry in his hand?</p>"),
    /What does Testus carry/,
  );
  assert.match(
    await problems(
      "<p>An invented note that only the people who work on it may read.</p>",
    ),
    /An invented note/,
  );
  for (const text of [
    "An invented doubt about the staff of the god.",
    "An invented answer to the doubt about it.",
  ]) {
    assert.ok((await problems(`<p>${text}</p>`)).includes(text), text);
  }
});
