// The Sources page and the glossary as they are in the repository, in every
// language: accessibility at the width of a phone and of a desktop, and no
// sideways scrolling at any width, however long a title or a name is.
import { expect, test } from "@playwright/test";

import { expectNoViolations, expectPageFrame } from "../a11y.ts";
import { languages } from "../site.ts";

for (const { code } of languages) {
  for (const name of ["sources", "glossary"]) {
    const path = `${code}/${name}/`;

    test(`${path} does not scroll sideways`, async ({ page }) => {
      for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);
        await page.evaluate(() => document.fonts.ready);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          `at ${width} px`,
        ).toBeLessThanOrEqual(width);
      }
    });

    for (const width of [390, 1280]) {
      test(`${path} has no WCAG A or AA violation at ${width} px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await expectPageFrame(page);
        await expectNoViolations(page);
      });
    }
  }
}

test("a source in another language than the page is marked with it", async ({
  page,
}) => {
  // Every entry whose book is in one other language has its title marked.
  await page.goto("en/sources/");
  const marked = await page
    .locator("[data-source] cite[lang]")
    .evaluateAll((titles) => titles.map((title) => title.getAttribute("lang")));
  expect(marked.length).toBeGreaterThan(3);
  expect(marked).not.toContain("en");
});
