// Compare on the repository's own pages: what stands side by side is what the
// pages of the gods say, with their notes; the address, the keyboard, every
// width, and what the page says when it cannot work.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { refKey } from "../../../tools/lib/content-rules-relations.ts";
import { loadContent } from "../../../tools/lib/content.ts";
import { expectNoViolations, expectPageFrame } from "../a11y.ts";
import { languages } from "../site.ts";

const state = (...gods: string[]): string =>
  `#${String(
    new URLSearchParams(
      gods.map((god, index) => [
        ["first", "second", "third"][index] ?? "",
        god,
      ]),
    ),
  )}`;
const comparison = (page: Page) => page.locator("[data-comparison]");
const cells = (page: Page, part: string) =>
  page.locator(`[data-row="${part}"] .compare-cell`);

async function compare(
  page: Page,
  lang: string,
  ...gods: string[]
): Promise<void> {
  await page.goto(`${lang}/compare/${state(...gods)}`);
  await expect(comparison(page)).toBeVisible();
}

for (const { code } of languages) {
  test(`${code}: the facts are those of the pages of the gods, with their notes`, async ({
    page,
  }) => {
    const gods = ["greek/zeus", "egyptian/isis", "norse/baldr"];
    // Every statement of a part with the text of its notes.
    const read = (root: string) =>
      page.locator(root).evaluateAll((parts) =>
        parts.map((part) => {
          const copy = part.cloneNode(true) as Element;
          const notes = [...copy.querySelectorAll(".note-mark")].map((mark) => {
            const id = mark.querySelector("a")?.getAttribute("href")?.slice(1);
            const note = document.getElementById(id ?? "");
            mark.remove();
            return note?.querySelector(".note-citations")?.textContent?.trim();
          });
          copy.querySelector(".compare-name")?.remove();
          return {
            text: copy.textContent?.replace(/\s+/g, " ").trim(),
            notes: notes.map((note) => note?.replace(/\s+/g, " ")),
          };
        }),
      );
    const expected: Record<string, unknown[]> = {};
    const parts: string[] = [];
    for (const god of gods) {
      await page.goto(`${code}/${god}/`);
      const names = await page
        .locator("[data-part]")
        .evaluateAll((all) =>
          all.map((part) => part.getAttribute("data-part") ?? ""),
        );
      for (const name of names) {
        if (name === "original") continue;
        parts.push(name);
        expected[`${god} ${name}`] = await read(`[data-part="${name}"]`);
      }
    }
    await compare(page, code, ...gods);
    for (const part of new Set(parts)) {
      const shown = await read(`[data-row="${part}"] .compare-cell`);
      expect(shown.length, part).toBe(gods.length);
      gods.forEach((god, index) => {
        const own = expected[`${god} ${part}`];
        if (own === undefined) return;
        expect([shown[index]], `${god}, ${part}`).toEqual(own);
      });
    }
    // Every note is led to, and every mark leads to one.
    const marks = await comparison(page)
      .locator(".note-mark a")
      .evaluateAll((all) => all.map((mark) => mark.getAttribute("href")));
    const notes = await comparison(page)
      .locator("[data-notes] > li")
      .evaluateAll((all) => all.map((note) => `#${note.id}`));
    expect([...marks].sort()).toEqual([...notes].sort());
    expect(new Set(notes).size).toBe(notes.length);
  });

  for (const [width, gods] of [
    [320, ["greek/hephaestus", "roman/vulcan", "egyptian/ptah"]],
    [390, ["greek/aphrodite", "roman/venus"]],
    [1280, ["greek/hestia", "norse/baldr", "egyptian/isis"]],
  ] as const) {
    test(`${code}: ${gods.length} gods at ${width} px: no sideways scrolling, no WCAG A or AA violation`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await compare(page, code, ...gods);
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      const ids = await page
        .locator("[id]")
        .evaluateAll((all) => all.map(({ id }) => id));
      expect(new Set(ids).size).toBe(ids.length);
      await expectPageFrame(page);
      await expectNoViolations(page);
    });
  }

  test(`${code}: large text at 320 px does not scroll sideways`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await compare(page, code, "greek/hephaestus", "roman/vulcan");
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  });
}

test("domains are matched, symbols are not, and an empty field says so", async ({
  page,
}) => {
  await compare(
    page,
    "en",
    "greek/hephaestus",
    "roman/vulcan",
    "egyptian/ptah",
  );
  const domains = page.locator('[data-row="domains"]');
  await expect(domains.locator(".compare-common p")).toHaveText([
    "In common: Craft",
    "In common (Hephaestus and Vulcan): Fire",
  ]);
  await expect(
    page.locator('[data-row="symbols"] .compare-shared'),
  ).toHaveCount(0);
  await compare(page, "en", "greek/hestia", "norse/baldr");
  await expect(domains.locator(".compare-common")).toHaveText(
    "These gods have no domain in common on their pages.",
  );
  await expect(cells(page, "domains").nth(1)).toContainText(
    "Not known from the sources.",
  );
  await expect(cells(page, "relation-child").first()).toContainText(
    "Nothing on the page.",
  );
});

test("a pair names the source that makes it, others only that the pages have no such pair", async ({
  page,
}) => {
  await compare(page, "en", "roman/mars", "greek/ares", "norse/thor");
  await expect(page.locator("[data-pairings] li")).toHaveText([
    /^Mars and Ares are paired by: Smith, .*, s\.v\.\sAres, s\.v\.\sMars$/,
    "Mars and Thor: the pages do not record them as counterparts.",
    "Ares and Thor: the pages do not record them as counterparts.",
  ]);
});

test("of a couple of one mythology nothing is said about pairs", async ({
  page,
}) => {
  await compare(page, "en", "greek/zeus", "greek/hera");
  await expect(page.locator("[data-pairings]")).toBeHidden();
});

test("a pair that one page records is not denied beside the other", async ({
  page,
}) => {
  await compare(page, "en", "greek/hades", "egyptian/osiris", "norse/thor");
  const row = page.locator("[data-row][data-pairs]");
  await expect(row).toHaveCount(1);
  await expect(row.locator(".compare-cell")).toContainText([
    "The page of the other god records this pair.",
    "Hades",
    "Nothing on the page.",
  ]);
});

test("a suggested pair opens, and the Back button returns", async ({
  page,
}) => {
  await page.goto("en/compare/");
  await expect(page.locator("[data-status]")).toHaveText(
    "Choose two or three gods.",
  );
  await expect(comparison(page)).toBeHidden();
  await page.getByRole("link", { name: "Zeus and Jupiter" }).click();
  const title = page.getByRole("heading", { name: "Zeus and Jupiter" });
  await expect(title).toBeFocused();
  await expect(page).toHaveTitle("Zeus and Jupiter – Compare – Numina");
  await expect(page.getByLabel("First god")).toHaveValue("greek/zeus");

  await page.getByLabel("Third god").selectOption("egyptian/amun");
  await expect(
    page.getByRole("heading", { name: "Zeus, Jupiter, and Amun" }),
  ).toBeVisible();
  await page.goBack();
  await expect(title).toBeVisible();
  // The choice goes along to the other language.
  await page.getByRole("link", { name: "Polski" }).click();
  await expect(
    page.getByRole("heading", { name: "Zeus i Jowisz" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Wyczyść wybór" }).click();
  await expect(comparison(page)).toBeHidden();
  await expect(page.getByLabel("Pierwszy bóg")).toBeFocused();
  await expect(page).toHaveTitle("Porównaj – Numina");
});

test("a note is followed and left without losing the comparison", async ({
  page,
}) => {
  await compare(page, "en", "greek/zeus", "roman/jupiter");
  const address = page.url();
  await comparison(page).locator(".note-mark a").first().click();
  await expect(page.locator("#note_1")).toBeInViewport();
  expect(page.url()).toBe(address);
  await page.locator("#note_1 .note-back").click();
  await expect(page.locator("#note_mark_1")).toBeInViewport();
  await expect(comparison(page)).toBeVisible();
});

test("nobody is compared with themselves, and an unknown name is no choice", async ({
  page,
}) => {
  await page.goto(`en/compare/${state("greek/zeus", "greek/zeus", "greek/x")}`);
  await expect(page.getByLabel("First god")).toHaveValue("greek/zeus");
  await expect(page.getByLabel("Second god")).toHaveValue("");
  await expect(page.getByLabel("Third god")).toHaveValue("");
  await expect(comparison(page)).toBeHidden();
  await expect(
    page.getByLabel("Second god").locator('option[value="greek/zeus"]'),
  ).toBeDisabled();
});

test("two gods of one name are told apart", async ({ page }) => {
  await compare(page, "en", "greek/apollo", "roman/apollo");
  await expect(cells(page, "summary").locator(".compare-name")).toHaveText([
    "Apollo (Greek mythology)",
    "Apollo (Roman mythology)",
  ]);
});

test("the page of a god leads here with the god chosen", async ({ page }) => {
  await page.goto("en/norse/odin/");
  await page.getByRole("link", { name: "Compare with other gods" }).click();
  await expect(page.getByLabel("First god")).toHaveValue("norse/odin");
});

for (const [fault, answer] of [
  ["does not come", null],
  ["is another page", "<p>Log in</p>"],
] as const) {
  test(`a page that ${fault} is said, and tried again`, async ({ page }) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await page.route("**/en/roman/jupiter/", (route) =>
      answer === null
        ? route.abort()
        : route.fulfill({ contentType: "text/html", body: answer }),
    );
    await page.goto("en/compare/");
    const pair = page.getByRole("link", { name: "Zeus and Jupiter" });
    const failure = page.getByText("The pages could not be loaded.");
    await pair.click();
    await expect(failure).toBeVisible();
    await expect(comparison(page)).toBeHidden();
    await expectNoViolations(page);
    // Still away: said again.
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(failure).toBeVisible();
    await page.unroute("**/en/roman/jupiter/");
    if (answer === null) await pair.click();
    else await page.getByRole("button", { name: "Try again" }).click();
    await expect(
      page.getByRole("heading", { name: "Zeus and Jupiter" }),
    ).toBeFocused();
    await expect(page.getByRole("button", { name: "Try again" })).toBeHidden();
    expect(errors).toEqual([]);
  });
}

test("a slow page does not come over a later choice", async ({ page }) => {
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/en/roman/jupiter/", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(`en/compare/${state("greek/zeus", "roman/jupiter")}`);
  await expect(page.locator("[data-status]")).toHaveText(
    "Loading the pages of the gods…",
  );
  await page.getByLabel("Second god").selectOption("greek/hera");
  const title = page.locator("[data-title]");
  await expect(title).toHaveText("Zeus and Hera");
  const late = page.waitForResponse("**/en/roman/jupiter/");
  release();
  await (await late).finished();
  await expect(title).toHaveText("Zeus and Hera");
});

test("a pair opened in a new tab changes nothing here", async ({
  page,
  context,
}) => {
  await compare(page, "en", "greek/zeus", "roman/jupiter");
  for (const name of ["Zeus and Jupiter", "Ares and Mars"]) {
    const opened = context.waitForEvent("page");
    await page
      .getByRole("link", { name })
      .click({ modifiers: ["ControlOrMeta"] });
    await (await opened).close();
  }
  const third = page.getByLabel("Third god");
  await third.focus();
  await third.selectOption("egyptian/amun");
  await expect(page.locator("[data-title]")).toHaveText(
    "Zeus, Jupiter, and Amun",
  );
  await expect(third).toBeFocused();
});

test("Polish names are joined as the pages are set", async ({ page }) => {
  await compare(page, "pl", "greek/apollo", "roman/apollo");
  expect(await page.locator("[data-title]").textContent()).toBe(
    "Apollo (mitologia grecka) i\u00a0Apollo (mitologia rzymska)",
  );
  await expect(page.locator(".pairing-groups h3").first()).toHaveText(
    /^Mitologia grecka i\smitologia rzymska$/,
  );
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("the page says so and shows the pairs with their sources", async ({
    page,
  }) => {
    await page.goto("en/compare/");
    await expect(page.locator("[data-without]")).toBeVisible();
    await expect(page.locator("form[data-compare]")).toBeHidden();
    // Every two gods with pages whom the page of either calls
    // counterparts, once.
    const recorded = new Set<string>();
    const { gods } = loadContent(process.cwd());
    for (const god of gods.values()) {
      for (const { kind, ref } of god.relatives ?? []) {
        const other = refKey(ref, god.pantheon);
        if (kind === "counterpart" && other !== null && gods.has(other))
          recorded.add([god.key, other].sort().join(" "));
      }
    }
    expect(recorded.size).toBeGreaterThan(20);
    const shown = await page
      .locator("[data-pair]")
      .evaluateAll((items) =>
        items.map((item) => item.getAttribute("data-pair") ?? ""),
      );
    expect(
      shown.map((pair) => pair.split(" ").sort().join(" ")).sort(),
    ).toEqual([...recorded].sort());
  });
});
