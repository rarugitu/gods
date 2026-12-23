// Every name form of the site shows in the fonts of the site: each character
// of the names, the content and the interface texts has a glyph in a file
// that a `@font-face` rule gives it to, in every family and style a design
// uses. What a browser then draws is tested in tests/browser/design/.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { DESIGNS } from "../../src/lib/design.ts";
import { neededLetters, siteCharacters } from "../site-characters.ts";
import { characters, covered, fontFaces } from "./font-files.ts";

const missing = (have: ReadonlySet<number>, wanted: readonly string[]) =>
  wanted.filter((character) => !have.has(character.codePointAt(0) ?? 0));

test("the texts hold the letters this test is about", () => {
  const wanted = siteCharacters();
  // Were one of the files not read, these would be the first to be missing.
  for (const letter of ["Ζ", "ύ", "ᾍ", "ǫ", "ð", "Þ", "ł", "ż", "„"]) {
    assert.ok(wanted.includes(letter), `"${letter}" is in no text`);
  }
  assert.ok(neededLetters().length > 300);
});

for (const design of DESIGNS) {
  const faces = fontFaces(`src/designs/${design}/fonts.css`);
  const families = new Map<string, typeof faces>();
  for (const face of faces) {
    const name = `${face.family}, ${face.style}`;
    families.set(name, [...(families.get(name) ?? []), face]);
  }

  test(`design ${design} has at most two families`, () => {
    const names = new Set(faces.map((face) => face.family));
    assert.ok(names.size === 1 || names.size === 2);
  });

  for (const [name, group] of families) {
    test(`design ${design}: ${name} shows every character of the site`, () => {
      const have = covered(group);
      assert.deepEqual(missing(have, siteCharacters()), []);
      assert.deepEqual(missing(have, neededLetters()), []);
    });
  }

  test(`design ${design}: each font has its licence beside it`, () => {
    for (const face of faces) {
      const licence = join(dirname(face.file), "OFL.txt");
      assert.ok(existsSync(licence), licence);
      assert.match(
        readFileSync(licence, "utf8"),
        /SIL OPEN FONT LICENSE Version 1\.1/,
      );
    }
  });
}

test("a character without a glyph is found missing", () => {
  const [face] = fontFaces(`src/designs/${DESIGNS[0]}/fonts.css`);
  assert.ok(face !== undefined);
  const have = characters(face.file);
  assert.deepEqual(missing(have, ["Z", "ǫ", "ύ"]), ["ǫ", "ύ"]);
});
