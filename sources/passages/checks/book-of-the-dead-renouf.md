# `book-of-the-dead-renouf`: sample check

P. Le Page Renouf and É. Naville, *The Egyptian Book of the Dead*, 1904 (volume `book-of-the-dead-renouf`). Checked on 2026-12-25.

## Scheme

Chapter and printed page: `17 p. 35`. Set to `confirmed` in `schemes.json` on 2026-12-25. The work id and names did not change; the chapter was added before the page.

- The chapters are numbered 1–186. Each has a heading, "CHAPTER XVII."; short chapters share a page, so a page can belong to two chapters or more.
- **The first page of every chapter agrees with the book's own "Index to the chapters"** (scan pages 11–21), read on the page images. The index gives no page for the chapters that only repeat another one (48, 49, 73, 111, 120, 121, 122, 129, 139); for them the page is that of the heading in the text.
- **Two translators:** chapters 1–139 are Renouf's (p. 278: "This completes Sir P. Le Page Renouf's translation"), chapters 140–186 Naville's. His introductory note stands on pp. 279–280. The index gives each chapter its translator.
- Order of print: 109, 111 to 116, then 110 (pp. 193–202), then 117.
- Versions of one chapter share its number (29 and 29B, 30A and 30B, 53A and B, 63A and B, 136A and B, 137A and B, 151, 153A and B). Chapters under one heading can each be cited: 48 and 49 (p. 103), 141 to 143 (pp. 282–287), 145 and 146 (pp. 292–296).
- The notes after each chapter are the translator's. They stand on the same pages and can be cited as `edition-notes`, as can Naville's introduction (roman pages) and his introductory note.

## How the volume is indexed

Built from the stored text: layout `norse-pieces`, numbering `norse-printed-page`, both existing modes; one block for each translator, and further blocks for the second and third chapter of a joint heading.

Overrides, each seen on the page image:

- **Pages 47 and 48 stand the wrong way round in the scan:** scan page 99 prints 48, scan page 100 prints 47. Chapter 17 is therefore made of four pieces in the profile; the address `17 p. 46–49` finds all four pages.
- Printed numbers that the recognition lost or spoiled: p. 1 (none printed), p. 314 (scan page 472), pp. 185–188 (scan pages 283–286).
- 43 plates of vignettes on unnumbered leaves between the text pages have captions in the stored text. They hold no text of the translation and no address. All of these were looked at.

## Samples

`node tools/sources/passages.ts sample book-of-the-dead-renouf --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640) and looked at. "Right" means: the image shows the printed page of the address, and the page belongs to the chapter of the address (its text continues the chapter whose heading stands on the scan page named in the note).

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 14 p. 22 | book-of-the-dead-renouf | 58 | 22 | right | head "22 BOOK OF THE DEAD."; the end of the notes to chapter 14 (heading on scan page 57), then "CHAPTER XV." |
| 105 p. 175 | book-of-the-dead-renouf | 265 | 175 | right | head "… 175"; heading "CHAPTER CV." |
| 145 p. 292 | book-of-the-dead-renouf | 436 | 292 | right | head "292 …"; the end of the notes to chapter 144, then "CHAPTERS CXLV AND CXLVI." |
| 22 p. 61 | book-of-the-dead-renouf | 121 | 61 | right | head "… 61"; the end of chapter 21, then "CHAPTER XXII." |
| 180 p. 366 | book-of-the-dead-renouf | 536 | 366 | right | head "366 …"; the hymn of chapter 180 (heading on scan page 535) |
| 10 p. 19 | book-of-the-dead-renouf | 55 | 19 | right | head "… 19"; the note to chapter 9, then "CHAPTER X." and "CHAPTER XI." |
| 116 p. 192 | book-of-the-dead-renouf | 292 | 192 | right | head "192 …"; the end of the notes to chapter 115, then "CHAPTER CXVI." |
| 168 p. 342 | book-of-the-dead-renouf | 508 | 342 | right | head "342 …"; the end of the note on chapter 168 (heading on scan page 507), then "CHAPTER CLXIX." |
| 72 p. 136 | book-of-the-dead-renouf | 210 | 136 | right | head "136 …"; the end of the notes to chapter 71, then "CHAPTER LXXII." |
| 108 p. 180 | book-of-the-dead-renouf | 270 | 180 | right | head "180 …"; the notes to chapter 108 (heading on scan page 268) |

10 of 10 right.

## What the next person should know

- **On many pages most of the text is notes.** Look at where the heading "Notes." stands before you cite a line as the Book of the Dead.
- Hieroglyphs inside the notes come out as noise in the stored text, and Greek words too.
- "The Osiris N" is the dead person whose name is to be filled in, not the god. The italic *N* is often stored as "JV" or "iV".
- The names: Sut and Sutu (Set), Thoth, Sechit (Sekhmet), Tmu, Seb, Chepera. Naville writes Set and Suti as well, and Sekhet.
- The scan leaves out some leaves, but no printed page between 1 and 376 is missing.
