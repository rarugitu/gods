// The layout of a work in numbered books that follow one another: Iliada,
// Odyseja, Eneida, Przemiany. A separator finds the books, a numbering mode
// numbers their pages. With "sides", the original faces the translation and
// each side is numbered on its own.
//
// Keys of the "text" block:
//   pages        [first, last] scan page of the books
//   books        [first, last] number of the books in the volume
//   bookTitle    title of a book part; {n} is the number of the book
//   separator    a registered separator, with its own keys
//   numbers      a registered numbering mode, with its own keys
//   sides        {"translation": <lang>, "original": <lang>}, optional
//   translators  [{"books": [first, last], "by": <key of people>}]
//   argument     {"title", "by"}: the prose pages before each book, optional
//   notes        {"title", "by"}: the notes after each book, optional
//
// Parts made: book-<n>, book-<n>-original, argument-<n>, notes-<n>.

import { PassagesError } from "../passages.ts";
import type { IndexPart } from "../passages.ts";
import { ranges } from "../passages-pages.ts";
import type { BuildContext, Layout, Raw } from "./types.ts";

const KEYS = [
  "source",
  "layout",
  "pages",
  "books",
  "bookTitle",
  "separator",
  "numbers",
  "sides",
  "translators",
  "argument",
  "notes",
];

interface Titled {
  title: string;
  by?: string;
}

interface BooksOptions {
  pages: [number, number];
  books: [number, number];
  bookTitle: string;
  sides?: { translation: string; original: string };
  translators: { books: [number, number]; by: string }[];
  argument?: Titled;
  notes?: Titled;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pair(value: unknown): value is [number, number] {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [first, last]: unknown[] = value;
  return (
    typeof first === "number" &&
    typeof last === "number" &&
    Number.isInteger(first) &&
    Number.isInteger(last) &&
    first >= 0 &&
    first <= last
  );
}

function readOptions(raw: Raw, at: string): BooksOptions {
  if (!pair(raw["pages"]) || !pair(raw["books"])) {
    throw new PassagesError(
      `${at}: "text" needs "pages" and "books" as [first, last]`,
    );
  }
  if (typeof raw["bookTitle"] !== "string") {
    throw new PassagesError(`${at}: "text" needs a "bookTitle"`);
  }
  const translators = raw["translators"];
  if (
    !Array.isArray(translators) ||
    !translators.every(
      (t) => isRecord(t) && pair(t["books"]) && typeof t["by"] === "string",
    )
  ) {
    throw new PassagesError(
      `${at}: "translators" must be a list of {"books": [first, last], "by"}`,
    );
  }
  const options: BooksOptions = {
    pages: raw["pages"],
    books: raw["books"],
    bookTitle: raw["bookTitle"],
    translators: translators as BooksOptions["translators"],
  };
  const sides = raw["sides"];
  if (sides !== undefined) {
    if (
      !isRecord(sides) ||
      typeof sides["translation"] !== "string" ||
      typeof sides["original"] !== "string"
    ) {
      throw new PassagesError(
        `${at}: "sides" must be {"translation", "original"}`,
      );
    }
    options.sides = {
      translation: sides["translation"],
      original: sides["original"],
    };
  }
  for (const key of ["argument", "notes"] as const) {
    const field = raw[key];
    if (field === undefined) continue;
    if (!isRecord(field) || typeof field["title"] !== "string") {
      throw new PassagesError(`${at}: "${key}" must be {"title", "by"}`);
    }
    options[key] = {
      title: field["title"],
      ...(typeof field["by"] === "string" ? { by: field["by"] } : {}),
    };
  }
  return options;
}

function title(template: string, n: number): string {
  return template.replaceAll("{n}", String(n));
}

interface BookPages {
  number: number;
  argument: [number, number] | null;
  first: number;
  last: number;
  notes: [number, number] | null;
}

export const booksLayout: Layout = {
  name: "books",
  read(raw, at, modes) {
    const options = readOptions(raw, at);
    const separatorMode = modes.separator(raw["separator"], at);
    const numberingMode = modes.numbering(raw["numbers"], at);
    const known = new Set([
      ...KEYS,
      ...separatorMode.keys,
      ...numberingMode.keys,
    ]);
    const unknown = Object.keys(raw).filter((key) => !known.has(key));
    if (unknown.length > 0) {
      throw new PassagesError(
        `${at}: "text" has keys that neither the layout "books" nor the separator "${separatorMode.name}" nor the numbers "${numberingMode.name}" know: ${unknown.join(", ")}`,
      );
    }
    const separator = separatorMode.read(raw, at, modes);
    const numbering = numberingMode.read(raw, at, modes);

    const findBooks = (context: BuildContext): BookPages[] => {
      const [start, stop] = options.pages;
      const { starts, notes: notesRuns } = separator.find(
        context,
        options.pages,
      );
      const expected = options.books[1] - options.books[0] + 1;
      if (starts.length !== expected) {
        throw new PassagesError(
          `${context.volume}: found ${starts.length} book${starts.length === 1 ? "" : "s"} on scan pages ${start}–${stop}, the profile expects ${expected} (books ${options.books[0]}–${options.books[1]}). Starts found at scan pages ${starts.map((s) => s.first).join(", ") || "none"}. Look at the pages around a wrong or a missing start and correct the class of the page in the overrides of the volume`,
        );
      }
      return starts.map((book, n): BookPages => {
        const next = starts[n + 1];
        const notes =
          notesRuns.find(
            (run) =>
              run[0] > book.first &&
              (next === undefined || run[0] < next.first),
          ) ?? null;
        const limit =
          notes !== null
            ? notes[0] - 1
            : next === undefined
              ? stop
              : (next.argument?.[0] ?? next.first) - 1;
        let last = limit;
        while (
          last > book.first &&
          (context.facts.get(last)?.textLines ?? 0) === 0
        )
          last--;
        return {
          number: options.books[0] + n,
          argument: book.argument,
          first: book.first,
          last,
          notes,
        };
      });
    };

    return {
      build(context, source) {
        const id = context.volume;
        if (options.pages[1] >= context.pages.length) {
          throw new PassagesError(
            `${id}: the profile's text pages end at ${options.pages[1]}, which does not exist`,
          );
        }
        const parts: IndexPart[] = [];
        for (const book of findBooks(context)) {
          const translator = options.translators.find(
            (t) => book.number >= t.books[0] && book.number <= t.books[1],
          )?.by;
          if (book.argument !== null && options.argument !== undefined) {
            parts.push({
              id: `argument-${book.number}`,
              kind: "notes",
              title: title(options.argument.title, book.number),
              pages: book.argument,
              role: "argument",
              ...(options.argument.by === undefined
                ? {}
                : { by: options.argument.by }),
              about: [book.number],
            });
          }
          const bookPages: number[] = [];
          for (let i = book.first; i <= book.last; i++) bookPages.push(i);
          const sides: {
            side: "translation" | "original";
            pages: number[];
          }[] = [];
          if (options.sides === undefined) {
            sides.push({ side: "translation", pages: bookPages });
          } else {
            // The two languages face each other, so they alternate page by
            // page. The language tags are a guess per page; the side of a
            // page is taken from the tag that most pages of its parity carry.
            const withText = bookPages.filter(
              (i) => (context.facts.get(i)?.textLines ?? 0) > 0,
            );
            const tagOf = (i: number): string =>
              context.pages[i]?.lang ?? "und";
            const originalAt = [0, 1].map(
              (parity) =>
                withText.filter(
                  (i) =>
                    i % 2 === parity && tagOf(i) === options.sides?.original,
                ).length,
            );
            const originalParity =
              (originalAt[0] ?? 0) >= (originalAt[1] ?? 0) ? 0 : 1;
            const original = withText.filter((i) => i % 2 === originalParity);
            const translation = withText.filter(
              (i) => i % 2 !== originalParity,
            );
            const odd = [
              ...original.filter(
                (i) => tagOf(i) === options.sides?.translation,
              ),
              ...translation.filter(
                (i) => tagOf(i) === options.sides?.original,
              ),
            ];
            if (odd.length > 0) {
              context.report(
                `book ${book.number}: scan pages ${ranges(odd)} carry the language tag of the other side; they were placed by their position (the two languages alternate)`,
              );
            }
            if (odd.length * 10 > withText.length) {
              throw new PassagesError(
                `${id}, book ${book.number}: the two languages do not alternate page by page on scan pages ${book.first}–${book.last} (${odd.length} of ${withText.length} pages are out of step)`,
              );
            }
            sides.push(
              { side: "translation", pages: translation },
              { side: "original", pages: original },
            );
          }

          for (const { side, pages } of sides) {
            const numbered = numbering.number({
              context,
              division: book.number,
              side,
              pages,
              label: `book ${book.number}${side === "original" ? " (original)" : ""}`,
            });
            parts.push({
              id: `book-${book.number}${side === "original" ? "-original" : ""}`,
              kind: "text",
              title: title(options.bookTitle, book.number),
              pages: [book.first, book.last],
              source,
              division: [book.number],
              side,
              ...(translator === undefined || side === "original"
                ? {}
                : { translator }),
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
          }
          if (book.notes !== null && options.notes !== undefined) {
            parts.push({
              id: `notes-${book.number}`,
              kind: "notes",
              title: title(options.notes.title, book.number),
              pages: book.notes,
              role: "notes",
              ...(options.notes.by === undefined
                ? {}
                : { by: options.notes.by }),
              about: [book.number],
            });
          }
        }
        return parts;
      },
    };
  },
};
