// The site's settings and its list of languages, read from the two files that
// hold them. The site templates, the checks and the browser tests all read
// them through this module, so each setting lives in one place:
//
//   site.config.json              address, address prefix, release switch
//   content/data/languages.yaml   the languages, in display order

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parse as parseYaml } from "yaml";
import { z } from "zod";

export class SiteConfigError extends Error {
  override name = "SiteConfigError";
}

const SiteConfigSchema = z.strictObject({
  /** Origin of the public site, without a path: `https://example.org`. */
  site: z
    .url({ protocol: /^https?$/ })
    .refine((value) => new URL(value).pathname === "/", {
      message: "must be an origin without a path; the path belongs in `base`",
    }),
  /** Address prefix of the site: `/` or `/name`. The one place it is set. */
  base: z.string().regex(/^\/(?:[^/?#\s]+(?:\/[^/?#\s]+)*)?$/, {
    message: 'must be "/" or start with "/" and not end with "/"',
  }),
  /** False until the owner signs off phase 1 (used from task 2.5). */
  released: z.boolean(),
});

export type SiteConfig = z.infer<typeof SiteConfigSchema>;

export interface Language {
  /** BCP 47 code; also the first part of every address in this language. */
  readonly code: string;
  /** The language's own name for itself. */
  readonly name: string;
  /** True for the one language the bare address falls back to. */
  readonly default: boolean;
}

// A BCP 47 tag in its usual spelling: `en`, `pl`, `pt-BR`, `sr-Latn`.
const LANGUAGE_CODE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

const LanguagesSchema = z.record(
  z.string(),
  z.strictObject({
    name: z.string().min(1),
    default: z.boolean().optional(),
  }),
);

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map(
      (issue) =>
        `${issue.path.length > 0 ? issue.path.join(".") : "(file)"}: ${issue.message}`,
    )
    .join("; ");
}

function readText(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch (cause) {
    throw new SiteConfigError(`Cannot read ${path}`, { cause });
  }
}

/** Reads `site.config.json` from the repository root. */
export function loadSiteConfig(root: string = process.cwd()): SiteConfig {
  const path = join(root, "site.config.json");
  let data: unknown;
  try {
    data = JSON.parse(readText(path));
  } catch (cause) {
    if (cause instanceof SiteConfigError) throw cause;
    throw new SiteConfigError(`${path} is not valid JSON`, { cause });
  }
  const result = SiteConfigSchema.safeParse(data);
  if (!result.success) {
    throw new SiteConfigError(`${path}: ${formatIssues(result.error)}`);
  }
  return result.data;
}

/**
 * Reads `content/data/languages.yaml`. The order of the file is the display
 * order. Exactly one language must be the default.
 */
export function loadLanguages(
  root: string = process.cwd(),
): readonly Language[] {
  const path = join(root, "content", "data", "languages.yaml");
  let data: unknown;
  try {
    data = parseYaml(readText(path));
  } catch (cause) {
    if (cause instanceof SiteConfigError) throw cause;
    throw new SiteConfigError(`${path} is not valid YAML`, { cause });
  }
  const result = LanguagesSchema.safeParse(data);
  if (!result.success) {
    throw new SiteConfigError(`${path}: ${formatIssues(result.error)}`);
  }
  const languages = Object.entries(result.data).map(
    ([code, entry]): Language => ({
      code,
      name: entry.name,
      default: entry.default === true,
    }),
  );
  for (const { code } of languages) {
    if (!LANGUAGE_CODE.test(code)) {
      throw new SiteConfigError(
        `${path}: "${code}" is not a BCP 47 language code such as "en" or "pt-BR"`,
      );
    }
  }
  if (languages.length === 0) {
    throw new SiteConfigError(`${path}: lists no language`);
  }
  const defaults = languages.filter((language) => language.default);
  if (defaults.length !== 1) {
    throw new SiteConfigError(
      `${path}: exactly one language must have \`default: true\`, found ${defaults.length}`,
    );
  }
  const lowerCased = languages.map((language) => language.code.toLowerCase());
  if (new Set(lowerCased).size !== lowerCased.length) {
    throw new SiteConfigError(`${path}: two codes differ only in letter case`);
  }
  return languages;
}

/** The language the bare address falls back to. */
export function defaultLanguage(languages: readonly Language[]): Language {
  const found = languages.find((language) => language.default);
  if (found === undefined) {
    throw new SiteConfigError("The list of languages has no default language");
  }
  return found;
}

/**
 * Puts the address prefix in front of a site path.
 *
 *   joinBase("/gods", "/en/")  →  "/gods/en/"
 *   joinBase("/", "/en/")      →  "/en/"
 *   joinBase("/gods", "/")     →  "/gods/"
 *
 * `path` is a path inside the site and must start with "/". A query or a
 * fragment may follow it.
 */
export function joinBase(base: string, path: string): string {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new SiteConfigError(
      `A site path must start with one "/": got ${JSON.stringify(path)}`,
    );
  }
  const prefix = base.endsWith("/") ? base.slice(0, -1) : base;
  return `${prefix}${path}`;
}

/** The address prefix as a directory: `/gods/` for `/gods`, `/` for `/`. */
export function baseDirectory(base: string): string {
  return joinBase(base, "/");
}

/** Full public address of a site path: origin, prefix and path. */
export function absoluteUrl(config: SiteConfig, path: string): string {
  return new URL(joinBase(config.base, path), config.site).href;
}
