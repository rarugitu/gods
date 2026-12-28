// The content model: what the loader (content.ts) returns, and the questions
// the site and the tools ask of it. Addresses, references,
// citations, ranks and the page template are all answered here, from the
// model alone: nothing in this file reads a file.
//
// No pantheon, language, domain or kind of relation is named here: they are
// data (content/data/).

import { checkFingerprint, shownQuotes } from "./content-fingerprint.ts";
import { parseInline, parseTarget } from "./content-inline.ts";
import type { RefTarget } from "./content-inline.ts";
import { PEOPLE_KEY } from "./content-people.ts";
import type { Person } from "./content-people.ts";
import { TEMPLATE_FIELDS } from "./content-schema.ts";
import type {
  Citable,
  Citation,
  ContentFile,
  LangMap,
  LoadedGlossaryEntry,
  LoadedGodPage,
  LoadedImage,
  LoadedPeople,
  LoadedPlainPage,
  Judged,
  LoadedQuiz,
  PathSegment,
  Variant,
} from "./content-schema.ts";
import { citables, citeLists, localise } from "./content-walk.ts";
import { printedPassage } from "./content-passages.ts";
import { translatorsOf } from "./content-translators.ts";
import type { TranslatorPart } from "./content-translators.ts";
import { formatProblem } from "./content-yaml.ts";
import type { Problem } from "./content-yaml.ts";
import { BROWSE_SEGMENT, SEARCH_SEGMENT } from "./search-index.ts";
import { SOURCES_PAGE_KEY } from "./sources-page.ts";
import type { SourcesPage } from "./sources-page.ts";

// ---------------------------------------------------------------------------
// The model

export interface Language {
  /** BCP 47 code; also the first part of every address in this language. */
  code: string;
  /** The language's own name for itself. */
  name: string;
  /** True for the one language pages are drafted in and the bare address falls back to. */
  default: boolean;
}

export interface Pantheon {
  id: string;
  name: LangMap;
  mythology: LangMap;
  gods: LangMap;
  order: number;
  /** The name of the accent colour among the design values. */
  accent: string;
  /** Kinds of section that belong to this pantheon's page template. */
  sections: string[];
  /** A remark on its sources, shown under its family tree. */
  familyNote?: LangMap;
}

export interface Labelled {
  id: string;
  label: LangMap;
}

export interface RelationKind extends Labelled {
  /** The kind seen from the other side. */
  inverse: string;
  /**
   * Set on the kind that leads to the children of a god: the kind of the relatives that
   * its `otherParent` may name.
   */
  otherParent?: string;
}

export interface Domain extends Labelled {
  /** What the domain covers, in one line. */
  means: LangMap;
}

export interface Licence extends Labelled {
  url?: string;
}

export interface SectionKind {
  id: string;
  title: LangMap;
}

export interface SourceGroup extends Labelled {
  /** True when we translate the sources of this group ourselves. */
  ourTranslation: boolean;
}

/** How citations name a source (content/data/sources.yaml). */
export interface SourceLabels {
  id: string;
  author?: LangMap;
  title?: LangMap;
  works: Record<string, { title: LangMap }>;
  /** The translator of the source, but for the parts under `otherTranslators`. */
  translator?: string;
  /** The language of the translation, by its code. */
  language?: string;
  otherTranslators?: TranslatorPart[];
}

/** What the loader needs to know of a row of docs/SOURCES.md. */
export interface SourceInfo {
  id: string;
  /** Position in the ranked list, from 1. A lower rank has more authority. */
  rank: number;
  group: string;
}

/** A reference to a page or an entry that does not exist (yet): shown as plain words. */
export interface PendingRef {
  file: string;
  line?: number;
  path: string;
  /** The key the reference would have: `<pantheon>/<id>`, `glossary:<id>`, `page:<id>`. */
  target: string;
  /** The words shown in its place, per language where known. */
  text: string;
}

export interface ContentModel {
  /** The project root the content was read from. */
  root: string;
  /** The content folder, relative to the root. */
  contentDir: string;
  languages: Language[];
  /** The language pages are drafted in. Empty when the languages could not be read. */
  defaultLanguage: string;
  /** In display order. */
  pantheons: Pantheon[];
  domains: Domain[];
  relations: RelationKind[];
  glossaryKinds: Labelled[];
  /** Language tags for names and words that are in no language of the site. */
  foreignLanguages: Labelled[];
  licences: Licence[];
  sectionKinds: SectionKind[];
  sourceGroups: SourceGroup[];
  sourceLabels: SourceLabels[];
  /** The rows of docs/SOURCES.md, in ranked order. */
  sources: SourceInfo[];
  /**
   * The Sources page: a data file that is checked and approved like a page.
   * Null when the data has none, and the site no such page.
   */
  sourcesPage: SourcesPage | null;
  /**
   * The people without a page (content-people.ts), checked and approved like
   * a page. Null when the data has no such list.
   */
  people: LoadedPeople | null;
  /** God and group pages by key: `<pantheon>/<id>`. */
  gods: Map<string, LoadedGodPage>;
  /** Glossary entries by id. */
  glossary: Map<string, LoadedGlossaryEntry>;
  /** Image records by id. */
  images: Map<string, LoadedImage>;
  /** Plain pages by id. */
  plainPages: Map<string, LoadedPlainPage>;
  /** Quizzes by id (content-quiz.ts). */
  quizzes: Map<string, LoadedQuiz>;
  /** Per file key: the languages in which the file holds every text. */
  docLanguages: Map<string, string[]>;
  /** References to pages and entries that do not exist yet. Not problems. */
  pending: PendingRef[];
  /**
   * The keys of files that are there but failed the shape check. They are in
   * none of the maps above; a reference to one is not reported a second time.
   */
  unreadable: string[];
  /** Everything that is wrong. An empty list means the format check passed. */
  problems: Problem[];
}

export interface LoadOptions {
  /** The project root: the folder that holds `content/` and `docs/SOURCES.md`. Default: the working directory. */
  root?: string;
  /** The content folder, relative to the root. Default: `content`. */
  contentDir?: string;
  /** The sources list, relative to the root. Default: `docs/SOURCES.md`. */
  sourcesFile?: string;
  /** The sources, when the caller has read them already. */
  sources?: readonly SourceInfo[];
  /** The ids of the volumes of the source library. When given, a citation of another volume is a problem. */
  volumes?: Iterable<string>;
  /**
   * Texts read in place of what is on disk, by the path of a content file
   * relative to the root: what the loader would say of a file before it is
   * written.
   */
  texts?: ReadonlyMap<string, string>;
}

export class ContentError extends Error {
  override name = "ContentError";
}

/** The first part of the address of the glossary, after the language. */
export const GLOSSARY_SEGMENT = "glossary";
/** The same of the page that lists the sources (tools/lib/sources-page.ts). */
export const SOURCES_SEGMENT = "sources";
/** The same of the page the quizzes start from; each has its page below it. */
export const QUIZ_SEGMENT = "quiz";
/** The address of Compare, after the language. */
export const COMPARE_SEGMENT = "compare";

/**
 * Ids the layout uses in every page (src/layouts/Base.astro). A glossary
 * entry and a source have their id as the fragment of an address, so it must
 * not be one of them. The other ids of the templates hold a "_", which an id
 * of the content never does.
 */
export const RESERVED_IDS: readonly string[] = ["main"];

/**
 * The addresses of the pages the site makes itself, after the language, each
 * with what stands there. No pantheon and no plain page may have such an id.
 */
export const OWN_ADDRESSES: ReadonlyMap<string, string> = new Map([
  [GLOSSARY_SEGMENT, "the glossary"],
  [SOURCES_SEGMENT, "the page of the sources"],
  [BROWSE_SEGMENT, "the list of all gods"],
  [SEARCH_SEGMENT, "the search"],
  [QUIZ_SEGMENT, "the quizzes"],
  [COMPARE_SEGMENT, "the comparison"],
]);

export const DATA_DIR = "data";
export const GODS_DIR = "gods";
export const GLOSSARY_DIR = "glossary";
export const IMAGES_DIR = "images";
export const PAGES_DIR = "pages";
export const QUIZZES_DIR = "quizzes";
export const YAML_EXTENSION = ".yaml";

export const DATA_FILES = {
  languages: "languages.yaml",
  pantheons: "pantheons.yaml",
  domains: "domains.yaml",
  relations: "relations.yaml",
  glossaryKinds: "glossary-kinds.yaml",
  foreignLanguages: "foreign-languages.yaml",
  licences: "licences.yaml",
  sections: "sections.yaml",
  sourceGroups: "source-groups.yaml",
  sources: "sources.yaml",
  /** Optional: a root without it has no Sources page (tools/lib/sources-page.ts). */
  sourcesPage: "sources-page.yaml",
  /** Optional: the people without a page (tools/lib/content-people.ts). */
  people: "people.yaml",
} as const;

/** Throws a `ContentError` that lists every problem of the model. */
export function assertNoProblems(model: ContentModel): void {
  if (model.problems.length === 0) return;
  const lines = model.problems.map(formatProblem);
  throw new ContentError(
    `The content has ${lines.length} problem${lines.length === 1 ? "" : "s"}:\n${lines.join("\n")}`,
  );
}

// ---------------------------------------------------------------------------
// Looking things up

/** The key of a god or group page: `<pantheon>/<id>`. */
export function pageKey(pantheon: string, id: string): string {
  return `${pantheon}/${id}`;
}

/** A person without a page, by the key their page would have. */
export function personOf(model: ContentModel, key: string): Person | undefined {
  const people = model.people?.people ?? {};
  return Object.hasOwn(people, key) ? people[key] : undefined;
}

/** Finds a content file by key: `<pantheon>/<id>`, `glossary:<id>`, `image:<id>`, `page:<id>`, `data:sources-page`, `data:people`, `quiz:<id>`. */
export function docByKey(
  model: ContentModel,
  key: string,
): ContentFile | undefined {
  if (key.startsWith("glossary:"))
    return model.glossary.get(key.slice("glossary:".length));
  if (key.startsWith("image:"))
    return model.images.get(key.slice("image:".length));
  if (key.startsWith("page:"))
    return model.plainPages.get(key.slice("page:".length));
  if (key === SOURCES_PAGE_KEY) return model.sourcesPage ?? undefined;
  if (key === PEOPLE_KEY) return model.people ?? undefined;
  if (key.startsWith("quiz:"))
    return model.quizzes.get(key.slice("quiz:".length));
  return model.gods.get(key);
}

/**
 * Every content file of the model that is checked and approved: pages,
 * glossary entries, images, plain pages, the Sources page, the people without
 * a page and the quizzes.
 */
export function allFiles(model: ContentModel): ContentFile[] {
  return [
    ...model.gods.values(),
    ...model.glossary.values(),
    ...model.images.values(),
    ...model.plainPages.values(),
    ...(model.sourcesPage === null ? [] : [model.sourcesPage]),
    ...(model.people === null ? [] : [model.people]),
    ...model.quizzes.values(),
  ];
}

/**
 * The god and group pages of one pantheon. With `lang`, in the alphabetical
 * order of that language by main name; without, by id.
 */
export function pagesOfPantheon(
  model: ContentModel,
  pantheon: string,
  lang?: string,
): LoadedGodPage[] {
  const pages = [...model.gods.values()].filter(
    (page) => page.pantheon === pantheon,
  );
  if (lang === undefined) {
    return pages.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  const collator = new Intl.Collator(lang);
  return pages.sort((a, b) =>
    collator.compare(a.name[lang] ?? a.id, b.name[lang] ?? b.id),
  );
}

/** The page that introduces a pantheon, if there is one. */
export function introductionOf(
  model: ContentModel,
  pantheon: string,
): LoadedPlainPage | undefined {
  return [...model.plainPages.values()].find(
    (page) => page.place === "pantheon" && page.pantheon === pantheon,
  );
}

/** The languages in which a file holds every text. */
export function languagesOf(model: ContentModel, doc: ContentFile): string[] {
  return model.docLanguages.get(doc.key) ?? [];
}

/** The languages of the site in which a file is not written yet. */
export function missingLanguages(
  model: ContentModel,
  doc: ContentFile,
): string[] {
  const complete = languagesOf(model, doc);
  return model.languages
    .map((language) => language.code)
    .filter((code) => !complete.includes(code));
}

// ---------------------------------------------------------------------------
// Addresses and references

/**
 * The address of a file's page inside the site, without the site's address
 * prefix: `/<lang>/<pantheon>/<id>/` for a god or group page,
 * `/<lang>/glossary/#<id>` for a glossary entry, for the Sources page its
 * own address, for a plain page the address of its place, and
 * `/<lang>/quiz/<id>/` for a quiz. Null for what has no address of its own (an
 * image, the people without a page, the "not found" page).
 */
export function pathOf(doc: ContentFile, lang: string): string | null {
  switch (doc.fileType) {
    case "god-page":
      return `/${lang}/${doc.pantheon}/${doc.id}/`;
    case "glossary":
      return `/${lang}/${GLOSSARY_SEGMENT}/#${doc.id}`;
    case "plain-page":
      if (doc.place === "home") return `/${lang}/`;
      if (doc.place === "pantheon") return `/${lang}/${doc.pantheon ?? ""}/`;
      if (doc.place === "page") return `/${lang}/${doc.id}/`;
      return null;
    case "sources-page":
      return `/${lang}/${SOURCES_SEGMENT}/`;
    case "image":
    case "people":
      return null;
    case "quiz":
      return `/${lang}/${QUIZ_SEGMENT}/${doc.id}/`;
  }
}

export interface ResolveOptions {
  /** The language of the page the reference is on. */
  lang: string;
  /** The pantheon of the file the reference is in, for the short form `[[id|words]]`. */
  pantheon?: string | null;
  /**
   * Whether a file may be linked to in a language it is written in. Default:
   * every file. The public build passes `publicVisibility(model)`.
   */
  isVisible?: (doc: ContentFile, lang: string) => boolean;
}

export interface ResolvedLink {
  kind: RefTarget["kind"];
  /** The key of the file linked to; null for an outside address and for a page the site makes itself. */
  key: string | null;
  /** The address: a path inside the site without its prefix, or the outside address. */
  href: string;
}

/** The file a reference points to, when it exists. */
export function targetDoc(
  model: ContentModel,
  target: RefTarget,
  pantheon?: string | null,
): ContentFile | undefined {
  switch (target.kind) {
    case "page": {
      const home = target.pantheon ?? pantheon ?? null;
      return home === null
        ? undefined
        : model.gods.get(pageKey(home, target.id));
    }
    case "glossary":
      return model.glossary.get(target.id);
    case "plain":
      return model.plainPages.get(target.id);
    case "external":
      return undefined;
  }
}

/**
 * The address of a page the site makes itself, for the references
 * `page:sources` and `page:glossary`: no content file has one of these ids.
 * Undefined for any other id, null when there is no such page to show.
 */
function ownPagePath(
  model: ContentModel,
  id: string,
  options: ResolveOptions,
): string | null | undefined {
  const { lang } = options;
  if (id === SOURCES_SEGMENT) {
    const page = model.sourcesPage;
    return page !== null &&
      languagesOf(model, page).includes(lang) &&
      (options.isVisible === undefined || options.isVisible(page, lang))
      ? pathOf(page, lang)
      : null;
  }
  if (id === GLOSSARY_SEGMENT) {
    const shown = [...model.glossary.values()].some(
      (entry) =>
        languagesOf(model, entry).includes(lang) &&
        (options.isVisible === undefined || options.isVisible(entry, lang)),
    );
    return shown ? `/${lang}/${GLOSSARY_SEGMENT}/` : null;
  }
  return undefined;
}

/**
 * Resolves a reference to a link. Null means: show the plain words. That is
 * the case when the target does not exist yet, is not written in the
 * language of the page, may not be shown, has no address, or is malformed.
 */
export function resolveRef(
  model: ContentModel,
  target: RefTarget | string,
  options: ResolveOptions,
): ResolvedLink | null {
  const parsed = typeof target === "string" ? parseTarget(target) : target;
  if (typeof parsed === "string") return null;
  if (parsed.kind === "external") {
    return { kind: "external", key: null, href: parsed.url };
  }
  if (parsed.kind === "plain") {
    const own = ownPagePath(model, parsed.id, options);
    if (own === null) return null;
    if (own !== undefined) return { kind: "plain", key: null, href: own };
  }
  const doc = targetDoc(model, parsed, options.pantheon);
  if (doc === undefined) return null;
  if (!languagesOf(model, doc).includes(options.lang)) return null;
  if (options.isVisible !== undefined && !options.isVisible(doc, options.lang))
    return null;
  const href = pathOf(doc, options.lang);
  if (href === null) return null;
  return { kind: parsed.kind, key: doc.key, href };
}

export type ResolvedNode =
  | { type: "text"; text: string }
  | { type: "em"; text: string }
  | { type: "foreign"; lang: string; text: string }
  | { type: "link"; text: string; link: ResolvedLink };

/**
 * Reads the inline marks of a sentence and resolves its references: a link
 * where the target exists and may be shown, the plain words otherwise.
 */
export function resolveInline(
  model: ContentModel,
  text: string,
  options: ResolveOptions,
): ResolvedNode[] {
  const out: ResolvedNode[] = [];
  const pushText = (words: string): void => {
    const last = out[out.length - 1];
    if (last !== undefined && last.type === "text") last.text += words;
    else out.push({ type: "text", text: words });
  };
  for (const node of parseInline(text).nodes) {
    if (node.type === "ref") {
      const link = resolveRef(model, node.target, options);
      if (link === null) pushText(node.text);
      else out.push({ type: "link", text: node.text, link });
    } else if (node.type === "text") {
      pushText(node.text);
    } else {
      out.push(node);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Citations, ranks, verdicts

export interface CitationParts {
  source: string;
  /** Rank of the source in the sources list; 1 is the highest authority. */
  rank: number;
  group: string;
  author?: string;
  /** The title of the source, when it is one work. */
  title?: string;
  /** The title of the work cited, when the source holds several. */
  work?: string;
  /** The passage in words, in the language asked for ("book 11, p. 284"). */
  passage: string;
  /** The translator of the passage cited; of two, both, joined by a comma. */
  translator?: string;
  /** The language of the translation, when it is not the one asked for. */
  language?: string;
  /** True when the source is in a language we translate ourselves. */
  ourTranslation: boolean;
}

/** The words a citation is printed with, in the language of the page. */
export interface CitationWords {
  /** Before the name of a translator. */
  translatedBy: string;
  /** The short names of languages, by code, for a translation in another one. */
  languages?: Readonly<Record<string, string>>;
}

function groupOf(model: ContentModel, group: string): SourceGroup | undefined {
  return model.sourceGroups.find((item) => item.id === group);
}

/** True when the source is in a language we translate ourselves. */
export function isOurTranslation(
  model: ContentModel,
  sourceId: string,
): boolean {
  const source = model.sources.find((item) => item.id === sourceId);
  return (
    source !== undefined &&
    groupOf(model, source.group)?.ourTranslation === true
  );
}

/**
 * True when a statement rests only on sources we translate ourselves; its
 * citation is then marked "our translation".
 */
export function restsOnOurTranslation(
  model: ContentModel,
  cites: readonly Citation[] | undefined,
): boolean {
  return (
    cites !== undefined &&
    cites.length > 0 &&
    cites.every((cite) => isOurTranslation(model, cite.source))
  );
}

/** The parts a citation is printed from, in one language. Throws on a source the model does not know. */
export function citationParts(
  model: ContentModel,
  cite: Citation,
  lang: string,
): CitationParts {
  const source = model.sources.find((item) => item.id === cite.source);
  const labels = model.sourceLabels.find((item) => item.id === cite.source);
  if (source === undefined || labels === undefined) {
    throw new ContentError(`unknown source "${cite.source}"`);
  }
  const parts: CitationParts = {
    source: source.id,
    rank: source.rank,
    group: source.group,
    passage: printedPassage(
      model.root,
      {
        source: source.id,
        work: cite.work,
        passage: localise(cite.passage, lang) ?? "",
        works: Object.keys(labels.works),
      },
      lang,
    ),
    ourTranslation: isOurTranslation(model, cite.source),
  };
  const author = localise(labels.author, lang);
  if (author !== undefined) parts.author = author;
  const title = localise(labels.title, lang);
  if (title !== undefined) parts.title = title;
  const work =
    cite.work === undefined || !Object.hasOwn(labels.works, cite.work)
      ? undefined
      : localise(labels.works[cite.work]?.title, lang);
  if (work !== undefined) parts.work = work;
  // The translator is read from the stored passage, in the default language
  // of the site: a passage may be written in words of its own for each language.
  const translators = translatorsOf(
    labels,
    cite.work,
    localise(cite.passage, model.defaultLanguage) ?? "",
  ) ?? [
    // Whose passage it is cannot be told (the format check reports it), so
    // no one is named for another's work: every translator is named.
    labels.translator ?? "",
    ...(labels.otherTranslators ?? []).map((part) => part.translator),
  ];
  if (translators.length > 0) {
    parts.translator = translators.join(", ");
    if (labels.language !== undefined && labels.language !== lang) {
      parts.language = labels.language;
    }
  }
  return parts;
}

/** A title that a citation prints. */
export interface CitationTitle {
  text: string;
  /**
   * True for the title of a work, which is set off (in italics). False for
   * the name of a part of a book that has a title of its own: a poem of a
   * collection, a part of a treatise. It is printed plain.
   */
  marked: boolean;
}

/**
 * The titles of a citation, in the order they are printed: the title of the
 * source, then the work cited. The work is set off when it stands alone (a
 * source that holds several works and has no title of its own); under a
 * title of the source it is a part of that book and is printed plain.
 */
export function citationTitles(parts: CitationParts): CitationTitle[] {
  const titles: CitationTitle[] = [];
  if (parts.title !== undefined) {
    titles.push({ text: parts.title, marked: true });
  }
  if (parts.work !== undefined) {
    titles.push({ text: parts.work, marked: parts.title === undefined });
  }
  return titles;
}

/** A passage that opens with a number follows its title after a space. */
const OPENS_WITH_NUMBER = /^\p{Nd}/u;

/**
 * A citation as one line of text with `*` around the titles of works:
 * author, title, work and passage, then the translator after the word the
 * caller gives for "translated by" in the language of the page.
 *
 * One pair of brackets closes the line when there is something to say in it:
 * the language of a translation that is not in the language of the page, and
 * the `remark` of the caller, such as the mark of our own translation.
 *
 * A passage that opens with a number follows the title after a space
 * ("*Theogony* 453–506"); one that opens with a word follows after a comma
 * ("*Odyseja*, pieśń 11, s. 284"). The words come from `citationParts`.
 */
export function formatCitation(
  parts: CitationParts,
  words: CitationWords,
  remark?: string,
): string {
  const titles = citationTitles(parts).map((title) =>
    title.marked ? `*${title.text}*` : title.text,
  );
  const last = titles.pop();
  let located = parts.passage;
  if (last !== undefined) {
    if (parts.passage === "") located = last;
    else if (OPENS_WITH_NUMBER.test(parts.passage)) {
      located = `${last} ${parts.passage}`;
    } else located = `${last}, ${parts.passage}`;
  }
  const head = [parts.author, ...titles, located].filter(
    (part) => part !== undefined && part !== "",
  );
  const tail =
    parts.translator === undefined
      ? ""
      : `, ${words.translatedBy} ${parts.translator}`;
  const inBrackets = [
    parts.language === undefined
      ? undefined
      : (words.languages?.[parts.language] ?? parts.language),
    remark,
  ].filter((item) => item !== undefined);
  const end = inBrackets.length === 0 ? "" : ` (${inBrackets.join("; ")})`;
  return `${head.join(", ")}${tail}${end}`;
}

/** The rank of a source: 1 is the highest authority. Undefined for an unknown source. */
export function rankOf(
  model: ContentModel,
  sourceId: string,
): number | undefined {
  return model.sources.find((source) => source.id === sourceId)?.rank;
}

/** The best (lowest) rank among the sources of some citations; null when there is none. */
export function bestRank(
  model: ContentModel,
  cites: readonly Citation[] | undefined,
): number | null {
  let best: number | null = null;
  for (const cite of cites ?? []) {
    const rank = rankOf(model, cite.source);
    if (rank !== undefined && (best === null || rank < best)) best = rank;
  }
  return best;
}

/**
 * The statements of the main version that a variant differs from: the one
 * claim, symbol or relative its `of` names, or every claim of the myth it
 * names. A relative that belongs to a variant is not of the main version.
 */
export function variantTargets(
  page: LoadedGodPage,
  variant: Variant,
): Citable[] {
  const all = citables(page).filter(
    (citable) =>
      !citable.where.startsWith("variant:") &&
      !(citable.kind === "relative" && citable.item.variant !== undefined),
  );
  const myth = (page.myths ?? []).find((item) => item.id === variant.of);
  if (myth !== undefined)
    return all.filter((citable) => citable.where === `myth:${myth.id}`);
  return all.filter(
    (citable) =>
      citable.ref === variant.of &&
      citable.kind !== "domain" &&
      citable.kind !== "name",
  );
}

/** The statements a variant makes itself: its claims, and the relatives that belong to it. */
export function variantStatements(
  page: LoadedGodPage,
  variant: Variant,
): Citable[] {
  return citables(page).filter(
    (citable) =>
      citable.where === `variant:${variant.id}` ||
      (citable.kind === "relative" && citable.item.variant === variant.id),
  );
}

/** `current`: the verdict was given for the statement as it is now. `stale`: the statement has changed since. */
export type CheckState = "current" | "stale" | "none";

/** Whether the verdict of a statement still belongs to its text and citations. */
export function checkState(model: ContentModel, citable: Judged): CheckState {
  if (citable.kind === "name" || citable.item.check === undefined)
    return "none";
  return citable.item.check.fingerprint ===
    checkFingerprint(citable, model.defaultLanguage)
    ? "current"
    : "stale";
}

// ---------------------------------------------------------------------------
// The page template

export type TemplateState = "filled" | "not-known" | "missing";

/** The parts of the template of a god or group page: the fixed ones, then the sections of its pantheon. */
export function templateFieldNames(
  model: ContentModel,
  page: LoadedGodPage,
): string[] {
  const pantheon = model.pantheons.find((item) => item.id === page.pantheon);
  return [...TEMPLATE_FIELDS, ...(pantheon?.sections ?? [])];
}

export function templateFieldFilled(
  page: LoadedGodPage,
  field: string,
): boolean {
  switch (field) {
    case "original":
      return page.original !== undefined;
    case "otherNames":
      return page.otherNames !== undefined;
    case "domains":
      return page.domains !== undefined;
    case "symbols":
      return page.symbols !== undefined;
    case "relatives":
      return page.relatives !== undefined;
    case "myths":
      return page.myths !== undefined;
    case "variants":
      return page.variants !== undefined;
    case "image":
      return page.image !== undefined;
    default:
      return (page.sections ?? []).some((section) => section.kind === field);
  }
}

/**
 * For every part of the page template: filled, marked as not known from the
 * sources, or missing. A page is complete when nothing is missing.
 */
export function templateStatus(
  model: ContentModel,
  page: LoadedGodPage,
): { field: string; state: TemplateState }[] {
  return templateFieldNames(model, page).map((field) => ({
    field,
    state: templateFieldFilled(page, field)
      ? "filled"
      : (page.notKnown ?? []).includes(field)
        ? "not-known"
        : "missing",
  }));
}

/** The quotes of a file that pages in `lang` show, each with its citation. */
export function shownQuotesOf(
  doc: ContentFile,
  lang: string,
): { path: PathSegment[]; cite: Citation; text: string; ours: boolean }[] {
  const out: {
    path: PathSegment[];
    cite: Citation;
    text: string;
    ours: boolean;
  }[] = [];
  for (const list of citeLists(doc)) {
    list.cites.forEach((cite, i) => {
      for (const quote of shownQuotes(cite, lang)) {
        out.push({
          path: [...list.path, i],
          cite,
          text: quote.text,
          ours: quote.ours,
        });
      }
    });
  }
  return out;
}
