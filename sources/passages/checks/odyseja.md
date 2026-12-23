# `odyseja`: sample check

Homer, *Odyseja*, the Polish translation of L. Siemieński, printing of 1873 (volume `odyseja`). Checked on 2026-12-23.

The check was first written down in [`sources/PASSAGES.md`](../../PASSAGES.md), section "Sample check", when the Polona volumes were indexed. The table below is that record, row for row; it is kept here so that every `confirmed` scheme has its check on file in this folder, where `passages.ts verify` looks for it.

## Scheme

Book (pieśń) and printed page: `11 p. 284`. What the pages show is in `sources/PASSAGES.md`, "What the Polish editions showed".

## Samples

Method: `node tools/sources/passages.ts sample <source>` with the default seed 20261223 and ten samples; the image of each resolved scan page was fetched from Polona and looked at; the verdict is "right" when the cited line or page is on that image where the index says. For a line, the sample names the line of stored text that the address should be and its place on the page; that line was found at that place on the image, and where the page prints a number near it, the number agreed. All 40 samples were right. Later fixes to the build changed four indexes (`iliada-1`, `iliada-2`, `eneida`, `przemiany-1`) on pages that were not sampled; the draw was repeated after the last build and gives the same 40 lines, with the same page and the same place on the page for each.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 2 p. 85 | odyseja | 94 | 85 | right | head "PIEŚŃ DRUGA. 85" |
| 15 p. 375 | odyseja | 388 | 375 | right | head "PIEŚŃ PIĘTNASTA. 375" |
| 20 p. 481 | odyseja | 494 | 481 | right | head "PIEŚŃ DWUDZIESTA. 481" |
| 4 p. 126 | odyseja | 135 | 126 | right | left-hand page, head "126 ODYSSEJA."; the book follows from the half titles around it |
| 24 p. 564 | odyseja | 577 | 564 | right | the number cannot be made out on this page; the facing scan page 578 shows 565 and scan page 584 shows 571 |
| 1 p. 49 | odyseja | 56 | 49 | right | first page of book 1, unnumbered: "Muzo! męża wyśpiewaj…" |
| 16 p. 407 | odyseja | 420 | 407 | right | head "PIEŚŃ SZESNASTA. 407" |
| 22 p. 532 | odyseja | 545 | 532 | right | left-hand page, head "532 ODYSSEJA." |
| 10 p. 251 | odyseja | 264 | 251 | right | first page of book 10, unnumbered: "EOL — LESTRYGONY — KIRKA" |
| 13 p. 334 | odyseja | 347 | 334 | right | left-hand page, head "334 ODYSSEJA." |

10 of 10 right. No sample fell on an estimated page.
