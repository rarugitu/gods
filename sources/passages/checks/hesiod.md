# `hesiod`: sample check

*Hesiod, the Homeric Hymns and Homerica*, with an English translation by Hugh G. Evelyn-White, Loeb Classical Library (volume `hesiod-hymns`). Checked on 2026-12-23.

## Scheme

Work and line of the Greek text: `theogony 453–506`, `works-and-days 42–58`. No work id or name was changed.

- The Greek stands on the left-hand page (even scan page, head "HESIOD"), the English prose on the right-hand page (odd scan page, head "WORKS AND DAYS" or "THEOGONY"). **No head carries line numbers.** The Greek page prints a number at the end of every fifth line.
- Works and Days: Greek scan pages 58–120, English 59–121, lines 1–828. Theogony: Greek 134–210, English 135–211, lines 1–1022. The last page of each poem also holds the start of the next piece (a note on the "Divination by Birds"; the Catalogues of Women).
- **The English page takes the lines of the Greek page it faces**: on the eight pairs of the ten samples the English page opens and ends with the words of the first and last Greek line of the facing page, give or take the few words by which prose and verse break differently.
- **How exact an address is.** A line is located to the English page, not to a place on it. The Greek side (`originals "hesiod theogony 453–506"`) is exact to the line.
- **The edition does not number every line in order**, and an address follows the numbers it prints:
  - Works and Days: line 310 is left out (scan page 82 prints 309 and 311 on its first two lines; its note says "Line 310 … is omitted by ACD and Stobaeus"). After line 173 the edition prints 169 and then 169a–169d (scan page 70, read on the image; the English is on 71). Since 2026-12-24 they are cited as `works-and-days 169a–169d`.
  - Theogony: after line 929 the edition prints twenty lines numbered 929a–929t (end of scan page 202 and the first three lines of scan page 204, where "929t" is legible). Since 2026-12-24 they have addresses with a letter, read on the page images: 929a–929q on scan pages 202 and 203, 929r–929t on 204 and 205. `theogony 929` is still line 929 alone and resolves to scan pages 202 and 203, `theogony 930` to 204 and 205. On scan page 166 the line after 425 carries a number of its own, out of step: a line is moved there. The stored text of scan page 150 shows 214 before 213.

## How the volume is indexed

Layout `loeb-verse`, numbers `original-margin`: the first line of every Greek page, and each page ends before the first line of the next.

**The first lines were read from page images, all of them.** The recognition gave the Greek of this volume as noise in Latin letters, with stray lines of accents between the verses, so a count from a margin number back to the top of the page cannot be trusted (a first attempt that counted them put 11 of 71 pages one to four lines off while two numbers on the page agreed). The layout therefore reads a margin only where the Greek was recognised as Greek; here every page has a `firstLine` override (32 for Works and Days, 39 for the Theogony), and the last page of each poem a `lines` override. For each page the upper part of the image was looked at (width 600): the first printed number and the line of verse it stands on (a verse that runs over two lines counted once). On many pages the scan cuts the last digit of the number off at the edge of the page; the rest follows from the pages before and after (a page holds 19 to 31 lines) and from the numbers that the recognition read further down the same page, which were compared for every page.

First line of each Greek scan page (the English page is the next scan page):

- Works and Days: 58: 1, 60: 21, 62: 50, 64: 79, 66: 106, 68: 133, 70: 159, 72: 178, 74: 202, 76: 228, 78: 256, 80: 279, 82: 309, 84: 337, 86: 364, 88: 393, 90: 421, 92: 445, 94: 472, 96: 500, 98: 527, 100: 555, 102: 582, 104: 609, 106: 638, 108: 667, 110: 697, 112: 722, 114: 746, 116: 773, 118: 798, 120: 822 (ends with 828).
- Theogony: 134: 1, 136: 23, 138: 49, 140: 79, 142: 105, 144: 128, 146: 153, 148: 178, 150: 201, 152: 226, 154: 252, 156: 281, 158: 312, 160: 340, 162: 366, 164: 393, 166: 422, 168: 449, 170: 474, 172: 501, 174: 530, 176: 559, 178: 585, 180: 615, 182: 644, 184: 671, 186: 698, 188: 728, 190: 756, 192: 786, 194: 813, 196: 842, 198: 866, 200: 892, 202: 921, 204: 930, 206: 954, 208: 984, 210: 1014 (ends with 1022).

Nothing is counted or estimated. Quotes of the Greek must be read from the page image, not from the stored text.

## What else the volume holds

The scheme of `hesiod` names two works. The volume also prints, in Greek and English, pieces that have no address scheme and so cannot be cited; the index lists them as parts of kind `other`, so that `page` says what a scan page is:

- The Astronomy, The Precepts of Chiron, The Great Works, The Idaean Dactyls: scan pages 122–133.
- The Catalogues of Women and Eoiae (fragments): 210–275 (they begin below the end of the Theogony).
- The Shield of Heracles: 276–309 (the heads carry no lines).
- The Marriage of Ceyx, The Great Eoiae, The Melampodia, The Aegimius, Fragments of Unknown Position, Doubtful Fragments: 310–339.
- The Homeric Hymns: 342–519 (source `homeric-hymns`, see `homeric-hymns.md`).
- Homer's Epigrams: 522–533. Fragments of the Epic Cycle and the Homerica (The War of the Titans … The Telegony; The Expedition of Amphiaraus, The Taking of Oechalia, The Phocais, The Margites, The Cercopes): 535–595.
- The Battle of the Frogs and Mice: 597–619 (its English heads carry lines: "BATTLE OF FROGS AND MICE, 24-52").
- Of the Origin of Homer and Hesiod, and of their Contest: 621–653.
- Preface (printed v–vi), contents (vii–viii), introduction (ix–xlii), bibliography (xliv–xlviii), index (599–627): `edition-notes`.

## Samples

`node tools/sources/passages.ts sample hesiod --seed 20261223`, ten samples on eight pairs of pages. For each, the whole Greek page and the whole English page were looked at (width 600). "Right" means: the Greek page beside the English page holds the line, by its printed numbers, and the English page translates that Greek page.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| works-and-days 798 | hesiod-hymns | 119 | 63 | right | Greek page 798–821: 800 on its 3rd line, 820 on the last but one; the English opens "eat out the heart on the fourth of the beginning and ending of the month" |
| theogony 495 | hesiod-hymns | 171 | 115 | right | Greek page 474–500: 475 on its 2nd line, 500 on its last; the English ends "a marvel to mortal men" (500) and a few words of 501 |
| theogony 140 | hesiod-hymns | 145 | 89 | right | Greek page 128–152: 140 on the line of Brontes, Steropes and Arges, whom the English page names |
| works-and-days 380 | hesiod-hymns | 87 | 31 | right | Greek page 364–392: 380 printed; the English has "More hands mean more work and more increase" |
| theogony 477 | hesiod-hymns | 171 | 115 | right | same pair as 495; "So they sent her to Lyctus" is the fourth line of the Greek page |
| works-and-days 8 | hesiod-hymns | 59 | 3 | right | first page of the poem: Greek 1–20 under the Greek title, 5, 10, 15, 20 printed; English "HESIOD'S WORKS AND DAYS", "Muses of Pieria" |
| theogony 932 | hesiod-hymns | 205 | 149 | right | Greek page: three lines of the passage 929a–t, then 930–953 (930, 935 … 950 printed); the English has Amphitrite and Triton |
| works-and-days 653 | hesiod-hymns | 107 | 51 | right | Greek page 638–666: 650 and 655 printed around the voyage to Chalcis, which the English page tells |
| works-and-days 4 | hesiod-hymns | 59 | 3 | right | same pair as line 8 |
| theogony 681 | hesiod-hymns | 185 | 129 | right | Greek page 671–697: 675, 680 … 695 printed; the English opens "hundred arms sprang from the shoulders" (671) |

10 of 10 right.

The text that the `sample` command prints beside each sample was not used: it shows the head of the next scan page (the volume starts at scan page 1).

## The build

- `node tools/sources/passages.ts build hesiod-hymns` rebuilds the stored index unchanged, and `verify` is ok for it (2026-12-23).
