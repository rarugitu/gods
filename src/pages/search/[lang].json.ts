// The index of the search, one file per language: `/search/<lang>.json`. It
// is there when the search page is; before the release the public build has
// neither.

import type { APIRoute } from "astro";

import { pages, pagesOfKind, viewOptions } from "../../lib/content.ts";
import { textsFor } from "../../lib/i18n-texts.ts";
import { searchIndex } from "../../lib/search-index.ts";
import { languageOf } from "../../lib/site.ts";

export function getStaticPaths() {
  return pagesOfKind("search").map(({ lang }) => ({ params: { lang } }));
}

export const GET: APIRoute = ({ params }) => {
  const lang = params["lang"] ?? "";
  return new Response(
    JSON.stringify(
      searchIndex(pages, viewOptions(lang), textsFor(languageOf(lang))),
    ),
    { headers: { "Content-Type": "application/json" } },
  );
};
