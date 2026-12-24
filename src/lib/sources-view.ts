// What the Sources page shows, worked out before the template runs: the rows
// of docs/SOURCES.md in their order, in the language of the page, each with
// the basis on which it is in the public domain and the links to its scans.
//
// Every word comes from SOURCES.md or from content/data/sources-page.yaml
// (tools/lib/sources-page.ts). The built page is compared with SOURCES.md by
// tools/check/sources-page.ts, which works its rows out without this module.

import { parseInline } from "../../tools/lib/content.ts";
import type { ContentModel, InlineNode } from "../../tools/lib/content.ts";
import {
  basisYears,
  cellIn,
  fillIn,
  partsOf,
} from "../../tools/lib/sources-page.ts";
import type {
  SourcesPage,
  SourcesPageBlock,
} from "../../tools/lib/sources-page.ts";
import type { Source } from "../../tools/lib/sources.ts";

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

/** `died` is the interface text that says when a person died: "died {year}". */
export function sourcesView(
  model: ContentModel,
  page: SourcesPage,
  lang: string,
  words: { readonly died: string },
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
        model.pantheons.find(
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
      translator: cellIn(page, source.translator, lang).replace(
        /\((\d{4})\)/g,
        (_, year: string) => `(${fillIn(words.died, { year })})`,
      ),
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
      const label = model.sourceGroups.find(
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
