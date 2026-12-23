# `livy`: sample check

Livy, with an English translation by B. O. Foster, Loeb Classical Library, volume 1 of fourteen: books 1 and 2 (`livy-1`, the printing of 1967). Checked on 2026-12-23.

## Scheme

Book, chapter and section of the Latin text: `history 1.4.2`; the preface by section: `preface 6`. Set to `confirmed` in `schemes.json` on 2026-12-23. No work id or name was changed. The three open questions are answered:

- **The heads of the preface carry no numbers.** Its first English page has the title, the other two the head "BOOK I". The preface has 13 sections, numbered in the margin of the Latin pages. Its last three lines stand at the top of the first pages of chapter 1 (scan pages 48 and 49), so those two pages belong to both works.
- **The section numbers are recognised on the Latin pages** (at the start of the line they stand beside), and they bear out the heads: see below. The index is built from the heads of the English pages.
- **The volume also holds book 2** (scan pages 257–479, with its summary). It is not a listed source; the index names it as one part of kind `other`, so its pages resolve to nothing.

What the pages show:

- Latin on the left page of every opening (even scan pages), English on the right (odd scan pages).
- A chapter opens with its roman numeral in the text of both pages ("XXVIII. Tum Albanus exercitus", "XXVIII. Then the Alban army"), at the start of a paragraph or inside one.
- The sections are numbered in the left margin of the Latin page only, beside the line in which the section begins; the section can begin anywhere in that line. The English page has no section numbers.
- The running head of the English page names the chapters and sections of the opening: "BOOK I. ix. 2–9", "BOOK I. xxxviii. 6–xxxix. 5". The head of the Latin page is "LIVY". Dates stand in the outer margins ("A.U.C. 82–114", "B.C. 672–640").
- The head follows the Latin page to the word: scan page 178 opens with the last word of 38.6 ("siccat,") and the head of the opening says "xxxviii. 6", though the English page beside it opens with 38.7.

## How the volume is indexed

Built from the stored text with a new layout, `latin-loeb-prose` (described at the top of `tools/lib/passages-modes/layout-latin-loeb-prose.ts`).

- **Chapters** are read from the running heads and the text of the English pages together. A head that names two chapters ("xxxviii. 6–xxxix. 5") says that a chapter opens inside the page; a head that starts at section 1 says that one opens the page. Which chapter it is follows by counting from the first, and the roman numerals in the text, taken in order, bear the count out. The profile states that the book has 60 chapters, and the build fails if it finds another number; it finds 60.
- **Sections** are read from the running heads. The end of one page and the start of the next state the same place, so a misread number ("y" for 7, "n" for 11, "S" for 5 or 8, "lo" for 10) is settled by the head beside it. Of the 101 English pages of book 1, one head could not be read (scan page 223, "LI i. 5-LMi. 4") and is set by an override. No page is estimated. Book 1 ends at 60.4 on scan page 249.
- **The Latin side** takes the range of the English page it faces (the scan page after it). This was checked against the section numbers recognised on the Latin pages: on 50 of 50 openings that lie in one chapter every number read is inside the range of the head; on the 51 openings that run over two chapters the same holds but for scan page 60, where the recognition gave "6" for a 5 (looked at). So the Latin pages are not marked estimated (`facingError` 0).
- **The preface** has no numbers in its heads. Its eight pages (scan pages 42–49) are set by overrides, from the margin numbers of the Latin pages and the text of the English pages: sections 1–4, 4–9, 9–13 and 13.
- Printed page numbers: scan pages 5–40 carry i–xxxvi (set by an override: the scan library labels only xix–xxxi), scan pages 42–487 carry 2–447.
- What else the volume holds, indexed as parts so that `edition-notes` can cite it: the translator's preface (scan pages 11–12), the introduction (13–39), the list of manuscripts (40), the summary of book 1 in Latin and English ("Libri I Periocha", 250–255) and the index of names (481–487, to both books). Book 2 (257–479) and the publisher's lists (488–502) are parts of kind `other`. The contents name two maps "At end"; the scan pages after the index that have no recognised text (489, 490, 499–501) were not looked at.

### Overrides

All written after looking at the page image; each says what was seen.

- Scan pages 42–49: the sections of the preface on each page; scan page 48 also sets the range of book 1 on it (1.1–6).
- Scan page 223: the head "BOOK I. LII. 5–LIII. 4".
- Scan pages 5–40: the roman page numbers of the front matter.

## Samples

`node tools/sources/passages.ts sample livy --seed 20261223`, ten samples: four in the preface, six in book 1. All fell on English pages. For each, the image of the English page and of the Latin page it faces was fetched with `tools/sources/page-image.ts` and looked at. "Right" means: the printed page number is the one the index gives; the Latin page carries the section of the address at its margin number; and the English page holds the translation of that section.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| preface 13 | livy-1 | 47 | 7 | right | Latin page 46 has 13 in the margin beside "tantae ordiendae rei absint; cum bonis potius ominibus"; English "With good omens rather would we begin"; the section ends on scan pages 48 and 49, which the index also gives |
| history 1.29.5 | livy-1 | 145 | 105 | right | head "BOOK I. xxviii. 10–xxix. 5"; Latin 144 has 5 beside its last line, "iam continens agmen migrantium impleverat vias, et"; English ends "And now the streets were filled with an unbroken" |
| history 1.9.5 | livy-1 | 75 | 35 | right | head "BOOK I. ix. 2–9"; Latin 74 has 5 beside "ac genus miscere. Nusquam benigne legatio audita"; English "Nowhere did the embassy obtain a friendly hearing." |
| preface 7 | livy-1 | 45 | 5 | right | Latin 44 has 7 beside "refellere in animo est. Datur haec venia antiquitati,"; English "It is the privilege of antiquity to mingle divine things with human" |
| history 1.28.6 | livy-1 | 141 | 101 | right | head "BOOK I. xxviii. 1–6"; Latin 140 has 6 beside "iniceretur. Nec ea culpa quam arguo omnium Albanorum est"; English "And yet this guilt which I am charging does not attach to all the Albans"; the section runs on to scan page 143 |
| preface 2 | livy-1 | 43 | 3 | right | first page of the preface; Latin 42 has 2 beside "nec, si sciam, dicere ausim"; English "nor if I knew would I dare to avouch it" |
| history 1.55.1 | livy-1 | 231 | 191 | right | head "BOOK I. lv. 1–6"; both pages open with the chapter: "LV. Gabiis receptis Tarquinius pacem", "LV. Having got possession of Gabii" |
| preface 1 | livy-1 | 43 | 3 | right | "PRAEFATIO: Facturusne operae pretium sim" / "PREFACE: Whether I am likely to accomplish anything worthy of the labour" |
| history 1.39.5 | livy-1 | 179 | 139 | right | head "BOOK I. xxxviii. 6–xxxix. 5"; Latin 178 has 5 beside "potuit, filiamque ei suam rex despondit. Hic quacumque de causa"; English "This great honour, for whatever cause conferred on him" |
| history 1.52.5 | livy-1 | 221 | 181 | right | head "BOOK I. li. 8–lii. 5"; Latin 220 has 5 beside its last line, "documentum. Ita renovatum foedus indictumque"; English ends "So the treaty was renewed, and the Latin" |

10 of 10 right.

No page of the volume is estimated, so there was no estimated stretch to spot-check. Besides the samples, scan pages 60 and 223 were looked at (above), and the eight pages of the preface.

## What the next person should know

- A section that crosses a page turn is on two pages; `resolve` gives both.
- The English page has no section numbers. To find a section in the English, find it by its margin number on the Latin page and read across.
- The dates in the margins ("A.U.C.", "B.C.") are the editor's, not Livy's.
- Latin spelling is the editor's: "conposito", "inluxit", "adloquitur", "exsequerentur". Quotations of the original must keep it. The stored text of this volume often gives "nee" for "nec", "quern" for "quem", "turn" for "tum": check a quotation against the page image.
- The Latin text can be cited from this volume as the source `originals` (`livy history 1.57.3`).
- The summary of book 1 ("Periocha") is not by Livy: the introduction (scan pages 21–22) calls the Periochae "a compend" of a lost Epitome, whose author "narrates briefly what seem to him the leading events in each book". The edition prints it after the book; it can be cited as `livy-1 summary-1`.
