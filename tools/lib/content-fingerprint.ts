// Fingerprints (docs/CONTENT-FORMAT.md, "Approvals and fingerprints").
//
// `fingerprint(doc, lang)` covers what a reader sees of ONE file in ONE
// language. An approval stores it; when the approved text changes later, the
// stored fingerprint no longer matches and the approval counts as stale.
//
// In the default language of the site it covers more: the evidence of every
// citation (the volume, the scan pages and every stored quote). The review
// in that language is the claim review, where each statement is checked
// against its quoted passages; so the approval that follows it
// must belong to those passages too, or a passage could be swapped under an
// approved claim. The review in any other language covers language and name
// forms only, and its fingerprint covers what the reader sees and no more.
// Which language is the default one is data (content/data/languages.yaml);
// the loader writes it on every file it returns.
//
// `checkFingerprint(citable, lang)` covers what the pre-check compared: one
// statement in the language it was drafted in, with its citations and the
// quoted passages. A verdict stores it, so that a verdict cannot outlive the
// sentence it was given for. Of a question of a quiz it covers the statements
// the right answer rests on as well, though they are in other files: a page
// that changes there takes the verdict with it.
//
// Both are sha256 over a canonical JSON text: keys in code-point order, no
// white space, strings in Unicode form NFC.

import { createHash } from "node:crypto";

import type {
  Citation,
  Claim,
  ContentFile,
  Judged,
  LangMap,
  LocalText,
  NameForm,
} from "./content-schema.ts";
import type { Question } from "./content-quiz.ts";

/** Raised when the rules of the canonical form change. Part of every fingerprint. */
export const FINGERPRINT_VERSION = 1;

/** Every fingerprint starts with the name of its hash. */
export const FINGERPRINT_PREFIX = "sha256:";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/**
 * The form in which texts are stored and compared: Unicode NFC, `\n` line
 * ends, no white space at the end of a line or at either end of the text.
 */
export function normaliseText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .trim();
}

/** JSON with the keys of every object in code-point order and no white space. */
export function canonicalJson(value: Json): string {
  if (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "number"
  ) {
    return JSON.stringify(value);
  }
  if (typeof value === "string") return JSON.stringify(normaliseText(value));
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const keys = Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const parts: string[] = [];
  for (const key of keys) {
    const item = value[key];
    if (item === undefined) continue;
    parts.push(`${JSON.stringify(key)}:${canonicalJson(item)}`);
  }
  return `{${parts.join(",")}}`;
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function inLanguage(
  value: LangMap | LocalText | undefined,
  lang: string,
): Json {
  if (value === undefined) return null;
  if (typeof value === "string") return value;
  return value[lang] ?? null;
}

export interface ShownQuoteText {
  /** The words the page prints. */
  text: string;
  /** True for our own translation, which the page marks as ours. */
  ours: boolean;
}

/** The quotes of a citation that pages in `lang` show, as they show them. */
export function shownQuotes(cite: Citation, lang: string): ShownQuoteText[] {
  const out: ShownQuoteText[] = [];
  for (const quote of cite.quotes ?? []) {
    const shown = quote.shown?.[lang];
    if (shown === undefined) continue;
    out.push({ text: shown.text ?? quote.text, ours: shown.ours === true });
  }
  return out;
}

// ---------------------------------------------------------------------------
// What a reader sees, and what the claim review rests on

/**
 * The evidence of one citation, as the claim review shows it: where the
 * passage is in the library, and every stored quote word for word, with the
 * scan page it is on and the mark of a quote read from the page image.
 */
function evidenceOf(cite: Citation): Json {
  return {
    volume: cite.volume,
    pages: cite.pages,
    quotes: (cite.quotes ?? []).map((quote) => ({
      text: quote.text,
      page: quote.page ?? null,
      fromImage: quote.fromImage === true,
    })),
  };
}

/**
 * The stored words of the quotes of a citation that pages in `lang` show.
 * Where a page shows words of its own (a modern spelling, our own
 * translation), these are what they were made from and are compared with.
 */
function storedQuotes(cite: Citation, lang: string): Json {
  return (cite.quotes ?? [])
    .filter((quote) => quote.shown?.[lang] !== undefined)
    .map((quote) => quote.text);
}

/** What a fingerprint covers of the citations of a statement. */
interface Coverage {
  lang: string;
  /** True for the default language of the site: the evidence is covered too. */
  evidence: boolean;
  /**
   * The language of a translation the text is compared with: the stored
   * words of every quote that pages in that language show are covered too.
   */
  shownIn?: string;
}

function visibleCites(cites: Citation[] | undefined, cover: Coverage): Json {
  return (cites ?? []).map((cite) => ({
    source: cite.source,
    work: cite.work ?? null,
    passage: inLanguage(cite.passage, cover.lang),
    quotes: shownQuotes(cite, cover.lang).map((quote) => ({
      text: quote.text,
      ours: quote.ours,
    })),
    // A key of its own, so that a stored quote and a shown one can never be
    // taken for each other; left out where the evidence is not covered.
    ...(cover.evidence ? { evidence: evidenceOf(cite) } : {}),
    ...(cover.shownIn === undefined
      ? {}
      : { stored: storedQuotes(cite, cover.shownIn) }),
  }));
}

function visibleClaims(claims: Claim[] | undefined, cover: Coverage): Json {
  return (claims ?? []).map((claim) => ({
    id: claim.id,
    text: inLanguage(claim.text, cover.lang),
    cites: visibleCites(claim.cites, cover),
  }));
}

function visibleName(name: NameForm | undefined, cover: Coverage): Json {
  if (name === undefined) return null;
  return {
    text: name.text,
    lang: name.lang,
    cites: visibleCites(name.cites, cover),
  };
}

/** True when the fingerprint of `doc` in `lang` covers the evidence of its citations. */
export function coversEvidence(doc: ContentFile, lang: string): boolean {
  return lang === doc.defaultLanguage;
}

/**
 * Everything a fingerprint of one file in `lang` covers, as a plain value:
 * what a reader of `lang` sees of the file and, in the default language of
 * the site, the evidence of every citation (`evidenceOf`). Left out: the
 * texts of other languages, verdicts, flags, stamps, approvals, the reason a claim
 * is exempt and quotes that pages in `lang` do not show; in every language
 * but the default one, also the place of a passage in the library (volume
 * and scan pages) and the stored words of the quotes. With `translation` it
 * is what a translation in that language is compared with
 * (`textFingerprint`): no evidence in the default language either, but the
 * stored words of the quotes that the translation shows.
 */
export function visibleContent(
  doc: ContentFile,
  lang: string,
  translation?: string,
): Json {
  const cover: Coverage =
    translation === undefined
      ? { lang, evidence: coversEvidence(doc, lang) }
      : { lang, evidence: false, shownIn: translation };
  const head = {
    fingerprint: FINGERPRINT_VERSION,
    fileType: doc.fileType,
    lang,
    id: doc.id,
  };
  switch (doc.fileType) {
    case "god-page":
      return {
        ...head,
        pantheon: doc.pantheon,
        type: doc.type,
        name: inLanguage(doc.name, lang),
        original: visibleName(doc.original, cover),
        otherNames: (doc.otherNames ?? []).map((name) =>
          visibleName(name, cover),
        ),
        domains: (doc.domains ?? []).map((entry) => ({
          domain: entry.domain,
          cites: visibleCites(entry.cites, cover),
        })),
        symbols: (doc.symbols ?? []).map((entry) => ({
          id: entry.id,
          name: inLanguage(entry.name, lang),
          // Only where there is one: a symbol without a reference has the
          // fingerprint it had before symbols could have one.
          ...(entry.ref === undefined ? {} : { ref: entry.ref }),
          cites: visibleCites(entry.cites, cover),
        })),
        relatives: (doc.relatives ?? []).map((entry) => ({
          id: entry.id,
          kind: entry.kind,
          name: inLanguage(entry.name, lang),
          ref: entry.ref ?? null,
          variant: entry.variant ?? null,
          ...(entry.otherParent === undefined
            ? {}
            : { otherParent: entry.otherParent }),
          cites: visibleCites(entry.cites, cover),
        })),
        summary: visibleClaims(doc.summary, cover),
        myths: (doc.myths ?? []).map((myth) => ({
          id: myth.id,
          title: inLanguage(myth.title, lang),
          claims: visibleClaims(myth.claims, cover),
        })),
        variants: (doc.variants ?? []).map((variant) => ({
          id: variant.id,
          of: variant.of,
          title: inLanguage(variant.title, lang),
          ...(variant.noRelative === undefined || lang !== doc.defaultLanguage
            ? {}
            : { noRelative: variant.noRelative }),
          claims: visibleClaims(variant.claims, cover),
        })),
        sections: (doc.sections ?? []).map((section) => ({
          kind: section.kind,
          claims: visibleClaims(section.claims, cover),
        })),
        notKnown: [...(doc.notKnown ?? [])].sort(),
        image: doc.image ?? null,
      };
    case "glossary":
      return {
        ...head,
        kind: doc.kind,
        term: inLanguage(doc.term, lang),
        original: visibleName(doc.original, cover),
        otherNames: (doc.otherNames ?? []).map((name) =>
          visibleName(name, cover),
        ),
        pantheons: doc.pantheons ?? [],
        claims: visibleClaims(doc.claims, cover),
      };
    case "image":
      return {
        ...head,
        file: doc.file,
        fileSha256: doc.fileSha256,
        title: inLanguage(doc.title, lang),
        creator: inLanguage(doc.creator, lang),
        date: inLanguage(doc.date, lang),
        origin: doc.origin ?? null,
        licence: doc.licence,
        institution: inLanguage(doc.institution, lang),
        credit: inLanguage(doc.credit, lang),
        alt: inLanguage(doc.alt, lang),
        aiGenerated: doc.aiGenerated,
        ai:
          doc.ai === undefined
            ? null
            : { tool: doc.ai.tool, cites: visibleCites(doc.ai.cites, cover) },
      };
    case "plain-page":
      return {
        ...head,
        place: doc.place,
        pantheon: doc.pantheon ?? null,
        subject: doc.subject,
        title: inLanguage(doc.title, lang),
        body: doc.body.map((block) => ({
          type: block.type,
          text: inLanguage(block.text, lang),
          claims: visibleClaims(block.claims, cover),
        })),
      };
    case "people":
      return {
        ...head,
        people: Object.entries(doc.people).map(([key, person]) => ({
          key,
          name: inLanguage(person.name, lang),
          is: person.is ?? null,
          ...(person.distinct === undefined || lang !== doc.defaultLanguage
            ? {}
            : { distinct: person.distinct }),
          relatives: (person.relatives ?? []).map((entry) => ({
            id: entry.id,
            kind: entry.kind,
            name: inLanguage(entry.name, lang),
            ref: entry.ref ?? null,
            cites: visibleCites(entry.cites, cover),
          })),
        })),
      };
    case "sources-page":
      return {
        ...head,
        title: inLanguage(doc.title, lang),
        // As the page prints it, the rows of SOURCES.md included; as plain
        // data, for the types of `Json`.
        view: JSON.parse(JSON.stringify(doc.views[lang] ?? null)) as Json,
      };
    case "quiz":
      // The statements are named, not covered: they have the approval of
      // their page, and the verdict of the question covers them.
      return {
        ...head,
        pantheon: doc.pantheon ?? null,
        questions: doc.questions.map((question) => ({
          id: question.id,
          level: question.level,
          ...questionContent(question, lang),
        })),
      };
  }
}

/** A question in one language, with what it is about and rests on; not its level. */
function questionContent(
  question: Question,
  lang: string,
): { [key: string]: Json } {
  return {
    about: question.about,
    text: inLanguage(question.text, lang),
    options: question.options.map((option) => ({
      id: option.id,
      text: inLanguage(option.text, lang),
      right: option.right === true,
    })),
    explanation: inLanguage(question.explanation, lang),
    follows:
      question.follows === undefined
        ? null
        : {
            source: question.follows.source,
            work: question.follows.work ?? null,
            words: inLanguage(question.follows.words, lang),
          },
    from: question.from.map((ref) => ({
      page: ref.page,
      statement: ref.statement,
    })),
  };
}

/**
 * The fingerprint of one file in one language: `sha256:` and the sha256, in
 * hex, of the canonical JSON of `visibleContent(doc, lang)`.
 */
export function fingerprint(doc: ContentFile, lang: string): string {
  return `${FINGERPRINT_PREFIX}${sha256Hex(canonicalJson(visibleContent(doc, lang)))}`;
}

/**
 * The fingerprint of everything a translation of a file is compared with:
 * what a reader of the default language sees, and the stored words of every
 * quote that pages in the language of the translation show. The stamp on the
 * translation stores it (`of`): a sentence or such a quote that changes
 * sends the translation back to be checked, a corrected scan page does not.
 */
export function textFingerprint(doc: ContentFile, translation: string): string {
  return `${FINGERPRINT_PREFIX}${sha256Hex(canonicalJson(visibleContent(doc, doc.defaultLanguage, translation)))}`;
}

// ---------------------------------------------------------------------------
// What the pre-check compared

function checkedCites(cites: Citation[] | undefined, lang: string): Json {
  return (cites ?? []).map((cite) => ({
    source: cite.source,
    work: cite.work ?? null,
    passage: inLanguage(cite.passage, lang),
    volume: cite.volume,
    pages: cite.pages,
    quotes: (cite.quotes ?? []).map((quote) => ({
      text: quote.text,
      page: quote.page ?? null,
    })),
  }));
}

/**
 * What a verdict is about: the statement in `lang` (the language the page is
 * drafted in), its citations and the quoted passages. Other languages, what
 * pages show of a quote, flags and the verdict itself are left out.
 *
 * Of a question: the question, the options, the explanation, and every
 * statement in `from` as a verdict on that statement would cover it, with the
 * variants that make it a matter of versions and what each of them says. The level is no matter of true
 * or false, and is left to the stamp.
 */
export function checkedContent(citable: Judged, lang: string): Json {
  const head = { fingerprint: FINGERPRINT_VERSION, kind: citable.kind, lang };
  switch (citable.kind) {
    case "claim":
      return {
        ...head,
        text: inLanguage(citable.item.text, lang),
        exempt: citable.item.exempt ?? null,
        cites: checkedCites(citable.item.cites, lang),
      };
    case "domain":
      return {
        ...head,
        domain: citable.item.domain,
        cites: checkedCites(citable.item.cites, lang),
      };
    case "symbol":
      return {
        ...head,
        name: inLanguage(citable.item.name, lang),
        ...(citable.item.ref === undefined ? {} : { ref: citable.item.ref }),
        cites: checkedCites(citable.item.cites, lang),
      };
    case "relative":
      return {
        ...head,
        relation: citable.item.kind,
        name: inLanguage(citable.item.name, lang),
        ref: citable.item.ref ?? null,
        variant: citable.item.variant ?? null,
        // Only where there is one, as with the reference of a symbol.
        ...(citable.item.otherParent === undefined
          ? {}
          : {
              otherParent: citable.otherParentRef ?? citable.item.otherParent,
            }),
        ...(citable.item.oneSided === undefined
          ? {}
          : { oneSided: citable.item.oneSided }),
        // On a page the statement is about its god; in the list of the
        // people without a page it is about the person it stands under.
        ...(citable.where === "relatives" ? {} : { of: citable.where }),
        cites: checkedCites(citable.item.cites, lang),
      };
    case "name":
      return {
        ...head,
        text: citable.item.text,
        nameLang: citable.item.lang,
        cites: checkedCites(citable.item.cites, lang),
      };
    case "question":
      return {
        ...head,
        ...questionContent(citable.item, lang),
        statements: citable.statements.map((statement) => ({
          page: statement.page,
          statement: statement.citable.ref,
          versions: statement.versions.map((version) => ({
            id: version.id,
            statements: version.statements.map((item) => ({
              statement: item.ref,
              content: checkedContent(item, lang),
            })),
          })),
          content: checkedContent(statement.citable, lang),
        })),
      };
  }
}

/** The fingerprint a verdict stores: `sha256:` and the first 16 hex digits of the sha256. */
export function checkFingerprint(citable: Judged, lang: string): string {
  const hash = sha256Hex(canonicalJson(checkedContent(citable, lang)));
  return `${FINGERPRINT_PREFIX}${hash.slice(0, 16)}`;
}
