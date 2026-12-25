# `isis-and-osiris`: sample check

Plutarch, *On Isis and Osiris*, translated by G. R. S. Mead in *Thrice-Greatest Hermes*, volume 1, 1906 (`thrice-greatest-hermes-1`). Checked on 2026-12-25.

## Scheme

Chapter of the treatise: `12`. Set to `confirmed` in `schemes.json` on 2026-12-25.

What this check changed there: `cited`, `numbering` and `basis` are filled in, `toConfirm` is gone, and the level is called `chapter` instead of `section`, because the numbers are those of chapters. The work id, the names and the form of the address are as they were.

What the volume shows:

- The treatise stands on scan pages 283–388 (printed 261–366) and has 80 chapters.
- A chapter opens with its number in roman numerals and the number of a paragraph in arabic: "LXXV. 1. Nay, not even has the crocodile". The paragraph numbers are Mead's: "I have numbered the paragraphs for greater convenience of reference" (scan page 283, note 2). They are not part of an address, because no other edition has them.
- The sub-headings ("THE MYSTERY-MYTH") are Mead's too: "I have added some sub-headings as an indication of contents" (note 1).
- Words in square brackets are Mead's additions, as the pages print them ("[he is said]").
- The footnotes are Mead's. They stand on nearly every page, often speak of Gnostic and Coptic matters, and are not Plutarch. The index has them as a part of their own ("Notes at the foot of the pages"), to be cited as `edition-notes` by printed page.
- Mead's foreword to the treatise (scan pages 277–282), his afterword (389–390) and all the other chapters of the volume are parts of kind `other`: SOURCES.md lists only the treatise. They resolve to nothing.

## How the volume is indexed

Built from the stored text: layout `norse-pieces` with the new numbering `chapters-in-text` (described at the top of `tools/lib/passages-modes/numbering-chapters-in-text.ts`; tests in `tests/unit/passages-modes-chapters-in-text.test.ts`). No overrides.

- All 80 numerals were read in the text, one after the other. The profile states the number of chapters, and the build fails if it finds another.
- On 29 of the 106 pages no chapter opens; they carry on the chapter before ("counted"). Nothing is estimated.
- Printed numbers come from the labels of the scan library and agree with the running heads (scan page = printed page + 22).

## Samples

`node tools/sources/passages.ts sample isis-and-osiris --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640) and looked at. "Right" means: the page prints the printed number the index gives, and the numeral of the chapter stands on it.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 75 | thrice-greatest-hermes-1 | 379 | 357 | right | "LXXV. 1. Nay, not even has the crocodile had honour"; the end of 74 (the asp) stands above it |
| 36 | thrice-greatest-hermes-1 | 334 | 312 | right | "XXXVI. 1. And they call not only the Nile", under a sub-heading; 35.6–8 above it |
| 9 | thrice-greatest-hermes-1 | 295 | 273 | right | "IX. 1. The kings were appointed from the priests", under a sub-heading; the end of 8 above it |
| 34 | thrice-greatest-hermes-1 | 331 | 309 | right | "XXXIV. 1. Moreover, they say that sun and moon", near the foot; the rest of the page is 33 |
| 1 | thrice-greatest-hermes-1 | 283 | 261 | right | first page: "I. 1. While all who have mind, O Klea" |
| 74 | thrice-greatest-hermes-1 | 378 | 356 | right | "LXXIV. 1. There remain of course the utilitarian"; two lines of 73 above it |
| 60 | thrice-greatest-hermes-1 | 362 | 340 | right | "LX. 1. But He is on the whole the Better one", below the middle; 59 above it |
| 50 | thrice-greatest-hermes-1 | 351 | 329 | right | "L. 1. Wherefore also of domestic animals"; 49 above it (Seth, Bebon) |
| 61 | thrice-greatest-hermes-1 | 363 | 341 | right | "LXI. 1. And Osiris has had his name"; 60 above it |
| 71 | thrice-greatest-hermes-1 | 374 | 352 | right | the page opens with "LXXI. 1. But such is not really the case" |

10 of 10 right.

## For the next person

- The recognised text is good. It loses Greek words and long vowels ("Sēth" is stored "Seth", "Bebōn" "Bebon"), runs the small numbers of the notes into the words ("Hades l", "Osiris,1") and misreads single letters ("TyphSn", "]sis", "Ehea" for Rhea, "Eeason" for Reason). A quote is proofread on the image.
- The page of an address often starts with the end of the chapter before: look for the roman numeral.
