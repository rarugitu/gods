// The content of this build, read once, and the pages made from it. The
// build stops here when the content may not be built (site-content.ts).

import type { LoadedGodPage } from "../../tools/lib/content.ts";
import { servedImage } from "../../tools/lib/images.ts";
import type { ServedImage } from "../../tools/lib/images.ts";
import { familyView, placeId, relatedIds } from "./family-view.ts";
import { textsFor } from "./i18n-texts.ts";
import { pageAt, sitePages, versionsOf } from "./pages.ts";
import type { SitePage } from "./pages.ts";
import { loadSiteContent } from "./site-content.ts";
import { build, languageOf } from "./site.ts";
import type { Language } from "./site.ts";
import { shownImages, visibility } from "./visibility.ts";
import type { ViewOptions } from "./views.ts";

export const model = loadSiteContent(build);
export const isVisible = visibility(model, build.state);
/** Every content page of this build, in every language. */
export const pages = sitePages(model, build.state);
/** The images this build shows. No other image file is in the build. */
export const images = shownImages(model, isVisible);
/** The files the build has of each of them, by the id of the image. */
export const servedImages: ReadonlyMap<string, ServedImage> = new Map(
  await Promise.all(
    images.map(
      async (image) => [image.id, await servedImage(model, image)] as const,
    ),
  ),
);

/** What the view of a page needs to know of this build. */
export function viewOptions(lang: string): ViewOptions {
  return {
    model,
    state: build.state,
    lang,
    words: textsFor(languageOf(lang)).notes,
    images: servedImages,
  };
}

export interface PageVersion {
  readonly language: Language;
  /** Site path of the page in that language. */
  readonly path: string;
}

/** The languages a page exists in, each with its address, for the language switch. */
export function versions(page: SitePage): PageVersion[] {
  return versionsOf(pages, page).map((other) => ({
    language: languageOf(other.lang),
    path: other.path,
  }));
}

/** The pages of one kind, as `getStaticPaths` entries of a route. */
export function pagesOfKind<K extends SitePage["kind"]>(
  kind: K,
): Extract<SitePage, { kind: K }>[] {
  return pages.filter(
    (page): page is Extract<SitePage, { kind: K }> => page.kind === kind,
  );
}

/** The page of one kind in one language, if this build has it. */
export function pageOfKind<K extends SitePage["kind"]>(
  kind: K,
  lang: string,
): Extract<SitePage, { kind: K }> | undefined {
  return pagesOfKind(kind).find((page) => page.lang === lang);
}

export { pageAt };

const familyPlaces = new Map<string, ReadonlySet<string>>();

/**
 * Where the family tree of its pantheon shows a god: the path of the tree
 * with the place in it. Null when this build has no such tree, when the god
 * is named in it beside someone else only, or when it has no relation of the
 * god to show.
 */
export function familyPlaceOf(doc: LoadedGodPage, lang: string): string | null {
  const tree = pagesOfKind("family").find(
    (page) => page.lang === lang && page.pantheon.id === doc.pantheon,
  );
  if (tree === undefined) return null;
  const known = familyPlaces.get(tree.path);
  const places =
    known ??
    new Set(
      relatedIds(
        familyView(tree.pantheon.id, tree.pages, viewOptions(lang)).roots,
      ),
    );
  if (known === undefined) familyPlaces.set(tree.path, places);
  const id = placeId(doc.key);
  return places.has(id) ? `${tree.path}#${id}` : null;
}
