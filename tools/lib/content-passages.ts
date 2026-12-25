// The passage of a citation in the words a reader understands, in the
// language of the page: "book 11, p. 284", "pieśń 11, s. 284".
//
// A content file stores the address of a passage, the same for every
// language ("11 p. 284"). The words for it are those of the address schemes
// (sources/passages/schemes.json), which the passage tools print too; there
// is no second list. Nothing here changes what is stored, and no fingerprint
// covers the words.

import { existsSync } from "node:fs";
import { join } from "node:path";

import { originalAddress } from "./content-rules-passages.ts";
import {
  SCHEMES_NAME,
  formatPassage,
  loadSchemes,
  tryParseAddress,
} from "./passages.ts";
import type { PassagesOptions } from "./passages.ts";

/** A citation, as far as its passage goes. */
export interface PassageOfCitation {
  source: string;
  work: string | undefined;
  /** The passage as the file stores it. */
  passage: string;
  /** The ids of the works that the citations of the source can name. */
  works: readonly string[];
}

/**
 * The passage of a citation as a page in `lang` prints it. It is printed as
 * it is stored where there are no words for it: under a root without address
 * schemes, for a source without one, and when it is not an address of the
 * source's scheme (the content check reports that as `passage-form`). A
 * schemes file that cannot be read throws a `PassagesError`.
 *
 * A passage of a source with several works goes with the work in front of it,
 * as the scheme writes it. A passage that names the work itself is read as it
 * stands, and the name is printed once: by the citation when it names that
 * work, before the passage when it names none.
 */
export function printedPassage(
  root: string,
  { source, work, passage, works }: PassageOfCitation,
  lang: string,
): string {
  const folder = join(root, "sources", "passages");
  if (!existsSync(join(folder, SCHEMES_NAME))) return passage;
  const options: PassagesOptions = {
    root: folder,
    libraryRoot: join(root, "sources", "library"),
    // For notes the works are the volumes they stand in.
    volumes: works.map((id) => ({ id, sources: [source] })),
  };
  const { schemes } = loadSchemes(options);
  const scheme = schemes.find((item) => item.source === source);
  if (scheme === undefined) return passage;

  const forms = [passage];
  if (work !== undefined && scheme.delegates === "sources") {
    const original = originalAddress(schemes, work, passage);
    if ("address" in original) forms.unshift(original.address);
  } else if (work !== undefined) {
    forms.unshift(`${work} ${passage}`);
  }
  for (const form of forms) {
    const parsed = tryParseAddress(source, form, options);
    if (!parsed.ok) continue;
    // A passage that names another work than its citation is a fault, and
    // printed as it is stored. An address names no work where there is one.
    const own = parsed.address.items[0]?.work ?? work;
    if (work !== undefined && own !== work) continue;
    return formatPassage(source, parsed.address, lang, options, work);
  }
  return passage;
}
