# How the source texts are fetched

Task 1.2 of [`docs/PLAN.md`](../docs/PLAN.md): the method, and the trial that tested it. Written on 2026-12-23. The format of the stored files is in [`README.md`](README.md).

## Status

| Part | State |
|---|---|
| Polona: text page by page, printed page numbers, page images | Works. Trial book fetched and checked against five page images |
| Internet Archive: list of files, text without page breaks | Works |
| Internet Archive: text page by page, printed page numbers, page images | **Not tested.** The sandbox blocks the hosts that serve these files. The code is written against the documented file formats and tested on hand-made samples only |

**The "done when" of task 1.2 is met for the Polona book and not for the Internet Archive book.**

## Hosts

| Host | Needed for | State on 2026-12-23 |
|---|---|---|
| `polona.pl` | Everything from Polona, images included | Reachable |
| `archive.org` | Item metadata (`/metadata/<id>`), whole-book text (`/stream/…_djvu.txt`) | Reachable |
| `dn790003.ca.archive.org`, `ia800407.us.archive.org`, `ia600407.us.archive.org` and the other data nodes (`*.us.archive.org`, `*.ca.archive.org`, `*.eu.archive.org`) | Every file under `archive.org/download/<id>/…`, page images included: `archive.org` redirects there | Blocked (HTTP 403, "Approval required"). Tried eight times between 13:22 and 13:58 UTC, always blocked |

No way around the block was tried. `archive.org/stream/` serves only the whole-book text; for every other file of an item it answers with the item's web page.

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

| What | Address | State |
|---|---|---|
| File list and record | `https://archive.org/metadata/<id>` | Works. All 26 listed items have a `*_djvu.xml` and a `*_page_numbers.json` file |
| Text page by page | `https://archive.org/download/<id>/<name>_djvu.xml` | Blocked |
| Printed page numbers | `https://archive.org/download/<id>/<name>_page_numbers.json` | Blocked |
| Page image | `https://archive.org/download/<id>/page/leaf<N>_w<width>.jpg` | Blocked. `archive.org` accepts the address and redirects to a data node |
| Whole-book text, no page breaks | `https://archive.org/stream/<id>/<name>_djvu.txt` | Works. Not used for the library: it has no pages |

How the fetch is meant to work (`fetchArchive` in `tools/sources/fetch.ts`, `tools/lib/djvuxml.ts`, `tools/lib/fetchers.ts`):

- `_djvu.xml` holds one `OBJECT` element per page, with a `PARAM name="PAGE"` such as `poeticedda00edda_0005.djvu` and the words in `PARAGRAPH` / `LINE` / `WORD` elements. The number at the end of the PAGE value is taken as the **leaf number** and becomes the scan page index. Each LINE becomes a line, with an empty line between paragraphs.
- `_page_numbers.json` holds `pages: [{ leafNum, pageNumber, … }]`. `pageNumber` becomes the printed number of that leaf.
- The image of a leaf is asked for by leaf number.

**Not tested, to be settled by the first real fetch (task 1.3):**

1. That the two file formats are as the code expects. The samples in `tests/unit/fixtures/` were written by hand from the documented shape of these files, not copied from a real item.
2. That the number in the PAGE value is the leaf number that `_page_numbers.json` and the image address use. If an item leaves leaves out of its text file, the three could count differently. The five-page check against images will show it.
3. The image address.
4. The size of `_djvu.xml`: 6 to 17 MB for most volumes, but 99, 111 and 125 MB for the three volumes of Smith's *Dictionary*. The fetch reads the file into memory, which Node can do; if the download proves too slow, the items also have `_hocr_searchtext.txt.gz` with `_hocr_pageindex.json.gz` (3 to 4 MB per Smith volume), which would need a second reader.

**What was learned from the whole-book text** (four items read through `archive.org/stream/`):

- Words broken at a line end: `poeticedda00edda` (recognised with ABBYY) marks them with `¬` (848 lines), and also has plain hyphens at line ends (262). The three items recognised with Tesseract have plain hyphens only. The quote search treats both the same way.
- `poeticedda00edda` carries the Internet Archive's notice near the front ("Digitized by the Internet Archive in 2019 with funding from …"). `hyginifabulaeed01hygigoog` opens with Google's notice pages in English and Italian, badly recognised ("This is a digitai copy of a book that was prcscrvod for gcncrations…"). The removal rules were written from these two.
- `hesiodhomerichym00hesi_0` (Hesiod, row 1): the Greek pages were recognised as Latin-letter noise ("Modoas Ieepinbev aovdjow…"), not as Greek. Its Greek pages will be tagged `und`, not `grc`. The English pages are not affected. Items whose record names Greek as a recognition language (`iliadmurray01homeuoft`, `odyssey01home`, the two Apollodorus volumes, `plutarchslives01plutuoft`) may be better; that is not known yet.

## Language limits

The share of a page's words that are among a language's frequent short words, measured on 12- to 30-line pieces of text of listed books (whole-book text from `archive.org/stream/`, and the trial book):

| Text | Share of its own language's words | Share of another language's words |
|---|---|---|
| English (Bellows, *Poetic Edda*) | 25–38 % | under 2.5 % |
| German (*Die jüngere Edda*) | 15–32 % | under 2.5 % |
| Polish verse (Siemieński) | 12–25 % | under 2.5 % |
| Latin (Hyginus; Ovid in Miller's volume) | 7–20 %, Ovid's verse lowest | English words: under 2.5 % |
| Greek read as Latin-letter noise (Hesiod) | – | English words: mostly under 5 % |

The limits in `tools/lib/lang.ts` sit between the two columns: English 12 %, German 10 %, Polish 8 %, Latin 6 %. The limit for Old Norse (10 %) is an estimate; no volume of the plan names Old Norse as one of its languages. The pieces of text were not real pages, so the limits should be looked at again when the first two-language volume is in the library: its `pagesByLanguage` should show about as many English pages as pages of the original.

## What task 1.3 has to do

1. When the data nodes are reachable: `node tools/sources/fetch.ts poetic-edda`, then the five-page check for it (`sample-pages.ts`, `page-image.ts`), and add its rows to the table above. Fix the reader if the files differ from what it expects.
2. `node tools/sources/fetch.ts --all`. It skips what is stored. About 20 seconds per Polona volume; the time per Internet Archive volume is not known.
3. Look at `pagesByLanguage`, `removed` and `printedNumberBreaks` of each new volume in `volumes.json`.
4. `node tools/sources/verify.ts --complete` must pass.
