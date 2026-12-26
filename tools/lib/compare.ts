// The pairings of Compare: which gods of two mythologies a listed source
// matches with each other. They are read from the relatives of the pages. A
// pairing may stand on the pages of both gods or on one of them; here it is
// one thing, with the citations of both, the highest-ranked source first.
//
// No kind of relation is named here: which one pairs two mythologies is read
// from the content (`pairingKinds`).

import type { ContentModel } from "./content-model.ts";
import { pairingKinds } from "./content-rules-names.ts";
import { refKey } from "./content-rules-relations.ts";
import type { Citation, LoadedGodPage } from "./content-schema.ts";
import { byRank } from "./family.ts";

/** The address of Compare, after the language: `/en/compare/`. */
export const COMPARE_SEGMENT = "compare";

export interface Pairing {
  /** The two pages, in the order of the list they come from. */
  readonly gods: readonly [LoadedGodPage, LoadedGodPage];
  readonly cites: readonly Citation[];
}

/** Every pairing of two gods of the list, in the order of the list. */
export function pairingsOf(
  model: ContentModel,
  pages: readonly LoadedGodPage[],
): Pairing[] {
  const kinds = pairingKinds(model);
  const place = new Map(pages.map((page, index) => [page.key, index]));
  const found = new Map<string, { gods: number[]; cites: Citation[] }>();
  pages.forEach((page, index) => {
    for (const entry of page.relatives ?? []) {
      if (!kinds.has(entry.kind)) continue;
      const other = place.get(refKey(entry.ref, page.pantheon) ?? "");
      if (other === undefined || pages[other]?.pantheon === page.pantheon)
        continue;
      const gods = [index, other].sort((a, b) => a - b);
      const pairing = found.get(gods.join()) ?? { gods, cites: [] };
      found.set(gods.join(), pairing);
      pairing.cites.push(...(entry.cites ?? []));
    }
  });
  return [...found.values()]
    .sort(
      (a, b) =>
        (a.gods[0] ?? 0) - (b.gods[0] ?? 0) ||
        (a.gods[1] ?? 0) - (b.gods[1] ?? 0),
    )
    .flatMap(({ gods: [first, second], cites }) => {
      const one = pages[first ?? -1];
      const two = pages[second ?? -1];
      return one === undefined || two === undefined
        ? []
        : [{ gods: [one, two] as const, cites: byRank(model, cites) }];
    });
}
