// The image files the build makes (tools/lib/images.ts): which ones, under
// which names, and that a version is the whole picture in its own colours
// with nothing else in the file.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import sharp from "sharp";

import { loadContent } from "../../tools/lib/content.ts";
import { IMAGE_FILE_PATTERN } from "../../tools/lib/content-schema.ts";
import {
  VERSION_WIDTHS,
  cachedBytes,
  makeVersion,
  servedBytes,
  servedFiles,
  servedImage,
} from "../../tools/lib/images.ts";

const directory = mkdtempSync(join(tmpdir(), "numina-images-"));
after(() => rmSync(directory, { recursive: true, force: true }));

const FIXTURE = "tests/fixtures/site-content";
const STATUE = join(FIXTURE, "content/images/testus-statue.png");
/** The text in both large images of the fixture. */
const INSIDE = "a note inside the image file";

/** Four fields of colour, so that a cut or a turn shows. */
const FIELDS = [
  [200, 40, 40],
  [40, 160, 60],
  [50, 60, 190],
  [220, 200, 60],
] as const;

function picture(width: number, height: number) {
  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const field = (y < height / 2 ? 0 : 2) + (x < width / 2 ? 0 : 1);
      pixels.set(FIELDS[field] ?? FIELDS[0], (y * width + x) * 3);
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } });
}

/** The colours in the middle of the four fields. */
async function fieldsOf(image: Buffer): Promise<number[][]> {
  const { data, info } = await sharp(image)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ].map(([x = 0, y = 0]) => {
    const at =
      (Math.floor(y * info.height) * info.width + Math.floor(x * info.width)) *
      info.channels;
    return [...data.subarray(at, at + 3)];
  });
}

function near(
  actual: readonly (readonly number[])[],
  expected: readonly (readonly number[])[],
): void {
  for (const [index, colour] of expected.entries()) {
    for (const [channel, value] of colour.entries()) {
      const found = actual[index]?.[channel] ?? -1000;
      assert.ok(
        Math.abs(found - value) <= 4,
        `field ${index}: ${String(actual[index])}, expected ${String(colour)}`,
      );
    }
  }
}

test("an image is served in the widths below its own, and never larger", () => {
  const widths = (width: number) =>
    servedFiles("a.jpg", width).map((file) => file.width);
  assert.deepEqual(widths(4000), [...VERSION_WIDTHS]);
  assert.deepEqual(widths(1601), [480, 960, 1600]);
  assert.deepEqual(widths(1600), [480, 960, 1600]);
  assert.deepEqual(widths(1200), [480, 960, 1200]);
  assert.deepEqual(widths(960), [480, 960]);
  assert.deepEqual(widths(500), [480, 500]);
  assert.deepEqual(widths(480), [480]);
  assert.deepEqual(widths(300), [300]);
  assert.deepEqual(servedFiles("testus-statue.jpeg", 700), [
    { name: "testus-statue.480.webp", width: 480, made: true },
    { name: "testus-statue.700.webp", width: 700, made: true },
  ]);
});

test("an SVG is served as it is", async () => {
  assert.deepEqual(servedFiles("a.svg", 5000), [
    { name: "a.svg", width: 5000, made: false },
  ]);
  const model = loadContent(FIXTURE);
  const lamp = model.images.get("testia-lamp");
  assert.ok(lamp !== undefined);
  const { source, files } = await servedImage(model, lamp);
  assert.equal(files.length, 1);
  const [file] = files;
  assert.ok(file !== undefined);
  assert.deepEqual(await servedBytes(source, file), readFileSync(source));
});

test("no stored file can have the name of a version", () => {
  for (const file of servedFiles("testus-statue.png", 4000)) {
    assert.doesNotMatch(file.name, IMAGE_FILE_PATTERN);
  }
});

test("a version is the whole picture, only smaller, in its colours", async () => {
  const source = join(directory, "plain.png");
  await picture(1500, 1000).png().toFile(source);
  const made = await makeVersion(source, 480);
  const { width, height, format } = await sharp(made).metadata();
  assert.deepEqual([format, width, height], ["webp", 480, 320]);
  near(await fieldsOf(made), FIELDS);
  // Asked for more than there is, it stays at its own size.
  const large = await sharp(await makeVersion(source, 9000)).metadata();
  assert.equal(large.width, 1500);
});

test("the colours of a file with a profile of its own do not shift", async () => {
  // The same colours, written with the numbers of the wide Display P3.
  const source = join(directory, "wide.png");
  await picture(1000, 1000).withIccProfile("p3").png().toFile(source);
  const stored = await sharp(source, { ignoreIcc: true }).raw().toBuffer();
  assert.ok(
    Math.abs((stored[0] ?? 0) - FIELDS[0][0]) > 8,
    "the numbers in the file are not those of sRGB",
  );
  const made = await makeVersion(source, 480);
  assert.equal((await sharp(made).metadata()).icc, undefined);
  near(await fieldsOf(made), FIELDS);
});

test("a picture stored on its side is served upright", async () => {
  const source = join(directory, "turned.jpg");
  // Orientation 6: to be turned by 90 degrees to the right.
  await picture(1200, 800)
    .withMetadata({ orientation: 6 })
    .jpeg({ quality: 95, chromaSubsampling: "4:4:4" })
    .toFile(source);
  const made = await makeVersion(source, 480);
  const { width, height, orientation } = await sharp(made).metadata();
  assert.deepEqual([width, height, orientation], [480, 720, undefined]);
  const [topLeft, topRight, bottomLeft, bottomRight] = FIELDS;
  near(await fieldsOf(made), [bottomLeft, topLeft, bottomRight, topRight]);
});

test("a version holds the picture and nothing else", async () => {
  assert.ok(readFileSync(STATUE).includes(INSIDE));
  const source = join(directory, "talking.jpg");
  await picture(1000, 1000)
    .withExif({ IFD0: { Copyright: INSIDE } })
    .withXmp(`<x:xmpmeta xmlns:x="adobe:ns:meta/">${INSIDE}</x:xmpmeta>`)
    .withIccProfile("p3")
    .jpeg()
    .toFile(source);
  assert.ok(readFileSync(source).includes(INSIDE));
  for (const file of [STATUE, source]) {
    const made = await makeVersion(file, 480);
    assert.ok(!made.includes(INSIDE), file);
    const metadata = await sharp(made).metadata();
    for (const part of ["exif", "icc", "xmp", "iptc", "comments"] as const) {
      assert.equal(metadata[part], undefined, `${file}: ${part}`);
    }
  }
});

test("the same file gives the same bytes, made anew or from the cache", async () => {
  const cache = join(directory, "cache");
  const file = { name: "testus-statue.480.webp", width: 480, made: true };
  const fresh = await servedBytes(STATUE, file);
  assert.deepEqual(await servedBytes(STATUE, file), fresh);
  assert.deepEqual(await cachedBytes(STATUE, file, cache), fresh);
  assert.equal(readdirSync(cache).length, 1);
  // The second time the bytes come from the cache: it is asked first, and an
  // entry that carries its own digest is taken at its word.
  const [entry = ""] = readdirSync(cache);
  const path = join(cache, entry);
  const other = Buffer.from("from the cache");
  const digest = createHash("sha256").update(other).digest();
  writeFileSync(path, Buffer.concat([digest, other]));
  assert.deepEqual(await cachedBytes(STATUE, file, cache), other);
  // A damaged entry is made again, and the cache is whole afterwards.
  for (const damaged of ["", "short", Buffer.concat([digest, fresh])]) {
    writeFileSync(path, damaged);
    assert.deepEqual(await cachedBytes(STATUE, file, cache), fresh);
    assert.ok(readFileSync(path).subarray(32).equals(fresh));
  }
});

test("a picture too tall for the format is named, with the width", async () => {
  const source = join(directory, "tall.png");
  await picture(500, 17000).png().toFile(source);
  await assert.rejects(
    makeVersion(source, 500),
    /tall\.png: the image cannot be made 500 px wide: /,
  );
});

test("a changed image does not get the picture of the old one from the cache", async () => {
  const cache = join(directory, "cache-changed");
  const source = join(directory, "changing.png");
  const file = { name: "changing.480.webp", width: 480, made: true };
  await picture(1000, 1000).png().toFile(source);
  const before = await cachedBytes(source, file, cache);
  await picture(1000, 1000).negate().png().toFile(source);
  const now = await cachedBytes(source, file, cache);
  assert.notDeepEqual(now, before);
  assert.deepEqual(now, await makeVersion(source, 480));
  // Nor does another width.
  const wider = { name: "changing.960.webp", width: 960, made: true };
  assert.notDeepEqual(await cachedBytes(source, wider, cache), now);
});

test("a file that is no image is named", async () => {
  const source = join(directory, "broken.jpg");
  writeFileSync(source, "not an image");
  await assert.rejects(
    makeVersion(source, 480),
    /broken\.jpg: the image cannot be made 480 px wide: /,
  );
});
