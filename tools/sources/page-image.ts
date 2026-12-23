// Downloads the image of one scan page, to compare stored text with the page.
//
//   node tools/sources/page-image.ts <volume-id> <page-index> <output.jpg> [--width 1400]
//
// <page-index> is the number in the page marker of text.txt. Images are not
// stored in the repository: write them to a temporary folder.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { describeError, isExpectedError } from "../lib/errors.ts";
import { ARCHIVE } from "../lib/fetchers.ts";
import { politeGet } from "../lib/http.ts";
import { IMAGES_NAME, LIBRARY_ROOT, loadVolume } from "../lib/library.ts";
import type { VolumeMeta } from "../lib/library.ts";

/** Address of the image of one page of a stored volume. */
function pageImageUrl(meta: VolumeMeta, index: number, width: number): string {
  if (meta.origin.provider === "archive.org") {
    return ARCHIVE.image(meta.origin.id, index, width);
  }
  const images = JSON.parse(
    readFileSync(join(LIBRARY_ROOT, meta.id, IMAGES_NAME), "utf8"),
  ) as { imageUrl: string; pages: (string | null)[] };
  const id = images.pages[index];
  if (id === undefined || id === null) {
    throw new Error(
      `${meta.id}: ${IMAGES_NAME} has no image for page ${index}`,
    );
  }
  return images.imageUrl.replace("{id}", id).replace("{width}", String(width));
}

async function main(argv: string[]): Promise<number> {
  const widthAt = argv.indexOf("--width");
  const width = widthAt >= 0 ? Number(argv[widthAt + 1]) : 1400;
  const rest =
    widthAt >= 0
      ? argv.filter((_, i) => i !== widthAt && i !== widthAt + 1)
      : argv;
  const [volumeId, pageText, output] = rest;
  if (
    volumeId === undefined ||
    pageText === undefined ||
    output === undefined ||
    rest.length !== 3 ||
    !/^[0-9]+$/.test(pageText) ||
    !Number.isInteger(width) ||
    width < 100
  ) {
    console.error(
      "usage: node tools/sources/page-image.ts <volume-id> <page-index> <output.jpg> [--width 1400]",
    );
    return 2;
  }
  const index = Number(pageText);
  try {
    const volume = loadVolume(volumeId);
    const page = volume.pages.find((p) => p.index === index);
    if (page === undefined) {
      console.error(`${volumeId} has no page ${index}`);
      return 1;
    }
    const url = pageImageUrl(volume.meta, index, width);
    const image = await politeGet(url);
    if (!image.contentType.startsWith("image/")) {
      console.error(`${url} answered with ${image.contentType}, not an image`);
      return 1;
    }
    writeFileSync(output, image.body);
    console.log(
      `${volumeId} page ${index} (printed ${page.printed ?? "–"}, ${page.lang}): ${url} -> ${output}`,
    );
    return 0;
  } catch (error) {
    if (isExpectedError(error)) {
      console.error(describeError(error));
      return 1;
    }
    throw error;
  }
}

process.exitCode = await main(process.argv.slice(2));
