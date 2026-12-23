# `plutarch`: sample check

Plutarch's Lives, with an English translation by Bernadotte Perrin, Loeb Classical Library, volume 1 of eleven: Theseus and Romulus, Lycurgus and Numa, Solon and Publicola (`plutarch-1`; the prefatory note is dated February 1914). Checked on 2026-12-23.

## Scheme

Life, chapter and section of the Greek text: `romulus 2.3`, `numa 10.5`. Set to `confirmed` in `schemes.json` on 2026-12-23.

**Two works were added to the scheme**, so that the comparisons can be cited: `theseus-romulus` ("Comparison of Theseus and Romulus", "Porównanie Tezeusza z Romulusem") and `lycurgus-numa` ("Comparison of Lycurgus and Numa", "Porównanie Likurga z Numą"). The ids and English names of `romulus` and `numa` are unchanged. The Polish names of the two comparisons are mine, not taken from a Polish edition. `content/data/sources.yaml` does not have the two works yet, so `tests/unit/review-data.test.ts` fails until they are added there.

The three open questions are answered:

- **The heads of the Life of Numa** have the same form as those of Romulus: "NUMA, x. 2–6", "NUMA, iv. 6–v. 1".
- **The comparisons are works of their own.** Each follows its pair of Lives under its own title ("COMPARISON OF THESEUS AND ROMULUS", Greek "ΘΗΣΕΩΣ ΚΑΙ ΡΩΜΥΛΟΥ ΣΥΓΚΡΙΣΙΣ"), numbers its chapters from I and has its own running head ("THESEUS AND ROMULUS, iv. 1–v. 2", "LYCURGUS AND NUMA, ii. 3–6"). The table of contents lists them as separate entries. They cannot be addressed as chapters of a Life, so each is a work: `theseus-romulus 4.1`, `lycurgus-numa 2.6`.
- **What else the volume holds:** Theseus, Lycurgus, Solon, Publicola and the Comparison of Solon and Publicola. They are not listed sources; the index names them as parts of kind `other`, so their pages resolve to nothing.

What the pages show:

- Greek on the left page of every opening (even scan pages), English on the right (odd scan pages).
- A chapter opens with its roman numeral in the text of both pages ("XXIV. Ἐκ τούτου λοιμὸς ἐμπίπτει", "XXIV. After this, a plague fell upon the land"), at the start of a paragraph.
- The sections are numbered in the left margin of the Greek page only, beside the line in which the section begins. Section 1 has no number. The English page has no section numbers.
- The running head of the English page names the chapters and sections of the opening. The head of the Greek page is "PLUTARCH'S LIVES". The first page of a Life has its title in place of a head.
- The Greek page has a second series of numbers in its right, inner margin (18, 32, 33 in Romulus; 60, 67, 69, 70, 75 in Numa on the pages looked at). They are not sections and addresses do not use them: the introduction (scan pages 20–21) says they are the pages of the Paris edition of 1624, "given on the inner margin of the text of the present edition".
- The sections are those of Bekker's Tauchnitz text, which "has a convenient division of the chapters into sections, which has been adopted in the present text" (introduction, scan page 21).
- Romulus has 29 chapters (last head "ROMULUS, xxix. 5–7"), Numa 22 ("NUMA, xxii. 2–5", then three more sections on the next opening), the Comparison of Theseus and Romulus 6 ("vi. 5"), the Comparison of Lycurgus and Numa 4 ("iv. 8").
- Numa ends on the opening where the next comparison begins (scan pages 406 and 407): the end of Numa 22.5 and sections 6 and 7, a rule, then the title and chapter I of the comparison. The head of that English page names only the comparison ("LYCURGUS AND NUMA, i. 1"). Both pages belong to both works.

## How the volume is indexed

Built from the stored text with the layout `latin-loeb-prose` (described at the top of `tools/lib/passages-modes/layout-latin-loeb-prose.ts`), the same as for Livy.

- **Chapters** are read from the running heads and the text of the English pages together: a head that names two chapters says that a chapter opens inside the page; a head that starts at section 1 says that one opens the page; the numerals in the text bear the count out. The profile states the number of chapters of each work (29, 6, 22, 4), and the build fails if it finds another number.
- **Sections** are read from the running heads. The end of one page and the start of the next state the same place, so a misread number is settled by the head beside it. The heads of this volume are badly recognised (Greek letters for roman numerals: "τι. 6-1n. 4", "χιν. 2-5"), but only the section numbers matter. Of the 105 English pages, twelve are set by overrides from their images: eight whose head was misread beyond repair, one that holds three chapters (scan page 191), the two title pages of the Lives, and the last page of Numa. No English page is estimated.
- **The Greek side** takes the range of the English page it faces (the scan page after it). The section numbers of the Greek pages are too poorly recognised to check this over the whole volume, as was done for Livy. So every Greek page is marked `estimated`, off by at most one section (`facingError` 1), except scan page 406, which is set by an override. On all 19 openings that were looked at (below), every section number in the Greek margin lies inside the range of the English head.
- Printed page numbers: scan pages 5–23 carry i–xix (set by an override: no head carries the number), scan pages 25–608 carry 1–584, and the publisher's list (609–616) has a run of its own, 1–8, which was not looked at.
- What else the volume holds, indexed as parts so that `edition-notes` can cite it: the prefatory note (scan pages 11–12), the two lists of the order of the Lives (13–14), the introduction (15–23) and "A Partial Dictionary of Proper Names" (601–606). Theseus (26–111), Lycurgus (228–327), Solon, Publicola and their comparison (428–599) and the publisher's list are parts of kind `other`.

### Overrides

All written after looking at the page image; each says what was seen.

- Scan pages 139, 157, 173, 181 (Romulus) and 357, 361, 391, 393 (Numa): the head as the page prints it.
- Scan page 191: the head "ROMULUS, xxiii. 6–xxv. 1"; the short chapter 24 lies wholly inside the page.
- Scan pages 115 and 331: the first pages of the two Lives (1.1–4 and 1.1–3), from the margin numbers of the Greek pages they face.
- Scan pages 406 and 407: the end of Numa (22.5–7) and, on the Greek page, the start of the comparison (1.1).
- Scan pages 5–23: the roman page numbers of the front matter (viii seen on scan page 12, xviii on 22).

## Samples

`node tools/sources/passages.ts sample plutarch --seed 20261223`, ten samples: two in Romulus, three in Numa, three in the Comparison of Theseus and Romulus, two in the Comparison of Lycurgus and Numa. All fell on English pages. For each, the image of the English page and of the Greek page it faces was fetched with `tools/sources/page-image.ts` and looked at. "Right" means: the printed page number is the one the index gives; the head of the English page names the chapter and a range that holds the section; the Greek page carries the section of the address at its margin number (or opens the chapter, for section 1); and the English page holds the translation of that place.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| romulus 28.4 | plutarch-1 | 203 | 179 | right | head "ROMULUS, xxviii. 1–4"; Greek 202 has 2, 3, 4 in the margin, 4 beside "Ἔοικε μὲν οὖν ταῦτα τοῖς ὑφ' Ἑλλήνων"; English "Now this is like the fables which the Greeks tell about Aristeas of Proconnesus" |
| numa 10.5 | plutarch-1 | 367 | 343 | right | head "NUMA, x. 2–6"; Greek 366 has 3, 4, 5, 6, with 5 beside "καλεῖται δὲ χῶμα διαλέκτῳ τῇ Λατίνων"; English "the Latin word for it is 'agger.'" |
| lycurgus-numa 1.2 | plutarch-1 | 409 | 385 | right | head "LYCURGUS AND NUMA, i. 1–4"; Greek 408 has 2, 3, 4, with 2 beside "παράδοσις. ὁ μὲν γὰρ οὐκ αἰτῶν ἔλαβεν"; English "One got it without asking for it, the other had it and gave it up." |
| theseus-romulus 4.1 | plutarch-1 | 219 | 195 | right | head "THESEUS AND ROMULUS, iv. 1–v. 2"; both pages open with the chapter: "IV. Ἐκείνῳ δὲ πρῶτον μὲν ὑπάρχει μέγα", "IV. But Romulus has, in the first place, this great superiority" |
| lycurgus-numa 2.6 | plutarch-1 | 413 | 389 | right | head "LYCURGUS AND NUMA, ii. 3–6"; Greek 412 has 3, 4, 5, 6, with 6 beside its third line from the foot, "σχούσας. ὁ δὲ τῆς γῆς ἀναδασμὸς"; English "But as regards the redistribution of the land"; the section runs on to the next opening |
| romulus 1.2 | plutarch-1 | 115 | 91 | right | first page of the Life, title "ROMULUS" and no head; Greek 114 has 2 beside "οὕτως ὀνομάσαι τὴν πόλιν, οἱ δὲ Τροίας"; English "Others say that at the taking of Troy some of its people escaped" |
| numa 20.7 | plutarch-1 | 399 | 375 | right | head "NUMA, xx. 4–7"; Greek 398 has 4, 5, 6, 7, with 7 beside "γενόμενος ἐτόλμησεν ἀφεῖναι περὶ πολιτείας"; English "that human ills would only then cease and disappear"; the section runs on to the next opening |
| theseus-romulus 6.4 | plutarch-1 | 223 | 199 | right | head "THESEUS AND ROMULUS, vi. 2–5"; Greek 222 has 3, 4, 5, with 4 beside "τος, ἀπαιδίαν αἰτιασάμενος. τῷ δὲ τοσούτῳ"; English "And the immediate results of his act, as well as the long lapse of time, witness in favour of Romulus." |
| theseus-romulus 1.1 | plutarch-1 | 213 | 189 | right | first page of the comparison: title, then "I. Ἃ μὲν οὖν ἄξια μνήμης" / "I. Such, then, are the memorable things about Romulus and Theseus"; head "THESEUS AND ROMULUS, i. 1–3" |
| numa 14.3 | plutarch-1 | 381 | 357 | right | head "NUMA, xiv. 2–5"; Greek 380 has 3, 4, 5, with 3 beside "Ἦν δὲ καὶ τῶν ἄλλων παραγγελμάτων αὐτοῦ"; English "Many of his other precepts also resembled those of the Pythagoreans." |

10 of 10 right. When the samples were first drawn, `romulus 1.2` was marked estimated (the title page has no head); the pages were looked at, the override for scan page 115 was written, and the same seed then gave the same ten addresses with all ten exact.

### Spot checks of the estimated side

Every Greek page is estimated (off by at most a section). Besides the ten openings of the samples, nine more were looked at, Greek and English page together: scan pages 130/131 (Romulus 7.2–6), 160/161 (16.3–6), 186/187 (22.3–23.2), 190/191 (23.6–25.1), 330/331 (Numa 1.1–3), 338/339 (3.3–6), 344/345 (4.6–5.1), 376/377 (13.3–6) and 406/407 (the end of Numa). On each the numbers in the Greek margin and the chapter numerals lie inside the range that the English head names, and the two pages begin and end within a few words of each other. No Greek page was found to be off.

The heads of the last pages were also looked at: scan pages 211, 225, 405 and 425.

## What the next person should know

- A section that crosses a page turn is on two pages; `resolve` gives both.
- The English page has no section numbers. To find a section in the English, find it by its margin number on the Greek page and read across.
- Numa 22.5–7 and the first section of the Comparison of Lycurgus and Numa share scan pages 406 and 407.
- The comparisons are Plutarch's own, not the translator's. Not every pair has one: in the stored text of the list of the order of the Lives (scan page 13) "Comparison." stands under most pairs and under some it does not (Themistocles and Camillus in volume II, for one); that page was not looked at as an image.
- This edition does not print the Lives in the traditional order: scan pages 13 and 14 give both orders. Volume 1 holds the first three pairs of either order.
- The Greek text follows the agreement of the Sintenis (Teubner) and Bekker (Tauchnitz) texts, and the notes at the foot of the Greek page mark where the editor leaves them (prefatory note, scan page 11). It can be cited from this volume as the source `originals`. The stored Greek text is poorly recognised: check a quotation against the page image.
- The footnotes of the English page are the translator's: cross-references ("Cf. Livy, i. 10."), dates ("390 B.C.") and glosses. They are not Plutarch's.
- "A Partial Dictionary of Proper Names" at the end glosses names in a line or two and cites printed pages of this volume; it can be cited as `plutarch-1 dictionary`.
