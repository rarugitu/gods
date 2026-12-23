// The "no outside requests" check: a built page makes the browser load
// nothing from another server.
//
//   node tools/check/outside-requests.ts [directory]      (default: dist)
//
// It reads the HTML, SVG, CSS and JavaScript files of the built site and
// fails on every address of another origin that a browser would *load*:
// scripts, stylesheets, images, fonts, frames, media, preloads, `@import`,
// `url()`, `fetch()` and `import()` of full addresses, and also where a page
// would send data or the visitor without a click on a link: form targets,
// `ping`, and a `<meta>` refresh.
//
// A plain hyperlink (`<a href>`) to another site is allowed: the site links
// to the scans of its sources. So is `<link rel="canonical">` and the like,
// which name an address without loading it.
//
// For JavaScript the check reads the text of the script and knows the usual
// ways to load something. An event handler (`onerror="…"`) and a
// `javascript:` address are read as scripts too. A script could still build an address at run time;
// the browser test `tests/browser/outside-requests.spec.ts` covers that side
// by watching what the browser really requests.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { loadSiteConfig } from "../lib/site.ts";
import {
  compareProblems,
  formatProblem,
  isDirectory,
  listFiles,
} from "./files.ts";
import type { Problem } from "./files.ts";
import {
  decodeCharacterReferences,
  parseMetaRefresh,
  parseSrcset,
  scanCss,
  scanHtml,
} from "./html.ts";

/** A finding inside one file: an address and why the browser would load it. */
export interface Finding {
  readonly url: string;
  readonly line?: number;
  readonly message: string;
}

/**
 * `<link rel>` values that name an address without loading it. A `<link>` is
 * allowed to point elsewhere only when every one of its `rel` words is here.
 */
const LINK_RELS_NOT_LOADED: readonly string[] = [
  "alternate",
  "author",
  "bookmark",
  "canonical",
  "external",
  "help",
  "license",
  "me",
  "next",
  "nofollow",
  "noopener",
  "noreferrer",
  "prev",
  "tag",
];

/** Attributes that make the browser load their address, on any element. */
const LOADING_ATTRIBUTES: readonly string[] = [
  "src",
  "poster",
  "background",
  "manifest",
];
const SRCSET_ATTRIBUTES: readonly string[] = ["srcset", "imagesrcset"];
/** Elements whose `href` is a hyperlink for the visitor to follow. */
const HYPERLINK_ELEMENTS: readonly string[] = ["a", "area"];

/** Schemes that reach out over the network. */
const NETWORK_PROTOCOLS: readonly string[] = [
  "http:",
  "https:",
  "ws:",
  "wss:",
  "ftp:",
];

/**
 * Says whether an address, as written in a file of the site, is on another
 * origin than the site's own. Relative addresses, `data:` and `blob:` are not.
 */
export function isOutside(url: string, site: string): boolean {
  const own = new URL(site);
  let target: URL;
  try {
    // The page's own address does not matter for the answer: a relative
    // address stays on the site's origin wherever the page is.
    target = new URL(url.trim(), own);
  } catch {
    return false;
  }
  if (!NETWORK_PROTOCOLS.includes(target.protocol)) return false;
  // `wss://own-host` is still the site's own server.
  return (
    target.host !== own.host ||
    (target.protocol === "http:" && own.protocol === "https:")
  );
}

/** The outside addresses a stylesheet or a `style` attribute would load. */
export function findInCss(source: string, site: string): Finding[] {
  return scanCss(source)
    .filter((reference) => isOutside(reference.url, site))
    .map((reference) => ({
      url: reference.url,
      message: `a stylesheet loads it with ${reference.kind}`,
    }));
}

// The start of a full or protocol-relative address inside a string literal.
const ADDRESS = "((?:(?:https?|wss?|ftp):)?\\/\\/[^\\s\"'`\\\\]+)";
const QUOTE = "[\"'`]";

/** The usual ways a script loads an address, as patterns over its text. */
const SCRIPT_PATTERNS: readonly {
  readonly pattern: RegExp;
  readonly how: string;
}[] = [
  {
    how: "a script loads it",
    pattern: new RegExp(
      `\\b(?:fetch|import|importScripts|Worker|SharedWorker|WebSocket|EventSource|Request|sendBeacon|register|addModule)\\s*\\(\\s*${QUOTE}${ADDRESS}`,
      "g",
    ),
  },
  {
    how: "a script requests it with open()",
    pattern: new RegExp(
      `\\bopen\\s*\\(\\s*${QUOTE}[A-Za-z]+${QUOTE}\\s*,\\s*${QUOTE}${ADDRESS}`,
      "g",
    ),
  },
  {
    how: "a script imports it",
    pattern: new RegExp(`\\b(?:from|import)\\s*${QUOTE}${ADDRESS}`, "g"),
  },
  {
    how: "a script sets it as the source of an element",
    pattern: new RegExp(
      `\\.(?:src|srcset|poster|action)\\s*=\\s*${QUOTE}${ADDRESS}`,
      "g",
    ),
  },
  {
    how: "a script sets it as the source of an element",
    pattern: new RegExp(
      `\\bsetAttribute\\s*\\(\\s*${QUOTE}(?:src|srcset|poster|action)${QUOTE}\\s*,\\s*${QUOTE}${ADDRESS}`,
      "g",
    ),
  },
];

/** The outside addresses a script would load, as far as its text shows. */
export function findInScript(source: string, site: string): Finding[] {
  const findings: Finding[] = [];
  for (const { pattern, how } of SCRIPT_PATTERNS) {
    for (const match of source.matchAll(pattern)) {
      const url = match[1] ?? "";
      if (!isOutside(url, site)) continue;
      const line = source.slice(0, match.index).split("\n").length;
      findings.push({ url, line, message: how });
    }
  }
  return findings;
}

/** A `javascript:` address as the browser runs it: its percent-escapes read. */
function percentDecoded(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Every full address in a JSON text such as an import map. */
function findInJson(source: string, site: string, what: string): Finding[] {
  const findings: Finding[] = [];
  for (const match of source.matchAll(new RegExp(`"${ADDRESS}`, "g"))) {
    const url = match[1] ?? "";
    if (isOutside(url, site))
      findings.push({ url, message: `${what} names it` });
  }
  return findings;
}

/** The outside addresses an HTML (or SVG) file would make the browser load. */
export function findInHtml(source: string, site: string): Finding[] {
  const findings: Finding[] = [];

  // An SVG file opened on its own loads the stylesheet its prolog names.
  for (const match of source.matchAll(
    /<\?xml-stylesheet\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
  )) {
    const url = decodeCharacterReferences(match[1] ?? match[2] ?? "");
    if (isOutside(url, site)) {
      findings.push({
        url,
        line: source.slice(0, match.index).split("\n").length,
        message: "<?xml-stylesheet?> loads it",
      });
    }
  }

  for (const element of scanHtml(source)) {
    const { name, attributes, line } = element;
    const flag = (url: string | undefined, message: string): void => {
      if (url !== undefined && isOutside(url, site))
        findings.push({ url, line, message });
    };

    for (const attribute of LOADING_ATTRIBUTES) {
      flag(attributes.get(attribute), `<${name} ${attribute}> loads it`);
    }
    for (const attribute of SRCSET_ATTRIBUTES) {
      for (const url of parseSrcset(attributes.get(attribute) ?? "")) {
        flag(url, `<${name} ${attribute}> loads it`);
      }
    }
    if (name === "object")
      flag(attributes.get("data"), "<object data> loads it");
    flag(
      attributes.get("formaction"),
      `<${name} formaction> sends the form to it`,
    );
    if (name === "form")
      flag(attributes.get("action"), "<form action> sends the form to it");
    for (const url of (attributes.get("ping") ?? "").split(/\s+/)) {
      flag(url, `<${name} ping> reports the click to it`);
    }

    // `href`: a hyperlink on `<a>` and `<area>`; a load everywhere else
    // (`<link>`, and SVG's `<use>` and `<image>`), with the `rel` exceptions.
    for (const attribute of ["href", "xlink:href"]) {
      const href = attributes.get(attribute);
      if (href === undefined || HYPERLINK_ELEMENTS.includes(name)) continue;
      if (name === "link") {
        const rels = (attributes.get("rel") ?? "")
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);
        const notLoaded =
          rels.length > 0 &&
          rels.every((rel) => LINK_RELS_NOT_LOADED.includes(rel));
        if (!notLoaded) flag(href, `<link rel="${rels.join(" ")}"> loads it`);
      } else if (name === "base") {
        flag(
          href,
          "<base href> makes every relative address of the page load from it",
        );
      } else {
        flag(href, `<${name} ${attribute}> loads it`);
      }
    }

    if (
      name === "meta" &&
      attributes.get("http-equiv")?.toLowerCase() === "refresh"
    ) {
      flag(
        parseMetaRefresh(attributes.get("content") ?? ""),
        "<meta refresh> sends the visitor to it",
      );
    }

    // An event handler (`onerror`, `onload`) and a `javascript:` address are
    // scripts, wherever they stand.
    for (const [attribute, value] of attributes) {
      const address = /^\s*javascript:/i.test(value);
      if (!attribute.startsWith("on") && !address) continue;
      for (const finding of findInScript(
        address ? percentDecoded(value) : value,
        site,
      )) {
        findings.push({
          ...finding,
          line,
          message: `in <${name} ${attribute}>: ${finding.message}`,
        });
      }
    }

    const style = attributes.get("style");
    if (style !== undefined) {
      for (const finding of findInCss(style, site))
        findings.push({ ...finding, line });
    }
    if (name === "style" && element.text !== undefined) {
      for (const finding of findInCss(element.text, site))
        findings.push({ ...finding, line });
    }

    if (
      name === "script" &&
      element.text !== undefined &&
      element.text.trim() !== ""
    ) {
      const type = (attributes.get("type") ?? "").trim().toLowerCase();
      if (type === "importmap" || type === "speculationrules") {
        for (const finding of findInJson(
          element.text,
          site,
          `<script type="${type}">`,
        )) {
          findings.push({ ...finding, line });
        }
      } else {
        // Whatever type the element claims: older names of JavaScript
        // (`text/ecmascript`, `text/jscript`) still run, and in a block of
        // data the patterns of a script find nothing.
        for (const finding of findInScript(element.text, site)) {
          findings.push({ ...finding, line: line + (finding.line ?? 1) - 1 });
        }
      }
    }

    // A frame's inline document is a page of its own.
    const srcdoc = attributes.get("srcdoc");
    if (srcdoc !== undefined) {
      for (const finding of findInHtml(srcdoc, site)) {
        findings.push({
          ...finding,
          line,
          message: `in <${name} srcdoc>: ${finding.message}`,
        });
      }
    }
  }
  return findings;
}

export interface OutsideRequestsOptions {
  /** Directory of the built site. */
  readonly directory: string;
  /** Origin of the public site, e.g. `https://example.org`. */
  readonly site: string;
}

export interface OutsideRequestsResult {
  readonly problems: readonly Problem[];
  /** Number of files read. */
  readonly files: number;
}

const READERS: Readonly<
  Record<string, (source: string, site: string) => Finding[]>
> = {
  html: findInHtml,
  htm: findInHtml,
  svg: findInHtml,
  css: findInCss,
  js: findInScript,
  mjs: findInScript,
};

/** Checks every HTML, SVG, CSS and JavaScript file of a built site. */
export function checkOutsideRequests(
  options: OutsideRequestsOptions,
): OutsideRequestsResult {
  const problems: Problem[] = [];
  let files = 0;
  for (const file of listFiles(options.directory)) {
    const extension = file.slice(file.lastIndexOf(".") + 1).toLowerCase();
    const reader = READERS[extension];
    if (reader === undefined) continue;
    files += 1;
    const source = readFileSync(join(options.directory, file), "utf8");
    for (const finding of reader(source, options.site)) {
      problems.push({
        file,
        line: finding.line,
        url: finding.url,
        message: finding.message,
      });
    }
  }
  return { problems: problems.sort(compareProblems), files };
}

function main(argv: readonly string[]): number {
  const directory = argv[0] ?? "dist";
  const label = "Outside-requests check";
  if (!isDirectory(directory)) {
    console.error(
      `${label}: there is no directory "${directory}". Build the site first: npm run build`,
    );
    return 1;
  }
  if (!listFiles(directory).some((file) => file.endsWith(".html"))) {
    console.error(
      `${label}: "${directory}" holds no HTML file. Build the site first: npm run build`,
    );
    return 1;
  }
  const config = loadSiteConfig();
  const result = checkOutsideRequests({ directory, site: config.site });
  if (result.problems.length > 0) {
    console.error(
      `${label}: ${result.problems.length} address(es) in "${directory}" would be loaded from another server:\n`,
    );
    for (const problem of result.problems)
      console.error(`${formatProblem(directory, problem)}\n`);
    return 1;
  }
  console.log(
    `${label}: ${result.files} files of "${directory}" load nothing from outside ${new URL(config.site).origin}.`,
  );
  return 0;
}

if (import.meta.main) {
  process.exitCode = main(process.argv.slice(2));
}
