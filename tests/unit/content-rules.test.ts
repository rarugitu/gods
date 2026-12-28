// The content rules (tools/lib/content-rules*.ts): for every rule one case
// that passes and one that fails, on the invented content of
// tests/unit/fixtures/content/sample and the overlays of
// tests/unit/fixtures/content-rules.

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

import {
  allFiles,
  checkFingerprint,
  citables,
  loadContent,
} from "../../tools/lib/content.ts";
import type { SourceInfo } from "../../tools/lib/content.ts";
import {
  RULES,
  bracketFault,
  editDistance,
  emptyReason,
  holdsName,
  imageFileFault,
  libraryFromRoot,
  memoryLibrary,
  runContentRules,
  severityOf,
  tiedGods,
  volumeServes,
} from "../../tools/lib/content-rules.ts";
import type {
  Finding,
  LibraryAccess,
  MemoryVolume,
  Mode,
  PassageChecker,
  RuleCode,
  Severity,
} from "../../tools/lib/content-rules.ts";

import {
  declinedLike,
  godNamesFromRoot,
} from "../../tools/lib/content-god-names.ts";
import type { GodNames } from "../../tools/lib/content-god-names.ts";
import { compareShownWords } from "../../tools/lib/content-shown-words.ts";
import { NamesError } from "../../tools/lib/names.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const SAMPLE = fileURLToPath(
  new URL("./fixtures/content/sample", import.meta.url),
);
const OVERLAYS = fileURLToPath(
  new URL("./fixtures/content-rules", import.meta.url),
);

const TESTUS = "content/gods/testian/testus.yaml";
const TESTIA = "content/gods/testian/testia.yaml";
const SISTERS = "content/gods/testian/sample-sisters.yaml";
const MOCKISH_TESTUS = "content/gods/mockish/testus.yaml";
const MOCKUS = "content/gods/mockish/mockus.yaml";
const MOUNTAIN = "content/glossary/mock-mountain.yaml";
const GENITOR = "content/gods/testian/genitor.yaml";
const GENITRIX = "content/gods/testian/genitrix.yaml";
const NATUS = "content/gods/testian/natus.yaml";
const PEOPLE = "content/data/people.yaml";
const STATUE = "content/images/testus-statue.yaml";
const LAMP = "content/images/testia-lamp.yaml";
const ABOUT = "content/pages/about.yaml";
const HOME = "content/pages/home.yaml";
const INTRO = "content/pages/intro-testian.yaml";
const QUIZ = "content/quizzes/testian.yaml";

/** The day the approvals of the sample are dated. */
const TODAY = "2026-12-23";

/**
 * The fingerprint an approval of the sample stores, read from the fixture:
 * the tests below take approvals out and look for their first digits.
 */
function storedApproval(file: string, lang: string): string {
  const doc = allFiles(loadContent(SAMPLE)).find(
    (item) => item.sourceFile === file,
  );
  const print = doc?.approvals?.[lang]?.fingerprint;
  assert.ok(print !== undefined, `${file} is approved in ${lang}`);
  return print;
}

/** The approval of the page of Testus in the language pages are drafted in. */
const TESTUS_APPROVED = storedApproval(TESTUS, "en");
/** The last digits of the approval of the Mock Mountain in that language. */
const MOUNTAIN_APPROVED_END = storedApproval(MOUNTAIN, "en").slice(-5);

/** The verdict of the one claim of the Mock Mountain, as the fixture has it. */
/** The stamp of a checker on the English text of the entry. */
const MOUNTAIN_STAMP =
  "checked:\n  en:\n    date: 2026-12-23\n    fingerprint: sha256:f2a21520a2448c05326a2ea5ba9f32cac484cb7114db1063ecb661a41f68a99d\n";

const MOUNTAIN_VERDICT =
  / {4}check:\n {6}verdict: supported\n {6}date: 2026-12-23\n {6}fingerprint: sha256:[0-9a-f]{16}\n/;

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

/** A copy of the sample, with an overlay of the content-rules fixtures laid over it. */
function copyOfSample(overlay?: string): string {
  const root = mkdtempSync(join(tmpdir(), "content-rules-test-"));
  temporary.push(root);
  cpSync(SAMPLE, root, { recursive: true });
  if (overlay !== undefined) {
    cpSync(join(OVERLAYS, overlay), root, { recursive: true });
  }
  return root;
}

function edit(root: string, file: string, change: (text: string) => string) {
  const path = join(root, file);
  writeFileSync(path, change(readFileSync(path, "utf8")));
}

/** Replaces one piece of text; fails when the piece is not there exactly once. */
function swap(from: string, to: string): (text: string) => string {
  return (text) => {
    assert.equal(
      text.split(from).length - 1,
      1,
      `expected exactly one ${JSON.stringify(from)}`,
    );
    return text.replace(from, () => to);
  };
}

function lineOf(root: string, file: string, needle: string): number {
  const text = readFileSync(join(root, file), "utf8");
  const index = text.indexOf(needle);
  assert.ok(index >= 0, `${file} holds ${JSON.stringify(needle)}`);
  return text.slice(0, index).split("\n").length;
}

interface RunOptions {
  mode?: Mode;
  library?: LibraryAccess;
  passages?: PassageChecker;
  names?: () => GodNames | null;
  today?: string;
  sources?: SourceInfo[];
}

function run(root: string, options: RunOptions = {}): Finding[] {
  const model = loadContent(
    options.sources === undefined ? root : { root, sources: options.sources },
  );
  return runContentRules(model, {
    mode: options.mode ?? "draft",
    library: options.library ?? libraryFromRoot(root),
    today: options.today ?? TODAY,
    ...(options.passages === undefined ? {} : { passages: options.passages }),
    ...(options.names === undefined ? {} : { names: options.names }),
  });
}

/** The library of a root as values, changed by `tweak`. */
function tweakedLibrary(
  root: string,
  tweak: (volumes: MemoryVolume[]) => void,
): LibraryAccess {
  const disk = libraryFromRoot(root);
  const volumes: MemoryVolume[] = disk.list().map((info) => {
    const volume: MemoryVolume = {
      id: info.id,
      sources: [...info.sources],
      languages: [...info.languages],
      hasText: info.hasText,
    };
    if (info.stored) {
      volume.pages = disk.load(info.id).pages.map((page) => ({
        index: page.index,
        lang: page.lang,
        text: page.text,
        ...(page.printed === null ? {} : { printed: page.printed }),
      }));
    }
    return volume;
  });
  tweak(volumes);
  return memoryLibrary(volumes);
}

function volumeOf(volumes: MemoryVolume[], id: string): MemoryVolume {
  const volume = volumes.find((item) => item.id === id);
  assert.ok(volume !== undefined, `the library has ${id}`);
  return volume;
}

/** The sources of the sample in another order of authority. */
function ranked(...ids: string[]): SourceInfo[] {
  const groups: Record<string, string> = {
    testament: "A",
    ballad: "A",
    handbook: "B",
    fragmenta: "C",
  };
  return ids.map((id, i) => ({ id, rank: i + 1, group: groups[id] ?? "A" }));
}

/**
 * Gives the summary sentence of the Sample Sisters a verdict, with the
 * fingerprint of the sentence as it is.
 */
function giveSistersVerdict(root: string, verdict: string): void {
  const model = loadContent(root);
  const doc = model.gods.get("testian/sample-sisters");
  assert.ok(doc !== undefined);
  const citable = citables(doc).find((item) => item.ref === "s1");
  assert.ok(citable !== undefined);
  const print = checkFingerprint(citable, model.defaultLanguage);
  const note =
    verdict === "supported" ? "" : "      note: An invented doubt.\n";
  const anchor =
    "          - text: The Sample Sisters, three in number, sang when a trial passed\n";
  edit(
    root,
    SISTERS,
    swap(
      anchor,
      `${anchor}    check:\n      verdict: ${verdict}\n${note}      date: ${TODAY}\n      fingerprint: ${print}\n`,
    ),
  );
}

// ---------------------------------------------------------------------------
// The table: one failing and one passing case per rule

const FROM_S1 = "      - page: testian/testus\n        statement: s1\n";
const FROM_S1_AND_PROTOS = `${FROM_S1}      - page: testian/testus\n        statement: rel-protos\n`;

/** Lets the first question of the quiz overlay, on which no versions differ, name a source. */
const followsOnStaff = (source: string): ((text: string) => string) =>
  swap(
    "        statement: staff\n",
    `        statement: staff\n    follows: { ${source}, words: { en: Testus, pl: Testus } }\n`,
  );

/** Lets the variant "keeper-testia" cite the work that the main version cites. */
function citeTrialsInVariant(root: string): void {
  edit(root, TESTUS, (text) => {
    const at = text.indexOf("  - id: keeper-testia\n");
    assert.ok(at > 0);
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
}

interface Case {
  /** What the failing case shows. */
  name: string;
  code: RuleCode;
  /** The file the finding is about. */
  file: string;
  severity: Severity;
  message: RegExp;
  /** The path of the finding inside the file. */
  path?: string;
  /** A piece of the file on whose line the finding stands. */
  at?: string;
  /** An overlay of the content-rules fixtures, for both cases. */
  overlay?: string;
  /** The change that makes the rule fire. */
  breakIt?: (root: string) => void;
  /** How the rules are run, for both cases. */
  options?: (root: string) => RunOptions;
  /** How the failing case is run, when it differs. */
  failOptions?: (root: string) => RunOptions;
  /**
   * The passing case. Default: the sample as it is, with the same options,
   * has no finding of this code in the same file.
   */
  pass?: {
    change?: (root: string) => void;
    file?: string;
    options?: (root: string) => RunOptions;
  };
}

const HANDBOOK_CITE = `      - source: handbook
        passage: { en: entry "Testus", pl: hasło „Testus” }
        volume: handbook-1
        pages: [0]
        quotes:
          - text: Others make Nulla his mother.`;

const BALLAD_SHOWN = `text: "[Testus], pierwszy z bogów prób, strzegł lampy"`;

/** Shows the quote of the Sample Sisters in the language of its edition, in these words. */
function showSisters(opening: string): (text: string) => string {
  const stored =
    "          - text: The Sample Sisters, three in number, sang when a trial passed\n";
  return swap(
    stored,
    `${stored}            shown:\n              en:\n                text: ${opening} sang when a trial passed\n`,
  );
}

/** A name map that knows two gods of the names overlay who have no page. */
const RECORDED: GodNames = {
  gods: [
    { key: "testian/testus", pantheon: "testian", id: "testus" },
    { key: "testian/testia", pantheon: "testian", id: "testia" },
    { key: "testian/fidelia", pantheon: "testian", id: "fidelia" },
    { key: "mockish/testus", pantheon: "mockish", id: "testus" },
    { key: "mockish/imitatia", pantheon: "mockish", id: "imitatia" },
  ],
  families: [
    // Listed under one god, because a book prints it for that god too.
    {
      gods: ["testian/fidelia", "mockish/imitatia"],
      languages: ["en"],
      stem: "Imitatia",
      endings: [""],
    },
    {
      gods: ["testian/fidelia", "mockish/imitatia"],
      languages: ["pl"],
      stem: "Imitacj",
      endings: ["a", "i", "ę"],
    },
    // Near to neither god: whose name it is cannot be told.
    {
      gods: ["testian/fidelia", "mockish/imitatia"],
      languages: ["en", "pl"],
      stem: "Pallor",
      endings: [""],
    },
    // Two gods of one id share the name with all its forms.
    {
      gods: ["testian/testus", "mockish/testus"],
      languages: ["pl"],
      stem: "Testus",
      endings: ["", "owi"],
    },
  ],
};

/** Gives Solus, a person of the list, a parent. */
function addRelation(id: string, name: string): (text: string) => string {
  return (text) =>
    `${text}    relatives:\n      - id: solus-parent\n        kind: parent\n        name: { en: ${name}, pl: ${name} }\n        ref: testian/${id}\n        cites:\n          - source: testament\n            work: trials\n            passage: "1"\n            volume: testament-1\n            pages: [1]\n`;
}

const CASES: Case[] = [
  // --- 1. Every page exists in every language -----------------------------
  {
    name: "a page that is not translated yet is a note while it is written",
    code: "language-missing",
    file: TESTIA,
    severity: "note",
    message:
      /^not written in "pl" yet: every page exists in every language of the site \(en, pl\)$/,
    path: "",
    pass: { file: TESTUS },
  },
  {
    name: "a page that is not translated is an error for the release",
    code: "language-missing",
    file: TESTIA,
    severity: "error",
    message: /^not written in "pl" yet/,
    options: () => ({ mode: "release" }),
    pass: { file: TESTUS },
  },
  {
    name: "an image without alt text in a language is a note while it is written",
    code: "image-alt",
    file: LAMP,
    severity: "note",
    message:
      /^the image has no alt text in "pl": every image has its alt text in every language of the site \(en, pl\)$/,
    path: "alt",
    at: "alt:",
    breakIt: (root) => {
      edit(root, LAMP, swap("  pl: Testia przy lampie\n", ""));
      edit(
        root,
        LAMP,
        swap("  pl: Wykonano dla tej strony narzędziem AI\n", ""),
      );
      edit(
        root,
        LAMP,
        swap("  pl: Kobieta liczy na palcach obok płonącej lampy.\n", ""),
      );
    },
  },
  {
    name: "an image without alt text in a language is an error for the release",
    code: "image-alt",
    file: LAMP,
    severity: "error",
    message: /^the image has no alt text in "pl"/,
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(root, LAMP, swap("  pl: Testia przy lampie\n", ""));
      edit(
        root,
        LAMP,
        swap("  pl: Wykonano dla tej strony narzędziem AI\n", ""),
      );
      edit(
        root,
        LAMP,
        swap("  pl: Kobieta liczy na palcach obok płonącej lampy.\n", ""),
      );
    },
  },
  {
    name: "an image with alt text in one language and other texts in two is half translated",
    code: "format",
    file: STATUE,
    severity: "error",
    message:
      /^no text in "pl", though the file has "pl" texts \(the first is title\.pl\)/,
    path: "alt",
    breakIt: (root) => {
      edit(
        root,
        STATUE,
        swap(
          "  pl: Marmurowa figura brodatego boga, który trzyma laskę w kratę.\n",
          "",
        ),
      );
    },
  },
  {
    name: "a part of the template that is neither filled nor marked is a note while the page is written",
    code: "template-missing",
    file: TESTIA,
    severity: "note",
    message:
      /^the page template lacks "image": fill each part, or list it in "notKnown"/,
    pass: { file: TESTUS },
  },
  {
    name: "a part of the template that is neither filled nor marked is an error for the release",
    code: "template-missing",
    file: SISTERS,
    severity: "error",
    message: /^the page template lacks "variants" and "image"/,
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(
        root,
        SISTERS,
        swap("myths, variants, image, rites]", "myths, rites]"),
      );
    },
  },
  {
    name: "a reference to a page that does not exist yet is listed",
    code: "reference-pending",
    file: TESTUS,
    severity: "note",
    message:
      /^"testian\/nulla" does not exist yet; "Nulla" is shown as plain words$/,
    path: "variants[1].claims[0].text.en",
    at: "en: The same handbook makes",
    pass: { file: SISTERS },
  },

  // --- 2. Citations: source, volume, pages --------------------------------
  {
    name: "a citation of a source that is not in SOURCES.md",
    code: "format",
    file: TESTUS,
    severity: "error",
    message:
      /^unknown source id "testamant" \(known: testament, ballad, handbook, fragmenta\)$/,
    path: "symbols[0].cites[0].source",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          '- source: testament\n        work: trials\n        passage: "2"',
          '- source: testamant\n        work: trials\n        passage: "2"',
        ),
      );
    },
  },
  {
    name: "a citation of a volume that is in neither the plan nor the library",
    code: "citation-volume-unknown",
    file: TESTUS,
    severity: "error",
    message:
      /^unknown volume "handbook-9": it is in neither the fetch plan nor the source library \(known: testament-1, ballad-1, handbook-1, fragmenta-1\)$/,
    path: "relatives[3].cites[0].volume",
    at: "volume: handbook-9",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "volume: handbook-1\n        pages: [0]\n        quotes:\n          - text: The Mockish people",
          "volume: handbook-9\n        pages: [0]\n        quotes:\n          - text: The Mockish people",
        ),
      );
    },
  },
  {
    name: "a citation whose volume serves another source",
    code: "citation-volume-source",
    file: TESTUS,
    severity: "error",
    message:
      /^volume "handbook-1" does not serve the source "fragmenta": it serves handbook, and the volumes of "fragmenta" are fragmenta-1$/,
    path: "summary[2].cites[0].volume",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          'passage: "1"\n        volume: fragmenta-1',
          'passage: "1"\n        volume: handbook-1',
        ),
      );
    },
  },
  {
    name: "a planned volume that is not fetched is a note while the page is written",
    code: "citation-volume-pending",
    file: TESTUS,
    severity: "note",
    message:
      /^volume "testament-2" is planned but not fetched: its pages and 1 quote cannot be checked yet$/,
    path: "symbols[0].cites[0].volume",
    overlay: "planned",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          'passage: "2"\n        volume: testament-1',
          'passage: "2"\n        volume: testament-2',
        ),
      );
    },
  },
  {
    name: "a planned volume that is not fetched is an error for the release",
    code: "citation-volume-pending",
    file: TESTUS,
    severity: "error",
    message: /^volume "testament-2" is planned but not fetched/,
    overlay: "planned",
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          'passage: "2"\n        volume: testament-1',
          'passage: "2"\n        volume: testament-2',
        ),
      );
    },
  },
  {
    name: "a stored volume whose text does not match its checksum",
    code: "citation-volume-unreadable",
    file: MOCKISH_TESTUS,
    severity: "error",
    message:
      /^volume "handbook-1" cannot be read, so none of its citations is checked: volume "handbook-1": text\.txt does not match its recorded checksum$/,
    path: "relatives[0].cites[0].volume",
    breakIt: (root) => {
      edit(
        root,
        "sources/library/handbook-1/text.txt",
        swap("Others make", "Others made"),
      );
    },
  },
  {
    name: "a cited scan page that the volume does not have",
    code: "citation-page-range",
    file: TESTUS,
    severity: "error",
    message:
      /^volume "testament-1" has no scan page 9 \(it has scan pages 0 to 3\)$/,
    path: "myths[0].claims[1].cites[0].pages[0]",
    at: "pages: [9]",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          'passage: "2"\n            volume: testament-1\n            pages: [3]',
          'passage: "2"\n            volume: testament-1\n            pages: [9]',
        ),
      );
    },
  },

  // --- 3. Quotes ------------------------------------------------------------
  {
    name: "a quote with one word changed",
    code: "quote-not-found",
    file: TESTUS,
    severity: "error",
    message:
      /^the quote "and the trials began again\." is not in the stored text of "testament-1" \(cited: scan page 3\); its first 4 of 5 words are on scan page 3 \(printed 3\); after "the trials began" the page reads "anew\. On the first day of every week th…" where the quote has "again\."$/,
    path: "myths[0].claims[1].cites[0].quotes[0]",
    at: "- text: and the trials began again.",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap("and the trials began anew.", "and the trials began again."),
      );
    },
  },
  {
    name: "a quote that differs from the book in a capital letter",
    code: "quote-not-found",
    file: TESTUS,
    severity: "error",
    message:
      /is not in the stored text of "testament-1" \(cited: scan page 2\); scan page 2 \(printed 2\) has these words with other capitals or marks: "In his hand Testus bore a checkered staff\."; a quote is copied from the stored text, letter for letter$/,
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "- text: In his hand Testus bore a checkered staff.",
          "- text: in his hand Testus bore a checkered staff.",
        ),
      );
    },
  },
  {
    name: "a quote that is in no page of the volume",
    code: "quote-not-found",
    file: TESTUS,
    severity: "error",
    message:
      /is not in the stored text of "testament-1" \(cited: scan page 2\); no page of the volume has its opening words$/,
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "- text: In his hand Testus bore a checkered staff.",
          "- text: Nothing of this stands in the invented book.",
        ),
      );
    },
  },
  {
    name: "a quote that starts and ends inside longer words of the page",
    code: "quote-not-found",
    file: TESTUS,
    severity: "error",
    message:
      /is not in the stored text of "testament-1" \(cited: scan page 2\); scan page 2 \(printed 2\) has these letters only as part of longer words: "his hand Testus bore a checkered staff"; a quote starts and ends with a whole word$/,
    breakIt: (root) => {
      // "is hand … a checkered staff": the letters of the page, not its words.
      edit(
        root,
        TESTUS,
        swap(
          "- text: In his hand Testus bore a checkered staff.",
          "- text: is hand Testus bore a checkered staf",
        ),
      );
    },
  },
  {
    name: "a quote that stands on another scan page than the cited one",
    code: "quote-wrong-page",
    file: TESTUS,
    severity: "error",
    message:
      /^the quote "and the trials began anew\." is not on scan page 2 of "testament-1" as cited; it is found on scan page 3 \(printed 3\)$/,
    path: "myths[0].claims[1].cites[0].quotes[0]",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          'passage: "2"\n            volume: testament-1\n            pages: [3]',
          'passage: "2"\n            volume: testament-1\n            pages: [2]',
        ),
      );
    },
  },
  {
    name: "a quote from a part of a volume that is never used",
    code: "quote-excluded",
    file: TESTUS,
    severity: "error",
    message:
      /^"In his hand Testus bore a checkered staff\.": the words are taken from the line on the staff \(scan page 2 of "testament-1"\), which is among the lines of another translator: never quoted, translated or used as evidence\. Decided in the fixture\.$/,
    breakIt: (root) => {
      const folder = join(root, "sources", "passages", "excluded");
      mkdirSync(folder, { recursive: true });
      writeFileSync(
        join(folder, "testament-1.json"),
        JSON.stringify({
          format: 1,
          volume: "testament-1",
          what: "lines of another translator",
          decision: "Decided in the fixture.",
          basis: "The note of the fixture.",
          places: [
            {
              page: 2,
              what: "the line on the staff",
              sure: "named",
              from: "In his hand",
              to: "staff",
            },
          ],
        }),
      );
    },
  },
  {
    name: "a quote across a page break is accepted with a note when the citation names both pages",
    code: "quote-split",
    file: TESTUS,
    severity: "note",
    message:
      /^the quote "before the first trial was run\. In his hand Testus bore a c…" was found across the page break between scan pages 1 and 2 of "testament-1", which the citation both names: accepted, but weaker evidence/,
    path: "relatives[1].cites[0].quotes[0]",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "pages: [1]\n        quotes:\n          - text: Protos begat them both before the first trial was run.",
          "pages: [1, 2]\n        quotes:\n          - text: before the first trial was run. In his hand Testus bore a checkered staff.",
        ),
      );
    },
  },
  {
    name: "a quote across a page break when the citation names one page",
    code: "quote-split-pages",
    file: TESTUS,
    severity: "error",
    message:
      /runs over the page break between scan pages 1 and 2 of "testament-1", but the citation names scan page 1: name both pages in the citation, or cite it as two quotes$/,
    path: "relatives[1].cites[0].quotes[0]",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "- text: Protos begat them both before the first trial was run.",
          "- text: before the first trial was run. In his hand Testus bore a checkered staff.",
        ),
      );
    },
  },
  {
    name: "a quote across a page break that names one page of its own",
    code: "quote-split-pages",
    file: TESTUS,
    severity: "error",
    message:
      /runs over the page break between scan pages 1 and 2 of "testament-1", but the quote names scan page 1 alone: name both pages in the citation, or cite it as two quotes$/,
    path: "relatives[1].cites[0].quotes[0]",
    breakIt: (root) => {
      // The citation names both pages, but the quote says it is on one.
      edit(
        root,
        TESTUS,
        swap(
          "        pages: [1]\n        quotes:\n          - text: Protos begat them both before the first trial was run.",
          "        pages: [1, 2]\n        quotes:\n          - text: before the first trial was run. In his hand Testus bore a checkered staff.\n            page: 1",
        ),
      );
    },
  },
  {
    name: "a quote of a volume without recognised text needs its mark",
    code: "quote-image-marker",
    file: TESTUS,
    severity: "error",
    message:
      /^volume "ballad-2" has no recognised text, so this quote cannot be found by script: read it from the page image and mark it with "fromImage: true"$/,
    path: "summary[0].cites[1].quotes[0]",
    overlay: "planned",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "volume: ballad-1\n        pages: [0]\n        quotes:",
          "volume: ballad-2\n        pages: [0]\n        quotes:",
        ),
      );
    },
  },
  {
    name: "the mark of a quote read from the image, on a volume that has text",
    code: "quote-image-marker",
    file: TESTUS,
    severity: "error",
    message:
      /^volume "ballad-1" has recognised text, so this quote is checked against it: remove "fromImage", and copy the quote from the stored text$/,
    path: "summary[0].cites[1].quotes[0].fromImage",
    at: "fromImage: true",
    overlay: "planned",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "          - text: Probus, pierwszy z bogow prob, strzegł lampy\n",
          "          - text: Probus, pierwszy z bogow prob, strzegł lampy\n            fromImage: true\n",
        ),
      );
    },
  },
  {
    name: "a marked quote of a volume without recognised text is listed for proofreading",
    code: "quote-from-image",
    file: TESTUS,
    severity: "note",
    message:
      /^the quote "Probus, pierwszy z bogow prob, strzegł lampy" cannot be checked by script, because volume "ballad-2" has no recognised text: to be proofread against the page image \(scan page 0\)$/,
    path: "summary[0].cites[1].quotes[0]",
    overlay: "planned",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "volume: ballad-1\n        pages: [0]\n        quotes:",
          "volume: ballad-2\n        pages: [0]\n        quotes:",
        ),
      );
      edit(
        root,
        TESTUS,
        swap(
          "          - text: Probus, pierwszy z bogow prob, strzegł lampy\n",
          "          - text: Probus, pierwszy z bogow prob, strzegł lampy\n            fromImage: true\n",
        ),
      );
    },
  },
  {
    name: "a quote shown as the words of the edition in a language the volume is not in",
    code: "shown-language",
    file: TESTUS,
    severity: "error",
    message:
      /^the quote is shown on "en" pages as the words of the edition, but volume "ballad-1" is in pl: quote an edition in "en", or give our own translation with "ours: true"$/,
    path: "summary[0].cites[1].quotes[0].shown.en",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          `              pl:\n                ${BALLAD_SHOWN}`,
          "              en: {}",
        ),
      );
    },
  },
  {
    name: "a quote shown as the words of the edition from a page tagged with another language",
    code: "shown-page-language",
    file: TESTUS,
    severity: "warning",
    message:
      /^the quote is shown on "en" pages as the words of the edition, but scan page 1 of "testament-1" is tagged "la": look at the page$/,
    path: "summary[0].cites[0].quotes[0].shown.en",
    options: (root) => ({
      library: tweakedLibrary(root, (volumes) => {
        volumeOf(volumes, "testament-1").languages = ["en", "la"];
      }),
    }),
    failOptions: (root) => ({
      library: tweakedLibrary(root, (volumes) => {
        const volume = volumeOf(volumes, "testament-1");
        volume.languages = ["en", "la"];
        for (const page of volume.pages ?? []) {
          if (page.index === 1) page.lang = "la";
        }
      }),
    }),
  },
  {
    name: "a quote marked as our own translation into the language of its volume",
    code: "shown-ours",
    file: TESTUS,
    severity: "warning",
    message:
      /^the quote is marked as our own translation into "pl", but the passage is in "pl" already: show the words of the edition$/,
    path: "summary[0].cites[1].quotes[0].shown.pl",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(BALLAD_SHOWN, `${BALLAD_SHOWN}\n                ours: true`),
      );
    },
  },
  {
    name: "a shown quote with a bracket that is not closed",
    code: "shown-brackets",
    file: TESTUS,
    severity: "warning",
    message:
      /^a "\[" is not closed: square brackets mark a changed word and come in pairs$/,
    path: "summary[0].cites[1].quotes[0].shown.pl.text",
    at: 'text: "[Testus, pierwszy',
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap('text: "[Testus], pierwszy', 'text: "[Testus, pierwszy'),
      );
    },
  },
  {
    name: "a shown quote with fewer lines than the stored quote",
    code: "shown-lines",
    file: TESTUS,
    severity: "warning",
    message:
      /^the shown words have 1 line, the stored quote has 2: the lines of a quote stay as they are$/,
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "          - text: Probus, pierwszy z bogow prob, strzegł lampy\n",
          "          - text: |-\n              Probus, pierwszy z bogow prob, strzegł lampy\n              na Gorze Atrap, a siostra jego liczyła proby.\n",
        ),
      );
      edit(
        root,
        TESTUS,
        swap(
          BALLAD_SHOWN,
          'text: "[Testus], pierwszy z bogów prób, strzegł lampy na Górze Atrap, a siostra jego liczyła próby."',
        ),
      );
    },
    pass: {
      change: (root) => {
        edit(
          root,
          TESTUS,
          swap(
            "          - text: Probus, pierwszy z bogow prob, strzegł lampy\n",
            "          - text: |-\n              Probus, pierwszy z bogow prob, strzegł lampy\n              na Gorze Atrap, a siostra jego liczyła proby.\n",
          ),
        );
        edit(
          root,
          TESTUS,
          swap(
            BALLAD_SHOWN,
            "text: |-\n                  [Testus], pierwszy z bogów prób, strzegł lampy\n                  na Górze Atrap, a siostra jego liczyła próby.",
          ),
        );
      },
    },
  },
  {
    name: "a shown quote with many more words than the stored quote",
    code: "shown-length",
    file: TESTUS,
    severity: "warning",
    message:
      /^the shown words are 14 words, the stored quote is 7: a shown quote changes spelling, not what is said/,
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          BALLAD_SHOWN,
          'text: "[Testus], pierwszy z bogów prób, strzegł lampy i nigdy jej nie zgasił ani razu"',
        ),
      );
    },
  },
  {
    name: "a shown quote that is other words than the stored quote",
    code: "shown-words",
    file: TESTUS,
    severity: "warning",
    message:
      /^the shown words differ from the stored quote in [0-9]+ of 36 letters, more than spelling explains: show the words of the book, or mark our own translation with "ours: true"$/,
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          BALLAD_SHOWN,
          'text: "[Testus], ostatni spośród synów burzy, zgasił świecę"',
        ),
      );
    },
  },
  {
    name: "a shown quote with another word than the stored quote",
    code: "shown-differs",
    file: SISTERS,
    severity: "warning",
    message:
      /^the page shows "four" where the stored text has "three" \(after "The Sample Sisters"\)\. Look at the page image \(scan page [0-9]+\): only a recognition error/,
    path: "summary[0].cites[0].quotes[0].shown.en.text",
    breakIt: (root) => {
      edit(root, SISTERS, showSisters("The Sample Sisters, four in number,"));
    },
    pass: {
      // Other signs, and words left out where the mark for it stands.
      change: (root) => {
        edit(root, SISTERS, showSisters("The Sample Sisters [...] in number;"));
      },
    },
  },
  {
    name: "a word in brackets is listed with the word it stands for",
    code: "shown-bracketed",
    file: TESTUS,
    severity: "note",
    message:
      /^the page shows "\[Testus\]" for "Probus": a word changed, and marked as such$/,
    path: "summary[0].cites[1].quotes[0].shown.pl.text",
    pass: { file: SISTERS },
  },
  {
    name: "a passage that the passage index puts on another page",
    code: "passage-address",
    file: TESTUS,
    severity: "error",
    message: /^testament lamps 2 sits on scan page 2, not on scan page 3$/,
    path: "myths[0].claims[1].cites[0].passage",
    at: 'passage: "2"\n            volume',
    options: () => ({ passages: () => ({ status: "ok", message: "ok" }) }),
    failOptions: () => ({
      passages: (query) =>
        query.work === "lamps" && query.passage === "2" && query.page === 3
          ? {
              status: "mismatch",
              message:
                "testament lamps 2 sits on scan page 2, not on scan page 3",
            }
          : { status: "ok", message: "ok" },
    }),
  },
  {
    name: "a passage that is not an address the passage index can read",
    code: "passage-form",
    file: MOCKISH_TESTUS,
    severity: "warning",
    message: /^handbook: "entry "Testus"" is not a valid address$/,
    path: "relatives[0].cites[0].passage",
    options: () => ({ passages: () => ({ status: "ok", message: "ok" }) }),
    failOptions: () => ({
      passages: (query) =>
        query.source === "handbook"
          ? {
              status: "invalid",
              message: `${query.source}: "${query.passage}" is not a valid address`,
            }
          : { status: "ok", message: "ok" },
    }),
  },
  {
    name: "a citation whose volume has no passage index",
    code: "passage-unchecked",
    file: MOUNTAIN,
    severity: "note",
    message: /^cannot be checked: volume testament-1 is not indexed$/,
    path: "claims[0].cites[0].passage",
    options: () => ({ passages: () => ({ status: "ok", message: "ok" }) }),
    failOptions: () => ({
      passages: (query) => ({
        status: "unchecked",
        message: `cannot be checked: volume ${query.volume} is not indexed`,
      }),
    }),
  },
  {
    name: "a citation whose check against the passage index itself failed",
    code: "passage-check-failed",
    file: MOUNTAIN,
    severity: "error",
    message:
      /^the check against the passage index failed, so nothing is known about this address: the index is stale$/,
    path: "claims[0].cites[0].passage",
    options: () => ({ passages: () => ({ status: "ok", message: "ok" }) }),
    failOptions: () => ({
      passages: () => ({
        status: "failed",
        message:
          "the check against the passage index failed, so nothing is known about this address: the index is stale",
      }),
    }),
  },
  {
    name: "a passage that the index puts on the cited page only roughly",
    code: "passage-approximate",
    file: TESTUS,
    severity: "note",
    message:
      /^the passage index puts the passage on scan page 3 of "testament-1", but cannot be exact: the line numbers of scan page 3 are an estimate$/,
    path: "myths[0].claims[1].cites[0].passage",
    at: 'passage: "2"\n            volume',
    options: () => ({ passages: () => ({ status: "ok", message: "ok" }) }),
    failOptions: () => ({
      passages: (query) =>
        query.work === "lamps" && query.passage === "2" && query.page === 3
          ? {
              status: "ok",
              approximate: true,
              message: `the passage index puts the passage on scan page ${query.page} of "${query.volume}", but cannot be exact: the line numbers of scan page 3 are an estimate`,
            }
          : { status: "ok", message: "ok" },
    }),
  },
  {
    name: "a headword that the index of some entries does not list",
    code: "passage-not-indexed",
    file: MOCKISH_TESTUS,
    severity: "warning",
    message:
      /^cannot be checked: the index of handbook-1 lists only some entries, and "entry "Testus"" is not among them$/,
    path: "relatives[0].cites[0].passage",
    options: () => ({ passages: () => ({ status: "ok", message: "ok" }) }),
    failOptions: () => ({
      passages: (query) =>
        query.source === "handbook"
          ? {
              status: "unlisted",
              message: `cannot be checked: the index of ${query.volume} lists only some entries, and "${query.passage}" is not among them`,
            }
          : { status: "ok", message: "ok" },
    }),
  },

  // --- 4. Every sentence about mythology has a citation -------------------
  {
    name: "a sentence with neither a citation nor a reason",
    code: "format",
    file: TESTUS,
    severity: "error",
    message:
      /^the claim has no citation: give "cites" with at least one citation, or "exempt" with the reason the sentence says nothing about mythology$/,
    path: "summary[3]",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "    exempt: Navigation. The pairing itself is cited under the relatives.\n",
          "",
        ),
      );
    },
  },
  {
    name: "an exempt sentence on a page about mythology is listed with its reason",
    code: "exempt-listed",
    file: TESTUS,
    severity: "note",
    message:
      /^"s4" has no citation, for the reason "Navigation\. The pairing itself is cited under the relatives\.": "The Mockish people knew him too: see \[\[mockish\/testus\|the Mockish Testus\]\]\."$/,
    path: "summary[3].exempt",
    at: "exempt: Navigation. The pairing",
    pass: { file: SISTERS },
  },
  {
    name: "an exempt sentence is still listed for the release",
    code: "exempt-listed",
    file: INTRO,
    severity: "note",
    message: /^"i2" has no citation, for the reason "Navigation\."/,
    options: () => ({ mode: "release" }),
    pass: { file: HOME },
  },
  {
    name: "a reason that says nothing is a warning while the page is written",
    code: "exempt-reason",
    file: INTRO,
    severity: "warning",
    message:
      /^the reason "TODO" says nothing: say in a few words why the sentence "i2" states nothing about mythology, so that the checker can judge it$/,
    path: "body[0].claims[1].exempt",
    breakIt: (root) => {
      edit(root, INTRO, swap("exempt: Navigation.", "exempt: TODO"));
    },
  },
  {
    name: "a reason that says nothing is an error for the release",
    code: "exempt-reason",
    file: INTRO,
    severity: "error",
    message: /^the reason "TODO" says nothing/,
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(root, INTRO, swap("exempt: Navigation.", "exempt: TODO"));
    },
  },
  {
    name: "a statement none of whose citations quotes its passage",
    code: "cites-without-quote",
    file: SISTERS,
    severity: "warning",
    message:
      /^the citation of "s1" quotes no passage: give at least one quote, so that the review sheet can show the passage next to the statement$/,
    path: "summary[0].cites",
    breakIt: (root) => {
      edit(
        root,
        SISTERS,
        swap(
          "        quotes:\n          - text: The Sample Sisters, three in number, sang when a trial passed\n",
          "",
        ),
      );
    },
  },

  // --- 5. The main version cites the highest-ranked source ----------------
  {
    name: "a variant that cites a higher-ranked source than the main version",
    code: "variant-rank",
    file: TESTUS,
    severity: "error",
    message:
      /^the main version \("s1"\) rests on "testament" \(rank 2\), but the variant "keeper-testia" cites "handbook" \(rank 1\), which ranks higher: the highest-ranked source gives the main version, and the others follow as variants$/,
    path: "variants[0]",
    at: "- id: keeper-testia",
    failOptions: () => ({
      sources: ranked("handbook", "testament", "ballad", "fragmenta"),
    }),
  },
  {
    name: "a variant of a relative, counted with the relatives that belong to it",
    code: "variant-rank",
    file: TESTUS,
    severity: "error",
    message:
      /^the main version \("rel-protos"\) rests on "handbook" \(rank 3\), but the variant "mother-nulla" cites "testament" \(rank 1\)/,
    path: "variants[1]",
    breakIt: (root) => {
      // The main version now rests on the handbook; the relative that
      // belongs to the variant cites the higher-ranked book.
      edit(
        root,
        TESTUS,
        swap(
          `      - source: testament
        work: trials
        passage: "1"
        volume: testament-1
        pages: [1]
        quotes:
          - text: Protos begat them both before the first trial was run.`,
          HANDBOOK_CITE,
        ),
      );
      edit(
        root,
        TESTUS,
        swap(
          `    variant: mother-nulla\n    cites:\n${HANDBOOK_CITE}`,
          `    variant: mother-nulla
    cites:
      - source: testament
        work: trials
        passage: "1"
        volume: testament-1
        pages: [1]
        quotes:
          - text: Protos begat them both before the first trial was run.`,
        ),
      );
    },
  },
  {
    name: "a main version without any citation, beside a cited variant",
    code: "variant-rank",
    file: TESTUS,
    severity: "error",
    message:
      /^the main version \("s4"\) cites no source, while the variant "keeper-testia" cites "handbook" \(rank 3\): the highest-ranked source gives the main version$/,
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "  - id: keeper-testia\n    of: s1",
          "  - id: keeper-testia\n    of: s4",
        ),
      );
    },
  },
  {
    name: "a variant that cites no source",
    code: "variant-uncited",
    file: TESTUS,
    severity: "error",
    message:
      /^the variant "keeper-testia" cites no source: every other version is cited$/,
    path: "variants[0]",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          `        cites:
          - source: handbook
            passage: { en: entry "Testus", pl: hasło „Testus” }
            volume: handbook-1
            pages: [0]
            quotes:
              - text: Some say that the lamp was kept not by Testus but by Testia.`,
          "        exempt: An invented reason, for the test.",
        ),
      );
    },
  },
  {
    name: "citations of one statement that are not in rank order",
    code: "cite-order",
    file: TESTUS,
    severity: "warning",
    message:
      /^"ballad" \(rank 1\) is listed after "testament" \(rank 2\): the citations of a statement are listed in rank order, the highest-ranked source first$/,
    path: "summary[0].cites[1]",
    at: "- source: ballad\n        passage: { en: stanza 1, pl: strofa 1 }\n        volume: ballad-1\n        pages: [0]\n        quotes:",
    failOptions: () => ({
      sources: ranked("ballad", "testament", "handbook", "fragmenta"),
    }),
  },

  // --- 6. Approvals and verdicts ------------------------------------------
  {
    name: "an approved text that changed",
    code: "approval-stale",
    file: TESTUS,
    severity: "error",
    message: new RegExp(
      `^approved text changed: the approval by the owner of 2026-12-23 in "en" was given for ${TESTUS_APPROVED.slice(0, 19)}…, and the text or the evidence of its citations now gives sha256:[0-9a-f]{12}…; have the change checked, then approve again \\(node tools/content/approve\\.ts testian/testus en\\)$`,
    ),
    path: "approvals.en",
    at: `  en:\n    by: owner\n    date: 2026-12-23\n    fingerprint: ${TESTUS_APPROVED.slice(0, 11)}`,
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "en: Testus is the first of the sample gods",
          "en: Testus is the second of the sample gods",
        ),
      );
    },
  },
  {
    // The approval of the language pages are drafted in covers the passages
    // the claims were checked against: another passage of the same scan
    // page, which the quote check finds, makes it stale.
    name: "a passage swapped under an approved claim",
    code: "approval-stale",
    file: TESTUS,
    severity: "error",
    message:
      /^approved text changed: the approval by the owner of 2026-12-23 in "en" was given for sha256:[0-9a-f]{12}…, and the text or the evidence of its citations now gives sha256:[0-9a-f]{12}…; have the change checked, then approve again \(node tools\/content\/approve\.ts testian\/testus en\)$/,
    path: "approvals.en",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "              - text: and the trials began anew.\n",
          "              - text: On the first day of every week the Testians cleaned the lamp.\n",
        ),
      );
    },
  },
  {
    name: "an approved translation that changed",
    code: "approval-stale",
    file: TESTUS,
    severity: "error",
    message:
      /^approved text changed: the approval by the owner of 2026-12-23 in "pl" was given for sha256:[0-9a-f]{12}…, and the text now gives sha256:[0-9a-f]{12}…; have the change checked, then approve again \(node tools\/content\/approve\.ts testian\/testus pl\)$/,
    path: "approvals.pl",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "pl: Testus jest pierwszym z bogów prób",
          "pl: Testus jest drugim z bogów prób",
        ),
      );
    },
  },
  {
    name: "an approved image whose file changed",
    code: "approval-stale",
    file: STATUE,
    severity: "error",
    message:
      /^approved text changed: the approval by the owner of 2026-12-23 in "pl" was given for sha256:71adf811eb54…, and the record or its image file now gives/,
    path: "approvals.pl",
    breakIt: (root) => {
      const path = join(root, "content/images/testus-statue.png");
      writeFileSync(
        path,
        Buffer.concat([readFileSync(path), Buffer.from([0])]),
      );
    },
  },
  {
    name: "an approval dated in the future",
    code: "approval-date",
    file: MOUNTAIN,
    severity: "error",
    message:
      /^the approval in "pl" is dated 2027-01-15, which is after today \(2026-12-23\): an approval is recorded on the day it is given$/,
    path: "approvals.pl.date",
    breakIt: (root) => {
      edit(
        root,
        MOUNTAIN,
        swap(
          "  pl:\n    by: checks\n    date: 2026-12-23",
          "  pl:\n    by: checks\n    date: 2027-01-15",
        ),
      );
    },
    pass: {
      // The day after today is let pass: the session may be ahead of UTC.
      change: (root) => {
        edit(
          root,
          MOUNTAIN,
          swap(
            "  pl:\n    by: checks\n    date: 2026-12-23",
            "  pl:\n    by: checks\n    date: 2026-12-24",
          ),
        );
      },
    },
  },
  {
    name: "an approval with a date that is none",
    code: "format",
    file: MOUNTAIN,
    severity: "error",
    message: /^"2026-13-45" is not a date of the calendar$/,
    path: "approvals.pl.date",
    breakIt: (root) => {
      edit(
        root,
        MOUNTAIN,
        swap(
          "  pl:\n    by: checks\n    date: 2026-12-23",
          "  pl:\n    by: checks\n    date: 2026-13-45",
        ),
      );
    },
  },
  {
    name: "a translation approved while the drafted language is not",
    code: "approval-order",
    file: TESTUS,
    severity: "error",
    message:
      /^approved in "pl", but not approved in "en": a translation is made from the approved "en" text, and approved after it$/,
    path: "approvals.pl",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          `  en:\n    by: owner\n    date: 2026-12-23\n    fingerprint: ${TESTUS_APPROVED}\n`,
          "",
        ),
      );
    },
  },
  {
    name: "a translation approved, and the drafted language changed afterwards",
    code: "approval-order",
    file: TESTUS,
    severity: "error",
    message:
      /^approved in "pl", but the "en" text or the evidence of its citations changed after its approval: a translation is made from the approved "en" text/,
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "en: Testus is the first of the sample gods",
          "en: Testus is the second of the sample gods",
        ),
      );
    },
  },
  {
    name: "a glossary entry approved with a page that does not exist",
    code: "format",
    file: MOUNTAIN,
    severity: "error",
    message:
      /^no page "testian\/nobody": an entry is approved with the page that first needs it$/,
    path: "approvals.en.with",
    breakIt: (root) => {
      edit(
        root,
        MOUNTAIN,
        swap(
          `${MOUNTAIN_APPROVED_END}\n    with: testian/testus`,
          `${MOUNTAIN_APPROVED_END}\n    with: testian/nobody`,
        ),
      );
    },
  },
  {
    name: "a glossary entry approved with a page that does not refer to it",
    code: "approval-with",
    file: MOUNTAIN,
    severity: "warning",
    message:
      /^the entry was approved in "en" with "testian\/sample-sisters", but that page does not refer to "glossary:mock-mountain": name the page that first needed the entry$/,
    path: "approvals.en.with",
    breakIt: (root) => {
      edit(
        root,
        MOUNTAIN,
        swap(
          `${MOUNTAIN_APPROVED_END}\n    with: testian/testus`,
          `${MOUNTAIN_APPROVED_END}\n    with: testian/sample-sisters`,
        ),
      );
    },
  },
  {
    // The sample page has a statement that is only partly supported: the
    // owner approved it so, and the checks alone never could.
    name: "an approval by the checks of a page with a partly supported statement",
    code: "approval-conditions",
    file: TESTUS,
    severity: "error",
    message:
      /^approved by the checks in "en", but the conditions do not hold: no verdict on s4; only partly supported: s2; no checker has stamped this text\. Such an approval counts only while they all do$/,
    path: "approvals.en",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "  en:\n    by: owner\n    date:",
          "  en:\n    by: checks\n    date:",
        ),
      );
    },
  },
  {
    name: "an approval by the checks with a flag that is open again",
    code: "approval-conditions",
    file: MOUNTAIN,
    severity: "error",
    message:
      /^approved by the checks in "pl", but the conditions do not hold: open flag on the file\./,
    path: "approvals.pl",
    breakIt: (root) => {
      edit(root, MOUNTAIN, (text) =>
        text.replace(
          "\napprovals:\n",
          '\nflags:\n  - { note: A doubt., date: "2026-12-23", status: open }\napprovals:\n',
        ),
      );
    },
  },
  {
    name: "an approval by the checks is held to its conditions for the release too",
    code: "approval-conditions",
    file: MOUNTAIN,
    severity: "error",
    message:
      /^approved by the checks in "en", but the conditions do not hold: no verdict on g1;/,
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(root, MOUNTAIN, (text) =>
        text
          .replace(MOUNTAIN_VERDICT, "")
          .replace("  en:\n    by: owner", "  en:\n    by: checks"),
      );
    },
    pass: {
      options: () => ({ mode: "release" }),
      change: (root) => {
        edit(root, MOUNTAIN, (text) =>
          text
            .replace("  en:\n    by: owner", "  en:\n    by: checks")
            .replace("checked:\n", MOUNTAIN_STAMP),
        );
      },
    },
  },
  {
    name: "an approved translation that no checker has stamped",
    code: "approval-conditions",
    file: MOUNTAIN,
    severity: "error",
    message:
      /^approved by the checks in "pl", but the conditions do not hold: no checker has stamped this text\./,
    path: "approvals.pl",
    breakIt: (root) => {
      edit(root, MOUNTAIN, (text) => text.replace(/checked:\n(?: .*\n)+/, ""));
    },
  },
  {
    name: "a translation that changed after a checker stamped it",
    code: "stamp-stale",
    file: MOUNTAIN,
    severity: "warning",
    message:
      /^the text has changed since a checker read it on 2026-12-23: a checker reads it again and stamps it anew \(node tools\/content\/stamp\.ts glossary:mock-mountain pl\)$/,
    path: "checked.pl",
    breakIt: (root) => {
      edit(root, MOUNTAIN, swap("pl: Góra Atrap\n", "pl: Szczyt Atrap\n"));
    },
  },
  {
    name: "a text that changed after its translation was stamped",
    code: "stamp-stale",
    file: MOUNTAIN,
    severity: "warning",
    message:
      /^the "en" text, or a stored quote that the "pl" text shows, has changed since a checker compared the two on 2026-12-23/,
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(
        root,
        MOUNTAIN,
        swap("keeps the lamp of trials.", "keeps the lamp."),
      );
    },
  },
  {
    name: "a stamp on a translation that does not say what it was compared with",
    code: "format",
    file: MOUNTAIN,
    severity: "error",
    message: /^missing "of": the fingerprint of the "en" text/,
    path: "checked.pl",
    breakIt: (root) => {
      edit(root, MOUNTAIN, (text) =>
        text.replace(/\n {4}of: sha256:[0-9a-f]{64}/, ""),
      );
    },
  },
  {
    name: "a stamp dated in the future",
    code: "approval-date",
    file: MOUNTAIN,
    severity: "error",
    message: /^the stamp of the checker in "pl" is dated 2027-01-15/,
    path: "checked.pl.date",
    breakIt: (root) => {
      edit(
        root,
        MOUNTAIN,
        swap("  pl:\n    date: 2026-12-23", "  pl:\n    date: 2027-01-15"),
      );
    },
  },
  {
    name: "an approval that does not say who gave it",
    code: "format",
    file: MOUNTAIN,
    severity: "error",
    message: /^expected one of: checks, owner; found nothing$/,
    path: "approvals.en.by",
    breakIt: (root) => {
      edit(root, MOUNTAIN, swap("  en:\n    by: owner\n", "  en:\n"));
    },
  },
  {
    name: "an approval by someone the format does not know",
    code: "format",
    file: MOUNTAIN,
    severity: "error",
    message: /^expected one of: checks, owner; found the text "agent"$/,
    path: "approvals.en.by",
    breakIt: (root) => {
      edit(
        root,
        MOUNTAIN,
        swap("  en:\n    by: owner\n", "  en:\n    by: agent\n"),
      );
    },
  },
  {
    name: "a file that is not approved is an error for the release, and nothing before it",
    code: "approval-missing",
    file: ABOUT,
    severity: "error",
    message:
      /^not approved in "en" and "pl": for the release every file is approved in every language$/,
    path: "",
    failOptions: () => ({ mode: "release" }),
  },
  {
    name: "an approved file is not reported as unapproved for the release",
    code: "approval-missing",
    file: SISTERS,
    severity: "error",
    message: /^not approved in "en" and "pl"/,
    options: () => ({ mode: "release" }),
    pass: { file: TESTUS },
  },
  {
    name: "a statement that changed after its verdict is a warning while the page is written",
    code: "verdict-stale",
    file: SISTERS,
    severity: "warning",
    message:
      /^"s1" changed after the pre-check of 2026-12-23 gave the verdict "supported" \("The Sample Sisters are four, and they sing when a trial pas…"\): the statement, a citation or a quote is no longer what was checked; check it again$/,
    path: "summary[0].check",
    at: "    check:",
    breakIt: (root) => {
      giveSistersVerdict(root, "supported");
      edit(
        root,
        SISTERS,
        swap(
          "en: The Sample Sisters are three",
          "en: The Sample Sisters are four",
        ),
      );
    },
    pass: {
      change: (root) => {
        giveSistersVerdict(root, "supported");
      },
    },
  },
  {
    name: "a stale verdict in an approved file is an error",
    code: "verdict-stale",
    file: TESTUS,
    severity: "error",
    message:
      /^"s2" changed after the pre-check of 2026-12-23 gave the verdict "partly"/,
    path: "summary[1].check",
    breakIt: (root) => {
      // A quote that is not shown is no part of the approved text, but it
      // is what the pre-check compared the sentence with.
      edit(
        root,
        TESTUS,
        swap(
          "- text: Testia his sister counted the trials, and none was lost.",
          "- text: Testia his sister counted the trials, and none was lost",
        ),
      );
    },
  },
  {
    name: "a stale verdict is an error for the release",
    code: "verdict-stale",
    file: SISTERS,
    severity: "error",
    message: /^"s1" changed after the pre-check/,
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      giveSistersVerdict(root, "supported");
      edit(
        root,
        SISTERS,
        swap(
          "en: The Sample Sisters are three",
          "en: The Sample Sisters are four",
        ),
      );
    },
  },
  {
    name: 'the verdict "not-supported" is a warning while the page is written',
    code: "verdict-not-supported",
    file: SISTERS,
    severity: "warning",
    message:
      /^the pre-check found "s1" not supported by its passages \(An invented doubt\.\): correct the statement or take it out; no such claim is left on a page$/,
    path: "summary[0].check",
    breakIt: (root) => {
      giveSistersVerdict(root, "not-supported");
    },
  },
  {
    name: 'the verdict "not-supported" in an approved file is an error',
    code: "verdict-not-supported",
    file: TESTUS,
    severity: "error",
    message:
      /^the pre-check found "s2" not supported by its passages \(The passage says that she counted the trials, not that she still does\.\)/,
    path: "summary[1].check",
    breakIt: (root) => {
      edit(root, TESTUS, swap("verdict: partly", "verdict: not-supported"));
    },
  },
  {
    name: 'the verdict "partly" without a flag',
    code: "verdict-partly",
    file: TESTUS,
    severity: "warning",
    message:
      /^the pre-check found "s2" only partly supported \(The passage says that she counted the trials, not that she still does\.\): correct the statement until it is supported, or take it out; no flag makes it pass$/,
    path: "summary[1].check",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          `    flags:
      - note: Is the present tense acceptable here?
        by: checker
        date: 2026-12-23
        status: resolved
        answer: Yes, summaries are written in the present tense.
`,
          "",
        ),
      );
    },
  },
  {
    // Taking a verdict out must not be a way to hide a stale one: an
    // approved file has a verdict on every statement that carries citations.
    name: "a verdict taken out of an approved file",
    code: "verdict-missing",
    file: MOUNTAIN,
    severity: "error",
    message:
      /^1 of 1 statements have no verdict of the pre-check \(g1\): an approved file has a current verdict on every statement that carries citations; run the pre-check on them$/,
    path: "",
    breakIt: (root) => {
      edit(root, MOUNTAIN, (text) => {
        assert.equal(text.match(MOUNTAIN_VERDICT)?.length, 1);
        return text.replace(MOUNTAIN_VERDICT, "");
      });
    },
  },
  {
    name: "a verdict taken out of an approved file, for the release",
    code: "verdict-missing",
    file: MOUNTAIN,
    severity: "error",
    message: /^1 of 1 statements have no verdict of the pre-check \(g1\)/,
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(root, MOUNTAIN, (text) => text.replace(MOUNTAIN_VERDICT, ""));
    },
  },
  {
    name: "one verdict of many taken out of an approved page",
    code: "verdict-missing",
    file: TESTUS,
    severity: "error",
    message:
      /^1 of 15 statements have no verdict of the pre-check \(s1\): an approved file has a current verdict/,
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          `    check:
      verdict: supported
      date: 2026-12-23
      fingerprint: sha256:1d994e1ba804639f
`,
          "",
        ),
      );
    },
    // A file that carries no approval is not expected to be pre-checked yet.
    pass: { file: SISTERS },
  },
  {
    name: "statements without a verdict are pointed out for the release",
    code: "verdict-missing",
    file: SISTERS,
    severity: "warning",
    message:
      /^4 of 4 statements have no verdict of the pre-check \(prima, secunda, tertia, s1\)/,
    options: () => ({ mode: "release" }),
    pass: {
      file: SISTERS,
      options: () => ({ mode: "draft" }),
    },
  },
  {
    name: "an open flag is listed while the page is written",
    code: "flag-open",
    file: TESTUS,
    severity: "note",
    message: /^open flag on "s2": Is the present tense acceptable here\?$/,
    path: "summary[1].flags[0]",
    at: "- note: Is the present tense acceptable here?",
    breakIt: (root) => {
      edit(root, TESTUS, swap("status: resolved", "status: open"));
    },
  },
  {
    name: "an open flag is a warning for the release",
    code: "flag-open",
    file: TESTUS,
    severity: "warning",
    message: /^open flag on "s2"/,
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(root, TESTUS, swap("status: resolved", "status: open"));
    },
  },

  // --- 7. Images -------------------------------------------------------------
  {
    name: "an image without its origin",
    code: "format",
    file: STATUE,
    severity: "error",
    message: /^missing "origin": the address the image was taken from$/,
    breakIt: (root) => {
      edit(
        root,
        STATUE,
        swap("origin: https://museum.example/objects/1\n", ""),
      );
    },
  },
  {
    name: "an image without a licence",
    code: "format",
    file: STATUE,
    severity: "error",
    message: /^missing; expected text$/,
    path: "licence",
    breakIt: (root) => {
      edit(root, STATUE, swap("licence: public-domain\n", ""));
    },
  },
  {
    name: "an image with a licence that the data file does not allow",
    code: "format",
    file: STATUE,
    severity: "error",
    message:
      /^unknown licence "cc-by-nc" \(licences\.yaml has: public-domain, cc0\)$/,
    path: "licence",
    breakIt: (root) => {
      edit(root, STATUE, swap("licence: public-domain", "licence: cc-by-nc"));
    },
  },
  {
    name: "an image record without a credit line",
    code: "format",
    file: STATUE,
    severity: "error",
    message:
      /^expected one line of text, or one line per language; found nothing$/,
    path: "credit",
    breakIt: (root) => {
      edit(
        root,
        STATUE,
        swap("credit: Example Museum of Fixtures, object 1\n", ""),
      );
    },
  },
  {
    name: "an image record without its image file",
    code: "format",
    file: STATUE,
    severity: "error",
    message: /^the image file "testus-statue\.png" is not next to its record$/,
    path: "file",
    breakIt: (root) => {
      rmSync(join(root, "content/images/testus-statue.png"));
    },
  },
  {
    name: "a page that shows an image without a record",
    code: "format",
    file: TESTUS,
    severity: "error",
    message:
      /^no image record "testus-bust" \(images\/ has: testia-lamp, testus-statue\)$/,
    path: "image",
    breakIt: (root) => {
      edit(root, TESTUS, swap("image: testus-statue", "image: testus-bust"));
    },
  },
  {
    name: "an AI image that is not labelled as one",
    code: "format",
    file: LAMP,
    severity: "error",
    message:
      /^"ai" describes an AI-generated image, but "aiGenerated" is false$/,
    path: "ai",
    breakIt: (root) => {
      edit(root, LAMP, swap("aiGenerated: true", "aiGenerated: false"));
    },
  },
  {
    name: "an image record that does not say whether the image is AI-generated",
    code: "format",
    file: LAMP,
    severity: "error",
    message: /^missing; expected true or false$/,
    path: "aiGenerated",
    breakIt: (root) => {
      edit(root, LAMP, swap("aiGenerated: true\n", ""));
    },
  },
  {
    name: "an image file that is not the kind of image its name says",
    code: "image-file",
    file: STATUE,
    severity: "error",
    message:
      /^"testus-statue\.png": the file is not a PNG image; the record needs the image itself next to it$/,
    path: "file",
    at: "file: testus-statue.png",
    breakIt: (root) => {
      writeFileSync(
        join(root, "content/images/testus-statue.png"),
        "<html>not found</html>",
      );
    },
  },
  {
    name: "an image file that is empty",
    code: "image-file",
    file: LAMP,
    severity: "error",
    message: /^"testia-lamp\.svg": the file is empty/,
    breakIt: (root) => {
      writeFileSync(join(root, "content/images/testia-lamp.svg"), "");
    },
  },
  {
    name: "an AI image that cites no passage for what it shows",
    code: "image-ai-uncited",
    file: LAMP,
    severity: "warning",
    message:
      /^the AI-generated image cites no passage: an AI image shows only attributes described in the listed sources, so cite the passages that describe them$/,
    path: "ai",
    breakIt: (root) => {
      edit(
        root,
        LAMP,
        swap(
          `  cites:
    - source: testament
      work: trials
      passage: "1"
      volume: testament-1
      pages: [1]
      quotes:
        - text: Testia his sister counted the trials
`,
          "",
        ),
      );
    },
  },
  {
    name: "an image that no page shows is listed",
    code: "image-unused",
    file: LAMP,
    severity: "note",
    message: /^no page shows this image$/,
    pass: { file: STATUE },
  },
  {
    name: "a page approved in a language in which its image is not",
    code: "image-approval",
    file: TESTUS,
    severity: "warning",
    message:
      /^the page is approved in "pl", but its image "testus-statue" is not approved in "pl": the page cannot be published in "pl" until the image is approved$/,
    path: "image",
    at: "image: testus-statue",
    breakIt: (root) => {
      edit(
        root,
        STATUE,
        swap(
          "  pl:\n    by: owner\n    date: 2026-12-23\n    fingerprint: sha256:71adf811eb54bc70a9f1d7339c744870bab1870522b7648f8fb29cd9cff5ad84\n",
          "",
        ),
      );
    },
  },
  {
    name: "a page approved with an unapproved image is an error for the release",
    code: "image-approval",
    file: TESTUS,
    severity: "error",
    message:
      /^the page is approved in "pl", but its image "testus-statue" is not approved in "pl"/,
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(
        root,
        STATUE,
        swap(
          "  pl:\n    by: owner\n    date: 2026-12-23\n    fingerprint: sha256:71adf811eb54bc70a9f1d7339c744870bab1870522b7648f8fb29cd9cff5ad84\n",
          "",
        ),
      );
    },
  },

  // --- 8. Names of another pantheon ---------------------------------------
  {
    name: "the name of a tied god of another pantheon in running text",
    code: "name-other-pantheon",
    file: MOCKUS,
    severity: "warning",
    message:
      /^"Testia" is a name of "testian\/testia", a god of another pantheon than this page \("mockish"\): a page uses the god's own name whatever the book prints; where the other god is meant, refer to that page \(\[\[testian\/testia\|Testia\]\]\)$/,
    path: "summary[0].text.en",
    at: "en: Mockus is a god of the Mockish people",
    overlay: "names",
    breakIt: (root) => {
      edit(root, MOCKUS, swap("[[testian/testia|Testia]]", "Testia"));
    },
  },
  {
    name: "another spelling of a tied god, on a page of the other pantheon",
    code: "name-other-pantheon",
    file: SISTERS,
    severity: "warning",
    message:
      /^"Moccus" is a name of "mockish\/mockus", a god of another pantheon than this page \("testian"\)/,
    path: "summary[0].text.pl",
    overlay: "names",
    breakIt: (root) => {
      edit(
        root,
        SISTERS,
        swap(
          "gdy próba się powiedzie.",
          "gdy próba się powiedzie, co słyszał Moccus.",
        ),
      );
    },
    pass: {
      // A longer word that starts with the name is another word.
      change: (root) => {
        edit(
          root,
          SISTERS,
          swap(
            "gdy próba się powiedzie.",
            "gdy próba się powiedzie, co słyszał Moccusiak.",
          ),
        );
      },
    },
  },
  {
    name: "the name of a tied god who has no page yet, as the relation prints it",
    code: "name-other-pantheon",
    file: MOCKISH_TESTUS,
    severity: "warning",
    message: /^"Absentus" is a name of "testian\/absentus"/,
    path: "summary[0].text.en",
    overlay: "names",
    breakIt: (root) => {
      edit(
        root,
        MOCKISH_TESTUS,
        swap(
          "by the same name, Testus.",
          "by the same name, Testus, and Absentus by another.",
        ),
      );
    },
  },
  {
    name: "the name of a tied god in a glossary entry of one pantheon",
    code: "name-other-pantheon",
    file: MOUNTAIN,
    severity: "warning",
    message: /^"Mockus" is a name of "mockish\/mockus"/,
    path: "claims[0].text.en",
    overlay: "names",
    breakIt: (root) => {
      edit(
        root,
        MOUNTAIN,
        swap(
          "keeps the lamp of trials.",
          "keeps the lamp of trials, far from Mockus.",
        ),
      );
    },
  },
  {
    name: "the name of a tied god in the title of a myth",
    code: "name-other-pantheon",
    file: TESTUS,
    severity: "warning",
    message: /^"Mokus" is a name of "mockish\/mockus"/,
    path: "myths[0].title.pl",
    overlay: "names",
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "pl: Ponowne zapalenie lampy }",
          "pl: Mokus i ponowne zapalenie lampy }",
        ),
      );
    },
  },
  {
    name: "the recorded name of a god of the other pantheon who has no page",
    code: "name-other-pantheon",
    file: TESTUS,
    severity: "warning",
    message: /^"Imitatia" is a name of "mockish\/imitatia"/,
    path: "relatives[0].name.en",
    overlay: "names",
    options: () => ({ names: () => RECORDED }),
    breakIt: (root) => {
      edit(root, TESTUS, (text) => {
        // The first relative has a page, so the name goes to one without.
        const at = text.indexOf("relatives:");
        return (
          text.slice(0, at) +
          text
            .slice(at)
            .replace(
              "relatives:\n",
              'relatives:\n  - id: rel-planted\n    kind: parent\n    name: { en: Imitatia, pl: Fidelia }\n    cites:\n      - source: testament\n        work: trials\n        passage: "1"\n        volume: testament-1\n        pages: [1]\n',
            )
        );
      });
    },
  },
  {
    name: "a declined form that the name map gives",
    code: "name-other-pantheon",
    file: TESTUS,
    severity: "warning",
    message: /^"Imitację" is a name of "mockish\/imitatia"/,
    path: "myths[0].title.pl",
    overlay: "names",
    options: () => ({ names: () => RECORDED }),
    breakIt: (root) => {
      edit(
        root,
        TESTUS,
        swap(
          "pl: Ponowne zapalenie lampy }",
          "pl: Ponowne zapalenie lampy przez Imitację }",
        ),
      );
    },
  },
  {
    name: "a name map that cannot be read",
    code: "names-unreadable",
    file: "sources/names",
    severity: "error",
    message: /^the name map cannot be read, .*: a fault$/,
    path: "",
    options: () => ({ names: () => null }),
    failOptions: () => ({
      names: () => {
        throw new NamesError(["a fault"]);
      },
    }),
  },
  // --- 9. The relations of the pages agree --------------------------------
  {
    name: "a relation that the page of the relative does not record",
    code: "relation-one-sided",
    file: GENITRIX,
    severity: "error",
    message:
      /^"testian\/natus" does not list "testian\/genitrix" as "parent": record the relation there too, or say here in "oneSided" why it is not$/,
    path: "relatives[1]",
    overlay: "family",
    breakIt: (root) => {
      edit(root, NATUS, swap("ref: genitrix\n", "ref: altera\n"));
      edit(
        root,
        NATUS,
        swap("en: Genitrix, pl: Genitrix", "en: Altera, pl: Altera"),
      );
    },
  },
  {
    name: "a reason for a one-sided relation that both pages record",
    code: "relation-one-sided",
    file: GENITRIX,
    severity: "error",
    message: /^"testian\/natus" does record the relation: take "oneSided" out$/,
    path: "relatives[1].oneSided",
    overlay: "family",
    breakIt: (root) => {
      edit(
        root,
        GENITRIX,
        swap(
          "otherParent: union\n",
          "otherParent: union\n    oneSided: An invented reason.\n",
        ),
      );
    },
  },
  {
    name: "a relation of the main version here and of a variant there",
    code: "relation-status",
    file: GENITRIX,
    severity: "error",
    message:
      /^the relation is of the main version here and of a variant on "testian\/natus"$/,
    path: "relatives[1]",
    overlay: "family",
    breakIt: (root) => {
      edit(root, NATUS, swap("    of: mother\n", "    of: father\n"));
      edit(
        root,
        NATUS,
        swap("ref: genitrix\n", "ref: genitrix\n    variant: v-birth\n"),
      );
    },
  },
  {
    name: "a child without a word on its other parent",
    code: "relation-other-parent",
    file: GENITOR,
    severity: "error",
    message: /^"lone" does not say who the second of the parents is/,
    path: "relatives[2]",
    overlay: "family",
    breakIt: (root) => {
      edit(root, GENITOR, swap("    otherParent: none\n", ""));
    },
  },
  {
    name: "a child of one parent alone whose page names two",
    code: "relation-other-parent",
    file: GENITOR,
    severity: "error",
    message:
      /^"otherParent" is "none" here, and "testian\/natus" does not name the same parents in the main version$/,
    path: "relatives[1].otherParent",
    overlay: "family",
    breakIt: (root) => {
      edit(root, GENITOR, swap("otherParent: union", "otherParent: none"));
    },
  },
  {
    name: "a child without a page that the other parent does not record",
    code: "relation-other-parent",
    file: GENITOR,
    severity: "error",
    message:
      /^"otherParent" is "testian\/genitrix" here, and that page does not record "testian\/solus"/,
    path: "relatives[2].otherParent",
    overlay: "family",
    breakIt: (root) => {
      edit(root, GENITOR, swap("otherParent: none", "otherParent: union"));
    },
  },
  {
    name: "one variant with two parents who are no couple",
    code: "relation-couple",
    file: NATUS,
    severity: "error",
    message:
      /^the variant "v-birth" joins "testian\/testia" and "testian\/testus", and neither page records a union of the two/,
    path: "relatives[2]",
    overlay: "family",
    breakIt: (root) => {
      const entry = (id: string, name: string): string =>
        `  - id: ${id}\n    kind: parent\n    name: { en: ${name} }\n    ref: ${name.toLowerCase()}\n    variant: v-birth\n    cites:\n      - source: testament\n        work: trials\n        passage: "1"\n        volume: testament-1\n        pages: [1]\n`;
      edit(
        root,
        NATUS,
        swap("  - id: father\n", `${entry("one", "Testia")}  - id: father\n`),
      );
      edit(
        root,
        NATUS,
        swap("  - id: mother\n", `${entry("two", "Testus")}  - id: mother\n`),
      );
      edit(
        root,
        NATUS,
        swap("    ref: altera\n    variant: v-birth\n", "    ref: altera\n"),
      );
      edit(root, NATUS, (text) =>
        text.replaceAll(/, pl: \w+ }/g, " }").replaceAll(/^ +pl: .*\n/gm, ""),
      );
    },
  },
  {
    name: "a variant about a relative that no relative carries",
    code: "variant-relative",
    file: NATUS,
    severity: "error",
    message:
      /^the variant "v-birth" is about the relative "mother", but no relative carries it/,
    path: "variants[0]",
    overlay: "family",
    breakIt: (root) => {
      edit(root, NATUS, swap("    variant: v-birth\n", ""));
    },
    pass: {
      change: (root) => {
        edit(root, NATUS, swap("    variant: v-birth\n", ""));
        edit(
          root,
          NATUS,
          swap(
            "    of: mother\n",
            "    of: mother\n    noRelative: An invented reason.\n",
          ),
        );
      },
    },
  },
  {
    name: "a relative who is neither a page nor an entry nor a person of the list",
    code: "relative-person",
    file: GENITOR,
    severity: "error",
    message: /^"lone" has no "ref"/,
    path: "relatives[2]",
    overlay: "family",
    breakIt: (root) => {
      edit(root, GENITOR, swap("    ref: solus\n", ""));
    },
  },
  {
    name: "a variant whose page joins other parents than the child names",
    code: "relation-other-parent",
    file: GENITOR,
    severity: "error",
    message:
      /^"otherParent" is "none" here, and "testian\/natus" does not name the same parents in any variant$/,
    path: "relatives[1].otherParent",
    overlay: "family",
    breakIt: (root) => {
      edit(
        root,
        NATUS,
        swap("ref: genitor\n", "ref: genitor\n    variant: v-birth\n"),
      );
      edit(
        root,
        GENITOR,
        swap("otherParent: union\n", "otherParent: none\n    variant: v-kid\n"),
      );
      edit(
        root,
        GENITOR,
        (text) =>
          `${text}variants:\n  - id: v-kid\n    of: s1\n    claims:\n      - id: v1\n        text: { en: An invented version., pl: Zmyślona wersja. }\n        exempt: An invented reason.\n`,
      );
    },
  },
  {
    name: "a relation of the list to someone who is nowhere",
    code: "relative-person",
    file: PEOPLE,
    severity: "error",
    message:
      /^"testian\/altra" is no page, no glossary entry and no person of this list$/,
    path: "people.testian/solus.relatives[0]",
    overlay: "family",
    breakIt: (root) => {
      edit(root, PEOPLE, addRelation("altra", "Altra"));
    },
    pass: {
      change: (root) => {
        edit(root, PEOPLE, addRelation("altera", "Altera"));
      },
    },
  },
  {
    name: "a relation of the list that a page can hold",
    code: "relative-person",
    file: PEOPLE,
    severity: "error",
    message: /^"testian\/genitrix" has a page: record the relation there/,
    path: "people.testian/solus.relatives[0]",
    overlay: "family",
    breakIt: (root) => {
      edit(root, PEOPLE, addRelation("genitrix", "Genitrix"));
    },
  },
  {
    name: "an introduction that uses an entry of another pantheon",
    code: "glossary-pantheon",
    file: INTRO,
    severity: "error",
    message: /^the entry "mock-mountain" is listed for mockish/,
    breakIt: (root) => {
      edit(
        root,
        INTRO,
        swap(
          "en: The pages below tell their stories.",
          "en: The [[glossary:mock-mountain|mountain]] tells their stories.",
        ),
      );
      edit(
        root,
        MOUNTAIN,
        swap("pantheons: [testian]", "pantheons: [mockish]"),
      );
    },
  },
  {
    name: "two people of one name with no word on who is who",
    code: "person-name",
    file: PEOPLE,
    severity: "error",
    message: /^"Solus" is also the name of "testian\/solus"/,
    path: "people.testian/altera",
    overlay: "family",
    breakIt: (root) => {
      edit(
        root,
        PEOPLE,
        swap("en: Altera, pl: Altera", "en: Solus, pl: Solus"),
      );
      edit(root, NATUS, swap("en: Altera, pl: Altera", "en: Solus, pl: Solus"));
    },
    pass: {
      change: (root) => {
        for (const name of ["altera", "solus"]) {
          edit(
            root,
            PEOPLE,
            swap(
              `  testian/${name}:\n`,
              `  testian/${name}:\n    distinct: An invented word on ${name}.\n`,
            ),
          );
        }
        edit(
          root,
          PEOPLE,
          swap("en: Altera, pl: Altera", "en: Solus, pl: Solus"),
        );
        edit(
          root,
          NATUS,
          swap("en: Altera, pl: Altera", "en: Solus, pl: Solus"),
        );
      },
    },
  },
  {
    name: "a person of the list whom nobody names",
    code: "person-unused",
    file: PEOPLE,
    severity: "warning",
    message: /^nobody names "testian\/nemo" as a relative$/,
    path: "people.testian/nemo",
    overlay: "family",
    breakIt: (root) => {
      edit(
        root,
        PEOPLE,
        swap(
          "people:\n",
          "people:\n  testian/nemo:\n    name: { en: Nemo, pl: Nemo }\n",
        ),
      );
    },
  },
  {
    name: "a glossary entry that does not list the pantheon of a page that uses it",
    code: "glossary-pantheon",
    file: TESTUS,
    severity: "error",
    message:
      /^the entry "mock-mountain" is listed for mockish, and this page of "testian" refers to it/,
    breakIt: (root) => {
      edit(
        root,
        MOUNTAIN,
        swap("pantheons: [testian]", "pantheons: [mockish]"),
      );
    },
  },
  {
    name: "a question that rests on a page whose approval is gone",
    code: "quiz-page-unapproved",
    file: QUIZ,
    severity: "warning",
    message:
      /^not approved in "en", or not with its image: "testian\/testus", which "q-staff", "q-keeper" and "q-mountain" rest on; a question rests on approved statements only$/,
    path: "",
    overlay: "quiz",
    breakIt: (root) => {
      edit(root, TESTUS, (text) => text.replace(/\napprovals:\n[^]*$/, "\n"));
    },
  },
  {
    name: "for the release, a question on a page that is not approved is an error",
    code: "quiz-page-unapproved",
    file: QUIZ,
    severity: "error",
    message: /^not approved in "en", or not with its image: "testian\/testus"/,
    overlay: "quiz",
    options: () => ({ mode: "release" }),
    breakIt: (root) => {
      edit(root, TESTUS, (text) => text.replace(/\napprovals:\n[^]*$/, "\n"));
    },
  },
  {
    name: "versions differ, and the question names no source",
    code: "quiz-source",
    file: QUIZ,
    severity: "error",
    message:
      /^versions differ on "testian\/testus" "s1" \(variants: "keeper-testia"\): the question "q-keeper" names the source it follows, in its own words and under "follows" \(the statement cites source: testament, work: trials; source: ballad\)$/,
    path: "questions[1]",
    at: "  - id: q-keeper",
    overlay: "quiz",
    breakIt: (root) => {
      edit(root, QUIZ, (text) =>
        text.replace(/ {4}follows:\n(?: {6}.*\n)+/, ""),
      );
    },
  },
  {
    name: "a question follows a source that the statement does not cite",
    code: "quiz-source",
    file: QUIZ,
    severity: "error",
    message:
      /^the question "q-keeper" follows "handbook", which "testian\/testus" "s1" does not cite/,
    path: "questions[1].follows",
    overlay: "quiz",
    breakIt: (root) => {
      edit(
        root,
        QUIZ,
        swap(
          "      source: testament\n      work: trials\n",
          "      source: handbook\n",
        ),
      );
    },
  },
  {
    name: "a question follows the wrong work of the right source",
    code: "quiz-source",
    file: QUIZ,
    severity: "error",
    message: /^the question "q-keeper" follows "testament", "lamps", which/,
    overlay: "quiz",
    breakIt: (root) => {
      edit(root, QUIZ, swap("      work: trials\n", "      work: lamps\n"));
    },
  },
  {
    name: "the source a question follows is cited for the variant too",
    code: "quiz-source-shared",
    file: QUIZ,
    severity: "warning",
    message:
      /^the question "q-keeper" follows "testament", "trials", which is cited for more than one version \(the variant "keeper-testia" against "testian\/testus" "s1"\)/,
    path: "questions[1].follows",
    overlay: "quiz",
    breakIt: (root) => {
      citeTrialsInVariant(root);
    },
  },
  {
    name: "a question on a variant whose source tells the main version too",
    code: "quiz-source-shared",
    file: QUIZ,
    severity: "warning",
    message:
      /^the question "q-keeper" .*\(the main version against "testian\/testus" "v1"\)/,
    overlay: "quiz",
    breakIt: (root) => {
      citeTrialsInVariant(root);
      edit(
        root,
        QUIZ,
        swap("        statement: s1\n", "        statement: v1\n"),
      );
    },
  },
  {
    name: "several differing statements, and one of them is not told by the source",
    code: "quiz-source",
    file: QUIZ,
    severity: "error",
    message:
      /^the question "q-keeper" follows "ballad", which "testian\/testus" "rel-protos" does not cite/,
    path: "questions[1].follows",
    overlay: "quiz",
    breakIt: (root) => {
      edit(root, QUIZ, swap(FROM_S1, FROM_S1_AND_PROTOS));
      edit(
        root,
        QUIZ,
        swap(
          "      source: testament\n      work: trials\n",
          "      source: ballad\n",
        ),
      );
    },
    pass: {
      // The followed source tells both.
      change: (root) => {
        edit(root, QUIZ, swap(FROM_S1, FROM_S1_AND_PROTOS));
      },
    },
  },
  {
    name: "where no versions differ, a question follows a source that nothing cites",
    code: "quiz-source",
    file: QUIZ,
    severity: "error",
    message:
      /^the question "q-staff" follows "handbook", which "testian\/testus" "staff" does not cite/,
    path: "questions[0].follows",
    overlay: "quiz",
    breakIt: (root) => {
      edit(root, QUIZ, followsOnStaff("source: handbook"));
    },
    pass: {
      change: (root) => {
        edit(root, QUIZ, followsOnStaff("source: testament, work: trials"));
      },
    },
  },
  {
    name: "a name of another pantheon in a question",
    code: "name-other-pantheon",
    file: QUIZ,
    severity: "warning",
    message:
      /^"Moccus" is a name of "mockish\/mockus", a god of another pantheon than this quiz \("testian"\)/,
    path: "questions[0].text.en",
    overlay: "names",
    breakIt: (root) => {
      cpSync(join(OVERLAYS, "quiz"), root, { recursive: true });
      edit(
        root,
        QUIZ,
        swap("What does Testus carry", "What does Moccus carry"),
      );
    },
    pass: {
      // An option may name whom it likes: it is there to be wrong.
      change: (root) => {
        cpSync(join(OVERLAYS, "quiz"), root, { recursive: true });
        edit(root, QUIZ, swap("en: A green spark", "en: Moccus"));
      },
    },
  },
  {
    name: "an open flag on a question is listed",
    code: "flag-open",
    file: QUIZ,
    severity: "note",
    message: /^open flag on "q-staff": Is a staff carried\?$/,
    path: "questions[0].flags[0]",
    overlay: "quiz",
    breakIt: (root) => {
      edit(
        root,
        QUIZ,
        swap(
          "  - id: q-staff\n",
          "  - id: q-staff\n    flags:\n      - { note: Is a staff carried?, date: 2026-12-23, status: open }\n",
        ),
      );
    },
  },
  {
    name: "the right option stands at the same place in every question",
    code: "quiz-answer-position",
    file: QUIZ,
    severity: "warning",
    message: /^the right option is number 1 in all 3 questions/,
    path: "questions",
    overlay: "quiz",
    breakIt: (root) => {
      edit(root, QUIZ, (text) =>
        text
          .replace(
            "- id: lamp\n        text: { en: A silver",
            () =>
              "- id: lamp\n        right: true\n        text: { en: A silver",
          )
          .replace("- id: staff\n        right: true\n", "- id: staff\n")
          .replace("- id: trials\n", "- id: trials\n        right: true\n")
          .replace(
            "- id: lamp\n        right: true\n        text: { en: The lamp",
            "- id: lamp\n        text: { en: The lamp",
          ),
      );
    },
  },
];

function findingsOf(findings: Finding[], code: RuleCode, file: string) {
  return findings.filter(
    (finding) => finding.code === code && finding.file === file,
  );
}

for (const item of CASES) {
  test(`${item.code}: passes without — ${item.name}`, () => {
    const root = copyOfSample(item.overlay);
    item.pass?.change?.(root);
    const options = (item.pass?.options ?? item.options)?.(root) ?? {};
    const file = item.pass?.file ?? item.file;
    assert.deepEqual(findingsOf(run(root, options), item.code, file), []);
  });

  test(`${item.code}: fails — ${item.name}`, () => {
    const root = copyOfSample(item.overlay);
    item.breakIt?.(root);
    const options = (item.failOptions ?? item.options)?.(root) ?? {};
    const all = run(root, options);
    const found = findingsOf(all, item.code, item.file).filter(
      (finding) =>
        item.message.test(finding.message) &&
        (item.path === undefined || finding.path === item.path),
    );
    assert.equal(
      found.length,
      1,
      `expected one finding ${item.code} in ${item.file} that matches ${String(item.message)}${item.path === undefined ? "" : ` at "${item.path}"`}; the findings of that code are:\n${JSON.stringify(
        all.filter((finding) => finding.code === item.code),
        null,
        2,
      )}`,
    );
    const finding = found[0];
    assert.ok(finding !== undefined);
    assert.equal(finding.severity, item.severity);
    if (item.at !== undefined) {
      assert.equal(finding.line, lineOf(root, item.file, item.at));
    }
  });
}

test("every rule has a failing and a passing case in the table", () => {
  const covered = new Set(CASES.map((item) => item.code));
  // Reported by `runContentRules` itself, and tried in a test of its own.
  covered.add("rules-skipped");
  assert.deepEqual(
    Object.keys(RULES).filter((code) => !covered.has(code as RuleCode)),
    [],
  );
});

// ---------------------------------------------------------------------------
// The whole run

test("the sample has no errors while it is written", () => {
  const findings = run(SAMPLE);
  assert.deepEqual(
    findings.filter((finding) => finding.severity === "error"),
    [],
  );
  assert.deepEqual(
    findings
      .filter((finding) => finding.severity === "warning")
      .map((finding) => `${finding.file} ${finding.code}`),
    // "bogow prob" shown as "bogów prób": the scan lost the marks, or the
    // book has none. The list of allowed spellings does not name it.
    [`${TESTUS} cites-without-quote`, `${TESTUS} shown-differs`],
  );
});

test("findings come file by file, in the order of the lines", () => {
  const findings = run(SAMPLE, { mode: "release" });
  const files = findings.map((finding) => finding.file);
  assert.deepEqual(files, [...files].sort());
  const testus = findings.filter(
    (finding) => finding.file === TESTUS && finding.line !== undefined,
  );
  assert.ok(testus.length >= 4);
  const lines = testus.map((finding) => finding.line ?? 0);
  assert.deepEqual(
    lines,
    [...lines].sort((a, b) => a - b),
  );
});

test("while the format check fails, the rules are not run, and a note says so", () => {
  const root = copyOfSample();
  edit(root, TESTUS, swap("type: god", "type: titan"));
  // A fault the rules would report, in a file the format check lets pass.
  edit(root, SISTERS, swap("three in number, sang", "four in number, sang"));
  const findings = run(root);
  assert.deepEqual(
    findings.map((finding) => `${finding.severity} ${finding.code}`),
    ["error format", "note rules-skipped"],
  );
  assert.match(
    findings[0]?.message ?? "",
    /^expected one of: god, group; found the text "titan"$/,
  );
  assert.equal(
    findings[1]?.message,
    "the content rules were not run on 10 files: correct the problem of the format check first",
  );
});

test("a rule does not report in a mode that gives it no severity", () => {
  assert.equal(severityOf("approval-missing", "draft"), null);
  assert.equal(severityOf("approval-missing", "release"), "error");
  // After the release: the rules of the release for what is approved, those of
  // a draft for the rest; what still waits for a text or an approval never
  // fails.
  assert.equal(severityOf("template-missing", "after-release"), "note");
  assert.equal(severityOf("template-missing", "after-release", true), "error");
  assert.equal(severityOf("exempt-reason", "after-release"), "warning");
  assert.equal(severityOf("exempt-reason", "after-release", true), "error");
  for (const approved of [false, true]) {
    for (const [code, severity] of [
      ["approval-missing", "note"],
      ["language-missing", "note"],
      ["image-alt", "note"],
      ["image-approval", "warning"],
    ] as const) {
      assert.equal(severityOf(code, "after-release", approved), severity, code);
      assert.equal(severityOf(code, "release", approved), "error", code);
    }
  }
  for (const code of Object.keys(RULES) as RuleCode[]) {
    // What is an error in a draft stays one.
    if (severityOf(code, "draft") !== "error") continue;
    assert.equal(severityOf(code, "after-release"), "error", code);
    assert.equal(severityOf(code, "after-release", true), "error", code);
  }
  assert.equal(severityOf("verdict-stale", "draft"), "warning");
  assert.equal(severityOf("verdict-stale", "draft", true), "error");
  assert.equal(severityOf("verdict-missing", "draft"), null);
  assert.equal(severityOf("verdict-missing", "release"), "warning");
  // In a file that carries an approval, a missing verdict fails the check.
  assert.equal(severityOf("verdict-missing", "draft", true), "error");
  assert.equal(severityOf("verdict-missing", "release", true), "error");
  for (const [code, rule] of Object.entries(RULES)) {
    assert.ok(rule.about.length >= 20, code);
    assert.ok(rule.draft !== null || rule.release !== null, code);
  }
});

// ---------------------------------------------------------------------------
// Parts of the rules, tried on their own

test("a source without volumes of its own is cited from the volumes of others", () => {
  const model = loadContent({
    root: SAMPLE,
    sources: [
      ...ranked("testament", "ballad", "handbook", "fragmenta"),
      // Like the notes of the editions: a later group, no volume.
      { id: "notes", rank: 5, group: "B" },
      // Like the original texts: a group we translate ourselves, no volume.
      { id: "texts", rank: 6, group: "C" },
    ],
  });
  const library = memoryLibrary([
    { id: "plain", sources: ["testament"], languages: ["en"] },
    { id: "facing", sources: ["ballad"], languages: ["pl", "la"] },
    { id: "latin", sources: ["fragmenta"], languages: ["la"] },
  ]);
  const volume = (id: string) => {
    const info = library.volume(id);
    assert.ok(info !== undefined);
    return info;
  };
  assert.equal(
    volumeServes(model, library, volume("plain"), "testament"),
    null,
  );
  assert.equal(volumeServes(model, library, volume("plain"), "notes"), null);
  assert.equal(volumeServes(model, library, volume("facing"), "notes"), null);
  assert.equal(volumeServes(model, library, volume("facing"), "texts"), null);
  assert.equal(volumeServes(model, library, volume("latin"), "texts"), null);
  assert.equal(
    volumeServes(model, library, volume("plain"), "texts"),
    'the source "texts" is a text in its original language, but volume "plain" holds only en: cite a volume that prints the original',
  );
  assert.equal(
    volumeServes(model, library, volume("plain"), "ballad"),
    'volume "plain" does not serve the source "ballad": it serves testament, and the volumes of "ballad" are facing',
  );
  // A source of a group we translate ourselves that HAS a volume is cited from it alone.
  assert.match(
    volumeServes(model, library, volume("facing"), "fragmenta") ?? "",
    /^volume "facing" does not serve the source "fragmenta"/,
  );
});

test("a library is read from the fetch plan and the manifest of a root", () => {
  const plain = libraryFromRoot(SAMPLE);
  assert.deepEqual(
    plain
      .list()
      .map((volume) => `${volume.id} ${volume.stored} ${volume.hasText}`),
    [
      "testament-1 true true",
      "ballad-1 true true",
      "handbook-1 true true",
      "fragmenta-1 true true",
    ],
  );
  const planned = libraryFromRoot(copyOfSample("planned"));
  assert.deepEqual(
    planned
      .list()
      .map((volume) => `${volume.id} ${volume.stored} ${volume.hasText}`),
    [
      "testament-1 true true",
      "testament-2 false true",
      "ballad-1 true true",
      "ballad-2 false false",
      "handbook-1 true true",
      "fragmenta-1 true true",
    ],
  );
  assert.deepEqual(planned.volume("ballad-2")?.sources, ["ballad"]);
  assert.equal(planned.load("ballad-1").pages.length, 1);
  assert.throws(() => planned.load("testament-2"), /not in the library/);
  const empty = mkdtempSync(join(tmpdir(), "content-rules-test-"));
  temporary.push(empty);
  assert.deepEqual(libraryFromRoot(empty).list(), []);
});

test("the quote check ignores what the library's search ignores, and nothing else", () => {
  const root = copyOfSample();
  // Line breaks, runs of spaces and the kind of quote mark do not matter.
  edit(
    root,
    TESTUS,
    swap(
      "- text: In his hand Testus bore a checkered staff.",
      '- text: "In  his hand   Testus bore a checkered staff."',
    ),
  );
  assert.deepEqual(findingsOf(run(root), "quote-not-found", TESTUS), []);
  // A missing word, a changed letter, a changed mark, a word cut short at
  // either end: each is not found.
  for (const altered of [
    "In his hand Testus bore a staff.",
    "In his hand Testus bore a chequered staff.",
    "In his hand Testus bore a checkered staff!",
    "n his hand Testus bore a checkered staff.",
    "his hand Testus bore a check",
  ]) {
    const broken = copyOfSample();
    edit(
      broken,
      TESTUS,
      swap(
        "- text: In his hand Testus bore a checkered staff.",
        `- text: ${altered}`,
      ),
    );
    assert.equal(
      findingsOf(run(broken), "quote-not-found", TESTUS).length,
      1,
      altered,
    );
  }
});

test("a quote that names its own page is looked for on that page alone", () => {
  const root = copyOfSample();
  // The citation names pages 2 and 3; the quote says it is on page 2, but stands on 3.
  edit(
    root,
    TESTUS,
    swap(
      "pages: [3]\n            quotes:\n              - text: When the lamp went out, Testus lit it again from a green spark,\n                page: 3",
      "pages: [2, 3]\n            quotes:\n              - text: When the lamp went out, Testus lit it again from a green spark,\n                page: 2",
    ),
  );
  const found = findingsOf(run(root), "quote-wrong-page", TESTUS);
  assert.equal(found.length, 1);
  assert.match(
    found[0]?.message ?? "",
    /is not on scan page 2 of "testament-1" as cited; it is found on scan page 3 \(printed 3\)$/,
  );
});

test("brackets of a shown quote", () => {
  assert.equal(bracketFault("[Testus], pierwszy z bogów [prób]"), null);
  assert.equal(bracketFault("no brackets at all"), null);
  assert.equal(bracketFault("words left out [...] and on"), null);
  assert.equal(bracketFault("[Testus, pierwszy"), 'a "[" is not closed');
  assert.equal(bracketFault("Testus], pierwszy"), 'a "]" closes nothing');
  assert.equal(
    bracketFault("[Testus [the first]]"),
    'a "[" stands inside another pair of brackets',
  );
  assert.equal(
    bracketFault("Testus [] pierwszy"),
    "a pair of brackets is empty",
  );
});

test("the number of changed letters", () => {
  assert.equal(editDistance("", ""), 0);
  assert.equal(editDistance("lampy", "lampy"), 0);
  assert.equal(editDistance("iego", "jego"), 1);
  assert.equal(editDistance("rycerfkie", "rycerskie"), 1);
  assert.equal(editDistance("abc", ""), 3);
  assert.equal(editDistance("kitten", "sitting"), 3);
});

test("a modernised spelling passes the comparison of shown and stored words", () => {
  // The sample itself: an old spelling without marks, one name in brackets.
  const findings = run(SAMPLE);
  for (const code of [
    "shown-words",
    "shown-length",
    "shown-lines",
    "shown-brackets",
  ] as const) {
    assert.deepEqual(findingsOf(findings, code, TESTUS), [], code);
  }
});

test("a reason that tells the reader nothing", () => {
  for (const reason of [
    "TODO",
    "tbd",
    "x",
    "-",
    "...",
    "n/a",
    "None.",
    "exempt",
  ]) {
    assert.equal(emptyReason(reason), true, reason);
  }
  for (const reason of [
    "Navigation.",
    "Links to the glossary.",
    "A heading in words.",
  ]) {
    assert.equal(emptyReason(reason), false, reason);
  }
});

test("the first bytes of an image file", () => {
  const bytes = (...values: number[]) => Uint8Array.from(values);
  const text = (value: string) => new TextEncoder().encode(value);
  assert.equal(
    imageFileFault(
      "a.png",
      bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0),
    ),
    null,
  );
  assert.equal(
    imageFileFault("a.png", text("<svg></svg>")),
    "the file is not a PNG image",
  );
  assert.equal(imageFileFault("a.jpg", bytes(0xff, 0xd8, 0xff, 0xe0)), null);
  assert.equal(
    imageFileFault("a.jpeg", bytes(0x89, 0x50)),
    "the file is not a JPEG image",
  );
  assert.equal(
    imageFileFault("a.webp", text("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ")),
    null,
  );
  assert.equal(
    imageFileFault("a.webp", text("RIFF\u0000\u0000\u0000\u0000WAVEfmt ")),
    "the file is not a WebP image",
  );
  assert.equal(
    imageFileFault(
      "a.avif",
      text("\u0000\u0000\u0000\u001cftypavif\u0000\u0000\u0000\u0000"),
    ),
    null,
  );
  assert.equal(
    imageFileFault("a.avif", text("\u0000\u0000\u0000\u001cftypheic")),
    "the file is not an AVIF image",
  );
  assert.equal(
    imageFileFault(
      "a.svg",
      text('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"/>'),
    ),
    null,
  );
  assert.equal(
    imageFileFault("a.svg", text("<html></html>")),
    'the file is not an SVG image (no "<svg" near its start)',
  );
  assert.equal(imageFileFault("a.svg", bytes()), "the file is empty");
});

test("a name is matched as a whole word, letter for letter", () => {
  assert.equal(holdsName("Then Mockus spoke.", "Mockus"), true);
  assert.equal(holdsName("Mockus", "Mockus"), true);
  assert.equal(holdsName("(Mockus)", "Mockus"), true);
  assert.equal(holdsName("Mockus's staff", "Mockus"), true);
  assert.equal(holdsName("the Mockusians", "Mockus"), false);
  assert.equal(holdsName("Wielkomockus", "Mockus"), false);
  assert.equal(holdsName("then mockus spoke", "Mockus"), false);
  assert.equal(holdsName("Świętego Żmija widziano", "Żmija"), true);
  assert.equal(holdsName("Żmijami", "Żmija"), false);
  assert.equal(holdsName("the Sample Sisters sang", "Sample Sisters"), true);
  assert.equal(holdsName("a name (with marks.) here", "(with marks.)"), true);
});

test("which gods are tied to which pantheon is read from the relations of the pages", () => {
  const tied = tiedGods(loadContent(copyOfSample("names")));
  const names = (pantheon: string) =>
    (tied.get(pantheon) ?? []).map(
      (god) =>
        `${god.key}: ${[...(god.names.get("en") ?? [])].join(", ")} / ${[...(god.names.get("pl") ?? [])].join(", ")}`,
    );
  assert.deepEqual(names("testian"), [
    "mockish/mockus: Mockus, Moccus / Mokus, Moccus",
    "mockish/testus: Testus / Testus",
  ]);
  assert.deepEqual(names("mockish"), [
    // Testia is written in one language only; the absent god is known by
    // the name the relation prints.
    "testian/testia: Testia / ",
    "testian/absentus: Absentus / Absentus",
    "testian/testus: Testus, Τέστος, Testos, Probus / Testus, Τέστος, Testos, Probus",
  ]);
  assert.deepEqual(names("samplic"), []);
});

test("a name shared by the gods of two pantheons, and a name inside a reference, pass", () => {
  // testian/testus and mockish/testus share their main name; both pages
  // name the other god only inside a reference or as "Testus".
  const findings = run(copyOfSample("names"));
  assert.deepEqual(
    findings.filter((finding) => finding.code === "name-other-pantheon"),
    [],
  );
});

test("another spelling of the page's own god does not excuse the name of the other god", () => {
  // The page of one pantheon lists the other god's name among its own
  // other spellings, because a book prints it. The running text must still
  // not use it.
  const root = copyOfSample("names");
  edit(
    root,
    TESTIA,
    swap(
      "name:\n  en: Testia\n",
      "name:\n  en: Testia\notherNames:\n  - text: Mockus\n    lang: en\n",
    ),
  );
  edit(root, TESTIA, swap("otherNames, symbols, myths", "symbols, myths"));
  edit(
    root,
    TESTIA,
    swap("and counts the trials.", "and counts the trials, as Mockus does."),
  );
  const found = findingsOf(run(root), "name-other-pantheon", TESTIA);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.path, "summary[0].text.en");
  assert.equal(found[0]?.severity, "warning");
});

// ---------------------------------------------------------------------------
// The words of a shown quote

/** The differences as `stored→shown`, in the order of the quote. */
function differences(stored: string, shown: string, lang = "en"): string[] {
  return compareShownWords(stored, shown, lang).differences.map(
    (found) => `${found.stored}→${found.shown}`,
  );
}

test("a changed, a missing and an added word are found, with both words", () => {
  const stored = "he had overcome by might his father";
  assert.deepEqual(differences(stored, "he had overcome by guile his father"), [
    "might→guile",
  ]);
  assert.deepEqual(differences(stored, "he had overcome his father"), [
    "by might→",
  ]);
  assert.deepEqual(
    differences(stored, "he had overcome by might his great father"),
    ["→great"],
  );
  assert.deepEqual(differences("he was not angry", "he was angry"), ["not→"]);
  // One letter is enough, and so is a capital or an apostrophe.
  assert.deepEqual(differences("the night fell", "the might fell"), [
    "night→might",
  ]);
  assert.deepEqual(differences("the gods", "the Gods"), ["gods→Gods"]);
  assert.deepEqual(differences("the Gods", "the gods"), ["Gods→gods"]);
  assert.deepEqual(differences("the king's head", "the kings head"), [
    "king's→kings",
  ]);
  // Words in a row are one difference.
  assert.deepEqual(differences("he came by night", "he went at noon"), [
    "came by night→went at noon",
  ]);
  assert.deepEqual(differences("any one saw", "anyone saw"), [
    "any one→anyone",
  ]);
});

test("signs, line-end hyphens and note marks are no difference of words", () => {
  for (const [stored, shown] of [
    ["the king's immortal head ; and he", "the king’s immortal head; and he"],
    ["loud- thundering cloud-\ngatherer", "loud-thundering cloudgatherer"],
    ["the heaven- and the earth", "the heaven—and the earth"],
    ["to quake.¹ He spoke", "to quake. He spoke"],
    ["one line and\nanother", "one line\nand another"],
    ["'Tis he", "’Tis he"],
  ] as const) {
    assert.deepEqual(differences(stored, shown), [], shown);
  }
});

test("a word cut at the end of a line is not two words, and a seam must be where the sign is", () => {
  assert.deepEqual(differences("he was now-\nhere", "he was now here"), [
    "now-→now",
  ]);
  assert.deepEqual(differences("he was now-\nhere", "he was nowhere"), []);
  assert.deepEqual(differences("an other's lamp", "another's lamp"), [
    "an other's→another's",
  ]);
  assert.deepEqual(differences("Testus & Testia", "Testus Testia"), ["&→"]);
});

test("the marks of the guide pass, and only for the words they stand for", () => {
  const stored = "Then Probus, lord of all the lamps, spoke";
  assert.deepEqual(differences(stored, "Then Probus [...] spoke"), []);
  assert.deepEqual(differences(stored, "Then Probus ... spoke"), [
    "lord of all the lamps→",
  ]);
  const named = compareShownWords(
    stored,
    "[T]hen [Testus], lord of all the lamps, spoke",
    "en",
  );
  assert.deepEqual(named, {
    differences: [],
    bracketed: [{ stored: "Probus", shown: "[Testus]" }],
  });
  assert.deepEqual(
    differences("Probus's lamp burned", "[Testus]'s lamp burned"),
    [],
  );
  // A bracket stands for its own word and hides no other.
  assert.deepEqual(
    differences(stored, "Then [Testus], lord of all the stars, spoke"),
    ["lamps→stars"],
  );
  // Brackets that the book prints are no change.
  assert.deepEqual(
    compareShownWords("he [and] she", "he [and] she", "en").bracketed,
    [],
  );
});

test("the words behind an omission mark are listed, and no other brackets hide any", () => {
  const stored = "he was not angry";
  for (const mark of ["he was [...] angry", "he was[…]angry"]) {
    assert.deepEqual(compareShownWords(stored, mark, "en"), {
      differences: [],
      bracketed: [{ stored: "not", shown: "[...]" }],
    });
  }
  for (const mark of ["[,]", "[]", "[?]"]) {
    assert.deepEqual(differences(stored, `he was ${mark} angry`), ["not→"]);
  }
  const root = copyOfSample();
  edit(root, SISTERS, showSisters("The Sample Sisters [...] in number"));
  assert.deepEqual(
    findingsOf(run(root), "shown-bracketed", SISTERS).map(
      (finding) => finding.message,
    ),
    [
      'the page leaves out "three", and marks it "[...]": make sure that the sense stays the same without these words',
    ],
  );
});

test("the spelling changes of the content guide pass, every example of its table", () => {
  const guide = readFileSync(join(REPOSITORY, "docs/CONTENT-GUIDE.md"), "utf8");
  const from = guide.indexOf("### 10.1");
  const rows = guide
    .slice(from, guide.indexOf("### 10.2", from))
    .split("\n")
    .filter((line) => /^\| [0-9]+ \|/.test(line))
    .map((line) => line.split("|").map((cell) => cell.trim()));
  assert.equal(rows.length, 14);
  const examples = rows.flatMap((row) =>
    (row[3] ?? "").split(";").flatMap((example) => {
      const [stored, shown] = example
        .replace(/\(.*?\)/g, "")
        .split("→")
        .map((form) => form.trim());
      return stored === undefined || shown === undefined
        ? []
        : [{ row: row[1], stored, shown }];
    }),
  );
  assert.ok(examples.length >= 35, `only ${examples.length} examples`);
  assert.deepEqual(
    examples
      .filter(
        ({ stored, shown }) => differences(stored, shown, "pl").length > 0,
      )
      .map(({ row, stored }) => `${row} ${stored}`),
    // A nasal mark at the end of a word may be another ending ("wola",
    // "wolą"), and an "l" for an "ł" another word ("lata", "łata"): a person
    // looks at them.
    ["9 imie", "9 szczególowo"],
  );
  // The changes belong to one language, and to one direction.
  assert.deepEqual(differences("iego", "jego", "en"), ["iego→jego"]);
  assert.deepEqual(differences("jego", "iego", "pl"), ["jego→iego"]);
  assert.deepEqual(differences("wola", "wolą", "pl"), ["wola→wolą"]);
  assert.deepEqual(differences("moc", "noc", "pl"), ["moc→noc"]);
});

test("a change of spelling that makes another word is not excused", () => {
  for (const [stored, shown] of [
    ["mijał", "miał"], // passed, had
    ["wije", "wie"], // weaves, knows
    ["zjem", "ziem"], // I shall eat, of lands
    ["usnął", "uznał"], // fell asleep, acknowledged
    ["nie raz", "nieraz"], // not once, often
  ] as const) {
    assert.deepEqual(
      differences(stored, shown, "pl"),
      [`${stored}→${shown}`],
      stored,
    );
  }
  // The other way round the guide's row 11 parts the words.
  assert.deepEqual(differences("niedał", "nie dał", "pl"), []);
  // The commonest word of row 3 is one letter long; only a capital is meant.
  assert.deepEqual(differences("J rzekł", "I rzekł", "pl"), []);
  assert.deepEqual(differences("j rzekł", "i rzekł", "pl"), ["j→i"]);
});

// ---------------------------------------------------------------------------
// Names of another pantheon, from the name map

test("a name on record belongs to the god it resembles, and to no other", () => {
  const root = copyOfSample("names");
  // "Imitatia" is on record for English alone.
  const title = "Fidelia, Pallor, Testusowi, Imitatia i zapalenie lampy";
  edit(root, TESTUS, swap("pl: Ponowne zapalenie lampy }", `pl: "${title}" }`));
  assert.equal(
    loadContent(root).gods.get("testian/testus")?.myths?.[0]?.title["pl"],
    title,
  );
  assert.deepEqual(
    run(root, { names: () => RECORDED }).filter(
      (finding) => finding.code === "name-other-pantheon",
    ),
    [],
  );
});

test("other words of a reference to a god are no name of that god", () => {
  const root = copyOfSample("names");
  edit(
    root,
    TESTIA,
    swap(
      "and counts the trials.",
      "and counts the trials for the [[mockish/mockus|Lord]], and the Lord knows.",
    ),
  );
  assert.deepEqual(findingsOf(run(root), "name-other-pantheon", TESTIA), []);
});

test("the title of a work may hold any name, a sentence may not", () => {
  const found = (sentence: string): number => {
    const root = copyOfSample("names");
    edit(
      root,
      SISTERS,
      swap("gdy próba się powiedzie.", `gdy próba się powiedzie, ${sentence}.`),
    );
    return findingsOf(run(root), "name-other-pantheon", SISTERS).length;
  };
  assert.equal(found("jak w *Pieśni Mokus*"), 0);
  assert.equal(found("jak w pieśni Mokus"), 1);
});

test("a relative of another kind does not pass under the name of the other god", () => {
  // A god of the other pantheon, given as a parent: the reference is no excuse.
  const root = copyOfSample("names");
  const parent = (name: string, ref: string) =>
    `relatives:\n  - id: rel-planted\n    kind: parent\n    name: ${name}\n    ref: ${ref}\n    cites:\n      - source: testament\n        work: trials\n        passage: "1"\n        volume: testament-1\n        pages: [1]\n`;
  edit(
    root,
    TESTUS,
    swap("relatives:\n", parent("{ en: Mockus, pl: Mokus }", "mockish/mockus")),
  );
  assert.deepEqual(
    findingsOf(run(root), "name-other-pantheon", TESTUS).map(
      (finding) => finding.path,
    ),
    ["relatives[0].name.en", "relatives[0].name.pl"],
  );
});

test("a relative under the name of the other pantheon's god does not make it a name of its own", () => {
  // The relative has no page, so its name is known only as this page prints
  // it; and this page prints the wrong one.
  const root = copyOfSample("names");
  edit(
    root,
    TESTUS,
    swap(
      "relatives:\n",
      'relatives:\n  - id: rel-planted\n    kind: parent\n    name: { en: Mockus, pl: Absentus }\n    ref: absentus\n    cites:\n      - source: testament\n        work: trials\n        passage: "1"\n        volume: testament-1\n        pages: [1]\n',
    ),
  );
  assert.deepEqual(
    findingsOf(run(root), "name-other-pantheon", TESTUS).map(
      (finding) => finding.path,
    ),
    ["relatives[0].name.en"],
  );
});

test("a god whose page is not translated yet has the name that other pages print", () => {
  // The page of Testia is English only; the page of Mockus prints her Polish
  // name in the relation that pairs the two.
  const root = copyOfSample("names");
  assert.equal(
    loadContent(root).gods.get("testian/testia")?.name["pl"],
    undefined,
  );
  edit(root, MOCKUS, swap("pl: Mokus jest", "pl: Mokus, czyli Testia, jest"));
  assert.deepEqual(
    findingsOf(run(root), "name-other-pantheon", MOCKUS).map(
      (finding) => finding.path,
    ),
    ["summary[0].text.pl"],
  );
});

test("another spelling that both gods have is a name of either", () => {
  // Both pages list "Lampus". On the page of Testia it is her own; where the
  // list of a page also holds the other god's main name, it holds what books
  // print, and is no excuse.
  const spellings = (...names: string[]) =>
    `otherNames:\n${names.map((name) => `  - text: ${name}\n    lang: en\n`).join("")}`;
  const found = (...own: string[]): string[] => {
    const root = copyOfSample("names");
    edit(root, MOCKUS, (text) =>
      text.replace("otherNames:\n", spellings("Lampus")),
    );
    edit(
      root,
      TESTIA,
      swap(
        "name:\n  en: Testia\n",
        `name:\n  en: Testia\n${spellings(...own)}`,
      ),
    );
    edit(root, TESTIA, swap("otherNames, symbols, myths", "symbols, myths"));
    edit(
      root,
      TESTIA,
      swap("and counts the trials.", "and counts the trials as Lampus."),
    );
    return findingsOf(run(root), "name-other-pantheon", TESTIA).map(
      (finding) => finding.path,
    );
  };
  assert.deepEqual(found("Lampus"), []);
  assert.deepEqual(found("Somnia"), ["summary[0].text.en"]);
  assert.deepEqual(found("Lampus", "Mockus"), ["summary[0].text.en"]);
});

test("a page's list of what books print is not held against the other god's page", () => {
  // Testia's list holds the main name of Mockus and "Lampus": the second may
  // be a name of Mockus as well, so his page may use it.
  const found = (...listed: string[]): number => {
    const root = copyOfSample("names");
    edit(
      root,
      TESTIA,
      swap(
        "name:\n  en: Testia\n",
        `name:\n  en: Testia\notherNames:\n${listed.map((name) => `  - text: ${name}\n    lang: en\n`).join("")}`,
      ),
    );
    edit(root, TESTIA, swap("otherNames, symbols, myths", "symbols, myths"));
    edit(root, MOCKUS, (text) =>
      text.replace("en: Mockus is a god", "en: Mockus, or Lampus, is a god"),
    );
    return findingsOf(run(root), "name-other-pantheon", MOCKUS).length;
  };
  assert.equal(found("Mockus", "Lampus"), 0);
  assert.equal(found("Lampus"), 1);
});

test("a name declines like a recorded name that is one letter apart", () => {
  const family = {
    gods: [],
    languages: [],
    stem: "Tews",
    endings: ["", "a", "owi"],
  };
  assert.deepEqual(declinedLike("Teus", family), ["Teus", "Teusa", "Teusowi"]);
  assert.deepEqual(declinedLike("Other", family), []);
});

test("the name map of the repository, and a root without one", () => {
  assert.equal(godNamesFromRoot(SAMPLE), null);
  const names = godNamesFromRoot(REPOSITORY);
  assert.ok(names !== null);
  const forms = names.families
    .filter((family) => family.languages.includes("pl"))
    .flatMap((family) => family.endings.map((end) => family.stem + end));
  assert.ok(forms.includes("Minerwę"));
  // By-names, doubtful forms and phrases are not taken.
  assert.ok(!forms.includes("Saturnid") && !forms.includes("Ateny"));
  assert.ok(!forms.some((form) => form.includes(" ")));
});

test("on the page of Zeus: the planted errors are found, and nothing else", () => {
  const root = mkdtempSync(join(tmpdir(), "content-rules-test-"));
  temporary.push(root);
  const file = "content/gods/greek/zeus.yaml";
  // With the images: the page may name one.
  const parts = ["content/data", "content/images", "docs/SOURCES.md", file];
  for (const part of parts) {
    cpSync(join(REPOSITORY, part), join(root, part), { recursive: true });
  }
  const library = libraryFromRoot(REPOSITORY);
  const names = () => godNamesFromRoot(REPOSITORY);
  const found = (): string[] =>
    run(root, { library, names })
      .filter(
        (finding) =>
          finding.file === file &&
          ["shown-differs", "name-other-pantheon"].includes(finding.code),
      )
      .map((finding) => finding.message.split(" (")[0] ?? "");
  assert.deepEqual(found(), []);
  edit(
    root,
    file,
    swap(
      "en: Zeus himself gives birth to Athena",
      "en: Zeus himself gives birth to Minerva",
    ),
  );
  edit(root, file, swap("urodzić [[athena|Atenę]]", "urodzić Minerwę"));
  edit(
    root,
    file,
    swap(
      "              en: {}\n              pl:\n                text: I królował",
      "              en:\n                text: And he was reigning in heaven, himself holding the lightning and glowing thunderbolt, when he had overcome by guile his father Cronos\n              pl:\n                text: I królował",
    ),
  );
  assert.deepEqual(found(), [
    'the page shows "guile" where the stored text has "might"',
    '"Minerwę" is a name of "roman/minerva", a god of another pantheon than this page',
    '"Minerva" is a name of "roman/minerva", a god of another pantheon than this page',
  ]);
});

test("the name rule never fails the check", () => {
  assert.equal(severityOf("name-other-pantheon", "draft"), "warning");
  assert.equal(severityOf("name-other-pantheon", "release"), "warning");
});

test("a page that names a glossary entry as a symbol refers to it", () => {
  const root = copyOfSample();
  const approvedWith = (): string[] =>
    run(root)
      .filter((finding) => finding.code === "approval-with")
      .map((finding) => finding.path);
  edit(
    root,
    MOUNTAIN,
    swap(
      `${MOUNTAIN_APPROVED_END}\n    with: testian/testus`,
      `${MOUNTAIN_APPROVED_END}\n    with: testian/sample-sisters`,
    ),
  );
  assert.deepEqual(approvedWith(), ["approvals.en.with"]);
  edit(root, SISTERS, (text) =>
    text.replace("domains, symbols, myths", "domains, myths").replace(
      "\nsummary:\n",
      `
symbols:
  - id: hill
    name: { en: Mock Mountain, pl: Góra Atrap }
    ref: glossary:mock-mountain
    cites:
      - source: testament
        work: trials
        passage: "1"
        volume: testament-1
        pages: [1]

summary:
`,
    ),
  );
  assert.deepEqual(approvedWith(), []);
});
