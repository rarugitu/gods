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
      "character-references.html": [
        "https://cdn.example.net/hidden.js",
        "//images.example.net/hidden.png",
      ],
      "comment.html": [
        "https://cdn.example.net/after-a-comment.js",
        "https://cdn.example.net/after-another.js",
      ],
      "event-handler.html": ["https://stats.example.net/error"],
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
      "javascript-url.html": ["https://api.example.net/from-a-frame"],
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
      "minified.css": [
        "https://fonts.example.net/minified.css",
        "https://images.example.net/after-a-string.png",
        "https://images.example.net/escaped.png",
      ],
      "module.mjs": ["https://cdn.example.net/thing.js"],
      "picture.svg": ["https://images.example.net/inside-svg.png"],
      "ping.html": ["https://stats.example.net/click"],
      "plain-http.html": ["http://example.org/gods/app.js"],
      "preconnect.html": ["https://fonts.example.net"],
      "protocol-relative.html": ["//cdn.example.net/library.js"],
      "script-type.html": ["https://api.example.net/old-type"],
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

test("an address hidden from a quick reading is still found", () => {
  const hidden: readonly string[] = [
    // An event handler and a `javascript:` address are scripts.
    `<body onload="new Image().src = 'https://stats.example.net/p.gif'">`,
    `<a href="javascript:fetch('https://api.example.net/x')">x</a>`,
    // Character references a browser reads: named, and numeric without ";".
    `<img src="&sol;&sol;images.example.net/a.png">`,
    `<img src="h&Tab;ttps&colon;&bsol;&bsol;images.example.net/a.png">`,
    `<img src="&#x2f&#x2f;images.example.net/a.png">`,
    // A comment ends where a browser ends it.
    `<!---><img src="https://images.example.net/a.png"><!-- -->`,
    // The stylesheet of an SVG file that is opened on its own.
    `<?xml-stylesheet type="text/css" href="https://styles.example.net/a.css"?><svg xmlns="http://www.w3.org/2000/svg"/>`,
    // Any inline script is read, whatever type it claims.
    `<script type="text/jscript">fetch("https://api.example.net/x")</script>`,
  ];
  for (const source of hidden) {
    assert.equal(findInHtml(source, SITE).length, 1, source);
  }
  for (const css of [
    `@import"https://fonts.example.net/a.css";`,
    `a{background:u\\72l(https://images.example.net/a.png)}`,
    `a{background:url("https\\3a //images.example.net/a.png")}`,
    `a{background:url("\\2f\\2fimages.example.net/a.png")}`,
    `a{content:"/*";background:url(https://images.example.net/a.png);quotes:"*/"}`,
  ]) {
    assert.equal(findInCss(css, SITE).length, 1, css);
  }
  // The same on the site's own addresses is no finding.
  assert.deepEqual(
    findInHtml(
      `<body onload="fetch('/gods/a.json')"><img src="&sol;gods&sol;a.png"><!----><a href="javascript:void(0)">x</a>`,
      SITE,
    ),
    [],
  );
  assert.deepEqual(
    findInCss(`@import"./a.css";a{background:url("\\2fgods/a.png")}`, SITE),
    [],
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
