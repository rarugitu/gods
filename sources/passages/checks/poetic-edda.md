# `poetic-edda`: sample check

*The Poetic Edda*, translated by H. A. Bellows, 1923 (volume `poetic-edda`). Checked on 2026-12-23.

## Scheme

Poem and stanza, in Bellows's spelling and numbering: `voluspo 45`. The two prose pieces by printed page: `drap-niflunga p. 448`.

What this check changed in `schemes.json` (applied on 2026-12-23; entry `poetic-edda`; no work id or name changes):

- `status`: `confirmed`.
- `toConfirm`: emptied. The first, third and fourth points are answered below. The second (the Polish names of the poems are Bellows's spellings until the content guide decides) is not a question about addresses; it moves into `cited`.
- `basis`: the stored text of the volume, the built index and this check.

What the volume showed:

- All 35 pieces of the table of contents are in the volume, in its order. 33 are poems with numbered stanzas; *Fra Dautha Sinfjotla* and *Drap Niflunga* are prose without numbers and are cited by printed page (334–335 and 448–449).
- Every stanza opens with its number and a full stop at the left edge ("12. …"). Bellows's notes stand at the foot of the same pages, below a short rule, and open with the same numbers ("12. The manuscript …"). The build tells them apart by order: the stanza numbers of a page rise by one, and the first number that does not go on from the stanza before it starts the notes.
- The stanza numbers run through each poem without a break, also where the poem has parts with headings: *Svipdagsmol* runs 1–66 through "I. Grougaldr" and "II. Fjolsvinnsmol"; the Helgi lays run through their sections "(I)", "(II)" ….
- Prose inside a poem carries no number. The index gives it to the stanza next to it: prose before the first stanza resolves with stanza 1 (`grimnismol 1` names scan pages 125–127), prose after a stanza with that stanza. A prose passage as such can also be cited by page as `edition-notes` (`poetic-edda p. 106`).
- A stanza that runs over a page break resolves to both pages (`hyndluljoth 46`: scan pages 271 and 272).
- Last stanzas, as built and as the last page of each poem shows: Voluspo 66, Hovamol 165, Vafthruthnismol 55, Grimnismol 54, Skirnismol 43, Harbarthsljoth 60, Hymiskvitha 40, Lokasenna 65, Thrymskvitha 33, Alvissmol 35, Baldrs Draumar 14, Rigsthula 49, Hyndluljoth 51, Svipdagsmol 66, Völundarkvitha 43, Helgakvitha Hjorvarthssonar 43, Helgakvitha Hundingsbana I 58, Helgakvitha Hundingsbana II 50, Gripisspo 53, Reginsmol 26, Fafnismol 44, Sigrdrifumol 37, Brot af Sigurtharkvithu 20, Guthrunarkvitha I 25, Sigurtharkvitha en Skamma 70, Helreith Brynhildar 14, Guthrunarkvitha II 45, Guthrunarkvitha III 10, Oddrunargratr 32, Atlakvitha 46, Atlamol 99, Guthrunarhvot 22, Hamthesmol 31. The profile holds each as `last`, and the build fails if the numbering ends elsewhere.
- Bellows's own writing can be cited as `edition-notes`: the General Introduction (`poetic-edda p. xi`–`xxvii`), the Introductory Note before each poem, and the notes at the foot of the pages (the printed page of the stanza: `poetic-edda p. 129`). The Pronouncing Index of Proper Names is pages 557–583.

## How the volume is indexed

Built from the stored text. Layout `norse-pieces` (new, `tools/lib/passages-modes/layout-norse-pieces.ts`): the profile names each piece with its scan pages, the word of its heading, the pages of its Introductory Note and the page where its text starts. Numbering `norse-opening` (new, `numbering-norse-opening.ts`) for the poems and `norse-printed-page` (new, `numbering-norse-printed-page.ts`) for the two prose pieces. Each piece gives three parts: the text, `<id>-introduction` (Bellows's Introductory Note) and `<id>-notes` (the notes at the foot, on the same pages as the text).

- Printed numbers: scan pages 21–37 are xi–xxvii (override: the scan library has no labels there; seen on the images of 21 and 37), 41–291 are 1–251, 294–635 are 252–593. Scan pages 292–293 (a blank back and the half-title of volume II) carry no number (override; the library counts them as 252–253).
- Nothing is estimated. 23 pages are counted: they hold prose or the end of a stanza and no stanza opens on them, so they carry the number of the stanza next to them.
- Twelve overrides, each after a look at the page image: the two for printed numbers; five pages that hold only the end of a note and no text (scan pages 67, 213, 373, 378, 443); five page breaks where the recognised text lost a stanza number (the first number that opens on scan pages 272, 298, 307, 356, 451).
- Five more stanza numbers are not in the recognised text but stand between two that were read on the same page, so their page is certain: Helgakvitha Hundingsbana II 31 (scan page 366), Sigurtharkvitha en Skamma 2 (463), Guthrunarkvitha II 19 (498), Atlakvitha 21 (532), Hamthesmol 15 (592).

## Samples

`node tools/sources/passages.ts sample poetic-edda --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640) and looked at. "Right" means: the image shows the printed page number, and the stanza of the address opens on that page of that poem (for a page address: the page holds text of the piece).

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| vafthruthnismol 52 | poetic-edda | 122 | 82 | right | foot "[82]"; stanzas 49–52, "52. Much have I fared, much have I found" opens at the foot of the text and runs over |
| reginsmol 11 | poetic-edda | 405 | 363 | right | head "Reginsmol", foot "[363]"; stanzas 10–11 between two prose passages |
| drap-niflunga p. 448 | poetic-edda | 490 | 448 | right | foot "[448]"; the prose "Gunnar and Hogni then took all the gold that Fafnir had had", above a note headed "Prose." |
| harbarthsljoth 22 | poetic-edda | 169 | 129 | right | head "Harbarthsljoth", foot "[129]"; stanzas 21–24 |
| guthrunarhvot 4 | poetic-edda | 581 | 539 | right | head "Guthrunarhvot", foot "[539]"; stanzas 1–4, the fourth opens at the foot of the text |
| hovamol 1 | poetic-edda | 69 | 29 | right | head "Hovamol", foot "[29]"; the end of the Introductory Note, a rule, then stanzas 1–2 |
| fafnismol 41 | poetic-edda | 425 | 383 | right | head "Fafnismol", foot "[383]"; the end of stanza 39, prose, stanza 40 and the first line of 41 |
| atlakvitha-en-gronlenzka 33 | poetic-edda | 536 | 494 | right | foot "[494]"; stanzas 32–34 |
| svipdagsmol 1 | poetic-edda | 275 | 235 | right | head "Svipdagsmol", heading "I. GROUGALDR", foot "[235]"; stanzas 1–4 |
| gripisspo 36 | poetic-edda | 392 | 350 | right | foot "[350]"; stanzas 36–38 |

10 of 10 right.

The line "page opens: …" that the `sample` command prints beside each sample was not used: for this volume it shows the text of the next scan page (see below).

Looked at besides the samples (all agree with the index): scan pages 271–272, 297–298, 306–307, 356 and 450–451 (the page breaks of the overrides), 67, 213, 373, 378 and 443 (notes only), 21, 37, 292 and 293 (printed numbers).

## For the next person

- `node tools/sources/passages.ts build poetic-edda` and `verify` stop with "the scan pages are not numbered 0 to 635 without gaps": the scan record of an Internet Archive volume starts at scan page 1 and leaves out rejected leaves, and `buildIndex` wants `pages[i].index === i`. The index here was built by the same `buildIndex` after the left-out leaves were put back as empty pages (scan page 0 for this volume). The core needs that padding where it loads a volume; until then `verify` cannot rebuild this index, and `sample` prints the expected text of the wrong page.
- The running head of a left page is "Poetic Edda", of a right page the name of the poem; the printed number stands at the foot in square brackets.
- Lines of dots stand for lost lines; a stanza may open with them ("2. . . . . ."), which is where the recognised text loses numbers.
