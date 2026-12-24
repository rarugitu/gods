// Lines and sections that an edition prints under a number with a letter
// ("929a"): in addresses, in the page index, in the build. The volumes and
// their pages are made up; the places in real volumes are named in the last
// test, against the stored indexes.

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { loadVolume } from "../../tools/lib/library.ts";
import {
  buildIndex,
  checkIndex,
  loadProfiles,
  parseOverrides,
} from "../../tools/lib/passages-build.ts";
import {
  addressesOnPage,
  canonicalAddress,
  checkCitation,
  clearPassagesCache,
  compareLevels,
  formatAddress,
  parseAddress,
  parseIndex,
  parseSchemes,
  resolve,
  tryParseAddress,
} from "../../tools/lib/passages.ts";
import type { PassagesOptions } from "../../tools/lib/passages.ts";

const root = mkdtempSync(join(tmpdir(), "numina-lettered-"));
after(() => {
  rmSync(root, { recursive: true, force: true });
  clearPassagesCache();
});

const scheme = (
  source: string,
  levels: Record<string, unknown>[],
  example: string,
): Record<string, unknown> => ({
  source,
  status: "confirmed",
  cited: "x",
  numbering: "x",
  basis: "x",
  original: "grc",
  works: [{ id: source, names: { en: source, pl: source }, levels }],
  example,
});
const schemesFile = {
  format: 1,
  pageMarks: { en: ["p.", "pp."] },
  entryMarks: { en: "s.v." },
  originalNotes: {},
  volumeNames: {},
  schemes: [
    scheme("poem", [{ name: "line", lettered: true }], "1–2"),
    scheme(
      "prose",
      [{ name: "chapter" }, { name: "section", lettered: true }],
      "1.1",
    ),
    scheme("plain", [{ name: "line" }], "1"),
  ],
};
const text = (part: object): object => ({
  kind: "text",
  title: "x",
  side: "translation",
  ...part,
});
const index = {
  format: 1,
  volume: "book",
  text: { sha256: "0".repeat(64), pages: 20 },
  pageCount: 20,
  printed: [],
  people: {},
  parts: [
    text({
      id: "poem",
      source: "poem",
      pages: [1, 3],
      spans: [
        [1, 1, 29],
        [2, 30, 50],
        [3, 51, 60],
      ],
      // Twenty lines after 29 run over the foot of page 1; four stand in
      // the middle of page 2.
      lettered: [
        [1, "29a", "29q"],
        [2, "29r", "29t"],
        [2, "40a", "40d"],
      ],
    }),
    text({
      id: "prose",
      source: "prose",
      pages: [5, 8],
      spans: [
        [5, 6, 1, 6, 15],
        [6, 6, 15, 6, 15],
        [7, 6, 15, 6, 16],
        [8, 6, 16, 7, 3],
      ],
      lettered: [
        [6, "6.15a", "6.15b"],
        [7, "6.15b", "6.15b"],
      ],
    }),
  ],
};
mkdirSync(join(root, "index"));
mkdirSync(join(root, "library"));
writeFileSync(join(root, "schemes.json"), JSON.stringify(schemesFile));
writeFileSync(join(root, "index", "book.json"), JSON.stringify(index));
writeFileSync(
  join(root, "library", "volumes.json"),
  JSON.stringify({ format: 1, volumes: [] }),
);
const options: PassagesOptions = {
  root,
  libraryRoot: join(root, "library"),
  volumes: [{ id: "book", sources: ["poem", "prose", "plain"] }],
};

const pages = (source: string, address: string): number[] =>
  resolve(source, address, options).items.flatMap((item) =>
    item.places.map((place) => place.page),
  );
const refused = (source: string, address: string): string => {
  const result = tryParseAddress(source, address, options);
  assert.equal(result.ok, false, `${source} "${address}" should not parse`);
  return result.ok ? "" : result.message;
};

test("a number with a letter is read, written back and displayed", () => {
  for (const [source, address] of [
    ["poem", "29c"],
    ["poem", "29a–29t"],
    ["poem", "27–29c"],
    ["poem", "29r–31"],
    ["prose", "6.15a"],
    ["prose", "6.15–15b"],
    ["prose", "6.15b–7.1"],
  ] as const) {
    const parsed = parseAddress(source, address, options);
    assert.equal(canonicalAddress(parsed, options), address);
    assert.equal(
      formatAddress(source, parsed, "en", options),
      `${source} ${address}`,
    );
  }
  assert.deepEqual(parseAddress("poem", "29a–29t", options).items, [
    { work: null, start: ["29a"], end: ["29t"] },
  ]);
});

test("a letter stands between its number and the next", () => {
  assert.ok(compareLevels([29], ["29a"]) < 0);
  assert.ok(compareLevels(["29a"], ["29b"]) < 0);
  assert.ok(compareLevels(["29t"], [30]) < 0);
  assert.ok(compareLevels(["9a"], ["10a"]) < 0);
  assert.equal(compareLevels(["29a"], ["29a"]), 0);
});

test("badly written letters are refused, each with its reason", () => {
  assert.match(refused("poem", "29a–t"), /both ends of a range are written/);
  assert.match(refused("poem", "29a-29t"), /en dash/);
  assert.match(refused("poem", "29A"), /one lower-case letter/);
  assert.match(refused("poem", "29ab"), /one lower-case letter/);
  assert.match(refused("poem", "029a"), /leading zeros/);
  assert.match(refused("poem", "0a"), /not a whole number/);
  assert.match(refused("poem", "29b–29a"), /must come after its start/);
  assert.match(refused("poem", "29a–29"), /must come after its start/);
  assert.match(refused("prose", "6a.15"), /not a whole number/);
  // A scheme that does not say so has no such numbers.
  assert.match(refused("plain", "29a"), /the scheme has no line with a letter/);
});

test("only the last number level of a scheme can have letters", () => {
  const withLevels = (levels: object[]): unknown => ({
    ...schemesFile,
    schemes: [scheme("poem", levels as Record<string, unknown>[], "1")],
  });
  assert.throws(
    () =>
      parseSchemes(
        withLevels([{ name: "book", lettered: true }, { name: "line" }]),
      ),
    /only the last level/,
  );
  assert.throws(
    () =>
      parseSchemes(
        withLevels([{ name: "page", type: "page", lettered: true }]),
      ),
    /on a number level/,
  );
});

test("a lettered line is found on its own page and nowhere else", () => {
  assert.deepEqual(pages("poem", "29a"), [1]);
  assert.deepEqual(pages("poem", "29q"), [1]);
  assert.deepEqual(pages("poem", "29r"), [2]);
  assert.deepEqual(pages("poem", "29a–29t"), [1, 2]);
  assert.deepEqual(pages("poem", "29b–29c"), [1]);
  assert.deepEqual(pages("poem", "40a–40d"), [2]);
  assert.deepEqual(pages("prose", "6.15a"), [6]);
  assert.deepEqual(pages("prose", "6.15b"), [6, 7]);
  // A letter the edition does not print, on a page whose numbers lie around it.
  assert.deepEqual(pages("poem", "29u"), []);
  assert.deepEqual(pages("poem", "40e"), []);
  assert.deepEqual(pages("poem", "35a"), []);
});

test("addresses of whole numbers mean what they meant", () => {
  assert.deepEqual(pages("poem", "29"), [1]);
  assert.deepEqual(pages("poem", "27–29"), [1]);
  assert.deepEqual(pages("poem", "30"), [2]);
  assert.deepEqual(pages("prose", "6.15"), [5, 6, 7]);
});

test("a range can cross from numbers to letters and back", () => {
  assert.deepEqual(pages("poem", "27–29c"), [1]);
  assert.deepEqual(pages("poem", "27–29r"), [1, 2]);
  assert.deepEqual(pages("poem", "27–30"), [1, 2]);
  assert.deepEqual(pages("poem", "29r–31"), [2]);
  assert.deepEqual(pages("poem", "29t–51"), [2, 3]);
  assert.deepEqual(pages("prose", "6.15b–16"), [6, 7, 8]);
  // 6.15b alone runs on to page 7; a range that ends before it does not.
  assert.deepEqual(pages("prose", "6.15–15a"), [5, 6]);
  assert.deepEqual(pages("prose", "6.15–15b"), [5, 6, 7]);
});

test("a page says which lettered lines open and close it", () => {
  const holds = (page: number): string[] =>
    addressesOnPage("book", page, options)?.addresses.map((a) => a.address) ??
    [];
  assert.deepEqual(holds(1), ["1–29q"]);
  assert.deepEqual(holds(2), ["29r–50"]);
  assert.deepEqual(holds(3), ["51–60"]);
  assert.deepEqual(holds(6), ["6.15–15b"]);
});

test("a citation of lettered lines is checked like any other", () => {
  const check = (passage: string, page: number, all?: number[]) =>
    checkCitation(
      {
        source: "poem",
        passage,
        volume: "book",
        page,
        ...(all === undefined ? {} : { pages: all }),
      },
      options,
    );
  assert.deepEqual(check("29a–29t", 1, [1, 2]), {
    status: "ok",
    message: "ok",
  });
  assert.equal(check("29s", 1).status, "mismatch");
  const ends = check("29a–29z", 1);
  assert.equal(ends.status, "mismatch");
  assert.match(
    ends.message,
    /ends at 29z, which the index does not hold: with a letter, the index has 29a–29t/,
  );
  assert.match(
    check("35a", 2).message,
    /no line or section with a letter under 35/,
  );
});

test("the index is held to its lettered lines", () => {
  const poem = index.parts[0];
  const faults = (lettered: unknown): string[] =>
    checkIndex(
      parseIndex({ ...index, parts: [{ ...poem, lettered }] }, "book.json"),
      options,
    );
  assert.deepEqual(
    faults([
      [1, "29a", "29q"],
      [2, "29r", "29t"],
    ]),
    [],
  );
  assert.match(faults([[1, "29b", "29c"]])[0] ?? "", /should start with "a"/);
  assert.match(
    faults([
      [1, "29a", "29c"],
      [2, "29e", "29f"],
    ])[0] ?? "",
    /should start with "d", after 29c/,
  );
  // A line stands on one page only.
  assert.match(
    faults([
      [1, "29a", "29c"],
      [2, "29c", "29f"],
    ])[0] ?? "",
    /should start with "d"/,
  );
  assert.match(faults([[3, "29a", "29c"]])[0] ?? "", /neither the number/);
  assert.match(faults([[1, "28a", "29c"]])[0] ?? "", /one number/);
  assert.match(faults([[1, "6.15a", "6.15b"]])[0] ?? "", /1 level/);
  assert.match(
    checkIndex(
      parseIndex({ ...index, parts: [{ ...poem, source: "plain" }] }, "x"),
      options,
    )[0] ?? "",
    /the scheme allows no numbers with a letter/,
  );
  for (const lettered of [[[1, "29", "29b"]], [["1", "29a", "29b"]], "29a"]) {
    assert.throws(() => faults(lettered), /"lettered" must be a list/);
  }
});

const FIXTURE = fileURLToPath(new URL("./fixtures/passages/", import.meta.url));

test("the build enters lettered lines from the overrides, and only from there", () => {
  const profiles = loadProfiles({ root: FIXTURE });
  const profile = profiles.volumes["wiersze"];
  assert.ok(profile !== undefined);
  const build = (lettered?: unknown) =>
    buildIndex(
      loadVolume("wiersze", { root: join(FIXTURE, "library") }),
      profile,
      profiles.people,
      lettered === undefined
        ? []
        : parseOverrides(
            {
              format: 1,
              volume: "wiersze",
              overrides: [
                { page: 6, lettered, reason: "seen", seen: "the page" },
              ],
            },
            "wiersze.json",
          ).overrides,
    ).index.parts;
  const plain = build();
  assert.ok(plain.every((part) => part.lettered === undefined));
  const built = build({ "book-1": ["18a", "18b"] });
  assert.deepEqual(built.find((part) => part.id === "book-1")?.lettered, [
    [6, "18a", "18b"],
  ]);
  // Nothing else of the index changes.
  assert.deepEqual(
    built.map(({ lettered: _lettered, ...part }) => part),
    plain,
  );
  assert.throws(() => build({ preface: ["18a", "18b"] }), /no text part/);
  assert.throws(() => build({ "book-1": ["18", "18b"] }), /two numbers with a/);
  assert.throws(() => build({}), /must map part ids/);
});

test("the stored volumes: every lettered line has its page", () => {
  const stored = (source: string, address: string): string =>
    resolve(source, address)
      .items.flatMap((item) => item.places)
      .map((place) => `${place.volume} ${place.page}`)
      .join(", ");
  clearPassagesCache();
  const expected: [string, string, string][] = [
    ["hesiod", "theogony 929a–929t", "hesiod-hymns 203, hesiod-hymns 205"],
    ["hesiod", "theogony 929c", "hesiod-hymns 203"],
    ["hesiod", "theogony 929t", "hesiod-hymns 205"],
    ["hesiod", "theogony 927–929", "hesiod-hymns 203"],
    ["hesiod", "theogony 929", "hesiod-hymns 203"],
    ["hesiod", "theogony 930", "hesiod-hymns 205"],
    ["hesiod", "works-and-days 169a–169d", "hesiod-hymns 71"],
    ["homeric-hymns", "3.539a–539b", "hesiod-hymns 419"],
    ["homeric-hymns", "4.526a", "hesiod-hymns 457"],
    ["homeric-hymns", "4.568a–568b", "hesiod-hymns 461"],
    ["homeric-hymns", "31.15a", "hesiod-hymns 515"],
    ["originals", "hesiod theogony 929r", "hesiod-hymns 204"],
    ["apollodorus", "epitome 6.15a", "apollodorus-2 271"],
    ["apollodorus", "epitome 6.15c", "apollodorus-2 273, apollodorus-2 275"],
  ];
  for (const [source, address, places] of expected)
    assert.equal(stored(source, address), places, `${source} ${address}`);
});
