// The family tree of a pantheon, as a page shows it: the family
// (tools/lib/family.ts) laid out so that everyone stands in one place.
//
// A child stands under one of its parents, the one the tree reaches it by;
// the other parent is named over the child, and the page of that parent's own
// place points here. What is not of the main version is added to it: a
// dashed link with its source.

import type { Citation, LoadedGodPage } from "../../tools/lib/content.ts";
import { byRank, familyOf } from "../../tools/lib/family.ts";
import type {
  Birth,
  FamilyVersion,
  SecondParent,
} from "../../tools/lib/family.ts";
import { PageBuilder } from "./views.ts";
import type {
  CitationSegment,
  DraftNotice,
  NoteView,
  ViewOptions,
} from "./views.ts";

export interface PersonView {
  readonly name: string;
  /** The page or the glossary entry; null for a plain name. */
  readonly link: string | null;
  /** True for a god with a page. */
  readonly page: boolean;
}

/** Another version: every passage that tells it. */
export interface VersionView {
  readonly source: readonly CitationSegment[];
}

export interface ChildView {
  readonly person: PersonView;
  /** Everything below the child, when this is its place in the tree. */
  readonly place: PlaceView | null;
  /** Where in the tree the child stands instead; null when nowhere. */
  readonly at: string | null;
  readonly version: VersionView | null;
  /** True where the tree is cut, because the link would close a circle. */
  readonly cut: boolean;
}

/** The children of one couple, or of one parent. */
export interface BranchView {
  readonly partner: PersonView | null;
  readonly second: SecondParent;
  readonly children: readonly ChildView[];
}

export interface PlaceView {
  readonly id: string;
  readonly person: PersonView;
  readonly branches: readonly BranchView[];
  /** Children who stand under the other parent. */
  readonly elsewhere: readonly {
    readonly partner: PersonView;
    readonly at: string;
    readonly children: readonly string[];
    readonly otherVersion: boolean;
  }[];
  /** Unions that no child here or elsewhere shows. */
  readonly unions: readonly {
    readonly person: PersonView;
    readonly version: VersionView | null;
  }[];
  readonly siblings: readonly {
    readonly person: PersonView;
    readonly version: VersionView | null;
  }[];
  /** Other parents, who have no place in the tree themselves. */
  readonly otherParents: readonly {
    readonly parents: readonly PersonView[];
    readonly version: VersionView;
  }[];
}

/** A line of the text version: parents and their children, each with its note. */
export interface FamilyLineView {
  readonly parents: readonly string[];
  readonly second: SecondParent;
  readonly children: readonly {
    readonly name: string;
    readonly note: NoteView | null;
  }[];
}

/** A line of the text version about two people. */
export interface FamilyPairView {
  readonly names: readonly [string, string];
  readonly otherVersion: boolean;
  readonly note: NoteView | null;
}

export interface FamilyView {
  readonly roots: readonly PlaceView[];
  /** In words: the births and the versions of births that differ. */
  readonly lines: readonly FamilyLineView[];
  readonly versions: readonly FamilyLineView[];
  /** In words: every union, and siblings no parents are named of. */
  readonly unions: readonly FamilyPairView[];
  readonly siblings: readonly FamilyPairView[];
  /**
   * The circles that are cut, by the child at the cut: the names on each
   * circle, every one a parent of the next and the first again at the end,
   * and the link that is not drawn.
   */
  readonly circles: readonly {
    readonly names: readonly (readonly string[])[];
    readonly line: FamilyLineView;
  }[];
  readonly notes: readonly NoteView[];
  readonly drafts: readonly DraftNotice[];
}

/** The id of a person's place, for the address of the tree: `#person_zeus`. */
export function placeId(key: string): string {
  return `person_${key.startsWith("glossary:") ? key.replace(":", "_") : (key.split("/")[1] ?? key)}`;
}

/** The ids of everyone who has a place in a tree. */
export function placeIds(places: readonly PlaceView[]): string[] {
  return places.flatMap((place) => [
    place.id,
    ...placeIds(
      place.branches
        .flatMap((branch) => branch.children)
        .flatMap((child) => (child.place === null ? [] : [child.place])),
    ),
  ]);
}

/**
 * The ids of everyone of whom a tree draws or tells a relation: all who have a
 * place, but not those who stand in it alone because they have a page.
 */
export function relatedIds(roots: readonly PlaceView[]): string[] {
  const pointedAt = (place: PlaceView): (string | null)[] =>
    place.branches
      .flatMap((branch) => branch.children)
      .flatMap((child) => [
        child.at,
        ...(child.place === null ? [] : pointedAt(child.place)),
      ]);
  const elsewhere = new Set(roots.flatMap(pointedAt));
  return placeIds(
    roots.filter(
      (root) =>
        elsewhere.has(root.id) ||
        root.branches.length +
          root.elsewhere.length +
          root.unions.length +
          root.siblings.length +
          root.otherParents.length >
          0,
    ),
  );
}

export function familyView(
  pantheon: string,
  pages: readonly LoadedGodPage[],
  options: ViewOptions,
): FamilyView {
  const builder = new PageBuilder(options);
  const { model, lang } = options;
  for (const page of pages) builder.showable(page, builder.text(page.name));
  if (model.people !== null && builder.isVisible(model.people, lang)) {
    builder.showable(model.people, model.people.key);
  }
  const family = familyOf(
    model,
    pantheon,
    pages,
    model.people !== null && builder.isVisible(model.people, lang),
  );
  const byKey = new Map(pages.map((page) => [page.key, page]));
  const main = family.births.filter((birth) => birth.version === null);
  const others = family.births.filter((birth) => birth.version !== null);

  const nameOf = (key: string): string => {
    const person = family.people.get(key);
    return person === undefined ? key : builder.text(person.name);
  };
  const people = new Map<string, PersonView>();
  const personOf = (key: string): PersonView => {
    const known = people.get(key);
    if (known !== undefined) return known;
    const page = byKey.get(key);
    const view: PersonView = {
      name: nameOf(key),
      link: builder.link(key, null),
      page: page !== undefined,
    };
    people.set(key, view);
    return view;
  };
  const versionOf = (
    version: FamilyVersion | null,
    cites: readonly Citation[],
  ): VersionView | null => {
    if (version === null || cites.length === 0) return null;
    return { source: builder.shortCitations(cites) };
  };

  // The parent a child stands under.
  const born = new Map(main.map((birth) => [birth.child, birth]));
  const count = (key: string): number =>
    main.filter((birth) => birth.parents.includes(key)).length;
  const lineParent = (birth: Birth): string => {
    const score = (key: string): number =>
      (born.has(key) ? 1_000_000 : 0) +
      (byKey.has(key) ? 10_000 : 0) +
      count(key);
    return [...birth.parents].sort((a, b) => score(b) - score(a))[0] ?? "";
  };
  const under = new Map(main.map((birth) => [birth.child, lineParent(birth)]));
  const heads = new Set(under.values());
  const roots = [...family.people.keys()].filter(
    (key) => !under.has(key) && heads.has(key),
  );
  const placed = new Set([...under.keys(), ...roots]);
  /** Those whom a birth or a union names together with someone. */
  const beside = (key: string): string[] =>
    [
      ...family.unions.map(({ partners }): readonly string[] => partners),
      ...main.map((birth) => birth.parents),
    ]
      .filter((names) => names.includes(key))
      .flat()
      .filter((name) => name !== key);
  // A god with a page is in the tree: beside others who all have a place, or
  // else in a place of their own.
  for (const key of byKey.keys()) {
    const near = beside(key);
    if (
      placed.has(key) ||
      (near.length > 0 && near.every((name) => placed.has(name)))
    )
      continue;
    roots.push(key);
    placed.add(key);
  }
  /** The parent another version is drawn under; undefined for none. */
  const versionUnder = (birth: Birth): string | undefined =>
    birth.parents
      .filter((item) => placed.has(item))
      .sort((a, b) => count(b) - count(a))[0];
  const at = (key: string): string | null =>
    placed.has(key) ? placeId(key) : null;

  const branchesOf = (key: string): BranchView[] => {
    const branches = new Map<
      string,
      {
        partner: string | null;
        second: SecondParent;
        children: ChildView[];
      }
    >();
    const add = (birth: Birth, partner: string | null, child: ChildView) => {
      const id = `${partner ?? ""}|${birth.second ?? ""}`;
      const branch = branches.get(id) ?? {
        partner,
        second: birth.second,
        children: [],
      };
      branches.set(id, branch);
      branch.children.push(child);
    };
    for (const birth of main) {
      if (under.get(birth.child) !== key) continue;
      add(birth, birth.parents.find((other) => other !== key) ?? null, {
        person: personOf(birth.child),
        place: placeOf(birth.child),
        at: null,
        version: null,
        cut: false,
      });
    }
    for (const birth of others) {
      if (versionUnder(birth) !== key) continue;
      add(birth, birth.parents.find((other) => other !== key) ?? null, {
        person: personOf(birth.child),
        place: null,
        at: at(birth.child),
        version: versionOf(birth.version, birth.cites),
        cut: false,
      });
    }
    for (const child of new Set(family.cuts.map((cut) => cut.child))) {
      const parents = family.cuts
        .filter((cut) => cut.child === child)
        .map((cut) => cut.parent);
      if (parents.find((parent) => placed.has(parent)) !== key) continue;
      const birth: Birth = {
        child,
        parents,
        second: null,
        version: null,
        cites: [],
      };
      add(birth, parents.find((other) => other !== key) ?? null, {
        person: personOf(child),
        place: null,
        at: at(child),
        version: null,
        cut: true,
      });
    }
    // Without a name over it, a branch comes first: further down, its children
    // would seem to be those of the couple named above them.
    const bare = (branch: { partner: string | null; second: SecondParent }) =>
      branch.partner === null && branch.second === null ? 0 : 1;
    const ordered = [...branches.values()].sort((x, y) => bare(x) - bare(y));
    return ordered.map(({ partner, second, children }) => ({
      partner: partner === null ? null : personOf(partner),
      second,
      children,
    }));
  };

  const placeOf = (key: string): PlaceView => {
    const elsewhere = new Map<
      string,
      { parent: string; otherVersion: boolean; children: string[] }
    >();
    for (const birth of family.births) {
      const otherVersion = birth.version !== null;
      const parent = otherVersion
        ? versionUnder(birth)
        : under.get(birth.child);
      if (parent === undefined || parent === key) continue;
      if (!birth.parents.includes(key)) continue;
      const id = `${parent}|${String(otherVersion)}`;
      const line = elsewhere.get(id) ?? { parent, otherVersion, children: [] };
      elsewhere.set(id, line);
      line.children.push(nameOf(birth.child));
    }
    return {
      id: placeId(key),
      person: personOf(key),
      branches: branchesOf(key),
      elsewhere: [...elsewhere.values()].map(
        ({ parent, otherVersion, children }) => ({
          partner: personOf(parent),
          at: placeId(parent),
          children,
          otherVersion,
        }),
      ),
      unions: family.unions
        .filter(
          ({ partners, version }) =>
            partners.includes(key) &&
            // A child of another version does not show a union of the main one.
            !family.births.some(
              (birth) =>
                partners.every((partner) => birth.parents.includes(partner)) &&
                (birth.version === null || version !== null),
            ),
        )
        .map(({ partners, version, cites }) => ({
          person: personOf(partners[0] === key ? partners[1] : partners[0]),
          version: versionOf(version, cites),
        })),
      siblings: family.siblings
        .filter(({ pair }) => pair.includes(key))
        .map(({ pair, version, cites }) => ({
          person: personOf(pair[0] === key ? pair[1] : pair[0]),
          version: versionOf(version, cites),
        })),
      otherParents: others
        .filter(
          (birth) =>
            birth.child === key &&
            !birth.parents.some((parent) => placed.has(parent)),
        )
        .flatMap((birth) => {
          const version = versionOf(birth.version, birth.cites);
          return version === null
            ? []
            : [{ parents: birth.parents.map(personOf), version }];
        }),
    };
  };
  const size = (place: PlaceView): number =>
    1 +
    place.branches
      .flatMap((branch) => branch.children)
      .reduce(
        (sum, child) => sum + (child.place === null ? 0 : size(child.place)),
        0,
      );

  const linesOf = (births: readonly Birth[]): FamilyLineView[] => {
    const lines = new Map<string, Birth[]>();
    for (const birth of births) {
      const id = `${[...birth.parents].sort().join("+")}|${birth.second ?? ""}`;
      lines.set(id, [...(lines.get(id) ?? []), birth]);
    }
    return [...lines.values()].map((same) => ({
      parents: (same[0]?.parents ?? []).map(nameOf),
      second: same[0]?.second ?? null,
      children: same.map((birth) => ({
        name: nameOf(birth.child),
        note: builder.note(birth.cites, false),
      })),
    }));
  };

  const pairView = (
    [first, second]: readonly [string, string],
    version: FamilyVersion | null,
    cites: readonly Citation[],
  ): FamilyPairView => ({
    names: [nameOf(first), nameOf(second)],
    otherVersion: version !== null,
    note: builder.note(cites, false),
  });

  // In the order of the page, which is the order of the notes.
  return {
    roots: roots.map(placeOf).sort((a, b) => size(b) - size(a)),
    lines: linesOf(main),
    versions: linesOf(others),
    circles: [...new Set(family.cuts.map((cut) => cut.child))].map((child) => {
      const cuts = family.cuts.filter((cut) => cut.child === child);
      return {
        names: cuts.map((cut) => [...cut.circle, cut.child].map(nameOf)),
        line: {
          parents: cuts.map((cut) => nameOf(cut.parent)),
          second: null,
          children: [
            {
              name: nameOf(child),
              note: builder.note(
                byRank(
                  model,
                  cuts.flatMap((cut) => cut.cites),
                ),
                false,
              ),
            },
          ],
        },
      };
    }),
    unions: family.unions.map(({ partners, version, cites }) =>
      pairView(partners, version, cites),
    ),
    siblings: family.siblings.map(({ pair, version, cites }) =>
      pairView(pair, version, cites),
    ),
    notes: builder.notes,
    drafts: builder.drafts,
  };
}
