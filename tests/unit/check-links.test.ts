import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { checkLinks } from "../../tools/check/links.ts";

const FIXTURES = join(import.meta.dirname, "fixtures", "check", "links");

/** Runs the check on a fixture site whose address prefix is `/gods`. */
function check(fixture: string, base = "/gods") {
  return checkLinks({
    directory: join(FIXTURES, fixture),
    site: "https://example.org",
    base,
  });
}

/** `file: address` of every problem, to compare at a glance. */
function found(fixture: string, base = "/gods"): string[] {
  return check(fixture, base).problems.map(
    (problem) => `${problem.file}: ${problem.url}`,
  );
}

test("a site without broken links passes", () => {
  const result = check("clean");
  assert.deepEqual(result.problems, []);
  assert.equal(result.files, 6);
  // The check did look at the links: a run that reads nothing proves nothing.
  assert.ok(result.links >= 30, `only ${result.links} addresses were read`);
});

test("a link to a page that does not exist fails", () => {
  const { problems } = check("broken-link");
  assert.equal(problems.length, 1);
  assert.equal(problems[0]?.file, "index.html");
  assert.equal(problems[0]?.url, "/gods/pl/");
  assert.equal(problems[0]?.line, 10);
  assert.match(
    problems[0]?.message ?? "",
    /leads nowhere: .*pl\/index\.html does not exist/,
  );
});

test("a fragment that holds a state sets fields the page has, to choices it offers", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "links-test-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, "list"));
  writeFileSync(
    join(directory, "list", "index.html"),
    `<input name="q"><select name="first"><option value="">–</option><option value="a/b">B</option></select><select><option value="a/c">C</option></select>`,
  );
  const states = [
    "first=a%2Fb",
    "q=any+words",
    "first=a%2Fb&q=x",
    "first=a%2Fc",
    "second=a%2Fb",
    "first=a%2Fb&second=a%2Fb",
  ];
  writeFileSync(
    join(directory, "index.html"),
    states.map((state) => `<a href="/list/#${state}">x</a>`).join("\n"),
  );
  const { problems } = checkLinks({
    directory,
    site: "https://example.org",
    base: "/",
  });
  assert.deepEqual(
    problems.map(({ url }) => url),
    states.slice(3).map((state) => `/list/#${state}`),
  );
  assert.match(problems[0]?.message ?? "", /"a\/c".*does not offer/);
  assert.match(problems[1]?.message ?? "", /no field of that name/);
});

test("a fragment that names no id of the target page fails", () => {
  const { problems } = check("broken-fragment");
  assert.deepEqual(
    problems.map((problem) => problem.url),
    ["/gods/en/#family", "#sources"],
  );
  assert.match(
    problems[0]?.message ?? "",
    /"#family".*en\/index\.html has no element with that id/,
  );
  assert.match(
    problems[1]?.message ?? "",
    /"#sources".*index\.html has no element with that id/,
  );
});

test("a link to the site's own host over http: is checked like any other", () => {
  assert.deepEqual(found("plain-http"), [
    "index.html: http://example.org/gods/pl/",
    "index.html: http://example.org/gods/en/#family",
  ]);
});

test("an internal link without the address prefix fails", () => {
  assert.deepEqual(found("outside-base"), [
    "index.html: /en/",
    "index.html: ../other-site/",
    "index.html: https://example.org/en/",
  ]);
  assert.match(
    check("outside-base").problems[0]?.message ?? "",
    /does not start with the address prefix "\/gods\/"/,
  );
});

test("pages written for one address prefix fail under another", () => {
  // The `clean` fixture hard-codes `/gods`: under another prefix it fails.
  assert.ok(found("clean", "/x").length > 0);
  assert.ok(found("clean", "/").length > 0);
});

test("a link to a directory without the closing slash fails", () => {
  assert.deepEqual(found("no-slash"), [
    "en/index.html: /gods",
    "index.html: /gods/en",
  ]);
  const { problems } = check("no-slash");
  assert.match(
    problems[0]?.message ?? "",
    /address prefix without the closing "\/"/,
  );
  assert.match(
    problems[1]?.message ?? "",
    /directory without the closing "\/"/,
  );
});

test("a page-relative link in 404.html fails, because that page is served at any address", () => {
  assert.deepEqual(found("relative-404"), ["404.html: en/"]);
});

test("a stylesheet that names a missing file fails", () => {
  assert.deepEqual(found("broken-css"), [
    "_astro/site.css: ../img/missing.png",
    "_astro/site.css: ./missing.css",
  ]);
});
