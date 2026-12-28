import assert from "node:assert/strict";
import { test } from "node:test";

import {
  STEPS,
  contentCommand,
  reportLinksCommand,
  sourcesPageCommand,
} from "../../tools/check.ts";
import { loadSiteConfig } from "../../tools/lib/site.ts";
import {
  UsageError,
  allPassed,
  formatSummary,
  needsOf,
  parseArguments,
  runSteps,
  selectSteps,
  validateSteps,
} from "../../tools/check/runner.ts";
import type { Step } from "../../tools/check/runner.ts";

const SAMPLE: readonly Step[] = [
  { name: "lint", command: "lint-command" },
  { name: "build", command: "build-command" },
  { name: "links", command: "links-command", needs: "build" },
  { name: "unit", command: "unit-command" },
];

/** Runs the sample steps; the named commands fail. Returns what was run. */
function run(steps: readonly Step[], failing: readonly string[]) {
  const ran: string[] = [];
  let clock = 0;
  const results = runSteps(
    steps,
    (command) => {
      ran.push(command);
      return !failing.includes(command);
    },
    () => {},
    () => (clock += 500),
  );
  return { ran, results };
}

test("every step runs in order and all pass", () => {
  const { ran, results } = run(SAMPLE, []);
  assert.deepEqual(ran, [
    "lint-command",
    "build-command",
    "links-command",
    "unit-command",
  ]);
  assert.deepEqual(
    results.map((result) => result.status),
    ["passed", "passed", "passed", "passed"],
  );
  assert.equal(allPassed(results), true);
  assert.match(formatSummary(results), /All 4 steps passed\./);
});

test("a failing step fails the run, and the later steps still run", () => {
  const { ran, results } = run(SAMPLE, ["lint-command"]);
  assert.deepEqual(ran, [
    "lint-command",
    "build-command",
    "links-command",
    "unit-command",
  ]);
  assert.equal(allPassed(results), false);
  const summary = formatSummary(results);
  assert.match(summary, /FAIL {2}lint/);
  assert.match(summary, /PASS {2}unit/);
  assert.match(summary, /1 of 4 steps did not pass: lint\./);
});

test("a step is skipped, and not passed, when the step it needs failed", () => {
  const { ran, results } = run(SAMPLE, ["build-command"]);
  assert.deepEqual(ran, ["lint-command", "build-command", "unit-command"]);
  assert.deepEqual(
    results.map((result) => result.status),
    ["passed", "failed", "skipped", "passed"],
  );
  assert.equal(allPassed(results), false);
  const summary = formatSummary(results);
  assert.match(summary, /SKIP {2}links {2}"build" did not pass/);
  assert.match(summary, /2 of 4 steps did not pass: build, links\./);
});

test("a step that needs several steps is skipped when any of them failed", () => {
  const steps: readonly Step[] = [
    { name: "build", command: "build-command" },
    { name: "fixture", command: "fixture-command" },
    {
      name: "browser",
      command: "browser-command",
      needs: ["build", "fixture"],
    },
  ];
  assert.deepEqual(run(steps, []).ran, [
    "build-command",
    "fixture-command",
    "browser-command",
  ]);
  for (const failing of ["build-command", "fixture-command"]) {
    const { ran, results } = run(steps, [failing]);
    assert.deepEqual(ran, ["build-command", "fixture-command"]);
    assert.equal(results[2]?.status, "skipped");
    assert.equal(allPassed(results), false);
  }
  assert.throws(
    () =>
      validateSteps([
        { name: "build", command: "x" },
        { name: "browser", command: "x", needs: ["build", "fixture"] },
      ]),
    /needs "fixture", which is not an earlier step/,
  );
});

test("--only runs the named steps alone, in the order of the list", () => {
  const selected = selectSteps(SAMPLE, ["links", "lint"]);
  assert.deepEqual(
    selected.map((step) => step.name),
    ["lint", "links"],
  );
  // The needed step was not asked for, so the step runs on what is there.
  assert.deepEqual(run(selected, []).ran, ["lint-command", "links-command"]);
  assert.throws(() => selectSteps(SAMPLE, ["lnit"]), UsageError);
});

test("a run of no steps is not a pass", () => {
  assert.equal(allPassed([]), false);
});

test("the command line is read strictly", () => {
  assert.deepEqual(parseArguments([]), { list: false, help: false, only: [] });
  assert.deepEqual(parseArguments(["--list"]), {
    list: true,
    help: false,
    only: [],
  });
  assert.deepEqual(
    parseArguments(["--only", "lint", "--only=unit,build"]).only,
    ["lint", "unit", "build"],
  );
  assert.throws(() => parseArguments(["--only"]), UsageError);
  assert.throws(() => parseArguments(["--only", "--list"]), UsageError);
  assert.throws(() => parseArguments(["--skip", "lint"]), UsageError);
});

test("a list with a repeated name or an unknown need is refused", () => {
  assert.throws(
    () => validateSteps([...SAMPLE, { name: "lint", command: "x" }]),
    /Two steps are named "lint"/,
  );
  assert.throws(
    () => validateSteps([{ name: "links", command: "x", needs: "build" }]),
    /not an earlier step/,
  );
});

test("the repository's list of steps is valid and holds every kind of check", () => {
  validateSteps(STEPS);
  const names = STEPS.map((step) => step.name);
  for (const name of [
    "format",
    "lint",
    "types",
    "unit",
    "sources",
    "names",
    "passages",
    "content",
    "evidence",
    "sheets",
    "build",
    "links",
    "outside-requests",
    "public-build",
    "release-switch",
    "draft-links",
    "report-links",
    "sources-page",
    "page-size",
    "browser",
  ]) {
    assert.ok(names.includes(name), `the step "${name}" is missing`);
  }
  // The checks of the repository's own books and pages run on what is in
  // the repository: their unit tests alone would prove them on fixtures only.
  const commandOf = (name: string): string =>
    STEPS.find((step) => step.name === name)?.command ?? "";
  assert.equal(commandOf("sources"), "node tools/sources/verify.ts --complete");
  assert.equal(commandOf("names"), "node tools/sources/names.ts verify");
  assert.equal(
    commandOf("passages"),
    "node tools/sources/passages.ts verify --complete",
  );
  assert.equal(commandOf("content"), contentCommand(loadSiteConfig().released));
  assert.equal(contentCommand(false), "node tools/content/check.ts");
  // After the release its rules stay in force for what is approved. A plain
  // --release would make every new draft an error.
  assert.equal(
    contentCommand(true),
    "node tools/content/check.ts --after-release",
  );
  // After the release the public build has these pages too.
  assert.equal(
    sourcesPageCommand(false),
    "node tools/check/sources-page.ts dist-draft",
  );
  assert.equal(
    sourcesPageCommand(true),
    "node tools/check/sources-page.ts dist-draft dist",
  );
  assert.equal(
    reportLinksCommand(true),
    "node tools/check/report-links.ts dist-draft dist",
  );
  // The evidence is checked after the content, and as it is in the repository.
  assert.equal(commandOf("evidence"), "node tools/evidence/check.ts");
  assert.equal(names.indexOf("evidence"), names.indexOf("content") + 1);
  assert.equal(
    commandOf("sheets"),
    "node tools/content/review-sheet.ts --all --check",
  );
  // The checks of the built site come after the build and depend on it.
  for (const name of ["links", "outside-requests", "public-build", "browser"]) {
    const step = STEPS.find((item) => item.name === name);
    assert.ok(step !== undefined && needsOf(step).includes("build"), name);
  }
  // The browser tests also open the draft build of the fixture site.
  const browser = STEPS.find((step) => step.name === "browser");
  assert.ok(
    browser !== undefined && needsOf(browser).includes("release-switch"),
  );
});
