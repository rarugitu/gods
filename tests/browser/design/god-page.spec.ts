// The god page in each of the two proposed designs, on the page of Zeus as
// it is in the repository: accessibility at the width of a phone and of a
// desktop, no sideways scrolling, a visible focus, and the site's own fonts
// for every letter.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { neededLetters, siteCharacters } from "../../site-characters.ts";
import { expectNoViolations, expectPageFrame } from "../a11y.ts";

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

test("wears the design it was built with", async ({ page }, info) => {
  await open(page, 1280);
  await expect(page.locator("html")).toHaveAttribute(
    "data-design",
    info.project.name.replace("design-", ""),
  );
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

/**
 * The fonts a browser really used for the text in the elements, by name. It
 * answers for the text near an element only, so every element is asked.
 */
async function fontsUsed(page: Page, selector: string) {
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  const { nodeIds } = await session.send("DOM.querySelectorAll", {
    nodeId: root.nodeId,
    selector,
  });
  const own = new Set<string>();
  const foreign = new Set<string>();
  for (const nodeId of nodeIds) {
    const { fonts } = await session.send("CSS.getPlatformFontsForNode", {
      nodeId,
    });
    for (const font of fonts) {
      (font.isCustomFont ? own : foreign).add(font.familyName);
    }
  }
  await session.detach();
  return { own: [...own], foreign: [...foreign] };
}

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
