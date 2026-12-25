// The guard of the public site: the built site in `dist/` holds what the
// release switch allows, and nothing else.
//
//   node tools/check/public-build.ts [directory]      (default: dist)
//
// It reads `released` from site.config.json and the content from `content/`,
// both as they are in the repository (no environment variable changes what
// this check expects), and then looks at the files of the built site:
//
//   released: false   the "coming soon" site alone: the start page of every
//                     language, the bare address and "not found"; no other
//                     page, no image, and no text of any content file in
//                     any file of the build
//   released: true    the pages of the files that are approved in every
//                     language, in every language, and no other page; no
//                     sentence, quote or image of any other file; every
//                     image as the build makes it of the approved file; and
//                     no file that still says "coming soon"
//
// In both states: no file besides these but the stylesheets, the site's own
// fonts and the files of public/; no draft banner, no mark of the draft
// preview, and no "noindex" besides the "not found" page.
//
// The same rules are proven on a fixture site in every state by
// tools/check/release-switch.ts.

import { existsSync } from "node:fs";
import { join } from "node:path";

import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import { formatProblem, loadContent } from "../lib/content.ts";
import type { ContentModel } from "../lib/content.ts";
import { loadSiteConfig } from "../lib/site.ts";
import { plainPieces } from "../lib/sources-view.ts";
import {
  checkComingSoon,
  checkReleased,
  formatBuiltProblem,
  ownFontDigests,
} from "./built-site.ts";
import type { PublicCheckOptions, PublicCheckResult } from "./built-site.ts";
import { isDirectory, listFiles } from "./files.ts";

function leaves(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value === null || typeof value !== "object") return [];
  return Object.values(value).flatMap(leaves);
}

/**
 * What the check needs to know besides the content: the files of `public/`,
 * the site's own fonts, and the texts the site prints whatever the content
 * is (its interface texts and the labels of the data files).
 */
export function publicCheckOptions(
  model: ContentModel,
  repository: string = process.cwd(),
): PublicCheckOptions {
  const publicDir = join(repository, "public");
  const texts = model.languages.map((language) =>
    loadInterfaceTexts(language.code, repository),
  );
  return {
    publicFiles: existsSync(publicDir) ? listFiles(publicDir) : [],
    fontDigests: ownFontDigests(join(repository, "src/styles/fonts.css")),
    // The tagline is not among them: the bare address prints it in any state.
    comingSoonTexts: texts.flatMap(({ comingSoon }) => [
      comingSoon.title,
      comingSoon.description,
      comingSoon.status,
    ]),
    interfaceTexts: [
      ...model.languages.flatMap((language, index) => [
        language.name,
        ...leaves(texts[index]),
      ]),
      ...leaves([
        model.pantheons.map((item) => [item.name, item.mythology, item.gods]),
        model.domains.map((item) => item.label),
        model.relations.map((item) => item.label),
        model.glossaryKinds.map((item) => item.label),
        model.foreignLanguages.map((item) => item.label),
        model.licences.map((item) => item.label),
        model.sectionKinds.map((item) => item.title),
        model.sourceLabels.map((item) => [
          item.author,
          item.title,
          item.translator,
          (item.otherTranslators ?? []).map((part) => part.translator),
          Object.values(item.works).map((work) => work.title),
        ]),
        // The names of the books, as the page of the sources writes them: a
        // citation may print the same words. The other texts of that page
        // are content: they are public only when the page is approved.
        Object.values(model.sourcesPage?.views ?? {}).map((view) =>
          view.groups.flatMap((group) =>
            group.sources.map((source) => plainPieces(source.work)),
          ),
        ),
      ]),
    ],
  };
}

/** Prints the result of a check of a public build; returns the exit code. */
export function report(
  label: string,
  directory: string,
  state: string,
  result: PublicCheckResult,
): number {
  if (result.problems.length > 0) {
    console.error(
      `${label}: "${directory}" must be ${state}, but ${result.problems.length} thing(s) are wrong:\n`,
    );
    for (const problem of result.problems) {
      console.error(`  ${formatBuiltProblem(directory, problem)}`);
    }
    return 1;
  }
  const dropped = [...new Set(result.dropped.map((needle) => needle.text))];
  console.log(
    `${label}: "${directory}" is ${state}: ${result.pages} pages and no other; ` +
      `${result.needles} texts of the content looked for in every file, none found` +
      (dropped.length === 0
        ? "."
        : `; ${dropped.length} not looked for, because the site prints the same words elsewhere (${dropped
            .slice(0, 5)
            .map((text) => JSON.stringify(text))
            .join(", ")}${dropped.length > 5 ? ", …" : ""}).`),
  );
  return 0;
}

async function main(argv: readonly string[]): Promise<number> {
  const directory = argv[0] ?? "dist";
  const label = "Public-build check";
  if (
    !isDirectory(directory) ||
    !listFiles(directory).some((file) => file.endsWith(".html"))
  ) {
    console.error(
      `${label}: "${directory}" holds no built site. Build it first: npm run build`,
    );
    return 1;
  }
  const config = loadSiteConfig();
  const model = loadContent();
  if (model.problems.length > 0) {
    console.error(
      `${label}: the content has problems, so the public build should not exist:\n${model.problems.map(formatProblem).join("\n")}`,
    );
    return 1;
  }
  const options = publicCheckOptions(model);
  return config.released
    ? report(
        label,
        directory,
        "the released site (approved pages only)",
        await checkReleased(directory, model, options),
      )
    : report(
        label,
        directory,
        'the "coming soon" site alone (site.config.json: released is false)',
        checkComingSoon(directory, model, options),
      );
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
