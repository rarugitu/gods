// The parts every page shares, and the pages the site makes itself, on the
// draft preview of the fixture site: the footer, the link that reports an
// error, the list of the sources, the ways between pages and entries, and the
// page at a missing address.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { expectNoViolations } from "../a11y.ts";

const footer = (page: Page) => page.getByRole("contentinfo");

test.describe("the footer", () => {
  test("leads to the pages about the site, in the language of the page", async ({
    page,
    baseURL,
  }) => {
    await page.goto("en/testian/testus/");
    await expect(
      footer(page)
        .getByRole("navigation", { name: "About the site" })
        .getByRole("link"),
    ).toHaveText([
      "Sources",
      "Glossary",
      "About this fixture",
      "How this fixture is checked",
    ]);
    await page.goto("pl/testian/testus/");
    await footer(page).getByRole("link", { name: "Źródła" }).click();
    await expect(page).toHaveURL(new URL("pl/sources/", baseURL).href);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Źródła");
    await expect(footer(page).locator('[aria-current="page"]')).toHaveText(
      "Źródła",
    );
  });

  test("on a page of no language has the report links alone", async ({
    page,
  }) => {
    await page.goto("no-such-page/");
    await expect(footer(page).getByRole("navigation")).toHaveCount(0);
    // One in each language of the site.
    await expect(footer(page).getByRole("link")).toHaveText([
      "Report an error on this page",
      "Zgłoś błąd na tej stronie",
    ]);
  });
});

test.describe("the link that reports an error", () => {
  for (const { path, link, language } of [
    {
      path: "en/testian/testus/",
      link: "Report an error on this page",
      language: "Language: English (en)",
    },
    {
      path: "pl/about/",
      link: "Zgłoś błąd na tej stronie",
      language: "Język: Polski (pl)",
    },
  ]) {
    test(`names the page and its language: ${path}`, async ({ page }) => {
      const requested: string[] = [];
      page.on("request", (request) => requested.push(request.url()));
      await page.goto(path, { waitUntil: "networkidle" });
      const report = page.getByRole("link", { name: link });
      await expect(report).toHaveCount(1);
      // A plain link: nothing is sent before the reader follows it.
      expect(requested.filter((url) => url.includes("github"))).toEqual([]);
      const url = new URL((await report.getAttribute("href")) ?? "");
      expect(`${url.origin}${url.pathname}`).toBe(
        "https://github.com/rarugitu/gods/issues/new",
      );
      const body = url.searchParams.get("body") ?? "";
      expect(body).toContain(`/${path}\n`);
      expect(body).toContain(language);
      // What it does is said beside it, and read out with it.
      await expect(report).toHaveAccessibleDescription(/GitHub/);
    });
  }
});

test("a page at a missing address says the words of the content", async ({
  page,
}) => {
  const response = await page.goto("no-such-page/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Fixture page not found",
  );
  await expect(page.locator('main section[lang="pl"]')).toContainText(
    "Próbka nie ma strony pod tym adresem.",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  // It cannot know the address, and its report asks for it.
  const report = page.getByRole("link", { name: "Report an error" });
  await expect(report).toHaveAccessibleDescription(/Please add to it/);
  // The page speaks both languages, and so does the way to report an error.
  const polish = page
    .locator('footer [lang="pl"]')
    .getByRole("link", { name: "Zgłoś błąd na tej stronie" });
  await expect(polish).toHaveAccessibleDescription(/GitHub/);
  const body =
    new URL((await polish.getAttribute("href")) ?? "").searchParams.get(
      "body",
    ) ?? "";
  expect(body).toContain("Język: Polski (pl)");
  // The list of the draft banner follows its sentence as on any other page.
  const gap = (locator: Locator) =>
    locator.evaluate((list) => getComputedStyle(list).paddingLeft);
  const here = await gap(page.locator(".draft-banner ul"));
  await expectNoViolations(page);
  await page.goto("en/method/");
  expect(here).toBe(await gap(page.locator(".draft-banner ul")));
});

test.describe("the list of the sources", () => {
  test("has every source in its order, with its rank and its facts", async ({
    page,
  }) => {
    await page.goto("en/sources/");
    const entries = page.locator("[data-source]");
    await expect(entries.getByRole("heading")).toHaveText([
      "Testor, The Trials and The Lamps",
      "Ballada o próbach",
      "M. Mock, Handbook of Invented Gods",
      "Fragmenta ficta",
    ]);
    const ballad = page.locator("#ballad");
    await expect(ballad).toHaveAttribute("value", "2");
    await expect(ballad).toContainText("B. Tłumacz (died 1850)");
    await expect(ballad.getByRole("link", { name: "Polona" })).toHaveAttribute(
      "href",
      /^https:\/\/polona\.pl\//,
    );
    // The title of a book in another language is marked with that language.
    await expect(ballad.locator("cite")).toHaveAttribute("lang", "pl");
    await expect(page.locator("#fragmenta cite")).toHaveAttribute("lang", "la");
    await expect(page.locator("#handbook cite")).not.toHaveAttribute("lang");
  });

  test("stays on the same page when the language changes", async ({
    page,
    baseURL,
  }) => {
    await page.goto("en/sources/");
    await page.getByRole("link", { name: "Polski", exact: true }).click();
    await expect(page).toHaveURL(new URL("pl/sources/", baseURL).href);
    await expect(page.locator("#handbook cite")).toHaveAttribute("lang", "en");
    await expect(page.locator("#ballad cite")).not.toHaveAttribute("lang");
  });
});

test.describe("the glossary", () => {
  test("leads back to the pages that use an entry", async ({
    page,
    baseURL,
  }) => {
    // From the page to the entry …
    await page.goto("pl/testian/testus/");
    await page
      .getByRole("main")
      .getByRole("link", { name: /Gór\S+ Atrap/ })
      .first()
      .click();
    await expect(page).toHaveURL(
      new URL("pl/glossary/#mock-mountain", baseURL).href,
    );
    // … and back.
    const uses = page.locator("#mock-mountain [data-uses]").first();
    await expect(uses).toContainText("Na tych stronach");
    // Two pantheons have a god of this name.
    await uses
      .getByRole("link", { name: "Testus · Mitologia testyjska" })
      .click();
    await expect(page).toHaveURL(new URL("pl/testian/testus/", baseURL).href);
  });

  test("every link to an entry leads to one", async ({ page, request }) => {
    await page.goto("en/glossary/");
    const pages = new Set<string>();
    for (const link of await page.locator("[data-uses] a").all()) {
      pages.add(
        new URL((await link.getAttribute("href")) ?? "", page.url()).href,
      );
    }
    expect(pages.size).toBeGreaterThan(0);
    const ids = await page
      .locator("section.entry")
      .evaluateAll((entries) => entries.map((entry) => entry.id));
    for (const address of pages) {
      const html = await (await request.get(address)).text();
      const targets = [...html.matchAll(/\/en\/glossary\/#([\w-]+)"/g)];
      expect(targets.length, address).toBeGreaterThan(0);
      for (const target of targets) expect(ids).toContain(target[1]);
    }
  });
});

test("the site stores nothing in the browser", async ({ page, context }) => {
  for (const path of ["en/", "en/gods/", "en/search/", "en/glossary/"]) {
    await page.goto(path, { waitUntil: "networkidle" });
  }
  await page.getByRole("link", { name: "Polski", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  expect(await context.cookies()).toEqual([]);
  expect(
    await page.evaluate(async () => ({
      local: localStorage.length,
      session: sessionStorage.length,
      databases: (await indexedDB.databases()).length,
      caches: (await caches.keys()).length,
    })),
  ).toEqual({ local: 0, session: 0, databases: 0, caches: 0 });
});
