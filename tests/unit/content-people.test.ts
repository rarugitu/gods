// The people without a page (content/data/people.yaml) and `otherParent`
// (docs/CONTENT-FORMAT.md, sections 2 and 6), on the invented family of
// tests/unit/fixtures/content-rules/family laid over the sample.

import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  PEOPLE_KEY,
  allFiles,
  checkFingerprint,
  citables,
  docByKey,
  fingerprint,
  formatProblem,
  loadContent,
  pathOf,
  personOf,
  resolveRef,
} from "../../tools/lib/content.ts";
import type { ContentModel } from "../../tools/lib/content.ts";

const SAMPLE = fileURLToPath(
  new URL("./fixtures/content/sample", import.meta.url),
);
const FAMILY = fileURLToPath(
  new URL("./fixtures/content-rules/family", import.meta.url),
);
const PEOPLE = "content/data/people.yaml";
const GENITOR = "content/gods/testian/genitor.yaml";

const temporary: string[] = [];
after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

/** The family, with one piece of one file replaced. */
function family(file?: string, from = "", to = ""): ContentModel {
  const root = mkdtempSync(join(tmpdir(), "content-people-test-"));
  temporary.push(root);
  cpSync(SAMPLE, root, { recursive: true });
  cpSync(FAMILY, root, { recursive: true });
  if (file !== undefined) {
    const path = join(root, file);
    const text = readFileSync(path, "utf8");
    assert.equal(text.split(from).length, 2, `one ${JSON.stringify(from)}`);
    writeFileSync(
      path,
      text.replace(from, () => to),
    );
  }
  return loadContent(root);
}

function problems(file: string, from: string, to: string): string[] {
  return family(file, from, to).problems.map(formatProblem);
}

const RELATION = `    relatives:
      - id: solus-parent
        kind: parent
        name: { en: Altera, pl: Altera }
        ref: testian/altera
        cites:
          - source: testament
            work: trials
            passage: "1"
            volume: testament-1
            pages: [1]
`;
const SOLUS = "    name: { en: Solus, pl: Solus }\n";

test("a person without a page is known by the key the page would have", () => {
  const model = family();
  assert.deepEqual(model.problems, []);
  assert.equal(personOf(model, "testian/solus")?.name["en"], "Solus");
  assert.equal(personOf(model, "testian/nobody"), undefined);
  assert.equal(personOf(model, "constructor"), undefined);
  // No mistyped reference, and still no link.
  assert.deepEqual(
    model.pending.filter((item) => item.target === "testian/solus"),
    [],
  );
  assert.equal(
    resolveRef(model, "solus", { lang: "en", pantheon: "testian" }),
    null,
  );
});

test("the list is a file like the others: checked and approved, with no address", () => {
  const model = family(PEOPLE, SOLUS, SOLUS + RELATION);
  assert.deepEqual(model.problems, []);
  const list = docByKey(model, PEOPLE_KEY);
  assert.ok(list !== undefined);
  assert.ok(allFiles(model).includes(list));
  assert.equal(pathOf(list, "en"), null);
  assert.deepEqual(
    citables(list).map((item) => [item.ref, item.where]),
    [["solus-parent", "person:testian/solus"]],
  );
  assert.notEqual(
    fingerprint(list, "en"),
    fingerprint(family().people ?? list, "en"),
  );
});

test("a content without the list has none", () => {
  const model = loadContent(SAMPLE);
  assert.equal(model.people, null);
  assert.equal(docByKey(model, PEOPLE_KEY), undefined);
});

test("faults of the list are reported", () => {
  const cases: [string, string, RegExp][] = [
    ["  testian/solus:\n", "  nowhere/solus:\n", /unknown pantheon "nowhere"/],
    [
      "  testian/solus:\n",
      "  solus:\n",
      /people\.solus: Invalid key in record/,
    ],
    [
      "  testian/solus:\n",
      "  testian/testia:\n",
      /"testian\/testia" has a page: take the entry out of this list$/,
    ],
    [SOLUS, "    name: { en: Solus }\n", /no text in "pl"/],
    [
      SOLUS,
      SOLUS + RELATION.replace("        ref: testian/altera\n", ""),
      /a relation of this list needs a "ref"$/,
    ],
    [
      SOLUS,
      SOLUS + RELATION.replace("kind: parent", "kind: friend"),
      /unknown kind of relation "friend"/,
    ],
    [
      SOLUS,
      SOLUS + RELATION.replace("en: Altera,", "en: Altra,"),
      /named "Altra", but "testian\/altera" has the name "Altera"/,
    ],
  ];
  for (const [from, to, expected] of cases) {
    const found = problems(PEOPLE, from, to);
    assert.ok(
      found.some((line) => expected.test(line)),
      `${String(expected)} in:\n${found.join("\n")}`,
    );
  }
  assert.ok(
    problems(GENITOR, "en: Solus,", "en: Sola,").some((line) =>
      /named "Sola", but "solus" has the name "Solus" in "en"/.test(line),
    ),
  );
});

test("otherParent names a union of the file, or none, or unknown", () => {
  const swap = (to: string): string[] =>
    problems(GENITOR, "otherParent: none", to);
  assert.deepEqual(swap("otherParent: unknown"), []);
  assert.deepEqual(swap("otherParent: union"), []);
  assert.match(
    swap("otherParent: kid").join("\n"),
    /otherParent: "kid" is not a relative of the kind "consort" in this file; expected its id, or none or unknown$/,
  );
  assert.match(
    problems(
      GENITOR,
      "    ref: genitrix\n",
      "    ref: genitrix\n    otherParent: none\n",
    ).join("\n"),
    /a relative of the kind "consort" takes no "otherParent": it belongs to child$/,
  );
  assert.match(
    problems(GENITOR, "  - id: lone\n", "  - id: none\n").join("\n"),
    /"none" is a value of "otherParent" and cannot be the id of a relative$/,
  );
});

test("a verdict and an approval cover otherParent, and stand where there is none", () => {
  const before = family();
  const after = family(GENITOR, "otherParent: none", "otherParent: unknown");
  const prints = (model: ContentModel): string[] => {
    const page = model.gods.get("testian/genitor");
    assert.ok(page !== undefined);
    return [
      fingerprint(page, "en"),
      ...citables(page)
        .filter((item) => item.kind === "relative")
        .map((item) => checkFingerprint(item, "en")),
    ];
  };
  const [page, union, kid, lone] = prints(before);
  const [page2, union2, kid2, lone2] = prints(after);
  assert.notEqual(page, page2);
  assert.notEqual(lone, lone2);
  assert.deepEqual([union, kid], [union2, kid2]);
});

test("a verdict falls when the relation is about someone else", () => {
  const print = (model: ContentModel, key: string, ref: string): string => {
    const doc = docByKey(model, key);
    const item = doc && citables(doc).find((citable) => citable.ref === ref);
    assert.ok(item !== undefined);
    return checkFingerprint(item, "en");
  };
  // The same entry under another person of the list.
  const altera = "    name: { en: Altera, pl: Altera }\n";
  assert.notEqual(
    print(family(PEOPLE, SOLUS, SOLUS + RELATION), PEOPLE_KEY, "solus-parent"),
    print(
      family(PEOPLE, altera, altera + RELATION),
      PEOPLE_KEY,
      "solus-parent",
    ),
  );
  // The union the child names is with another.
  const key = "testian/genitor";
  assert.notEqual(
    print(family(), key, "kid"),
    print(
      family(GENITOR, "    ref: genitrix\n", "    ref: altera\n"),
      key,
      "kid",
    ),
  );
  // The reason for a one-sided relation is part of what is judged.
  assert.notEqual(
    print(family(), key, "lone"),
    print(
      family(
        GENITOR,
        "otherParent: none\n",
        "otherParent: none\n    oneSided: Why.\n",
      ),
      key,
      "lone",
    ),
  );
});

test("the stamp covers who a person of the list is, in the default language", () => {
  const before = family().people;
  const after = family(
    PEOPLE,
    SOLUS,
    `${SOLUS}    distinct: A river.\n`,
  ).people;
  assert.ok(before !== null && after !== null);
  assert.notEqual(fingerprint(before, "en"), fingerprint(after, "en"));
  assert.equal(fingerprint(before, "pl"), fingerprint(after, "pl"));
});
