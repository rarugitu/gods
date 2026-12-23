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
import type { Manifest, Page } from "../../tools/lib/library.ts";
import {
  buildIndex,
  checkIndex,
  drawSamples,
  expectedText,
  loadVolumeProfile,
  pageAt,
  pageBound,
  pagesByIndex,
  verifyPassages,
} from "../../tools/lib/passages-build.ts";
import {
  addressesOnPage,
  checkCitation,
  clearPassagesCache,
  loadIndex,
  resolve,
} from "../../tools/lib/passages.ts";
import type { PassagesOptions, VolumeIndex } from "../../tools/lib/passages.ts";

// A scan page is known by its index, which is the leaf number of the scan.
// The scans of the Internet Archive start at leaf 1 and leave leaves out,
// so the indexes of a stored volume can start above 0 and have gaps. These
// tests renumber the fixture volume "wiersze" that way: every page one
// higher, and the blank page 3 (then 4) not stored at all.

const FIXTURE = fileURLToPath(new URL("./fixtures/passages/", import.meta.url));
const SHIFT = 1;
const LEFT_OUT = 3;

const temporary: string[] = [];
after(() => {
  for (const folder of temporary)
    rmSync(folder, { recursive: true, force: true });
});

function optionsAt(root: string): PassagesOptions {
  return {
    root,
    libraryRoot: join(root, "library"),
    volumes: [
      { id: "wiersze", sources: ["iliada"] },
      { id: "dwujezyczne", sources: ["przemiany", "metamorphoses"] },
      { id: "strony", sources: ["odyseja"] },
      // Without recognised text: the one volume with an index written by hand.
      { id: "slownik", sources: ["smith"], text: "none" },
      { id: "tylko-w-planie", sources: ["iliada"] },
    ],
  };
}

/** Moves every scan page number of a profile or an index. */
function moved<T>(value: T): T {
  const walk = (node: unknown, key: string): unknown => {
    if (Array.isArray(node)) {
      if (key === "pages" || key === "counted" || key === "estimated")
        return node.map((n) => (n as number) + SHIFT);
      if (key === "spans" || key === "breaks")
        return node.map((span) => {
          const [page, ...rest] = span as number[];
          return [(page ?? 0) + SHIFT, ...rest];
        });
      return node.map((n) => walk(n, key));
    }
    if (typeof node === "object" && node !== null) {
      return Object.fromEntries(
        Object.entries(node).map(([k, v]) => {
          if ((k === "from" || k === "to") && typeof v === "number")
            return [k, v + SHIFT];
          return [k, walk(v, k)];
        }),
      );
    }
    return node;
  };
  return walk(value, "") as T;
}

/** A copy of the fixture in which "wiersze" starts at 1 and has a gap. */
function fixtureWithGaps(): { root: string; options: PassagesOptions } {
  const root = mkdtempSync(join(tmpdir(), "numina-passages-gaps-"));
  temporary.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  clearPassagesCache();

  const textPath = join(root, "library", "wiersze", "text.txt");
  const before = parsePages(readFileSync(textPath, "utf8"));
  assert.equal(before[LEFT_OUT]?.text, "", "the page left out is blank");
  const pages: Page[] = before
    .filter((page) => page.index !== LEFT_OUT)
    .map((page) => ({ ...page, index: page.index + SHIFT }));
  const text = serialisePages(pages);
  writeFileSync(textPath, text);
  const manifestPath = join(root, "library", "volumes.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;
  const meta = manifest.volumes.find((v) => v.id === "wiersze");
  assert.ok(meta !== undefined);
  meta.pageCount = pages.length;
  meta.files["text.txt"] = {
    sha256: sha256(text),
    bytes: Buffer.byteLength(text),
  };
  writeFileSync(manifestPath, JSON.stringify(manifest));

  const profilePath = join(root, "profiles", "wiersze.json");
  const profile = JSON.parse(readFileSync(profilePath, "utf8")) as {
    parts: unknown;
    text: Record<string, unknown>;
  };
  profile.parts = moved(profile.parts);
  profile.text = {
    ...profile.text,
    pages: moved({ pages: profile.text["pages"] }).pages,
  };
  writeFileSync(profilePath, JSON.stringify(profile));
  return { root, options: optionsAt(root) };
}

function build(options: PassagesOptions): ReturnType<typeof buildIndex> {
  const profile = loadVolumeProfile("wiersze", options);
  assert.ok(profile !== null);
  const library = { root: options.libraryRoot ?? "" };
  return buildIndex(loadVolume("wiersze", library), profile, profile.people);
}

test("pages by index: leaves that are not stored are pages without text", () => {
  const page = (index: number, text: string): Page => ({
    index,
    printed: null,
    lang: "pl",
    text,
  });
  const stored = [page(1, "a"), page(2, "b"), page(5, "c")];
  const pages = pagesByIndex(stored);
  assert.deepEqual(
    pages.map((p) => [p.index, p.text, p.lang]),
    [
      [0, "", "und"],
      [1, "a", "pl"],
      [2, "b", "pl"],
      [3, "", "und"],
      [4, "", "und"],
      [5, "c", "pl"],
    ],
  );
  assert.equal(pageBound(stored), 6);
  assert.equal(pageBound([]), 0);
  assert.equal(pageAt(stored, 5)?.text, "c");
  assert.equal(pageAt(stored, 2)?.text, "b");
  assert.equal(pageAt(stored, 1)?.text, "a");
  assert.equal(pageAt(stored, 0), null);
  assert.equal(pageAt(stored, 3), null);
  assert.equal(pageAt(stored, 6), null);
  // A volume numbered from 0 without gaps comes back as it is.
  const plain = [page(0, "a"), page(1, "b")];
  assert.deepEqual(pagesByIndex(plain), plain);
  assert.throws(
    () => pagesByIndex([page(2, "a"), page(2, "b")]),
    /out of order/,
  );
  assert.throws(
    () => pagesByIndex([page(2, "a"), page(1, "b")]),
    /out of order/,
  );
});

test("a volume that starts at page 1 and has a gap builds the index of its pages", () => {
  const { options } = fixtureWithGaps();
  const built = build(options);
  // The same index as the fixture's, with every scan page one higher.
  const stored = JSON.parse(
    readFileSync(join(FIXTURE, "index", "wiersze.json"), "utf8"),
  ) as VolumeIndex;
  const expected = moved(stored);
  // "pageCount" is one more than the highest scan page index, not the number
  // of stored pages (15 here), and "text.pages" says the same.
  assert.equal(built.index.pageCount, 17);
  assert.deepEqual(built.index.text?.pages, 17);
  assert.deepEqual(JSON.parse(built.json), {
    ...expected,
    pageCount: 17,
    text: { sha256: built.index.text?.sha256, pages: 17 },
  });
  assert.notEqual(built.index.text?.sha256, stored.text?.sha256);
  assert.deepEqual(built.index.parts.find((p) => p.id === "book-1")?.spans, [
    [6, 1, 8],
    [7, 9, 18],
    [8, 19, 28],
    [9, 29, 38],
    [10, 39, 44],
  ]);
  assert.deepEqual(built.index.printed, [
    { from: 6, to: 16, first: 1, style: "arabic" },
  ]);
  assert.deepEqual(checkIndex(built.index, options), []);
});

test("verify, resolve and the check of a citation go by the scan page index", () => {
  const { root, options } = fixtureWithGaps();
  // The index of the fixture is stale now: the text changed.
  assert.match(
    verifyPassages(options).problems.join("\n"),
    /wiersze: the stored index is not what the build gives/,
  );
  writeFileSync(join(root, "index", "wiersze.json"), build(options).json);
  clearPassagesCache();
  const verified = verifyPassages(options);
  assert.deepEqual(verified.problems, []);
  assert.deepEqual(verified.verified, ["wiersze", "dwujezyczne", "strony"]);

  // Line 20 of book 1 stood on scan page 7; it stands on 8 now.
  const found = resolve("iliada", "1.20", options);
  assert.deepEqual(
    found.items[0]?.places.map((p) => [p.page, p.printed, p.holds]),
    [[8, "3", "1.19–28"]],
  );
  const cite = (page: number) =>
    checkCitation(
      { source: "iliada", passage: "1.20", volume: "wiersze", page },
      options,
    );
  assert.equal(cite(8).status, "ok");
  assert.equal(cite(7).status, "mismatch");
  assert.match(
    cite(17).message,
    /has no scan page 17 \(it has pages 0 to 16\)/,
  );
  assert.equal(
    addressesOnPage("wiersze", 8, options)?.addresses[0]?.address,
    "1.19–28",
  );
  // Scan pages that are not stored hold nothing; they are not an error.
  assert.deepEqual(addressesOnPage("wiersze", 0, options)?.addresses, []);
  assert.deepEqual(addressesOnPage("wiersze", 4, options)?.addresses, []);
  assert.throws(
    () => addressesOnPage("wiersze", 17, options),
    /no scan page 17/,
  );

  // A sample names the line that the stored text has on its page: the page
  // with that index, not the page at that place in the file.
  const index = loadIndex("wiersze", options);
  const volume = loadVolume("wiersze", { root: join(root, "library") });
  assert.ok(index !== null);
  const samples = drawSamples("iliada", { seed: 20261223, count: 6 }, options);
  assert.equal(samples.length, 6);
  for (const sample of samples) {
    const [book, line] = sample.address.split(".");
    assert.match(
      expectedText(sample, volume, index),
      new RegExp(`Wiersz księgi ${book} numer ${line} stoi tutaj cały`),
    );
  }
  // A page that is not stored has nothing to show.
  const first = samples[0];
  assert.ok(first !== undefined);
  assert.equal(expectedText({ ...first, page: 4 }, volume, index), "");
});

test("a stored volume is not indexed by hand, whatever the index counts", () => {
  // Before hand indexes were kept to volumes without recognised text, one
  // could stand for a stored volume, and "verify" compared its "pageCount"
  // with the stored pages. Now the build is the only way to index a stored
  // volume: the hand index is refused with the right count as with the
  // wrong one (tests/unit/passages-seal.test.ts).
  const { root, options } = fixtureWithGaps();
  rmSync(join(root, "profiles", "wiersze.json"));
  const hand = (pageCount: number): void => {
    writeFileSync(
      join(root, "index", "wiersze.json"),
      JSON.stringify({
        format: 1,
        volume: "wiersze",
        text: null,
        pageCount,
        printed: [],
        people: {},
        parts: [
          {
            id: "book-1",
            kind: "text",
            title: "Księga 1",
            pages: [6, 10],
            source: "iliada",
            division: [1],
            spans: [[6, 1, 8]],
          },
        ],
      }),
    );
    clearPassagesCache();
  };
  // Fifteen pages are stored; the last of them is scan page 16.
  for (const pageCount of [15, 17]) {
    hand(pageCount);
    const result = verifyPassages(options);
    assert.equal(result.problems.length, 1, String(pageCount));
    assert.match(
      result.problems[0] ?? "",
      /^wiersze\.json: the volume has stored text and no profile\. An index is written by hand only for a volume without recognised text/,
    );
    assert.deepEqual(result.byHand, ["slownik"]);
    assert.throws(
      () => loadIndex("wiersze", options),
      /marked as written by hand \("text": null\), but the volume has recognised text/,
    );
  }
});
