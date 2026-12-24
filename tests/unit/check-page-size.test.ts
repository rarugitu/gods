// The size limit of a page (tools/check/page-size.ts), on small sites made
// here: what is counted, and which mistakes it catches.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { gzipSync } from "node:zlib";

import {
  IMAGE_LIMIT,
  INDEX_LIMIT,
  LIMITS,
  checkPageSizes,
  drawnCharacters,
  fontRules,
  pageType,
  phoneVersion,
  sizeTable,
} from "../../tools/check/page-size.ts";

const temporary: string[] = [];
after(() => {
  for (const directory of temporary) {
    rmSync(directory, { recursive: true, force: true });
  }
});

/** Bytes that no packing makes smaller. */
const bytes = (size: number) => randomBytes(size);

function check(
  files: Readonly<Record<string, string | Uint8Array>>,
  base = "/",
) {
  const directory = mkdtempSync(join(tmpdir(), "numina-size-"));
  temporary.push(directory);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), content);
  }
  const { problems, pages } = checkPageSizes({ directory, base });
  return {
    pages,
    problems: problems.map(({ file, message }) => `${file}: ${message}`),
  };
}

const page = (head: string, body: string) =>
  `<!doctype html><html lang="en"><head><title>ł</title>${head}</head><body>${body}</body></html>`;
const GOD = "en/greek/zeus/index.html";

test("the type of a page is told by its place", () => {
  const files = [
    "404.html",
    "index.html",
    "en/index.html",
    "en/about/index.html",
    "en/glossary/index.html",
    "en/gods/index.html",
    "en/greek/index.html",
    GOD,
    "en/search/index.html",
    "en/sources/index.html",
    "preview/en/index.html",
  ];
  assert.deepEqual(
    files.map((file) => pageType(file, files)),
    [
      "start",
      "start",
      "start",
      "plain",
      "glossary",
      "list",
      "mythology",
      "god",
      "search",
      "sources",
      null,
    ],
  );
});

test("adds up what a first visit loads, text as it is packed", () => {
  const css = `@font-face{font-family:A;font-style:normal;src:url(/x/_astro/latin.woff2) format("woff2");unicode-range:U+??}
@font-face{font-family:A;font-style:italic;src:url("/x/_astro/italic.woff2");unicode-range:U+0-FF}
@font-face{font-family:A;src:url(/x/_astro/polish.woff2);unicode-range:U+104-107,U+142}`;
  const html = page(
    `<link rel="stylesheet" href="/x/_astro/a.css"><link rel="preload" as="font" href="/x/_astro/latin.woff2"><script type="module" src="/x/scripts/a.js"></script>`,
    `Zeus <img src="/x/images/z.1600.webp" srcset="/x/images/z.480.webp 480w, /x/images/z.960.webp 960w, /x/images/z.1600.webp 1600w"><img loading="lazy" src="/x/images/later.webp">`,
  );
  const module = 'import { b } from "./b.js";\nb();\n';
  const other = "export const b = () => {};\n";
  const { problems, pages } = check(
    {
      [GOD]: html,
      "_astro/a.css": css,
      "_astro/latin.woff2": bytes(1000),
      "_astro/italic.woff2": bytes(2000),
      "_astro/polish.woff2": bytes(4000),
      "scripts/a.js": module,
      "scripts/b.js": other,
      "images/z.480.webp": bytes(100),
      "images/z.960.webp": bytes(200),
      "images/z.1600.webp": bytes(400),
      "images/later.webp": bytes(800),
    },
    "/x",
  );
  assert.deepEqual(problems, []);
  assert.deepEqual(pages, [
    {
      file: GOD,
      type: "god",
      sizes: {
        page: gzipSync(html).length,
        styles: gzipSync(css).length,
        scripts: gzipSync(module).length + gzipSync(other).length,
        // Nothing is in italics, and the "ł" of the title is not drawn.
        fonts: 1000,
        images: 200,
      },
    },
  ]);
  assert.match(sizeTable(pages), /god .*1\.0 of 200/);
});

test("catches a picture served as it is stored", () => {
  const { problems } = check({
    [GOD]: page("", '<img src="/images/zeus.jpg">'),
    "images/zeus.jpg": bytes(IMAGE_LIMIT + 1),
  });
  assert.equal(problems.length, 2);
  assert.match(problems[0] ?? "", /images: 800\.0 kB, more than the 350\.0 kB/);
  assert.match(problems[1] ?? "", /^images\/zeus\.jpg: .*more than the 800/);
});

test("catches a list whose pictures all load at once", () => {
  const cards = Array.from({ length: 42 }, (_, i) => `images/${i}.480.webp`);
  const files = Object.fromEntries(cards.map((file) => [file, bytes(35_000)]));
  const list = (loading: string) =>
    check({
      ...files,
      "en/gods/index.html": page(
        "",
        cards.map((file) => `<img ${loading} src="/${file}">`).join(""),
      ),
    }).problems;
  assert.deepEqual(list('loading="lazy"'), []);
  assert.match(list("")[0] ?? "", /images: 1470\.0 kB/);
});

test("catches a font too many, a long page and a large index", () => {
  const { problems } = check({
    "en/about/index.html": page(
      '<link rel="stylesheet" href="/a.css">',
      `<em>ł</em>${bytes(LIMITS.plain.page).toString("base64")}`,
    ),
    "a.css":
      '@font-face{font-style:italic;src:url("f.woff2");unicode-range:U+0100-02BA}',
    "f.woff2": bytes(LIMITS.plain.fonts + 1),
    "search/en.json": bytes(INDEX_LIMIT + 1),
  });
  assert.equal(problems.length, 3);
  assert.match(problems[0] ?? "", /about.*: page: /);
  assert.match(problems[1] ?? "", /about.*: fonts: /);
  assert.match(problems[2] ?? "", /^search\/en\.json: /);
});

test("names a file that the build does not have", () => {
  const { problems } = check({
    [GOD]: page("", '<img src="/images/no.webp">'),
  });
  assert.match(problems[0] ?? "", /the build has no such file/);
});

test("reads the letters of a page, those in italics apart", () => {
  const { normal, italic } = drawnCharacters(
    '<title>x</title><p title="y">a<cite>b&#322;</cite><img alt="z > q">c</p>',
  );
  const text = (set: ReadonlySet<number>) => String.fromCodePoint(...set);
  assert.equal(text(normal), "ac");
  assert.equal(text(italic), "bł");
});

test("reads the ranges of a font, and the version a phone takes", () => {
  assert.deepEqual(
    fontRules("@font-face{src:url(a.woff2);unicode-range:U+1F??, U+2191}"),
    [
      {
        address: "a.woff2",
        italic: false,
        ranges: [
          [0x1f00, 0x1fff],
          [0x2191, 0x2191],
        ],
      },
    ],
  );
  assert.equal(phoneVersion("/a 480w, /b 960w, /c 1600w"), "/b");
  assert.equal(phoneVersion("/a 480w, /b 700w"), "/b");
});
