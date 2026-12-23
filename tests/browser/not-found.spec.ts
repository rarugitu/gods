// The "not found" page: served for an address that has no page.
import { expect, test } from "@playwright/test";

import {
  MISSING_ADDRESS,
  defaultLanguage,
  languages,
  startPage,
} from "./site.ts";

test("a missing address gets the not-found page", async ({ page, baseURL }) => {
  const response = await page.goto(MISSING_ADDRESS);
  expect(response?.status()).toBe(404);

  await expect(page.locator("html")).toHaveAttribute(
    "lang",
    defaultLanguage.code,
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Page not found",
  );
  // It speaks every language of the site, each part marked with its language.
  await expect(page.locator('main [lang="pl"]')).toContainText(
    "Nie znaleziono strony",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );

  // One link per language leads to that language's start page.
  const links = page.getByRole("main").getByRole("link");
  await expect(links).toHaveCount(languages.length);
  await page.getByRole("link", { name: "Przejdź do strony startowej" }).click();
  await expect(page).toHaveURL(new URL(startPage("pl"), baseURL).href);
});

test("a missing address deep in the site still finds its styles and links", async ({
  page,
  baseURL,
}) => {
  const address = new URL(`${startPage("pl")}no/such/page/`, baseURL).href;
  // Everything the page loads must be found, whatever the depth of the
  // address: only the page itself answers "not found".
  const notFound: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400) notFound.push(response.url());
  });
  const response = await page.goto(address, { waitUntil: "networkidle" });
  expect(response?.status()).toBe(404);
  expect(notFound).toEqual([address]);

  await page.getByRole("link", { name: "Go to the start page" }).click();
  await expect(page).toHaveURL(new URL(startPage("en"), baseURL).href);
});
