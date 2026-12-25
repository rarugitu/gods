import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

import {
  BUILD_ENV,
  SiteConfigError,
  describeBuild,
  loadSiteConfig,
  resolveBuild,
  siteState,
} from "../../tools/lib/site.ts";

const FIXTURE = "tests/fixtures/site-content";
const root = process.cwd();

function resolve(
  env: Record<string, string | undefined>,
  options: { released?: boolean; dev?: boolean } = {},
) {
  return resolveBuild({
    released: options.released ?? false,
    env,
    dev: options.dev ?? false,
    root,
  });
}

// The owner gave the final yes on 2026-12-25; only the owner takes it back.
test("the repository is released: only the owner switches that", () => {
  assert.equal(loadSiteConfig().released, true);
});

test("a build is the public build unless it is asked to be a draft", () => {
  const settings = resolve({});
  assert.equal(settings.mode, "public");
  assert.equal(settings.state, "coming-soon");
  assert.equal(settings.released, false);
  assert.equal(settings.contentRoot, root);
  assert.deepEqual(settings.overrides, []);
  // An empty variable is no variable.
  assert.equal(resolve({ NUMINA_BUILD: "" }).mode, "public");
  assert.equal(resolve({ NUMINA_BUILD: "  " }).mode, "public");
  assert.equal(
    resolve({ NUMINA_BUILD: "public" }, { dev: true }).mode,
    "public",
  );
});

test("the release switch alone opens the public build", () => {
  assert.equal(resolve({}, { released: true }).state, "released");
  assert.equal(resolve({}, { released: false }).state, "coming-soon");
  assert.equal(siteState("public", true), "released");
  assert.equal(siteState("public", false), "coming-soon");
  // The switch does not matter to the draft build.
  assert.equal(siteState("draft", true), "draft");
  assert.equal(siteState("draft", false), "draft");
});

test("NUMINA_BUILD=draft and the development server make the draft build", () => {
  assert.equal(resolve({ NUMINA_BUILD: "draft" }).state, "draft");
  assert.equal(resolve({}, { dev: true }).state, "draft");
  assert.equal(resolve({}, { dev: true, released: true }).state, "draft");
});

test("a value that is not understood stops the build", () => {
  for (const value of ["drafts", "Draft", "true", "1", "preview"]) {
    assert.throws(() => resolve({ NUMINA_BUILD: value }), {
      name: "SiteConfigError",
      message: /NUMINA_BUILD must be "draft" or "public"/,
    });
  }
  for (const value of ["yes", "1", "TRUE", "released"]) {
    assert.throws(() => resolve({ NUMINA_RELEASED: value }), {
      name: "SiteConfigError",
      message: /NUMINA_RELEASED must be "true" or "false"/,
    });
  }
  assert.throws(
    () => resolve({ NUMINA_CONTENT_ROOT: "tests/no-such-folder" }),
    SiteConfigError,
  );
});

test("the overrides for the checks are honoured and reported", () => {
  const settings = resolve({
    NUMINA_RELEASED: "true",
    NUMINA_CONTENT_ROOT: FIXTURE,
  });
  assert.equal(settings.state, "released");
  assert.equal(settings.contentRoot, join(root, FIXTURE));
  assert.deepEqual(settings.overrides, [
    "NUMINA_RELEASED=true",
    `NUMINA_CONTENT_ROOT=${FIXTURE}`,
  ]);
  assert.match(describeBuild(settings), /released: approved pages only/);
  assert.match(
    describeBuild(settings),
    /overrides from the environment: NUMINA_RELEASED=true, NUMINA_CONTENT_ROOT=/,
  );
  // The override can close the switch as well as open it.
  assert.equal(
    resolve({ NUMINA_RELEASED: "false" }, { released: true }).state,
    "coming-soon",
  );
  assert.equal(
    resolve({ NUMINA_CONTENT_ROOT: join(root, FIXTURE) }).contentRoot,
    join(root, FIXTURE),
  );
});

test("the build log says which site is built", () => {
  assert.match(describeBuild(resolve({})), /"coming soon" page alone$/);
  assert.match(
    describeBuild(resolve({ NUMINA_BUILD: "draft" })),
    /DRAFT build/,
  );
  assert.doesNotMatch(describeBuild(resolve({})), /overrides/);
});

test("the build reads these three variables and no other", () => {
  assert.deepEqual(Object.values(BUILD_ENV).sort(), [
    "NUMINA_BUILD",
    "NUMINA_CONTENT_ROOT",
    "NUMINA_RELEASED",
  ]);
});
