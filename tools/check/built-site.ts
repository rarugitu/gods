// What a built site may hold, checked on its files: which pages are there,
// which text is in them, and whether anything of the draft preview got in.
//
// The two checks built on this are
//
//   tools/check/public-build.ts      `dist/`, against the repository's own
//                                    content and release switch
//   tools/check/release-switch.ts    the fixture site, built in every state
//
// The rule for what is public is worked out here from the loader alone
// (`isPublishable` in every language), not taken from the code of the site,
// so that the check and the site do not share a mistake. The files of an image
// are the exception: the site and the check both take their names and their
// making from tools/lib/images.ts, and the check makes them anew. The
// addresses and the format of the search indexes are shared too
// (tools/lib/search-index.ts); what may stand in them is worked out here.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import {
  GLOSSARY_SEGMENT,
  QUIZ_SEGMENT,
  SOURCES_SEGMENT,
  allFiles,
  citeLists,
  claimLists,
  inlineToPlain,
  introductionOf,
  isPublishable,
  localise,
  pathOf,
  textSites,
} from "../lib/content.ts";
import type { ContentFile, ContentModel, LoadedImage } from "../lib/content.ts";
import { COMPARE_SEGMENT } from "../lib/compare.ts";
import { FAMILY_SEGMENT, tellsOfFamily } from "../lib/family.ts";
import { servedBytes, servedImage, versionStem } from "../lib/images.ts";
import {
  BROWSE_SEGMENT,
  SEARCH_SEGMENT,
  SearchIndexSchema,
  indexPath,
} from "../lib/search-index.ts";
import type { SearchEntry } from "../lib/search-index.ts";
import { listFiles } from "./files.ts";
import { decodeCharacterReferences, scanHtml } from "./html.ts";

/** One thing wrong with a built site. */
export interface BuiltProblem {
  /** The file of the built site, when the problem is in one. */
  readonly file?: string;
  readonly message: string;
}

// ---------------------------------------------------------------------------
// Which files a build holds

/** The file a site path is built into: `/en/` is `en/index.html`. */
export function fileOfPath(path: string): string {
  const clean = path.replace(/#.*$/, "").replace(/^\//, "");
  return clean === "" || clean.endsWith("/") ? `${clean}index.html` : clean;
}

/** The pages every build has: the bare address, "not found", and a start page per language. */
export function framePages(model: ContentModel): string[] {
  return [
    "404.html",
    "index.html",
    ...model.languages.map(({ code }) => `${code}/index.html`),
  ].sort();
}

/**
 * True when a file may be on the public site: the loader calls it
 * publishable in EVERY language of the site. A page that is approved in one
 * language only is not public in any (docs/PRD.md, section 7: "a page is
 * ready when both languages are approved").
 */
export function isPublic(model: ContentModel, doc: ContentFile): boolean {
  return (
    model.languages.length > 0 &&
    model.languages.every(({ code }) => isPublishable(model, doc, code))
  );
}

export interface ExpectedFiles {
  /** The HTML files, relative to the built directory, sorted. */
  readonly pages: readonly string[];
  /**
   * The image files of the content, relative to the built directory, sorted,
   * each with the SHA-256 it must have: the version the build makes of the
   * approved file, or that file itself (tools/lib/images.ts).
   */
  readonly images: ReadonlyMap<string, string>;
  /** The indexes of the search, relative to the built directory. */
  readonly indexes: readonly string[];
}

/**
 * The pages and images of the public site after the release: for every
 * public file its page in every language, the list of a pantheon that has a
 * public page or introduction, its family tree when a public page tells of a
 * birth or a union, the glossary when it has a public entry, the
 * list of all gods when there is a public one, Compare when there are two, the search with its index when
 * there is something to find, the page of the sources when the content has its
 * texts, the page the quizzes start from when there is a public one, and the
 * images of public pages. Nothing else.
 * The versions of the images are made anew here, not taken from the cache of
 * the build.
 */
export async function releasedFiles(
  model: ContentModel,
): Promise<ExpectedFiles> {
  const pages = new Set<string>(framePages(model));
  const shown = new Set<LoadedImage>();
  const indexes: string[] = [];
  for (const { code } of model.languages) {
    for (const doc of allFiles(model)) {
      if (!isPublic(model, doc)) continue;
      const path = pathOf(doc, code);
      if (path !== null) pages.add(fileOfPath(path));
      if (doc.fileType === "quiz") {
        pages.add(fileOfPath(`/${code}/${QUIZ_SEGMENT}/`));
      }
      if (doc.fileType === "god-page") {
        pages.add(fileOfPath(`/${code}/${doc.pantheon}/`));
        pages.add(fileOfPath(`/${code}/${BROWSE_SEGMENT}/`));
        if (tellsOfFamily(model, [doc])) {
          pages.add(fileOfPath(`/${code}/${doc.pantheon}/${FAMILY_SEGMENT}/`));
        }
        const image =
          doc.image === undefined ? undefined : model.images.get(doc.image);
        if (image !== undefined) shown.add(image);
      }
    }
    const gods = [...model.gods.values()].filter((doc) => isPublic(model, doc));
    if (gods.length > 1) pages.add(fileOfPath(`/${code}/${COMPARE_SEGMENT}/`));
    for (const pantheon of model.pantheons) {
      const intro = introductionOf(model, pantheon.id);
      if (intro !== undefined && isPublic(model, intro)) {
        pages.add(fileOfPath(`/${code}/${pantheon.id}/`));
      }
    }
    if (publicSearchTexts(model, code, []).size > 0) {
      pages.add(fileOfPath(`/${code}/${SEARCH_SEGMENT}/`));
      indexes.push(fileOfPath(indexPath(code)));
    }
  }
  const images = await Promise.all(
    [...shown].map(async (image) => {
      const { source, files } = await servedImage(model, image);
      return Promise.all(
        files.map(async (file): Promise<[string, string]> => [
          `images/${file.name}`,
          sha256(await servedBytes(source, file)),
        ]),
      );
    }),
  );
  const files = images.flat().sort(([a], [b]) => (a < b ? -1 : 1));
  const byName = new Map(files);
  if (byName.size !== files.length) {
    throw new Error("two images of the content give files of the same name");
  }
  return { pages: [...pages].sort(), images: byName, indexes };
}

/** The files of the site that are no page and no image of the content. */
export interface OtherFiles {
  /** The files of `public/`, which every build copies as they are. */
  readonly publicFiles: readonly string[];
  /** The digests of the site's own fonts (`ownFontDigests`). */
  readonly fontDigests: readonly string[];
}

/** The stylesheets the build writes. They hold no text of the content. */
const BUILT_STYLES = /^_astro\/[^/]+\.css$/;
/** The fonts the stylesheets load. The build copies them byte for byte. */
const BUILT_FONT = /^_astro\/[^/]+\.woff2$/;

/** Something packed into a stylesheet, where no check would look at it. */
const PACKED_ASSET = /\bdata:/i;

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** The SHA-256 of a file: two files with the same one are the same file. */
export function digestOf(path: string): string {
  return sha256(readFileSync(path));
}

/** The files a stylesheet loads: the addresses in its `url("…")`. */
const LOADED_FILE = /url\(\s*["']?([^"')]+)["']?\s*\)/g;

/**
 * The digests of the site's own fonts: the files that the stylesheet of the
 * fonts loads. Each must be a WOFF2 file by its first bytes, because the
 * check does not search a font for texts.
 */
export function ownFontDigests(stylesheet: string): string[] {
  const files = [...readFileSync(stylesheet, "utf8").matchAll(LOADED_FILE)];
  return files.map(([, address = ""]) => {
    const path = join(dirname(stylesheet), address);
    const bytes = readFileSync(path);
    if (bytes.subarray(0, 4).toString("latin1") !== "wOF2") {
      throw new Error(`${path} is loaded as a font, but it is no WOFF2 file`);
    }
    return sha256(bytes);
  });
}

/**
 * Compares the files of a built site with what it may hold. Every HTML file
 * must be expected and every expected one present; every other file must be
 * a stylesheet of the build, a copy of one of the site's own fonts, a file
 * of `public/`, an expected index of the search or an expected image, with
 * the picture it must have.
 */
export function checkFileSet(
  directory: string,
  expected: ExpectedFiles,
  others: OtherFiles,
): BuiltProblem[] {
  const problems: BuiltProblem[] = [];
  const files = listFiles(directory);
  const present = new Set(files);
  const pages = new Set(expected.pages);
  for (const file of files) {
    if (file.endsWith(".html")) {
      if (!pages.has(file)) {
        problems.push({ file, message: "this page must not be in the build" });
      }
    } else if (BUILT_FONT.test(file)) {
      if (!others.fontDigests.includes(digestOf(join(directory, file)))) {
        problems.push({
          file,
          message:
            "this file must not be in the build: it is none of the site's own fonts (src/fonts/)",
        });
      }
    } else if (expected.images.has(file)) {
      if (expected.images.get(file) !== digestOf(join(directory, file))) {
        problems.push({
          file,
          message:
            "this picture must not be in the build: it is not what the build makes of the approved image file",
        });
      }
    } else if (BUILT_STYLES.test(file)) {
      if (PACKED_ASSET.test(readFileSync(join(directory, file), "utf8"))) {
        problems.push({
          file,
          message:
            'this stylesheet holds a "data:" address: a font or a picture must be a file of its own, so that it can be checked',
        });
      }
    } else if (
      !others.publicFiles.includes(file) &&
      !expected.indexes.includes(file)
    ) {
      problems.push({
        file,
        message:
          "this file must not be in the build: it is no page, no stylesheet or font of the build, no file of public/, no index of the search and no image of a public page",
      });
    }
  }
  for (const file of [
    ...expected.pages,
    ...expected.images.keys(),
    ...expected.indexes,
  ]) {
    if (!present.has(file)) {
      problems.push({ file, message: "is missing from the build" });
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Which text a build holds

/** A text of the content that a check looks for in the files of a build. */
export interface Needle {
  readonly text: string;
  /** The key of the file it is from. */
  readonly key: string;
  /**
   * `sentence`: a claim. `quote`: the words of a quote. `label`: a name, a
   * title or a term. `image`: an alt text, a credit or the name of an image
   * file or of its versions. `internal`: a text that no page ever shows (a verdict's note, a
   * flag, the reason of an exemption, the prompt of an AI image). `option`:
   * an answer to choose from in a quiz.
   */
  readonly kind:
    "sentence" | "quote" | "label" | "image" | "internal" | "option";
}

/** The form in which texts are compared: Unicode NFC, runs of white space as one space. */
export function normaliseForSearch(text: string): string {
  return text.normalize("NFC").replace(/\s+/gu, " ").trim();
}

/** A text shorter than this says too little to be looked for. */
const SHORTEST_NEEDLE = 3;
/** An internal note shorter than this could be an ordinary word of a page. */
const SHORTEST_INTERNAL = 20;

/**
 * Every text of a content file, in every language: what a reader would see
 * of it and what only the people who work on it see.
 */
export function needlesOf(doc: ContentFile): Needle[] {
  return textsOf(doc).filter(
    ({ kind, text }) =>
      [...text].length >=
      (kind === "internal" ? SHORTEST_INTERNAL : SHORTEST_NEEDLE),
  );
}

/** The same, the short texts included. */
function textsOf(doc: ContentFile): Needle[] {
  const needles: Needle[] = [];
  const add = (kind: Needle["kind"], text: string | undefined): void => {
    if (text === undefined) return;
    needles.push({ text: normaliseForSearch(text), key: doc.key, kind });
  };
  const each = (
    kind: Needle["kind"],
    value: string | Readonly<Record<string, string>> | undefined,
  ): void => {
    if (value === undefined) return;
    if (typeof value === "string") add(kind, value);
    else for (const text of Object.values(value)) add(kind, text);
  };

  for (const site of textSites(doc)) {
    const last = site.path[site.path.length - 1];
    // The address of a passage ("1", "stanza 2") is no text of the content.
    if (last === "passage") continue;
    // Words copied from the question, which is looked for as a whole.
    if (doc.fileType === "quiz" && last === "words") continue;
    const kind: Needle["kind"] = site.rich
      ? "sentence"
      : doc.fileType === "image"
        ? "image"
        : doc.fileType === "quiz"
          ? "option"
          : "label";
    if (site.rich && typeof site.value !== "string") {
      for (const text of Object.values(site.value)) {
        add(kind, inlineToPlain(text));
      }
    } else {
      each(kind, site.value);
    }
  }
  if (doc.fileType === "god-page" || doc.fileType === "glossary") {
    add("label", doc.original?.text);
    for (const form of doc.otherNames ?? []) add("label", form.text);
  }
  for (const list of citeLists(doc)) {
    for (const cite of list.cites) {
      for (const quote of cite.quotes ?? []) {
        add("quote", quote.text);
        for (const shown of Object.values(quote.shown ?? {})) {
          add("quote", shown.text);
        }
      }
    }
  }
  for (const list of claimLists(doc)) {
    for (const claim of list.claims) {
      add("internal", claim.exempt);
      add("internal", claim.check?.note);
      for (const flag of claim.flags ?? []) {
        add("internal", flag.note);
        add("internal", flag.answer);
      }
    }
  }
  if (doc.fileType === "quiz") {
    for (const question of doc.questions) {
      add("internal", question.check?.note);
      for (const flag of question.flags ?? []) {
        add("internal", flag.note);
        add("internal", flag.answer);
      }
    }
  }
  for (const flag of doc.flags ?? []) {
    add("internal", flag.note);
    add("internal", flag.answer);
  }
  // The reasons given to the checks, for what a page leaves out.
  if (doc.fileType === "god-page") {
    for (const relative of doc.relatives ?? []) {
      add("internal", relative.oneSided);
    }
    for (const variant of doc.variants ?? []) {
      add("internal", variant.noRelative);
    }
  }
  if (doc.fileType === "people") {
    for (const person of Object.values(doc.people)) {
      add("internal", person.distinct);
    }
  }
  if (doc.fileType === "image") {
    add("image", doc.file);
    // The address of any version of it, whatever its width.
    add("image", `images/${versionStem(doc.file)}`);
    add("internal", doc.ai?.prompt);
  }
  return needles;
}

const WORD_CHARACTER = /[\p{L}\p{N}]/u;

/**
 * A text to search in, with the places where a tag stood in it. A tag ends
 * a word as a space does: in `<h1>Testus</h1><p>Testus is …` the name and
 * the sentence are apart, though no character stands between them.
 */
export interface Haystack {
  /** Normalised as by `normaliseForSearch`. */
  readonly text: string;
  /** Offsets in `text` at which a tag stood. */
  readonly breaks: ReadonlySet<number>;
}

const NO_BREAKS: ReadonlySet<number> = new Set();

/**
 * True when `needle` stands in `haystack` as whole words: "Hel" is not found
 * in "Help". Both texts are normalised.
 */
export function holdsText(
  haystack: string | Haystack,
  needle: string,
): boolean {
  if (needle === "") return false;
  const text = typeof haystack === "string" ? haystack : haystack.text;
  const breaks = typeof haystack === "string" ? NO_BREAKS : haystack.breaks;
  const first = [...needle][0] ?? "";
  const last = [...needle].pop() ?? "";
  const startsWithWord = WORD_CHARACTER.test(first);
  const endsWithWord = WORD_CHARACTER.test(last);
  for (
    let at = text.indexOf(needle);
    at >= 0;
    at = text.indexOf(needle, at + 1)
  ) {
    const end = at + needle.length;
    // One character on each side; a pair of surrogates is one character.
    const before = [...text.slice(Math.max(0, at - 2), at)].pop() ?? "";
    const after = [...text.slice(end, end + 2)][0] ?? "";
    const joinedBefore =
      startsWithWord && !breaks.has(at) && WORD_CHARACTER.test(before);
    const joinedAfter =
      endsWithWord && !breaks.has(end) && WORD_CHARACTER.test(after);
    if (!joinedBefore && !joinedAfter) return true;
  }
  return false;
}

/** A character that no page holds; it stands for a tag while a text is read. */
const TAG_MARK = "\uE000";

/**
 * The text of an HTML source as a reader sees it: without the tags, with
 * the character references decoded. A sentence with a link in it is one run
 * of text only here. Where a tag stood is kept, as a place where a word ends.
 */
export function withoutTags(source: string): Haystack {
  const marked = decodeCharacterReferences(
    source.replaceAll(TAG_MARK, "").replace(/<[^>]*>/g, TAG_MARK),
  ).normalize("NFC");
  const breaks = new Set<number>();
  let text = "";
  for (const character of marked) {
    if (character === TAG_MARK) {
      breaks.add(text.length);
    } else if (/\s/u.test(character)) {
      // Runs of white space are one space, and none at the start.
      if (text !== "" && !text.endsWith(" ")) text += " ";
    } else {
      text += character;
    }
  }
  return { text: text.trimEnd(), breaks };
}

/** Every text in a JSON value, the names of its fields included. */
function textsInJson(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value === null || typeof value !== "object") return [];
  if (Array.isArray(value)) return value.flatMap(textsInJson);
  return Object.entries(value).flatMap(([name, item]) => [
    name,
    ...textsInJson(item),
  ]);
}

/** The value of a JSON source; undefined when it is none. */
function parseJson(source: string): unknown {
  try {
    return JSON.parse(source) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * The forms in which the text of a built file is searched: every file as
 * written; an HTML file also with its character references decoded, and as
 * a reader sees it, without the tags; a JSON file also with its texts read,
 * because a quotation mark or any other letter can be written as an escape
 * there.
 */
export function searchableTexts(
  file: string,
  source: string,
): (string | Haystack)[] {
  const texts: (string | Haystack)[] = [normaliseForSearch(source)];
  if (/\.(?:html?|svg|xml)$/i.test(file)) {
    texts.push(normaliseForSearch(decodeCharacterReferences(source)));
    texts.push(withoutTags(source));
  }
  if (/\.json$/i.test(file)) {
    // One after the other, so that a sentence cut in two is found as well.
    texts.push(normaliseForSearch(textsInJson(parseJson(source)).join(" ")));
  }
  return texts;
}

/**
 * The name under which browsers ask for the picture of a saved page: of the
 * link in every head, and of the file. It is no text of the site, but it holds
 * the word "apple", which a god may have for a symbol.
 */
const TOUCH_ICON = "apple-touch-icon";

/** Without that name, and with every other word as it stands. */
const withoutTouchIcon = (text: string): string =>
  text.replaceAll(TOUCH_ICON, "touch-icon");

const holdsHiddenText = (needle: Needle): string =>
  `holds a text of ${needle.key} that must not be public (${needle.kind}): ${JSON.stringify(needle.text)}`;

/**
 * Looks for texts in every file of a built site: texts of the content, or,
 * with a `message` of its own, any other text the build must not hold.
 *
 * Of a font only the name is searched. `checkFileSet` proves that its bytes
 * are those of a font of the repository, and they are packed: a short name
 * such as "Hel" found in them would be chance, not a text.
 */
export function findTexts(
  directory: string,
  needles: readonly Needle[],
  message: (needle: Needle) => string = holdsHiddenText,
): BuiltProblem[] {
  const problems: BuiltProblem[] = [];
  const unique = new Map<string, Needle>();
  for (const needle of needles) {
    if (!unique.has(needle.text)) unique.set(needle.text, needle);
  }
  for (const file of listFiles(directory)) {
    // The name of a file can give a text away as well as its content.
    const texts = [
      normaliseForSearch(withoutTouchIcon(file)),
      ...(BUILT_FONT.test(file)
        ? []
        : searchableTexts(
            file,
            withoutTouchIcon(readFileSync(join(directory, file), "utf8")),
          )),
    ];
    for (const needle of unique.values()) {
      if (texts.some((text) => holdsText(text, needle.text))) {
        problems.push({ file, message: message(needle) });
      }
    }
  }
  return problems;
}

/** Leaves out the needles that also stand in texts which may be public. */
export function withoutAllowed(
  needles: readonly Needle[],
  allowed: readonly string[],
): { needles: Needle[]; dropped: Needle[] } {
  const haystacks = allowed.map(normaliseForSearch);
  const kept: Needle[] = [];
  const dropped: Needle[] = [];
  for (const needle of needles) {
    if (haystacks.some((text) => holdsText(text, needle.text))) {
      dropped.push(needle);
    } else {
      kept.push(needle);
    }
  }
  return { needles: kept, dropped };
}

// ---------------------------------------------------------------------------
// The indexes of the search

/**
 * The texts of a public file that the search must find in a language: what
 * its page prints, but for the source notes and the image, and the other
 * words for its mythology, which no page need print. That is every
 * name, title, sentence and shown quote of the file, and the labels of the
 * data files it names by their ids.
 */
function searchedTexts(
  model: ContentModel,
  doc: ContentFile,
  lang: string,
): Set<string> {
  const texts: (string | undefined)[] = [];
  const labelOf = (
    list: readonly { id: string; label: Readonly<Record<string, string>> }[],
    id: string,
  ): string | undefined => list.find((item) => item.id === id)?.label[lang];
  const pantheon = (id: string | undefined) =>
    model.pantheons.find((item) => item.id === id);
  const mythology = (id: string | undefined): string | undefined =>
    pantheon(id)?.mythology[lang];
  const adjective = (id: string | undefined): string | undefined =>
    pantheon(id)?.name[lang];
  const gods = (id: string | undefined): string | undefined =>
    pantheon(id)?.gods[lang];

  for (const site of textSites(doc)) {
    if (site.path[site.path.length - 1] === "passage") continue;
    // The page of a pantheon is named after its mythology, not by the file.
    if (
      doc.fileType === "plain-page" &&
      doc.place === "pantheon" &&
      site.path[0] === "title"
    ) {
      continue;
    }
    const text = localise(site.value, lang);
    texts.push(site.rich && text !== undefined ? inlineToPlain(text) : text);
  }
  for (const list of claimLists(doc)) {
    for (const quote of list.claims
      .flatMap((claim) => claim.cites ?? [])
      .flatMap((cite) => cite.quotes ?? [])) {
      const shown = quote.shown?.[lang];
      if (shown !== undefined) texts.push(shown.text ?? quote.text);
    }
  }
  if (doc.fileType === "god-page" || doc.fileType === "glossary") {
    texts.push(doc.original?.text);
    texts.push(...(doc.otherNames ?? []).map((form) => form.text));
  }
  if (doc.fileType === "god-page") {
    texts.push(mythology(doc.pantheon));
    texts.push(adjective(doc.pantheon), gods(doc.pantheon));
    for (const { domain } of doc.domains ?? []) {
      texts.push(labelOf(model.domains, domain));
    }
    for (const { kind } of doc.relatives ?? []) {
      texts.push(labelOf(model.relations, kind));
    }
    for (const { kind } of doc.sections ?? []) {
      texts.push(model.sectionKinds.find(({ id }) => id === kind)?.title[lang]);
    }
  } else if (doc.fileType === "glossary") {
    texts.push(...(doc.pantheons ?? []).map(mythology));
    texts.push(...(doc.pantheons ?? []).map(adjective));
  } else if (doc.fileType === "plain-page") {
    texts.push(mythology(doc.pantheon), adjective(doc.pantheon));
    // The page of a mythology speaks of its gods when one has a page.
    const hasGods = allFiles(model).some(
      (other) =>
        other.fileType === "god-page" &&
        other.pantheon === doc.pantheon &&
        pathOf(other, lang) !== null &&
        isPublic(model, other),
    );
    if (hasGods) texts.push(gods(doc.pantheon));
  }
  return new Set(
    texts
      .filter((text) => text !== undefined)
      .map(normaliseForSearch)
      .filter((text) => text !== ""),
  );
}

/** What the entry of a public page in an index of the search is made of. */
export interface EntryTexts {
  /** Every text it may hold. */
  readonly allowed: ReadonlySet<string>;
  /** Every text it must hold. */
  readonly required: ReadonlySet<string>;
}

/**
 * What the index of a language holds on the public site: the address of
 * every public page the search finds, and the texts of its entry. It may hold
 * the texts of the public file behind that address, whatever a page shows of
 * them, and `words`, which the site prints anyway; what it must hold is
 * worked out in `searchedTexts`.
 */
export function publicSearchTexts(
  model: ContentModel,
  lang: string,
  words: readonly string[],
): Map<string, EntryTexts> {
  const fixed = words.map(normaliseForSearch);
  const found = new Map<string, EntryTexts>();
  for (const doc of allFiles(model)) {
    const path = pathOf(doc, lang);
    if (path === null || !isPublic(model, doc)) continue;
    if (doc.fileType === "plain-page" && doc.place === "home") continue;
    if (doc.fileType === "sources-page") continue;
    // A question found by its words would come with its answer.
    if (doc.fileType === "quiz") continue;
    found.set(path, {
      allowed: new Set([
        ...fixed,
        ...textsOf(doc)
          .filter((needle) => needle.kind !== "internal")
          .map((needle) => needle.text),
      ]),
      required: searchedTexts(model, doc, lang),
    });
    // The page of its pantheon is there too, with or without a text.
    if (doc.fileType === "god-page") {
      const list = `/${lang}/${doc.pantheon}/`;
      const pantheon = model.pantheons.find(({ id }) => id === doc.pantheon);
      const names = [pantheon?.mythology, pantheon?.name, pantheon?.gods];
      if (!found.has(list)) {
        found.set(list, {
          allowed: new Set(fixed),
          required: new Set(
            names.flatMap((name) => name?.[lang] ?? []).map(normaliseForSearch),
          ),
        });
      }
    }
  }
  return found;
}

/** The texts of an entry, all that a reader can see or find. */
function textsOfEntry(entry: SearchEntry): string[] {
  return [
    entry.name,
    ...entry.about,
    ...entry.kin,
    ...entry.names.flatMap(([label, form]) => [label, form]),
    ...entry.facts.flat(),
    ...entry.text.flat(),
  ].filter((text) => text !== "");
}

/**
 * The indexes of the search hold every public page and entry of their
 * language and no other, and every text in one is, word for word, a text of
 * the public file it leads to or a word the site prints anyway. So neither a
 * sentence nor so much as the name of an unapproved page can be in one. And
 * nothing is left out: whatever a public page says, the search finds.
 */
export function checkSearchIndexes(
  directory: string,
  model: ContentModel,
  words: readonly string[],
): BuiltProblem[] {
  const problems: BuiltProblem[] = [];
  const present = new Set(listFiles(directory));
  for (const { code } of model.languages) {
    const file = fileOfPath(indexPath(code));
    // Whether it must be there is the business of `checkFileSet`.
    if (!present.has(file)) continue;
    const index = SearchIndexSchema.safeParse(
      parseJson(readFileSync(join(directory, file), "utf8")),
    );
    if (!index.success) {
      problems.push({
        file,
        message: `is no index of the search as tools/lib/search-index.ts describes it (${index.error.issues[0]?.path.join(".") ?? ""}: ${index.error.issues[0]?.message ?? ""})`,
      });
      continue;
    }
    const wanted = publicSearchTexts(model, code, words);
    const listed = new Set<string>();
    for (const entry of index.data) {
      const texts = wanted.get(entry.path);
      if (texts === undefined) {
        problems.push({
          file,
          message: `the search must not find ${JSON.stringify(entry.path)}: no public page or entry has this address`,
        });
        continue;
      }
      if (listed.has(entry.path)) {
        problems.push({
          file,
          message: `holds ${JSON.stringify(entry.path)} twice`,
        });
      }
      listed.add(entry.path);
      const held = new Set(textsOfEntry(entry).map(normaliseForSearch));
      for (const text of held) {
        if (!texts.allowed.has(text)) {
          problems.push({
            file,
            message: `the entry of ${JSON.stringify(entry.path)} holds a text that is not one of its public page: ${JSON.stringify(text)}`,
          });
        }
      }
      for (const text of texts.required) {
        if (!held.has(text)) {
          problems.push({
            file,
            message: `the entry of ${JSON.stringify(entry.path)} lacks a text of its page: ${JSON.stringify(text)}`,
          });
        }
      }
    }
    for (const path of wanted.keys()) {
      if (!listed.has(path)) {
        problems.push({
          file,
          message: `the search does not find the public page ${JSON.stringify(path)}`,
        });
      }
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// The pages the site makes itself

/** Every text in a value of the content model. */
function textsWithin(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value === null || typeof value !== "object") return [];
  return Object.values(value).flatMap(textsWithin);
}

/** What stands around the content of a page: its header and its footer. */
function frameOf(source: string): string {
  return source
    .replace(/^[\s\S]*?<body\b[^>]*>/i, "")
    .replace(/<main\b[\s\S]*<\/main\s*>/i, " ");
}

/**
 * A page of the content may print the name of a god who has no public page
 * yet, as plain words. The lists, the search, the start page, the glossary
 * with its links back, the page of the sources, "not found" and the frame of
 * every page are put together by the site, and such a name there says that a
 * draft was listed. So each of them is searched for every name, title and
 * term of a file that is not public, but for those that also stand in the
 * public texts this very page is made of. `words` the site prints anyway.
 */
export function checkOwnPages(
  directory: string,
  model: ContentModel,
  words: readonly string[],
): BuiltProblem[] {
  const docs = allFiles(model);
  const publicDocs = docs.filter((doc) => isPublic(model, doc));
  const hidden = docs
    .filter((doc) => !isPublic(model, doc))
    .flatMap(needlesOf)
    .filter(({ kind }) => kind === "label");
  const shownOf = (doc: ContentFile): string[] =>
    textsOf(doc)
      .filter(({ kind }) => kind !== "internal")
      .map(({ text }) => text);
  /** What a link to a page is called, and what a card says of a god. */
  const namesOf = (doc: ContentFile): string[] =>
    doc.fileType === "god-page"
      ? [...Object.values(doc.name), doc.original?.text ?? ""]
      : doc.fileType === "glossary"
        ? Object.values(doc.term)
        : doc.fileType === "plain-page" || doc.fileType === "sources-page"
          ? Object.values(doc.title)
          : [];

  // The footer leads to these pages, and the footer is on every page.
  const frame = [
    ...words,
    ...publicDocs
      .filter(
        (doc) =>
          doc.fileType === "plain-page" || doc.fileType === "sources-page",
      )
      .flatMap(namesOf),
  ];
  const godsOf = (pantheon?: string): string[] =>
    publicDocs
      .filter(
        (doc) =>
          doc.fileType === "god-page" &&
          (pantheon === undefined || doc.pantheon === pantheon),
      )
      .flatMap(namesOf);
  const plainPages = (
    place: string,
    pantheon?: string,
  ): readonly ContentFile[] =>
    publicDocs.filter(
      (doc) =>
        doc.fileType === "plain-page" &&
        doc.place === place &&
        doc.pantheon === pantheon,
    );
  const own = new Map<string, readonly string[]>([
    ["index.html", []],
    ["404.html", plainPages("not-found").flatMap(shownOf)],
  ]);
  for (const { code } of model.languages) {
    const set = (path: string, texts: readonly string[]): void => {
      own.set(fileOfPath(`/${code}/${path}`), texts);
    };
    set("", [...plainPages("home").flatMap(shownOf), ...godsOf()]);
    set(`${BROWSE_SEGMENT}/`, godsOf());
    // Compare prints the names and the sources that pair two gods.
    set(`${COMPARE_SEGMENT}/`, godsOf());
    set(`${SEARCH_SEGMENT}/`, []);
    // The quizzes have the names of the mythologies.
    set(`${QUIZ_SEGMENT}/`, []);
    // Whether this page may be there at all is the business of `checkFileSet`.
    set(`${SOURCES_SEGMENT}/`, [
      ...textsWithin(model.sources),
      ...publicDocs
        .filter((doc) => doc.fileType === "sources-page")
        .flatMap(shownOf),
    ]);
    set(`${GLOSSARY_SEGMENT}/`, [
      ...publicDocs
        .filter((doc) => doc.fileType === "glossary")
        .flatMap(shownOf),
      ...publicDocs.flatMap(namesOf),
    ]);
    for (const { id } of model.pantheons) {
      set(`${id}/`, [
        ...plainPages("pantheon", id).flatMap(shownOf),
        ...godsOf(id),
      ]);
      // The tree prints the relations of the pages, with their sources.
      set(`${id}/${FAMILY_SEGMENT}/`, [
        ...publicDocs
          .filter(
            (doc) =>
              (doc.fileType === "god-page" && doc.pantheon === id) ||
              doc.fileType === "people",
          )
          .flatMap(shownOf),
        ...publicDocs.flatMap(namesOf),
      ]);
    }
  }

  const problems: BuiltProblem[] = [];
  const look = (
    file: string,
    source: string,
    allowed: readonly string[],
  ): void => {
    const texts = searchableTexts(file, source);
    const held = new Set<string>();
    for (const needle of withoutAllowed(hidden, allowed).needles) {
      if (held.has(needle.text)) continue;
      if (!texts.some((text) => holdsText(text, needle.text))) continue;
      held.add(needle.text);
      problems.push({
        file,
        message: `names what is not public, on a part of the page that the site makes itself: ${JSON.stringify(needle.text)}, of ${needle.key}`,
      });
    }
  };
  for (const file of listFiles(directory)) {
    if (!file.endsWith(".html")) continue;
    const source = readFileSync(join(directory, file), "utf8");
    const texts = own.get(file);
    if (texts !== undefined) look(file, source, [...frame, ...texts]);
    else look(file, frameOf(source), frame);
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Marks of the draft preview

export interface DraftMarks {
  /** True when the page tells search engines to leave it out. */
  readonly noindex: boolean;
  /** True when the page carries the draft banner. */
  readonly banner: boolean;
  /** Every other mark of the draft preview on the page, as found. */
  readonly marks: readonly string[];
}

/** The class of the draft banner (src/components/DraftBanner.astro). */
export const BANNER_CLASS = "draft-banner";

/** What a page shows of the draft preview: the banner, the marks, `noindex`. */
export function draftMarksOf(source: string): DraftMarks {
  let noindex = false;
  let banner = false;
  const marks: string[] = [];
  for (const element of scanHtml(source)) {
    if (
      element.name === "meta" &&
      element.attributes.get("name")?.toLowerCase() === "robots" &&
      /\bnoindex\b/i.test(element.attributes.get("content") ?? "")
    ) {
      noindex = true;
    }
    for (const token of (element.attributes.get("class") ?? "").split(/\s+/)) {
      if (token === BANNER_CLASS) banner = true;
      else if (token.startsWith("draft-")) marks.push(`class "${token}"`);
    }
    for (const name of element.attributes.keys()) {
      if (name.startsWith("data-draft") || name.startsWith("data-missing")) {
        marks.push(`attribute "${name}"`);
      }
    }
  }
  return { noindex, banner, marks };
}

/**
 * A public build shows nothing of the draft preview: no banner, no mark, no
 * page of the preview, and `noindex` on the "not found" page only.
 */
export function checkNoDraftMarks(directory: string): BuiltProblem[] {
  const problems: BuiltProblem[] = [];
  for (const file of listFiles(directory)) {
    if (!file.endsWith(".html")) continue;
    const found = draftMarksOf(readFileSync(join(directory, file), "utf8"));
    if (found.banner) {
      problems.push({ file, message: "carries the draft banner" });
    }
    for (const mark of found.marks) {
      problems.push({
        file,
        message: `carries a mark of the draft preview: ${mark}`,
      });
    }
    if (found.noindex !== (file === "404.html")) {
      problems.push({
        file,
        message: found.noindex
          ? 'tells search engines to leave it out ("noindex"), which only the draft preview and the "not found" page do'
          : 'the "not found" page must tell search engines to leave it out',
      });
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// The two states of the public build

export interface PublicCheckOptions extends OtherFiles {
  /**
   * Texts that the site prints whatever the content is: its interface texts.
   * A text of the content that also stands in them cannot be told apart and
   * is not looked for.
   */
  readonly interfaceTexts: readonly string[];
  /**
   * Texts that only the "coming soon" site prints: its title, its
   * description and its notice, in every language. After the release no
   * file of the build may hold one.
   */
  readonly comingSoonTexts: readonly string[];
}

export interface PublicCheckResult {
  readonly problems: readonly BuiltProblem[];
  /** Number of texts looked for. */
  readonly needles: number;
  /** Texts not looked for, because the interface texts or a public file hold them too. */
  readonly dropped: readonly Needle[];
  readonly pages: number;
}

/**
 * Before the release: the build is the "coming soon" site alone. Its pages
 * are the start pages, the bare address and "not found"; no other file is
 * there but stylesheets, the site's own fonts and the files of `public/`;
 * and no text of any content file stands in any file.
 */
export function checkComingSoon(
  directory: string,
  model: ContentModel,
  options: PublicCheckOptions,
): PublicCheckResult {
  const expected: ExpectedFiles = {
    pages: framePages(model),
    images: new Map(),
    indexes: [],
  };
  const all = allFiles(model).flatMap(needlesOf);
  const { needles, dropped } = withoutAllowed(all, options.interfaceTexts);
  return {
    problems: [
      ...checkFileSet(directory, expected, options),
      ...checkNoDraftMarks(directory),
      ...findTexts(directory, needles),
    ],
    needles: new Set(needles.map((needle) => needle.text)).size,
    dropped,
    pages: expected.pages.length,
  };
}

/**
 * After the release: the build holds the pages of public files, in every
 * language, and no other page; the images of public pages and no other; the
 * indexes of the search, made of the texts of public files alone; and no
 * sentence, quote or image text of a file that is not public. Names and
 * titles of such files are looked for only where the site itself writes them
 * (`checkOwnPages`): a public page may print the name of a god who has no
 * public page yet, as plain words. The options of a quiz are mostly such
 * names, and are not looked for either: its questions and its explanations
 * give it away. And no file still says that the site is to come.
 */
export async function checkReleased(
  directory: string,
  model: ContentModel,
  options: PublicCheckOptions,
): Promise<PublicCheckResult> {
  const expected = await releasedFiles(model);
  const publicDocs = allFiles(model).filter((doc) => isPublic(model, doc));
  const hidden = allFiles(model).filter((doc) => !isPublic(model, doc));
  const secret = [
    ...hidden
      .flatMap(needlesOf)
      .filter(({ kind }) => kind !== "label" && kind !== "option"),
    // What no page ever shows, of any file.
    ...publicDocs
      .flatMap(needlesOf)
      .filter((needle) => needle.kind === "internal"),
  ];
  const { needles, dropped } = withoutAllowed(secret, [
    ...options.interfaceTexts,
    ...publicDocs
      .flatMap(needlesOf)
      .filter((needle) => needle.kind !== "internal")
      .map((needle) => needle.text),
  ]);
  const comingSoon = options.comingSoonTexts.map((text): Needle => ({
    text: normaliseForSearch(text),
    key: "",
    kind: "label",
  }));
  return {
    problems: [
      ...checkFileSet(directory, expected, options),
      ...checkNoDraftMarks(directory),
      ...checkSearchIndexes(directory, model, options.interfaceTexts),
      ...checkOwnPages(directory, model, options.interfaceTexts),
      ...findTexts(directory, needles),
      ...findTexts(
        directory,
        comingSoon,
        (needle) =>
          `still says that the site is to come, after the release: ${JSON.stringify(needle.text)}`,
      ),
    ],
    needles: new Set(needles.map((needle) => needle.text)).size,
    dropped,
    pages: expected.pages.length,
  };
}

/** One line per problem: `dist/en/index.html: what is wrong`. */
export function formatBuiltProblem(
  directory: string,
  problem: BuiltProblem,
): string {
  return problem.file === undefined
    ? problem.message
    : `${directory}/${problem.file}: ${problem.message}`;
}
