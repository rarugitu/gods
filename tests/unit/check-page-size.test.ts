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
  ICON_LIMIT,
  LIMITS,
  checkPageSizes,
  drawnCharacters,
  fontRules,
  pageType,
  phoneVersion,
  sizeTable,
} from "../../tools/check/page-size.ts";
import type { PageKinds } from "../../tools/check/page-size.ts";

const temporary: string[] = [];
after(() => {
  for (const directory of temporary) {
    rmSync(directory, { recursive: true, force: true });
  }
});

/** The pages of a small site, as the content knows them. */
const KINDS: PageKinds = new Map([
  ["/en/", "home"],
  ["/en/about/", "plain"],
  ["/en/glossary/", "glossary"],
  ["/en/gods/", "browse"],
  ["/en/greek/", "pantheon"],
  ["/en/greek/zeus/", "god"],
  ["/en/quiz/", "quizzes"],
  ["/en/quiz/greek/", "quiz"],
  ["/en/search/", "search"],
  ["/en/sources/", "sources"],
  ["/preview/en/", "status"],
]);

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
  const { problems, pages } = checkPageSizes({
    directory,
    base,
    kinds: KINDS,
  });
  return {
    pages,
    problems: problems.map(({ file, message }) => `${file}: ${message}`),
  };
}

const page = (head: string, body: string) =>
  `<!doctype html><html lang="en"><head><title>ł</title>${head}</head><body>${body}</body></html>`;
const GOD = "en/greek/zeus/index.html";

test("the type of a page is the one the content gives it", () => {
  const files = [
    "404.html",
    "index.html",
    "en/index.html",
    "en/about/index.html",
    "en/glossary/index.html",
    "en/gods/index.html",
    "en/greek/index.html",
    GOD,
    "en/quiz/index.html",
    "en/quiz/greek/index.html",
    "en/search/index.html",
    "en/sources/index.html",
    "preview/en/index.html",
  ];
  assert.deepEqual(
    files.map((file) => pageType(file, KINDS)),
    [
      "start",
      "start",
      "start",
      "plain",
      "glossary",
      "list",
      "mythology",
      "god",
      "quizzes",
      "quiz",
      "search",
      "sources",
      null,
    ],
  );
});

test("a page that the content does not have is unknown, and fails", () => {
  for (const file of [
    "en/compare/index.html",
    "en/tree/greek/deep/index.html",
    "en/greek/nobody/index.html",
    "en/greek/zeus/more/index.html",
    "en/about.html",
  ]) {
    assert.equal(pageType(file, KINDS), "unknown", file);
    const { problems, pages } = check({ [file]: page("", "Zeus") });
    assert.deepEqual(pages, []);
    assert.equal(problems.length, 1);
    assert.match(problems[0] ?? "", /is no page of the content/);
  }
});

test("fails on every form of loading that it does not count", () => {
  const files = {
    "images/big.webp": bytes(700_000),
    "big.js": bytes(60_000).toString("base64"),
    "a.css": "p{color:red}",
  };
  const forms: [form: RegExp, head: string, body: string][] = [
    [
      /<source srcset>/,
      "",
      '<picture><source srcset="/images/big.webp"><img alt=""></picture>',
    ],
    [
      /url\(\) in a style attribute/,
      "",
      '<p style="background:url(/images/big.webp)">x</p>',
    ],
    [
      /url\(\) in a <style>/,
      "<style>p{background:url(/images/big.webp)}</style>",
      "",
    ],
    [/@import in a <style>/, '<style>@import "/a.css";</style>', ""],
    [
      /<link rel="preload" as="image">/,
      '<link rel="preload" as="image" href="/images/big.webp">',
      "",
    ],
    [
      /<link imagesrcset>/,
      '<link rel="preload" as="image" imagesrcset="/images/big.webp 1x">',
      "",
    ],
    [
      /<link rel="modulepreload">/,
      '<link rel="modulepreload" href="/big.js">',
      "",
    ],
    [/<link rel="prefetch">/, '<link rel="prefetch" href="/big.js">', ""],
    [/<video src>/, "", '<video src="/images/big.webp"></video>'],
    [/<video poster>/, "", '<video poster="/images/big.webp"></video>'],
    [/<iframe src>/, "", '<iframe src="/en/"></iframe>'],
    [/<object data>/, "", '<object data="/images/big.webp"></object>'],
    [/<image href>/, "", '<svg><image href="/images/big.webp"/></svg>'],
    [/<input src>/, "", '<input type="image" src="/images/big.webp">'],
  ];
  for (const [form, head, body] of forms) {
    const { problems } = check({ ...files, [GOD]: page(head, body) });
    assert.ok(
      problems.some(
        (problem) => form.test(problem) && /does not count/.test(problem),
      ),
      `${form}: ${problems.join("\n")}`,
    );
  }
});

test("fails on an address in a stylesheet that is not the one of a font", () => {
  const link = '<link rel="stylesheet" href="/a.css">';
  const problemsOf = (css: string) =>
    check({
      [GOD]: page(link, "x"),
      "a.css": css,
      "b.css": "p{color:red}",
      "f.woff2": bytes(10),
      "images/big.webp": bytes(700_000),
    }).problems;
  const font = "@font-face{font-family:A;src:url(/f.woff2)}";
  assert.deepEqual(problemsOf(`${font}p{filter:url(#here)}`), []);
  for (const css of [
    "p{background:url(/images/big.webp)}",
    "@media print{p{background:url('/images/big.webp')}}",
    'p{background:image-set("/images/big.webp" 1x)}',
    '@import "/b.css";',
    "@font-face{font-family:A;src:url(/f.woff2),url(/images/big.webp)}",
  ]) {
    const problems = problemsOf(font + css);
    assert.equal(problems.length, 1, css);
    assert.match(problems[0] ?? "", /does not count/);
  }
});

test("counts an icon apart, and knows the links that load nothing", () => {
  const head =
    '<link rel="canonical" href="https://example.com/"><link rel="alternate" hreflang="pl" href="/pl/"><link rel="icon" href="/favicon.ico">';
  const problemsOf = (size: number) =>
    check({ [GOD]: page(head, "x"), "favicon.ico": bytes(size) }).problems;
  assert.deepEqual(problemsOf(ICON_LIMIT), []);
  assert.match(problemsOf(ICON_LIMIT + 1)[0] ?? "", /^favicon\.ico: /);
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
