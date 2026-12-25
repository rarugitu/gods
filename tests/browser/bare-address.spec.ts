// The bare address: a list of the languages without scripts, and with
// scripts the browser's own language, or the default language if the site
// does not have it.
import { expect, test } from "@playwright/test";

import { BARE_ADDRESS, defaultLanguage, languages, startPage } from "./site.ts";

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false, locale: "pl-PL" });

  test("lists every language as a link to its start page", async ({
    page,
    baseURL,
  }) => {
    const response = await page.goto(BARE_ADDRESS);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(new URL(BARE_ADDRESS, baseURL).href);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Numina");

    const links = page.getByRole("main").getByRole("link");
    await expect(links).toHaveText(languages.map((language) => language.name));
    for (const language of languages) {
      const link = links.filter({ hasText: language.name });
      await expect(link).toHaveAttribute("hreflang", language.code);
      expect(
        new URL((await link.getAttribute("href")) ?? "", page.url()).href,
      ).toBe(new URL(startPage(language.code), baseURL).href);
    }

    // A link of the list works as a link.
    await links.filter({ hasText: "Polski" }).click();
    await expect(page).toHaveURL(new URL(startPage("pl"), baseURL).href);
    await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  });

  test("tells search engines its versions in every language", async ({
    page,
    baseURL,
  }) => {
    await page.goto(BARE_ADDRESS);
    const expected = [
      ...languages.map((language) => [language.code, startPage(language.code)]),
      ["x-default", BARE_ADDRESS],
    ];
    const alternates = page.locator('head link[rel="alternate"]');
    await expect(alternates).toHaveCount(expected.length);
    for (const [code, path] of expected) {
      const href = await page
        .locator(`head link[rel="alternate"][hreflang="${code}"]`)
        .getAttribute("href");
      expect(new URL(href ?? "").pathname).toBe(
        new URL(path ?? "", baseURL).pathname,
      );
    }
  });
});

test.describe("with scripts", () => {
  // A browser language the site does not have, whatever languages it has.
  const foreign = ["de-DE", "fr-FR", "ja-JP", "sv-SE", "eo"].find(
    (locale) => !languages.some((language) => locale.startsWith(language.code)),
  );
  if (foreign === undefined) throw new Error("No test locale is left");

  const cases = [
    { locale: "pl-PL", expected: "pl", why: "a Polish browser gets Polish" },
    { locale: "en-GB", expected: "en", why: "an English browser gets English" },
    {
      locale: foreign,
      expected: defaultLanguage.code,
      why: "a browser in a language the site lacks gets the default language",
    },
  ];

  // What a browser sends as its list of languages, in the reader's order.
  const lists = [
    {
      wanted: ["pl"],
      expected: "pl",
      why: "a language without a country is enough",
    },
    {
      wanted: [foreign, "pl-PL", "en-GB"],
      expected: "pl",
      why: "the first language the site has is taken, not the default",
    },
    {
      wanted: ["en-US", "pl"],
      expected: "en",
      why: "the order of the reader decides",
    },
  ];
  for (const { wanted, expected, why } of lists) {
    test(why, async ({ page, baseURL }) => {
      await page.addInitScript((languages) => {
        Object.defineProperty(navigator, "languages", { value: languages });
      }, wanted);
      await page.goto(BARE_ADDRESS, { waitUntil: "commit" });
      await page.waitForURL(new URL(startPage(expected), baseURL).href);
      await expect(page.locator("html")).toHaveAttribute("lang", expected);
    });
  }

  for (const { locale, expected, why } of cases) {
    test.describe(locale, () => {
      test.use({ locale });

      test(why, async ({ page, baseURL }) => {
        // The script leaves the page while it loads, so wait for the address
        // it leads to, not for the first page.
        await page.goto(BARE_ADDRESS, { waitUntil: "commit" });
        await page.waitForURL(new URL(startPage(expected), baseURL).href);
        await expect(page.locator("html")).toHaveAttribute("lang", expected);
        expect(await page.evaluate(() => navigator.language)).toBe(locale);
      });
    });
  }

  test("the default language is English", () => {
    expect(defaultLanguage.code).toBe("en");
  });
});
