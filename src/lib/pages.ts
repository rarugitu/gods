// The pages of the site: which addresses a build has, in which languages,
// and what each one shows. Every route asks this list for its pages, the
// language switch asks it for the other versions of a page, and nothing is
// built that is not in it.
//
// Pure: a content model and the state of the build go in, a list comes out.

import {
  GLOSSARY_SEGMENT,
  QUIZ_SEGMENT,
  SOURCES_SEGMENT,
  introductionOf,
  pagesOfPantheon,
  pathOf,
} from "../../tools/lib/content.ts";
import type {
  ContentModel,
  LoadedGlossaryEntry,
  LoadedGodPage,
  LoadedPlainPage,
  LoadedQuiz,
  Pantheon,
} from "../../tools/lib/content.ts";
import { COMPARE_SEGMENT } from "../../tools/lib/compare.ts";
import { FAMILY_SEGMENT, tellsOfFamily } from "../../tools/lib/family.ts";
import {
  BROWSE_SEGMENT,
  SEARCH_SEGMENT,
} from "../../tools/lib/search-index.ts";
import type { SiteState } from "../../tools/lib/site.ts";
import type { SourcesPage } from "../../tools/lib/sources-page.ts";
import { visibility } from "./visibility.ts";

interface PageBase {
  /** The language code of the page. */
  readonly lang: string;
  /** The site path, without the address prefix: `/en/greek/zeus/`. */
  readonly path: string;
  /** What the versions of one page share: the path after the language. */
  readonly slug: string;
}

export type SitePage =
  /** The start page of a language; `doc` is the home page of the content when it may be shown. */
  | (PageBase & { kind: "home"; doc: LoadedPlainPage | null })
  /** A pantheon: its introduction when it may be shown, and its pages. */
  | (PageBase & {
      kind: "pantheon";
      pantheon: Pantheon;
      intro: LoadedPlainPage | null;
      pages: LoadedGodPage[];
    })
  | (PageBase & { kind: "god"; doc: LoadedGodPage })
  /** The family tree of a pantheon. */
  | (PageBase & {
      kind: "family";
      pantheon: Pantheon;
      pages: LoadedGodPage[];
    })
  | (PageBase & { kind: "glossary"; entries: LoadedGlossaryEntry[] })
  | (PageBase & { kind: "plain"; doc: LoadedPlainPage })
  /** The ranked list of the sources (tools/lib/sources-view.ts). */
  | (PageBase & { kind: "sources"; sources: SourcesPage })
  /** The list of every god of every pantheon, with its filters. */
  | (PageBase & { kind: "browse"; pages: LoadedGodPage[] })
  /** Two or three gods side by side, chosen from every pantheon. */
  | (PageBase & { kind: "compare"; pages: LoadedGodPage[] })
  /** The page the quizzes start from, in the order of their pantheons. */
  | (PageBase & { kind: "quizzes"; quizzes: LoadedQuiz[] })
  | (PageBase & { kind: "quiz"; doc: LoadedQuiz })
  /** The search, in the pages of its language. */
  | (PageBase & { kind: "search" })
  /** The table of every file and its state. Draft build only. */
  | (PageBase & { kind: "status" });

/**
 * First part of the address of the draft preview's own pages. It is not a
 * language code (too long to be one), so it clashes with no page.
 */
export const PREVIEW_SEGMENT = "preview";

/** The kinds of page the search finds, in the order of equally good results. */
export const SEARCHED_KINDS = ["god", "pantheon", "glossary", "plain"] as const;

function isSearched(page: SitePage): boolean {
  return SEARCHED_KINDS.some((kind) => kind === page.kind);
}

function inLanguage(lang: string, slug: string): PageBase {
  return { lang, path: `/${lang}${slug}`, slug };
}

/**
 * Every page a build has besides the bare address and "not found". Before
 * the release the public build has none: its start pages are the "coming
 * soon" page, which is not content.
 */
export function sitePages(model: ContentModel, state: SiteState): SitePage[] {
  if (state === "coming-soon") return [];
  const isVisible = visibility(model, state);
  const pages: SitePage[] = [];

  for (const { code: lang } of model.languages) {
    const home = [...model.plainPages.values()].find(
      (page) => page.place === "home" && isVisible(page, lang),
    );
    pages.push({ kind: "home", ...inLanguage(lang, "/"), doc: home ?? null });

    const listed: LoadedGodPage[] = [];
    for (const pantheon of [...model.pantheons].sort(
      (a, b) => a.order - b.order,
    )) {
      const candidate = introductionOf(model, pantheon.id);
      const intro =
        candidate !== undefined && isVisible(candidate, lang)
          ? candidate
          : null;
      const gods = pagesOfPantheon(model, pantheon.id, lang).filter((page) =>
        isVisible(page, lang),
      );
      // The public site has no empty lists. The preview shows every
      // pantheon, so that an empty one is seen to be empty.
      if (state === "draft" || intro !== null || gods.length > 0) {
        pages.push({
          kind: "pantheon",
          ...inLanguage(lang, `/${pantheon.id}/`),
          pantheon,
          intro,
          pages: gods,
        });
      }
      if (tellsOfFamily(model, gods)) {
        pages.push({
          kind: "family",
          ...inLanguage(lang, `/${pantheon.id}/${FAMILY_SEGMENT}/`),
          pantheon,
          pages: gods,
        });
      }
      listed.push(...gods);
      for (const doc of gods) {
        pages.push({
          kind: "god",
          ...inLanguage(lang, `/${pantheon.id}/${doc.id}/`),
          doc,
        });
      }
    }

    const collator = new Intl.Collator(lang);
    const entries = [...model.glossary.values()]
      .filter((entry) => isVisible(entry, lang))
      .sort((a, b) =>
        collator.compare(a.term[lang] ?? a.id, b.term[lang] ?? b.id),
      );
    if (entries.length > 0) {
      pages.push({
        kind: "glossary",
        ...inLanguage(lang, `/${GLOSSARY_SEGMENT}/`),
        entries,
      });
    }

    for (const doc of model.plainPages.values()) {
      if (doc.place === "page" && isVisible(doc, lang)) {
        pages.push({ kind: "plain", ...inLanguage(lang, `/${doc.id}/`), doc });
      }
    }

    if (model.sourcesPage !== null && isVisible(model.sourcesPage, lang)) {
      pages.push({
        kind: "sources",
        ...inLanguage(lang, `/${SOURCES_SEGMENT}/`),
        sources: model.sourcesPage,
      });
    }

    const orderOf = (quiz: LoadedQuiz): number =>
      model.pantheons.find((item) => item.id === quiz.pantheon)?.order ??
      Number.MAX_SAFE_INTEGER;
    const quizzes = [...model.quizzes.values()]
      .filter((quiz) => isVisible(quiz, lang))
      // A quiz across mythologies comes last.
      .sort((a, b) => orderOf(a) - orderOf(b));
    if (quizzes.length > 0) {
      pages.push({
        kind: "quizzes",
        ...inLanguage(lang, `/${QUIZ_SEGMENT}/`),
        quizzes,
      });
    }
    for (const doc of quizzes) {
      pages.push({
        kind: "quiz",
        ...inLanguage(lang, `/${QUIZ_SEGMENT}/${doc.id}/`),
        doc,
      });
    }

    // Neither is there while it would have nothing to show.
    if (listed.length > 0) {
      pages.push({
        kind: "browse",
        ...inLanguage(lang, `/${BROWSE_SEGMENT}/`),
        pages: listed,
      });
    }
    if (listed.length > 1) {
      pages.push({
        kind: "compare",
        ...inLanguage(lang, `/${COMPARE_SEGMENT}/`),
        pages: listed,
      });
    }
    if (pages.some((page) => page.lang === lang && isSearched(page))) {
      pages.push({
        kind: "search",
        ...inLanguage(lang, `/${SEARCH_SEGMENT}/`),
      });
    }
  }

  if (state === "draft") {
    for (const { code: lang } of model.languages) {
      pages.push({
        kind: "status",
        lang,
        path: `/${PREVIEW_SEGMENT}/${lang}/`,
        slug: `/${PREVIEW_SEGMENT}/*/`,
      });
    }
  }

  // The addresses are the loader's (`pathOf`), and no two pages share one.
  const seen = new Set<string>();
  for (const page of pages) {
    if ("doc" in page && page.doc !== null && page.kind !== "home") {
      const expected = pathOf(page.doc, page.lang);
      if (expected !== page.path) {
        throw new Error(
          `${page.doc.key} would be built at ${page.path}, but its address is ${String(expected)}`,
        );
      }
    }
    if (seen.has(page.path)) {
      throw new Error(`Two pages have the address ${page.path}`);
    }
    seen.add(page.path);
  }
  return pages;
}

/** The versions of a page in every language it exists in, in the order of the languages. */
export function versionsOf(
  pages: readonly SitePage[],
  page: SitePage,
): SitePage[] {
  return pages.filter((other) => other.slug === page.slug);
}

/** The page at a site path, if the build has one. */
export function pageAt(
  pages: readonly SitePage[],
  path: string,
): SitePage | undefined {
  return pages.find((page) => page.path === path);
}
