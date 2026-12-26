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
  const parents =
    offspring === undefined
      ? []
      : placesOf(offspring).filter(
          (other) =>
            other.entry.kind === kind.inverse && other.key !== page.key,
        );
  if ((otherParentValues as readonly string[]).includes(given)) {
    const main = parents.find(isMain);
    if (isMain(place) && main !== undefined) {
      add(
        "relation-other-parent",
        page,
        at,
        `"${given}", but "${offspring?.key ?? ""}" names two parents in the main version, the second as "${main.entry.id}"`,
      );
    }
    return;
  }
  const union = placesOf(page).find((other) => other.entry.id === given);
  if (union === undefined || union.key === null) return;
  if (offspring !== undefined) {
    const fits = parents.some(
      (other) => other.key === union.key && (!isMain(place) || isMain(other)),
    );
    if (!fits && entry.oneSided === undefined) {
      add(
        "relation-other-parent",
        page,
        at,
        `"otherParent" is "${union.key}" here, and "${offspring.key}" does not name them among its parents${isMain(place) ? " in the main version" : ""}`,
      );
    }
    return;
  }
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

/** Every relative is someone the site can tell apart. */
function checkPersons(model: ContentModel, place: Place, add: AddFinding) {
  const { page, entry, path, key } = place;
  const known =
    key !== null &&
    (key.startsWith("glossary:")
      ? model.glossary.has(key.slice("glossary:".length))
      : model.gods.has(key) || personOf(model, key) !== undefined);
  if (known) return;
  add(
    "relative-person",
    page,
    path,
    key === null
      ? `"${entry.id}" has no "ref": name a page, a glossary entry or a person of the list (${model.people?.sourceFile ?? ""})`
      : `"${key}" is no page, no glossary entry and no person of the list (${model.people?.sourceFile ?? ""})`,
  );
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
  page: LoadedGodPage,
  add: AddFinding,
) {
  const seen = new Set<string>();
  const look = (key: string | null, path: PathSegment[]): void => {
    if (key?.startsWith("glossary:") !== true || seen.has(key)) return;
    seen.add(key);
    const entry = model.glossary.get(key.slice("glossary:".length));
    if (
      entry?.pantheons === undefined ||
      entry.pantheons.includes(page.pantheon)
    )
      return;
    add(
      "glossary-pantheon",
      page,
      path,
      `the entry "${entry.id}" is listed for ${entry.pantheons.join(", ")}, and this page of "${page.pantheon}" refers to it: add the pantheon to ${entry.sourceFile}`,
    );
  };
  for (const { entry, path } of placesOf(page))
    look(refKey(entry.ref, page.pantheon), path);
  (page.symbols ?? []).forEach(({ ref }, i) => {
    look(refKey(ref, page.pantheon), ["symbols", i]);
  });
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
  checkPeopleNames(model, add);
  return findings;
}
