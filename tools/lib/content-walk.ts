// Walks over a content file: its lists of claims, everything that carries
// citations, every citation list and every text. The loader's checks, the
// fingerprints and the tools built on them (content checks, review sheets)
// all read a file through these functions, so that none of them can miss a
// part the others see.

import { plainPieces } from "./sources-view.ts";
import type { SourcesView, TextPiece } from "./sources-view.ts";
import type {
  Citable,
  Citation,
  Claim,
  ContentFile,
  Judged,
  LangMap,
  LocalText,
  NameForm,
  PathSegment,
} from "./content-schema.ts";

export interface ClaimList {
  /** `summary`, `myth:<id>`, `variant:<id>`, `section:<kind>`, `claims`, `body:<n>`. */
  where: string;
  /** The path of the list inside the file. */
  path: PathSegment[];
  claims: Claim[];
}

/** Every list of claims of a file, in file order. */
export function claimLists(doc: ContentFile): ClaimList[] {
  const lists: ClaimList[] = [];
  switch (doc.fileType) {
    case "god-page":
      lists.push({ where: "summary", path: ["summary"], claims: doc.summary });
      (doc.myths ?? []).forEach((myth, i) => {
        lists.push({
          where: `myth:${myth.id}`,
          path: ["myths", i, "claims"],
          claims: myth.claims,
        });
      });
      (doc.variants ?? []).forEach((variant, i) => {
        lists.push({
          where: `variant:${variant.id}`,
          path: ["variants", i, "claims"],
          claims: variant.claims,
        });
      });
      (doc.sections ?? []).forEach((section, i) => {
        lists.push({
          where: `section:${section.kind}`,
          path: ["sections", i, "claims"],
          claims: section.claims,
        });
      });
      break;
    case "glossary":
      lists.push({ where: "claims", path: ["claims"], claims: doc.claims });
      break;
    case "plain-page":
      doc.body.forEach((block, i) => {
        if (block.claims !== undefined) {
          lists.push({
            where: `body:${i}`,
            path: ["body", i, "claims"],
            claims: block.claims,
          });
        }
      });
      break;
    // None has a sentence of its own.
    case "image":
    case "sources-page":
    case "people":
    case "quiz":
      break;
  }
  return lists;
}

function nameCitables(
  original: NameForm | undefined,
  otherNames: NameForm[] | undefined,
): Citable[] {
  const out: Citable[] = [];
  if (original !== undefined) {
    out.push({
      kind: "name",
      ref: "original",
      where: "names",
      path: ["original"],
      item: original,
    });
  }
  (otherNames ?? []).forEach((item, i) => {
    out.push({
      kind: "name",
      ref: `other-name:${i}`,
      where: "names",
      path: ["otherNames", i],
      item,
    });
  });
  return out;
}

/**
 * Everything in a file that states something and can carry citations: name
 * forms, domains, symbols, relatives and claims, in file order. A quiz has
 * none: its questions rest on the statements of the pages (`judged`).
 */
export function citables(doc: ContentFile): Citable[] {
  const out: Citable[] = [];
  if (doc.fileType === "god-page") {
    out.push(...nameCitables(doc.original, doc.otherNames));
    (doc.domains ?? []).forEach((item, i) => {
      out.push({
        kind: "domain",
        ref: `domain:${item.domain}`,
        where: "domains",
        path: ["domains", i],
        item,
      });
    });
    (doc.symbols ?? []).forEach((item, i) => {
      out.push({
        kind: "symbol",
        ref: item.id,
        where: "symbols",
        path: ["symbols", i],
        item,
      });
    });
    const relatives = doc.relatives ?? [];
    relatives.forEach((item, i) => {
      const other = relatives.find(({ id }) => id === item.otherParent)?.ref;
      out.push({
        kind: "relative",
        ref: item.id,
        where: "relatives",
        path: ["relatives", i],
        item,
        ...(other === undefined ? {} : { otherParentRef: other }),
      });
    });
  } else if (doc.fileType === "glossary") {
    out.push(...nameCitables(doc.original, doc.otherNames));
  } else if (doc.fileType === "people") {
    for (const [key, person] of Object.entries(doc.people)) {
      (person.relatives ?? []).forEach((item, i) => {
        out.push({
          kind: "relative",
          ref: item.id,
          where: `person:${key}`,
          path: ["people", key, "relatives", i],
          item,
        });
      });
    }
  }
  for (const list of claimLists(doc)) {
    list.claims.forEach((item, i) => {
      out.push({
        kind: "claim",
        ref: item.id,
        where: list.where,
        path: [...list.path, i],
        item,
      });
    });
  }
  return out;
}

export interface CiteList {
  /** The path of the list inside the file. */
  path: PathSegment[];
  cites: Citation[];
  /** The item the citations belong to; null for the citations of an AI image. */
  owner: Citable | null;
}

/** Every list of citations of a file. */
export function citeLists(doc: ContentFile): CiteList[] {
  const lists: CiteList[] = [];
  for (const citable of citables(doc)) {
    if (citable.item.cites !== undefined) {
      lists.push({
        path: [...citable.path, "cites"],
        cites: citable.item.cites,
        owner: citable,
      });
    }
  }
  if (doc.fileType === "image" && doc.ai?.cites !== undefined) {
    lists.push({ path: ["ai", "cites"], cites: doc.ai.cites, owner: null });
  }
  return lists;
}

export interface TextSite {
  /** The path of the text inside the file. */
  path: PathSegment[];
  /** One text per language, or one text for all languages. */
  value: LangMap | LocalText;
  /** True for a sentence, which may hold inline marks; false for plain text. */
  rich: boolean;
}

/**
 * Every text of a file that readers see in their language: names, titles,
 * sentences, passage addresses, credits and alt texts. Quotes are not listed:
 * they belong to a book, not to a language of the site. Of the Sources page
 * these are the texts as the page prints them, those of the rows too; not the
 * bare years, languages and pantheons of a row, which any page may print.
 */
export function textSites(doc: ContentFile): TextSite[] {
  const sites: TextSite[] = [];
  const plain = (
    path: PathSegment[],
    value: LangMap | LocalText | undefined,
  ): void => {
    if (value !== undefined) sites.push({ path, value, rich: false });
  };
  const rich = (path: PathSegment[], value: LangMap): void => {
    sites.push({ path, value, rich: true });
  };
  switch (doc.fileType) {
    case "god-page":
      plain(["name"], doc.name);
      (doc.symbols ?? []).forEach((symbol, i) => {
        plain(["symbols", i, "name"], symbol.name);
      });
      (doc.relatives ?? []).forEach((relative, i) => {
        plain(["relatives", i, "name"], relative.name);
      });
      (doc.myths ?? []).forEach((myth, i) => {
        plain(["myths", i, "title"], myth.title);
      });
      (doc.variants ?? []).forEach((variant, i) => {
        plain(["variants", i, "title"], variant.title);
      });
      break;
    case "glossary":
      plain(["term"], doc.term);
      break;
    case "image":
      plain(["title"], doc.title);
      plain(["creator"], doc.creator);
      plain(["date"], doc.date);
      plain(["institution"], doc.institution);
      plain(["credit"], doc.credit);
      plain(["alt"], doc.alt);
      break;
    case "plain-page":
      plain(["title"], doc.title);
      doc.body.forEach((block, i) => {
        plain(["body", i, "text"], block.text);
      });
      break;
    case "sources-page":
      plain(["title"], doc.title);
      sites.push(...sourcesPageSites(doc.views));
      break;
    case "people":
      for (const [key, person] of Object.entries(doc.people)) {
        plain(["people", key, "name"], person.name);
        (person.relatives ?? []).forEach((relative, i) => {
          plain(["people", key, "relatives", i, "name"], relative.name);
        });
      }
      break;
    case "quiz":
      doc.questions.forEach((question, i) => {
        const at = ["questions", i];
        rich([...at, "text"], question.text);
        plain([...at, "follows", "words"], question.follows?.words);
        question.options.forEach((option, j) => {
          plain([...at, "options", j, "text"], option.text);
        });
        rich([...at, "explanation"], question.explanation);
      });
      break;
  }
  for (const list of claimLists(doc)) {
    list.claims.forEach((claim, i) => {
      rich([...list.path, i, "text"], claim.text);
    });
  }
  for (const list of citeLists(doc)) {
    list.cites.forEach((cite, i) => {
      plain([...list.path, i, "passage"], cite.passage);
    });
  }
  return sites;
}

/** The texts of the Sources page, each in every language. */
function sourcesPageSites(
  views: Readonly<Record<string, SourcesView>>,
): TextSite[] {
  const byPath = new Map<string, TextSite>();
  for (const [lang, view] of Object.entries(views)) {
    const add = (
      path: PathSegment[],
      text: string | readonly TextPiece[] | null,
      rich = false,
    ): void => {
      if (text === null) return;
      const words = typeof text === "string" ? text : plainPieces(text);
      const key = pathText(path);
      const site = byPath.get(key) ?? { path, value: {}, rich };
      byPath.set(key, site);
      site.value = { ...(site.value as LangMap), [lang]: words };
    };
    for (const part of ["intro", "notes"] as const) {
      view[part].forEach((block, i) => {
        add([part, i, "title"], block.title);
        block.paragraphs.forEach((paragraph, j) => {
          add([part, i, "text", j], paragraph, true);
        });
      });
    }
    for (const group of view.groups) {
      add(["groups", group.id], group.label);
      for (const source of group.sources) {
        const at = ["sources", source.id];
        add([...at, "work"], source.work);
        add([...at, "translator"], source.translator);
        add([...at, "basis"], source.basis, true);
        source.scans.forEach((scan, i) => {
          add([...at, "scans", i], scan.text);
        });
        add([...at, "printing"], source.printing);
      }
    }
  }
  return [...byPath.values()];
}

/** A text in one language: the text itself when it is the same in all. */
export function localise(
  value: LangMap | LocalText | undefined,
  lang: string,
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string") return value;
  return value[lang];
}

/**
 * The words of an item in one language: the sentence of a claim, the name of
 * a symbol or a relative, the id of a domain, a name form as written, the
 * question of a quiz.
 */
export function citableText(citable: Judged, lang: string): string | undefined {
  switch (citable.kind) {
    case "claim":
    case "question":
      return citable.item.text[lang];
    case "symbol":
    case "relative":
      return citable.item.name[lang];
    case "domain":
      return citable.item.domain;
    case "name":
      return citable.item.text;
  }
}

/** Writes a path as notices show it: `summary[2].cites[0].source`. */
export function pathText(path: readonly PathSegment[]): string {
  let out = "";
  for (const segment of path) {
    if (typeof segment === "number") out += `[${segment}]`;
    else out += out === "" ? segment : `.${segment}`;
  }
  return out;
}
