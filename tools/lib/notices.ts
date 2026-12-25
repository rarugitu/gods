// Removes digitiser notices from recognised text. These are the only parts
// of a scan's text that are not stored: they were added by the digitiser and
// are no part of the book. Every removal is recorded in the manifest.
//
// The rules are listed for people in sources/README.md. Add a rule only for
// text that a digitiser added; never for text of the book. Each pattern was
// written from lines of the listed scans (the unit tests quote them). A
// notice that the recognition misread beyond these patterns is left in the
// text: a rule loose enough to catch it could catch words of the book.

import type { Page, Removal } from "./library.ts";

interface RuleResult {
  text: string;
  lines: number;
  characters: number;
}

interface Rule {
  name: string;
  apply(
    page: Page,
    position: { fromStart: number; fromEnd: number },
  ): RuleResult;
}

function countLines(text: string): number {
  return text === "" ? 0 : text.split("\n").filter((l) => l !== "").length;
}

/** Drops the lines `drop` names. `isLast`: the last line of the page with text. */
function dropLines(
  text: string,
  drop: (line: string, isLast: boolean) => boolean,
): RuleResult {
  const all = text.split("\n");
  const last = all.findLastIndex((l) => l !== "");
  const kept: string[] = [];
  let lines = 0;
  let characters = 0;
  all.forEach((line, index) => {
    if (line !== "" && drop(line, index === last)) {
      lines++;
      characters += line.length;
    } else {
      kept.push(line);
    }
  });
  return { text: kept.join("\n"), lines, characters };
}

/** How near the start or end of a scan a whole-page notice may stand. */
const EDGE_PAGES = 15;

const RULES: readonly Rule[] = [
  {
    // The page that Google puts at the front of its scans ("This is a digital
    // copy of a book that was preserved for generations…", in one or more
    // languages). The recognised text of it is full of errors, so the page
    // is recognised by the repeated name, near either end of the scan.
    name: "google-notice-page",
    apply(page, position) {
      const mentions = page.text.match(/Google/g)?.length ?? 0;
      const nearEdge =
        position.fromStart < EDGE_PAGES || position.fromEnd < EDGE_PAGES;
      if (mentions < 3 || !nearEdge) {
        return { text: page.text, lines: 0, characters: 0 };
      }
      return {
        text: "",
        lines: countLines(page.text),
        characters: page.text.length,
      };
    },
  },
  {
    // The leaf the Internet Archive inserts: "Digitized by the Internet
    // Archive in 2019 with funding from … https://archive.org/details/…".
    // Removed from its first line to the line with the address. The first
    // line may open with a stray mark ("᾿ Digitized by …"), and the address
    // is read with a comma or a space in places ("www.archive,org/details/").
    name: "internet-archive-notice",
    apply(page) {
      const lines = page.text.split("\n");
      const start = lines.findIndex((l) =>
        /^[^\p{L}\p{N}]{0,3}Digiti[sz]ed\s+by\s+the\s+Internet\s+Archive\b/iu.test(
          l,
        ),
      );
      if (start < 0) return { text: page.text, lines: 0, characters: 0 };
      let end = -1;
      for (let i = start; i < Math.min(lines.length, start + 10); i++) {
        if (/archive\s?[.,]\s?org\s?\/\s?details\s?\//i.test(lines[i] ?? "")) {
          end = i;
          break;
        }
      }
      if (end < 0) return { text: page.text, lines: 0, characters: 0 };
      const removed = lines.slice(start, end + 1);
      const kept = [...lines.slice(0, start), ...lines.slice(end + 1)];
      return {
        text: kept.join("\n"),
        lines: removed.filter((l) => l !== "").length,
        characters: removed.join("\n").length,
      };
    },
  },
  {
    // The stamp on the pages of a Google scan that came through a library's
    // own copy: "Digitized by Google" and "Original from UNIVERSITY OF
    // MICHIGAN", recognised as one, two or three lines.
    //  - A line that names Google and ends with the library's name.
    //  - A line that holds only "Original from".
    //  - A line that holds only the library's name, if the page also has one
    //    of the other parts of the stamp. Alone it could be a line of a title
    //    page.
    name: "google-library-stamp",
    apply(page) {
      const library = /^\W*UNIVERSITY OF MICHIGAN\W*$/;
      const withGoogle =
        /^.{0,25}\bG[Oo0][\w: ]{0,4}gle\b\W{0,3}UNIVERSITY OF MICHIGAN\W*$/;
      const originalFrom = /^\W*Original from\W*$/;
      const digitizedBy = /^\W*Digiti[sz]ed\s+by\s+\S+(?:\s+\S+)?\W*$/i;
      const lines = page.text.split("\n");
      const stamped = lines.some(
        (l) =>
          withGoogle.test(l) || originalFrom.test(l) || digitizedBy.test(l),
      );
      return dropLines(
        page.text,
        (line) =>
          withGoogle.test(line) ||
          originalFrom.test(line) ||
          (stamped && library.test(line)),
      );
    },
  },
  {
    // The stamp at the foot of the pages of Google and Microsoft scans:
    // "Digitized by Google" (the logo is often misread, e.g. "VjOOQIC"),
    // "Digitized by Microsoft ®". A whole line of at most two more words.
    name: "digitized-by-line",
    apply(page) {
      return dropLines(page.text, (line) =>
        /^\W*Digiti[sz]ed\s+by\s+\S+(?:\s+\S+)?\W*$/i.test(line),
      );
    },
  },
  {
    // The Google logo alone on a line. As the last line of a page (the stamp
    // stands at the foot) also in the forms it was misread in: "Go gle",
    // "Gongle", "Gogle".
    name: "google-logo-line",
    apply(page) {
      return dropLines(
        page.text,
        (line, isLast) =>
          /^\W*Google\W*$/.test(line) ||
          (isLast && /^\W*Go(?:o| |n)?gle\W*$/.test(line)),
      );
    },
  },
  {
    // The watermark at the foot of the pages of a scan from RCIN, the
    // repository of the institutes of the Polish Academy of Sciences:
    // "http://rcin.org.pl", alone on its line. The host is misread in places
    // ("http://rein.org.pl", "http://rcin.org-pl"). A line with any other
    // letter or digit on it stays.
    name: "rcin-watermark",
    apply(page) {
      return dropLines(page.text, (line) =>
        /^[^\p{L}\p{N}]{0,3}http:\/{1,2}r[ceai]in[^\p{L}\p{N}](?:org|erg)[^\p{L}\p{N}][pq]l[^\p{L}\p{N}]{0,3}$/iu.test(
          line,
        ),
      );
    },
  },
];

export const NOTICE_RULES: readonly string[] = RULES.map((r) => r.name);

/** Trims the empty lines a removal can leave at the ends of a page. */
function trimEmptyLines(text: string): string {
  return text.replace(/^\n+|\n+$/g, "");
}

/**
 * Applies the rules to every page. Returns the cleaned pages and what was
 * removed, per rule. Pages are not dropped: a page whose text was removed
 * stays in the volume with its marker and no text.
 */
export function removeNotices(pages: readonly Page[]): {
  pages: Page[];
  removed: Removal[];
} {
  const records = new Map<string, Removal>();
  const cleaned = pages.map((page, i) => {
    let current = page;
    for (const rule of RULES) {
      const result = rule.apply(current, {
        fromStart: i,
        fromEnd: pages.length - 1 - i,
      });
      if (result.lines === 0 && result.characters === 0) continue;
      let record = records.get(rule.name);
      if (record === undefined) {
        record = { rule: rule.name, pages: [], lines: 0, characters: 0 };
        records.set(rule.name, record);
      }
      record.pages.push(page.index);
      record.lines += result.lines;
      record.characters += result.characters;
      current = { ...current, text: trimEmptyLines(result.text) };
    }
    return current;
  });
  const removed = RULES.map((r) => records.get(r.name)).filter(
    (r): r is Removal => r !== undefined,
  );
  return { pages: cleaned, removed };
}
