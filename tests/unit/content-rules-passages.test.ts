// The bridge from the content rules to the passage index
// (tools/lib/content-rules-passages.ts), on the made-up volumes of
// tests/unit/fixtures/passages and, for the originals, on the indexes of the
// repository.
//
// What it must never do is pass silently where it could not check: "the
// volume has no index" is a note, "the check failed" is an error, and an
// answer that is not exact says so.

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
  RULES,
  libraryFromRoot,
  memoryLibrary,
  passageRule,
  severityOf,
} from "../../tools/lib/content-rules.ts";
import type {
  PassageAnswer,
  PassageChecker,
} from "../../tools/lib/content-rules.ts";
import {
  originalAddress,
  passageCheckerFromRoot,
} from "../../tools/lib/content-rules-passages.ts";
import {
  clearPassagesCache,
  loadSchemes,
  resolve,
} from "../../tools/lib/passages.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const FIXTURE = fileURLToPath(new URL("./fixtures/passages/", import.meta.url));

const temporary: string[] = [];
after(() => {
  for (const folder of temporary)
    rmSync(folder, { recursive: true, force: true });
});

/** A project root with the fixture as its passage index and its library. */
function rootOfFixture(): string {
  const root = mkdtempSync(join(tmpdir(), "numina-bridge-"));
  temporary.push(root);
  cpSync(FIXTURE, join(root, "sources", "passages"), { recursive: true });
  cpSync(join(FIXTURE, "library"), join(root, "sources", "library"), {
    recursive: true,
  });
  clearPassagesCache();
  return root;
}

const LIBRARY = memoryLibrary([
  { id: "wiersze", sources: ["iliada"], languages: ["pl"] },
  {
    id: "dwujezyczne",
    sources: ["przemiany", "metamorphoses"],
    languages: ["pl", "la"],
  },
  { id: "strony", sources: ["odyseja"], languages: ["pl"] },
  { id: "slownik", sources: ["smith"], languages: ["en"], hasText: false },
  { id: "tylko-w-planie", sources: ["iliada"], languages: ["pl"] },
  { id: "teogonia", sources: ["hesiod"], languages: ["en", "grc"] },
]);

function checkerOf(root: string): PassageChecker {
  clearPassagesCache();
  return passageCheckerFromRoot(root, LIBRARY);
}

function ask(
  checker: PassageChecker,
  source: string,
  passage: string,
  volume: string,
  page: number,
  more: { work?: string; pages?: number[] } = {},
): PassageAnswer {
  return checker({
    source,
    passage,
    volume,
    page,
    pages: more.pages ?? [page],
    ...(more.work === undefined ? {} : { work: more.work }),
  });
}

const OK: PassageAnswer = { status: "ok", message: "ok" };

test("a citation that is right, one that is wrong, one that cannot be read", () => {
  const checker = checkerOf(rootOfFixture());
  assert.deepEqual(ask(checker, "iliada", "1.20", "wiersze", 7), OK);
  const wrong = ask(checker, "iliada", "1.20", "wiersze", 8);
  assert.equal(wrong.status, "mismatch");
  assert.equal(
    wrong.message,
    "the passage index disagrees with the citation: iliada 1.20 sits on scan page 7 (printed 3) of wiersze, not on scan page 8, which holds iliada 1.29–38",
  );
  const form = ask(checker, "iliada", "1.20-22", "wiersze", 7);
  assert.equal(form.status, "invalid");
  assert.match(form.message, /en dash/);
  assert.equal(passageRule(OK), null);
  assert.equal(passageRule(wrong), "passage-address");
  assert.equal(passageRule(form), "passage-form");
});

test("what cannot be checked by the state of the index is a note", () => {
  const checker = checkerOf(rootOfFixture());
  const planned = ask(checker, "iliada", "1.20", "tylko-w-planie", 8);
  assert.deepEqual(planned, {
    status: "unchecked",
    message: "cannot be checked: volume tylko-w-planie is not indexed",
  });
  const unknown = ask(checker, "ballad", "stanza 1", "wiersze", 7);
  assert.equal(unknown.status, "unchecked");
  assert.match(unknown.message, /source "ballad" has no address scheme/);
  assert.equal(passageRule(planned), "passage-unchecked");
  for (const mode of ["draft", "release"] as const) {
    assert.equal(severityOf("passage-unchecked", mode), "note");
  }
});

test("a check that itself failed is an error, not a note: a stale index", () => {
  // On a fresh index this citation is a mismatch. When the stored text
  // changes after the index was built, the index is refused; the citation
  // must not pass as "cannot be checked".
  const root = rootOfFixture();
  const fresh = ask(checkerOf(root), "iliada", "1.20", "wiersze", 8);
  assert.equal(fresh.status, "mismatch");

  const manifestPath = join(root, "sources", "library", "volumes.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    volumes: { id: string; files: Record<string, { sha256: string }> }[];
  };
  const record = manifest.volumes.find((v) => v.id === "wiersze")?.files[
    "text.txt"
  ];
  assert.ok(record !== undefined);
  record.sha256 = "0".repeat(64);
  writeFileSync(manifestPath, JSON.stringify(manifest));
  const stale = ask(checkerOf(root), "iliada", "1.20", "wiersze", 8);
  assert.equal(stale.status, "failed");
  assert.match(
    stale.message,
    /^the check against the passage index failed, so nothing is known about this address: .*the index is stale/,
  );
  // The citation that was right is not known to be right any more.
  assert.equal(
    ask(checkerOf(root), "iliada", "1.20", "wiersze", 7).status,
    "failed",
  );
  assert.equal(passageRule(stale), "passage-check-failed");
  for (const mode of ["draft", "release"] as const) {
    assert.equal(severityOf("passage-check-failed", mode), "error");
  }
});

test("a check that itself failed is an error: unreadable files, a hand index that was edited", () => {
  const broken = rootOfFixture();
  writeFileSync(
    join(broken, "sources", "passages", "index", "wiersze.json"),
    "{ half written",
  );
  const unreadable = ask(checkerOf(broken), "iliada", "1.20", "wiersze", 7);
  assert.equal(unreadable.status, "failed");
  assert.match(unreadable.message, /cannot be read as JSON/);

  const noSchemes = rootOfFixture();
  writeFileSync(join(noSchemes, "sources", "passages", "schemes.json"), "[]");
  const answer = ask(checkerOf(noSchemes), "iliada", "1.20", "wiersze", 7);
  assert.equal(answer.status, "failed");
  assert.match(answer.message, /schemes\.json: expected an object/);

  const edited = rootOfFixture();
  const path = join(edited, "sources", "passages", "index", "slownik.json");
  writeFileSync(
    path,
    readFileSync(path, "utf8").replace('"Zeus": [10, 11]', '"Zeus": [10, 12]'),
  );
  const unsealed = ask(checkerOf(edited), "smith", "Zeus", "slownik", 12);
  assert.equal(unsealed.status, "failed");
  assert.match(unsealed.message, /is not the file that was sealed/);
});

test("an answer that is not exact is said, with the reason from the index", () => {
  const checker = checkerOf(rootOfFixture());
  // The Latin numbering of the fixture jumps from 20 to 31.
  const across = ask(checker, "originals", "1.18–33", "dwujezyczne", 3, {
    work: "przemiany",
    pages: [3, 5],
  });
  assert.deepEqual(across, {
    status: "ok",
    approximate: true,
    message:
      'the passage index puts the passage on scan page 3 of "dwujezyczne", but cannot be exact: the numbering printed in dwujezyczne jumps from 1.20 (scan page 3) to 1.31 (scan page 5): no line carries the numbers between',
  });
  assert.equal(passageRule(across), "passage-approximate");
  for (const mode of ["draft", "release"] as const) {
    assert.equal(severityOf("passage-approximate", mode), "note");
  }
});

test("a headword that a partial index does not list is a warning", () => {
  const checker = checkerOf(rootOfFixture());
  assert.deepEqual(ask(checker, "smith", "Zeus", "slownik", 10), OK);
  // The work of a one-work source in the citation's own field is no harm.
  assert.deepEqual(
    ask(checker, "smith", "Zeus", "slownik", 10, { work: "dictionary" }),
    OK,
  );
  const misspelt = ask(checker, "smith", "Zeuss", "slownik", 10);
  assert.equal(misspelt.status, "unlisted");
  assert.match(misspelt.message, /"Zeuss" is not among them/);
  assert.equal(passageRule(misspelt), "passage-not-indexed");
  for (const mode of ["draft", "release"] as const) {
    assert.equal(severityOf("passage-not-indexed", mode), "warning");
  }
  assert.ok(RULES["passage-not-indexed"].about.includes("page image"));
});

test("the items of a list are held to all the cited pages", () => {
  const checker = checkerOf(rootOfFixture());
  const both = { pages: [2, 14] };
  assert.deepEqual(
    ask(checker, "przemiany", "1.1–7; 2.12", "dwujezyczne", 2, both),
    OK,
  );
  assert.deepEqual(
    ask(checker, "przemiany", "1.1–7; 2.12", "dwujezyczne", 14, both),
    OK,
  );
  const one = ask(checker, "przemiany", "1.1–7; 2.12", "dwujezyczne", 2);
  assert.equal(one.status, "mismatch");
  assert.match(
    one.message,
    /przemiany 2\.12 \(of "1\.1–7; 2\.12"\) sits on scan page 14/,
  );
});

// ---------------------------------------------------------------------------
// The original text of a work

test("the address of an original follows from the work of the citation", () => {
  const schemes = loadSchemes().schemes;
  assert.deepEqual(originalAddress(schemes, "theogony", "453–506"), {
    address: "hesiod theogony 453–506",
  });
  // A source of one work does not name it in its addresses.
  assert.deepEqual(originalAddress(schemes, "aeneid", "1.1–7"), {
    address: "aeneid 1.1–7",
  });
  assert.deepEqual(originalAddress(schemes, "history", "1.7.1"), {
    address: "livy history 1.7.1",
  });
  const none = originalAddress(schemes, "iliada", "1.1");
  assert.ok("message" in none);
  assert.match(
    none.message,
    /"iliada", which is no work of a source that is indexed with its original text/,
  );
  // Every work of "originals" in content/data/sources.yaml is a work of the
  // schemes that print an original (tests/unit/review-data.test.ts), and no
  // two of those schemes share an id: the mapping never has to guess.
  const ids = schemes
    .filter((scheme) => scheme.original !== undefined)
    .flatMap((scheme) => scheme.works.map((work) => work.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.ok("address" in originalAddress(schemes, id, "1"), id);
  }
});

test("an original is checked as the content file cites it: by the work, on the fixture", () => {
  const root = rootOfFixture();
  // The Greek of a poem of several works, on left-hand pages.
  writeFileSync(
    join(root, "sources", "passages", "index", "teogonia.json"),
    JSON.stringify({
      format: 1,
      volume: "teogonia",
      text: { sha256: "0".repeat(64), pages: 5 },
      pageCount: 5,
      printed: [],
      people: {},
      parts: [
        {
          id: "theogony-original",
          kind: "text",
          title: "Theogony",
          pages: [1, 4],
          source: "hesiod",
          work: "theogony",
          side: "original",
          spans: [
            [1, 1, 25],
            [3, 26, 50],
          ],
        },
        {
          id: "theogony",
          kind: "text",
          title: "Theogony",
          pages: [1, 4],
          source: "hesiod",
          work: "theogony",
          side: "translation",
          spans: [
            [2, 1, 25],
            [4, 26, 50],
          ],
        },
      ],
    }),
  );
  const checker = checkerOf(root);
  const cite = (passage: string, page: number, work = "theogony") =>
    ask(checker, "originals", passage, "teogonia", page, { work });
  assert.deepEqual(cite("26–30", 3), OK);
  // The Greek is on scan page 3; scan page 4 is the translation.
  const wrong = cite("26–30", 4);
  assert.equal(wrong.status, "mismatch");
  assert.match(
    wrong.message,
    /originals hesiod theogony 26–30 sits on scan page 3 of teogonia, not on scan page 4, which holds hesiod theogony 26–50/,
  );
  assert.equal(
    ask(checker, "hesiod", "26–30", "teogonia", 4, { work: "theogony" }).status,
    "ok",
  );
  // A source of one work: "przemiany 1.31–40".
  assert.deepEqual(
    ask(checker, "originals", "1.31–40", "dwujezyczne", 5, {
      work: "przemiany",
    }),
    OK,
  );
  // A work that is no work of a source with an original is said, not guessed.
  const unknown = cite("26–30", 3, "iliada");
  assert.equal(unknown.status, "invalid");
  assert.match(
    unknown.message,
    /names the work "iliada", which is no work of a source that is indexed with its original text/,
  );
  // What is wrong with the passage is said of the address that was meant.
  const hyphen = cite("26-30", 3);
  assert.equal(hyphen.status, "invalid");
  assert.match(
    hyphen.message,
    /"hesiod theogony 26-30" is not a valid address: a range is written with an en dash/,
  );
});

test("the originals of the repository are checked by work and passage", () => {
  // The real indexes. Each citation is written as a content file writes it;
  // the page is the one the index gives for the Greek or Latin text.
  clearPassagesCache();
  const checker = passageCheckerFromRoot(
    REPOSITORY,
    libraryFromRoot(REPOSITORY),
  );
  const cases: [work: string, passage: string, address: string][] = [
    ["theogony", "453–506", "hesiod theogony 453–506"],
    ["history", "1.7.1–3", "livy history 1.7.1–3"],
    ["aeneid", "1.1–7", "aeneid 1.1–7"],
    ["library", "1.6.1", "apollodorus library 1.6.1"],
    ["epitome", "2.3", "apollodorus epitome 2.3"],
    ["przemiany", "1.76–88", "przemiany 1.76–88"],
  ];
  for (const [work, passage, address] of cases) {
    const places = resolve("originals", address).items.flatMap((i) => i.places);
    assert.ok(places.length > 0, address);
    const volume = places[0]?.volume ?? "";
    const pages = [
      ...new Set(places.filter((p) => p.volume === volume).map((p) => p.page)),
    ];
    for (const page of pages) {
      const answer = checker({
        source: "originals",
        work,
        passage,
        volume,
        page,
        pages,
      });
      assert.equal(answer.status, "ok", `${address}: ${answer.message}`);
      // The page beside it holds the translation, not the original.
      const beside = checker({
        source: "originals",
        work,
        passage,
        volume,
        page: page + 1,
        pages: [page + 1],
      });
      assert.equal(
        beside.status,
        "mismatch",
        `${address}, scan page ${page + 1}`,
      );
    }
  }
});
