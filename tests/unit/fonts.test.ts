// Every name form of the site shows in the fonts of the site: each character
// of the names, the content and the interface texts has a glyph in a file
// that a `@font-face` rule gives it to, in every family and style a design
// uses. What a browser then draws is tested in tests/browser/design/.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { DESIGNS } from "../../src/lib/design.ts";
import {
  neededLetters,
  printableText,
  siteCharacters,
} from "../site-characters.ts";
import { characters, covered, fontFaces } from "./font-files.ts";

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
