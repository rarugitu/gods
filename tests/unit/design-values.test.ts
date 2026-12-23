// The colours of the designs: every pantheon has an accent, and every pair
// of colours that stand on each other has the contrast WCAG 2.2 AA asks for
// (4.5:1 for text, 3:1 for the focus ring), whatever the accent. And the one
// setting that says which design a build wears.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { DESIGNS, resolveDesign } from "../../src/lib/design.ts";
import { loadContent } from "../../tools/lib/content.ts";

type Colour = readonly [number, number, number];

const accentSheet = readFileSync("src/styles/accents.css", "utf8");

function hex(sheet: string, name: string): Colour {
  const value = new RegExp(`${name}:\\s*#([0-9a-f]{6});`).exec(sheet)?.[1];
  assert.ok(value !== undefined, `no value for ${name}`);
  const part = (at: number) => Number.parseInt(value.slice(at, at + 2), 16);
  return [part(0), part(2), part(4)];
}

/** Contrast of two colours, as WCAG 2.2 defines it. */
function contrast(one: Colour, other: Colour): number {
  const luminance = (colour: Colour): number => {
    const [r, g, b] = colour.map((value) => {
      const part = value / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(one), luminance(other)].sort(
    (a, b) => b - a,
  ) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

const accentNames = [
  ...new Set(accentSheet.match(/--accent(?:-[a-z]+)?(?=:)/g) ?? []),
].filter((name) => new RegExp(`${name}:\\s*#`).test(accentSheet));

test("contrast is worked out as WCAG does", () => {
  assert.equal(contrast([0, 0, 0], [255, 255, 255]), 21);
  assert.ok(Math.abs(contrast([119, 119, 119], [255, 255, 255]) - 4.48) < 0.01);
});

test("every pantheon's accent has a value and a rule", () => {
  const { pantheons } = loadContent(".");
  assert.ok(pantheons.length > 0);
  for (const { accent } of pantheons) {
    hex(accentSheet, `--${accent}`);
    assert.ok(
      accentSheet.includes(
        `[data-accent="${accent}"] {\n  --accent: var(--${accent});`,
      ),
      `no rule for ${accent}`,
    );
  }
});

for (const design of DESIGNS) {
  test(`design ${design}: text, links and focus stand out on every surface`, () => {
    const sheet = readFileSync(`src/designs/${design}/index.css`, "utf8");
    const page = hex(sheet, "--color-page");
    const surface = hex(sheet, "--color-surface");
    const share = /--color-wall: color-mix\(in srgb, var\(--accent\) (\d+)%/
      .exec(sheet)
      ?.at(1);
    // A wall that is mixed in another way must not go unchecked.
    assert.equal(share !== undefined, /--color-wall:/.test(sheet));
    assert.ok(accentNames.length >= 2);
    for (const name of accentNames) {
      const accent = hex(accentSheet, name);
      const grounds = [page, surface];
      if (share !== undefined) {
        const part = Number(share) / 100;
        const wall = accent.map((c) => c * part + 255 * (1 - part));
        grounds.push(wall as unknown as Colour);
      }
      for (const ground of grounds) {
        for (const text of [
          accent,
          hex(sheet, "--color-text"),
          hex(sheet, "--color-text-muted"),
        ]) {
          const found = contrast(text, ground);
          assert.ok(
            found >= 4.5,
            `${name}: ${text.join()} on ${ground.join()} is ${found.toFixed(2)}:1`,
          );
        }
      }
    }
  });
}

test("a draft build wears the first design unless told otherwise", () => {
  assert.equal(resolveDesign(true, {}), "a");
  assert.equal(resolveDesign(true, { NUMINA_DESIGN: "b" }), "b");
  assert.throws(
    () => resolveDesign(true, { NUMINA_DESIGN: "c" }),
    /NUMINA_DESIGN must be one of a, b: got "c"/,
  );
});

test("a public build has no design, whatever the environment says", () => {
  assert.equal(resolveDesign(false, {}), null);
  assert.equal(resolveDesign(false, { NUMINA_DESIGN: "b" }), null);
});
