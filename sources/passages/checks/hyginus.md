# `hyginus`: sample check

Hyginus, *Fabulae*, edited by M. Schmidt, Jena 1872, Latin (volume `hyginus`). Checked on 2026-12-23.

## Scheme

Number of the fable and printed page: `fabulae 139 p. 17`. The genealogies that open the book: `genealogies p. 11`. Set to `confirmed` in `schemes.json` on 2026-12-23.

**The works of the source changed.** Before: one work, address `2` (the fable alone). Now two works: `fabulae` (levels: fable, printed page) and the new `genealogies` (level: printed page; names "Fabulae, the opening genealogies" / "Fabulae, genealogie otwierające"). `content/data/sources.yaml` lists no works for `hyginus`, so `tests/unit/review-data.test.ts` reports the difference until the works are added there.

Why the fable number alone is not enough:

- Schmidt keeps the traditional numbers in the headings ("CXXXIX Curetes") but prints the fables in an order of his own. The text opens with the unnumbered genealogies ("Ex Caligine Chaos …", printed pages 9–12), then CLV–CLXIII, CXXXVIII–CXL, CLXIV–CLXVII, CXLVI–CXLVIII, CXLI, CXLII, CXLIV, CXLIII, CXLV, CXLIX–CLIV, CLXXI–CLXXVII, CLXVIII–CLXX, CLXXVIII, CLXXIX, CLXXXII, CLXXXIII, CLXXX, CLXXXI, CLXXXIV, I–XXVIII, XLIX–LXV, XXIX–XLVIII, LXVI–LXVIII, LXXII, LXIX–LXXI, LXXIII–CXXXVII, CLXXXV–CCVI, CCXIX–CCXXV, CCXXXVIII–CCLXI, CCLXIX–CCLXXVII. The order is in the profile (`order`); it was read from the headings of the stored text, and the build checks that every heading is found in that order.
- A page usually holds two or three fables, so a page cannot be the address either; the two together are exact. A page that holds the end of one fable and the start of the next belongs to both.
- The index of the core allows a single-level number scheme only when a part starts at 1 and the numbers rise page by page (`checkIndex`). With that rule relaxed, the address could be the fable number alone (`139`). That is a change of the core, so it is described here and not made.

What the book shows about the numbers:

- 246 fables have a heading. The numbers 207–218, 226–237 and 262–268 have none: the book prints a line for the lost ones ("CCVII . . . CCXVIII desiderantur", seen on scan page 191; "CCXXVI . . . CCXXXVII (desunt)", stored text of scan page 195; "CCLXII . . . CCLXVIII desunt", seen on scan page 207). An address with one of those numbers is not found.
- Fable 1 is headed in words: "Fabula prima / Themisto" (scan page 100).
- Fable 71 is printed in two places. "LXXI a Septem epigoni id est filii" stands on printed page 78 (scan page 140): that is `fabulae 71`. "LXXI b" is a second version of the fable Polynices, printed in the left column beside LXVIII in the right one, under the heading "LXXI b Polynices LXVIII" (printed page 74, scan page 136): the index has that place as `fabulae 68`.
- On printed page 80 (scan page 142) the numeral LXXVII is printed twice: "LXXVII Leda" and "LXXVII Tyndareus". The second is a misprint for LXXVIII (the next heading is LXXIX Helena; Schmidt's list of the fables has Tyndareus between them). The index has it as `fabulae 78`.
- Numerals are in the additive form of the manuscript ("CLXXIIII", "XXXXII"). Headings between upright bars ("|CXXXIX Curetes|") were supplied by earlier editors, those in square brackets are held to be later additions.
- Each page numbers its lines in the margin (5, 10, 15 …), and Schmidt's own index of names cites page and line ("Mors 9, 3"). The address does not go down to the line.

## How the volume is indexed

Built from the stored text. The fables: layout `headed-pieces` (new, `tools/lib/passages-modes/layout-headed-pieces.ts`), one part for each fable (`fable-139`, "Fabula 139"), with the printed number of each of its pages. The genealogies: layout `norse-pieces` with numbering `printed-page` (existing modes), one part (`genealogies`, scan pages 71–74). Named parts: title page (scan page 7), dedication (9), Schmidt's Latin preface with its tables and the Greek text of Dositheus (11–62, printed VI–LVI on 12–62), "Fabularum Hygini per capita index" (63–68), half title (69), index of names (216–234, printed 154–172).

- Printed numbers: arabic 9–172 on scan pages 71–234, roman on the preface. The first page of the text prints no number; an override gives it 9 (the next page prints 10; the book's index cites it as page 9).
- The recognised text misreads most numerals ("CLXXVin", "GCXXXVIII", "XXm"). The layout reads them with a table of known confusions and then places the headings by their order in the profile; the build report names every heading whose numeral was not in clean capitals (about 100). Five headings could not be read at all and are named in the overrides after a look at the page: 169 (scan page 93), 1 (100), 68 (136), 71 (140), 78 (142).
- A part ends on the page where the next heading stands if text of the fable stands above that heading, otherwise on the page before.
- Nothing is estimated or counted.
- The index was first written by the build code called on the pages with the missing scan page 0 filled in as an empty page (the core refused volumes whose scan pages start at 1). The core does that itself since: `node tools/sources/passages.ts build hyginus`, run again on 2026-12-23, wrote the same file byte for byte, and `verify` rebuilds it unchanged.

## Samples

`node tools/sources/passages.ts sample hyginus --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` and looked at. "Right" means: the page prints that page number, and it holds the heading or the text of that fable.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| fabulae 167 p. 20 | hyginus | 82 | 20 | right | "CLXVII Liber" in the middle of the page, between the end of CLXVI and "\|CXLVI Proserpina\|" |
| fabulae 93 p. 88 | hyginus | 150 | 88 | right | the end of XCII, then "XCIII Cassandra" and "XCIV Anchisa" |
| fabulae 192 p. 122 | hyginus | 184 | 122 | right | "CXCI rex Midas", then "CXCII Hyas" |
| fabulae 171 p. 27 | hyginus | 89 | 27 | right | "CLXXI Althaea" below "\|CLIIII Phaethon. Heliades\|" |
| fabulae 269 p. 145 | hyginus | 207 | 145 | right | "CCLXII . . . CCLXVIII desunt", then "\|CCLXVIIII Qui amplissimi fuerunt\|" and CCLXX |
| fabulae 140 p. 17 | hyginus | 79 | 17 | right | "\|CXXXIX Curetes\|", then "\|CXL Python\|" |
| fabulae 106 p. 97 | hyginus | 159 | 97 | right | the end of CVI Hectoris lytra (its heading is on the page before, seen), then "CVII Armorum iudicium" and "CVIII Equus Troianus" |
| fabulae 247 p. 138 | hyginus | 200 | 138 | right | the last two lines of CCXLVII (Qui a canibus consumpti sunt: "… Euripides tragoediarum scriptor in templo consumptus est") above "CCXLVIII Qui ab apro percussi interierunt"; the heading of CCXLVII is on the page before |
| fabulae 33 p. 66 | hyginus | 128 | 66 | right | "XXXII Megara", "XXXIII Centauri", "XXXIIII Nessus" |
| fabulae 97 p. 91 | hyginus | 153 | 91 | right | the list of the leaders and their ships ("LEITUS … ex Boeotia navibus XII"): the middle page of XCVII "Qui ad Troiam expugnatum ierunt et quot naves", whose heading is on scan page 152 (stored text) |

10 of 10 right.

The draw was made twice. The first index lacked fable 219 (its heading "CCXVIIII Archelaus" follows the single word "desiderantur" without an empty line, and the profile's order did not name it; found while writing this file, not by a sample). After the fix the same seed drew four other places; the table shows the second draw. The first draw's ten were also looked at and were right: `167 p. 20`, `92 p. 87` (scan 149), `191 p. 122` (184), `171 p. 27`, `269 p. 145`, `140 p. 17`, `105 p. 96` (158), `247 p. 138`, `33 p. 66`, `96 p. 89` (151). The build now reports any line that reads like the heading of a piece the profile does not name.

Also looked at: scan page 191 (printed 129: "CCVII . . . CCXVIII desiderantur", then "CCXVIIII Archelaus"), scan pages 71 (first page of the genealogies, no page number, "Mors" in line 3), 75 (printed 13, "|CLV Iovis filii|" and the next two), 93, 100, 136, 140, 142 (the five overrides). Tried and found: `fabulae 71 p. 78` (scan page 140), `fabulae 68 p. 74` (136), `genealogies p. 11` (73).

The line "page opens: …" printed by the `sample` command agrees with the ten page images.

## Notes for the writers

- The text is Latin only. The apparatus at the foot of each page is Schmidt's; on some pages it also prints the Greek of Dositheus with a Latin version in two small columns (seen on scan page 79).
- Schmidt's order follows his view of how the book was first arranged; an entry that cites a fable needs the page from this index, not a guess from the number.
- Words in square brackets inside a fable are held by the editor to be later additions; words between upright bars were supplied.
