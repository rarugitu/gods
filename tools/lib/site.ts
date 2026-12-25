// The site's settings and its list of languages, read from the two files that
// hold them. The site templates, the checks and the browser tests all read
// them through this module, so each setting lives in one place:
//
//   site.config.json              address, address prefix, release switch
//   content/data/languages.yaml   the languages, in display order
//
// It also decides WHICH site a build makes (`resolveBuild`): the public one
// or the draft preview, before the release or after it.

import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";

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
  /**
   * The release switch. False until the owner signs off phase 1: the public
   * build is then the "coming soon" page alone. True: the public build shows
   * the approved pages.
   */
  released: z.boolean(),
  /** The page that takes a new error report, without a query. */
  issues: z.url({ protocol: /^https$/ }).refine((value) => {
    const { search, hash } = new URL(value);
    return search === "" && hash === "";
  }, "must be an address without a query: the site adds what the report says"),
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
export function absoluteUrl(
  config: Pick<SiteConfig, "site" | "base">,
  path: string,
): string {
  return new URL(joinBase(config.base, path), config.site).href;
}

// ---------------------------------------------------------------------------
// Which site a build makes

/**
 * `public`: the site that is deployed. `draft`: the preview with every page,
 * approved or not, for the owner and the agents.
 */
export type BuildMode = "public" | "draft";

/**
 * What a build shows:
 *
 *   coming-soon   public build, not released: the "coming soon" page alone
 *   released      public build, released: the approved pages only
 *   draft         draft build: every page, drafts marked with a banner
 */
export type SiteState = "coming-soon" | "released" | "draft";

/**
 * The environment variables a build reads. Nothing else in the environment
 * changes what is built.
 *
 *   NUMINA_BUILD          `draft` or `public`. Without it `astro build` makes
 *                         the public build and `astro dev` the draft preview,
 *                         so a draft build is never made by leaving something
 *                         out.
 *   NUMINA_RELEASED       `true` or `false`: overrides `released` of
 *                         site.config.json. For the checks, which build both
 *                         states of the public site without editing the file.
 *   NUMINA_CONTENT_ROOT   A project root (a folder with `content/` and
 *                         `docs/SOURCES.md`) to read instead of the
 *                         repository. For the checks, which build a fixture.
 *
 * The last two are overrides: a build that uses one says so in its log.
 */
export const BUILD_ENV = {
  mode: "NUMINA_BUILD",
  released: "NUMINA_RELEASED",
  contentRoot: "NUMINA_CONTENT_ROOT",
} as const;

export interface BuildSettings {
  readonly mode: BuildMode;
  /** The release switch as this build reads it. */
  readonly released: boolean;
  readonly state: SiteState;
  /** The project root whose `content/` and `docs/SOURCES.md` are read. */
  readonly contentRoot: string;
  /** The overrides in force, as `NAME=value`, for the build log. */
  readonly overrides: readonly string[];
}

export interface ResolveBuildOptions {
  /** `released` of site.config.json. */
  readonly released: boolean;
  /** The environment (`process.env`). */
  readonly env: Readonly<Record<string, string | undefined>>;
  /** True for the development server (`astro dev`). */
  readonly dev: boolean;
  /** The repository root. Default: the working directory. */
  readonly root?: string;
}

/** What a build shows, from its mode and the release switch. */
export function siteState(mode: BuildMode, released: boolean): SiteState {
  if (mode === "draft") return "draft";
  return released ? "released" : "coming-soon";
}

/**
 * Decides what a build makes. The default is always the public build with
 * the release switch of site.config.json: a draft build takes
 * `NUMINA_BUILD=draft` (or the development server), and a value that is not
 * understood stops the build instead of falling back to anything.
 */
export function resolveBuild(options: ResolveBuildOptions): BuildSettings {
  const { env } = options;
  const root = options.root ?? process.cwd();
  const given = (name: string): string | undefined => {
    const value = env[name]?.trim();
    return value === undefined || value === "" ? undefined : value;
  };
  const overrides: string[] = [];

  const modeText = given(BUILD_ENV.mode);
  let mode: BuildMode;
  if (modeText === undefined) mode = options.dev ? "draft" : "public";
  else if (modeText === "draft" || modeText === "public") mode = modeText;
  else {
    throw new SiteConfigError(
      `${BUILD_ENV.mode} must be "draft" or "public": got ${JSON.stringify(modeText)}`,
    );
  }

  const releasedText = given(BUILD_ENV.released);
  let released = options.released;
  if (releasedText !== undefined) {
    if (releasedText !== "true" && releasedText !== "false") {
      throw new SiteConfigError(
        `${BUILD_ENV.released} must be "true" or "false": got ${JSON.stringify(releasedText)}`,
      );
    }
    released = releasedText === "true";
    overrides.push(`${BUILD_ENV.released}=${releasedText}`);
  }

  const rootText = given(BUILD_ENV.contentRoot);
  let contentRoot = root;
  if (rootText !== undefined) {
    contentRoot = isAbsolute(rootText) ? rootText : resolve(root, rootText);
    if (!existsSync(join(contentRoot, "content"))) {
      throw new SiteConfigError(
        `${BUILD_ENV.contentRoot}: ${contentRoot} has no "content" folder`,
      );
    }
    overrides.push(`${BUILD_ENV.contentRoot}=${rootText}`);
  }

  return {
    mode,
    released,
    state: siteState(mode, released),
    contentRoot,
    overrides,
  };
}

/** One line for the build log that says what is being built. */
export function describeBuild(settings: BuildSettings): string {
  const what: Readonly<Record<SiteState, string>> = {
    "coming-soon": 'public build, not released: the "coming soon" page alone',
    released: "public build, released: approved pages only",
    draft: "DRAFT build: every page, approved or not. Never deploy it",
  };
  const overrides =
    settings.overrides.length === 0
      ? ""
      : ` [overrides from the environment: ${settings.overrides.join(", ")}]`;
  return `Numina: ${what[settings.state]}${overrides}`;
}
