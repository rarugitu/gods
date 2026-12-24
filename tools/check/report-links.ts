// The check of the link that reports an error: every page has one.
//
//   node tools/check/report-links.ts [directory …]      (default: dist-draft)
//
// On every page of a built site there is exactly one link to the page that
// takes error reports (`issues` in site.config.json), and the report it fills
// in names the public address of that very page and its language. "Not found"
// is served at any missing address and speaks every language of the site: it
// has one link for each language, and its reports name no address.
//
// The "coming soon" site has no such link, and is not for this check.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { absoluteUrl, loadLanguages, loadSiteConfig } from "../lib/site.ts";
import type { Language, SiteConfig } from "../lib/site.ts";
import {
  compareProblems,
  formatProblem,
  isDirectory,
  listFiles,
} from "./files.ts";
import type { Problem } from "./files.ts";
import { scanHtml } from "./html.ts";

export interface ReportLinkOptions {
  readonly directory: string;
  readonly config: Pick<SiteConfig, "site" | "base" | "issues">;
  readonly languages: readonly Language[];
}

/** Checks the report link of every page. Makes no request. */
export function checkReportLinks(options: ReportLinkOptions): {
  problems: Problem[];
  pages: number;
} {
  const { directory, config, languages } = options;
  const issues = new URL(config.issues);
  const problems: Problem[] = [];
  const pages = listFiles(directory).filter((file) => file.endsWith(".html"));
  for (const file of pages) {
    const elements = scanHtml(readFileSync(join(directory, file), "utf8"));
    const report = (message: string, url = "", line?: number): void => {
      problems.push({ file, url, message, line });
    };
    const links = elements.flatMap((element) => {
      const href =
        element.name === "a" ? element.attributes.get("href") : undefined;
      if (href === undefined || !URL.canParse(href)) return [];
      const url = new URL(href);
      return url.origin === issues.origin && url.pathname === issues.pathname
        ? [{ href, url, line: element.line }]
        : [];
    });
    const notFound = file === "404.html";
    const code = elements
      .find((element) => element.name === "html")
      ?.attributes.get("lang");
    // The language of the page comes first, then the others in their order.
    const own = languages.find((item) => item.code === code);
    const expected = notFound
      ? [own, ...languages.filter((item) => item !== own)]
      : [own];
    if (links.length !== expected.length) {
      report(
        `has ${links.length} links that report an error, not ${notFound ? "one for each language" : "one"}`,
      );
      continue;
    }
    const site = absoluteUrl(config, "/");
    const address = notFound
      ? ""
      : absoluteUrl(config, `/${file.replace(/(^|\/)index\.html$/, "$1")}`);
    links.forEach((link, i) => {
      const language = expected[i];
      const title = link.url.searchParams.get("title") ?? "";
      const lines = (link.url.searchParams.get("body") ?? "").split("\n");
      if (title.trim() === "") {
        report("the report has no title", link.href, link.line);
      }
      if (
        language === undefined ||
        !lines.some((line) =>
          line.endsWith(`${language.name} (${language.code})`),
        )
      ) {
        report(
          `the report does not name the language of the ${notFound ? "part" : "page"} (${language?.code ?? code ?? "none"})`,
          link.href,
          link.line,
        );
      }
      const named = lines
        .flatMap((line) =>
          line.split(" ").filter((word) => word.startsWith(site)),
        )
        .join(" ");
      if (named !== address) {
        report(
          `the report names ${named || "no address"}, not ${address || "none"}`,
          link.href,
          link.line,
        );
      }
    });
  }
  return { problems: problems.sort(compareProblems), pages: pages.length };
}

function main(argv: readonly string[]): number {
  let failed = false;
  for (const directory of argv.length === 0 ? ["dist-draft"] : argv) {
    const { problems, pages } = isDirectory(directory)
      ? checkReportLinks({
          directory,
          config: loadSiteConfig(),
          languages: loadLanguages(),
        })
      : { problems: [], pages: 0 };
    if (pages === 0) {
      console.error(
        `Report-link check: "${directory}" holds no HTML file. Build the site first.`,
      );
      failed = true;
    } else if (problems.length > 0) {
      console.error(`Report-link check: ${problems.length} problem(s):\n`);
      for (const problem of problems)
        console.error(`${formatProblem(directory, problem)}\n`);
      failed = true;
    } else {
      console.log(
        `Report-link check: each of the ${pages} pages of "${directory}" has its link, with its own address and language.`,
      );
    }
  }
  return failed ? 1 : 0;
}

if (import.meta.main) {
  process.exitCode = main(process.argv.slice(2));
}
