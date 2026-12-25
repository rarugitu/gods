# How the source texts are fetched

Tasks 1.2 and 1.3 of [`docs/PLAN.md`](../docs/PLAN.md): the method, the trials that tested it, and what the fetch of all listed scans found. Written on 2026-12-23. The format of the stored files is in [`README.md`](README.md).

## Status

| Part | State |
|---|---|
| Polona: text page by page, printed page numbers, page images | Works. Trial book fetched and checked against five page images. Eight volumes stored |
| Internet Archive: text page by page, printed page numbers, page images | Works. Trial book (`poetic-edda`) fetched and checked against five page images. All 25 listed scans stored |
| Lelewel's *Edda* (two Polona scans) | No recognised text exists. The plan records the reason |

`node tools/sources/verify.ts --complete` passes: 49 of 51 scans stored, 2 without recognised text by plan.

**One scan lacks a leaf, and one has a leaf twice.** See "Gaps and repeats in the scans" below. Every volume is the scan that `SOURCES.md` names. By the owner's decision of 2026-12-23 a scan of a later printing is replaced by a scan of a printing from before 1931 with a dated title page, and `SOURCES.md` names the new scan: see "Scans replaced on 2026-12-23".

**`plutarch-1` was removed on 2026-12-24.** Its scan is a reprint of 1959, no scan to replace it was found, and the owner took the source `plutarch` off the list. The records of the fetch below were made before that and still count it: 26 scans of the Internet Archive, 34 stored volumes.

## Hosts

| Host | Needed for | State on 2026-12-23 |
|---|---|---|
| `polona.pl` | Everything from Polona, images included | Reachable |
| `archive.org` | Item metadata (`/metadata/<id>`), and the entry address of every file (`/download/<id>/…`) | Reachable |
| The Internet Archive's data nodes (`ia*.us.archive.org`, `dn*.ca.archive.org` and others) | Every file under `archive.org/download/<id>/…`, page images included: `archive.org` redirects there | Blocked during task 1.2 (HTTP 403, "Approval required", eight tries between 13:22 and 13:58 UTC). Reachable during task 1.3: every download of the 26 items and every page image went through |

No way around a block was tried at any time.

## Polona

Object ID: the UUID at the end of the scan link in `SOURCES.md` (`https://polona.pl/preview/<id>`).

| What | Address | Answer |
|---|---|---|
| Page list | `https://polona.pl/api/library-object-query/digital-objects/<id>/contents` | JSON. `pages[0].content` has one entry per scan page, in order: the name of the image file, `label.description` (the printed page number, where the library recorded one), the page's files (`alternativeStreams`, with `OCR_ALTO` if the page has recognised text) and `iiifImageAPIManifest` |
| Record | `…/digital-objects/<id>/front-office-details` | JSON: title, imprint, rights, holding library |
| Recognised text | `https://polona.pl/api/search-service/download/library-objects/<id>/ocr_alto` | Zip with `pages/page<N>.xml`: one ALTO file per scan page, written by ABBYY FineReader. 404 if the scan has no recognised text |
| Page image | `https://polona.pl/iiif/3/<image-id>/full/<width>,/0/default.jpg` | JPEG at the asked width. `<image-id>` is the UUID in the page's `iiifImageAPIManifest` |

- `<N>` counts from 0 and is the position in the page list. The fetch proves this for every page: each ALTO file names the image it was recognised from, and that name must be the page's image file.
- **Why ALTO and not the plain text.** Polona also offers a zip of plain text per page (`…/api/search-service/fulltext/polona/fulltext/content/<id>`). It drops the hyphen of every word broken at a line end ("pochodzą" / "cych"), so such a word could never be found again. ALTO marks these hyphens, and gives the position of each block. For the trial book, the lines of all 600 pages built from ALTO are the same as in Polona's plain text, hyphen signs and spacing aside.
- **Page images** also come as ready JPEGs (`https://polona.pl/api/download/digital-content/<file-id>`, three sizes per page). The IIIF address is used because it gives any width.
- **Lelewel's *Edda*** (both scans): no page has an `OCR_ALTO` file, and the `ocr_alto` address answers 404. The plan records both as having no recognised text.
- A link that opens the reader at one page seems to exist (`https://polona.pl/item-view/<id>?page=<n>`, found in the reader's script). It was not tried: the reader is a script application. Task 2.4 needs to check it.

### Trial: Siemieński's *Odysseja*, 1873 (`odyseja`)

`node tools/sources/fetch.ts odyseja` took 20 to 22 seconds (three requests; the ALTO zip is 3.4 MB). Result: 600 scan pages, 580 with text, 577 with a printed number; `text.txt` is 721 kB. Fetching again gave the same file, byte for byte.

**Check against the page images.** Five pages were drawn with `node tools/sources/sample-pages.ts odyseja` (seed 20261223, pages with text only). Each image was fetched with `tools/sources/page-image.ts` at 1300 pixels width and read next to the stored page.

| Volume | Scan page | Printed (list / image) | Verdict | Notes |
|---|---|---|---|---|
| `odyseja` | 25 | 18 / 18 | Match | Introduction, prose. All 33 lines and the heading. Errors of recognition: "dlći" for "dla", "ó" for "o", "tern" for "tem"; `é` read as `e` ("téj", "najchętniéj", "bardziéj") |
| `odyseja` | 48 | 41 / 41 | Match | Introduction, prose with four lines of verse. Complete. "wypad! byl" for "wypadł był", "przenikną!" for "przeniknął", "nieoplakani"; the page number in the heading read as "4’" |
| `odyseja` | 297 | 284 / 284 | Match | Book 11, 28 lines of verse, complete. "0DYSSEJA." for "ODYSSEJA.", a stray full stop and comma |
| `odyseja` | 344 | 331 / 331 | Match, after reordering | Book 13, 29 lines of verse, complete. In Polona's file the last two lines of the page came first; the stored text has them in place (see below). "niepoznawal", "Feaków'", "podzieję.'" for "podzieję?" |
| `odyseja` | 560 | 547 / 547 | Match | Book 23, 28 lines of verse, complete. Quote marks » « read as "••", "•" or "-"; "zle" for "złe", "rozdzielę" for "rozdziele", "słowu" for "słowy"; one dash at a line end and the sheet mark "35*" at the foot are missing |

All five are the right page, complete, with the marker's printed number equal to the number on the page.

**Found on the way:**

1. **Block order.** On 87 of the 580 pages with text, Polona's file lists the text blocks in another order than they stand on the page. Mostly it is the page number and heading; on some pages (344 above) lines of the text itself. The fetch now sorts the blocks of one-column pages from top to bottom (`README.md`, "Reading order").
2. **Printed page numbers in Polona's page list have errors.** Ten of the 577 numbers of this scan are wrong. Scan page 82 is listed as "75" and is page 73: the image of page 83 shows 74. Scan pages 580 to 588 are listed as 573 to 581 and are 567 to 575: the image of page 581 shows 568, and the recognised headings of pages 585 and 587 read 572 and 574. The manifest flags both places (`printedNumberBreaks: [83, 580]`). The scan page index is the reliable address; the printed number needs the image.
3. **Old spelling loses diacritics.** The 1873 printing uses `é`; the recognition gives `e`. Published quotes need the proofreading against the image that `PLAN.md` section 7 already asks for.
4. **Pages without text.** 20 of the 600 scan pages have no recognised text and keep their marker. The two that were looked at (81 and 147) are blank backs of plates. A plate itself (80) carries a few stray characters that the recognition made of the picture.

## Internet Archive

Item identifier: the last part of the scan link in `SOURCES.md` (`https://archive.org/details/<id>`).

| What | Address | Answer |
|---|---|---|
| File list and record | `https://archive.org/metadata/<id>` | JSON: the item's files and its record (title, publisher, date, recognition program) |
| Scan record | `https://archive.org/download/<id>/<name>_scandata.xml`; for seven older items `…/<id>/scandata.zip/scandata.xml` | XML. One `page` element per **leaf** (one photograph of the scanner): its `leafNum`, its kind (`pageType`: Normal, Title, Cover, Color Card, Tissue, Delete, …), whether it is part of the readable book (`addToAccessFormats`), and for most numbered pages the printed number (`pageNumber`) |
| Text page by page | `https://archive.org/download/<id>/<name>_djvu.xml` | XML, 5.6 to 125 MB. One `OBJECT` element per leaf of the readable book, with the words in `PARAGRAPH` / `LINE` / `WORD` elements |
| Printed page numbers, second witness | `https://archive.org/download/<id>/<name>_page_numbers.json` | JSON: `pages: [{ leafNum, pageNumber, confidence, … }]`, read from the recognised page by a program |
| Page image | `https://archive.org/download/<id>/page/leaf<N>_w<width>.jpg` | JPEG. `<N>` is the leaf number. The server scales by powers of two and answers with the smallest size that is at least `<width>` pixels wide |
| Reader at one page | `https://archive.org/details/<id>/page/n<K>/mode/1up` | `<K>` counts the leaves of the readable book from 0. It is the position of the page in `text.txt`, **not** the scan page index, when leaves were left out before it |

`<name>` is the stem of the item's file names. It is read from the file list and is not always the identifier.

How the fetch works (`fetchArchive` in `tools/sources/fetch.ts`, `tools/lib/fetchers.ts`, `tools/lib/djvuxml.ts`):

- **The scan page index is the leaf number of the scan record.** `_djvu.xml` holds exactly one `OBJECT` per leaf with `addToAccessFormats` true, in order, and the number at the end of its `PAGE` value (`poeticedda00edda_0005.djvu`) is that leaf's number. The fetch checks both for every volume: the count, and the leaf number at every position. It stops if either fails. They held for all 26 items.
- **Indexes may start at 1 and may skip numbers.** The scan record leaves out the colour cards at the ends, tissue leaves, and shots the operator rejected (`Delete`). Those leaves have no page in `text.txt`, and their numbers are passed over. 24 of the 26 volumes start at page 1; `iliad-2` and `juengere-edda` start at 0. The manifest lists the leaves that were left out (`origin.record.leavesLeftOut`). Three rejected leaves of the stored scans were looked at (`heimskringla-1` 44, `apollodorus-1` 136, `aeneid-1` 106): each is a second or spoiled shot of a page that is also in the scan. (A fourth, leaf 174 of the Bulfinch scan stored before 2026-12-23, was of the same kind; the scan stored now has no rejected leaf.)
- **Printed numbers.** Per leaf: the scan record's `pageNumber` if it has one, otherwise the number of `_page_numbers.json`. The manifest says how many came from each (`origin.record.printedNumbers`). The numbers of the scan record are typed by the operator at some leaves and counted on between them, so an unnumbered page inside a run can carry a number (see "Printed numbers" below).
- **Roman numerals typed as 1, 2, 3.** If the scan record has a run of numbers rising by one, and `_page_numbers.json` reads a roman numeral of the same value on at least three leaves of the run and the same arabic number on none, the whole run is written in roman numerals (capitals). This happened in one volume (`apollodorus-1`, 60 leaves: the introduction, pages v to lxiv).
- **Text.** Each `LINE` becomes a line, with an empty line between paragraphs. Then the same cleaning as for Polona (`README.md`).
- **Large files.** The files are streamed to a folder outside the repository and read from there page by page; `--cache=<folder>` keeps them for a later run. Downloads are sequential, with a pause between requests, retries with a growing wait on errors, a check of the length against the server's `Content-Length`, and a generic `User-Agent`.

### Trial: Bellows's *Poetic Edda*, 1923 (`poetic-edda`)

`node tools/sources/fetch.ts poetic-edda`: four requests (13.6 MB), 638 leaves in the scan, 636 scan pages stored (the colour cards 0 and 637 are left out), 622 with text, 595 with a printed number; `text.txt` is 916 kB. Fetching again gave the same file, byte for byte.

**Check against the page images.** Five pages were drawn with `node tools/sources/sample-pages.ts poetic-edda` (seed 20261223, pages with text only). Each image was fetched with `tools/sources/page-image.ts` at 1000 pixels width and read next to the stored page.

| Volume | Scan page | Printed (list / image) | Verdict | Notes |
|---|---|---|---|---|
| `poetic-edda` | 53 | 13 / 13 | Match | Right page; first and last lines agree |
| `poetic-edda` | 593 | 551 / 551 | Match | |
| `poetic-edda` | 27 | none / xvii | Match | The page prints "[ xvii ]"; neither list of numbers has it, so the marker carries no number. The number is in the page text |
| `poetic-edda` | 362 | 320 / 320 | Match | |
| `poetic-edda` | 312 | 270 / 270 | Match | |

All five are the right page. Scan page 41 is printed page 1. So the leaf number of the text file, of the scan record and of the image address is the same number.

**Found on the way** (the code written in task 1.2 against the documented formats did not survive the real files):

1. The `PAGE` number is the leaf number, not a count of the pages in the file; with leaves left out the two differ.
2. `_page_numbers.json` alone does not give the printed numbers: for this item it has no number on any of the 595 leaves that the scan record numbers. The scan record is read first now, and `_page_numbers.json` where the scan record has nothing.
3. The samples in `tests/unit/fixtures/` that were written by hand are gone. The tests run on excerpts of three real items (`tests/unit/fixtures/ia/`).
4. Words broken at a line end are marked `¬` in this item (recognised with ABBYY) and with a plain hyphen in items recognised with Tesseract. The quote search treats both the same way.
5. Verse lines lose the wide space at the caesura; stanza numbers are kept.

### All 26 scans

The raw files of the 26 items are 596 MB. The download log covers 72 of the files: 601,662,442 bytes in 918 seconds of transfer, with 2-second pauses on top; no request failed. Building the 26 volumes from the downloaded files takes about 10 seconds. The stored text is 46.1 MB. With the eight Polona volumes the library holds 34 volumes, 18,824 scan pages and 50.4 MB of text (`text.txt` files; 50.6 MB with the Polona `images.json` files).

| Volume | Item | Leaves in the scan | Scan pages stored | With text | With printed number | `text.txt`, bytes | Pages by tag |
|---|---|---|---|---|---|---|---|
| `hesiod-hymns` | `hesiodhomerichym00hesi_0` | 694 | 692 | 683 | 662 | 995,237 | en 334, und 358 |
| `iliad-1` | `iliadmurray01homeuoft` | 624 | 620 | 606 | 600 | 1,270,688 | en 301, grc 289, und 30 |
| `iliad-2` | `in.ernet.dli.2015.57762` | 668 | 668 | 662 | 657 | 1,416,173 | en 311, grc 310, mixed 7, und 40 |
| `odyssey-1` | `odyssey01home` | 498 | 494 | 487 | 462 | 1,031,698 | en 240, grc 231, und 23 |
| `odyssey-2` | `homerodyssey0002atmu_k0t7` | 474 | 472 | 461 | 458 | 753,774 | en 222, und 250 |
| `apollodorus-1` | `apollodoruslibra01apol` | 476 | 472 | 461 | 463 | 992,516 | en 248, grc 96, mixed 102, und 26 |
| `apollodorus-2` | `apollodoruslibra02apol` | 566 | 564 | 552 | 552 | 1,346,651 | en 305, grc 39, mixed 114, und 106 |
| `aeneid-1` | `virgilwithenglis01virg` | 618 | 606 | 596 | 576 | 923,108 | en 290, la 279, mixed 7, und 30 |
| `aeneid-2` | `virgil0002hrus` | 576 | 574 | 566 | 561 | 948,869 | en 262, la 245, mixed 11, und 56 |
| `fasti-1` | `fastiofovid0001jame` | 404 | 402 | 389 | 375 | 779,678 | en 195, la 165, mixed 9, und 33 |
| `metamorphoses-1` | `ovidmetamorphose0000fran_c8d7` | 494 | 492 | 487 | 470 | 727,959 | en 233, la 226, mixed 2, und 31 |
| `metamorphoses-2` | `ovidmetamorphose0000fran_s4p5` | 516 | 514 | 500 | 502 | 841,590 | en 274, la 207, mixed 2, und 31 |
| `livy-1` | `livy01livy` | 508 | 502 | 491 | 459 | 766,077 | en 248, la 217, mixed 7, und 30 |
| `plutarch-1` | `plutarchslives01plutuoft` | 624 | 620 | 613 | 616 | 1,241,152 | en 293, grc 282, mixed 1, und 44 |
| `poetic-edda` | `poeticedda00edda` | 638 | 636 | 622 | 595 | 916,271 | en 612, und 24 |
| `prose-edda` | `youngereddaalsoc00snoruoft` | 322 | 318 | 303 | 300 | 390,566 | en 299, und 19 |
| `saxo` | `firstninebooksof00saxouoft` | 582 | 578 | 566 | 556 | 1,213,215 | en 566, und 12 |
| `heimskringla-1` | `heimskringlaorch00snor` | 536 | 514 | 501 | 484 | 971,709 | en 497, und 17 |
| `heimskringla-2` | `heimskringlaorch02snor` | 418 | 413 | 409 | 398 | 760,930 | en 406, und 7 |
| `heimskringla-3` | `heimskringlaorch03snor` | 454 | 450 | 430 | 423 | 913,878 | en 426, und 24 |
| `smith-1` | `dictionaryofgre01smituoft` | 1124 | 1120 | 1110 | 1102 | 7,371,149 | en 1108, und 12 |
| `smith-2` | `dictionaryofgree02smituoft` | 1244 | 1240 | 1230 | 1219 | 8,290,143 | en 1226, und 14 |
| `smith-3` | `dictionaryofgree03smituoft` | 1430 | 1426 | 1416 | 1408 | 9,274,288 | en 1413, und 13 |
| `bulfinch` | `ageoffableorstor00bulfiala` | 510 | 504 | 494 | 483 | 773,238 | en 490, und 14 |
| `hyginus` | `hyginifabulaeed01hygigoog` | 235 | 235 | 229 | 214 | 485,454 | la 225, und 10 |
| `juengere-edda` | `diejungereeddamitdemsogeneckel` | 374 | 374 | 369 | 356 | 646,070 | de 367, und 7 |
| **26 volumes** | | **15,607** | **15,500** | **15,233** | **14,951** | **46,042,081** | |

### Printing statements on the title pages

The title page and its back were looked at on the page image for every one of the 26 volumes (images at 500 to 1400 pixels width, 2026-12-23). "Leaf" is the scan page index.

**One scan is not the printing `SOURCES.md` states. This matters for the public-domain rule (`PRD.md` section 8). The owner decided on 2026-12-23 to replace such a scan by one of a printing from before 1931; the volumes already replaced are in "Scans replaced on 2026-12-23" below, and their title pages are in the second table.**

| Volume | `SOURCES.md` says | The scan says |
|---|---|---|
| `plutarch-1` (`plutarchslives01plutuoft`), removed on 2026-12-24 | "Preface dated 1914; printing year not stated" | Title page (leaf 7): "… London / William Heinemann Ltd / Cambridge, Massachusetts / Harvard University Press / MCMLIX". Back (leaf 8): "First Printed 1914 / Reprinted 1928, 1948, 1959 / Printed in Great Britain". **The printing year is stated: the scan is the 1959 reprint** |

Whether the reprints differ in text from the early printings was examined when the replacements were looked for: see "Scans replaced on 2026-12-23".

The other 25 volumes agree with `SOURCES.md`:

| Volume | Title page (leaf) | Back of the title page |
|---|---|---|
| `hesiod-hymns` | 11: London, Heinemann; New York, Macmillan; MCMXIV | 12: no printing statement |
| `iliad-1` | 9: London, Heinemann; New York, Putnam; MCMXXVIII | 10: "First Printed 1924 / Reprinted 1928" |
| `iliad-2` | 5: London, Heinemann; Cambridge, Mass., Harvard University Press; MCMXLVII | 6: "First published 1925 / Reprinted 1929, 1934, 1939, 1946, 1947". A black-and-white scan: the middle years are hard to read, the last one is clear. Stamp of the Central Archaeological Library, New Delhi |
| `odyssey-1` | 13: London, Heinemann; New York, Putnam; MCMXIX | 14: blank |
| `odyssey-2` | 9: the same, vol. II, MCMXIX | 10: an accession stamp only |
| `apollodorus-1` | 7: London, Heinemann; New York, Putnam; MCMXXI | 8: a library stamp only |
| `apollodorus-2` | 9: the same, vol. II, MCMXXI | 10: a library stamp only |
| `aeneid-1` | 13: London, Heinemann; New York, Putnam; MCMXXX | 14: "To my wife / Printed in Great Britain". Leaf 8: "First printed 1916 / Reprinted 1920, 1922, 1925, 1926, 1927, 1929, 1930 (3 times)" |
| `aeneid-2` | 7: the same, vol. II, MCMXXX | 8: "First printed 1918 / Reprinted 1922, 1925, 1927, 1929, 1930" |
| `metamorphoses-1` | 7: London, Heinemann; New York, Putnam; MCMXXIX. Stamp of the Woolwich Public Libraries | 8: "First printed . . . 1916 / Second Edition . . . 1921 / Reprinted . . . 1925, 1928, 1929 / Printed in Great Britain" |
| `metamorphoses-2` | 7: the same, vol. II, MCMXXIX. The same stamp | 8: "First published . . . 1916 / Reprinted . . . 1922, 1926, 1929 / Printed in Great Britain" |
| `fasti-1` | 9: Macmillan and Co., Limited, London, 1929 | 10: "Copyright" and "Printed in Great Britain by R. & R. Clark, Limited, Edinburgh" |
| `livy-1` | 7: Cambridge, Mass., Harvard University Press; London, Heinemann; MCMLXVII | 8: "First printed 1919 / Reprinted 1925, 1939, 1952, 1957, 1961, 1967" |
| `poetic-edda` | 13: New York, The American-Scandinavian Foundation; London, Humphrey Milford, Oxford University Press; 1923 | 14: "Copyright, 1923, by The American-Scandinavian Foundation" |
| `prose-edda` | 9: Chicago, S. C. Griggs and Company; London, Trübner & Co.; 1880 | 10: "Copyright, 1879, by S. C. Griggs and Company" |
| `saxo` | 11: London, David Nutt, 1894 | 12: dedication and "(All rights reserved.)". Leaf 7, series title: "Publications of the Folk-Lore Society. XXXIII. [1893.]" |
| `heimskringla-1` | 9: London, Longman, Brown, Green, and Longmans, 1844 | 10: the publishers' notice on copyright; printer A. Spottiswoode |
| `heimskringla-2` | 5: the same, vol. II, 1844 | 6: printer's line |
| `heimskringla-3` | 9: the same, vol. III, 1844 | 10: printer's line |
| `smith-1`, `smith-2`, `smith-3` | 9 in each: Boston, Little, Brown, and Company, 1870 | 10 in each: blank |
| `bulfinch` | 11: "The Age of Fable; or, Stories of Gods and Heroes. By Thomas Bulfinch. … Boston: Sanborn, Carter, and Bazin. 1855." No edition is named | 12: "Entered according to Act of Congress in the year 1855, by Thomas Bulfinch, In the Clerk's Office of the District Court of the District of Massachusetts. / Cambridge: Allen & Farnham, printers. / Stereotyped at the Boston Stereotype Foundry." |
| `hyginus` | 7: Jenae, apud Hermannum Dufft, MDCCCLXXII | 8: blank |
| `juengere-edda` | 6: Eugen Diederichs Verlag in Jena, no year | 7: "Drittes Tausend" and "Copyright 1925 by Eugen Diederichs Verlag in Jena" |

The scan record's own mark for the title leaf (`origin.record.titleLeafInScanRecord`) is wrong for three volumes: `odyssey-1` (says 24, the title page is 13), `fasti-1` (says 15, the title page is 9) and `metamorphoses-1` (says 21, which is the half title before book 1; the title page is 7).

### Scans replaced on 2026-12-23

The owner's decision: a stored scan that is not the printing `SOURCES.md` named is replaced by a scan of a printing from before 1931 whose title page or its back gives the year; where none is found, the volume stays as it is and is not quoted until the owner decides. The Internet Archive was searched for every printing of the volume; the title page and its back of each scan chosen were read on the page image. The volume id stays; `SOURCES.md` and the plan name the new scan; the text was fetched with `fetch.ts <volume> --force`.

| Volume | Was | Is now | Its title page and back | Complete? | Text against the scan it replaces |
|---|---|---|---|---|---|
| `metamorphoses-1` | `metamorphoses01oviduoft`, the 1951 reprint | `ovidmetamorphose0000fran_c8d7`, the 1929 reprint of the second edition of 1921 (a copy of the Woolwich Public Libraries) | See the table above | Yes. 494 leaves; the two colour cards (0, 493) are left out. The number read on the page is the scan page less 20 on 414 of the 465 pages from 22 to 486, and no other constant difference shows. Every page of the text has the scan page index it had in the scan before. The publisher's list at the back of the 1951 reprint (11 pages) is not in this printing | Every page from scan page 5 to 487 (front matter and text, English and Latin) was compared word by word with the page of the same index in the 1951 reprint. Five places differed by a whole word; all five were read and are recognition errors of one scan or the other. A difference of a single letter cannot be told from a recognition error this way |
| `metamorphoses-2` | `metamorphoseswit02oviduoft`, the 1958 reprint | `ovidmetamorphose0000fran_s4p5`, the 1929 reprint of the 1916 text (the companion volume of the same library) | See the table above | Yes. 516 leaves; the two colour cards (0, 515) are left out. The number read on the page is the scan page less 10 on 411 of the 499 pages from 12 to 510, and no other constant difference shows. Every page of the text and of the index has the scan page index it had in the scan before. The publisher's list at the back of the 1958 reprint (10 pages) is not in this printing | Every page from scan page 5 to 437 was compared word by word with the page of the same index in the 1958 reprint. Six places differed by a whole word; all six were read and are recognition errors of one scan or the other. The index of names (two columns) was not compared this way |
| `bulfinch` | `ageoffableorstor00bulf_0`: "Third edition. Boston: published by Bazin & Ellsworth", no year on the title page; 1855 only in the copyright entry on its back | `ageoffableorstor00bulfiala`, the edition of 1855 (a copy of the University of California, San Diego). It names no edition and is taken as the first: the other scans looked at print "Second edition" (1856) and "Third edition" on their title pages | See the table above | Yes for the work. 510 leaves; two tissue leaves (9, 10) and four cards (508–511) are left out, and no leaf is marked as rejected. The printed number is the scan page less 12 from the preface to the end of the index (scan pages 15–497, printed 3–485) in one run; the printed numbers of thirteen pages were seen on the images. **The back matter differs from the third edition:** this edition has no "List of Illustrative Passages" (two pages in the third edition), its index of names stands on printed pages 480–485 (483–488 there), and an advertisement for the author's *Hebrew Lyrics* follows (scan page 499). The six pages of the index begin with the same entries as in the third edition | Every page from the preface to the end of the Proverbial Expressions (printed pages 3–479) was compared word by word with the page of the same printed number in the scan before. Twelve places differed by a whole word; all twelve were read and are recognition errors of one scan or the other (for example "Borne" for "Rome", a picture caption read or not read). The index of names was not compared this way |

No scan of the first edition of 1916 or of the 1921 printing of volume 1 was found. Of volume 2 an earlier reprint is on the Internet Archive as well (`ovidmetamorphose0000fran`: "MCMXXII" and "First published, 1916 / Reprinted, 1922", read in its recognised text only); the 1929 copy was taken because it is the companion of volume 1, was recognised with a Latin and English model (the 1922 scan with an English one only), and keeps the scan page indexes. The other scans looked at, and what their title pages print, are in the report of the task.

### Gaps and repeats in the scans

Found by comparing the printed numbers of neighbouring scan pages in all 26 volumes, and confirmed as noted.

| Volume | Finding | How it was confirmed |
|---|---|---|
| `odyssey-1` (`odyssey01home`) | **Printed pages 309 and 310 are not in the scan.** Scan page 332 is page 308 (Greek, *Odyssey* 9.76–104); scan page 333 is page 311 (English, "The Odyssey, IX. 105–131"). Missing: the English of 9.76–104 and the Greek of 9.105–131. The scan record has no left-out leaf there, and its operator typed "311" for leaf 333 | Both page images |
| `juengere-edda` | Printed pages 246 and 247 are in the scan twice: scan pages 253–254 and 255–256. Their text is stored twice | Stored text and the scan record |
| `iliad-1` | The leaf with printed pages 1 and 2 is bound before the contents: the Greek of page 2 (*Iliad* 1.1 ff.) is scan page 12. Scan page 28 is page xviii, scan page 29 is page 3. So the Greek facing the first page of the translation stands 17 scan pages before it | Images of scan pages 28 and 29; stored text of 12 |

No other volume shows a gap or a shift: in every volume the page number that the recognition read on the page itself agrees with the marker on most numbered pages (for example 552 of 558 in `poetic-edda`, 465 of 564 in `iliad-2`), and the differences are single misread digits, never a constant difference. This does not cover pages without a printed number (plates, front matter).

### Check against the page images, all volumes

For each of the other 25 volumes two pages were drawn with `node tools/sources/sample-pages.ts <volume> --count 2` (seed 20261223) and compared with the stored text on the image: is it the right page, do the first and last lines agree, is the marker's printed number the number on the page. For the six Latin and English volumes one or two more pages of the ten-page draw were added, so that at least three pages per volume were checked for their language tag as well. Together with the title pages this stands in place of five pages per volume.

| Volume | Scan pages (printed number) | Verdict |
|---|---|---|
| `hesiod-hymns` | 53 (xlv, not in the marker), 647 (591) | Match |
| `iliad-1` | 52 (26), 578 (552) | Match |
| `iliad-2` | 50 (40), 625 (615) | Match |
| `odyssey-1` | 40 (16), 462 (440) | Match |
| `odyssey-2` | 41 (29), 441 (429) | Match |
| `apollodorus-1` | 38 (xxxiv), 444 (378); then 19 (xv), 273 (207), 236 (170) | **Page 38 failed on the printed number**: the marker said "34", the page prints "xxxiv". Fixed (roman numerals, above), then checked with five pages: all match |
| `apollodorus-2` | 46 (34), 528 (516) | Match |
| `aeneid-1` | 51 (27), 571 (545), 350 (324) | Match; tags right (en, en, la) |
| `aeneid-2` | 46 (34), 538 (526), 328 (316), 282 (270) | Match; tags right (la, und for an index page, la, la) |
| `fasti-1` | 32 (xxvi, not in the marker), 375 (337), 229 (191), 198 (160) | Match; tags right (en, en, en, la) |
| `metamorphoses-1` | 37 (17), 460 (440), 17 (xiii, not in the marker) | Match; tags right (en, la, mixed for a page of the bibliography) |
| `metamorphoses-2` | 41 (31), 481 (471), 21 (11), 291 (281) | Match; tags right (en, en for an index page, en, en). The draw gave no Latin page; ten Latin pages of the two volumes were seen with their tags in the sample check of the passage index (`passages/checks/metamorphoses.md`), all `la` |
| `livy-1` | 38 (xxxiv, not in the marker), 465 (425), 283 (243), 242 (202) | Match; tags right (en, en, en, la) |
| `plutarch-1` | 48 (24), 582 (558) | Match |
| `prose-edda` | 27 (19), 294 (286) | Match |
| `saxo` | 47 (xxxix), 538 (402) | Match |
| `heimskringla-1` | 42 (26), 494 (460) | Match |
| `heimskringla-2` | 32 (24), 389 (379) | Match |
| `heimskringla-3` | 40 (28), 416 (8, publisher's list) | Match |
| `smith-1` | 84 (66), 1047 (1029) | Match; columns in the right order |
| `smith-2` | 92 (78), 1159 (1145) | Match; columns in the right order |
| `smith-3` | 106 (94), 1334 (1322) | Match; columns in the right order |
| `bulfinch` | 43 (31), 472 (460) | Match |
| `hyginus` | 21 (XV), 220 (158) | Match |
| `juengere-edda` | 30 (23), 350 (341) | Match |

68 pages in all, the trial included. One failed (the printed number of `apollodorus-1` 38) and was fixed in the fetch. "Match" means the right page with agreeing first and last lines; the lines in between were not read word for word.

### Printed numbers

- Where both lists give a number for a leaf they agree, in all 26 items, with three exceptions: `apollodorus-1` (22 leaves: arabic in the scan record, roman in `_page_numbers.json`; now written in roman numerals), `saxo` (115 leaves: "xi" against "XI"; the scan record's small letters are kept, and they are what the page prints) and `plutarch-1` (8 leaves of the publisher's list at the back: 1 to 8 against 585 to 592; the scan record is kept).
- **Roman numerals are not uniform in case.** Small letters in `iliad-1`, `plutarch-1`, `saxo` and `smith-1` (as the scan record has them; `saxo` 47 prints "xxxix"). Capitals in `hyginus` (scan record; page 21 prints "XV"), in `hesiod-hymns`, `fasti-1` and `livy-1` (from `_page_numbers.json`, which writes capitals) and in `apollodorus-1` (rewritten by the fetch; the pages print small letters). Compare roman numbers without regard to case.
- **A printed number can stand twice in a volume.** Publisher's lists at the back start again at 1 (`iliad-1` from scan page 607, `aeneid-1` 599, `aeneid-2` 565, `plutarch-1` 609–616, after which the scan record counts on with 593; `heimskringla-3` 410). In `apollodorus-2` the scan record numbers the unnumbered front matter 1 to 6 (scan pages 7–12) before the text starts at 1 on scan page 13. In `poetic-edda` scan pages 292 (blank) and 293 (half title of the second part) carry the counted-on numbers 252 and 253; the pages that print 252 and 253 are 294 and 295. These places are in `printedNumberBreaks`. Of them, `odyssey-1` 333 and `poetic-edda` 294 were confirmed on images or stored text of the pages; the back-matter breaks were read in the stored text only.
- In `metamorphoses-1` the scan record counts on over the leaves after the text: scan pages 488–491 (the printer's imprint and blank leaves) carry 468–471. In `metamorphoses-2` the blank leaves 511–513 carry 501–503.
- Pages of front matter often have no number in either list although the page prints a roman numeral (`poetic-edda` 27, `hesiod-hymns` 53, `fasti-1` 32, `livy-1` 38). The numeral is in the page text.

### Digitiser notices removed

| Volume | Rule | Pages | Lines |
|---|---|---|---|
| `odyssey-1` | `internet-archive-notice` | 5 | 3 |
| `aeneid-2` | `internet-archive-notice` | 10 | 3 |
| `poetic-edda` | `internet-archive-notice` | 7 | 4 |
| `heimskringla-3` | `internet-archive-notice` | 7 | 4 |
| `smith-1`, `smith-2` | `internet-archive-notice` | 8 | 4 each |
| `smith-3` | `internet-archive-notice` | 6 | 4 |
| `hyginus` | `google-notice-page` | 1, 2 | 61 |
| `juengere-edda` | `google-library-stamp` | 8 pages | 14 |
| `juengere-edda` | `digitized-by-line` | 2, 371 | 2 |
| `juengere-edda` | `google-logo-line` | 362 pages | 362 |

Nothing was removed from the other 17 volumes. Every page image of `juengere-edda` carries the footer "Digitized by Google / Original from University of Michigan"; the recognition read the logo as a line of its own on 362 pages. The rules match whole lines by exact patterns taken from these scans (`tools/lib/notices.ts`, with unit tests on the real lines). A notice that was misread beyond the patterns stays in the text. One is known: scan page 4 of `bulfinch` is the leaf of the Internet Archive, and its four lines are stored as "Digitized by tine Internet Arciiive / in 2007 witii funding from / IVIicrosoft Corporation / littp://www.arcliive.org/details/ageoffableorstorOObulfiala" (the scan stored before 2026-12-23 had the notice read right, and it was removed). The page is outside the work and outside every part of the passage index.

### What the recognised text is like, volume by volume

Seen on the pages that were compared with their images. Recognition errors are not corrected.

- **Running heads and page numbers** are in the text of every volume, as the first or last lines of a page.
- **Loeb volumes** (`hesiod-hymns`, `iliad-*`, `odyssey-*`, `apollodorus-*`, `aeneid-*`, `metamorphoses-*`, `livy-1`, `plutarch-1`): the original on even scan pages, the translation on odd ones (seen on every image looked at; not proved for every page). Verse line numbers stand at the ends of lines ("… domorum 445"), sheet marks at the foot ("I 2 M 545", "VOL. I. Q"). Critical notes and footnotes stand below the text of their page.
- **Greek.** `hesiod-hymns` and `odyssey-2`: the Greek pages were recognised as Latin letters and are noise; they are tagged `und` and cannot be quoted. `iliad-1`, `iliad-2`, `odyssey-1`, `apollodorus-1`, `apollodorus-2`, `plutarch-1`: Greek letters, readable, with lines of junk between verse lines where the recognition took accents for a line of text. Greek words inside English text (Smith's *Dictionary*, notes) are mostly noise.
- `iliad-1`: the line numbers in the outer margin are cut by the scan ("3" for 305).
- `metamorphoses-1`, `metamorphoses-2`: on some Latin pages the line numbers of the margin stand together as lines of their own, away from their verses (`metamorphoses-1` 34). The blank backs at the ends of the books (`metamorphoses-1` 78, 142, 196, 256, 306, 360, 424; `metamorphoses-2` 72, 128, 188, 236, 308, 372, 438) and some half titles (`metamorphoses-1` 79, 307; `metamorphoses-2` 73, 237) hold lines of noise: the recognition read the print that shows through the paper. The half title "INDEX" of `metamorphoses-2` (439) has no recognised text. A reader pencilled English glosses between the Latin lines of `metamorphoses-2` 310 and 312 (seen on the images; other pages were not searched for them); a few stray marks stand in the text there.
- `iliad-2`: a black-and-white scan from the Digital Library of India; the two pages looked at are clean.
- `apollodorus-1`, `apollodorus-2`: a Greek page often holds two or three lines of Greek and a long English note; such pages are tagged `mixed`. A pencilled shelf mark at the foot of a page can be in the text (`apollodorus-1` 19).
- `fasti-1`: on Latin pages the line numbers stand in the left margin and are recognised as lines of their own; translation pages carry the page number in the running head ("MATUTA AND PORTUNUS 337") and Latin critical notes below the English text.
- `livy-1`: margin dates are joined to lines ("… over- B.C. 470"); section numbers stand inside the Latin lines.
- `poetic-edda`: line-end hyphens are `¬`; the wide space at the caesura is lost; the page number is written "[ 252 ]".
- `saxo`: Old Norse in footnotes is read poorly.
- `heimskringla-1`, `-2`, `-3`: **the chapter titles are printed in the margin and are not reliable in the text.** They appear either as separate short lines at the top of the page, away from their paragraph (`heimskringla-1` 494: "Chapter / XCVIII. / King / Swend's / marriage."), or joined to the ends of text lines and partly lost (`heimskringla-2` 389: "…ordered the people to be Chapter"; the number XXII is not in the text). The saga number of the margin ("SAGA VII.") is joined to the first line.
- `smith-1`, `-2`, `-3`: two columns, read left then right on all six pages looked at. The running head of the right column, and on odd pages the page number, stand in the middle of the page text, where the columns meet ("DION. / 1029"). Headwords keep their stress mark as an apostrophe ("EUDO'CIA"). Faint print gives more misreads in places ("nn upright").
- `bulfinch`: verse quotations keep their lines; sheet marks at the foot ("33*"). Outside the work the text holds library marks (scan pages 1–3, 504–506), the misread notice of the Internet Archive (4) and, on scan page 501, 127 lines of noise: a printed slip that advertises books for nurses is pasted there sideways (seen on the image). The frontispiece (8) has no text.
- `hyginus`: Latin throughout, preface and index included; index pages in two columns, read left then right.
- `juengere-edda`: Fraktur type. The long s is kept as `ſ` or read as "f" ("Befjongefchichte" for "Gefjongeschichte"), line-end hyphens are `⸗` or `-`, and misreads are frequent. The quote search maps `ſ` to "s" but cannot repair an "f".
- **Indexes** of names and numbers in two-language volumes are tagged `und`, `en` or `mixed`, page by page.

### The Egyptian volumes (task E2, 2026-12-25)

Sixteen volumes for the 13 Egyptian books, fetched on 2026-12-25 with the same tools and rules: 14 from the Internet Archive, `egipt-starozytny` and `swiecicki` from Polona. Together with the 33 volumes above that have text, the library holds 49.

| Volume | Item | Leaves in the scan | Scan pages stored | With text | With printed number | `text.txt`, bytes | Pages by tag |
|---|---|---|---|---|---|---|---|
| `book-of-the-dead-1` | `bookofdeadenglis0001unse` | 342 | 340 | 327 | 311 | 428,683 | en 324, und 16 |
| `book-of-the-dead-2` | `bookofdeadenglis0002unse` | 334 | 332 | 321 | 311 | 404,760 | en 317, und 15 |
| `book-of-the-dead-3` | `bookofdeadenglis0003unse` | 202 | 200 | 192 | 183 | 257,625 | en 192, und 8 |
| `book-of-the-dead-renouf` | `egyptianbookofde00reno` | 560 | 542 | 462 | 390 | 774,490 | en 456, und 86 |
| `legends-of-the-gods` | `india.history.resource.91924` | 377 | 377 | 348 | 266 | 387,429 | en 341, und 36 |
| `thrice-greatest-hermes-1` | `thricegreatesthe01hermuoft` | 514 | 510 | 496 | 493 | 874,134 | en 495, und 15 |
| `golden-ass` | `dli.ministry.00317` | 639 | 639 | 634 | 634 | 1,018,469 | en 328, la 296, mixed 2, und 13 |
| `herodotus-1` | `historyofherodo01hero` | 404 | 400 | 388 | 377 | 935,573 | en 386, und 14 |
| `herodot` | `rcin.org.pl.WA248_110993_F-24-040_herodot-dzieje_o_86668` | 708 | 708 | 699 | 679 | 1,488,403 | pl 698, und 10 |
| `diodorus-1` | `historicallibra01bootgoog` | 680 | 680 | 673 | 632 | 1,820,945 | en 671, und 9 |
| `gods-of-the-egyptians-1` | `cu31924092320500` | 658 | 658 | 580 | 454 | 996,645 | en 527, und 131 |
| `gods-of-the-egyptians-2` | `godsofegyptianso02budg` | 562 | 556 | 484 | 464 | 791,230 | en 442, und 114 |
| `breasted` | `developmentofrel00brea` | 412 | 406 | 398 | 377 | 731,711 | en 395, und 11 |
| `mythology-of-all-races-12` | `themythologyofal12alexuoft` | 568 | 564 | 482 | 440 | 885,604 | en 473, und 91 |
| `egipt-starozytny` | `d8e1af34-938e-4959-8eef-2b4741e66de2` | – | 44 | 37 | 32 | 118,383 | pl 37, und 7 |
| `swiecicki` | `d52b16c9-e3eb-455c-be15-7a1a3d8a6ddc` | – | 394 | 377 | 378 | 658,231 | pl 369, und 25 |
| **16 volumes** | | | **7,350** | **6,898** | **6,421** | **12,572,315** | |

**Title pages.** The title page of every volume was looked at on its image (640 pixels wide), and each agrees with `SOURCES.md`:

| Volume | Title page (leaf) |
|---|---|
| `book-of-the-dead-1`, `-2`, `-3` | 11 in each: Chicago, The Open Court Publishing Co.; London, Kegan Paul, Trench, Trübner & Co.; 1901 |
| `book-of-the-dead-renouf` | 7: "Privately printed for the Society of Biblical Archæology", London, 1904 |
| `legends-of-the-gods` | 3: "Egyptian Literature, Volume I. Legends of the Gods", London, Kegan Paul, Trench, Trübner & Co., 1912 |
| `thrice-greatest-hermes-1` | 9: London and Benares, The Theosophical Publishing Society, 1906 |
| `golden-ass` | 5: London, Heinemann; New York, Macmillan; MCMXV. "With an English translation by W. Adlington (1566), revised by S. Gaselee" |
| `herodotus-1` | 9: London, Macmillan and Co., 1890 |
| `herodot` | 6: Poznań, w komisie Jana Konstantego Żupańskiego, 1862 |
| `diodorus-1` | 4: London, for J. Davis, 1814 |
| `gods-of-the-egyptians-1`, `-2` | 6 and 13: Chicago, The Open Court Publishing Company; London, Methuen & Co.; 1904 |
| `breasted` | 7: New York, Charles Scribner's Sons, 1912. 8: "Published September, 1912" |
| `mythology-of-all-races-12` | 13: Boston, Marshall Jones Company, MDCCCCXVIII. 14: "Printed February, 1918" |
| `egipt-starozytny` | 4 (the cover): Kraków, Krakowska Spółka Wydawnicza, 1924 |
| `swiecicki` | 8: Warszawa, drukarnia A. T. Jezierskiego, no year. 9: the censor's permission, Warsaw, 19 February 1901 (old style) |

**Printed numbers.** The numbers that could be read at the head or foot of the pages were compared with the page markers by a script. In 15 volumes they agree, apart from single odd readings. In `diodorus-1` the scan record is one too high on scan pages 28 to 73, which print 25 to 70. The passage index gives the numbers that are printed; the markers, and with them `find.ts` and `names.ts`, keep those of the scan record.

**Gap.** Printed page 71 of `diodorus-1` is not in the scan: page 70 breaks off in the reign of Psammeticus, and scan page 74 is page 72 (`passages/checks/diodorus.md`).

**Repeats.** The title page of `golden-ass` is in the scan twice (0 and 5).

**Digitiser notices removed:** `book-of-the-dead-renouf`: `internet-archive-notice`, scan page 6, 4 lines; `herodotus-1`: `internet-archive-notice`, scan page 3, 4 lines; `herodot`: `rcin-watermark`, 678 pages, 678 lines; `diodorus-1`: `google-notice-page`, scan page 1, 29 lines; `gods-of-the-egyptians-2`: `internet-archive-notice`, scan page 3, 4 lines. In `herodot` ten lines of the watermark stand in the text still, misread or joined to other marks ("http://rcin.org.pl d-ro"): the rule takes only lines that hold nothing else.

## Language tags

Two rules exist (`tools/lib/lang.ts`). The eight Polona volumes were tagged with the page rule (`detectLanguage`) and keep their tags. The 25 Internet Archive volumes are tagged with the line rule (`detectLanguageByLines`). Both are described in `README.md`.

### The page rule and its limits

The share of a page's words that are among a language's frequent short words, measured on 12- to 30-line pieces of text of listed books (whole-book text from `archive.org/stream/`, and the Polona trial book):

| Text | Share of its own language's words | Share of another language's words |
|---|---|---|
| English (Bellows, *Poetic Edda*) | 25–38 % | under 2.5 % |
| German (*Die jüngere Edda*) | 15–32 % | under 2.5 % |
| Polish verse (Siemieński) | 12–25 % | under 2.5 % |
| Latin (Hyginus; Ovid in Miller's volume) | 7–20 %, Ovid's verse lowest | English words: under 2.5 % |
| Greek read as Latin-letter noise (Hesiod) | – | English words: mostly under 5 % |

The limits of the page rule sit between the two columns: English 12 %, German 10 %, Polish 8 %, Latin 6 %. The limit for Old Norse (10 %) is an estimate; no volume of the plan names Old Norse as one of its languages.

### Why the line rule was written

On real pages of the Latin and English volumes the page rule was wrong in both directions. A Latin page with English notes came out as `en` (`aeneid-1` 530, `aeneid-2` 498; the line rule says `mixed`). Latin pages came out as `und` (`aeneid-1` 220 and 382, `livy-1` 320; the line rule says `la`). The line rule gives each line a language and weighs the lines by their letters; then it asks which language the page **opens** with, because in these editions the main text stands at the top and the notes below.

Three defects of a first form of the line rule were found by the tally below and fixed before the volumes were stored in their present form: Greek pages of Apollodorus with two or three lines of Greek and a long English note were `en` (at least 23 pages in the two volumes); translation pages of the *Fasti* with Latin critical notes were `mixed` (12 pages); and Greek read as Latin-letter noise counted as English through its many "w" (`odyssey-2` 358).

### What was measured

**The facing parts, page by page.** In the 14 two-language volumes the part with facing pages was read off the stored text (for example scan pages 58–653 of `hesiod-hymns`, 26–597 of `aeneid-1`). In all of them the translation stands on odd scan pages and the original on even ones; this was seen on every image looked at and is not proved for every page.

| Side | Pages | Tags |
|---|---|---|
| Translation (odd) | 3,372 | `en` 3,338; `und` 34: 25 pages with fewer than 40 letters (section titles such as "BOOK VI"; in the two volumes of the *Metamorphoses* some of these have no recognised text at all) and 9 pages where the recognition made noise of a blank page, a half title or a plate (`hesiod-hymns` 341, 521; `apollodorus-2` 139; `metamorphoses-1` 79; `metamorphoses-2` 73; `plutarch-1` 113, 227, 329, 427) |
| Original (even) | 3,372 | **`en` 0.** `grc` 1,245; `la` 1,339; `mixed` 237 (of them 216 in the two Apollodorus volumes: Greek with long English notes); `und` 551 (of them 516 the noise-Greek pages of `hesiod-hymns` and `odyssey-2`; the rest: pages with fewer than 40 letters, five pages the recognition made little of, and the blank backs of `metamorphoses-1` and `metamorphoses-2` named above, read as noise) |

So inside the facing parts every translation page with enough text is `en`, and no page of the original is `en`.

**Ten random pages per Latin and English volume against the stored text** (`sample-pages.ts <volume> --count 10`, seed 20261223; `aeneid-1`, `aeneid-2`, `fasti-1`, `metamorphoses-1`, `metamorphoses-2`, `livy-1`): 60 of 60 tags are right. With no error in 60, the share of wrong tags is under 5 % with 95 % confidence; the tally above says more for the facing parts.

**At least three pages per Latin and English volume against the page images**: 22 pages, all tags right (table above).

**Not measured:** the tags outside the facing parts (introductions, appendices, indexes), beyond the pages in the samples. Introductions looked at are `en`; index pages are `und`, `en` or `mixed`.

### What the tags of a two-language volume mean

| Tag | In a Greek or Latin and English volume |
|---|---|
| `en` | Translation, introduction, English notes. Critical notes in Latin below a translation do not change the tag |
| `grc`, `la` | The original, with or without critical notes and a few notes in English |
| `mixed` | The original with a long English note below it, or a page of commentary or apparatus in both languages. Never a clean translation page inside the facing parts |
| `und` | Fewer than 40 letters; names and numbers; or Greek recognised as noise (`hesiod-hymns`, `odyssey-2`: all Greek pages). No tag of its own was made for noise Greek: it cannot be told from other unreadable text |

The pages of source 22 (`originals`) are therefore the pages tagged `grc`, `la` or `mixed`; in `hesiod-hymns` and `odyssey-2` the Greek has no usable text and must be read from the page images.

## An accident during task 1.3

`node tools/sources/fetch.ts --all --force` was run once by mistake. It fetched four stored Polona volumes again (`iliada-1`, `iliada-2`, `iliada-3`, `odyseja`) before it was stopped. The files came out byte for byte the same: no Polona folder changed, the eight Polona entries of the manifest are identical to the committed ones, and `verify.ts` passes. Since then only named volumes were fetched.

## Open points

1. Settled: no scan that could replace the later printing `plutarch-1` was found that the tools can index (the candidates are in the report of the task of 2026-12-23), and the owner removed the source on 2026-12-24.
2. **For the owner:** `odyssey-1` lacks printed pages 309–310. A passage of *Odyssey* 9.76–131 cannot be quoted in full from this scan.
3. The Polona reader link (`item-view/<id>?page=<n>`) is still untried (task 2.4).
4. Published quotes need the proofreading against the page image that `PLAN.md` section 7 asks for; for Greek and for Fraktur this is where most corrections will fall.
