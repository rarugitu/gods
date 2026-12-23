// The accessibility test: every page type passes the automated WCAG checks
// (levels A and AA of WCAG 2.0, 2.1 and 2.2) with no violation. The page
// types of the content (god page, list, glossary and so on) are tested on
// the draft preview of the fixture site: tests/browser/preview/.
//
// An automated test finds only part of the accessibility problems; the review
// by checklist is task 4.8.
import { test } from "@playwright/test";

import { expectNoViolations, expectPageFrame } from "./a11y.ts";
import { PAGE_TYPES, openAndStay } from "./site.ts";

for (const pageType of PAGE_TYPES) {
  test.describe(pageType.name, () => {
    test("has no WCAG A or AA violation", async ({ page }) => {
      await openAndStay(page, pageType);
      await expectNoViolations(page);
    });

    test("has a language, one main region and one top heading", async ({
      page,
    }) => {
      await openAndStay(page, pageType);
      await expectPageFrame(page);
    });
  });
}
