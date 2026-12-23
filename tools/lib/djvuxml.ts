// DjVu XML: the recognised text of an Internet Archive scan, all pages in
// one file (`<item>_djvu.xml`). Each page is an OBJECT element:
//
//   <OBJECT data="…" height="3232" type="image/x.djvu" usemap="…" width="2052">
//   <PARAM name="PAGE" value="poeticedda00edda_0005.djvu"/>
//   <PARAM name="DPI" value="300"/>
//   <HIDDENTEXT><PAGECOLUMN><REGION><PARAGRAPH>
//   <LINE><WORD coords="…">The</WORD> <WORD coords="…">gods</WORD></LINE>
//   </PARAGRAPH></REGION></PAGECOLUMN></HIDDENTEXT>
//   </OBJECT>
//
// The number at the end of the PAGE value is the leaf number: the position
// of the page image in the scan, from 0.

import { walkXml } from "./xml.ts";

export interface DjvuPage {
  /** Leaf number, from the PAGE parameter. */
  leaf: number;
  /** The PAGE parameter, e.g. "poeticedda00edda_0005.djvu". */
  name: string;
  /** One line per LINE; an empty line between PARAGRAPHs. */
  text: string;
}

export class DjvuXmlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DjvuXmlError";
  }
}

export function parseDjvuXml(xml: string): DjvuPage[] {
  const pages: DjvuPage[] = [];
  // The page that is being read; null between pages.
  const state: {
    page: { name: string | null; paragraphs: string[] } | null;
    lines: string[] | null;
    words: string[] | null;
    word: string | null;
  } = { page: null, lines: null, words: null, word: null };
  const closeParagraph = (): void => {
    if (state.page !== null && state.lines !== null && state.lines.length > 0) {
      state.page.paragraphs.push(state.lines.join("\n"));
    }
    state.lines = null;
  };
  walkXml(xml, {
    tag(tag) {
      switch (tag.name) {
        case "OBJECT":
          if (tag.kind === "open") {
            if (state.page !== null) throw new DjvuXmlError("OBJECT inside OBJECT");
            state.page = { name: null, paragraphs: [] };
          } else if (tag.kind === "close" && state.page !== null) {
            closeParagraph();
            const name = state.page.name;
            if (name === null) {
              throw new DjvuXmlError(
                `page ${pages.length + 1} of the file has no PAGE parameter`,
              );
            }
            const leaf = /_([0-9]+)\.djvu$/.exec(name)?.[1];
            if (leaf === undefined) {
              throw new DjvuXmlError(
                `PAGE value "${name}" does not end with a leaf number`,
              );
            }
            pages.push({
              leaf: Number(leaf),
              name,
              text: state.page.paragraphs.join("\n\n"),
            });
            state.page = null;
          }
          break;
        case "PARAM":
          if (state.page !== null && tag.attributes["name"] === "PAGE") {
            state.page.name = tag.attributes["value"] ?? null;
          }
          break;
        case "PARAGRAPH":
          closeParagraph();
          if (tag.kind === "open") state.lines = [];
          break;
        case "LINE":
          if (tag.kind === "open") {
            state.words = [];
          } else if (tag.kind === "close" && state.words !== null) {
            state.lines ??= [];
            state.lines.push(state.words.join(" "));
            state.words = null;
          }
          break;
        case "WORD":
          if (tag.kind === "open") {
            state.word = "";
          } else if (tag.kind === "close" && state.word !== null) {
            state.words ??= [];
            state.words.push(state.word);
            state.word = null;
          }
          break;
        default:
          break;
      }
    },
    text(text) {
      if (state.word !== null) state.word += text;
    },
  });
  if (state.page !== null) throw new DjvuXmlError("the file ends inside a page");
  return pages;
}
