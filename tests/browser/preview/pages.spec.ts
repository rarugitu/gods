// The draft preview, on the fixture site: the draft banner, the table of
// drafts, the language switch, and what a page shows of its content:
// citations, quotes, names in their own language, and the plain name of a
// page that does not exist.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { released } from "../site.ts";

const banner = (page: Page) => page.getByRole("note", { name: /.+/ });

test.describe("the draft banner", () => {
  test("is not on a page that is approved in every language", async ({
    page,
  }) => {
    await page.goto("en/testian/testus/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Testus");
    await expect(page.locator(".draft-banner")).toHaveCount(0);
    await expect(banner(page)).toHaveCount(0);
  });

  test("says that an approved text has changed since", async ({ page }) => {
    await page.goto("en/testian/sample-sisters/");
    const note = page.getByRole("note", { name: "Draft" });
    await expect(note).toBeVisible();
    await expect(note).toContainText(
      "This page is not ready for the public site.",
    );
    await expect(note.getByRole("listitem")).toHaveText([
      "Sample Sisters, English: changed since it was approved",
    ]);
    // The changed sentence is the one shown.
    await expect(page.getByRole("main")).toContainText(
      "they hum when a trial passes",
    );
  });

  test("is on the other language of a page with a stale approval too", async ({
    page,
  }) => {
    await page.goto("pl/testian/sample-sisters/");
    await expect(
      page.getByRole("note", { name: "Wersja robocza" }).getByRole("listitem"),
    ).toHaveText(["Siostry Próbki, English: zmienione po zatwierdzeniu"]);
  });

  test("says what is not approved and what is not translated", async ({
    page,
  }) => {
    await page.goto("en/testian/testia/");
    await expect(
      page.getByRole("note", { name: "Draft" }).getByRole("listitem"),
    ).toHaveText([
      "Testia, English: not approved",
      "Testia, Polski: not written yet",
      "Testia (Image), English: not approved",
      "Testia (Image), Polski: not approved",
    ]);
  });

  test("names the image that keeps an approved page back", async ({ page }) => {
    await page.goto("pl/mockish/umbra/");
    await expect(
      page.getByRole("note", { name: "Wersja robocza" }).getByRole("listitem"),
    ).toHaveText([
      "Umbra (Ilustracja), English: niezatwierdzone",
      "Umbra (Ilustracja), Polski: niezatwierdzone",
    ]);
  });

  test("on the glossary names each entry that is a draft", async ({ page }) => {
    await page.goto("en/glossary/");
    await expect(
      page.getByRole("note", { name: "Draft" }).getByRole("listitem"),
    ).toHaveText([
      "Count Stone, Polski: not approved",
      "Spark Jar, English: not approved",
      "Spark Jar, Polski: not approved",
    ]);
    // The entries are in alphabetical order, the drafts marked.
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      "Count Stone Draft",
      "Mock Mountain",
      "Spark Jar Draft",
      "Sources",
    ]);
  });
});

test.describe("the table of drafts", () => {
  test("is linked from every page", async ({ page, baseURL }) => {
    await page.goto("en/testian/testus/");
    await page.getByRole("link", { name: "Draft preview" }).click();
    await expect(page).toHaveURL(new URL("preview/en/", baseURL).href);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Draft preview",
    );
  });

  test("lists every file with its state in each language", async ({ page }) => {
    await page.goto("preview/en/");
    const table = page.getByRole("table", { name: "Draft preview" });
    await expect(
      table.getByRole("columnheader").filter({ hasText: /./ }),
    ).toHaveText([
      "File",
      "Kind",
      "English",
      "Polski",
      "Ready for the public site",
    ]);
    // Nineteen content files in the fixture, and the row of headings.
    await expect(table.getByRole("row")).toHaveCount(20);

    const cells = (key: string) =>
      table.locator(`tr[data-file="${key}"]`).getByRole("cell");
    await expect(cells("testian/testus")).toHaveText([
      "God or group page",
      "approved",
      "approved",
      "yes",
    ]);
    await expect(cells("testian/sample-sisters")).toHaveText([
      "God or group page",
      "changed since it was approved",
      "approved",
      "no",
    ]);
    await expect(cells("testian/testia")).toHaveText([
      "God or group page",
      "not approved",
      "not written yet",
      "no",
    ]);
    await expect(cells("quiz:testian")).toHaveText([
      "Quiz",
      "approved",
      "approved",
      "yes",
    ]);
    await expect(cells("quiz:mixed")).toHaveText([
      "Quiz",
      "approved",
      "not approved",
      "no",
    ]);
    await expect(cells("mockish/testus")).toHaveText([
      "God or group page",
      "approved",
      "not approved",
      "no",
    ]);
    // Approved in every language, but its image is not: not ready.
    await expect(cells("mockish/umbra")).toHaveText([
      "God or group page",
      "approved",
      "approved",
      "no",
    ]);
    await expect(cells("image:umbra-shade")).toHaveText([
      "Image",
      "not approved",
      "not approved",
      "no",
    ]);
    await expect(cells("glossary:mock-mountain")).toHaveText([
      "Glossary entry",
      "approved",
      "approved",
      "yes",
    ]);
    await expect(cells("page:method")).toHaveText([
      "Plain page",
      "not approved",
      "not approved",
      "no",
    ]);
    await expect(page.getByRole("main")).toContainText(
      released ? "The release switch is on." : "The release switch is off.",
    );
  });

  test("leads to the page of a file", async ({ page, baseURL }) => {
    await page.goto("preview/pl/");
    await page.getByRole("link", { name: "Umbra", exact: true }).click();
    await expect(page).toHaveURL(new URL("pl/mockish/umbra/", baseURL).href);
    await page.goto("preview/en/");
    await page.getByRole("link", { name: "Spark Jar" }).click();
    await expect(page).toHaveURL(
      new URL("en/glossary/#spark-jar", baseURL).href,
    );
    await expect(page.locator("#spark-jar")).toBeInViewport();
    // A file without a page of its own (an image, "not found") is no link.
    await page.goto("preview/en/");
    await expect(
      page.getByRole("link", { name: "Umbra behind the lamp" }),
    ).toHaveCount(0);
  });
});

test.describe("the language switch", () => {
  test("stays on the same page", async ({ page, baseURL }) => {
    await page.goto("en/testian/testus/");
    const switcher = page.getByRole("navigation", { name: "Language" });
    await expect(switcher.getByRole("link")).toHaveText(["English", "Polski"]);
    await expect(switcher.locator('[aria-current="page"]')).toHaveText(
      "English",
    );
    await switcher.getByRole("link", { name: "Polski" }).click();
    await expect(page).toHaveURL(new URL("pl/testian/testus/", baseURL).href);
    await expect(page.locator("html")).toHaveAttribute("lang", "pl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Testus");
    await page
      .getByRole("navigation", { name: "Język" })
      .getByRole("link", { name: "English" })
      .click();
    await expect(page).toHaveURL(new URL("en/testian/testus/", baseURL).href);
  });

  test("stays on the glossary and on the table of drafts", async ({
    page,
    baseURL,
  }) => {
    for (const path of ["glossary/", "testian/", "about/", "gods/"]) {
      await page.goto(`en/${path}`);
      await page.getByRole("link", { name: "Polski", exact: true }).click();
      await expect(page).toHaveURL(new URL(`pl/${path}`, baseURL).href);
    }
    await page.goto("preview/en/");
    await page.getByRole("link", { name: "Polski", exact: true }).click();
    await expect(page).toHaveURL(new URL("preview/pl/", baseURL).href);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Podgląd roboczy",
    );
  });

  test("offers only the languages the page is written in", async ({
    page,
    request,
    baseURL,
  }) => {
    await page.goto("en/testian/testia/");
    const switcher = page.getByRole("navigation", { name: "Language" });
    await expect(switcher.getByRole("link")).toHaveText(["English"]);
    await expect(page.locator('link[rel="alternate"]')).toHaveCount(1);
    await expect(
      page.locator('link[rel="alternate"][hreflang="pl"]'),
    ).toHaveCount(0);
    // And there is no such page.
    const missing = await request.get(
      new URL("pl/testian/testia/", baseURL).href,
    );
    expect(missing.status()).toBe(404);
  });
});

test.describe("a god page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("en/testian/testus/");
  });

  test("prints its sentences as one text, each with the mark of its note", async ({
    page,
  }) => {
    await expect(page.locator("p.lead")).toHaveText(
      "Testus is the first of the sample gods and the keeper of the lamp of trials.1 " +
        "He keeps the lamp on the Mock Mountain, and his sister Testia counts the trials.2 " +
        "A Latin fragment calls the lamp lucerna.3 " +
        "The Mockish people knew him too: see the Mockish Testus.",
    );
  });

  test("gives every statement a note with its citations, and a way back", async ({
    page,
  }) => {
    const notes = page
      .getByRole("region", { name: "Sources" })
      .getByRole("listitem");
    const marks = page.locator("sup.note-mark a");
    // Every mark leads to a note of the page, and every note is led to.
    const count = await marks.count();
    expect(count).toBeGreaterThan(10);
    await expect(notes).toHaveCount(count);
    for (let index = 0; index < count; index += 1) {
      const href = await marks.nth(index).getAttribute("href");
      await expect(page.locator(`li${href ?? ""}`)).toHaveCount(1);
    }

    // The first sentence rests on two passages: both are in its note.
    await expect(notes.nth(0).locator(".note-citations")).toHaveText(
      "Testor, The Trials 1, trans. Translator; Ballada o próbach, stanza 1, trans. Tłumacz (Polish)",
    );
    await expect(notes.nth(0).locator("cite")).toHaveText([
      "The Trials",
      "Ballada o próbach",
    ]);
    // A statement that rests on a source we translate ourselves says so.
    await expect(notes.nth(2).locator(".note-citations")).toHaveText(
      "Fragmenta ficta 1 (our translation)",
    );

    await page.getByRole("link", { name: "Note 1", exact: true }).click();
    await expect(page).toHaveURL(/#note_1$/);
    await expect(notes.nth(0)).toBeInViewport();
    await notes
      .nth(0)
      .getByRole("link", { name: "Back to the text: Note 1" })
      .click();
    await expect(page).toHaveURL(/#note_mark_1$/);
    await expect(
      page.getByRole("link", { name: "Note 1", exact: true }),
    ).toBeInViewport();
  });

  test("shows its quotes with their passages, and marks our translation", async ({
    page,
  }) => {
    const quotes = page.locator("figure.quote");
    await expect(quotes).toHaveCount(2);
    await expect(quotes.nth(0).locator("blockquote")).toHaveText(
      "Testus was the first of the sample gods, and he kept the lamp of trials upon the Mock Mountain.",
    );
    await expect(quotes.nth(0).locator("figcaption")).toHaveText(
      "Testor, The Trials 1, trans. Translator",
    );
    await expect(quotes.nth(1).locator("blockquote")).toHaveText(
      "Testus keeps the lamp on the feigned mountain.",
    );
    await expect(quotes.nth(1).locator("figcaption")).toHaveText(
      "Fragmenta ficta 1 (our translation)",
    );
  });

  test("shows the Polish quotes on the Polish page", async ({ page }) => {
    await page.goto("pl/testian/testus/");
    const quotes = page.locator("figure.quote");
    await expect(quotes.locator("blockquote")).toHaveText([
      "Testus był pierwszym z bogów prób i strzegł lampy prób na Górze Atrap.",
      "[Testus], pierwszy z bogów prób, strzegł lampy",
      "Testus strzeże lampy na zmyślonej górze.",
    ]);
    await expect(quotes.locator("figcaption")).toHaveText([
      "Testor, Próby 1, przeł. Translator (ang.; cytat w przekładzie własnym)",
      "Ballada o próbach, strofa 1, przeł. Tłumacz",
      "Fragmenta ficta 1 (przekład własny)",
    ]);
  });

  test("marks names and words in another language with that language", async ({
    page,
  }) => {
    const main = page.getByRole("main");
    await expect(main.locator('[lang="grc"]')).toHaveText("Τέστος");
    await expect(main.locator('dd [lang="la"]')).toHaveText("Probus");
    await expect(main.locator('i[lang="la"]')).toHaveText("lucerna");
    // The title of a work is marked as a title.
    await expect(main.locator('[data-claim="m2"]').locator("cite")).toHaveText(
      "The Lamps",
    );
    // Words in the language of the page carry no other language.
    await expect(main.locator('[lang="en"]')).toHaveText("Testos");
  });

  test("names a god who has no page in plain text, and links one who has", async ({
    page,
    baseURL,
  }) => {
    const main = page.getByRole("main");
    await expect(main).toContainText(
      "The same handbook makes Nulla his mother.",
    );
    await expect(main.getByRole("link", { name: "Nulla" })).toHaveCount(0);
    await expect(main.locator('[data-relative="rel-nulla"]')).toContainText(
      "Nulla",
    );
    // Testia has a page in the preview, in English.
    await expect(
      main.locator('[data-relative="rel-testia"]').getByRole("link", {
        name: "Testia",
      }),
    ).toHaveAttribute("href", new URL("en/testian/testia/", baseURL).pathname);
    // A relative of another version leads to that version.
    await main
      .locator('[data-relative="rel-nulla"]')
      .getByRole("link", { name: "in another version" })
      .click();
    await expect(page).toHaveURL(/#variant_mother-nulla$/);

    // In Polish Testia is not written yet: plain text there.
    await page.goto("pl/testian/testus/");
    await expect(page.getByRole("main")).toContainText(
      "a jego siostra Testia liczy próby.",
    );
    await expect(
      page.getByRole("main").getByRole("link", { name: "Testia" }),
    ).toHaveCount(0);
  });

  test("links a glossary entry to its place in the glossary", async ({
    page,
    baseURL,
  }) => {
    await page
      .getByRole("main")
      .getByRole("link", { name: "Mock Mountain" })
      .click();
    await expect(page).toHaveURL(
      new URL("en/glossary/#mock-mountain", baseURL).href,
    );
    await expect(
      page.getByRole("heading", { name: "Mock Mountain" }),
    ).toBeInViewport();
  });

  test("shows its image with alt text and credit", async ({ page }) => {
    const image = page.getByRole("img", {
      name: "A marble figure of a bearded god who holds a checkered staff.",
    });
    await expect(image).toBeVisible();
    expect(
      await image.evaluate((element: HTMLImageElement) => element.naturalWidth),
    ).toBeGreaterThan(0);
    const caption = page.locator("figure.image figcaption");
    await expect(caption).toContainText("Testus with his staff");
    await expect(caption).toContainText("Example Museum of Fixtures, object 1");
    await expect(caption).toContainText("Licence: Public domain");
    await expect(caption).not.toContainText("AI-generated");
  });
});

test("an AI-generated image is labelled as one", async ({ page }) => {
  await page.goto("en/testian/testia/");
  await expect(page.locator("figure.image figcaption")).toContainText(
    "AI-generated image",
  );
  await expect(
    page.getByRole("img", {
      name: "A woman counts on her fingers beside a burning lamp.",
    }),
  ).toBeVisible();
});

test("a part the sources say nothing about is marked as not known", async ({
  page,
}) => {
  await page.goto("en/mockish/testus/");
  const myths = page.getByRole("region", { name: "Myths" });
  await expect(myths).toContainText("Not known from the sources.");
  await page.goto("pl/mockish/testus/");
  await expect(page.getByRole("region", { name: "Mity" })).toContainText(
    "Źródła tego nie podają.",
  );
});

test("the start page leads to the pantheons, the glossary and the plain pages", async ({
  page,
  baseURL,
}) => {
  await page.goto("en/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The sample gods",
  );
  await expect(
    page.getByRole("navigation", { name: "Mythologies" }).getByRole("link"),
  ).toHaveText([
    // Each mythology with its gods; one has none yet.
    "Testian mythology",
    "Sample Sisters",
    "Testia",
    "Testus",
    "Mockish mythology",
    "Testus",
    "Umbra",
    "Samplic mythology",
  ]);
  await expect(
    page.getByRole("navigation", { name: "More" }).getByRole("link"),
  ).toHaveText([
    "All gods",
    "Search",
    "Quiz",
    "Glossary",
    "Sources",
    "About this fixture",
    "How this fixture is checked",
  ]);
  await page.getByRole("link", { name: "Testian mythology" }).click();
  await expect(page).toHaveURL(new URL("en/testian/", baseURL).href);

  // The list of a pantheon: its pages by name, groups and drafts marked.
  await expect(page.locator("main .god-card-name")).toHaveText([
    "Sample Sisters (Group) Draft",
    "Testia Draft",
    "Testus",
  ]);
  await page
    .locator("main .god-cards")
    .getByRole("link", { name: "Testus", exact: true })
    .click();
  await expect(page).toHaveURL(new URL("en/testian/testus/", baseURL).href);
});

test("the head of a page describes it in the page's own words, without links and marks", async ({
  page,
}) => {
  const description = page.locator('head meta[name="description"]');
  // The start page: the sentence that says what the site is.
  for (const [lang, words] of [
    [
      "en",
      /^The gods of Greek, Roman, Norse and Egyptian mythology, with every /,
    ],
    ["pl", /^Bogowie mitologii greckiej, rzymskiej, nordyckiej i egipskiej\. /],
  ] as const) {
    await page.goto(`${lang}/`);
    await expect(description).toHaveAttribute("content", words);
  }
  // A god: the first sentence of the summary. This one holds a link.
  await page.goto("en/testian/testia/");
  await expect(description).toHaveAttribute(
    "content",
    "Testia is the sister of Testus and counts the trials.",
  );
  await page.goto("pl/testian/testus/");
  await expect(description).toHaveAttribute(
    "content",
    "Testus jest pierwszym z bogów prób i strażnikiem lampy prób.",
  );
  // A page without such a sentence of its own has none.
  for (const path of ["en/glossary/", "en/search/", "en/testian/"]) {
    await page.goto(path);
    await expect(description).toHaveCount(0);
  }
});

test("an excerpt of the search keeps a one-letter word with the next one", async ({
  page,
}) => {
  await page.goto("pl/search/#q=strażnikiem");
  const excerpt = page.locator("[data-results] [data-snippet]").first();
  await expect(excerpt).toContainText("jest pierwszym z bogów prób i");
  const text = (await excerpt.textContent()) ?? "";
  expect(text).toContain("pierwszym z\u00a0bogów prób i\u00a0strażnikiem");
  // An English page has no such rule.
  await page.goto("en/search/#q=keeper");
  const english = page.locator("[data-results] [data-snippet]").first();
  await expect(english).toContainText("keeper");
  expect(await english.textContent()).not.toContain("\u00a0");
});
