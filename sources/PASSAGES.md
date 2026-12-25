# Passage addresses

How a passage of each source is cited, and on which scan page of which stored volume it sits.

A citation on the site names a source and a passage (`iliada`, `1.22–47`). This file and the tooling behind it answer three questions about such a citation: is the passage written in the one accepted form, which scan page holds it, and does a citation that also names a volume and a scan page point at the right page.

[`docs/SOURCES.md`](../docs/SOURCES.md) stays the authority on which books are used. [`README.md`](README.md) describes the stored text. Nothing here changes either.

```
sources/
  PASSAGES.md                  this file
  passages/
    schemes.json               how each of the 37 sources is cited (written by hand)
    profiles/<volume>.json     the shape of one indexed volume (written by hand)
    overrides/<volume>.json    its corrections, each justified by a page image (written by hand)
    index/<volume>.json        the page index of a volume (built by the script, never edited)
    hand-indexes.json          the seals of the indexes written by hand (written by `seal`)
    excluded/<volume>.json     the text of a volume that is never used (written by hand)
    checks/<source>.md         the sample check of a source; a confirmed scheme must have one
tools/
  lib/passages.ts              addresses, indexes, resolving, checking a citation
  lib/passages-build.ts        the core of the build; verifying the indexes; sample draws
  lib/passages-pages.ts        what the build knows about a page; lines of verse
  lib/passages-fit.ts          fitting read numbers and counted lines together
  lib/passages-modes/          one module per layout, separator, numbering mode, running head
    types.ts                   what a mode is
    registry.ts                the list of modes: one line per mode
    testing.ts                 a build context for the unit tests of a mode
  sources/passages.ts          the commands
```

Profiles, overrides and indexes are **one file per volume**, and every mode is a module of its own, so that several people can index different volumes at the same time without editing the same file. The files that are shared are `schemes.json`, `passages-modes/registry.ts` and this document; see [Working side by side](#working-side-by-side).

State on 2026-12-25: all 37 sources have a scheme, 36 of them confirmed against page images and one, `originals`, provisional. All 51 volumes have a page index: 49 are built from the stored text, and the two scans of Lelewel's *Edda*, which have no recognised text, are indexed by hand. `node tools/sources/passages.ts verify --complete` passes. The Polish printings are described in this file; the sample table of every confirmed source is in `passages/checks/<source>.md`, for the other sources with what the volume showed. (`plutarch`, indexed on 2026-12-23, was removed with its scheme, index and check file when the owner took it off the list on 2026-12-24.)

## Schemes

One row per source. "Status" is `confirmed` when sample citations were checked against page images (ten for a source with text of its own), and `provisional` when the scheme rests on `SOURCES.md` and on text that was read but not checked page by page. `schemes.json` says for a provisional scheme what was read (`basis`) and what must be confirmed before it counts (`toConfirm`). The last column says where the sample check is written down.

| Source | Cited by | Example | Status | Sample check |
| --- | --- | --- | --- | --- |
| `hesiod` | work and line of the Greek text | `theogony 453–506` | confirmed | `checks/hesiod.md` |
| `iliad` | book and line of the Greek text | `1.1–7` | confirmed | `checks/iliad.md` |
| `iliada` | book and line of Dmochowski's Polish | `1.22–47` | confirmed | below |
| `odyssey` | book and line of the Greek text | `1.1–7` | confirmed | `checks/odyssey.md` |
| `odyseja` | book (pieśń) and printed page | `11 p. 284` | confirmed | below |
| `homeric-hymns` | number of the hymn and line | `2.1–3` | confirmed | `checks/homeric-hymns.md` |
| `apollodorus` | book, chapter, section; the Epitome by chapter, section | `library 1.6.1–3`, `epitome 2.3` | confirmed | `checks/apollodorus.md` |
| `aeneid` | book and line of the Latin text | `1.1–7` | confirmed | `checks/aeneid.md` |
| `eneida` | book and line of the Polish | `1.90–94` | confirmed | below |
| `fasti` | book and line of the Latin text | `1.1–7` | confirmed | `checks/fasti.md` |
| `metamorphoses` | book and line of the Latin text | `1.1–7` | confirmed | `checks/metamorphoses.md` |
| `przemiany` | book and line of Kiciński's Polish | `1.105–112` | confirmed | below |
| `livy` | book, chapter, section; the preface by section | `history 1.4.2`, `preface 6` | confirmed | `checks/livy.md` |
| `poetic-edda` | poem and stanza, in Bellows's numbering; two prose pieces by printed page | `voluspo 45–46`, `drap-niflunga p. 448` | confirmed | `checks/poetic-edda.md` |
| `prose-edda` | part and Anderson's paragraph number; parts without numbers by printed page | `gylfe 20–22`, `poetical-diction p. 175` | confirmed | `checks/prose-edda.md` |
| `edda-lelewel` | edition and printed page | `ed-1828 p. 45` | confirmed | `checks/edda-lelewel.md` |
| `saxo` | book and printed page | `2 p. 54` | confirmed | `checks/saxo.md` |
| `heimskringla` | saga and chapter; the Ynglinga Saga only | `ynglinga-saga 4` | confirmed | `checks/heimskringla.md` |
| `book-of-the-dead` | chapter and printed page; the texts outside the chapters by printed page | `chapters 125 p. 360`, `other-texts p. 4` | confirmed | `checks/book-of-the-dead.md` |
| `book-of-the-dead-renouf` | chapter and printed page | `17 p. 35` | confirmed | `checks/book-of-the-dead-renouf.md` |
| `legends-of-the-gods` | printed page | `p. 43` | confirmed | `checks/legends-of-the-gods.md` |
| `egipt-starozytny` | printed page | `p. 8` | confirmed | `checks/egipt-starozytny.md` |
| `isis-and-osiris` | chapter of the treatise | `12` | confirmed | `checks/isis-and-osiris.md` |
| `golden-ass` | book and chapter; book 11 only | `11.5` | confirmed | `checks/golden-ass.md` |
| `herodotus` | book and chapter; book 2 only | `2.42` | confirmed | `checks/herodotus.md` |
| `herodot` | book and chapter; book 2 only | `2.42` | confirmed | `checks/herodot.md` |
| `diodorus` | book and printed page; book 1 only | `1 p. 20` | confirmed | `checks/diodorus.md` |
| `edition-notes` | volume and printed page, or volume and part | `iliada-3 p. 159`, `iliada-1 preface` | confirmed | below, and in the check file of each source |
| `smith` | headword of the entry | `Zeus` | confirmed | `checks/smith.md` |
| `bulfinch` | chapter and printed page | `3 p. 40` | confirmed | `checks/bulfinch.md` |
| `gods-of-the-egyptians` | volume and printed page | `vol-2 p. 114` | confirmed | `checks/gods-of-the-egyptians.md` |
| `breasted` | printed page | `p. 30` | confirmed | `checks/breasted.md` |
| `mueller` | printed page | `p. 92` | confirmed | `checks/mueller.md` |
| `swiecicki` | printed page; the Egyptian half only | `p. 300` | confirmed | `checks/swiecicki.md` |
| `originals` | the source, then the passage in that source's scheme | `przemiany 1.76–88` | provisional (confirmed for the Latin pages of Przemiany) | below |
| `hyginus` | number of the fable and printed page; the opening genealogies by printed page | `fabulae 139 p. 17`, `genealogies p. 11` | confirmed | `checks/hyginus.md` |
| `juengere-edda` | part and chapter | `gylfaginning 26` | confirmed | `checks/juengere-edda.md` |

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
locator  = level *( "." level )            numbers without leading zeros, from 1;
                                                          the last may carry a letter ("929a")
         | [ level *( "." level ) " " ] "p. " page        schemes that end in a printed page
         | headword                                         dictionary entries
```

- A **work** is named when the source has several (`theogony 453`), or when the scheme says it is always named (`ynglinga-saga 4`). The ids are in `schemes.json`.
- A **range** is written with an en dash, never a hyphen. The end names only the levels that change: `1.22–47`, `1.605–2.5`, `library 1.6.1–3`. The end must come after the start.
- A **number with a letter** (`theogony 929a`, `epitome 6.15b`) names a passage that the edition numbers so, because it adds lines to the received count. Only a scheme whose last level says `"lettered": true` in `schemes.json` has them: `hesiod`, `homeric-hymns` and the Epitome of `apollodorus`. The lettered passages stand after their number and before the next: 929, 929a … 929t, 930. So `927–929` ends with line 929, as it always did, `927–930` runs across the lettered lines, and both ends of a range are written in full: `929a–929t`, never `929a–t`. A letter the edition does not print (`929u`) is found nowhere.
- A **list** is joined by a semicolon and a space: `1.22; 2.5–9`.
- A **printed page** is arabic or lower-case roman: `11 p. 284`, `iliada-3 p. iv–vi`. A text that is cited by its arabic page numbers has no roman page: `odyseja 11 p. xiv` is a valid address that is found nowhere.
- A **number** has at most 6 digits. A longer one cannot be read back exactly, and no book has such a line.
- A **headword** has one form: a capital first letter in every word and the rest in lower case, as the indexes write it (`Zeus`, `Acca Laurentia`). `ZEUS` and `zeus` are refused, so a headword is compared letter for letter and `canonicalAddress` never changes it. The work is not named before it.
- `edition-notes` opens with the **volume** id, then `p. <printed page>` or the id of a part of that volume's index (`iliada-1 preface`, `iliada-2 argument-13`). A part is used where the pages carry no printed number.
- `originals` opens with the **source** whose original text is meant; the rest is an address of that source.
- Levels have a top where the scheme knows one (`iliada 25.1` is refused: 24 books).

The display forms come from `formatAddress(source, address, "en" | "pl")`: `Iliada, book 1, lines 22–47` and `Iliada, ks. 1, w. 22–47` (a translator's own line count is given in words); `Odyseja, book 11, p. 284` and `Odyseja, pieśń 11, s. 284`; `Theogony 453–506` and `Teogonia 453–506`; `Przemiany 1.76–88 (Latin text)` and `Przemiany 1.76–88 (tekst łaciński)`; `…, s.v. Zeus` and `…, hasło Zeus`. The names of works and the words are in `schemes.json`: `pageMarks`, `entryMarks`, and on a level `label` and, where a range has another word, `labelRange`. A citation on the site prints the same words without the name of the work, which it takes from `content/data/sources.yaml` (`formatPassage`, called by `tools/lib/content-passages.ts`).

## The page index

`passages/index/<volume>.json` says what stands on each scan page of one volume. It is built from the stored text, the volume's profile and its overrides, and from nothing else: building twice gives the same bytes, and `verify` fails if the stored file is not what the build gives.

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

- `pageCount` is one more than the highest scan page index of the volume, so every scan page is below it. It is **not** the number of pages that are stored: see [Scan pages that are not stored](#scan-pages-that-are-not-stored).
- `text` is the checksum of the stored text the index was built from, and its `pages`, which is the same number as `pageCount`. An index whose checksum is not the one in `library/volumes.json` is stale: `loadIndex` refuses it, so no check can lean on it. `"text": null` marks an index written by hand, which only a volume without recognised text may have. It cannot be rebuilt, so it is sealed instead: see [Hand indexes and dictionaries](#hand-indexes-and-dictionaries).
- `printed` gives the printed page number of scan pages, in runs: scan page `from` carries number `first`, and so on up to `to`. Pages outside every run have no printed number. See [Printed page numbers](#printed-page-numbers).
- `parts` lists what the volume holds, in page order. `pages` is the first and last scan page.
  - `kind: "text"` is text of a listed work. `source` and `division` (the levels above the last one: `[4]` is book 4; with `work` where the source has several) say which. `side` is `translation` or `original` in a volume that prints both. `translator` is a key of `people` and is recorded **per part**, because one volume can have two translators (Eneida: books 1–9 Dmochowski, 10–12 Jakubowski).
  - `kind: "notes"` is what the edition adds: prefaces, arguments, notes, essays, glossaries. `role` says which; `about` names the book it belongs to; `by` names the writer where the book itself does. These are the pages that can be cited as `edition-notes`.
  - `kind: "other"` is title pages, lists of subscribers, mottoes: not citable.
- `spans` of a text part: `[scan page, first, last]`, the first and last number of the last address level on that page. For a line scheme these are lines; for a page scheme (`odyseja`) the printed page, twice. In a two-language volume the spans of a part skip every other page.
- `counted` lists pages whose numbers were not read on the page but follow by counting from a neighbour that was read, with every line accounted for.
- `estimated` lists pages whose numbers are a spread between two pages that were read, because the lines counted between them do not add up (the recognition lost lines). `maxError` is the most lines such a page can be off. `checkCitation` accepts a citation of an estimated page that is at most `maxError` lines from the index, and says that it is an estimate (`approximate`).
- `breaks` records where the **printed** numbering itself breaks: `[scan page, step]`. A negative step means the numbers step back at that page (some numbers stand for two lines each); a positive one means they jump ahead (some numbers stand for no line). `resolve` gives both pages for a doubled number and says so, and `checkCitation` marks a citation that runs across a break as `approximate`, with the break in words.
- `lettered` lists the passages whose number has a letter: `[scan page, first, last]`, written with the levels below `division` (`[203, "929a", "929q"]`, `[271, "6.15a", "6.15b"]`). They stand beside the `spans`, which hold whole numbers only. They come from overrides alone: no layout reads them.
- `entries` (dictionaries): headword to scan pages. `partial: true` means that only some entries are listed, so a headword that is missing cannot be called wrong: `checkCitation` answers `unlisted`. The headwords are written as an address writes them; `verify` refuses any other form.

Part ids made by the build: `book-<n>`, `book-<n>-original`, `argument-<n>`, `notes-<n>`. All others come from the profile.

### Scan pages that are not stored

A scan page is known by its **index**: the number in the page marker of `text.txt`, which is the number of the page image (see `sources/README.md` and `sources/FETCH-METHOD.md`). It is never the place of the page in the file. For the Polona volumes the two happen to agree, because their pages are numbered from 0 without gaps. For most of the other volumes they do not: the index is the leaf number of the scan, 24 volumes start at leaf 1, and leaves that the scan record leaves out are not stored, so `heimskringla-1` goes from 43 to 48 and holds 514 pages whose last index is 534.

The build, `verify`, `sample`, `resolve`, `page` and `check` all go by the index. An index that is not stored, before the first page or in a gap, counts as **a page without text**: it has no printed number and holds no address, and it belongs to the part whose pages enclose it, so `page heimskringla-1 45` names the part and nothing else, and is not an error. Only a page above the last index does not exist. A mode gets the pages with those filled in (`context.pages[n]` is scan page `n`). So:

- `pageCount` of `heimskringla-1` is 535, the manifest's `pageCount` (pages stored) is 514. Do not compare the two.
- In a profile, an override or a hand index, write the scan page index: the number in the page marker, which is also the number the page image is fetched by. Never count pages in `text.txt`.
- A part may run across a gap. A run of printed numbers never does: it ends at the last stored page before the gap and a new one starts after it (`heimskringla-1`: scan pages 17–43 carry 1–27, and 48 carries 28).
- The "page opens" column of `sample` shows the stored text of the page with that index. For an index that is not stored it is empty.

## Commands

```
node tools/sources/passages.ts schemes
node tools/sources/passages.ts modes
node tools/sources/passages.ts build <volume>… | --all   [--dry-run] [--root <folder>]
node tools/sources/passages.ts verify [--complete]
node tools/sources/passages.ts seal <volume>…
node tools/sources/passages.ts resolve <source> "<address>"
node tools/sources/passages.ts page <volume> <scan page>
node tools/sources/passages.ts check <source> "<address>" <volume> <scan page>…
node tools/sources/passages.ts sample <source> [--seed 20261223] [--count 10] [--volumes a,b]
```

Exit status 0 means yes (built, in order, found, citation right); 1 means a finding (problems, not found, mismatch, cannot be checked); 2 means the command was not understood. An option or an argument that the command does not know is not understood: `verify --complet` exits with 2 and checks nothing, instead of running without the completeness check.

- `modes` lists the registered modes, the names a profile can use.
- `build` writes the index of each named volume and prints the build report: every override used, every number that was read but not used, every stretch that is counted or estimated, every break. `--dry-run` prints the report and writes nothing. Read the report; it is the list of places worth a look at the page.
- `verify` checks the schemes (every example parses and reads back, provisional schemes say what to confirm), rebuilds every index in memory and compares it with the stored file byte for byte, checks every index against itself (pages exist, parts do not overlap, lines run on from page to page except at recorded breaks, books fit the scheme), and reports overrides that the build did not use. For an index written by hand it compares the file with its seal. It finds every place of `excluded/` in the stored text ([Text that is never used](#text-that-is-never-used)). For every scheme that is `confirmed` it reads the sample check `checks/<source>.md` and fails when the file is missing, has no table of samples, or has a sample with another verdict than "right"; it names the schemes confirmed on fewer than ten samples. It lists stored volumes without an index; with `--complete` that is a failure too.
- `seal` records the checksum of an index written by hand in `hand-indexes.json`: see [Hand indexes and dictionaries](#hand-indexes-and-dictionaries).
- `resolve iliada "1.567"` gives volume, scan page, printed page, what the page holds and the translator.
- `page eneida 424` gives what a scan page holds: `eneida 12.437–462, W. Jakubowski`.
- `check iliada 1.567 iliada-1 45` answers `mismatch: iliada 1.567 sits on scan page 46 (printed 25) of iliada-1, not on scan page 45, which holds iliada 1.541–566`. For a volume without an index the answer is `unchecked: cannot be checked: volume iliad-1 is not indexed`. Name every scan page of the citation (`check przemiany "1.1–7; 2.12" przemiany-1 54 132`): every passage of a list must exist and sit on one of them, and the answer is given page by page. An answer that opens `ok: ok, but` is not exact; what follows says why.
- `sample` draws citations for the check against page images. The draw depends only on the seed and the indexes, spreads over the books, and prints for each sample the line of stored text that should be found on the image.

The unit tests are `tests/unit/passages.test.ts`, `tests/unit/passages-build.test.ts`, `tests/unit/passages-seal.test.ts` and `tests/unit/passages-modes.test.ts`; they run on made-up volumes in `tests/unit/fixtures/passages/` and on pages written out in the tests, and need no network. The fixture holds built indexes too, and a test fails when they are not what the build gives. After a change to the build that is meant to change them, rebuild them with `node tools/sources/passages.ts build --all --root tests/unit/fixtures/passages` and read the difference before keeping it.

### From code

```ts
import { parseAddress, formatAddress, resolve, addressesOnPage, checkCitation } from "tools/lib/passages.ts";

parseAddress("iliada", "1.22–47");                  // Address; throws PassagesError with the reason
tryParseAddress("iliada", "1.22-47");               // { ok: false, message: "… a range is written with an en dash (–), not a hyphen" }
formatAddress("odyseja", address, "pl");            // "Odyseja, pieśń 11, s. 284"
resolve("iliada", "1.567");                         // { status: "found" | "not-found" | "not-indexed", items, notIndexed, message }
addressesOnPage("eneida", 424);                     // { printed, parts, addresses: [{ source, address, translator, approximate }] } or null
checkCitation({ source, passage, volume, page, pages });
// { status: "ok" | "mismatch" | "invalid" | "unchecked" | "unlisted", message, approximate?, doubts?, places? }
```

What `checkCitation` holds a citation to. `pages` is every scan page the citation names (default: `page` alone).

- Every passage of a list must exist in the cited volume and sit on at least one of the cited pages. One passage on the page does not carry the others: `iliad "1.1–7; 1.9999"` is a mismatch that names `1.9999`.
- Both ends of a range must be passages the index holds: `1.600–9999` is a mismatch that says where book 1 ends in the index. A passage that runs over two pages is right with either page, or with both.
- The cited page must hold the passage (`page`), as before.

Only `ok` without `approximate` is a pass. The other answers:

| Answer | Meaning | In the content check |
|---|---|---|
| `ok` with `approximate` | The index puts the passage there but cannot be exact; `doubts` says why: the numbers of the page are an estimate, the printed numbering breaks inside the passage, the index places a section without seeing its number, or an end of a range may lie in a volume that is not indexed | note `passage-approximate` |
| `mismatch` | The index disagrees; the message says what is wrong and where the passage is | error `passage-address` |
| `invalid` | Not a valid address of the source | warning `passage-form` |
| `unchecked` | Nothing can be said **by the state of the index**: the volume has no index, or the source no scheme. Not a fault, and not a pass | note `passage-unchecked` |
| `unlisted` | A headword that an index of only some entries does not list, and that the stored text of the cited page does not show at the start of a line either. It may be right or misspelt; only the page image can tell | warning `passage-not-indexed` |

When the stored text of the cited page does show the headword at the start of a line, in capitals as the dictionary prints it, an unlisted headword is `ok` with `approximate`.

`checkCitation` throws a `PassagesError` when the check itself cannot be made: an index that is stale or cannot be read, a hand index without its seal. That is never "cannot be checked". The content check (`tools/lib/content-rules-passages.ts`) reports it as the error `passage-check-failed`, in a draft and at the release, and `tools/content/check.ts` fails when the checker of a root that has a passage index cannot be loaded at all.

A citation of an original text names the work, not the source (`source: originals`, `work: theogony`, `passage: "453–506"`). The content check builds the address from the work: `hesiod theogony 453–506`; for a source of one work, `aeneid 1.1–7` (`originalAddress`). No two sources that print an original share a work id, so nothing is guessed; a work that is no work of such a source is reported as `passage-form`.

The codes and their severities are in `RULES` of `tools/lib/content-rules-core.ts`.

## Text that is never used

A volume can be free to use and still hold words that are not: those of a translator who is not cleared. `passages/excluded/<volume>.json` lists them, place by place, and the content check and the evidence check refuse a quote taken from one (`quote-excluded`, an error in a draft too).

```json
{
  "format": 1,
  "volume": "juengere-edda",
  "what": "stanzas translated by Felix Genzmer",
  "decision": "who decided it, when, and where that is written",
  "basis": "what the list was made from",
  "places": [
    { "page": 135, "what": "stanza 13 of part 2 and its explanation, printed page 128",
      "sure": "named", "from": "Lob vom Bunlödliebften", "to": "Staldenmet." }
  ]
}
```

- `page` is the scan page; a stretch over a page break is two places. `from` and `to` are its first and last words **as the stored text has them**, recognition errors included. `from` stands once on the page; `to` is its first occurrence after that. `verify` fails when one is not found, so a place cannot stop guarding its text unnoticed.
- `sure` says how sure it is that the place belongs to the list: `named` (the book names it), `marked` (the book gives a rule, and a note at the place says that it applies), `likely` (the rule applies by all signs, without such a note), `open` (it cannot be told from the volume). **All four are refused**, and the message says which it is. To free a place, take it out of the list, with the reason in the check file of the source.
- A quote is refused when every place where its words stand on the cited pages touches an excluded stretch, if only by a word; of a quote over a page break, when either half does. A name that stands in the prose of the page as well is not taken from the stanza. Everything else on the page stays usable.
- A volume with such a list says so in its profile (`"excluded": true`). A list that is missing although the profile asks for it, that cannot be read, or that has a place that is not found, lets no quote of the volume pass, and `verify` fails; it also fails for a list that no profile asks for.
- The check sees quotes. A statement that rests on an excluded stretch without quoting it, or a passage of the evidence that only retells it, is for the reader of the review sheet to see.

The one list so far is `juengere-edda`: 91 places, described in `checks/juengere-edda.md`.

## How an index is built

The build reads the stored text of a volume page by page. What it needs to be told is in the volume's **profile**; how the text is laid out and numbered is the work of **modes**; what the build gets wrong is corrected by an **override**.

### Profiles

`profiles/<volume>.json`, one file per indexed volume:

```json
{
  "format": 1,
  "volume": "przemiany-1",
  "people": { "kicinski": "B. Kiciński" },
  "parts": [
    { "id": "life-of-ovid", "kind": "notes", "role": "essay", "title": "O życiu i pismach P. Owidiusza Nazona", "pages": [12, 32], "head": "PISMACH" }
  ],
  "text": {
    "source": "przemiany", "pages": [52, 411], "books": [1, 5], "bookTitle": "Księga {n}",
    "separator": "notes-head", "notesHead": "PRZYPISY",
    "numbers": "margin",
    "sides": { "translation": "pl", "original": "la" },
    "translators": [{ "books": [1, 5], "by": "kicinski" }],
    "notes": { "title": "Przypisy do księgi {n}" }
  }
}
```

- `volume` must be the name of the file.
- `people`: the names behind the keys this profile uses in `translators` and `by`. Each profile lists its own; the same key must mean the same person in every profile.
- `excluded`: `true` for a volume that holds text which is never used ([Text that is never used](#text-that-is-never-used)); left out otherwise.
- `parts`: the parts a person has to name, with their scan pages: title pages, prefaces, essays, glossaries. Each can give a `head`, a word of its heading; the build fails unless that word stands at the top of the part's first page, so a profile cannot drift from the text unnoticed.
- `text`: one block, or a list of blocks, each for text of one listed work (`source`). A volume without such text has none (`iliada-3`). A block names its `layout`; without one it is `books`. Every other key belongs to the layout and to the modes it uses, and a key that none of them knows is refused.

### Modes

A mode is one way a volume can be laid out or numbered. `node tools/sources/passages.ts modes` lists the registered ones.

| Kind | Key in the block | Registered | What it does |
| --- | --- | --- | --- |
| layout | `layout` | `books`, `dictionary-heads`, `headed-pieces`, `latin-loeb-prose`, `loeb-verse`, `norse-pieces` | turns the block into parts of the index |
| separator | `separator` | `heading-top`, `latin-half-title`, `notes-head`, `prose`, `prose-after-gap` | finds where the books start |
| numbering | `numbers` | `chapters-in-text`, `latin-facing`, `latin-head-range`, `margin`, `margin-chapters`, `norse-margin-chapters`, `norse-opening`, `norse-printed-page`, `numbered-page`, `printed-page`, `running-head` | gives the pages of a book their numbers |
| running head | `runningHead` | `first-line`, `lines-before` | says what the number in a head means |

One line for each; the opening comment of the module (`tools/lib/passages-modes/<kind>-<name>.ts`) is its documentation, with its keys and what its overrides mean.

Layouts:

- **`books`**: a work in numbered books that follow one another (Iliada, Odyseja, Eneida, Przemiany; with the Latin numbering modes also the Loeb Virgil and Ovid and Frazer's Fasti). A separator finds the books, a numbering mode numbers their pages. Its keys: `pages` (first and last scan page of the books), `books` (first and last book number), `bookTitle`, `separator`, `numbers`, `translators` (who translated which books), and optionally `sides` (the language tag of each side where the original faces the translation), `argument` and `notes` (titles of the parts before and after each book). It fails when it does not find exactly the books the profile states; it never guesses a book that is not there.
- **`loeb-verse`**: a Loeb volume of verse with the English prose facing the original (Iliad, Odyssey, Hesiod, the Homeric Hymns). The profile names every division with its pages; a translation page is given the lines of the original page it faces.
- **`latin-loeb-prose`**: a Loeb volume of prose cited by chapter and section (Livy). The running head of a translation page names the chapters and sections of the opening.
- **`norse-pieces`**: a row of pieces that the profile names one by one (the poems of the Poetic Edda, the parts of the Younger Edda, the books of Saxo, the sagas of the Heimskringla). Nothing is searched for; a numbering mode numbers each piece.
- **`headed-pieces`**: short numbered pieces, each under a heading of a roman numeral and a title, not always in the order of their numbers (Schmidt's Hyginus). The address is the number of the piece and the printed page.
- **`dictionary-heads`**: a dictionary in two columns, each under a running head (Smith). The index maps headwords to the scan pages the entry stands on. A headword is taken on two readings that agree: the line that opens the entry, and either the running head of the page or the running text of the volume, which has the name in ordinary letters.

Separators:

- `prose-after-gap`: a half title and one page of prose, the argument (Iliada, Odyseja, Eneida).
- `prose`: prose pages without a half title.
- `notes-head`: pages of notes with a word in their running head, given as `notesHead` (Przemiany: `PRZYPISY`).
- `heading-top`: every division opens on a page of its own under a heading of a word and a roman numeral, "CHAPTER XIV." (Bulfinch).
- `latin-half-title`: every division after the first opens behind a half title, "FASTORUM LIBER SECUNDUS" (the Fasti).

Numbering:

- `running-head`: a line number in the head of each page; `runningHead` names the reader that says what it means: `first-line` (the number is the first line of the page) or `lines-before` (it counts the lines before the page: the Iliada of 1800).
- `margin`: a number at the end of every fifth line (`marginEvery` for another step).
- `printed-page`: no line numbers; the address ends in the printed page.
- `numbered-page`: as `printed-page`, for a book with plates and tables: every page with a printed number has an address, also one without running text, and a plate without a number has none (Budge's Gods of the Egyptians, Breasted, Müller).
- `chapters-in-text`: prose chapters whose numbers stand in the running text and are counted on from 1 (Macaulay's Herodotus, Mead's Plutarch).
- `margin-chapters`: prose chapters whose arabic numbers stand in the outer margin (Bronikowski's Herodotus).
- `latin-facing`: Latin verse numbered at every fifth line, with the English prose facing it (the Loeb Virgil and Ovid); the translation page takes the lines of the page it faces.
- `latin-head-range`: Latin verse whose running head names the lines of the page (Frazer's Fasti).
- `norse-opening`: a number opens each stanza or paragraph, and the units are numbered on from 1 (Bellows's Poetic Edda, Anderson's Younger Edda).
- `norse-margin-chapters`: chapters marked in the outer margin by the word "Chapter" and a roman numeral (Laing's Heimskringla).
- `norse-printed-page`: as `printed-page`, and an override can say that a page of the piece holds notes only.

How to write a new one is in [Adding a mode](#adding-a-mode).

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

`overrides/<volume>.json` holds the corrections of one volume: `{ "format": 1, "volume": "<id>", "overrides": [ … ] }`. Each override is one of:

- `printed`: `{ from, to, first, style }`, the printed numbers of a run of scan pages (`first: null`: they carry none);
- `page` with `class`: `E` empty, `S` short, `V` verse, `P` prose;
- `page` with `firstLine`: the first number of the page;
- `page` with `lines`: how many numbers the page takes up;
- `page` with `lettered`: `{ "<part id>": [first, last] }`, the passages with a letter that the page prints, for a part of the index. Each must follow the whole number it belongs to, and the letters run on from page to page without a gap;
- `page` with `data`: anything else a mode needs to be told about the page. The mode that reads it says in its module what it means.

Each must give `reason`, what the page shows, and `seen`, which page image was looked at and when. **An override is written only after looking at the page image**, never from the stored text alone and never from memory of the work. The build fails on an override that it did not use, so a correction cannot outlive its cause.

Fourteen overrides are in force in the Polona volumes, all seen on 2026-12-23. The overrides of the other volumes are in their `overrides/<volume>.json` files, each with its reason and the page image that was looked at (366 entries on 2026-12-24, those of the Polona volumes included), and the check file of the source says what they are for.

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

The "done when" of this task: for each source, ten sample citations lead to the right page, checked against the page image. This section holds the tables of the Polish printings (`iliada`, `odyseja`, `eneida`, `przemiany`) and of the two derived sources as far as the Polona volumes go. The tables of every other source are in `passages/checks/<source>.md`, with the seed, the day and what the volume showed. The tables below are also on file there (`checks/iliada.md`, `odyseja.md`, `eneida.md`, `przemiany.md`, `edition-notes.md`), row for row, because `verify` reads the sample check of every confirmed scheme from that folder.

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

For a volume that has just been fetched into the library. Work on one volume at a time. The files you write are your volume's own: `profiles/<volume>.json`, `overrides/<volume>.json`, `index/<volume>.json` (built), and `checks/<source>.md`.

1. **Read the volume.** Page through `library/<volume>/text.txt` and note: where the front matter ends, where each book or part begins and what its first page looks like, where the address numbers stand (running head, margin, inside the text), which pages are notes, and which language each page has in its marker. Look at a few page images to see what the recognition dropped: `node tools/sources/page-image.ts <volume> <scan page> <file.jpg>`. Fetch images one at a time, with pauses.
2. **Settle the scheme.** Compare what you see with the source's entry in `schemes.json` and work through its `toConfirm` list. If the book does not match the scheme, the scheme must change; do not bend the book to it. `schemes.json` is shared: see [Working side by side](#working-side-by-side).
3. **Choose the modes.** `node tools/sources/passages.ts modes` lists them. If the registered ones do not fit the volume, write the mode first: [Adding a mode](#adding-a-mode). If the volume cannot be built from its text at all, write a [hand index](#hand-indexes-and-dictionaries) and skip to step 8.
4. **Write the profile**, `profiles/<volume>.json`: `volume`, `people` (only as the book names them), the named parts with a `head` word each, and the `text` block or blocks.
5. **Build without writing**: `node tools/sources/passages.ts build <volume> --dry-run`. A failure says what the text did not match. Read the whole report.
6. **Look at the page behind every doubt.** Each break, each estimated stretch with a large error, each firm-looking number that was not used. If the page shows that the build is wrong, add an override to `overrides/<volume>.json` with `reason` and `seen`. If the same fault shows on many pages, the mode needs a fix and a test, not twenty overrides.
7. **Build, then verify**: `build <volume>`, then `verify`. `verify` reports a fault in one volume's files as a problem of that volume and still checks the others.
8. **Sample check.** `sample <source> --seed 20261223`; fetch and look at the image of each sample; if one is wrong, fix the index or the mode, never the sample, and draw again with the same seed. Write the table to `checks/<source>.md` under the heading `## Samples`, with the columns of the tables above (address, volume, scan page, printed, verdict, note), the seed, the day, and what the volume showed that the next person should know. The scheme can be set to `confirmed` when ten are right and its `toConfirm` list is empty. `verify` reads the table: a confirmed scheme without the file, without the table, or with a verdict other than "right" is a failure. It does not insist on ten rows, because a source can have fewer places to sample; it names the schemes with fewer.
9. Check a few pages the other way round with `page <volume> <scan page>`.

### Adding a mode

A mode is a module in `tools/lib/passages-modes/` that exports one object, and one entry in `registry.ts`. The core of the build needs no change, and should get none: if a mode cannot do its work through the interface below, say so to whoever coordinates, because the core is shared.

Which kind to write:

- The work is in numbered books and only the numbers stand somewhere new: a **numbering mode** (`numbering-<name>.ts`), used with the layout `books`.
- Lines of verse with one number in the running head, printed in a new form: a **head reader** (`head-<name>.ts`), used with `"numbers": "running-head"`.
- The books are told apart by something new: a **separator** (`separator-<name>.ts`).
- The volume is not a row of numbered books (several works, chapters with sections, stanzas of many poems, a dictionary): a **layout** (`layout-<name>.ts`), which builds the parts itself and may use the registered separators and numbering modes through `context.modes`.

The interface is `passages-modes/types.ts`; read it, it is short. In brief:

- Every mode has a `name`, which is what profiles write, and a `read(raw, at, modes)` that checks the mode's own options and returns the object that does the work. `raw` is the whole "text" block as written. `read` throws a `PassagesError` that starts with `at` and says what is wrong; it runs when the profile is loaded and again at every build. Separators and numbering modes list their option keys in `keys`, so that the layout can refuse keys nobody knows.
- **What a mode receives**: a `BuildContext`.
  - `pages`: every scan page of the volume, each with `index`, `printed` (the scan library's label, unchecked), `lang` and `text`.
  - `facts`: the same pages as lines, with the count of lines of running text and the class (`E`, `S`, `V`, `P`), class overrides applied.
  - `printed(page)`: the printed number of a scan page as the index will have it, checked against the heads.
  - `override(page, "firstLine" | "lines")` and `overrideData(page)`: the overrides of a page. Asking marks one as used.
  - `report(line)`: a line for the build report.
  - `modes`: the other registered modes, by name.
- **What a numbering mode returns** for the pages of one division on one side: `spans`, `[scan page, first, last]` for every page that holds text, where first and last are numbers of the last level of the address; and the honesty flags, under the names they have in the index: `counted` (pages whose numbers follow by counting from a page where one was read), `estimated` with `maxError` (pages whose numbers are an estimate, and by how much at most), `breaks` (`[scan page, step]` where the printed numbering itself breaks). **Never return a number as read or counted that is a guess.** Mark it estimated, or fail with a message that says which pages to look at.
- **What a separator returns**: the starts of the divisions (first page of text, and the pages of prose before it, if any) and the runs of pages of notes.
- **What a layout returns**: finished parts of the index, of kind `text` (with `source`, `division`, `work` where the source has several, `side`, `translator`, `spans` and the flags, or `entries` and `partial`) and of kind `notes`. The core checks `translator` and `by` against the profile's `people`, refuses two parts with one id, sorts the parts and writes the index. `verify` then holds the index to the rules of every index: pages exist, spans lie inside their part and run on from page to page except at recorded breaks, divisions fit the scheme.
- A mode imports from `types.ts`, `../passages-pages.ts` (lines, classes, heads, lines of verse), `../passages-fit.ts` (fitting read numbers and counts), `../passages.ts` and `../library.ts`. It never imports `../passages-build.ts` or `registry.ts`. Modes that number lines of verse share `line-fit.ts`: give it a function that says what a page reads about its first line, and it counts, fits, applies the overrides and reports.
- The module's opening comment is the mode's documentation: what layout of a page it is for, its options, what its `data` overrides mean. This file only lists the modes.

Steps:

1. Write `tools/lib/passages-modes/<kind>-<name>.ts`. Start from the registered mode that is closest.
2. **Test it before it touches a real volume**, in `tests/unit/passages-modes-<name>.test.ts`. `testing.ts` gives `testPages(texts)` and `testContext(pages, options)`: a context over a few pages written out in the test, with overrides by page, and with `reports` and `asked` to assert on. Write pages that show what the mode is for and what goes wrong in recognised text: a misread number, a lost line, a note at the foot, a break. `tests/unit/passages-modes.test.ts` has an example for every registered mode, and one that tries a new numbering mode through the layout before it is registered.
3. Add the import and the entry to `registry.ts`: one line each, in alphabetical order, the entry with a comment at its end (the comment keeps the list one entry per line when the file is formatted).
4. `node tools/sources/passages.ts modes` now lists it; profiles can name it.
5. Before you finish: `node tools/sources/passages.ts verify` (the indexes of all other volumes must come out unchanged), `node --test "tests/unit/passages*.test.ts"`, `npx tsc --noEmit`, `npx eslint` and `npx prettier --check` on your files.

A change to a registered mode changes every volume that uses it. `verify` shows which stored indexes no longer match; a change that alters an index someone else checked against page images is not yours to keep without their sample check being repeated.

### Hand indexes and dictionaries

Where a volume has no recognised text (the fetch plan lists it with `"text": "none"`), the index is written by hand from page images: `index/<volume>.json` with `"text": null`, and **no profile** for the volume. Only such a volume may have one. A volume with stored text is indexed by a profile and the build, however poor the recognition: a hand index for it is refused by `verify` and by `loadIndex`, because nothing could build it again and any edit would pass.

`verify` cannot rebuild a hand index. What stands in for the rebuild is the **seal**: `passages/hand-indexes.json` holds the SHA-256 of each hand index as it was when someone vouched for it.

```
node tools/sources/passages.ts seal edda-lelewel-1807 edda-lelewel-1828
```

- `seal` checks the index against the rules of every index and refuses one with faults, a built index, and a volume that has recognised text. Then it records the checksum.
- `verify` compares every hand index with its seal. An index that was edited afterwards, or was never sealed, is a failure, and `loadIndex` refuses it, so no check can lean on it. A seal without a hand index is a failure too.
- Seal only what you have checked against the page images, and say in `checks/<source>.md` which images stand behind it. The seal shows in review that the file changed; it cannot show that the change is right.

```json
{
  "format": 1,
  "volume": "smith-1",
  "text": null,
  "pageCount": 1117,
  "printed": [{ "from": 19, "to": 1116, "first": 1, "style": "arabic" }],
  "people": {},
  "parts": [
    { "id": "preface", "kind": "notes", "title": "Preface", "pages": [9, 14], "role": "preface" },
    { "id": "entries", "kind": "text", "title": "Dictionary", "pages": [19, 1116], "source": "smith",
      "entries": { "Achilles": [27, 28], "Aeneas": [48, 49, 50] }, "partial": true }
  ]
}
```

(The example is made up and shows the form. The real `smith-1` has stored text, so its index is built.)

- `pageCount` is one more than the highest page index of the scan (see [Scan pages that are not stored](#scan-pages-that-are-not-stored)). The volume has no stored pages to compare it with, so it is one of the things the page images must show.
- `printed` lists only runs that were seen on page images.
- A part of text cited by line, section or page has `spans`, as in a built index; list only the pages that were looked at. Pages that are not listed cannot be resolved, which is the honest state.
- A dictionary part has `entries`: the headword as the scheme writes it, and every scan page the entry stands on. `"partial": true` says that only some entries are listed: a citation of a headword that is missing is then answered `unlisted` (a warning of the content check: look at the page image), not "wrong". Without `partial`, a missing headword is a mismatch, so leave it out only when every entry of the pages is listed.
- A dictionary whose text is good enough can instead get a layout that reads the headwords from the text; the index then has `text` set and is rebuilt like any other.

### Working side by side

Three kinds of file are shared by everyone who indexes, and need care:

- `passages-modes/registry.ts`: add your lines in alphabetical order and touch no others.
- `schemes.json`: edit only the entries of the sources you are indexing, and only the lines that change (status, `basis`, `toConfirm`, example, a work that is missing): a small edit in place, never a rewrite or a reformat of the file, so that the entries of others stay as they are. Say what you changed, and why, at the top of your `checks/<source>.md`. Do not change the id or the name of a work that is already there without asking whoever coordinates: they are also read by `content/data/sources.yaml`, and a test compares the two. Anything outside your own entries (the grammar, `volumeNames`, another source) goes to the coordinator.
- This document: the description of a mode lives in its module, the check of a source in `checks/<source>.md`. Neither needs an edit here.

The shared helpers (`passages-pages.ts`, `passages-fit.ts`, `line-fit.ts`) and the registered modes are used by volumes that are already checked. If one of them does not do what your volume needs, write your own beside it rather than changing it.

### What the build can and cannot do today

State on 2026-12-23. Every stored volume is indexed, with the modes listed under [Modes](#modes). What is still open:

- **`originals` is provisional.** The Latin pages of Przemiany are confirmed. The original pages of the Loeb volumes are in the indexes (`"side": "original"`); `schemes.json` still lists them as to confirm for this source. Where the recognition gave no Greek letters (`hesiod-hymns`, `odyssey-2`), the pages are indexed by counting lines, and a quote from them must be read from the page image.
- **An address of `originals` opens with the source** (`hesiod theogony 453–506`), while a content file names a work of `originals` and then the passage. The content check tries the passage as written and then with the work in front of it, which gives a valid address only where the work id is also the source id (`przemiany`, `iliad`, `odyssey`, `aeneid`, `fasti`, `metamorphoses`, `homeric-hymns`). For the originals of `hesiod`, `apollodorus` and `livy` that is not an address, so their passages cannot be checked from a content file yet.
- **Pieces without a work id cannot be cited:** the other poems and fragments of the Hesiod volume, the fifteen sagas of the Heimskringla after the Ynglinga Saga and Snorri's preface, the Strophenverzeichnis and the grammatical treatise of the German Edda. Their pages are in the indexes as parts of kind `other`.
- **Breaks that the index cannot explain.** `odyssey-1` lacks a leaf (printed pages 309–310), and the index records the jump like a break in the printed numbering. The Latin numbering of Przemiany has breaks; a break that hides behind misread numbers on both sides would not be found.
- **Hand indexes** (`edda-lelewel-1807`, `edda-lelewel-1828`) are not rebuilt by `verify`; it checks them against the rules of every index only.

A new kind of volume needs a mode ([Adding a mode](#adding-a-mode)), with tests, before it is used on a real volume. Where a volume resists, write a [hand index](#hand-indexes-and-dictionaries).
