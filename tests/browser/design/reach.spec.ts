// What the automated accessibility test cannot see, on the repository's own
// pages (docs/ACCESSIBILITY.md): targets that a pointer really reaches, large
// text, wide text spacing, the languages of titles, and the printed page.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { languages } from "../site.ts";

const GODS = [
  "greek/zeus/",
  "roman/jupiter/",
  "norse/odin/",
  "egyptian/osiris/",
];
const PATHS = languages.flatMap(({ code }) =>
  [
    "",
    "gods/",
    "compare/",
    // Two gods chosen, one of them with the narrowest name.
    "compare/#first=greek%2Fzeus&second=norse%2Fhel",
    "greek/",
    "greek/family-tree/",
    "egyptian/family-tree/",
    ...GODS,
    // Have the narrowest names, Hel and Ra, in their lists of relatives.
    "norse/loki/",
    "egyptian/thoth/",
    // Has a name that breaks over two lines there, the four sons of Horus.
    "egyptian/horus/",
    "glossary/",
    "sources/",
    "search/",
    // Every state of a round is tested in quiz.spec.ts.
    "quiz/",
    "quiz/greek/",
  ].map((path) => `${code}/${path}`),
);
const GOD_PATHS = languages.flatMap(({ code }) =>
  GODS.map((path) => `${code}/${path}`),
);

/** The values of WCAG 1.4.12. */
const TEXT_SPACING = `
  * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }
  p { margin-bottom: 2em !important }`;
const LARGE_TEXT = "html { font-size: 200% !important }";

async function open(page: Page, path: string, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 800 });
  // An address that differs in its fragment alone would load nothing anew.
  if (path.includes("#")) await page.goto("about:blank");
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  if (path.includes("#"))
    await expect(page.locator("[data-comparison]")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** Everything that stands out of the window at the side, and controls that overlap. */
function layoutFaults(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const edge = document.documentElement.clientWidth;
    const faults =
      document.documentElement.scrollWidth > edge ? ["scrolls sideways"] : [];
    const controls = [
      ...document.querySelectorAll("a, button, select, input"),
    ].filter(
      (element) =>
        element.checkVisibility({ visibilityProperty: true }) &&
        !element.classList.contains("skip-link"),
    );
    for (const element of controls) {
      const { left, right } = element.getBoundingClientRect();
      if (left < -0.5 || right > edge + 0.5) {
        faults.push(`out of the window: ${element.textContent.trim()}`);
      }
    }
    const boxes = [
      ...document.querySelectorAll(
        ".filters button, .filters select, .filters-count [data-status], .site-footer nav, .site-footer p",
      ),
    ]
      .filter((element) => element.checkVisibility())
      .map((element) => ({ element, box: element.getBoundingClientRect() }));
    boxes.forEach((a, index) => {
      for (const b of boxes.slice(index + 1)) {
        const apart =
          a.box.right <= b.box.left + 0.5 ||
          b.box.right <= a.box.left + 0.5 ||
          a.box.bottom <= b.box.top + 0.5 ||
          b.box.bottom <= a.box.top + 0.5;
        if (!apart) {
          faults.push(
            `on each other: ${a.element.textContent.trim()} | ${b.element.textContent.trim()}`,
          );
        }
      }
    });
    return faults;
  });
}

for (const path of PATHS) {
  test(`${path}: a pointer reaches 24 px of every target`, async ({ page }) => {
    for (const width of [320, 1280]) {
      await open(page, path, width);
      const small = await page.evaluate(() => {
        // Links in a sentence are free of the rule: their line sets the size.
        const targets = document.querySelectorAll(
          ".god-pantheon a, .family-link a, .tree-name a, .compare-head-name a, .pairing-groups a, .fact-list a, .notes a, .uses a, .quiz-panel-name a, figcaption a, nav a, .site-footer a, button, select, input",
        );
        return [...targets]
          .filter((element) =>
            element.checkVisibility({ visibilityProperty: true }),
          )
          .flatMap((element) => {
            element.scrollIntoView({ block: "center" });
            // What a sentence breaks over two lines has a box for each.
            const box = element.getBoundingClientRect();
            const hits = (x: number, y: number) => {
              const hit = document.elementFromPoint(x, y);
              return hit !== null && (hit === element || element.contains(hit));
            };
            let wide = 0;
            let high = 0;
            const middle = {
              x: box.left + box.width / 2,
              y: box.top + box.height / 2,
            };
            for (let x = box.left + 0.5; x < box.right; x += 1) {
              if (hits(x, middle.y)) wide += 1;
            }
            for (let y = box.top + 0.5; y < box.bottom; y += 1) {
              if (hits(middle.x, y)) high += 1;
            }
            // A box may begin between two pixels: one hit is lost, so the box
            // itself is measured too.
            return box.width >= 23.95 &&
              box.height >= 23.95 &&
              wide >= 23 &&
              high >= 23
              ? []
              : [`${element.textContent.trim()}: ${wide} by ${high} px`];
          });
      });
      expect(small, `at ${width} px`).toEqual([]);
    }
  });

  test(`${path}: large text and wide spacing find room`, async ({ page }) => {
    for (const width of [320, 1280]) {
      for (const content of [LARGE_TEXT, TEXT_SPACING]) {
        await open(page, path, width);
        await page.addStyleTag({ content });
        expect(await layoutFaults(page), `at ${width} px: ${content}`).toEqual(
          [],
        );
      }
    }
  });
}

for (const path of GOD_PATHS) {
  test(`${path}: every arrow of the notes is whole, and seen in focus`, async ({
    page,
  }) => {
    await open(page, path, 1280);
    const faults = await page.locator(".note-back").evaluateAll((arrows) =>
      arrows.flatMap((arrow) => {
        if (!(arrow instanceof HTMLElement)) return ["no element"];
        arrow.focus();
        const box = arrow.getBoundingClientRect();
        // With the ring of 3 px at a distance of 3 px, less a rounding.
        const seen = box.top >= 5.5 && box.bottom <= window.innerHeight - 5.5;
        // An arrow that a column breaks has a box in each.
        return arrow.getClientRects().length === 1 && seen
          ? []
          : [arrow.getAttribute("aria-label") ?? ""];
      }),
    );
    expect(faults).toEqual([]);
  });

  test(`${path}: is printed without grids that lose what a page cuts`, async ({
    page,
  }) => {
    await open(page, path, 1280);
    await page.emulateMedia({ media: "print" });
    const displays = await page
      .locator(".god-part, .stories, .story, .prose, .notes")
      .evaluateAll((parts) => [
        ...new Set(parts.map((part) => getComputedStyle(part).display)),
      ]);
    expect(displays).toEqual(["block"]);
    await expect(page.locator(".note-back").first()).toBeHidden();
  });
}

test("a title in another language carries it in the notes", async ({
  page,
}) => {
  await open(page, "pl/greek/zeus/", 1280);
  const smith = page.locator(".notes cite", { hasText: "Dictionary of Greek" });
  expect(await smith.count()).toBeGreaterThan(0);
  for (const title of await smith.all()) {
    await expect(title).toHaveAttribute("lang", "en");
  }
  await open(page, "en/greek/zeus/", 1280);
  await expect(page.locator(".notes [lang=en]")).toHaveCount(0);

  // With a volume or a translator after it, the title alone is marked.
  for (const [path, title, rest] of [
    ["pl/egyptian/family-tree/", "The Gods of the Egyptians", ", t. 1"],
    ["pl/compare/", "Legends of the Gods", " (Budge)"],
  ] as const) {
    await open(page, path, 1280);
    const cites = page.locator("cite", { hasText: `${title}${rest}` });
    expect(await cites.count()).toBeGreaterThan(0);
    for (const cite of await cites.all()) {
      await expect(cite).toHaveText(`${title}${rest}`);
      await expect(cite.locator("[lang=en]")).toHaveText(title);
    }
  }
});

test("a citation names its passage in the language of the page", async ({
  page,
}) => {
  const citations = page.locator(".note-citations");
  await open(page, "pl/greek/zeus/", 1280);
  const polish = (await citations.allTextContents()).join("\n");
  expect(polish).toContain("hasło\u00a0Zeus");
  expect(polish).toMatch(/, s\.\u00a0\d/);
  expect(polish).not.toMatch(/\bpp?\.\s/);
  await open(page, "en/greek/zeus/", 1280);
  const english = (await citations.allTextContents()).join("\n");
  expect(english).toContain("s.v.\u00a0Zeus");
  expect(english).toMatch(/, pp?\.\u00a0\d/);
});

test("the pages of two gods with one name have two titles", async ({
  page,
}) => {
  const titles = new Set<string>();
  for (const path of GOD_PATHS) {
    await open(page, path, 1280);
    const pantheon = await page.locator(".god-pantheon").innerText();
    const title = await page.title();
    expect(title).toContain(pantheon.trim());
    titles.add(title);
  }
  expect(titles.size).toBe(GOD_PATHS.length);
});

test("a Polish page ends no line with a single letter, and loads small fonts", async ({
  page,
}) => {
  const fonts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") fonts.push(request.url());
  });
  await open(page, "pl/norse/odin/", 390);
  const text = await page.locator(".prose p").allInnerTexts();
  expect(text.join("\n")).toMatch(/\sw\u00a0\p{L}/u);
  expect(text.join("\n")).not.toMatch(/(?<![\p{L}\p{N}])[aiouwz] /iu);
  expect(fonts.length).toBeGreaterThan(3);
  expect(fonts.filter((url) => url.includes("latin-ext"))).toEqual([]);
});
