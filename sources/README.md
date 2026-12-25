# Source library

The listed printings of [`docs/SOURCES.md`](../docs/SOURCES.md) as text, page by page. Agents write from these files, and a script proves that every quote is in the book.

`SOURCES.md` stays the authority on which books are used and in which order. Nothing here changes that.

```
sources/
  README.md            this file: the format and its rules
  FETCH-METHOD.md      how the text is fetched, the trials, and what the fetch found
  NAMES.md             the name map: how each source names each god, and how to search by it
  PASSAGES.md          passage addresses: the scheme of each source and the page indexes
  fetch-plan.json      which scan of "Where to read" is which volume
  names/               the name map: gods.json and one file per source
  passages/            schemes.json, and per volume a profile, overrides and a page index;
                       checks/<source>.md records the check of a scheme against page images
  library/
    volumes.json       the manifest: one entry per stored volume
    <volume>/text.txt      the text of the volume, one marker per scan page
    <volume>/images.json   where the page images are (Polona volumes only)
```

Page images are not stored. They are fetched when a page has to be compared with its text.

## Sources and volumes

- A **source** is a row of the ranked list in `SOURCES.md`. Its ID is the `ID` column (`hesiod`, `poetic-edda`). Citations use these IDs.
- A **volume** is one scan of the "Where to read" table. One scan can serve two sources (`hesiod-hymns` serves `hesiod` and `homeric-hymns`), and one source can have several volumes (`iliad-1`, `iliad-2`).
- Sources 19 (`edition-notes`) and 22 (`originals`) have no scans of their own: they are the introductions and notes, and the Greek, Latin or Old Norse pages, of the same volumes.

`fetch-plan.json` lists every scan of "Where to read" in table order. For each it adds what the table does not say: the volume ID, the languages of the volume, the printing of that one volume where a cell covers several, and whether the scan has recognised text. The two scans of Lelewel's *Edda* have none, and the plan records why. A check proves that plan and table agree (`tools/sources/verify.ts`).

## The text file

`library/<volume>/text.txt` is UTF-8 text in Unicode form NFC, with `\n` line ends. It holds every scan page of the volume, in order, each one opened by a marker line:

```
␌[[page 20 printed="13" lang=pl]]
O HOMERZE I ODYSSEI.

nie miłości własnej słuchaczów, na czem zyskiwał ich
```

- `␌` stands for the form feed character (U+000C). Every marker line starts with it, and no line of page text can hold it, so a marker cannot be mistaken for text. `grep -c $'^\f' text.txt` counts the pages.
- `page` is the **scan page index**: the page index of a Polona scan, counted from 0, or the leaf number of an Internet Archive scan. Indexes rise through the file. Pages without text are kept, with a marker and no text.
- **Internet Archive volumes: the index is not the position in the file.** The scan record leaves out colour cards, tissue leaves and rejected shots; they have no marker, and their numbers are passed over. Most volumes start at page 1, and some jump inside the book (`heimskringla-1` goes from 43 to 48). Always take the index from the marker; never count markers. The image of a page is asked for by this index. The manifest lists the leaves that were left out.
- `printed` is the page number printed on the page, as the scan library records it. It is written as a JSON string and left out when the library records none. It comes from the library's page list, not from our reading of the page, and such lists have errors: in the Polona trial book ten of 577 numbers are wrong (`FETCH-METHOD.md`). Treat it as a help for finding a page, not as proof. The manifest lists the places where the numbers stop running on (`printedNumberBreaks`); look at the page image there. The scan page index is the reliable address.
- For an Internet Archive volume the number comes from the scan record (`scandata.xml`), and from `page_numbers.json` where the scan record has none. Three things to know: a number can stand twice in a volume (a publisher's list at the back starts again at 1); roman numerals are small letters in some volumes and capitals in others, whatever the page prints, so compare them without regard to case; and front-matter pages often carry no number although the page prints one. `FETCH-METHOD.md`, "Printed numbers", has the details.
- `lang` is the language tag of the page (below).
- After the marker comes the text of the page: one line per printed line, as recognised.

The exact pattern of a marker line is in `tools/lib/library.ts` (`MARKER_PATTERN`).

### What is done to the recognised text

The text is stored as the scan library's recognition gives it. Recognition errors are **not** corrected: letters, diacritics, digits and punctuation are never changed. Only this is done (`cleanPageText` in `tools/lib/text.ts`):

- Unicode NFC; line ends become `\n`.
- Tabs and no-break spaces become spaces; runs of spaces become one; spaces at the ends of lines and empty lines at the start and end of a page are dropped.
- Control characters and the byte-order mark are dropped.
- A hyphen that the recognition marked as a line-break hyphen (a soft hyphen, U+00AD) is written `¬`, so that it is visible. The Internet Archive uses the same sign.

### Reading order (Polona)

Polona's recognition files do not always list the text blocks of a page from top to bottom: on about one page in seven of the trial book some block was out of place, and on some the last lines of the page came first. On a page with one column the blocks are therefore put in order by their position on the page, top to bottom (`readingOrder` in `tools/lib/alto.ts`). A page with columns keeps the order of the file. Lines and words inside a block are never moved. The manifest counts the pages this was done to (`pagesReordered`).

### What is removed

Only notices that the digitiser added. Each removal is recorded in the manifest (`removed`: the rule, the pages, the number of lines and characters). The rules are in `tools/lib/notices.ts`:

| Rule | Removes |
|---|---|
| `google-notice-page` | The whole text of Google's front pages ("This is a digital copy of a book that was preserved for generations…", in any language): a page within 15 pages of either end of the scan that names Google three times or more |
| `internet-archive-notice` | The leaf the Internet Archive inserts: from the line that starts "Digitized by the Internet Archive" to the line with the `archive.org/details/` address, at most ten lines |
| `google-library-stamp` | The stamp on the pages of a Google scan of a library's copy: a line that names Google and ends with "UNIVERSITY OF MICHIGAN"; a line that holds only "Original from"; a line that holds only "UNIVERSITY OF MICHIGAN", if the page has another part of the stamp |
| `digitized-by-line` | A line that holds only "Digitized by" and one or two more words (the stamp at the foot of Google and Microsoft scans) |
| `google-logo-line` | A line that holds only the word "Google"; as the last line of a page also "Go gle", "Gongle" and "Gogle", as the logo was misread |
| `rcin-watermark` | A line that holds only `http://rcin.org.pl`, the watermark of RCIN, the repository of the institutes of the Polish Academy of Sciences, also where the host was misread by a letter or a sign |

Each rule matches whole lines by an exact pattern taken from the listed scans, and the unit tests quote those lines. A notice that the recognition misread beyond the patterns stays in the text. What was removed from which volume is in `FETCH-METHOD.md`.

A page whose text is removed stays in the file, with its marker and no text.

## Language tags

Two-language editions print the original on one page and the translation on the facing page. The tag of each page keeps them apart.

| Tag | Meaning |
|---|---|
| `en`, `pl`, `la`, `de`, `grc`, `non` | English, Polish, Latin, German, ancient Greek, Old Norse |
| `mixed` | Two of the volume's languages on one page |
| `und` | Not determined: too little text, or no language of the volume was recognised |

The tag is a statistical guess about the page, made from the languages the plan names for the volume. Two rules exist in `tools/lib/lang.ts`. In a volume with one language they give the same result: a page with fewer than 40 letters is `und`, every other page has the volume's language, title pages and indexes included.

**The page rule** (`detectLanguage`) tagged the eight Polona volumes:

1. Fewer than 40 letters: `und`.
2. A volume with one language: that language. No statistics are used.
3. If Greek is a language of the volume: Greek letters are at least half of all letters → `grc`; at least a quarter → `mixed`.
4. Otherwise each other language of the volume counts as present when enough of the page's words are among its most frequent short words (English 12 %, German 10 %, Polish 8 %, Latin 6 %, Old Norse 10 %). One language present: that tag. Two: `mixed`. None: `und`.

**The line rule** (`detectLanguageByLines`) tags the 25 Internet Archive volumes. It was written because the page rule mistook Latin pages with English notes for English pages (`FETCH-METHOD.md`).

1. Fewer than 40 letters: `und`. A volume with one language: that language.
2. Each line gets a language or none. Greek: at least half of the line's letters are Greek letters. Otherwise the words of the line are signs: a frequent short word of a language; where English stands against Latin, also a word with a "w" or an English ending, or a word with a Latin ending. The line has the language with the most signs, if there are at least two and more than for any other language.
3. A language is present on the page if its lines hold at least 15 % of the page's letters. None present: `und`.
4. The page **opens** with the language of at least two of its first three lines that have a language (lines with fewer than 12 letters are passed over). In these editions the main text stands at the top and the notes below it.
5. Two languages present: the opening language, if its lines hold at least 60 % of the letters; otherwise `mixed`.
6. One language present: `mixed` if the page opens with another language; otherwise that language, if its lines hold at least half of the letters; otherwise `und`.

What the tags mean in a two-language volume:

- `en`: translation, introduction or English notes. Latin critical notes below a translation do not change the tag.
- `grc`, `la`: the original, with or without critical notes and a few English notes.
- `mixed`: the original with a long English note below it (216 pages of the two Apollodorus volumes), or commentary in both languages.
- `und`: too little text; pages of names and numbers (indexes, contents); and Greek pages of scans whose recognition did not read Greek and produced Latin-letter noise. That is every Greek page of `hesiod-hymns` and `odyssey-2`: their Greek cannot be quoted from the stored text.

Inside the facing parts of the 13 two-language volumes no page of the original is tagged `en`, and every translation page with at least 40 letters is `en`, except five pages where the recognition made noise of a blank page or a plate. The measurement is in `FETCH-METHOD.md`, "Language tags". Outside the facing parts (introductions, indexes) the tags were only sampled.

## Finding a quote

`findQuote(volume, quote, { page?, lang?, allowSplit? })` in `tools/lib/library.ts` searches a quote **word for word** and returns the scan pages it stands on. The quote and the page are first brought into the same form (`normaliseForSearch` in `tools/lib/text.ts`):

- Unicode NFC.
- Ligature signs are written out (ﬁ → fi); long s (ſ) becomes s.
- Every kind of single quote mark and apostrophe becomes `'`; every kind of double quote mark (“ ” „ « ») becomes `"`, and so do `''` and `,,`.
- Every kind of dash and hyphen becomes `-`.
- A hyphen, `¬` or soft hyphen at the end of a line, between two letters, matches a hyphen or nothing. Whether such a hyphen belongs to the word ("well-" / "known") or only breaks it ("some-" / "thing") cannot be known from the page.
- White space: line breaks and runs of spaces count as one space, and white space next to a punctuation mark is ignored. So spacing only matters between two words.

Nothing else is ignored. Letters, diacritics, capitals, digits and punctuation marks must agree exactly, and no word may be left out. "Zeusa" does not match "Zewsa", and "cora" does not match "córa".

**A quote starts and ends with a whole word** (`quotePattern` in `tools/lib/text.ts`). Where the quote starts with a letter, a combining mark or a digit, none of these may stand directly before it on the page, and where it ends with one, none may stand directly after it. So "mortal gods" is not found in "immortal gods". The place where a hyphen at the end of a line cut a word counts as the inside of that word: "mortal gods" is not found in "im-" / "mortal gods" either. A hyphen inside a line does divide words ("known" is found in "well-known"), because it cannot be told from a dash. An end of the quote that is a punctuation mark is not held to this rule.

Limits to know:

- The search runs page by page. A quote that crosses a page break is not found by default. With `allowSplit: true`, and only when the quote stands whole on no page, it is reported as a `split` match under all of these conditions:
  - The quote is cut between two of its words: at a space, or next to a punctuation mark. It is never cut inside a word, and each part holds at least one letter or digit. Each part is searched as a quote of its own, so each starts and ends with a whole word. The longest first part is tried first.
  - The first part **ends** its page, and the second part **starts** the next page with the same language tag. That page is the first with the same tag among the four pages that follow among the pages searched, and it is at most four scan page indexes on (`SPLIT_REACH`). With `page`, the first part must be on that page.
  - Between the two parts may stand only lines **without a lower-case letter**: page numbers, running heads in capitals, sheet marks. The search tries each page as it is and without the run of such lines at the foot of the first page or at the head of the second. A line with a lower-case letter there (running text, a note, a running head in small letters) cannot be told from words the quote leaves out, so the quote is then not found.

  Two parts that merely stand somewhere on the two pages are no match. A split match is still weaker evidence than one run of words; a check that accepts it should say so. A quote that crosses a page break inside a hyphenated word is never found: cite the two parts.
- The stored text is recognised text with errors (for the trial book: `é` read as `e`, `ł` as `l` or `!`, lost dashes). A quote must be copied from the stored text to be found, and a quote that goes on a page of the site is proofread against the page image (`PLAN.md`, section 7).

## The manifest

`library/volumes.json` has one entry per stored volume, in plan order:

| Field | Content |
|---|---|
| `id`, `sources`, `label`, `printing`, `languages` | From the plan: volume ID, the source IDs it serves, what it is, its printing as `SOURCES.md` states it, its languages |
| `origin.provider`, `origin.id`, `origin.scanUrl` | `archive.org` or `polona`; the item identifier or object UUID; the scan as `SOURCES.md` links it |
| `origin.textFormat` | What the text was built from: `alto` (Polona) or `djvu-xml` (Internet Archive) |
| `origin.fetched` | Every address that was fetched to build the volume |
| `origin.record` | Title, imprint and similar fields as the library's own record gives them. The record's `date` is the library's cataloguing, not the printing: see the title pages in `FETCH-METHOD.md`. For an Internet Archive volume also: `leaves` (photographs in the scan), `leavesLeftOut` (leaf numbers that are not pages of the readable book, with their kind), `titleLeafInScanRecord` (the leaf the scan's operator marked as the title page; wrong for two volumes), `printedNumbers` (how many printed numbers came from which list), `ocr` (the recognition program, where the record names it) |
| `fetchedOn` | The day (UTC) this text was first fetched. A later fetch that brings the same text keeps the date |
| `pageCount`, `pagesWithText`, `pagesWithPrintedNumber`, `pagesByLanguage`, `pagesReordered` | Counts over the pages of `text.txt` |
| `printedNumberBreaks` | Scan pages whose printed number does not continue the numbers before it. A number that only passes over left-out leaves is no break |
| `removed` | The digitiser notices that were removed |
| `files` | Each stored file of the volume with its `sha256` and size in bytes |

`images.json` (Polona only) lists, per scan page, the ID of the page image and the address pattern to fetch it with. Internet Archive images are addressed by leaf number, which is the scan page index, and need no file: `https://archive.org/download/<item>/page/leaf<index>_w<width>.jpg`. The Archive's reader opens at a page by its **position** in the file, counted from 0, which differs from the index when leaves were left out (`ARCHIVE.reader` in `tools/lib/fetchers.ts`).

## Tools

All tools are TypeScript run directly by Node 24, with no dependencies.

| Command | Does |
|---|---|
| `node tools/sources/list.ts` | Prints every source with its rank. `--scans` adds the scans; `--check <id>…` exits 1 if an ID is unknown |
| `node tools/sources/fetch.ts <volume>…` | Fetches volumes into the library. `--all` fetches every volume of the plan that is not stored; `--force` fetches again; `--list` shows the plan and what is stored; `--cache=<folder>` keeps the downloaded files of Internet Archive items in a folder outside the repository and reads them from there the next time |
| `node tools/sources/verify.ts` | Verifies checksums, the manifest, the plan and `SOURCES.md` against each other. `--complete` also fails while any scan is neither stored nor recorded as having no text |
| `node tools/sources/page-image.ts <volume> <page> <file.jpg>` | Downloads the image of one scan page, to compare it with the text. `--width <pixels>` sets the size |
| `node tools/sources/sample-pages.ts <volume>` | Draws five scan pages at random (seeded, so the draw can be repeated) for a check against the images. `--count <n>` and `--seed <n>` change the draw |
| `node tools/sources/find.ts <pantheon>/<id>` | Finds the places where the sources name a god, through the name map. See [`NAMES.md`](NAMES.md) |
| `node tools/sources/names.ts verify` | Checks the name map against the stored text; the other commands of `names.ts` fill and inspect it. See [`NAMES.md`](NAMES.md) |
| `node tools/sources/passages.ts resolve <source> "<address>"` | Gives the scan pages of a passage; `schemes`, `modes`, `page`, `check`, `sample`, `build` and `verify` are the other commands. See [`PASSAGES.md`](PASSAGES.md) |
| `node --test "tests/unit/*.test.ts"` | The unit tests |

For code, `tools/lib/library.ts` is the reader: `listVolumes()`, `loadVolume(id)` → `{ meta, pages: [{ index, printed, lang, text }] }`, `findQuote(…)`, `verifyChecksums()`. `tools/lib/sources.ts` reads `SOURCES.md`: `loadSources()`, `sourceById(id)`, `rankOf(id)`, `scansOf(id)`.

## Rules for changing the library

- Never edit `text.txt` by hand: `verify.ts` fails on any change. If the text of a scan is wrong, the page image wins for the quote in question; the stored text stays as recognised.
- A new or changed scan is first a change to `SOURCES.md` (a protected file: the owner decides). Then the plan follows, then `fetch.ts`.
- Fetching the same scan twice gives the same files, byte for byte, as long as the scan library serves the same recognition.
- Fetch again by naming the volumes (`fetch.ts <volume>… --force`). `--all --force` fetches every stored volume again; do not use it.
- If the sandbox blocks a host, `fetch.ts` stops for that volume and names the host. The tools do not work around a block.

## Known defects of the scans

Found when the library was built; details and evidence in `FETCH-METHOD.md`.

- `odyssey-1`: printed pages 309 and 310 are not in the scan (the English of *Odyssey* 9.76–104 and the Greek of 9.105–131).
- `juengere-edda`: printed pages 246 and 247 are in the scan twice (scan pages 253–254 and 255–256). A quote from them can be found on two scan pages.
- `iliad-1`: the leaf with printed pages 1 and 2 stands before the contents (scan page 12 is page 2).
- `metamorphoses-1`, `metamorphoses-2`: until 2026-12-23 the scans were later reprints, of 1951 and 1958; they are now the 1929 printings that `SOURCES.md` names. For `plutarch-1`, a reprint of 1959, no such scan was found, and the owner removed the source on 2026-12-24.
- `metamorphoses-1`, `metamorphoses-2`: the blank backs at the ends of the books (scan pages 78, 142, 196, 256, 306, 360, 424 of volume 1; 72, 128, 188, 236, 308, 372, 438 of volume 2) hold lines of noise, read from the print that shows through the paper. In volume 2 a reader's pencilled glosses stand between the Latin lines of scan pages 310 and 312.
- `bulfinch`: the notice of the Internet Archive on scan page 4 was misread by the recognition and is not removed (four lines); scan page 501 holds noise from a pasted slip. Both pages are outside the work. (Until 2026-12-23 the scan was a third edition without a year on its title page; it is now the edition of 1855.)
- `hesiod-hymns`, `odyssey-2`: the Greek pages have no usable text.
- The three *Heimskringla* volumes: chapter titles are printed in the margin and stand in the text out of place or cut.
- Smith's *Dictionary*: the running head of the right column stands in the middle of the page text, between the two columns.
