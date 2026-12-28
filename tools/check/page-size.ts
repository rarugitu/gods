// The size limit of a page: what a first visit to it loads.
//
//   node tools/check/page-size.ts [directory …]      (default: dist-draft)
//
// For every page of a built site this adds up the files a browser fetches
// before the reader scrolls or clicks, and compares each sum with the limit
// of that type of page (`LIMITS`, explained in docs/DESIGN.md, section 6):
//
//   page      the HTML file
//   styles    its stylesheets
//   scripts   its scripts and the modules they import
//   fonts     every font file that has a letter of the page. In italics only
//             for letters in <i>, <em> or <cite>. Which letters stand in a
//             heading it does not know, so it counts a little too much and
//             never too little.
//   images    the images that load at once, not the `loading="lazy"` ones; of
//             several versions the one that a phone with a sharp screen takes
//
// It knows the forms in which the site loads files: <script src>, <img> with
// `src` and `srcset`, <link> to a stylesheet, a font (`preload`) or an icon,
// and `url()` in `@font-face`. Whatever else makes a browser load a file is
// an error, so that nothing is loaded and not counted: who wants to use
// another form teaches this check to count it. What a script asks for while
// it runs is not seen here.
//
// Every page must be one of the content (`sitePages` in src/lib/pages.ts): a
// page of a new type has no limit yet, and is an error until it has one.
//
// Text is counted as it is sent, packed with gzip; fonts and images are packed
// already. The index of the search, which loads when a reader first looks for
// something, the largest file of every image, and the icons have limits of
// their own.
//
// The table of the draft preview (`preview/`) is no page of the site.

import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import { sitePages } from "../../src/lib/pages.ts";
import type { SitePage } from "../../src/lib/pages.ts";
import { loadContent } from "../lib/content.ts";
import { SEARCH_SEGMENT } from "../lib/search-index.ts";
import { loadSiteConfig } from "../lib/site.ts";
import { formatProblem, isDirectory, listFiles } from "./files.ts";
import type { Problem } from "./files.ts";
import { decodeCharacterReferences, scanCss, scanHtml } from "./html.ts";
import type { HtmlElement } from "./html.ts";

const PARTS = ["page", "styles", "scripts", "fonts", "images"] as const;
type Part = (typeof PARTS)[number];
export type Sizes = Readonly<Record<Part, number>>;

const kB = 1000;
/** The same on every page: there is one design, and two sets of scripts. */
const SHARED = { styles: 10 * kB, scripts: 12 * kB };
/** Greek stands on the page, or it does not. */
const WITH_GREEK = 200 * kB;
const WITHOUT_GREEK = 120 * kB;

/** The most a page of each type may load, in bytes. */
export const LIMITS = {
  family: { ...SHARED, page: 24 * kB, fonts: WITH_GREEK, images: 0 },
  god: { ...SHARED, page: 16 * kB, fonts: WITH_GREEK, images: 350 * kB },
  mythology: { ...SHARED, page: 8 * kB, fonts: WITH_GREEK, images: 300 * kB },
  list: { ...SHARED, page: 14 * kB, fonts: WITH_GREEK, images: 300 * kB },
  glossary: { ...SHARED, page: 60 * kB, fonts: WITH_GREEK, images: 0 },
  sources: { ...SHARED, page: 10 * kB, fonts: WITHOUT_GREEK, images: 0 },
  // Before anything is chosen; then come the pages of the gods.
  compare: { ...SHARED, page: 10 * kB, fonts: WITHOUT_GREEK, images: 0 },
  // Every question with its answer; the pictures come one by one.
  quiz: { ...SHARED, page: 20 * kB, fonts: WITHOUT_GREEK, images: 0 },
  quizzes: { ...SHARED, page: 5 * kB, fonts: WITHOUT_GREEK, images: 300 * kB },
  search: { ...SHARED, page: 5 * kB, fonts: WITHOUT_GREEK, images: 0 },
  start: { ...SHARED, page: 8 * kB, fonts: WITHOUT_GREEK, images: 0 },
  plain: { ...SHARED, page: 8 * kB, fonts: WITHOUT_GREEK, images: 0 },
} as const satisfies Record<string, Sizes>;
export type PageType = keyof typeof LIMITS;

/**
 * The index of the search, packed: the whole text of 100 gods. It was 160 kB
 * for 42 gods (the owner, 2026-12-28).
 */
export const INDEX_LIMIT = 240 * kB;
/** Any file of an image, the one for the sharpest screens included. */
export const IMAGE_LIMIT = 800 * kB;
/** Each icon of the site. */
export const ICON_LIMIT = 10 * kB;
const IMAGE_FILE = /\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i;

/**
 * The width in pixels of the artwork on a phone of 390 px with a threefold
 * screen: the window without its margins and the white mount (`imageSizes` in
 * src/lib/views.ts).
 */
const PHONE_WIDTH = (390 - 72) * 3;

/** Which kind of page of the content stands at a site path (`/en/greek/`). */
export type PageKinds = ReadonlyMap<string, SitePage["kind"]>;

const TYPE_OF_KIND: Readonly<Record<SitePage["kind"], PageType | null>> = {
  home: "start",
  pantheon: "mythology",
  god: "god",
  family: "family",
  glossary: "glossary",
  plain: "plain",
  sources: "sources",
  browse: "list",
  compare: "compare",
  quizzes: "quizzes",
  quiz: "quiz",
  search: "search",
  // The table of the draft preview: no page of the site.
  status: null,
};

/**
 * The type of a page; null for a page that is not of the site, "unknown" for
 * one that the content does not have.
 */
export function pageType(
  file: string,
  kinds: PageKinds,
): PageType | "unknown" | null {
  // The bare address and "not found" are in no content.
  if (file === "index.html" || file === "404.html") return "start";
  const kind = kinds.get(`/${file.replace(/(^|\/)index\.html$/, "$1")}`);
  return kind === undefined ? "unknown" : TYPE_OF_KIND[kind];
}

const isPage = (file: string): boolean => file.endsWith(".html");

/** A comment, a tag with its quoted values, or the text up to the next one. */
const PIECES = /<!--[\s\S]*?-->|<(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/g;
const UNSEEN = /<(script|style|template|title)\b[\s\S]*?<\/\1\s*>/gi;

/** The characters a page shows, those in italics apart. */
export function drawnCharacters(html: string): {
  normal: ReadonlySet<number>;
  italic: ReadonlySet<number>;
} {
  const drawn = { normal: new Set<number>(), italic: new Set<number>() };
  let depth = 0;
  for (const [piece] of html.replace(UNSEEN, "").matchAll(PIECES)) {
    if (piece.startsWith("<")) {
      if (/^<(?:i|em|cite)[\s>]/i.test(piece)) depth += 1;
      else if (/^<\/(?:i|em|cite)\s*>/i.test(piece)) depth -= 1;
      continue;
    }
    const set = depth > 0 ? drawn.italic : drawn.normal;
    for (const character of decodeCharacterReferences(piece)) {
      set.add(character.codePointAt(0) ?? 0);
    }
  }
  return drawn;
}

interface FontRule {
  readonly address: string;
  readonly italic: boolean;
  /** The code points the rule gives to the file; null for all. */
  readonly ranges: readonly (readonly [number, number])[] | null;
}

const FONT_FACE = /@font-face\s*\{([^}]*)\}/gi;

/** The `@font-face` rules of a built stylesheet. */
export function fontRules(css: string): FontRule[] {
  return [...css.matchAll(FONT_FACE)].flatMap(([, body = ""]) => {
    const address = /url\(\s*["']?([^"')]+)/.exec(body)?.[1];
    if (address === undefined) return [];
    const ranges = /unicode-range\s*:([^;}]+)/i
      .exec(body)?.[1]
      ?.split(",")
      .map((part): [number, number] => {
        const [, first = "", last] =
          /^U\+([0-9A-F?]+)(?:-([0-9A-F]+))?$/i.exec(part.trim()) ?? [];
        if (first === "") throw new Error(`cannot read the range "${part}"`);
        return [
          Number.parseInt(first.replaceAll("?", "0"), 16),
          Number.parseInt(last ?? first.replaceAll("?", "F"), 16),
        ];
      });
    return [
      {
        address,
        italic: /font-style\s*:\s*italic/i.test(body),
        ranges: ranges ?? null,
      },
    ];
  });
}

/** The file that a phone takes of the versions in a `srcset`. */
export function phoneVersion(srcset: string): string | undefined {
  const versions = srcset
    .split(",")
    .map((item) => item.trim().split(/\s+/))
    .map(([address = "", width = ""]) => ({
      address,
      width: Number.parseInt(width, 10),
    }))
    .sort((a, b) => a.width - b.width);
  return (versions.find(({ width }) => width >= PHONE_WIDTH) ?? versions.at(-1))
    ?.address;
}

/** Attributes that make a browser load a file, on whatever element. */
const LOADING_ATTRIBUTES = [
  "src",
  "srcset",
  "imagesrcset",
  "poster",
  "background",
  "manifest",
  "data",
  "srcdoc",
  "href",
  "xlink:href",
];
/** Those that this check counts or that load nothing, by element. */
const KNOWN_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
  a: ["href"],
  area: ["href"],
  img: ["src", "srcset"],
  // Its `href` is judged by its `rel`.
  link: ["href"],
  script: ["src"],
};
/** The words of `rel` on a <link> that loads nothing. */
const RELS_NOT_LOADED = ["alternate", "canonical"];
const ICON_RELS = ["icon", "apple-touch-icon"];

/** How a <link> is counted: null for one that this check does not know. */
export function linkUse(
  attributes: HtmlElement["attributes"],
): "styles" | "fonts" | "icon" | "nothing" | null {
  const rel = (attributes.get("rel") ?? "").trim().toLowerCase();
  if (rel === "stylesheet") return "styles";
  if (rel === "preload" && attributes.get("as")?.toLowerCase() === "font") {
    return "fonts";
  }
  if (ICON_RELS.includes(rel)) return "icon";
  return RELS_NOT_LOADED.includes(rel) ? "nothing" : null;
}

/** What an element loads in a form that this check does not count. */
function uncountedIn({ name, attributes, text }: HtmlElement): string[] {
  const forms = LOADING_ATTRIBUTES.filter(
    (attribute) =>
      attributes.has(attribute) && !KNOWN_ATTRIBUTES[name]?.includes(attribute),
  ).map((attribute) => `<${name} ${attribute}>`);
  if (name === "link" && linkUse(attributes) === null) {
    const as = attributes.get("as");
    forms.push(
      `<link rel="${attributes.get("rel") ?? ""}"${as === undefined ? "" : ` as="${as}"`}>`,
    );
  }
  for (const [where, css] of [
    ["style attribute", attributes.get("style")],
    ["<style>", name === "style" ? text : undefined],
  ] as const) {
    for (const { kind, url } of scanCss(css ?? "")) {
      if (!url.startsWith("#")) forms.push(`${kind} in a ${where}`);
    }
  }
  return forms;
}

/** The addresses a stylesheet loads besides the one of each `@font-face`. */
export function uncountedInCss(css: string): string[] {
  const rest = css.replace(FONT_FACE, (rule) => {
    const [, ...others] = scanCss(rule);
    // A second address of a font stays, and is found below.
    return others.map(({ url }) => `x{y:url("${url}")}`).join("");
  });
  // `url(#id)` is a place in the page itself.
  return scanCss(rest)
    .filter(({ url }) => !url.startsWith("#"))
    .map(({ kind, url }) => `${kind} of ${url}`);
}

export interface PageReport {
  readonly file: string;
  readonly type: PageType;
  readonly sizes: Sizes;
}

export interface PageSizeOptions {
  readonly directory: string;
  /** The address prefix of the site (`base`). */
  readonly base: string;
  /** The pages that the content has. */
  readonly kinds: PageKinds;
}

const inKB = (bytes: number): string => `${(bytes / kB).toFixed(1)} kB`;

/** Measures every page of a built site. Makes no request. */
export function checkPageSizes({ directory, base, kinds }: PageSizeOptions): {
  problems: Problem[];
  pages: PageReport[];
} {
  const problems: Problem[] = [];
  const pages: PageReport[] = [];
  const files = listFiles(directory);
  const prefix = base.endsWith("/") ? base : `${base}/`;

  const packed = new Map<string, number>();
  const packedSize = (file: string): number => {
    const known = packed.get(file);
    if (known !== undefined) return known;
    const size = gzipSync(readFileSync(join(directory, file))).length;
    packed.set(file, size);
    return size;
  };
  const storedSize = (file: string): number =>
    statSync(join(directory, file)).size;
  const rules = new Map<string, FontRule[]>();
  const rulesOf = (file: string): FontRule[] => {
    const known = rules.get(file);
    if (known !== undefined) return known;
    const read = fontRules(readFileSync(join(directory, file), "utf8"));
    rules.set(file, read);
    return read;
  };

  const icons = new Set<string>();
  for (const file of files.filter(isPage)) {
    const type = pageType(file, kinds);
    if (type === null) continue;
    if (type === "unknown") {
      problems.push({
        file,
        url: "",
        message:
          "is no page of the content that this check knows: a new type of page needs a limit (docs/DESIGN.md, section 6)",
      });
      continue;
    }
    const html = readFileSync(join(directory, file), "utf8");
    const elements = scanHtml(html);
    const used: Record<Part, Set<string>> = {
      page: new Set([file]),
      styles: new Set(),
      scripts: new Set(),
      fonts: new Set(),
      images: new Set(),
    };
    const uncounted = (form: string, url: string, line?: number): void => {
      problems.push({
        file,
        url,
        line,
        message: `loads a file with ${form}, which this check does not count: teach it to (tools/check/page-size.ts)`,
      });
    };
    /** The file of the build that an address names, seen from another file. */
    const fileAt = (address: string, from = file): string | null => {
      const path = decodeURI(
        new URL(address, `https://site.invalid${prefix}${from}`).pathname,
      );
      const name = path.startsWith(prefix) ? path.slice(prefix.length) : null;
      if (name === null || !existsSync(join(directory, name))) {
        problems.push({
          file,
          url: address,
          message: "is loaded by the page, but the build has no such file",
        });
        return null;
      }
      return name;
    };
    /** Counts the file; null when there is none or it is counted already. */
    const add = (part: Part, address: string, from = file): string | null => {
      const name = fileAt(address, from);
      if (name === null || used[part].has(name)) return null;
      used[part].add(name);
      return name;
    };

    const addScript = (address: string, from?: string): void => {
      const script = add("scripts", address, from);
      if (script === null) return;
      const source = readFileSync(join(directory, script), "utf8");
      for (const [, imported = ""] of source.matchAll(
        /^\s*(?:import|export)\b[^"';]*["'](\.{0,2}\/[^"']+)["']/gm,
      )) {
        addScript(imported, script);
      }
    };

    for (const element of elements) {
      const { name, attributes, line } = element;
      for (const form of uncountedIn(element)) uncounted(form, "", line);
      const address = attributes.get(name === "link" ? "href" : "src");
      if (name === "script" && address !== undefined) addScript(address);
      else if (name === "link" && address !== undefined) {
        const use = linkUse(attributes);
        if (use === "styles" || use === "fonts") add(use, address);
        else if (use === "icon") {
          const icon = fileAt(address);
          if (icon !== null) icons.add(icon);
        }
      } else if (name === "img" && attributes.get("loading") !== "lazy") {
        const taken = phoneVersion(attributes.get("srcset") ?? "") || address;
        if (taken !== undefined) add("images", taken);
      }
    }
    const drawn = drawnCharacters(html);
    for (const style of used.styles) {
      const css = readFileSync(join(directory, style), "utf8");
      for (const form of uncountedInCss(css)) uncounted(form, style);
      for (const rule of rulesOf(style)) {
        const letters = rule.italic ? drawn.italic : drawn.normal;
        const wanted =
          rule.ranges === null
            ? letters.size > 0
            : [...letters].some((code) =>
                rule.ranges?.some(([a, b]) => code >= a && code <= b),
              );
        if (wanted) add("fonts", rule.address, style);
      }
    }

    const sum = (part: Part): number =>
      [...used[part]].reduce(
        (total, name) =>
          total +
          (part === "fonts" || part === "images"
            ? storedSize(name)
            : packedSize(name)),
        0,
      );
    const sizes: Sizes = {
      page: sum("page"),
      styles: sum("styles"),
      scripts: sum("scripts"),
      fonts: sum("fonts"),
      images: sum("images"),
    };
    pages.push({ file, type, sizes });
    for (const part of PARTS) {
      const limit = LIMITS[type][part];
      if (sizes[part] <= limit) continue;
      problems.push({
        file,
        url: [...used[part]]
          .sort((a, b) => storedSize(b) - storedSize(a))
          .slice(0, 8)
          .join(", "),
        message: `${part}: ${inKB(sizes[part])}, more than the ${inKB(limit)} a page of the type "${type}" may load (docs/DESIGN.md, section 6)`,
      });
    }
  }

  for (const file of files) {
    const [size, limit] = IMAGE_FILE.test(file)
      ? [storedSize(file), icons.has(file) ? ICON_LIMIT : IMAGE_LIMIT]
      : file.startsWith(`${SEARCH_SEGMENT}/`)
        ? [packedSize(file), INDEX_LIMIT]
        : [0, 0];
    if (size > limit) {
      problems.push({
        file,
        url: "",
        message: `${inKB(size)}, more than the ${inKB(limit)} such a file may have (docs/DESIGN.md, section 6)`,
      });
    }
  }
  return { problems, pages };
}

/** The largest page of each type, part by part, beside its limits. */
export function sizeTable(pages: readonly PageReport[]): string {
  const rows = (Object.keys(LIMITS) as PageType[]).flatMap((type) => {
    const own = pages.filter((page) => page.type === type);
    if (own.length === 0) return [];
    const cells = PARTS.map((part) => {
      const most = Math.max(...own.map((page) => page.sizes[part]));
      const limit = LIMITS[type][part];
      return `${(most / kB).toFixed(1)} of ${limit / kB}`.padStart(14);
    });
    return [`  ${type.padEnd(10)}${cells.join("")}`];
  });
  const head = PARTS.map((part) => part.padStart(14)).join("");
  return [`  ${"kB".padEnd(10)}${head}`, ...rows].join("\n");
}

function main(argv: readonly string[]): number {
  let failed = false;
  // The draft has every page; a public build has some of them.
  const kinds: PageKinds = new Map(
    sitePages(loadContent(), "draft").map(({ path, kind }) => [path, kind]),
  );
  for (const directory of argv.length === 0 ? ["dist-draft"] : argv) {
    const { problems, pages } = isDirectory(directory)
      ? checkPageSizes({ directory, base: loadSiteConfig().base, kinds })
      : { problems: [], pages: [] };
    if (pages.length === 0) {
      console.error(
        `Page-size check: "${directory}" holds no page. Build the site first.`,
      );
      failed = true;
      continue;
    }
    if (problems.length > 0) {
      console.error(`Page-size check: ${problems.length} problem(s):\n`);
      for (const problem of problems) {
        console.error(`${formatProblem(directory, problem)}\n`);
      }
      failed = true;
    } else {
      console.log(
        `Page-size check: each of the ${pages.length} pages of "${directory}" is within its limits. The most that a page of each type loads:`,
      );
    }
    console.log(sizeTable(pages));
  }
  return failed ? 1 : 0;
}

if (import.meta.main) {
  process.exitCode = main(process.argv.slice(2));
}
