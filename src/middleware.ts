// The last step of every page, in a build and in the development server: no
// line ends with a short word that belongs to the next one
// (src/lib/short-words.ts).

import { defineMiddleware } from "astro:middleware";

import { textsFor } from "./lib/i18n-texts.ts";
import { bindShortWords } from "./lib/short-words.ts";
import { languages } from "./lib/site.ts";

const words = new Map(
  languages.flatMap((language) => {
    const list = textsFor(language).shortWords;
    return list === undefined ? [] : [[language.code, list] as const];
  }),
);

export const onRequest = defineMiddleware(async (_context, next) => {
  const response = await next();
  const type = response.headers.get("Content-Type") ?? "";
  if (!type.startsWith("text/html")) return response;
  return new Response(bindShortWords(await response.text(), words), response);
});
