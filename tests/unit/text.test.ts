import assert from "node:assert/strict";
import { test } from "node:test";

import {
  OPTIONAL_HYPHEN,
  cleanPageText,
  findInNormalised,
  normaliseForSearch,
} from "../../tools/lib/text.ts";

function found(text: string, quote: string): boolean {
  return findInNormalised(normaliseForSearch(text), normaliseForSearch(quote)) >= 0;
}

test("cleanPageText: line ends, NFC, controls, spaces", () => {
  assert.equal(cleanPageText("a\r\nb\rc"), "a\nb\nc");
  // "e" + combining acute becomes one letter; the letter itself is kept.
  assert.equal(cleanPageText("te\u0301j"), "t\u00e9j");
  assert.equal(cleanPageText("\ufeff\n\n  one \t two\u00a0three  \n\n\nfour\f\n \n"), "one two three\n\n\nfour");
  assert.equal(cleanPageText("pochodzą\u00ad\ncych"), "pochodzą¬\ncych");
  assert.equal(cleanPageText(" \n \n"), "");
});

test("cleanPageText never changes letters, diacritics or punctuation", () => {
  const text = "Zażółć gęślą jaźń — »Óðinn«, Þórr & Æsir; μῆνιν ἄειδε. l’été!";
  assert.equal(cleanPageText(text), text);
});

test("normaliseForSearch: white space only counts between words", () => {
  assert.equal(normaliseForSearch("  The  gods\n\nof   the\tnorth "), "The gods of the north");
  assert.equal(normaliseForSearch("interes. — Tą , a nie"), "interes.-Tą,a nie");
  assert.equal(normaliseForSearch("ich Homerowi ?— Tradycya"), normaliseForSearch("ich Homerowi? — Tradycya"));
});

test("normaliseForSearch: quote marks, dashes, ligatures", () => {
  assert.equal(normaliseForSearch("“the lord of the aegis,” he said"), '"the lord of the aegis,"he said');
  assert.equal(normaliseForSearch("»Biada mi!« ,,tak'' ‘x’ l’été"), '"Biada mi!""tak"\'x\'l\'été');
  assert.equal(normaliseForSearch("a – b — c ‐ d − e"), "a-b-c-d-e");
  assert.equal(normaliseForSearch("ﬁre and ﬂood, oﬃce, wiſe"), "fire and flood,office,wise");
});

test("normaliseForSearch: a hyphen at a line end becomes optional", () => {
  assert.equal(normaliseForSearch("al-\nmighty"), `al${OPTIONAL_HYPHEN}mighty`);
  assert.equal(normaliseForSearch("san¬\ndals"), `san${OPTIONAL_HYPHEN}dals`);
  assert.equal(normaliseForSearch("san\u00ad \n  dals"), `san${OPTIONAL_HYPHEN}dals`);
  // A dash at a line end is not a word break.
  assert.equal(normaliseForSearch("gone —\nand"), "gone-and");
  assert.equal(normaliseForSearch("gone—\nand"), "gone-and");
  // A hyphen inside a line stays; a soft hyphen inside a line goes.
  assert.equal(normaliseForSearch("deep-blue"), "deep-blue");
  assert.equal(normaliseForSearch("deep\u00adblue"), "deepblue");
  // Not between two letters: no word break.
  assert.equal(normaliseForSearch("12-\n13"), "12-13");
});

test("a quote is found across line breaks and line-break hyphens", () => {
  const page =
    "deep-blue spring and the altar of the al-\nmighty son of the old god. And when they have washed\ntheir tender bodies in the well-\nknown stream";
  assert.ok(found(page, "the altar of the almighty son"));
  assert.ok(found(page, "bodies in the well-known stream"));
  // The hyphen cannot be told from a word break, so both readings match …
  assert.ok(found(page, "the al-mighty son"));
  assert.ok(found(page, "the wellknown stream"));
  // … but a hyphen inside a line must be there,
  assert.ok(found(page, "deep-blue spring"));
  assert.ok(!found(page, "deepblue spring"));
  // and a line break is not a hyphen.
  assert.ok(!found(page, "have-washed"));
  assert.ok(!found(page, "have washedtheir"));
});

test("letters, diacritics, capitals and words must agree exactly", () => {
  const page = "Atena Zewsa córa; ta bowiem go chciała\nZmienić do niepoznania";
  assert.ok(found(page, "Zewsa córa; ta bowiem go chciała Zmienić"));
  assert.ok(!found(page, "Zewsa cora"), "a missing diacritic is a different letter");
  assert.ok(!found(page, "zewsa córa"), "capitals count");
  assert.ok(!found(page, "Zewsa córa ta bowiem"), "punctuation counts");
  assert.ok(!found(page, "Zewsa córa; bowiem"), "a left-out word is not a match");
  assert.ok(!found(page, "Zeusa córa"));
  assert.ok(found("Óðinn ok Þórr", "Óðinn ok Þórr"));
  assert.ok(!found("Óðinn ok Þórr", "Odinn ok Thorr"));
});

test("a quote that is a pattern character is matched literally", () => {
  assert.ok(found("Is it so? (Yes.) [sic] a+b* 1.5", "(Yes.) [sic] a+b* 1.5"));
  assert.ok(!found("Is it so? Yes", "Is it so. Yes"));
  assert.equal(findInNormalised("anything", ""), -1);
});
