// The family trees of the repository's own pages, in every language:
// accessibility, no sideways scrolling, one connected set of lines at every
// width, and the ways to the tree and inside it.
import { expect, test } from "@playwright/test";

import { expectNoViolations, expectPageFrame } from "../a11y.ts";
import { languages } from "../site.ts";

const PANTHEONS = ["greek", "roman", "norse", "egyptian"];

for (const { code } of languages) {
  for (const pantheon of PANTHEONS) {
    const path = `${code}/${pantheon}/family-tree/`;

    test(`${path} does not scroll sideways`, async ({ page }) => {
      for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);
        await page.evaluate(() => document.fonts.ready);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          `at ${width} px`,
        ).toBeLessThanOrEqual(width);
      }
    });

    test(`${path} has room for whole names from left to right`, async ({
      page,
    }) => {
      // The narrowest window of this layout, one between, and the widest page.
      for (const width of [1168, 1200, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        const faults = await page.locator(".tree").evaluate((tree) => {
          const edge = tree.getBoundingClientRect().right + 1;
          const names = tree.querySelectorAll(
            ".tree-name a, .tree-name .god, .tree-names span, .tree-caption",
          );
          return [...names].flatMap((name) => {
            const out = name.getBoundingClientRect().right > edge;
            const text = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
            let cut = false;
            for (let node = text.nextNode(); node; node = text.nextNode()) {
              for (const word of (node.textContent ?? "").matchAll(/\S+/g)) {
                const range = document.createRange();
                range.setStart(node, word.index);
                range.setEnd(node, word.index + word[0].length);
                // A word with a hyphen may go on in the next line.
                if (range.getClientRects().length > 1 && !/-/.test(word[0]))
                  cut = true;
              }
            }
            return out || cut ? [name.textContent?.trim() ?? ""] : [];
          });
        });
        expect(faults, `at ${width} px`).toEqual([]);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          `at ${width} px`,
        ).toBeLessThanOrEqual(width);
      }
    });

    for (const width of [390, 1280]) {
      test(`${path} has no WCAG A or AA violation at ${width} px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await expectPageFrame(page);
        await expectNoViolations(page);
      });
    }

    test(`${path}: everyone has one place, and every link inside leads to one`, async ({
      page,
    }) => {
      await page.goto(path);
      const faults = await page.evaluate(() => {
        const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
        const twice = ids.filter((id, index) => ids.indexOf(id) !== index);
        const nowhere = [...document.querySelectorAll('.tree a[href^="#"]')]
          .map((link) => link.getAttribute("href")?.slice(1) ?? "")
          .filter((id) => !ids.includes(id));
        return { twice, nowhere };
      });
      expect(faults).toEqual({ twice: [], nowhere: [] });
    });
  }
}

test("another version is dashed and names its source", async ({ page }) => {
  await page.goto("en/greek/family-tree/");
  const others = page.locator(".tree-other");
  expect(await others.count()).toBeGreaterThan(3);
  for (const other of await others.all()) {
    expect(
      await other.evaluate(
        (element) => getComputedStyle(element, "::after").borderTopStyle,
      ),
    ).toBe("dashed");
    await expect(other.locator(".tree-source")).toHaveText(
      /in another version:\s+\S/,
    );
  }
});

test("a tree that is cut says where, and gives the link in words", async ({
  page,
}) => {
  await page.goto("en/egyptian/family-tree/");
  await expect(page.locator(".tree-cut")).toHaveCount(1);
  await expect(
    page.getByRole("heading", { name: "The link that is not drawn" }),
  ).toBeVisible();
  await page.goto("en/norse/family-tree/");
  await expect(page.locator(".tree-cut")).toHaveCount(0);
});

test("a tree is printed without grids that lose what a page cuts", async ({
  page,
}) => {
  await page.goto("en/greek/family-tree/");
  await page.emulateMedia({ media: "print" });
  const displays = await page
    .locator(".tree, .family-lines, .family > section, .notes")
    .evaluateAll((parts) => [
      ...new Set(parts.map((part) => getComputedStyle(part).display)),
    ]);
  expect(displays).toEqual(["block"]);
});

test("a union of another version says so, and titles keep their language", async ({
  page,
}) => {
  await page.goto("en/greek/family-tree/");
  await expect(page.locator("#person_aphrodite > .tree-person")).toContainText(
    /Hephaestus\s+\(in another version:/,
  );
  await page.goto("pl/norse/family-tree/");
  await expect(
    page.locator(".tree cite", { hasText: "Die jüngere Edda" }).first(),
  ).toHaveAttribute("lang", "de");
});

test("a name that is copied with its remark is parted from it", async ({
  page,
}) => {
  for (const [path, remark] of [
    ["en/greek/family-tree/", ".tree-other"],
    ["en/egyptian/family-tree/", ".tree-cut"],
  ] as const) {
    await page.goto(path);
    const copied = await page
      .locator(`${remark} > .tree-name`)
      .evaluateAll((lines) =>
        lines.map((line) => {
          const name = line.firstElementChild?.textContent?.trim() ?? "";
          getSelection()?.selectAllChildren(line);
          return { name, text: getSelection()?.toString() ?? "" };
        }),
      );
    expect(copied.length).toBeGreaterThan(0);
    for (const { name, text } of copied) {
      expect(text.slice(0, name.length + 1)).toMatch(/\s$/);
    }
  }
});

test("only a god with a relation in the tree has the link to it", async ({
  page,
}) => {
  const link = page.getByRole("link", { name: "See in the family tree" });
  // Honir stands in the tree as a name alone.
  await page.goto("en/norse/family-tree/");
  await expect(page.locator("#person_honir")).toHaveText("Honir");
  await page.goto("en/norse/honir/");
  await expect(
    page.getByRole("link", { name: "Compare with other gods" }),
  ).toBeVisible();
  await expect(link).toHaveCount(0);
  // Every god with a place in the tree has the link, unless alone there.
  for (const pantheon of PANTHEONS) {
    await page.goto(`en/${pantheon}/family-tree/`);
    const places = await page.locator(".tree-place").evaluateAll((all) =>
      all.flatMap((place) => {
        const name = place.querySelector(
          ":scope > .tree-person > .tree-name a.god",
        );
        const alone =
          place.parentElement?.closest(".tree-place") === null &&
          place.querySelector(".tree-branches, .tree-remark") === null &&
          document.querySelector(`.tree a[href="#${place.id}"]`) === null;
        return name === null
          ? []
          : [{ id: place.id, page: name.getAttribute("href") ?? "", alone }];
      }),
    );
    expect(places.length).toBeGreaterThan(5);
    for (const { id, page: address, alone } of places) {
      const html = await (await page.request.get(address)).text();
      expect(html.includes(`family-tree/#${id}"`), address).toBe(!alone);
    }
  }
});

test("the pages of a mythology and of a god lead to the tree", async ({
  page,
}) => {
  await page.goto("en/norse/");
  await page.getByRole("link", { name: "Family tree" }).click();
  await expect(page).toHaveURL(/\/en\/norse\/family-tree\/$/);
  await page.goto("en/norse/thor/");
  await page.getByRole("link", { name: "See in the family tree" }).click();
  await expect(page).toHaveURL(/\/en\/norse\/family-tree\/#person_thor$/);
  await expect(page.locator("#person_thor")).toBeInViewport();
  // Idun is named beside Bragi only, and has no place of her own.
  await page.goto("en/norse/idun/");
  await expect(
    page.getByRole("link", { name: "See in the family tree" }),
  ).toHaveCount(0);
});
