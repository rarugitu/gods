// The rule that keeps the gods of two pantheons apart in running text
// (docs/PLAN.md, section 8, last line; docs/CONTENT-GUIDE.md, section 8). A
// warning, never a failure.
//
// Which pantheons are tied to each other is read from the content: a page
// that lists a god of ANOTHER pantheon among its relatives (the relation
// that pairs the gods of two mythologies) ties the two pantheons, in both
// directions. On every page of the one pantheon, the names of ALL gods of the
// other are then looked for:
//
// - of a god with a page: the main name in the language of the text, the
//   other spellings and the original form;
// - of a god without a page, or whose page is not translated yet: the name
//   another page prints for that god, unless it resembles rather the id of a
//   god of another pantheon (the page then has the wrong name), and the forms
//   the name map (sources/names/, content-god-names.ts) records;
// - in both cases the declined forms, as far as the name map and the words
//   of references on other pages give them.
//
// A name is let pass
//
// - inside a reference to that god's own page (`[[<pantheon>/<id>|words]]`),
// - in the name of a relative of the relation that pairs the two mythologies,
// - in quotes and in the name lists (`name`, `original`, `otherNames`),
//   which are not read at all, and in the title of a work (`*words*`),
// - when it is also the main name, in that language, of a god of the page's
//   own pantheon, or both pantheons have a god of that id (two gods of two
//   mythologies may share a name),
// - when it is no main name, but another spelling that is as much a name of a
//   god of the page's own pantheon. A page lists what the books print, and
//   they print the names of the one mythology for the gods of the other. So
//   a list of other spellings that holds the main name of the other god does
//   not say whose the rest of it is: such a list neither accuses a name on
//   the other god's page nor excuses it on its own.
//
// The match is on whole words, letter for letter. A form that no data gives
// is not found: that is left to the language check by a person.

import { parseInline, parseTarget } from "./content-inline.ts";
import { personOf } from "./content-model.ts";
import type { ContentModel } from "./content-model.ts";
import type { ContentFile, PathSegment } from "./content-schema.ts";
import {
  MOST_UNLIKE,
  declinedLike,
  formsOf,
  unlikeness,
} from "./content-god-names.ts";
import type { GodNames, NameFamily } from "./content-god-names.ts";
import { claimLists, textSites } from "./content-walk.ts";
import { collector } from "./content-rules-core.ts";
import type { Finding, RuleInput } from "./content-rules-core.ts";
import { keyOfTarget } from "./content-rules-pages.ts";

interface ForeignGod {
  /** The key of the god's page: `<pantheon>/<id>`. */
  key: string;
  /** Per language of the site: the names to look for. */
  names: Map<string, Set<string>>;
  /** Per language: those of `names` that are the main name or a form of it. */
  main: Map<string, Set<string>>;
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
      god = { key, names: new Map(), main: new Map() };
      gods.set(key, god);
    }
    const page = model.gods.get(key);
    for (const code of codes) {
      if (page === undefined) {
        // No page yet: the name is known only as the relation prints it.
        addName(god.names, code, printed?.[code]);
        addName(god.main, code, printed?.[code]);
        continue;
      }
      addName(god.names, code, page.name[code]);
      addName(god.main, code, page.name[code]);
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
      if (personOf(model, `${other}/${target.id}`) !== undefined) continue;
      tie(page.pantheon, `${other}/${target.id}`, relative.name);
      tie(other, page.key, null);
    }
  }
  return new Map(
    [...out].map(([pantheon, gods]) => [pantheon, [...gods.values()]]),
  );
}

/** The key of the page a reference of a file leads to; null for anything else. */
function pageKey(ref: string | undefined, pantheon: string): string | null {
  if (ref === undefined) return null;
  const target = parseTarget(ref);
  if (typeof target === "string" || target.kind !== "page") return null;
  return `${target.pantheon ?? pantheon}/${target.id}`;
}

/** The names of every god, by key and language, as pages and the map give them. */
class NameBook {
  /** The main name, or what pages print for a god who has no page in the language. */
  private readonly main = new Map<string, Set<string>>();
  /** The main name and its declined forms. */
  private readonly forms = new Map<string, Set<string>>();
  readonly gods: readonly { key: string; pantheon: string; id: string }[];

  constructor(model: ContentModel, recorded: GodNames | null) {
    const gods = new Map<
      string,
      { key: string; pantheon: string; id: string }
    >();
    const add = (key: string): void => {
      const [pantheon = "", id = ""] = key.split("/");
      gods.set(key, { key, pantheon, id });
    };
    for (const god of recorded?.gods ?? []) gods.set(god.key, god);
    const printed: { key: string; name: Record<string, string> }[] = [];
    for (const page of model.gods.values()) {
      add(page.key);
      for (const [lang, name] of Object.entries(page.name)) {
        addName(this.main, `${page.key}\n${lang}`, name);
      }
      for (const relative of page.relatives ?? []) {
        const key = pageKey(relative.ref, page.pantheon);
        // The people without a page stand under one name in several
        // mythologies (Harmonia, for one): it is no mark of any of them.
        if (key === null || personOf(model, key) !== undefined) continue;
        add(key);
        printed.push({ key, name: relative.name });
      }
    }
    this.gods = [...gods.values()];
    for (const { key, name: names } of printed) {
      for (const [lang, name] of Object.entries(names)) {
        // A page that is not translated yet has no name in that language.
        if (model.gods.get(key)?.name[lang] !== undefined) continue;
        if (!this.isOfAnother(name, key))
          addName(this.main, `${key}\n${lang}`, name);
      }
    }
    for (const [slot, names] of this.main) this.forms.set(slot, new Set(names));
    this.addDeclined(model, recorded);
  }

  /**
   * True when a name printed for one god is rather the name of a god of
   * another pantheon: it resembles that god's id, and this god's id less. The
   * mistake must not make the name one of this god's own.
   */
  private isOfAnother(name: string, key: string): boolean {
    const [pantheon = "", id = ""] = key.split("/");
    const far = unlikeness(name, id);
    return this.gods.some((god) => {
      if (god.pantheon === pantheon) return false;
      const other = unlikeness(name, god.id);
      return other <= MOST_UNLIKE && other < far;
    });
  }

  private addDeclined(model: ContentModel, recorded: GodNames | null): void {
    // The words of references: "[[x|words]]" gives a name in another case.
    for (const doc of [...model.gods.values(), ...model.glossary.values()]) {
      const home = doc.fileType === "god-page" ? doc.pantheon : "";
      for (const { claims } of claimLists(doc)) {
        for (const claim of claims) {
          for (const [lang, text] of Object.entries(claim.text)) {
            for (const node of parseInline(text).nodes) {
              if (node.type !== "ref" || node.target.kind !== "page") continue;
              const slot = `${keyOfTarget(node.target, home) ?? ""}\n${lang}`;
              const alike = [...(this.main.get(slot) ?? [])].some(
                (name) => unlikeness(name, node.text) <= MOST_UNLIKE,
              );
              if (alike && /^\p{Lu}\p{L}+$/u.test(node.text))
                addName(this.forms, slot, node.text);
            }
          }
        }
      }
    }
    if (recorded === null) return;
    for (const { code } of model.languages) {
      for (const family of recorded.families) {
        if (!family.languages.includes(code)) continue;
        for (const key of this.ownersOf(family, code)) {
          for (const form of formsOf(family))
            addName(this.forms, `${key}\n${code}`, form);
        }
        for (const god of this.gods) {
          const slot = `${god.key}\n${code}`;
          for (const name of this.main.get(slot) ?? []) {
            for (const form of declinedLike(name, family))
              addName(this.forms, slot, form);
          }
        }
      }
    }
  }

  /**
   * Whose name a recorded name is: of the gods it can be the name of, the one
   * whose id or name it resembles most. Several when it is as near to each,
   * none when it is near to none.
   */
  private ownersOf(family: NameFamily, lang: string): string[] {
    let least = MOST_UNLIKE;
    let owners: string[] = [];
    for (const god of this.gods) {
      if (!family.gods.includes(god.key)) continue;
      const names = [god.id, ...this.mainNames(god.key, lang)];
      const far = Math.min(
        ...formsOf(family).flatMap((form) =>
          names.map((name) => unlikeness(form, name)),
        ),
      );
      if (far > least) continue;
      if (far < least) owners = [];
      least = far;
      owners.push(god.key);
    }
    return owners;
  }

  mainNames(key: string, lang: string): ReadonlySet<string> {
    return this.main.get(`${key}\n${lang}`) ?? new Set();
  }

  formsOf(key: string, lang: string): ReadonlySet<string> {
    return this.forms.get(`${key}\n${lang}`) ?? new Set();
  }
}

/**
 * The kinds of relation that pair the gods of two mythologies: those whose
 * references mostly lead to another pantheon. Read from the pages, because
 * no kind of relation is named in the code.
 */
export function pairingKinds(model: ContentModel): Set<string> {
  const count = new Map<string, { away: number; home: number }>();
  for (const page of model.gods.values()) {
    for (const relative of page.relatives ?? []) {
      const key = pageKey(relative.ref, page.pantheon);
      if (key === null) continue;
      const of = count.get(relative.kind) ?? { away: 0, home: 0 };
      if (key.startsWith(`${page.pantheon}/`)) of.home += 1;
      else of.away += 1;
      count.set(relative.kind, of);
    }
  }
  return new Set(
    [...count].filter(([, of]) => of.away > of.home).map(([kind]) => kind),
  );
}

function escapeForRegExp(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&");
}

/** True when the text holds the name as a whole word. */
export function holdsName(text: string, name: string): boolean {
  if (!text.includes(name)) return false;
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeForRegExp(name)}(?![\\p{L}\\p{N}])`,
    "u",
  ).test(text);
}

/** The pantheon a file belongs to, when it belongs to exactly one. */
function pantheonOf(doc: ContentFile): string | null {
  switch (doc.fileType) {
    case "god-page":
      return doc.pantheon;
    case "plain-page":
    case "quiz":
      return doc.pantheon ?? null;
    case "glossary":
      return doc.pantheons?.length === 1 ? (doc.pantheons[0] ?? null) : null;
    case "image":
    case "sources-page":
    case "people":
      return null;
  }
}

interface RunningText {
  path: PathSegment[];
  lang: string;
  /** The text with its marks; a sentence. */
  text: string;
  rich: boolean;
}

/** The running text of a file: sentences, titles and the names of things, but no name list and no quote. */
function runningTexts(
  doc: ContentFile,
  /** The kinds of relative whose name is that of the other mythology. */
  pairing: ReadonlySet<string>,
): RunningText[] {
  const out: RunningText[] = [];
  const plain = (
    path: PathSegment[],
    value: Record<string, string> | undefined,
  ): void => {
    for (const [lang, text] of Object.entries(value ?? {})) {
      out.push({ path: [...path, lang], lang, text, rich: false });
    }
  };
  if (doc.fileType === "god-page") {
    (doc.symbols ?? []).forEach((symbol, i) => {
      plain(["symbols", i, "name"], symbol.name);
    });
    (doc.relatives ?? []).forEach((relative, i) => {
      if (pairing.has(relative.kind)) return;
      plain(["relatives", i, "name"], relative.name);
    });
    (doc.myths ?? []).forEach((myth, i) => {
      plain(["myths", i, "title"], myth.title);
    });
    (doc.variants ?? []).forEach((variant, i) => {
      plain(["variants", i, "title"], variant.title);
    });
  } else if (doc.fileType === "glossary") {
    plain(["term"], doc.term);
  } else if (doc.fileType === "plain-page") {
    plain(["title"], doc.title);
    doc.body.forEach((block, i) => {
      plain(["body", i, "text"], block.text);
    });
  } else if (doc.fileType === "quiz") {
    // Not the options: a question about a pairing offers names of both.
    for (const { path, value } of textSites(doc).filter((site) => site.rich)) {
      for (const [lang, text] of Object.entries(value)) {
        out.push({ path: [...path, lang], lang, text, rich: true });
      }
    }
  }
  for (const list of claimLists(doc)) {
    list.claims.forEach((claim, i) => {
      for (const [lang, text] of Object.entries(claim.text)) {
        out.push({
          path: [...list.path, i, "text", lang],
          lang,
          text,
          rich: true,
        });
      }
    });
  }
  return out;
}

/** The words of a sentence, without titles of works and the words of references to one page. */
function wordsOutside(text: string, key: string, pantheon: string): string {
  return parseInline(text)
    .nodes.map((node) =>
      node.type === "em" ||
      (node.type === "ref" && keyOfTarget(node.target, pantheon) === key)
        ? " \u0000 "
        : node.text,
    )
    .join("");
}

/** The gods of the tied pantheons, each with every name to look for. */
function foreignGods(
  model: ContentModel,
  book: NameBook,
): Map<string, ForeignGod[]> {
  const out = new Map<string, ForeignGod[]>();
  for (const [pantheon, tied] of tiedGods(model)) {
    const others = new Set(tied.map((god) => god.key.split("/")[0]));
    const known = new Set(tied.map((god) => god.key));
    const gods = [
      ...tied,
      ...book.gods
        .filter((god) => others.has(god.pantheon) && !known.has(god.key))
        .map(({ key }): ForeignGod => ({
          key,
          names: new Map(),
          main: new Map(),
        })),
    ];
    const ownIds = new Set(
      book.gods.filter((god) => god.pantheon === pantheon).map((god) => god.id),
    );
    const ownMain = new Set(
      book.gods
        .filter((god) => god.pantheon === pantheon)
        .flatMap((god) =>
          model.languages.flatMap(({ code }) => [
            ...book.mainNames(god.key, code),
          ]),
        ),
    );
    for (const god of gods) {
      // Two gods of one id share their name, and with it its forms.
      if (ownIds.has(god.key.slice(god.key.indexOf("/") + 1))) continue;
      for (const { code } of model.languages) {
        for (const form of book.formsOf(god.key, code)) {
          addName(god.names, code, form);
          addName(god.main, code, form);
        }
      }
    }
    for (const god of gods) {
      // A page that lists the main name of a god of this pantheon among its
      // other spellings lists what books print: the rest of the list may be
      // names of this pantheon too, and is not held against its pages.
      const others = (model.gods.get(god.key)?.otherNames ?? []).map(
        (other) => other.text,
      );
      if (!others.some((other) => ownMain.has(other))) continue;
      for (const [lang, names] of god.names) {
        const main = god.main.get(lang) ?? new Set<string>();
        for (const name of names) {
          if (others.includes(name) && !main.has(name)) names.delete(name);
        }
      }
    }
    out.set(pantheon, gods);
  }
  return out;
}

/**
 * A warning for every name of a god of a tied pantheon that stands in the
 * running text of a page, outside a reference to that god's page.
 */
export function nameRules(input: RuleInput): Finding[] {
  const { findings, add } = collector(input);
  const { model } = input;
  let recorded: GodNames | null = null;
  try {
    recorded = input.names();
  } catch (error) {
    if (!(error instanceof Error) || error.name !== "NamesError") throw error;
    add(
      "names-unreadable",
      "sources/names",
      [],
      `the name map cannot be read, so names of another pantheon were looked for only as far as the pages give them: ${error.message}`,
    );
  }
  const book = new NameBook(model, recorded);
  const foreign = foreignGods(model, book);
  const pairing = pairingKinds(model);
  // Per pantheon and language: the main names of its own gods.
  const own = new Map<string, Set<string>>();
  for (const god of book.gods) {
    for (const { code } of model.languages) {
      for (const name of book.mainNames(god.key, code))
        addName(own, `${god.pantheon}\n${code}`, name);
    }
  }
  /** True when a god of the page's own pantheon has this other spelling as well. */
  const alsoOwn = (pantheon: string, name: string, god: ForeignGod): boolean =>
    [...model.gods.values()].some((page) => {
      if (page.pantheon !== pantheon) return false;
      const others = (page.otherNames ?? []).map((other) => other.text);
      return (
        others.includes(name) &&
        ![...god.main.values()].some((names) =>
          others.some((other) => names.has(other)),
        )
      );
    });
  for (const doc of [
    ...model.gods.values(),
    ...model.glossary.values(),
    ...model.plainPages.values(),
    ...model.quizzes.values(),
  ]) {
    const pantheon = pantheonOf(doc);
    if (pantheon === null) continue;
    const gods = foreign.get(pantheon) ?? [];
    if (gods.length === 0) continue;
    for (const site of runningTexts(doc, pairing)) {
      const ownNames = own.get(`${pantheon}\n${site.lang}`) ?? new Set();
      for (const god of gods) {
        const text = site.rich
          ? wordsOutside(site.text, god.key, pantheon)
          : site.text;
        for (const name of god.names.get(site.lang) ?? []) {
          if (ownNames.has(name) || !holdsName(text, name)) continue;
          if (
            god.main.get(site.lang)?.has(name) !== true &&
            alsoOwn(pantheon, name, god)
          )
            continue;
          add(
            "name-other-pantheon",
            doc,
            site.path,
            `"${name}" is a name of "${god.key}", a god of another pantheon than this ${doc.fileType === "quiz" ? "quiz" : "page"} ("${pantheon}"): a page uses the god's own name whatever the book prints; where the other god is meant, refer to that page ([[${god.key}|${name}]])`,
          );
        }
      }
    }
  }
  return findings;
}
