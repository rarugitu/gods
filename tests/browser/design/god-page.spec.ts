// The design on the god page, on the page of Zeus as it is in the
// repository: accessibility at the width of a phone and of a desktop, no
// sideways scrolling, a visible focus, and the site's own fonts for every
// letter. The artwork of that page is offered in several sizes: the right one
// is loaded, and nothing moves while it is.
import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { isLongName } from "../../../src/lib/views.ts";
import {
  mainNames,
  neededLetters,
  siteCharacters,
} from "../../site-characters.ts";
import { expectNoViolations, expectPageFrame } from "../a11y.ts";
import { fontsUsed } from "../fonts.ts";
import { languages } from "../site.ts";

const PAGE = "en/greek/zeus/";
const WIDTHS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
] as const;

async function open(page: Page, width: number, height = 800): Promise<void> {
  await page.setViewportSize({ width, height });
  const response = await page.goto(PAGE);
  expect(response?.status()).toBe(200);
  await page.evaluate(() => document.fonts.ready);
}

test("wears the design: its values, its styles and its accent", async ({
  page,
}) => {
  await open(page, 1280);
  // The values (tokens.css).
  const width = /--page-width: ([^;]+);/.exec(
    readFileSync("src/styles/tokens.css", "utf8"),
  )?.[1];
  expect(width).toBeDefined();
  expect(
    await page
      .locator("html")
      .evaluate((element) =>
        getComputedStyle(element).getPropertyValue("--page-width"),
      ),
  ).toBe(width);
  // The styles (design.css): name and artwork stand on the painted wall.
  const [wall, painted] = await page
    .locator(".god-opening")
    .evaluate((element) => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = "var(--color-wall)";
      document.body.append(probe);
      const colours = [probe, element].map(
        (item) => getComputedStyle(item).backgroundColor,
      );
      probe.remove();
      return colours;
    });
  expect(wall).not.toBe("rgba(0, 0, 0, 0)");
  expect(painted).toBe(wall);
  // The accent of the pantheon has reached the page.
  const accent = await page
    .locator("html")
    .evaluate((element) =>
      getComputedStyle(element).getPropertyValue("--accent"),
    );
  const named = await page
    .locator("html")
    .evaluate((element) =>
      getComputedStyle(element).getPropertyValue(
        `--${element.dataset["accent"] ?? ""}`,
      ),
    );
  expect(accent).toMatch(/^#[0-9a-f]{6}$/);
  expect(accent).toBe(named);
});

for (const { name, width, height } of WIDTHS) {
  test(`has no WCAG A or AA violation at ${name} width`, async ({ page }) => {
    await open(page, width, height);
    await expectPageFrame(page);
    await expectNoViolations(page);
  });
}

// A group of gods with its members, and one of two gods.
for (const { code } of languages) {
  for (const group of ["greek/muses", "norse/aegir-and-ran"]) {
    for (const { name, width, height } of WIDTHS) {
      test(`${code}/${group}/ has no WCAG A or AA violation at ${name} width`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        const response = await page.goto(`${code}/${group}/`);
        expect(response?.status()).toBe(200);
        await expect(page.locator(".god-pantheon .muted")).toBeVisible();
        await expectPageFrame(page);
        await expectNoViolations(page);
      });
    }
  }
}

for (const width of [320, 390, 768, 1280]) {
  test(`does not scroll sideways at ${width} px`, async ({ page }) => {
    await open(page, width);
    const wide = await page.evaluate(() => {
      const edge = document.documentElement.clientWidth;
      const beyond = [...document.querySelectorAll("main *, header *")]
        .filter((element) => element.getBoundingClientRect().right > edge + 0.5)
        .map((element) => `${element.tagName}.${element.className}`);
      return { scroll: document.documentElement.scrollWidth - edge, beyond };
    });
    expect(wide).toEqual({ scroll: 0, beyond: [] });
  });
}

// The page of Zeus has a short name and no section of its own. The next
// tests put into it what the pages of other gods will hold.

for (const width of [320, 390, 960, 1280]) {
  test(`has room for the name of every god at ${width} px`, async ({
    page,
  }) => {
    await open(page, width);
    const names = mainNames().headings;
    expect(names.length).toBeGreaterThan(42);
    const faults = await page.evaluate(
      (list) => {
        const heading = document.querySelector("h1");
        if (heading === null) return ["no heading"];
        return list.flatMap(({ name, long }) => {
          heading.textContent = name;
          heading.classList.toggle("long-name", long);
          const range = document.createRange();
          range.selectNodeContents(heading);
          const text = range.getBoundingClientRect();
          const box = heading.getBoundingClientRect();
          const lines = new Set(
            [...range.getClientRects()].map((line) => line.top),
          ).size;
          // "Lares and Penates" may break between its words, no word may.
          const node = heading.firstChild;
          let end = 0;
          const whole = name.split(" ").every((word) => {
            const start = name.indexOf(word, end);
            end = start + word.length;
            const part = document.createRange();
            part.setStart(node ?? heading, start);
            part.setEnd(node ?? heading, end);
            return (
              new Set([...part.getClientRects()].map((line) => line.top))
                .size === 1
            );
          });
          return whole &&
            text.right <= box.right + 0.5 &&
            text.right <= document.documentElement.clientWidth
            ? []
            : [`${name}: ${text.width} px in ${box.width} px, ${lines} lines`];
        });
      },
      names.map((name) => ({ name, long: isLongName(name) })),
    );
    expect(faults).toEqual([]);
  });
}

for (const width of [320, 1280]) {
  test(`shows verse line by line, and prose as before, at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const response = await page.goto("en/norse/odin/");
    expect(response?.status()).toBe(200);
    await page.evaluate(() => document.fonts.ready);
    const verse = page.locator(".quote .verse", { hasText: "windy tree" });
    const lines = await verse.locator(".verse-line").evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { text: element.textContent, top: box.top, bottom: box.bottom };
      }),
    );
    expect(lines.map((line) => line.text)).toEqual([
      "I ween that I hung on the windy tree,",
      "Hung there for nights full nine;",
      "With the spear I was wounded, and offered I was",
      "To Othin, myself to myself,",
    ]);
    // Each line starts where the one before it ends, with no gap between.
    for (const [index, line] of lines.slice(1).entries()) {
      expect(line.top).toBeCloseTo(lines[index]?.bottom ?? 0, 0);
    }
    // The page of Zeus quotes prose only.
    await page.goto(PAGE);
    await expect(page.locator(".quote").first()).toBeVisible();
    await expect(page.locator(".verse, .quote br")).toHaveCount(0);
  });
}

test("breaks a word that is longer than its column", async ({ page }) => {
  await open(page, 320);
  const wide = await page.evaluate(() => {
    const word = "Heimdallargaldrasmiðurinn".repeat(2);
    for (const selector of ["h1", ".god-original [lang]", ".fact-list li"]) {
      const element = document.querySelector(selector);
      if (element === null) throw new Error(selector);
      element.textContent = word;
    }
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(wide).toBe(0);
});

test("keeps short words and note numbers whole at phone width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("pl/greek/zeus/");
  await page.evaluate(() => document.fonts.ready);
  const broken = await page.evaluate(() =>
    [...document.querySelectorAll("dt, .note-mark")]
      .filter((element) => !/\s/.test(element.textContent.trim()))
      .filter((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const tops = [...range.getClientRects()].map((line) => line.top);
        return Math.max(...tops) - Math.min(...tops) > 12;
      })
      .map((element) => element.textContent.trim()),
  );
  expect(broken).toEqual([]);
});

test("prints a Latin name in the letters of the file", async ({ page }) => {
  await open(page, 1280);
  const widths = await page
    .locator(".god-original [lang]")
    .evaluate((element) =>
      ["la", "en"].map((lang) => {
        element.setAttribute("lang", lang);
        element.textContent = "uuuuuuuuuu";
        return element.getBoundingClientRect().width;
      }),
    );
  // A font that sets "v" for "u" in Latin makes the two differ.
  expect(widths[0]).toBe(widths[1]);
});

test("holds an artwork with its label, and a section of the pantheon", async ({
  page,
}) => {
  await open(page, 1280);
  const found = await page.evaluate(async () => {
    const image = document.querySelector("figure.image");
    const prose = document.querySelector(".story .prose");
    const part = document.querySelector(".god-part");
    if (image === null || prose === null || part === null) return null;
    // In the place of the page's own artwork, or of the grey field, a
    // statue: three times as high as it is wide.
    const drawing =
      '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="2700"/>';
    image.innerHTML = `<img alt="A statue." src="data:image/svg+xml,${encodeURIComponent(drawing)}">
      <figcaption><p>Title, 1650</p>
      <p>Licence: <a href="#main">CC0 1.0</a></p>
      <p><a href="#main">Where the image is from</a></p></figcaption>`;
    const section = document.createElement("section");
    section.className = "god-part";
    section.append(prose.cloneNode(true));
    part.after(section);
    const picture = image.querySelector("img");
    await picture?.decode();
    const text = section.querySelector(".prose")?.getBoundingClientRect();
    const box = picture?.getBoundingClientRect();
    return {
      height: box?.height ?? 0,
      shape: (box?.height ?? 0) / (box?.width ?? 1),
      line: text?.width ?? 0,
      links: [...image.querySelectorAll("a")].map(
        (link) => link.getBoundingClientRect().height,
      ),
    };
  });
  expect(found).not.toBeNull();
  expect(found?.height).toBeGreaterThan(300);
  expect(found?.height).toBeLessThanOrEqual(640);
  expect(found?.shape).toBeCloseTo(3, 1);
  // About 80 characters to a line (docs/DESIGN.md, section 3).
  expect(found?.line).toBeLessThanOrEqual(38 * 16);
  for (const height of found?.links ?? []) {
    expect(height).toBeGreaterThanOrEqual(24);
  }
});

/** What the page of Zeus shows of its artwork, and which file it took. */
function artwork(page: Page) {
  return page.locator("figure.image img").evaluate((element) => {
    const image = element as HTMLImageElement;
    const { x, y, width, height } = image.getBoundingClientRect();
    return {
      box: { x, y, width, height },
      label: document
        .querySelector("figure.image figcaption")
        ?.getBoundingClientRect().top,
      // With a "srcset" this is the width that "sizes" gives.
      said: image.naturalWidth,
      file: image.currentSrc,
    };
  });
}

for (const width of [320, 390, 480, 520, 768, 959, 960, 1280]) {
  test(`says how wide the artwork is shown at ${width} px`, async ({
    page,
  }) => {
    await open(page, width);
    const { box, said } = await artwork(page);
    expect(Math.abs(said - box.width)).toBeLessThanOrEqual(1);
  });
}

test("keeps the place of the artwork free while its file loads", async ({
  page,
}) => {
  let release = () => {};
  let held = Promise.resolve();
  await page.route("**/images/**", async (route) => {
    await held;
    await route.continue();
  });
  for (const { width, height } of WIDTHS) {
    held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.setViewportSize({ width, height });
    await page.goto(PAGE, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    const before = await artwork(page);
    expect(before.said).toBe(0);
    release();
    await page
      .locator("figure.image img")
      .evaluate((image) => (image as HTMLImageElement).decode());
    const after = await artwork(page);
    expect(after.said).toBeGreaterThan(0);
    for (const side of ["x", "y", "width", "height"] as const) {
      expect(Math.abs(after.box[side] - before.box[side])).toBeLessThan(1);
    }
    expect(Math.abs((after.label ?? 0) - (before.label ?? 0))).toBeLessThan(1);
  }
});

test("gives a phone a small file of the artwork, and a sharp one", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
  });
  const page = await context.newPage();
  const loaded: { url: string; size: number }[] = [];
  page.on("response", async (response) => {
    if (!response.url().includes("/images/")) return;
    loaded.push({ url: response.url(), size: (await response.body()).length });
  });
  await page.goto(PAGE, { waitUntil: "networkidle" });
  const { box, file } = await artwork(page);
  expect(loaded.map(({ url }) => url)).toEqual([file]);
  expect(loaded[0]?.size).toBeLessThan(250_000);
  const width = Number(/\.(\d+)\.webp$/.exec(file)?.[1]);
  expect(width).toBeGreaterThanOrEqual(box.width * 3);
  await context.close();
});

for (const { name, width, height } of WIDTHS) {
  test(`holds the grey field of a missing artwork at ${name} width`, async ({
    page,
  }) => {
    await open(page, width, height);
    // As Figure.astro writes it, whether or not the page has its artwork.
    const field = await page.locator("figure.image").evaluate((image) => {
      image.innerHTML = `<div class="placeholder"><p>The artwork is chosen later.</p></div>
        <figcaption><p>Here the title and the licence will stand.</p></figcaption>`;
      const box = image.querySelector(".placeholder")?.getBoundingClientRect();
      const root = document.documentElement;
      return {
        width: box?.width ?? 0,
        shape: (box?.width ?? 0) / (box?.height ?? 1),
        beyond: root.scrollWidth - root.clientWidth,
      };
    });
    expect(field.width).toBeGreaterThan(250);
    expect(field.shape).toBeCloseTo(4 / 5, 2);
    expect(field.beyond).toBe(0);
    await expectNoViolations(page);
  });
}

test("shows where the focus is on every link", async ({ page }) => {
  // The skip link slides in; here it is simply there.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, 1280);
  const links = await page.locator("a[href]").count();
  expect(links).toBeGreaterThan(100);
  const faults: string[] = [];
  for (let index = 0; index < links; index += 1) {
    await page.keyboard.press("Tab");
    const fault = await page.evaluate((position) => {
      const element = document.activeElement;
      const expected = document.querySelectorAll("a[href]")[position];
      if (element === null || element !== expected) {
        return `link ${position} is not reached in its turn`;
      }
      const { outlineStyle, outlineWidth, outlineColor } =
        getComputedStyle(element);
      const visible =
        outlineStyle === "solid" &&
        Number.parseFloat(outlineWidth) >= 2 &&
        !/, 0\)$|\/ 0\)$/.test(outlineColor);
      const box = element.getBoundingClientRect();
      const inView = box.bottom > 0 && box.top < window.innerHeight;
      return visible && inView
        ? null
        : `link ${position}: ${outlineWidth} ${outlineStyle}, in view: ${inView}`;
    }, index);
    if (fault !== null) faults.push(fault);
  }
  expect(faults).toEqual([]);
});

test("draws the whole page in its own fonts", async ({ page }) => {
  await open(page, 1280);
  const used = await fontsUsed(page, "body *");
  expect(used.own.length).toBeGreaterThan(0);
  expect(used.foreign).toEqual([]);
  // The question can be answered with no: a letter the fonts lack, in the
  // innermost element of the page.
  await page.locator(".god-original [lang]").evaluate((element) => {
    element.textContent = "神";
  });
  expect((await fontsUsed(page, "body *")).foreign).not.toEqual([]);
});

test("draws every letter of every name in its own fonts", async ({ page }) => {
  await open(page, 1280);
  const letters = [...siteCharacters(), ...neededLetters()].join(" ");
  const write = async (text: string) => {
    await page.evaluate(async (content) => {
      document.querySelector("#specimen")?.remove();
      const specimen = document.createElement("div");
      specimen.id = "specimen";
      for (const [font, style] of [
        ["--font-heading", "normal"],
        ["--font-body", "normal"],
        ["--font-body", "italic"],
      ] as const) {
        const line = document.createElement("p");
        line.style.fontFamily = `var(${font})`;
        line.style.fontStyle = style;
        line.textContent = content;
        specimen.append(line);
      }
      document.body.append(specimen);
      // Laying the text out is what asks for the files.
      specimen.getBoundingClientRect();
      await document.fonts.ready;
    }, text);
    return fontsUsed(page, "#specimen *");
  };
  expect((await write(letters)).foreign).toEqual([]);
  // The question can be answered with no: a letter the fonts lack.
  expect((await write("Ζεύς 神")).foreign).not.toEqual([]);
});
