// Which content a build may show. Everything the templates print or link to
// passes through `visibility()`, and the templates ask no other question, so
// the rule is in this one place:
//
//   coming-soon   nothing
//   released      a file that is READY: approved in every language of the
//                 site, each approval matching the text as it is now and, if
//                 the checks gave it, its conditions holding; for a
//                 god or group page, its image approved in every language
//                 too, and for a quiz every file its questions lead to
//   draft         a file in every language it is written in
//
// "Ready" is the loader's `isPublishable` asked of every language. The PRD
// says that a page is ready when both languages are approved, so a page that
// is approved in one language only stays off the public site in every
// language: the language switch never leads to a text nobody approved, and
// the page appears on the day its last language is approved.
//
// This module reads no file and no setting: it is a set of questions about a
// content model, tested in tests/unit/site-visibility.test.ts.

import {
  allFiles,
  approvalState,
  carriesQuizStatements,
  languagesOf,
  approvalConditions,
  docByKey,
  filesOfQuiz,
} from "../../tools/lib/content.ts";
import type {
  ContentFile,
  ContentModel,
  LoadedGodPage,
  LoadedImage,
} from "../../tools/lib/content.ts";
import type { SiteState } from "../../tools/lib/site.ts";

/** The state of one file in one language. */
export type LanguageState = "approved" | "stale" | "unapproved" | "unwritten";

/** `unwritten`: the file does not hold every text in the language. */
export function languageState(
  model: ContentModel,
  doc: ContentFile,
  lang: string,
): LanguageState {
  if (!languagesOf(model, doc).includes(lang)) return "unwritten";
  const state = approvalState(model, doc, lang);
  // An approval by the checks whose conditions do not hold is no approval.
  return state === "none" || state === "unmet" ? "unapproved" : state;
}

/** One thing that keeps a file off the public site. */
export interface Shortfall {
  /** The key of what falls short: the file itself, its image, or a file that a quiz leads to. */
  readonly key: string;
  /** True when it is the image of the page that falls short. */
  readonly image: boolean;
  /** Of a quiz: the key of the file it leads to that falls short, itself or by its image. */
  readonly through?: string;
  readonly lang: string;
  readonly state: Exclude<LanguageState, "approved">;
}

/** The image a god or group page shows, when its record exists. */
export function imageOf(
  model: ContentModel,
  doc: ContentFile,
): LoadedImage | undefined {
  return doc.fileType === "god-page" && doc.image !== undefined
    ? model.images.get(doc.image)
    : undefined;
}

/**
 * Everything that keeps a file off the public site, language by language:
 * its own text, then the image it shows, or the files a quiz leads to. Empty
 * when the file is ready.
 */
export function shortfalls(model: ContentModel, doc: ContentFile): Shortfall[] {
  const out: Shortfall[] = [];
  const image = imageOf(model, doc);
  for (const [item, isImage] of [
    [doc, false],
    [image, true],
  ] as const) {
    if (item === undefined) continue;
    for (const { code } of model.languages) {
      const state = languageState(model, item, code);
      if (state !== "approved") {
        out.push({ key: item.key, image: isImage, lang: code, state });
      }
    }
  }
  if (doc.fileType === "quiz") {
    for (const key of filesOfQuiz(doc)) {
      const file = docByKey(model, key);
      if (file === undefined || file.fileType === "quiz") continue;
      out.push(
        ...shortfalls(model, file).map((item) => ({ ...item, through: key })),
      );
    }
  }
  return out;
}

/** True when a file may be on the public site: nothing falls short. */
export function isReady(model: ContentModel, doc: ContentFile): boolean {
  // A page that names an image without a record is a format problem, which
  // stops the build; it is never ready.
  if (
    doc.fileType === "god-page" &&
    doc.image !== undefined &&
    !model.images.has(doc.image)
  ) {
    return false;
  }
  // The same of a quiz that leads to what no question can rest on.
  if (
    doc.fileType === "quiz" &&
    filesOfQuiz(doc).some((key) => {
      const file = docByKey(model, key);
      return file === undefined || !carriesQuizStatements(file);
    })
  ) {
    return false;
  }
  return shortfalls(model, doc).length === 0;
}

export type Visibility = (doc: ContentFile, lang: string) => boolean;

const readyByModel = new WeakMap<ContentModel, ReadonlySet<string>>();

/**
 * The keys of the files that may be on the public site. Worked out once for a
 * model, which nothing changes after it is loaded: every page of a build asks,
 * and a quiz is ready only when every file it leads to is.
 */
function readyFiles(model: ContentModel): ReadonlySet<string> {
  const known = readyByModel.get(model);
  if (known !== undefined) return known;
  const ready = new Set(
    allFiles(model)
      .filter((doc) => isReady(model, doc))
      .map((doc) => doc.key),
  );
  readyByModel.set(model, ready);
  return ready;
}

/** The one rule for what a build shows and links to. */
export function visibility(model: ContentModel, state: SiteState): Visibility {
  switch (state) {
    case "coming-soon":
      return () => false;
    case "released": {
      const ready = readyFiles(model);
      return (doc, lang) =>
        ready.has(doc.key) && languagesOf(model, doc).includes(lang);
    }
    case "draft":
      return (doc, lang) => languagesOf(model, doc).includes(lang);
  }
}

/** An approval whose text has changed since it was given. */
export interface StaleApproval {
  readonly key: string;
  readonly sourceFile: string;
  readonly lang: string;
}

/** Every approval that no longer matches its text, in file order. */
export function staleApprovals(model: ContentModel): StaleApproval[] {
  const out: StaleApproval[] = [];
  for (const doc of allFiles(model)) {
    for (const lang of Object.keys(doc.approvals ?? {})) {
      if (approvalState(model, doc, lang) === "stale") {
        out.push({ key: doc.key, sourceFile: doc.sourceFile, lang });
      }
    }
  }
  return out;
}

/** An approval by the checks whose conditions do not hold. */
export interface UnmetApproval extends StaleApproval {
  /** What does not hold, in words. */
  readonly reasons: readonly string[];
}

/** Every approval by the checks that does not hold, in file order. */
export function unmetApprovals(model: ContentModel): UnmetApproval[] {
  const out: UnmetApproval[] = [];
  for (const doc of allFiles(model)) {
    for (const lang of Object.keys(doc.approvals ?? {})) {
      if (approvalState(model, doc, lang) === "unmet") {
        out.push({
          key: doc.key,
          sourceFile: doc.sourceFile,
          lang,
          reasons: approvalConditions(model, doc, lang),
        });
      }
    }
  }
  return out;
}

/** The images of the god and group pages that are shown in any language. */
export function shownImages(
  model: ContentModel,
  isVisible: Visibility,
): LoadedImage[] {
  const shown = new Map<string, LoadedImage>();
  const pages: LoadedGodPage[] = [...model.gods.values()];
  for (const page of pages) {
    const image = imageOf(model, page);
    if (image === undefined) continue;
    if (model.languages.some(({ code }) => isVisible(page, code))) {
      shown.set(image.id, image);
    }
  }
  return [...shown.values()];
}
