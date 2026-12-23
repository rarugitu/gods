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
  { name: "glossary", path: "en/glossary/" },
  { name: "glossary (pl)", path: "pl/glossary/" },
  { name: "plain page, approved", path: "en/about/" },
  { name: "plain page, draft", path: "pl/method/" },
  { name: "table of drafts", path: "preview/en/" },
  { name: "table of drafts (pl)", path: "preview/pl/" },
];
