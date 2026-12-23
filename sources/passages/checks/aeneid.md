# `aeneid`: sample check

Virgil, with an English translation by H. Rushton Fairclough, Loeb Classical Library, two volumes (`aeneid-1`: Eclogues, Georgics, Aeneid 1–6; `aeneid-2`: Aeneid 7–12, the minor poems). Checked on 2026-12-23.

## Scheme

Book and line of the Latin text: `1.1–7`. Set to `confirmed` in `schemes.json` on 2026-12-23. No work id or name was changed.

- Latin on the left page of every opening (even scan pages), English prose on the right (odd scan pages). The first page of a book has the heading "LIBER II" above the Latin and "BOOK II" above the English; the other pages have the running heads "VIRGIL" and "AENEID BOOK II".
- The Latin page numbers every fifth line in the right margin. Where a fifth line is too long, the number stands beside the next line (1.41, 8.16), and it is then no multiple of five. The marks of the manuscripts ("MPR", "FMPR") stand in the same margin.
- The English page has no line numbers in the margin, but every paragraph opens with the raised number of its first line ("⁷²³ When first there came a lull").
- The critical notes stand at the foot of the Latin page and the translator's footnotes at the foot of the English page; a long footnote runs over to the foot of the Latin page (seen on scan pages 40–41 of `aeneid-2`).
- A printed page belongs to one book: every book opens on a new opening.

## How the volumes are indexed

Built from the stored text: layout `books`, separator `heading-top` (heading word "LIBER"), numbering `latin-facing` (new, `tools/lib/passages-modes/numbering-latin-facing.ts`, with what it shares with `latin-head-range` in `latin-lines.ts`).

- **The Latin side** is fitted to the margin numbers. Each page gets its first line from the topmost fifth-line number on it, and its count from the numbers too, as far as they go. Where the lines counted on one page do not reach the first number of the next, the build reports the pair and marks both pages estimated until a person has looked. That happened at two page turns in `aeneid-1` and four in `aeneid-2`; all six were looked at and are set by overrides (below). After that no Latin page is estimated, and there is no break. The books end at 756, 804, 718, 705, 871, 901, 817, 731, 818, 908, 915 and 952.
- **The English side** takes the lines of the Latin page it faces (the scan page before it). Every English page is marked `estimated` with `maxError` 2, because the prose does not break where the verse does. Measured: of the 198 paragraph numbers that the recognition kept on the English pages, 196 lie inside the lines of the facing Latin page; the other two are misread numbers ("785" for 755 on scan page 235 of `aeneid-2`, "820" for 829 on scan page 369). On the ten sample openings below the English page ran one line past the end of the Latin page four times, stopped one line short of it once and began one line before it twice; never more.
- Printed page numbers: `aeneid-1` scan pages 26–105 carry 2–81 and 108–596 carry 82–570 (the scan record leaves out two leaves between them, scan pages 106–107; the printed numbers run on, so no page is missing); `aeneid-2` scan pages 14–564 carry 2–552.
- What else the volumes hold, indexed as parts so that `edition-notes` can cite it: in `aeneid-1` the title pages and contents (scan pages 7–15), Fairclough's "Life of Virgil" (17–19), "Manuscripts" (21–22), "Editions and Commentaries" (23–24), the Eclogues (25–101), the Georgics (103–263) and the publisher's list (599–606); in `aeneid-2` the title pages (5–13), the note on the minor poems (380–381), the minor poems (382–521: Culex, Ciris, Copa, Moretum, Dirae, Lydia, Priapea, Catalepton), the index of proper names (523–563) and the publisher's list (564–572). The Eclogues, Georgics and minor poems are parts of kind `other`: they are no listed source and have no addresses.

### Overrides

All written after looking at the page image; each says what was seen.

- `aeneid-1` scan page 268 (1.12–38): the recognition kept none of the margin numbers of this page, and the page before prints the four bracketed lines 1a–1d ("Ille ego, qui quondam…") below line 11, which the build cannot tell from lines of the book.
- `aeneid-1` 306 (1.559–585) and `aeneid-2` 222 (10.575–605), 232 (10.721–750): pages with one of Virgil's half-lines ("Dardanidae.", "cui Liger:", "ora cruor:"). The build takes a line that short for the turned-over end of the line before, so it counts one line too few.
- `aeneid-1` 372 (2.775–804): the recognition lost a line on the page before.
- `aeneid-2` 202 (10.276–307): line 278 is not printed (critical note: "omitted by MPγ"); the numbers 277, 279, 280 stand beside three lines that follow one another.
- `aeneid-2` 268 (11.307–338): a turned-over word ("gusta, videtis.") was counted as a line.

## Samples

`node tools/sources/passages.ts sample aeneid --seed 20261223`, ten samples. All ten fell on English pages. For each, the image of the English page and of the Latin page it faces was fetched with `tools/sources/page-image.ts` (width 760) and looked at. "Right" means: the printed page number is the one the index gives; the facing Latin page holds the line of the address, at the place its margin numbers give; and the English page holds the translation of that line.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.706 | aeneid-1 | 317 | 291 | right | Latin page 316 opens "qui dapibus mensas onerent et pocula ponant." (706; 710 beside the fifth line) and ends at 735; English "with viands and set thereon the cups", and runs on into 736 ("She spoke, and on the board") |
| 10.451 | aeneid-2 | 213 | 201 | right | Latin 212 holds 429–457 (430 beside the second line); 451 "tolle minas. fatus medium procedit in aequor."; English "away with threats!" So saying, he advances into the midfield"; paragraph number 439; the page runs on into 458 |
| 5.100 | aeneid-1 | 479 | 453 | right | Latin 478 holds 86–115; 100 printed beside "nec non et socii, quae cuique est copia, laeti"; English "Moreover, his comrades, as each has store, gladly bring gifts"; paragraph numbers 104, 114 |
| 7.374 | aeneid-2 | 41 | 29 | right | Latin 40 holds 359–385; 373 opens the paragraph "His ubi nequiquam…", 374 "contra stare videt"; English paragraph "³⁷³ When, after such vain trial with words, she sees Latinus stand firm"; the page runs on into 386 |
| 6.432 | aeneid-1 | 563 | 537 | right | Latin 562 holds 429–458 (430 beside the second line); 432 "quaesitor Minos urnam movet"; English "Minos, presiding, shakes the urn"; paragraph number 440 |
| 8.8 | aeneid-2 | 73 | 61 | right | first page of the book, "LIBER VIII" / "BOOK VIII"; Latin 72 holds 1–21; 8 "auxilia et latos vastant cultoribus agros."; English "from all sides muster forces and strip the wide fields of husbandmen"; the page runs on into 22 |
| 3.629 | aeneid-1 | 417 | 391 | right | Latin 416 holds 626–657 (630 beside the fifth line; the half-line "rumpite." carries 640); 629 "oblitusve sui est Ithacus discrimine tanto."; English "nor in such a strait was he forgetful of himself"; paragraph number 655 |
| 12.727 | aeneid-2 | 361 | 349 | right | Latin 360 holds 712–740 (715 beside the fourth line); 727 "quem damnet labor et quo vergat pondere letum."; English "whom the strife dooms, and with whose weight death sinks down"; paragraph number 728; the English page begins inside 711 |
| 2.4 | aeneid-1 | 321 | 295 | right | first page of the book, "LIBER II" / "BOOK II"; Latin 320 holds 1–23; 4 "Troianas ut opes et lamentabile regnum"; English "how the Greeks overthrew Troy's wealth and woeful realm"; paragraph numbers 3, 13, 21 |
| 11.591 | aeneid-2 | 287 | 275 | right | Latin 286 holds 581–607 (585 beside the fifth line); 591 "hac, quicumque sacrum violarit volnere corpus,"; English "by it let the foe, whoe'er he be … that with wound shall profane her sacred limbs"; paragraph number 597; the English page begins inside 580 |

10 of 10 right.

Every sample page is an `estimated` page (all English pages are), so the samples are also the spot-check of the estimated stretch: the English page was never more than one line off the Latin page it faces, inside the `maxError` of 2.

The samples were judged from the page images, not from the text that `sample` prints beside each sample.

## How the indexes were built

`node tools/sources/passages.ts build aeneid-1` and `build aeneid-2`, from the profiles and overrides; `verify` rebuilds both and finds them unchanged. (The samples above were first taken on indexes built before the core accepted scans that do not start at page 0; the indexes built by the command afterwards are the same, span for span.) The scan pages of `aeneid-1` skip four leaves that the scan library does not hold as pages (scan pages 11–12 and 106–107); no text of the work stands near them.

## What the next person should know

- Fairclough's English is prose. A line address resolves to the English page that faces its Latin page; a sentence that crosses the page turn can begin or end on the neighbouring English page. Quote from the page the address resolves to, and look at the next or previous one if the words are not there.
- The paragraph numbers of the English page are the quickest way to find a line in the translation.
- Line 1 of book 1 is "Arma virumque cano". The four lines "Ille ego, qui quondam…" are printed in brackets at the foot of the first Latin page (scan page 266 of `aeneid-1`), numbered 1a–1d, with a note on their standing; they have no address.
- Fairclough's text follows the manuscripts closely: a line the chief manuscripts leave out is not printed and its number is skipped (10.278), and the critical note says so.
- Latin spelling is the editor's: "volnus", "voltus", "Volcanus", accusative plurals in "-is" ("navis", "omnis"). Quotations of the original must keep it.
- The Latin text can be cited from these volumes as the source `originals`; its lines are exact (not estimated) on every page.
