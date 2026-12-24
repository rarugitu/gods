// Measures a content file for the Drafter and the Checker: the words of each
// part and of the whole running text, the sentences above 25 words, and the
// statements that need a verdict of the pre-check (none yet, or stale), and
// whether a checker has stamped the text of each language as it is.
// It judges nothing: the targets are in docs/CONTENT-GUIDE.md, section 4.
//
//   node .claude/skills/draft/measure.ts <file key> [<language>]
//
// Run it from the root of the repository. A file key is `<pantheon>/<id>`,
// `glossary:<id>`, `page:<id>` or `image:<id>`.

import {
  checkState,
  citables,
  claimLists,
  docByKey,
  inlineToPlain,
  loadContent,
  stampWords,
} from "../../../tools/lib/content.ts";

const LONGEST = 25;
const [key, wanted] = process.argv.slice(2);
if (key === undefined) {
  console.error("usage: measure.ts <file key> [<language>]");
  process.exit(2);
}
const model = loadContent();
const doc = docByKey(model, key);
if (doc === undefined) {
  console.error(`"${key}" cannot be read: run tools/content/validate.ts`);
  process.exit(1);
}
const lang = wanted ?? model.defaultLanguage;

const words = (text: string): number =>
  text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

let total = 0;
const long: string[] = [];
for (const list of claimLists(doc)) {
  let sum = 0;
  for (const claim of list.claims) {
    const count = words(inlineToPlain(claim.text[lang] ?? ""));
    sum += count;
    if (count > LONGEST) long.push(`${claim.id} (${count})`);
  }
  total += sum;
  console.log(`${list.where}: ${list.claims.length} sentences, ${sum} words`);
}
console.log(`running text (${lang}): ${total} words`);
console.log(`above ${LONGEST} words: ${long.join(", ") || "none"}`);

const open = { none: [] as string[], stale: [] as string[], current: 0 };
for (const citable of citables(doc)) {
  if (citable.kind === "name") continue;
  const state = checkState(model, citable);
  if (state === "current") open.current += 1;
  else open[state].push(citable.ref);
}
console.log(`verdicts: ${open.current} current`);
console.log(`no verdict: ${open.none.join(", ") || "none"}`);
console.log(`stale verdict: ${open.stale.join(", ") || "none"}`);
for (const { code } of model.languages) {
  console.log(`stamp (${code}): ${stampWords(doc, code)}`);
}
