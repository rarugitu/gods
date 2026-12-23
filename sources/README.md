# Source library

The listed printings of [`docs/SOURCES.md`](../docs/SOURCES.md) as text, page by page. Agents write from these files, and a script proves that every quote is in the book.

`SOURCES.md` stays the authority on which books are used and in which order. Nothing here changes that.

```
sources/
  README.md            this file: the format and its rules
  FETCH-METHOD.md      how the text is fetched, and the trial that proved it
  fetch-plan.json      which scan of "Where to read" is which volume
  library/
    volumes.json       the manifest: one entry per stored volume
    <volume>/text.txt      the text of the volume, one marker per scan page
    <volume>/images.json   where the page images are (Polona volumes only)
```

Page images are not stored. They are fetched when a page has to be compared with its text.

## Sources and volumes

- A **source** is a row of the ranked list in `SOURCES.md`. Its ID is the `ID` column (`hesiod`, `poetic-edda`). Citations use these IDs.
- A **volume** is one scan of the "Where to read" table. One scan can serve two sources (`hesiod-hymns` serves `hesiod` and `homeric-hymns`), and one source can have several volumes (`iliad-1`, `iliad-2`).
- Sources 20 (`edition-notes`) and 23 (`originals`) have no scans of their own: they are the introductions and notes, and the Greek, Latin or Old Norse pages, of the same volumes.

`fetch-plan.json` lists every scan of "Where to read" in table order. For each it adds what the table does not say: the volume ID, the languages of the volume, the printing of that one volume where a cell covers several, and whether the scan has recognised text. The two scans of Lelewel's *Edda* have none, and the plan records why. A check proves that plan and table agree (`tools/sources/verify.ts`).

## The text file

`library/<volume>/text.txt` is UTF-8 text in Unicode form NFC, with `\n` line ends. It holds every scan page of the volume, in order, each one opened by a marker line:

```
␌[[page 20 printed="13" lang=pl]]
O HOMERZE I ODYSSEI.

nie miłości własnej słuchaczów, na czem zyskiwał ich
```

- `␌` stands for the form feed character (U+000C). Every marker line starts with it, and no line of page text can hold it, so a marker cannot be mistaken for text. `grep -c $'^\f' text.txt` counts the pages.
- `page` is the **scan page index**, counted from 0: the leaf number of an Internet Archive scan, the page index of a Polona scan. Indexes rise through the file. Pages without text are kept, with a marker and no text.
- `printed` is the page number printed on the page, as the scan library records it. It is written as a JSON string and left out when the library records none. It comes from the library's page list, not from our reading of the page, and such lists have errors: in the trial book ten of 577 numbers are wrong (`FETCH-METHOD.md`). Treat it as a help for finding a page, not as proof. The manifest lists the places where the numbers stop running on (`printedNumberBreaks`); look at the page image there. The scan page index is the reliable address.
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
| `internet-archive-notice` | The leaf the Internet Archive inserts: from "Digitized by the Internet Archive" to the line with the `archive.org/details/` address |
| `digitized-by-line` | A line that holds only "Digitized by" and one or two more words (the stamp at the foot of Google and Microsoft scans) |
| `google-logo-line` | A line that holds only the word "Google" |

A page whose text is removed stays in the file, with its marker and no text.

## Language tags

Two-language editions print the original on one page and the translation on the facing page. The tag of each page keeps them apart.

| Tag | Meaning |
|---|---|
| `en`, `pl`, `la`, `de`, `grc`, `non` | English, Polish, Latin, German, ancient Greek, Old Norse |
| `mixed` | Two of the volume's languages on one page |
| `und` | Not determined: too little text, or no language of the volume was recognised |

The tag is a statistical guess about the page, made by `detectLanguage` in `tools/lib/lang.ts` from the languages the plan names for the volume:

1. Fewer than 40 letters: `und`.
2. A volume with one language: that language. No statistics are used.
3. If Greek is a language of the volume: Greek letters are at least half of all letters → `grc`; at least a quarter → `mixed`.
4. Otherwise each other language of the volume counts as present when enough of the page's words are among its most frequent short words (English 12 %, German 10 %, Polish 8 %, Latin 6 %, Old Norse 10 %). One language present: that tag. Two: `mixed`. None: `und`.

The limits were set from text of the listed books (see `FETCH-METHOD.md`). Two things follow from the rule:

- In a volume with one language, every page with text has that tag, title pages and indexes included.
- In two-language volumes, pages of names and numbers (indexes, contents) come out as `und`. So do Greek pages of scans whose recognition did not read Greek and produced Latin-letter noise. The English pages are still told apart from them, which is what the tag is for.

## Finding a quote

`findQuote(volume, quote, { page?, lang?, allowSplit? })` in `tools/lib/library.ts` searches a quote **word for word** and returns the scan pages it stands on. The quote and the page are first brought into the same form (`normaliseForSearch` in `tools/lib/text.ts`):

- Unicode NFC.
- Ligature signs are written out (ﬁ → fi); long s (ſ) becomes s.
- Every kind of single quote mark and apostrophe becomes `'`; every kind of double quote mark (“ ” „ « ») becomes `"`, and so do `''` and `,,`.
- Every kind of dash and hyphen becomes `-`.
- A hyphen, `¬` or soft hyphen at the end of a line, between two letters, matches a hyphen or nothing. Whether such a hyphen belongs to the word ("well-" / "known") or only breaks it ("some-" / "thing") cannot be known from the page.
- White space: line breaks and runs of spaces count as one space, and white space next to a punctuation mark is ignored. So spacing only matters between two words.

Nothing else is ignored. Letters, diacritics, capitals, digits and punctuation marks must agree exactly, and no word may be left out. "Zeusa" does not match "Zewsa", and "cora" does not match "córa".

Limits to know:

- The search runs page by page. A quote that crosses a page break is not found by default. With `allowSplit: true` it is reported as a `split` match when its first words are on one page and the rest on the next page with the same language tag (at most four scan pages on). A split match is weaker evidence, because page headings and notes stand between the two parts; a check that accepts it should say so. A quote that crosses a page break inside a hyphenated word is never found: cite the two parts.
- The stored text is recognised text with errors (for the trial book: `é` read as `e`, `ł` as `l` or `!`, lost dashes). A quote must be copied from the stored text to be found, and a quote that goes on a page of the site is proofread against the page image (`PLAN.md`, section 7).

## The manifest

`library/volumes.json` has one entry per stored volume, in plan order:

| Field | Content |
|---|---|
| `id`, `sources`, `label`, `printing`, `languages` | From the plan: volume ID, the source IDs it serves, what it is, its printing as `SOURCES.md` states it, its languages |
| `origin.provider`, `origin.id`, `origin.scanUrl` | `archive.org` or `polona`; the item identifier or object UUID; the scan as `SOURCES.md` links it |
| `origin.textFormat` | What the text was built from: `alto` (Polona) or `djvu-xml` (Internet Archive) |
| `origin.fetched` | Every address that was fetched to build the volume |
| `origin.record` | Title, imprint and similar fields as the library's own record gives them |
| `fetchedOn` | The day (UTC) this text was first fetched. A later fetch that brings the same text keeps the date |
| `pageCount`, `pagesWithText`, `pagesWithPrintedNumber`, `pagesByLanguage`, `pagesReordered` | Counts over the pages of `text.txt` |
| `printedNumberBreaks` | Scan pages whose printed number does not continue the numbers before it |
| `removed` | The digitiser notices that were removed |
| `files` | Each stored file of the volume with its `sha256` and size in bytes |

`images.json` (Polona only) lists, per scan page, the ID of the page image and the address pattern to fetch it with. Internet Archive images are addressed by leaf number and need no file (this address is not yet tested: see `FETCH-METHOD.md`).

## Tools

All tools are TypeScript run directly by Node 24, with no dependencies.

| Command | Does |
|---|---|
| `node tools/sources/list.ts` | Prints every source with its rank. `--scans` adds the scans; `--check <id>…` exits 1 if an ID is unknown |
| `node tools/sources/fetch.ts <volume>…` | Fetches volumes into the library. `--all` fetches every volume of the plan; `--force` fetches again; `--list` shows the plan and what is stored |
| `node tools/sources/verify.ts` | Verifies checksums, the manifest, the plan and `SOURCES.md` against each other. `--complete` also fails while any scan is neither stored nor recorded as having no text |
| `node tools/sources/page-image.ts <volume> <page> <file.jpg>` | Downloads the image of one scan page, to compare it with the text |
| `node tools/sources/sample-pages.ts <volume>` | Draws five scan pages at random (seeded, so the draw can be repeated) for a check against the images |
| `node --test "tests/unit/*.test.ts"` | The unit tests |

For code, `tools/lib/library.ts` is the reader: `listVolumes()`, `loadVolume(id)` → `{ meta, pages: [{ index, printed, lang, text }] }`, `findQuote(…)`, `verifyChecksums()`. `tools/lib/sources.ts` reads `SOURCES.md`: `loadSources()`, `sourceById(id)`, `rankOf(id)`, `scansOf(id)`.

## Rules for changing the library

- Never edit `text.txt` by hand: `verify.ts` fails on any change. If the text of a scan is wrong, the page image wins for the quote in question; the stored text stays as recognised.
- A new or changed scan is first a change to `SOURCES.md` (a protected file: the owner decides). Then the plan follows, then `fetch.ts`.
- Fetching the same scan twice gives the same files, byte for byte, as long as the scan library serves the same recognition.
- If the sandbox blocks a host, `fetch.ts` stops for that volume and names the host. The tools do not work around a block.
