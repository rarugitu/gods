// The link check: no internal link of the built site is broken.
//
//   node tools/check/links.ts [directory]      (default: dist)
//
// It reads every HTML and CSS file of the built site, and for every address
// they name (`href`, `src`, `srcset`, `url()` and the like) it fails when
//
//   - the address is inside the site but does not start with the address
//     prefix of site.config.json (a hard-coded path),
//   - the file it leads to is not in the built site,
//   - it leads to a directory without the closing "/",
//   - it is relative to the page and stands in 404.html, which the host serves
//     at every missing address,
//   - its `#fragment` names an id that the target page does not have,
//   - its fragment is a state of the target page (`#first=greek%2Fzeus`,
//     public/scripts/address.js) and names a field the page does not have, or
//     a choice that its list does not offer.
//
// Addresses of other sites are not followed: the check makes no request.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { baseDirectory, loadSiteConfig } from "../lib/site.ts";
import {
  compareProblems,
  formatProblem,
  isDirectory,
  listFiles,
} from "./files.ts";
import type { Problem } from "./files.ts";
import { parseMetaRefresh, parseSrcset, scanCss, scanHtml } from "./html.ts";
import type { HtmlElement } from "./html.ts";

export interface LinkCheckOptions {
  /** Directory of the built site. */
  readonly directory: string;
  /** Origin of the public site, e.g. `https://example.org`. */
  readonly site: string;
  /** Address prefix, e.g. `/gods` or `/`. */
  readonly base: string;
}

export interface LinkCheckResult {
  readonly problems: readonly Problem[];
  /** Number of files read. */
  readonly files: number;
  /** Number of addresses looked at, outside ones included. */
  readonly links: number;
}

interface Reference {
  readonly url: string;
  readonly line?: number;
}

/** Attributes that hold one address, on any element. */
const URL_ATTRIBUTES: readonly string[] = [
  "href",
  "xlink:href",
  "src",
  "poster",
  "action",
  "formaction",
  "manifest",
];
/** Attributes that hold a `srcset` list. */
const SRCSET_ATTRIBUTES: readonly string[] = ["srcset", "imagesrcset"];

function referencesOfElement(element: HtmlElement): Reference[] {
  const urls: string[] = [];
  for (const name of URL_ATTRIBUTES) {
    const value = element.attributes.get(name);
    if (value !== undefined) urls.push(value);
  }
  for (const name of SRCSET_ATTRIBUTES) {
    const value = element.attributes.get(name);
    if (value !== undefined) urls.push(...parseSrcset(value));
  }
  if (element.name === "object") {
    const data = element.attributes.get("data");
    if (data !== undefined) urls.push(data);
  }
  const ping = element.attributes.get("ping");
  if (ping !== undefined)
    urls.push(...ping.split(/\s+/).filter((url) => url !== ""));
  if (
    element.name === "meta" &&
    element.attributes.get("http-equiv")?.toLowerCase() === "refresh"
  ) {
    const target = parseMetaRefresh(element.attributes.get("content") ?? "");
    if (target !== undefined) urls.push(target);
  }
  const style = element.attributes.get("style");
  if (style !== undefined)
    urls.push(...scanCss(style).map((reference) => reference.url));
  if (element.name === "style" && element.text !== undefined) {
    urls.push(...scanCss(element.text).map((reference) => reference.url));
  }
  return urls.map((url) => ({ url, line: element.line }));
}

function idsOfPage(elements: readonly HtmlElement[]): Set<string> {
  const ids = new Set<string>();
  for (const element of elements) {
    const id = element.attributes.get("id");
    if (id !== undefined && id !== "") ids.add(id);
    // `<a name>` is an old way to mark a place in a page; browsers still honour it.
    if (element.name === "a") {
      const name = element.attributes.get("name");
      if (name !== undefined && name !== "") ids.add(name);
    }
  }
  return ids;
}

/** The fields of a page by name: the choices of a list, null for free words. */
function fieldsOfPage(
  elements: readonly HtmlElement[],
): Map<string, Set<string> | null> {
  const fields = new Map<string, Set<string> | null>();
  let choices: Set<string> | null = null;
  for (const element of elements) {
    const name = element.attributes.get("name");
    if (element.name === "select") {
      // The options of a list without a name belong to no other list.
      choices = new Set();
      if (name !== undefined) fields.set(name, choices);
    } else if (element.name === "input" && name !== undefined) {
      fields.set(name, null);
    } else if (element.name === "option") {
      choices?.add(element.attributes.get("value") ?? "");
    }
  }
  return fields;
}

function decode(value: string): string | undefined {
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

/** Checks the internal links of a built site. Makes no request. */
export function checkLinks(options: LinkCheckOptions): LinkCheckResult {
  const { directory, base } = options;
  const origin = new URL(options.site).origin;
  const host = new URL(options.site).host;
  const baseDir = baseDirectory(base);
  const files = listFiles(directory);
  const fileSet = new Set(files);
  const problems: Problem[] = [];
  let links = 0;

  // Read every page once: its elements, and the ids a fragment may name.
  const pages = new Map<
    string,
    {
      elements: HtmlElement[];
      ids: Set<string>;
      fields: Map<string, Set<string> | null>;
    }
  >();
  for (const file of files) {
    if (!file.endsWith(".html")) continue;
    const elements = scanHtml(readFileSync(join(directory, file), "utf8"));
    pages.set(file, {
      elements,
      ids: idsOfPage(elements),
      fields: fieldsOfPage(elements),
    });
  }

  // The public address of a file: `en/index.html` is served as `<base>/en/`.
  const addressOf = (file: string): string => {
    const path =
      file === "index.html" || file.endsWith("/index.html")
        ? file.slice(0, -10)
        : file;
    return `${origin}${baseDir}${path.split("/").map(encodeURIComponent).join("/")}`;
  };

  const checkReference = (file: string, reference: Reference): void => {
    links += 1;
    const written = reference.url.trim();
    const report = (message: string): void => {
      problems.push({
        file,
        line: reference.line,
        url: reference.url,
        message,
      });
    };

    let target: URL;
    try {
      target = new URL(written, addressOf(file));
    } catch {
      report("is not a valid address");
      return;
    }
    // Only web addresses lead to files: `mailto:`, `tel:`, `data:` do not.
    if (target.protocol !== "http:" && target.protocol !== "https:") return;
    // Another site. The check does not follow it. The site's own host over
    // `http:` is still the site: such a link is checked like any other.
    if (target.host !== host) return;

    // The host serves 404.html for every missing address, at any depth, so an
    // address relative to the page would lead somewhere else each time.
    if (
      file === "404.html" &&
      written !== "" &&
      !/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(written)
    ) {
      report(
        'is relative to the page, but 404.html is served at any address: start it with "/"',
      );
      return;
    }

    if (!target.pathname.startsWith(baseDir)) {
      report(
        target.pathname === base
          ? `leads to the address prefix without the closing "/": write "${baseDir}"`
          : `is inside the site's host but does not start with the address prefix "${baseDir}". ` +
              "Build internal addresses with href() from src/lib/site.ts",
      );
      return;
    }

    const relative = decode(target.pathname.slice(baseDir.length));
    if (relative === undefined) {
      report("has a broken percent-escape in its path");
      return;
    }
    const targetFile =
      relative === "" || relative.endsWith("/")
        ? `${relative}index.html`
        : relative;
    if (!fileSet.has(targetFile)) {
      report(
        fileSet.has(`${relative}/index.html`)
          ? `leads to a directory without the closing "/": write "${relative}/"`
          : `leads nowhere: ${directory}/${targetFile} does not exist`,
      );
      return;
    }

    if (target.hash.length <= 1) return;
    const fragment = decode(target.hash.slice(1));
    if (fragment === undefined) {
      report("has a broken percent-escape in its fragment");
      return;
    }
    // `#top` is the top of any page, and `#:~:text=` is a text search, not an id.
    if (fragment.toLowerCase() === "top" || fragment.startsWith(":~:")) return;
    const page = pages.get(targetFile);
    if (page !== undefined && fragment.includes("=")) {
      for (const [name, value] of new URLSearchParams(target.hash.slice(1))) {
        const choices = page.fields.get(name);
        if (choices === undefined) {
          report(
            `sets "${name}", but ${directory}/${targetFile} has no field of that name`,
          );
        } else if (choices !== null && !choices.has(value)) {
          report(
            `sets "${name}" to "${value}", which the list in ${directory}/${targetFile} does not offer`,
          );
        }
      }
      return;
    }
    if (page !== undefined && !page.ids.has(fragment)) {
      report(
        `names the fragment "#${fragment}", but ${directory}/${targetFile} has no element with that id`,
      );
    }
  };

  for (const [file, page] of pages) {
    for (const element of page.elements) {
      if (element.name === "base") {
        problems.push({
          file,
          line: element.line,
          url: element.attributes.get("href") ?? "",
          message:
            "uses a <base> element, which this check does not support; remove it",
        });
      }
      for (const reference of referencesOfElement(element))
        checkReference(file, reference);
    }
  }
  for (const file of files) {
    if (!file.endsWith(".css")) continue;
    for (const reference of scanCss(
      readFileSync(join(directory, file), "utf8"),
    )) {
      checkReference(file, { url: reference.url });
    }
  }

  return {
    problems: problems.sort(compareProblems),
    files: files.length,
    links,
  };
}

function main(argv: readonly string[]): number {
  const directory = argv[0] ?? "dist";
  if (!isDirectory(directory)) {
    console.error(
      `Link check: there is no directory "${directory}". Build the site first: npm run build`,
    );
    return 1;
  }
  const config = loadSiteConfig();
  const result = checkLinks({
    directory,
    site: config.site,
    base: config.base,
  });
  if (!listFiles(directory).some((file) => file.endsWith(".html"))) {
    console.error(
      `Link check: "${directory}" holds no HTML file. Build the site first: npm run build`,
    );
    return 1;
  }
  if (result.problems.length > 0) {
    console.error(
      `Link check: ${result.problems.length} broken link(s) in "${directory}":\n`,
    );
    for (const problem of result.problems)
      console.error(`${formatProblem(directory, problem)}\n`);
    return 1;
  }
  console.log(
    `Link check: ${result.links} addresses in ${result.files} files of "${directory}", none broken ` +
      `(address prefix "${baseDirectory(config.base)}").`,
  );
  return 0;
}

if (import.meta.main) {
  process.exitCode = main(process.argv.slice(2));
}
