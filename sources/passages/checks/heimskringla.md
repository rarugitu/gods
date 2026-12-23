# `heimskringla`: sample check

_The Heimskringla; or, Chronicle of the Kings of Norway_, translated by Samuel Laing, three volumes, 1844 (volumes `heimskringla-1`, `heimskringla-2`, `heimskringla-3`). Checked on 2026-12-23.

## Scheme

Saga and chapter: `ynglinga-saga 4`.

What this check changed in `schemes.json` (applied on 2026-12-23; entry `heimskringla`; no work id or name changes):

- `status`: `confirmed`, for the one work the scheme has.
- `toConfirm`: the first and third points are answered below and go. The second stays as a remark in `cited`, not as a question about addresses: SOURCES.md names only the Ynglinga Saga, so the other fifteen sagas and Snorri's preface have no work id and cannot be cited. They are in the indexes as parts of kind `other`, with their scan pages, so a work id can be given to any of them later without a new look for where they stand.
- `numbering`: Laing's chapters, 1–55 in the Ynglinga Saga. The number is not in the text block: a mark in the outer margin says "Chapter" with a roman numeral and a few words on what the chapter tells ("CHAPTER XXVIII. Jorund's death."), beside the line where the chapter opens. Addresses write the number in arabic.
- `basis`: the stored text of the three volumes, the built indexes, the images of all 46 pages of the Ynglinga Saga and this check.

What the volumes showed:

- **Volume 1**: Laing's Preface (printed pages iii–vi), Contents, Preliminary Dissertation with the Memoir of Snorro Sturleson (1–210), Preface of Snorro Sturleson (211–215), then Saga I, the Ynglinga Saga (216–261), and Sagas II–VI (Halfdan the Black, Harald Haarfager, Hakon the Good, Harald Greyskin and Earl Hakon, Olaf Tryggvesson). **Volume 2**: Saga VII, Olaf Haraldsson the Saint (1–358), and Saga VIII, Magnus the Good (359–399). **Volume 3**: Sagas IX–XVI (Harald Hardrada to Magnus Erlingsson, 1–340), an Appendix (341–361: eight chapters on Greenland and Vinland from Peringskiold's edition, translated, with Laing's remarks) and Additional Notes (363–393).
- The title pages of volumes 2 and 3, which SOURCES.md says were not read, were looked at (scan page 5 of volume 2, scan page 9 of volume 3): the same title, "Samuel Laing, Esq.", "In three volumes. Vol. II." and "Vol. III.", London, Longman, Brown, Green, and Longmans, 1844.
- The running head is "CHRONICLE OF THE" on the left page and "KINGS OF NORWAY." on the right, with the page number; "SAGA I." stands in the margin of each page. A page where a saga opens has its number at the foot or none.
- The recognised text puts the margin marks between the lines of the text, usually as the word "Chapter" at the end of a line; the numeral is often lost or bent ("LIII" survives, "XXVIII" does not). On some pages the mark is lost altogether.
- **Chapter III opens one line before its mark.** Its paragraph ("Odin had two brothers") begins in the last line of printed page 217, and its mark stands at the top of page 218. The index gives `ynglinga-saga 3` both pages.
- Laing's own writing is cited as `edition-notes` by volume and printed page: the Preface (`heimskringla-1 p. iv`), the Preliminary Dissertation (`heimskringla-1 p. 1`–`210`), his notes at the foot of the pages of the Ynglinga Saga (`heimskringla-1 p. 220`), and the Additional Notes of volume 3 (`heimskringla-3 p. 365`–`393`). His notes under the other sagas cannot be cited while the sagas have no work id. The Appendix of volume 3 is translated saga text with remarks between, so it is of kind `other`.

## How the volumes are indexed

Volume 1 is built from the stored text: layout `norse-pieces`, numbering `norse-margin-chapters`. The mode counts the marks "Chapter" on each page and reads the numeral beside a mark where there is one, as a check on the count. Where the count and a numeral disagree, the pages since the last agreement would be marked `estimated`; none are left.

- **Every one of the 46 pages of the Ynglinga Saga (scan pages 240–285) was looked at** (width 600) and the chapters that open on each written down. 17 pages needed an override (a mark lost in recognition, or a chapter that opens at the very top of the page so that the page does not carry on the chapter before). The built index agrees with the written list on all 46 pages.
- Nothing is estimated. 22 pages are counted: their chapters are known from the count of marks, not from a numeral that was read.
- Printed numbers of volume 1: scan pages 11–16 are iii–viii, scan pages 17–521 are 1–485. The scan record leaves out ten pairs of blank or plate leaves (scan pages 44–47, 54–55, 98–99, 298–299, 302–303, 312–313, 394–395, 426–427, 514–515); the printed numbers run on across each gap, so no page of text is missing. The Ynglinga Saga is scan page = printed page + 24.
- Volumes 2 and 3 hold no text of the Ynglinga Saga. Their indexes have parts only (title, contents, each saga, appendix, notes), taken from the contents pages and checked against the stored text of each first page. Printed numbers: volume 2, scan pages 10–123 are 2–115 and 126–409 are 116–399; volume 3, scan pages 14–405 are 2–393.

## Samples

`node tools/sources/passages.ts sample heimskringla --seed 20261223`, ten samples, all in volume 1. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 600) and looked at. "Right" means: the image shows the printed page number, and the margin mark of the chapter stands on that page.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| ynglinga-saga 52 | heimskringla-1 | 283 | 259 | right | chapters 52 and 53 open on the page (Halfdan the Mild; Gudrod the Magnificent) |
| ynglinga-saga 28 | heimskringla-1 | 262 | 238 | right | head "238 CHRONICLE OF THE"; margin "CHAPTER XXVIII. Jorund's death." |
| ynglinga-saga 6 | heimskringla-1 | 244 | 220 | right | margin "Chapter VI. Of Odin's accomplishments." |
| ynglinga-saga 26 | heimskringla-1 | 261 | 237 | right | chapters 26 and 27 open on the page, after the end of 25 |
| ynglinga-saga 25 | heimskringla-1 | 260 | 236 | right | chapter 25 opens on the page, after the end of 24 |
| ynglinga-saga 1 | heimskringla-1 | 240 | 216 | right | heading "YNGLINGA SAGA", margin "SAGA I. Chapter I. Of the situation of countries." |
| ynglinga-saga 49 | heimskringla-1 | 281 | 257 | right | chapters 49, 50 and 51 open on the page |
| ynglinga-saga 40 | heimskringla-1 | 273 | 249 | right | chapters 39 and 40 open on the page, after the end of 38 |
| ynglinga-saga 35 | heimskringla-1 | 270 | 246 | right | chapters 34, 35 and 36 open on the page |
| ynglinga-saga 46 | heimskringla-1 | 279 | 255 | right | chapters 45 ("Of Ivar") and 46 open on the page |

10 of 10 right.

The line "page opens: …" that the `sample` command prints was not used: for this volume it shows the text of a later scan page (see `checks/poetic-edda.md`, "For the next person").

Looked at besides the samples: the other 36 pages of the Ynglinga Saga and scan page 286 (the opening of Saga II); scan pages 11, 16 and 17 of volume 1 (the roman and arabic page numbers); in volume 2 scan pages 5 (title page) and 369 (opening of Saga VIII, printed page 359, margin "SAGA VIII. Chapter I."); in volume 3 scan pages 9 (title page) and 377 (opening of the Additional Notes).

## For the next person

- `passages.ts build` and `verify` stop for the three volumes at the same check as for every Internet Archive volume whose scan record leaves out leaves: "the scan pages are not numbered 0 to N without gaps". The indexes were built by `buildIndex` with an empty page put in for each leaf that is left out.
- To make another saga citable: give it a work id in `schemes.json`, move its part from `parts` into the `pieces` of the text block of its volume, and look at every page for the marks that the recognition lost, as was done here. The mode reports each page where the count and a numeral disagree.
- Laing's names are his own forms (Odin, Niord, Frey, Freya, Asaland, Vanaland, Swithiod; Snorro Sturleson).
