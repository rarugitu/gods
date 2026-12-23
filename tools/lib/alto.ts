// ALTO: the recognised text of one scan page with its layout, as Polona
// delivers it (one XML file per page, written by ABBYY FineReader).

import { SOFT_BREAK } from "./text.ts";
import { walkXml } from "./xml.ts";

export interface AltoPage {
  /** The page text: one line per printed line, an empty line between blocks. */
  text: string;
  /** Name of the image file the page was recognised from, if recorded. */
  sourceImage: string | null;
  /** True if the blocks were put into top-to-bottom order (see below). */
  reordered: boolean;
}

interface Block {
  lines: string[];
  left: number;
  top: number;
  width: number;
  height: number;
  /** False if the file gives no position for the block. */
  placed: boolean;
}

/** Part of the smaller block's height that the two blocks share. */
function verticalOverlap(a: Block, b: Block): number {
  const shared =
    Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  const smaller = Math.min(a.height, b.height);
  return smaller <= 0 ? 0 : shared / smaller;
}

function sideBySide(a: Block, b: Block): boolean {
  const apart = a.left + a.width <= b.left || b.left + b.width <= a.left;
  return apart && verticalOverlap(a, b) > 0.5;
}

/** Blocks with at least this many lines count as columns of text. */
const COLUMN_LINES = 3;

/**
 * Puts the text blocks of a page into reading order.
 *
 * The recognition software does not always list the blocks of a page from
 * top to bottom: now and then the last lines of a page come first. On a
 * page with one column of text the order is plain from the positions, so
 * there the blocks are sorted from top to bottom by their vertical centres,
 * and blocks on the same line (a page heading and the page number) from left
 * to right.
 *
 * A page counts as having more than one column when two blocks of
 * `COLUMN_LINES` or more lines stand side by side. Such a page keeps the
 * order of the file, and so does a page with a block that has no position.
 */
export function readingOrder<T extends Block>(blocks: readonly T[]): T[] {
  if (blocks.some((b) => !b.placed)) return [...blocks];
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i];
      const b = blocks[j];
      if (a === undefined || b === undefined) continue;
      if (
        a.lines.length >= COLUMN_LINES &&
        b.lines.length >= COLUMN_LINES &&
        sideBySide(a, b)
      ) {
        return [...blocks];
      }
    }
  }
  const centre = (block: Block): number => block.top + block.height / 2;
  const sameLine = (a: Block, b: Block): boolean =>
    Math.abs(centre(a) - centre(b)) < Math.min(a.height, b.height) / 2;
  const byCentre = blocks
    .map((block, position) => ({ block, position }))
    .sort(
      (a, b) => centre(a.block) - centre(b.block) || a.position - b.position,
    );
  const rows: { block: T; position: number }[][] = [];
  for (const item of byCentre) {
    const row = rows[rows.length - 1];
    const first = row?.[0];
    if (
      row !== undefined &&
      first !== undefined &&
      sameLine(first.block, item.block)
    ) {
      row.push(item);
    } else {
      rows.push([item]);
    }
  }
  return rows.flatMap((row) =>
    row
      .sort((a, b) => a.block.left - b.block.left || a.position - b.position)
      .map((item) => item.block),
  );
}

function number(value: string | undefined): number {
  return value === undefined || value === "" ? Number.NaN : Number(value);
}

/**
 * Turns one ALTO page into text.
 *
 * - Each `TextLine` becomes a line: its `String` contents in order, a space
 *   for each `SP`.
 * - `HYP` (the hyphen of a word broken at the line end) becomes `¬`, whatever
 *   character the file gives for it, so that it stays visible and distinct
 *   from a hyphen that the recognition read as part of the text.
 * - Text blocks are separated by an empty line and stand in reading order
 *   (see `readingOrder`). The words and lines inside a block are never
 *   reordered.
 */
export function altoToText(xml: string): AltoPage {
  const blocks: Block[] = [];
  const state: {
    block: Block | null;
    line: string[] | null;
    sourceImage: string | null;
    inFileName: boolean;
  } = { block: null, line: null, sourceImage: null, inFileName: false };
  walkXml(xml, {
    tag(tag) {
      if (tag.name === "fileName") {
        state.inFileName = tag.kind === "open";
      } else if (tag.name === "TextBlock") {
        if (tag.kind === "open") {
          const left = number(tag.attributes["HPOS"]);
          const top = number(tag.attributes["VPOS"]);
          const width = number(tag.attributes["WIDTH"]);
          const height = number(tag.attributes["HEIGHT"]);
          state.block = {
            lines: [],
            left,
            top,
            width,
            height,
            placed: [left, top, width, height].every((n) => Number.isFinite(n)),
          };
        } else if (tag.kind === "close" && state.block !== null) {
          if (state.block.lines.length > 0) blocks.push(state.block);
          state.block = null;
        }
      } else if (tag.name === "TextLine") {
        if (tag.kind === "open") {
          state.line = [];
        } else if (tag.kind === "close" && state.line !== null) {
          const text = state.line.join("");
          if (state.block !== null) {
            state.block.lines.push(text);
          } else {
            // A line outside any block is kept as a block without a position.
            blocks.push({
              lines: [text],
              left: 0,
              top: 0,
              width: 0,
              height: 0,
              placed: false,
            });
          }
          state.line = null;
        }
      } else if (state.line !== null && tag.kind !== "close") {
        if (tag.name === "String")
          state.line.push(tag.attributes["CONTENT"] ?? "");
        else if (tag.name === "SP") state.line.push(" ");
        else if (tag.name === "HYP") state.line.push(SOFT_BREAK);
      }
    },
    text(text) {
      if (state.inFileName) state.sourceImage = text.trim();
    },
  });
  const ordered = readingOrder(blocks);
  return {
    text: ordered.map((b) => b.lines.join("\n")).join("\n\n"),
    sourceImage: state.sourceImage,
    reordered: ordered.some((b, i) => b !== blocks[i]),
  };
}
