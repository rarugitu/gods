// What the tests of the draft preview know about the site under test: the
// draft build of the fixture site (tests/fixtures/, built into
// dist-check/draft/ by tools/check/release-switch.ts). Its gods are
// invented. Paths are relative to the site's root.

export interface PreviewPage {
  readonly name: string;
  readonly path: string;
}

/** One page of every type the content has, and its states. */
export const PAGE_TYPES: readonly PreviewPage[] = [
  { name: "start page", path: "en/" },
  { name: "start page (pl)", path: "pl/" },
  { name: "god page, approved", path: "en/testian/testus/" },
  { name: "god page, approved (pl)", path: "pl/testian/testus/" },
  { name: "god page, draft with an AI image", path: "en/testian/testia/" },
  { name: "god page, parts not known", path: "pl/mockish/testus/" },
  { name: "group page, stale approval", path: "en/testian/sample-sisters/" },
  { name: "pantheon list with an introduction", path: "en/testian/" },
  { name: "pantheon list, empty", path: "pl/samplic/" },
  { name: "list of all gods", path: "en/gods/" },
  { name: "list, filtered (pl)", path: "pl/gods/#pantheon=testian" },
  {
    name: "list, nothing fits",
    path: "en/gods/#pantheon=mockish&domain=trials",
  },
  { name: "compare", path: "en/compare/" },
  {
    name: "compare, two gods of whom little is known (pl)",
    path: "pl/compare/#first=mockish%2Ftestus&second=mockish%2Fumbra",
  },
  { name: "quizzes", path: "en/quiz/" },
  { name: "quizzes (pl)", path: "pl/quiz/" },
  { name: "quiz", path: "en/quiz/testian/" },
  { name: "quiz, draft across the pantheons (pl)", path: "pl/quiz/mixed/" },
  { name: "search", path: "pl/search/" },
  { name: "search, with results", path: "en/search/#q=lamp" },
  { name: "search, nothing found (pl)", path: "pl/search/#q=xyz" },
  { name: "glossary", path: "en/glossary/" },
  { name: "glossary (pl)", path: "pl/glossary/" },
  { name: "list of the sources", path: "en/sources/" },
  { name: "list of the sources (pl)", path: "pl/sources/" },
  { name: "plain page, approved", path: "en/about/" },
  { name: "plain page, draft", path: "pl/method/" },
  { name: "table of drafts", path: "preview/en/" },
  { name: "table of drafts (pl)", path: "preview/pl/" },
];
