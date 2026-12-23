// The texts whose every character the fonts of the site must show: the name
// map, the name tables of the content guide, the content files and the
// interface texts. Shared by the test of the font files (tests/unit/) and
// the test of what a browser really draws (tests/browser/design/).

import { globSync, readFileSync } from "node:fs";

function nameTables(): string {
  const guide = readFileSync("docs/CONTENT-GUIDE.md", "utf8");
  const start = guide.search(/^## 12\. Names and spellings/m);
  const end = guide.search(/^## 13\. /m);
  if (start < 0 || end < start) {
    throw new Error("docs/CONTENT-GUIDE.md: section 12 is not where it was");
  }
  return guide.slice(start, end);
}

/** Every character of those texts but white space, sorted. */
export function siteCharacters(): string[] {
  const text = [
    nameTables(),
    readFileSync("sources/names/gods.json", "utf8"),
    ...globSync(["content/**/*.yaml", "src/i18n/*.yaml"]).map((file) =>
      readFileSync(file, "utf8"),
    ),
  ].join("");
  // Composed, as a browser composes a letter and its accent before it looks
  // for a glyph, and as they are written.
  return [...new Set([...text, ...text.normalize("NFC")])]
    .filter((character) => /\S/.test(character))
    .sort();
}

/**
 * Letters the three languages of the names can need though no text has them
 * yet: the vowels of polytonic Greek, Old Norse, Latin with macrons, Polish.
 */
export function neededLetters(): string[] {
  const greek: string[] = [];
  for (let code = 0x0386; code <= 0x1fff; code += 1) {
    if (code === 0x03d0) code = 0x1f00;
    const letter = String.fromCodePoint(code);
    if (/\p{L}/u.test(letter)) greek.push(letter);
  }
  const latin =
    "ÁáÆæǼǽÐðÉéÍíÓóǪǫØøǾǿŒœÖöÚúÝýÞþ" + "ĀāĒēĪīŌōŪū" + "ĄąĆćĘęŁłŃńÓóŚśŹźŻż";
  return [...greek, ...new Set(latin)];
}
