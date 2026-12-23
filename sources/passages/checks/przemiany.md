# `przemiany`: sample check

Ovid, *Przemiany*, the Polish translation of B. Kiciński, printing of 1825–26 (volumes `przemiany-1`, `przemiany-2`, `przemiany-3`). Checked on 2026-12-23.

The check was first written down in [`sources/PASSAGES.md`](../../PASSAGES.md), section "Sample check", when the Polona volumes were indexed. The table below is that record, row for row; it is kept here so that every `confirmed` scheme has its check on file in this folder, where `passages.ts verify` looks for it.

## Scheme

Book and line of Kiciński's Polish: `1.105–112`. The Latin pages have their own count and are cited as `originals`. What the pages show is in `sources/PASSAGES.md`, "What the Polish editions showed".

## Samples

Method: `node tools/sources/passages.ts sample <source>` with the default seed 20261223 and ten samples; the image of each resolved scan page was fetched from Polona and looked at; the verdict is "right" when the cited line or page is on that image where the index says. For a line, the sample names the line of stored text that the address should be and its place on the page; that line was found at that place on the image, and where the page prints a number near it, the number agreed. All 40 samples were right. Later fixes to the build changed four indexes (`iliada-1`, `iliada-2`, `eneida`, `przemiany-1`) on pages that were not sampled; the draw was repeated after the last build and gives the same 40 lines, with the same page and the same place on the page for each.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1.729 | przemiany-1 | 104 | 53 | right | first line of the page; 730 on the next line |
| 8.459 | przemiany-2 | 188 | 181 | right | 23rd line of a page that opens with 437 |
| 14.91 | przemiany-3 | 230 | 219 | right | 15th line of a page that opens with 77 |
| 2.420 | przemiany-1 | 158 | 107 | right | 420 printed on that line |
| 10.342 | przemiany-2 | 340 | 333 | right | 4th line of a page that opens with 339 |
| 11.7 | przemiany-3 | 14 | 3 | right | first page of book 11; the number 3 follows from the sequence; 7th line |
| 4.734 | przemiany-1 | 330 | 279 | right | 4th line of a page that opens with 731 |
| 9.631 | przemiany-2 | 278 | 271 | right | 17th line of a page that opens with 615 |
| 13.3 | przemiany-3 | 138 | 127 | right | first page of book 13; the number 127 follows from the sequence; 3rd line |
| 5.448 | przemiany-1 | 388 | 337 | right | 12th line of a page that opens with 437 |

10 of 10 right. No sample fell on an estimated page.
