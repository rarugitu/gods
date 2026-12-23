# `fasti`: sample check

*Publii Ovidii Nasonis Fastorum libri sex: The Fasti of Ovid*, edited with a translation and commentary by James George Frazer, in five volumes, Macmillan, London 1929; volume 1, text and translation (`fasti-1`). Checked on 2026-12-23.

## Scheme

Book and line of the Latin text: `1.1–7`. Set to `confirmed` in `schemes.json` on 2026-12-23. No work id or name was changed; the description of the numbering was rewritten, because two things it said or left open turned out otherwise:

- **The numbers in the margin of the English page are not line numbers of the poem.** They count the printed lines of the English page (5, 10, 15 … 30, starting again on every page). Seen on the images of scan pages 53, 85, 249 and the other sample pages.
- **The pages face each other.** Latin on the left page of every opening (even scan pages), English prose on the right (odd scan pages), all through the six books.

What the pages show:

- The running head of a Latin page gives the printed page, the month, the book and the lines of the page: "12 JANUARY I. 163–194". Every fifth line is numbered in the **left** margin.
- The first Latin page of a book has the heading "FASTORUM LIBER PRIMUS", "LIBER SECUNDUS" … and no running head; the English page beside it has "BOOK II". Before each book after the first stands a half-title page ("BOOK II" …).
- The running head of an English page gives the subject and the printed page: "THE ALTAR OF PEACE 47". The English is set in paragraphs, with the days of the calendar as small headings ("VI. KAL. 27th.").
- The critical notes (manuscript readings, each opening with the number of its line) stand at the foot of both pages of an opening: they begin under the Latin and run on under the English.
- The numbering has no jumps: on all the pages looked at, the lines printed are the lines the head names.

## How the volume is indexed

Built from the stored text: layout `books`, separator `latin-half-title` (new), numbering `latin-head-range` (new). Both are described at the top of their modules in `tools/lib/passages-modes/`.

- **The books** are found by their half-title pages: a page of at most four lines after a blank page, in front of a full page. The books begin on scan pages 40, 90, 152, 216, 286 and 338.
- **The Latin side** takes its lines from the running heads. The recognition misreads some heads ("505-590" for 565–590, "873-8384" for 873–884, "MARCH ills BBs"), so the first number of a head is believed only if the page before ends on the line before it, or if the two numbers span about as many lines as were counted on the page. The margin numbers are not used: the recognition puts them in a heap above the page or in front of their lines.
- Of the 178 Latin pages, the six first pages of the books start at line 1 and 162 took their first line from a running head. Six are `counted` (scan pages 44, 46, 94, 254, 272, 334): their head was not read, and they are counted on from the page before, up to the line where the next page begins. Four are set by overrides (below). No Latin page is estimated, and there is no break. The books end at 724, 864, 884, 954, 734 and 812.
- **The English side** takes the lines of the Latin page it faces (the scan page before it). Every English page is marked `estimated` with `maxError` 1, because the prose does not break where the verse does. Nothing on the English page can measure this, so it was measured on the pages looked at: on twelve openings (the ten samples and scan pages 44/45 and 52/53) the English page began with the last words of the line before the Latin page four times, ran a few words into the line after it four times, and was never further off.
- Printed page numbers: scan pages 7–35 carry i–xxix (set by an override: the scan library labels only xiv–xxv), scan pages 40–395 carry 2–357.
- What else the volume holds, indexed as parts so that `edition-notes` can cite it: the title pages and the dedication to Giacomo Boni (scan pages 7–11), Frazer's preface (13–35, printed vii–xxix), the contents of all five volumes (37) and the half title of book 1 (39). By that table of contents the commentary is in volumes 2 to 4 and the indexes, illustrations and plans are in volume 5; those volumes are not in the library.
- The half-title pages of books 2 to 6 (scan pages 89, 151, 215, 285, 337) and the blank pages before them belong to no part.

### Overrides

All written after looking at the page image; each says what was seen.

- Scan pages 154 (3.27–58), 210 (3.845–872) and 222 (4.85–116): the head was not recognised, and the count of the page was a line off; the first line and the number of lines are set from the head and the margin numbers on the page.
- Scan page 212 (3.873–884): the last page of book 3, its head misread; first line and number of lines set from the page.
- Scan pages 7–35: the roman page numbers of the preface.

## Samples

`node tools/sources/passages.ts sample fasti --seed 20261223`, ten samples. All ten fell on English pages. For each, the image of the English page and of the Latin page it faces was fetched with `tools/sources/page-image.ts` (width 700) and looked at. "Right" means: the printed page number is the one the index gives; the facing Latin page holds the line of the address, at the place its head and margin numbers give; and the English page holds the translation of that line.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.683 | fasti-1 | 85 | 47 | right | Latin page 84, head "46 JANUARY I. 683–714", opens "neve graves cultis Cerialia rura, cavete,"; English opens "the birds—pests of the tilled land—to devastate the fields of corn" and ends three words into 715 ("May the soldier") |
| 4.475 | fasti-1 | 249 | 211 | right | Latin 248, head "IV. 455–480"; 475 beside its number: "Himeraque et Didymen Acragantaque Tauromenumque"; English "and Himera, and Didyme, and Acragas, and Tauromenum"; the page opens with 455 ("Ceres was startled") |
| 6.107 | fasti-1 | 345 | 307 | right | Latin 344, head "VI. 93–122"; 107 "inda sata est nymphe (Cranen dixere priores)"; English "There a nymph was born (men of old named her Crane)"; the page opens with the last words of 92 ("twined with Apollo's laurel") |
| 2.405 | fasti-1 | 117 | 79 | right | Latin 116, head "II. 389–416"; 405 beside its number: "vagierunt ambo pariter: sensisse putares."; English "Both squalled alike: you would fancy they understood." |
| 5.336 | fasti-1 | 309 | 271 | right | Latin 308, head "V. 333–362"; 336 "et latet iniecta splendida mensa rosa;"; English "the polished table is buried under a shower of roses"; the page opens with the last words of 332 and ends one word into 363 |
| 3.10 | fasti-1 | 153 | 115 | right | first page of the book, "LIBER TERTIUS" / "BOOK III"; Latin 152 holds 1–26; 10 beside its number: "cepit, ut huic urbi semina magna dares."; English "that thou mightest bestow upon this city a great seed." |
| 4.856 | fasti-1 | 277 | 239 | right | Latin 276, head "IV. 853–882"; 856 "ultima plorato subdita flamma rogo est."; English "last of all a light was put to the pyre, wet with their tears" |
| 6.639 | fasti-1 | 381 | 343 | right | Latin 380, head "VI. 625–650"; 639 "disce tamen, veniens aetas, ubi Livia nunc est"; English "But learn, thou age to come, that where Livia's colonnade now stands"; the page opens with the last word of 624 ("drapery.") |
| 2.4 | fasti-1 | 91 | 53 | right | first page of the book, "LIBER SECUNDUS" / "BOOK II"; Latin 90 holds 1–24; 4 "exiguum, memini, nuper eratis opus."; English "as I remember, up till now your theme was slender"; the page ends one word into 25 |
| 3.590 | fasti-1 | 193 | 155 | right | Latin 192, head "III. 579–610"; 590 beside its number: "fertur, et ex oculis visa refugit humus."; English "the land receded from their sight"; the English page holds exactly 579–610 |

10 of 10 right.

Every sample page is an `estimated` page (all English pages are), so the samples are also the spot-check of the estimated stretch: the English page was never more than one line off the Latin page it faces. Of the six `counted` Latin pages, three were looked at (scan pages 44, 46 and 254: heads "I. 61–94", "I. 95–128", "IV. 539–568") and one more is the last page of book 5 (334, head "V. 713–734"); all four hold the lines the index gives. Scan pages 94 and 272 were not looked at; their lines follow from the heads of the pages before and after them.

The samples were judged from the page images, not from the text that `sample` prints beside each sample.

## How the index was built

`node tools/sources/passages.ts build fasti-1`, from the profile and overrides; `verify` rebuilds it and finds it unchanged. (The samples above were first taken on an index built before the core accepted scans that do not start at page 0; the index built by the command afterwards is the same, span for span.)

The run of printed numbers 2–357 is carried on by the build over the seven back pages (scan pages 396–402, binder's leaves without a number), because the scan library labels them 358–364. No address leads there.

## What the next person should know

- Frazer's English is prose. A line address resolves to the English page that faces its Latin page; find the words by reading. A sentence that crosses the page turn can begin or end on the neighbouring English page.
- Do not take the numbers in the English margin for line numbers of the poem: they count the lines of the English page.
- Latin spelling is the editor's: "volt", "voltus", "volgares", "adloquitur", but "imprudens". Quotations of the original must keep what the page prints.
- The Latin text can be cited from this volume as the source `originals`; its lines are exact (not estimated) on every page.
- The English page heads are Frazer's own titles for the passages ("THE WANDERINGS OF CERES", "THE BIRTH OF SERVIUS", "GATHER YE ROSE-BUDS"); they are not Ovid's.
- The preface (printed vii–xxix) names the manuscripts whose marks fill the critical notes ("I have designated the manuscripts by the following symbols: A=The Vatican manuscript No. 1709 …", printed page xxi and after) and can be cited as `fasti-1 preface` or by printed page.
