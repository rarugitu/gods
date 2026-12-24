// The index of the search in one language, made from the pages this build has
// in it. It is read from the views of the pages, so it holds what the pages
// print and no more: a file that may not be shown has no page, and a view
// refuses to print it (`showable` in views.ts).
//
// Not in it: the source notes, the labels of the images, the plain page of
// the start address.

import type { ResolvedNode } from "../../tools/lib/content.ts";
import type { SearchEntry } from "../../tools/lib/search-index.ts";
import type { InterfaceTexts } from "./i18n.ts";
import { SEARCHED_KINDS } from "./pages.ts";
import type { SitePage } from "./pages.ts";
import { glossaryView, godView, plainView } from "./views.ts";
import type {
  ClaimsView,
  NameView,
  Part,
  PlainView,
  ViewOptions,
} from "./views.ts";

/** One line: the breaks of verse mean nothing here. */
const line = (text: string): string => text.replace(/\s+/gu, " ").trim();

const words = (nodes: readonly ResolvedNode[]): string =>
  line(nodes.map((node) => node.text).join(""));

/** The sentences of a list of claims, then the quotes shown with them. */
const textsOf = (claims: ClaimsView): string[] => [
  ...claims.sentences.map((sentence) => words(sentence.nodes)),
  ...claims.quotes.map((quote) => line(quote.text)),
];

const filled = <T>(part: Part<readonly T[]>): readonly T[] =>
  part.state === "filled" ? part.value : [];

const names = (
  label: string,
  forms: readonly NameView[],
): SearchEntry["names"] => forms.map((form) => [label, form.text, form.lang]);

/** The blocks of a plain page, each paragraph under the heading before it. */
function blocks(view: PlainView | null): string[][] {
  const parts: string[][] = [];
  for (const block of view?.blocks ?? []) {
    if (block.type === "heading") parts.push([block.text]);
    else {
      if (parts.length === 0) parts.push([""]);
      parts.at(-1)?.push(...textsOf(block.claims));
    }
  }
  return parts;
}

export function searchIndex(
  pages: readonly SitePage[],
  options: ViewOptions,
  texts: InterfaceTexts,
): SearchEntry[] {
  const { lang, model } = options;
  const mythology = (id: string): string =>
    model.pantheons.find((item) => item.id === id)?.mythology[lang] ?? id;
  // Where a language has an ending for each of them, a reader may type any:
  // the word for one god, for all of them, or for the mythology.
  const adjective = (id: string): string[] => {
    const found = model.pantheons.find((item) => item.id === id);
    return found === undefined ? [] : [found.name[lang] ?? ""].filter(Boolean);
  };
  const kinOf = (id: string): string[] => {
    const found = model.pantheons.find((item) => item.id === id);
    return [...adjective(id), found?.gods[lang] ?? ""].filter(Boolean);
  };

  const entriesOf = (page: SitePage): SearchEntry[] => {
    switch (page.kind) {
      case "god": {
        const view = godView(page.doc, options);
        const original =
          view.original.state === "filled" ? [view.original.value] : [];
        const facts = [
          [
            texts.page.domains,
            ...filled(view.domains).map((item) => item.label),
          ],
          [
            texts.page.symbols,
            ...filled(view.symbols).map((item) => item.label),
          ],
          ...filled(view.relatives).map((group) => [
            group.label,
            ...group.relatives.map((relative) => relative.name),
          ]),
        ];
        const text = [
          ["", ...textsOf(view.summary)],
          ...filled(view.myths).map((myth) => [
            myth.title ?? "",
            ...textsOf(myth.claims),
          ]),
          ...filled(view.variants).map((variant) => [
            variant.title ?? texts.page.variants,
            ...textsOf(variant.claims),
          ]),
          ...view.sections.map((section) => [
            section.title,
            ...(section.part.state === "filled"
              ? textsOf(section.part.value)
              : []),
          ]),
        ];
        return [
          {
            path: page.path,
            name: view.name,
            about: [
              mythology(page.doc.pantheon),
              ...(view.group ? [texts.page.group] : []),
            ],
            kin: kinOf(page.doc.pantheon),
            names: [
              ...names(texts.page.original, original),
              ...names(texts.page.otherNames, filled(view.otherNames)),
            ],
            // A label with nothing under it says nothing.
            facts: facts.filter((part) => part.length > 1),
            text: text.filter((part) => part.length > 1),
          },
        ];
      }
      case "pantheon":
        return [
          {
            path: page.path,
            name: mythology(page.pantheon.id),
            about: [],
            // Without a page of a god it speaks of no gods.
            kin: (page.pages.length > 0 ? kinOf : adjective)(page.pantheon.id),
            names: [],
            facts: [],
            text: blocks(plainView(page.intro, options)),
          },
        ];
      case "glossary":
        return glossaryView(page.entries, options).entries.map(
          (entry, index) => ({
            path: `${page.path}#${entry.id}`,
            name: entry.term,
            about: [
              ...(page.entries[index]?.pantheons ?? []).map(mythology),
              texts.glossary.title,
            ],
            // No god: found by "Greek", not by "Greek gods".
            kin: (page.entries[index]?.pantheons ?? []).flatMap(adjective),
            names: [
              ...names(
                texts.page.original,
                entry.original === null ? [] : [entry.original],
              ),
              ...names(texts.page.otherNames, entry.otherNames),
            ],
            facts: [],
            text: [["", ...textsOf(entry.claims)]],
          }),
        );
      case "plain": {
        const view = plainView(page.doc, options);
        return view === null
          ? []
          : [
              {
                path: page.path,
                name: view.title,
                about: [],
                kin: [],
                names: [],
                facts: [],
                text: blocks(view),
              },
            ];
      }
      default:
        return [];
    }
  };

  return SEARCHED_KINDS.flatMap((kind) =>
    pages
      .filter((page) => page.lang === lang && page.kind === kind)
      .flatMap(entriesOf),
  );
}
