# `diodorus`: sample check

*The Historical Library of Diodorus the Sicilian*, translated by G. Booth, London 1814, volume 1 (`diodorus-1`): book 1. Checked on 2026-12-25.

## Scheme

Book and printed page: `1 p. 20`. Set to `confirmed` in `schemes.json` on 2026-12-25.

What this check changed there: `cited`, `numbering` and `basis` are filled in, `toConfirm` is gone. The work id, the names and the levels are as they were.

What the volume shows:

- Booth divides the book into chapters of his own ("CHAP. I." to "CHAP. VII."), each with a summary in italics at its head, and prints no other numbers. The chapters and sections by which Diodorus is cited elsewhere are not in the book, so the printed page is the address.
- Book 1 stands on scan pages 18–100, printed 15–98. The first page has the title and no number.
- The head of a right-hand page names the chapter ("Chap. IV. DIODORUS SICULUS. 55"), that of a left-hand page the book ("78 DIODORUS SICULUS. Book I.").

## Printed page 71 is missing

**Printed page 71 is not in the scan.** Scan page 73 prints 70 and scan page 74 prints 72. Page 70 ends in the reign of Psammeticus, "For the former kings allowed no strangers to come into Egypt, and if any did arrive,"; page 72 opens with "CHAP. VI. The Customs of the Egyptians". The lost page is the end of chapter V. A page writer must not cite it: `resolve diodorus "1 p. 71"` answers "not found", and the title of the part in the index says that the page is missing. A sentence that runs over the foot of page 70 cannot be quoted to its end.

## The printed numbers of the stored text are wrong on 46 pages

On scan pages 28–73 the labels of the scan library, which stand in the page markers of the stored text, are one too high (26–71): the pages print 25–70. The missing leaf makes the labels right again from scan page 74 on. An override corrects the index.

| Scan page | 27 | 28 | 29 | 40 | 51 | 62 | 72 | 73 | 74 | 75 | 76 | 77 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Label | 24 | 26 | 27 | 38 | 49 | 60 | 70 | 71 | 72 | 73 | 74 | 75 |
| Printed (seen on the image) | 24 | 25 | 26 | 37 | 48 | 59 | 69 | 70 | 72 | 73 | 74 | 75 |

**The name search (`find.ts`) and `names.ts` print the label, not the printed page.** For scan pages 28–73 the page to cite is one less than the "printed" number they show. `passages.ts resolve` and `page` give the right one.

## How the volume is indexed

Built from the stored text: layout `norse-pieces`, numbering `norse-printed-page`. Nothing is estimated or counted. Booth's notes at the foot of the pages are a part of their own.

### Overrides

- Scan pages 28–73 are printed 25–70 (above).
- Scan pages 6–16 are roman iii–xiii (images of 7, 11, 14 and 16 print iv, viii, xi and xiii); the labels say 3–13 in arabic.
- Scan pages 4, 5 and 17 (title page, its back, a blank page) carry no number.

What else the volume holds: Booth's "To the Reader" (6–9, notes); the preface of Diodorus (10–16, kind `other`: it stands before the book and outside its pages, so it has no address); books 2 and following (101–680, not a listed source).

## Samples

`node tools/sources/passages.ts sample diodorus --seed 20261223`, ten samples, drawn after the numbers were corrected. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640 asked for) and looked at. "Right" means: the page prints the number of the address and belongs to book 1.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 1 p. 93 | diodorus-1 | 95 | 93 | right | head "Chap. VII. DIODORUS SICULUS. 93"; Mnevis and the laws received from Mercury |
| 1 p. 55 | diodorus-1 | 58 | 55 | right | head "Chap. IV. … 55"; the label says 56; the tomb of Osymandyas, Memphis |
| 1 p. 25 | diodorus-1 | 28 | 25 | right | head "Chap. II. … 25"; the label says 26; the first page of the shifted stretch |
| 1 p. 53 | diodorus-1 | 56 | 53 | right | head "Chap. IV. … 53"; the label says 54; "I am Osymandyas, king of kings" |
| 1 p. 15 | diodorus-1 | 18 | 15 | right | title "BOOK I. CHAP. I.", no number; the next page prints 16 |
| 1 p. 91 | diodorus-1 | 93 | 91 | right | head "Chap. VII. … 91"; the embalming |
| 1 p. 78 | diodorus-1 | 80 | 78 | right | head "78 DIODORUS SICULUS. Book I."; the picture of truth on the president's chain |
| 1 p. 16 | diodorus-1 | 19 | 16 | right | head "16 DIODORUS SICULUS. Book I." |
| 1 p. 69 | diodorus-1 | 72 | 69 | right | head "Chap. V. … 69"; the label says 70 |
| 1 p. 79 | diodorus-1 | 81 | 79 | right | head "Chap. VI. … 79"; the laws |

10 of 10 right.

## For the next person

- **The recognised text is poor**, worst in the summaries of the chapters, in the notes and on printed pages 15 to 23: "Japiter and Jano were bora five gods^ one npon every day". The page images are clear. Every quote is read on the image.
- Names are misread too; the name map (`sources/names/diodorus.json`) says which forms the search cannot find.
