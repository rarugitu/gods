// A small reader for the built pages, shared by the link check and the
// outside-requests check. It lists the start tags of an HTML file with their
// attributes, and the text of `script` and `style` elements. It does not build
// a tree: the checks only need to know which addresses a page names.
//
// It follows the HTML rules that matter for that: comments are skipped, the
// content of `script` and `style` is text and not markup, attribute values may
// be quoted either way or not at all, and character references are decoded.

export interface HtmlElement {
  /** Tag name in lower case. */
  readonly name: string;
  /** Attribute names in lower case, with decoded values. */
  readonly attributes: ReadonlyMap<string, string>;
  /** The content of a `script` or `style` element, as written. */
  readonly text?: string;
  /** Line of the start tag, counted from 1. */
  readonly line: number;
}

/** Elements whose content is text, not markup. */
const TEXT_ELEMENTS: readonly string[] = [
  "script",
  "style",
  "textarea",
  "title",
];

// The named references of every ASCII character, and of the no-break space.
// All of them matter: an address is another server's by its ":" and "/", and
// a browser reads `&colon;&sol;&sol;` as it reads `://`.
const NAMED_REFERENCES: Readonly<Record<string, string>> = {
  Tab: "\t",
  NewLine: "\n",
  excl: "!",
  quot: '"',
  QUOT: '"',
  num: "#",
  dollar: "$",
  percnt: "%",
  amp: "&",
  AMP: "&",
  apos: "'",
  lpar: "(",
  rpar: ")",
  ast: "*",
  midast: "*",
  plus: "+",
  comma: ",",
  period: ".",
  sol: "/",
  colon: ":",
  semi: ";",
  lt: "<",
  LT: "<",
  equals: "=",
  gt: ">",
  GT: ">",
  quest: "?",
  commat: "@",
  lsqb: "[",
  lbrack: "[",
  bsol: "\\",
  rsqb: "]",
  rbrack: "]",
  Hat: "^",
  lowbar: "_",
  UnderBar: "_",
  grave: "`",
  DiacriticalGrave: "`",
  fjlig: "fj",
  lcub: "{",
  lbrace: "{",
  verbar: "|",
  vert: "|",
  VerticalLine: "|",
  rcub: "}",
  rbrace: "}",
  nbsp: "\u00a0",
};

/**
 * Decodes the character references of an attribute value. A numeric
 * reference counts without its closing ";" too, as it does in a browser.
 */
export function decodeCharacterReferences(value: string): string {
  return value.replace(
    /&(?:#[xX]([0-9a-fA-F]+);?|#([0-9]+);?|([a-zA-Z][a-zA-Z0-9]*);)/g,
    (whole, hex?: string, decimal?: string, name?: string) => {
      if (name !== undefined) return NAMED_REFERENCES[name] ?? whole;
      const code =
        hex !== undefined ? parseInt(hex, 16) : parseInt(decimal ?? "", 10);
      if (!Number.isInteger(code) || code <= 0 || code > 0x10ffff) return whole;
      return String.fromCodePoint(code);
    },
  );
}

const WHITESPACE = /[\t\n\f\r ]/;

function isWhitespace(char: string | undefined): boolean {
  return char !== undefined && WHITESPACE.test(char);
}

/**
 * Where the comment that opens before `from` ends, as a browser reads it:
 * at "-->" or "--!>", and at once for the empty comments `<!-->` and `<!--->`.
 * A check that read on to a later "-->" would miss the tags in between.
 */
function commentEnd(source: string, from: number): number {
  if (source.startsWith(">", from)) return from + 1;
  if (source.startsWith("->", from)) return from + 2;
  const plain = source.indexOf("-->", from);
  const bang = source.indexOf("--!>", from);
  if (plain === -1 && bang === -1) return source.length;
  if (bang === -1 || (plain !== -1 && plain < bang)) return plain + 3;
  return bang + 4;
}

/** Lists the start tags of an HTML document in document order. */
export function scanHtml(source: string): HtmlElement[] {
  const elements: HtmlElement[] = [];
  const lower = source.toLowerCase();
  let position = 0;
  let line = 1;
  let counted = 0;

  // Line of an offset; offsets only ever grow, so lines are counted once.
  const lineAt = (offset: number): number => {
    for (; counted < offset; counted += 1) {
      if (source[counted] === "\n") line += 1;
    }
    return line;
  };

  while (position < source.length) {
    const open = source.indexOf("<", position);
    if (open === -1) break;

    if (source.startsWith("<!--", open)) {
      position = commentEnd(source, open + 4);
      continue;
    }
    const next = source[open + 1];
    if (next === "!" || next === "?" || next === "/") {
      const close = source.indexOf(">", open + 1);
      position = close === -1 ? source.length : close + 1;
      continue;
    }
    if (next === undefined || !/[a-zA-Z]/.test(next)) {
      position = open + 1;
      continue;
    }

    // A start tag: its name, then its attributes.
    let cursor = open + 1;
    while (
      cursor < source.length &&
      !isWhitespace(source[cursor]) &&
      !"/>".includes(source[cursor]!)
    ) {
      cursor += 1;
    }
    const name = lower.slice(open + 1, cursor);
    const attributes = new Map<string, string>();

    while (cursor < source.length) {
      while (isWhitespace(source[cursor]) || source[cursor] === "/")
        cursor += 1;
      if (cursor >= source.length) break;
      if (source[cursor] === ">") {
        cursor += 1;
        break;
      }
      const nameStart = cursor;
      // An attribute name may start with "="; after that "=" ends it.
      cursor += 1;
      while (
        cursor < source.length &&
        !isWhitespace(source[cursor]) &&
        !"/>=".includes(source[cursor]!)
      ) {
        cursor += 1;
      }
      const attributeName = lower.slice(nameStart, cursor);
      while (isWhitespace(source[cursor])) cursor += 1;
      let value = "";
      if (source[cursor] === "=") {
        cursor += 1;
        while (isWhitespace(source[cursor])) cursor += 1;
        const quote = source[cursor];
        if (quote === '"' || quote === "'") {
          const end = source.indexOf(quote, cursor + 1);
          const stop = end === -1 ? source.length : end;
          value = source.slice(cursor + 1, stop);
          cursor = stop + 1;
        } else {
          const valueStart = cursor;
          while (
            cursor < source.length &&
            !isWhitespace(source[cursor]) &&
            source[cursor] !== ">"
          ) {
            cursor += 1;
          }
          value = source.slice(valueStart, cursor);
        }
      }
      // The first attribute of a name wins, as in a browser.
      if (!attributes.has(attributeName)) {
        attributes.set(attributeName, decodeCharacterReferences(value));
      }
    }

    const startLine = lineAt(open);
    if (TEXT_ELEMENTS.includes(name)) {
      const closeTag = `</${name}`;
      const close = lower.indexOf(closeTag, cursor);
      const stop = close === -1 ? source.length : close;
      elements.push({
        name,
        attributes,
        text: source.slice(cursor, stop),
        line: startLine,
      });
      position = stop;
    } else {
      elements.push({ name, attributes, line: startLine });
      position = cursor;
    }
  }
  return elements;
}

/**
 * The addresses of a `srcset` value. Candidates are separated by commas; an
 * address may itself hold commas, so the split follows the HTML rule: an
 * address runs to the next white space, and commas at its end close the
 * candidate.
 */
export function parseSrcset(value: string): string[] {
  const urls: string[] = [];
  let position = 0;
  while (position < value.length) {
    while (
      position < value.length &&
      (isWhitespace(value[position]) || value[position] === ",")
    ) {
      position += 1;
    }
    if (position >= value.length) break;
    const start = position;
    while (position < value.length && !isWhitespace(value[position]))
      position += 1;
    let url = value.slice(start, position);
    if (url.endsWith(",")) {
      url = url.replace(/,+$/, "");
    } else {
      // Descriptors (`2x`, `640w`) follow, up to the next comma outside brackets.
      let depth = 0;
      while (position < value.length) {
        const char = value[position];
        if (char === "(") depth += 1;
        else if (char === ")") depth = Math.max(0, depth - 1);
        else if (char === "," && depth === 0) break;
        position += 1;
      }
    }
    if (url !== "") urls.push(url);
  }
  return urls;
}

export interface CssReference {
  readonly url: string;
  /** How the stylesheet names the address. */
  readonly kind: "url()" | "@import" | "image-set()";
}

/**
 * A stylesheet without its comments. A string is kept whole: `"/*"` opens no
 * comment, so nothing after it is hidden from the check.
 */
function withoutCssComments(source: string): string {
  let out = "";
  let position = 0;
  while (position < source.length) {
    const char = source[position];
    if (char === '"' || char === "'") {
      // To the closing quote; a line break ends a string that is not closed.
      let end = position + 1;
      while (
        end < source.length &&
        source[end] !== char &&
        source[end] !== "\n"
      ) {
        end += source[end] === "\\" ? 2 : 1;
      }
      out += source.slice(position, end + 1);
      position = end + 1;
    } else if (source.startsWith("/*", position)) {
      const close = source.indexOf("*/", position + 2);
      out += " ";
      position = close === -1 ? source.length : close + 2;
    } else {
      out += char;
      position += 1;
    }
  }
  return out;
}

/**
 * Reads the escapes of a stylesheet: `\3a ` is ":" and `u\72l(` is `url(`
 * to a browser, so they are to the checks.
 */
function decodeCssEscapes(css: string): string {
  return css.replace(
    /\\(?:([0-9a-fA-F]{1,6})[\t\n\f\r ]?|\r?\n|([^\n\r\f]))/g,
    (_whole, hex?: string, char?: string) => {
      if (hex === undefined) return char ?? "";
      const code = parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    },
  );
}

/** The addresses a stylesheet (or a `style` attribute) names. */
export function scanCss(source: string): CssReference[] {
  const css = decodeCssEscapes(withoutCssComments(source));
  const references: CssReference[] = [];

  // No space is needed before the string: minified styles write `@import"…"`.
  for (const match of css.matchAll(/@import\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    references.push({ url: match[1] ?? match[2] ?? "", kind: "@import" });
  }
  for (const match of css.matchAll(
    /\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)/gi,
  )) {
    references.push({
      url: match[1] ?? match[2] ?? match[3] ?? "",
      kind: "url()",
    });
  }
  // `image-set("a.png" 1x, …)` may name an address as a bare string.
  for (const match of css.matchAll(/\bimage-set\(/gi)) {
    let depth = 1;
    let end = match.index + match[0].length;
    for (; end < css.length && depth > 0; end += 1) {
      if (css[end] === "(") depth += 1;
      else if (css[end] === ")") depth -= 1;
    }
    const body = css.slice(match.index + match[0].length, end);
    for (const text of body.matchAll(
      /(\b(?:url|type)\(\s*)?(?:"([^"]*)"|'([^']*)')/gi,
    )) {
      if (text[1] !== undefined) continue;
      references.push({ url: text[2] ?? text[3] ?? "", kind: "image-set()" });
    }
  }
  return references.filter((reference) => reference.url.trim() !== "");
}

/** The address a `<meta http-equiv="refresh">` sends the browser to, if any. */
export function parseMetaRefresh(content: string): string | undefined {
  const match = /^\s*[0-9.]+\s*(?:[;,]\s*|\s+)(?:url\s*=\s*)?(.*)$/is.exec(
    content,
  );
  if (match === null) return undefined;
  let url = (match[1] ?? "").trim();
  const quote = url[0];
  if (quote === '"' || quote === "'") {
    const end = url.indexOf(quote, 1);
    url = url.slice(1, end === -1 ? undefined : end);
  }
  return url === "" ? undefined : url;
}
