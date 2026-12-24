import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

import {
  SiteConfigError,
  absoluteUrl,
  baseDirectory,
  joinBase,
  loadSiteConfig,
} from "../../tools/lib/site.ts";

const FIXTURES = join(import.meta.dirname, "fixtures", "site");

test("joinBase puts the address prefix in front of a site path", () => {
  assert.equal(joinBase("/gods", "/en/"), "/gods/en/");
  assert.equal(joinBase("/gods", "/"), "/gods/");
  assert.equal(joinBase("/gods", "/en/#main"), "/gods/en/#main");
  assert.equal(
    joinBase("/gods", "/scripts/a.js?v=1"),
    "/gods/scripts/a.js?v=1",
  );
});

test("joinBase honours any prefix, so the prefix is one setting", () => {
  assert.equal(joinBase("/", "/en/"), "/en/");
  assert.equal(joinBase("/", "/"), "/");
  assert.equal(joinBase("/x", "/en/"), "/x/en/");
  assert.equal(joinBase("/a/b", "/pl/"), "/a/b/pl/");
  // A prefix written with a closing "/" gives the same address.
  assert.equal(joinBase("/x/", "/en/"), "/x/en/");
});

test("joinBase refuses a path that is not a site path", () => {
  assert.throws(() => joinBase("/gods", "en/"), SiteConfigError);
  assert.throws(() => joinBase("/gods", ""), SiteConfigError);
  assert.throws(
    () => joinBase("/gods", "//other.example/en/"),
    SiteConfigError,
  );
});

test("baseDirectory is the prefix with a closing slash", () => {
  assert.equal(baseDirectory("/gods"), "/gods/");
  assert.equal(baseDirectory("/"), "/");
});

test("absoluteUrl joins origin, prefix and path", () => {
  const config = {
    site: "https://example.org",
    base: "/gods",
    released: false,
  };
  assert.equal(absoluteUrl(config, "/pl/"), "https://example.org/gods/pl/");
  assert.equal(
    absoluteUrl({ ...config, base: "/" }, "/pl/"),
    "https://example.org/pl/",
  );
});

test("the repository's site.config.json is valid and not released", () => {
  const config = loadSiteConfig();
  assert.equal(config.site, "https://numina.pieszy.dev");
  assert.equal(config.base, "/");
  assert.equal(config.released, false);
  assert.equal(config.issues, "https://github.com/rarugitu/gods/issues/new");
});

test("loadSiteConfig reads other prefixes", () => {
  assert.equal(loadSiteConfig(join(FIXTURES, "base-root")).base, "/");
  const config = loadSiteConfig(join(FIXTURES, "base-x"));
  assert.equal(config.base, "/x");
  assert.equal(config.released, true);
});

test("loadSiteConfig refuses a wrong file with a message that names it", () => {
  assert.throws(() => loadSiteConfig(join(FIXTURES, "bad-base")), {
    name: "SiteConfigError",
    message: /bad-base.*site\.config\.json: base: /s,
  });
  assert.throws(() => loadSiteConfig(join(FIXTURES, "bad-site")), {
    name: "SiteConfigError",
    message: /site: .*origin without a path/s,
  });
  assert.throws(() => loadSiteConfig(join(FIXTURES, "unknown-key")), {
    name: "SiteConfigError",
    message: /bse/,
  });
  assert.throws(() => loadSiteConfig(join(FIXTURES, "no-such-directory")), {
    name: "SiteConfigError",
    message: /Cannot read/,
  });
});
