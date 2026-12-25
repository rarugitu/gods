// What the browser tests know about the site under test. Paths are relative
// to the site's root (the `baseURL` of playwright.config.ts), so the tests
// hold no address prefix.

import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

import {
  defaultLanguage as defaultLanguageOf,
  loadLanguages,
  loadSiteConfig,
} from "../../tools/lib/site.ts";

export const languages = loadLanguages();
export const defaultLanguage = defaultLanguageOf(languages);
/** The release switch: which of its two states the public build shows. */
export const released = loadSiteConfig().released;

/** The bare address: the site's root. */
export const BARE_ADDRESS = "./";
/** An address that has no page. */
export const MISSING_ADDRESS = "no-such-page/";

/** Path of a language's start page, relative to the site's root. */
export function startPage(code: string): string {
  return `${code}/`;
}

/** The script that sends a visitor of the bare address to a language. */
const REDIRECT_SCRIPT = /\/scripts\/language-redirect\.js$/;

export interface PageType {
  readonly name: string;
  /** Path relative to the site's root. */
  readonly path: string;
  /** True for the page that leaves for another page as soon as it loads. */
  readonly redirects: boolean;
}

/**
 * One page of every type the site has, for the tests that must hold on every
 * page type.
 */
export const PAGE_TYPES: readonly PageType[] = [
  ...languages.map((language) => ({
    name: `start page (${language.code})`,
    path: startPage(language.code),
    redirects: false,
  })),
  { name: "bare address", path: BARE_ADDRESS, redirects: true },
  { name: "not found", path: MISSING_ADDRESS, redirects: false },
];

/**
 * Opens a page of PAGE_TYPES and stays on it: the script that would leave the
 * bare address is not loaded, so the page is the one a visitor without
 * scripts sees, while the test's own scripts can still run on it.
 */
export async function openAndStay(
  page: Page,
  pageType: PageType,
): Promise<void> {
  if (pageType.redirects) {
    await page.route(REDIRECT_SCRIPT, (route) => route.abort());
  }
  const response = await page.goto(pageType.path);
  expect(page.url()).toBe(response?.url());
}
