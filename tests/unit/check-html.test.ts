import assert from "node:assert/strict";
import { test } from "node:test";

import {
  decodeCharacterReferences,
  parseMetaRefresh,
  parseSrcset,
  scanCss,
  scanHtml,
} from "../../tools/check/html.ts";

test("scanHtml lists start tags with their attributes", () => {
  const elements = scanHtml(
    `<!doctype html>\n<html lang="en">\n<body>\n<a HREF='/a/' Class=link data-x>A</a>\n<img src=/b.png alt="">\n<br/>\n</body></html>`,
  );
  assert.deepEqual(
    elements.map((element) => element.name),
    ["html", "body", "a", "img", "br"],
  );
  const link = elements[2];
  assert.deepEqual(
    [...(link?.attributes ?? [])],
    [
      ["href", "/a/"],
      ["class", "link"],
      ["data-x", ""],
    ],
  );
  assert.equal(link?.line, 4);
  assert.equal(elements[3]?.attributes.get("src"), "/b.png");
  assert.equal(elements[3]?.attributes.get("alt"), "");
  assert.equal(elements[3]?.line, 5);
});

test("scanHtml skips comments and reads script and style as text", () => {
  const elements = scanHtml(
    `<!-- <a href="/commented/"> -->\n<script>if (a < b) { x = '<a href="/in-script/">'; }</script>\n<style>a > b { color: red }</style><p id=after>`,
  );
  assert.deepEqual(
    elements.map((element) => element.name),
    ["script", "style", "p"],
  );
  assert.match(elements[0]?.text ?? "", /in-script/);
  assert.equal(elements[1]?.text, "a > b { color: red }");
  assert.equal(elements[2]?.attributes.get("id"), "after");
});

test("scanHtml decodes character references in attribute values", () => {
  const [element] = scanHtml(
    `<a href="/a/?x=1&amp;y=2#&#380;ycie" title="&quot;q&quot; &#x17C; &unknown;">`,
  );
  assert.equal(element?.attributes.get("href"), "/a/?x=1&y=2#życie");
  assert.equal(element?.attributes.get("title"), '"q" ż &unknown;');
  assert.equal(decodeCharacterReferences("&lt;&gt;&apos;"), "<>'");
});

test("scanHtml keeps the first of two attributes with one name, and survives a cut-off tag", () => {
  assert.equal(
    scanHtml(`<a href="/first/" href="/second/">`)[0]?.attributes.get("href"),
    "/first/",
  );
  assert.equal(
    scanHtml(`<p>1 < 2</p><a href="/cut`)[1]?.attributes.get("href"),
    "/cut",
  );
});

test("parseSrcset splits candidates and keeps commas inside addresses", () => {
  assert.deepEqual(parseSrcset("a.png 1x, b.png 2x"), ["a.png", "b.png"]);
  assert.deepEqual(parseSrcset(" a.png 640w,\n  /x/b,c.png 1280w "), [
    "a.png",
    "/x/b,c.png",
  ]);
  assert.deepEqual(parseSrcset("a.png, b.png"), ["a.png", "b.png"]);
  assert.deepEqual(parseSrcset("a.png"), ["a.png"]);
  assert.deepEqual(parseSrcset(""), []);
});

test("scanCss finds url(), @import and image-set() and skips comments", () => {
  const css = `/* url(commented.png) */
    @import "a.css";
    @import url('b.css');
    .x { background: url( c.png ) , URL("d.png"); }
    .y { background: image-set("e.png" 1x, url(f.png) 2x, "g.avif" type("image/avif")); }
    .z { background: url(); }`;
  assert.deepEqual(
    scanCss(css)
      .map((reference) => `${reference.kind} ${reference.url}`)
      .sort(),
    [
      "@import a.css",
      "image-set() e.png",
      "image-set() g.avif",
      "url() b.css",
      "url() c.png",
      "url() d.png",
      "url() f.png",
    ],
  );
});

test("parseMetaRefresh reads the address of a refresh", () => {
  assert.equal(
    parseMetaRefresh("0; url=https://example.net/"),
    "https://example.net/",
  );
  assert.equal(parseMetaRefresh("5;URL='/gods/en/'"), "/gods/en/");
  assert.equal(parseMetaRefresh("0 /gods/en/"), "/gods/en/");
  assert.equal(parseMetaRefresh("30"), undefined);
});
