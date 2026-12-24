// Interface texts: the words of the site itself (navigation, notices), one
// file per language in `src/i18n/<code>.yaml`. Every language of
// `content/data/languages.yaml` must have a file with every key, or the build
// stops with a message that names the file and the key.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parse as parseYaml } from "yaml";
import { z } from "zod";

import type { Language } from "../../tools/lib/site.ts";

const text = z.string().trim().min(1);

const InterfaceTextsSchema = z.strictObject({
  siteName: text,
  skipToContent: text,
  languageNav: text,
  comingSoon: z.strictObject({
    title: text,
    description: text,
    tagline: text,
    status: text,
  }),
  notFound: z.strictObject({
    title: text,
    text: text,
    home: text,
  }),
  /** The start page of a language once the site shows content. */
  home: z.strictObject({
    pantheons: text,
    more: text,
  }),
  glossary: z.strictObject({
    title: text,
  }),
  /** The labels of a god or group page. */
  page: z.strictObject({
    pantheon: text,
    original: text,
    otherNames: text,
    domains: text,
    symbols: text,
    relatives: text,
    myths: text,
    variants: text,
    /** Mark on a relative that belongs to another version. */
    otherVersion: text,
    image: text,
    /** For a part of the page the sources say nothing about. */
    notKnown: text,
    /** Draft preview only: a part that is neither filled nor marked. */
    missing: text,
    group: text,
  }),
  notes: z.strictObject({
    title: text,
    /** Read with the number: "Note 3". */
    note: text,
    back: text,
    ourTranslation: text,
    /** The word before a translator's name: "trans." */
    translatedBy: text,
  }),
  image: z.strictObject({
    aiGenerated: text,
    origin: text,
    licence: text,
  }),
  /** The banner and the marks of the draft preview. */
  draft: z.strictObject({
    label: text,
    intro: text,
    image: text,
    preview: text,
    /** In the place of an image that is not chosen yet, and under it. */
    placeholder: text,
    placeholderCaption: text,
    states: z.strictObject({
      unwritten: text,
      unapproved: text,
      stale: text,
    }),
  }),
  /** The table of the draft preview. */
  status: z.strictObject({
    title: text,
    lead: text,
    released: text,
    notReleased: text,
    file: text,
    kind: text,
    ready: text,
    yes: text,
    no: text,
    approved: text,
    kinds: z.strictObject({
      "god-page": text,
      glossary: text,
      image: text,
      "plain-page": text,
    }),
  }),
});

export type InterfaceTexts = z.infer<typeof InterfaceTextsSchema>;

export class InterfaceTextsError extends Error {
  override name = "InterfaceTextsError";
}

/** Reads the interface texts of one language. */
export function loadInterfaceTexts(
  code: string,
  root: string = process.cwd(),
): InterfaceTexts {
  const path = join(root, "src", "i18n", `${code}.yaml`);
  let source: string;
  try {
    source = readFileSync(path, "utf8");
  } catch (cause) {
    throw new InterfaceTextsError(
      `Language "${code}" has no interface texts: cannot read ${path}`,
      { cause },
    );
  }
  let data: unknown;
  try {
    data = parseYaml(source);
  } catch (cause) {
    throw new InterfaceTextsError(`${path} is not valid YAML`, { cause });
  }
  const result = InterfaceTextsSchema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(file)"}: ${issue.message}`)
      .join("; ");
    throw new InterfaceTextsError(`${path}: ${issues}`);
  }
  return result.data;
}

/** Reads the interface texts of every language, keyed by language code. */
export function loadAllInterfaceTexts(
  languages: readonly Language[],
  root: string = process.cwd(),
): ReadonlyMap<string, InterfaceTexts> {
  return new Map(
    languages.map((language) => [
      language.code,
      loadInterfaceTexts(language.code, root),
    ]),
  );
}
