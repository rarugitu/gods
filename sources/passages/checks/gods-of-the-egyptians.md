# `gods-of-the-egyptians`: sample check

E. A. Wallis Budge, *The Gods of the Egyptians*, London 1904, two volumes (volumes `gods-of-the-egyptians-1`, `gods-of-the-egyptians-2`). Checked on 2026-12-25.

## Scheme

Volume and printed page: `vol-2 p. 114`, printed "The Gods of the Egyptians, vol. 2, p. 114" and "The Gods of the Egyptians, t. 2, s. 114". Set to `confirmed` in `schemes.json` on 2026-12-25: `cited`, `numbering` and `basis` filled in, `toConfirm` removed. No work id, name or example was changed.

- Each volume counts its pages from 1, so the volume is part of the address.
- The chapter is not part of the address, because the numbers of volume 2 are not sound: two chapters are headed "CHAPTER XIV" (The Sorrows of Isis, p. 222; Set and Nephthys, p. 241), and Anubis (p. 261) is headed XV and the Cippi of Horus (p. 267) XVI, where the list of contents has XV, XVI and XVII. Seen on the images of scan pages 320, 339, 365 and 375. The chapters are kept as named parts of the index, so `passages.ts page` says which one a page belongs to.

## How the volumes are indexed

Built from the stored text: layout `norse-pieces` (each chapter is a piece), numbering `numbered-page` (new, `tools/lib/passages-modes/numbering-numbered-page.ts`): every page with a printed arabic number has an address, also a page that holds only a picture or a list; a leaf without a number has none and must be named in the profile (`plates`) when its caption reads as text.

- Volume 1: printed pages 1–525 on scan pages 28–650; volume 2: 1–431 on scan pages 21–549 (the index from p. 385). No number is missing or doubled.
- **The distance between printed page and scan page grows**, because the coloured plates are leaves without numbers: volume 1 from +27 to +125, volume 2 from +20 to +118. Always use `resolve`; never add a fixed number.
- The recognition misreads many page numbers of volume 1. 49 entries in `overrides/gods-of-the-egyptians-1.json` set them right, and 2 entries stand in `overrides/gods-of-the-egyptians-2.json`; each was written after looking at the image of the page.
- Page 1 of volume 2 (scan page 21) prints no number; the next page prints 2.
- The prefaces, contents, lists and the index of volume 2 are `notes` parts and are cited as `edition-notes`.

## Samples

`node tools/sources/passages.ts sample gods-of-the-egyptians --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640) and looked at. "Right" means: the image shows the printed page number of the address, and the page belongs to the volume and chapter the index names.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| vol-1 p. 56 | gods-of-the-egyptians-1 | 83 | 56 | right | head "56 SLAYER AND EATER OF THE GODS"; the last lines of the appendix to chapter I; the stored text misreads the number as 66 (override) |
| vol-2 p. 198 | gods-of-the-egyptians-2 | 282 | 198 | right | head "198 SERAPIS"; figure "Asar-Hapi (Serapis)" |
| vol-1 p. 403 | gods-of-the-egyptians-1 | 450 | 403 | right | head "THOTH 403"; the ibis and the dog-headed ape |
| vol-2 p. 57 | gods-of-the-egyptians-2 | 101 | 57 | right | head "ANQET 57" |
| vol-1 p. 512 | gods-of-the-egyptians-1 | 627 | 512 | right | head "512 SHRINES OF PTAH" |
| vol-2 p. 1 | gods-of-the-egyptians-2 | 21 | – | right | no number is printed; title of the book, "CHAPTER I", Amen and Amen-Ra; the first page of the text |
| vol-1 p. 355 | gods-of-the-egyptians-1 | 396 | 355 | right | head "KHEPERA 355" |
| vol-2 p. 331 | gods-of-the-egyptians-2 | 441 | 331 | right | head "GODS OF THE BOOK OF THE DEAD 331", a list of names; the stored text misreads the number as 131 |
| vol-1 p. 263 | gods-of-the-egyptians-1 | 290 | 263 | right | "( 263 )", "CHAPTER VI", "HELL AND THE DAMNED" |
| vol-2 p. 215 | gods-of-the-egyptians-2 | 311 | 215 | right | head "ISIS-SEPT 215"; the amulet *thet* and the blood of Isis |

10 of 10 right.

Also looked at: the pages of all overrides, the plates named in the two profiles, and the chapter openings on scan pages 279, 286, 320, 339, 365 and 375 of volume 2.

## Build

`node tools/sources/passages.ts build` wrote both indexes on 2026-12-25; `verify` rebuilds them unchanged.

## What the next person should know

- **Never quote a name or an Egyptian word from the stored text without the page image.** Budge prints accents and dots (Rā, Åmen, Ḥeru, Maāt) that the recognition drops or turns into other letters ("Rii" for Rā, "Horns" for Horus), and the hieroglyphs come out as strings of signs. Running English prose is mostly sound.
- Pages with hieroglyphs between the lines (volume 1: the appendix to chapter I, chapters VIII, XI and XII; volume 2: chapters IX and XIV) give a word-for-word translation under each word. Its reading order is scrambled in the stored text; use the image.
- Budge's names differ from the usual ones: Tem, Seb, Sekhet (Sekhmet), Bast (Bastet), Amen, Heru, Het-Hert (Hathor), Asar (Osiris), Ast (Isis), Nebt-het (Nephthys), Anpu (Anubis), Tehuti (Thoth).
- The index at the end of volume 2 (scan pages 503–549) covers both volumes ("i. 408", "ii. 113").
- Quoted translations inside the chapters open every line with a quotation mark.
