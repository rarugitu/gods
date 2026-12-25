# `book-of-the-dead`: sample check

E. A. Wallis Budge, *The Book of the Dead*, three volumes, 1901 (volumes `book-of-the-dead-1`, `book-of-the-dead-2`, `book-of-the-dead-3`). Checked on 2026-12-25.

## Scheme

Chapter and printed page: `chapters 125 p. 360`. The texts outside the numbered chapters: `other-texts p. 4`. Set to `confirmed` in `schemes.json` on 2026-12-25.

**The works of the source changed.** The provisional entry had one work, `book-of-the-dead`, with the printed page alone. Now there are two works: `chapters` (levels: chapter, printed page) and `other-texts` (level: printed page). `content/data/sources.yaml` has to list the same two.

- **The printed pages run on through the three volumes:** volume 1 has 3–222, volume 2 has 225–526, volume 3 has 529–702. The page alone names the volume, so the address has none.
- The chapters are numbered 1–190 through the three volumes: 1–64 in volume 1, 65–159 in volume 2, 160–190 in volume 3. Each has a heading, "CHAPTER CXXV."; short chapters share a page, so a page can belong to two chapters or more.
- **The first page of every chapter agrees with the printed lists of contents** (scan pages 21–27 of volume 1, 13–20 of volume 2, 13–15 of volume 3), read on the page images because the stored text loses many of the numbers. Two entries differ by design: chapter 17 is given from p. 90, where its first heading and its vignettes stand (the contents give p. 92, where the text opens), and the contents print "CXLVII" by mistake for CLXVII (p. 546).
- Versions of one chapter share its number: 1 and 1B, 29A to 29C, 30, 30A and 30B, 38A and B, 47 (two), 50A and B, 63A and B, 64 (two), 65A and B, 81A and B, 127A and B, 136A and B, 137A and B, 151A and B, 153A and B.
- Two chapters under one heading can both be cited: 96 and 97 (pp. 292–294), 100 and 129 (pp. 302–304), 123 or 139 (pp. 351–352), 141 and 142 (pp. 428–438). Chapters that only refer to another one ("See Chapter X.") are in the index with the page of that line: 48, 49, 73, 107, 111, 120, 121, 129, 139.
- `other-texts` holds what is printed outside the numbered chapters: the hymns to Ra and to Osiris (pp. 3–20) and the judgment scene (pp. 21–35) before chapter 1; after chapter 190 the Book of the Dead of Nesi-Khonsu (pp. 645–656), the Book of Breathings (pp. 657–664) and a Book of the Dead of the Roman period (pp. 665–666).
- Budge's footnotes stand at the foot of the text pages. They can be cited as `edition-notes`, and so can the preface, the introduction (volume 1, roman pages) and the index (volume 3, pp. 667–702).

## How the volumes are indexed

Built from the stored text: layout `norse-pieces` (every chapter is named in the profile), numbering `norse-printed-page`, both existing modes. The second chapter of a joint heading is a piece of its own with the same pages, in a second block. The scan page is the printed page plus 108 in volume 1, minus 204 in volume 2 and minus 512 in volume 3.

Overrides, each seen on the page image: the first text page of each volume prints no number (pp. 3, 225, 529); the publisher's catalogue at the end of each volume prints none either, though the scan library numbered it on.

## Samples

`node tools/sources/passages.ts sample book-of-the-dead --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640) and looked at. "Right" means: the image shows the printed page of the address, and the page belongs to the chapter of the address (its head names the chapter, or the text continues the chapter whose heading stands on the scan page named in the note).

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| chapters 3 p. 51 | book-of-the-dead-1 | 159 | 51 | right | head "… 51"; the last six lines of chapter 3 (heading on scan page 158), then the heading "CHAPTER IV." |
| chapters 119 p. 348 | book-of-the-dead-2 | 144 | 348 | right | head "348 … [Chap. cxix."; the chapter of knowing the name of Osiris (heading on scan page 143) |
| chapters 186 p. 633 | book-of-the-dead-3 | 121 | 633 | right | head "Chap. clxxxvi.] … 633"; heading "CHAPTER CLXXXVI.", the hymn to Hathor |
| chapters 8 p. 56 | book-of-the-dead-1 | 164 | 56 | right | head "56 … [Ch. viii."; heading "CHAPTER VIII." |
| chapters 156 p. 522 | book-of-the-dead-2 | 318 | 522 | right | head "522 … [Chap. clvi. 1."; the end of chapter 155, then the heading "CHAPTER CLVI." |
| chapters 161 p. 531 | book-of-the-dead-3 | 19 | 531 | right | head "Chap. clxi. 3] … 531" (stored as "jou"); heading "CHAPTER CLXI." |
| chapters 40 p. 172 | book-of-the-dead-1 | 280 | 172 | right | head "172 … [Chap. xl. 3"; the last page of chapter 40 (heading on scan page 278) |
| chapters 149 p. 495 | book-of-the-dead-2 | 291 | 495 | right | head "Chap. cxlix. THE TWELFTH AAT 495"; chapter 149 (heading on scan page 281) |
| chapters 173 p. 588 | book-of-the-dead-3 | 76 | 588 | right | head "588 … [Chap. clxxiii."; heading "CHAPTER CLXXIII." |
| chapters 37 p. 163 | book-of-the-dead-1 | 271 | 163 | right | head "Chap. xxxvii.] … 163"; heading "CHAPTER XXXVII." |

10 of 10 right.

## What the next person should know

- **"Osiris" is often the dead person.** Budge prints "the Osiris Nu", "Osiris Ani", "Osiris Auf-ankh": the owner of the papyrus, made one with the god. Read the line before you give a statement to the god.
- The stored text drops most marks over letters: the book prints Rā, Åmen, Maāt, Ȧnnu. Look at the page image before you quote a name with its marks.
- Every line of a speech opens with a quotation mark, so the stored text has stray marks at the line starts, and "O" after such a mark is read as "Q" ("QOsiris").
- Numbers in brackets inside the text, "(12)", are the lines of the papyrus. They are not part of the address.
- The vignettes are described by Budge ("Vignette: …"); the description is his, not the papyrus's.
- Printed p. 38 of volume 1 (scan page 146) is a picture of the funeral procession printed sideways; its stored text is noise. No address leads there.
- The heading on scan page 91 of volume 3 (p. 603) is CLXXVIII; the stored text misreads it as CLXXVII.
