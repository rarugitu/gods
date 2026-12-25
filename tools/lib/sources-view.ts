// What a reader of the Sources page sees, in one language: the texts of
// content/data/sources-page.yaml with their values filled in, and between
// them the rows of docs/SOURCES.md in their order, each with the basis on
// which it is in the public domain and the links to its scans.
//
// The loader works this out once (tools/lib/sources-page.ts), and everything
// else reads it from there: the page prints it, and the fingerprint of the
// file covers it. So whatever changes on the page, in this file, in
// SOURCES.md or in the names of the groups and pantheons, makes an approval
// stale. Only the labels of the facts are not in it: they are interface texts.
//
// The built page is compared with SOURCES.md by tools/check/sources-page.ts,
// which works its rows out without this module.
//
// No pantheon, language or source is named here: they are data.

import { parseInline } from "./content-inline.ts";
import type { InlineNode } from "./content-inline.ts";
import type { LangMap } from "./content-schema.ts";
import { basisYears, cellIn, fillIn, partsOf } from "./sources-page.ts";
import type { SourcesPageBlock, SourcesPageTexts } from "./sources-page.ts";
import type { Source } from "./sources.ts";

/** A piece of a text: `title` marks the title of a work, `lang` another language. */
export interface TextPiece {
  readonly text: string;
  readonly title: boolean;
  readonly lang?: string;
}

export interface TextBlock {
  readonly title: string | null;
  readonly paragraphs: readonly (readonly TextPiece[])[];
}

export interface ScanView {
  readonly text: string;
  readonly url: string;
}

export interface SourceView {
  readonly id: string;
  readonly rank: number;
  readonly work: readonly TextPiece[];
  /** Each person with the year of death: "A. Name (1900)". */
  readonly translator: string;
  readonly language: string;
  /** Null when SOURCES.md gives none. */
  readonly published: string | null;
  readonly covers: string;
  readonly basis: readonly TextPiece[];
  /** The scans, and the printing they show; empty when SOURCES.md lists none. */
  readonly scans: readonly ScanView[];
  readonly printing: string | null;
}

/** Sources of one group that follow each other in the ranked list. */
export interface SourceGroupView {
  readonly id: string;
  readonly label: string;
  readonly sources: readonly SourceView[];
}

export interface SourcesView {
  readonly intro: readonly TextBlock[];
  readonly groups: readonly SourceGroupView[];
  readonly notes: readonly TextBlock[];
}

function pieces(
  text: string,
  titleLanguage: string | undefined = undefined,
): TextPiece[] {
  return parseInline(text).nodes.map((node: InlineNode): TextPiece => {
    if (node.type === "foreign") {
      return { text: node.text, title: true, lang: node.lang };
    }
    const title = node.type === "em";
    return title && titleLanguage !== undefined
      ? { text: node.text, title, lang: titleLanguage }
      : { text: node.text, title };
  });
}

/** The data the rows name by id or in the words of one language. */
export interface SourcesViewContext {
  readonly pantheons: readonly { readonly name: LangMap }[];
  readonly sourceGroups: readonly {
    readonly id: string;
    readonly label: LangMap;
  }[];
}

export function sourcesView(
  context: SourcesViewContext,
  page: SourcesPageTexts,
  lang: string,
): SourcesView {
  const limits = {
    diedLimit: page.limits.died,
    publishedLimit: page.limits.published,
  };
  const own = lang === page.writtenIn;
  const inPage = (texts: Readonly<Record<string, string>>): string => {
    const text = texts[lang];
    if (text === undefined) throw new Error(`A text has no "${lang}" version`);
    return text;
  };
  const blocks = (list: readonly SourcesPageBlock[]): TextBlock[] =>
    list.map((block) => ({
      title: block.title === undefined ? null : inPage(block.title),
      paragraphs: block.text.map((text) =>
        // A word in another language is not always a title here.
        parseInline(fillIn(inPage(text), limits)).nodes.map((node) => ({
          text: node.text,
          title: node.type === "em",
          ...(node.type === "foreign" ? { lang: node.lang } : {}),
        })),
      ),
    }));

  const languageName = (name: string): string =>
    own ? name : (page.languages[name]?.label[lang] ?? name);
  const coversText = (cell: string): string => {
    const parts = partsOf(cell).map(
      (part) =>
        context.pantheons.find(
          (pantheon) => pantheon.name[page.writtenIn] === part,
        )?.name[lang],
    );
    return parts.every((part) => part !== undefined)
      ? parts.join(", ")
      : cellIn(page, cell, lang);
  };

  const view = (source: Source): SourceView => {
    const languages = partsOf(source.language);
    const tag =
      languages.length === 1
        ? page.languages[languages[0] ?? ""]?.tag
        : undefined;
    const rows = page.tables.whereToRead.filter((row) =>
      row.sourceIds.includes(source.id),
    );
    const years = basisYears(source);
    const ownBasis = page.basis.own[source.id];
    return {
      id: source.id,
      rank: source.rank,
      // SOURCES.md gives the title a book has: a German book a German one. A
      // translation of the cell marks such a title itself.
      work: pieces(
        cellIn(page, source.workMarkdown, lang),
        own && tag !== undefined && tag !== lang ? tag : undefined,
      ),
      translator: cellIn(page, source.translator, lang),
      language: languages.map(languageName).join(", "),
      published: /[\p{L}\p{N}]/u.test(source.published)
        ? cellIn(page, source.published, lang)
        : null,
      covers: coversText(source.covers),
      basis: pieces(
        fillIn(inPage(ownBasis ?? page.basis.dates), {
          ...limits,
          ...(years ?? {}),
        }),
      ),
      scans: rows.flatMap((row) =>
        row.scans.map((scan) => {
          const library = page.providers[scan.provider] ?? scan.provider;
          return {
            url: scan.url,
            text:
              scan.label === library
                ? library
                : `${library}, ${cellIn(page, scan.label, lang)}`,
          };
        }),
      ),
      printing:
        rows.length === 0
          ? null
          : rows.map((row) => cellIn(page, row.printing, lang)).join("; "),
    };
  };

  const groups: {
    id: string;
    label: string;
    sources: SourceView[];
  }[] = [];
  for (const source of page.tables.sources) {
    let group = groups.at(-1);
    if (group?.id !== source.group) {
      const label = context.sourceGroups.find(
        (item) => item.id === source.group,
      )?.label;
      group = {
        id: source.group,
        label: label === undefined ? source.group : inPage(label),
        sources: [],
      };
      groups.push(group);
    }
    group.sources.push(view(source));
  }
  return { intro: blocks(page.intro), groups, notes: blocks(page.notes) };
}

/** The words of a text without its marks. */
export function plainPieces(text: readonly TextPiece[]): string {
  return text.map((piece) => piece.text).join("");
}
