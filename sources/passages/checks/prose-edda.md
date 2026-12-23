# `prose-edda`: sample check

*The Younger Edda*, translated by R. B. Anderson, 1880 (volume `prose-edda`). Checked on 2026-12-23.

## Scheme

Part and numbered paragraph: `gylfe 20`. The parts without numbers by printed page: `poetical-diction p. 175`.

What this check changed in `schemes.json` (applied on 2026-12-23; entry `prose-edda`; no work id or name changes):

- `status`: `confirmed`.
- `toConfirm`: emptied. The first and third points are answered below. The second (the Polish names of the parts: the content guide decides) is not a question about addresses; it moves into `cited`.
- `numbering`: add that two paragraphs carry no number in print (see below).
- `basis`: the stored text of the volume, the built index and this check.

What the volume showed:

- The six parts stand in the order of the scheme: Foreword (printed pages 33–48, paragraphs 1–13), The Fooling of Gylfe (49–150, paragraphs 1–59 in seventeen chapters), Afterword to the Fooling of Gylfe (151, one page), Brage's Talk (153–165, paragraphs 1–6 in four chapters), Afterword to Brage's Talk (166–168), Extracts from the Poetical Diction (169–219).
- A paragraph number with a full stop opens the paragraph, inside the text block ("35. The wolf was fostered …"). The numbers run through the chapters of a part; the chapter numbers are not part of the address.
- **Two paragraphs carry no number in print.** Chapter XIV of the Fooling of Gylfe ("Thor's Adventures", page 113) opens without one, between 44 (page 112) and 46 (page 115): the index counts it as `gylfe 45` (override). Chapter III of Brage's Talk ("How Njord got Skade to wife", pages 158–159) opens without one, between 2 (chapter II) and 3 (chapter IV), and no number is free for it: the index gives its two pages to `brage 2`. A writer who cites chapter III cites `brage 2`, or the page as `edition-notes`.
- Anderson's own writing is told apart by printed page alone and is cited as `edition-notes`: Preface (`prose-edda p. 5`–`10`), Introduction (15–31), Notes (221–273), Vocabulary (275–290), Index (291–302), and his notes at the foot of the pages of the text (the printed page of the text). The notes at the foot are marked with signs (\*, †, ‡), not numbers.

## How the volume is indexed

Built from the stored text: layout `norse-pieces`, numbering `norse-opening` for the three numbered parts and `norse-printed-page` for the three others (the modes are described in their modules and in `checks/poetic-edda.md`). Each part gives a text part and `<id>-notes` for the notes at the foot.

- Printed numbers: one run, scan pages 11–310 are 3–302 (scan page = printed page + 8). The number stands in the head, and at the foot on a page where a chapter opens.
- Nothing is estimated. 62 pages are counted: a paragraph runs on across them and no number opens there, so they carry the number of the page before. Every number from 1 to the last was read in each part, except `gylfe 45`.
- One override (scan page 121, the paragraph counted as 45), after a look at scan pages 120, 121 and 123.

## Samples

`node tools/sources/passages.ts sample prose-edda --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 520) and looked at. "Right" means: the image shows the printed page number, and the paragraph of the address opens on that page of that part (for a page address: the page holds text of the part).

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| foreword 13 | prose-edda | 55 | 47 | right | head "FOREWORD. 47"; "13. Thereupon he fared north until he reached the sea" |
| brage 2 | prose-edda | 163 | 155 | right | "CHAPTER II. IDUN AND HER APPLES.", "2. Brage began his tale", foot "155" |
| poetical-diction p. 175 | prose-edda | 183 | 175 | right | head "THE POETICAL DICTION. 175"; verses on Thor and Hrungner |
| gylfe 35 | prose-edda | 100 | 92 | right | head "92 THE YOUNGER EDDA."; "35. The wolf was fostered by the asas at home" |
| afterword-brage p. 167 | prose-edda | 175 | 167 | right | head "AFTERWORD TO BRAGE'S TALK. 167" |
| afterword-gylfe p. 151 | prose-edda | 159 | 151 | right | "AFTERWORD TO THE FOOLING OF GYLFE.", foot "151" |
| brage 5 | prose-edda | 170 | 162 | right | head "162 THE YOUNGER EDDA."; "5. Then remarked Æger" |
| poetical-diction p. 207 | prose-edda | 215 | 207 | right | head "THE POETICAL DICTION. 207"; Frode's mill Grotte |
| gylfe 1 | prose-edda | 57 | 49 | right | "THE FOOLING OF GYLFE. CHAPTER I. GEFJUN'S PLOWING.", "1. King Gylfe ruled", foot "49" |
| foreword 9 | prose-edda | 52 | 44 | right | head "44 THE YOUNGER EDDA."; "9. A king in Troy hight Munon or Mennon" |

10 of 10 right.

The line "page opens: …" that the `sample` command prints was not used: for this volume it shows the text of the next scan page (see `checks/poetic-edda.md`, "For the next person").

Looked at besides the samples: scan pages 120, 121 and 123 (paragraphs 44 and 46, and the chapter opening without a number between them), 166 and 168 (chapters III and IV of Brage's Talk).

## For the next person

- `passages.ts build prose-edda` and `verify` stop at the same check as for every Internet Archive volume: the scan record starts at scan page 1. The index was built by `buildIndex` with an empty scan page 0 put in.
- The recognised text misreads many headings ("AFTERWOKD", "THE FOOLmG OF GYLFE", "PEEFAOE"); the profile checks each part by a word that was read rightly.
- Anderson's names are his own forms (Gylfe, Brage, Loke, Thjasse, Æger); the Vocabulary at the end explains them.
