// The family of a pantheon (tools/lib/family.ts) and its tree
// (src/lib/family-view.ts), on the invented family of
// tests/unit/fixtures/content-rules/family laid over the sample, and on
// families made up here from a few lines.

import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { familyView, placeIds } from "../../src/lib/family-view.ts";
import type { PlaceView } from "../../src/lib/family-view.ts";
import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import { sitePages } from "../../src/lib/pages.ts";
import { refKey } from "../../tools/lib/content-rules-relations.ts";
import { loadContent } from "../../tools/lib/content.ts";
import type {
  Citation,
  ContentModel,
  LoadedGodPage,
} from "../../tools/lib/content.ts";
import { familyOf } from "../../tools/lib/family.ts";
import type { Family } from "../../tools/lib/family.ts";

const root = mkdtempSync(join(tmpdir(), "family-test-"));
after(() => {
  rmSync(root, { recursive: true, force: true });
});
for (const name of ["content/sample", "content-rules/family"]) {
  cpSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), root, {
    recursive: true,
  });
}
const model = loadContent(root);

function pageOf(id: string): LoadedGodPage {
  const page = model.gods.get(`testian/${id}`);
  assert.ok(page !== undefined, id);
  return page;
}

/** One citation of each source of the fixture, by its rank. */
const [high, low] = [...model.sources]
  .sort((a, b) => a.rank - b.rank)
  .map((source): Citation => ({
    ...(pageOf("natus").summary[0]?.cites?.[0] as Citation),
    source: source.id,
  }));
assert.ok(high !== undefined && low !== undefined);

interface Entry {
  kind: string;
  to: string;
  id?: string;
  otherParent?: string;
  variant?: string;
  oneSided?: string;
  cites?: Citation[];
}

/** Pages with nothing but the relations given, by id. */
function pagesWith(all: Record<string, Entry[]>): LoadedGodPage[] {
  return Object.entries(all).map(([id, entries]) => ({
    ...pageOf("natus"),
    id,
    key: `testian/${id}`,
    name: { en: id, pl: id },
    relatives: entries.map(({ to, cites = [high as Citation], ...entry }) => ({
      id: `${entry.kind}-${to}`,
      ...entry,
      name: { en: to, pl: to },
      ref: `testian/${to}`,
      cites,
    })),
  }));
}

const short = (key: string): string => key.replace("testian/", "");
const birthsOf = (family: Family): string[] =>
  family.births.map(
    ({ child, parents, version, second }) =>
      `${parents.map(short).sort().join("+")}${second === null ? "" : ` ${second}`} > ${short(child)}${version === null ? "" : " ~"}`,
  );
const familyFrom = (all: Record<string, Entry[]>): Family =>
  familyOf({ ...model, people: null }, "testian", pagesWith(all));

function view(
  of: ContentModel,
  pages: readonly LoadedGodPage[],
): ReturnType<typeof familyView> {
  return familyView("testian", pages, {
    model: of,
    state: "draft",
    lang: "en",
    words: loadInterfaceTexts("en").notes,
    images: new Map(),
  });
}
const viewFrom = (all: Record<string, Entry[]>) => {
  const pages = pagesWith(all);
  const gods = new Map(pages.map((page) => [page.key, page]));
  return view({ ...model, people: null, gods }, pages);
};

/** A place and all below it in one line. */
function line(place: PlaceView): string {
  const branches = place.branches.map((branch) => {
    const children = branch.children.map((child) =>
      child.place !== null
        ? line(child.place)
        : `${child.cut ? "cut" : "~"} ${child.person.name}`,
    );
    const other = branch.partner?.name ?? branch.second ?? "-";
    return `${other}: ${children.join(", ")}`;
  });
  return `${place.person.name}${branches.length === 0 ? "" : ` (${branches.join("; ")})`}`;
}

test("a birth told on three pages is one birth, and a version is its own", () => {
  const pages = ["genitor", "genitrix", "natus"].map(pageOf);
  const family = familyOf(model, "testian", pages);
  assert.deepEqual(birthsOf(family), [
    "genitor+genitrix > natus",
    "genitor none > solus",
    "altera > natus ~",
  ]);
  assert.equal(family.unions.length, 1);
  assert.equal(family.unions[0]?.version, null);
  // The same passage of three pages is one citation.
  assert.equal(family.births[0]?.cites.length, 1);
  assert.deepEqual(family.cuts, []);
});

test("the citations of a birth stand in the order of the sources", () => {
  const family = familyFrom({
    a: [{ kind: "child", to: "b", otherParent: "unknown", cites: [low, high] }],
    b: [{ kind: "parent", to: "a", cites: [low] }],
  });
  assert.deepEqual(
    family.births[0]?.cites.map((cite) => cite.source),
    [high.source, low.source],
  );
});

test("a child with two parents of one page and one of the other has both", () => {
  const family = familyFrom({
    a: [
      { kind: "consort", to: "b", id: "u" },
      { kind: "child", to: "c", otherParent: "u" },
    ],
    c: [{ kind: "parent", to: "a" }],
  });
  assert.deepEqual(birthsOf(family), ["a+b > c"]);
});

test("a circle is cut at the link on the lowest source", () => {
  const family = familyFrom({
    a: [{ kind: "parent", to: "c", cites: [low] }],
    b: [{ kind: "parent", to: "a", cites: [high] }],
    c: [{ kind: "parent", to: "b", cites: [high] }],
  });
  assert.deepEqual(birthsOf(family), ["a > b", "b > c"]);
  assert.deepEqual(
    family.cuts.map(({ parent, child, circle }) => [
      short(parent),
      short(child),
      circle.map(short),
    ]),
    [["c", "a", ["a", "b", "c"]]],
  );
});

test("of links on equal sources the one with fewer passages is cut", () => {
  const second: Citation = { ...high, passage: "2" };
  const family = familyFrom({
    a: [{ kind: "parent", to: "b", cites: [high, second] }],
    b: [{ kind: "parent", to: "a", cites: [high] }],
  });
  assert.deepEqual(birthsOf(family), ["b > a"]);
});

test("another version closes no circle", () => {
  const family = familyFrom({
    a: [{ kind: "parent", to: "b", variant: "v" }],
    b: [{ kind: "parent", to: "a" }],
  });
  assert.deepEqual(family.cuts, []);
  assert.deepEqual(birthsOf(family), ["a > b", "b > a ~"]);
});

test("siblings are named only where no parent is shared", () => {
  const family = familyFrom({
    a: [
      { kind: "parent", to: "p" },
      { kind: "sibling", to: "b" },
      { kind: "sibling", to: "c" },
    ],
    b: [{ kind: "parent", to: "p" }],
  });
  assert.deepEqual(
    family.siblings.map(({ pair }) => pair.map(short)),
    [["a", "c"]],
  );
});

test("a child stands under one parent, and the other points there", () => {
  const tree = viewFrom({
    father: [
      { kind: "parent", to: "elder" },
      { kind: "consort", to: "mother", id: "u" },
      { kind: "consort", to: "third" },
      { kind: "child", to: "kid", otherParent: "u" },
    ],
    mother: [
      { kind: "consort", to: "father", id: "u" },
      { kind: "child", to: "kid", otherParent: "u" },
      { kind: "child", to: "lone", otherParent: "none" },
    ],
    kid: [
      { kind: "parent", to: "father" },
      { kind: "parent", to: "mother" },
    ],
  });
  assert.deepEqual(tree.roots.map(line), [
    "elder (-: father (mother: kid))",
    "mother (none: lone)",
  ]);
  const [, mother] = tree.roots;
  assert.deepEqual(
    mother?.elsewhere.map(({ partner, at, children }) => [
      partner.name,
      at,
      children,
    ]),
    [["father", "person_father", ["kid"]]],
  );
  const father = tree.roots[0]?.branches[0]?.children[0]?.place;
  assert.deepEqual(
    father?.unions.map(({ person }) => person.name),
    ["third"],
  );
  const ids = tree.roots.length === 0 ? [] : placeIds(tree.roots);
  assert.equal(new Set(ids).size, ids.length);
});

test("another version is added to the tree with its source", () => {
  const tree = viewFrom({
    a: [
      { kind: "child", to: "b", otherParent: "unknown" },
      { kind: "child", to: "c", otherParent: "unknown" },
    ],
    b: [{ kind: "child", to: "c", otherParent: "unknown", variant: "v" }],
    c: [
      { kind: "parent", to: "a" },
      { kind: "parent", to: "b", variant: "v" },
      { kind: "parent", to: "stranger", variant: "w" },
    ],
  });
  assert.deepEqual(tree.roots.map(line), ["a (unknown: b (unknown: ~ c), c)"]);
  const [b, c] = tree.roots[0]?.branches[0]?.children ?? [];
  const other = b?.place?.branches[0]?.children[0];
  assert.equal(other?.at, "person_c");
  assert.ok((other.version?.source.length ?? 0) > 0);
  // Of a parent without a place the child tells itself.
  assert.deepEqual(
    c?.place?.otherParents.map(({ parents }) => parents.map((p) => p.name)),
    [["stranger"]],
  );
});

test("the tree in words has every relation, each with a note", () => {
  const tree = view(model, ["genitor", "genitrix", "natus"].map(pageOf));
  assert.deepEqual(
    [...tree.lines, ...tree.versions].map(
      ({ parents, children }) =>
        `${parents.join("+")}: ${children.map((child) => child.name).join(", ")}`,
    ),
    ["Genitor+Genitrix: Natus", "Genitor: Solus", "Altera: Natus"],
  );
  assert.deepEqual(
    tree.unions.map(({ names }) => names),
    [["Genitor", "Genitrix"]],
  );
  // Numbered in the order of the page.
  const numbers = [
    ...[...tree.lines, ...tree.versions].flatMap(({ children }) =>
      children.map(({ note }) => note?.number),
    ),
    ...[...tree.unions, ...tree.siblings].map(({ note }) => note?.number),
  ];
  assert.deepEqual(
    numbers,
    numbers.map((_, index) => index + 1),
  );
  assert.equal(tree.notes.length, numbers.length);
});

test("a pantheon has a tree when a page tells of a birth or a union", () => {
  const trees = (all: Record<string, Entry[]>): string[] => {
    const gods = new Map(pagesWith(all).map((page) => [page.key, page]));
    return sitePages({ ...model, gods }, "draft")
      .filter((page) => page.kind === "family")
      .map((page) => page.path);
  };
  const both = ["/en/testian/family-tree/", "/pl/testian/family-tree/"];
  assert.deepEqual(trees({ natus: [{ kind: "parent", to: "b" }] }), both);
  assert.deepEqual(trees({ natus: [{ kind: "consort", to: "b" }] }), both);
  assert.deepEqual(trees({ natus: [{ kind: "sibling", to: "b" }] }), []);
  assert.deepEqual(trees({ natus: [] }), []);
});

test("the released site prints no relation of a page that is not ready", () => {
  const page = pageOf("natus");
  assert.throws(
    () =>
      familyView("testian", [page], {
        model,
        state: "released",
        lang: "en",
        words: loadInterfaceTexts("en").notes,
        images: new Map(),
      }),
    /testian\/natus is not ready for the public site/,
  );
});

test("a parent named alone is not said to be the only one", () => {
  // The version names the parent in whom it differs, and nothing of a second.
  const tree = viewFrom({
    a: [{ kind: "child", to: "b", otherParent: "unknown" }],
    b: [
      { kind: "parent", to: "a" },
      { kind: "parent", to: "c", variant: "v" },
    ],
    c: [{ kind: "child", to: "d", otherParent: "none" }],
  });
  assert.deepEqual(tree.roots.map(line), [
    "a (unknown: b)",
    "c (-: ~ b; none: d)",
  ]);
  assert.deepEqual(
    [...tree.lines, ...tree.versions].map(({ parents, second }) => [
      ...parents,
      second,
    ]),
    [
      ["a", "unknown"],
      ["c", "none"],
      ["c", null],
    ],
  );
});

test("a version in the tree names every passage that tells it", () => {
  const second: Citation = { ...high, passage: "2" };
  const tree = viewFrom({
    a: [
      { kind: "child", to: "b", otherParent: "none" },
      {
        kind: "child",
        to: "c",
        otherParent: "none",
        variant: "v",
        cites: [high, second, low],
      },
    ],
  });
  const version = tree.roots[0]?.branches[0]?.children[1]?.version;
  const text = version?.source.map((segment) => segment.text).join("") ?? "";
  // The passages of one book after its title, the next book after a ";".
  assert.match(text, /1, 2; \S/);
  assert.doesNotMatch(text, /trans\./);
});

test("a child of another version does not hide a union of the main one", () => {
  const tree = viewFrom({
    a: [
      { kind: "consort", to: "b", id: "u" },
      { kind: "child", to: "x", otherParent: "none" },
      { kind: "child", to: "c", otherParent: "u", variant: "v" },
    ],
    b: [{ kind: "child", to: "y", otherParent: "none" }],
  });
  const [a, b] = tree.roots;
  assert.deepEqual(
    [a, b].map((place) => place?.unions.map(({ person }) => person.name)),
    [["b"], ["a"]],
  );
  // The other of the two points to the child too.
  assert.deepEqual(
    b?.elsewhere.map(({ partner, children, otherVersion }) => [
      partner.name,
      children,
      otherVersion,
    ]),
    [["a", ["c"], true]],
  );
});

test("a couple without a child is in the tree", () => {
  const tree = viewFrom({
    a: [{ kind: "consort", to: "b" }],
    b: [{ kind: "consort", to: "a" }],
  });
  assert.deepEqual(tree.roots.map(line), ["a"]);
  assert.deepEqual(
    tree.roots[0]?.unions.map(({ person }) => person.name),
    ["b"],
  );
});

test("a god beside someone with a place keeps the unions with those who have none", () => {
  const tree = viewFrom({
    a: [
      { kind: "child", to: "k", otherParent: "unknown" },
      { kind: "consort", to: "b" },
    ],
    k: [{ kind: "parent", to: "a" }],
    b: [
      { kind: "consort", to: "a" },
      { kind: "consort", to: "z" },
    ],
  });
  const all = tree.roots.map((root) => [
    root.person.name,
    root.unions.map(({ person }) => person.name).sort(),
  ]);
  assert.deepEqual(all, [
    ["a", ["b"]],
    ["b", ["a", "z"]],
  ]);
});

test("with one of two parents cut, nothing is said of a second", () => {
  const tree = viewFrom({
    a: [
      { kind: "parent", to: "c", cites: [low] },
      { kind: "parent", to: "z", cites: [low] },
    ],
    b: [{ kind: "parent", to: "a" }],
    c: [{ kind: "parent", to: "b" }],
  });
  assert.deepEqual(tree.roots.map(line), ["z (-: a (-: b (-: c (-: cut a))))"]);
  assert.deepEqual(tree.circles[0]?.names, [["a", "b", "c", "a"]]);
});

test("a mother whom the child's own page does not name is of another version", () => {
  const pages: Record<string, Entry[]> = {
    a: [
      { kind: "consort", to: "b" },
      { kind: "consort", to: "c" },
      { kind: "child", to: "d", otherParent: "consort-b" },
    ],
    // Read before the page of the child, and after it.
    b: [
      { kind: "consort", to: "a" },
      { kind: "child", to: "d", otherParent: "consort-a" },
    ],
    d: [
      { kind: "parent", to: "a" },
      { kind: "parent", to: "b" },
      { kind: "child", to: "e", otherParent: "unknown" },
    ],
    c: [
      { kind: "consort", to: "a" },
      { kind: "child", to: "d", otherParent: "consort-a", cites: [low] },
    ],
    e: [{ kind: "parent", to: "d" }],
  };
  for (const all of [
    pages,
    Object.fromEntries(Object.entries(pages).reverse()),
  ]) {
    assert.deepEqual(birthsOf(familyFrom(all)).sort(), [
      "a+b > d",
      "a+c > d ~",
      "d unknown > e",
    ]);
    const version = familyFrom(all).births.find(
      (birth) => birth.version !== null,
    );
    assert.deepEqual(version?.version, { page: "testian/c", id: "child-d" });
    // The child has one place, with the family below it.
    const names: string[] = [];
    const walk = (place: PlaceView): void => {
      names.push(place.person.name);
      for (const { children } of place.branches)
        for (const { place: below } of children)
          if (below !== null) walk(below);
    };
    viewFrom(all).roots.forEach(walk);
    assert.equal(names.filter((name) => name === "d").length, 1);
    assert.equal(names.filter((name) => name === "e").length, 1);
  }
});

const oneSided = "The page of the child was approved before.";

/** Every order in which the pages can be read. */
function orders<T>(items: readonly T[]): T[][] {
  return items.length < 2
    ? [[...items]]
    : items.flatMap((item, index) =>
        orders(items.filter((_, at) => at !== index)).map((rest) => [
          item,
          ...rest,
        ]),
      );
}
function inEveryOrder(all: Record<string, Entry[]>, births: string[]): void {
  for (const entries of orders(Object.entries(all))) {
    const names = entries.map(([id]) => id).join(" ");
    const pages = Object.fromEntries(entries);
    assert.deepEqual(birthsOf(familyFrom(pages)).sort(), births, names);
  }
}

test("a one-sided relation is another version without the child's page too", () => {
  inEveryOrder(
    {
      a: [
        { kind: "consort", to: "b" },
        { kind: "child", to: "d", otherParent: "consort-b" },
      ],
      c: [
        { kind: "consort", to: "a" },
        { kind: "child", to: "d", otherParent: "consort-a", oneSided },
      ],
    },
    ["a+b > d", "a+c > d ~"],
  );
});

test("a one-sided relation adds no parent to those the child's page names", () => {
  inEveryOrder(
    {
      a: [{ kind: "child", to: "d", otherParent: "unknown" }],
      c: [
        { kind: "consort", to: "a" },
        { kind: "child", to: "d", otherParent: "consort-a", oneSided },
      ],
      d: [{ kind: "parent", to: "a" }],
    },
    ["a unknown > d", "a+c > d ~"],
  );
});

test("one main version, whichever page is read first", () => {
  inEveryOrder(
    {
      a: [
        { kind: "consort", to: "b" },
        { kind: "child", to: "d", otherParent: "consort-b" },
      ],
      c: [
        { kind: "consort", to: "a" },
        { kind: "child", to: "d", otherParent: "consort-a", oneSided },
      ],
      d: [{ kind: "parent", to: "a" }],
    },
    ["a+b > d", "a+c > d ~"],
  );
});

test("another version told by a variant and by a one-sided relation is one", () => {
  inEveryOrder(
    {
      a: [
        { kind: "consort", to: "b" },
        { kind: "consort", to: "c" },
        { kind: "child", to: "d", otherParent: "consort-c", variant: "v" },
      ],
      c: [
        { kind: "consort", to: "a" },
        { kind: "child", to: "d", otherParent: "consort-a", oneSided },
      ],
      d: [
        { kind: "parent", to: "a" },
        { kind: "parent", to: "b" },
      ],
    },
    ["a+b > d", "a+c > d ~"],
  );
});

test("a one-sided relation is not one with a birth from one parent alone", () => {
  const all: Record<string, Entry[]> = {
    c: [
      { kind: "consort", to: "a" },
      {
        id: "alone",
        kind: "child",
        to: "d",
        otherParent: "none",
        variant: "v",
        cites: [low],
      },
      { kind: "child", to: "d", otherParent: "consort-a", oneSided },
    ],
    a: [{ kind: "consort", to: "c" }],
    d: [
      { kind: "parent", to: "a" },
      { kind: "parent", to: "b" },
    ],
  };
  inEveryOrder(all, ["a+b > d", "a+c > d ~", "c none > d ~"]);
  const sources = (parents: number) =>
    familyFrom(all)
      .births.find(
        (birth) => birth.version !== null && birth.parents.length === parents,
      )
      ?.cites.map((cite) => cite.source);
  assert.deepEqual(sources(1), [low.source]);
  assert.deepEqual(sources(2), [high.source]);
});

test("two versions that one page keeps apart are never one", () => {
  // The Fates: of Night alone (Hesiod), or of Night and Erebus (Hyginus).
  const all: Record<string, Entry[]> = {
    d: [
      { id: "p1", kind: "parent", to: "a", variant: "alone", cites: [high] },
      { id: "p2", kind: "parent", to: "a", variant: "two", cites: [low] },
      { id: "p3", kind: "parent", to: "b", variant: "two", cites: [low] },
    ],
    a: [
      { kind: "consort", to: "b" },
      {
        kind: "child",
        to: "d",
        otherParent: "consort-b",
        variant: "v",
        cites: [low],
      },
    ],
    b: [{ kind: "consort", to: "a" }],
  };
  inEveryOrder(all, ["a > d ~", "a+b > d ~"]);
  for (const entries of orders(Object.entries(all))) {
    const cited = familyFrom(Object.fromEntries(entries)).births.map(
      ({ parents, cites }) =>
        `${String(parents.length)}: ${cites.map(({ source }) => source).join(" ")}`,
    );
    assert.deepEqual(cited.sort(), [`1: ${high.source}`, `2: ${low.source}`]);
  }
});

test("versions of a child whose own page names no parents stay two", () => {
  inEveryOrder(
    {
      a: [
        { kind: "consort", to: "b" },
        {
          id: "alone",
          kind: "child",
          to: "d",
          otherParent: "none",
          variant: "alone",
        },
        {
          id: "two",
          kind: "child",
          to: "d",
          otherParent: "consort-b",
          variant: "two",
        },
      ],
      b: [
        { kind: "consort", to: "a" },
        { kind: "child", to: "d", otherParent: "consort-a", variant: "v" },
      ],
    },
    ["a none > d ~", "a+b > d ~"],
  );
});

test("two versions with the same parents are one birth", () => {
  // They differ in something else: how the birth came about.
  inEveryOrder(
    {
      a: [],
      d: [
        { id: "p1", kind: "parent", to: "a", variant: "v1" },
        { id: "p2", kind: "parent", to: "a", variant: "v2" },
      ],
    },
    ["a > d ~"],
  );
  inEveryOrder(
    {
      a: ["x", "y"].map((variant) => ({
        id: variant,
        kind: "child",
        to: "d",
        otherParent: "unknown",
        variant,
      })),
      d: [{ kind: "parent", to: "a", variant: "v" }],
    },
    ["a unknown > d ~"],
  );
});

test("siblings have a parent in common though the link to it is cut", () => {
  const family = familyFrom({
    a: [
      { kind: "parent", to: "c", cites: [high] },
      { kind: "child", to: "b", otherParent: "unknown", cites: [low] },
      { kind: "child", to: "s", otherParent: "unknown", cites: [high] },
    ],
    b: [
      { kind: "parent", to: "a", cites: [low] },
      { kind: "sibling", to: "s" },
    ],
    c: [{ kind: "parent", to: "b", cites: [high] }],
    s: [
      { kind: "parent", to: "a", cites: [high] },
      { kind: "sibling", to: "b" },
    ],
  });
  assert.equal(family.cuts.length, 1);
  assert.equal(family.cuts[0]?.child, "testian/b");
  assert.deepEqual(family.siblings, []);
});

test("the site keeps every version of a page apart, with its own sources", () => {
  const site = loadContent(process.cwd());
  const parent = site.relations.find((kind) => kind.otherParent)?.inverse;
  let compared = 0;
  for (const { id: pantheon } of site.pantheons) {
    const pages = [...site.gods.values()].filter(
      (page) => page.pantheon === pantheon,
    );
    const { births } = familyOf(site, pantheon, pages);
    // No birth is there twice: the tree and its text would both double it.
    const drawn = births.map(({ child, parents, version }) =>
      JSON.stringify([child, [...parents].sort(), version === null]),
    );
    assert.deepEqual(
      drawn.filter((birth, index) => drawn.indexOf(birth) !== index),
      [],
    );
    for (const page of pages) {
      const versions = new Map<string, string[]>();
      for (const entry of page.relatives ?? []) {
        if (entry.kind !== parent || entry.variant === undefined) continue;
        const key = refKey(entry.ref, pantheon) ?? "";
        versions.set(entry.variant, [
          ...(versions.get(entry.variant) ?? []),
          key,
        ]);
      }
      if (versions.size < 2) continue;
      // Each in a birth of its own. Another page may name the second parent
      // where this one names one alone.
      const taken = new Set<unknown>();
      for (const [variant, parents] of versions) {
        const told = births.filter(
          (birth) =>
            birth.child === page.key &&
            birth.version !== null &&
            parents.every((key) => birth.parents.includes(key)),
        );
        const birth =
          told.find((item) => item.parents.length === parents.length) ??
          told[0];
        assert.ok(birth !== undefined, `${page.key} ${variant}`);
        assert.ok(!taken.has(birth), `${page.key} ${variant}: merged`);
        taken.add(birth);
        compared += 1;
      }
    }
  }
  assert.ok(compared >= 2, String(compared));
});

test("the page of another counts before the list of people", () => {
  const person = {
    name: { en: "d", pl: "d" },
    relatives: [
      {
        id: "q",
        kind: "parent",
        name: { en: "q", pl: "q" },
        ref: "testian/q",
        cites: [high],
      },
    ],
  };
  const people = {
    ...model.people,
    people: { "testian/d": person },
  } as unknown as ContentModel["people"];
  const family = familyOf(
    { ...model, people },
    "testian",
    pagesWith({ a: [{ kind: "child", to: "d", otherParent: "unknown" }] }),
  );
  assert.deepEqual(birthsOf(family), ["a unknown > d", "q > d ~"]);
});

test("a parent stays in the main version where the child's page names none", () => {
  assert.deepEqual(
    birthsOf(
      familyFrom({
        a: [{ kind: "child", to: "d", otherParent: "unknown" }],
        d: [],
      }),
    ),
    ["a unknown > d"],
  );
});

test("the trees of the site show every relation of its pages, in its version", () => {
  const site = loadContent(process.cwd());
  const child = site.relations.find((kind) => kind.otherParent !== undefined);
  assert.ok(child?.otherParent !== undefined);
  for (const { id: pantheon } of site.pantheons) {
    const pages = [...site.gods.values()].filter(
      (page) => page.pantheon === pantheon,
    );
    const tree = familyView(pantheon, pages, {
      model: site,
      state: "draft",
      lang: "en",
      words: loadInterfaceTexts("en").notes,
      images: new Map(),
    });
    // What the tree shows: "parent > child" once each, and unions by place.
    const links: string[] = [];
    const unions = new Set<string>();
    const walk = (place: PlaceView): void => {
      const self = place.person.name;
      const pair = (other: string, status: string): void => {
        unions.add([self, other].sort().join(" + ") + status);
      };
      for (const { person, version } of place.unions)
        pair(person.name, version === null ? "" : " ~");
      for (const { partner, otherVersion } of place.elsewhere)
        pair(partner.name, otherVersion ? " ~" : "");
      for (const { parents } of place.otherParents)
        for (const { name } of parents) links.push(`${name} > ${self} ~`);
      for (const branch of place.branches) {
        for (const item of branch.children) {
          const status = item.cut ? " cut" : item.version === null ? "" : " ~";
          links.push(`${self} > ${item.person.name}${status}`);
          if (branch.partner !== null) {
            links.push(`${branch.partner.name} > ${item.person.name}${status}`);
            pair(branch.partner.name, status);
          }
          if (item.version !== null)
            assert.ok(item.version.source.length > 0, item.person.name);
          if (item.place !== null) walk(item.place);
        }
      }
    };
    tree.roots.forEach(walk);
    // Two people may have one name (the sons of Odin and of Loki, both Vali).
    // In the main version a link is drawn once. Two other versions may share a
    // parent: the Fates are of Night alone, or of Night and Erebus.
    const once = links.filter((link) => !link.endsWith(" ~"));
    assert.equal(new Set(once).size, once.length, pantheon);
    const inWords = [
      ...tree.lines.map((item) => ({ item, status: "" })),
      ...tree.versions.map((item) => ({ item, status: " ~" })),
      ...tree.circles.map(({ line: item }) => ({ item, status: " cut" })),
    ].flatMap(({ item, status }) =>
      item.children.flatMap(({ name, note }) => {
        assert.ok(note !== null, name);
        return item.parents.map((parent) => `${parent} > ${name}${status}`);
      }),
    );
    assert.deepEqual([...inWords].sort(), [...links].sort(), pantheon);
    const words = new Set(inWords);

    // A circle that is cut is one: every step of it is a birth of the main
    // version on some page, and it ends where it began.
    const steps = new Set(
      [
        ...pages.map(({ key, name, relatives }) => ({ key, name, relatives })),
        ...Object.entries(site.people?.people ?? {})
          .filter(([key]) => key.startsWith(`${pantheon}/`))
          .map(([key, { name, relatives }]) => ({ key, name, relatives })),
      ].flatMap(({ name, relatives }) =>
        (relatives ?? [])
          .filter((entry) => !("variant" in entry) || !entry.variant)
          .flatMap((entry) => {
            const [self, other] = [name["en"] ?? "", entry.name["en"] ?? ""];
            if (entry.kind === child.id) return [`${self} > ${other}`];
            return entry.kind === child.inverse ? [`${other} > ${self}`] : [];
          }),
      ),
    );
    const cutLinks = new Set<string>();
    for (const { names, line: item } of tree.circles) {
      assert.equal(names.length, item.parents.length, pantheon);
      names.forEach((circle, index) => {
        assert.ok(circle.length > 2, circle.join(" > "));
        assert.equal(circle[0], circle.at(-1), circle.join(" > "));
        circle.slice(1).forEach((name, at) => {
          const step = `${circle[at] ?? ""} > ${name}`;
          assert.ok(steps.has(step), `${circle.join(" > ")}: ${step}`);
        });
        assert.equal(circle.at(-2), item.parents[index]);
        assert.equal(circle.at(-1), item.children[0]?.name);
        cutLinks.add(circle.slice(-2).join(" > "));
      });
    }

    let told = 0;
    for (const page of pages) {
      const self = page.name["en"] ?? "";
      for (const entry of page.relatives ?? []) {
        const other = entry.name["en"] ?? "";
        // The page of a child settles its parents in the main version: what
        // another page says against that is another version.
        const settled =
          entry.kind === child.id
            ? (
                site.gods.get(refKey(entry.ref, pantheon) ?? "")?.relatives ??
                []
              ).filter(
                (item) =>
                  item.kind === child.inverse && item.variant === undefined,
              )
            : [];
        const status =
          entry.variant === undefined &&
          (settled.length === 0 ||
            settled.some((item) => refKey(item.ref, pantheon) === page.key))
            ? ""
            : " ~";
        const link =
          entry.kind === child.id
            ? `${self} > ${other}`
            : entry.kind === child.inverse
              ? `${other} > ${self}`
              : null;
        if (link !== null) {
          told += 1;
          // A link that would close a circle is cut, and told in words.
          const cut = status === "" && cutLinks.has(link) ? " cut" : "";
          assert.ok(
            words.has(link + status + cut),
            `${page.key}: ${link}${status}`,
          );
        } else if (entry.kind === child.otherParent) {
          told += 1;
          const pair = [self, other].sort().join(" + ");
          assert.ok(unions.has(pair + status), `${page.key}: ${pair}${status}`);
          assert.ok(
            tree.unions.some(
              ({ names, otherVersion, note }) =>
                [...names].sort().join(" + ") === pair &&
                otherVersion === (status !== "") &&
                note !== null,
            ),
            `${page.key}: ${pair}, in words`,
          );
        }
      }
    }
    assert.ok(told > 20, pantheon);
  }
});
