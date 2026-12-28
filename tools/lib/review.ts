// Review sheets (docs/PLAN.md, task 2.4): a page file turned into a sheet
// that people read on GitHub: the record of what was checked, statement by
// statement.
//
// - In the default language the sheet is a claim review: each statement with
//   its passages, a link to the scan page and the checker's verdict
//   (review-claims.ts).
// - In another language it is a language review: the two texts side by side
//   (review-language.ts).
//
// A sheet is a report. Nothing here writes to a content file, and nothing
// records an approval: tools/content/approve.ts does.

import { existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { allFiles, docByKey, languagesOf, loadContent } from "./content.ts";
import type { ContentFile, ContentModel, Problem } from "./content.ts";
import { libraryFromRoot } from "./content-rules-library.ts";
import { PlanError } from "./plan.ts";
import { LibraryError, listVolumes } from "./library.ts";
import { renderClaimSheet } from "./review-claims.ts";
import { renderLanguageSheet } from "./review-language.ts";
import { openLibrary } from "./review-lookup.ts";
import { glossaryHomes, sheetPath } from "./review-parts.ts";
import type { ReviewContext } from "./review-parts.ts";

export { sheetPath } from "./review-parts.ts";
export type { ReviewContext } from "./review-parts.ts";

export interface ReviewOptions {
  /** The project root: the folder that holds `content/`, `docs/SOURCES.md` and `sources/`. */
  root: string;
  /** The folder the sheets are written to. Links in a sheet start from it. */
  outDir: string;
  /** A note for the top of every sheet, e.g. that the content is an artificial sample. */
  notice?: string;
}

/** The folders of a sheet folder that this tool writes; others are left alone. */
export const SHEET_FOLDERS = [
  "gods",
  "glossary",
  "images",
  "pages",
  "quizzes",
] as const;

function knownVolumes(
  root: string,
  planned: Iterable<string>,
): string[] | undefined {
  const fromPlan = [...planned];
  if (fromPlan.length > 0) return fromPlan;
  const library = join(root, "sources", "library");
  if (existsSync(join(library, "volumes.json"))) {
    return listVolumes({ root: library }).map((volume) => volume.id);
  }
  return undefined;
}

/** Reads the content and opens the library of a project root. */
export function createContext(options: ReviewOptions): ReviewContext {
  const library = openLibrary(options.root);
  const volumes = knownVolumes(options.root, library.planned.keys());
  const model = loadContent(
    volumes === undefined
      ? { root: options.root }
      : { root: options.root, volumes },
  );
  const context: ReviewContext = {
    model,
    library,
    rootFromOut:
      relative(options.outDir, options.root).split(sep).join("/") || ".",
    glossaryHomes: glossaryHomes(model),
    volumes: new Map(),
  };
  try {
    context.volumeList = libraryFromRoot(options.root);
  } catch (error) {
    // Without the list, a volume serves only the sources it names itself.
    if (!(error instanceof PlanError) && !(error instanceof LibraryError)) {
      throw error;
    }
  }
  if (options.notice !== undefined) context.notice = options.notice;
  return context;
}

export interface PlannedSheet {
  doc: ContentFile;
  lang: string;
  /** The file of the sheet, relative to the folder of the sheets. */
  path: string;
}

export interface SheetPlan {
  sheets: PlannedSheet[];
  /** What was asked for and gets no sheet, with the reason. */
  skipped: string[];
  /** What was asked for and does not exist. */
  errors: string[];
}

/**
 * The files `--all` makes sheets for: every god and group page, every plain
 * page, the Sources page, every quiz, and the glossary entries and images that no page's sheet carries.
 */
export function standaloneDocs(context: ReviewContext): ContentFile[] {
  const { model } = context;
  const shown = new Set(
    [...model.gods.values()]
      .map((page) => page.image)
      .filter((id) => id !== undefined),
  );
  return allFiles(model).filter((doc) => {
    if (doc.fileType === "glossary") {
      return (context.glossaryHomes.get(doc.id) ?? null) === null;
    }
    if (doc.fileType === "image") return !shown.has(doc.id);
    return true;
  });
}

/**
 * Decides which sheets a run makes. `keys` are file keys (`<pantheon>/<id>`,
 * `glossary:<id>`, `image:<id>`, `page:<id>`, `quiz:<id>`), or "all". Without `langs`,
 * every language of the site. A file gets no sheet in a language it is not
 * written in, unless `withMissing` is set: then the sheet shows the gaps.
 */
export function planSheets(
  context: ReviewContext,
  keys: readonly string[] | "all",
  langs: readonly string[] | undefined,
  withMissing: boolean,
): SheetPlan {
  const { model } = context;
  const plan: SheetPlan = { sheets: [], skipped: [], errors: [] };
  const known = model.languages.map((language) => language.code);
  for (const lang of langs ?? []) {
    if (!known.includes(lang)) {
      plan.errors.push(
        `unknown language "${lang}" (the site has: ${known.join(", ")})`,
      );
    }
  }
  const docs: ContentFile[] = [];
  if (keys === "all") {
    docs.push(...standaloneDocs(context));
  } else {
    for (const key of keys) {
      const doc = docByKey(model, key);
      if (doc === undefined) {
        plan.errors.push(
          model.unreadable.includes(key)
            ? `"${key}" fails the format check and cannot be read: run node tools/content/validate.ts`
            : `no content file with the key "${key}"`,
        );
      } else if (!docs.includes(doc)) {
        docs.push(doc);
      }
    }
  }
  for (const doc of docs) {
    for (const lang of langs ?? known) {
      if (!known.includes(lang)) continue;
      if (!withMissing && !languagesOf(model, doc).includes(lang)) {
        plan.skipped.push(`${doc.key} is not written in "${lang}" yet`);
        continue;
      }
      plan.sheets.push({ doc, lang, path: sheetPath(doc, lang) });
    }
  }
  return plan;
}

/**
 * One sheet as Markdown. `commandRoot` is what the commands printed in the
 * sheet put after the tool's name, e.g. ` --root some/folder`, or nothing.
 */
export function renderSheet(
  context: ReviewContext,
  doc: ContentFile,
  lang: string,
  commandRoot = "",
): string {
  return lang === context.model.defaultLanguage
    ? renderClaimSheet(context, doc, lang, commandRoot)
    : renderLanguageSheet(context, doc, lang, commandRoot);
}

/**
 * True when the content could be read far enough to make sheets from it:
 * the languages are known, and the content files were read. (A fault in a
 * data file stops the loader before it reads a single content file.)
 */
export function readable(model: ContentModel): boolean {
  if (model.languages.length === 0 || model.defaultLanguage === "") {
    return false;
  }
  return model.problems.length === 0 || allFiles(model).length > 0;
}

/**
 * The problems of the format check that no sheet can show: those of files
 * that could not be read at all, and of files that are not content files.
 */
export function problemsOnNoSheet(model: ContentModel): Problem[] {
  const files = new Set(allFiles(model).map((doc) => doc.sourceFile));
  return model.problems.filter((problem) => !files.has(problem.file));
}
