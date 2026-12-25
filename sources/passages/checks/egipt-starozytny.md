# `egipt-starozytny`: sample check

A. Śmieszek, *Egipt starożytny w świetle źródeł*, Kraków 1924 (volume `egipt-starozytny`), number 1 of the series "Teksty źródłowe". Checked on 2026-12-25.

## Scheme

Printed page: `p. 8`, shown as "Egipt starożytny, s. 8". Set to `confirmed` in `schemes.json` on 2026-12-25. No work id or name was changed.

- The booklet has 32 pages of text with one run of printed numbers. Page 1 prints no number; pages 2 to 32 print it at the outer top corner.
- Its nineteen texts are numbered (the list stands on the cover, scan page 4), but some fill several pages, one page often holds the end of one text and the beginning of the next, and the notes stand at the foot of each page. So the page is the address a reader finds.

## How the volume is indexed

Layout `norse-pieces` with one piece ("text", scan pages 6 to 37), numbering `norse-printed-page`. Both modes existed. No overrides.

- Printed page plus 5 is the scan page. The last page is checked by the profile (`last`: 32).
- Nothing is estimated or counted.
- The cover (scan page 4) and the publisher's foreword (5, 38 and 39), which is not signed, are parts of the kind "other": they cannot be cited.
- The introductions in small print, the notes at the foot and the words in round brackets inside the translations are Śmieszek's own (the note on page 1 says so of the brackets). They stand on the same pages as the translations, so a citation of a page says nothing about whose words they are: the evidence must say whether the ancient text or Śmieszek speaks.

## Samples

`node tools/sources/passages.ts sample egipt-starozytny --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` and looked at. "Right" means: the image shows the printed page number of the address, and the text of the page is the text stored for it.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| p. 31 | egipt-starozytny | 36 | 31 | right | the end of the battle of Kadesh, then text 19, chapter 125 of the Book of the Dead; the number is on the page, not in the stored text |
| p. 16 | egipt-starozytny | 21 | 16 | right | text 7, "Z Tekstów Sarkofagowych" |
| p. 5 | egipt-starozytny | 10 | 5 | right | the decrees of the pharaohs; "Król Pepi II" |
| p. 15 | egipt-starozytny | 20 | 15 | right | the fight of Sinuhe |
| p. 1 | egipt-starozytny | 6 | 1 | right | no number is printed: the first page, with the title "EGIPT STAROŻYTNY" and the signature "Teksty źródłowe Nr. 1"; page 2 follows |
| p. 30 | egipt-starozytny | 35 | 30 | right | the battle of Kadesh, the attack on the division of Re' |
| p. 25 | egipt-starozytny | 30 | 25 | right | text 15, the great vizier |
| p. 21 | egipt-starozytny | 26 | 21 | right | the war against the Hyksos, the admiral Ahmose |
| p. 28 | egipt-starozytny | 33 | 28 | right | text 17, the hymn to the sun |
| p. 19 | egipt-starozytny | 24 | 19 | right | the teachings of Ptah-hotep, then text 9 |

10 of 10 right. Scan pages 4, 5 and 37 (page 32, the last) were looked at as well.

## The quality of the text, for writers of pages

- Good. The Polish letters with marks are mostly right. The spelling is already close to today's.
- Errors that come back: "tern" for "tem"; `}'` or `}’` for "y"; "Ii-go" for "II-go"; the number of a note runs into the word before it ("Re'1", "Osirisa 3"); the dots of an omission (…) are often dropped, so look at the image before you quote across a gap.
- Almost all the texts are abridged: Śmieszek says so in his note on page 1. He marks the gaps with dots.
- Garbled lines: page 1 (a stamp), page 3 (lines 41 to 44) and the top of page 32 (a stamp). Read them on the image.
- In the large print the book has long vowels with a stroke above ("Rē'", "Mer-en-Rē'", "Thutmōsis"); the stored text has none of these strokes.
- Names in broken shape: "Clia-kau-Re'" (Cha-kau-Rē'), "Ptah-liotepa" (Ptah-hotepa), "księżycaThota" (księżyca Thota), "Am ona" (Amona).
- A quote on the site is given in modern spelling and proofread against the image.
