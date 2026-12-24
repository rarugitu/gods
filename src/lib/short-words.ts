// Short words that a line must not end with, such as the Polish "w" and "z":
// the space after one is made a no-break space in the finished page. The
// stored texts, their fingerprints and the search do not know of it, and
// every check that compares texts takes a no-break space for a space.
//
// Which words these are is data: `shortWords` in src/i18n/<code>.yaml. The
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

/** The page with the space after every short word made a no-break space. */
export function bindShortWords(html: string, words: ShortWords): string {
  const patterns = new Map(
    [...words].map(([lang, list]) => [
      lang,
      new RegExp(`(?<![\\p{L}\\p{N}])(${list.join("|")})\\s+`, "giu"),
    ]),
  );
  /** The open elements, each with the language of its text. */
  const open: { name: string; lang: string; closed: boolean }[] = [];
  return html.replace(PARTS, (part) => {
    const inside = open.at(-1);
    if (!part.startsWith("<")) {
      const pattern = patterns.get(inside?.lang ?? "");
      return pattern === undefined || inside?.closed === true
        ? part
        : part.replace(pattern, `$1${NO_BREAK_SPACE}`);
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
