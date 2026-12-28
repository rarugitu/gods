// What Compare prints before anything is chosen: the gods to choose from and
// the pairings that a listed source makes, each with its passages. The facts
// themselves are not here: the script takes them from the pages of the gods
// (public/scripts/compare.js), so they are the published ones, with their
// notes.

import type { LoadedGodPage } from "../../tools/lib/content.ts";
import { pairingsOf } from "../../tools/lib/compare.ts";
import { PageBuilder } from "./views.ts";
import { isReady } from "./visibility.ts";
import type { CitationSegment, ViewOptions } from "./views.ts";

export interface ComparedGod {
  /** `<pantheon>/<id>`: the value of the choice, and the path of the page. */
  readonly key: string;
  readonly name: string;
  /** True for a page that is not ready for the public site: the draft marks it. */
  readonly draft: boolean;
}

export interface CompareView {
  readonly choices: readonly {
    readonly label: string;
    readonly gods: readonly ComparedGod[];
  }[];
  /** The pairings, by the two mythologies they join. */
  readonly pairings: readonly {
    readonly mythologies: readonly [string, string];
    readonly pairs: readonly {
      readonly gods: readonly [ComparedGod, ComparedGod];
      /** The fragment that chooses the two, without its "#". */
      readonly state: string;
      readonly source: readonly CitationSegment[];
    }[];
  }[];
}

/** The names of the choices in the address, in their order. */
export const CHOICES = ["first", "second", "third"] as const;

/** The fragment that chooses these gods, as public/scripts/address.js writes it. */
export function compareState(keys: readonly string[]): string {
  return String(
    new URLSearchParams(
      keys
        .slice(0, CHOICES.length)
        .map((key, index) => [CHOICES[index] ?? "", key]),
    ),
  );
}

export function compareView(
  pages: readonly LoadedGodPage[],
  options: ViewOptions,
): CompareView {
  const builder = new PageBuilder(options);
  const { model } = options;
  const godOf = (page: LoadedGodPage): ComparedGod => ({
    key: page.key,
    name: builder.text(page.name),
    draft: !isReady(model, page),
  });
  for (const page of pages) builder.showable(page, builder.text(page.name));

  const mythology = (id: string): string => {
    const found = model.pantheons.find((item) => item.id === id);
    return found === undefined ? id : builder.text(found.mythology);
  };
  const pantheons = [...new Set(pages.map((page) => page.pantheon))];

  const pairings = new Map<
    string,
    {
      mythologies: [string, string];
      pairs: CompareView["pairings"][number]["pairs"][number][];
    }
  >();
  for (const { gods, cites } of pairingsOf(model, pages)) {
    const [first, second] = gods;
    const id = `${first.pantheon} ${second.pantheon}`;
    const group = pairings.get(id) ?? {
      mythologies: [mythology(first.pantheon), mythology(second.pantheon)],
      pairs: [],
    };
    pairings.set(id, group);
    group.pairs.push({
      gods: [godOf(first), godOf(second)],
      state: compareState([first.key, second.key]),
      source: builder.shortCitations(cites),
    });
  }

  return {
    choices: pantheons.map((id) => ({
      label: mythology(id),
      gods: pages.filter((page) => page.pantheon === id).map(godOf),
    })),
    pairings: [...pairings.values()],
  };
}
