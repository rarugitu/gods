import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

import {
  checkOutsideRequests,
  findInCss,
  findInHtml,
  findInScript,
  isOutside,
} from "../../tools/check/outside-requests.ts";

const FIXTURES = join(
  import.meta.dirname,
  "fixtures",
  "check",
  "outside-requests",
);
const SITE = "https://example.org";

test("isOutside tells the site's own addresses from others", () => {
  for (const own of [
    "site.css",
    "/gods/site.css",
    "../img/a.png",
    "#main",
    "",
    "https://example.org/gods/site.css",
    "//example.org/gods/site.css",
    "data:image/png;base64,AAAA",
    "blob:https://example.org/1234",
    "mailto:someone@example.org",
  ]) {
    assert.equal(isOutside(own, SITE), false, own);
  }
  for (const outside of [
    "https://cdn.example.net/x.js",
    "//cdn.example.net/x.js",
    "\\\\cdn.example.net\\x.js",
    "HTTPS://CDN.EXAMPLE.NET/x.js",
    " https://cdn.example.net/x.js ",
    "https://example.org.evil.example/x.js",
    "https://sub.example.org/x.js",
    "https://example.org:8443/x.js",
    "http://example.org/gods/x.js",
    "wss://live.example.net/socket",
  ]) {
    assert.equal(isOutside(outside, SITE), true, outside);
  }
});

test("a site that loads everything from itself passes, hyperlinks to other sites included", () => {
  const result = checkOutsideRequests({
    directory: join(FIXTURES, "clean"),
    site: SITE,
  });
  assert.deepEqual(result.problems, []);
  assert.equal(result.files, 3);
});

test("every way of loading from another server fails", () => {
  const { problems } = checkOutsideRequests({
    directory: join(FIXTURES, "outside"),
    site: SITE,
  });
  const byFile = new Map<string, string[]>();
  for (const problem of problems) {
    byFile.set(problem.file, [
      ...(byFile.get(problem.file) ?? []),
      problem.url,
    ]);
  }
  assert.deepEqual(
    Object.fromEntries([...byFile].sort(([a], [b]) => a.localeCompare(b))),
    {
      "alternate-stylesheet.html": ["https://styles.example.net/dark.css"],
      "base.html": ["https://elsewhere.example.net/"],
      "fonts.css": [
        "https://fonts.example.net/serif.css",
        "https://fonts.example.net/serif.woff2",
        "https://images.example.net/hero.png",
      ],
      "form.html": ["https://forms.example.net/collect"],
      "icon.html": ["https://icons.example.net/favicon.png"],
      "iframe.html": ["https://video.example.net/embed/1"],
      "image.html": [
        "https://images.example.net/zeus.jpg",
        "https://images.example.net/zeus@2x.jpg",
      ],
      "import-map.html": ["https://cdn.example.net/lib.js"],
      "inline-script.html": ["https://api.example.net/count"],
      "inline-style.html": [
        "https://fonts.example.net/serif.css",
        "https://images.example.net/paper.png",
      ],
      "loader.js": [
        "https://cdn.example.net/module.js",
        "https://stats.example.net/beacon",
        "https://api.example.net/data",
        "//images.example.net/pixel.gif",
        "wss://live.example.net/socket",
      ],
      "media.html": [
        "https://images.example.net/poster.jpg",
        "https://media.example.net/subtitles.vtt",
        "https://media.example.net/thing.swf",
      ],
      "meta-refresh.html": ["https://elsewhere.example.net/"],
      "module.mjs": ["https://cdn.example.net/thing.js"],
      "picture.svg": ["https://images.example.net/inside-svg.png"],
      "ping.html": ["https://stats.example.net/click"],
      "plain-http.html": ["http://example.org/gods/app.js"],
      "preconnect.html": ["https://fonts.example.net"],
      "protocol-relative.html": ["//cdn.example.net/library.js"],
      "script.html": ["https://cdn.example.net/library.js"],
      "srcdoc.html": ["https://images.example.net/inside-a-frame.png"],
      "stylesheet.html": ["https://fonts.example.net/css?family=Serif"],
      "svg-use.html": ["https://icons.example.net/sprite.svg#zeus"],
    },
  );
});

test("a problem says where it is and how the address would be loaded", () => {
  const { problems } = checkOutsideRequests({
    directory: join(FIXTURES, "outside"),
    site: SITE,
  });
  const stylesheet = problems.find(
    (problem) => problem.file === "stylesheet.html",
  );
  assert.equal(stylesheet?.line, 6);
  assert.equal(stylesheet?.message, '<link rel="stylesheet"> loads it');
  const script = problems.find(
    (problem) => problem.file === "inline-script.html",
  );
  assert.equal(script?.line, 7);
  assert.equal(script?.message, "a script loads it");
});

test("a hyperlink is allowed, the same address as a resource is not", () => {
  const address = "https://archive.org/details/some-book";
  assert.deepEqual(findInHtml(`<a href="${address}">scan</a>`, SITE), []);
  assert.deepEqual(findInHtml(`<area href="${address}">`, SITE), []);
  assert.deepEqual(
    findInHtml(`<link rel="canonical" href="${address}">`, SITE),
    [],
  );
  assert.equal(findInHtml(`<link href="${address}">`, SITE).length, 1);
  assert.equal(
    findInHtml(`<link rel="alternate stylesheet" href="${address}">`, SITE)
      .length,
    1,
  );
  assert.equal(findInHtml(`<img src="${address}">`, SITE).length, 1);
  assert.equal(
    findInHtml(`<a href="/gods/" ping="${address}">x</a>`, SITE).length,
    1,
  );
});

test("styles and scripts are read for the addresses they load", () => {
  assert.deepEqual(findInCss(`a { background: url(/gods/a.png) }`, SITE), []);
  assert.equal(
    findInCss(`@import 'https://fonts.example.net/a.css';`, SITE)[0]?.message,
    "a stylesheet loads it with @import",
  );
  assert.deepEqual(
    findInScript(
      `fetch("/gods/data.json"); location.href = "https://archive.org/";`,
      SITE,
    ),
    [],
  );
  assert.equal(
    findInScript("fetch(\n  `https://api.example.net/v1`)", SITE)[0]?.url,
    "https://api.example.net/v1",
  );
  assert.equal(
    findInScript(`el.setAttribute('src', 'https://cdn.example.net/a.js')`, SITE)
      .length,
    1,
  );
});
