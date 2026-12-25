// The link that reports an error: the address the site makes
// (src/lib/report.ts), and the check that every page has its own.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import { reportUrl } from "../../src/lib/report.ts";
import { checkOutsideRequests } from "../../tools/check/outside-requests.ts";
import { checkReportLinks } from "../../tools/check/report-links.ts";

const temporary: string[] = [];
after(() => {
  for (const directory of temporary) {
    rmSync(directory, { recursive: true, force: true });
  }
});

const ISSUES = "https://example.org/issues/new";
const config = { site: "https://example.com", base: "/x", issues: ISSUES };
const languages = [
  { code: "en", name: "English", default: true },
  { code: "pl", name: "Polski", default: false },
];

const linkTo = (lang: string, path: string | null): string => {
  const language = languages.find((item) => item.code === lang);
  assert.ok(language !== undefined);
  return reportUrl(ISSUES, loadInterfaceTexts(lang).report, {
    page: path ?? "Not found",
    address: path === null ? null : `https://example.com/x${path}`,
    language,
  });
};
const page = (lang: string, ...links: readonly string[]): string =>
  `<!doctype html><html lang="${lang}"><body>${links.map((href) => `<a href="${href.replaceAll("&", "&amp;")}">x</a>`).join("")}</body></html>`;

function check(files: Readonly<Record<string, string>>) {
  const directory = mkdtempSync(join(tmpdir(), "numina-report-"));
  temporary.push(directory);
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), text);
  }
  assert.deepEqual(
    checkOutsideRequests({ directory, site: config.site }).problems,
    [],
    "a link is no request",
  );
  return checkReportLinks({ directory, config, languages }).problems.map(
    (problem) => `${problem.file}: ${problem.message}`,
  );
}

test("the report names the page and its language, in the words of that language", () => {
  const url = new URL(linkTo("pl", "/pl/a/b/"));
  assert.equal(`${url.origin}${url.pathname}`, ISSUES);
  assert.deepEqual([...url.searchParams.keys()], ["title", "body"]);
  assert.equal(url.searchParams.get("title"), "Błąd na stronie: /pl/a/b/");
  assert.match(
    url.searchParams.get("body") ?? "",
    /^Strona: https:\/\/example\.com\/x\/pl\/a\/b\/\nJęzyk: Polski \(pl\)\n\nCo się nie zgadza:\n$/,
  );
  // "Not found" asks for the address, which the page cannot know.
  assert.match(
    new URL(linkTo("en", null)).searchParams.get("body") ?? "",
    /^Page: \(please add the address here\)\nLanguage: English \(en\)\n/,
  );
});

test("a site whose every page has its own link passes", () => {
  assert.deepEqual(
    check({
      "index.html": page("en", linkTo("en", "/")),
      "404.html": page("en", linkTo("en", null), linkTo("pl", null)),
      "en/index.html": page("en", linkTo("en", "/en/"), "https://example.org/"),
      "pl/a/index.html": page("pl", linkTo("pl", "/pl/a/")),
    }),
    [],
  );
});

test("a page without a link, with two, or with that of another page fails", () => {
  const good = linkTo("pl", "/pl/a/");
  const cases: readonly (readonly [string, RegExp])[] = [
    [page("pl"), /has 0 links/],
    [page("pl", good, good), /has 2 links/],
    [
      page("pl", linkTo("pl", "/pl/b/")),
      /names https:\S+\/pl\/b\/, not https:\S+\/pl\/a\/$/,
    ],
    [page("pl", linkTo("en", "/pl/a/")), /does not name the language .*\(pl\)/],
    [page("pl", ISSUES), /has no title/],
  ];
  for (const [html, expected] of cases) {
    const problems = check({ "pl/a/index.html": html });
    assert.ok(
      problems.some((problem) => expected.test(problem)),
      `${String(expected)}: ${problems.join(" | ")}`,
    );
  }
});

test('"not found" has a link for each language, and none names an address', () => {
  const [en, pl] = [linkTo("en", null), linkTo("pl", null)];
  const cases: readonly (readonly [string, RegExp])[] = [
    [page("en", en), /has 1 links .*, not one for each language/],
    [page("en", en, en), /does not name the language of the part \(pl\)/],
    [page("en", pl, en), /does not name the language of the part \(en\)/],
    [page("en", linkTo("en", "/404/"), pl), /not none$/],
  ];
  for (const [html, expected] of cases) {
    assert.match(check({ "404.html": html })[0] ?? "", expected);
  }
});
