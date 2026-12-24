// The Sources page: the texts beside docs/SOURCES.md (sources-page.yaml), and
// the check that the built page and that file agree. On the fixture site of
// tests/fixtures/, whose books are invented; at the end on the real files.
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

import {
  checkSourcesPageHtml,
  diedWords,
  readEntries,
} from "../../tools/check/sources-page.ts";
import { formatProblem, loadContent } from "../../tools/lib/content.ts";
import {
  basisYears,
  lastYear,
  peopleOf,
} from "../../tools/lib/sources-page.ts";

const temporary: string[] = [];
after(() => {
  for (const directory of temporary) {
    rmSync(directory, { recursive: true, force: true });
  }
});

const FIXTURE = join(process.cwd(), "tests", "fixtures", "site-content");
const DATA = "content/data/sources-page.yaml";
const LIST = "docs/SOURCES.md";
const model = loadContent(FIXTURE);
const options = { model, died: { en: "died {year}", pl: "zm.\u00a0{year}" } };

// ---------------------------------------------------------------------------
// The page, written by hand from the list of the fixture

interface Row {
  id: string;
  work: string;
  translator: string;
  language: string;
  published: string;
  covers: string;
  basis: string;
  scan: string;
  library: string;
}

const entry = (row: Row, rank: number): string =>
  `<li id="${row.id}" data-source="${row.id}" value="${rank}">
  <h3 data-fact="work">${row.work}</h3><dl>
  <div><dt>T</dt><dd data-fact="translator">${row.translator}</dd></div>
  <div><dt>L</dt><dd data-fact="language">${row.language}</dd></div>
  <div><dt>P</dt><dd data-fact="published">${row.published}</dd></div>
  <div><dt>C</dt><dd data-fact="covers">${row.covers}</dd></div>
  <div><dt>B</dt><dd data-fact="basis">${row.basis}</dd></div>
  <div><dt>R</dt><dd data-fact="read"><a href="${row.scan}">${row.library}</a></dd></div>
  <div><dt>S</dt><dd data-fact="printing">${row.published}</dd></div></dl></li>`;

const PL: Row[] = [
  {
    id: "testament",
    work: "Testor, <cite>Próby</cite> i <cite>Lampy</cite>",
    translator: "A. Translator (zm. 1900)",
    language: "angielski",
    published: "1890",
    covers: "testyjski",
    basis: "Śmierć do 1900 (granica: 1902), wydanie do 1890 (granica: 1892).",
    scan: "https://archive.org/details/testament00test",
    library: "Internet Archive",
  },
  {
    id: "ballad",
    work: "<cite>Ballada o próbach</cite>",
    translator: "B. Tłumacz (zm. 1850)",
    language: "polski",
    published: "1840",
    covers: "testyjski",
    basis: "Śmierć do 1850 (granica: 1902), wydanie do 1840 (granica: 1892).",
    scan: "https://polona.pl/preview/00000000-0000-4000-8000-000000000001",
    library: "Polona",
  },
  {
    id: "handbook",
    work: 'M. Mock, <cite lang="en">Handbook of Invented Gods</cite>',
    translator: "M. Mock (zm. 1901)",
    language: "angielski",
    published: "1891",
    covers: "testyjski, atrapowy",
    basis: "Ta podstawa ma własne słowa.",
    scan: "https://archive.org/details/handbook00mock",
    library: "Internet Archive",
  },
  {
    id: "fragmenta",
    work: '<cite lang="la">Fragmenta ficta</cite>',
    translator: "C. Editor (zm. 1902)",
    language: "łaciński",
    published: "1892",
    covers: "testyjski",
    basis: "Śmierć do 1902 (granica: 1902), wydanie do 1892 (granica: 1892).",
    scan: "https://archive.org/details/fragmenta00fict",
    library: "Internet Archive",
  },
];

/** The heading of the group that starts with a source. */
const HEADINGS: Readonly<Record<string, string>> = {
  testament: "Dawne dzieła w wydanych przekładach",
  handbook: "Późniejsze opracowania",
  fragmenta: "Dzieła w naszym przekładzie",
};

const pageOf = (rows: readonly Row[]): string =>
  `<main><h1>Źródła</h1><h2>Wstęp</h2><p>W 1066 r.</p><section><ol>${rows
    .map((row, i) => {
      const heading = HEADINGS[row.id];
      return `${heading === undefined ? "" : `</ol></section><section><h2>${heading}</h2><ol>`}${entry(row, i + 1)}`;
    })
    .join(
      "\n",
    )}</ol></section><div><h2>Uwagi</h2><p>W 1492 r.</p></div></main>`;

const PAGE = pageOf(PL);

test("a page that says what the list says passes", () => {
  assert.deepEqual(model.problems, []);
  assert.equal(readEntries(PAGE).length, 4);
  // Years outside the entries are the business of the texts around the list.
  assert.deepEqual(checkSourcesPageHtml(PAGE, "pl", options), []);
});

test("every kind of disagreement is found", () => {
  const cases: readonly (readonly [string, string, string, RegExp])[] = [
    ["a rank", 'value="2"', 'value="3"', /"ballad".*has the rank "3", not 2/],
    ["a title", "<cite>Próby</cite>", "<cite>Proby</cite>", /its "work"/],
    ["a translator", "B. Tłumacz", "B. Tłumaczka", /its "translator"/],
    ["a year of death", "(zm. 1900)", "(zm. 1899)", /its "translator"/],
    ["a language", ">polski<", ">łaciński<", /its "language"/],
    [
      "a year of publication",
      '"published">1840<',
      '"published">1841<',
      /its "published"/,
    ],
    ["the pantheons", "testyjski, atrapowy", "testyjski", /its "covers"/],
    ["the basis", "Śmierć do 1850", "Śmierć do 1851", /its "basis"/],
    ["a limit", "(granica: 1892)", "(granica: 1893)", /its "basis"/],
    ["a link", "testament00test", "testament00tost", /its links are not/],
    ["the name of a library", ">Polona<", ">Biblioteka<", /its "read"/],
    ["the printing", '"printing">1890<', '"printing">1889<', /its "printing"/],
    [
      "a fact that is missing",
      '<dd data-fact="covers">testyjski</dd>',
      "",
      /its "covers" disagrees\n {4}page: nothing/,
    ],
    [
      "a fact that is there twice",
      '<dd data-fact="language">polski</dd>',
      '<dd data-fact="language">polski</dd><dd data-fact="language">polski</dd>',
      /its "language"/,
    ],
    [
      "a link too many",
      "</dl></li></ol>",
      '</dl><a href="https://example.org/">x</a></li></ol>',
      /"fragmenta".*its links are not/,
    ],
    [
      "a year from nowhere",
      "</dl></li></ol>",
      "</dl><p>1777</p></li></ol>",
      /"fragmenta".*names the year 1777/,
    ],
  ];
  for (const [what, from, to, expected] of cases) {
    const html = PAGE.replace(from, to);
    assert.notEqual(html, PAGE, `${what}: nothing was changed`);
    const problems = checkSourcesPageHtml(html, "pl", options);
    assert.ok(
      problems.some((problem) => expected.test(problem)),
      `${what}: ${problems.join(" | ") || "not found"}`,
    );
  }
});

test("a wrong heading, or a source under that of another group, is found", () => {
  const between = "</ol></section><section><h2>Późniejsze opracowania</h2><ol>";
  assert.ok(PAGE.includes(between));
  const cases: readonly (readonly [string, string])[] = [
    ["every heading", PAGE.replace(/<h2>[^<]*<\/h2>/g, "<h2>X</h2>")],
    ["one heading", PAGE.replace("Późniejsze opracowania", "Późne prace")],
    ["no heading at all", PAGE.replace(/<h2>[^<]*<\/h2>/g, "")],
    // `ballad` moves from the first group to the second …
    [
      "a source of the group before",
      PAGE.replace(between, "").replace('<li id="ballad"', `${between}$&`),
    ],
    // … and `handbook` from the second to the first.
    [
      "a source of the group after",
      PAGE.replace(between, "").replace('<li id="fragmenta"', `${between}$&`),
    ],
  ];
  for (const [what, html] of cases) {
    assert.notEqual(html, PAGE, what);
    assert.ok(
      checkSourcesPageHtml(html, "pl", options).some((problem) =>
        /do not stand under the headings of their groups/.test(problem),
      ),
      what,
    );
  }
});

test("a source that is missing, added or out of order is found", () => {
  const [first, second, ...rest] = PL;
  assert.ok(first !== undefined && second !== undefined);
  for (const rows of [
    [first, ...rest],
    [second, first, ...rest],
    [...PL, first],
    [],
  ]) {
    const problems = checkSourcesPageHtml(pageOf(rows), "pl", options);
    assert.match(
      problems[0] ?? "",
      /are not those of SOURCES\.md in its order/,
    );
  }
});

test("the page of one language does not pass for the other", () => {
  assert.ok(checkSourcesPageHtml(PAGE, "en", options).length >= 4);
});

// ---------------------------------------------------------------------------
// The texts beside the list

/** The problems of the fixture with one of its files changed. */
function problemsWith(file: string, from: string, to: string): string[] {
  const root = mkdtempSync(join(tmpdir(), "numina-sources-"));
  temporary.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  const path = join(root, file);
  const before = readFileSync(path, "utf8");
  assert.ok(before.includes(from), `${file} does not hold ${from}`);
  writeFileSync(path, before.replace(from, to));
  return loadContent(root).problems.map(formatProblem);
}

test("a cell that changes in SOURCES.md needs its translation anew", () => {
  const problems = problemsWith(
    LIST,
    "*Handbook of Invented Gods* | English",
    "*Handbook of Invented Gods*, book 1 | English",
  );
  assert.ok(
    problems.some((line) =>
      /SOURCES\.md, line \d+: no translation of "M\. Mock, \*Handbook of Invented Gods\*, book 1"/.test(
        line,
      ),
    ),
    problems.join("\n"),
  );
  assert.ok(
    problems.some((line) =>
      /no cell of SOURCES\.md needs this translation/.test(line),
    ),
  );
});

test("what the file may not hold is an error", () => {
  const cases: readonly (readonly [string, string, string, RegExp])[] = [
    // The words of SOURCES.md stand there and nowhere else.
    [
      DATA,
      'pl: "Testor, *Próby* i *Lampy*"',
      'pl: "Testor, *Próby* i *Lampy*"\n    en: "Testor"',
      /its own words are printed there/,
    ],
    [DATA, "pl: angielski", "de: englisch", /no text in "pl"/],
    [
      DATA,
      "*Ballada o próbach*\n".trim() + '"\n  "M.',
      '*Ballada o 3 próbach*"\n  "M.',
      /its numbers are not those of the cell/,
    ],
    [
      DATA,
      "Testor, *Próby*",
      "Tester, *Próby*",
      /citations of "testament" say/,
    ],
    [
      "content/data/sources.yaml",
      "language: pl",
      "language: en",
      /citations of "ballad" say that the translation is in "en" \(sources\.yaml\), and SOURCES\.md, line \d+, says Polish/,
    ],
    [DATA, "{{la|Fragmenta", "{{xx|Fragmenta", /unknown language tag "xx"/],
    [DATA, "{died} (limit", "{dead} (limit", /unknown value "\{dead\}"/],
    [
      DATA,
      "This basis has",
      "In 1777 this basis has",
      /1777 is not in SOURCES/,
    ],
    [DATA, "Ta podstawa ma", "Ta podstawa z 1890 ma", /its numbers are not/],
    [DATA, "    handbook:\n", "    other:\n", /unknown source id "other"/],
    [DATA, "died: 1902", "died: 1901", /C\. Editor died in 1902, after 1901/],
    [
      DATA,
      "published: 1892",
      "published: 1891",
      /published in 1892, after 1891/,
    ],
    [DATA, "  polona: Polona\n", "", /no name for "polona"/],
    [
      DATA,
      "  Latin: { tag: la, label: { pl: łaciński } }\n",
      "",
      /names the language "Latin", which has no entry/,
    ],
    // A row without a year of death says its basis in words.
    [
      LIST,
      "C. Editor (1902)",
      "any editor",
      /"fragmenta": the row does not give/,
    ],
  ];
  for (const [file, from, to, expected] of cases) {
    const problems = problemsWith(file, from, to);
    assert.ok(
      problems.some((line) => expected.test(line)),
      `${from} → ${to}: ${problems.join("\n") || "no problem"}`,
    );
  }
});

test("no source takes an id that every page uses itself", () => {
  const root = mkdtempSync(join(tmpdir(), "numina-sources-"));
  temporary.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  for (const [file, from, to] of [
    [LIST, "`handbook`", "`main`"],
    [DATA, "    handbook:\n", "    main:\n"],
    ["content/data/sources.yaml", "\nhandbook:\n", "\nmain:\n"],
  ] as const) {
    const before = readFileSync(join(root, file), "utf8");
    assert.ok(before.includes(from), file);
    writeFileSync(join(root, file), before.replace(from, to));
  }
  const [problem, ...rest] = loadContent(root).problems.map(formatProblem);
  assert.match(
    problem ?? "",
    /SOURCES\.md, line \d+, "main": every page of the site uses the id "main" itself/,
  );
  // What is left is the word that the content was not checked for it.
  assert.equal(rest.length, 1);
});

test("years and people are read from the cells", () => {
  assert.equal(lastYear("1924–25"), 1925);
  assert.equal(lastYear("1807, revised 1828"), 1828);
  assert.equal(lastYear("1800–01"), 1801);
  assert.equal(lastYear("as above"), null);
  assert.deepEqual(peopleOf("J. One (1861), K. B. Two (1835)"), [
    { name: "J. One", died: 1861 },
    { name: "K. B. Two", died: 1835 },
  ]);
});

test("the repository has a Sources page whose texts fit docs/SOURCES.md", () => {
  const real = loadContent();
  assert.deepEqual(real.problems.map(formatProblem), []);
  const page = real.sourcesPage;
  assert.ok(page !== null);
  assert.deepEqual(
    page.tables.sources.map((source) => source.id),
    real.sources.map((source) => source.id),
  );
  // The words for "died" are there in every language.
  assert.deepEqual(
    Object.keys(diedWords(real)),
    real.languages.map((language) => language.code),
  );
  // The limits are those of the rule: every year of the list keeps to them.
  for (const source of page.tables.sources) {
    const years = basisYears(source);
    if (years === null) continue;
    assert.ok(years.died <= page.limits.died, source.id);
    assert.ok(years.published <= page.limits.published, source.id);
  }
});
