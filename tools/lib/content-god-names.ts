// What the name map (sources/names/) tells the content rules: which gods
// belong to which pantheon, and in which forms the listed books of each
// language name them. A page can then be held to the names of its own
// pantheon before the other god has a page.
//
// The map records what the books print, and a book may print one god's name
// for another ("Jupiter" for Zeus). So the god a form is listed under does
// not say whose name it is. It is the name of that god or of one the map
// pairs with that god (a book with one set of names for two gods is recorded
// once, and the other god points there with "see"): of those, the one whose
// id, or whose name on the pages, the form resembles most.

import { existsSync } from "node:fs";
import { join } from "node:path";

import { editDistance } from "./content-distance.ts";
import { expandEntry, loadNameMap, GODS_NAME } from "./names.ts";

/** A name as one entry of the map declines it. */
export interface NameFamily {
  /** The gods it can be the name of: the one it is listed under, and those paired with that god. */
  gods: readonly string[];
  /** The languages of the book. */
  languages: readonly string[];
  /** The common beginning; the whole name for a name with one form. */
  stem: string;
  endings: readonly string[];
}

export interface GodNames {
  gods: readonly { key: string; pantheon: string; id: string }[];
  families: readonly NameFamily[];
}

/**
 * The gods and the recorded names of a project root; null for a root without
 * a name map. Throws a `NamesError` when the map cannot be read.
 *
 * Only names are taken, and only those the map calls certain: no by-names,
 * no recognition errors, nothing flagged as ambiguous or unsure, and no name
 * of several words.
 */
export function godNamesFromRoot(root: string): GodNames | null {
  const namesRoot = join(root, "sources", "names");
  if (!existsSync(join(namesRoot, GODS_NAME))) return null;
  const map = loadNameMap({
    namesRoot,
    libraryRoot: join(root, "sources", "library"),
    sourcesPath: join(root, "docs", "SOURCES.md"),
    planPath: join(root, "sources", "fetch-plan.json"),
  });
  const pairs = new Map<string, Set<string>>(
    map.gods.map((god) => [god.key, new Set([god.key])]),
  );
  for (const source of map.sources.values()) {
    for (const [key, entry] of Object.entries(source.gods)) {
      if (entry.see === undefined) continue;
      pairs.get(key)?.add(entry.see);
      pairs.get(entry.see)?.add(key);
    }
  }
  const families: NameFamily[] = [];
  for (const source of map.sources.values()) {
    for (const [key, entry] of Object.entries(source.gods)) {
      for (const form of entry.forms ?? []) {
        if ((form.kind ?? "name") !== "name" || (form.flags ?? []).length > 0)
          continue;
        if (expandEntry(form).some((name) => /[\s']/u.test(name))) continue;
        families.push({
          gods: [...(pairs.get(key) ?? [key])],
          languages: source.languages,
          stem: form.stem ?? form.form ?? "",
          endings: form.endings ?? [""],
        });
      }
    }
  }
  return {
    gods: map.gods.map(({ key, pantheon, id }) => ({ key, pantheon, id })),
    families,
  };
}

/** Letters alone, small and without marks. */
function bare(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[^\p{L}]/gu, "")
    .toLowerCase();
}

/** How unlike two names are: 0 for the same letters, 1 for nothing in common. */
export function unlikeness(a: string, b: string): number {
  const [x, y] = [bare(a), bare(b)];
  return editDistance(x, y) / Math.max(x.length, y.length, 1);
}

/** A form this unlike every name of a god is not a form of that name. */
export const MOST_UNLIKE = 0.45;

export function formsOf(family: NameFamily): string[] {
  return family.endings.map((ending) => `${family.stem}${ending}`);
}

/**
 * The declined forms of a name, from a recorded name that declines the same
 * way: one letter of the stem apart at most, and with the ending the name
 * has. ("Zews, Zewsa, Zewsowi" gives "Zeusa, Zeusowi" for "Zeus".)
 */
export function declinedLike(name: string, family: NameFamily): string[] {
  const ending = [...family.endings]
    .sort((a, b) => b.length - a.length)
    .find((item) => name.endsWith(item));
  if (ending === undefined) return [];
  const stem = name.slice(0, name.length - ending.length);
  if (stem.length < 3 || editDistance(stem, family.stem) > 1) return [];
  return family.endings.map((item) => `${stem}${item}`);
}
