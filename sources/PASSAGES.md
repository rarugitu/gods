# Passage addresses

How a passage of each source is cited, and on which scan page of which stored volume it sits.

A citation on the site names a source and a passage (`iliada`, `1.22–47`). This file and the tooling behind it answer three questions about such a citation: is the passage written in the one accepted form, which scan page holds it, and does a citation that also names a volume and a scan page point at the right page.

[`docs/SOURCES.md`](../docs/SOURCES.md) stays the authority on which books are used. [`README.md`](README.md) describes the stored text. Nothing here changes either.

```
sources/
  PASSAGES.md              this file
  passages/
    schemes.json           how each of the 25 sources is cited (written by hand)
    profiles.json          the shape of each indexed volume (written by hand)
    overrides.json         corrections, each one justified by a page image (written by hand)
    index/<volume>.json    the page index of a volume (built by the script, never edited)
tools/
  lib/passages.ts          addresses, indexes, resolving, checking a citation
  lib/passages-build.ts    building and verifying the indexes, sample draws
  sources/passages.ts      the commands
```

State on 2026-12-23: all 25 sources have a scheme, 5 of them confirmed against page images and 20 provisional. The eight Polona volumes are indexed. The Internet Archive volumes arrived in the library while this was being built and are **not indexed yet**; the procedure for them is in [Indexing a new volume](#indexing-a-new-volume).

## Schemes

One row per source. "Status" is `confirmed` when ten sample citations were checked against page images, and `provisional` when the scheme rests on `SOURCES.md` and on text that was read but not checked page by page. `schemes.json` says for each provisional scheme what was read (`basis`) and what must be confirmed before it counts (`toConfirm`).

| Source | Cited by | Example | Status |
| --- | --- | --- | --- |
| `hesiod` | work and line of the Greek text | `theogony 453–506` | provisional |
| `iliad` | book and line of the Greek text | `1.1–7` | provisional |
| `iliada` | book and line of Dmochowski's Polish | `1.22–47` | confirmed |
| `odyssey` | book and line of the Greek text | `1.1–7` | provisional |
| `odyseja` | book (pieśń) and printed page | `11 p. 284` | confirmed |
| `homeric-hymns` | number of the hymn and line | `2.1–3` | provisional |
| `apollodorus` | book, chapter, section; the Epitome by chapter, section | `library 1.6.1–3`, `epitome 5.1` | provisional |
| `aeneid` | book and line of the Latin text | `1.1–7` | provisional |
| `eneida` | book and line of the Polish | `1.90–94` | confirmed |
| `fasti` | book and line of the Latin text | `1.1–7` | provisional |
| `metamorphoses` | book and line of the Latin text | `1.1–7` | provisional |
| `przemiany` | book and line of Kiciński's Polish | `1.105–112` | confirmed |
| `livy` | book, chapter, section; the preface by section | `history 1.4.2` | provisional |
| `plutarch` | life, chapter, section | `romulus 2.3–6` | provisional |
| `poetic-edda` | poem and stanza, in Bellows's numbering | `voluspo 45–46` | provisional |
| `prose-edda` | part and Anderson's paragraph number | `gylfe 20–22` | provisional |
| `edda-lelewel` | edition and printed page | `1828 p. 45` | provisional |
| `saxo` | book and printed page | `2 p. 54` | provisional |
| `heimskringla` | saga and chapter | `ynglinga-saga 4` | provisional |
| `edition-notes` | volume and printed page, or volume and part | `iliada-3 p. 159`, `iliada-1 preface` | confirmed |
| `smith` | headword of the entry | `Zeus` | provisional |
| `bulfinch` | chapter and printed page | `3 p. 40` | provisional |
| `originals` | the source, then the passage in that source's scheme | `przemiany 1.76–88` | provisional (confirmed for the Latin pages of Przemiany) |
| `hyginus` | number of the fable | `2` | provisional |
| `juengere-edda` | part and chapter | `gylfaginning 26` | provisional |

`node tools/sources/passages.ts schemes` prints the same list from the data, with the English and Polish display form of each example.

Three decisions that are not obvious:

- **The Polish verse translations are cited by their own line count**, not by the count of the Greek or Latin. That is the count the books print and the only one a reader can find on the page. `iliada 1.22` is not `iliad 1.22`.
- **Odyseja is cited by book and printed page.** The 1873 printing has no line numbers, and its lines do not follow the Greek line for line.
- **The Latin pages of Przemiany have their own line count**, different from the Polish one. They are cited as `originals` with the address `przemiany <book>.<line>`, where the line is the number printed on the Latin page.

### Grammar

An address is plain text in one canonical form. `parseAddress` accepts only that form, and `canonicalAddress` gives it back letter for letter.

```
address  = item *( "; " item )
item     = [ work " " ] locator [ "–" end ]
locator  = level *( "." level )            numbers without leading zeros, from 1
         | [ level *( "." level ) " " ] "p. " page        schemes that end in a printed page
         | headword                                         dictionary entries
```

- A **work** is named when the source has several (`theogony 453`), or when the scheme says it is always named (`ynglinga-saga 4`). The ids are in `schemes.json`.
- A **range** is written with an en dash, never a hyphen. The end names only the levels that change: `1.22–47`, `1.605–2.5`, `library 1.6.1–3`. The end must come after the start.
- A **list** is joined by a semicolon and a space: `1.22; 2.5–9`.
- A **printed page** is arabic or lower-case roman: `11 p. 284`, `iliada-3 p. iv–vi`.
- `edition-notes` opens with the **volume** id, then `p. <printed page>` or the id of a part of that volume's index (`iliada-1 preface`, `iliada-2 argument-13`). A part is used where the pages carry no printed number.
- `originals` opens with the **source** whose original text is meant; the rest is an address of that source.
- Levels have a top where the scheme knows one (`iliada 25.1` is refused: 24 books).

The display forms come from `formatAddress(source, address, "en" | "pl")`: `Iliada 1.22–47`; `Odyseja, book 11, p. 284` and `Odyseja, pieśń 11, s. 284`; `Theogony 453–506` and `Teogonia 453–506`; `Przemiany 1.76–88 (Latin text)` and `Przemiany 1.76–88 (tekst łaciński)`; `…, s.v. Zeus` and `…, hasło Zeus`. They are defaults for the site to start from; the names of works are in `schemes.json`.

## The page index

`passages/index/<volume>.json` says what stands on each scan page of one volume. It is built from the stored text, `profiles.json` and `overrides.json`, and from nothing else: building twice gives the same bytes, and `verify` fails if the stored file is not what the build gives.

```json
{
  "format": 1,
  "volume": "przemiany-1",
  "text": { "sha256": "2cca…6621", "pages": 420 },
  "pageCount": 420,
  "printed": [{ "from": 53, "to": 415, "first": 2, "style": "arabic" }],
  "people": { "kicinski": "B. Kiciński" },
  "parts": [
    { "id": "life-of-ovid", "kind": "notes", "title": "O życiu i pismach P. Owidiusza Nazona", "pages": [12, 32], "role": "essay" },
    { "id": "book-4", "kind": "text", "title": "Księga 4", "pages": [279, 334],
      "source": "przemiany", "division": [4], "side": "translation", "translator": "kicinski",
      "spans": [[280, 1, 18], [282, 19, 48]], "counted": [286], "breaks": [[308, -6]] },
    { "id": "notes-1", "kind": "notes", "title": "Przypisy do księgi 1", "pages": [107, 128], "role": "notes", "about": [1] }
  ]
}
```

- `text` is the checksum and page count of the stored text the index was built from. An index whose checksum is not the one in `library/volumes.json` is stale: `loadIndex` refuses it, so no check can lean on it. `"text": null` marks an index written by hand for a volume whose text gives nothing to build from; it is checked for consistency only.
- `printed` gives the printed page number of scan pages, in runs: scan page `from` carries number `first`, and so on up to `to`. Pages outside every run have no printed number. See [Printed page numbers](#printed-page-numbers).
- `parts` lists what the volume holds, in page order. `pages` is the first and last scan page.
  - `kind: "text"` is text of a listed work. `source` and `division` (the levels above the last one: `[4]` is book 4; with `work` where the source has several) say which. `side` is `translation` or `original` in a volume that prints both. `translator` is a key of `people` and is recorded **per part**, because one volume can have two translators (Eneida: books 1–9 Dmochowski, 10–12 Jakubowski).
  - `kind: "notes"` is what the edition adds: prefaces, arguments, notes, essays, glossaries. `role` says which; `about` names the book it belongs to; `by` names the writer where the book itself does. These are the pages that can be cited as `edition-notes`.
  - `kind: "other"` is title pages, lists of subscribers, mottoes: not citable.
- `spans` of a text part: `[scan page, first, last]`, the first and last number of the last address level on that page. For a line scheme these are lines; for a page scheme (`odyseja`) the printed page, twice. In a two-language volume the spans of a part skip every other page.
- `counted` lists pages whose numbers were not read on the page but follow by counting from a neighbour that was read, with every line accounted for.
- `estimated` lists pages whose numbers are a spread between two pages that were read, because the lines counted between them do not add up (the recognition lost lines). `maxError` is the most lines such a page can be off. `checkCitation` accepts a citation of an estimated page that is at most `maxError` lines from the index, and says that it is an estimate.
- `breaks` records where the **printed** numbering itself breaks: `[scan page, step]`. A negative step means the numbers step back at that page (some numbers stand for two lines each); a positive one means they jump ahead (some numbers stand for no line). `resolve` gives both pages for a doubled number and says so.
- `entries` (dictionaries): headword to scan pages. `partial: true` means that only some entries are listed, so a headword that is missing cannot be called wrong.

Part ids made by the build: `book-<n>`, `book-<n>-original`, `argument-<n>`, `notes-<n>`. All others come from the profile.

## Commands

```
node tools/sources/passages.ts schemes
node tools/sources/passages.ts build <volume>… | --all   [--dry-run] [--root <folder>]
node tools/sources/passages.ts verify [--complete]
node tools/sources/passages.ts resolve <source> "<address>"
node tools/sources/passages.ts page <volume> <scan page>
node tools/sources/passages.ts check <source> "<address>" <volume> <scan page>
node tools/sources/passages.ts sample <source> [--seed 20261223] [--count 10] [--volumes a,b]
```

Exit status 0 means yes (built, in order, found, citation right); 1 means a finding (problems, not found, mismatch, cannot be checked); 2 means the command was not understood.

- `build` writes the index of each named volume and prints the build report: every override used, every number that was read but not used, every stretch that is counted or estimated, every break. `--dry-run` prints the report and writes nothing. Read the report; it is the list of places worth a look at the page.
- `verify` checks the schemes (every example parses and reads back, provisional schemes say what to confirm), rebuilds every index in memory and compares it with the stored file byte for byte, checks every index against itself (pages exist, parts do not overlap, lines run on from page to page except at recorded breaks, books fit the scheme), and reports overrides that the build did not use. It lists stored volumes without an index; with `--complete` that is a failure too.
- `resolve iliada "1.567"` gives volume, scan page, printed page, what the page holds and the translator.
- `page eneida 424` gives what a scan page holds: `eneida 12.437–462, W. Jakubowski`.
- `check iliada 1.567 iliada-1 45` answers `mismatch: iliada 1.567 sits on scan page 46 (printed 25) of iliada-1, not on scan page 45, which holds iliada 1.541–566`. For a volume without an index the answer is `unchecked: cannot be checked: volume iliad-1 is not indexed`.
- `sample` draws citations for the check against page images. The draw depends only on the seed and the indexes, spreads over the books, and prints for each sample the line of stored text that should be found on the image.

The unit tests are `tests/unit/passages.test.ts` and `tests/unit/passages-build.test.ts`; they run on made-up volumes in `tests/unit/fixtures/passages/` and need no network. The fixture holds built indexes too, and a test fails when they are not what the build gives. After a change to the build that is meant to change them, rebuild them with `node tools/sources/passages.ts build --all --root tests/unit/fixtures/passages` and read the difference before keeping it.

### From code

```ts
import { parseAddress, formatAddress, resolve, addressesOnPage, checkCitation } from "tools/lib/passages.ts";

parseAddress("iliada", "1.22–47");                  // Address; throws PassagesError with the reason
tryParseAddress("iliada", "1.22-47");               // { ok: false, message: "… a range is written with an en dash (–), not a hyphen" }
formatAddress("odyseja", address, "pl");            // "Odyseja, pieśń 11, s. 284"
resolve("iliada", "1.567");                         // { status: "found" | "not-found" | "not-indexed", items, notIndexed, message }
addressesOnPage("eneida", 424);                     // { printed, parts, addresses: [{ source, address, translator, approximate }] } or null
checkCitation({ source, passage, volume, page });   // { status: "ok" | "mismatch" | "invalid" | "unchecked", message, approximate?, places? }
```

`unchecked` is not a pass. It means the tooling cannot say: the volume has no index, or a partial index does not list the entry. A check that needs certainty must treat it as open.

## How an index is built

The build reads the stored text of a volume page by page. What it needs to be told is in the volume's **profile**; what it gets wrong is corrected by an **override**.

### Profiles

`profiles.json` has one entry per indexed volume:

- `parts`: the parts a person has to name, with their scan pages: title pages, prefaces, essays, glossaries. Each can give a `head`, a word of its heading; the build fails unless that word stands at the top of the part's first page, so a profile cannot drift from the text unnoticed.
- `text`: where the books of the work are and how they are laid out.
  - `source`, `pages` (first and last scan page of the books), `books` (first and last book number), `bookTitle`.
  - `separator`: what stands between two books. `prose-after-gap`: a half title and a page of prose, the argument (Iliada, Odyseja, Eneida). `prose`: prose pages without a half title. `notes-head`: pages of notes with a word in their running head, given as `notesHead` (Przemiany: `PRZYPISY`).
  - `numbers`: where the numbers of the address are. `running-head`: a line number in the head of each page, with `runningHead` saying what it means, `first-line` or `lines-before`. `margin`: a number at the end of every fifth line. `printed-page`: no line numbers; the address ends in the printed page.
  - `sides`: for a volume with the original facing the translation, the language tag of each side (`{ "translation": "pl", "original": "la" }`). Pages are told apart by the `lang` of their markers.
  - `translators`: who translated which books. `argument`, `notes`: titles of the parts before and after each book.
- `people`: the names behind the keys used in `translators` and `by`.

The build fails when it does not find exactly the books the profile states. It never guesses a book that is not there.

### Printed page numbers

The `printed` label of a page marker comes from the scan library and is not always the number on the page. The build keeps a run of labels only if numbers read in the heads of its pages confirm it; a run that nothing confirms is renumbered from a confirmed neighbour when the heads agree with that, and dropped otherwise. The report says which. Pages that open a book or carry a half title usually print no number; they take the number that the sequence implies.

### Line numbers

For each book the build collects, page by page, the number of verse lines and the line numbers it can read (in the head, or at line ends). It then looks for the longest chain of read numbers that agree with the line counts between them, and fills the pages between by counting.

- Lines that are not verse are left out: the running head, signatures, a turned-over end of a line, a note in prose at the foot.
- A number that fits neither neighbour is dropped and reported as "read but not used". Most are misreadings (`3oo`, `Ljio`, a lost first digit).
- Where the count between two read numbers does not add up, the pages between are marked `estimated`.
- A break in the printed numbering is accepted only between two numbers that are firm: read at least twice on their page, or set by an override. It is recorded in `breaks` and reported.

A page that is `read` or `counted` is exact as far as the stored text can tell. The sample checks below found no error on such pages; an error there would be a fault of the build and must be fixed in the build, not papered over.

### Overrides

`overrides.json` holds corrections. Each names a volume and one of:

- `printed`: `{ from, to, first, style }`, the printed numbers of a run of scan pages (`first: null`: they carry none);
- `page` with `class`: `E` empty, `S` short, `V` verse, `P` prose;
- `page` with `firstLine`: the number of the first line of the page;
- `page` with `lines`: how many line numbers the page takes up.

Each must give `reason`, what the page shows, and `seen`, which page image was looked at and when. **An override is written only after looking at the page image**, never from the stored text alone and never from memory of the work. `verify` fails on an override that the build does not use, so a correction cannot outlive its cause.

Fourteen overrides are in force, all seen on 2026-12-23:

| Volume | Scan page | Override | Why |
| --- | --- | --- | --- |
| `odyseja` | 82 | printed 73 | the page reads "PIEŚŃ DRUGA. 73"; the label of the scan library was missing |
| `odyseja` | 97 | class prose | the argument of book 3; show-through made it look like verse |
| `przemiany-1` | 81, 83, 85 | first lines 401, 421, 457 | Latin book 1: the printed numbering steps back nine lines at scan page 83 and jumps ten at 85 |
| `przemiany-1` | 151 | 39 line numbers | Latin book 2: the numbers jump ten inside the page (325 at the fifteenth line, 340 at the twentieth) |
| `przemiany-1` | 155, 157 | first lines 381, 398 | Latin book 2: the numbering steps back ten lines at scan page 157 |
| `przemiany-1` | 179 | first line 722 | Latin book 2: the numbers of the page were misread; the numbering jumps ten at scan page 181 |
| `przemiany-1` | 241, 243, 245 | first lines 398, 426, 461 | Latin book 3: "435" printed for 430 on scan page 243; the numbering jumps five at 245 |
| `przemiany-1` | 306, 308 | first lines 377, 401 | Polish book 4: the numbering steps back six lines at scan page 308; 401–406 stand for two lines each |

## What the Polish editions showed

Found while indexing, and confirmed on page images.

- **Iliada (1800–1801).** The running head "w. N" gives the number of lines **before** the page: under "w. 566" the first line is 567. The notes of volume 3 cite lines the same way and agree with this reading. The first page of a book has no head and no printed page number. Volume 3 holds no text of the poem: essays, remarks and an index of names, all `edition-notes`. The recognition loses lines on some pages, which is where the estimated stretches come from (28 pages of 622, at most 7 lines off; a look at scan page 262, inside such a stretch, found the index right).
- **Odyseja (1873).** No line numbers. Left-hand pages carry their number beside "ODYSSEJA", right-hand pages beside the name of the book; the first page of a book carries none. The scan library's labels were wrong for several runs and are corrected from the heads (five runs in the index).
- **Eneida (1809).** Numbers at the end of every fifth line. Books 10–12 are Jakubowski's; the index records it per book. The front matter is numbered in roman.
- **Przemiany (1825–1826).** Latin on left-hand pages, Polish on right-hand pages, each with its own count at every fifth line; notes after each book ("PRZYPISY"), which cite the Polish by page and line ("Str. 125 w. 684": the index puts 2.684 on printed page 125). Margin numbers are sometimes set a line off (volume 2, scan page 334). **The printed numbering has breaks**: six between pages of volume 1, five of them on the Latin side, each recorded in `breaks` and listed above, and one inside a Latin page (scan page 151), which the index can only show as a page that takes up 39 numbers on 29 lines. The Latin numbering of volumes 2 and 3 showed no break in the stored text, but its numbers are often misread, so a break that hides behind misread numbers on both sides would not be found by the build. Latin line numbers of Przemiany should be read off the page image when a citation depends on them.

## Sample check

The "done when" of this task: for each source, ten sample citations lead to the right page, checked against the page image.

Method: `node tools/sources/passages.ts sample <source>` with the default seed 20261223 and ten samples; the image of each resolved scan page was fetched from Polona and looked at; the verdict is "right" when the cited line or page is on that image where the index says. For a line, the sample names the line of stored text that the address should be and its place on the page; that line was found at that place on the image, and where the page prints a number near it, the number agreed. All 40 samples were right. Later fixes to the build changed four indexes (`iliada-1`, `iliada-2`, `eneida`, `przemiany-1`) on pages that were not sampled; the draw was repeated after the last build and gives the same 40 lines, with the same page and the same place on the page for each.

No sample fell on an estimated page. Those are marked in the index and reported by `check`.

### `iliada`

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.567 | iliada-1 | 46 | 25 | right | head "w. 566"; first line of the page |
| 19.225 | iliada-2 | 206 | 199 | right | head "w. 204"; 21st line |
| 10.61 | iliada-1 | 274 | 253 | right | head "w. 48"; 13th line |
| 14.246 | iliada-2 | 55 | 48 | right | head "w. 230"; 16th line |
| 12.208 | iliada-1 | 342 | 321 | right | head "w. 204"; 4th line |
| 13.8 | iliada-2 | 10 | – | right | first page of book 13, no printed number; 8th line |
| 7.442 | iliada-1 | 211 | 190 | right | head "w. 438"; 4th line |
| 24.635 | iliada-2 | 352 | 345 | right | head "w. 620"; 15th line |
| 5.4 | iliada-1 | 132 | 111 | right | first page of book 5; the number 111 follows from the sequence and is not printed; 4th line |
| 20.344 | iliada-2 | 231 | 224 | right | head "w. 334"; 10th line |

### `odyseja`

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 2 p. 85 | odyseja | 94 | 85 | right | head "PIEŚŃ DRUGA. 85" |
| 15 p. 375 | odyseja | 388 | 375 | right | head "PIEŚŃ PIĘTNASTA. 375" |
| 20 p. 481 | odyseja | 494 | 481 | right | head "PIEŚŃ DWUDZIESTA. 481" |
| 4 p. 126 | odyseja | 135 | 126 | right | left-hand page, head "126 ODYSSEJA."; the book follows from the half titles around it |
| 24 p. 564 | odyseja | 577 | 564 | right | the number cannot be made out on this page; the facing scan page 578 shows 565 and scan page 584 shows 571 |
| 1 p. 49 | odyseja | 56 | 49 | right | first page of book 1, unnumbered: "Muzo! męża wyśpiewaj…" |
| 16 p. 407 | odyseja | 420 | 407 | right | head "PIEŚŃ SZESNASTA. 407" |
| 22 p. 532 | odyseja | 545 | 532 | right | left-hand page, head "532 ODYSSEJA." |
| 10 p. 251 | odyseja | 264 | 251 | right | first page of book 10, unnumbered: "EOL — LESTRYGONY — KIRKA" |
| 13 p. 334 | odyseja | 347 | 334 | right | left-hand page, head "334 ODYSSEJA." |

### `eneida`

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.739 | eneida | 65 | 30 | right | first line of the page; 740 printed on the next line |
| 8.379 | eneida | 283 | 248 | right | 380 printed on the next line |
| 10.111 | eneida | 337 | 302 | right | the line after the one marked 110; Jakubowski's book |
| 3.348 | eneida | 114 | 79 | right | 16th line of a page that opens with 333 |
| 12.440 | eneida | 424 | 389 | right | 440 printed on that line; Jakubowski's book |
| 2.8 | eneida | 68 | 33 | right | first page of book 2; 8th line |
| 7.779 | eneida | 265 | 230 | right | 4th line of a page that opens with 776 |
| 11.711 | eneida | 397 | 362 | right | 15th line of a page that opens with 697; Jakubowski's book |
| 5.4 | eneida | 161 | 126 | right | first page of book 5; 4th line |
| 6.627 | eneida | 221 | 186 | right | 10th line of a page that opens with 618 |

### `przemiany`

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.729 | przemiany-1 | 104 | 53 | right | first line of the page; 730 on the next line |
| 8.459 | przemiany-2 | 188 | 181 | right | 23rd line of a page that opens with 437 |
| 14.91 | przemiany-3 | 230 | 219 | right | 15th line of a page that opens with 77 |
| 2.420 | przemiany-1 | 158 | 107 | right | 420 printed on that line |
| 10.342 | przemiany-2 | 340 | 333 | right | 4th line of a page that opens with 339 |
| 11.7 | przemiany-3 | 14 | 3 | right | first page of book 11; the number 3 follows from the sequence; 7th line |
| 4.734 | przemiany-1 | 330 | 279 | right | 4th line of a page that opens with 731 |
| 9.631 | przemiany-2 | 278 | 271 | right | 17th line of a page that opens with 615 |
| 13.3 | przemiany-3 | 138 | 127 | right | first page of book 13; the number 127 follows from the sequence; 3rd line |
| 5.448 | przemiany-1 | 388 | 337 | right | 12th line of a page that opens with 437 |

### `edition-notes` and `originals`

Not asked for by the task, and fewer than ten each; done to see that the two derived sources resolve as well.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| edition-notes `iliada-1 preface` | iliada-1 | 8 | – | right | "PRZEDMOWA." opens on the page |
| edition-notes `iliada-2 argument-13` | iliada-2 | 9 | – | right | "TREŚĆ XIĘGI XIII." |
| edition-notes `iliada-3 p. 114` | iliada-3 | 129 | 114 | right | head "114 O TŁUMACZACH" |
| edition-notes `odyseja p. 478` | odyseja | 491 | 478 | right | the argument of book 20; no number printed on the page |
| edition-notes `eneida p. 125` | eneida | 160 | 125 | right | "125", "Treść Xięgi V." |
| edition-notes `przemiany-1 p. 152` | przemiany-1 | 203 | 152 | right | head "152 PRZYPISY." |
| originals `przemiany 2.760` | przemiany-1 | 181 | 130 | right | first line of the Latin page; 749 ends the page before |
| originals `przemiany 2.722–749` | przemiany-1 | 179 | 128 | right | "750" is printed where 740 belongs |
| originals `przemiany 10.285–303` | przemiany-2 | 335 | 328 | right | 285 on the first line; a Polish note stands below line 303 |

These nine, and the pages behind the overrides, were chosen or drawn for the purpose and are not a random sample of the Latin pages.

## Indexing a new volume

For a volume that has just been fetched into the library. Work on one volume at a time.

1. **Read the volume.** Page through `library/<volume>/text.txt` and note: where the front matter ends, where each book or part begins and what its first page looks like, where the address numbers stand (running head, margin, inside the text), which pages are notes, and which language each page has in its marker. Look at a few page images to see what the recognition dropped: `node tools/sources/page-image.ts <volume> <scan page> <file.jpg>`. Fetch images one at a time, with pauses.
2. **Settle the scheme.** Compare what you see with the source's entry in `schemes.json`. If the book does not match it, change the scheme and say why in `basis`; do not bend the book to the scheme. Work through the `toConfirm` list of the entry.
3. **Write the profile** in `profiles.json`: the named parts with a `head` word each, and the `text` block. Add translators and editors to `people` only as the book names them.
4. **Build without writing**: `node tools/sources/passages.ts build <volume> --dry-run`. A failure says what the text did not match. Read the whole report.
5. **Look at the page behind every doubt.** Each break, each estimated stretch with a large error, each firm-looking number that was not used. If the page shows that the build is wrong, add an override with `reason` and `seen`. If the same fault shows on many pages, the build needs a fix and a test, not twenty overrides.
6. **Build, then verify**: `build <volume>`, `verify`.
7. **Sample check.** `sample <source> --seed 20261223`; fetch and look at the image of each sample; if one is wrong, fix the index or the build, never the sample, and draw again with the same seed. Add the table to this file and set the scheme to `confirmed` when ten are right and its `toConfirm` list is empty.
8. Check a few pages the other way round with `page <volume> <scan page>`.

### What the build can and cannot do today

The build knows three ways of numbering (`running-head` with one number, `margin`, `printed-page`) and three ways of telling books apart. That covers the Polish editions. The Internet Archive volumes need more, and **none of it is written yet**. What was seen in their stored text on 2026-12-23, without checking page images:

- **Loeb volumes with verse** (`iliad`, `odyssey`, `hesiod-hymns`, `aeneid`, `fasti`, `metamorphoses`): the original on left-hand pages (`lang=grc` or `la`) with line numbers at line ends, the English prose on right-hand pages. The original side is close to what `margin` with `sides` does today. The English side cannot be counted, because it is prose. Its range comes either from the running head where it prints one ("THE ILIAD, I. 146-172") or from the page it faces (Metamorphoses prints only "METAMORPHOSES BOOK I"). This needs a new way of numbering that reads a **range** from the head, with roman book numbers, and a rule that a translation page takes the range of the original page beside it. Greek text is often recognised badly; count lines, do not read them. Notes at the foot of both pages must be cut off: they are not text of the work.
- **Loeb volumes with prose** (`apollodorus`, `livy`, `plutarch`): the head of the English page gives book, chapter and sections ("THE LIBRARY, I. vu. 2--4", "BOOK I. iv. 9-v. 5"). Roman numerals are misread ("vu" for "vii"), so a chain of heads must be fitted the way line numbers are, and a head can span two chapters. The last level of a span is then a section, and one section can run over two pages: `verify` already allows the last unit of a page to open the next. Frazer's notes fill half of many pages of Apollodorus.
- **Stanzas and numbered paragraphs** (`poetic-edda`, `prose-edda`): the number opens the stanza or paragraph ("15. Then said Ganglere"). Foot-notes open with a number too and must be told apart, by position on the page and by sequence. The one head looked at reads "Poetic Edda" and names no poem.
- **Chapters** (`heimskringla`, `bulfinch`, `juengere-edda`, `hyginus`): a heading opens each unit. The recognition of `hyginus` (a Google scan) and of `juengere-edda` (Fraktur) is poor; a hand index may be the honest answer for both.
- **Printed pages** (`saxo`): `printed-page` works once the nine books are found; the one head looked at ("SAXO GRAMMATICUS", misread) names no book.
- **Dictionary** (`smith`): entries open with the headword in capitals. With about 3,700 pages in two columns, index the entries that are cited, as a hand index with `"partial": true`.

A new way of numbering belongs in `tools/lib/passages-build.ts`, with fixture pages and tests in `tests/unit/`, before it is used on a real volume. Where a volume resists, write a **hand index**: an index file with `"text": null`, made by looking at page images, with the parts and spans or entries that are needed. `verify` checks it for consistency and lists it as written by hand. It is not rebuilt, so every entry in it must be right when it is written.

Until a volume is indexed, citations into it cannot be checked. The tooling says exactly that, and nothing should read it as a pass.
