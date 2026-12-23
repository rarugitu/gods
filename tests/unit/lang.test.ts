import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DETECTABLE_LANGUAGES,
  LANGUAGE_TAGS,
  detectLanguage,
  languageScores,
} from "../../tools/lib/lang.ts";

// Sample texts for the language rule. They are test input, not quotations
// checked against any printing.
const ENGLISH =
  "Then the father of the gods spoke to them all, and they were silent when he had spoken, for his word was strong. And from the hall they went out by the gate which the smith had made for them, but the others were left there with the king.";
const LATIN =
  "Gallia est omnis divisa in partes tres, quarum unam incolunt Belgae, aliam Aquitani, tertiam qui ipsorum lingua Celtae, nostra Galli appellantur. Hi omnes lingua, institutis, legibus inter se differunt, sed non est dubium quin hoc ab illis per multos annos servatum sit atque etiam nunc servetur.";
const POLISH =
  "Nie zwiodła cię tem widmem groźna Persefona, lecz takim jest człek każdy, gdy życia dokona, kiedy ciało i kości z sobą nic nie sprzęga; wszystko strawi płomieni niszcząca potęga, odkąd z białemi kośćmi życie się rozbrata, a dusza jak sen lekka w otchłanie ulata.";
const GERMAN =
  "Da sprach der König zu den Männern, die mit ihm in der Halle waren, und sie hörten auf das Wort, das er ihnen sagte; aber die Götter wußten nicht, was mit dem Kind geschehen sollte, und es war eine große Sorge unter ihnen.";
const OLD_NORSE =
  "Þá mælti Gangleri: hverr er œztr eða elztr allra goða? Hár segir: sá heitir Alföðr at váru máli, en í Ásgarði inum forna átti hann tólf nöfn. Hann lifir of allar aldir ok stjórnar öllu ríki sínu, ok ræðr öllum hlutum, stórum ok smám; þat er sem hann hafði mælt til þeira.";
const GREEK =
  "Μουσάων Ἑλικωνιάδων ἀρχώμεθ᾽ ἀείδειν, αἵ θ᾽ Ἑλικῶνος ἔχουσιν ὄρος μέγα τε ζάθεόν τε καί τε περὶ κρήνην ἰοειδέα πόσσ᾽ ἁπαλοῖσιν ὀρχεῦνται καὶ βωμὸν ἐρισθενέος Κρονίωνος.";
// Greek that the recognition read as Latin letters (shape of the noise in
// the recognised text of an English-Greek volume).
const GREEK_NOISE =
  "Modoas Ieepinbev aovdjow Kretovaat dedte, A évvérrete, ohétepov TaTép vpvetovoar bvTe Sta Bpotol avdpes ows apatot Te haTot Te, pyntot T appntot te Aros peyddoto Exnte. péa pev yap Spider, péa dé Bpirdovta yaderres";

test("the tag sets are consistent", () => {
  for (const lang of DETECTABLE_LANGUAGES) assert.ok(LANGUAGE_TAGS.includes(lang));
  assert.ok(LANGUAGE_TAGS.includes("und"));
  assert.ok(LANGUAGE_TAGS.includes("mixed"));
  assert.throws(() => detectLanguage(ENGLISH, []), /at least one candidate/);
  assert.throws(() => detectLanguage(ENGLISH, ["en", "xx"]), /cannot be detected/);
});

test("Greek and English pages of a two-language volume are told apart", () => {
  assert.equal(detectLanguage(GREEK, ["en", "grc"]), "grc");
  assert.equal(detectLanguage(ENGLISH, ["en", "grc"]), "en");
  // A page heading in English does not change a Greek page.
  assert.equal(detectLanguage(`HESIOD 78\n${GREEK}`, ["en", "grc"]), "grc");
  // An English page with a Greek word in a note stays English.
  assert.equal(detectLanguage(`${ENGLISH} 1 Κρονίωνος.`, ["en", "grc"]), "en");
});

test("Greek recognised as Latin-letter noise is not taken for English", () => {
  assert.equal(detectLanguage(GREEK_NOISE, ["en", "grc"]), "und");
});

test("Latin and English pages are told apart by stop words", () => {
  assert.equal(detectLanguage(LATIN, ["en", "la"]), "la");
  assert.equal(detectLanguage(ENGLISH, ["en", "la"]), "en");
  assert.equal(detectLanguage(LATIN, ["la", "en"]), "la");
  const scores = languageScores(LATIN, ["en", "la"]);
  assert.ok((scores.stopShare["la"] ?? 0) > 0.1);
  assert.ok((scores.stopShare["en"] ?? 1) < 0.03);
});

test("Polish, Latin, German and Old Norse are told apart", () => {
  assert.equal(detectLanguage(POLISH, ["pl", "la"]), "pl");
  assert.equal(detectLanguage(LATIN, ["pl", "la"]), "la");
  assert.equal(detectLanguage(GERMAN, ["de", "en"]), "de");
  assert.equal(detectLanguage(ENGLISH, ["de", "en"]), "en");
  assert.equal(detectLanguage(OLD_NORSE, ["non", "en"]), "non");
  assert.equal(detectLanguage(ENGLISH, ["non", "en"]), "en");
});

test("a page with two languages is mixed", () => {
  assert.equal(detectLanguage(`${ENGLISH}\n${LATIN}`, ["en", "la"]), "mixed");
  assert.equal(detectLanguage(`${GREEK}\n${ENGLISH}\n${ENGLISH}`, ["en", "grc"]), "mixed");
  assert.equal(detectLanguage(`${POLISH}\n${LATIN}`, ["pl", "la"]), "mixed");
});

test("too little text, or no known language, is undetermined", () => {
  assert.equal(detectLanguage("", ["en"]), "und");
  assert.equal(detectLanguage("xii", ["en", "grc"]), "und");
  assert.equal(detectLanguage("THE POETIC EDDA 1923", ["en"]), "und");
  // An index of names in a two-language volume.
  assert.equal(
    detectLanguage("Aegis, 5, 12\nAphrodite, 93, 101, 407\nApollo, 15, 79\nArtemis, 79, 435\nAthena, 13, 103", ["en", "grc"]),
    "und",
  );
});

test("a volume with one language needs no statistics", () => {
  assert.equal(detectLanguage(POLISH, ["pl"]), "pl");
  assert.equal(detectLanguage("PIEŚŃ DWUDZIESTA TRZECIA. Odrąbał pniak oliwny spodem od korzenia.", ["pl"]), "pl");
  // Greek words do not change the tag of a volume that is not Greek.
  assert.equal(detectLanguage(`${ENGLISH} ${GREEK}`, ["en"]), "en");
});
