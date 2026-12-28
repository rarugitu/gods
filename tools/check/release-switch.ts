// The check of the release switch and of the draft preview: it builds a
// fixture site in every state and proves on the files what each state holds.
//
//   node tools/check/release-switch.ts
//
// The fixture is tests/fixtures/site-content/ (invented gods; its approvals
// are test data). The builds go to folders of their own under dist-check/,
// never to dist/:
//
//   unreleased   public build, released: false   the "coming soon" site alone
//   released     public build, released: true    approved pages only
//   intro-only   public build, released: true, of the fixture with an
//                approved introduction to a pantheon that has no public page
//   sources-unapproved   the same, but the page of the sources is approved in
//                English only: it is not there, and nothing leads to it
//   family       public build, released: true, of the fixture with a kind of
//                union and a list of people nobody has approved: there is a
//                family tree, and no word of that list is in it
//   family-draft the draft build of the same: there the tree shows them
//   draft        draft build of the fixture with one stale approval laid
//                over it, and that page of the sources: every page, the
//                banner exactly on the drafts
//
// and builds that must FAIL: a public build of content with a stale
// approval, one of content approved by the checks whose translation no
// checker has read as it is, one of a page approved by the checks that lacks
// a part of the template, and one of content with a format problem.
//
// What is expected of the fixture is written out below, page by page and
// word by word, and not worked out by the code of the site. On top of that
// the generic rules of tools/check/built-site.ts run on the same builds (the
// ones that guard `dist/` in tools/check/public-build.ts), with the link
// check and the outside-requests check.

import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import {
  allFiles,
  fingerprint,
  loadContent,
  textFingerprint,
} from "../lib/content.ts";
import { SearchIndexSchema } from "../lib/search-index.ts";
import {
  BUILD_ENV,
  joinBase,
  loadLanguages,
  loadSiteConfig,
  resolveBuild,
} from "../lib/site.ts";
import {
  checkComingSoon,
  checkReleased,
  draftMarksOf,
  formatBuiltProblem,
  releasedFiles,
  searchableTexts,
} from "./built-site.ts";
import type { BuiltProblem, Haystack } from "./built-site.ts";
import { formatProblem as formatLinkProblem, listFiles } from "./files.ts";
import { decodeCharacterReferences, scanHtml } from "./html.ts";
import { checkLinks } from "./links.ts";
import { checkOutsideRequests } from "./outside-requests.ts";
import { publicCheckOptions } from "./public-build.ts";
import { checkReportLinks } from "./report-links.ts";
import { checkSourcesPage, diedWords } from "./sources-page.ts";

export const FIXTURE = "tests/fixtures/site-content";
export const STALE_OVERLAY = "tests/fixtures/site-content-stale";
export const INTRO_OVERLAY = "tests/fixtures/site-content-intro-only";
export const FAMILY_OVERLAY = "tests/fixtures/site-content-family";
/** Where the builds of this check go. The browser tests open `draft`. */
export const OUT = "dist-check";

// ---------------------------------------------------------------------------
// What the fixture must give. See tests/fixtures/README.md for why.

const FRAME = ["404.html", "index.html"];

function inLanguages(pages: readonly string[]): string[] {
  return ["en", "pl"].flatMap((lang) =>
    pages.map((page) => `${lang}/${page}index.html`),
  );
}

const UNRELEASED_PAGES = [...FRAME, ...inLanguages([""])].sort();

const RELEASED_PAGES = [
  ...FRAME,
  ...inLanguages([
    "",
    "about/",
    "glossary/",
    "gods/",
    "compare/",
    "quiz/",
    "quiz/testian/",
    "search/",
    "sources/",
    "testian/",
    "testian/sample-sisters/",
    "testian/testus/",
  ]),
].sort();
/** The index of the search, one per language. */
const INDEXES = ["search/en.json", "search/pl.json"];
/** What the search of the released site finds, in each language. */
const RELEASED_FINDS = [
  "testian/testus/",
  "testian/sample-sisters/",
  "testian/",
  "glossary/#mock-mountain",
  "about/",
];
/** The versions of a file 1000 px wide. The stored file is not among them. */
const RELEASED_IMAGES = [
  "images/testus-statue.1000.webp",
  "images/testus-statue.480.webp",
  "images/testus-statue.960.webp",
];

const DRAFT_PAGES = [
  ...FRAME,
  ...inLanguages([
    "",
    "about/",
    "method/",
    "glossary/",
    "gods/",
    "compare/",
    "quiz/",
    "quiz/testian/",
    "quiz/mixed/",
    "search/",
    "sources/",
    "testian/",
    "mockish/",
    "samplic/",
    "testian/sample-sisters/",
    "testian/testus/",
    "mockish/testus/",
    "mockish/umbra/",
  ]),
  // An English draft that is not translated has no Polish page.
  "en/testian/testia/index.html",
  "preview/en/index.html",
  "preview/pl/index.html",
].sort();
const DRAFT_IMAGES = [
  "images/testia-lamp.svg",
  ...RELEASED_IMAGES,
  "images/umbra-shade.480.webp",
  "images/umbra-shade.600.webp",
];

/**
 * The pages of the draft build that carry the banner, each with what the
 * banner must say is missing, as `<language>:<state>`. Every other page of
 * the draft build must carry none.
 */
const DRAFT_BANNERS: Readonly<Record<string, readonly string[]>> = {
  // The English text changed after its approval; the page is then not ready
  // in Polish either.
  "en/testian/sample-sisters/index.html": ["en:stale"],
  "pl/testian/sample-sisters/index.html": ["en:stale"],
  // Not approved, not translated; its image is not approved in any language.
  "en/testian/testia/index.html": [
    "en:unapproved",
    "en:unapproved",
    "pl:unapproved",
    "pl:unwritten",
  ],
  // Approved in English only.
  "en/mockish/testus/index.html": ["pl:unapproved"],
  "pl/mockish/testus/index.html": ["pl:unapproved"],
  // A quiz that is approved in English only.
  "en/quiz/mixed/index.html": ["pl:unapproved"],
  "pl/quiz/mixed/index.html": ["pl:unapproved"],
  // Approved in every language, but its image is not.
  "en/mockish/umbra/index.html": ["en:unapproved", "pl:unapproved"],
  "pl/mockish/umbra/index.html": ["en:unapproved", "pl:unapproved"],
  // One entry approved in English only, one not approved.
  "en/glossary/index.html": ["en:unapproved", "pl:unapproved", "pl:unapproved"],
  "pl/glossary/index.html": ["en:unapproved", "pl:unapproved", "pl:unapproved"],
  // The page at a missing address says the words of the content, a draft.
  "404.html": ["en:unapproved", "pl:unapproved"],
  "en/method/index.html": ["en:unapproved", "pl:unapproved"],
  "pl/method/index.html": ["en:unapproved", "pl:unapproved"],
  // The introduction of the pantheon is not approved.
  "en/testian/index.html": ["en:unapproved", "pl:unapproved"],
  "pl/testian/index.html": ["en:unapproved", "pl:unapproved"],
  // The page of the sources, approved in English only (`englishSourcesOnly`).
  "en/sources/index.html": ["pl:unapproved"],
  "pl/sources/index.html": ["pl:unapproved"],
};

/** A text inside the image files of the fixture. No built file may hold it. */
const INSIDE_IMAGES = "a note inside the image file";

/** Words of fixture files that are NOT public. None may be in the released build. */
const NEVER_RELEASED = [
  // mockish/umbra: approved, but its image is not
  "Umbra is the Mockish god of shade",
  "Umbra jest atrapowym bogiem cienia",
  "A grey figure stands in the shade",
  "umbra-shade",
  // mockish/testus: approved in English only
  "The Mockish people call the god of the Testians",
  "Lud atrap nazywa boga Testyjczyków",
  // testian/testia: an English draft, with its AI image
  "Testia is the sister of",
  "A woman counts on her fingers",
  "testia-lamp",
  // glossary entries: not approved, and approved in English only
  "The Spark Jar is the jar",
  "Słój Iskier to słój",
  "The Count Stone is the stone",
  "Kamień Rachuby to kamień",
  // quiz:mixed: approved in English only
  "Which people call their own god by the name",
  "Który lud nazywa swojego boga",
  "The two peoples have one name for two gods",
  "Dwa ludy mają jedno imię dla dwóch bogów",
  "The Samplic people",
  // plain pages that are not approved
  "A draft page such as this one",
  "Strona robocza, taka jak ta",
  "The Testians told of sample gods",
  "Testyjczycy opowiadali o bogach prób",
  "The fixture has no page at this address",
  // what no page shows: a flag, a verdict's note, the prompt of an AI image
  "Is the present tense acceptable here?",
  "not that she still does",
  "A woman counting beside a lamp",
  // inside the image files, that of a public page included
  INSIDE_IMAGES,
];

/** Words of every fixture file. None may be in the unreleased build. */
const NEVER_UNRELEASED = [
  ...NEVER_RELEASED,
  "Testus",
  "Testia",
  "Sample Sisters",
  "Siostry Próbki",
  "Mock Mountain",
  "Góra Atrap",
  "sample gods",
  "testus-statue",
  "Fixture Workshop",
  "About this fixture",
];

/** Words the released build must show, with the page they are on. */
const RELEASED_SHOWS: readonly (readonly [string, string])[] = [
  ["en/testian/testus/index.html", "Testus is the first of the sample gods"],
  ["pl/testian/testus/index.html", "Testus jest pierwszym z bogów prób"],
  [
    "en/testian/sample-sisters/index.html",
    "The Sample Sisters are three, and they sing when a trial passes.",
  ],
  ["en/glossary/index.html", "The Mock Mountain is where"],
  ["pl/glossary/index.html", "Góra Atrap to miejsce"],
  // A quiz with its answers, for a reader without scripts too.
  ["en/quiz/testian/index.html", "What does Testus carry in his hand?"],
  ["en/quiz/testian/index.html", "The mountain is the place of the lamp."],
  ["pl/quiz/testian/index.html", "Co Testus trzyma w dłoni?"],
  ["en/quiz/index.html", "Testian mythology"],
  ["en/about/index.html", "Every sentence here is invented for the tests"],
  [
    "en/index.html",
    "This site is a test fixture about gods that do not exist.",
  ],
  ["en/testian/index.html", "Sample Sisters"],
  ["en/sources/index.html", "Handbook of Invented Gods"],
  ["pl/sources/index.html", "Każde zdanie próbki opiera się na jednej"],
  // Its page in the content is a draft: the interface texts stand in for it.
  ["404.html", "There is no page at this address."],
];

/**
 * Sentences of public pages that name something that is not public. In the
 * released build each must stand in the HTML as one unbroken run of text:
 * the name is there, and it is not a link.
 */
const PLAIN_NAMES: readonly (readonly [string, string])[] = [
  // testian/testia is a draft
  [
    "en/testian/testus/index.html",
    ", and his sister Testia counts the trials.",
  ],
  ["pl/testian/testus/index.html", ", a jego siostra Testia liczy próby."],
  ["en/quiz/testian/index.html", "a later handbook names Testia instead."],
  // mockish/testus is approved in English only
  ["en/testian/testus/index.html", "see the Mockish Testus."],
  ["pl/testian/testus/index.html", "zobacz Testusa atrapowego."],
  // glossary:spark-jar is not approved
  ["en/testian/testus/index.html", "which is kept in the Spark Jar."],
  // testian/nulla does not exist
  ["en/testian/testus/index.html", "makes Nulla his mother."],
  // page:method is not approved
  ["en/index.html", "The checks are described in the note on method."],
];

/** Parts of addresses of what is not public. No link of the released build may hold one. */
const NEVER_LINKED = [
  "/testian/testia/",
  "/mockish/",
  "/samplic/",
  "/method/",
  "/quiz/mixed/",
  // With the language: Polona's own addresses hold "/preview/" too.
  "/preview/en/",
  "/preview/pl/",
  "#spark-jar",
  "#count-stone",
  "testia-lamp",
  "umbra-shade",
];

/**
 * The fixture with the introduction of tests/fixtures/site-content-intro-only
 * laid over it: the Mockish pantheon then has a public introduction and no
 * public page. Its page shows the introduction and nothing of the list.
 */
const INTRO_ONLY_PAGES = [
  ...RELEASED_PAGES,
  ...inLanguages(["mockish/"]),
].sort();
const INTRO_ONLY_SHOWS: readonly (readonly [string, string])[] = [
  [
    "en/mockish/index.html",
    "An approved introduction to a pantheon none of whose pages is ready.",
  ],
  ["pl/mockish/index.html", "Zatwierdzony wstęp do panteonu"],
  // An approved "not found" page says its own words, in every language, and
  // its references lead to the pages the site makes itself.
  ["404.html", "Approved page not found"],
  ["404.html", "Zatwierdzona próbka nie ma tu strony"],
];
const INTRO_ONLY_LINKS = [
  "/en/sources/",
  "/en/glossary/",
  "/pl/sources/",
  "/pl/glossary/",
];
/**
 * The fixture with tests/fixtures/site-content-family laid over it: the page
 * of Testus tells of a parent, so there is a family tree. The list of people
 * is not approved; it alone tells who the father of Nulla is.
 */
const FAMILY_PAGES = [
  ...RELEASED_PAGES,
  ...inLanguages(["testian/family-tree/"]),
].sort();
const FAMILY_TREE = "testian/family-tree/index.html";
const UNSEEN_PEOPLE = [
  "The Unseen Elder",
  "Niewidziany Starzec",
  "An invented reason that no page of the site may print",
];
/** Texts of the page of the sources that stand nowhere else in the fixture. */
const SOURCES_WORDS = [
  "They are listed because of the invented limits",
  "Są na liście ze względu na zmyślone granice",
  "This basis has words of its own",
  "A note on titles",
];
/** The heading of the list and the words the draft preview has for an empty one. */
const EMPTY_LIST_WORDS = [
  "Mockish gods",
  "Bogowie atrapowi",
  "Not filled in yet",
  "Jeszcze nieuzupełnione",
];

// ---------------------------------------------------------------------------
// Building

interface Build {
  readonly name: string;
  readonly directory: string;
  readonly status: number | null;
  readonly output: string;
}

/**
 * Runs `astro build` into a folder of its own. `settings` are the three
 * variables a build reads (tools/lib/site.ts, BUILD_ENV); a variable that is
 * not given is unset, whatever the shell of the caller holds.
 */
function build(
  name: string,
  settings: { mode?: string; released?: string; contentRoot: string },
): Build {
  const directory = join(OUT, name);
  rmSync(directory, { recursive: true, force: true });
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ASTRO_TELEMETRY_DISABLED: "1",
  };
  for (const variable of Object.values(BUILD_ENV)) delete env[variable];
  if (settings.mode !== undefined) env[BUILD_ENV.mode] = settings.mode;
  if (settings.released !== undefined) {
    env[BUILD_ENV.released] = settings.released;
  }
  env[BUILD_ENV.contentRoot] = settings.contentRoot;
  const result = spawnSync(
    process.execPath,
    [
      join("node_modules", "astro", "bin", "astro.mjs"),
      "build",
      "--outDir",
      directory,
    ],
    { env, encoding: "utf8" },
  );
  return {
    name,
    directory,
    status: result.status,
    output: `${result.stdout}\n${result.stderr}`,
  };
}

/** A copy of the fixture root with other files laid over it or changed. */
function fixtureCopy(name: string, change: (root: string) => void): string {
  const root = join(OUT, "roots", name);
  rmSync(root, { recursive: true, force: true });
  mkdirSync(join(OUT, "roots"), { recursive: true });
  cpSync(FIXTURE, root, { recursive: true });
  change(root);
  return root;
}

/** Takes the Polish approval of the page of the sources out of a copy. */
function englishSourcesOnly(root: string): void {
  const path = join(root, "content", "data", "sources-page.yaml");
  const text = readFileSync(path, "utf8");
  const changed = text.replace(
    /(\napprovals:\n {2}en:\n(?: {4}.*\n)+) {2}pl:\n(?: {4}.*\n)+/,
    "$1",
  );
  if (changed === text) throw new Error(`nothing to take out of ${path}`);
  writeFileSync(path, changed);
}

// ---------------------------------------------------------------------------
// Checking

class Findings {
  readonly lines: string[] = [];
  private proven = 0;

  /** Records a group of checks: nothing found means the statement is proven. */
  group(statement: string, problems: readonly string[]): void {
    if (problems.length === 0) {
      this.proven += 1;
      console.log(`  ok    ${statement}`);
      return;
    }
    console.log(`  FAIL  ${statement}`);
    for (const problem of problems) {
      console.log(`          ${problem}`);
      this.lines.push(`${statement}: ${problem}`);
    }
  }

  get count(): number {
    return this.proven;
  }
}

function sameList(
  what: string,
  actual: readonly string[],
  expected: readonly string[],
): string[] {
  const problems: string[] = [];
  for (const item of actual) {
    if (!expected.includes(item))
      problems.push(`${what} not expected: ${item}`);
  }
  for (const item of expected) {
    if (!actual.includes(item)) problems.push(`${what} missing: ${item}`);
  }
  return problems;
}

function filesOf(directory: string): {
  pages: string[];
  images: string[];
  indexes: string[];
} {
  const files = listFiles(directory);
  return {
    pages: files.filter((file) => file.endsWith(".html")),
    images: files.filter((file) => file.startsWith("images/")),
    indexes: files.filter((file) => file.endsWith(".json")),
  };
}

/** The addresses in the index of a language. */
function searchedIn(directory: string, lang: string): string[] {
  const path = join(directory, "search", `${lang}.json`);
  if (!existsSync(path)) return [];
  return SearchIndexSchema.parse(JSON.parse(readFileSync(path, "utf8"))).map(
    (entry) => entry.path,
  );
}

/** The characters of a text to search in. */
const charactersOf = (text: string | Haystack): string =>
  typeof text === "string" ? text : text.text;

/** The files of a build that hold one of the words, as `file: "words"`. */
function filesWith(directory: string, words: readonly string[]): string[] {
  const found: string[] = [];
  for (const file of listFiles(directory)) {
    const texts = [
      file,
      ...searchableTexts(file, readFileSync(join(directory, file), "utf8")),
    ];
    for (const word of words) {
      if (texts.some((text) => charactersOf(text).includes(word))) {
        found.push(`${directory}/${file} holds ${JSON.stringify(word)}`);
      }
    }
  }
  return found;
}

function builtProblems(
  directory: string,
  problems: readonly BuiltProblem[],
): string[] {
  return problems.map((problem) => formatBuiltProblem(directory, problem));
}

/** The link check and the outside-requests check on one build. */
function linksAndRequests(directory: string): string[] {
  const config = loadSiteConfig();
  return [
    ...checkLinks({ directory, site: config.site, base: config.base }).problems,
    ...checkOutsideRequests({ directory, site: config.site }).problems,
  ].map((problem) =>
    formatLinkProblem(directory, problem).replace(/\n\s+/g, " | "),
  );
}

/** What tools/check/report-links.ts finds on one build. */
function reportLinks(directory: string): string[] {
  return checkReportLinks({
    directory,
    config: loadSiteConfig(),
    languages: loadLanguages(FIXTURE),
  }).problems.map((problem) =>
    formatLinkProblem(directory, problem).replace(/\n\s+/g, " | "),
  );
}

function built(build: Build): string[] {
  return build.status === 0
    ? []
    : [
        `the build "${build.name}" failed (exit ${String(build.status)}):\n${build.output.trim().split("\n").slice(-15).join("\n")}`,
      ];
}

async function main(): Promise<number> {
  const findings = new Findings();
  const config = loadSiteConfig();
  rmSync(OUT, { recursive: true, force: true });

  // The settings this check builds with are what the site would read.
  const plain = resolveBuild({ released: false, env: {}, dev: false });
  findings.group(
    "without NUMINA_BUILD a build is the public build, never the draft",
    plain.mode === "public" && plain.state === "coming-soon"
      ? []
      : [`resolveBuild gave ${plain.mode} / ${plain.state}`],
  );

  const model = loadContent(FIXTURE);
  findings.group(
    "the fixture passes the format check",
    model.problems.map((problem) => `${problem.file}: ${problem.message}`),
  );
  const options = publicCheckOptions(model);
  const stored = join(FIXTURE, "content", "images");
  findings.group(
    "the large images of the fixture have a text inside, which a build must drop",
    sameList(
      "file with that text",
      filesWith(stored, [INSIDE_IMAGES]).map(
        (line) => line.split(" ")[0] ?? "",
      ),
      [`${stored}/testus-statue.png`, `${stored}/umbra-shade.png`],
    ),
  );

  // (a) The public build before the release.
  console.log('\nPublic build, released: false ("coming soon")');
  const unreleased = build("unreleased", {
    released: "false",
    contentRoot: FIXTURE,
  });
  findings.group("it builds", built(unreleased));
  if (unreleased.status === 0) {
    const files = filesOf(unreleased.directory);
    findings.group(
      'its pages are the "coming soon" set, and it has no image and no index of a search',
      [
        ...sameList("page", files.pages, UNRELEASED_PAGES),
        ...sameList("image", files.images, []),
        ...sameList("index", files.indexes, []),
      ],
    );
    findings.group(
      "no file of it holds a word of the fixture's content",
      filesWith(unreleased.directory, NEVER_UNRELEASED),
    );
    const result = checkComingSoon(unreleased.directory, model, options);
    findings.group(
      `the generic rules hold (${result.needles} texts of the content looked for in every file)`,
      [
        ...builtProblems(unreleased.directory, result.problems),
        ...(result.needles < 100
          ? [
              `only ${result.needles} texts were looked for: the fixture gives more`,
            ]
          : []),
      ],
    );
    findings.group(
      "its links are whole and it loads nothing from outside",
      linksAndRequests(unreleased.directory),
    );
    findings.group(
      "no page of it has a link that reports an error",
      filesWith(unreleased.directory, [config.issues]),
    );
  }

  // (b) The public build after the release.
  console.log("\nPublic build, released: true");
  const released = build("released", {
    released: "true",
    contentRoot: FIXTURE,
  });
  findings.group("it builds", built(released));
  if (released.status === 0) {
    const directory = released.directory;
    const files = filesOf(directory);
    findings.group(
      "its pages are exactly the pages approved in every language, in every language",
      [
        ...sameList("page", files.pages, RELEASED_PAGES),
        ...sameList("image", files.images, RELEASED_IMAGES),
        ...sameList("index", files.indexes, INDEXES),
      ],
    );
    findings.group(
      "its search finds exactly the approved pages and entries",
      ["en", "pl"].flatMap((lang) =>
        sameList(
          "address in the index",
          searchedIn(directory, lang),
          RELEASED_FINDS.map((path) => `/${lang}/${path}`),
        ),
      ),
    );
    const generic = await releasedFiles(model);
    findings.group("the generic rule names the same pages and images", [
      ...sameList("page", generic.pages, RELEASED_PAGES),
      ...sameList("image", [...generic.images.keys()], RELEASED_IMAGES),
    ]);
    findings.group(
      "no file of it holds a word of a page, entry or image that is not public",
      filesWith(directory, NEVER_RELEASED),
    );
    findings.group(
      "it shows the approved pages",
      RELEASED_SHOWS.filter(([file, words]) => {
        const path = join(directory, file);
        return (
          !existsSync(path) ||
          !searchableTexts(file, readFileSync(path, "utf8")).some((text) =>
            charactersOf(text).includes(words),
          )
        );
      }).map(
        ([file, words]) =>
          `${directory}/${file} lacks ${JSON.stringify(words)}`,
      ),
    );
    findings.group(
      "a name of something that is not public is plain text, not a link",
      PLAIN_NAMES.filter(([file, words]) => {
        const path = join(directory, file);
        // With the tags left in: a link inside the words would break the run.
        // A no-break space (src/lib/short-words.ts) counts as a space, as in
        // every check that compares texts.
        return (
          !existsSync(path) ||
          !decodeCharacterReferences(readFileSync(path, "utf8"))
            .replace(/\s+/g, " ")
            .includes(words)
        );
      }).map(
        ([file, words]) =>
          `${directory}/${file} does not hold ${JSON.stringify(words)} as one run of plain text`,
      ),
    );
    const linked: string[] = [];
    for (const file of files.pages) {
      for (const element of scanHtml(
        readFileSync(join(directory, file), "utf8"),
      )) {
        for (const name of ["href", "src", "srcset"]) {
          const value = element.attributes.get(name) ?? "";
          for (const part of NEVER_LINKED) {
            if (value.includes(part)) {
              linked.push(
                `${directory}/${file}:${element.line} links to ${value}`,
              );
            }
          }
        }
      }
    }
    const glossaryLink = joinBase(config.base, "/en/glossary/#mock-mountain");
    if (
      !readFileSync(
        join(directory, "en/testian/testus/index.html"),
        "utf8",
      ).includes(`href="${glossaryLink}"`)
    ) {
      linked.push(
        `${directory}/en/testian/testus/index.html has no link to the public entry ${glossaryLink}`,
      );
    }
    findings.group(
      "no link leads to anything that is not public, and a public entry is linked",
      linked,
    );
    const result = await checkReleased(directory, model, options);
    findings.group(
      `the generic rules hold: no draft banner, no "noindex", no text of a file that is not public (${result.needles} looked for)`,
      [
        ...builtProblems(directory, result.problems),
        ...(result.needles < 20
          ? [
              `only ${result.needles} texts were looked for: the fixture gives more`,
            ]
          : []),
      ],
    );
    findings.group(
      "its links are whole and it loads nothing from outside",
      linksAndRequests(directory),
    );
    findings.group(
      "every page has the link that reports an error, with its own address and language",
      reportLinks(directory),
    );
    findings.group(
      "its page of the sources agrees with the list of the fixture",
      checkSourcesPage(directory, { model, died: diedWords(model) }),
    );
  }

  // (b2) After the release, a pantheon whose introduction alone is public.
  console.log(
    "\nPublic build, released: true, of a pantheon with an introduction and no public page",
  );
  const introRoot = fixtureCopy("intro-only", (root) => {
    cpSync(INTRO_OVERLAY, root, { recursive: true });
  });
  const introOnly = build("intro-only", {
    released: "true",
    contentRoot: introRoot,
  });
  findings.group("it builds", built(introOnly));
  if (introOnly.status === 0) {
    const directory = introOnly.directory;
    const introModel = loadContent(introRoot);
    findings.group("the pantheon has its page, with the introduction", [
      ...sameList("page", filesOf(directory).pages, INTRO_ONLY_PAGES),
      ...INTRO_ONLY_SHOWS.filter(([file, words]) => {
        const path = join(directory, file);
        return (
          !existsSync(path) ||
          !searchableTexts(file, readFileSync(path, "utf8")).some((text) =>
            charactersOf(text).includes(words),
          )
        );
      }).map(
        ([file, words]) =>
          `${directory}/${file} lacks ${JSON.stringify(words)}`,
      ),
    ]);
    findings.group(
      "a public page has no empty list, and no words of the draft preview for one",
      filesWith(directory, EMPTY_LIST_WORDS),
    );
    findings.group(
      "the generic rules hold",
      builtProblems(
        directory,
        (
          await checkReleased(
            directory,
            introModel,
            publicCheckOptions(introModel),
          )
        ).problems,
      ),
    );
    findings.group(
      "its links are whole and it loads nothing from outside",
      linksAndRequests(directory),
    );
    findings.group(
      "every page has the link that reports an error, with its own address and language",
      reportLinks(directory),
    );
    const notFound = scanHtml(
      readFileSync(join(directory, "404.html"), "utf8"),
    ).map((element) => element.attributes.get("href"));
    findings.group(
      "the approved words of the page at a missing address link to the sources and the glossary",
      INTRO_ONLY_LINKS.filter(
        (path) => !notFound.includes(joinBase(config.base, path)),
      ).map((path) => `${directory}/404.html has no link to ${path}`),
    );
  }

  // (b2) After the release, with a family tree and an unapproved list of the
  // people without a page.
  console.log(
    "\nPublic build, released: true, with a family tree and a list of people nobody has approved",
  );
  const familyRoot = fixtureCopy("family", (root) => {
    cpSync(FAMILY_OVERLAY, root, { recursive: true });
  });
  const familyModel = loadContent(familyRoot);
  const family = build("family", {
    released: "true",
    contentRoot: familyRoot,
  });
  findings.group("it builds", built(family));
  if (family.status === 0) {
    const directory = family.directory;
    findings.group("the family tree is there, and names who the page names", [
      ...sameList("page", filesOf(directory).pages, FAMILY_PAGES),
      ...["en", "pl"]
        .map((lang) => join(directory, lang, FAMILY_TREE))
        .filter(
          (path) =>
            !existsSync(path) || !readFileSync(path, "utf8").includes("Nulla"),
        )
        .map((path) => `${path} does not name Nulla`),
    ]);
    findings.group(
      "no word of the unapproved list of people is in it",
      filesWith(directory, UNSEEN_PEOPLE),
    );
    findings.group("the generic rules hold", [
      ...builtProblems(
        directory,
        (
          await checkReleased(
            directory,
            familyModel,
            publicCheckOptions(familyModel),
          )
        ).problems,
      ),
      ...linksAndRequests(directory),
    ]);
  }
  const familyDraft = build("family-draft", {
    mode: "draft",
    contentRoot: familyRoot,
  });
  findings.group("the draft build shows them in the tree, as a draft", [
    ...built(familyDraft),
    ...(familyDraft.status === 0
      ? (
          [
            ["en", "The Unseen Elder"],
            ["pl", "Niewidziany Starzec"],
          ] as const
        ).flatMap(([lang, words]) => {
          const path = join(familyDraft.directory, lang, FAMILY_TREE);
          const source = existsSync(path) ? readFileSync(path, "utf8") : "";
          return [
            ...(source.includes(words) ? [] : [`${path} lacks "${words}"`]),
            ...(draftMarksOf(source).banner
              ? []
              : [`${path} carries no draft banner`]),
          ];
        })
      : []),
  ]);

  // (b3) After the release, with a page of the sources that is not approved
  // in every language: its texts are like those of any other page.
  console.log(
    "\nPublic build, released: true, whose page of the sources is approved in English only",
  );
  const sourcesRoot = fixtureCopy("sources-unapproved", (root) => {
    cpSync(INTRO_OVERLAY, root, { recursive: true });
    englishSourcesOnly(root);
  });
  const noSources = build("sources-unapproved", {
    released: "true",
    contentRoot: sourcesRoot,
  });
  findings.group("it builds", built(noSources));
  const sourcesModel = loadContent(sourcesRoot);
  if (noSources.status === 0) {
    const directory = noSources.directory;
    findings.group("it has every other page, and not that one", [
      ...sameList(
        "page",
        filesOf(directory).pages,
        INTRO_ONLY_PAGES.filter((page) => !page.includes("/sources/")),
      ),
      ...filesWith(directory, SOURCES_WORDS),
    ]);
    findings.group(
      "nothing leads to it: no link in the footer, on the start page or in a text",
      filesOf(directory).pages.flatMap((file) =>
        scanHtml(readFileSync(join(directory, file), "utf8"))
          .filter((element) =>
            /\/sources\//.test(element.attributes.get("href") ?? ""),
          )
          .map((element) => `${directory}/${file}:${element.line} links to it`),
      ),
    );
    findings.group(
      "a reference to it is plain words",
      decodeCharacterReferences(
        readFileSync(join(directory, "404.html"), "utf8"),
      ).includes("has no page here; it has its sources and ")
        ? []
        : [`${directory}/404.html does not say "its sources" as plain text`],
    );
    findings.group("the generic rules hold", [
      ...builtProblems(
        directory,
        (
          await checkReleased(
            directory,
            sourcesModel,
            publicCheckOptions(sourcesModel),
          )
        ).problems,
      ),
      ...checkSourcesPage(directory, {
        model: sourcesModel,
        died: diedWords(sourcesModel),
      }),
      ...linksAndRequests(directory),
    ]);
  }
  if (introOnly.status === 0) {
    // The same site with the page still in it is a leak.
    const leaks = (
      await checkReleased(
        introOnly.directory,
        sourcesModel,
        publicCheckOptions(sourcesModel),
      )
    ).problems.filter(({ file }) => file?.includes("/sources/"));
    findings.group("a build that has the page all the same is refused", [
      ...(leaks.some(({ message }) => message.includes("data:sources-page"))
        ? []
        : ["its texts are not found"]),
      ...["en", "pl"]
        .filter(
          (lang) => !leaks.some(({ file }) => file?.startsWith(`${lang}/`)),
        )
        .map((lang) => `the page in "${lang}" is not found`),
    ]);
  }

  // (c) The draft build, of the fixture with a stale approval.
  console.log(
    "\nDraft build (NUMINA_BUILD=draft), with one stale approval and one missing",
  );
  const staleRoot = fixtureCopy("stale", (root) => {
    cpSync(STALE_OVERLAY, root, { recursive: true });
    englishSourcesOnly(root);
  });
  const draft = build("draft", { mode: "draft", contentRoot: staleRoot });
  findings.group("it builds", built(draft));
  if (draft.status === 0) {
    const directory = draft.directory;
    const files = filesOf(directory);
    findings.group("it holds every page, in every language the page has", [
      ...sameList("page", files.pages, DRAFT_PAGES),
      ...sameList("image", files.images, DRAFT_IMAGES),
      ...sameList("index", files.indexes, INDEXES),
    ]);
    findings.group(
      "its search finds the drafts too, in the languages they are written in",
      [
        ...["/en/testian/testia/", "/en/glossary/#spark-jar"].filter(
          (path) => !searchedIn(directory, "en").includes(path),
        ),
        ...searchedIn(directory, "pl").filter((path) =>
          path.includes("/testia/"),
        ),
      ].map((path) => `wrong in the index: ${path}`),
    );
    findings.group(
      "no text from inside an image file is in it",
      filesWith(directory, [INSIDE_IMAGES]),
    );
    const banners: string[] = [];
    const noindex: string[] = [];
    for (const file of files.pages) {
      const source = readFileSync(join(directory, file), "utf8");
      const marks = draftMarksOf(source);
      if (!marks.noindex) noindex.push(`${directory}/${file} has no "noindex"`);
      const expected = DRAFT_BANNERS[file];
      if (marks.banner !== (expected !== undefined)) {
        banners.push(
          `${directory}/${file} ${marks.banner ? "carries the banner, but is ready" : "is a draft, but carries no banner"}`,
        );
      }
      if (expected !== undefined) {
        const said = scanHtml(source)
          .filter((element) => element.attributes.has("data-draft-state"))
          .map(
            (element) =>
              `${element.attributes.get("data-draft-lang") ?? ""}:${element.attributes.get("data-draft-state") ?? ""}`,
          )
          .sort();
        if (said.join(" ") !== [...expected].sort().join(" ")) {
          banners.push(
            `${directory}/${file}: the banner says "${said.join(" ")}", expected "${[...expected].sort().join(" ")}"`,
          );
        }
      }
    }
    findings.group(
      "the draft banner is on exactly the pages that are not ready, and says what is missing",
      banners,
    );
    findings.group('every page of it says "noindex"', noindex);
    findings.group(
      "its links are whole and it loads nothing from outside",
      linksAndRequests(directory),
    );
    findings.group(
      "every page has the link that reports an error, with its own address and language",
      reportLinks(directory),
    );
    findings.group(
      "its page of the sources agrees with the list of the fixture",
      checkSourcesPage(directory, { model, died: diedWords(model) }),
    );
  }

  // (d) Builds that must not succeed.
  console.log("\nBuilds that must fail");
  for (const released of ["true", "false"]) {
    const stale = build(`stale-released-${released}`, {
      released,
      contentRoot: staleRoot,
    });
    findings.group(
      `a public build (released: ${released}) of content with a stale approval fails and names the file`,
      [
        ...(stale.status === 0 ? ["the build succeeded"] : []),
        ...(stale.output.includes("content/gods/testian/sample-sisters.yaml") &&
        /approval no longer matches/.test(stale.output)
          ? []
          : [
              `the output does not name the stale approval:\n${stale.output.trim().split("\n").slice(-8).join("\n")}`,
            ]),
        ...(existsSync(stale.directory) &&
        listFiles(stale.directory).some((file) => file.endsWith(".html"))
          ? ["the failed build left pages behind"]
          : []),
      ],
    );
  }
  // An approval by the checks falls with any one of its conditions.
  const unmet: readonly (readonly [string, string, string, RegExp])[] = [
    [
      "a translation without the stamp of a checker",
      "content/glossary/mock-mountain.yaml",
      "no checker has stamped this text",
      /(\nchecked:\n {2}en:\n(?: {4}.*\n)+) {2}pl:\n(?: {4}.*\n)+/,
    ],
    [
      "a missing part of the page template",
      "content/gods/mockish/umbra.yaml",
      "parts of the page template missing: myths",
      /(\nnotKnown: \[.*?)myths, /,
    ],
  ];
  for (const [index, [what, file, reason, cut]] of unmet.entries()) {
    const root = fixtureCopy(`unmet-${index}`, (copy) => {
      const path = join(copy, file);
      const text = readFileSync(path, "utf8");
      const changed = text.replace(cut, "$1");
      if (changed === text) throw new Error(`nothing to take out of ${file}`);
      writeFileSync(path, changed);
      // `notKnown` is part of the text, so its records are made anew: only
      // the missing part itself is left to stop the build.
      let renewed = changed;
      const doc = allFiles(loadContent(copy)).find(
        (item) => item.sourceFile === file,
      );
      for (const lang of Object.keys(doc?.approvals ?? {})) {
        if (doc === undefined) break;
        for (const record of [doc.approvals?.[lang], doc.checked?.[lang]]) {
          if (record === undefined) continue;
          renewed = renewed.replaceAll(
            record.fingerprint,
            fingerprint(doc, lang),
          );
          if ("of" in record && record.of !== undefined) {
            renewed = renewed.replaceAll(record.of, textFingerprint(doc, lang));
          }
        }
      }
      writeFileSync(path, renewed);
    });
    const result = build(`unmet-${index}`, {
      released: "true",
      contentRoot: root,
    });
    findings.group(
      `a released build with an approval by the checks and ${what} fails and says why`,
      [
        ...(result.status === 0 ? ["the build succeeded"] : []),
        ...(result.output.includes(file) &&
        /approvals? by the checks do(?:es)? not hold/.test(result.output) &&
        result.output.includes(reason)
          ? []
          : [
              `the output does not name the approval:\n${result.output.trim().split("\n").slice(-8).join("\n")}`,
            ]),
        ...(existsSync(result.directory) &&
        listFiles(result.directory).some((name) => name.endsWith(".html"))
          ? ["the failed build left pages behind"]
          : []),
      ],
    );
  }
  const brokenRoot = fixtureCopy("broken", (root) => {
    appendFileSync(
      join(root, "content/gods/testian/testus.yaml"),
      "\ncolour: green\n",
    );
  });
  for (const mode of ["public", "draft"]) {
    const broken = build(`broken-${mode}`, {
      mode,
      released: "true",
      contentRoot: brokenRoot,
    });
    findings.group(
      `a ${mode} build of content that fails the format check fails and says why`,
      [
        ...(broken.status === 0 ? ["the build succeeded"] : []),
        ...(/unknown key "colour"/.test(broken.output)
          ? []
          : [
              `the output does not name the problem:\n${broken.output.trim().split("\n").slice(-8).join("\n")}`,
            ]),
      ],
    );
  }

  if (findings.lines.length > 0) {
    console.error(
      `\nRelease-switch check: ${findings.lines.length} problem(s). The builds are in ${OUT}/.`,
    );
    return 1;
  }
  console.log(
    `\nRelease-switch check: ${findings.count} statements proven on the builds in ${OUT}/.`,
  );
  return 0;
}

if (import.meta.main) {
  process.exitCode = await main();
}
