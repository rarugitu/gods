import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  compileForms,
  fold,
  isWellFormedForm,
  joinLines,
  matchPage,
  plainLetters,
  tokenise,
} from "../../tools/lib/names-match.ts";
import type { MatchForm, RawHit } from "../../tools/lib/names-match.ts";
import { verifyNameMap } from "../../tools/lib/names-check.ts";

function search(
  text: string,
  forms: readonly MatchForm<string>[],
  ocr = true,
): RawHit<string>[] {
  return matchPage(compileForms(forms), tokenise(text), { ocr });
}

function matched(hits: readonly RawHit<string>[]): string[] {
  return hits.map((h) => h.matched);
}

test("fold: the letters that recognition confuses become one", () => {
  assert.equal(fold("Jowisz"), fold("łowisz"));
  assert.equal(fold("Jowisz"), fold("Iowisz"));
  assert.equal(fold("Jowisz"), fold("Jowifz"), "a long s read as f");
  assert.equal(fold("Wulkan"), fold("Wułkan"));
  assert.equal(fold("Minerwę"), fold("Minerwe"));
  assert.equal(fold("Æneas"), "Aeneas");
  assert.notEqual(fold("Jowisz"), fold("mówisz"));
  assert.notEqual(fold("Mars"), fold("mars"), "capitals stay capitals");
  assert.equal(plainLetters("ſtrona"), "strona");
});

test("tokenise: words with line, column and line-break joins", () => {
  const page = tokenise("Gdy Jowisz rzekł,\nJu¬\nnona wstała.");
  assert.deepEqual(
    page.words.map((w) => [w.text, w.line, w.column, w.lineStart]),
    [
      ["Gdy", 1, 1, true],
      ["Jowisz", 1, 5, false],
      ["rzekł", 1, 12, false],
      ["Ju", 2, 1, true],
      ["nona", 3, 1, true],
      ["wstała", 3, 6, false],
    ],
  );
  assert.deepEqual(
    [...page.joined.entries()].map(([i, t]) => [i, t.text, t.line]),
    [[3, "Junona", 2]],
  );
  assert.equal(page.words[3]?.breakAfter, true);
  assert.equal(page.words[4]?.breakBefore, true);
  assert.deepEqual(page.lineStarts, [0, 18, 22]);
  assert.deepEqual(
    tokenise("Pa!las i Wu1kan").loose.map((t) => t.text),
    ["Pa!las", "Wu1kan"],
  );
});

test("forms are letters and single spaces", () => {
  assert.ok(isWellFormedForm("Jowisz"));
  assert.ok(isWellFormedForm("oyciec bogów"));
  assert.ok(!isWellFormedForm("oyciec  bogów"));
  assert.ok(!isWellFormedForm(" Jowisz"));
  assert.ok(!isWellFormedForm("Jow-isz"));
  assert.ok(!isWellFormedForm(""));
});

test("whole words only, unless the form is a prefix", () => {
  const text = "Mars i Marsa syn; Marsyasz grał. marsowe czoło.";
  assert.deepEqual(matched(search(text, [{ text: "Mars", ref: "m" }])), [
    "Mars",
  ]);
  assert.deepEqual(
    matched(
      search(text, [
        { text: "Mars", ref: "m" },
        { text: "Marsa", ref: "m" },
      ]),
    ),
    ["Mars", "Marsa"],
  );
  assert.deepEqual(
    matched(search(text, [{ text: "Mars", prefix: true, ref: "m" }])),
    ["Mars", "Marsa", "Marsyasz"],
  );
});

test("case: exact by default, the first letter or every letter on request", () => {
  const text = "Mars, mars, MARS i MaRs.";
  assert.deepEqual(matched(search(text, [{ text: "Mars", ref: "m" }], false)), [
    "Mars",
    "MARS",
  ]);
  assert.deepEqual(
    matched(search(text, [{ text: "Mars", case: "initial", ref: "m" }], false)),
    ["Mars", "mars", "MARS"],
  );
  assert.deepEqual(
    matched(search(text, [{ text: "Mars", case: "any", ref: "m" }], false)),
    ["Mars", "mars", "MARS", "MaRs"],
  );
});

test("a hyphen at the end of a line joins the two halves of a name", () => {
  for (const hyphen of ["¬", "-"]) {
    const hits = search(`mówił Jo${hyphen}\nwisz do bogów`, [
      { text: "Jowisz", ref: "z" },
    ]);
    assert.equal(hits.length, 1);
    assert.equal(hits[0]?.matched, `Jo${hyphen}\nwisz`);
    assert.equal(hits[0]?.split, true);
    assert.equal(hits[0]?.line, 1);
    assert.equal(hits[0]?.via, "exact");
  }
  // A hyphen inside a line joins nothing.
  assert.deepEqual(
    search("Jo-wisz", [{ text: "Jowisz", ref: "z" }], false),
    [],
  );
});

test("a piece of a hyphenated word is flagged unless the whole word is a hit", () => {
  const forms = [
    { text: "Mars", ref: "m" },
    { text: "Marsowi", ref: "m" },
  ];
  const whole = search("dał Mars¬\nowi tarczę", forms);
  assert.deepEqual(matched(whole), ["Mars¬\nowi"]);
  const piece = search("dał Mars¬\nyasz flet", forms);
  assert.deepEqual(matched(piece), ["Mars"]);
  assert.equal(piece[0]?.lineBreak, true);
});

test("a name joined to more letters by an apostrophe is flagged, a genitive is not", () => {
  const forms = [
    { text: "Apollo", ref: "apollo" },
    { text: "Hera", ref: "hera" },
    { text: "Thor", ref: "thor" },
    { text: "Laufey's son", ref: "loki" },
  ];
  const flagged = (text: string): [string, boolean][] =>
    search(text, forms).map((h) => [h.matched, h.brokenWord]);
  // Headwords of a dictionary, printed with a stress mark: other people.
  assert.deepEqual(flagged("APOLLO'NIUS (᾿Απολλώνιος), a son of"), [
    ["APOLLO", true],
  ]);
  assert.deepEqual(flagged("HERA’CLIUS, the emperor. HERA'CLEON."), [
    ["HERA", true],
    ["HERA", true],
  ]);
  // Two words the recognition ran together.
  assert.deepEqual(flagged("on Thor'sday they met"), [["Thor", true]]);
  // Across a line-break hyphen too: "HE-" / "RA'CLIUS".
  assert.deepEqual(flagged("see HE-\nRA'CLIUS."), [["HE-\nRA", true]]);
  // A genitive, an apostrophe that closes a quotation, and a plain name.
  assert.deepEqual(
    flagged(
      "Thor's hammer; THOR’S hammer; 'Thor' he said; Thor, Apollo's and Hera.",
    ),
    [
      ["Thor", false],
      ["THOR", false],
      ["Thor", false],
      ["Thor", false],
      ["Apollo", false],
      ["Hera", false],
    ],
  );
  // Letters before the apostrophe do not put the name in doubt.
  assert.deepEqual(flagged("d'Apollo e l'Hera"), [
    ["Apollo", false],
    ["Hera", false],
  ]);
  // A phrase with an apostrophe inside it is still one hit.
  assert.deepEqual(flagged("Loki, Laufey's son, spoke"), [
    ["Laufey's son", false],
  ]);
  assert.deepEqual(flagged("Laufey’s son'in-law"), [["Laufey’s son", true]]);
});

test("phrases match over single spaces and line breaks only", () => {
  const forms = [{ text: "oyciec bogów", ref: "z" }];
  assert.deepEqual(matched(search("Tak oyciec bogów rzekł", forms)), [
    "oyciec bogów",
  ]);
  assert.deepEqual(matched(search("Tak oyciec\n  bogów rzekł", forms)), [
    "oyciec\n  bogów",
  ]);
  assert.deepEqual(search("Tak oyciec, bogów pan", forms), []);
  // A compound written with a hyphen is the same phrase.
  assert.deepEqual(
    matched(
      search("Zeus the cloud-gatherer", [{ text: "cloud gatherer", ref: "z" }]),
    ),
    ["cloud-gatherer"],
  );
  assert.deepEqual(
    search("cloud - gatherer", [{ text: "cloud gatherer", ref: "z" }]),
    [],
  );
  assert.deepEqual(search("oyciec bogówny", forms), []);
  // An apostrophe in a form stands for an apostrophe of any shape.
  const kenning = [{ text: "Laufey's son", ref: "l" }];
  assert.deepEqual(
    matched(search("spakest with Laufey’s son, and Laufey's son", kenning)),
    ["Laufey’s son", "Laufey's son"],
  );
  assert.deepEqual(search("Laufey and her son", kenning), []);
  assert.equal(isWellFormedForm("Laufey's son"), true);
  assert.equal(isWellFormedForm("Laufey' son"), false);
  assert.equal(isWellFormedForm("Laufey’s son"), false);
});

test("the tolerant search is tried only where the exact one finds nothing", () => {
  const forms = [
    { text: "Minerwa", ref: "a" },
    { text: "Minerwą", ref: "a" },
  ];
  const hits = search("Minerwą i Minęrwa", forms);
  assert.deepEqual(
    hits.map((h) => [h.matched, h.form, h.via]),
    [
      ["Minerwą", "Minerwą", "exact"],
      ["Minęrwa", "Minerwa", "fold"],
      ["Minęrwa", "Minerwą", "fold"],
    ],
  );
  assert.deepEqual(
    matched(
      search("Mi nerwa, Miner'wa, Pa!las", [
        ...forms,
        { text: "Pallas", ref: "a" },
      ]),
    ),
    ["Mi nerwa", "Mi nerwa", "Miner'wa", "Miner'wa", "Pa!las"],
  );
  // Two short words side by side are not joined into a name.
  assert.deepEqual(search("ią na brzeg", [{ text: "Jana", ref: "j" }]), []);
});

test("a form can opt out of the tolerant search", () => {
  // "Jove" folds to "love": J, I and l are one upright stroke.
  const text = "Jove's love, love and Iove. JOVE spoke; Jo-\nve heard luno.";
  const juno = { text: "Juno", ref: "juno" };
  const tolerant = search(text, [{ text: "Jove", ref: "jove" }, juno]);
  assert.deepEqual(
    tolerant.map((h) => [h.matched, h.via]),
    [
      ["Jove", "exact"],
      ["love", "fold"],
      ["love", "fold"],
      ["Iove", "fold"],
      ["JOVE", "exact"],
      ["Jo-\nve", "exact"],
      ["luno", "fold"],
    ],
  );
  const asWritten = search(text, [
    { text: "Jove", tolerant: false, ref: "jove" },
    juno,
  ]);
  assert.deepEqual(
    asWritten.map((h) => [h.matched, h.via, h.ref]),
    [
      ["Jove", "exact", "jove"],
      ["JOVE", "exact", "jove"],
      ["Jo-\nve", "exact", "jove"],
      // The other forms of the map keep their tolerant search.
      ["luno", "fold", "juno"],
    ],
  );
  // The switch covers every tolerant pass: folded letters, a stray sign
  // inside the word, a word cut in two on one line.
  const damaged = "Pałlas, Pa!las i Pal las; Pallas.";
  assert.deepEqual(matched(search(damaged, [{ text: "Pallas", ref: "a" }])), [
    "Pałlas",
    "Pa!las",
    "Pal las",
    "Pallas",
  ]);
  assert.deepEqual(
    matched(search(damaged, [{ text: "Pallas", tolerant: false, ref: "a" }])),
    ["Pallas"],
  );
  // A prefix form and a phrase opt out the same way.
  assert.deepEqual(
    matched(
      search("lovely and Jovelike", [
        { text: "Jove", prefix: true, tolerant: false, ref: "jove" },
      ]),
    ),
    ["Jovelike"],
  );
  assert.deepEqual(
    matched(
      search("wife of love, wife of Jove", [
        { text: "wife of Jove", tolerant: false, ref: "juno" },
      ]),
    ),
    ["wife of Jove"],
  );
});

test("joinLines: a page as one line, the way the matcher reads line ends", () => {
  const page =
    "the War-\ngod of the  \n  sea; a - b\n\nEarth¬ \nShaker. Sa- 5\nturnus";
  const joined = joinLines(page);
  assert.equal(
    joined.text,
    "the Wargod of the sea; a - b EarthShaker. Sa- 5 turnus",
  );
  assert.equal(joined.offsets.length, joined.text.length);
  // Every character but the spaces put for a line break is the page's own.
  const at = (word: string): number =>
    joined.offsets[joined.text.indexOf(word)] ?? -1;
  assert.equal(at("Wargod"), page.indexOf("War-"));
  assert.equal(at("god"), page.indexOf("god"));
  assert.equal(at("sea"), page.indexOf("sea"));
  assert.equal(at("Shaker"), page.indexOf("Shaker"));
  assert.equal(at("turnus"), page.indexOf("turnus"));
  assert.equal(joinLines("no line break").text, "no line break");
  assert.equal(joinLines("").text, "");
});

test("the stored name map verifies against the stored library", () => {
  const result = verifyNameMap();
  // Every stored source has its map: none is waiting to be written. (While
  // one was, this test passed it over, and a map file that went missing
  // would have passed with it.)
  assert.deepEqual(result.pending, []);
  assert.deepEqual(result.errors, []);
});

test("find: the command prints hits and counts", () => {
  const find = fileURLToPath(
    new URL("../../tools/sources/find.ts", import.meta.url),
  );
  const run = (
    ...args: string[]
  ): { status: number | null; stdout: string; stderr: string } => {
    const done = spawnSync(process.execPath, [find, ...args], {
      encoding: "utf8",
    });
    return { status: done.status, stdout: done.stdout, stderr: done.stderr };
  };
  const count = run("greek/zeus", "--source", "odyseja", "--count");
  assert.equal(count.status, 0, count.stderr);
  assert.match(
    count.stdout,
    /^greek\/zeus: \d+ hits \(\d+ sure, \d+ to read\)/,
  );
  const json = run(
    "greek/hestia",
    "--source",
    "przemiany",
    "--content",
    "text",
    "--json",
  );
  assert.equal(json.status, 0, json.stderr);
  const hits = JSON.parse(json.stdout) as {
    form: string;
    listedUnder: string;
    flags: string[];
  }[];
  assert.ok(hits.length > 0);
  assert.ok(
    hits.every(
      (h) => h.flags.includes("shared") && h.listedUnder === "roman/vesta",
    ),
  );
  assert.equal(run("greek/nobody").status, 1);
  assert.equal(run().status, 2);
});

test("names grep: --ignore-case and --joined", () => {
  const names = fileURLToPath(
    new URL("../../tools/sources/names.ts", import.meta.url),
  );
  const grep = (
    ...args: string[]
  ): { status: number | null; first: string; stderr: string } => {
    const done = spawnSync(process.execPath, [names, "grep", ...args], {
      encoding: "utf8",
    });
    return {
      status: done.status,
      first: done.stdout.split("\n")[0] ?? "",
      stderr: done.stderr,
    };
  };
  // No line of the Odyseja prints the name with these capitals.
  const asWritten = grep("odyseja", "\\bzEwS\\b", "--limit", "0");
  assert.equal(asWritten.status, 1, asWritten.stderr);
  assert.equal(asWritten.first, "0 line(s)");
  for (const flag of ["--ignore-case", "-i"]) {
    const anyCase = grep("odyseja", "\\bzEwS\\b", flag, "--limit", "0");
    assert.equal(anyCase.status, 0, anyCase.stderr);
    assert.match(anyCase.first, /^[1-9]\d* line\(s\)$/);
  }
  const joined = grep("odyseja", "\\bZews\\b", "--joined", "--limit", "0");
  assert.equal(joined.status, 0, joined.stderr);
  assert.match(joined.first, /^[1-9]\d* place\(s\)$/);
  // A pattern that is no regular expression is a usage error, not a crash.
  assert.equal(grep("odyseja", "(").status, 2);
});
