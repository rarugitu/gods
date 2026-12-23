// Fingerprints (docs/CONTENT-FORMAT.md, "Approvals and fingerprints").
//
// `fingerprint(doc, lang)` covers what a reader sees of ONE file in ONE
// language. An approval stores it; when the approved text changes later, the
// stored fingerprint no longer matches and the approval counts as stale.
//
// `checkFingerprint(citable, lang)` covers what the pre-check compared: one
// statement in the language it was drafted in, with its citations and the
// quoted passages. A verdict stores it, so that a verdict cannot outlive the
// sentence it was given for.
//
// Both are sha256 over a canonical JSON text: keys in code-point order, no
// white space, strings in Unicode form NFC.

import { createHash } from "node:crypto";

import type {
  Citable,
  Citation,
  Claim,
  ContentDoc,
  LangMap,
  LocalText,
  NameForm,
} from "./content-schema.ts";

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
// What a reader sees

function visibleCites(cites: Citation[] | undefined, lang: string): Json {
  return (cites ?? []).map((cite) => ({
    source: cite.source,
    work: cite.work ?? null,
    passage: inLanguage(cite.passage, lang),
    quotes: shownQuotes(cite, lang).map((quote) => ({
      text: quote.text,
      ours: quote.ours,
    })),
  }));
}

function visibleClaims(claims: Claim[] | undefined, lang: string): Json {
  return (claims ?? []).map((claim) => ({
    id: claim.id,
    text: inLanguage(claim.text, lang),
    cites: visibleCites(claim.cites, lang),
  }));
}

function visibleName(name: NameForm | undefined, lang: string): Json {
  if (name === undefined) return null;
  return {
    text: name.text,
    lang: name.lang,
    cites: visibleCites(name.cites, lang),
  };
}

/**
 * Everything a reader of `lang` sees of one file, as a plain value. Left out:
 * the texts of other languages, verdicts, flags, approvals, the reason a
 * claim is exempt, the place of a passage in the library (volume and scan
 * pages) and quotes that pages in `lang` do not show.
 */
export function visibleContent(doc: ContentDoc, lang: string): Json {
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
        original: visibleName(doc.original, lang),
        otherNames: (doc.otherNames ?? []).map((name) =>
          visibleName(name, lang),
        ),
        domains: (doc.domains ?? []).map((entry) => ({
          domain: entry.domain,
          cites: visibleCites(entry.cites, lang),
        })),
        symbols: (doc.symbols ?? []).map((entry) => ({
          id: entry.id,
          name: inLanguage(entry.name, lang),
          cites: visibleCites(entry.cites, lang),
        })),
        relatives: (doc.relatives ?? []).map((entry) => ({
          id: entry.id,
          kind: entry.kind,
          name: inLanguage(entry.name, lang),
          ref: entry.ref ?? null,
          variant: entry.variant ?? null,
          cites: visibleCites(entry.cites, lang),
        })),
        summary: visibleClaims(doc.summary, lang),
        myths: (doc.myths ?? []).map((myth) => ({
          id: myth.id,
          title: inLanguage(myth.title, lang),
          claims: visibleClaims(myth.claims, lang),
        })),
        variants: (doc.variants ?? []).map((variant) => ({
          id: variant.id,
          of: variant.of,
          title: inLanguage(variant.title, lang),
          claims: visibleClaims(variant.claims, lang),
        })),
        sections: (doc.sections ?? []).map((section) => ({
          kind: section.kind,
          claims: visibleClaims(section.claims, lang),
        })),
        notKnown: [...(doc.notKnown ?? [])].sort(),
        image: doc.image ?? null,
      };
    case "glossary":
      return {
        ...head,
        kind: doc.kind,
        term: inLanguage(doc.term, lang),
        original: visibleName(doc.original, lang),
        otherNames: (doc.otherNames ?? []).map((name) =>
          visibleName(name, lang),
        ),
        pantheons: doc.pantheons ?? [],
        claims: visibleClaims(doc.claims, lang),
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
            : { tool: doc.ai.tool, cites: visibleCites(doc.ai.cites, lang) },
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
          claims: visibleClaims(block.claims, lang),
        })),
      };
  }
}

/**
 * The fingerprint of one file in one language: `sha256:` and the sha256, in
 * hex, of the canonical JSON of `visibleContent(doc, lang)`.
 */
export function fingerprint(doc: ContentDoc, lang: string): string {
  return `${FINGERPRINT_PREFIX}${sha256Hex(canonicalJson(visibleContent(doc, lang)))}`;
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
 */
export function checkedContent(citable: Citable, lang: string): Json {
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
        cites: checkedCites(citable.item.cites, lang),
      };
    case "relative":
      return {
        ...head,
        relation: citable.item.kind,
        name: inLanguage(citable.item.name, lang),
        ref: citable.item.ref ?? null,
        variant: citable.item.variant ?? null,
        cites: checkedCites(citable.item.cites, lang),
      };
    case "name":
      return {
        ...head,
        text: citable.item.text,
        nameLang: citable.item.lang,
        cites: checkedCites(citable.item.cites, lang),
      };
  }
}

/** The fingerprint a verdict stores: `sha256:` and the first 16 hex digits of the sha256. */
export function checkFingerprint(citable: Citable, lang: string): string {
  const hash = sha256Hex(canonicalJson(checkedContent(citable, lang)));
  return `${FINGERPRINT_PREFIX}${hash.slice(0, 16)}`;
}
