# `mueller`: sample check

W. Max Müller, *Egyptian Mythology*, in *The Mythology of All Races*, volume XII, Boston 1918 (volume `mythology-of-all-races-12`). Checked on 2026-12-25.

## Scheme

Printed page: `p. 92`, printed "Egyptian Mythology, p. 92" and "Egyptian Mythology, s. 92". Set to `confirmed` in `schemes.json` on 2026-12-25: `cited`, `numbering` and `basis` filled in, `toConfirm` removed. No work id, name or example was changed.

- The volume holds a second book, *Indo-Chinese Mythology* by Sir James George Scott. It is not on the list of sources. Its text, its notes and its bibliography are parts of the kind `other`: no passage of it can be cited, and the name search does not read it.
- The introduction and the thirteen chapters are named parts of the index, so `passages.ts page` says which one a page belongs to.

## How the volume is indexed

Built from the stored text: layout `norse-pieces` (each chapter is a piece), numbering `numbered-page` (new, `tools/lib/passages-modes/numbering-numbered-page.ts`; page 190 holds only a picture, and the older modes would leave it without an address). No overrides.

- The text takes pp. 7–245 (scan pages 33–279). Only p. 14, the blank back of p. 13, has no address.
- The scan page is the printed page plus 26 up to p. 116, plus 30 for pp. 117–170, plus 34 from p. 171: Plates II and III stand between pages and have no number. The text to Plate II is on scan page 144 and shows through on 143, the text to Plate III is on 202; the three are named in the profile (`plates`).
- **Müller's endnotes** are at the back of the volume, pp. 361–428 (scan pages 469–536), and are a `notes` part: `edition-notes mythology-of-all-races-12 p. 389`. They are counted anew in each chapter; a note number in the text needs the chapter to be found.
- The author's preface, the contents, the list of illustrations and the Egyptian bibliography are `notes` parts too. The volume has no index.

## Samples

`node tools/sources/passages.ts sample mueller --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640) and looked at. "Right" means: the image shows the printed page number of the address, and the page belongs to the chapter the index names.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| p. 13 | mythology-of-all-races-12 | 39 | 13 | right | head "INTRODUCTION 13"; the short last page of the introduction |
| p. 155 | mythology-of-all-races-12 | 185 | 155 | right | head "FOREIGN GODS 155"; Ba'al, Resheph |
| p. 185 | mythology-of-all-races-12 | 219 | 185 | right | head "ETHICS AND CULT 185" |
| p. 27 | mythology-of-all-races-12 | 53 | 27 | right | head "THE WORSHIP OF THE SUN 27"; Fig. 10, the sun-god at night-time |
| p. 227 | mythology-of-all-races-12 | 261 | 227 | right | head "EGYPTIAN RELIGION 227"; the hymn of Amen-hotep IV to the sun |
| p. 15 | mythology-of-all-races-12 | 41 | – | right | no number is printed; "EGYPTIAN MYTHOLOGY", "CHAPTER I, THE LOCAL GODS"; the next page prints 16 |
| p. 150 | mythology-of-all-races-12 | 180 | 150 | right | head "150 EGYPTIAN MYTHOLOGY"; Tait, Ubastet |
| p. 208 | mythology-of-all-races-12 | 242 | 208 | right | head "208 EGYPTIAN MYTHOLOGY"; the magic wand, a spell |
| p. 92 | mythology-of-all-races-12 | 118 | – | right | no number is printed; "CHAPTER V, THE OSIRIAN CYCLE"; the next page prints 93 |
| p. 126 | mythology-of-all-races-12 | 156 | 126 | right | head "126 EGYPTIAN MYTHOLOGY"; "Isis in the combat of Horus and Seth" |

10 of 10 right.

Also looked at: scan pages 143, 144 and 202 (the plates), 224 (p. 190, a picture), 469 and 536 (first and last page of the endnotes).

## Build

`node tools/sources/passages.ts build mythology-of-all-races-12` wrote the index on 2026-12-25; `verify` rebuilds it unchanged.

## What the next person should know

- The recognition is good, but drops the accents and dots Müller prints (Rê', Sêth, Ḥat-ḥor, Thout with a mark under the T). Captions stand in the middle of a paragraph where a figure is set into it.
- Müller writes Seth, Thout, Hat-hor, Amon, Ubastet, Ma'et; Maat is mostly "Justice".
- The other principal gods stand in alphabetical order in chapter VII; Osiris, Isis, Horus, Seth, Nephthys and Anubis in chapter V.
- Question marks in brackets in a translation are Müller's own and belong to the quotation.
