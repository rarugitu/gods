# `breasted`: sample check

J. H. Breasted, *Development of Religion and Thought in Ancient Egypt*, New York 1912 (volume `breasted`). Checked on 2026-12-25.

## Scheme

Printed page: `p. 30`, printed "Development of Religion and Thought in Ancient Egypt, p. 30" and "… s. 30". Set to `confirmed` in `schemes.json` on 2026-12-25: `cited`, `numbering` and `basis` filled in, `toConfirm` removed. No work id, name or example was changed.

- One volume, one count of pages; the ten lectures are named parts of the index, so `passages.ts page` says which one a page belongs to.

## How the volume is indexed

Built from the stored text: layout `norse-pieces` (each lecture is a piece), numbering `numbered-page` (new, `tools/lib/passages-modes/numbering-numbered-page.ts`; page 269 holds only a table printed sideways, and the older modes would leave it without an address). No overrides.

- Printed numbers: one run, 3–379 on scan pages 27–403; the scan page is the printed page plus 24 everywhere. The lectures take pp. 3–370, the index pp. 371–379.
- The first page of a lecture has its number at the foot.
- The list of contents gives Lecture II the page 48; it opens on p. 49 (scan page 73). Page 48 (scan page 72, image seen) is the short last page of Lecture I.
- Preface, epitome, contents, chronology, corrigenda and index are `notes` parts and are cited as `edition-notes`.

## Samples

`node tools/sources/passages.ts sample breasted --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640) and looked at. "Right" means: the image shows the printed page number of the address, and the page belongs to the lecture the index names.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| p. 46 | breasted | 70 | 46 | right | head "46 RELIGION AND THOUGHT IN ANCIENT EGYPT"; the end of the Memphite text on Ptah |
| p. 227 | breasted | 251 | 227 | right | head "SOCIAL FORCES AND RELIGION 227"; the Wisdom of Ptahhotep |
| p. 316 | breasted | 340 | 316 | right | head "316 …"; a hymn to the Sun-god in verse |
| p. 58 | breasted | 82 | 58 | right | head "58 …"; the priest calls on the dead to rise |
| p. 356 | breasted | 380 | 356 | right | head "356 …"; Amon, "who cometh to the silent" |
| p. 70 | breasted | 94 | 70 | right | "LECTURE III", number at the foot |
| p. 195 | breasted | 219 | 195 | right | head "EMERGENCE OF THE MORAL SENSE 195"; "Death a glad release" |
| p. 298 | breasted | 322 | 298 | right | head "298 …"; the heart as "the god that is in thee" |
| p. 118 | breasted | 142 | 118 | right | "LECTURE IV", number at the foot |
| p. 157 | breasted | 181 | 157 | right | head "THE OSIRIANIZATION OF THE HEREAFTER 157"; the four Horuses and the four genii |

10 of 10 right.

Also looked at: scan pages 27 (p. 3), 72 (p. 48) and 293 (p. 269, the table).

## Build

`node tools/sources/passages.ts build breasted` wrote the index on 2026-12-25; `verify` rebuilds it unchanged.

## What the next person should know

- **The corrigenda (scan page 25) change three pages**: p. 345, last line of the footnote, "Tutenkhamon" for "Ikhnaton"; p. 363, line 21, "twenty-eighth century" for "twenty-fifth century"; p. 366, line 8, "still undergoing further redaction" for "which now received its last redaction". Whoever cites these pages uses the corrected words.
- The recognition is good. Footnote numbers are often lost or stand inside a word, and the notes follow the text of the page without a mark.
- Breasted writes Re, Atum, Khepri, Geb, Amon, Mat; Maat is mostly only "Truth", "Righteousness" or "Justice", and "Truth, daughter of Re".
- Half brackets stand round single words of a translation; the recognition turns them into letters and figures ("rwith1" on p. 316, "rbandages,1" on p. 58). Look at the image before quoting.
- Quotations from the Pyramid Texts carry their number in a footnote ("Pyr. § 956", "Ut. 467").
