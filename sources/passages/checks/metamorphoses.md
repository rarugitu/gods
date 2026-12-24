# `metamorphoses`: sample check

Ovid, *Metamorphoses*, with an English translation by Frank Justus Miller, Loeb Classical Library, two volumes (`metamorphoses-1`: books 1–8; `metamorphoses-2`: books 9–15). Checked on 2026-12-23.

**The scans of both volumes were replaced on 2026-12-23** (owner's decision; see `FETCH-METHOD.md`, "Scans replaced on 2026-12-23"): the 1929 printings (`ovidmetamorphose0000fran_c8d7`, `ovidmetamorphose0000fran_s4p5`) stand in place of the reprints of 1951 and 1958. Old and new are printed from the same setting: every page of the text has the scan page index it had before, and the indexes built from the new text give every one of the 452 and 414 pages of the work the same lines as the indexes they replace. The profiles and the overrides were written again from the new text and the new page images, and all ten samples were looked at again on the new images. What follows describes the volumes as they are stored now.

## Scheme

Book and line of the Latin text: `1.1–7`. Set to `confirmed` in `schemes.json` on 2026-12-23. No work id or name was changed.

- Latin on the left page of every opening (even scan pages), English prose on the right (odd scan pages). The first page of a book has the heading "LIBER III" above the Latin and "BOOK III" above the English; the other pages have the running heads "OVID" and "METAMORPHOSES BOOK III".
- The Latin page numbers every fifth line in the right margin; where a fifth line is too long the number stands beside the next line and is then no multiple of five (1.734, 9.361, 15.681).
- The English page carries no line numbers at all, neither in the margin nor at the paragraphs. Its lines are known only from the Latin page it faces.
- The numbers are those of the received text. Where Miller's edition leaves lines out, the numbers jump inside the page: in book 8 the line numbered 596 is followed by 601, 602, 609 and 610 (scan page 468 of `metamorphoses-1`), and 651 by 655 (scan page 470, where a footnote prints the lines left out: "The following lines are omitted by Ehwald"). An address inside such a gap resolves to the page where the gap is; the line is not on it.
- A line that is split between two speakers is printed as two half-lines, the second indented. Where the page turns between them (6.619, scan pages 350 and 352 of `metamorphoses-1`), the line is given to the page where it begins.

## How the volumes are indexed

Built from the stored text: layout `books`, separator `heading-top` (heading word "LIBER"), numbering `latin-facing` (new; see `checks/aeneid.md`).

- **Each profile has one text block for each book**, from the page with the heading "LIBER" to the last page of the book's translation (`metamorphoses-1`: 22–77, 80–141, 144–195, 198–255, 258–305, 308–359, 362–423, 426–487; `metamorphoses-2`: 12–71, 74–127, 130–187, 190–235, 238–307, 310–371, 374–437). In these scans the blank back of the last leaf of a book holds lines of noise (the recognition read the print that shows through: scan pages 78, 196, 256, 306, 360, 424 of `metamorphoses-1`; 72, 128, 188, 236, 308, 372, 438 of `metamorphoses-2`; all seen blank on the images). In one block for the whole volume the layout takes such a page for a page of the Latin side, and the build stops ("scan page 78 of the original faces no page of the translation"). An override of the class to `E` does not help: the layout goes by the lines of running text on a page, which the override does not change. The blocks say where each book ends, so the page is outside the text.

- **The Latin side** is fitted to the margin numbers. Where the lines counted on one page did not reach the first number of the next, the build reported the pair; that happened in `metamorphoses-1` at three page turns and in eight more stretches of two or three pages that the build marked as estimated, and at the two pages of book 8 where lines are left out; in `metamorphoses-2` at one page turn. All were looked at and are set by overrides (below). After that no Latin page is estimated, and there is no break. The books end at 779, 875, 733, 803, 678, 721, 865, 884, 797, 739, 795, 628, 968, 851 and 879.
- Five Latin pages of `metamorphoses-1` are `counted` (scan pages 24 and 42 in book 1, 148 in book 3, 292 in book 5, 452 in book 8): the recognition kept none of their margin numbers where the build looks for them, and their lines are counted on from the page before; the count reaches the first number of the page after. Three Latin pages of `metamorphoses-2` are `counted` in the same way (16 in book 9, 86 in book 10, 288 in book 13). All eight have the lines they had in the indexes built from the scans before, where their numbers were read.
- **The English side** takes the lines of the Latin page it faces (the scan page before it). Every English page is marked `estimated` with `maxError` 2, because the prose does not break where the verse does. Nothing on the English page can measure this, so it was measured on the samples: on the ten openings below the English page ran one line past the end of the Latin page eight times and never further, and began with the last words of the line before the Latin page twice.
- Printed page numbers: `metamorphoses-1` scan pages 22–487 carry 2–467 (the scan record counts on from the half title, 21, to the blank leaves at the back, 491, so the run of the index is 21–491); `metamorphoses-2` scan pages 12–509 carry 2–499 (the scan record counts on over the last page of the index and the blank leaves, to 513).
- What else the volumes hold, indexed as parts so that `edition-notes` can cite it: in `metamorphoses-1` the title pages and contents (scan pages 5–10), Miller's introduction (11–16), the bibliography (17–19) and the printer's imprint with the blank leaves at the back (488–492; this printing has no publisher's list); in `metamorphoses-2` the title pages (5–9), the half title of the index (439; the recognition has no text for it), the index of names (441–510) and the blank leaves at the back (511–514; this printing has no publisher's list). Miller gives no notes beyond short footnotes on the pages.

### Overrides

All written after looking at the page image; each says what was seen.

- `metamorphoses-1` scan pages 34 (1.165), 72 (1.702), 146 (3.21), 204 (4.76), 262 (5.49), 338 (6.426), 368 (7.78), 370 (7.107), 392 (7.416), 446 (8.282), 472 (8.661), 474 (8.689) and `metamorphoses-2` 312 (14.24): the first line of the page, where the count of the page before was a line or more off or the numbers of the page could not be fitted (in this scan the recognition often sets the margin numbers of a page together on lines of their own, away from their verses).
- `metamorphoses-1` 34, 146, 338, 370, 392: the number of lines on the page (30, 27, 28, 29, 29), counted on the image, for the same reason. On 338 line 438 is printed as two half-lines.
- `metamorphoses-1` 352 (6.620–648, 29 lines): the page opens with the second half of line 619.
- `metamorphoses-1` 446 (8.282–310): the number 285 is followed at once by 287; line 286 is not in the text (a footnote prints it: "Ehwald omits, as well as line 286"). The count is set to the span of the numbers, 29, on 28 printed lines.
- `metamorphoses-1` 468 (8.592–629) and 470 (8.630–660): the pages where lines are left out. Their count is set to the span of the printed numbers (38 and 31), not to the lines printed (28 each), so that each page ends where the next begins.

The overrides are not those of the scans before, moved over: each was written after the build on the new text asked for it and the new page image was read. Five of the old ones are no longer needed (`metamorphoses-1` 354, 434, 458; `metamorphoses-2` 304, 358: the build reads these pages right in the new text). `metamorphoses-2` 310 and 312, the opening of book 14, carry a reader's pencilled glosses between the Latin lines.

## Samples

`node tools/sources/passages.ts sample metamorphoses --seed 20261223`, ten samples. All ten fell on English pages. For each, the image of the English page and of the Latin page it faces was fetched with `tools/sources/page-image.ts` (width 640) and looked at. "Right" means: the printed page number is the one the index gives; the facing Latin page holds the line of the address, at the place its margin numbers give; and the English page holds the translation of that line.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.731 | metamorphoses-1 | 75 | 55 | right | Latin page 74 opens "quos potuit solos, tollens ad sidera vultus" (731; 734 beside the fourth line) and ends at 757; English opens "which alone she could raise, to the high stars" |
| 12.325 | metamorphoses-2 | 213 | 203 | right | Latin 212 holds 303–331 (305 beside the third line); 325 "mors caruit sensu, plenoque e gutture fluxit"; English "He was not conscious of death, and from his full throat…"; the page runs on into 332 ("They say that Lycus") |
| 7.120 | metamorphoses-1 | 371 | 351 | right | Latin 370 holds 107–135 (111 beside the fifth line); 120 "mirantur Colchi, Minyae clamoribus augent"; English "The Colchians are amazed; but the Minyans shouted aloud"; the page runs on into 136 |
| 9.369 | metamorphoses-2 | 39 | 29 | right | Latin 38 holds 354–380 (355 beside the turned-over end of the second line); 369 "inrorant foliis; et, dum licet, oraque praestant"; English "Her tears rained down upon the leaves … and while they could"; the page runs on into 381 |
| 8.395 | metamorphoses-1 | 455 | 435 | right | Latin 454 holds 392–419 (395 beside the fourth line, "invita tamen hunc perimet mea dextra Diana."); English "in spite of Diana shall my good right arm destroy him"; the page runs on into 420 |
| 10.8 | metamorphoses-2 | 75 | 65 | right | first page of the book, "LIBER X" / "BOOK X"; Latin 74 holds 1–22; 8 "exitus auspicio gravior: nam nupta per herbas"; English "The outcome of the wedding was worse than the beginning; for while the bride…"; the page runs on into 23 |
| 5.604 | metamorphoses-1 | 301 | 281 | right | Latin 300 holds 601–632 (605 beside the fifth line); 604 "sic ego currebam, sic me ferus ille premebat,"; English "So did I flee and so did he hotly press after me"; the page runs on into 633 |
| 15.681 | metamorphoses-2 | 423 | 413 | right | Latin 422 holds 666–693 (670 beside the fifth line; 681 printed beside "verba sacerdotis referunt geminata piumque"); English "repeating the priest's words after him, and the Romans, too, performed their pious devotions"; the page runs on into 694 |
| 3.4 | metamorphoses-1 | 145 | 125 | right | first page of the book, "LIBER III" / "BOOK III"; Latin 144 holds 1–20; 4 "imperat et poenam, si non invenerit, addit"; English "and threatens exile as a punishment if he does not find her"; the page runs on into 21 |
| 13.620 | metamorphoses-2 | 283 | 273 | right | Latin 282 holds 610–637 (610 beside the first line); 620 "ergo aliis latrasse Dymantida flebile visum est;"; English "And so others wept while the daughter of Dymas bayed" |

10 of 10 right.

The table was first written on the scans stored before 2026-12-23. After the two scans were replaced, `sample` with the same seed drew the same ten addresses on the same scan pages, and all ten were looked at again on the images of the new scans, each English page with the Latin page it faces (`metamorphoses-1` 74/75, 370/371, 454/455, 300/301, 144/145; `metamorphoses-2` 212/213, 38/39, 74/75, 422/423, 282/283): the same pages, the same printed numbers, the same lines. Every note of the table holds for the new images as it stands; the verdicts above are those of the new images.

Every sample page is an `estimated` page (all English pages are), so the samples are also the spot-check of the estimated stretch: the English page was never more than one line off the Latin page it faces, inside the `maxError` of 2.

The samples were judged from the page images, not from the text that `sample` prints beside each sample.

## How the indexes were built

`node tools/sources/passages.ts build metamorphoses-1` and `build metamorphoses-2`, from the profiles and overrides; `verify` rebuilds both and finds them unchanged. After the scans were replaced, each new index was compared with the one before, page by page: the same 452 and 414 pages with the same first and last lines. (The samples above were first taken on indexes built before the core accepted scans that do not start at page 0; the indexes built by the command afterwards are the same, span for span.)

## What the next person should know

- Miller's English is prose and has no line numbers. A line address resolves to the English page that faces its Latin page; find the words by reading. A sentence that crosses the page turn can begin or end on the neighbouring English page.
- The line numbers are those of the received text, so an address means the same line here as in other editions and in the Polish translation (source `przemiany`), but a handful of lines of the received text are not printed here (book 8, above).
- Latin spelling is the editor's: "inplet", "inpar", "conplexus", "vultus". Quotations of the original must keep it.
- The Latin text can be cited from these volumes as the source `originals`; its lines are exact (not estimated) on every page.
- The index of names at the end of volume 2 says of itself "The references are to books and lines in the Latin text" and covers both volumes (entries cite books iv, v, vii, xi, xiv on its first page); each entry also says in a line who the person is.
