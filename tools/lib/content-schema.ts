// The shape of every content file (docs/CONTENT-FORMAT.md), as zod schemas
// and the TypeScript types that follow from them.
//
// The schemas check shape only: which keys a file may hold and what kind of
// value each one takes. Unknown keys are errors. Everything that depends on
// other files (languages, pantheons, domains, sources, references) is checked
// by the loader in content.ts, which also words the notices.
//
// No pantheon, language, domain or kind of relation is named in this file:
// they are data (content/data/).

import { z } from "zod";

import type { PeopleFile } from "./content-people.ts";
import type {
  CheckedQuestion,
  QuizFile,
  QuizStatement,
} from "./content-quiz.ts";
import type { SourcesPage } from "./sources-page.ts";

// ---------------------------------------------------------------------------
// Small parts

/** Lower-case words of letters and digits, joined by single hyphens. */
export const ID_PATTERN: RegExp = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** A BCP 47 language tag in its usual spelling. */
export const LANGUAGE_TAG_PATTERN: RegExp =
  /^[a-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/;
export const DATE_PATTERN: RegExp = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
/**
 * A fingerprint of an approval: `sha256:` and the 64 hex digits. The prefix
 * also keeps YAML from reading a value that happens to be all digits as a
 * number.
 */
export const FINGERPRINT_PATTERN: RegExp = /^sha256:[0-9a-f]{64}$/;
/** A fingerprint of a verdict: `sha256:` and the first 16 hex digits. */
export const CHECK_FINGERPRINT_PATTERN: RegExp = /^sha256:[0-9a-f]{16}$/;
/** The key of a god or group page: `<pantheon>/<id>`. */
export const PAGE_KEY_PATTERN: RegExp =
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** A file name next to an image record: an id and an extension. */
export const IMAGE_FILE_PATTERN: RegExp =
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.(?:jpg|jpeg|png|webp|avif|svg)$/;
/** The name of a design value (a colour token). */
export const TOKEN_PATTERN: RegExp = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** A source group as SOURCES.md writes it: one capital letter. */
export const GROUP_PATTERN: RegExp = /^[A-Z]$/;

export const ID_EXPECTED =
  "an id: lower-case letters and digits in words joined by single hyphens, starting with a letter";

const id = z.string().regex(ID_PATTERN, `expected ${ID_EXPECTED}`);
const languageTag = z
  .string()
  .regex(
    LANGUAGE_TAG_PATTERN,
    "expected a language tag such as those in content/data",
  );
const text = z.string().min(1, "must not be empty");
const line = z
  .string()
  .regex(/^[^\n]+$/, "must be one line of text, and not empty");
const date = z
  .string()
  .regex(DATE_PATTERN, "expected a date as YYYY-MM-DD, in quotes or not");
const httpsUrl = z
  .string()
  .regex(/^https:\/\/[^\s]+$/, "expected an https:// address");
const pageIndex = z.number().int().min(0);

/** One text per language: `{ <language code>: text }`. */
const langMap = z.record(z.string(), text);
/** One line of text per language. */
const langLines = z.record(z.string(), line);
/** A text that is the same in every language, or one text per language. */
const localText = z.union([line, langLines]);

export type LangMap = z.infer<typeof langMap>;
export type LocalText = z.infer<typeof localText>;

// ---------------------------------------------------------------------------
// Citations, verdicts, flags, approvals

export const ShownQuoteSchema = z.strictObject({
  /** What the page prints. Left out: the quote's own `text`, unchanged. */
  text: text.optional(),
  /** True for our own translation, which the page marks as ours. */
  ours: z.boolean().optional(),
});

export const QuoteSchema = z.strictObject({
  /** Word for word as the stored text of the volume has it. */
  text,
  /** The scan page it stands on, when the citation names several. */
  page: pageIndex.optional(),
  /**
   * True when the words were read from the page image, because the volume
   * has no recognised text: the quote check cannot find them, and lists the
   * quote to be proofread against the image.
   */
  fromImage: z.literal(true).optional(),
  /** The languages whose pages show this quote, and in which words. */
  shown: z.record(z.string(), ShownQuoteSchema).optional(),
});

export const CitationSchema = z.strictObject({
  /** A source ID of docs/SOURCES.md. */
  source: id,
  /** A work of that source, from content/data/sources.yaml. */
  work: id.optional(),
  /** Where in the work: lines, chapter, stanza, entry. */
  passage: localText,
  /** The volume of the source library the passage is in. */
  volume: id,
  /** Scan page indexes in that volume, counted from 0. */
  pages: z.array(pageIndex).min(1),
  quotes: z.array(QuoteSchema).min(1).optional(),
});

export const VERDICTS = ["supported", "partly", "not-supported"] as const;

export const CheckSchema = z.strictObject({
  verdict: z.enum(VERDICTS),
  note: text.optional(),
  date,
  /** Fingerprint of what was checked (see `checkFingerprint`). */
  fingerprint: z
    .string()
    .regex(
      CHECK_FINGERPRINT_PATTERN,
      "expected sha256: and 16 hex digits, as `validate.ts --check-fingerprint` prints them",
    ),
});

export const FLAG_STATES = ["open", "resolved"] as const;

export const FlagSchema = z.strictObject({
  /** The doubt, in plain words. */
  note: text,
  /** Who raised it (a role of the content chain). */
  by: line.optional(),
  /** The language whose text it is about; left out when it is about the claim. */
  lang: languageTag.optional(),
  date,
  status: z.enum(FLAG_STATES),
  /** What was decided, and by whom or by which rule. */
  answer: text.optional(),
});

const cites = z.array(CitationSchema).min(1);
const flags = z.array(FlagSchema).min(1).optional();

const wholeFingerprint = z
  .string()
  .regex(
    FINGERPRINT_PATTERN,
    "expected sha256: and 64 hex digits, as `validate.ts --fingerprint` prints them",
  );

/**
 * The stamp of a checker on a file in one language: the last act of the
 * pre-check or of the language check, written by tools/content/stamp.ts. It
 * says that a checker has read everything a reader of the language sees of
 * the file, titles, names and quotes included, as it is now.
 */
export const StampSchema = z.strictObject({
  date,
  /** `fingerprint(doc, lang)` of what was read. */
  fingerprint: wholeFingerprint,
  /**
   * Every language but the default one: `textFingerprint` of the text in the
   * default language that the translation was compared with.
   */
  of: wholeFingerprint.optional(),
});

const checked = z.record(z.string(), StampSchema).optional();

/**
 * Who gave an approval. `checks`: the conditions of such an approval held
 * (content-approvals.ts), and no person is said to have read the text.
 * `owner`: the owner approved it in plain words.
 */
export const APPROVERS = ["checks", "owner"] as const;

export const ApprovalSchema = z.strictObject({
  /** Needed on every approval, so that none is ambiguous. */
  by: z.enum(APPROVERS),
  date,
  fingerprint: wholeFingerprint,
});

export const GlossaryApprovalSchema = z.strictObject({
  by: z.enum(APPROVERS),
  date,
  fingerprint: wholeFingerprint,
  /** The page the entry was approved with: `<pantheon>/<id>`. */
  with: z
    .string()
    .regex(PAGE_KEY_PATTERN, "expected the key of a page: <pantheon>/<id>"),
});

export type ShownQuote = z.infer<typeof ShownQuoteSchema>;
export type Quote = z.infer<typeof QuoteSchema>;
export type Citation = z.infer<typeof CitationSchema>;
export type Verdict = (typeof VERDICTS)[number];
export type Check = z.infer<typeof CheckSchema>;
export type Flag = z.infer<typeof FlagSchema>;
export type Stamp = z.infer<typeof StampSchema>;
export type Approver = (typeof APPROVERS)[number];
export type Approval = z.infer<typeof ApprovalSchema>;
export type GlossaryApproval = z.infer<typeof GlossaryApprovalSchema>;

// ---------------------------------------------------------------------------
// Claims and the other things that carry citations

export const ClaimSchema = z.strictObject({
  id,
  /** One sentence per language. May hold inline marks. */
  text: langLines,
  cites: cites.optional(),
  /** Why the sentence needs no citation (it says nothing about mythology). */
  exempt: line.optional(),
  check: CheckSchema.optional(),
  flags,
});

export const NameFormSchema = z.strictObject({
  text: line,
  /** The language of the form, as a tag. */
  lang: languageTag,
  cites: cites.optional(),
});

export const DomainEntrySchema = z.strictObject({
  /** An id of content/data/domains.yaml. */
  domain: id,
  cites,
  check: CheckSchema.optional(),
  flags,
});

export const SymbolEntrySchema = z.strictObject({
  id,
  name: langLines,
  /** The glossary entry about the symbol, whether it exists yet or not. */
  ref: line.optional(),
  cites,
  check: CheckSchema.optional(),
  flags,
});

export const RelativeEntrySchema = z.strictObject({
  id,
  /** An id of content/data/relations.yaml. */
  kind: id,
  /** The relative's name in each language, as the page prints it. */
  name: langLines,
  /** The relative's page or glossary entry, whether it exists yet or not. */
  ref: line.optional(),
  /** The id of the variant this relation belongs to; left out for the main version. */
  variant: id.optional(),
  /**
   * Who the second of the parents is: the id of a relative of this file
   * (of the kind that relations.yaml names), `none` for a birth from one
   * of them alone, `unknown` when the listed sources name nobody else.
   */
  otherParent: id.optional(),
  /** Why the page of the relative does not record the same relation. Not shown. */
  oneSided: line.optional(),
  cites,
  check: CheckSchema.optional(),
  flags,
});

/** What `otherParent` may say besides the id of a relative. */
export const otherParentValues = ["none", "unknown"] as const;

const claims = z.array(ClaimSchema).min(1);

export const MythSchema = z.strictObject({
  id,
  title: langLines,
  claims,
});

export const VariantSchema = z.strictObject({
  id,
  /** The id of the claim, myth, symbol or relative this version differs from. */
  of: id,
  title: langLines.optional(),
  /** Why no relative carries this variant, though it is about a relation. Not shown. */
  noRelative: line.optional(),
  claims,
});

export const SectionSchema = z.strictObject({
  /** An id of content/data/sections.yaml. */
  kind: id,
  claims,
});

export type Claim = z.infer<typeof ClaimSchema>;
export type NameForm = z.infer<typeof NameFormSchema>;
export type DomainEntry = z.infer<typeof DomainEntrySchema>;
export type SymbolEntry = z.infer<typeof SymbolEntrySchema>;
export type RelativeEntry = z.infer<typeof RelativeEntrySchema>;
export type Myth = z.infer<typeof MythSchema>;
export type Variant = z.infer<typeof VariantSchema>;
export type Section = z.infer<typeof SectionSchema>;

// ---------------------------------------------------------------------------
// The kinds of content file

export const GOD_PAGE_TYPES = ["god", "group"] as const;

/** The parts of the page template that may be marked "not known from the sources". */
export const TEMPLATE_FIELDS = [
  "original",
  "otherNames",
  "domains",
  "symbols",
  "relatives",
  "myths",
  "variants",
  "image",
] as const;

export const GodPageSchema = z.strictObject({
  id,
  pantheon: id,
  type: z.enum(GOD_PAGE_TYPES),
  /** The one main name per language. */
  name: langLines,
  /** The name in its own language and script. */
  original: NameFormSchema.optional(),
  otherNames: z.array(NameFormSchema).min(1).optional(),
  domains: z.array(DomainEntrySchema).min(1).optional(),
  symbols: z.array(SymbolEntrySchema).min(1).optional(),
  relatives: z.array(RelativeEntrySchema).min(1).optional(),
  summary: claims,
  myths: z.array(MythSchema).min(1).optional(),
  variants: z.array(VariantSchema).min(1).optional(),
  sections: z.array(SectionSchema).min(1).optional(),
  /** Template parts the listed sources say nothing about. */
  notKnown: z
    .array(
      z
        .string()
        .regex(/^[a-z][A-Za-z0-9-]*$/, "expected the name of a template part"),
    )
    .min(1)
    .optional(),
  /** The id of an image record. */
  image: id.optional(),
  flags,
  checked,
  approvals: z.record(z.string(), ApprovalSchema).optional(),
});

export const GlossaryEntrySchema = z.strictObject({
  id,
  /** An id of content/data/glossary-kinds.yaml. */
  kind: id,
  term: langLines,
  original: NameFormSchema.optional(),
  otherNames: z.array(NameFormSchema).min(1).optional(),
  /** The pantheons whose stories mention it. */
  pantheons: z.array(id).min(1).optional(),
  claims,
  flags,
  checked,
  approvals: z.record(z.string(), GlossaryApprovalSchema).optional(),
});

export const AiImageSchema = z.strictObject({
  /** The tool that made the image. */
  tool: line,
  date,
  prompt: text,
  /** The passages that describe the attributes the image shows. */
  cites: cites.optional(),
});

export const ImageRecordSchema = z.strictObject({
  id,
  /** The image file, in the same folder as the record. */
  file: z
    .string()
    .regex(
      IMAGE_FILE_PATTERN,
      "expected a file name: an id and .jpg, .jpeg, .png, .webp, .avif or .svg",
    ),
  title: localText,
  creator: localText,
  date: localText,
  /** The page of the holding institution the image was taken from. */
  origin: httpsUrl.optional(),
  /** An id of content/data/licences.yaml. */
  licence: id,
  institution: localText.optional(),
  /** The credit line, following the record of the holding institution. */
  credit: localText,
  alt: langMap,
  aiGenerated: z.boolean(),
  ai: AiImageSchema.optional(),
  flags,
  checked,
  approvals: z.record(z.string(), ApprovalSchema).optional(),
});

export const PLAIN_PAGE_PLACES = [
  "page",
  "home",
  "pantheon",
  "not-found",
] as const;
export const PLAIN_PAGE_SUBJECTS = ["site", "mythology"] as const;
export const BLOCK_TYPES = ["heading", "paragraph", "list"] as const;

export const BlockSchema = z.strictObject({
  type: z.enum(BLOCK_TYPES),
  /** For a heading: its words. */
  text: langLines.optional(),
  /** For a paragraph: its sentences. For a list: its items. */
  claims: claims.optional(),
});

export const PlainPageSchema = z.strictObject({
  id,
  /** Where the page sits in the site. */
  place: z.enum(PLAIN_PAGE_PLACES),
  /** With `place: pantheon`: the pantheon this page introduces. */
  pantheon: id.optional(),
  /** `site`: about the site itself, no citations needed. `mythology`: every sentence is cited. */
  subject: z.enum(PLAIN_PAGE_SUBJECTS),
  title: langLines,
  body: z.array(BlockSchema).min(1),
  flags,
  checked,
  approvals: z.record(z.string(), ApprovalSchema).optional(),
});

export type GodPage = z.infer<typeof GodPageSchema>;
export type GlossaryEntry = z.infer<typeof GlossaryEntrySchema>;
export type ImageRecord = z.infer<typeof ImageRecordSchema>;
export type PlainPage = z.infer<typeof PlainPageSchema>;
export type Block = z.infer<typeof BlockSchema>;
export type TemplateField = (typeof TEMPLATE_FIELDS)[number];

// ---------------------------------------------------------------------------
// Data files (content/data/)

export const LanguagesFileSchema = z.record(
  z.string(),
  z.strictObject({
    /** The language's own name for itself. */
    name: line,
    /** True for the one language the bare address falls back to. */
    default: z.boolean().optional(),
  }),
);

export const PantheonsFileSchema = z.record(
  z.string(),
  z.strictObject({
    /** Short label: the adjective. */
    name: langLines,
    /** The name of the mythology. */
    mythology: langLines,
    /** The name of its gods as a group. */
    gods: langLines,
    /** Position in lists; lower comes first. */
    order: z.number().int().min(1),
    /** The name of the accent colour among the design values. */
    accent: z
      .string()
      .regex(
        TOKEN_PATTERN,
        "expected the name of a design value, such as accent-one",
      ),
    /** Kinds of section (content/data/sections.yaml) that belong to this pantheon's page template. */
    sections: z.array(id).min(1).optional(),
    /** A remark on its sources, shown under its family tree. */
    familyNote: langLines.optional(),
  }),
);

const labelled = z.strictObject({ label: langLines });

export const DomainsFileSchema = z.record(
  z.string(),
  z.strictObject({
    label: langLines,
    /** What the domain covers, in one line: when a god has it and when not. */
    means: langLines,
  }),
);
export const GlossaryKindsFileSchema = z.record(z.string(), labelled);
export const ForeignLanguagesFileSchema = z.record(z.string(), labelled);

export const RelationsFileSchema = z.record(
  z.string(),
  z.strictObject({
    /** Heading over the relatives of this kind. */
    label: langLines,
    /** The kind seen from the other side. */
    inverse: id,
    /**
     * Only for the kind that leads to the children of a god: the kind of the relatives
     * that `otherParent` of such an entry may name.
     */
    otherParent: id.optional(),
  }),
);

export const LicencesFileSchema = z.record(
  z.string(),
  z.strictObject({
    label: langLines,
    url: httpsUrl.optional(),
  }),
);

export const SectionsFileSchema = z.record(
  z.string(),
  z.strictObject({ title: langLines }),
);

export const SourceGroupsFileSchema = z.record(
  z.string(),
  z.strictObject({
    label: langLines,
    /** True when we translate the sources of this group ourselves. */
    ourTranslation: z.boolean().optional(),
  }),
);

export const SourceLabelsFileSchema = z.record(
  z.string(),
  z.strictObject({
    /** The author as a citation names them. */
    author: langLines.optional(),
    /** The title of the work, for a source that is one work. */
    title: langLines.optional(),
    /** The works of a source that holds several, by id. */
    works: z
      .record(z.string(), z.strictObject({ title: langLines }))
      .optional(),
    /** The translator's name as a citation gives it. */
    translator: line.optional(),
    /** The language of the translation: a language of the site. */
    language: line.optional(),
    /** The parts of the source that another translator translated. */
    otherTranslators: z
      .array(
        z.strictObject({
          /** The work of the passages, for a source that holds several. */
          work: id.optional(),
          /** The passages, as the source's addresses write them. */
          passages: line,
          translator: line,
        }),
      )
      .min(1)
      .optional(),
  }),
);

export type LanguagesFile = z.infer<typeof LanguagesFileSchema>;
export type PantheonsFile = z.infer<typeof PantheonsFileSchema>;
export type DomainsFile = z.infer<typeof DomainsFileSchema>;
export type RelationsFile = z.infer<typeof RelationsFileSchema>;
export type SourceLabelsFile = z.infer<typeof SourceLabelsFileSchema>;

// ---------------------------------------------------------------------------
// What the loader returns for each content file

export type FileType =
  | "god-page"
  | "glossary"
  | "image"
  | "plain-page"
  | "sources-page"
  | "people"
  | "quiz";

export interface Loaded<T extends FileType> {
  fileType: T;
  /**
   * The key of the file among all content: `<pantheon>/<id>` for a god or
   * group page, `glossary:<id>`, `image:<id>`, `page:<id>`; for the texts of
   * the Sources page, `data:sources-page`; for the people without a page,
   * `data:people`; for a quiz, `quiz:<id>`.
   */
  key: string;
  /** The file, relative to the project root, with forward slashes. */
  sourceFile: string;
  /**
   * The default language of the site the file was loaded for
   * (content/data/languages.yaml): the language pages are drafted in, whose
   * review is the claim review. The fingerprint of a file in this language
   * also covers the evidence of its citations (content-fingerprint.ts).
   */
  defaultLanguage: string;
}

export type LoadedGodPage = GodPage & Loaded<"god-page">;
export type LoadedGlossaryEntry = GlossaryEntry & Loaded<"glossary">;
export type LoadedImage = ImageRecord &
  Loaded<"image"> & {
    /** sha256 of the image file, or null when the file is missing. */
    fileSha256: string | null;
  };
export type LoadedPlainPage = PlainPage & Loaded<"plain-page">;
export type LoadedPeople = PeopleFile & Loaded<"people"> & { id: string };
export type LoadedQuiz = QuizFile &
  Loaded<"quiz"> & {
    /** The statements its questions rest on, by address (`statementAddress`). */
    statements: Record<string, QuizStatement>;
  };

/**
 * The files the site knows: what its templates are handed, and what
 * `allDocs` lists. A quiz is none of them while the site has no page for it.
 */
export type ContentDoc =
  | LoadedGodPage
  | LoadedGlossaryEntry
  | LoadedImage
  | LoadedPlainPage
  | SourcesPage
  | LoadedPeople;

/** Every file that is checked, stamped and approved: what the tools work on. */
export type ContentFile = ContentDoc | LoadedQuiz;

// ---------------------------------------------------------------------------
// Things that carry citations

export type PathSegment = string | number;

interface CitableBase {
  /**
   * The address of the item inside its file: the `id` of a claim, symbol or
   * relative; `domain:<id>` for a domain; `original` or `other-name:<n>` for
   * a name form.
   */
  ref: string;
  /**
   * The part of the file it stands in: `summary`, `myth:<id>`,
   * `variant:<id>`, `section:<kind>`, `person:<key>`, `claims`, `body:<n>`, `domains`,
   * `symbols`, `relatives`, `names`.
   */
  where: string;
  /** The path of the item inside the file. */
  path: PathSegment[];
}

export type Citable =
  | (CitableBase & { kind: "claim"; item: Claim })
  | (CitableBase & { kind: "domain"; item: DomainEntry })
  | (CitableBase & { kind: "symbol"; item: SymbolEntry })
  | (CitableBase & {
      kind: "relative";
      item: RelativeEntry;
      /** The reference of the relative that `otherParent` names, where it names one. */
      otherParentRef?: string;
    })
  | (CitableBase & { kind: "name"; item: NameForm });

/** What the pre-check gives a verdict on: a statement of a page, or a question of a quiz. */
export type Judged = Citable | CheckedQuestion;
