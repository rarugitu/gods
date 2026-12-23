# `iliad`: sample check

Homer, *The Iliad*, with an English translation by A. T. Murray, Loeb Classical Library (volumes `iliad-1`, books 1–12, and `iliad-2`, books 13–24). Checked on 2026-12-23.

## Scheme

Book and line of the Greek text: `1.1–7`. No work id or name was changed.

- The Greek stands on the left-hand page (even scan page, head "HOMER"), the English prose on the right-hand page (odd scan page). The head of the English page gives the book and the lines of the two facing pages: "THE ILIAD, I. 15-40". The first page of a book has the heading "BOOK II" and no lines in its head.
- The Greek page prints a number at the end of every fifth line. In `iliad-1` the scan cuts these numbers off at the edge of the page; in `iliad-2` they are whole.
- **The English page takes the lines of the Greek page it faces.** On all ten sampled pairs the lines in the head of the English page are the lines of the Greek page beside it, counted on the image from its margin numbers, its notes ("Lines 443-464 were rejected…") or its first and last line.
- **How exact an address is.** The range of a page is exact: it is what the head prints. A line inside the range is located to the page, not to a place on it: the prose has no line numbers. The prose does not break exactly where the verse does, so the first or last words of an English page can belong to the line before or after its range (scan page 31 of `iliad-1`, lines 15–40, ends with "of bulls or goats," which is the start of line 41). The Greek side (`originals "iliad 1.15–40"`) is exact to the line: the line can be counted on the page from the margin numbers.
- Volume 2 is laid out like volume 1. It also holds the index of proper names of both volumes (scan pages 635–654, printed 625–644), which cites the poem by book in small roman numerals and line ("xiv. 229").

## How the volumes are indexed

Built from the stored text with the layout `loeb-verse` (new, `tools/lib/passages-modes/layout-loeb-verse.ts`), numbers `head-range`: the profile names the books with their pages; the build reads the lines from the heads of the English pages. Each end of a page is stated by its own head and by the head of the next page. Where the two disagree or one was not read, the Greek page decides: its margin numbers and the count of its lines. Both sides are indexed: `book-<n>` (English) and `book-<n>-original` (Greek); a Greek page has the range of the English page it faces.

- `iliad-1`: 24 parts of text, nothing counted, nothing estimated. Eleven overrides, each from a page image: the roman page numbers of the front matter (v–xviii, printed at the foot, not in the stored text); the number of scan page 12; one head that was not read (scan page 173, a pencil stroke beside it); and eight numbers that the build had read from one head only, confirmed on the image.
- **`iliad-1`, the leaf bound out of place.** The leaf with printed pages 1 and 2 stands before the contents: the half title is scan page 11 and the Greek of 1.1–14 is scan page 12, seventeen pages before the English of the same lines (scan page 29). The profile says so (`originalAt`), and `originals "iliad 1.1–14"` resolves to scan page 12.
- `iliad-2`: 24 parts of text, nothing estimated. 23 English pages (and the Greek pages facing them) are `counted`: the head of the page was misread or not read, and its lines follow from the heads of the pages before and after. Nine overrides: three heads that the recognition did not read and that no neighbour settles (scan pages 115, 627, 629), the last line of the poem (24.804, read once), and five first lines that the Greek margin seemed to contradict (the recognition read a line of Greek twice; the head on the image agrees with the index).
- In eleven places of `iliad-2` two heads disagreed about where a page ends ("180-152" read for 130-152, "342" after "841"). The build took the reading that the Greek page supports and reports each. Six of them were looked at on the image (scan pages 139, 187, 269, 351, 501, 567): all six were taken rightly.
- The printed page numbers of `iliad-2` run on from the text into the publisher's list at the back (scan pages 655–664); those are labels of the scan library, not looked at.

## Samples

`node tools/sources/passages.ts sample iliad --seed 20261223`, ten samples. For each, the image of the English scan page and of the Greek page facing it were fetched with `tools/sources/page-image.ts` (width 600) and looked at. "Right" means: the head of the English page prints a range that holds the line, and the Greek page beside it holds those lines.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.565 | iliad-1 | 73 | 47 | right | head "THE ILIAD, I. 565-592"; opens "in silence, and hearken to my word", the first line of the Greek page (scan page 72), which has 28 lines |
| 19.228 | iliad-2 | 363 | 353 | right | head "THE ILIAD, XIX. 207-233"; Greek page: 210 on its 4th line, three lines after 230 |
| 10.62 | iliad-1 | 467 | 441 | right | head "THE ILIAD, X. 50-75"; Greek page: 50 on its first line, 75 on its last |
| 14.248 | iliad-2 | 95 | 85 | right | head "THE ILIAD, XIV. 234-258"; Greek page: 235 on its 2nd line, three lines after 255 |
| 12.221 | iliad-1 | 587 | 561 | right | head "THE ILIAD, XII. 218-245"; Greek page opens with the omen of the eagle (218); its note 1, "Line 219 is omitted…", hangs on its 2nd line |
| 13.8 | iliad-2 | 13 | 3 | right | first page of book 13, no lines in the head; the Greek page (scan page 12, "ΙΛΙΑΔΟΣ Ν") ends with 20 on its last line, and the English page ends with that line ("Thrice he strode…") |
| 7.434 | iliad-1 | 361 | 335 | right | head "THE ILIAD, VII. 431-456"; Greek page: its note 2, "Lines 443-464 were rejected…", hangs on its 13th line |
| 24.623 | iliad-2 | 619 | 609 | right | head "THE ILIAD, XXIV. 610-634"; Greek page: 610 on its first line, four lines after 630 |
| 5.4 | iliad-1 | 221 | 195 | right | first page of book 5; the Greek page (scan page 220, "ΙΛΙΑΔΟΣ Ε") has 20 lines, and the English page ends with the 20th ("And Idaeus sprang back…") |
| 20.323 | iliad-2 | 405 | 395 | right | head "THE ILIAD, XX. 313-340"; Greek page: 315 on its 3rd line, 340 on its last |

10 of 10 right. No sample fell on a counted page; six counted or disputed pages of `iliad-2` were looked at separately (above).

The text that the `sample` command prints beside each sample ("line 4 of the page …") was not used. It counts lines of verse on the page, which an English prose page has not, and for `iliad-1` it shows the text of the next scan page (see below).

## For whoever works on the build

- `iliad-1` (like most Internet Archive volumes) has no scan page 0. When the index was first made the build refused such a volume; it takes them now: `node tools/sources/passages.ts build iliad-1 iliad-2` rebuilds both stored indexes unchanged, and `verify` is ok for them (2026-12-23).
