# `smith`: sample check

W. Smith (ed.), *Dictionary of Greek and Roman Biography and Mythology*, three volumes, Boston: Little, Brown, and Company, 1870 (title pages of volumes I and III, stored text; volumes `smith-1`, `smith-2`, `smith-3`). Checked on 2026-12-23.

## Scheme

The headword of the entry: `Zeus`. Set to `confirmed` in `schemes.json` on 2026-12-23. No work id or name was changed.

What the pages show (page images of `smith-1` 24, 87, 227, 435; `smith-2` 514, 638, 672, 1060, 1155; `smith-3` 505, 1207, 1261, 1334):

- **Headwords.** An entry opens with its headword in capitals, indented, with the stress marked by an apostrophe after the stressed vowel: "DEME'TER", "A'RTEMIS", "MERCU'RIUS"; short names carry no mark ("ZEUS", "HERA", "MARS", "JUNO"). The Greek form follows in brackets. An address writes the headword without the stress mark, with a capital first letter: `Demeter`, `Acca Laurentia`, `Pomponia Gens`. Of two forms joined by "or" or "and" the first is the headword: "HADES or PLUTON" is `Hades`, "JANUS and JANA" is `Janus`, "ACCA LAURE'NTIA or LARE'NTIA" is `Acca Laurentia`.
- **Persons who share a headword.** Inside one article they are numbered "1.", "2." … ("ANTI'STIUS. 1. Sex. Antistius, tribune of the plebs … 7. T. Antistius"), and the dictionary refers to them that way ("[Antistius, No. 6]"). Further articles under the same headword follow one another, each with the headword again ("ANTI'STIUS, the name of the physician …", "ANTI'STIUS, a writer of Greek epigrams"), kings with a numeral ("AGESILA'US I.", "AGESILA'US II."), Romans often with the praenomen in front ("L. A'CCIUS", "SP. A'NTIUS") or the cognomen behind as a cross-reference ("ANTI'STIUS SOSIA'NUS. [Sosianus.]"). The number is not part of the address (the address grammar has no digits in a headword): an address names every page under the headword. Where one person of several is meant, the citation has to say so in words.
- **Initials.** An article ends with the initials of its writer in square brackets at the right edge: "[L. S.]", "[W. R.]", "[C. P. M.]". The "List of Writers" at the front of each volume resolves them (L. S. is Leonhard Schmitz, Ph.D., F.R.S.E., Rector of the High School of Edinburgh; stored text of `smith-1` scan pages 11–12); "The Articles which have no initials attached to them are written by the Editor." The initials are not part of the address; they are what an entry's attribution needs.
- **Volumes.** The volumes follow the alphabet: I from Abaeus to Dysponteus, II from Earinus to Nyx, III from O to Zygia. I and J are filed as one letter (… Iamblichus, Janus, Iasus, Javolenus, Icarius …), U and V as one (… Valens, Ucalegon, Veianius, Ulpianus, Vocula, Urbica, Vulso …). The headword therefore names the volume, and the resolver finds it in whichever volume's index holds it.
- **Pages.** Two columns to the page; each column has a running head of its own, which names the last entry that opens in the column (or the entry that runs through it). The page number stands at the outer corner. Printed page = scan page − 18 in volume I, − 14 in volume II, − 12 in volume III.

## How the volumes are indexed

Built from the stored text with the new layout `dictionary-heads` (`tools/lib/passages-modes/layout-dictionary-heads.ts`). Each volume has one part `dictionary` with `entries` (headword → the scan pages the entry stands on) and `"partial": true`.

- The recognised text misreads capitals often ("ACIIMET", "MPIRCU'RIUS"), so one reading of a headword is not trusted. A headword is in the index if (a) the profile asks for it and a line opens with exactly that headword where the running heads around allow it by the alphabet, or (b) a line opens with a headword and a running head of the same page reads the same: two readings that agree. That gives 755 headwords in volume I, 788 in II, 833 in III (2,376), of several thousand entries per volume. **An entry that is not in the index may well be in the book**; `check` says so ("lists only some entries").
- The profiles ask for the gods below and for Bacchus, Cronus, Liber, Orcus, Pluton. To add an entry, add its headword to `entries` in the profile of its volume and rebuild; the build stops if no line opens with it.
- The pages of an entry: every page on which a line opens with the headword, the pages beside those whose head names it, and the page after one whose last entry it is when that page starts with text of no entry opening on it. For the 27 articles of the table below the last page was checked against the page that holds the closing initials, in the stored text: all agree.
- Running heads were read on 1,090 of 1,093 pages in volume I, 1,215 of 1,219 in II, 1,332 of 1,334 in III (the build report lists the others).
- Overrides: `smith-2` scan page 1060 (the opening of Mercurius, recognised as "MPIRCU'RIUS"; seen on the page image); `smith-3` scan page 13 (carries no printed number; see below).
- The index has no place for the alphabetical range of each page. The ranges are what the layout reads from the heads, and with them any headword could be placed on a page or two without being listed; that needs a field in the index and a lookup in the core (for the coordinator: for instance `heads: [[scan page, left, right], …]` on the part). Until then only listed headwords resolve.
- `node tools/sources/passages.ts build smith-1` (and `smith-2`, `smith-3`) writes these indexes, and `verify` rebuilds them unchanged (run on 2026-12-23).

Named parts: half title and title page (scan pages 7–9 of each volume), List of Writers (11–12), Preface (`smith-1` 13–16, printed vii–x), List of Coins (`smith-1` 17–18, `smith-2` 13–14, `smith-3` 13), in volume III the List of Tables (1348, printed 1336) and the tables (1349–1418, printed 1337–1406: chronological tables of Greek and Roman history, genealogical tables listed, parallel years, Athenian archons, lists of kings), publisher's advertisements at the end of volumes I and III.

## The entries of the 28 gods

Found in the stored text (opening line, running heads, closing initials). The page images of four were looked at (marked "seen"); the others rest on the stored text. "Col." is the column in which the entry opens.

| God | Headword as printed | Volume | Scan pages | Printed pages | Col. | Initials |
| --- | --- | --- | --- | --- | --- | --- |
| Zeus | ZEUS | III (`smith-3`) | 1334–1336 | 1322–1324 | 1 | L. S. (seen) |
| Hera | HERA | II (`smith-2`) | 399–400 | 385–386 | 1 | L. S. |
| Poseidon | POSEIDON | III | 517–519 | 505–507 | 2 | L. S. |
| Demeter | DEME'TER | I (`smith-1`) | 977–979 | 959–961 | 2 | L. S. |
| Athena | ATHE'NA | I | 415–418 | 397–400 | 2 | L. S. |
| Apollo | APOLLO | I | 248–250 | 230–232 | 1 | L. S. |
| Artemis | A'RTEMIS | I | 393–394 | 375–376 | 1 | L. S. |
| Ares | ARES | I | 294 | 276 | 1 | L. S. |
| Aphrodite | APHRODI'TE | I | 246–247 | 228–229 | 1 | L. S. |
| Hephaestus | HEPHAESTUS | II | 397–399 | 383–385 | 2 | L. S. |
| Hermes | HERMES | II | 425–427 | 411–413 | 2 | L. S. |
| Dionysus | DIONY'SUS | I | 1064–1067 | 1046–1049 | 1 | L. S. |
| Hades | HADES or PLUTON | II | 332–333 | 318–319 | 2 | L. S. |
| Hestia | HE'STIA | II | 458–459 | 444–445 | 2 | L. S. |
| Jupiter | JU'PITER ("or perhaps more correctly, JUPPITER") | II | 673–674 | 659–660 | 1 | L. S. |
| Juno | JUNO | II | 672–673 | 658–659 | 2 | L. S. (seen) |
| Neptunus | NEPTU'NUS | II | 1173 | 1159 | 2 | L. S. |
| Ceres | CERES. [Demeter.] | I | 691 | 673 | 1 | none: a cross-reference to Demeter, no article |
| Minerva | MINERVA | II | 1104 | 1090 | 1 | L. S. |
| Apollo (Roman) | no entry of its own: APOLLO, as above | I | 248–250 | 230–232 | 1 | L. S. |
| Diana | DIA'NA | I | 1018 | 1000 | 1 | L. S. |
| Mars | MARS | II | 975–976 | 961–962 | 2 | L. S. |
| Venus | VENUS | III | 1251–1252 | 1239–1240 | 2 | L. S. |
| Vulcanus | VULCA'NUS | III | 1297 | 1285 | 1 | L. S. |
| Mercurius | MERCU'RIUS | II | 1060 | 1046 | 2 | L. S. (seen) |
| Vesta | VESTA | III | 1261 | 1249 | 1 | L. S. (seen) |
| Janus | JANUS and JANA | II | 564–566 | 550–552 | 2 | L. S. |
| Saturnus | SATURNUS | III | 738–739 | 726–727 | 2 | L. S. |

Notes on the table:

- `Hermes` resolves to scan pages 425–429: after the god's article two more open under the same headword on scan page 427 ("HERMES, a Greek rhetorician", "HERMES and HERMES TRISMEGISTUS"), and the last runs to 429.
- The Greek gods stand under their Greek names and the Roman ones under the Latin names; the articles keep them apart on purpose ("we shall endeavour here to treat of the Roman Juno exclusively", scan page 672). Also in the index: `Pluton` ("PLUTON, the giver of wealth", `smith-3` 444), `Orcus` and `Bacchus` (cross-references: "[Hades.]", "[Dionysus.]"), `Liber` (`smith-2` 790–791), `Cronus` (`smith-1` 916). The headword is "ATHENA", not "Athene"; "HERA", not "Here"; "PALLAS" is a separate short article (a surname of Athena, `smith-3` 112).

## Samples

The `sample` command draws only from parts with `spans`, so it has nothing to draw from here ("no volume of smith is indexed"). The draw was made by hand, in a way that can be repeated: the rows are the headwords of `smith-1`, `smith-2`, `smith-3` in that order, each volume's in the order of its index file (2,376 rows); the generator is `seededRandom(20261223)` of `tools/lib/passages-build.ts`; ten times, a row is drawn (`floor(r() × rows)`, a row drawn before is skipped) and then one of its pages (`floor(r() × pages)`). The image of that scan page was fetched with `tools/sources/page-image.ts` (width 900) and looked at. "Right" means: the entry stands on that page (it opens there, or its text runs on there), and the page prints that number.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| Antistius | smith-1 | 227 | 209 | right | "ANTI'STIUS. 1. Sex. Antistius …" opens in column 1 (persons 1–7); two more articles ANTI'STIUS in column 2; heads "ANTISTIUS." / "ANTONIA. 209" |
| Agesander | smith-1 | 87 | 69 | right | the end of the article (the Laocoon group, "[C. P. M.]") at the top of column 1, before "AGESA'NDRIDAS"; it opens on scan page 86 |
| Junia | smith-2 | 672 | 658 | right | the end of JUNIA at the top of column 1, then "JU'NIA CALVI'NA. [Calvina.]", "JU'NIA SILA'NA", "JU'NIA TORQUA'TA", "JU'NIA GENS"; "JUNO." opens in column 2 |
| Pomponia Gens | smith-3 | 505 | 493 | right | "POMPO'NIA GENS, plebeian." in column 1; head "POMPONIA GENS." |
| Isaeus | smith-2 | 638 | 624 | right | "ISAEUS (Ἰσαῖος). 1. One of the ten Attic orators" opens in column 2 and runs off the page |
| Holmus | smith-2 | 514 | 500 | right | the last four lines of the article at the top of column 1 ("founded the town of Holmones or Halmones … [L. S.]"); it opens on scan page 513 |
| Tymnes | smith-3 | 1207 | 1195 | right | "TYMNES (Τύμνης), an epigrammatic poet" at the foot of column 1, ends at the top of column 2 "[P. S.]" |
| Atymnius | smith-1 | 435 | 417 | right | "ATY'MNIUS … a son of Zeus and Cassiopeia" at the foot of column 1, ends at the top of column 2 "[L. S.]" |
| Acca Laurentia | smith-1 | 24 | 6 | right | "ACCA LAURE'NTIA or LARE'NTIA, a mythical woman" in column 1, ends at the top of column 2 "[L. S.]" |
| Narses | smith-2 | 1155 | 1141 | right | column 1 and the top of column 2 are the end of the article ("[W. P.]"); it opens on scan page 1153; head "NARSES." |

10 of 10 right.

Also looked at: `smith-2` 1060 (Mercurius, for the override), `smith-3` 1334 (Zeus) and 1261 (Vesta), `smith-3` 13 (the first page of the list of coins).

## Notes for the writers

- **Printed page 1 of volume III is not in the scan.** Scan page 13 of `smith-3` is the first page of the list of coins (the scan library labels it "1", wrongly); scan page 14 is printed page 2, which starts in the middle of an article (first opening on it: "OBSI'DIUS"). The second page of the list of coins and printed page 1, with the first entries of the letter O, are missing. An entry that stands there cannot be cited from this scan.
- The printing is the Boston one of 1870 (Little, Brown, and Company; printed in London by Spottiswoode and Co.). The preface is in volume I only.
- Nearly all the mythological articles looked at are signed L. S. (Leonhard Schmitz); the preface says: "Care has been taken to separate the mythological articles from those of an historical character" (`smith-1` scan page 15).
- Not verified: the printed numbers of the two pages of advertisements at the end of volume III (the index gives them 1407–1408 from the scan library's labels; they are not pages of the dictionary).
