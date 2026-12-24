// The index of the search: where it stands in a built site and what its file
// looks like. The build makes one per language (src/lib/search-index.ts), the
// browser reads it (public/scripts/search.js), and the check of the built
// site compares every text in it with the content (tools/check/built-site.ts).
//
// Every text stands in it as the page prints it, sentence by sentence, so
// that the check can tell whose text it is.

import { z } from "zod";

/** The address of the list of all gods, after the language: `/en/gods/`. */
export const BROWSE_SEGMENT = "gods";
/**
 * The address of the search page, after the language, and the folder of the
 * indexes: `/en/search/`, `/search/en.json`.
 */
export const SEARCH_SEGMENT = "search";

/** The site path of the index of a language. */
export function indexPath(lang: string): string {
  return `/${SEARCH_SEGMENT}/${lang}.json`;
}

/** A label, or "" for none, then the texts under it. */
const Part = z.array(z.string()).min(1);

const EntrySchema = z.strictObject({
  /** The site path of the page, without the address prefix. */
  path: z.string().startsWith("/"),
  name: z.string().min(1),
  /** What the page is: its mythology, "Group", "Glossary". */
  about: z.array(z.string()),
  /**
   * Other words for the mythology it belongs to, "Greek gods": they are found
   * like those of `about`, and no result shows them.
   */
  kin: z.array(z.string()),
  /** The original form and the other spellings: label, form, language tag. */
  names: z.array(z.tuple([z.string(), z.string(), z.string()])),
  /** Short lists: domains, symbols, relatives. */
  facts: z.array(Part),
  /** The running text, under the headings of the page. */
  text: z.array(Part),
});

export const SearchIndexSchema = z.array(EntrySchema);
export type SearchEntry = z.infer<typeof EntrySchema>;
