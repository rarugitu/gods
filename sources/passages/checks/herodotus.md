# `herodotus`: sample check

*The History of Herodotus*, translated by G. C. Macaulay, 1890, volume 1 (`herodotus-1`): book 2. Checked on 2026-12-25.

## Scheme

Book and chapter: `2.42`. Set to `confirmed` in `schemes.json` on 2026-12-25.

What this check changed there: `cited`, `numbering` and `basis` are filled in, `toConfirm` is gone. The work id, the names and the levels are as they were.

What the volume shows:

- Book 2 stands on scan pages 129–215 (printed 115–201) and has 182 chapters. The head of a left-hand page is "HERODOTUS", of a right-hand page "BOOK II".
- The number of a chapter is printed in heavier arabic numerals in the running text, at the start of a paragraph or inside one. It can stand inside a sentence: "Now Bubastis in the Hellenic tongue is Artemis, 138, and her temple is ordered thus" (scan page 194).
- Chapter 121 is divided by letters, "(a)", "(b)" and so on. They are not part of an address.
- Short summaries stand in the outer margin, some with dates.
- The small raised numbers lead to Macaulay's notes to the book, which follow it on scan pages 216–222 (printed 202–208, "Notes to Book II"). They are cited as `edition-notes` by printed page.
- Book 1 with its notes (15–128) and books 3 and 4 with theirs (223–392) are no listed source and resolve to nothing.

## How the volume is indexed

Built from the stored text: layout `norse-pieces` with the new numbering `chapters-in-text` (described at the top of `tools/lib/passages-modes/numbering-chapters-in-text.ts`).

- 179 of the 182 numbers were read in the text, one after the other. 165 was lost, but it can only stand on scan page 208, between 164 and 166; the image shows it there. 113 and 174 were misread and are set by overrides.
- Two pages open no chapter and carry on chapter 121: scan pages 184 and 185 (looked at: the story of the thieves, parts (b) to (e)).
- Nothing is estimated. Printed numbers come from the labels of the scan library and agree with the running heads (scan page = printed page + 14).

### Overrides

- Scan page 178: chapters 112 and 113 open on it (the stored text has "113# ^nd the priests").
- Scan page 212: chapters 174 and 175 open on it (the stored text has "174»").

## Samples

`node tools/sources/passages.ts sample herodotus --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640 asked for) and looked at. "Right" means: the page prints the printed number the index gives, and the number of the chapter stands on it.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 2.169 | herodotus-1 | 209 | 195 | right | "169. So when Apries leading his foreign mercenaries"; 167 and 168 on the same page |
| 2.96 | herodotus-1 | 171 | 157 | right | "96. Their boats with which they carry cargoes"; 95 above it |
| 2.26 | herodotus-1 | 140 | 126 | right | "26. He also is the cause in my opinion": the number ends a line inside a paragraph |
| 2.90 | herodotus-1 | 168 | 154 | right | "90. Whenever any one, either of the Egyptians themselves or of strangers", inside a line |
| 2.91 | herodotus-1 | 168 | 154 | right | "91. Hellenic usages they will by no means follow" |
| 2.1 | herodotus-1 | 129 | 115 | right | first page, heading "BOOK II", no page number printed; "1. When Cyrus had brought his life to an end" |
| 2.162 | herodotus-1 | 207 | 193 | right | "162. Hearing this Apries sent to them Amasis"; 161 above it |
| 2.138 | herodotus-1 | 194 | 180 | right | "is Artemis, 138, and her temple is ordered thus"; 137 above it |
| 2.2 | herodotus-1 | 129 | 115 | right | "2. Now the Egyptians, before the time when Psammetichos"; same page as 2.1 |
| 2.121 | herodotus-1 | 183 | 169 | right | "121. After Proteus, they told me, Rhampsinitos"; the chapter runs on to scan page 186 |

10 of 10 right.

## For the next person

- **The marginal summaries are mixed into the lines of the stored text**, and the lines beside them are the worst of the volume: "sa<J5fd to ^e jsis js m tne form 0f a woman with cow's horns" is "sacred to Isis; for the figure of Isis is in the form of a woman with cow's horns" (scan page 148). Pages without a summary are good. Read a quote on the image.
- The number of a chapter that opens near the foot of a page stands there only with its first lines; most of the text is on the next page.
