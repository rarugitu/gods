# `iliada`: sample check

Homer, *Iliada*, the Polish translation of F. K. Dmochowski, printing of 1800–01 (volumes `iliada-1` and `iliada-2`; `iliada-3` holds no text of the poem). Checked on 2026-12-23.

The check was first written down in [`sources/PASSAGES.md`](../../PASSAGES.md), section "Sample check", when the Polona volumes were indexed. The table below is that record, row for row; it is kept here so that every `confirmed` scheme has its check on file in this folder, where `passages.ts verify` looks for it.

## Scheme

Book and line of Dmochowski's Polish: `1.22–47`. What the pages show is in `sources/PASSAGES.md`, "What the Polish editions showed".

## Samples

Method: `node tools/sources/passages.ts sample <source>` with the default seed 20261223 and ten samples; the image of each resolved scan page was fetched from Polona and looked at; the verdict is "right" when the cited line or page is on that image where the index says. For a line, the sample names the line of stored text that the address should be and its place on the page; that line was found at that place on the image, and where the page prints a number near it, the number agreed. All 40 samples were right. Later fixes to the build changed four indexes (`iliada-1`, `iliada-2`, `eneida`, `przemiany-1`) on pages that were not sampled; the draw was repeated after the last build and gives the same 40 lines, with the same page and the same place on the page for each.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.567 | iliada-1 | 46 | 25 | right | head "w. 566"; first line of the page |
| 19.225 | iliada-2 | 206 | 199 | right | head "w. 204"; 21st line |
| 10.61 | iliada-1 | 274 | 253 | right | head "w. 48"; 13th line |
| 14.246 | iliada-2 | 55 | 48 | right | head "w. 230"; 16th line |
| 12.208 | iliada-1 | 342 | 321 | right | head "w. 204"; 4th line |
| 13.8 | iliada-2 | 10 | – | right | first page of book 13, no printed number; 8th line |
| 7.442 | iliada-1 | 211 | 190 | right | head "w. 438"; 4th line |
| 24.635 | iliada-2 | 352 | 345 | right | head "w. 620"; 15th line |
| 5.4 | iliada-1 | 132 | 111 | right | first page of book 5; the number 111 follows from the sequence and is not printed; 4th line |
| 20.344 | iliada-2 | 231 | 224 | right | head "w. 334"; 10th line |

10 of 10 right. No sample fell on an estimated page.
