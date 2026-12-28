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
/** A text with places that a script fills in, such as "{count}". */
const textWith = (...places: readonly string[]) =>
  text.refine((value) => places.every((place) => value.includes(place)), {
    message: `must hold ${places.join(" and ")}`,
  });

const InterfaceTextsSchema = z.strictObject({
  siteName: text,
  /**
   * Words that a line must not end with (src/lib/short-words.ts). Only a
   * language with such a rule has them.
   */
  shortWords: z
    .array(z.string().regex(/^\p{L}+$/u))
    .min(1)
    .optional(),
  /** Abbreviations that stay on the line of the number before them. */
  afterNumber: z
    .array(z.string().regex(/^\p{L}+\.$/u))
    .min(1)
    .optional(),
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
    /** Before the pages that use an entry, and the entries that do. */
    usedOn: text,
    usedIn: text,
  }),
  /** The labels of the Sources page. Its title and its texts are content/data/sources-page.yaml. */
  sources: z.strictObject({
    translator: text,
    died: textWith("{year}"),
    language: text,
    published: text,
    covers: text,
    basis: text,
    read: text,
    printing: text,
  }),
  /** The link that reports an error, and the report it fills in. */
  report: z.strictObject({
    link: text,
    note: text,
    issueTitle: textWith("{page}"),
    issueBody: textWith("{address}", "{language}"),
    /** Both for a page that has no address of its own ("not found"). */
    noteWithoutAddress: text,
    unknownAddress: text,
  }),
  footer: z.strictObject({
    /** The name of the navigation in the footer. */
    label: text,
  }),
  /** The list of all gods and its filters. */
  browse: z.strictObject({
    title: text,
    /** The name of the navigation in the header, and the short link in it. */
    nav: text,
    link: text,
    filters: text,
    domain: text,
    /** The choice that filters nothing. */
    all: text,
    clear: text,
    count: textWith("{shown}", "{total}"),
    none: text,
    /** In the place of the filters when their script does not run. */
    without: text,
  }),
  search: z.strictObject({
    title: text,
    label: text,
    hint: text,
    count: textWith("{count}", "{query}"),
    none: textWith("{query}"),
    loading: text,
    failed: text,
    /** Without scripts, before the links to the lists. */
    without: text,
    /** Over the links to the lists. */
    lists: text,
  }),
  /**
   * For a language in which the name of a mythology begins with a small letter
   * inside a phrase; the data has it as it stands alone.
   */
  mythologyInside: z.literal("lower").optional(),
  /** Two or three gods side by side. */
  compare: z.strictObject({
    title: text,
    /** The link on the page of a god. */
    link: text,
    first: text,
    second: text,
    third: text,
    /** The choice that chooses nobody. */
    nobody: text,
    clear: text,
    choose: text,
    loading: text,
    failed: text,
    retry: text,
    shown: textWith("{names}"),
    /** Without scripts, before the link to the list of all gods. */
    without: text,
    /** The heading of the first sentences of the pages. */
    summary: text,
    /** A page that has nothing in a row. */
    none: text,
    common: textWith("{domains}"),
    /** Of three gods, those domains that two have. */
    commonSome: textWith("{names}", "{domains}"),
    noCommon: text,
    /** Before the sources that pair two gods. */
    paired: textWith("{names}"),
    /** Of two gods of two mythologies. Says nothing of what the books hold. */
    notPaired: textWith("{names}"),
    /** For an empty field, when the page of the other god has the pair. */
    pairedByOther: text,
    pairings: text,
    pairingsHint: text,
    pair: textWith("{first}", "{second}"),
  }),
  /** The quizzes: the page they start from, and the page of each. */
  quiz: z.strictObject({
    title: text,
    /** The heading of a quiz; the name of a mythology stands inside it. */
    name: textWith("{name}"),
    /** The name of the quiz that goes across the mythologies. */
    mixed: text,
    choose: text,
    lead: text,
    count: textWith("{count}"),
    /** One word for each level (`QUIZ_LEVELS`). */
    levels: z.strictObject({ easy: text, medium: text, hard: text }),
    /** Without scripts, before the whole list of the questions. */
    without: text,
    /** Opens the answer in that list. */
    answer: text,
    source: text,
    read: textWith("{name}"),
    /** From here on: the words of the script. */
    place: textWith("{number}", "{total}"),
    /** In the empty frame, until the question is answered. */
    frame: text,
    right: text,
    wrong: text,
    rightAnswer: text,
    yourAnswer: text,
    next: text,
    /** In the place of "next" on the last question. */
    finish: text,
    score: textWith("{right}", "{total}"),
    /** After the score, in one sentence with it. */
    scoreText: text,
    byLevel: text,
    again: text,
    other: text,
    /** Over the questions that went wrong. */
    missed: text,
    round: text,
  }),
  /** The family tree of a pantheon. */
  family: z.strictObject({
    title: text,
    /** Over the children: the other parent. */
    and: textWith("{name}"),
    /** Two names in one line. */
    pair: textWith("{first}", "{second}"),
    /** One parent: a source says that there was no other, or none is named. */
    alone: text,
    unnamed: text,
    /** Children who stand in another place. */
    see: textWith("{name}"),
    unions: text,
    /** For someone whose other unions stand in the tree. */
    otherUnions: text,
    siblings: text,
    otherParents: text,
    cut: text,
    circle: textWith("{names}"),
    /** Read out before the source of a dashed link. */
    inOther: text,
    /** Over the link that the tree leaves out where it is cut. */
    notDrawn: text,
    legendMain: text,
    legendOther: text,
    legendCut: text,
    legendRank: text,
    inWords: text,
    /** On the page of a god, to the place in the tree. */
    link: text,
    mainVersion: text,
    otherVersions: text,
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
    /** On what rests only on sources we translate ourselves. */
    ourTranslation: text,
    /** On a quote from a published translation in another language. */
    ourQuote: text,
    /** The word before a translator's name: "trans." */
    translatedBy: text,
    /**
     * After a translator: the language of the translation, by its code. One
     * short word for every other language of the site.
     */
    languages: z.record(z.string(), text),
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
      "sources-page": text,
      people: text,
      quiz: text,
    }),
  }),
});

export type InterfaceTexts = z.infer<typeof InterfaceTextsSchema>;

/** The name of a mythology as it stands inside a phrase of its language. */
export function insidePhrase(
  { mythologyInside }: InterfaceTexts,
  lang: string,
  name: string,
): string {
  return mythologyInside === "lower"
    ? name.slice(0, 1).toLocaleLowerCase(lang) + name.slice(1)
    : name;
}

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
  const codes = languages.map((language) => language.code);
  return new Map(
    codes.map((code) => {
      const texts = loadInterfaceTexts(code, root);
      const missing = codes.filter(
        (other) => other !== code && texts.notes.languages[other] === undefined,
      );
      if (missing.length > 0) {
        throw new InterfaceTextsError(
          `${join(root, "src", "i18n", `${code}.yaml`)}: notes.languages: no word for ${missing.map((other) => `"${other}"`).join(", ")}`,
        );
      }
      return [code, texts];
    }),
  );
}
