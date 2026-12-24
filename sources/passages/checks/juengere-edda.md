# `juengere-edda`: sample check

_Die jüngere Edda mit dem sogenannten ersten grammatischen Traktat_, translated by Gustav Neckel and Felix Niedner, 1925 (volume `juengere-edda`). Checked on 2026-12-23.

## Scheme

Part and chapter: `gylfaginning 26`, `skaldskaparmal 41`.

What this check changed in `schemes.json` (applied on 2026-12-23; entry `juengere-edda`; no work id or name changes):

- `status`: `confirmed`.
- `toConfirm`: emptied; the three points are answered below.
- `numbering`: the chapters of each part are numbered on their own, 1–54 in "Gylfis Betörung" and 1–74 in "Die Dichtersprache". The number stands alone, centred, above the chapter. The quoted stanzas of "Die Dichtersprache" carry numbers of their own (1–388) that stand the same way above the verse; they are not part of the address.
- `basis`: the stored text of the volume, the built index and this check.
- To decide (not needed for the two works): the volume also holds the "Strophenverzeichnis" (Háttatal, printed pages 273–333) and "Der grammatische Traktat" (334–348). The scheme has no work for them, so the index has them as parts of kind `other` and they cannot be cited. A work id each would make them citable (the Strophenverzeichnis by stanza number, the Traktat by printed page).

What the volume showed:

- The parts, by printed page: Einleitung (3–48, signed "Gustav Neckel" on page 48), Gylfis Betörung (49–116), Die Dichtersprache (117–272), Strophenverzeichnis (273–333), Der grammatische Traktat (334–348), Skaldenverzeichnis (349–357), Inhalt (one page without a number). There are no running heads; the page number stands at the foot.
- A chapter opens with its number alone on a line and a large first letter. The recognised text keeps the number on its own line and loses the first letter ("angleri fragte" for "Gangleri fragte").
- A few paragraphs open with a large letter and no number (seen on printed page 53, "Da sagte Gangleri: Wie wuchsen nun die Geschlechter?"). They belong to the chapter before; the address follows the printed numbers.
- The notes stand at the foot of the pages, and in "Die Dichtersprache" also in small type right under each stanza. They are cited as `edition-notes` by printed page (`juengere-edda p. 60`).
- **Who translated what.** The title page says "Übertragen von Gustav Neckel und Felix Niedner". A note at the end of the Skaldenverzeichnis (printed page 357, seen on the image) divides the work: the skaldic stanzas of parts 2 and 3 are mostly translated and explained by F. Niedner; **the stanzas that also stand in the two Edda volumes Thule 1 and 2 are translated by Felix Genzmer**, and so are the stanza of the opening chapter on page 49, stanzas 13–16, 58, 59 and 73–75 of part 2 and stanzas 100–102 of part 3; everything else (the prose) is Neckel's. Genzmer is not a translator that SOURCES.md names for this book. Before a stanza of the Poetic Edda is quoted from this volume (the footnotes mark them: "Thule 2, S. 122"), someone must check whether Genzmer's verses are free to use. The index names "Gustav Neckel and Felix Niedner" for the text parts, as the title page does.

## How the volume is indexed

Built from the stored text with `node tools/sources/passages.ts build juengere-edda` (this volume has every scan page from 0, so the tool builds it as it stands). Layout `norse-pieces`, numbering `norse-opening` with `openingBare: 38`: a number alone on its line opens a chapter if the line below it has 38 characters or more, that is, if prose follows. The number of a stanza has a short line of verse below it, and the page number has nothing.

- Why a stanza number cannot be taken for a chapter: a number is used only if it goes on from the chapter before. In "Die Dichtersprache" the stanza numbers run ahead of the chapter numbers from the first pages on (chapter 3 opens after stanza 26), so only stanza 3 could have been mistaken, and it was not (the image of scan page 138 shows chapter 3). "Gylfis Betörung" has no stanza numbers.
- Printed numbers: scan pages 10–254 are 3–247 (scan page = printed page + 7), scan pages 255–366 are 246–357 (scan page = printed page + 9). **Scan pages 253 and 254 are a broken scan of printed pages 246 and 247; scan pages 255 and 256 hold the same two pages again, readable** (both seen). `skaldskaparmal 59` therefore resolves to scan pages 252–256, of which 253 and 254 are the smeared ones.
- Nothing is estimated. 136 pages are counted: a chapter runs on across them and no number opens there, so they carry the number of the page before.
- Six overrides, each after a look at the image: the printed number of scan page 255, and five chapter numbers that the recognised text lost or bent (22, 6, 24, 43, 65; scan pages 78, 147/148, 176, 204, 274).

## Samples

`node tools/sources/passages.ts sample juengere-edda --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 400; scan page 56 at 520) and looked at. "Right" means: the image shows the printed page number, and the chapter number of the address stands on that page of that part.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| gylfaginning 51 | juengere-edda | 117 | 110 | right | "51" at the top, "Da fragte Gangleri: Was ist vom Ragnarök zu erzählen?", foot "110" |
| skaldskaparmal 41 | juengere-edda | 195 | 188 | right | "41", "Sigurd ritt, bis er auf dem Gebirge ein Haus antraf", below stanza 152 |
| skaldskaparmal 4 | juengere-edda | 143 | 136 | right | "4", "Wie umschreibt man Thor?", then stanzas 42–44 |
| gylfaginning 35 | juengere-edda | 87 | 80 | right | "35", "Gangleri fragte: Welches sind die Asinnen?" |
| gylfaginning 1 | juengere-edda | 56 | 49 | right | heading "Gylfis Betörung", "1", "König Gylfi herrschte dort"; "2" lower on the page |
| skaldskaparmal 63 | juengere-edda | 265 | 256 | right | "62" and "63" on the page; "Was gibt es für unumschriebene Bezeichnungen des Mannes?" |
| gylfaginning 47 | juengere-edda | 106 | 99 | right | "47", "Sobald es am nächsten Morgen tagte" |
| skaldskaparmal 49 | juengere-edda | 226 | 219 | right | "49" at the top, "Für Schlacht sagt man auch der Hjadninge Wetter" |
| skaldskaparmal 60 | juengere-edda | 257 | 248 | right | "60" at the top, "Was für einfache Namen hat das Meer?", stanzas 322–325 |
| gylfaginning 42 | juengere-edda | 94 | 87 | right | "41" at the top and "42" near the foot, "Da sagte Gangleri: Wem gehört jenes Roß Sleipnir" |

10 of 10 right.

The line "page opens: …" that the `sample` command prints agrees with the images for this volume (its scan record starts at scan page 0).

Looked at besides the samples: scan pages 6 (title page), 55 (end of the Einleitung, signed), 60 (a counted page: no chapter number on it), 78, 147, 176, 204 and 274 (the overrides), 136 (stanzas 17–20, no chapter number), 138 (chapter 3 between stanzas 26 and 27), 253 and 255 (the page scanned twice), 366 (the note on the translators).

## The stanzas that are never used

The owner decided on 2026-12-23 that the stanzas translated by Felix Genzmer are not quoted, not translated and not used as evidence (`docs/CONTENT-GUIDE.md`, section 17, point 26). They are listed in `excluded/juengere-edda.json`, and a quote from one is an error of the content check and of the evidence check. The list was made on 2026-12-24 from the note on printed page 357 (scan page 366, read on the image), which names some stanzas by number and the others by a rule: those "that also stand in the two Edda volumes Thule 1 and 2". The notes at the foot of the pages give the place in Thule for most of them.

| `sure` | Places | What they rest on |
| --- | --- | --- |
| `named` | 15 | Named on page 357: the stanza on page 49; stanzas 13–16, 58, 59 and 73–75 of part 2; stanzas 100–102 of part 3 (the Strophenverzeichnis). The note says "übersetzt und erläutert", so the explanations under them are listed as well |
| `marked` | 45 | A note at the foot of the page gives the place in Thule 1 or 2: most stanzas of Gylfis Betörung; stanzas 7, 11, 20, 62, 72, 159, 310 and 370 of part 2 and the stanza on the names of the night (page 256) |
| `likely` | 21 | Stanzas of Eddic poems without such a note: the Wöluspa stanzas of pages 52, 59–62, 112 and 113 and others that the text or the run of stanzas shows to be Eddic; stanza 9 of part 2 (Haraldslied; its note only says "compare"); stanzas 151 and 152 (pages 187–188), the words of the two tits, which belong to the Sigurd poems of the Edda |
| `open` | 10 | Verse of which the volume does not say where else it stands. In Gylfis Betörung: the two lines on page 51, Njörd and Skadi (72), the Heimdallspruch (75), Gna (81–82), Thökk (107–108). In part 2: stanza 142, on Glasir (179), which the text gives to no poet |

A stanza over a page break is two places, and so is a stanza whose explanation stands apart.

What the list rests on, and what it does not: Thule 1 and 2 are not in the library, so `likely` and `open` could not be compared with them. The page images of scan pages 59, 63, 77, 82, 88, 92, 114, 121 and 135 were looked at for notes that the recognised text might have lost, and those of 186, 194 and 195 when a second reader added stanzas 142, 151 and 152; there were none beside those listed.

Looked at and left usable: all prose, also on the same pages; the stanzas of skalds without a reference to Thule (Niedner); the lines of the Bjarkilied (pages 201–202, "Unsere Verdeutschung"); Bragi's Waldgespräch and the lists of horses, which page 357 gives to Neckel; the verse in the story of Rolf Krake; places where a note only points to Thule for the story.

## For the next person

- The book is printed in Fraktur and recognised with many errors (long s as "f", K as "R" or "B", N as "Yi"). Search the stored text with that in mind; the chapter numbers themselves are mostly right.
- The names are German forms (Gylfi, Gangleri, Hoch, Ebenhoch, Dritt, Asen, Walhall, Njörd, Frey, Utgard-Loki).
- A footnote refers to a chapter as "Kap. 25" (printed page 49). The note on the translators calls "Die Dichtersprache" and the Strophenverzeichnis "Teil 2" and "Teil 3", and its stanza numbers are those of each part.
