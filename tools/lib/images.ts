// The image files of a built site: which files the build makes of a stored
// image, what they are called, and the making itself.
//
// `content/images/` holds the largest file an institution offers. The build
// never changes it and does not serve it: it makes smaller versions, and the
// page offers them with `srcset`. Of `testus-statue.png`, 2000 px wide:
//
//   images/testus-statue.480.webp
//   images/testus-statue.960.webp
//   images/testus-statue.1600.webp
//
// An id has no "." in it, so no stored file can have such a name, and the
// check of the built site (tools/check/built-site.ts) can work every name out
// from the record, whose id is the name of the file. An image narrower than the
// largest version is served up to its own width. Only an SVG is served as it
// is, under its own name.
//
// A version is the whole picture, only smaller: nothing is cut, turned
// upside down, sharpened or enlarged. Its colours are converted to sRGB by
// the colour profile of the file, and nothing but the picture is kept: no
// profile, no EXIF, no text.
//
// The same input gives the same bytes on one machine: `sharp` is pinned to
// one version (docs/DEPENDENCIES.md).

import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import sharp from "sharp";

import type { ContentModel, LoadedImage } from "./content.ts";

/** The widths the build makes, in pixels, the smallest first. */
export const VERSION_WIDTHS = [480, 960, 1600] as const;

const LARGEST = VERSION_WIDTHS[2];

/** `smartSubsample` keeps the edges of coloured parts sharp. */
const WEBP = { quality: 80, smartSubsample: true } as const;

/**
 * Raise this number when `makeVersion` changes in any way that `WEBP` does
 * not say: a build then makes every version again.
 */
const RECIPE = 1;

/** Where a build keeps the versions it has made. Never part of a check. */
const CACHE = join("node_modules", ".cache", "numina-images");

/** One image file of a built site. */
export interface ServedFile {
  /** Its name in the folder `images/` of the site. */
  readonly name: string;
  /** Its width in pixels. */
  readonly width: number;
  /** False for a stored file that is served as it is. */
  readonly made: boolean;
}

/** The files a built site has of one image, and the size of the stored one. */
export interface ServedImage {
  /** The stored image file. */
  readonly source: string;
  readonly width: number;
  readonly height: number;
  /** At least one, the narrowest first. */
  readonly files: readonly ServedFile[];
}

/** What the names of all versions of a stored file begin with. */
export function versionStem(file: string): string {
  return file.slice(0, file.lastIndexOf(".") + 1);
}

/** The files the build makes of a stored file of that width. */
export function servedFiles(file: string, width: number): ServedFile[] {
  if (file.endsWith(".svg")) {
    return [{ name: file, width, made: false }];
  }
  return [
    ...VERSION_WIDTHS.filter((item) => item < width),
    ...(width <= LARGEST ? [width] : []),
  ].map((item) => ({
    name: `${versionStem(file)}${item}.webp`,
    width: item,
    made: true,
  }));
}

/** What `sharp` says of a file does not name the file. */
async function naming<T>(
  source: string,
  what: string,
  work: Promise<T>,
): Promise<T> {
  try {
    return await work;
  } catch (error) {
    throw new Error(
      `${source}: the image cannot be ${what}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}

/** The files a built site has of an image of the content. */
export async function servedImage(
  model: ContentModel,
  image: LoadedImage,
): Promise<ServedImage> {
  // The image file stands next to its record.
  const source = join(model.root, dirname(image.sourceFile), image.file);
  // The size as it is seen: a camera may store a picture lying on its side.
  const metadata = await naming(source, "read", sharp(source).metadata());
  const { width, height } = metadata.autoOrient;
  return { source, width, height, files: servedFiles(image.file, width) };
}

/** Makes one version of a stored image. */
export function makeVersion(source: string, width: number): Promise<Buffer> {
  return naming(
    source,
    `made ${width} px wide`,
    sharp(source)
      .autoOrient()
      .resize({ width, withoutEnlargement: true })
      .toColourspace("srgb")
      .webp(WEBP)
      .toBuffer(),
  );
}

/** The bytes of a file of a built site, made anew. */
export function servedBytes(source: string, file: ServedFile): Promise<Buffer> {
  return file.made ? makeVersion(source, file.width) : readFile(source);
}

function digest(bytes: Uint8Array): Buffer {
  return createHash("sha256").update(bytes).digest();
}

/** The picture of an entry of the cache, if it is there and undamaged. */
async function keptPicture(path: string): Promise<Buffer | undefined> {
  let entry: Buffer;
  try {
    entry = await readFile(path);
  } catch {
    return undefined;
  }
  const bytes = entry.subarray(32);
  return digest(bytes).equals(entry.subarray(0, 32)) ? bytes : undefined;
}

/**
 * The same bytes, for a build: a version made before is taken from the cache.
 * Its name there covers the stored file, the settings and the libraries, so a
 * changed image never gets the picture of the old one. Before the picture
 * stands its own digest: an entry that is cut off or damaged is made again.
 */
export async function cachedBytes(
  source: string,
  file: ServedFile,
  cache: string = CACHE,
): Promise<Buffer> {
  if (!file.made) return readFile(source);
  const key = createHash("sha256")
    .update(
      JSON.stringify([
        RECIPE,
        file.width,
        WEBP,
        sharp.versions,
        process.platform,
        process.arch,
      ]),
    )
    .update(await readFile(source))
    .digest("hex");
  const path = join(cache, key);
  const kept = await keptPicture(path);
  if (kept !== undefined) return kept;
  const bytes = await makeVersion(source, file.width);
  await mkdir(cache, { recursive: true });
  // Builds may run side by side: a file appears whole or not at all.
  const unfinished = `${path}.${randomUUID()}`;
  await writeFile(unfinished, Buffer.concat([digest(bytes), bytes]));
  await rename(unfinished, path);
  return bytes;
}
