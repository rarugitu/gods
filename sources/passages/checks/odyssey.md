# `odyssey`: sample check

Homer, *The Odyssey*, with an English translation by A. T. Murray, Loeb Classical Library (volumes `odyssey-1`, books 1–12, and `odyssey-2`, books 13–24). Checked on 2026-12-23.

## Scheme

Book and line of the Greek text: `1.1–7`. No work id or name was changed.

- The volumes are laid out like the Iliad of the same series (see `iliad.md`): Greek on the left-hand page (even scan page, head "HOMER"), English prose on the right-hand page (odd scan page), whose head gives the book and the lines of the two facing pages: "THE ODYSSEY, I. 393-421". The first page of a book has the heading "BOOK IX" and no lines in its head.
- **The English page takes the lines of the Greek page it faces**, on all ten sampled pairs.
- **How exact an address is.** As for the Iliad: the range of a page is exact (the head prints it); a line inside the range is located to the English page, not to a place on it; the Greek side is exact to the line, by the numbers at every fifth line.
- **The numbering has a hole: there is no line 23.48.** The edition leaves the line out of the Greek and of the English; the note at the foot of printed page 377 of `odyssey-2` says: "The spurious line 48 … has been omitted in translating." The English heads read "XXIII. 22-47" and "XXIII. 49-76". The index records the jump, so `23.48` resolves to nothing, with that reason, and a range across it (`23.40–50`) resolves to both pages.
- **A leaf of the scan of `odyssey-1` is missing: printed pages 309 and 310.** Scan page 332 is printed page 308 (Greek, 9.76–104) and scan page 333 is printed page 311 (English, 9.105–131). So the scan has **no English of 9.76–104 and no Greek of 9.105–131**. The index records the jump on both sides; `odyssey "9.80"` and `originals "odyssey 9.110"` resolve to nothing, with that reason. Whoever needs those lines must take them from another copy.

## How the volumes are indexed

Built from the stored text with the layout `loeb-verse`, numbers `head-range` (see `iliad.md`). Both sides are indexed: `book-<n>` (English) and `book-<n>-original` (Greek).

- `odyssey-1`: 24 parts of text, nothing estimated. Five English pages (scan pages 169, 223, 241, 297, 387, and the Greek pages facing them) are `counted`: the head was misread ("5090" for 509, "336" for 386, "150" for 159, "τοι-- 218", "2090" for 290), and the lines follow from the heads before and after and from the Greek page; the heads of scan pages 223, 241 and 243 were looked at and agree. Eleven overrides, each from a page image: the roman page numbers of the front matter (v–xiv); the two ends of the hole left by the lost leaf (scan pages 331 and 333); one head that was not read whole (scan page 75); **one misprinted head** (scan page 147 prints "IV. 210-230", but the Greek page beside it holds 210–236 and the next English head starts at 237); two numbers read from one head only; and four first lines that the Greek margin seemed to contradict (the recognition miscounted the Greek lines; the head on the image agrees with the index).
- `odyssey-2`: 24 parts of text, nothing counted, nothing estimated. **The Greek pages of this volume were recognised as noise in Latin letters** (the stored text has no Greek for them), so the Greek page could not serve as a witness the way it does in the other three volumes: wherever a line number was stated by one head only, the head was looked at. 29 overrides, each from a page image: the page number of the contents (v); the two ends of the hole at 23.48; two heads that the recognition misread with nothing to settle them (scan pages 239 and 399); and 24 confirmations of numbers read from one head only (mostly the first head and the last head of a book).
- In `odyssey-2`, quotes of the Greek must be read from the page image; the index gives the right page.

## Samples

`node tools/sources/passages.ts sample odyssey --seed 20261223`, ten samples. For each, the image of the Greek page and the head and foot of the English page were fetched with `tools/sources/page-image.ts` (width 600) and looked at. "Right" means: the head of the English page prints a range that holds the line, and the Greek page beside it holds those lines.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.393 | odyssey-1 | 57 | 33 | right | head "THE ODYSSEY, I. 393-421"; Greek page: 395 on its 3rd line, 421 printed on its last |
| 19.317 | odyssey-2 | 263 | 251 | right | head "THE ODYSSEY, XIX. 295-323"; Greek page: 295 on its first line, three lines after 320 |
| 10.61 | odyssey-1 | 371 | 349 | right | head "THE ODYSSEY, X. 49-75"; Greek page: 50 on its 2nd line, 75 on its last |
| 14.260 | odyssey-2 | 65 | 53 | right | head "THE ODYSSEY, XIV. 244-272"; Greek page: 245 on its 2nd line, two lines after 270 |
| 12.193 | odyssey-1 | 469 | 447 | right | head "THE ODYSSEY, XII. 190-217"; Greek page: 190 on its first line, two lines after 215 |
| 13.8 | odyssey-2 | 15 | 3 | right | first page of book 13, no lines in the head; the Greek page (scan page 14, "ΟΔΥΣΣΕΙΑ Ν") has 20 on its last line |
| 7.303 | odyssey-1 | 279 | 255 | right | head "THE ODYSSEY, VII. 300-328"; Greek page: 300 on its first line, three lines after 325 |
| 24.416 | odyssey-2 | 445 | 433 | right | head "THE ODYSSEY, XXIV. 402-428"; Greek page: 405 on its 4th line, three lines after 425 |
| 5.4 | odyssey-1 | 195 | 171 | right | first page of book 5; the Greek page (scan page 194, "Ε") has two lines after 20, and the index gives the pair 1–22 |
| 20.255 | odyssey-2 | 305 | 293 | right | head "THE ODYSSEY, XX. 245-272"; Greek page: 245 on its first line, two lines after 270 |

10 of 10 right. No sample fell on a counted page.

The text that the `sample` command prints beside each sample was not used (it counts lines of verse, which an English prose page has not, and it shows the text of the next scan page: both volumes start at scan page 1).

## For whoever works on the build

- Both volumes have scan pages missing from the stored list (`odyssey-1` has no 0, 11, 12; `odyssey-2` no 0). When the indexes were first made the build refused such volumes; it takes them now: `node tools/sources/passages.ts build odyssey-1 odyssey-2` rebuilds both stored indexes unchanged, and `verify` is ok for them (2026-12-23).
- The message that `resolve` prints for the lost leaf says "the numbering printed in odyssey-1 jumps from 9.75 … to 9.105 …: no line carries the numbers between". For 23.48 that is true; for the lost leaf the lines exist, but not in this scan. The index cannot tell the two kinds of break apart.
