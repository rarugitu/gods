# `eneida`: sample check

Virgil, *Eneida*, the Polish translation of F. K. Dmochowski and W. Jakubowski, printing of 1809 (volume `eneida`). Checked on 2026-12-23.

The check was first written down in [`sources/PASSAGES.md`](../../PASSAGES.md), section "Sample check", when the Polona volumes were indexed. The table below is that record, row for row; it is kept here so that every `confirmed` scheme has its check on file in this folder, where `passages.ts verify` looks for it.

## Scheme

Book and line of the Polish: `1.90–94`. What the pages show is in `sources/PASSAGES.md`, "What the Polish editions showed".

## Samples

Method: `node tools/sources/passages.ts sample <source>` with the default seed 20261223 and ten samples; the image of each resolved scan page was fetched from Polona and looked at; the verdict is "right" when the cited line or page is on that image where the index says. For a line, the sample names the line of stored text that the address should be and its place on the page; that line was found at that place on the image, and where the page prints a number near it, the number agreed. All 40 samples were right. Later fixes to the build changed four indexes (`iliada-1`, `iliada-2`, `eneida`, `przemiany-1`) on pages that were not sampled; the draw was repeated after the last build and gives the same 40 lines, with the same page and the same place on the page for each.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.739 | eneida | 65 | 30 | right | first line of the page; 740 printed on the next line |
| 8.379 | eneida | 283 | 248 | right | 380 printed on the next line |
| 10.111 | eneida | 337 | 302 | right | the line after the one marked 110; Jakubowski's book |
| 3.348 | eneida | 114 | 79 | right | 16th line of a page that opens with 333 |
| 12.440 | eneida | 424 | 389 | right | 440 printed on that line; Jakubowski's book |
| 2.8 | eneida | 68 | 33 | right | first page of book 2; 8th line |
| 7.779 | eneida | 265 | 230 | right | 4th line of a page that opens with 776 |
| 11.711 | eneida | 397 | 362 | right | 15th line of a page that opens with 697; Jakubowski's book |
| 5.4 | eneida | 161 | 126 | right | first page of book 5; 4th line |
| 6.627 | eneida | 221 | 186 | right | 10th line of a page that opens with 618 |

10 of 10 right. No sample fell on an estimated page.
