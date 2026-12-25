// Every page names the icons of the site, and the site has them.
import { expect, test } from "@playwright/test";

import { PAGE_TYPES, openAndStay } from "./site.ts";

const TYPES = [
  "image/vnd.microsoft.icon",
  "image/x-icon",
  "image/svg+xml",
  "image/png",
];

for (const pageType of PAGE_TYPES) {
  test(`${pageType.name}: has the icons of the site`, async ({ page }) => {
    await openAndStay(page, pageType);
    const icons = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll((links) =>
        links.map((link) => (link instanceof HTMLLinkElement ? link.href : "")),
      );
    expect(icons).toHaveLength(3);
    for (const icon of icons) {
      expect(new URL(icon).origin).toBe(new URL(page.url()).origin);
      const response = await page.request.get(icon);
      expect(response.status(), icon).toBe(200);
      expect(TYPES).toContain(response.headers()["content-type"]);
    }
  });
}
