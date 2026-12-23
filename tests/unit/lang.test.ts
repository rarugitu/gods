import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DETECTABLE_LANGUAGES,
  LANGUAGE_TAGS,
  detectLanguage,
  detectLanguageByLines,
  languageScores,
  lineLanguage,
  lineShares,
  openingLanguage,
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
  for (const lang of DETECTABLE_LANGUAGES)
    assert.ok(LANGUAGE_TAGS.includes(lang));
  assert.ok(LANGUAGE_TAGS.includes("und"));
  assert.ok(LANGUAGE_TAGS.includes("mixed"));
  assert.throws(() => detectLanguage(ENGLISH, []), /at least one candidate/);
  assert.throws(
    () => detectLanguage(ENGLISH, ["en", "xx"]),
    /cannot be detected/,
  );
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
  assert.equal(
    detectLanguage(`${GREEK}\n${ENGLISH}\n${ENGLISH}`, ["en", "grc"]),
    "mixed",
  );
  assert.equal(detectLanguage(`${POLISH}\n${LATIN}`, ["pl", "la"]), "mixed");
});

test("too little text, or no known language, is undetermined", () => {
  assert.equal(detectLanguage("", ["en"]), "und");
  assert.equal(detectLanguage("xii", ["en", "grc"]), "und");
  assert.equal(detectLanguage("THE POETIC EDDA 1923", ["en"]), "und");
  // An index of names in a two-language volume.
  assert.equal(
    detectLanguage(
      "Aegis, 5, 12\nAphrodite, 93, 101, 407\nApollo, 15, 79\nArtemis, 79, 435\nAthena, 13, 103",
      ["en", "grc"],
    ),
    "und",
  );
});

test("a volume with one language needs no statistics", () => {
  assert.equal(detectLanguage(POLISH, ["pl"]), "pl");
  assert.equal(
    detectLanguage(
      "PIEŚŃ DWUDZIESTA TRZECIA. Odrąbał pniak oliwny spodem od korzenia.",
      ["pl"],
    ),
    "pl",
  );
  // Greek words do not change the tag of a volume that is not Greek.
  assert.equal(detectLanguage(`${ENGLISH} ${GREEK}`, ["en"]), "en");
});

// The rule by lines. The pages below are lines of the recognised text of the
// stored Internet Archive volumes, misreadings included.

// virgilwithenglis01virg, scan pages 530 and 302; virgilwithenglis02virguoft, 279.
const VIRGIL_LATIN = [
  "VIRGIL",
  "",
  "sensit et ipse ratem nocturnis rexit in undis,",
  "multa gemens casuque animum concussus amici :",
  "*' o nimium caelo et pelago confise sereno, 870",
  "",
  'nudus in ignota, Palinure^ iacebis harena."',
];
const VIRGIL_NOTE = [
  "*'^ According to Servius and Prohus,it is due to Varius and",
  "Tucca that the hook closes with this verse, Virgil himself having",
  "added here II. 1 and 2 of Book VI.",
];
const VIRGIL_LATIN_LONG = [
  "VIRGIL",
  "incessit, magna iuvenum stipante caterva.",
  "qualis in Eurotae ripis aut per iuga Cynthi",
  "exercet Diana chores, quam mille secutae",
  "obstipuit simul ipse, simul percussus Achates",
  "sensit et ipse ratem nocturnis rexit in undis,",
  "multa gemens casuque animum concussus amici :",
  'nudus in ignota, Palinure^ iacebis harena."',
  "^^* cuncti FMR, Servius. lectis P^R, known to Servius.",
];
const VIRGIL_ENGLISH = [
  "AENEID BOOK XI",
  "when, by Padusa’s fish-filled stream, hoarse-throated",
  "swans scream among the clamorous pools. “Nay,",
  "adopted him as son. Others dig trenches before the",
  "1 Even as the Roman matrons rode in pilenta in their",
  "sacred processions (cf. 4¢n. VIII. 665). :",
];
// fastiofovid0001jame, scan page 59: the translation, with the critical
// notes to the Latin below it.
const FASTI_ENGLISH = [
  "THE FIRST ASTRONOMERS ot",
  "",
  "Jupiter has his share of the site. One place found room for",
  "both, and the temples of the mighty grandsire and the",
  "grandson are joined together.",
  "",
  "Who says me nay if I would tell also of the stars, their",
  "risings and their settings? That was part of my promise. 5",
  "Ah happy souls, who first took thought to know these things",
  "and scale the heavenly mansions! Well may we believe they",
  "lifted up their heads alike above the frailties and the homes",
  "‘of men. Their lofty natures neither love nor wine did break,",
  "nor civil business nor the toils of war; no low ambition 10",
  "tempted them, nor glory’s tinsel sheen, nor lust of hoarded",
  "pelf. The distant stars they brought within our ken, and",
  "heaven itself made subject to their wit. So man may reach",
  "the sky: no need that Ossa on Olympus should be piled,",
  "and that Pelion’s peak should touch the topmost stars. 15",
  "Under these leaders we, too, will plumb the sky and give",
  "their own days to the wandering signs.",
  "",
  "III. Non. 3rd.",
  "",
  "Therefore when the third night before the Nones has",
  "come, and the ground is sprinkled and drenched with heavenly",
  "dew, you shall look in vain for the claws of the eight-footed 20",
  "Crab: headlong he'll plunge beneath the western waves.",
  "",
  "309. metabimur 4UD*M/m: meditabimur D's. illis AU DMm?:",
  "istis 7m}. 310. vaga AUDM'm : stata M*.",
  "",
  "311. aberit (for aderit) Kastner.",
  "",
  "313. quaerentur Dm?: quaeruntur J/m?: querentur (ike queruntur A,",
  "",
  "314. praeceps VDMm: precipue 4. subibit 4 Ulm : subivit D.",
  "",
  "315. institerint dU DM@m : obstiterint a few S. nonae AU: imbres",
  "DMn., missi de Dm : nisi sit tibi V4/*: nisi sit ibi 4: nisi si tibi 471.",
];
// apollodoruslibra02apol, scan page 240: two lines of the Greek text, then
// a note in English that fills the page.
const APOLLODORUS_GREEK = [
  "APOLLODORUS",
  "",
  "14 στερον δὲ ἐπινοεῖ δουρείου ἵππου κατασκευὴν",
  "καὶ ὑποτίθεται ᾿᾿ἃπειῷ, ὃς ἣν ἀρχιτέκτων: οὗτος",
  "",
];
const APOLLODORUS_NOTE = [
  "that Ulysses had the principal share in the exploit. But",
  "according to another and seemingly more prevalent tradition",
  "it was Diomedes who really bore off the image. This emerges",
  "particularly from Conon’s account. Diomedes, he tells us,",
  "mounted on the shoulders of Ulysses, and having thus scaled",
  "the wall, he refused to draw his comrade up after him, and",
  "went in search of the Palladium. Having secured it, he re-",
  "turned with it to Ulysses, and together they retraced their",
  "steps to the Greek camp. But by the way the crafty Ulysses",
  "conceived the idea of murdering his companion and making",
  "himself master of the fateful image. So he dropped behind",
  "Diomedes and drew his sword. But the moon shone full ; and",
  "as he raised his arm to strike, the flash of the blade in the",
  "moonlight caught the eye of the wary Diomedes. He faced",
  "have been told in the Little Iliad (Hesychius, s.v. Διομήδειος",
  "ἀνάγκη). According to one account, Diomedes and Ulysses",
];
// odysseywithengli02homeuoft, scan page 358: Greek read as Latin letters,
// and an English note.
const ODYSSEY_NOISE = [
  "HOMER",
  "axpotatov Sé map ovdov évaTtabéos weyapoto",
  "Av 000s és. Aavpny, cavides S Eyov eb apapviar.",
  'tiv & "Oduceds dpalerOar avaryer Stov tbpopBov',
  "tois & ’Ayérews peTéerTrev, Eros TaVTETaL TLPAVTKOY",
  "Kat eltrot Naotat, Bon 8 @KicTa yévorTo;",
  "TO KE TAY’ OUTOS avip vov baTaTa ToEdTCaLTO.",
  "Tov & abte mpocéertte MedavOi0s, aitonXos aiyau:",
  "avrAns Kara Ovpetpa Kal apyaréov oToua AavpNs",
  "GXW aye’, duty TevYE eveiKw OwpnyOjvat",
  "Tevxea KaTOécOnv Oduceds cal daidsupos vids.",
  "“Os eirra@v avéBaive MedravO10s, aitroros aiyar,",
  "évOev d@dexa pev odke é£eNe, Tocca Oé Sovpa",
];
const ODYSSEY_NOTE = [
  "1 The dpc00dpn appears to have been a door, in the inner-",
  "most part of the hall; higher in level than the floor of the",
  "great hall itself (hence the name ‘‘raised-door”), and",
];

const page = (...parts: string[][]): string => parts.flat().join("\n");

test("a line gets the language most of its words show", () => {
  const la = ["en", "la"];
  assert.equal(
    lineLanguage("multa gemens casuque animum concussus amici :", la),
    "la",
  );
  assert.equal(
    lineLanguage("qualis in Eurotae ripis aut per iuga Cynthi", la),
    "la",
  );
  assert.equal(
    lineLanguage("swans scream among the clamorous pools. “Nay,", la),
    "en",
  );
  // Latin names in an English line do not make it Latin.
  assert.equal(
    lineLanguage(
      "Tucca that the hook closes with this verse, Virgil himself having",
      la,
    ),
    "en",
  );
  assert.equal(
    lineLanguage("Thapsus, and the Tempe of Helorus, and where Eryx lies", la),
    "en",
  );
  // A critical note to the Latin text is Latin.
  assert.equal(
    lineLanguage(
      "313. quaerentur Dm?: quaeruntur J/m?: querentur (ike queruntur A,",
      la,
    ),
    "la",
  );
  // A heading, a number, a word alone: nothing.
  assert.equal(lineLanguage("VIRGIL", la), null);
  assert.equal(lineLanguage("870", la), null);
  assert.equal(lineLanguage("", la), null);
  const grc = ["en", "grc"];
  assert.equal(
    lineLanguage("14 στερον δὲ ἐπινοεῖ δουρείου ἵππου κατασκευὴν", grc),
    "grc",
  );
  // An English line that quotes two Greek words stays English.
  assert.equal(
    lineLanguage(
      "have been told in the Little Iliad (Hesychius, s.v. Διομήδειος",
      grc,
    ),
    "en",
  );
  // Greek read as Latin letters is nothing, also with a "w" in it.
  assert.equal(
    lineLanguage("GXW aye’, duty TevYE eveiKw OwpnyOjvat", grc),
    null,
  );
  assert.equal(
    lineLanguage("axpotatov Sé map ovdov évaTtabéos weyapoto", grc),
    null,
  );
});

test("line shares are counted in letters", () => {
  const shares = lineShares(page(VIRGIL_LATIN, VIRGIL_NOTE), ["en", "la"]);
  assert.ok(shares.letters > 250);
  assert.ok((shares.share["la"] ?? 0) > 0.4);
  assert.ok((shares.share["en"] ?? 0) > 0.3);
  assert.deepEqual(lineShares("12\n\n870", ["en", "la"]), {
    letters: 0,
    share: {},
  });
});

test("the opening language is that of the first lines that have one", () => {
  assert.equal(
    openingLanguage(page(VIRGIL_LATIN, VIRGIL_NOTE), ["en", "la"]),
    "la",
  );
  assert.equal(openingLanguage(page(FASTI_ENGLISH), ["en", "la"]), "en");
  assert.equal(
    openingLanguage(page(APOLLODORUS_GREEK, APOLLODORUS_NOTE), ["en", "grc"]),
    "grc",
  );
  // Greek read as Latin letters has no language, so the note opens the page.
  assert.equal(
    openingLanguage(page(ODYSSEY_NOISE, ODYSSEY_NOTE), ["en", "grc"]),
    "en",
  );
  assert.equal(openingLanguage("VIRGIL\n\n504", ["en", "la"]), null);
});

test("by lines: Latin and English pages of a two-language volume", () => {
  const candidates = ["en", "la"];
  assert.equal(
    detectLanguageByLines(page(VIRGIL_LATIN_LONG), candidates),
    "la",
  );
  assert.equal(detectLanguageByLines(page(VIRGIL_ENGLISH), candidates), "en");
  // The page rule calls this short Latin page with an English note English;
  // by lines it is not.
  const short = page(VIRGIL_LATIN, VIRGIL_NOTE, ["", "504"]);
  assert.equal(detectLanguage(short, candidates), "en");
  assert.equal(detectLanguageByLines(short, candidates), "mixed");
  // A Latin page with one note in English below it stays Latin.
  assert.equal(
    detectLanguageByLines(
      page(VIRGIL_LATIN_LONG, VIRGIL_LATIN, VIRGIL_NOTE.slice(0, 1)),
      candidates,
    ),
    "la",
  );
  // A translation page with critical notes in Latin below it is English,
  // although the notes are a real part of the page.
  assert.ok(
    (lineShares(page(FASTI_ENGLISH), candidates).share["la"] ?? 0) >= 0.15,
  );
  assert.equal(detectLanguageByLines(page(FASTI_ENGLISH), candidates), "en");
});

test("by lines: a page that opens with Greek is never English", () => {
  const candidates = ["en", "grc"];
  const text = page(APOLLODORUS_GREEK, APOLLODORUS_NOTE);
  const shares = lineShares(text, candidates);
  assert.ok((shares.share["grc"] ?? 0) < 0.15);
  assert.ok((shares.share["en"] ?? 0) > 0.8);
  assert.equal(detectLanguageByLines(text, candidates), "mixed");
  // The same note without the Greek lines above it is English.
  assert.equal(
    detectLanguageByLines(page(["THE LIBRARY"], APOLLODORUS_NOTE), candidates),
    "en",
  );
  assert.equal(
    detectLanguageByLines(page(APOLLODORUS_GREEK), candidates),
    "grc",
  );
});

test("by lines: Greek read as Latin letters stays undetermined", () => {
  const candidates = ["en", "grc"];
  assert.equal(detectLanguageByLines(page(ODYSSEY_NOISE), candidates), "und");
  assert.equal(
    detectLanguageByLines(page(ODYSSEY_NOISE, ODYSSEY_NOTE), candidates),
    "und",
  );
});

test("by lines: short pages, single-language volumes, wrong candidates", () => {
  assert.equal(detectLanguageByLines("BOOK VI", ["en", "la"]), "und");
  assert.equal(detectLanguageByLines("", ["en"]), "und");
  assert.equal(detectLanguageByLines(page(VIRGIL_LATIN_LONG), ["en"]), "en");
  assert.throws(() => detectLanguageByLines("x", []), /at least one candidate/);
  assert.throws(
    () => detectLanguageByLines("x", ["en", "xx"]),
    /cannot be detected/,
  );
});
