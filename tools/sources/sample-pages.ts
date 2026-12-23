// Draws scan pages of a stored volume at random, for checks against the page
// images. The draw is seeded, so it can be repeated and written down.
//
//   node tools/sources/sample-pages.ts <volume-id> [--seed 20261223] [--count 5]
//
// Only pages with text are drawn. Prints the page indexes on one line.

import { isExpectedError } from "../lib/errors.ts";
import { loadVolume } from "../lib/library.ts";

/** mulberry32: a small seeded generator of numbers in [0, 1). */
function generator(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function option(argv: string[], name: string, fallback: number): number {
  const at = argv.indexOf(name);
  return at < 0 ? fallback : Number(argv[at + 1]);
}

function main(argv: string[]): number {
  const volumeId = argv[0];
  const seed = option(argv, "--seed", 20261223);
  const count = option(argv, "--count", 5);
  if (
    volumeId === undefined ||
    volumeId.startsWith("--") ||
    !Number.isInteger(seed) ||
    !Number.isInteger(count) ||
    count < 1
  ) {
    console.error(
      "usage: node tools/sources/sample-pages.ts <volume-id> [--seed 20261223] [--count 5]",
    );
    return 2;
  }
  try {
    const withText = loadVolume(volumeId).pages.filter((p) => p.text !== "");
    if (withText.length < count) {
      console.error(`${volumeId} has only ${withText.length} pages with text`);
      return 1;
    }
    const random = generator(seed);
    const drawn = new Set<number>();
    while (drawn.size < count) {
      const page = withText[Math.floor(random() * withText.length)];
      if (page !== undefined) drawn.add(page.index);
    }
    console.log([...drawn].join(" "));
    return 0;
  } catch (error) {
    if (isExpectedError(error)) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
}

process.exitCode = main(process.argv.slice(2));
