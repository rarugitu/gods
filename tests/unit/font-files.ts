// Reads which characters a WOFF2 font file has a glyph for, and which file
// an `@font-face` rule gives to which characters. For the test of the fonts
// (fonts.test.ts), with nothing but Node: WOFF2 is a list of tables packed
// with Brotli, and the table of characters ("cmap") is stored as it is.
//
//   WOFF2   https://www.w3.org/TR/WOFF2/
//   cmap    https://learn.microsoft.com/typography/opentype/spec/cmap

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { brotliDecompressSync } from "node:zlib";

/** The numbers of the known tables this reader must tell apart. */
const TAG_CMAP = 0;
const TAG_GLYF = 10;
const TAG_LOCA = 11;
const TAG_OTHER = 63;

/** The code points a WOFF2 file has a glyph for. */
export function characters(path: string): Set<number> {
  const file = readFileSync(path);
  if (file.toString("latin1", 0, 4) !== "wOF2") {
    throw new Error(`${path} is not a WOFF2 file`);
  }
  let at = 48;
  const base128 = (): number => {
    let value = 0;
    for (;;) {
      const byte = file.readUInt8(at++);
      value = value * 128 + (byte & 0x7f);
      if ((byte & 0x80) === 0) return value;
    }
  };
  let offset = 0;
  let cmap: { start: number; length: number } | undefined;
  for (let left = file.readUInt16BE(12); left > 0; left -= 1) {
    const flags = file.readUInt8(at++);
    const known = flags & 0x3f;
    let isCmap = known === TAG_CMAP;
    if (known === TAG_OTHER) {
      isCmap = file.toString("latin1", at, at + 4) === "cmap";
      at += 4;
    }
    const original = base128();
    // Only "glyf" and "loca" use version 0 for a changed table.
    const version = flags >> 6;
    const changed =
      known === TAG_GLYF || known === TAG_LOCA ? version === 0 : version !== 0;
    const length = changed ? base128() : original;
    if (isCmap) cmap = { start: offset, length };
    offset += length;
  }
  if (cmap === undefined) throw new Error(`${path} has no table of characters`);
  const packed = file.subarray(at, at + file.readUInt32BE(20));
  const table = brotliDecompressSync(packed).subarray(
    cmap.start,
    cmap.start + cmap.length,
  );
  return codePoints(table);
}

function codePoints(cmap: Buffer): Set<number> {
  const found = new Set<number>();
  for (let index = 0; index < cmap.readUInt16BE(2); index += 1) {
    const start = cmap.readUInt32BE(4 + index * 8 + 4);
    const format = cmap.readUInt16BE(start);
    if (format === 12) {
      for (let group = 0; group < cmap.readUInt32BE(start + 12); group += 1) {
        const entry = start + 16 + group * 12;
        const first = cmap.readUInt32BE(entry);
        const glyph = cmap.readUInt32BE(entry + 8);
        for (let code = first; code <= cmap.readUInt32BE(entry + 4); code++) {
          if (glyph + code - first !== 0) found.add(code);
        }
      }
    } else if (format === 4) {
      const size = cmap.readUInt16BE(start + 6);
      const ends = start + 14;
      const starts = ends + size + 2;
      for (let segment = 0; segment < size; segment += 2) {
        const first = cmap.readUInt16BE(starts + segment);
        const last = cmap.readUInt16BE(ends + segment);
        const delta = cmap.readUInt16BE(starts + size + segment);
        const rangeAt = starts + size * 2 + segment;
        const range = cmap.readUInt16BE(rangeAt);
        for (let code = first; code <= last && code !== 0xffff; code += 1) {
          let glyph = code;
          if (range !== 0) {
            glyph = cmap.readUInt16BE(rangeAt + range + (code - first) * 2);
            if (glyph === 0) continue;
          }
          if (((glyph + delta) & 0xffff) !== 0) found.add(code);
        }
      }
    }
  }
  return found;
}

export interface FontFace {
  readonly family: string;
  readonly style: string;
  readonly file: string;
  /** The code points the rule gives to the file; null for all. */
  readonly ranges: readonly (readonly [number, number])[] | null;
}

/** The `@font-face` rules of a style sheet. */
export function fontFaces(sheet: string): FontFace[] {
  const css = readFileSync(sheet, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((rule) => {
    const body = rule[1] ?? "";
    const value = (name: string): string | undefined =>
      new RegExp(`(?:^|;)\\s*${name}\\s*:([^;]+)`).exec(body)?.[1]?.trim();
    const family = value("font-family")?.replaceAll('"', "");
    const url = /url\("([^"]+)"\)/.exec(value("src") ?? "")?.[1];
    if (family === undefined || url === undefined) {
      throw new Error(`${sheet}: a @font-face rule without a family or a file`);
    }
    const ranges = value("unicode-range")
      ?.split(",")
      .map((part): [number, number] => {
        const range = /^U\+([0-9A-F]+)(?:-([0-9A-F]+))?$/i.exec(part.trim());
        if (range === null) throw new Error(`${sheet}: cannot read "${part}"`);
        const first = Number.parseInt(range[1] ?? "", 16);
        return [first, Number.parseInt(range[2] ?? range[1] ?? "", 16)];
      });
    return {
      family,
      style: value("font-style") ?? "normal",
      file: join(dirname(sheet), url),
      ranges: ranges ?? null,
    };
  });
}

/** The code points a family shows in one style, through its rules and files. */
export function covered(faces: readonly FontFace[]): Set<number> {
  const found = new Set<number>();
  for (const face of faces) {
    for (const code of characters(face.file)) {
      if (
        face.ranges === null ||
        face.ranges.some(([first, last]) => code >= first && code <= last)
      ) {
        found.add(code);
      }
    }
  }
  return found;
}
