// Text of a stored volume that is never used (tools/lib/excluded-text.ts):
// the file format, the places in the stored text, and the refusal of a quote
// in the content check and in the evidence check.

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

import { loadContent } from "../../tools/lib/content.ts";
import {
  libraryFromRoot,
  runContentRules,
} from "../../tools/lib/content-rules.ts";
import {
  checkEvidence,
  evidenceContextFromRoot,
} from "../../tools/lib/evidence-library.ts";
import { formatEvidenceFinding } from "../../tools/lib/evidence.ts";
import {
  SURENESS,
  excludedCheckerFromRoot,
  loadExcluded,
  parseExcluded,
  placeExcluded,
} from "../../tools/lib/excluded-text.ts";
import { loadVolume } from "../../tools/lib/library.ts";
import { verifyPassages } from "../../tools/lib/passages-build.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const FIXTURES = fileURLToPath(new URL("./fixtures/", import.meta.url));
const TESTUS = "content/gods/testian/testus.yaml";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

const PLACE = {
  page: 1,
  what: "the line on the lamp",
  sure: "named",
  from: "he kept",
  to: "Mock Mountain",
};
const FILE = {
  format: 1,
  volume: "testament-1",
  what: "lines of another translator",
  decision: "Decided by the owner of the fixture.",
  basis: "The note on page 9.",
  places: [PLACE],
};

/** The sample of the content and evidence tests, with a list of excluded text. */
function sampleRoot(file?: object): string {
  const root = mkdtempSync(join(tmpdir(), "excluded-test-"));
  temporary.push(root);
  for (const part of [
    ["content", "sample"],
    ["content-rules", "planned"],
    ["evidence", "sample"],
  ]) {
    cpSync(join(FIXTURES, ...part), root, { recursive: true });
  }
  if (file !== undefined) {
    const folder = join(root, "sources", "passages", "excluded");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "testament-1.json"), JSON.stringify(file));
  }
  return root;
}

function contentFindings(root: string): string[] {
  return runContentRules(loadContent(root), {
    mode: "draft",
    library: libraryFromRoot(root),
    today: "2026-12-23",
  })
    .filter((finding) => finding.code === "quote-excluded")
    .map((finding) => {
      assert.equal(finding.severity, "error");
      return `${finding.file} ${finding.message}`;
    });
}

const evidenceFindings = (root: string): string[] =>
  checkEvidence(root, () => evidenceContextFromRoot(root), [])
    .findings.filter((finding) => finding.code === "quote-excluded")
    .map(formatEvidenceFinding);

test("without a list nothing is refused", () => {
  const root = sampleRoot();
  assert.deepEqual(contentFindings(root), []);
  assert.deepEqual(evidenceFindings(root), []);
});

test("a quote from an excluded place is an error of the content check, the text beside it is not", () => {
  const found = contentFindings(sampleRoot(FILE));
  const here = found.filter((line) => line.startsWith(TESTUS));
  // The page quotes scan page 1 five times; two of the quotes touch the line.
  assert.equal(here.length, 2, found.join("\n"));
  for (const line of here) assert.match(line, /he kept the la/);
  assert.match(here[0] ?? "", /the line on the lamp \(scan page 1/);
  assert.match(here[0] ?? "", /Decided by the owner of the fixture/);
});

test("a quote from an excluded place is an error of the evidence check, the text beside it is not", () => {
  const found = evidenceFindings(sampleRoot(FILE));
  assert.equal(found.length, 1, found.join("\n"));
  assert.match(found[0] ?? "", /testament\.yaml:\d+ error quote-excluded/);
});

test("the message says how sure the place is", () => {
  const said = (sure: string): string =>
    contentFindings(sampleRoot({ ...FILE, places: [{ ...PLACE, sure }] }))[0] ??
    "";
  assert.match(said("likely"), /by all signs/);
  assert.match(said("open"), /cannot be told from the volume/);
  assert.doesNotMatch(said("marked"), /by all signs|cannot be told/);
});

test("a list that cannot be relied on lets no quote of its volume pass", () => {
  const broken = { ...FILE, places: [{ ...PLACE, from: "not on the page" }] };
  const root = sampleRoot(broken);
  const found = contentFindings(root);
  assert.ok(found.length > 1);
  assert.match(found[0] ?? "", /cannot be relied on/);
  assert.ok(evidenceFindings(root).length > 1);
});

test("a list that is missing although the profile asks for it lets no quote pass", () => {
  const root = sampleRoot();
  const profiles = join(root, "sources", "passages", "profiles");
  mkdirSync(profiles, { recursive: true });
  const profile = (excluded: object): void =>
    writeFileSync(
      join(profiles, "testament-1.json"),
      JSON.stringify({ format: 1, volume: "testament-1", ...excluded }),
    );
  profile({});
  assert.deepEqual(contentFindings(root), []);
  profile({ excluded: true });
  assert.match(contentFindings(root)[0] ?? "", /testament-1\.json is missing/);
  assert.match(evidenceFindings(root)[0] ?? "", /testament-1\.json is missing/);
});

test("words that also stand outside the place are not taken from it", () => {
  const root = sampleRoot(FILE);
  const check = excludedCheckerFromRoot(root);
  const volume = loadVolume("testament-1", {
    root: join(root, "sources", "library"),
  });
  // "trials" stands in the place and in the lines after it.
  assert.equal(check(volume, [1], "trials"), null);
  assert.notEqual(check(volume, [1], "lamp of trials"), null);
  // A quote that begins before the place and runs into it is taken from it.
  assert.notEqual(check(volume, [1], "sample gods, and he kept"), null);
});

test("a quote over a page break is refused when either half is excluded", () => {
  const root = sampleRoot({
    ...FILE,
    places: [
      {
        ...PLACE,
        page: 2,
        from: "In his hand",
        to: "staff",
      },
    ],
  });
  const volume = loadVolume("testament-1", {
    root: join(root, "sources", "library"),
  });
  const check = excludedCheckerFromRoot(root);
  const quote = "before the first trial was run. In his hand Testus bore";
  assert.notEqual(check(volume, [1, 2], quote), null);
  assert.equal(check(volume, [1], "before the first trial was run."), null);
});

test("a fault in the file is named", () => {
  const fault = (file: object): string => {
    try {
      parseExcluded(file, "excluded/x.json");
      return "";
    } catch (error) {
      return error instanceof Error ? error.message : "";
    }
  };
  assert.equal(fault(FILE), "");
  assert.match(fault({ ...FILE, format: 2 }), /"format" must be 1/);
  assert.match(fault({ ...FILE, decision: "" }), /"decision" must be text/);
  assert.match(fault({ ...FILE, extra: 1 }), /unknown key "extra"/);
  assert.match(fault({ ...FILE, places: [] }), /at least one place/);
  assert.match(
    fault({ ...FILE, places: [{ ...PLACE, sure: "maybe" }] }),
    /places\[0\]: "sure" must be one of named, marked, likely, open/,
  );
});

test("a place is found once, in order, and overlaps no other", () => {
  const root = sampleRoot();
  const volume = loadVolume("testament-1", {
    root: join(root, "sources", "library"),
  });
  const place = (...places: object[]) =>
    placeExcluded(
      parseExcluded(
        { ...FILE, places: places.map((item) => ({ ...PLACE, ...item })) },
        "x",
      ),
      volume,
    );
  assert.equal(place({}).length, 1);
  assert.throws(() => place({ from: "trials" }), /stands there \d times/);
  assert.throws(
    () => place({ to: "Testus was" }),
    /does not stand there after/,
  );
  assert.throws(() => place({}, { from: "lamp of" }), /overlaps/);
});

// ---------------------------------------------------------------------------
// The stored volumes

const PASSAGES = join(REPOSITORY, "sources", "passages");

test("the stored lists: every place is found, and the verification covers them", () => {
  const files = [...loadExcluded(PASSAGES).values()];
  assert.ok(files.length > 0);
  for (const file of files) {
    // The check file counts the places, so one that is dropped is noticed.
    const checks = readFileSync(
      join(PASSAGES, "checks", `${file.volume}.md`),
      "utf8",
    );
    for (const sure of SURENESS) {
      const count = file.places.filter((place) => place.sure === sure).length;
      assert.ok(
        checks.includes(`| \`${sure}\` | ${count} |`),
        `${file.volume}: ${count} places are "${sure}"`,
      );
    }
    const placed = placeExcluded(file, loadVolume(file.volume));
    assert.equal(placed.length, file.places.length);
    // A stretch that runs on for most of a page is a wrong last word.
    for (const { place, start, end } of placed)
      assert.ok(end - start < 1200, `${place.what}: ${end - start} characters`);
  }

  // The verification reports a place that is not in the stored text.
  const root = mkdtempSync(join(tmpdir(), "excluded-test-"));
  temporary.push(root);
  cpSync(join(FIXTURES, "passages"), root, { recursive: true });
  mkdirSync(join(root, "excluded"));
  const [file] = files;
  assert.ok(file !== undefined);
  const wrong = {
    format: 1,
    ...file,
    places: [{ ...file.places[0], from: "nowhere on the page" }],
  };
  writeFileSync(
    join(root, "excluded", `${file.volume}.json`),
    JSON.stringify(wrong),
  );
  const { problems } = verifyPassages({
    root,
    libraryRoot: join(REPOSITORY, "sources", "library"),
  });
  assert.ok(
    problems.some((line) => /^excluded text: .*is not on the page/.test(line)),
    problems.join("\n"),
  );
  // A list that no profile asks for could be lost without a word.
  assert.ok(
    problems.some((line) => /does not say "excluded": true/.test(line)),
    problems.join("\n"),
  );

  // The verification reports a list that is gone.
  const lost = mkdtempSync(join(tmpdir(), "excluded-test-"));
  temporary.push(lost);
  cpSync(PASSAGES, lost, { recursive: true });
  rmSync(join(lost, "excluded", `${file.volume}.json`));
  assert.deepEqual(
    verifyPassages({
      root: lost,
      libraryRoot: join(REPOSITORY, "sources", "library"),
    }).problems.map((line) => line.replace(/ is missing.*/, "")),
    [`excluded text: excluded/${file.volume}.json`],
  );
});

test("the German Prose Edda: stanzas are refused, the prose beside them is not", () => {
  const volume = loadVolume("juengere-edda");
  const check = excludedCheckerFromRoot(REPOSITORY);
  const refused = (page: number, quote: string): boolean => {
    const text = volume.pages.find((item) => item.index === page)?.text ?? "";
    assert.ok(text.includes(quote), `scan page ${page} holds "${quote}"`);
    return check(volume, [page], quote) !== null;
  };
  // Named on p. 357: stanza 13 and its explanation; not the prose of p. 128.
  assert.ok(refused(135, "Lob vom Bunlödliebften"));
  assert.ok(refused(135, "Gunlöds LKiebfter ift Odin"));
  assert.ok(!refused(135, "Hier heißt Odin Walballs Herr"));
  // The night stanza of the Alwissmal, and the prose that introduces it.
  assert.ok(refused(265, "Nacht heißt fie bei den Menfchen"));
  assert.ok(!refused(265, "Diefe drei Männer haben aber auch folgende"));
  // The words of the two tits, over a page break and without a footnote; an
  // anonymous stanza; the prose around them.
  assert.ok(refused(194, "Befudelt mit Blut"));
  assert.ok(refused(195, "Den, der ihm traut"));
  assert.ok(refused(186, "Mit güldnem Laube"));
  assert.ok(!refused(194, "vernahm, was die Meifen fagten"));
  assert.ok(!refused(195, "Da ging Sigurd zu Regin und erfchlug ihn"));
  // A stanza of a skald, translated by Niedner: stanza 12 on p. 127.
  assert.ok(!refused(134, "ein Stirnband"));
  // Every degree of sureness is in use.
  const used = new Set(
    loadExcluded(PASSAGES)
      .get("juengere-edda")
      ?.places.map((place) => place.sure),
  );
  assert.deepEqual([...used].sort(), [...SURENESS].sort());
});
