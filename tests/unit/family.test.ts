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
    ({ child, parents, version, alone }) =>
      `${parents.map(short).sort().join("+")}${alone ? " alone" : ""} > ${short(child)}${version === null ? "" : " ~"}`,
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
    const other = branch.partner?.name ?? (branch.alone ? "alone" : "?");
    return `${other}: ${children.join(", ")}`;
  });
  return `${place.person.name}${branches.length === 0 ? "" : ` (${branches.join("; ")})`}`;
}

test("a birth told on three pages is one birth, and a version is its own", () => {
  const pages = ["genitor", "genitrix", "natus"].map(pageOf);
  const family = familyOf(model, "testian", pages);
  assert.deepEqual(birthsOf(family), [
    "genitor+genitrix > natus",
    "genitor alone > solus",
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
    "elder (?: father (mother: kid))",
    "mother (alone: lone)",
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
  assert.deepEqual(tree.roots.map(line), ["a (?: b (?: ~ c), c)"]);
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
