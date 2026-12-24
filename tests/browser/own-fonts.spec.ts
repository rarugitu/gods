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

for (const pageType of PAGE_TYPES) {
  test(`${pageType.name}: the display serif is never smaller than 21px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openAndStay(page, pageType);
    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .filter((element) =>
          [...element.childNodes].some(
            (node) => node.nodeType === 3 && node.textContent?.trim() !== "",
          ),
        )
        .map((element) => ({
          text: element.textContent?.trim(),
          style: getComputedStyle(element),
        }))
        .filter(({ style }) => style.fontFamily.includes("Noto Serif Display"))
        .map(({ text, style }) => ({
          text,
          size: Number.parseFloat(style.fontSize),
        })),
    );
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.filter(({ size }) => size < 21)).toEqual([]);
  });
}
