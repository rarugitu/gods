// The public pages wear the design too: every page type is drawn in the
// site's own fonts, which the public build therefore has to hold.
import { expect, test } from "@playwright/test";

import { fontsUsed } from "./fonts.ts";
import { PAGE_TYPES, openAndStay } from "./site.ts";

for (const pageType of PAGE_TYPES) {
  test(`${pageType.name}: is drawn in the site's own fonts`, async ({
    page,
  }) => {
    await openAndStay(page, pageType);
    await page.evaluate(() => document.fonts.ready);
    const used = await fontsUsed(page, "body *");
    expect(used.own.length).toBeGreaterThan(0);
    expect(used.foreign).toEqual([]);
  });
}
