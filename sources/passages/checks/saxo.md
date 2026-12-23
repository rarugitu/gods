# `saxo`: sample check

*The First Nine Books of the Danish History of Saxo Grammaticus*, translated by O. Elton, 1894 (volume `saxo`). Checked on 2026-12-23.

## Scheme

Book and printed page of Elton's translation: `2 p. 54`.

What this check changed in `schemes.json` (applied on 2026-12-23; entry `saxo`; no work id or name changes):

- `status`: `confirmed`.
- `toConfirm`: emptied; the three points are answered below.
- `numbering`: add that the first page of a book carries no printed number and that Saxo's Preface (pages 1–14) is outside the scheme.
- `basis`: the stored text of the volume, the built index and this check.

What the volume showed:

- The nine books begin on printed pages 15, 45, 83, 118, 148, 212, 260, 309 and 361; book nine ends on page 390. Each opens on a page of its own under the heading "BOOK ONE." … "BOOK NINE.", so a printed page belongs to exactly one book.
- The running head of a right-hand page names the book ("BOOK SIX. 235"); a left-hand page has "62 SAXO GRAMMATICUS.". The first page of a book has the heading and no printed number; its number follows from the pages around it.
- The numbers in square brackets in the margin ("[36]") are the pages of Holder's Latin edition, as the scheme says; they are not part of an address.
- **Saxo's Preface** (printed pages 1–14, before book one; the table of contents counts it under "Book I – 1") is not one of the nine books. The decision asked for in `toConfirm`: it gets **no work id**. SOURCES.md lists the books; a work id for the preface would make the scheme a scheme of two works, and every Saxo address would then have to name its work (`saxo 2 p. 54`), with the same change in `content/data/sources.yaml`. The index holds the preface as a part of kind `other` ("Saxo's Preface", scan pages 137–150): it is classified and cannot be cited. If a text ever needs it, the work must be added before content cites Saxo widely.
- Elton's and Powell's own writing is cited as `edition-notes`, by printed page: the Translator's Note (`saxo p. vii`), the Introduction (ix–cxxvii), the Appendices (391–421), the Indices (422–435), and the notes at the foot of the pages of the text (the printed page of the text). The Translator's Note says who wrote what: §§ 7–9 of the Introduction (pages xxii–cxxvii, among them "Saxo's Mythology", from page cxv) and Appendices III and IV are by F. York Powell, the rest by Elton. The index has them as separate parts with the right author. Two pages hold text of both men and are parts of their own, given to "Oliver Elton and Frederick York Powell": page xxii (the end of § 6 and the first lines of § 7; seen on the image of scan page 30) and page cxxvii (the last lines of § 9 and § 10; from the stored text).

## How the volume is indexed

Built from the stored text: layout `norse-pieces` (the nine books as pieces with `division`), numbering `norse-printed-page`. Each book gives a text part `book-N` and `book-N-notes` for the notes at the foot. No overrides.

- Printed numbers: two runs, both from the labels of the scan library and confirmed by the heads: scan pages 9–135 are roman i–cxxvii, scan pages 138–571 are 2–435 (scan page = printed page + 136). Scan page 137, the first page of the Preface, has no label; the "Aftermath of Notes" (136) and the "Additions and Corrections" (572) have none either and cannot be cited by page.
- Nothing is estimated or counted.

## Samples

`node tools/sources/passages.ts sample saxo --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 480) and looked at. "Right" means: the image shows the printed page number of the address (or, on the first page of a book, the heading and no number), and the page belongs to the book of the address.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1 p. 43 | saxo | 179 | 43 | right | head "BOOK ONE. 43" |
| 6 p. 235 | saxo | 371 | 235 | right | head "BOOK SIX. 235"; Starkad mocks the smith |
| 8 p. 315 | saxo | 451 | 315 | right | head "BOOK EIGHT. 315"; Harald and Ring before the battle |
| 2 p. 62 | saxo | 198 | 62 | right | head "62 SAXO GRAMMATICUS."; Ro and Helgi; the head of the next page is "BOOK TWO. 63" |
| 9 p. 375 | saxo | 511 | 375 | right | head "BOOK NINE. 375"; Ragnar's sons |
| 3 p. 83 | saxo | 219 | 83 | right | heading "BOOK THREE.", no printed number; "After Hiartuar, Hother"; the next page is 84 |
| 5 p. 206 | saxo | 342 | 206 | right | head "206 SAXO GRAMMATICUS."; Frode at the banquet of the Britons; the head of the next page is "BOOK FIVE. 207" |
| 7 p. 296 | saxo | 432 | 296 | right | head "296 SAXO GRAMMATICUS."; Halfdan and Harald, who was favoured by Odin; the next page is headed "BOOK SEVEN." |
| 4 p. 118 | saxo | 254 | 118 | right | heading "BOOK FOUR.", no printed number; "Amleth, when he had accomplished the slaughter"; the next page is "BOOK FOUR. 119" |
| 6 p. 243 | saxo | 379 | 243 | right | head "BOOK SIX. 243"; Starkad and Helga |

10 of 10 right.

The line "page opens: …" that the `sample` command prints shows the text of the next scan page for this volume (see `checks/poetic-edda.md`, "For the next person"); it was used only for the head of that next page.

## For the next person

- `passages.ts build saxo` and `verify` stop at the same check as for every Internet Archive volume: the scan record starts at scan page 1. The index was built by `buildIndex` with an empty scan page 0 put in.
- Elton has no chapters; a citation of a long episode is a range of pages inside one book (`3 p. 83–93`).
- Elton's forms of the names: Hother, Balder, Nanna, Odin, Starkad (also "Starcad" in Appendix IV), Amleth, Frode, Hadding.
