# `legends-of-the-gods`: sample check

E. A. Wallis Budge, *Legends of the Gods*, 1912 (volume `legends-of-the-gods`). Checked on 2026-12-25.

## Scheme

Printed page: `p. 43`. Set to `confirmed` in `schemes.json` on 2026-12-25. No work id or name was changed.

- The legends have titles and no printed number at the head of the text, and most of their pages can only be told apart by the page number. So the address is the printed page alone; the index knows which legend stands on it.
- **Up to p. 197 the book prints the hieroglyphs on the even pages and the English translation on the odd pages facing them.** From p. 198 (Plutarch's History of Isis and Osiris) every page is English.
- The hieroglyph pages are noise in the stored text. English footnotes stand at the foot of many of them. Such a page has an address, for the notes (for example p. 112); a hieroglyph page without English text has none (`p. 42` is not found).
- Budge's footnotes can be cited as `edition-notes`, as can the preface and the introduction (roman pages).

| Pages | Legend |
| --- | --- |
| 2–13 | The History of Creation, versions A and B |
| 14–41 | The Destruction of Mankind |
| 42–55 | Ra and Isis |
| 56–95 | Horus of Behutet and the Winged Disk |
| 96–105 | A Hymn to Osiris and the Origin of Horus |
| 106–119 | "Ptah Nefer-hetep" and the Princess of Bekhten |
| 120–141 | Khnemu and the Seven Years' Famine |
| 142–197 | The Death of Horus, and other magical texts |
| 198–248 | The History of Isis and Osiris, after Plutarch |

## How the volume is indexed

Built from the stored text: layout `norse-pieces` (each legend is named in the profile), numbering `norse-printed-page`, both existing modes. The scan page is the printed page plus 126. The labels of the introduction after p. xxxvi are missing in the scan library; overrides give them (xxxvii–lxxxiv), read on the page images. The legends need no overrides: the two pages that open the legends (scan pages 128 and 129) print no number, and the build gives them 2 and 3 from the page after them, as the page images show. Scan pages 126 and 127 are second photographs of 124 and 125.

## Samples

`node tools/sources/passages.ts sample legends-of-the-gods --seed 20261223`, ten samples. The image of each scan page was fetched with `tools/sources/page-image.ts` (width 640) and looked at. "Right" means: the image shows the printed page of the address, and the page belongs to the legend that the index names.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| p. 13 | legends-of-the-gods | 139 | 13 | right | head "THE HISTORY OF CREATION—B. 13"; the end of the legend |
| p. 112 | legends-of-the-gods | 238 | 112 | right | head "112 EGYPTIAN LITERATURE"; hieroglyphs of the Princess of Bekhten, with two English footnotes; a black corner in the scan hides the start of both |
| p. 151 | legends-of-the-gods | 277 | 151 | right | head "LEGEND OF THE DEATH OF HORUS 151" |
| p. 27 | legends-of-the-gods | 153 | 27 | right | head "THE DESTRUCTION OF MANKIND 27" |
| p. 221 | legends-of-the-gods | 347 | 221 | right | head "THE HISTORY OF ISIS AND OSIRIS 221"; sections XIV and XV |
| p. 43 | legends-of-the-gods | 169 | 43 | right | "( 43 )" above the title "THE LEGEND OF RA AND ISIS." |
| p. 105 | legends-of-the-gods | 231 | 105 | right | head "THE ORIGIN OF HORUS 105"; the end of the hymn to Osiris |
| p. 136 | legends-of-the-gods | 262 | 136 | right | head "136 EGYPTIAN LITERATURE"; hieroglyphs of the Seven Years' Famine, with three English footnotes |
| p. 56 | legends-of-the-gods | 182 | 56 | right | "( 56 )" above the title "THE LEGEND OF HORUS OF BEHUTET AND THE WINGED DISK."; hieroglyphs, with two English footnotes |
| p. 115 | legends-of-the-gods | 241 | 115 | right | head "A LEGEND OF PTAH NEFER-HETEP 115" |

10 of 10 right.

## What the next person should know

- **Cite the odd pages for the legends of pp. 2–197.** An even page there holds hieroglyphs, and at most Budge's footnotes.
- **"Ptah Nefer-hetep" is a misprint for Khensu Nefer-hetep.** The running heads and the title of pp. 106–119 say Ptah; Budge corrects it in a note of the introduction (scan page 86). The god of that legend is Khensu.
- **From § XXIV on (p. 235), much of the History of Isis and Osiris is a summary by Budge:** paragraphs in square brackets give the content of Plutarch's sections in Budge's words. For Plutarch himself use the source `isis-and-osiris`.
- The stored text spoils "Rā" in many ways (Ra, Ri, Rai, Ré, Réa), and often "Horus" (Horns). It has no marks over letters that can be trusted.
- The scan has black corners and spots on some pages (scan pages 128, 238).
