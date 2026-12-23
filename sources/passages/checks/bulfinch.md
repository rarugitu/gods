# `bulfinch`: sample check

T. Bulfinch, *The Age of Fable*, first edition, Boston 1855 (volume `bulfinch`). Checked on 2026-12-23.

**The scan was replaced on 2026-12-23** (owner's decision; see `FETCH-METHOD.md`, "Scans replaced on 2026-12-23"): the first edition, whose title page prints "1855" (`ageoffableorstor00bulfiala`), stands in place of the third edition, whose title page has no year. The two have the same text on the same printed pages from the preface to the Proverbial Expressions (printed pages 3–479; compared word by word, see `FETCH-METHOD.md`): the index built from the new text gives each of the 41 chapters the same printed pages as the index it replaces. The scan pages differ, and the back matter differs: the first edition has no list of illustrative passages, and its index of names stands on printed pages 480–485. The profile was written again, and the ten samples were looked at again on the images of the new scan. What follows describes the volume as it is stored now.

## Scheme

Chapter and printed page: `3 p. 40`. Set to `confirmed` in `schemes.json` on 2026-12-23. No work id or name was changed.

- The book has 41 numbered chapters ("CHAPTER I." to "CHAPTER XLI."). Every chapter opens at the top of a page of its own, below the running head and, in many chapters, a picture with its caption. So a printed page belongs to exactly one chapter, and the page before a heading ends the chapter before.
- All 41 headings are in the stored text. Their numerals are misread in places ("I Y", "YI", "XXXYI"); the build counts the chapters by their place and reports the one heading it cannot read (chapter 10, stored as "CH APTEE X.").
- The printed page of each chapter opening agrees with the book's own table of contents (scan pages 19–21): I 11, II 24, III 34 … XL 456, XLI 466, Proverbial Expressions 477, Index 480. The first page of the contents (chapters I to XV) was read on the page image, because the stored text misreads two of its numbers ("69" for 59, "116" for 115); the other two pages were read in the stored text.
- The pages are numbered 11–476 for the chapters. Front and back matter can be cited as `edition-notes`: the preface (`bulfinch p. 3`–`6`), the contents (7–9), the Proverbial Expressions (477–479) and the index of names (480–485).

## How the volume is indexed

Built from the stored text: layout `books` (a chapter is a "book" of the layout, so the parts are `book-1` … `book-41`, titled "Chapter 1" … "Chapter 41"), separator `heading-top` (new, `tools/lib/passages-modes/separator-heading-top.ts`), numbering `printed-page`. No overrides.

- Printed numbers: one run. Scan pages 15–497 carry 3–485: the printed page plus 12 is the scan page everywhere in the book. The ten samples and the two pages of the image check (`FETCH-METHOD.md`) show it on the page images.
- Nothing is estimated or counted: every page of a chapter has its printed number.
- The parts of the profile: the frontispiece (scan page 8, an engraving without text), the title page with its back and the dedication (11–13), the preface (15–18), the contents (19–21), the Proverbial Expressions (489–491), the index of names (492–497) and an advertisement for another book of the author (499). The heading of the preface is stored as "PEEEACE."; the profile gives that spelling as the heading word of the part, so that the build still checks where the part opens. The image of scan page 15 shows "PREFACE."

## Samples

`node tools/sources/passages.ts sample bulfinch --seed 20261223`, ten samples, drawn again on the new scan: the same ten addresses as before, on other scan pages. The image of each scan page of the new scan was fetched with `tools/sources/page-image.ts` (width 640) and looked at. The scan page of a chapter heading named in a note was read in the stored text. "Right" means: the image shows the printed page number of the address, and the page belongs to the chapter of the address (its text continues the chapter whose heading stands on the scan page named in the note).

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 3 p. 45 | bulfinch | 57 | 45 | right | head "STORIES OF GODS AND HEROES. 45"; the end of Cephalus and Procris and eight lines of Moore, the last story of chapter III (heading on scan page 46) |
| 24 p. 259 | bulfinch | 271 | 259 | right | head "… 259"; "ARISTÆUS, THE BEE-KEEPER", a story of chapter XXIV (scan page 266) |
| 33 p. 370 | bulfinch | 382 | 370 | right | head "370 …"; the embassy to Latinus, Juno and Alecto; chapter XXXIII opens on the page before (scan page 381) |
| 6 p. 73 | bulfinch | 85 | 73 | right | head "… 73"; "BAUCIS AND PHILEMON", chapter VI (scan page 81) |
| 40 p. 460 | bulfinch | 472 | 460 | right | head "460 …"; "THE FUNERAL OF BALDUR", chapter XL (scan page 468) |
| 2 p. 24 | bulfinch | 36 | 24 | right | head "24 …"; picture "Deucalion and Pyrrha", then "CHAPTER II. PROMETHEUS AND PANDORA." |
| 26 p. 287 | bulfinch | 299 | 287 | right | head "… 287"; the last, short page of chapter XXVI (three lines on Galatea and the Cyclops and six lines of verse); chapter XXVII opens on scan page 300 |
| 37 p. 432 | bulfinch | 444 | 432 | right | head "432 …"; "BUDDHA.", chapter XXXVII (scan page 435) |
| 17 p. 180 | bulfinch | 192 | 180 | right | head "180 …"; picture "Medea and Jason", then "CHAPTER XVII. THE GOLDEN FLEECE — MEDEA." |
| 23 p. 250 | bulfinch | 262 | 250 | right | head "250 …"; the Seven against Thebes (Eriphyle, Evadne, Tiresias), chapter XXIII (scan page 255) |

10 of 10 right.

The line "page opens: …" that the `sample` command prints beside each sample agrees with the ten page images; for 24 p. 259 it begins with a stray "I", a mark of the recognition that is not on the page.

## Build

The scan pages of the Internet Archive volumes are numbered from 1 and skip the leaves the scan record leaves out (`bulfinch`: 504 stored pages with indexes 1–8 and 11–506; leaves 9 and 10 are tissue). `node tools/sources/passages.ts build bulfinch` wrote the index on 2026-12-23 from the new text; `verify` rebuilds it unchanged. The index was compared with the one of the scan before, chapter by chapter: the same 41 chapters with the same printed pages.

## What the next person should know

- The title page (scan page 11) reads "Boston: Sanborn, Carter, and Bazin. 1855."; its back has the copyright entry of 1855. It names no edition; the scans of later editions that were looked at print "Second edition" (1856) and "Third edition" on theirs, so this is taken as the first.
- Bulfinch writes the Roman names for the Greek gods throughout (Jupiter, Juno, Minerva).
- The pictures are printed on the text pages, above chapter headings and inside chapters; their captions are in the stored text as short lines ("Deucalion and Pyrrha.").
- Verse quotations from English poets fill parts of many pages. They are Bulfinch's illustrations, not his sources.
- The index of names at the end (scan pages 492–497) gives the printed page of each name and can be used to find a passage.
- A later edition adds a "List of Illustrative Passages" before the index (it was in the scan stored before 2026-12-23). This edition does not have it; do not cite it.
