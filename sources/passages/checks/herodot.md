# `herodot`: sample check

*Herodota Dzieje*, translated by A. Bronikowski, Poznań 1862 (volume `herodot`). Checked on 2026-12-25. Only book 2 ("Xięga II. Euterpe") is on the list of sources and indexed.

## Scheme

Book and chapter: `2.42`, shown as "Dzieje 2.42". Set to `confirmed` in `schemes.json` on 2026-12-25. No work id or name was changed.

- Book 2 fills printed pages 97 to 179 (scan pages 138 to 220) and has 182 chapters, the usual chapters of Herodotus. Their arabic numbers stand in the outer margin, each beside the line in which the chapter begins. The book prints no finer division.
- The margin has four faults, all seen on the images: no number for 73 and for 180, "137" beside chapter 136 (137 stands again on the next page), and "162" beside chapter 163 (162 stands higher on the same page). Where 73 and 180 open was settled by their first words, compared with the English Herodotus of the library (`herodotus-1`).
- Chapter 121 has small numbers 1) to 6) of its own. They are no chapters.

## How the volume is indexed

Layout `norse-pieces` with one piece ("book-2"), numbering `margin-chapters` (new, `tools/lib/passages-modes/numbering-margin-chapters.ts`, with a test). The existing modes for chapter numbers read them in a fixed place of the text; here the recognition puts them at the start of a line, at its end, or below the page, and loses some. The new mode takes the longest row of numbers that rises from page to page, reports what does not fit, and marks a page as estimated when a number is lost between two pages.

- Without help the build left 23 pages estimated. So the outer margin of all 83 pages was looked at, and the chapters that open on each page were written down from the images. 26 overrides say what stands on the pages where the stored text was not enough, or where a chapter opens at the very top (76, 160 and 177). The finished index was then compared with the list from the images: all 83 pages agree.
- Nothing is estimated or counted.
- Printed page plus 41 is the scan page.
- The translator's notes at the foot of the pages can be cited as notes. The preface (scan pages 10 to 39) and the list of corrections (40 and 41) are `notes`. Books 1 and 3 to 9 are of the kind "other": they are not used.
- The list of corrections begins at page 196. It has nothing for book 2 (looked at on the image of scan page 40).

## Samples

`node tools/sources/passages.ts sample herodot --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` and looked at. "Right" means: the image shows the printed page number, and the chapter of the address stands on the page.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 2.170 | herodot | 214 | 173 | right | 170 beside "Są także groby w Sais" near the foot |
| 2.98 | herodot | 178 | 137 | right | 98 beside the last line of the text, "Z tych Anthylla" |
| 2.23 | herodot | 148 | 107 | right | 23 beside "Ów zaś co o Oceanie namienił" |
| 2.92 | herodot | 176 | 135 | right | 92 beside "To wszystko wyżéj bagien mieszkający Aegypcianie" |
| 2.91 | herodot | 175 | 134 | right | 91 beside "Greckich zwyczajów używać wzdragają się" |
| 2.1 | herodot | 138 | 97 | right | 1 beside "Po śmierci Cyrusa"; the first page of the book prints no page number, and page 98 follows |
| 2.163 | herodot | 212 | 171 | right | "Zawiadomiony i o tém Apries"; the margin has 162 for 163 |
| 2.140 | herodot | 200 | 159 | right | 140 beside "Kiedy więc odszedł Aethiop" |
| 2.2 | herodot | 138 | 97 | right | 2 beside "Aegypcianie zaś, zanim Psammitich" |
| 2.122 | herodot | 192 | 151 | right | 122 beside "Potém opowiadali mi kapłani" |

10 of 10 right.

## The quality of the text, for writers of pages

- Fair. Whole sentences can be followed, but almost every page has misread letters. A quote must be proofread against the image word by word.
- "é" is read as "ć", "ó" or "é" by turns: "téj" as "tćj" or "tój", "tém" as "tóm" or "tćm", "więcéj" as "więcćj". These are the old spelling of today's "tej", "tym", "więcej".
- Marks are lost or added ("żaś", "ofiarają" for "ofiarują"), the margin numbers stand inside the text ("61się dzieje", "zna- 138czy"), hyphens at line ends are at times read as "=".
- Names: "Ozinia" for "Oziris" (2.144), "Jia" for "Izis" (2.156), "lzydzie" for "Izydzie" (2.176), "Hielfaesta", "Ilefaesta", "Haefesta" for "Hefaesta", "Pam" for "Pan" (2.145), "Sethkon" for "Sethon" (2.141).
- About ten misread lines of the watermark ("http://rcin.org.pl") are left in the volume. They are no text of the book.
- The names of the gods are mostly the Greek ones. The book itself makes these equations: Izyda and Demeter (2.59, 2.156), Oziris and Dionyzos (2.42, 2.144), Oros and Apollo (2.144, 2.156), Bubastis and Artemis (2.137, 2.156), Ammun and Zeus (2.42). It does not say who Tyfon, Hermes, Hefaest or Afrodita are in Egyptian.
