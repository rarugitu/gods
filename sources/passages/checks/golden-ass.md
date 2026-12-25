# `golden-ass`: sample check

Apuleius, *The Golden Ass*, translated by W. Adlington (1566), revised by S. Gaselee, Loeb Classical Library, 1915 (`golden-ass`): book 11. Checked on 2026-12-25.

## Scheme

Book and chapter: `11.5`. Set to `confirmed` in `schemes.json` on 2026-12-25.

What this check changed there: `cited`, `numbering` and `basis` are filled in, `toConfirm` is gone, and `"original": "la"` is added, because the volume prints the Latin and the index holds both sides. The work id, the names and the levels are as they were.

What the volume shows:

- Book 11 stands on scan pages 566–623 (printed 538–595): the Latin on the left page of every opening (even scan pages, head "LUCIUS APULEIUS"), the English on the right (odd scan pages, head "THE GOLDEN ASS, BOOK XI").
- **The numbers of the chapters stand only in the margin of the Latin page.** The English page has none, and the running heads name no chapter. So a chapter of the English is found by the Latin beside it.
- The two pages of an opening hold the same text, as far as Adlington's free English lets it be compared; every opening was looked at.
- **The number 5 is not printed.** The margin has 4 on scan page 572 ("Per intextam extremitatem") and 6 on scan page 576 ("Nam meo monitu sacerdos"), and nothing on 574. Chapter 5 is taken to begin at the only new paragraph between them, "En adsum tuis commota, Luci, precibus" on scan page 572: "Behold, Lucius, I am come" on scan page 573. Every page between the 4 and the 6 is indexed on that ground.
- The other 29 numbers were all seen.
- Books 1 to 10 (scan pages 29–565) are not a listed source and resolve to nothing.

## How the volume is indexed

Layout `latin-loeb-prose`, one division with chapters only. No head names a chapter, so every opening is set by an override that quotes the margin of the Latin page and the first English words of each chapter that begins there. All 58 pages were looked at.

- The Latin pages take the range of the English page they face.
- Nothing is estimated or counted.
- Printed numbers: arabic from the labels of the scan library, borne out by the numbers at the foot of the pages; roman i–xxiv on scan pages 5–28 by an override (images of scan pages 10 and 22 print vi and xviii). The image is cut off above the page number on some pages of book 11 (scan pages 591, 593 and 595 among them); their number follows from the pages around them.
- Indexed as notes: Gaselee's introduction (9–14) and bibliography (15–16), Adlington's "To the Reader" (19–22) and "Life of Lucius Apuleius" (23–25), the index of names (625–636).

## Samples

`node tools/sources/passages.ts sample golden-ass --seed 20261223`, ten samples. The images of the English page and of the Latin page beside it were fetched with `tools/sources/page-image.ts` (width 640 asked for) and looked at. "Right" means: the margin of the Latin page carries the number of the chapter, and the English page holds the translation of the words beside it.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 11.29 | golden-ass | 619 | 591 | right | Latin 618 has 29 beside "Et ecce post pauculum tempus"; "Not very much after I was again called" |
| 11.17 | golden-ass | 595 | 567 | right | Latin 594 has 17 beside "At cum ad ipsum iam templum"; "When we were come to the temple" |
| 11.4 | golden-ass | 573 | 545 | right | Latin 572 has 4 beside "bat. Per intextam extremitatem"; "Here and there upon the edge thereof" |
| 11.16 | golden-ass | 593 | 565 | right | Latin 592 has 16 beside "Ad istum modum vaticinatus"; "After that the great priest had prophesied" |
| 11.15 | golden-ass | 591 | 563 | right | Latin 590 has 15 beside "Multis et variis exanclatis"; "O my friend Lucius, after the endurance" |
| 11.1 | golden-ass | 567 | 539 | right | Latin 566 has 1 beside "Circa primam ferme noctis"; "About the first watch of the night" |
| 11.28 | golden-ass | 617 | 589 | right | Latin 616 has 28 beside "Ad istum modum desponsus sacris"; "When I saw myself thus deputed" |
| 11.24 | golden-ass | 609 | 581 | right | Latin 608 has 24 beside "Mane factum est"; "When morning came" |
| 11.21 | golden-ass | 601 | 573 | right | Latin 600 has 21 beside "Quo facto idem sollicitius"; "This done, I retired the more diligently" |
| 11.20 | golden-ass | 599 | 571 | right | Latin 598 has 20 beside "Nocte quadam plenum gremium"; "On a night the great priest appeared" |

10 of 10 right.

## For the next person

- The recognised text of the English pages is good, with single slips ("Tsis" for Isis, "Anovr" for About). The last line of some pages is cut off or garbled in the scan (scan pages 593, 605 and 611 among them): read it on the image, and where the image is cut too, do not quote it.
- Adlington's English is free. Where it matters what Apuleius says, compare the Latin beside it, which can be cited as `originals` (`golden-ass 11.5`).
