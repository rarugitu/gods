// The layout of a volume whose text is a row of pieces that the profile
// names one by one: the poems of the Poetic Edda, the parts of the Younger
// Edda, the books of Saxo, the sagas of the Heimskringla. Each piece is one
// part of the index; a numbering mode gives its pages their numbers.
//
// Nothing is searched for. The profile says where each piece stands, and
// the layout checks what it can: the heading of the piece is on its first
// page, the pieces follow one another, and the numbers end where the
// profile says they end.
//
// Keys of the "text" block:
//   numbers      the numbering mode of the pieces that name none
//   translator   who translated the pieces (a key of "people"), optional
//   intro        {"title", "by"}: the introductory note before a piece.
//                {title} in the title is the title of the piece. Optional.
//   footnotes    {"title", "by"}: the notes at the foot of the pages of a
//                piece; they share the pages with the text. Optional.
//   headWithin   in how many lines from the top of its first page the "head"
//                of a piece must stand; default 6. More where the notes of
//                the margin are recognised before the heading.
//   pieces       the list, in page order. Each:
//     id         the id of the part
//     work       the work of the source's scheme, where it has several
//     division   the levels above the last one ([2]: book 2), optional
//     title      the heading, as the book prints it
//     pages      [first, last] scan page of the piece, its note included
//     head       a word of the heading; must stand at the top of the first
//                page. Optional.
//     intro      [first, last] scan page of the introductory note, optional
//     text       the first scan page with text of the work; without it, the
//                page after the introductory note, or the first page
//     numbers    the numbering mode of this piece, if not the block's
//     last       the last number of the piece; the build fails if the
//                numbering ends elsewhere. Optional.
//   and the keys of the numbering modes that are used.
//
// Parts made: <id> (text), <id>-introduction and <id>-notes (notes).

import { PassagesError } from "../passages.ts";
import type { IndexPart } from "../passages.ts";
import { headOfPageHas } from "../passages-pages.ts";
import type { Layout, Raw, ReadNumbering } from "./types.ts";

const KEYS = [
  "source",
  "layout",
  "numbers",
  "translator",
  "intro",
  "footnotes",
  "headWithin",
  "pieces",
];

const PIECE_KEYS = [
  "id",
  "work",
  "division",
  "title",
  "pages",
  "head",
  "intro",
  "text",
  "numbers",
  "last",
];

interface Titled {
  title: string;
  by?: string;
}

interface Piece {
  id: string;
  work?: string;
  division?: number[];
  title: string;
  pages: [number, number];
  head?: string;
  intro?: [number, number];
  text: number;
  numbers: string;
  last?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function whole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function pair(value: unknown): value is [number, number] {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [first, last]: unknown[] = value;
  return whole(first) && whole(last) && first <= last;
}

function readTitled(raw: Raw, key: string, at: string): Titled | undefined {
  const field = raw[key];
  if (field === undefined) return undefined;
  if (
    !isRecord(field) ||
    typeof field["title"] !== "string" ||
    field["title"] === "" ||
    (field["by"] !== undefined && typeof field["by"] !== "string")
  ) {
    throw new PassagesError(`${at}: "${key}" must be {"title", "by"}`);
  }
  return {
    title: field["title"],
    ...(typeof field["by"] === "string" ? { by: field["by"] } : {}),
  };
}

function readPiece(value: unknown, at: string, defaultNumbers: unknown): Piece {
  if (!isRecord(value) || typeof value["id"] !== "string") {
    throw new PassagesError(`${at}: every piece needs an "id"`);
  }
  const where = `${at}, piece "${value["id"]}"`;
  const unknown = Object.keys(value).filter((key) => !PIECE_KEYS.includes(key));
  if (unknown.length > 0) {
    throw new PassagesError(`${where}: unknown keys: ${unknown.join(", ")}`);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value["id"])) {
    throw new PassagesError(
      `${where}: the id must be small letters, digits and hyphens`,
    );
  }
  if (typeof value["title"] !== "string" || value["title"] === "") {
    throw new PassagesError(`${where}: "title" is missing`);
  }
  if (!pair(value["pages"])) {
    throw new PassagesError(`${where}: "pages" must be [first, last]`);
  }
  const pages = value["pages"];
  const numbers = value["numbers"] ?? defaultNumbers;
  if (typeof numbers !== "string") {
    throw new PassagesError(
      `${where}: no numbering mode: give "numbers" in the piece or in the block`,
    );
  }
  const inside = (page: number): boolean =>
    page >= pages[0] && page <= pages[1];
  const piece: Piece = {
    id: value["id"],
    title: value["title"],
    pages,
    text: pages[0],
    numbers,
  };
  const intro = value["intro"];
  if (intro !== undefined) {
    if (!pair(intro) || intro[0] !== pages[0] || !inside(intro[1])) {
      throw new PassagesError(
        `${where}: "intro" must be [first, last] scan page, from the first page of the piece`,
      );
    }
    piece.intro = intro;
    piece.text = Math.min(intro[1] + 1, pages[1]);
  }
  const text = value["text"];
  if (text !== undefined) {
    if (!whole(text) || !inside(text)) {
      throw new PassagesError(
        `${where}: "text" must be a scan page of the piece`,
      );
    }
    piece.text = text;
  }
  if (piece.intro !== undefined && piece.text < piece.intro[1]) {
    throw new PassagesError(
      `${where}: the text starts on scan page ${piece.text}, before the introductory note ends`,
    );
  }
  const work = value["work"];
  if (work !== undefined) {
    if (typeof work !== "string" || work === "") {
      throw new PassagesError(`${where}: "work" must be the id of a work`);
    }
    piece.work = work;
  }
  const division = value["division"];
  if (division !== undefined) {
    if (!Array.isArray(division) || !division.every(whole)) {
      throw new PassagesError(`${where}: "division" must be a list of numbers`);
    }
    piece.division = division as number[];
  }
  const head = value["head"];
  if (head !== undefined) {
    if (typeof head !== "string" || head === "") {
      throw new PassagesError(`${where}: "head" must be text`);
    }
    piece.head = head;
  }
  const last = value["last"];
  if (last !== undefined) {
    if (!whole(last) || last < 1) {
      throw new PassagesError(`${where}: "last" must be a number from 1`);
    }
    piece.last = last;
  }
  return piece;
}

export const norsePiecesLayout: Layout = {
  name: "norse-pieces",
  read(raw, at, modes) {
    const list = raw["pieces"];
    if (!Array.isArray(list) || list.length === 0) {
      throw new PassagesError(`${at}: "text" needs a list of "pieces"`);
    }
    const pieces = list.map((value) => readPiece(value, at, raw["numbers"]));
    const ids = new Set<string>();
    pieces.forEach((piece, n) => {
      if (ids.has(piece.id)) {
        throw new PassagesError(`${at}: two pieces have the id "${piece.id}"`);
      }
      ids.add(piece.id);
      const before = pieces[n - 1];
      if (before !== undefined && piece.pages[0] < before.pages[1]) {
        throw new PassagesError(
          `${at}: piece "${piece.id}" starts on scan page ${piece.pages[0]}, before piece "${before.id}" ends (${before.pages[1]}); the pieces must be in page order`,
        );
      }
    });
    const translator = raw["translator"];
    if (translator !== undefined && typeof translator !== "string") {
      throw new PassagesError(`${at}: "translator" must be a key of "people"`);
    }
    const headWithin = raw["headWithin"] ?? 6;
    if (
      typeof headWithin !== "number" ||
      !Number.isInteger(headWithin) ||
      headWithin < 1
    ) {
      throw new PassagesError(`${at}: "headWithin" must be a number from 1`);
    }
    const intro = readTitled(raw, "intro", at);
    const footnotes = readTitled(raw, "footnotes", at);
    if (intro === undefined && pieces.some((p) => p.intro !== undefined)) {
      throw new PassagesError(
        `${at}: a piece has an "intro", so the block needs "intro": {"title"}`,
      );
    }

    const names = [...new Set(pieces.map((piece) => piece.numbers))];
    const known = new Set(KEYS);
    for (const name of names) {
      for (const key of modes.numbering(name, at).keys) known.add(key);
    }
    const unknown = Object.keys(raw).filter((key) => !known.has(key));
    if (unknown.length > 0) {
      throw new PassagesError(
        `${at}: "text" has keys that neither the layout "norse-pieces" nor the numbers ${names.map((n) => `"${n}"`).join(", ")} know: ${unknown.join(", ")}`,
      );
    }
    const numbering = new Map<string, ReadNumbering>(
      names.map((name) => [
        name,
        modes.numbering(name, at).read(raw, at, modes),
      ]),
    );
    const titleOf = (template: string, piece: Piece): string =>
      template.replaceAll("{title}", piece.title);

    return {
      build(context, source) {
        const id = context.volume;
        const parts: IndexPart[] = [];
        pieces.forEach((piece, n) => {
          if (piece.pages[1] >= context.pages.length) {
            throw new PassagesError(
              `${id}: piece "${piece.id}" names scan page ${piece.pages[1]}, which does not exist`,
            );
          }
          if (piece.head !== undefined) {
            const first = context.facts.get(piece.pages[0]);
            if (
              first === undefined ||
              !headOfPageHas(first, piece.head, headWithin)
            ) {
              throw new PassagesError(
                `${id}: piece "${piece.id}" should open on scan page ${piece.pages[0]} with the heading "${piece.head}", which is not in the stored text of that page`,
              );
            }
          }
          if (piece.intro !== undefined && intro !== undefined) {
            parts.push({
              id: `${piece.id}-introduction`,
              kind: "notes",
              title: titleOf(intro.title, piece),
              pages: piece.intro,
              role: "introduction",
              ...(intro.by === undefined ? {} : { by: intro.by }),
            });
          }
          const pages: number[] = [];
          for (let page = piece.text; page <= piece.pages[1]; page++)
            pages.push(page);
          const numbered = numbering.get(piece.numbers)?.number({
            context,
            division: n + 1,
            side: "translation",
            pages,
            label: piece.title,
          });
          if (numbered === undefined) return;
          const final = numbered.spans[numbered.spans.length - 1];
          if (final === undefined) {
            throw new PassagesError(
              `${id}: piece "${piece.id}": no text was found on scan pages ${piece.text}–${piece.pages[1]}`,
            );
          }
          const end = final[final.length - 1];
          if (piece.last !== undefined && end !== piece.last) {
            throw new PassagesError(
              `${id}: piece "${piece.id}" should end at number ${piece.last}, but the numbering of scan pages ${piece.text}–${piece.pages[1]} ends at ${end ?? "?"}. Look at the build report of the piece and at the pages where numbers were not read`,
            );
          }
          parts.push({
            id: piece.id,
            kind: "text",
            title: piece.title,
            pages: [piece.text, piece.pages[1]],
            source,
            ...(piece.work === undefined ? {} : { work: piece.work }),
            ...(piece.division === undefined
              ? {}
              : { division: piece.division }),
            side: "translation",
            ...(translator === undefined ? {} : { translator }),
            spans: numbered.spans,
            ...(numbered.counted === undefined
              ? {}
              : { counted: numbered.counted }),
            ...(numbered.estimated === undefined
              ? {}
              : { estimated: numbered.estimated }),
            ...(numbered.maxError === undefined
              ? {}
              : { maxError: numbered.maxError }),
            ...(numbered.breaks === undefined
              ? {}
              : { breaks: numbered.breaks }),
          });
          if (footnotes !== undefined) {
            parts.push({
              id: `${piece.id}-notes`,
              kind: "notes",
              title: titleOf(footnotes.title, piece),
              pages: [piece.text, piece.pages[1]],
              role: "notes",
              ...(footnotes.by === undefined ? {} : { by: footnotes.by }),
            });
          }
        });
        return parts;
      },
    };
  },
};
