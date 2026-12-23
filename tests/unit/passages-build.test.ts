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
  loadVolume,
  parsePages,
  serialisePages,
  sha256,
} from "../../tools/lib/library.ts";
import type { Manifest } from "../../tools/lib/library.ts";
import {
  buildIndex,
  checkIndex,
  derivePrinted,
  drawSamples,
  expectedText,
  fitLines,
  headHas,
  loadOverrides,
  loadProfiles,
  loadVolumeOverrides,
  loadVolumeProfile,
  pageFacts,
  parseOverrides,
  parseVolumeProfile,
  registeredModes,
  seededRandom,
  verifyPassages,
  verseLines,
} from "../../tools/lib/passages-build.ts";
import type { FitPage, Override } from "../../tools/lib/passages-build.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  PassagesError,
  clearPassagesCache,
  loadIndex,
  parseIndex,
} from "../../tools/lib/passages.ts";
import type { PassagesOptions, VolumeIndex } from "../../tools/lib/passages.ts";

const FIXTURE = fileURLToPath(new URL("./fixtures/passages/", import.meta.url));
const VOLUMES = [
  { id: "wiersze", sources: ["iliada"] },
  { id: "dwujezyczne", sources: ["przemiany", "metamorphoses"] },
  { id: "strony", sources: ["odyseja"] },
  // The one volume without recognised text: only it may have an index
  // written by hand.
  { id: "slownik", sources: ["smith"], text: "none" as const },
  { id: "tylko-w-planie", sources: ["iliada"] },
];
const optionsAt = (root: string): PassagesOptions => ({
  root,
  libraryRoot: join(root, "library"),
  volumes: VOLUMES,
});
const fixture = optionsAt(FIXTURE);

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

function build(
  id: string,
  overrides?: Override[],
): ReturnType<typeof buildIndex> {
  const profiles = loadProfiles(fixture);
  const profile = profiles.volumes[id];
  assert.ok(profile !== undefined);
  return buildIndex(
    loadVolume(id, { root: join(FIXTURE, "library") }),
    profile,
    profiles.people,
    overrides ?? loadOverrides(fixture).overrides,
  );
}

function partOf(index: VolumeIndex, id: string): VolumeIndex["parts"][number] {
  const part = index.parts.find((p) => p.id === id);
  assert.ok(part !== undefined, `part ${id}`);
  return part;
}

const verse = (from: number, to: number, every = 0): string =>
  Array.from({ length: to - from + 1 }, (_, i) => {
    const n = from + i;
    return `Wiersz numer ${n} stoi tutaj cały${every > 0 && n % every === 0 ? ` ${n}` : ""}`;
  }).join("\n");
const page = (count: number, ...reads: [number, number][]): FitPage => ({
  page: 0,
  count,
  reads: reads.map(([value, weight]) => ({ value, weight })),
});
const fit = (pages: FitPage[]) =>
  fitLines(pages.map((p, i) => ({ ...p, page: 100 + i })));
const spans = (result: ReturnType<typeof fitLines>): string[] =>
  result.pages.map((p) => `${p.from}-${p.to} ${p.basis}`);

test("a heading is found in spite of spacing, case, diacritics and misread letters", () => {
  assert.ok(headHas("X I Ę G A  V.", "KSIĘGA") === false);
  assert.ok(headHas("X I Ę G A  V.", "XIĘGA"));
  assert.ok(headHas("P RZ YPIS y. 301", "PRZYPISY"));
  assert.ok(headHas("P II Z Y P I S Y.", "PRZYPISY"));
  assert.ok(headHas("przypisy", "PRZYPISY"));
  assert.ok(!headHas("LIBER SECUNDUS.", "PRZYPISY"));
  assert.ok(!headHas("", "PRZYPISY"));
});

test("page classes: empty, short, verse, prose", () => {
  const cls = (text: string) => pageFacts({ index: 0, text }).cls;
  assert.equal(cls(""), "E");
  assert.equal(cls("IO\n*"), "E");
  assert.equal(cls("PIEŚŃ DWUDZIESTA TRZECIA."), "S");
  assert.equal(cls(verse(1, 10)), "V");
  assert.equal(
    cls(
      "Tu idzie proza, pisana w kilku słowach\ndalej idzie proza w kilku słowach\ni jeszcze dalej to samo",
    ),
    "P",
  );
});

test("lines of verse: head, turned-over words, numbers, a note at the foot", () => {
  const lines = (text: string) => verseLines(pageFacts({ index: 0, text }));
  // The running head and the signature at the foot are not lines.
  assert.equal(
    lines(`w. 256 X I Ę G A I. 13\n${verse(1, 5)}\nTom I. B`).length,
    5,
  );
  // A turned-over end of a line is not a line.
  const turned = lines(
    `${verse(1, 2)}\n(boki;\n${verse(3, 4)}\nles: 3oo\n${verse(5, 5)}`,
  );
  assert.equal(turned.length, 5);
  // Numbers at the ends of lines, also as the recognition often has them.
  const numbered = lines(
    "Wiersz pierwszy stoi tutaj cały i liczby nie ma\nWiersz drugi stoi tutaj cały, 260\nWiersz trzeci stoi tutaj cały. 3oo\nWiersz czwarty stoi tutaj cały 27 5\nWiersz piąty stoi tutaj cały; 2.85",
  );
  assert.deepEqual(
    numbered.map((l) => l.number),
    [null, 260, 300, 275, 285],
  );
  assert.equal(numbered[1]?.text, "Wiersz drugi stoi tutaj cały");
  // A note in prose at the foot: lines with divided words, after a mark.
  const noted = lines(
    `${verse(1, 6)}\n(1) Przypis tłumacza do tego miejsca, który obja-\nśnia rzecz prozą i dzieli wyrazy na końcu wier-\nsza, jak to w przypisach bywa.`,
  );
  assert.equal(noted.length, 6);
  // Misread letters at the worn foot of a page are not a note.
  assert.equal(
    lines(
      `${verse(1, 6)}\niiurza i gromem nieba znękane wojska\nsuatwo, siodry podejścia i zemsty dociecze`,
    ).length,
    8,
  );
});

test("fitting line numbers: counting between numbers that were read", () => {
  // The first page of a book starts at 1; pages without a number are counted.
  const result = fit([
    page(8),
    page(10, [9, 1]),
    page(10),
    page(10, [29, 1]),
    page(6),
  ]);
  assert.deepEqual(spans(result), [
    "1-8 start",
    "9-18 read",
    "19-28 counted",
    "29-38 read",
    "39-44 counted",
  ]);
  assert.equal(result.maxError, 0);
  assert.deepEqual(result.rejected, []);
  assert.deepEqual(result.breaks, []);
});

test("fitting line numbers: a misread number is dropped, not followed", () => {
  const result = fit([
    page(8),
    page(10, [9, 1]),
    page(10, [49, 1]),
    page(10, [29, 1]),
    page(6, [89, 1]),
  ]);
  assert.deepEqual(spans(result), [
    "1-8 start",
    "9-18 read",
    "19-28 counted",
    "29-38 read",
    "39-44 counted",
  ]);
  assert.deepEqual(result.rejected, [
    { page: 102, value: 49 },
    { page: 104, value: 89 },
  ]);
});

test("fitting line numbers: lines lost by the recognition make an estimate", () => {
  // Thirty lines between the numbers, twenty-six counted on three pages.
  const result = fit([
    page(10),
    page(10, [11, 1]),
    page(6),
    page(10),
    page(10, [41, 1]),
    page(10),
  ]);
  assert.deepEqual(spans(result), [
    "1-10 start",
    "11-20 estimated",
    "21-30 estimated",
    "31-40 estimated",
    "41-50 read",
    "51-60 counted",
  ]);
  assert.equal(result.maxError, 4);
});

test("fitting line numbers: of the values a page points to, the one that fits is taken", () => {
  // One number of the page is misread: two values, one vote each.
  const result = fit([page(10), page(10, [61, 1], [11, 1]), page(10, [21, 2])]);
  assert.deepEqual(spans(result), ["1-10 start", "11-20 read", "21-30 read"]);
  assert.deepEqual(result.rejected, []);
});

test("fitting line numbers: a break in the printed numbering", () => {
  // The numbering steps back six lines, and runs on from there.
  const back = fit([
    page(10),
    page(10, [11, 2]),
    page(10, [15, 2]),
    page(10, [25, 2]),
    page(10, [35, 2]),
  ]);
  assert.deepEqual(spans(back), [
    "1-10 start",
    "11-20 read",
    "15-24 read",
    "25-34 read",
    "35-44 read",
  ]);
  assert.deepEqual(back.breaks, [{ page: 102, step: -6 }]);
  // It jumps ahead ten lines.
  const ahead = fit([
    page(10),
    page(10, [11, 2]),
    page(10, [31, 2]),
    page(10, [41, 3]),
  ]);
  assert.deepEqual(spans(ahead), [
    "1-10 start",
    "11-20 read",
    "31-40 read",
    "41-50 read",
  ]);
  assert.deepEqual(ahead.breaks, [{ page: 102, step: 10 }]);
  // Numbers read once do not prove a break.
  const weak = fit([
    page(10),
    page(10, [11, 1]),
    page(10, [15, 1]),
    page(10, [25, 1]),
    page(10, [35, 1]),
  ]);
  assert.deepEqual(weak.breaks, []);
  // Out by a whole hundred: the first digit was lost, not a break.
  const lost = fit([
    page(10),
    page(10, [11, 2]),
    page(10, [121, 2]),
    page(10, [31, 2]),
  ]);
  assert.deepEqual(spans(lost), [
    "1-10 start",
    "11-20 read",
    "21-30 counted",
    "31-40 read",
  ]);
  assert.deepEqual(lost.breaks, []);
});

test("fitting line numbers: a firm number that is not used marks the page as an estimate", () => {
  // One page says 27 twice; the pages around it agree with the count.
  const result = fit([
    page(10),
    page(10, [11, 2]),
    page(10, [27, 2]),
    page(10, [31, 2]),
    page(10, [41, 2]),
  ]);
  assert.deepEqual(spans(result), [
    "1-10 start",
    "11-20 read",
    "21-30 estimated",
    "31-40 read",
    "41-50 read",
  ]);
  assert.equal(result.maxError, 6);
  assert.deepEqual(result.rejected, [{ page: 102, value: 27 }]);
});

test("fitting line numbers: a number set by hand is kept", () => {
  const pages = [
    page(10),
    page(10, [11, 2]),
    { ...page(10, [21, 1]), forced: 15 },
    page(10),
  ];
  const result = fit(pages);
  assert.deepEqual(spans(result), [
    "1-10 start",
    "11-20 read",
    "15-24 override",
    "25-34 counted",
  ]);
  assert.deepEqual(result.breaks, [{ page: 102, step: -6 }]);
});

test("printed page numbers: the labels of the scan library are checked against the pages", () => {
  const p = (index: number, printed: string | null, head: string) => ({
    index,
    printed,
    text:
      head === ""
        ? ""
        : `${head}\nWiersz bez żadnej liczby stoi tutaj cały\nI drugi taki sam wiersz stoi pod nim`,
  });
  // Labels in step with the numbers read at the heads of the pages.
  const plain = derivePrinted([
    p(0, null, ""),
    p(1, "1", "KSIĘGA I."),
    p(2, "2", "2 WIERSZE."),
    p(3, "3", "KSIĘGA I. 3"),
  ]);
  assert.deepEqual(plain.runs, [{ from: 1, to: 3, first: 1, style: "arabic" }]);
  assert.deepEqual(plain.notes, []);
  // A run of labels that no page confirms takes the numbering of its
  // neighbour, if the pages read that way.
  const wrong = derivePrinted([
    p(0, "10", "10 WIERSZE."),
    p(1, "11", "KSIĘGA I. 11"),
    p(2, "12", "12 WIERSZE."),
    p(3, "19", "KSIĘGA I. 13"),
    p(4, "20", "14 WIERSZE."),
  ]);
  assert.deepEqual(wrong.runs, [
    { from: 0, to: 4, first: 10, style: "arabic" },
  ]);
  assert.match(
    wrong.notes.join("\n"),
    /labels of scan pages 3–4 \(arabic 19–20\) are not confirmed/,
  );
  // Labels that nothing confirms are dropped: the pages count as unnumbered.
  const none = derivePrinted([
    p(0, "1", "TYTUŁ"),
    p(1, "2", "MOTTO"),
    p(2, null, ""),
  ]);
  assert.deepEqual(none.runs, []);
  // An override sets the numbers of a run, or says that it has none.
  const used = new Set<Override>();
  const override: Override = {
    volume: "x",
    reason: "the page carries 7",
    seen: "made up",
    printed: { from: 2, to: 2, first: 7 },
  };
  const forced = derivePrinted(
    [p(0, null, ""), p(1, "1", "2 WIERSZE."), p(2, null, "KSIĘGA I.")],
    [override],
    used,
  );
  assert.deepEqual(forced.runs.at(-1), {
    from: 2,
    to: 2,
    first: 7,
    style: "arabic",
  });
  assert.ok(used.has(override));
});

test("building: the stored fixture indexes are what the build gives", () => {
  for (const id of ["wiersze", "dwujezyczne", "strony"]) {
    const built = build(id);
    assert.equal(
      built.json,
      readFileSync(join(FIXTURE, "index", `${id}.json`), "utf8"),
      id,
    );
    assert.deepEqual(checkIndex(built.index, fixture), [], id);
    // Building twice gives the same bytes.
    assert.equal(build(id).json, built.json);
  }
});

test("building: line numbers from the running head", () => {
  const { index, report } = build("wiersze");
  const book1 = partOf(index, "book-1");
  assert.deepEqual(book1.spans, [
    [5, 1, 8],
    [6, 9, 18],
    [7, 19, 28],
    [8, 29, 38],
    [9, 39, 44],
  ]);
  // Scan page 8 has no head; the head of scan page 9 is misread ("w. 88").
  assert.deepEqual(book1.counted, [8, 9]);
  assert.match(
    report.join("\n"),
    /book 1: numbers read but not used.*89 on scan page 9/,
  );
  assert.deepEqual(book1.division, [1]);
  assert.equal(book1.translator, "pierwszy");
  // The second book is another translator's.
  assert.equal(partOf(index, "book-2").translator, "drugi");
  assert.deepEqual(index.people, {
    drugi: "B. Drugi",
    pierwszy: "A. Pierwszy",
  });
  // Two lines of scan page 13 were lost; the head of the next page settles it.
  assert.deepEqual(partOf(index, "book-2").spans?.[1], [13, 9, 18]);
  // The arguments are notes about their book; the preface names its writer.
  assert.deepEqual(partOf(index, "argument-2").pages, [11, 11]);
  assert.deepEqual(partOf(index, "argument-2").about, [2]);
  assert.equal(partOf(index, "preface").by, "pierwszy");
  assert.deepEqual(index.printed, [
    { from: 5, to: 15, first: 1, style: "arabic" },
  ]);
});

test("building: two languages on facing pages, numbers in the margin, notes after each book", () => {
  const { index, report } = build("dwujezyczne");
  // The Polish pages; the note at the foot of scan page 6 is not counted.
  assert.deepEqual(partOf(index, "book-1").spans, [
    [2, 1, 10],
    [4, 11, 20],
    [6, 21, 30],
    [8, 31, 45],
  ]);
  assert.equal(partOf(index, "book-1").side, "translation");
  // The Latin pages, with the jump of ten lines printed in the book.
  const latin = partOf(index, "book-1-original");
  assert.equal(latin.side, "original");
  assert.equal(latin.translator, undefined);
  assert.deepEqual(latin.spans, [
    [1, 1, 10],
    [3, 11, 20],
    [5, 31, 40],
    [7, 41, 55],
  ]);
  assert.deepEqual(latin.breaks, [[5, 10]]);
  assert.match(
    report.join("\n"),
    /book 1 \(original\): the printed numbering jumps ahead 10 lines at scan page 5/,
  );
  // Scan page 10 is prose without the head, after a page of notes.
  assert.deepEqual(partOf(index, "notes-1").pages, [9, 10]);
  assert.match(
    report.join("\n"),
    /scan page 10: no head "PRZYPISY", but taken as notes/,
  );
  assert.deepEqual(partOf(index, "book-2").spans, [
    [12, 1, 10],
    [14, 11, 16],
  ]);
});

test("building: books cited by printed page", () => {
  const { index, report } = build("strony");
  assert.deepEqual(partOf(index, "book-1").spans, [
    [3, 5, 5],
    [4, 6, 6],
    [5, 7, 7],
  ]);
  assert.deepEqual(partOf(index, "book-2").spans, [
    [8, 10, 10],
    [9, 11, 11],
  ]);
  assert.match(report.join("\n"), /override: scan pages 3–3 are arabic 5–5/);
});

test("building: what does not have the shape the profile states is refused", () => {
  const profiles = loadProfiles(fixture);
  const volume = loadVolume("wiersze", { root: join(FIXTURE, "library") });
  const profile = profiles.volumes["wiersze"];
  const text = profile?.texts[0];
  assert.ok(profile !== undefined && text !== undefined);
  // Three books expected, two found.
  assert.throws(
    () =>
      buildIndex(
        volume,
        {
          ...profile,
          texts: [{ ...text, raw: { ...text.raw, books: [1, 3] } }],
        },
        profiles.people,
        [],
      ),
    /found 2 books on scan pages 3–15, the profile expects 3/,
  );
  // A heading that is not on the page.
  const [title, ...rest] = profile.parts;
  assert.ok(title !== undefined);
  assert.throws(
    () =>
      buildIndex(
        volume,
        { ...profile, parts: [{ ...title, head: "ODYSSEJA" }, ...rest] },
        profiles.people,
        [],
      ),
    /part "title" should open on scan page 1 with the heading "ODYSSEJA"/,
  );
  // A person who is not listed.
  assert.throws(
    () =>
      buildIndex(
        volume,
        { ...profile, parts: [{ ...title, by: "nikt" }, ...rest] },
        profiles.people,
        [],
      ),
    /"nikt", who is not in "people"/,
  );
});

test("overrides: each one must be used, must name a page that exists, and changes the build", () => {
  const stored = build("wiersze");
  const base = {
    volume: "wiersze",
    reason: "the head reads w. 26",
    seen: "made up for the test",
  };
  // The first line of scan page 8 set by hand; the page before ends there.
  const moved = build("wiersze", [{ ...base, page: 8, firstLine: 27 }]);
  assert.notEqual(moved.json, stored.json);
  assert.deepEqual(partOf(moved.index, "book-1").spans?.slice(2, 4), [
    [7, 19, 26],
    [8, 27, 36],
  ]);
  assert.deepEqual(checkIndex(moved.index, fixture), []);
  assert.match(
    moved.report.join("\n"),
    /override: scan page 8 starts at line 27 \(the head reads w\. 26\)/,
  );
  // The number of lines of a page set by hand.
  const counted = build("wiersze", [{ ...base, page: 15, lines: 7 }]);
  assert.deepEqual(partOf(counted.index, "book-2").spans?.at(-1), [15, 29, 35]);
  // The class of a page: the argument of book 2 taken for verse, so no book starts.
  assert.throws(
    () => build("wiersze", [{ ...base, page: 11, class: "V" }]),
    /found 1 book /,
  );
  // An override that the build does not use is a fault, not a silent leftover.
  assert.throws(
    () => build("wiersze", [{ ...base, page: 2, firstLine: 5 }]),
    /1 override is not used by the build \(scan page 2\)/,
  );
  assert.throws(
    () => build("wiersze", [{ ...base, page: 99, lines: 3 }]),
    /names scan page 99, which does not exist/,
  );
});

test("overrides and profiles: the files are checked when read", () => {
  const good = { reason: "r", seen: "s", page: 3, lines: 2 };
  const file = (overrides: unknown[], format = 1): unknown => ({
    format,
    volume: "wiersze",
    overrides,
  });
  const read = parseOverrides(file([good]), "wiersze.json");
  assert.equal(read.volume, "wiersze");
  // Every override of the file is of the file's volume.
  assert.deepEqual(read.overrides, [{ volume: "wiersze", ...good }]);
  assert.throws(
    () => parseOverrides(file([{ ...good, volume: "strony" }]), "wiersze.json"),
    /names volume "strony" in the file of "wiersze"/,
  );
  assert.throws(
    () => parseOverrides(file([{ ...good, seen: " " }]), "wiersze.json"),
    /"seen" is missing/,
  );
  assert.throws(
    () =>
      parseOverrides(file([{ ...good, reason: undefined }]), "wiersze.json"),
    /"reason" is missing/,
  );
  assert.throws(
    () => parseOverrides(file([{ ...good, firstLine: 4 }]), "wiersze.json"),
    /exactly one of/,
  );
  assert.throws(
    () =>
      parseOverrides(
        file([{ ...good, class: "X", lines: undefined }]),
        "wiersze.json",
      ),
    /"class" must be E, S, V or P/,
  );
  assert.throws(
    () => parseOverrides(file([], 2), "wiersze.json"),
    /wiersze\.json: expected \{"format": 1/,
  );
  assert.throws(
    () => parseOverrides({ format: 1, overrides: [] }, "wiersze.json"),
    /"volume": "<id>"/,
  );
  // What a mode needs to be told and the two usual kinds cannot say.
  assert.deepEqual(
    parseOverrides(
      file([{ page: 3, data: { first: [1, 6, 2] }, reason: "r", seen: "s" }]),
      "wiersze.json",
    ).overrides[0]?.data,
    { first: [1, 6, 2] },
  );

  const text = {
    source: "iliada",
    pages: [1, 2],
    books: [1, 1],
    bookTitle: "Księga {n}",
    separator: "prose",
    numbers: "running-head",
    runningHead: "lines-before",
    translators: [],
  };
  const profile = (block: unknown, format = 1): unknown => ({
    format,
    volume: "x",
    people: {},
    parts: [],
    text: block,
  });
  const parsed = parseVolumeProfile(profile(text), "x.json");
  assert.equal(parsed.volume, "x");
  assert.deepEqual(
    parsed.profile.texts.map((t) => [t.source, t.layout]),
    [["iliada", "books"]],
  );
  // "text" can be a list of blocks; a volume without text of a work has none.
  assert.equal(
    parseVolumeProfile(profile([text, text]), "x.json").profile.texts.length,
    2,
  );
  assert.equal(
    parseVolumeProfile(profile(undefined), "x.json").profile.texts.length,
    0,
  );
  assert.throws(
    () => parseVolumeProfile(profile(text, 2), "x.json"),
    PassagesError,
  );
  assert.throws(
    () => parseVolumeProfile({ format: 1, parts: [] }, "x.json"),
    /"volume" must be the volume id/,
  );
});

test("modes: a profile names registered modes, and each mode checks its own options", () => {
  // The registry grows as volumes are indexed, so it is not compared with a
  // fixed list. The modes of the Polish editions must be there, and every
  // entry must be what a profile can name and the build can call.
  const registered = registeredModes();
  const core: Record<string, string[]> = {
    layout: ["books"],
    separator: ["notes-head", "prose", "prose-after-gap"],
    numbers: ["margin", "printed-page", "running-head"],
    runningHead: ["first-line", "lines-before"],
  };
  assert.deepEqual(Object.keys(registered).sort(), Object.keys(core).sort());
  const lookups = {
    layout: MODES.layout,
    separator: MODES.separator,
    numbers: MODES.numbering,
    runningHead: MODES.head,
  };
  for (const [kind, lookup] of Object.entries(lookups)) {
    const names = registered[kind] ?? [];
    for (const name of core[kind] ?? []) {
      assert.ok(names.includes(name), `${kind} "${name}" is registered`);
    }
    assert.deepEqual(names, [...new Set(names)].sort(), `${kind}: sorted`);
    for (const name of names) {
      assert.match(name, /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, `${kind} "${name}"`);
      // The name a profile writes is the name the module gives itself.
      const mode: Record<string, unknown> = { ...lookup(name, "test") };
      assert.equal(mode["name"], name);
      if (kind === "runningHead") {
        assert.equal(typeof mode["firstNumbers"], "function", name);
      } else {
        assert.equal(typeof mode["read"], "function", name);
      }
      if (kind === "separator" || kind === "numbers") {
        const keys = mode["keys"];
        assert.ok(
          Array.isArray(keys) && keys.every((k) => typeof k === "string"),
          `${kind} "${name}" lists its option keys`,
        );
      }
    }
  }
  // A name that is not registered: the message lists those that are.
  const unknown = (key: string): RegExp =>
    new RegExp(
      `x\\.json: unknown "${key}" "no-such-mode" \\(registered: ${(registered[key] ?? []).join(", ")}\\)`,
    );
  const text = {
    source: "iliada",
    pages: [1, 2],
    books: [1, 1],
    bookTitle: "Księga {n}",
    separator: "prose",
    numbers: "margin",
    translators: [],
  };
  const read = (block: unknown): unknown =>
    parseVolumeProfile(
      { format: 1, volume: "x", parts: [], text: block },
      "x.json",
    );
  read(text);
  read({ ...text, marginEvery: 10 });
  assert.throws(
    () => read({ ...text, numbers: "no-such-mode" }),
    unknown("numbers"),
  );
  assert.throws(
    () => read({ ...text, separator: "no-such-mode" }),
    unknown("separator"),
  );
  assert.throws(
    () => read({ ...text, layout: "no-such-mode" }),
    unknown("layout"),
  );
  // The options of a mode are checked by the mode.
  assert.throws(
    () => read({ ...text, numbers: "running-head" }),
    /"running-head" numbers need "runningHead"/,
  );
  assert.throws(
    () =>
      read({ ...text, numbers: "running-head", runningHead: "no-such-mode" }),
    unknown("runningHead"),
  );
  assert.throws(
    () => read({ ...text, marginEvery: 0 }),
    /"marginEvery" must be a whole number/,
  );
  assert.throws(
    () => read({ ...text, separator: "notes-head" }),
    /the separator "notes-head" needs "notesHead"/,
  );
  // A key that belongs to a mode the block does not use is a slip, not an
  // option.
  assert.throws(
    () => read({ ...text, runningHead: "first-line" }),
    /keys that neither the layout "books" nor the separator "prose" nor the numbers "margin" know: runningHead/,
  );
  assert.throws(
    () => read([text, { ...text, books: "all" }]),
    /x\.json, text block 2: "text" needs "pages" and "books"/,
  );
});

test("an index is checked against itself", () => {
  const stored = JSON.parse(
    readFileSync(join(FIXTURE, "index", "wiersze.json"), "utf8"),
  ) as VolumeIndex;
  const change = (edit: (index: VolumeIndex) => void): string[] => {
    const copy = structuredClone(stored);
    edit(copy);
    return checkIndex(parseIndex(copy, "wiersze.json"), fixture);
  };
  assert.deepEqual(
    change(() => {}),
    [],
  );
  // Pages that do not exist.
  assert.match(change((i) => (i.pageCount = 12)).join("\n"), /scan page|pages/);
  assert.ok(change((i) => (i.pageCount = 12)).length > 0);
  // Lines that do not run on from page to page.
  const gap = change((i) => {
    const span = partOf(i, "book-1").spans?.[2];
    if (span !== undefined) span[1] = 20;
  });
  assert.match(
    gap.join("\n"),
    /scan page 7 starts at 20, the page before ends at 18/,
  );
  // A book that is outside the scheme of its source.
  assert.match(
    change((i) => (partOf(i, "book-2").division = [25])).join("\n"),
    /book 25 is outside the scheme of "iliada"/,
  );
  // A page marked as counted that has no span.
  assert.match(
    change((i) => (partOf(i, "book-1").counted = [4])).join("\n"),
    /scan page 4 is marked/,
  );
  // A break is allowed only where it is recorded, and with its size.
  const withBreak = change((i) => {
    const part = partOf(i, "book-1");
    const span = part.spans?.[2];
    if (span !== undefined) span[1] = 20;
    part.breaks = [[7, 1]];
  });
  assert.deepEqual(withBreak, []);
});

test("verify: the fixture is in order", () => {
  const result = verifyPassages(fixture);
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.verified, ["wiersze", "dwujezyczne", "strony"]);
  assert.deepEqual(result.byHand, ["slownik"]);
  assert.deepEqual(result.notIndexed, []);
});

test("verify fails when the stored text has changed since the index was built", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  const textPath = join(root, "library", "wiersze", "text.txt");
  const pages = parsePages(readFileSync(textPath, "utf8"));
  const last = pages.at(-1);
  assert.ok(last !== undefined);
  last.text += "\nWiersz dopisany później stoi tutaj cały";
  const text = serialisePages(pages);
  writeFileSync(textPath, text);
  const manifestPath = join(root, "library", "volumes.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;
  const meta = manifest.volumes.find((v) => v.id === "wiersze");
  assert.ok(meta !== undefined);
  meta.files["text.txt"] = {
    sha256: sha256(text),
    bytes: Buffer.byteLength(text),
  };
  writeFileSync(manifestPath, JSON.stringify(manifest));

  const result = verifyPassages(options);
  assert.equal(result.problems.length, 1);
  assert.match(
    result.problems[0] ?? "",
    /^wiersze: the stored index is not what the build gives/,
  );
  assert.deepEqual(result.verified, ["dwujezyczne", "strony"]);
  // Reading the stale index is refused too, so no check can lean on it.
  assert.throws(() => loadIndex("wiersze", options), /the index is stale/);
});

test("verify fails when a stored index was changed by hand, is missing, or is left over", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  const path = join(root, "index", "wiersze.json");
  writeFileSync(
    path,
    readFileSync(path, "utf8").replace("[6, 9, 18]", "[6, 9, 17]"),
  );
  rmSync(join(root, "index", "strony.json"));
  cpSync(
    join(root, "index", "dwujezyczne.json"),
    join(root, "index", "tylko-w-planie.json"),
  );
  const problems = verifyPassages(options).problems.join("\n");
  assert.match(
    problems,
    /wiersze: the stored index is not what the build gives/,
  );
  assert.match(problems, /strony: no index is stored/);
  assert.match(
    problems,
    /tylko-w-planie\.json: the index is of volume "dwujezyczne"/,
  );
});

test("verify fails when an index names pages that do not exist", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  const path = join(root, "index", "slownik.json");
  const index = JSON.parse(readFileSync(path, "utf8")) as VolumeIndex;
  const entries = partOf(index, "entries");
  entries.entries = { ...entries.entries, Ares: [25] };
  writeFileSync(path, JSON.stringify(index));
  const result = verifyPassages(options);
  // Two problems: the fault itself, and that the file was edited after it
  // was sealed (tests/unit/passages-seal.test.ts).
  assert.equal(result.problems.length, 2);
  assert.match(
    result.problems.join("\n"),
    /the entry "Ares" names scan page 25, which is outside the part/,
  );
  assert.match(
    result.problems.join("\n"),
    /slownik\.json: the index written by hand is not the file that was sealed/,
  );
  assert.deepEqual(result.byHand, []);
});

test("verify fails on an override that is not used, and on overrides without a profile", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  const entry = { page: 2, reason: "r", seen: "s" };
  writeFileSync(
    join(root, "overrides", "wiersze.json"),
    JSON.stringify({
      format: 1,
      volume: "wiersze",
      overrides: [{ ...entry, firstLine: 9 }],
    }),
  );
  writeFileSync(
    join(root, "overrides", "nieznany.json"),
    JSON.stringify({
      format: 1,
      volume: "nieznany",
      overrides: [{ ...entry, lines: 9 }],
    }),
  );
  const problems = verifyPassages(options).problems.join("\n");
  assert.match(problems, /wiersze: .*1 override is not used by the build/);
  assert.match(problems, /overrides: volume "nieznany" has no profile/);
});

test("the files of one volume do not stop the others", () => {
  const root = copyOfFixture();
  const options = optionsAt(root);
  // A profile that is not JSON, overrides under the wrong name.
  writeFileSync(join(root, "profiles", "wiersze.json"), "{ half written");
  cpSync(
    join(root, "overrides", "strony.json"),
    join(root, "overrides", "dwujezyczne.json"),
  );
  const result = verifyPassages(options);
  assert.equal(result.problems.length, 2);
  assert.match(
    result.problems.join("\n"),
    /wiersze: .*wiersze\.json: cannot be read as JSON/,
  );
  assert.match(
    result.problems.join("\n"),
    /dwujezyczne: .*the overrides are of volume "strony", the file is named after "dwujezyczne"/,
  );
  assert.deepEqual(result.verified, ["strony"]);
  // Read one at a time, the files of a sound volume are still there.
  assert.ok(loadVolumeProfile("strony", options) !== null);
  assert.equal(loadVolumeOverrides("strony", options).length, 1);
  assert.equal(loadVolumeProfile("tylko-w-planie", options), null);
  assert.deepEqual(loadVolumeOverrides("wiersze", options), []);
  assert.throws(() => loadProfiles(options), /cannot be read as JSON/);
});

test("sample draws are repeatable and spread over the books", () => {
  const random = seededRandom(7);
  const again = seededRandom(7);
  for (let i = 0; i < 20; i++) assert.equal(random(), again());
  assert.notEqual(seededRandom(7)(), seededRandom(8)());

  const draw = drawSamples("iliada", { seed: 20261223, count: 4 }, fixture);
  assert.deepEqual(
    drawSamples("iliada", { seed: 20261223, count: 4 }, fixture),
    draw,
  );
  assert.equal(draw.length, 4);
  // Both books of the fixture are drawn from.
  assert.deepEqual(
    [...new Set(draw.map((s) => s.address.split(".")[0]))].sort(),
    ["1", "2"],
  );
  const index = loadIndex("wiersze", fixture);
  const volume = loadVolume("wiersze", { root: join(FIXTURE, "library") });
  assert.ok(index !== null);
  for (const sample of draw) {
    assert.equal(sample.volume, "wiersze");
    // The sample says which line of the stored page it expects on the image.
    const [book, line] = sample.address.split(".");
    assert.match(
      expectedText(sample, volume, index),
      new RegExp(`Wiersz księgi ${book} numer ${line} stoi tutaj cały`),
    );
  }
  // Pages, not lines, for a source cited by page; notes of the edition too.
  assert.match(
    drawSamples("odyseja", { seed: 1, count: 2 }, fixture)[0]?.address ?? "",
    /^[12] p\. [0-9]+$/,
  );
  for (const sample of drawSamples(
    "edition-notes",
    { seed: 1, count: 3 },
    fixture,
  )) {
    assert.equal(sample.address.split(" ")[0], sample.volume);
  }
  assert.throws(
    () => drawSamples("hesiod", { seed: 1, count: 2 }, fixture),
    PassagesError,
  );
});
