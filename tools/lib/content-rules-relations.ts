// The rules of the relations between gods (docs/CONTENT-FORMAT.md,
// section 6). A relation stands on the pages of both; the family trees and
// the comparison read the two together. These rules ask that the pages
// agree: on the relation, on whether it is the main version, on who the
// parents of someone are and on who is meant by a name.
//
// The rules that need the list of people without a page run only where the
// content has one. No kind of relation is named here: which kind leads to a
// the children of a god is said in the data (`otherParent` in relations.yaml).

import { parseInline, parseTarget } from "./content-inline.ts";
import { pageKey, personOf } from "./content-model.ts";
import type { ContentModel } from "./content-model.ts";
import { collector } from "./content-rules-core.ts";
import type { AddFinding, Finding, RuleInput } from "./content-rules-core.ts";
import { otherParentValues } from "./content-schema.ts";
import type {
  LoadedGodPage,
  LoadedPlainPage,
  PathSegment,
  RelativeEntry,
} from "./content-schema.ts";
import { textSites } from "./content-walk.ts";

/**
 * The key a reference of a page leads to, whether anything is there or not:
 * `<pantheon>/<id>` or `glossary:<id>`; null for any other reference.
 */
export function refKey(ref: string | undefined, home: string): string | null {
  if (ref === undefined) return null;
  const target = parseTarget(ref);
  if (typeof target === "string") return null;
  if (target.kind === "page")
    return pageKey(target.pantheon ?? home, target.id);
  return target.kind === "glossary" ? `glossary:${target.id}` : null;
}

interface Place {
  page: LoadedGodPage;
  entry: RelativeEntry;
  path: PathSegment[];
  /** Whom the entry names; null when it has no usable reference. */
  key: string | null;
}

function placesOf(page: LoadedGodPage): Place[] {
  return (page.relatives ?? []).map((entry, i) => ({
    page,
    entry,
    path: ["relatives", i],
    key: refKey(entry.ref, page.pantheon),
  }));
}

const isMain = (place: Place): boolean => place.entry.variant === undefined;

/** The entries of a page that name `key` in a relation of one kind. */
function entriesFor(
  page: LoadedGodPage | undefined,
  kind: string | undefined,
  key: string,
): Place[] {
  return page === undefined
    ? []
    : placesOf(page).filter(
        (place) => place.key === key && place.entry.kind === kind,
      );
}

/** The same relation stands on the page of the relative, in the same standing. */
function checkInverse(model: ContentModel, place: Place, add: AddFinding) {
  const { page, entry, path, key } = place;
  const target = key === null ? undefined : model.gods.get(key);
  if (target === undefined) return;
  const kind = model.relations.find((item) => item.id === entry.kind);
  const back = entriesFor(target, kind?.inverse, page.key);
  if (back.length === 0) {
    if (entry.oneSided === undefined) {
      add(
        "relation-one-sided",
        page,
        path,
        `"${target.key}" does not list "${page.key}" as "${kind?.inverse ?? ""}": record the relation there too, or say here in "oneSided" why it is not`,
      );
    }
    return;
  }
  if (entry.oneSided !== undefined) {
    add(
      "relation-one-sided",
      page,
      [...path, "oneSided"],
      `"${target.key}" does record the relation: take "oneSided" out`,
    );
  }
  if (!back.some((other) => isMain(other) === isMain(place))) {
    add(
      "relation-status",
      page,
      path,
      `the relation is of ${isMain(place) ? "the main version" : "a variant"} here and of ${isMain(place) ? "a variant" : "the main version"} on "${target.key}"`,
    );
  }
}

/**
 * Whom the page of someone names as the parents, version by version: the
 * main version first, then each variant that has an entry of its own.
 */
function versionsOf(
  page: LoadedGodPage,
  kind: string,
): { main: string[]; variants: string[][] } {
  const main: string[] = [];
  const variants = new Map<string, string[]>();
  for (const { entry, key } of placesOf(page)) {
    if (entry.kind !== kind) continue;
    // A name without a reference counts, and is nobody a page could name.
    const who = key ?? `?${entry.id}`;
    if (entry.variant === undefined) main.push(who);
    else
      variants.set(entry.variant, [
        ...(variants.get(entry.variant) ?? []),
        who,
      ]);
  }
  return { main, variants: [...variants.values()] };
}

/**
 * True when no version fits what the page of one of the parents says: that
 * `self` and `partner` are the two, or, with `partner` null, that `self` is
 * the only one named. A variant that names one of them alone takes the place
 * of one of the main pair, so the other may be of the main version.
 */
function parentsDisagree(
  versions: { main: string[]; variants: string[][] },
  self: string,
  partner: string | null,
  inMain: boolean,
): boolean {
  const { main, variants } = versions;
  const others = (names: string[]): string[] =>
    names.filter((name) => name !== self);
  if (inMain) {
    return partner === null ? others(main).length > 0 : !main.includes(partner);
  }
  return !variants.some((names) => {
    if (partner === null)
      return names.includes(self) && others(names).length === 0;
    if (names.length > 1)
      return names.includes(self) && names.includes(partner);
    return (
      (names[0] === self && main.includes(partner)) ||
      (names[0] === partner && main.includes(self))
    );
  });
}

/** Everyone born of a god names the second of the parents, and the other pages say the same. */
function checkOtherParents(model: ContentModel, place: Place, add: AddFinding) {
  const { page, entry, path, key } = place;
  const kind = model.relations.find((item) => item.id === entry.kind);
  if (kind?.otherParent === undefined) return;
  const given = entry.otherParent;
  if (given === undefined) {
    add(
      "relation-other-parent",
      page,
      path,
      `"${entry.id}" does not say who the second of the parents is: give "otherParent" the id of a relative of the kind "${kind.otherParent}", "none" or "unknown"`,
    );
    return;
  }
  const at = [...path, "otherParent"];
  const offspring = key === null ? undefined : model.gods.get(key);
  const union = placesOf(page).find((other) => other.entry.id === given);
  const single = (otherParentValues as readonly string[]).includes(given);
  if (!single && (union === undefined || union.key === null)) return;
  if (offspring !== undefined) {
    if (entry.oneSided !== undefined) return;
    const fault = parentsDisagree(
      versionsOf(offspring, kind.inverse),
      page.key,
      single ? null : (union?.key ?? null),
      isMain(place),
    );
    if (fault) {
      add(
        "relation-other-parent",
        page,
        at,
        `"otherParent" is "${single ? given : (union?.key ?? given)}" here, and "${offspring.key}" does not name the same parents${isMain(place) ? " in the main version" : " in any variant"}`,
      );
    }
    return;
  }
  if (union === undefined || union.key === null) return;
  // Someone without a page: the page of the second of the parents, if any.
  const partner = model.gods.get(union.key);
  if (partner === undefined || key === null) return;
  const there = entriesFor(partner, entry.kind, key);
  const agrees = there.some((other) => {
    const back = placesOf(partner).find(
      (item) => item.entry.id === other.entry.otherParent,
    );
    return back?.key === page.key && isMain(other) === isMain(place);
  });
  if (!agrees && entry.oneSided === undefined) {
    add(
      "relation-other-parent",
      page,
      at,
      `"otherParent" is "${partner.key}" here, and that page does not record "${key}" as born with "${page.key}": record it there too, or say here in "oneSided" why it is not`,
    );
  }
}

/** One variant id is one version of the family: at most two parents, and a couple. */
function checkCouples(
  model: ContentModel,
  page: LoadedGodPage,
  add: AddFinding,
) {
  for (const kind of model.relations) {
    if (kind.otherParent === undefined) continue;
    const versions = new Map<string | undefined, Place[]>();
    for (const place of placesOf(page)) {
      if (place.entry.kind !== kind.inverse) continue;
      const version = versions.get(place.entry.variant) ?? [];
      versions.set(place.entry.variant, [...version, place]);
    }
    for (const [variant, places] of versions) {
      const [first, second] = places;
      if (first === undefined || second === undefined) continue;
      const words =
        variant === undefined ? "the main version" : `the variant "${variant}"`;
      if (places.length > 2) {
        add(
          "relation-couple",
          page,
          places[2]?.path ?? [],
          `${words} gives ${places.length} parents: each version of the family is a variant of its own`,
        );
        continue;
      }
      if (variant === undefined || first.key === null || second.key === null)
        continue;
      const one = model.gods.get(first.key);
      const two = model.gods.get(second.key);
      if (one === undefined || two === undefined) continue;
      if (
        entriesFor(one, kind.otherParent, two.key).length === 0 &&
        entriesFor(two, kind.otherParent, one.key).length === 0
      ) {
        add(
          "relation-couple",
          page,
          second.path,
          `${words} joins "${one.key}" and "${two.key}", and neither page records a union of the two: give each its own variant, or record the union`,
        );
      }
    }
  }
}

/** A variant about a relative is carried by a relative, or says why not. */
function checkVariants(page: LoadedGodPage, add: AddFinding) {
  const relatives = page.relatives ?? [];
  (page.variants ?? []).forEach((variant, i) => {
    const carried = relatives.some((entry) => entry.variant === variant.id);
    const path = ["variants", i];
    if (variant.noRelative !== undefined && carried) {
      add(
        "variant-relative",
        page,
        [...path, "noRelative"],
        `a relative does carry the variant "${variant.id}": take "noRelative" out`,
      );
    } else if (
      variant.noRelative === undefined &&
      !carried &&
      relatives.some((entry) => entry.id === variant.of)
    ) {
      add(
        "variant-relative",
        page,
        path,
        `the variant "${variant.id}" is about the relative "${variant.of}", but no relative carries it: record the relative with "variant: ${variant.id}", or say in "noRelative" why there is none`,
      );
    }
  });
}

/** True when a key leads to a page, a glossary entry or a person of the list. */
function isKnown(model: ContentModel, key: string | null): boolean {
  if (key === null) return false;
  return key.startsWith("glossary:")
    ? model.glossary.has(key.slice("glossary:".length))
    : model.gods.has(key) || personOf(model, key) !== undefined;
}

/** Every relative is someone the site can tell apart. */
function checkPersons(model: ContentModel, place: Place, add: AddFinding) {
  const { page, entry, path, key } = place;
  if (isKnown(model, key)) return;
  add(
    "relative-person",
    page,
    path,
    key === null
      ? `"${entry.id}" has no "ref": name a page, a glossary entry or a person of the list (${model.people?.sourceFile ?? ""})`
      : `"${key}" is no page, no glossary entry and no person of the list (${model.people?.sourceFile ?? ""})`,
  );
}

/**
 * The relations of the list lead to someone who has no page: what a page can
 * hold stands on the page.
 */
function checkListRelations(model: ContentModel, add: AddFinding) {
  const list = model.people;
  if (list === null) return;
  for (const [key, person] of Object.entries(list.people)) {
    (person.relatives ?? []).forEach((entry, i) => {
      const other = refKey(entry.ref, key.split("/")[0] ?? "");
      const path = ["people", key, "relatives", i];
      if (other !== null && model.gods.has(other)) {
        add(
          "relative-person",
          list,
          path,
          `"${other}" has a page: record the relation there, and take it out of this list`,
        );
      } else if (!isKnown(model, other)) {
        add(
          "relative-person",
          list,
          path,
          `"${other ?? entry.id}" is no page, no glossary entry and no person of this list`,
        );
      }
    });
  }
}

/** One name for one person, unless the list says that there are two. */
function checkPeopleNames(model: ContentModel, add: AddFinding) {
  const list = model.people;
  if (list === null) return;
  const lang = model.defaultLanguage;
  const used = new Set<string>();
  for (const page of model.gods.values())
    for (const { key } of placesOf(page)) if (key !== null) used.add(key);
  const entries = Object.entries(list.people);
  for (const [key, person] of entries) {
    const home = key.split("/")[0] ?? "";
    for (const { ref } of person.relatives ?? []) {
      const other = refKey(ref, home);
      if (other !== null) used.add(other);
    }
  }
  for (const [key, person] of entries) {
    const path = ["people", key];
    if (!used.has(key)) {
      add("person-unused", list, path, `nobody names "${key}" as a relative`);
    }
    if (person.distinct !== undefined) continue;
    const name = person.name[lang];
    const home = `${key.split("/")[0] ?? ""}/`;
    const same = [
      ...entries
        .filter(([other, { name: theirs }]) => {
          return (
            other !== key && other.startsWith(home) && theirs[lang] === name
          );
        })
        .map(([other]) => other),
      ...[...model.gods.values()]
        .filter((page) => page.key.startsWith(home) && page.name[lang] === name)
        .map((page) => page.key),
      ...[...model.glossary.values()]
        .filter(
          (entry) =>
            entry.term[lang] === name &&
            (entry.pantheons ?? []).includes(home.slice(0, -1)),
        )
        .map((entry) => entry.key),
    ];
    if (same.length > 0) {
      add(
        "person-name",
        list,
        path,
        `"${name ?? ""}" is also the name of ${same.map((item) => `"${item}"`).join(", ")}: use one of them, or say in "distinct" who this is`,
      );
    }
  }
}

/** A glossary entry lists the pantheon of every page that refers to it. */
function checkGlossaryPantheons(
  model: ContentModel,
  page: LoadedGodPage | LoadedPlainPage,
  add: AddFinding,
) {
  const home = page.pantheon;
  if (home === undefined) return;
  const seen = new Set<string>();
  const look = (key: string | null, path: PathSegment[]): void => {
    if (key?.startsWith("glossary:") !== true || seen.has(key)) return;
    seen.add(key);
    const entry = model.glossary.get(key.slice("glossary:".length));
    if (entry?.pantheons === undefined || entry.pantheons.includes(home))
      return;
    add(
      "glossary-pantheon",
      page,
      path,
      `the entry "${entry.id}" is listed for ${entry.pantheons.join(", ")}, and this page of "${home}" refers to it: add the pantheon to ${entry.sourceFile}`,
    );
  };
  if (page.fileType === "god-page") {
    for (const { entry, path } of placesOf(page))
      look(refKey(entry.ref, home), path);
    (page.symbols ?? []).forEach(({ ref }, i) => {
      look(refKey(ref, home), ["symbols", i]);
    });
  }
  for (const site of textSites(page)) {
    if (!site.rich || typeof site.value === "string") continue;
    for (const [lang, text] of Object.entries(site.value)) {
      for (const node of parseInline(text).nodes) {
        if (node.type === "ref" && node.target.kind === "glossary")
          look(`glossary:${node.target.id}`, [...site.path, lang]);
      }
    }
  }
}

export function relationRules(input: RuleInput): Finding[] {
  const { model } = input;
  const { findings, add } = collector(input);
  for (const page of model.gods.values()) {
    for (const place of placesOf(page)) {
      checkInverse(model, place, add);
      if (model.people === null) continue;
      checkOtherParents(model, place, add);
      checkPersons(model, place, add);
    }
    checkCouples(model, page, add);
    checkVariants(page, add);
    checkGlossaryPantheons(model, page, add);
  }
  for (const page of model.plainPages.values())
    checkGlossaryPantheons(model, page, add);
  checkListRelations(model, add);
  checkPeopleNames(model, add);
  return findings;
}
