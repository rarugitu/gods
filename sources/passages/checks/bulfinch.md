# `bulfinch`: sample check

T. Bulfinch, *The Age of Fable*, third edition (volume `bulfinch`). Checked on 2026-12-23.

## Scheme

Chapter and printed page: `3 p. 40`. Set to `confirmed` in `schemes.json` on 2026-12-23. No work id or name was changed.

- The book has 41 numbered chapters ("CHAPTER I." to "CHAPTER XLI."). Every chapter opens at the top of a page of its own, below the running head and, in many chapters, a picture with its caption. So a printed page belongs to exactly one chapter, and the page before a heading ends the chapter before.
- All 41 headings are in the stored text. Their numerals are misread in places ("IY", "Y", "XT", "X X 5 I V"); the build counts the chapters by their place and reports the three numerals it cannot read (chapters 15, 34, 37).
- The printed page of each chapter opening agrees with the book's own table of contents (scan pages 17–19): I 11, II 24, III 34 … XL 456, XLI 466, Proverbial Expressions 477.
- The pages are numbered 11–476 for the chapters. Front and back matter can be cited as `edition-notes`: the preface (`bulfinch p. 3`–`6`), the contents (7–9), the Proverbial Expressions (477–479), the list of illustrative passages (481–482) and the index of names (483–488).

## How the volume is indexed

Built from the stored text: layout `books` (a chapter is a "book" of the layout, so the parts are `book-1` … `book-41`, titled "Chapter 1" … "Chapter 41"), separator `heading-top` (new, `tools/lib/passages-modes/separator-heading-top.ts`), numbering `printed-page`. No overrides.

- Printed numbers: three runs, each confirmed by the heads of the pages. Scan pages 13–173 carry 3–163, 176–329 carry 164–317, 332–502 carry 318–488. The two gaps are leaves that the scan record leaves out (scan pages 174–175 and 330–331; `FETCH-METHOD.md` looked at 174: a rejected shot). The printed numbers run on across both gaps, so no page of text is missing.
- Nothing is estimated or counted: every page of a chapter has its printed number.

## Samples

`node tools/sources/passages.ts sample bulfinch --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 600) and looked at. "Right" means: the image shows the printed page number of the address, and the page belongs to the chapter of the address (its text continues the chapter whose heading stands on the scan page named in the note).

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 3 p. 45 | bulfinch | 55 | 45 | right | head "STORIES OF GODS AND HEROES. 45"; the end of Cephalus and Procris, the last story of chapter III (heading on scan page 44) |
| 24 p. 259 | bulfinch | 271 | 259 | right | head "… 259"; "ARISTÆUS, THE BEE-KEEPER", a story of chapter XXIV (scan page 266) |
| 33 p. 370 | bulfinch | 384 | 370 | right | head "370 …"; Æneas at the court of Latinus; chapter XXXIII opens on the page before |
| 6 p. 73 | bulfinch | 83 | 73 | right | head "… 73"; "BAUCIS AND PHILEMON", chapter VI (scan page 79) |
| 40 p. 460 | bulfinch | 474 | 460 | right | head "460 …"; "THE FUNERAL OF BALDUR", chapter XL (scan page 470) |
| 2 p. 24 | bulfinch | 34 | 24 | right | head "24 …"; picture "Deucalion and Pyrrha", then "CHAPTER II. PROMETHEUS AND PANDORA." |
| 26 p. 287 | bulfinch | 299 | 287 | right | head "… 287"; the last, short page of chapter XXVI (Acis and Galatea); chapter XXVII opens on scan page 300 |
| 37 p. 432 | bulfinch | 446 | 432 | right | head "432 …"; "BUDDHA.", chapter XXXVII (scan page 437) |
| 17 p. 180 | bulfinch | 192 | 180 | right | head "180 …"; picture "Medea and Jason", then "CHAPTER XVII. THE GOLDEN FLEECE — MEDEA." |
| 23 p. 250 | bulfinch | 262 | 250 | right | head "250 …"; the Seven against Thebes (Eriphyle, Evadne, Tiresias), chapter XXIII (scan page 255) |

10 of 10 right.

The line "page opens: …" that the `sample` command prints beside each sample agrees with the ten page images.

## Build

The scan pages of the Internet Archive volumes are numbered from 1 and skip the leaves the scan record leaves out (`bulfinch`: 504 stored pages with indexes 1–508, no leaves 174–175 and 330–331). When this index was first made the core refused such a volume, and the file was written by the same `buildIndex` called on the pages with the missing leaves filled in as empty pages. The core does that itself since: `node tools/sources/passages.ts build bulfinch`, run again on 2026-12-23, wrote the same file byte for byte, `verify` rebuilds it unchanged, and `sample bulfinch --seed 20261223` draws the same ten samples.

## What the next person should know

- The title page reads "Third edition. Boston: published by Bazin & Ellsworth" and has no year; 1855 is the year of the copyright entry on its back.
- Bulfinch writes the Roman names for the Greek gods throughout (Jupiter, Juno, Minerva).
- The pictures are printed on the text pages, above chapter headings and inside chapters; their captions are in the stored text as short lines ("Deucalion and Pyrrha.").
- Verse quotations from English poets fill parts of many pages. They are Bulfinch's illustrations, not his sources.
- The index of names at the end (scan pages 497–502) gives the printed page of each name and can be used to find a passage.
