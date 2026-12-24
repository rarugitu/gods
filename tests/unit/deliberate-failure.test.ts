// A trial of task 0.3: a failing check must block the pull request. The next
// commit removes this file.
import assert from "node:assert/strict";
import { test } from "node:test";

test("fails on purpose", () => {
  assert.equal(1, 2);
});
