// What the templates know about the site: its settings, its languages and the
// one way to build an address. No template writes an address by hand.

import {
  absoluteUrl as absoluteUrlFor,
  defaultLanguage as defaultLanguageOf,
  joinBase,
  loadLanguages,
  loadSiteConfig,
} from "../../tools/lib/site.ts";
import type { Language } from "../../tools/lib/site.ts";

export type { Language };

export const siteConfig = loadSiteConfig();
export const languages = loadLanguages();
export const defaultLanguage = defaultLanguageOf(languages);

/**
 * Address of a page or file of the site, with the address prefix.
 * `href("/en/")` is `/gods/en/` while the prefix is `/gods`.
 */
export function href(path: string): string {
  return joinBase(siteConfig.base, path);
}

/** Full public address, for `canonical` and `hreflang` links. */
export function absoluteUrl(path: string): string {
  return absoluteUrlFor(siteConfig, path);
}

/**
 * Site path of a page in one language. `route` is the part after the
 * language: `/` for the language's start page, `/gods/zeus/` later on.
 */
export function localizedPath(language: Language, route: string): string {
  if (!route.startsWith("/")) {
    throw new Error(
      `A route must start with "/": got ${JSON.stringify(route)}`,
    );
  }
  return `/${language.code}${route}`;
}
