// The quizzes on the repository's own pages: a round from the first question
// to the result, right and wrong, by the keyboard alone, in every language
// and at every width; what is not stored and not sent; and the page without
// its script.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { loadInterfaceTexts } from "../../../src/lib/i18n.ts";
import { expectNoViolations, expectPageFrame } from "../a11y.ts";
import { languages } from "../site.ts";

const ROUND = 10;
/** The pages have no-break spaces after short words, and the texts have not. */
const plain = (text: string): string => text.replace(/\s+/g, " ").trim();

interface Entry {
  readonly right: string;
  readonly level: string;
  readonly source: string;
  readonly explanation: string;
  readonly picture: boolean;
}

/** What the page holds about each question, read as the server sends it. */
async function answersOf(
  page: Page,
  path: string,
): Promise<ReadonlyMap<string, Entry>> {
  const html = await (await page.request.get(path)).text();
  const entries = await page.evaluate((source) => {
    const sent = new DOMParser().parseFromString(source, "text/html");
    const text = (element: Element | null) =>
      (element?.textContent ?? "").replace(/\s+/g, " ").trim();
    return [...sent.querySelectorAll("[data-question]")].map(
      (question): [string, Entry] => [
        question.querySelector("h2")?.id ?? "",
        {
          right: text(question.querySelector("[data-solution]")),
          level: question.getAttribute("data-level") ?? "",
          source: text(question.querySelector(".quiz-source")),
          explanation: text(question.querySelector("[data-answer] > p")),
          picture: question.querySelector("[data-art]") !== null,
        },
      ],
    );
  }, html);
  return new Map(entries);
}

const question = (page: Page) => page.locator("section.quiz-question");
const heading = (page: Page) => question(page).getByRole("heading").first();
const options = (page: Page) => question(page).locator(".quiz-option");
const verdict = (page: Page) => page.locator(".quiz-verdict");
const next = (page: Page) => page.locator(".quiz-next button");

async function current(
  page: Page,
  entries: ReadonlyMap<string, Entry>,
): Promise<{ id: string; entry: Entry }> {
  const id = (await heading(page).getAttribute("id")) ?? "";
  const entry = entries.get(id);
  if (entry === undefined) throw new Error(`no question ${id}`);
  return { id, entry };
}

/** The right option of the question that is open, or a wrong one. */
async function option(page: Page, right: string, wanted: boolean) {
  const texts = (
    await options(page).locator("span:nth-child(2)").allTextContents()
  ).map(plain);
  const index = texts.findIndex((text) => (text === right) === wanted);
  expect(index, `${right} among ${texts.join(", ")}`).toBeGreaterThan(-1);
  return { button: options(page).nth(index), text: texts[index] ?? "" };
}

/** Plays a round; the questions at `wrong` (from 0) are answered wrongly. */
async function play(
  page: Page,
  entries: ReadonlyMap<string, Entry>,
  wrong: readonly number[] = [],
): Promise<string[]> {
  const asked: string[] = [];
  for (let i = 0; i < ROUND; i += 1) {
    const { id, entry } = await current(page, entries);
    asked.push(id);
    const { button } = await option(page, entry.right, !wrong.includes(i));
    await button.click();
    await next(page).click();
  }
  await expect(page.locator(".quiz-result")).toBeVisible();
  return asked;
}

const sideways = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

/** Links and buttons of the quiz that are smaller than 24 px. */
const small = (page: Page): Promise<string[]> =>
  page
    .locator(".quiz-room button, .quiz-room li a, .quiz-next a")
    .evaluateAll((all) =>
      all.flatMap((element) => {
        const { width, height } = element.getBoundingClientRect();
        return width >= 23.95 && height >= 23.95
          ? []
          : [`${element.textContent}: ${width} by ${height}`];
      }),
    );

async function pictures(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((image) => {
        image.loading = "eager";
        return image.decode();
      }),
    );
  });
}

for (const { code } of languages) {
  const { quiz: texts } = loadInterfaceTexts(code);
  const path = `${code}/quiz/greek/`;

  test(`${code}: the start page leads to every quiz, and the menu to it`, async ({
    page,
  }) => {
    await page.goto(`${code}/`);
    await page.locator(".site-menu").getByText(texts.title).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      texts.title,
    );
    const links = page.locator(".quiz-panel-name a");
    const addresses = await links.evaluateAll((all) =>
      all.map((link) => link.getAttribute("href") ?? ""),
    );
    expect(addresses.length).toBeGreaterThan(1);
    for (const address of addresses) {
      await page.goto(address);
      await expect(heading(page)).toBeVisible();
      await expect(question(page)).toHaveCount(1);
    }
    // The whole panel is the link.
    await page.goto(`${code}/quiz/`);
    await page
      .locator(".quiz-panel")
      .first()
      .click({
        position: { x: 5, y: 60 },
      });
    await expect(page).toHaveURL(new RegExp(`${addresses[0]}$`));
    // The other language is one step away, at the same quiz.
    const other = languages.find((language) => language.code !== code);
    await page.locator(".language-switch a", { hasText: other?.name }).click();
    await expect(heading(page)).toBeVisible();
    expect(page.url()).toContain(
      (addresses[0] ?? "").replace(`/${code}/`, `/${other?.code}/`),
    );
  });

  test(`${code}: a right answer is said in words, with its reason, source, picture and page`, async ({
    page,
  }) => {
    await page.goto(path);
    const entries = await answersOf(page, path);
    const { entry } = await current(page, entries);
    await expect(question(page).locator(".quiz-art")).toHaveCount(0);
    const { button } = await option(page, entry.right, true);
    await button.click();

    await expect(verdict(page)).toBeFocused();
    await expect(verdict(page)).toHaveText(texts.right);
    await expect(button).toContainText(texts.rightAnswer);
    await expect(question(page).locator(".quiz-wrong")).toHaveCount(0);
    const answer = question(page).locator(".quiz-answer");
    expect(
      plain((await answer.locator("> p").first().textContent()) ?? ""),
    ).toBe(entry.explanation);
    expect(
      plain((await answer.locator(".quiz-source").textContent()) ?? ""),
    ).toBe(entry.source);
    expect(entry.source.length).toBeGreaterThan(`${texts.source}: `.length);

    // The Greek questions are about gods, who all have a picture; a question
    // without one is played in tests/browser/preview/quiz.spec.ts.
    expect(entry.picture).toBe(true);
    const picture = question(page).locator(".quiz-art img");
    await expect(picture).toBeVisible();
    expect(
      await picture.evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        return image.naturalWidth;
      }),
    ).toBeGreaterThan(0);
    const link = answer.locator(".quiz-read a").first();
    const name = await question(page).locator("[data-name]").textContent();
    await link.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      name ?? "",
    );
  });

  test(`${code}: a wrong answer is said in words, and the right one with it`, async ({
    page,
  }) => {
    await page.goto(path);
    const { entry } = await current(page, await answersOf(page, path));
    const { button } = await option(page, entry.right, false);
    const { button: right } = await option(page, entry.right, true);
    await button.click();
    await expect(verdict(page)).toBeFocused();
    // Who only hears the heading hears the right answer too.
    expect(plain((await verdict(page).textContent()) ?? "")).toBe(
      plain(`${texts.wrong}. ${texts.rightAnswer}: ${entry.right}`),
    );
    await expect(button).toContainText(texts.yourAnswer);
    await expect(right).toContainText(texts.rightAnswer);
    // The answer stands: another click changes nothing.
    await expect(right).toHaveAttribute("aria-disabled", "true");
    await right.click({ force: true });
    await expect(verdict(page)).toHaveCount(1);
    await expect(verdict(page)).toContainText(texts.wrong);
    await expect(next(page)).toHaveText(texts.next);
  });

  test(`${code}: the end of a round has the result by level, and what went wrong`, async ({
    page,
  }) => {
    await page.goto(path);
    const entries = await answersOf(page, path);
    const asked = await play(page, entries, [1, 9]);
    const result = page.locator(".quiz-result");
    const title = result.getByRole("heading", { level: 2 });
    await expect(title).toBeFocused();
    const score = (right: number, total: number) =>
      plain(
        texts.score
          .replace("{right}", String(right))
          .replace("{total}", String(total)),
      );
    expect(plain((await title.textContent()) ?? "")).toBe(
      `${score(8, 10)} ${plain(texts.scoreText)}`,
    );
    expect(
      (await result.locator(".quiz-levels dt").allTextContents()).map(plain),
    ).toEqual([texts.levels.easy, texts.levels.medium, texts.levels.hard]);
    expect(
      (await result.locator(".quiz-levels dd").allTextContents()).map(plain),
    ).toEqual([score(3, 4), score(3, 3), score(2, 3)]);

    const missed = result.locator(".quiz-missed > li");
    await expect(missed).toHaveCount(2);
    for (const [index, place] of [1, 9].entries()) {
      const entry = entries.get(asked[place] ?? "");
      expect(plain((await missed.nth(index).textContent()) ?? "")).toContain(
        `${texts.rightAnswer}: ${entry?.right}`,
      );
      await expect(missed.nth(index).locator("a").first()).toHaveAttribute(
        "href",
        new RegExp(`/${code}/`),
      );
    }
    await expect(result.locator(".quiz-hall > li")).toHaveCount(
      asked.filter((id) => entries.get(id)?.picture).length,
    );

    // Another round takes other questions first.
    await page.getByRole("button", { name: texts.again }).click();
    await expect(heading(page)).toBeFocused();
    const again = await play(page, entries);
    expect(again.filter((id) => asked.includes(id))).toEqual([]);
    await expect(result.locator(".quiz-missed")).toHaveCount(0);
    await page.getByRole("link", { name: texts.other }).click();
    await expect(page).toHaveURL(new RegExp(`/${code}/quiz/$`));
  });

  test(`${code}: a round is played with the keyboard alone`, async ({
    page,
  }) => {
    await page.goto(path);
    const entries = await answersOf(page, path);
    await expect(heading(page)).toBeVisible();
    // From the last link before the quiz.
    await page.locator(".language-switch a").last().focus();
    for (let i = 0; i < ROUND; i += 1) {
      const { entry } = await current(page, entries);
      const { button } = await option(page, entry.right, i % 2 === 0);
      for (let steps = 0; steps < 5; steps += 1) {
        await page.keyboard.press("Tab");
        if (await button.evaluate((own) => own === document.activeElement))
          break;
      }
      await expect(button).toBeFocused();
      const ring = await button.evaluate((own) => {
        const { outlineStyle, outlineWidth } = getComputedStyle(own);
        return `${outlineStyle} ${outlineWidth}`;
      });
      expect(ring).toBe("solid 3px");
      await page.keyboard.press(i % 2 === 0 ? "Enter" : "Space");
      await expect(verdict(page)).toBeFocused();
      // Past the links of the answer.
      for (let steps = 0; steps < 12; steps += 1) {
        await page.keyboard.press("Tab");
        if (await next(page).evaluate((own) => own === document.activeElement))
          break;
      }
      await expect(next(page)).toBeFocused();
      await page.keyboard.press("Enter");
      if (i < ROUND - 1) await expect(heading(page)).toBeFocused();
    }
    await expect(page.locator(".quiz-score")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: texts.again })).toBeFocused();
  });

  for (const [width, height, id] of [
    [320, 640, "mixed"],
    [390, 844, "greek"],
    [1280, 800, "mixed"],
  ] as const) {
    test(`${code}: at ${width} px no state scrolls sideways or has a WCAG A or AA violation`, async ({
      page,
    }) => {
      const own = `${code}/quiz/${id}/`;
      await page.setViewportSize({ width, height });
      const look = async (state: string) => {
        await pictures(page);
        expect(await sideways(page), state).toBeLessThanOrEqual(0);
        expect(await small(page), state).toEqual([]);
        const ids = await page
          .locator("[id]")
          .evaluateAll((all) => all.map((element) => element.id));
        expect(new Set(ids).size, state).toBe(ids.length);
        await expectPageFrame(page);
        await expectNoViolations(page);
      };
      await page.goto(`${code}/quiz/`);
      await look("the start page");
      await page.goto(own);
      const entries = await answersOf(page, own);
      await look("a question");
      for (const right of [true, false]) {
        const { entry } = await current(page, entries);
        await (await option(page, entry.right, right)).button.click();
        await expect(verdict(page)).toBeInViewport();
        await look(right ? "a right answer" : "a wrong answer");
        await next(page).click();
        await expect(heading(page)).toBeInViewport();
      }
      await page.goto(own);
      await play(page, entries, [0, 4, 8]);
      await expect(page.locator(".quiz-score")).toBeInViewport();
      await look("the result");
    });
  }

  test(`${code}: large text and wide spacing find room in every state`, async ({
    page,
  }) => {
    for (const width of [320, 1280]) {
      for (const content of [
        "html { font-size: 200% !important }",
        "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }",
      ]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        const entries = await answersOf(page, path);
        await page.addStyleTag({ content });
        expect(await sideways(page), content).toBeLessThanOrEqual(0);
        const { entry } = await current(page, entries);
        await (await option(page, entry.right, false)).button.click();
        await expect(verdict(page)).toBeInViewport();
        await pictures(page);
        expect(await sideways(page), content).toBeLessThanOrEqual(0);
        await next(page).click();
        await expect(heading(page)).toBeInViewport();
        for (let i = 1; i < ROUND; i += 1) {
          await options(page).first().click();
          expect(await sideways(page), content).toBeLessThanOrEqual(0);
          await next(page).click();
        }
        await expect(page.locator(".quiz-result")).toBeVisible();
        await pictures(page);
        expect(await sideways(page), content).toBeLessThanOrEqual(0);
      }
    }
  });

  test.describe(`${code}: without scripts`, () => {
    test.use({ javaScriptEnabled: false });
    test("every question is there, and its answer opens", async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("[data-without]")).toBeVisible();
      // No question is set larger than the title of the page.
      const sizes = await page
        .locator("h1, [data-question] h2")
        .evaluateAll((titles) =>
          titles.map((title) => parseFloat(getComputedStyle(title).fontSize)),
        );
      expect(Math.max(...sizes)).toBe(sizes[0]);
      const all = page.locator("[data-question]");
      expect(await all.count()).toBeGreaterThan(ROUND);
      const first = all.first();
      await expect(first.locator("h2")).toBeVisible();
      await expect(first.locator("[data-option]").first()).toBeVisible();
      await expect(first.locator(".quiz-solution")).toBeHidden();
      await first.locator("summary").click();
      await expect(first.locator(".quiz-solution")).toBeVisible();
      await expect(first.locator(".quiz-solution")).toHaveText(
        (await first.locator("[data-solution]").textContent()) ?? "",
      );
      await expect(first.locator(".quiz-source")).toBeVisible();
      await expect(first.locator(".quiz-read a").first()).toBeVisible();
      await expect(first.locator("img")).toBeVisible();
    });
  });
}

test("the options come in another order, the questions too", async ({
  page,
}) => {
  const firsts = new Set<string>();
  const places = new Set<number>();
  for (let i = 0; i < 12; i += 1) {
    await page.goto("en/quiz/greek/");
    const { id, entry } = await current(
      page,
      await answersOf(page, "en/quiz/greek/"),
    );
    firsts.add(id);
    const texts = (
      await options(page).locator("span:nth-child(2)").allTextContents()
    ).map(plain);
    places.add(texts.indexOf(entry.right));
  }
  expect(firsts.size).toBeGreaterThan(1);
  expect(places.size).toBeGreaterThan(1);
});

test("the questions go from easy to hard, and say so", async ({ page }) => {
  await page.goto("en/quiz/norse/");
  const entries = await answersOf(page, "en/quiz/norse/");
  const asked = await play(page, entries);
  expect(asked.map((id) => entries.get(id)?.level)).toEqual([
    ...Array<string>(4).fill("easy"),
    ...Array<string>(3).fill("medium"),
    ...Array<string>(3).fill("hard"),
  ]);
  await page.goto("en/quiz/norse/");
  await expect(page.locator(".quiz-level")).toHaveText(
    "Question 1 of 10 · Easy",
  );
  await expect(heading(page)).toHaveAccessibleDescription(
    "Question 1 of 10 · Easy",
  );
});

test("the second click of a double click does nothing", async ({ page }) => {
  await page.goto("en/quiz/greek/");
  const place = page.locator(".quiz-level");
  // Sent straight to a button, wherever the page has scrolled to.
  await options(page).first().dispatchEvent("click", { detail: 2 });
  await expect(verdict(page)).toHaveCount(0);

  await options(page).last().dblclick();
  await expect(verdict(page)).toBeVisible();
  await expect(place).toContainText("Question 1 of 10");
  await next(page).dispatchEvent("click", { detail: 2 });
  await expect(place).toContainText("Question 1 of 10");

  await next(page).dblclick();
  await expect(place).toContainText("Question 2 of 10");
  await expect(verdict(page)).toHaveCount(0);

  for (let i = 1; i < ROUND; i += 1) {
    await options(page).first().click();
    if (i < ROUND - 1) await next(page).click();
  }
  await next(page).dblclick();
  await expect(page.locator(".quiz-score")).toBeVisible();
  await page
    .getByRole("button", { name: "Another round" })
    .dispatchEvent("click", { detail: 2 });
  await expect(page.locator(".quiz-score")).toBeVisible();
});

test("the second of two quick taps does nothing, though the browser gives two single ones", async ({
  page,
}) => {
  await page.goto("en/quiz/greek/");
  const place = page.locator(".quiz-level");
  // As Safari on a phone does it: every click is the first (`detail`).
  const tap = (selector: string, times = 1) =>
    page.evaluate(
      ([wanted, count]) => {
        for (let i = 0; i < count; i += 1) {
          // Whatever stands there now.
          const target = document.querySelector(wanted);
          target?.dispatchEvent(
            new PointerEvent("pointerdown", {
              bubbles: true,
              pointerType: "touch",
            }),
          );
          target?.dispatchEvent(
            new MouseEvent("click", {
              bubbles: true,
              cancelable: true,
              detail: 1,
            }),
          );
        }
      },
      [selector, times] as const,
    );
  const button = ".quiz-next button, .quiz-option:not([aria-disabled])";
  await page.waitForTimeout(600);
  await tap(button, 2);
  await expect(verdict(page)).toBeVisible();
  await expect(place).toContainText("Question 1 of 10");
  await page.waitForTimeout(600);
  await tap(button, 2);
  await expect(place).toContainText("Question 2 of 10");
  await expect(verdict(page)).toHaveCount(0);
  // A tap after the reader has had a look counts.
  await page.waitForTimeout(600);
  await tap(button);
  await expect(verdict(page)).toBeVisible();
});

test("a tap made while a slow device was drawing does nothing", async ({
  page,
}) => {
  await page.goto("en/quiz/greek/");
  await page.waitForTimeout(600);
  await page.evaluate(async () => {
    const made = () => [
      new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }),
      new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }),
    ];
    // Both taps are made now; the second is handled long after the change.
    const [first, second] = [made(), made()];
    for (const event of first)
      document.querySelector(".quiz-option")?.dispatchEvent(event);
    await new Promise((resolve) => setTimeout(resolve, 700));
    for (const event of second)
      document.querySelector(".quiz-next button")?.dispatchEvent(event);
  });
  await expect(page.locator(".quiz-level")).toContainText("Question 1 of 10");
  await expect(verdict(page)).toBeVisible();
});

test("the room above the quiz is the one the design gives it", async ({
  page,
}) => {
  await page.goto("en/quiz/greek/");
  const [given, wanted] = await page.locator(".page.quiz").evaluate((quiz) => {
    const probe = document.createElement("div");
    probe.style.paddingTop = "var(--space-4)";
    quiz.append(probe);
    return [quiz, probe].map((item) => getComputedStyle(item).paddingTop);
  });
  expect(given).toBe(wanted);
});

test("in forced colours the marks of the round differ in shape", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("en/quiz/greek/");
  const entries = await answersOf(page, "en/quiz/greek/");
  for (const right of [true, false]) {
    const { entry } = await current(page, entries);
    await (await option(page, entry.right, right)).button.click();
    await next(page).click();
  }
  const marks = await page
    .locator(".quiz-progress [data-state]")
    .evaluateAll((all) =>
      all.map((mark) => {
        const { borderBottomStyle, borderBottomWidth } = getComputedStyle(mark);
        return [
          mark.getAttribute("data-state") ?? "",
          `${borderBottomStyle} ${borderBottomWidth}`,
        ] as const;
      }),
    );
  const shapes = new Map(marks);
  expect([...shapes.keys()]).toEqual(["right", "wrong", "now", "open"]);
  expect(new Set(shapes.values()).size).toBe(4);
});

test("in forced colours the cross is drawn, and the score covers no heading", async ({
  page,
}) => {
  const path = "en/quiz/greek/";
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(path);
    const entries = await answersOf(page, path);
    const { entry } = await current(page, entries);
    await (await option(page, entry.right, false)).button.click();
    const cross = await page.locator(".quiz-wrong").evaluate((mark) => {
      const { backgroundImage, color } = getComputedStyle(mark, "::before");
      return { drawn: backgroundImage !== "none", color };
    });
    expect(cross).toEqual({ drawn: true, color: "rgb(255, 255, 255)" });

    await page.goto(path);
    await play(page, entries, [1]);
    // The browser lays a field behind the whole height of the letters.
    const [bottom, top] = await page.evaluate(() => [
      document.querySelector("h1")?.getBoundingClientRect().bottom ?? 0,
      document.querySelector(".quiz-score span")?.getBoundingClientRect().top ??
        0,
    ]);
    expect(top, `at ${width} px`).toBeGreaterThanOrEqual(bottom ?? 0);
  }
});

test("an answer and the result are printed without grids that lose what a page cuts", async ({
  page,
}) => {
  /** Grids and flexible boxes around text; the row of the levels is one line. */
  const grids = () =>
    page
      .locator(".quiz-room, .quiz-room *")
      .evaluateAll((all) =>
        [
          ...new Set(
            all
              .filter(
                (element) =>
                  /^(grid|flex)$/.test(getComputedStyle(element).display) &&
                  element.textContent?.trim() !== "",
              )
              .map((element) => element.className),
          ),
        ].sort(),
      );
  await page.goto("en/quiz/greek/");
  const entries = await answersOf(page, "en/quiz/greek/");
  await options(page).first().click();
  await page.emulateMedia({ media: "print" });
  expect(
    (await grids()).filter((name) => /question|answer/.test(name)),
  ).toEqual([]);
  await page.emulateMedia({ media: "screen" });
  await page.goto("en/quiz/greek/");
  await play(page, entries, [0, 1, 2]);
  await page.emulateMedia({ media: "print" });
  expect(await grids()).toEqual(["quiz-levels"]);
  for (const list of [".quiz-missed > li", ".quiz-hall > li"]) {
    for (const value of await page
      .locator(list)
      .evaluateAll((all) =>
        all.map((item) => getComputedStyle(item).breakInside),
      )) {
      expect(value, list).toBe("avoid");
    }
  }
});

test("nothing is stored, nothing is sent, and only the pictures of the round are fetched", async ({
  page,
  context,
  baseURL,
}) => {
  const requests: { url: string; method: string; type: string }[] = [];
  page.on("request", (request) =>
    requests.push({
      url: request.url(),
      method: request.method(),
      type: request.resourceType(),
    }),
  );
  const images = () => requests.filter(({ type }) => type === "image").length;
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto("en/quiz/greek/", { waitUntil: "networkidle" });
  expect(images()).toBeLessThanOrEqual(1);
  const address = page.url();
  const entries = await answersOf(page, "en/quiz/greek/");
  const before = requests.length;
  await play(page, entries, [2]);
  await page.waitForLoadState("networkidle");

  // The pictures of the round, and a font that only an answer needs.
  for (const { type, url } of requests.slice(before)) {
    expect(["image", "font"], url).toContain(type);
  }
  expect(images()).toBeLessThanOrEqual(ROUND);
  const own = new URL(baseURL ?? "").origin;
  for (const { url, method } of requests) {
    expect(method, url).toBe("GET");
    expect(new URL(url).origin).toBe(own);
    expect(new URL(url).search).toBe("");
  }
  expect(page.url()).toBe(address);
  expect(await context.cookies()).toEqual([]);
  expect(
    await page.evaluate(async () => ({
      local: localStorage.length,
      session: sessionStorage.length,
      databases: (await indexedDB.databases()).length,
      caches: (await caches.keys()).length,
    })),
  ).toEqual({ local: 0, session: 0, databases: 0, caches: 0 });
  expect(errors).toEqual([]);
});

test("a script that does not come leaves the whole list", async ({ page }) => {
  await page.route("**/scripts/quiz.js", (route) => route.abort());
  await page.goto("en/quiz/greek/");
  await expect(page.locator("[data-question] h2").first()).toBeVisible();
  await expect(page.locator("[data-without]")).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.locator("[data-question] summary").first().click();
  await pictures(page);
  await expectNoViolations(page);
});

test("a script that comes late leaves the list to a reader who has begun", async ({
  page,
}) => {
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/scripts/quiz-round.js", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("en/quiz/greek/", { waitUntil: "commit" });
  await page.locator("[data-question] summary").first().click();
  const late = page.waitForResponse("**/scripts/quiz-round.js");
  release();
  await (await late).finished();
  await page.waitForLoadState("load");
  await expect(page.locator(".quiz-solution").first()).toBeVisible();
  await expect(page.locator("[data-ready]")).toHaveCount(0);
});

test("the page of a mythology leads to its quiz", async ({ page }) => {
  await page.goto("en/egyptian/");
  await page.getByRole("link", { name: /quiz/i }).last().click();
  await expect(page).toHaveURL(/\/en\/quiz\/egyptian\/$/);
});
