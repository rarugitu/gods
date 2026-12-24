// The layout of a dictionary printed in two columns, each under a running
// head of its own: W. Smith's Dictionary of Greek and Roman Biography and
// Mythology. The address of such a work is the headword of an entry, and
// the index maps headwords to the scan pages the entry stands on.
//
// What the pages look like in the recognised text. The head of the left
// column stands at the top of the page ("2 ABELLIO."), the text of the left
// column follows, then the head of the right column on a line by itself in
// the middle of the page ("ABISARES."), then the text of the right column.
// A head names the last entry that opens in its column; over a column in
// which no entry opens it names the entry that runs through it. An entry
// opens with its headword in capitals at the start of a line, with the
// stress marked by an apostrophe: "ABDE'RUS (…), a son of Hermes".
//
// The recognition misreads capitals often ("ACIIMET" for ACHMET), so one
// reading of a headword is not trusted; only a stressed I read as a small
// letter ("CAPITOLl'NUS") is put right. An entry goes into the index if
//   - the profile asks for it ("entries") and a line opens with exactly
//     that headword on a page where the heads around allow it by the
//     alphabet, or
//   - a line opens with a headword and the head of the same page reads the
//     same headword: two readings that agree, or
//   - a line opens with a headword, the running text of the volume has the
//     same name in ordinary letters ("Horae"), which is the second reading,
//     and it stands in the alphabet where it should: between the head of the
//     column before and the head of its own column, or, where a head cannot
//     be read, between the nearest openings that are confirmed otherwise.
// Only the last entry of a column stands in a head, so the third way is the
// only one by which an entry in the middle of a column can be confirmed.
// The index is still partial ("partial": true): an entry that is not in
// it may well be in the book.
//
// The pages of an entry: every page on which it opens (several persons can
// have entries under one headword), every page next to those whose head
// names it, and the page after one whose last entry it is (by the head, or
// by the lines where the head is misread), if that page starts with text
// that belongs to no entry opening on it. An opening whose capitals cannot
// be read ("CLExMENS") names no entry, but it ends the one before it.
//
// Keys of the "text" block:
//   work       the work of the source's scheme, where it has several
//   pages      [first, last] scan page of the dictionary proper
//   id, title  id and title of the part
//   interfiled letters the dictionary files as one, as pairs: [["J", "I"],
//              ["V", "U"]] (J is filed as I, V as U)
//   entries    headwords that must be in the index, written as in an
//              address ("Zeus", "Acca Laurentia"). The build stops if one
//              of them is not found.
//
// Overrides (`data`), for an opening that the recognition garbled:
//   {"entries": [{"headword": "Hephaestus", "line": "HEPHAESTUS"}]}
// says that the entry opens on that scan page, on the first line that
// contains the text "line".

import { PassagesError } from "../passages.ts";
import type { IndexPart } from "../passages.ts";
import { isTextLine, ranges } from "../passages-pages.ts";
import type { BuildContext, Layout, Raw } from "./types.ts";

const KEYS = [
  "source",
  "layout",
  "work",
  "pages",
  "id",
  "title",
  "interfiled",
  "entries",
];

/** A running head: capitals, with at most a page number around them. */
const HEAD = /^[^\p{L}]{0,6}(\p{Lu}[\p{Lu}'’. -]{1,40}?)[^\p{L}]{0,8}$/u;

/**
 * The capitals of a head, without stress marks and stops, with single
 * spaces ("ACCA LAURENTIA"), or null if the line is not a head.
 */
export function headWord(line: string): string | null {
  const found = HEAD.exec(line.trim());
  if (found?.[1] === undefined) return null;
  const word = found[1]
    .replace(/[^\p{Lu} -]/gu, "")
    .replace(/[ -]+/g, " ")
    .trim();
  return word.replace(/ /g, "").length < 2 ? null : word;
}

/**
 * A stressed I among capitals is often read as a small letter: "CAPITOLl'NUS"
 * for CAPITOLI'NUS, "ANTrOCHIS" for ANTI'OCHIS.
 */
function withCapitalI(line: string): string {
  return line.replace(/(?<=\p{Lu}{2})[li1r]['’]?(?=\p{Lu}{2})/gu, "I'");
}

/** "CLExMENS, a": a line that opens an entry whose headword is not readable. */
export function opensUnread(line: string): boolean {
  return (
    !isShort(line.trim()) &&
    /^[*"'“‘ ]{0,2}\p{Lu}['’]?\p{Lu}[\p{Lu}'’]+[^\p{Lu}\s'’,.()[\]{}-]{1,2}\p{Lu}[\p{L}'’]*(?:[,.](?!\])| ?[([{])/u.test(
      line,
    )
  );
}

/** Too short for an opening; the shortest are cross-references. */
function isShort(whole: string): boolean {
  return whole.length < 25 && !whole.includes("[");
}

/**
 * The headword a line opens with, in capitals with single spaces and
 * without the stress marks ("ACCA LAURENTIA"), or null if the line does not
 * open an entry. After the headword stands a bracket, a comma, a full stop
 * or a space; what follows is not looked at (the Greek form of the name in
 * brackets is recognised as anything at all).
 */
export function openingWord(line: string): string | null {
  // A line of capitals alone is a running head, not an opening; so is a
  // short line without a cross-reference ("POSEIDON I us." for the head
  // POSEIDONIUS). The shortest openings are cross-references: "CERES.
  // [Demeter.]".
  const whole = line.trim();
  if (HEAD.test(whole)) return null;
  if (isShort(whole)) return null;
  const found =
    /^[*"'“‘ ]{0,2}(\p{Lu}['’]?\p{Lu}[\p{Lu}'’]*(?: \p{Lu}[\p{Lu}'’]+)*)(?=[^\p{L}'’])(.{2})/u.exec(
      withCapitalI(line),
    );
  // The end of a cross-reference broken over two lines: "CANUS.] He was".
  if (found?.[1] === undefined || /^.?\]/.test(found[2] ?? "")) return null;
  const word = found[1].replace(/['’]/g, "");
  // Roman numerals and abbreviations are not headwords.
  if (word.replace(/ /g, "").length < 3) return null;
  return word;
}

/**
 * The spelling two readings of a headword agree on, or null. The
 * recognition puts spaces into words ("DION YSIUS", "CAR AC ALL A"), so a
 * space counts only if both readings have it in the same places.
 */
function agreed(opening: string, head: string): string | null {
  if (opening === head) return opening;
  const plain = opening.replace(/ /g, "");
  if (plain !== head.replace(/ /g, "")) return null;
  return opening.includes(" ") && head.includes(" ") ? null : plain;
}

/**
 * What may stand after a headword that is taken without a head: a bracket
 * (often misread as a brace), a comma, a full stop, or "or"/"and" and a
 * second form. "ARCH i'BIUS" is a broken word and not the headword "Arch".
 */
export function endsHeadword(line: string, word: string): boolean {
  const rest = withCapitalI(line)
    .replace(/['’‘]/g, "")
    .replace(/^[*" “]*/, "");
  return (
    rest.startsWith(word) &&
    /^(?:[,.]| ?[([{]| (?:or|and) \p{Lu})/u.test(rest.slice(word.length))
  );
}

/** "III" and "LIV" open lines inside an entry; "CILIX" is a name. */
function isNumeral(word: string): boolean {
  return /^M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/.test(
    word,
  );
}

/**
 * The headword of an opening that the running text has to confirm: without
 * the numeral of a king ("AGESIPOLIS III"), which is no part of an address;
 * null for a numeral alone and for a word in pieces ("ARC YON").
 */
export function plainHeadword(
  word: string,
  names: ReadonlySet<string>,
): string | null {
  const parts = joinedByText(word, names).split(" ");
  while (parts.length > 0 && isNumeral(parts[parts.length - 1] ?? ""))
    parts.pop();
  const good =
    parts.length > 0 &&
    parts.every(
      (part) => names.has(part) && (parts.length === 1 || part.length > 3),
    );
  return good ? parts.join(" ") : null;
}

/**
 * The recognition puts spaces into words: "ACH AEA" is ACHAEA if the running
 * text has "Achaea".
 */
export function joinedByText(word: string, names: ReadonlySet<string>): string {
  const parts = word.split(" ");
  for (let i = 0; i + 1 < parts.length;) {
    const joined = `${parts[i] ?? ""}${parts[i + 1] ?? ""}`;
    if (names.has(joined)) parts.splice(i, 2, joined);
    else i++;
  }
  return parts.join(" ");
}

/** The words the running text has in ordinary letters, in capitals. */
export function namesInText(lines: Iterable<string>): Set<string> {
  const names = new Set<string>();
  for (const line of lines) {
    // A word broken at the end of the line is only a part of a word.
    for (const found of line.matchAll(
      /(?<!\p{L})\p{Lu}\p{Ll}{2,}(?![\p{L}-])/gu,
    ))
      names.add(found[0].toUpperCase());
  }
  return names;
}

/** "ACCA LAURENTIA" as an address writes it: "Acca Laurentia". */
function addressForm(word: string): string {
  return word
    .split(" ")
    .map((part) => part.slice(0, 1) + part.slice(1).toLowerCase())
    .join(" ");
}

interface Options {
  pages: [number, number];
  id: string;
  title: string;
  work?: string;
  interfiled: [string, string][];
  entries: string[];
}

function whole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function readOptions(raw: Raw, at: string): Options {
  const unknown = Object.keys(raw).filter((key) => !KEYS.includes(key));
  if (unknown.length > 0) {
    throw new PassagesError(
      `${at}: "text" has keys that the layout "dictionary-heads" does not know: ${unknown.join(", ")}`,
    );
  }
  const pages = raw["pages"];
  if (
    !Array.isArray(pages) ||
    pages.length !== 2 ||
    !pages.every(whole) ||
    (pages[0] as number) > (pages[1] as number)
  ) {
    throw new PassagesError(`${at}: "text" needs "pages" as [first, last]`);
  }
  for (const key of ["id", "title"] as const) {
    if (typeof raw[key] !== "string" || raw[key] === "") {
      throw new PassagesError(`${at}: "text" needs "${key}"`);
    }
  }
  const work = raw["work"];
  if (work !== undefined && typeof work !== "string") {
    throw new PassagesError(`${at}: "work" must be the id of a work`);
  }
  const interfiled = raw["interfiled"] ?? [];
  if (
    !Array.isArray(interfiled) ||
    !interfiled.every(
      (item: unknown) =>
        Array.isArray(item) &&
        item.length === 2 &&
        item.every(
          (letter: unknown) =>
            typeof letter === "string" && /^\p{Lu}$/u.test(letter),
        ),
    )
  ) {
    throw new PassagesError(
      `${at}: "interfiled" must be pairs of capital letters, [["J", "I"]]: the first is filed as the second`,
    );
  }
  const entries = raw["entries"] ?? [];
  if (
    !Array.isArray(entries) ||
    !entries.every(
      (item: unknown) =>
        typeof item === "string" &&
        /^\p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)*$/u.test(item),
    )
  ) {
    throw new PassagesError(
      `${at}: "entries" must be headwords as an address writes them ("Zeus", "Acca Laurentia")`,
    );
  }
  const list = entries as string[];
  const twice = list.filter((item, place) => list.indexOf(item) !== place);
  if (twice.length > 0) {
    throw new PassagesError(`${at}: "entries" names ${twice.join(", ")} twice`);
  }
  return {
    pages: [pages[0] as number, pages[1] as number],
    id: raw["id"] as string,
    title: raw["title"] as string,
    ...(work === undefined ? {} : { work }),
    interfiled: interfiled as [string, string][],
    entries: list,
  };
}

interface Opening {
  page: number;
  line: number;
  /** Capitals with single spaces: "ACCA LAURENTIA"; empty if unread. */
  word: string;
}

interface PageHeads {
  left: string | null;
  right: string | null;
  /** The line of the right head: the right column starts after it. */
  rightLine: number | null;
}

/**
 * The heads of the two columns of a page. The head of the right column is
 * a line of capitals by itself in the middle third of the page; where
 * several such lines stand there (the caption of a coin is one: "COIN OF
 * NUMERIANUS."), the one that does not come before the left head in the
 * alphabet and stands nearest to the middle is taken.
 */
export function columnHeads(
  lines: readonly string[],
  afterGap: readonly boolean[],
): PageHeads {
  let left: string | null = null;
  for (
    let line = 0;
    line < Math.min(3, lines.length) && left === null;
    line++
  ) {
    left = headWord(lines[line] ?? "");
  }
  const from = Math.max(3, Math.floor(lines.length * 0.3));
  const to = Math.ceil(lines.length * 0.7);
  const found: { word: string; line: number }[] = [];
  for (let line = from; line < to; line++) {
    if (afterGap[line] !== true) continue;
    const word = headWord(lines[line] ?? "");
    if (word !== null) found.push({ word, line });
  }
  const squeezed = (word: string): string => word.replace(/ /g, "");
  const inOrder = found.filter(
    (head) => left === null || squeezed(head.word) >= squeezed(left),
  );
  const middle = lines.length / 2;
  const best = (inOrder.length > 0 ? inOrder : found).sort(
    (a, b) => Math.abs(a.line - middle) - Math.abs(b.line - middle),
  )[0];
  return best === undefined
    ? { left, right: null, rightLine: null }
    : { left, right: best.word, rightLine: best.line };
}

function namedEntries(
  context: BuildContext,
  page: number,
): { headword: string; line: string }[] {
  const data = context.overrideData(page);
  if (data === undefined) return [];
  const list =
    typeof data === "object" && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)["entries"]
      : undefined;
  const good =
    Array.isArray(list) &&
    list.length > 0 &&
    list.every((item: unknown) => {
      if (typeof item !== "object" || item === null) return false;
      const { headword, line } = item as Record<string, unknown>;
      return (
        typeof headword === "string" &&
        /^\p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)*$/u.test(headword) &&
        typeof line === "string" &&
        line !== ""
      );
    });
  if (!good) {
    throw new PassagesError(
      `${context.volume}: the override of scan page ${page} must be {"entries": [{"headword", "line"}, …]}`,
    );
  }
  return list as { headword: string; line: string }[];
}

export const dictionaryHeadsLayout: Layout = {
  name: "dictionary-heads",
  read(raw, at) {
    const options = readOptions(raw, at);
    const filed = new Map(options.interfiled);
    /** The letters of a headword as the dictionary files them. */
    const key = (word: string): string =>
      [...word.replace(/ /g, "")].map((l) => filed.get(l) ?? l).join("");
    return {
      build(context, source) {
        const id = context.volume;
        const [start, stop] = options.pages;
        if (context.facts.get(stop) === undefined) {
          throw new PassagesError(
            `${id}: the profile's text pages end at ${stop}, which does not exist`,
          );
        }
        const heads = new Map<number, PageHeads>();
        const openings = new Map<number, Opening[]>();
        const named: Opening[] = [];
        for (let page = start; page <= stop; page++) {
          const facts = context.facts.get(page);
          const lines = facts?.lines ?? [];
          heads.set(page, columnHeads(lines, facts?.afterGap ?? []));
          const found: Opening[] = [];
          for (const item of namedEntries(context, page)) {
            const line = lines.findIndex((text) => text.includes(item.line));
            if (line < 0) {
              throw new PassagesError(
                `${id}: the override of scan page ${page} names the line "${item.line}", which is not on the page`,
              );
            }
            const opening = {
              page,
              line,
              word: item.headword.toUpperCase(),
            };
            found.push(opening);
            named.push(opening);
          }
          lines.forEach((text, line) => {
            if (found.some((opening) => opening.line === line)) return;
            const word = openingWord(text);
            if (word !== null) found.push({ page, line, word });
            else if (opensUnread(text)) found.push({ page, line, word: "" });
          });
          found.sort((a, b) => a.line - b.line);
          openings.set(page, found);
        }

        // The readings of the heads before and after a page: what the
        // alphabet allows on it.
        const readings = (page: number): string[] => {
          const both = heads.get(page);
          return [both?.left, both?.right].filter(
            (word): word is string => typeof word === "string",
          );
        };
        const headsOf = (page: number): string[] => readings(page).map(key);
        const allowed = (opening: Opening): boolean => {
          const { page } = opening;
          const word = key(opening.word);
          const here = headsOf(page);
          if (here.includes(word)) return true;
          // Heads are misread too ("TAMBLICHUS"): four pages either way.
          const before = here.slice(0, 1);
          const after = here.slice(-1);
          for (let step = 1; step <= 4; step++) {
            before.push(...headsOf(page - step));
            after.push(...headsOf(page + step));
          }
          return (
            before.some((head) => head <= word) &&
            after.some((head) => head >= word)
          );
        };

        // The narrow bounds: an entry stands between the head of the column
        // before its own and the head of its own column, which names the last
        // entry that opens there. Heads that are missing or out of order are
        // no bounds, and then nothing is known.
        const between = (opening: Opening): boolean => {
          const here = heads.get(opening.page);
          const left = here?.left ?? null;
          const right = here?.right ?? null;
          if (here === undefined || left === null || right === null)
            return false;
          const first = opening.line < (here.rightLine ?? 0);
          const before = first ? heads.get(opening.page - 1)?.right : left;
          if (typeof before !== "string") return false;
          const low = key(before);
          const high = key(first ? left : right);
          const word = key(opening.word);
          return low <= word && word <= high;
        };
        const names = namesInText(
          (function* () {
            for (let page = start; page <= stop; page++)
              yield* context.facts.get(page)?.lines ?? [];
          })(),
        );
        const inText = (opening: Opening): Opening | null => {
          const line = context.facts.get(opening.page)?.lines[opening.line];
          if (!endsHeadword(line ?? "", opening.word)) return null;
          const word = plainHeadword(opening.word, names);
          return word === null ? null : { ...opening, word };
        };

        // Which openings go into the index, and under which headword.
        const wanted = new Map(
          options.entries.map((entry) => [key(entry.toUpperCase()), entry]),
        );
        const taken = new Map<string, { headword: string; at: Opening[] }>();
        const take = (headword: string, opening: Opening): void => {
          const filedAs = key(opening.word);
          const entry = taken.get(filedAs) ?? { headword, at: [] };
          entry.at.push(opening);
          taken.set(filedAs, entry);
        };
        let confirmed = 0;
        let byText = 0;
        const left: Opening[] = [];
        for (let page = start; page <= stop; page++) {
          for (const opening of openings.get(page) ?? []) {
            const filedAs = key(opening.word);
            const asked = wanted.get(filedAs);
            if (named.includes(opening)) {
              take(asked ?? addressForm(opening.word), opening);
            } else if (asked !== undefined) {
              if (allowed(opening)) take(asked, opening);
              else {
                context.report(
                  `scan page ${page}: a line opens with "${opening.word}", but the heads around the page do not allow that headword there; not taken`,
                );
              }
            } else {
              // Two readings that agree: the opening and a head of the page.
              const word = readings(page)
                .map((head) => agreed(opening.word, head))
                .find((spelling) => spelling !== null);
              if (typeof word === "string") {
                take(addressForm(word), opening);
                confirmed++;
              } else {
                const plain = inText(opening);
                if (plain === null) continue;
                if (between(plain)) {
                  take(addressForm(plain.word), plain);
                  byText++;
                } else left.push(plain);
              }
            }
          }
        }
        // Where a head is missing or misread, the confirmed openings before and
        // after are the bounds, if there are any within two pages.
        const sure = [...taken.values()]
          .flatMap((entry) => entry.at)
          .sort((a, b) => a.page - b.page || a.line - b.line);
        for (const opening of left) {
          const next = sure.findIndex(
            (other) =>
              other.page > opening.page ||
              (other.page === opening.page && other.line > opening.line),
          );
          const after = sure[next];
          const before = sure[next - 1];
          if (after === undefined || before === undefined) continue;
          if (after.page - opening.page > 2 || opening.page - before.page > 2)
            continue;
          const word = key(opening.word);
          if (key(before.word) > word || word > key(after.word)) continue;
          take(addressForm(opening.word), opening);
          byText++;
        }
        const missing = options.entries.filter(
          (entry) => !taken.has(key(entry.toUpperCase())),
        );
        if (missing.length > 0) {
          throw new PassagesError(
            `${id}: no line opens with the headword of ${missing.join(", ")}. Look at the pages and name the line of each opening in the overrides of the volume ({"entries": [{"headword", "line"}]}), or take the headword out of the "entries" of the profile`,
          );
        }

        // The pages of each entry.
        const runsOn = (page: number): boolean => {
          // Text at the top of the page that belongs to no entry opening on
          // it: the last entry of the page before runs on.
          const lines = context.facts.get(page)?.lines ?? [];
          const first = openings.get(page)?.[0]?.line ?? lines.length;
          return lines.slice(0, first).some(isTextLine);
        };
        const entries: Record<string, number[]> = {};
        for (const [filedAs, entry] of taken) {
          const pages = new Set(entry.at.map((opening) => opening.page));
          for (const opening of entry.at) {
            let page = opening.page;
            // The entry is the last of its page: by the head of the right
            // column, or, where that cannot be read, by the lines.
            const last = (at: number): boolean => {
              const right = heads.get(at)?.right;
              const all = openings.get(at) ?? [];
              const final = all[all.length - 1];
              if (typeof right === "string") {
                if (key(right) === filedAs) return true;
                // A head that is no name of the text is misread, and one that
                // gives only the first word of the headword is shortened:
                // then the lines tell. Any other head names a later entry
                // whose opening was not read.
                const known = right.split(" ").every((word) => names.has(word));
                const short = filedAs.startsWith(key(right));
                return (
                  final?.line === opening.line &&
                  at === opening.page &&
                  (!known || short)
                );
              }
              return final === undefined
                ? at !== opening.page
                : key(final.word) === filedAs;
            };
            while (page < stop && last(page) && runsOn(page + 1)) {
              page++;
              pages.add(page);
            }
          }
          // Pages beside those whose head names the entry.
          let grown = true;
          while (grown) {
            grown = false;
            for (const page of [...pages]) {
              for (const beside of [page - 1, page + 1]) {
                if (beside < start || beside > stop || pages.has(beside)) {
                  continue;
                }
                if (headsOf(beside).includes(filedAs)) {
                  pages.add(beside);
                  grown = true;
                }
              }
            }
          }
          entries[entry.headword] = [...pages].sort((a, b) => a - b);
        }

        // What a person should see.
        const unread: number[] = [];
        let read = 0;
        for (let page = start; page <= stop; page++) {
          if (readings(page).length === 0) unread.push(page);
          else read++;
        }
        for (const entry of options.entries) {
          const found = taken.get(key(entry.toUpperCase()));
          const places = (found?.at ?? []).map((opening) => {
            const right = heads.get(opening.page)?.rightLine ?? null;
            const column =
              right === null ? "?" : opening.line < right ? "1" : "2";
            return `scan page ${opening.page} column ${column}`;
          });
          context.report(
            `entry ${entry}: opens on ${places.join(", ")}; stands on scan pages ${ranges(entries[entry] ?? [])}`,
          );
        }
        if (unread.length > 0) {
          context.report(
            `no head could be read on scan pages ${ranges(unread)}`,
          );
        }
        context.report(
          `${options.id}: heads read on ${read} of ${stop - start + 1} pages; ${Object.keys(entries).length} headwords in the index: ${options.entries.length} asked for by the profile, ${named.length} named in overrides, the others (${confirmed} openings) read the same in an opening line and in the head of the page, or (${byText} openings) in an opening line and in the running text`,
        );

        const sorted: Record<string, number[]> = {};
        for (const headword of Object.keys(entries).sort((a, b) =>
          key(a.toUpperCase()) < key(b.toUpperCase())
            ? -1
            : key(a.toUpperCase()) > key(b.toUpperCase())
              ? 1
              : 0,
        )) {
          sorted[headword] = entries[headword] ?? [];
        }
        const part: IndexPart = {
          id: options.id,
          kind: "text",
          title: options.title,
          pages: [start, stop],
          source,
          ...(options.work === undefined ? {} : { work: options.work }),
          entries: sorted,
          partial: true,
        };
        return [part];
      },
    };
  },
};
