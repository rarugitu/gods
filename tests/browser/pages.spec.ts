// The start pages, "coming soon" before the release and the home pages after
// it, and the language switch.
import { expect, test } from "@playwright/test";

import { languages, released, startPage } from "./site.ts";

// What the two start pages of the PRD must say in each state of the release
// switch, written out here and not read from the interface texts, so that a
// wrong text or a page in the wrong language fails. A language added later is covered by the tests below, which
// run for every language of the list.
const EXPECTED = [
  {
    code: "en",
    comingSoon: {
      title: "Numina – coming soon",
      text: "The gods of Greek, Roman, Norse and Egyptian mythology, with every statement about them tied to a passage in a public-domain book.",
    },
    released: {
      title: "Numina",
      text: "Numina is about the gods of Greek, Roman, Norse and Egyptian mythology, in English and Polish.",
    },
    skip: "Skip to content",
  },
  {
    code: "pl",
    comingSoon: {
      title: "Numina – wkrótce",
      text: "Bogowie mitologii greckiej, rzymskiej, nordyckiej i egipskiej. Każde stwierdzenie o nich jest powiązane z fragmentem książki z domeny publicznej.",
    },
    released: {
      title: "Numina",
      text: "Numina to serwis o bogach mitologii greckiej, rzymskiej, nordyckiej i egipskiej, po polsku i po angielsku.",
    },
    skip: "Przejdź do treści",
  },
] as const;

for (const expected of EXPECTED) {
  test.describe(`start page (${expected.code}): its texts`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(startPage(expected.code));
    });

    test("says in its language what the site is", async ({ page }) => {
      const says = released ? expected.released : expected.comingSoon;
      await expect(page.locator("html")).toHaveAttribute("lang", expected.code);
      await expect(page).toHaveTitle(says.title);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Numina",
      );
      await expect(page.getByRole("main")).toContainText(says.text);
    });

    test("has a skip link that leads to the main content", async ({ page }) => {
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: expected.skip });
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("main")).toBeFocused();
    });
  });
}

for (const language of languages) {
  test.describe(`start page (${language.code})`, () => {
    test.beforeEach(async ({ page }) => {
      const response = await page.goto(startPage(language.code));
      expect(response?.status()).toBe(200);
    });

    test("is marked with its language", async ({ page }) => {
      await expect(page.locator("html")).toHaveAttribute("lang", language.code);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Numina",
      );
    });

    test("names its versions in every language", async ({ page, baseURL }) => {
      for (const other of languages) {
        const alternate = page.locator(
          `link[rel="alternate"][hreflang="${other.code}"]`,
        );
        await expect(alternate).toHaveCount(1);
        // The public address ends as the tested one does: prefix, language, "/".
        const href = await alternate.getAttribute("href");
        expect(new URL(href ?? "").pathname).toBe(
          new URL(startPage(other.code), baseURL).pathname,
        );
      }
    });

    test("the language switch opens the same page in the other languages", async ({
      page,
      baseURL,
    }) => {
      const switcher = page
        .getByRole("navigation")
        .and(page.locator(".language-switch"))
        .getByRole("list");
      await expect(switcher.getByRole("link")).toHaveText(
        languages.map((other) => other.name),
      );
      await expect(switcher.locator('[aria-current="page"]')).toHaveText(
        language.name,
      );

      for (const other of languages.filter(
        (candidate) => candidate.code !== language.code,
      )) {
        await switcher
          .getByRole("link", { name: other.name, exact: true })
          .click();
        await expect(page).toHaveURL(
          new URL(startPage(other.code), baseURL).href,
        );
        await expect(page.locator("html")).toHaveAttribute("lang", other.code);
        await page.goBack();
        await expect(page.locator("html")).toHaveAttribute(
          "lang",
          language.code,
        );
      }
    });
  });
}
