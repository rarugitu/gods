// A minimal reader for the machine-written XML of the scan libraries (ALTO
// from Polona, DjVu XML from the Internet Archive). It walks the tags in
// document order; it is not a general XML parser (no CDATA, no namespaces
// handling, no DTD entities beyond the five standard ones).

export interface XmlTag {
  kind: "open" | "close" | "empty";
  name: string;
  attributes: Record<string, string>;
}

export interface XmlHandler {
  tag(tag: XmlTag): void;
  /** Text between tags, with entities decoded. Not called for white space. */
  text?(text: string): void;
}

const NAMED: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

/**
 * The character a numeric reference names. A number that names none (zero,
 * half of a surrogate pair, beyond the last code point) leaves the reference
 * as it was written.
 */
function numbered(code: number, written: string): string {
  const named =
    Number.isInteger(code) &&
    code > 0 &&
    code <= 0x10ffff &&
    !(code >= 0xd800 && code <= 0xdfff);
  return named ? String.fromCodePoint(code) : written;
}

export function decodeEntities(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g,
    (all, body: string) => {
      if (body.startsWith("#x") || body.startsWith("#X")) {
        return numbered(parseInt(body.slice(2), 16), all);
      }
      if (body.startsWith("#")) {
        return numbered(parseInt(body.slice(1), 10), all);
      }
      return NAMED[body] ?? all;
    },
  );
}

// A tag ends at the first ">" that is not inside a quoted attribute value.
const TAG_SOURCE = /<((?:[^<>"']|"[^"]*"|'[^']*')*)>/.source;
const ATTRIBUTE_PATTERN = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

export function walkXml(xml: string, handler: XmlHandler): void {
  const pattern = new RegExp(TAG_SOURCE, "g");
  let last = 0;
  for (
    let match = pattern.exec(xml);
    match !== null;
    match = pattern.exec(xml)
  ) {
    const index = match.index;
    if (handler.text !== undefined && index > last) {
      const between = xml.slice(last, index);
      if (between.trim() !== "") handler.text(decodeEntities(between));
    }
    last = index + match[0].length;
    const inner = match[1] ?? "";
    if (inner.startsWith("?") || inner.startsWith("!")) continue;
    if (inner.startsWith("/")) {
      handler.tag({
        kind: "close",
        name: inner.slice(1).trim(),
        attributes: {},
      });
      continue;
    }
    const empty = inner.endsWith("/");
    const body = empty ? inner.slice(0, -1) : inner;
    const nameMatch = /^[A-Za-z_][\w:.-]*/.exec(body);
    if (nameMatch === null) continue;
    const attributes: Record<string, string> = {};
    for (const attribute of body
      .slice(nameMatch[0].length)
      .matchAll(ATTRIBUTE_PATTERN)) {
      const key = attribute[1];
      if (key !== undefined) {
        attributes[key] = decodeEntities(attribute[2] ?? attribute[3] ?? "");
      }
    }
    handler.tag({
      kind: empty ? "empty" : "open",
      name: nameMatch[0],
      attributes,
    });
  }
}
