// `npm run check`: every check of the repository, in order. The same command
// runs locally and on GitHub.
//
//   node tools/check.ts                  run every step, then print a summary
//   node tools/check.ts --only lint      run one step (may be repeated)
//   node tools/check.ts --list           print the steps and their commands
//
// To add a check, add one line to STEPS. A step passes when its command exits
// with 0. `needs` names the earlier step (or steps) whose output the step
// reads; when one of them fails, the step is skipped and counts as not passed.

import { main } from "./check/runner.ts";
import type { Step } from "./check/runner.ts";
import { loadSiteConfig } from "./lib/site.ts";

/**
 * The content check. Once the site is released, every file that carries an
 * approval is held to the rules of the release, and new pages are drafts as
 * before. The full `--release` run is for the audit before the switch.
 */
export function contentCommand(released: boolean): string {
  return `node tools/content/check.ts${released ? " --after-release" : ""}`;
}

/** The builds that have content pages: before the release the draft alone. */
const contentBuilds = (released: boolean): string =>
  `dist-draft${released ? " dist" : ""}`;

export function reportLinksCommand(released: boolean): string {
  return `node tools/check/report-links.ts ${contentBuilds(released)}`;
}

export function sourcesPageCommand(released: boolean): string {
  return `node tools/check/sources-page.ts ${contentBuilds(released)}`;
}

export const STEPS: readonly Step[] = [
  { name: "format", command: "npm run --silent format:check" },
  { name: "lint", command: "npm run --silent lint" },
  { name: "types", command: "npm run --silent typecheck" },
  { name: "unit", command: "npm run --silent test:unit" },
  // The repository's own books and pages: the stored text is as it was
  // fetched and every listed scan is there, the name map and the passage
  // indexes still agree with that text, and the content passes the format
  // check and the content rules.
  { name: "sources", command: "node tools/sources/verify.ts --complete" },
  { name: "names", command: "node tools/sources/names.ts verify" },
  {
    name: "passages",
    command: "node tools/sources/passages.ts verify --complete",
  },
  { name: "content", command: contentCommand(loadSiteConfig().released) },
  // The evidence the pages are written from (evidence/README.md): its
  // format, its quotes against the stored text, its addresses against the
  // passage indexes.
  // The record of what was checked says what the content says now.
  {
    name: "sheets",
    command: "node tools/content/review-sheet.ts --all --check",
  },
  { name: "evidence", command: "node tools/evidence/check.ts" },
  { name: "build", command: "npm run --silent build" },
  { name: "links", command: "node tools/check/links.ts dist", needs: "build" },
  {
    name: "outside-requests",
    command: "node tools/check/outside-requests.ts dist",
    needs: "build",
  },
  // `dist/` holds what the release switch allows, and nothing else.
  {
    name: "public-build",
    command: "node tools/check/public-build.ts dist",
    needs: "build",
  },
  // Both states of the public build and the draft preview, on a fixture
  // site built into dist-check/. The browser tests open its draft build.
  { name: "release-switch", command: "node tools/check/release-switch.ts" },
  // The draft of the repository's own pages, for the browser tests of the
  // design (docs/DESIGN.md).
  { name: "draft", command: "npm run --silent build:draft" },
  // Every link of the repository's own pages leads somewhere, an entry of
  // the glossary included, and every page has the link that reports an error.
  {
    name: "draft-links",
    command: "node tools/check/links.ts dist-draft",
    needs: "draft",
  },
  {
    name: "report-links",
    command: reportLinksCommand(loadSiteConfig().released),
    needs: ["build", "draft"],
  },
  // The Sources page says what docs/SOURCES.md says.
  {
    name: "sources-page",
    command: sourcesPageCommand(loadSiteConfig().released),
    needs: ["build", "draft"],
  },
  // No page loads more than its type may (docs/DESIGN.md, section 6).
  {
    name: "page-size",
    command: "node tools/check/page-size.ts dist-draft dist",
    needs: ["build", "draft"],
  },
  {
    name: "browser",
    command: "npm run --silent test:browser",
    needs: ["build", "release-switch", "draft"],
  },
];

if (import.meta.main) {
  process.exitCode = main(STEPS, process.argv.slice(2));
}
