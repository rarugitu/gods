// The fixed list of test searches, in every language, on the site's own
// pages: a real browser types the words and reads the results. It is the
// check of task 4.2 (docs/PLAN.md) and part of `npm run check`.
//
// A page added later may come between two results, so most searches say only
// what must be found. `first` is for names: a page is the first result for
// its own name, whatever else mentions it.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { expectNoViolations } from "../a11y.ts";

interface TestSearch {
  readonly words: string;
  /** Path of the page that must be found, after the language. */
  readonly finds: string;
  readonly first?: true;
  /** Path of a page that is found too, but further down. */
  readonly before?: string;
  /** What the result must show of the page: the words where it matched. */
  readonly marks?: string;
}

const SEARCHES: Readonly<Record<string, readonly TestSearch[]>> = {
  en: [
    // Names: as written, without accents, in the letters of the original.
    { words: "odin", finds: "norse/odin/", first: true },
    { words: "Óðinn", finds: "norse/odin/", first: true, marks: "Óðinn" },
    { words: "odinn", finds: "norse/odin/", first: true, marks: "Óðinn" },
    { words: "ZEUS", finds: "greek/zeus/", first: true },
    { words: "Ζεύς", finds: "greek/zeus/", first: true, marks: "Ζεύς" },
    { words: "ζευς", finds: "greek/zeus/", first: true, marks: "Ζεύς" },
    { words: "jupiter", finds: "roman/jupiter/", first: true },
    // Other spellings, of every language.
    { words: "othin", finds: "norse/odin/", first: true, marks: "Othin" },
    { words: "woden", finds: "norse/odin/", first: true, marks: "Woden" },
    { words: "iuppiter", finds: "roman/jupiter/", first: true },
    { words: "jowisz", finds: "greek/zeus/", marks: "Jowisz" },
    // The beginning of a name, while it is typed.
    { words: "jup", finds: "roman/jupiter/", first: true },
    // Glossary entries.
    { words: "yggdrasil", finds: "glossary/#yggdrasil", first: true },
    { words: "valhalla", finds: "glossary/#valhalla", first: true },
    { words: "aegis", finds: "glossary/#aegis", first: true },
    // Domains and symbols.
    { words: "thunder", finds: "greek/zeus/", marks: "Thunder" },
    { words: "magic", finds: "norse/odin/", marks: "Magic" },
    { words: "ravens", finds: "norse/odin/", marks: "ravens" },
    // The mythology, alone and beside a name or a word of the text.
    { words: "norse", finds: "norse/odin/" },
    { words: "greek", finds: "greek/zeus/" },
    { words: "odin norse", finds: "norse/odin/", first: true },
    { words: "norse wisdom", finds: "norse/odin/", marks: "Wisdom" },
    // Before the page about the site, which has both words in one sentence.
    { words: "roman god", finds: "roman/jupiter/", before: "about/" },
    // The text of the pages, one word and several.
    { words: "windy tree", finds: "norse/odin/", marks: "windy" },
    { words: "shaggy fringe", finds: "glossary/#aegis", marks: "shaggy" },
  ],
  pl: [
    { words: "odyn", finds: "norse/odin/", first: true },
    { words: "odin", finds: "norse/odin/", first: true, marks: "Óðin" },
    { words: "zeus", finds: "greek/zeus/", first: true },
    { words: "ΖΕΥΣ", finds: "greek/zeus/", first: true, marks: "Ζεύς" },
    { words: "jowisz", finds: "roman/jupiter/", first: true },
    { words: "jupiter", finds: "roman/jupiter/", marks: "Jupiter" },
    { words: "egida", finds: "glossary/#aegis", first: true },
    { words: "walhalla", finds: "glossary/#valhalla", first: true },
    // The mythology, alone and beside a name.
    { words: "nordycka", finds: "norse/odin/" },
    { words: "zeus mitologia grecka", finds: "greek/zeus/", first: true },
    { words: "rzymski bóg", finds: "roman/jupiter/", before: "about/" },
    // In another ending than the name of the mythology has.
    { words: "grecki bóg", finds: "greek/zeus/", before: "about/" },
    { words: "greccy bogowie", finds: "greek/zeus/" },
    { words: "bogowie greccy", finds: "greek/", first: true },
    { words: "nordycki bóg", finds: "norse/odin/", before: "about/" },
    { words: "nordyckich bogów", finds: "norse/odin/" },
    { words: "mitologii greckiej", finds: "greek/", first: true },
    // Polish letters, typed and left out: ś ć, ł, ą, ź and the rest.
    { words: "śmierć", finds: "norse/odin/", marks: "śmierć" },
    { words: "smierc", finds: "norse/odin/", marks: "śmierć" },
    { words: "wladza", finds: "greek/zeus/", marks: "Władza" },
    { words: "madrosc", finds: "norse/odin/", marks: "Mądrość" },
    { words: "goscinnosc", finds: "roman/jupiter/", marks: "Gościnność" },
    { words: "orzel", finds: "greek/zeus/", marks: "orzeł" },
    { words: "blyskawica", finds: "roman/jupiter/", marks: "błyskawica" },
    { words: "krzemien", finds: "roman/jupiter/", marks: "krzemień" },
    { words: "kosmate fredzle", finds: "glossary/#aegis", marks: "frędzle" },
    { words: "dwa kruki", finds: "norse/odin/", marks: "kruki" },
  ],
};

const results = (page: Page) => page.locator("[data-results] > li");

for (const [lang, searches] of Object.entries(SEARCHES)) {
  test(`the test searches find their pages (${lang})`, async ({
    page,
    baseURL,
  }) => {
    await page.goto(`${lang}/search/`);
    const field = page.getByRole("searchbox");
    const root = new URL(`${lang}/`, baseURL).pathname;
    for (const { words, finds, first, before, marks } of searches) {
      await test.step(words, async () => {
        await field.fill(words);
        await expect(page.getByRole("status")).toContainText(words);
        const result = results(page).filter({
          has: page.locator(`h2 a[href="${root}${finds}"]`),
        });
        await expect(result, `"${words}" finds ${finds}`).toHaveCount(1);
        if (first === true) {
          await expect(
            results(page).first().locator("h2 a"),
            `"${words}" finds ${finds} first`,
          ).toHaveAttribute("href", `${root}${finds}`);
        }
        if (before !== undefined) {
          const order = await results(page)
            .locator("h2 a")
            .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
          const later = order.indexOf(`${root}${before}`);
          expect(later, `"${words}" finds ${before} too`).toBeGreaterThan(-1);
          expect(
            order.indexOf(`${root}${finds}`),
            `"${words}" finds ${finds} before ${before}`,
          ).toBeLessThan(later);
        }
        if (marks !== undefined) {
          await expect(
            result.locator("mark").filter({ hasText: marks }).first(),
            `"${words}" shows "${marks}"`,
          ).toBeVisible();
        }
      });
    }
  });
}

test("what is on no page is not found", async ({ page }) => {
  for (const [lang, words] of [
    ["en", "xylophone"],
    ["pl", "ksylofon"],
  ]) {
    await page.goto(`${lang}/search/`);
    await page.getByRole("searchbox").fill(words ?? "");
    await expect(page.getByRole("status")).toContainText(words ?? "");
    await expect(results(page)).toHaveCount(0);
  }
});

for (const width of [390, 1280]) {
  test(`the lists and the search have no WCAG violation at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    // The start page has a wall in the colour of every pantheon, the list a
    // name in each of them.
    for (const path of [
      "en/",
      "pl/gods/",
      "en/gods/#domain=sky",
      "en/roman/",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoViolations(page);
    }
    await page.goto("pl/search/#q=orzel");
    await expect(results(page).first()).toBeVisible();
    await expectNoViolations(page);
  });
}

test("a part of a page in another pantheon's colour is wholly in it", async ({
  page,
}) => {
  await page.goto("en/gods/");
  const colours = await page.locator("[data-group]").evaluateAll((groups) =>
    groups.map((group) => {
      const probe = document.createElement("i");
      probe.style.color = `var(--${group.getAttribute("data-accent") ?? ""})`;
      group.append(probe);
      const colour = (element: Element | null, name: string) =>
        element === null
          ? ""
          : getComputedStyle(element).getPropertyValue(name);
      return {
        accent: colour(probe, "color"),
        link: colour(group.querySelector("a"), "color"),
        wall: colour(group.querySelector(".god-card-art"), "background-color"),
      };
    }),
  );
  expect(colours.length).toBeGreaterThan(1);
  for (const { accent, link } of colours) expect(link).toBe(accent);
  expect(new Set(colours.map(({ wall }) => wall)).size).toBe(colours.length);
});
