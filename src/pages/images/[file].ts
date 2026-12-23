// The image files of the content. A build holds the images of the pages it
// shows and no other: the public build before the release has none, and
// after it only the images of approved pages, each approved itself.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import type { APIRoute } from "astro";

import { images, model } from "../../lib/content.ts";

const MEDIA_TYPES: Readonly<Record<string, string>> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
};

export function getStaticPaths() {
  return images.map((image) => ({
    params: { file: image.file },
    props: {
      // The image file stands next to its record.
      source: join(model.root, dirname(image.sourceFile), image.file),
    },
  }));
}

export const GET: APIRoute = ({ props, params }) => {
  const extension = (params["file"] ?? "").split(".").pop() ?? "";
  return new Response(readFileSync(props["source"] as string), {
    headers: {
      "Content-Type": MEDIA_TYPES[extension] ?? "application/octet-stream",
    },
  });
};
