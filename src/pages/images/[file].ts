// The image files of the content. A build holds the images of the pages it
// shows and no other: the public build before the release has none, and
// after it only the images of approved pages, each approved itself. Of a
// large image it holds smaller versions, made here, and not the stored file
// (tools/lib/images.ts).

import type { APIRoute } from "astro";

import { cachedBytes } from "../../../tools/lib/images.ts";
import type { ServedFile } from "../../../tools/lib/images.ts";
import { servedImages } from "../../lib/content.ts";

const MEDIA_TYPES: Readonly<Record<string, string>> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
};

export function getStaticPaths() {
  return [...servedImages.values()].flatMap(({ source, files }) =>
    files.map((file) => ({
      params: { file: file.name },
      props: { source, file },
    })),
  );
}

export const GET: APIRoute = async ({ props, params }) => {
  const extension = (params["file"] ?? "").split(".").pop() ?? "";
  const bytes = await cachedBytes(
    props["source"] as string,
    props["file"] as ServedFile,
  );
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": MEDIA_TYPES[extension] ?? "application/octet-stream",
    },
  });
};
