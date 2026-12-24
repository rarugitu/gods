// The link that reports an error: the address of a new issue on GitHub with
// the page and its language already in it. It is a plain link. The page sends
// nothing itself, and the reader sees on GitHub what the report says before
// sending it.

import { fillIn } from "../../tools/lib/sources-page.ts";
import type { InterfaceTexts } from "./i18n.ts";

export interface ReportedPage {
  /** What the title of the report calls the page: its site path, or its title. */
  readonly page: string;
  /** Its public address; null for the one page that has none ("not found"). */
  readonly address: string | null;
  readonly language: { readonly code: string; readonly name: string };
}

/** `issues` is the page that takes a new report (site.config.json). */
export function reportUrl(
  issues: string,
  texts: InterfaceTexts["report"],
  { page, address, language }: ReportedPage,
): string {
  const url = new URL(issues);
  url.search = new URLSearchParams({
    title: fillIn(texts.issueTitle, { page }),
    // An empty line at the end, where the reader goes on.
    body: `${fillIn(texts.issueBody, {
      address: address ?? texts.unknownAddress,
      language: `${language.name} (${language.code})`,
    })}\n`,
  }).toString();
  return url.href;
}
