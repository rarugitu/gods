# `swiecicki`: sample check

J. A. Święcicki, *Historya literatury babilońsko-assyryjskiej i egipskiej* (volume `swiecicki`). Checked on 2026-12-25.

## Scheme

Printed page: `p. 300`, shown as "Historia literatury babilońsko-asyryjskiej i egipskiej, s. 300". Set to `confirmed` in `schemes.json` on 2026-12-25. No work id or name was changed.

- One run of printed numbers goes through both halves of the book. The Egyptian half opens on page 197 ("Literatura Egipska") and ends on page 377.
- The chapters have roman numbers, but the number VI stands over two of them (pages 253 and 261; the contents give VI and VII), and a chapter fills up to forty pages. So the page alone is the address.

## How the volume is indexed

Layout `norse-pieces` with one piece ("egyptian-literature", scan pages 202 to 382), numbering `norse-printed-page`. Both modes existed. No overrides.

- Printed page plus 5 is the scan page. The last page is checked by the profile (`last`: 377).
- Nothing is estimated or counted: 179 pages can be cited. The plates without text (scan pages 201, 292, 321, 332, 370 and 376) are passed over.
- The Babylonian-Assyrian half (scan pages 10 to 193) and its list of sources (194 to 200) are parts of the kind "other": they cannot be cited, and no page of the site needs them.
- The list of sources of the Egyptian half (383 to 386) and the contents (387 and 388) are `notes`.

## Samples

`node tools/sources/passages.ts sample swiecicki --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` and looked at. "Right" means: the image shows the printed page number of the address, and the text of the page is the text stored for it.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| p. 366 | swiecicki | 371 | 366 | right | the pyramids, the Sphinx and the tombs, chapter XV |
| p. 284 | swiecicki | 289 | 284 | right | the chronology of the kings, chapter IX |
| p. 220 | swiecicki | 225 | 220 | right | a table of signs; the stored text of the table is noise |
| p. 279 | swiecicki | 284 | 279 | right | the end of the story of Ra and Izys |
| p. 280 | swiecicki | 285 | 280 | right | the power of names; the ritual of embalming |
| p. 197 | swiecicki | 202 | 197 | right | no number is printed: the first page of the half, "Literatura Egipska. I."; page 198 follows |
| p. 361 | swiecicki | 366 | 361 | right | the tale of the two brothers |
| p. 332 | swiecicki | 337 | 332 | right | measures and weights |
| p. 199 | swiecicki | 204 | 199 | right | the crops of Egypt |
| p. 314 | swiecicki | 319 | 314 | right | the life of Bak-en-Khonsu |

10 of 10 right. The title page (scan page 7), page 246 (251) and the contents (387) were looked at as well. The title page prints no year; the censor's leave on scan page 9 is dated 19 February 1901.

## Whose translations he follows

For most of the longer texts Święcicki names the scholar whose version he follows, in the sentence before the text or after it. `docs/SOURCES.md` (note on row 34) says which of these versions a page may use. Printed pages:

| Pages | Text | He follows |
| --- | --- | --- |
| 238–239 | sayings about the one God | extracts collected by H. Brugsch |
| 239–240 | the creation, papyrus Nesi Amsi | names nobody |
| 240–241 | hymns to Ra, papyri of Ani and Hunefer | Budge ("podług Budgego") |
| 242 | litany of Ra | Lushington |
| 245 | Hunefer to Ozyrys | names nobody |
| 246 | Book of the Dead, chapter CLIV | Budge |
| 246–247 | hymn to Ozyrys, tablet of Amonemta in Paris | an English translation he does not name, preferred to Chabas |
| 248 | laments of Izys and Neftys | names De Horrack's French translation; given in verse |
| 248–250 | hymn to the Nile | Guieysse, shortened, in verse |
| 251–252 | three hymns to Amon, Papyri Anastasi | Goodwin, in verse |
| 252–253 | hymn to Amon-Ra | Amélineau, shortened, in verse |
| 254 | talk of a man with his soul | Myer |
| 264–268 | Book of the Dead, chapter 125 | names nobody there; he describes Pierret's French translation just before (262–263) |
| 277–279 | Ra and Izys, the secret name | names nobody; he quotes Budge on the page where it begins |
| 280–282 | ritual of embalming | Maspero |
| 286–291 | life of Una; teaching of Amenemhat | Maspero |
| 298–300 | hymn of Amon-Ra to Tutmozys III | Birch for the record before it, Maspero for the hymn |
| 305–306 | poem of Pentaur | Lushington |
| 309–312 | Ptah-Tatunen to Ramzes II, Abu-Simbel | Naville |
| 324 | hymn to Meneptah | Goodwin |
| 343–347 | teaching of Ptah-hotep | Virey |
| 356–358 | love songs | W. Max Müller, in verse |

So these passages are Polish translations of translations, and several are shortened. A quote from one of them says whose version it is.

## The quality of the text, for writers of pages

- Good on pages of plain print. Weak in the small print of the translations, in captions and near pictures: single letters fall out ("s ę", "je.-i"), "tern" stands for "tem", "Ea" for "Ra" (twelve times), "Ka" for "Ra" (twice), "MaatL" for "Maat" with a note number.
- Captions under the pictures are set in fancy letters and mostly unreadable ("^erus prowadzi zmarłego pisarza yCni").
- Some printed page numbers are misread; the address does not depend on them.
- The spelling is that of 1901 ("Egipcyanie", "dynastya", "tłómaczyć", "źe"); a quote on the site is given in modern spelling and proofread against the image.
