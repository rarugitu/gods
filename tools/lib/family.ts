// The family of a pantheon, worked out from the relations of all its pages
// (docs/CONTENT-FORMAT.md, section 6): who was born of whom, in the main
// version and in the others, and which unions there were. The family trees
// draw it (src/lib/family-view.ts).
//
// A birth and a union stand on the pages of everyone concerned. Here each is
// one thing again, with the citations of all pages, the highest-ranked
// source first.
//
// No kind of relation is named here: which kind leads to a child, and which
// to a partner, is said in the data (`otherParent` in relations.yaml).

import { rankOf } from "./content-model.ts";
import type { ContentModel } from "./content-model.ts";
import { refKey } from "./content-rules-relations.ts";
import type {
  Citation,
  LangMap,
  LoadedGodPage,
  RelativeEntry,
} from "./content-schema.ts";

/**
 * Last part of the address of a family tree. A god page of this name would
 * have the same address, and the build stops at that (src/lib/pages.ts).
 */
export const FAMILY_SEGMENT = "family-tree";

/** Someone of the family: a page, a glossary entry or a person of the list. */
export interface FamilyPerson {
  /** `<pantheon>/<id>` or `glossary:<id>`. */
  readonly key: string;
  readonly name: LangMap;
}

/** A version of the family that is not the main one. */
export interface FamilyVersion {
  /** The page that tells it, and the id of the variant or the relative there. */
  readonly page: string;
  readonly id: string;
}

/**
 * What a page says of the second parent where it names one alone: that there
 * was `none`, or that no source names one (`unknown`). Null where two are
 * named, and where the page says nothing: a version may name only the parent
 * in whom it differs.
 */
export type SecondParent = "none" | "unknown" | null;

export interface Birth {
  readonly child: string;
  /** One or two. */
  readonly parents: readonly string[];
  readonly second: SecondParent;
  /** Null for the main version. */
  readonly version: FamilyVersion | null;
  readonly cites: readonly Citation[];
}

export interface Union {
  readonly partners: readonly [string, string];
  readonly version: FamilyVersion | null;
  readonly cites: readonly Citation[];
}

/** Siblings of whom no page says that they have a parent in common. */
export interface SiblingPair {
  readonly pair: readonly [string, string];
  readonly version: FamilyVersion | null;
  readonly cites: readonly Citation[];
}

/** A link between parent and child that would close a circle. */
export interface CutLink {
  readonly parent: string;
  readonly child: string;
  /** Everyone on the circle, from the child down to the parent. */
  readonly circle: readonly string[];
  readonly cites: readonly Citation[];
}

export interface Family {
  readonly people: ReadonlyMap<string, FamilyPerson>;
  /** Births of the main version first. */
  readonly births: readonly Birth[];
  readonly unions: readonly Union[];
  readonly siblings: readonly SiblingPair[];
  readonly cuts: readonly CutLink[];
}

interface Edge {
  parent: string;
  cites: Citation[];
}

interface OpenBirth {
  child: string;
  edges: Edge[];
  second: SecondParent;
  version: FamilyVersion | null;
  /** The page or the person of the list that tells it, and the relative there. */
  readonly told: FamilyVersion;
  readonly standing: Standing;
  /** Its place among all births, in the order of the pages. */
  order: number;
  /** Every version that is told here, after others have joined it. */
  readonly versions: FamilyVersion[];
}

/**
 * Whose word on the parents of a child counts first in the main version: the
 * child's own page, then the pages of others, then the list of people, and
 * last a page whose relation the page of the child does not record
 * (`oneSided`).
 */
const STANDINGS = ["own", "other", "list", "oneSided"] as const;
type Standing = (typeof STANDINGS)[number];

const has = (birth: OpenBirth, parent: string): boolean =>
  birth.edges.some((edge) => edge.parent === parent);

/**
 * True when one of the two names nobody the other does not name: the page of
 * a child may name one parent where the page of that parent names both.
 */
function sameParents(a: OpenBirth, b: OpenBirth): boolean {
  return (
    a.edges.every((edge) => has(b, edge.parent)) ||
    b.edges.every((edge) => has(a, edge.parent))
  );
}

export function byRank(
  model: ContentModel,
  cites: readonly Citation[],
): Citation[] {
  const seen = new Set<string>();
  return cites
    .filter((cite) => {
      const id = JSON.stringify([cite.source, cite.work, cite.passage]);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .map((cite, index) => ({ cite, index }))
    .sort(
      (a, b) =>
        (rankOf(model, a.cite.source) ?? Infinity) -
          (rankOf(model, b.cite.source) ?? Infinity) || a.index - b.index,
    )
    .map(({ cite }) => cite);
}

/** True when the two name the same parents and do not differ on a second one. */
function equalParents(a: OpenBirth, b: OpenBirth): boolean {
  return (
    a.edges.length === b.edges.length &&
    a.edges.every((edge) => has(b, edge.parent)) &&
    (a.second === null || b.second === null || a.second === b.second)
  );
}

/**
 * True when one page tells the two as different versions: "Night alone" and
 * "Night with Erebus" stay two, though the one names nobody the other does not.
 * Of two that name the same parents this does not count: they are one birth.
 */
function toldApart(a: OpenBirth, b: OpenBirth): boolean {
  return a.versions.some((one) =>
    b.versions.some((two) => one.page === two.page && one.id !== two.id),
  );
}

/**
 * Joins a birth to the one that tells of the same parents, or adds it. The
 * one with exactly these parents goes before one that names more or fewer.
 */
function addBirth(
  births: OpenBirth[],
  birth: OpenBirth,
  match = sameParents,
): void {
  const fitting = births.filter(
    (other) =>
      other.child === birth.child &&
      (other.version === null) === (birth.version === null) &&
      match(other, birth) &&
      (equalParents(other, birth) || !toldApart(other, birth)),
  );
  const same =
    fitting.find((other) => equalParents(other, birth)) ?? fitting[0];
  if (same === undefined) {
    births.push(birth);
    return;
  }
  for (const edge of birth.edges) {
    const known = same.edges.find((other) => other.parent === edge.parent);
    if (known === undefined) same.edges.push(edge);
    else known.cites.push(...edge.cites);
  }
  same.second = same.edges.length === 1 ? (same.second ?? birth.second) : null;
  same.order = Math.min(same.order, birth.order);
  same.versions.push(...birth.versions);
}

/**
 * One birth for each child in the main version. Of equal standing, the first
 * read is it. What contradicts it is another version, told by the page it
 * stands on; so is a parent whom only a `oneSided` relation adds to it. Such
 * a version is one with a variant only where both name the same parents:
 * "born of her alone" is not "born of the two".
 */
function settle(told: readonly OpenBirth[]): OpenBirth[] {
  const births: OpenBirth[] = [];
  const variants = told.filter((birth) => birth.version !== null);
  const contradicting: OpenBirth[] = [];
  const main = new Map<string, OpenBirth>();
  const contradicts = (birth: OpenBirth, known: OpenBirth): boolean =>
    !sameParents(known, birth) ||
    (birth.standing === "oneSided" && !has(known, birth.told.page));
  for (const standing of STANDINGS) {
    for (const birth of told) {
      if (birth.version !== null || birth.standing !== standing) continue;
      const known = main.get(birth.child);
      if (known === undefined) main.set(birth.child, birth);
      else if (contradicts(birth, known)) {
        contradicting.push({
          ...birth,
          version: birth.told,
          versions: [birth.told],
        });
        continue;
      }
      addBirth(births, birth);
    }
  }
  // The page of the child first: it says which versions there are. Then those
  // with both parents: one parent alone must not take the place of the two.
  variants.sort((a, b) => b.edges.length - a.edges.length);
  for (const standing of STANDINGS) {
    for (const birth of variants) {
      if (birth.standing === standing) addBirth(births, birth);
    }
  }
  for (const birth of contradicting) addBirth(births, birth, equalParents);
  return births.sort((a, b) => a.order - b.order);
}

/** The way from one person down to another in the main version; null when there is none. */
function wayDown(
  births: readonly OpenBirth[],
  from: string,
  to: string,
): string[] | null {
  const queue: string[][] = [[from]];
  const seen = new Set([from]);
  for (let way = queue.shift(); way !== undefined; way = queue.shift()) {
    const last = way.at(-1) ?? from;
    if (last === to) return way;
    for (const birth of births) {
      if (birth.version !== null || !has(birth, last) || seen.has(birth.child))
        continue;
      seen.add(birth.child);
      queue.push([...way, birth.child]);
    }
  }
  return null;
}

/**
 * Cuts every circle of the main version (a mother who is also the
 * granddaughter): the link that rests on the lowest-ranked source goes, and
 * of links on equal sources the one with the fewest passages.
 */
function cutCircles(model: ContentModel, births: OpenBirth[]): CutLink[] {
  const cuts: CutLink[] = [];
  for (;;) {
    const closing: { birth: OpenBirth; edge: Edge; circle: string[] }[] = [];
    for (const birth of births) {
      if (birth.version !== null) continue;
      for (const edge of birth.edges) {
        const circle = wayDown(births, birth.child, edge.parent);
        if (circle !== null) closing.push({ birth, edge, circle });
      }
    }
    const rank = (edge: Edge): number =>
      Math.min(
        ...edge.cites.map((cite) => rankOf(model, cite.source) ?? Infinity),
      );
    const [weakest] = closing.sort(
      (a, b) =>
        rank(b.edge) - rank(a.edge) ||
        byRank(model, a.edge.cites).length - byRank(model, b.edge.cites).length,
    );
    if (weakest === undefined) return cuts;
    weakest.birth.edges = weakest.birth.edges.filter(
      (edge) => edge !== weakest.edge,
    );
    cuts.push({
      parent: weakest.edge.parent,
      child: weakest.birth.child,
      circle: weakest.circle,
      cites: byRank(model, weakest.edge.cites),
    });
  }
}

/** True when pages tell of a birth or a union: there is a tree to draw. */
export function tellsOfFamily(
  model: ContentModel,
  pages: readonly LoadedGodPage[],
): boolean {
  const kinds = model.relations.flatMap((kind) =>
    kind.otherParent === undefined
      ? []
      : [kind.id, kind.inverse, kind.otherParent],
  );
  return pages.some((page) =>
    (page.relatives ?? []).some((entry) => kinds.includes(entry.kind)),
  );
}

/** The family that a set of pages of one pantheon tells of. */
export function familyOf(
  model: ContentModel,
  pantheon: string,
  pages: readonly LoadedGodPage[],
  withPeople = true,
): Family {
  const childKind = model.relations.find(
    (kind) => kind.otherParent !== undefined,
  );
  const people = new Map<string, FamilyPerson>();
  const told: OpenBirth[] = [];
  const unions: { pair: [string, string]; union: Union }[] = [];
  const siblings: SiblingPair[] = [];
  if (childKind === undefined)
    return { people, births: [], unions: [], siblings, cuts: [] };
  const parentKind = childKind.inverse;
  const unionKind = childKind.otherParent;
  /** Relations of equals inside the family, other than a union. */
  const equalKinds = model.relations
    .filter((kind) => kind.inverse === kind.id && kind.id !== unionKind)
    .map((kind) => kind.id);

  const read = (
    self: string,
    entries: readonly RelativeEntry[],
    isPage: boolean,
  ): void => {
    const keyOf = (entry: RelativeEntry): string | null => {
      const key = refKey(entry.ref, pantheon);
      if (key === null) return null;
      // A counterpart in another pantheon is no family.
      if (!key.startsWith("glossary:") && !key.startsWith(`${pantheon}/`))
        return null;
      if (!people.has(key)) people.set(key, { key, name: entry.name });
      return key;
    };
    const version = (entry: RelativeEntry): FamilyVersion | null =>
      isPage && entry.variant !== undefined
        ? { page: self, id: entry.variant }
        : null;

    const own = new Map<string | undefined, OpenBirth>();
    for (const entry of entries) {
      if (entry.kind !== parentKind) continue;
      const parent = keyOf(entry);
      if (parent === null) continue;
      const birth = own.get(entry.variant) ?? {
        child: self,
        edges: [],
        second: null,
        version: version(entry),
        told: { page: self, id: entry.id },
        standing: isPage ? "own" : "list",
        order: 0,
        versions: [],
      };
      own.set(entry.variant, birth);
      birth.edges.push({ parent, cites: [...(entry.cites ?? [])] });
    }
    for (const birth of own.values()) {
      told.push({
        ...birth,
        order: told.length,
        versions: birth.version === null ? [] : [birth.version],
      });
    }

    for (const entry of entries) {
      const other = keyOf(entry);
      if (other === null) continue;
      const cites = [...(entry.cites ?? [])];
      if (entry.kind === childKind.id) {
        const partnerEntry = entries.find(
          (item) => item.id === entry.otherParent,
        );
        const partner = partnerEntry === undefined ? null : keyOf(partnerEntry);
        const inVersion = version(entry);
        told.push({
          child: other,
          edges: [
            { parent: self, cites },
            ...(partner === null
              ? []
              : [{ parent: partner, cites: [...cites] }]),
          ],
          second:
            entry.otherParent === "none" || entry.otherParent === "unknown"
              ? entry.otherParent
              : null,
          version: inVersion,
          told: { page: self, id: entry.id },
          standing: !isPage
            ? "list"
            : entry.oneSided === undefined
              ? "other"
              : "oneSided",
          order: told.length,
          versions: inVersion === null ? [] : [inVersion],
        });
      } else if (entry.kind === unionKind || equalKinds.includes(entry.kind)) {
        const list = entry.kind === unionKind ? unions : null;
        const inVersion = version(entry);
        if (list !== null) {
          const known = list.find(({ pair }) =>
            pair.every((key) => key === self || key === other),
          );
          if (known === undefined) {
            list.push({
              pair: [self, other],
              union: { partners: [self, other], version: inVersion, cites },
            });
          } else {
            known.union = {
              partners: known.union.partners,
              version: inVersion === null ? null : known.union.version,
              cites: [...known.union.cites, ...cites],
            };
          }
          continue;
        }
        const known = siblings.findIndex(({ pair }) =>
          pair.every((key) => key === self || key === other),
        );
        const before = siblings[known];
        if (before === undefined) {
          siblings.push({ pair: [self, other], version: inVersion, cites });
        } else {
          siblings[known] = {
            pair: before.pair,
            version: inVersion === null ? null : before.version,
            cites: [...before.cites, ...cites],
          };
        }
      }
    }
  };

  for (const page of pages) {
    people.set(page.key, { key: page.key, name: page.name });
  }
  for (const page of pages) read(page.key, page.relatives ?? [], true);
  if (withPeople) {
    // Only those the pages lead to, and those they lead to in turn.
    const list = model.people?.people ?? {};
    const done = new Set<string>();
    for (;;) {
      const next = [...people.keys()].find(
        (key) => !done.has(key) && list[key]?.relatives !== undefined,
      );
      if (next === undefined) break;
      done.add(next);
      read(next, list[next]?.relatives ?? [], false);
    }
  }

  const births = settle(told);
  // Read before a circle is cut: a link that is not drawn still says that two
  // siblings have a parent in common.
  const parents = new Map<string, Set<string>>();
  for (const { child, edges } of births) {
    const known = parents.get(child) ?? new Set<string>();
    parents.set(child, known);
    for (const { parent } of edges) known.add(parent);
  }
  const parentsOf = (key: string): ReadonlySet<string> =>
    parents.get(key) ?? new Set();
  const cuts = cutCircles(model, births);
  const order = (birth: Birth): number => (birth.version === null ? 0 : 1);
  return {
    people,
    births: births
      .filter((birth) => birth.edges.length > 0)
      .map((birth) => ({
        child: birth.child,
        parents: birth.edges.map((edge) => edge.parent),
        second: birth.second,
        version: birth.version,
        cites: byRank(
          model,
          birth.edges.flatMap((edge) => edge.cites),
        ),
      }))
      .sort((a, b) => order(a) - order(b)),
    unions: unions.map(({ union }) => ({
      ...union,
      cites: byRank(model, union.cites),
    })),
    siblings: siblings
      .filter(({ pair: [a, b] }) => {
        const one = parentsOf(a);
        return ![...parentsOf(b)].some((parent) => one.has(parent));
      })
      .map((item) => ({ ...item, cites: byRank(model, item.cites) })),
    cuts,
  };
}
