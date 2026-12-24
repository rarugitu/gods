// The search page, on the draft preview of the fixture site: what it does
// besides finding (tests/browser/design/search.spec.ts has the fixed list of
// searches on the site's own pages), and that nothing a reader looks for
// leaves the browser or is stored in it.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const results = (page: Page) => page.locator("[data-results] > li");

test("loads its index when something is looked for, and once", async ({
  page,
}) => {
  const indexes: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(".json")) indexes.push(request.url());
  });
  await page.goto("en/search/", { waitUntil: "networkidle" });
  const field = page.getByRole("searchbox", { name: "A name or a word" });
  await field.focus();
  expect(indexes).toEqual([]);
  await field.fill("testus");
  await expect(page.getByRole("status")).toHaveText(
    /^Results for “testus”: \d+$/,
  );
  await field.fill("umbra");
  await expect(results(page).first().getByRole("heading")).toHaveText("Umbra");
  expect(indexes).toHaveLength(1);
  expect(indexes[0]).toMatch(/\/search\/en\.json$/);
});

test("a result names the page and its mythology, and shows the place", async ({
  page,
}) => {
  await page.goto("en/search/#q=jar");
  await expect(results(page).first()).toBeVisible();
  const entry = results(page).filter({
    has: page.getByRole("link", { name: "Spark Jar" }),
  });
  await expect(entry.locator("[data-about]")).toHaveText(/Glossary$/);
  await expect(entry.locator("mark").first()).toHaveText(/^jar$/i);
  await entry.getByRole("link").click();
  await expect(page).toHaveURL(/en\/glossary\/#spark-jar$/);
  await expect(page.locator("#spark-jar")).toBeInViewport();
  // Back to the same search.
  await page.goBack();
  await expect(page.getByRole("searchbox")).toHaveValue("jar");
  await expect(entry).toBeVisible();
  // A name found by another form shows that form in its language.
  await page.getByRole("searchbox").fill("τεστος");
  await expect(
    results(page).first().locator("[data-snippet] [lang]"),
  ).toHaveAttribute("lang", "grc");
  await expect(results(page).first().locator("[data-about]")).toHaveText(
    "Testian mythology",
  );
});

test("says when nothing is found, and offers the lists", async ({ page }) => {
  await page.goto("pl/search/");
  await page.getByRole("searchbox").fill("<b>$&</b> xyz");
  await expect(page.getByRole("status")).toHaveText(
    "Nic nie znaleziono dla „<b>$&</b> xyz”.",
  );
  await expect(
    page
      .getByRole("navigation", { name: "Wszystko na listach" })
      .getByRole("link", { name: "Wszyscy bogowie" }),
  ).toBeVisible();
  // An emptied field is no search.
  await page.getByRole("searchbox").fill("");
  await expect(page.getByRole("status")).toHaveText("");
  expect(new URL(page.url()).hash).toBe("");
});

test("says when the index cannot be loaded, and tries again", async ({
  page,
}) => {
  await page.route("**/search/*.json", (route) => route.abort());
  await page.goto("en/search/#q=testus");
  await expect(page.getByRole("status")).toHaveText(
    /^The search could not be loaded\./,
  );
  await page.unroute("**/search/*.json");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(results(page).first()).toBeVisible();
});

test("the language switch keeps the words", async ({ page }) => {
  await page.goto("en/search/");
  await page.getByRole("searchbox").fill("testus");
  await expect(results(page).first()).toBeVisible();
  await page.getByRole("link", { name: "Polski", exact: true }).click();
  await expect(page).toHaveURL(/pl\/search\/#q=testus$/);
  await expect(page.getByRole("searchbox")).toHaveValue("testus");
  await expect(results(page).first().locator("[data-about]")).toHaveText(
    "Mitologia testyjska",
  );
});

test("without scripts there is no form, but a sentence and the lists", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.goto("en/search/");
  await expect(page.locator("form")).toBeHidden();
  await expect(page.getByRole("main")).toContainText(
    "The search runs in the browser and needs JavaScript.",
  );
  await page.getByRole("link", { name: "All gods" }).click();
  await expect(page).toHaveURL(/en\/gods\/$/);
  await context.close();
});

test("every address in the index leads to a page and to its entry", async ({
  page,
  request,
  baseURL,
}) => {
  for (const lang of ["en", "pl"]) {
    await page.goto(`${lang}/search/`);
    const address = await page.locator("form").getAttribute("data-index");
    const answer = await request.get(new URL(address ?? "", baseURL).href);
    const index = (await answer.json()) as { path: string }[];
    expect(index.length).toBeGreaterThan(5);
    for (const { path } of index) {
      // The path of the site, as the page of results writes it.
      const target = new URL(path.slice(1), baseURL);
      const response = await request.get(target.href);
      expect(response.status(), path).toBe(200);
      if (target.hash !== "") {
        expect(await response.text()).toContain(`id="${target.hash.slice(1)}"`);
      }
    }
  }
});

/** Everything a page can keep in a browser, by kind. */
const stored = (page: Page) =>
  page.evaluate(async () => ({
    cookies: document.cookie,
    local: localStorage.length,
    session: sessionStorage.length,
    databases: (await indexedDB.databases()).length,
    caches: (await caches.keys()).length,
    workers: (await navigator.serviceWorker.getRegistrations()).length,
  }));

test("what is looked for stays in the browser, and nothing is stored", async ({
  page,
}) => {
  const requests: { method: string; url: string; sent: string }[] = [];
  page.on("request", (request) => {
    requests.push({
      method: request.method(),
      url: request.url(),
      // Everything the server gets: the address, the headers, the body.
      sent: JSON.stringify([
        request.url(),
        request.headers(),
        request.postData(),
      ]),
    });
  });
  const nothing = {
    cookies: "",
    local: 0,
    session: 0,
    databases: 0,
    caches: 0,
    workers: 0,
  };

  await page.goto("en/search/");
  await page.getByRole("searchbox").fill("umbra shade");
  await page.keyboard.press("Enter");
  await expect(results(page).first()).toBeVisible();
  expect(await stored(page)).toEqual(nothing);
  // Loaded again from the address with the words in it, and on to a page.
  await page.reload();
  await results(page).first().getByRole("link").click();
  await expect(page).toHaveURL(/en\/mockish\/umbra\/$/);

  await page.goto("en/gods/");
  await page
    .getByRole("combobox", { name: "Mythology" })
    .selectOption("testian");
  await page.getByRole("combobox", { name: "Domain" }).selectOption("trials");
  await page.reload();
  await page.locator("[data-item]:visible a").first().click();
  await page.waitForLoadState("networkidle");
  expect(await stored(page)).toEqual(nothing);
  expect(await page.context().cookies()).toEqual([]);

  expect(requests.length).toBeGreaterThan(10);
  for (const { method, url, sent } of requests) {
    expect(method).toBe("GET");
    // Nothing after the path, and the words of the reader nowhere. (The page
    // the reader went on to has an artwork called "umbra-shade".)
    expect(url).not.toMatch(/[?#]/);
    expect(sent.replaceAll("umbra-shade", "")).not.toMatch(
      /shade|q=|pantheon|domain|trials/i,
    );
  }
});
