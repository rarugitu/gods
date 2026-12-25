// Short words that a line must not end with, such as the Polish "w" and "z":
// the space after one is made a no-break space in the finished page. The
// stored texts, their fingerprints and the search do not know of it, and
// every check that compares texts takes a no-break space for a space.
//
// The space between a number and an abbreviation that belongs to it, such as
// the Polish "495 r.", is made one as well.
//
// Which words these are is data: `shortWords` and `afterNumber` in
// src/i18n/<code>.yaml. The
// text of a page is in the language of the nearest element with a `lang`, so
// an English quote on a Polish page stays as it is.

/** The short words of each language that has any, by its code. */
export type ShortWords = ReadonlyMap<string, readonly string[]>;

const NO_BREAK_SPACE = "\u00a0";

/** A comment, a tag with its quoted values, or the text up to the next one. */
const PARTS = /<!--[\s\S]*?-->|<(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/g;
const TAG = /^<(\/?)([a-z][^\s/>]*)/i;
const LANG = /\slang\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i;

/** Elements without an end tag. */
const VOID = new Set(
  "area base br col embed hr img input link meta source track wbr".split(" "),
);
/** Elements whose content is no running text, with all that is in them. */
const CLOSED = new Set("script style title textarea pre code".split(" "));

/**
 * The page with the space after every short word, and between a number and its
 * abbreviation, made a no-break space.
 */
export function bindShortWords(
  html: string,
  words: ShortWords,
  afterNumber: ShortWords = new Map(),
): string {
  const patterns = new Map<string, RegExp[]>();
  const add = (lang: string, pattern: RegExp) =>
    patterns.set(lang, [...(patterns.get(lang) ?? []), pattern]);
  for (const [lang, list] of words) {
    add(lang, new RegExp(`(?<![\\p{L}\\p{N}])(${list.join("|")})\\s+`, "giu"));
  }
  for (const [lang, list] of afterNumber) {
    const ends = list.map((text) => text.replaceAll(".", "\\."));
    add(lang, new RegExp(`(\\p{N})\\s+(?=(?:${ends.join("|")}))`, "gu"));
  }
  /** The open elements, each with the language of its text. */
  const open: { name: string; lang: string; closed: boolean }[] = [];
  return html.replace(PARTS, (part) => {
    const inside = open.at(-1);
    if (!part.startsWith("<")) {
      if (inside === undefined || inside.closed) return part;
      return (patterns.get(inside.lang) ?? []).reduce(
        (text, pattern) => text.replace(pattern, `$1${NO_BREAK_SPACE}`),
        part,
      );
    }
    const [, end, tag] = TAG.exec(part) ?? [];
    if (tag === undefined) return part;
    const name = tag.toLowerCase();
    if (end === "/") {
      const at = open.findLastIndex((element) => element.name === name);
      if (at >= 0) open.length = at;
    } else if (!VOID.has(name)) {
      const own = LANG.exec(part);
      const lang = own?.[1] ?? own?.[2] ?? own?.[3] ?? inside?.lang ?? "";
      const closed = inside?.closed === true || CLOSED.has(name);
      open.push({ name, lang, closed });
    }
    return part;
  });
}
