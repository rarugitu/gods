// The accessibility test on the page types of the content: god page, group
// page, pantheon list, glossary, plain page and the table of drafts, each
// passes the automated WCAG checks (levels A and AA of WCAG 2.0, 2.1 and
// 2.2) with no violation, the draft banner included.
import { expect, test } from "@playwright/test";

import { expectNoViolations, expectPageFrame } from "../a11y.ts";
import { PAGE_TYPES } from "./fixture.ts";

for (const pageType of PAGE_TYPES) {
  test.describe(pageType.name, () => {
    test.beforeEach(async ({ page }) => {
      const response = await page.goto(pageType.path);
      expect(response?.status()).toBe(200);
    });

    test("has no WCAG A or AA violation", async ({ page }) => {
      await expectNoViolations(page);
    });

    test("has a language, one main region and one top heading", async ({
      page,
    }) => {
      await expectPageFrame(page);
    });

    test("requests nothing from another server", async ({ page, baseURL }) => {
      const own = new URL(baseURL ?? "").origin;
      const requested: string[] = [];
      page.on("request", (request) => requested.push(request.url()));
      await page.reload({ waitUntil: "networkidle" });
      const overNetwork = requested.filter((url) =>
        /^(?:https?|wss?|ftp):/i.test(url),
      );
      expect(overNetwork.length).toBeGreaterThanOrEqual(2);
      expect(overNetwork.filter((url) => new URL(url).origin !== own)).toEqual(
        [],
      );
    });

    test("tells search engines to leave it out", async ({ page }) => {
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex",
      );
    });
  });
}
