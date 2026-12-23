// The rule that keeps the gods of two pantheons apart in running text
// (docs/PLAN.md, section 8, last line; docs/CONTENT-GUIDE.md, section 8). A
// warning, never a failure.
//
// Which pantheons are tied to each other is read from the content: a page
// that lists a god of ANOTHER pantheon among its relatives (the relation
// that pairs the gods of two mythologies) ties the two pantheons, in both
// directions. On every page of the one pantheon, the names of the tied gods
// of the other are then looked for: their main name in the language of the
// text, their other spellings and their original form. A name is let pass
//
// - inside a reference to that god's own page (`[[<pantheon>/<id>|words]]`),
// - in quotes and in the name lists (`name`, `original`, `otherNames`),
//   which are not read at all,
// - when it is also the main name, in that language, of a god of the page's
//   own pantheon (two gods of two mythologies may share a name).
//
// The match is on whole words, letter for letter. Inflected forms of a name
// are therefore not found: they are left to the language check by a person.

import { parseInline, parseTarget } from "./content-inline.ts";
import type { ContentModel } from "./content-model.ts";
import type { ContentDoc, PathSegment } from "./content-schema.ts";
import { claimLists } from "./content-walk.ts";
import { collector } from "./content-rules-core.ts";
import type { Finding, RuleInput } from "./content-rules-core.ts";
import { keyOfTarget } from "./content-rules-pages.ts";

interface ForeignGod {
  /** The key of the god's page: `<pantheon>/<id>`. */
  key: string;
  /** Per language of the site: the names to look for. */
  names: Map<string, Set<string>>;
}

function addName(
  names: Map<string, Set<string>>,
  lang: string,
  name: string | undefined,
): void {
  if (name === undefined || name === "") return;
  let set = names.get(lang);
  if (set === undefined) {
    set = new Set();
    names.set(lang, set);
  }
  set.add(name);
}

/**
 * Per pantheon: the gods of other pantheons that its pages, or their own
 * pages, tie to it by a relation.
 */
export function tiedGods(model: ContentModel): Map<string, ForeignGod[]> {
  const codes = model.languages.map((language) => language.code);
  const out = new Map<string, Map<string, ForeignGod>>();
  const tie = (
    pantheon: string,
    key: string,
    printed: Record<string, string> | null,
  ): void => {
    let gods = out.get(pantheon);
    if (gods === undefined) {
      gods = new Map();
      out.set(pantheon, gods);
    }
    let god = gods.get(key);
    if (god === undefined) {
      god = { key, names: new Map() };
      gods.set(key, god);
    }
    const page = model.gods.get(key);
    for (const code of codes) {
      if (page === undefined) {
        // No page yet: the name is known only as the relation prints it.
        addName(god.names, code, printed?.[code]);
        continue;
      }
      addName(god.names, code, page.name[code]);
      addName(god.names, code, page.original?.text);
      for (const other of page.otherNames ?? [])
        addName(god.names, code, other.text);
    }
  };
  for (const page of model.gods.values()) {
    for (const relative of page.relatives ?? []) {
      if (relative.ref === undefined) continue;
      const target = parseTarget(relative.ref);
      if (typeof target === "string" || target.kind !== "page") continue;
      const other = target.pantheon ?? page.pantheon;
      if (other === page.pantheon) continue;
      tie(page.pantheon, `${other}/${target.id}`, relative.name);
      tie(other, page.key, null);
    }
  }
  return new Map(
    [...out].map(([pantheon, gods]) => [pantheon, [...gods.values()]]),
  );
}

function escapeForRegExp(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&");
}

/** True when the text holds the name as a whole word. */
export function holdsName(text: string, name: string): boolean {
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeForRegExp(name)}(?![\\p{L}\\p{N}])`,
    "u",
  ).test(text);
}

/** The pantheon a file belongs to, when it belongs to exactly one. */
function pantheonOf(doc: ContentDoc): string | null {
  switch (doc.fileType) {
    case "god-page":
      return doc.pantheon;
    case "plain-page":
      return doc.pantheon ?? null;
    case "glossary":
      return doc.pantheons?.length === 1 ? (doc.pantheons[0] ?? null) : null;
    case "image":
      return null;
  }
}

interface RunningText {
  path: PathSegment[];
  lang: string;
  /** The text with its marks; a sentence. */
  text: string;
  rich: boolean;
  /** The key of the page this text is itself a reference to, if any. */
  refersTo: string | null;
}

/** The running text of a file: sentences, titles and the names of things, but no name list and no quote. */
function runningTexts(doc: ContentDoc, pantheon: string): RunningText[] {
  const out: RunningText[] = [];
  const plain = (
    path: PathSegment[],
    value: Record<string, string> | undefined,
    refersTo: string | null = null,
  ): void => {
    for (const [lang, text] of Object.entries(value ?? {})) {
      out.push({ path: [...path, lang], lang, text, rich: false, refersTo });
    }
  };
  if (doc.fileType === "god-page") {
    (doc.symbols ?? []).forEach((symbol, i) => {
      plain(["symbols", i, "name"], symbol.name);
    });
    (doc.relatives ?? []).forEach((relative, i) => {
      const target =
        relative.ref === undefined ? null : parseTarget(relative.ref);
      plain(
        ["relatives", i, "name"],
        relative.name,
        target === null || typeof target === "string"
          ? null
          : keyOfTarget(target, pantheon),
      );
    });
    (doc.myths ?? []).forEach((myth, i) => {
      plain(["myths", i, "title"], myth.title);
    });
    (doc.variants ?? []).forEach((variant, i) => {
      plain(["variants", i, "title"], variant.title);
    });
  } else if (doc.fileType === "plain-page") {
    plain(["title"], doc.title);
    doc.body.forEach((block, i) => {
      plain(["body", i, "text"], block.text);
    });
  }
  for (const list of claimLists(doc)) {
    list.claims.forEach((claim, i) => {
      for (const [lang, text] of Object.entries(claim.text)) {
        out.push({
          path: [...list.path, i, "text", lang],
          lang,
          text,
          rich: true,
          refersTo: null,
        });
      }
    });
  }
  return out;
}

/** The words of a sentence, without the words of references to one page. */
function wordsOutside(text: string, key: string, pantheon: string): string {
  return parseInline(text)
    .nodes.map((node) =>
      node.type === "ref" && keyOfTarget(node.target, pantheon) === key
        ? " \u0000 "
        : node.text,
    )
    .join("");
}

/**
 * A warning for every name of a tied god of another pantheon that stands in
 * the running text of a page, outside a reference to that god's page.
 */
export function nameRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const { model } = input;
  const tied = tiedGods(model);
  // Per pantheon and language: the main names of its own gods.
  const own = new Map<string, Set<string>>();
  for (const page of model.gods.values()) {
    for (const [lang, name] of Object.entries(page.name)) {
      const slot = `${page.pantheon}\n${lang}`;
      own.set(slot, (own.get(slot) ?? new Set()).add(name));
    }
  }
  for (const doc of [
    ...model.gods.values(),
    ...model.glossary.values(),
    ...model.plainPages.values(),
  ]) {
    const pantheon = pantheonOf(doc);
    if (pantheon === null) continue;
    const gods = tied.get(pantheon) ?? [];
    if (gods.length === 0) continue;
    for (const site of runningTexts(doc, pantheon)) {
      const ownNames = own.get(`${pantheon}\n${site.lang}`) ?? new Set();
      for (const god of gods) {
        if (site.refersTo === god.key) continue;
        const text = site.rich
          ? wordsOutside(site.text, god.key, pantheon)
          : site.text;
        for (const name of god.names.get(site.lang) ?? []) {
          if (ownNames.has(name) || !holdsName(text, name)) continue;
          add(
            "name-other-pantheon",
            doc,
            site.path,
            `"${name}" is a name of "${god.key}", a god of another pantheon than this page ("${pantheon}"): a page uses the god's own name whatever the book prints; where the other god is meant, refer to that page ([[${god.key}|${name}]])`,
          );
        }
      }
    }
  }
  return findings;
}
