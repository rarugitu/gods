// The review sheets (tools/content/review-sheet.ts), on invented content
// (tests/unit/fixtures/content/sample: Testus and the other sample gods exist
// in no mythology, and the books they are cited from exist in no library).
// No test here uses the network.

import assert from "node:assert/strict";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { main, parseArguments } from "../../tools/content/review-sheet.ts";
import { docByKey } from "../../tools/lib/content.ts";
import type { ContentFile } from "../../tools/lib/content.ts";
import {
  createContext,
  planSheets,
  renderSheet,
} from "../../tools/lib/review.ts";
import type { ReviewContext } from "../../tools/lib/review.ts";
import { languageName } from "../../tools/lib/review-parts.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const SAMPLE = join(REPOSITORY, "tests/unit/fixtures/content/sample");
const SAMPLE_SHEETS = join(REPOSITORY, "review/sample");
/** The root as the command of review/README.md gives it; sheets print it. */
const SAMPLE_ROOT_OPTION = " --root tests/unit/fixtures/content/sample";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

function temporaryDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "review-test-"));
  temporary.push(dir);
  return dir;
}

/** A copy of the sample content that a test may change. */
function copyOfSample(): string {
  const dir = temporaryDir();
  cpSync(SAMPLE, dir, { recursive: true });
  return dir;
}

/** Changes one file of a copy; fails when the change changes nothing. */
function edit(
  root: string,
  file: string,
  change: (text: string) => string,
): void {
  const path = join(root, file);
  const before = readFileSync(path, "utf8");
  const next = change(before);
  assert.notEqual(next, before, `the edit of ${file} changed nothing`);
  writeFileSync(path, next);
}

const TESTUS = "content/gods/testian/testus.yaml";

function contextOf(root: string, notice?: string): ReviewContext {
  return createContext({
    root,
    outDir: join(root, "review"),
    ...(notice === undefined ? {} : { notice }),
  });
}

function docOf(context: ReviewContext, key: string): ContentFile {
  const doc = docByKey(context.model, key);
  assert.ok(doc, `no file ${key}`);
  return doc;
}

function sheetOf(root: string, key: string, lang: string): string {
  const context = contextOf(root);
  return renderSheet(context, docOf(context, key), lang);
}

/** The notice that the committed sample sheets carry, read from the README's command. */
function sampleNotice(): string {
  const readme = readFileSync(join(REPOSITORY, "review/README.md"), "utf8");
  const match = /--notice "([^"]+)"/u.exec(readme);
  assert.ok(match?.[1], "review/README.md gives the command with --notice");
  return match[1];
}

function filesUnder(dir: string): string[] {
  const found: string[] = [];
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) walk(path);
      else found.push(relative(dir, path).split(sep).join("/"));
    }
  };
  walk(dir);
  return found.sort();
}

/** The part of a sheet under one `## ` heading, by the heading's anchor. */
function section(sheet: string, id: string): string {
  const start = sheet.indexOf(`## <a id="${id}"></a>`);
  assert.notEqual(start, -1, `the sheet has a section "${id}"`);
  const end = sheet.indexOf("\n## ", start + 1);
  return sheet.slice(start, end === -1 ? undefined : end);
}

/** The entry of one statement on a claim sheet: from its heading to the next. */
function entry(sheet: string, ref: string): string {
  const start = sheet.indexOf(`#### <a id="st-${ref}"></a>`);
  assert.notEqual(start, -1, `the sheet has an entry for "${ref}"`);
  const end = sheet.indexOf("\n#", start + 1);
  return sheet.slice(start, end === -1 ? undefined : end);
}

/** The row of one statement in a table, by the statement's anchor or link. */
function row(text: string, ref: string): string {
  const line = text
    .split("\n")
    .find(
      (candidate) =>
        candidate.startsWith("|") &&
        (candidate.includes(`<a id="st-${ref}"></a>`) ||
          candidate.includes(`](#st-${ref})`)),
    );
  assert.ok(line, `a table row for "${ref}"`);
  return line;
}

// ---------------------------------------------------------------------------
// The committed sample sheets

function renderSample(): Map<string, string> {
  const context = createContext({
    root: SAMPLE,
    outDir: SAMPLE_SHEETS,
    notice: sampleNotice(),
  });
  const plan = planSheets(context, "all", undefined, true);
  assert.deepEqual(plan.errors, []);
  return new Map(
    plan.sheets.map((sheet) => [
      sheet.path,
      renderSheet(context, sheet.doc, sheet.lang, SAMPLE_ROOT_OPTION),
    ]),
  );
}

test("the committed sample sheets are what the tool writes today", () => {
  const sheets = renderSample();
  assert.deepEqual(
    filesUnder(SAMPLE_SHEETS).filter((path) => path.endsWith(".md")),
    [...sheets.keys()].sort(),
    "review/sample holds one file per sheet, and no other sheet",
  );
  for (const [path, text] of sheets) {
    assert.equal(
      readFileSync(join(SAMPLE_SHEETS, path), "utf8"),
      text,
      `review/sample/${path} is out of date: run the command of review/README.md`,
    );
  }
  // Both kinds of sheet are among them: the claim review and the language review.
  assert.match(
    sheets.get("gods/testian/testus.en.md") ?? "",
    /^# Testus: claim review \(English\)$/mu,
  );
  assert.match(
    sheets.get("gods/testian/testus.pl.md") ?? "",
    /^# Testus: language review \(Polish\)$/mu,
  );
});

test("every sample sheet says at its top that it is an artificial sample", () => {
  for (const [path, text] of renderSample()) {
    const top = text.split("\n").slice(0, 8).join("\n");
    assert.match(top, /Artificial sample/u, path);
    assert.match(top, /invented/u, path);
    assert.match(text, /^<!-- Generated by /u, path);
  }
});

test("the same content gives the same sheets, byte for byte", () => {
  const first = renderSample();
  const second = renderSample();
  assert.deepEqual([...first], [...second]);
  for (const [path, text] of first) {
    assert.ok(text.endsWith("\n") && !text.endsWith("\n\n"), path);
    assert.doesNotMatch(text, /\n{3,}/u, `${path}: no runs of blank lines`);
    assert.doesNotMatch(text, /[ \t]+\n/u, `${path}: no trailing spaces`);
    assert.doesNotMatch(text, /\r/u, path);
  }
});

test("a sheet's anchors are unique, and its links lead somewhere", () => {
  for (const [path, text] of renderSample()) {
    const anchors = [...text.matchAll(/<a id="([^"]+)"><\/a>/gu)].map(
      (match) => match[1] ?? "",
    );
    assert.equal(
      new Set(anchors).size,
      anchors.length,
      `${path}: an anchor is used twice`,
    );
    for (const anchor of anchors) {
      assert.match(anchor, /^[a-z][a-z0-9-]*$/u, `${path}: anchor "${anchor}"`);
    }
    const here = dirname(join(SAMPLE_SHEETS, path));
    for (const match of text.matchAll(/\]\(([^)\s]+)\)/gu)) {
      const target = match[1] ?? "";
      if (/^https?:/u.test(target)) continue;
      const [file, anchor] = target.split("#");
      if (file === "" || file === undefined) {
        assert.ok(
          anchors.includes(anchor ?? ""),
          `${path}: the link #${anchor} has no anchor`,
        );
        continue;
      }
      assert.ok(
        existsSync(resolve(here, decodeURI(file))),
        `${path}: the link ${target} leads to no file`,
      );
    }
    for (const match of text.matchAll(/<img src="([^"]+)"/gu)) {
      assert.ok(
        existsSync(resolve(here, decodeURI(match[1] ?? ""))),
        `${path}: the image ${match[1]} is not there`,
      );
    }
  }
});

test("ids that read alike still get anchors of their own", () => {
  // A claim may be called "domain-trials" or "original": the domain
  // "trials" and the original form of the name have refs that read the same
  // once the colon is gone. A link at the top must lead to the right one.
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text
      .replace("  - id: s3\n", "  - id: domain-trials\n")
      .replace("  - id: s4\n", "  - id: original\n"),
  );
  const context = contextOf(root);
  assert.deepEqual(context.model.problems, []);
  for (const lang of ["en", "pl"]) {
    const sheet = renderSheet(context, docOf(context, "testian/testus"), lang);
    const anchors = [...sheet.matchAll(/<a id="([^"]+)"><\/a>/gu)].map(
      (match) => match[1] ?? "",
    );
    assert.deepEqual(
      anchors.filter((anchor, i) => anchors.indexOf(anchor) !== i),
      [],
      `${lang}: an anchor is used twice`,
    );
  }
  const english = renderSheet(context, docOf(context, "testian/testus"), "en");
  assert.match(english, /<a id="st-domain-trials"><\/a>/u);
  assert.match(english, /<a id="st--domain-trials"><\/a>/u);
  assert.match(english, /<a id="st-original"><\/a>/u);
  assert.match(english, /<a id="st--other-name-1"><\/a>/u);
});

// ---------------------------------------------------------------------------
// The claim sheet

test("the claim sheet shows each statement with its citation, passage, scan link, look-up and verdict", () => {
  const sheet = sheetOf(SAMPLE, "testian/testus", "en");
  const s1 = entry(sheet, "s1");
  assert.match(
    s1,
    /Testus is the first of the sample gods and the keeper of the lamp of trials\./u,
  );
  // The citation as the site prints it, then where it stands in the sources.
  assert.match(s1, /^- Testor, \*The Trials\* 1, trans\. Translator<br>/mu);
  assert.match(
    s1,
    /source `testament` · rank 1 · group A · volume `testament-1`/u,
  );
  // The passage word for word, in a block quote inside the list item.
  assert.match(
    s1,
    /^ {2}> Testus was the first of the sample gods, and he kept the lamp of trials upon the Mock Mountain\.$/mu,
  );
  // One scan link per provider.
  assert.match(
    s1,
    /\[scan page 1\]\(https:\/\/archive\.org\/details\/testament00test\/page\/n1\/mode\/1up\) \(printed 1\)/u,
  );
  assert.match(
    s1,
    /\[scan page 0\]\(https:\/\/polona\.pl\/item-view\/00000000-0000-4000-8000-000000000001\?page=0\)/u,
  );
  assert.match(s1, /✅ Found word for word on scan page 1\./u);
  assert.match(s1, /✅ \*\*Checker: supported\*\* \(2026-12-23\)\./u);
  // A partly supported claim with its note and its answered flag.
  const s2 = entry(sheet, "s2");
  assert.match(
    s2,
    /⚠️ \*\*Checker: partly supported\*\* \(2026-12-23\)\. The passage says that she counted/u,
  );
  assert.match(s2, /\*\*Flag, answered\*\* \(checker, 2026-12-23\)/u);
  // Links are shown as words with their target; foreign words with their tag.
  assert.match(
    s2,
    /<ins>Mock Mountain<\/ins><sup>→ glossary:mock-mountain<\/sup>/u,
  );
  assert.match(entry(sheet, "s3"), /<em>lucerna<\/em><sup>la<\/sup>/u);
  // So is a symbol that links to an entry, whether it is written or not; the
  // sheet of the page then carries the entry.
  assert.doesNotMatch(entry(sheet, "staff"), /→/u);
  const linked = copyOfSample();
  edit(linked, TESTUS, (text) =>
    text.replace(
      "name: { en: checkered staff, pl: laska w kratę }\n",
      "name: { en: Mock Mountain, pl: Góra Atrap }\n    ref: glossary:mock-mountain\n",
    ),
  );
  assert.match(
    entry(sheetOf(linked, "testian/testus", "en"), "staff"),
    /Symbol: Mock Mountain<sup>→ glossary:mock-mountain<\/sup>/u,
  );
  // A statement without a verdict says so: on a draft that the pre-check
  // has not seen yet.
  const draft = sheetOf(SAMPLE, "testian/sample-sisters", "en");
  assert.match(entry(draft, "s1"), /❔ \*\*Checker:\*\* no verdict yet\./u);
  assert.match(
    section(draft, "attention"),
    /^- ❔ \*\*The pre-check has not run\*\*: none of its 4 statements has a verdict\.$/mu,
  );
});

test("what needs attention stands first, the most serious first", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text
      .replace("verdict: partly", "verdict: not-supported")
      .replace(
        "        status: resolved\n        answer: Yes, summaries are written in the present tense.\n",
        "        status: open\n",
      ),
  );
  const sheet = sheetOf(root, "testian/testus", "en");
  const attention = sheet.indexOf('## <a id="attention"></a>Needs attention');
  assert.notEqual(attention, -1);
  // Before every part of the page itself.
  for (const id of ["sec-names", "sec-domains", "sec-summary", "sec-myths"]) {
    assert.ok(attention < sheet.indexOf(`## <a id="${id}"></a>`), id);
  }
  const top = section(sheet, "attention");
  const s2 = row(top, "s2");
  assert.match(s2, /❌ \*\*Not supported\*\*, says the checker/u);
  assert.match(
    s2,
    /⚠️ \*\*Open flag\*\* \(checker, 2026-12-23\): Is the present tense acceptable here\?/u,
  );
  assert.match(s2, /\[`s2`\]\(#st-s2\)/u, "the row links to the entry");
  // Not supported, then our own translation, then no quote, then exempt.
  const rows = top.slice(top.indexOf("| Statement |"));
  const order = ["s2", "s3", "-other-name-1", "s4"].map((ref) =>
    rows.indexOf(`](#st-${ref})`),
  );
  assert.ok(order.every((index) => index !== -1));
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
  assert.match(row(top, "s3"), /Rests only on \*\*our own translation\*\*/u);
  assert.match(row(top, "-other-name-1"), /\*\*No quoted passage\*\*/u);
  assert.match(row(top, "s4"), /\*\*Exempt\*\* from citation: Navigation\./u);
  // The counts at the top agree.
  assert.match(sheet, /0 partly supported · 1 not supported/u);
  assert.match(sheet, /\*\*Flags:\*\* 1 open · 0 answered/u);
});

test("a quote that is not in the stored text is shown as failing, never hidden", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text.replace(
      "Testia his sister counted the trials, and none was lost.",
      "Testia his sister counts the trials, and none is lost.",
    ),
  );
  const sheet = sheetOf(root, "testian/testus", "en");
  const s2 = entry(sheet, "s2");
  // The quote as the file has it, and the failing look-up under it.
  assert.match(
    s2,
    /> Testia his sister counts the trials, and none is lost\./u,
  );
  assert.match(
    s2,
    /❌ \*\*Not found\*\* in the stored text of `testament-1`\./u,
  );
  assert.doesNotMatch(s2, /✅ Found/u);
  // The checker's verdict was given for another quote: it is stale.
  assert.match(s2, /⚠️ \*\*Stale\*\*/u);
  const top = row(section(sheet, "attention"), "s2");
  assert.match(top, /❌ Quote: \*\*Not found\*\*/u);
  assert.match(top, /⚠️ \*\*Verdict stale\*\*/u);
  assert.match(
    sheet,
    /15 found word for word on the cited scan page, ⚠️ \*\*1 not\*\*/u,
  );
});

test("a quote stitched from words of two pages is not shown as found across a page break", () => {
  const root = copyOfSample();
  // "Testia his sister" is on scan page 1 and "bore a checkered staff." on
  // scan page 2 of the invented book; the book never says this sentence.
  edit(root, TESTUS, (text) =>
    text.replace(
      "        pages: [1]\n        quotes:\n          - text: Testia his sister counted the trials, and none was lost.",
      "        pages: [1, 2]\n        quotes:\n          - text: Testia his sister bore a checkered staff.",
    ),
  );
  const s2 = entry(sheetOf(root, "testian/testus", "en"), "s2");
  assert.match(s2, /> Testia his sister bore a checkered staff\./u);
  assert.match(
    s2,
    /❌ \*\*Not found\*\* in the stored text of `testament-1`\./u,
  );
  assert.doesNotMatch(s2, /across a page break/u);
  assert.doesNotMatch(s2, /✅ Found/u);
});

test("a quote found on another page than the cited one is reported", () => {
  const root = copyOfSample();
  // "In his hand Testus bore a checkered staff." stands on scan page 2.
  edit(root, TESTUS, (text) =>
    text.replace(
      'passage: "2"\n        volume: testament-1\n        pages: [2]',
      'passage: "2"\n        volume: testament-1\n        pages: [1]',
    ),
  );
  const sheet = sheetOf(root, "testian/testus", "en");
  assert.match(
    entry(sheet, "staff"),
    /⚠️ Found on \[scan page 2\]\([^)]+\) \(printed 2\), \*\*not on the cited page\*\*\./u,
  );
  assert.match(
    row(section(sheet, "attention"), "staff"),
    /not on the cited page/u,
  );
});

test("a citation of a volume that is not in the library cannot be checked, and says so", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text.replace(
      'passage: "3"\n            volume: testament-1',
      'passage: "3"\n            volume: nowhere-1',
    ),
  );
  const sheet = sheetOf(root, "testian/testus", "en");
  const r1 = entry(sheet, "r1");
  assert.match(
    r1,
    /❔ \*\*Could not be checked\*\*: volume "nowhere-1" is not in the library/u,
  );
  assert.match(r1, /volume `nowhere-1` · scan page 3$/mu, "no link is made up");
  assert.match(row(section(sheet, "attention"), "r1"), /Could not be checked/u);
  // The format check's own report of the file is on the sheet too.
  assert.match(section(sheet, "attention"), /❌ \*\*The format check reports/u);
});

test("the sheet warns of a volume that does not serve the source exactly where the content check fails", () => {
  // A volume of another source: the check fails, and the sheet says so.
  const wrong = copyOfSample();
  edit(wrong, TESTUS, (text) =>
    text.replace(
      "        volume: fragmenta-1\n",
      "        volume: handbook-1\n",
    ),
  );
  assert.match(
    row(section(sheetOf(wrong, "testian/testus", "en"), "attention"), "s3"),
    /⚠️ Volume `handbook-1` is not a scan of source `fragmenta` \(it serves `handbook`\)/u,
  );

  // A source without volumes of its own (the notes of an edition) is cited
  // from the volume it is printed in: the check accepts that, and the sheet
  // raises no alarm that a reader would learn to pass over.
  const notes = copyOfSample();
  edit(notes, "docs/SOURCES.md", (text) =>
    text.replace(
      /(\| 4 \| `fragmenta` \|[^\n]*\n)/u,
      "$1| 5 | `notes` | B | Notes of the invented editions | English | A. Translator (1900) | 1890 | Testian |\n",
    ),
  );
  edit(
    notes,
    "content/data/sources.yaml",
    (text) =>
      `${text}notes:\n  title: { en: Notes of the invented editions, pl: Przypisy zmyślonych wydań }\n`,
  );
  edit(notes, TESTUS, (text) =>
    text.replace(
      "symbols:\n  - id: staff\n    name: { en: checkered staff, pl: laska w kratę }\n    cites:\n      - source: testament\n        work: trials\n",
      "symbols:\n  - id: staff\n    name: { en: checkered staff, pl: laska w kratę }\n    cites:\n      - source: notes\n",
    ),
  );
  const context = contextOf(notes);
  assert.deepEqual(context.model.problems, []);
  const sheet = renderSheet(context, docOf(context, "testian/testus"), "en");
  assert.match(entry(sheet, "staff"), /Notes of the invented editions/u);
  assert.doesNotMatch(sheet, /is not a scan of source/u);
});

test("text from the content cannot break the sheet's Markdown", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text
      .replace(
        "      en: Testus is the first of the sample gods and the keeper of the lamp of trials.",
        '      en: "Testus is the *first* of the sample_gods | and the <keeper> of `the` lamp, at $5 & more [sic](x)."',
      )
      .replace(
        "      note: The passage says that she counted the trials, not that she still does.",
        '      note: "Two lines | here:\\n# not a heading"',
      ),
  );
  const sheet = sheetOf(root, "testian/testus", "en");
  const escaped =
    "Testus is the <em>first</em> of the sample\\_gods \\| and the &lt;keeper&gt; of \\`the\\` lamp, at \\$5 &amp; more \\[sic\\](x).";
  assert.ok(entry(sheet, "s1").includes(escaped), entry(sheet, "s1"));
  // In a table: the row stays one line with the same number of cells.
  const top = section(sheet, "attention");
  for (const ref of ["s1", "s2"]) {
    const cells = row(top, ref).split(/(?<!\\)\|/u);
    assert.equal(cells.length, 5, `the row of ${ref} has three cells`);
  }
  assert.ok(row(top, "s1").includes(escaped));
  assert.match(
    row(top, "s2"),
    /Two lines \\\| here:(?: |<br>)\\# not a heading/u,
  );
  // Outside a table the two lines stay two lines, and no heading appears.
  assert.doesNotMatch(sheet, /^# not a heading/mu);
  const anchors = [...sheet.matchAll(/<a id="([^"]+)"><\/a>/gu)].map(
    (match) => match[1],
  );
  assert.equal(new Set(anchors).size, anchors.length);
});

test("a variant names the statement it differs from, and the ranks of both sides", () => {
  const sheet = sheetOf(SAMPLE, "testian/testus", "en");
  const variants = section(sheet, "sec-variants");
  assert.match(
    variants,
    /### <a id="var-keeper-testia"><\/a>Variant `keeper-testia`: Testia as the keeper/u,
  );
  assert.match(variants, /Differs from \[`s1`\]\(#st-s1\) \(Summary\)/u);
  assert.match(
    variants,
    /Main version: rank 1 \(`testament`\)\. This variant: rank 3 \(`handbook`\)\. ✅ The main version has the higher-ranked source\./u,
  );
  assert.match(
    variants,
    /Relatives that belong to this variant: \[`rel-nulla`\]\(#st-rel-nulla\)/u,
  );
});

test("the image is on the page's sheet with its record, and an AI image is marked", () => {
  const sheet = sheetOf(SAMPLE, "testian/testus", "en");
  const image = section(sheet, "sec-image");
  assert.match(
    image,
    /<img src="[^"]*content\/images\/testus-statue\.png" alt="A marble figure/u,
  );
  assert.match(
    image,
    /\| Origin \| \[https:\/\/museum\.example\/objects\/1\]\(https:\/\/museum\.example\/objects\/1\) \|/u,
  );
  assert.match(image, /\| Licence \| Public domain \(`public-domain`\) \|/u);
  assert.match(image, /\| Alt text \| A marble figure of a bearded god/u);
  assert.match(image, /\| AI-generated \| no \|/u);
  const own = sheetOf(SAMPLE, "image:testia-lamp", "en");
  assert.match(own, /\| AI-generated \| ⚠️ \*\*yes\*\*/u);
  assert.match(
    section(own, "attention"),
    /⚠️ \*\*The image is AI-generated\*\*/u,
  );
});

test("a glossary entry is on the sheet of the page that first needs it", () => {
  const context = contextOf(SAMPLE);
  assert.equal(context.glossaryHomes.get("mock-mountain"), "testian/testus");
  const sheet = renderSheet(context, docOf(context, "testian/testus"), "en");
  const glossary = section(sheet, "sec-glossary");
  assert.match(
    glossary,
    /### <a id="g-mock-mountain"><\/a>Mock Mountain \(`glossary:mock-mountain`\)/u,
  );
  assert.match(glossary, /#### <a id="g-mock-mountain--g1"><\/a>`g1`/u);
  // Its fingerprint is in the approval table, with the page it goes with.
  assert.match(
    section(sheet, "approval"),
    /\| `glossary:mock-mountain` \| `en` \| `sha256:[0-9a-f]{64}`<br>recorded with `with: testian\/testus` \|/u,
  );
  // So --all gives it no sheet of its own.
  const plan = planSheets(context, "all", undefined, false);
  assert.ok(
    !plan.sheets.some((item) => item.doc.key === "glossary:mock-mountain"),
  );
  assert.ok(plan.sheets.some((item) => item.doc.key === "image:testia-lamp"));
  assert.ok(
    !plan.sheets.some((item) => item.doc.key === "image:testus-statue"),
  );
});

// ---------------------------------------------------------------------------
// The language sheet

test("the language sheet sets the two texts side by side, sentence by sentence", () => {
  const sheet = sheetOf(SAMPLE, "testian/testus", "pl");
  assert.match(sheet, /language and name forms only/u);
  assert.match(
    sheet,
    /\*\*English text, which must be approved first:\*\* ✅ approved by the owner on 2026-12-23/u,
  );
  const sentences = section(sheet, "sec-sentences");
  assert.equal(
    row(sentences, "s1"),
    '| <a id="st-s1"></a>`s1` | Testus is the first of the sample gods and the keeper of the lamp of trials. | Testus jest pierwszym z bogów prób i strażnikiem lampy prób. |',
  );
  // The same order as on the page.
  const order = ["s1", "s2", "s3", "s4", "m1", "m2", "v1", "v2", "r1"].map(
    (ref) => sentences.indexOf(`<a id="st-${ref}"></a>`),
  );
  assert.ok(order.every((index) => index !== -1));
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
  // Name forms in both languages.
  const names = section(sheet, "sec-names");
  assert.match(
    names,
    /\| Symbol `staff` \| checkered staff \| laska w kratę \|/u,
  );
  assert.match(
    names,
    /\| Title of the myth `relighting` \| The relighting of the lamp \| Ponowne zapalenie lampy \|/u,
  );
  // Citations as both pages print them.
  assert.match(
    section(sheet, "sec-citations"),
    /\| Testor, \*The Trials\* 1, trans\. Translator \| Testor, \*Próby\* 1, [\p{L}.]+ Translator \|/u,
  );
  // Alt text in both languages.
  assert.match(
    section(sheet, "sec-image"),
    /\| Alt text \| A marble figure of a bearded god who holds a checkered staff\. \| Marmurowa figura brodatego boga, który trzyma laskę w kratę\. \|/u,
  );
});

test("a citation is printed with the words the site prints, not with words of the tool's own", () => {
  // The words for "translated by" and "our translation" are interface texts
  // of the site. The sheet reads them, so it shows what the page prints.
  const texts = readFileSync(join(REPOSITORY, "src/i18n/pl.yaml"), "utf8");
  const word = /^ {2}translatedBy: (.+)$/mu.exec(texts)?.[1];
  const ours = /^ {2}ourTranslation: (.+)$/mu.exec(texts)?.[1];
  assert.ok(word !== undefined && ours !== undefined);
  const polish = sheetOf(SAMPLE, "testian/testus", "pl");
  const citations = section(polish, "sec-citations");
  assert.ok(citations.includes(`, ${word} Translator |`), citations);
  assert.ok(citations.includes(`(${ours}) |`), citations);
  assert.doesNotMatch(polish, /interface texts/u);

  // A project root with interface texts of its own is printed with those.
  const root = copyOfSample();
  mkdirSync(join(root, "src/i18n"), { recursive: true });
  writeFileSync(
    join(root, "src/i18n/pl.yaml"),
    "notes:\n  translatedBy: zmyśl.\n  ourTranslation: zmyślony przekład\n",
  );
  const own = section(sheetOf(root, "testian/testus", "pl"), "sec-citations");
  assert.match(own, /, zmyśl\. Translator \|/u);
  assert.match(own, /\(zmyślony przekład\) \|/u);
  // The English column keeps the English words.
  assert.match(own, /, trans\. Translator \|/u);

  // A language the site has no interface texts in yet: the sheet says that
  // the words are borrowed, instead of passing them off as that language.
  const third = copyOfSample();
  cpSync(join(SAMPLE, "../extended"), third, { recursive: true });
  const context = contextOf(third);
  assert.deepEqual(context.model.problems, []);
  const german = renderSheet(context, docOf(context, "fixturian/fixtus"), "de");
  assert.match(
    section(german, "attention"),
    /⚠️ \*\*The site has no interface texts in German yet\*\*: the citations below print the words for "translated by" and "our translation" in another language\./u,
  );
});

test("a quote shown in modern spelling stands beside its stored form, the differences marked", () => {
  const quotes = section(sheetOf(SAMPLE, "testian/testus", "pl"), "sec-quotes");
  assert.match(
    quotes,
    /\| Stored, as the scan's text has it \| <strong>Probus<\/strong>, pierwszy z <strong>bogow<\/strong> <strong>prob<\/strong>, strzegł lampy \|/u,
  );
  assert.match(
    quotes,
    /\| Shown on the Polish page \| <strong>\\\[Testus\\\]<\/strong>, pierwszy z <strong>bogów<\/strong> <strong>prób<\/strong>, strzegł lampy \|/u,
  );
  // A quote in our own translation is marked as ours, with the stored passage.
  assert.match(
    quotes,
    /\*\*Our own translation\*\*, marked as ours on the page/u,
  );
  assert.match(quotes, /> Testus lucernam custodit in monte ficto\./u);
  assert.match(quotes, /> Testus strzeże lampy na zmyślonej górze\./u);
  assert.match(quotes, /\*Fragmenta ficta\* 1 \(przekład własny\)/u);
});

test("verse stands line by line on the sheets, as on the page", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text
      .replace(
        `                text: "[Testus], pierwszy z bogów prób, strzegł lampy"\n`,
        "                text: |-\n                  [Testus], pierwszy z bogów prób,\n                  strzegł lampy\n",
      )
      .replace(
        "                text: Testus keeps the lamp on the feigned mountain.\n",
        "                text: |-\n                  Testus keeps the lamp\n                  on the feigned mountain.\n",
      ),
  );
  // Our own translation, on the claim sheet.
  assert.match(
    sheetOf(root, "testian/testus", "en"),
    /> Testus keeps the lamp\\\n\s*> on the feigned mountain\./u,
  );
  // The words of the edition, beside the stored form.
  assert.match(
    section(sheetOf(root, "testian/testus", "pl"), "sec-quotes"),
    /\| Shown on the Polish page \| .*<strong>prób<\/strong>,<br>strzegł lampy \|/u,
  );
});

test("a missing translation is shown as a gap", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text.replace(
      "          pl: Gdy lampa zgasła, Testus zapalił ją ponownie od zielonej iskry.\n",
      "",
    ),
  );
  const sheet = sheetOf(root, "testian/testus", "pl");
  assert.equal(
    row(section(sheet, "sec-sentences"), "m1"),
    '| <a id="st-m1"></a>`m1` | When the lamp went out, Testus lit it again from a green spark. | ⚠️ **no Polish text** |',
  );
  const top = section(sheet, "attention");
  assert.match(top, /⚠️ \[`m1`\]\(#st-m1\): no Polish text/u);
  assert.match(top, /\*\*1 text without a Polish form\*\*/u);
  assert.match(sheet, /\*\*texts without a Polish form:\*\* 1/u);
  // Nothing can be approved, and the sheet says so instead of a fingerprint.
  assert.match(
    section(sheet, "approval"),
    /not written in Polish yet: nothing to approve/u,
  );
});

test("a page that is not translated at all gives a sheet of gaps, and says that English comes first", () => {
  const sheet = sheetOf(SAMPLE, "testian/testia", "pl");
  assert.match(
    sheet,
    /\*\*English text, which must be approved first:\*\* ⚠️ not approved/u,
  );
  const top = section(sheet, "attention");
  assert.match(top, /\*\*Not written in Polish yet\*\*/u);
  assert.match(top, /\*\*The English text is not approved\*\*/u);
  assert.match(
    section(sheet, "sec-names"),
    /\| Main name \| Testia \| ⚠️ \*\*no Polish text\*\* \|/u,
  );
  assert.match(
    row(section(sheet, "sec-sentences"), "s1"),
    /⚠️ \*\*no Polish text\*\* \|$/u,
  );
});

test("a note of the language check is shown on the sheet of its language", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text.replace(
      "        answer: Yes, summaries are written in the present tense.\n",
      "        answer: Yes, summaries are written in the present tense.\n      - note: Czy „liczy próby” brzmi naturalnie?\n        by: language-check\n        lang: pl\n        date: 2026-12-23\n        status: open\n",
    ),
  );
  const polish = sheetOf(root, "testian/testus", "pl");
  assert.match(
    polish,
    /\*\*Notes of the language check:\*\* 1 open · 0 answered/u,
  );
  assert.match(
    row(section(polish, "sec-sentences"), "s2"),
    /⚠️ \*\*Open flag\*\* \(language-check, 2026-12-23\): Czy „liczy próby” brzmi naturalnie\?/u,
  );
  assert.match(section(polish, "attention"), /\[`s2`\]\(#st-s2\)/u);
  // The claim sheet keeps to the flags of the claim review.
  assert.doesNotMatch(
    sheetOf(root, "testian/testus", "en"),
    /brzmi naturalnie/u,
  );
});

test("a note on a symbol, a domain or a relative is shown, not only counted", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text.replace(
      "          - text: In his hand Testus bore a checkered staff.\n",
      "          - text: In his hand Testus bore a checkered staff.\n    flags:\n      - note: Czy „laska” to dobra forma?\n        by: language-check\n        lang: pl\n        date: 2026-12-23\n        status: open\n      - note: An invented doubt about the symbol.\n        date: 2026-12-23\n        status: resolved\n        answer: An invented answer.\n",
    ),
  );
  const polish = sheetOf(root, "testian/testus", "pl");
  assert.match(
    polish,
    /\*\*Notes of the language check:\*\* 1 open · 0 answered/u,
  );
  // A symbol has no sentence row: its note stands under the names, and at
  // the top of the sheet with a link that leads to it.
  assert.match(
    section(polish, "sec-names"),
    /- <a id="st-staff"><\/a>`staff` \(Symbols\): ⚠️ \*\*Open flag\*\* \(language-check, 2026-12-23\): Czy „laska” to dobra forma\?/u,
  );
  assert.match(
    section(polish, "attention"),
    /\[`staff`\]\(#st-staff\): ⚠️ \*\*Open flag\*\*/u,
  );
  // The claim sheet shows the answered flag of the claim review on the symbol.
  assert.match(
    sheetOf(root, "testian/testus", "en"),
    /\*\*Flag, answered\*\* \(2026-12-23\): An invented doubt about the symbol\. \*\*Answer:\*\* An invented answer\./u,
  );
});

test("an answered flag on the file as a whole is shown on both sheets", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text.replace(
      "\napprovals:\n",
      "\nflags:\n  - note: An invented doubt about the whole page.\n    date: 2026-12-23\n    status: resolved\n    answer: An invented answer to it.\n  - note: Wymyślona uwaga do całej strony.\n    lang: pl\n    date: 2026-12-23\n    status: resolved\n    answer: Wymyślona odpowiedź.\n\napprovals:\n",
    ),
  );
  const english = sheetOf(root, "testian/testus", "en");
  assert.match(english, /\*\*Flags:\*\* 0 open · 2 answered/u);
  assert.match(
    section(english, "sec-flags"),
    /- \*\*Flag, answered\*\* \(2026-12-23\): An invented doubt about the whole page\. \*\*Answer:\*\* An invented answer to it\./u,
  );
  assert.doesNotMatch(english, /Wymyślona uwaga/u);
  const polish = sheetOf(root, "testian/testus", "pl");
  assert.match(
    polish,
    /\*\*Notes of the language check:\*\* 0 open · 1 answered/u,
  );
  assert.match(
    section(polish, "sec-names"),
    /- The file as a whole: \*\*Flag, answered\*\* \(2026-12-23\): Wymyślona uwaga do całej strony\. \*\*Answer:\*\* Wymyślona odpowiedź\./u,
  );
  // A sheet without such flags has no such section.
  assert.doesNotMatch(
    sheetOf(copyOfSample(), "testian/testus", "en"),
    /sec-flags/u,
  );
});

// ---------------------------------------------------------------------------
// Approval: how it is given, and by whom

test("a sheet ends with the fingerprint an approval would record, and says how a file is approved", () => {
  const context = contextOf(SAMPLE);
  const doc = docOf(context, "testian/testia");
  const sheet = renderSheet(context, doc, "en", SAMPLE_ROOT_OPTION);
  const approval = section(sheet, "approval");
  assert.match(approval, /\*\*The owner does not review each page\.\*\*/u);
  assert.match(
    approval,
    /`node tools\/content\/approve\.ts --root tests\/unit\/fixtures\/content\/sample testian\/testia en`/u,
  );
  assert.match(
    approval,
    /^- `testian\/testia`: no verdict on .*; parts of the page template missing: image$/mu,
  );
  assert.match(
    approval,
    /\| `testian\/testia` \| `en` \| `sha256:[0-9a-f]{64}` \| draft: the pre-check has not run \|/u,
  );
  assert.match(
    approval,
    /`node tools\/content\/validate\.ts --root tests\/unit\/fixtures\/content\/sample --fingerprint testian\/testia en`/u,
  );
  // The legend follows, last.
  assert.ok(
    sheet.indexOf('## <a id="approval">') < sheet.indexOf('## <a id="legend">'),
  );
});

test("the claim sheet says that its approval covers the passages, the language sheet that it does not", () => {
  const claims = section(sheetOf(SAMPLE, "testian/testus", "en"), "approval");
  assert.match(
    claims,
    /A fingerprint is computed from what a reader of the English page sees \([^)]*\) and from the evidence each statement was checked against, as both stand on this sheet: for every citation the volume, the scan pages and every quoted passage word for word\./u,
  );
  assert.match(
    claims,
    /if a word of the text or of a quoted passage changes afterwards, or a citation is moved to another volume or scan page, the fingerprint no longer matches, the approval counts as stale/u,
  );
  assert.match(
    claims,
    /A new verdict alone never renews an approval: after a change to the text or to a passage it is given anew\./u,
  );
  // The old sentence, which was true before the evidence was covered.
  assert.doesNotMatch(
    claims,
    /A change there does not make the approval stale/u,
  );

  const language = section(sheetOf(SAMPLE, "testian/testus", "pl"), "approval");
  assert.match(
    language,
    /This review covers language and name forms only, so this fingerprint does not cover the evidence: the volume and the scan pages of a citation, and the stored passages that the Polish page does not print\. Those belong to the approval of the English text/u,
  );
  assert.doesNotMatch(language, /from the evidence each/u);
});

test("a sheet says whether the check of this very text is recorded", () => {
  const entry = "glossary:mock-mountain";
  assert.match(
    sheetOf(SAMPLE, entry, "pl"),
    /^- \*\*Language check of this very text:\*\* ✅ a checker read this very text on 2026-12-23$/mu,
  );
  assert.match(
    sheetOf(SAMPLE, entry, "en"),
    /^- \*\*Check of this very text:\*\* ⚠️ no checker has stamped this text$/mu,
  );
  // On the sheet of the page, for every file it carries.
  assert.match(
    section(sheetOf(SAMPLE, "testian/testus", "pl"), "approval"),
    /\| `glossary:mock-mountain` \| `pl` \| .* \| ✅ a checker read this very text on 2026-12-23 \|/u,
  );
  const root = copyOfSample();
  edit(root, "content/glossary/mock-mountain.yaml", (text) =>
    text.replace("pl: Góra Atrap\n", "pl: Szczyt Atrap\n"),
  );
  assert.match(
    sheetOf(root, entry, "pl"),
    /^- \*\*Language check of this very text:\*\* ⚠️ the text has changed since a checker read it on 2026-12-23$/mu,
  );
});

test("a passage swapped under an approved claim shows on both sheets as a stale approval", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text.replace(
      "              - text: and the trials began anew.\n",
      "              - text: On the first day of every week the Testians cleaned the lamp.\n",
    ),
  );
  const claims = sheetOf(root, "testian/testus", "en");
  assert.match(
    section(claims, "attention"),
    /^- ⚠️ \*\*Approval stale\*\*: approved by the owner on 2026-12-23, but the text or the evidence of its citations has changed since\. The change is checked, and the file approved again\.$/mu,
  );
  assert.match(
    section(claims, "approval"),
    /\| `testian\/testus` \| `en` \| `sha256:[0-9a-f]{64}` \| ⚠️ \*\*approval stale\*\*: approved by the owner on 2026-12-23, but the text or the evidence of its citations has changed since \|/u,
  );
  // The translation did not change, and its sheet says which text did.
  const language = sheetOf(root, "testian/testus", "pl");
  assert.match(
    section(language, "attention"),
    /^- ⚠️ \*\*The English text is not approved\*\*: \*\*approval stale\*\*: approved by the owner on 2026-12-23, but the text or the evidence of its citations has changed since\./mu,
  );
  assert.match(
    section(language, "approval"),
    /\| `testian\/testus` \| `pl` \| `sha256:[0-9a-f]{64}` \| approved by the owner on 2026-12-23 \|/u,
  );
});

test("a verdict taken out of an approved page is shown as failing", () => {
  const root = copyOfSample();
  edit(root, TESTUS, (text) =>
    text.replace(
      /( {14}- text: and the trials began anew\.\n) {8}check:\n {10}verdict: supported\n {10}date: 2026-12-23\n {10}fingerprint: sha256:[0-9a-f]{16}\n/u,
      "$1",
    ),
  );
  const sheet = sheetOf(root, "testian/testus", "en");
  assert.match(
    section(sheet, "attention"),
    /^- ❌ \*\*No verdict yet\*\* for 1 statement: \[`m2`\]\(#st-m2\)\. An approved file carries a verdict on every statement with citations: the content check fails until the pre-check has given it\.$/mu,
  );
  assert.match(entry(sheet, "m2"), /❔ \*\*Checker:\*\* no verdict yet\./u);
});

test("a sheet names a language as the language pages are drafted in names it", () => {
  // The names come from the data: the sheets of a site that drafts its
  // pages in another language call the same languages by other names.
  const model = contextOf(SAMPLE).model;
  assert.equal(languageName(model, "en"), "English");
  assert.equal(languageName(model, "pl"), "Polish");
  const other = { ...model, defaultLanguage: "pl" };
  assert.equal(languageName(other, "en"), "angielski");
  assert.equal(languageName(other, "pl"), "polski");
  // A code that names no language: what the data file calls it, or the code.
  const invented = {
    ...model,
    languages: [
      ...model.languages,
      { code: "qzz", name: "Fixturish", default: false },
    ],
  };
  assert.equal(languageName(invented, "qzz"), "Fixturish");
  assert.equal(languageName(model, "qzz"), "qzz");
  // The legend of a language sheet names the language of that sheet.
  assert.match(
    section(sheetOf(SAMPLE, "testian/testus", "pl"), "legend"),
    /^- A quote from a listed Polish printing is shown in modern spelling/mu,
  );
});

test("making sheets changes no content file and records no approval", () => {
  const root = copyOfSample();
  const snapshot = (): Map<string, string> =>
    new Map(
      filesUnder(root)
        .filter((path) => !path.startsWith("review/"))
        .map((path) => [path, readFileSync(join(root, path), "base64")]),
    );
  const before = snapshot();
  const lines: string[] = [];
  const code = main(
    ["--all", "--with-missing", "--root", root],
    (line) => lines.push(line),
    (line) => lines.push(line),
  );
  assert.equal(code, 0, lines.join("\n"));
  assert.deepEqual([...snapshot()], [...before]);
  // testia is a draft: its sheet says so, and the file still has no approval.
  assert.doesNotMatch(
    readFileSync(join(root, "content/gods/testian/testia.yaml"), "utf8"),
    /approvals:/u,
  );
});

// ---------------------------------------------------------------------------
// The command

test("the command writes the sheets, and --check tells whether they are up to date", () => {
  const root = copyOfSample();
  const out: string[] = [];
  const err: string[] = [];
  const run = (...args: string[]): number =>
    main(
      [...args, "--root", root],
      (line) => out.push(line),
      (line) => err.push(line),
    );
  assert.equal(run("testian/testus"), 0, err.join("\n"));
  const sheets = filesUnder(join(root, "review"));
  assert.deepEqual(sheets, [
    "gods/testian/testus.en.md",
    "gods/testian/testus.pl.md",
  ]);
  assert.match(
    out.join("\n"),
    /review sheets: 2 made, 2 written, 0 unchanged/u,
  );
  // A second run writes nothing new.
  out.length = 0;
  assert.equal(run("testian/testus"), 0);
  assert.match(
    out.join("\n"),
    /review sheets: 2 made, 0 written, 2 unchanged/u,
  );
  assert.equal(run("testian/testus", "--check"), 0);
  // The content changes: the sheet on disk is out of date.
  edit(root, TESTUS, (text) =>
    text.replace("checkered staff", "chequered staff"),
  );
  err.length = 0;
  assert.equal(run("testian/testus", "--check"), 1);
  assert.match(err.join("\n"), /out of date {2}.*testus\.en\.md/u);
  assert.equal(
    filesUnder(join(root, "review")).length,
    2,
    "--check writes nothing",
  );
  // One language only, into another folder.
  const elsewhere = temporaryDir();
  assert.equal(run("testian/testus", "--lang", "pl", "--out", elsewhere), 0);
  assert.deepEqual(filesUnder(elsewhere), ["gods/testian/testus.pl.md"]);
});

test("the command gives a file no sheet in a language it is not written in, unless asked", () => {
  const root = copyOfSample();
  const out: string[] = [];
  assert.equal(
    main(["testian/testia", "--root", root], (line) => out.push(line)),
    0,
  );
  assert.deepEqual(filesUnder(join(root, "review")), [
    "gods/testian/testia.en.md",
  ]);
  assert.match(
    out.join("\n"),
    /no sheet: testian\/testia is not written in "pl" yet/u,
  );
  assert.equal(
    main(["testian/testia", "--with-missing", "--root", root], () => undefined),
    0,
  );
  assert.deepEqual(filesUnder(join(root, "review")), [
    "gods/testian/testia.en.md",
    "gods/testian/testia.pl.md",
  ]);
});

test("the command fails when a file cannot be read, and says which", () => {
  // A content file that fails the shape check gets no sheet: --all must not
  // report success as if every file had one.
  const root = copyOfSample();
  edit(root, "content/pages/about.yaml", (text) =>
    text.replace("subject: site\n", "subject: site\ninvented: key\n"),
  );
  const out: string[] = [];
  const err: string[] = [];
  const run = (...more: string[]): number => {
    out.length = 0;
    err.length = 0;
    return main(
      ["--all", "--root", root, ...more],
      (line) => out.push(line),
      (line) => err.push(line),
    );
  };
  assert.equal(run(), 1);
  assert.match(
    err.join("\n"),
    /^content\/pages\/about\.yaml:5 invented: unknown key "invented"/mu,
  );
  assert.match(
    err.join("\n"),
    /review sheets: 1 problem of the format check is on no sheet, because the file could not be read: run node tools\/content\/validate\.ts/u,
  );
  // The other files still got their sheets, and --check fails the same way.
  assert.ok(existsSync(join(root, "review/gods/testian/testus.en.md")));
  assert.ok(!existsSync(join(root, "review/pages/about.en.md")));
  assert.equal(run("--check"), 1);
  assert.match(err.join("\n"), /on no sheet/u);

  // A fault in a data file: no content file is read, so no sheet is made.
  const data = copyOfSample();
  edit(data, "content/data/domains.yaml", (text) =>
    text.replace("trials:\n", "trials:\n  invented: key\n"),
  );
  err.length = 0;
  assert.equal(
    main(
      ["--all", "--root", data],
      () => undefined,
      (line) => err.push(line),
    ),
    1,
  );
  assert.match(
    err.join("\n"),
    /domains\.yaml:2 trials\.invented: unknown key/u,
  );
  assert.match(
    err.join("\n"),
    /review sheets: the content cannot be read; correct the problems above/u,
  );
  assert.ok(!existsSync(join(data, "review")));
});

test("the command refuses what it cannot do", () => {
  const err: string[] = [];
  const quiet = (): void => undefined;
  const collect = (line: string): void => void err.push(line);
  assert.equal(main([], quiet, collect), 2);
  assert.equal(main(["--all", "testian/testus"], quiet, collect), 2);
  assert.equal(main(["--lang"], quiet, collect), 2);
  assert.equal(main(["--unknown", "x"], quiet, collect), 2);
  assert.match(err.join("\n"), /Usage:/u);
  err.length = 0;
  const out = temporaryDir();
  assert.equal(
    main(["testian/nobody", "--root", SAMPLE, "--out", out], quiet, collect),
    1,
  );
  assert.match(
    err.join("\n"),
    /no content file with the key "testian\/nobody"/u,
  );
  assert.equal(
    main(
      ["testian/testus", "--lang", "xx", "--root", SAMPLE, "--out", out],
      quiet,
      collect,
    ),
    1,
  );
  assert.match(err.join("\n"), /unknown language "xx"/u);
  assert.deepEqual(filesUnder(out), []);
  assert.deepEqual(parseArguments(["a/b", "--lang", "en", "--check"]), {
    keys: ["a/b"],
    all: false,
    langs: ["en"],
    withMissing: false,
    root: null,
    out: null,
    notice: null,
    check: true,
  });
});
