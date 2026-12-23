// The interface texts of every language, read once per build.

import { loadAllInterfaceTexts } from "./i18n.ts";
import type { InterfaceTexts } from "./i18n.ts";
import { languages } from "./site.ts";
import type { Language } from "./site.ts";

const allTexts = loadAllInterfaceTexts(languages);

/** Interface texts of one language. */
export function textsFor(language: Language): InterfaceTexts {
  const texts = allTexts.get(language.code);
  if (texts === undefined) {
    throw new Error(`No interface texts were read for "${language.code}"`);
  }
  return texts;
}
