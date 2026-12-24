// The lists of gods and their filters, on the draft preview of the fixture
// site: with scripts and without, by keyboard, and through the address.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** What the two languages of the fixture call things. */
const LANGUAGES = [
  {
    code: "en",
    title: "All gods",
    all: ["Sample Sisters", "Testia", "Testus", "Testus", "Umbra"],
    testian: ["Sample Sisters", "Testia", "Testus"],
    lamps: ["Testus", "Umbra"],
    pantheon: "Mythology",
    domain: "Domain",
    clear: "Clear filters",
    count: (shown: number) => `Shown: ${shown} of 5`,
    none: "No god in this list fits both filters.",
    groups: ["Testian gods", "Mockish gods"],
  },
  {
    code: "pl",
    title: "Wszyscy bogowie",
    // Testia is not written in Polish yet.
    all: ["Siostry Próbki", "Testus", "Testus", "Umbra"],
    testian: ["Siostry Próbki", "Testus"],
    lamps: ["Testus", "Umbra"],
    pantheon: "Mitologia",
    domain: "Domena",
    clear: "Wyczyść filtry",
    count: (shown: number) => `Widoczne: ${shown} z 4`,
    none: "Żaden bóg na tej liście nie pasuje do obu filtrów.",
    groups: ["Bogowie testyjscy", "Bogowie atrapowi"],
  },
] as const;

/** The names of the gods that are shown, in their order. */
const shown = (page: Page) => page.locator("[data-item]:visible a");
const fragment = (page: Page) =>
  page.evaluate(() => decodeURIComponent(location.hash));

for (const words of LANGUAGES) {
  test.describe(`the list of all gods (${words.code})`, () => {
    test("filters by pantheon and by domain, and the Back button returns", async ({
      page,
    }) => {
      await page.goto(`${words.code}/gods/`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        words.title,
      );
      await expect(shown(page)).toHaveText(words.all);
      const pantheon = page.getByRole("combobox", { name: words.pantheon });
      const domain = page.getByRole("combobox", { name: words.domain });
      const status = page.getByRole("status");
      const clear = page.getByRole("button", { name: words.clear });
      await expect(status).toHaveText(words.count(words.all.length));
      await expect(clear).toBeHidden();

      await pantheon.selectOption("testian");
      await expect(shown(page)).toHaveText(words.testian);
      await expect(status).toHaveText(words.count(words.testian.length));
      // A part of the list with nothing in it is gone with its heading.
      await expect(page.getByRole("heading", { level: 2 })).toHaveText([
        words.groups[0],
      ]);
      expect(await fragment(page)).toBe("#pantheon=testian");

      await domain.selectOption("lamps");
      await expect(shown(page)).toHaveText(["Testus"]);
      expect(await fragment(page)).toBe("#pantheon=testian&domain=lamps");

      await page.goBack();
      await expect(domain).toHaveValue("");
      await expect(shown(page)).toHaveText(words.testian);
      await page.goBack();
      await expect(shown(page)).toHaveText(words.all);
      await page.goForward();
      await expect(pantheon).toHaveValue("testian");
      await expect(shown(page)).toHaveText(words.testian);

      await clear.click();
      await expect(shown(page)).toHaveText(words.all);
      await expect(clear).toBeHidden();
      // The button is gone, so the focus has a new place.
      await expect(pantheon).toBeFocused();
      expect(await fragment(page)).toBe("");
      await page.goBack();
      await expect(shown(page)).toHaveText(words.testian);
    });

    test("opens filtered from an address, and says when nothing fits", async ({
      page,
    }) => {
      await page.goto(`${words.code}/gods/#domain=lamps`);
      await expect(shown(page)).toHaveText(words.lamps);
      await page.goto("about:blank");
      await page.goto(`${words.code}/gods/#pantheon=mockish&domain=trials`);
      await expect(shown(page)).toHaveCount(0);
      await expect(page.getByText(words.none)).toBeVisible();
      await expect(page.getByRole("status")).toHaveText(words.count(0));
      // A value the list does not have filters nothing.
      await page.goto("about:blank");
      await page.goto(`${words.code}/gods/#pantheon=none&domain=nothing`);
      await expect(shown(page)).toHaveText(words.all);
    });

    test("is whole without scripts, with no control that does nothing", async ({
      browser,
      baseURL,
    }) => {
      const context = await browser.newContext({
        baseURL,
        javaScriptEnabled: false,
      });
      const page = await context.newPage();
      await page.goto(`${words.code}/gods/#domain=lamps`);
      await expect(shown(page)).toHaveText(words.all);
      await expect(page.getByRole("heading", { level: 2 })).toHaveText(
        words.groups,
      );
      await expect(page.locator("form")).toBeHidden();
      await expect(page.locator("[data-without]")).toBeVisible();
      await expect(page.getByRole("combobox")).toHaveCount(0);
      await shown(page).first().click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        words.all[0],
      );
      await context.close();
    });
  });
}

test("after Back a choice is a step of its own, however soon it comes", async ({
  page,
}) => {
  // The clock stands still: every change comes within the second in which
  // two changes of one filter are one step.
  await page.clock.setFixedTime(new Date("2026-01-01T12:00:00Z"));
  await page.goto("en/gods/");
  const domain = page.getByRole("combobox", { name: "Domain" });
  await domain.selectOption("lamps");
  await domain.selectOption("trials");
  await page.goBack();
  await expect(domain).toHaveValue("");
  await domain.selectOption("lamps");
  await expect(shown(page)).toHaveCount(2);
  await page.goBack();
  await expect(page).toHaveURL(/en\/gods\/$/);
  await expect(shown(page)).toHaveCount(5);
  // The same after the button that clears the filters.
  await domain.selectOption("lamps");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await domain.selectOption("trials");
  await page.goBack();
  await expect(domain).toHaveValue("");
  await expect(shown(page)).toHaveCount(5);
});

for (const { path, scripts, words } of [
  {
    path: "en/gods/",
    scripts: ["browse.js", "address.js"],
    words: "The filters need JavaScript.",
  },
  {
    path: "pl/search/",
    scripts: ["search.js", "search-match.js"],
    words: "Wyszukiwarka działa w przeglądarce i wymaga JavaScriptu.",
  },
]) {
  for (const script of scripts) {
    test(`${path} says why there is no form when ${script} does not load`, async ({
      page,
    }) => {
      await page.route(`**/scripts/${script}`, (route) => route.abort());
      await page.goto(path);
      const sentence = page.locator("[data-without]");
      await expect(sentence).toContainText(words);
      await expect(sentence).toBeVisible();
      await expect(page.locator("main form")).toBeHidden();
      // It stands in the place that is kept for the form.
      const [room, own] = await Promise.all([
        page.locator(".scripted").boundingBox(),
        sentence.boundingBox(),
      ]);
      expect(own?.y).toBeCloseTo(room?.y ?? 0, 0);
    });
  }

  test(`${path} never shows that sentence when its script runs`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.locator("main form")).toBeVisible();
    await page.waitForTimeout(2200);
    await expect(page.locator("[data-without]")).toBeHidden();
  });
}

test("each choice says how many gods it would show", async ({ page }) => {
  await page.goto("en/gods/#pantheon=mockish");
  const options = page.getByRole("combobox", { name: "Domain" });
  await expect(options.locator("option")).toHaveText([
    "All",
    "Trials (0)",
    "Lamps (1)",
  ]);
  await expect(options.locator("option").nth(1)).toBeDisabled();
  // A domain or a pantheon that no listed god has is not offered at all.
  await expect(
    page.getByRole("combobox", { name: "Mythology" }).locator("option"),
  ).toHaveText(["All", "Testian mythology (3)", "Mockish mythology (2)"]);
});

test("the filters work by keyboard alone", async ({ page }) => {
  await page.goto("en/gods/");
  const pantheon = page.getByRole("combobox", { name: "Mythology" });
  await pantheon.focus();
  await page.keyboard.type("Mock");
  await expect(shown(page)).toHaveText(["Testus", "Umbra"]);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("combobox", { name: "Domain" })).toBeFocused();
  await page.keyboard.type("Lamps");
  await expect(shown(page)).toHaveText(["Umbra"]);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Clear filters" }),
  ).toBeFocused();
  // The gods that are hidden take no focus.
  await page.keyboard.press("Tab");
  await expect(shown(page).first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/en\/mockish\/umbra\/$/);
  await page.goBack();
  await expect(shown(page)).toHaveText(["Umbra"]);
});

test("the skip link keeps the filter and its address", async ({ page }) => {
  await page.goto("en/gods/#pantheon=mockish");
  await expect(shown(page)).toHaveCount(2);
  await page.getByRole("link", { name: "Skip to content" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(shown(page)).toHaveCount(2);
  await expect.poll(() => fragment(page)).toBe("#pantheon=mockish");
});

test("the language switch keeps the filter", async ({ page }) => {
  await page.goto("en/gods/");
  await page.getByRole("combobox", { name: "Domain" }).selectOption("lamps");
  await page.getByRole("link", { name: "Polski", exact: true }).click();
  await expect(page).toHaveURL(/pl\/gods\/#domain=lamps$/);
  await expect(shown(page)).toHaveText(["Testus", "Umbra"]);
});

test("a card shows the artwork, the original form and the domains", async ({
  page,
}) => {
  await page.goto("en/gods/");
  const card = page.locator("[data-item]", { hasText: "Τέστος" });
  await expect(card.locator('[lang="grc"]')).toHaveText("Τέστος");
  await expect(card).toContainText("Domains: Trials, Lamps");
  // The artwork whole, one small file, and nothing for a screen reader.
  const image = card.locator("img");
  await expect(image).toHaveAttribute("alt", "");
  const box = await image.evaluate(async (element) => {
    const picture = element as HTMLImageElement;
    await picture.decode();
    const { width, height } = picture.getBoundingClientRect();
    return {
      file: picture.currentSrc,
      shape: width / height,
      own: picture.naturalWidth / picture.naturalHeight,
    };
  });
  expect(box.file).toMatch(/testus-statue\.480\.webp$/);
  expect(box.shape).toBeCloseTo(box.own, 1);
  // An AI-generated image is labelled wherever it is shown.
  await expect(
    page.locator("[data-item]", { hasText: "Testia" }),
  ).toContainText("AI-generated image");
  // The whole card is the link.
  const art = await card.locator(".god-card-art").boundingBox();
  await page.mouse.click((art?.x ?? 0) + 5, (art?.y ?? 0) + 5);
  await expect(page).toHaveURL(/en\/testian\/testus\/$/);
});

for (const width of [320, 390, 768, 1280]) {
  test(`nothing moves and nothing scrolls sideways at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["pl/gods/", "pl/testian/", "pl/search/"]) {
      // The script comes late: the place of the filters is kept free.
      await page.goto("about:blank");
      let release = () => {};
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/scripts/*.js", async (route) => {
        await held;
        await route.continue();
      });
      await page.goto(path, { waitUntil: "commit" });
      const mark = page.locator("main h2").first();
      await mark.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const before = await mark.boundingBox();
      release();
      await page.waitForLoadState("networkidle");
      if (path !== "pl/testian/") {
        await expect(page.locator("form")).toBeVisible();
        expect((await mark.boundingBox())?.y).toBeCloseTo(before?.y ?? 0, 0);
      }
      const beyond = await page.evaluate(() => {
        const root = document.documentElement;
        return root.scrollWidth - root.clientWidth;
      });
      expect(beyond, path).toBe(0);
      await page.unroute("**/scripts/*.js");
    }
  });
}
