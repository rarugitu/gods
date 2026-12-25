// Short words are bound to the next word in the finished page
// (src/lib/short-words.ts), in the languages that have such words, and
// nothing but spaces changes.
import assert from "node:assert/strict";
import { test } from "node:test";

import { loadInterfaceTexts } from "../../src/lib/i18n.ts";
import { bindShortWords } from "../../src/lib/short-words.ts";

const words = new Map([["pl", loadInterfaceTexts("pl").shortWords ?? []]]);
const afterNumber = new Map([
  ["pl", loadInterfaceTexts("pl").afterNumber ?? []],
]);
/** The page with "~" for every no-break space. */
const bound = (html: string) =>
  bindShortWords(html, words, afterNumber).replaceAll("\u00a0", "~");
const page = (body: string) => `<html lang="pl"><body>${body}</body></html>`;

test("binds a single letter to the next word", () => {
  assert.equal(
    bound(page("<p>W czasie burzy, a potem i w nocy z bogami (o świcie).</p>")),
    page("<p>W~czasie burzy, a~potem i~w~nocy z~bogami (o~świcie).</p>"),
  );
});

test("binds it to a word in an element of its own", () => {
  assert.equal(
    bound(page('<p>Mieszka w <a href="/pl/">Asgardzie</a> z żoną.</p>')),
    page('<p>Mieszka w~<a href="/pl/">Asgardzie</a> z~żoną.</p>'),
  );
});

test("leaves longer words, abbreviations and letters inside words", () => {
  for (const text of [
    "Bogowie do nieba",
    "I–II w. n.e.",
    "A. Krokiewicz",
    "żółw łąka",
  ]) {
    assert.equal(bound(page(`<p>${text}</p>`)), page(`<p>${text}</p>`));
  }
});

test("keeps a year with its abbreviation", () => {
  assert.equal(
    bound(page("<p>w 495 r. p.n.e. i w 1955 r.; ale 3 razy, 12 rzek</p>")),
    page("<p>w~495~r. p.n.e. i~w~1955~r.; ale 3 razy, 12 rzek</p>"),
  );
  assert.equal(loadInterfaceTexts("en").afterNumber, undefined);
  const quote = '<q lang="en">495 r. of old</q>';
  assert.equal(bound(page(quote)), page(quote));
});

test("leaves the words of another language", () => {
  const quote = '<q lang="en">He is a god</q>';
  assert.equal(bound(page(`${quote} i bóg`)), page(`${quote} i~bóg`));
  const english = '<html lang="en"><body><p>a god <i lang="pl">w domu</i></p>';
  assert.equal(
    bound(english),
    '<html lang="en"><body><p>a god <i lang="pl">w~domu</i></p>',
  );
});

test("goes back to the language around an element without an end tag", () => {
  assert.equal(
    bound(page('<p>w domu<br>i w <img alt="a > i b" src="x">z nim</p>')),
    page('<p>w~domu<br>i~w~<img alt="a > i b" src="x">z~nim</p>'),
  );
});

test("changes no attribute, script, comment or title", () => {
  const html = `<html lang="pl"><head><title>Bóg i człowiek</title><script>a i b</script></head><body><!-- a i b --><a title="a i b" href="x">Bóg</a></body></html>`;
  assert.equal(bound(html), html);
});

test("changes nothing in <pre> and <code>, however deep", () => {
  for (const name of ["pre", "code"]) {
    assert.equal(
      bound(page(`<${name}>a i <b>b i c</b> w d</${name}> i w domu`)),
      page(`<${name}>a i <b>b i c</b> w d</${name}> i~w~domu`),
    );
  }
});

test("only a language with such a rule has such words", () => {
  assert.equal(loadInterfaceTexts("en").shortWords, undefined);
  assert.ok((words.get("pl") ?? []).includes("w"));
});
