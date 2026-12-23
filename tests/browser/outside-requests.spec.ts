// The browser side of the "no outside requests" rule: open every page type
// and fail if the browser asks any other server for anything. The check
// tools/check/outside-requests.ts reads the built files; this test watches
// what a real browser does, scripts included.
import { expect, test } from "@playwright/test";

import { BARE_ADDRESS, PAGE_TYPES } from "./site.ts";

// Each page type as a visitor with scripts gets it (the bare address then
// leaves for a language, and that is watched too), and the bare address as a
// visitor without scripts gets it.
const cases = [
  ...PAGE_TYPES.map((pageType) => ({ ...pageType, scripts: true })),
  { name: "bare address, without scripts", path: BARE_ADDRESS, scripts: false },
];

for (const pageType of cases) {
  test.describe(pageType.name, () => {
    test.use({ javaScriptEnabled: pageType.scripts });

    test("requests nothing from another server", async ({ page, baseURL }) => {
      const own = new URL(baseURL ?? "").origin;
      const requested: string[] = [];
      page.on("request", (request) => requested.push(request.url()));

      await page.goto(pageType.path, { waitUntil: "commit" });
      await page.waitForLoadState("networkidle");

      // `data:` and `blob:` addresses stay inside the browser.
      const overNetwork = requested.filter((url) =>
        /^(?:https?|wss?|ftp):/i.test(url),
      );
      // The page and its stylesheet at least: the browser did load something.
      expect(overNetwork.length).toBeGreaterThanOrEqual(2);
      expect(overNetwork.filter((url) => new URL(url).origin !== own)).toEqual(
        [],
      );
    });
  });
}
