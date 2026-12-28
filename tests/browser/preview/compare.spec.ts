// Compare with what the site's own gods do not have: every part that can be
// unknown, and gods who are not ready for the public site. On the invented
// gods of the fixture site.
import { expect, test } from "@playwright/test";

const NOT_KNOWN = "Not known from the sources.";

test("every part that a page does not know is not known here either", async ({
  page,
}) => {
  await page.goto(
    "en/compare/#first=mockish%2Ftestus&second=mockish%2Fumbra&third=testian%2Ftestus",
  );
  await expect(page.locator("[data-comparison]")).toBeVisible();
  const cell = (part: string, god: number) =>
    page.locator(`[data-row="${part}"] .compare-cell`).nth(god);
  // Testus: a relation is known, the original form and the lists are not.
  // Umbra: a domain is known, the relations and the rest are not.
  for (const [part, god] of [
    ["domains", 0],
    ["symbols", 0],
    ["names", 0],
    ["symbols", 1],
    ["names", 1],
    ["relation-counterpart", 1],
  ] as const) {
    await expect(cell(part, god), `${part} of ${god}`).toContainText(NOT_KNOWN);
  }
  const heads = page.locator(".compare-head");
  for (const god of [0, 1]) {
    await expect(heads.nth(god).locator(".compare-original")).toHaveText(
      /^\s*Original form:\s*Not known from the sources\.\s*$/,
    );
  }
  await expect(heads.nth(2)).not.toContainText(NOT_KNOWN);
  // A relation that the page has none of, beside others that it has.
  await expect(cell("relation-sibling", 0)).toContainText(
    "Nothing on the page.",
  );
});

test("a god who is not ready is offered as a draft", async ({ page }) => {
  await page.goto("en/compare/");
  // As the lists mark the pages that are not ready.
  const offered = (key: string) =>
    page.getByLabel("First god").locator(`option[value="${key}"]`);
  await expect(offered("testian/testia")).toHaveText(
    /^\s*Testia \(Draft\)\s*$/,
  );
  await expect(offered("mockish/testus")).toHaveText(
    /^\s*Testus \(Draft\)\s*$/,
  );
  await expect(offered("testian/testus")).toHaveText(/^\s*Testus\s*$/);
  await expect(page.locator(".pairing-groups li").first()).toContainText(
    /^\s*Testus and Testus\s*Draft/,
  );
  // The names in the comparison are those of the pages.
  await page.goto("en/compare/#first=testian%2Ftestus&second=testian%2Ftestia");
  await expect(page.locator("[data-title]")).toHaveText("Testus and Testia");
});
