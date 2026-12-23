// The accessibility test: every page type passes the automated WCAG checks
// (levels A and AA of WCAG 2.0, 2.1 and 2.2) with no violation.
//
// An automated test finds only part of the accessibility problems; the review
// by checklist is task 4.8.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { PAGE_TYPES, openAndStay } from "./site.ts";

const WCAG_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

for (const pageType of PAGE_TYPES) {
  test.describe(pageType.name, () => {
    test("has no WCAG A or AA violation", async ({ page }) => {
      await openAndStay(page, pageType);
      const results = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .analyze();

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
    });

    test("has a language, one main region and one top heading", async ({
      page,
    }) => {
      await openAndStay(page, pageType);
      await expect(page.locator("html")).toHaveAttribute(
        "lang",
        /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/,
      );
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page).toHaveTitle(/\S/);
    });
  });
}
