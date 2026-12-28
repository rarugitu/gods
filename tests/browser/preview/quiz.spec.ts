// A quiz with what those of the site do not have: fewer questions than a round,
// and one about an entry of the glossary, which has no picture. On the
// invented quizzes of the fixture site.
import { expect, test } from "@playwright/test";

import { expectNoViolations } from "../a11y.ts";

const RIGHT = ["A checkered staff", "The lamp of trials", "Testus"];

test("a short quiz is a round of all its questions, also without a picture", async ({
  page,
}) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto("en/quiz/testian/");
  const verdict = page.locator(".quiz-verdict");
  for (const [index, answer] of RIGHT.entries()) {
    await expect(page.locator(".quiz-level")).toContainText(
      `Question ${index + 1} of 3`,
    );
    // Only a question with a picture has a frame for it.
    const pictured = index !== 1;
    await expect(page.locator(".quiz-frame")).toHaveCount(pictured ? 1 : 0);
    await page
      .locator(".quiz-option")
      .filter({ has: page.getByText(answer, { exact: true }) })
      .click();
    await expect(verdict).toBeFocused();
    await expect(verdict).toHaveText("Right");
    await expect(page.locator(".quiz-art img")).toHaveCount(pictured ? 1 : 0);
    await expectNoViolations(page);
    await page.locator(".quiz-next button").click();
  }
  await expect(page.locator(".quiz-score")).toContainText("3 of 3");
  await expect(page.locator(".quiz-hall > li")).toHaveCount(2);
  await expect(page.locator(".quiz-missed")).toHaveCount(0);
  await expectNoViolations(page);
  await page.getByRole("button", { name: "Another round" }).click();
  await expect(page.locator(".quiz-level")).toContainText("Question 1 of 3");
  expect(errors).toEqual([]);
});

test("a quiz that is not ready says so, and so does the start page", async ({
  page,
}) => {
  await page.goto("en/quiz/");
  await expect(page.locator(".quiz-panel-name")).toHaveText([
    "Testian mythology",
    "All mythologies Draft",
  ]);
  await page.getByRole("link", { name: "All mythologies" }).click();
  await expect(
    page.getByRole("note", { name: "Draft" }).getByRole("listitem"),
  ).toHaveText(["Quiz: All mythologies, Polski: not approved"]);
  await expect(page.locator(".quiz-option")).toHaveCount(3);
});
