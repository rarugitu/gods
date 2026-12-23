// What the templates know about the site: its settings, its languages, what
// this build shows and the one way to build an address. No template writes
// an address by hand, and no template decides what may be shown.

import {
  absoluteUrl as absoluteUrlFor,
  defaultLanguage as defaultLanguageOf,
  joinBase,
  loadLanguages,
  loadSiteConfig,
  resolveBuild,
} from "../../tools/lib/site.ts";
import type { Language } from "../../tools/lib/site.ts";

export type { Language };

export const siteConfig = loadSiteConfig();

/**
 * What this build makes: the public site or the draft preview, released or
 * not. The environment variables it reads are described at `BUILD_ENV` in
 * tools/lib/site.ts; astro.config.ts prints the result in the build log.
 */
export const build = resolveBuild({
  released: siteConfig.released,
  env: process.env,
  dev: import.meta.env.DEV,
});

export const languages = loadLanguages(build.contentRoot);
export const defaultLanguage = defaultLanguageOf(languages);

/** The language with a code. Every code a page has is in the list. */
export function languageOf(code: string): Language {
  const found = languages.find((language) => language.code === code);
  if (found === undefined) throw new Error(`"${code}" is not a language`);
  return found;
}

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
 * language: `/` for the language's start page, `/greek/zeus/` for a page.
 */
export function localizedPath(language: Language, route: string): string {
  if (!route.startsWith("/")) {
    throw new Error(
      `A route must start with "/": got ${JSON.stringify(route)}`,
    );
  }
  return `/${language.code}${route}`;
}
