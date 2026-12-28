// The texts whose every character the fonts of the site must show: the name
// map, the name tables of the content guide, the content files and the
// interface texts. Shared by the test of the font files (tests/unit/) and
// the test of what a browser really draws (tests/browser/design/).

import { globSync, readFileSync } from "node:fs";

import { parse } from "yaml";

function nameTables(): string {
  const guide = readFileSync("docs/CONTENT-GUIDE.md", "utf8");
  const start = guide.search(/^## 12\. Names and spellings/m);
  const end = guide.search(/^## 13\. /m);
  if (start < 0 || end < start) {
    throw new Error("docs/CONTENT-GUIDE.md: section 12 is not where it was");
  }
  return guide.slice(start, end);
}

/**
 * The main names and the original forms of the gods of phase 1, as the name
 * tables have them: the headings the pages will carry.
 */
export function mainNames(): { headings: string[]; originals: string[] } {
  const rows = nameTables()
    .split("\n")
    .filter((line) => /^\| `[a-z-]+` \|/.test(line))
    .map((line) => line.split("|").map((cell) => cell.trim()));
  // "Posejdon (Posejdona)" holds the genitive, "Ζεύς (`iliad`)" the source.
  const name = (cell: string | undefined) =>
    (cell ?? "").replace(/ *\(.*$/, "");
  const word = (cell: string | undefined) =>
    (cell ?? "").replace(/[ (].*$/, "");
  return {
    headings: [
      ...new Set(rows.flatMap((cells) => [name(cells[2]), name(cells[3])])),
    ],
    originals: [...new Set(rows.map((cells) => word(cells[4])))],
  };
}

/** Whether some page prints the stored words of a quote as they are. */
function printsStoredText(quote: Record<string, unknown>): boolean {
  const shown = quote["shown"];
  if (typeof shown !== "object" || shown === null) return false;
  return Object.values(shown).some(
    (form: { text?: unknown } | null) => form?.text === undefined,
  );
}

/**
 * The texts of a content file without the stored words of quotes that no page
 * prints: they are evidence only (docs/CONTENT-FORMAT.md, section 5), copied
 * from a scan with its recognition errors. Everything else is kept, whether a
 * page prints it or not.
 */
export function printableText(source: string): string {
  const out: string[] = [];
  const walk = (value: unknown, inQuotes: boolean): void => {
    if (typeof value === "string") out.push(value);
    else if (Array.isArray(value)) {
      for (const item of value) walk(item, inQuotes);
    } else if (typeof value === "object" && value !== null) {
      const entry = value as Record<string, unknown>;
      for (const [key, child] of Object.entries(entry)) {
        if (inQuotes && key === "text" && !printsStoredText(entry)) continue;
        walk(child, key === "quotes");
      }
    }
  };
  walk(parse(source), false);
  return out.join("\n");
}

/**
 * Every printable character of ASCII. Any text and any template may need one,
 * whether a file of today holds it or not. (The one sign beyond them that only
 * a template writes, the arrow of the notes, is drawn in the browser test of
 * the whole page, in the family that prints it.)
 */
const ASCII = String.fromCharCode(
  ...Array.from({ length: 94 }, (_, i) => 33 + i),
);

/** Every character of those texts but white space, and of ASCII, sorted. */
export function siteCharacters(): string[] {
  const text = [
    ASCII,
    nameTables(),
    readFileSync("sources/names/gods.json", "utf8"),
    ...globSync("content/**/*.yaml").map((file) =>
      printableText(readFileSync(file, "utf8")),
    ),
    ...globSync("src/i18n/*.yaml").map((file) => readFileSync(file, "utf8")),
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
    "ÁáÆæǼǽÐðÉéÍíÓóǪǫØøǾǿŒœÖöÚúÝýÞþ" +
    "ĀāĒēĪīŌōŪū" +
    "ĄąĆćĘęŁłŃńÓóŚśŹźŻż" +
    "ȦȧḤḥṬṭ";
  return [...greek, ...new Set(latin)];
}
