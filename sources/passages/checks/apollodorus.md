# `apollodorus`: sample check

Apollodorus, *The Library*, with an English translation by Sir James George Frazer, in two volumes, Loeb Classical Library, 1921 (volumes `apollodorus-1` and `apollodorus-2`). Checked on 2026-12-23.

## Scheme

Two works. `library`: book, chapter and section, `library 1.6.1–3`. `epitome`: chapter and section, `epitome 1.5`. No work id or name was changed.

- **The Library has three books**: book 1 with chapters 1–9, book 2 with chapters 1–8, book 3 with chapters 1–16. Volume 1 ends inside book 3, after chapter 9 (last head "THE LIBRARY, III. ix. 2"); volume 2 opens "BOOK III.—continued" with chapter X.
- **The Epitome follows book 3 in volume 2** (scan pages 140–319) under its own title, "Epitome of The Library of Apollodorus, compounded of the Vatican Epitome and the Sabbaitic fragments". It has no books: chapters I to VII, each with its own sections; the last head is "EPITOME, vii. 40". The Greek pages carry the letters E and S in the margin beside the section numbers.
- Last section of each chapter, as the heads of the English pages give them. Book 1: 7, 6, 6, 5, 3, 3, 7, 6, 28. Book 2: 5, 2, 2, 12, 12, 4, 8, 5. Book 3: 4, 2, 1, 4, 9, 8, 7, 2, 2, 8, 2, 7, 8, 8, 8, 2. Epitome: 24, 15, 34, 7, 23, 29, 40.
- **Where the numbers stand.** The Greek is on the left-hand page (even scan page, head "APOLLODORUS"), the English on the right (odd scan page). The head of an English page gives book, chapter and sections of the page: "THE LIBRARY, I. viii. 3-5", "THE LIBRARY, III. i. 4-ii. 1", "EPITOME, v. 23-vi. 3". A chapter opens a paragraph with its numeral in capitals, in the Greek and in the English ("II. But Catreus, son of Minos"). **The section numbers stand only in the margin of the Greek page**, beside the line in which the section begins; the English has no section numbers.
- **How exact an address is.** On the English side an address is exact to the page: the head says which sections the page holds, and the section itself is found by reading, or by the Greek page beside it. On the Greek side it is exact to the section in the margin.
- **Epitome 6.15a, 6.15b, 6.15c.** Chapter 6 of the Epitome has three lettered sections after 15 (heads "EPITOME, vi. 15-15b", "vi. 15b-15c", "vi. 15c-16", scan pages 271–275). Since 2026-12-24 each has an address of its own (`epitome 6.15a`, `6.15b`, `6.15c`; the letters were read on the page images). `epitome 6.15` still means the section with all its parts, as before, and resolves to four pairs of pages (scan pages 268–275).
- **Frazer's notes** stand at the foot of nearly every page of both sides and often take more than half of it; they run on from page to page. They are cited as `edition-notes` by printed page (`page apollodorus-1 129` gives both the passage and "edition-notes apollodorus-1 p. 65"). Under the Greek there is also a short band of critical notes.

## How the volumes are indexed

Layout `latin-loeb-prose` (written for `livy-1`, used unchanged): chapters are counted from the numerals that open paragraphs of the English pages, sections are read from the running heads; a Greek page takes the range of the English page it faces.

- `apollodorus-1`: book 1 on scan pages 66–191, book 2 on 194–359, book 3 (chapters 1–9) on 362–469. Scan pages 136 and 137 are not in the stored volume; nothing is lost (printed page 71 is scan page 135, printed 72 is 138), but the build wants one run of pages, so book 1 is two parts (`book-1` to scan page 135, `book-1-b` from 138). `library 1.8.5` is on both.
- `apollodorus-2`: book 3 (chapters 10–16) on scan pages 14–137, the Epitome on 140–319.
- The recognition often misreads the small numerals of a head. 40 overrides in volume 1 and 15 in volume 2 set the range of a page; for every one the head was looked at on the page image. They are: the first page of each book and of the Epitome (no running head; the page, the Greek page beside it and the next head were looked at), the page after the gap, the heads the build reported as misread or doubtful, and the three pages with lettered sections.
- **The English side has nothing estimated or counted.** **Every Greek page is `estimated`, off by at most one section**: the build does not read the margin numbers, and a section could begin on the last line of a Greek page and on the next English page. On the fourteen pairs looked at (the ten samples and the first pages of books 1, 2 and 3 and of the Epitome) the Greek page began and ended with the same words as the English page, and its margin numbers agreed with the head.
- Front matter of volume 1 is numbered in roman numerals at the foot (set by an override: scan page 13 is ix, 63 is lix; seven pages looked at). Parts: errata (p. viii), introduction (ix–xliii), summary (xlv–lviii), symbols used in the critical notes (lix). Volume 2: contents, then after the text an appendix of thirteen essays by Frazer (printed 311–455) and the index (457–546).

## Samples

`node tools/sources/passages.ts sample apollodorus --seed 20261223`, ten samples. For each, the Greek page and the English page were looked at together (width 640, the part of both pages above the notes).

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| library 1.8.2 | apollodorus-1 | 129 | 65 | right | head "THE LIBRARY, I. viii. 1-2"; Greek margin: 2 at the birth of Meleager, English "Althaea had also a son Meleager" |
| epitome 5.5 | apollodorus-2 | 227 | 215 | right | head "EPITOME, v. 3-5"; Greek margin: 4, then 5 in the last line; English ends "The death" |
| library 3.2.1 | apollodorus-1 | 373 | 307 | right | head "THE LIBRARY, III. i. 4-ii. 1"; "II. But Catreus, son of Minos" opens on both pages |
| library 3.12.7 | apollodorus-2 | 69 | 57 | right | head "THE LIBRARY, III. xii. 6-7"; Greek margin: 7 in the last line, English ends "And Telamon" |
| library 2.5.9 | apollodorus-1 | 269 | 203 | right | head "THE LIBRARY, II. v. 8-9"; Greek margin: 9 at "The ninth labour" |
| library 3.10.1 | apollodorus-2 | 15 | 3 | right | "BOOK III.—continued", "X. Atlas and Pleione" on both pages; no running head; next head "III. x. 1-2" |
| library 1.9.26 | apollodorus-1 | 183 | 117 | right | head "THE LIBRARY, I. ix. 25-26"; Greek margin: 26 at "Sailing by night" |
| epitome 6.16 | apollodorus-2 | 275 | 263 | right | head "EPITOME, vi. 15c-16"; Greek margin: E 16 at "Demophon with a few ships" |
| library 1.8.5 | apollodorus-1 | 135 | 71 | right | head "THE LIBRARY, I. viii. 3-5"; Greek margin: 4 and 5; the section runs on to scan page 139 (head "I. viii. 5-6") |
| epitome 6.3 | apollodorus-2 | 255 | 243 | right | head "EPITOME, v. 23-vi. 3"; "VI." opens on both pages, Greek margin: 2 and 3 |

Ten of ten right. The ten Greek pages are also the spot check of the estimated side: none was off.

Also tried: `library 3.9.2–3.10.1` resolves across the two volumes (scan pages 465–469 of volume 1, 15–17 of volume 2); `page apollodorus-1 20` gives "edition-notes apollodorus-1 p. xvi"; `page apollodorus-2 400` gives the appendix, p. 388.

## What the writers should know

- Errata (volume 1, p. viii, looked at): volume 1, p. 73, for "Thestius" read "Agrius"; volume 2, p. 54, for "later version" read "earlier version".
- The summary in volume 1 (pp. xlv–lviii) lists the contents of the Library and the Epitome.
- The Greek of both volumes was recognised as Greek letters with many faults; a quote of the original must be checked against the page image.
- Frazer's translation uses Latin forms of some names (Hercules, Ulysses, Pluto, Proserpine in the notes), as seen on the sample pages.

## Not checked

- The heads that the build read without complaint were not looked at one by one (about 300); a misread that still fits its neighbours would not be noticed. The numerals of the chapters are not read from the heads at all: a chapter is counted when its numeral opens a paragraph, and the build reports a page whose head does not fit the count (all such pages have an override now).
- The printed numbers of the appendix and the index come from the recognised page numbers, not from images.
