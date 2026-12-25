// Every name form of the site shows in the fonts of the site: each character
// of the names, the content and the interface texts has a glyph in a file
// that a `@font-face` rule gives it to, in every family and style the site
// uses. What a browser then draws is tested in tests/browser/design/.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";

import {
  neededLetters,
  printableText,
  siteCharacters,
} from "../site-characters.ts";
import { characters, covered, fontFaces } from "./font-files.ts";

const faces = fontFaces("src/styles/fonts.css");

const missing = (have: ReadonlySet<number>, wanted: readonly string[]) =>
  wanted.filter((character) => !have.has(character.codePointAt(0) ?? 0));

test("the texts hold the letters this test is about", () => {
  const wanted = siteCharacters();
  // Were one of the files not read, these would be the first to be missing.
  for (const letter of ["Ζ", "ύ", "ᾍ", "ǫ", "ð", "Þ", "ł", "ż", "„"]) {
    assert.ok(wanted.includes(letter), `"${letter}" is in no text`);
  }
  // No text of today has these; the next one may.
  for (const letter of ["&", "Q", "X"]) assert.ok(wanted.includes(letter));
  assert.ok(neededLetters().length > 300);
});

/**
 * What the styles set text in: a list of families of which a browser takes, for
 * each letter, the first that has it. The letters of the text are in two.
 */
const stacks = [
  ...readFileSync("src/styles/tokens.css", "utf8").matchAll(
    /--font-(\w+):([^;]+);/g,
  ),
].map(([, name = "", list = ""]) => ({
  name,
  own: list
    .split(",")
    .map((family) => family.trim().replaceAll('"', ""))
    .filter((family) => faces.some((face) => face.family === family)),
}));

const families = new Map<string, typeof faces>();
for (const { name, own } of stacks) {
  for (const face of faces.filter((item) => own.includes(item.family))) {
    const key = `${name}, ${face.style}`;
    families.set(key, [...(families.get(key) ?? []), face]);
  }
}

test("text is set in two designs at most, and every font belongs to one", () => {
  assert.deepEqual(
    stacks.map(({ name }) => name),
    ["heading", "body"],
  );
  assert.deepEqual(
    new Set(stacks.flatMap(({ own }) => own)),
    new Set(faces.map((face) => face.family)),
  );
  assert.deepEqual([...families.keys()].sort(), [
    "body, italic",
    "body, normal",
    "heading, normal",
  ]);
});

test("the letters of the site's languages do not need the large files", () => {
  for (const face of faces.filter(({ file }) => /latin-ext/.test(file))) {
    for (const letter of neededLetters()) {
      const code = letter.codePointAt(0) ?? 0;
      assert.ok(
        !face.ranges?.some(([first, last]) => code >= first && code <= last),
        `"${letter}" loads ${face.file}`,
      );
    }
  }
});

test("a font cut out of Source Sans 3 does not bear its name", () => {
  // The licence reserves "Source". The names are in the table "name", which
  // WOFF2 packs; the family of the style sheet is what this can see.
  const letters = faces.filter(({ file }) => file.includes("numina-letters"));
  assert.equal(letters.length, 2);
  for (const face of letters) assert.doesNotMatch(face.family, /Source/i);
});

for (const [name, group] of families) {
  test(`${name} shows every character of the site`, () => {
    const have = covered(group);
    assert.deepEqual(missing(have, siteCharacters()), []);
    assert.deepEqual(missing(have, neededLetters()), []);
  });
}

test("each font has its licence beside it, and the site publishes it", () => {
  for (const face of faces) {
    const licence = join(dirname(face.file), "OFL.txt");
    assert.ok(existsSync(licence), licence);
    assert.match(
      readFileSync(licence, "utf8"),
      /SIL OPEN FONT LICENSE Version 1\.1/,
    );
    const family = basename(dirname(face.file));
    assert.equal(
      readFileSync(join("public/fonts", family, "OFL.txt"), "utf8"),
      readFileSync(licence, "utf8"),
    );
  }
});

test("a character without a glyph is found missing", () => {
  const [face] = faces;
  assert.ok(face !== undefined);
  const have = characters(face.file);
  assert.deepEqual(missing(have, ["Z", "ǫ", "ύ"]), ["ǫ", "ύ"]);
});

test("the fonts answer for all a page can print, not for a quote that is evidence only", () => {
  const claim = (quote: string) => `
claims:
  - id: g1
    text: { en: "Sentence \u01ea" }
    cites:
      - passage: "p. \u2160"
        quotes:
          - ${quote}
`;
  const evidence = printableText(claim('{ text: "G\u0364tter", page: 1 }'));
  assert.doesNotMatch(evidence, /\u0364/);
  assert.match(evidence, /Sentence \u01ea/);
  assert.match(evidence, /p\. \u2160/);
  // Printed as stored: the scan's characters count.
  assert.match(
    printableText(claim('{ text: "G\u0364tter", shown: { en: {} } }')),
    /\u0364/,
  );
  // Printed in other words: those count, the stored ones do not.
  const corrected = printableText(
    claim('{ text: "G\u0364tter", shown: { en: { text: "G\u00f6tter" } } }'),
  );
  assert.match(corrected, /G\u00f6tter/);
  assert.doesNotMatch(corrected, /\u0364/);
  // One language as stored is enough.
  assert.match(
    printableText(
      claim('{ text: "G\u0364tter", shown: { en: { text: "x" }, pl: {} } }'),
    ),
    /\u0364/,
  );
});
