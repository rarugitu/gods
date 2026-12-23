// The automated accessibility test of one page, shared by the tests of the
// public build and of the draft preview.
import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Levels A and AA of WCAG 2.0, 2.1 and 2.2. */
export const WCAG_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

/** Fails when the open page has a WCAG A or AA violation that axe can find. */
export async function expectNoViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

  // The rules did run: a page on which nothing was tested proves nothing.
  expect(results.passes.length).toBeGreaterThan(5);
  // Shortened so that a failure names the rule and the element at once.
  const violations = results.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    help: violation.help,
    elements: violation.nodes.map((node) => node.target.join(" ")),
  }));
  expect(violations).toEqual([]);
}

/** Every page has a language, one main region, one banner and one top heading. */
export async function expectPageFrame(page: Page): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute(
    "lang",
    /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/,
  );
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page).toHaveTitle(/\S/);
}
