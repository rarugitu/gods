import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatTarget,
  inlineToPlain,
  markInPlainText,
  parseInline,
  parseTarget,
} from "../../tools/lib/content-inline.ts";

test("plain text is one text node", () => {
  assert.deepEqual(parseInline("Testus keeps the lamp."), {
    nodes: [{ type: "text", text: "Testus keeps the lamp." }],
    issues: [],
  });
});

test("a reference has a target and the words to show", () => {
  const parsed = parseInline("His sister [[testia|Testia]] counts.");
  assert.deepEqual(parsed.issues, []);
  assert.deepEqual(parsed.nodes, [
    { type: "text", text: "His sister " },
    {
      type: "ref",
      target: { kind: "page", pantheon: null, id: "testia" },
      text: "Testia",
      offset: 11,
    },
    { type: "text", text: " counts." },
  ]);
});

test("every form of target is read", () => {
  assert.deepEqual(parseTarget("testian/testus"), {
    kind: "page",
    pantheon: "testian",
    id: "testus",
  });
  assert.deepEqual(parseTarget("testus"), {
    kind: "page",
    pantheon: null,
    id: "testus",
  });
  assert.deepEqual(parseTarget("glossary:mock-mountain"), {
    kind: "glossary",
    id: "mock-mountain",
  });
  assert.deepEqual(parseTarget("page:about"), { kind: "plain", id: "about" });
  assert.deepEqual(parseTarget("https://example.org/a?b=c"), {
    kind: "external",
    url: "https://example.org/a?b=c",
  });
});

test("a target is written back the way it was read", () => {
  for (const target of [
    "testian/testus",
    "testus",
    "glossary:mock-mountain",
    "page:about",
    "https://example.org/",
  ]) {
    const parsed = parseTarget(target);
    assert.notEqual(typeof parsed, "string");
    if (typeof parsed !== "string") assert.equal(formatTarget(parsed), target);
  }
});

test("a malformed target is refused with the forms that are allowed", () => {
  for (const target of [
    "Testus",
    "a/b/c",
    "http://example.org",
    "glossary:",
    "image:x",
    "",
  ]) {
    const parsed = parseTarget(target);
    assert.equal(typeof parsed, "string", target);
    assert.match(
      String(parsed),
      /malformed target .* expected "<pantheon>\/<id>"/,
    );
  }
});

test("foreign words carry their language tag", () => {
  const parsed = parseInline("The fragment calls it {{la|lucerna}}.");
  assert.deepEqual(parsed.issues, []);
  assert.deepEqual(parsed.nodes[1], {
    type: "foreign",
    lang: "la",
    text: "lucerna",
  });
});

test("emphasis marks the title of a work", () => {
  const parsed = parseInline("As *The Lamps* tells.");
  assert.deepEqual(parsed.issues, []);
  assert.deepEqual(parsed.nodes, [
    { type: "text", text: "As " },
    { type: "em", text: "The Lamps" },
    { type: "text", text: " tells." },
  ]);
});

test("a backslash makes a mark a plain character", () => {
  const parsed = parseInline(
    "A star \\* and brackets \\[\\[x\\]\\] and a backslash \\\\.",
  );
  assert.deepEqual(parsed.issues, []);
  assert.equal(
    inlineToPlain(
      "A star \\* and brackets \\[\\[x\\]\\] and a backslash \\\\.",
    ),
    "A star * and brackets [[x]] and a backslash \\.",
  );
});

test("single square brackets are plain: quotes use them for changed names", () => {
  const parsed = parseInline("[Testus] kept the lamp");
  assert.deepEqual(parsed.issues, []);
  assert.deepEqual(parsed.nodes, [
    { type: "text", text: "[Testus] kept the lamp" },
  ]);
});

test("the plain form drops the marks and keeps the words", () => {
  assert.equal(
    inlineToPlain(
      "See [[testian/testus|Testus]], called {{la|Probus}} in *The Lamps*.",
    ),
    "See Testus, called Probus in The Lamps.",
  );
});

test("faults are reported with their position and the text is kept whole", () => {
  const cases: [string, RegExp][] = [
    ["See [[testus]].", /has no words to show: write \[\[target\|words\]\]/],
    ["See [[testus|]].", /has no words to show after "\|"/],
    ["See [[Testus|Testus]].", /malformed target "Testus"/],
    ["See [[testus|Testus.", /reference "\[\[" is not closed by "\]\]"/],
    ["See [[testus|*Testus*]].", /the words to show must be plain/],
    ["See [[testus| Testus]].", /no space next to/],
    ["Called {{lucerna}}.", /has no language tag: write \{\{tag\|words\}\}/],
    ["Called {{Latin|lucerna}}.", /"Latin" is not a language tag/],
    ["Called {{la|lucerna.", /foreign words "\{\{" are not closed/],
    ["A lone * star.", /emphasis "\*" is not closed/],
    ["Stray ]] here.", /"\]\]" closes nothing/],
    ["A path C:\\temp.", /a backslash must stand before one of/],
  ];
  for (const [text, message] of cases) {
    const parsed = parseInline(text);
    assert.equal(parsed.issues.length, 1, text);
    assert.match(parsed.issues[0]?.message ?? "", message, text);
    assert.equal(typeof parsed.issues[0]?.offset, "number");
    assert.equal(parsed.nodes.map((node) => node.text).join(""), text, text);
  }
});

test("the position of a fault counts from the start of the text", () => {
  assert.equal(parseInline("Abc [[x]]").issues[0]?.offset, 4);
});

test("marks in a text that must be plain are found", () => {
  assert.equal(markInPlainText("Testus"), null);
  assert.equal(markInPlainText("[Testus] kept"), null);
  assert.match(
    markInPlainText("[[testus|Testus]]") ?? "",
    /must be plain, but holds "\[\["/,
  );
  assert.match(markInPlainText("{{la|x}}") ?? "", /holds "\{\{"/);
});
