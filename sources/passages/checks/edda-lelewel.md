# `edda-lelewel`: sample check

J. Lelewel's _Edda_ in two editions, both Wilno, Józef Zawadzki: 1807 and 1828. Two scans of Polona (National Library of Poland), neither with recognised text: `edda-lelewel-1807` (40 images) and `edda-lelewel-1828` (119 images). Both indexes are written by hand from the page images (`"text": null`). Checked on 2026-12-23.

## What the title pages say

- **1807** (image 2, right-hand page): "EDDA czyli Księga religii dawnych Skandynawii mięszkańców. _Omnes scierunt numinum praesentiam. Phaedr. L. IV. fab. 23._ W Wilnie, nakładem i drukiem Józefa Zawadzkiego Akademii zwyczaynego drukarza. 1807." The printing year agrees with `SOURCES.md`. **The title page names no author or translator**; "[Joachim Lelewel]" is written on it in pencil by a later hand. That the book is his rests on the preface of 1828 (below) and on the catalogue.
- **1828** (image 3, right-hand page): "EDDA to jest Księga religii dawnych Skandynawii mieszkanców. Starą semundińską w wielkiéj części tłómaczył, nową Snorrona skrócił Joachim Lelewel. _Omnes scierunt numinum praesentiam. Phaedr. IV. 23._ Wydanie drugie. Wilno. Józef Zawadzki własnym nakładem. 1828." The printing year agrees with `SOURCES.md`. Facing it, on the back of the half title: "Wolno drukować. Wilno dnia 25 października 1827 roku. Cenzor, Norbert Jurgiewicz."

## Scheme

Edition and printed page: `ed-1828 p. 45`. Set to `confirmed` in `schemes.json` on 2026-12-23.

- **The work ids were renamed**: `1807` → `ed-1807`, `1828` → `ed-1828` (the old ids could not be keys of a content file). The names "Edda (1807)" and "Edda (1828)" are unchanged. `content/data/sources.yaml` has no works for this source yet, and `tests/unit/review-data.test.ts` lists that as a known difference; once the works are added there under the new ids, the entry `edda-lelewel` of `KNOWN` in that test goes.
- Both editions print arabic page numbers at the outer top corner of every page, except on pages that open a part (1807: pages 3, 17, 20, 26; 1828: page 5). 1807 pages the index of names, the contents and the errata apart, in roman numerals (I–XVI); those pages are parts of kind `notes` and are not cited by this scheme.
- The editions have numbered parts of their own: 1807 tells the New Edda in 33 tales ("Powieść 1" … "Powieść 33"); 1828 has 18 poems (I–XVIII) with numbered stanzas, and 62 tales ("Dämesaga 1" … "Dämesaga 62"). The two editions number the tales differently (1828 adds in brackets the number "of the division Mallet used", which is the one of 1807: note on page 104), and the numbers do not cover the introductions and the essay. The printed page covers everything in both, so it stays the address.

## The scans

Every image of both scans is an opening: a left-hand and a right-hand page together. One scan page of the index therefore holds two printed pages, and a span is `[scan page, first printed page, last printed page]` of the part on that opening.

- The index has no `printed` runs: a run gives one printed number per scan page and steps by one, which cannot describe an opening. `resolve` therefore shows "printed –"; the printed pages are in the spans. (For the coordinator: a run would need a step of 2 and two numbers per scan page.)
- `tools/sources/page-image.ts` does not serve these scans ("volume … is not in the library": they are in the fetch plan with `"text": "none"`, not in the library). The images were fetched from Polona's image service directly, with the image ids from `https://polona.pl/api/library-object-query/digital-objects/<id>/contents` and the address `https://polona.pl/iiif/3/<image id>/full/<width>,/0/default.jpg` (the template of `tools/lib/fetchers.ts`), one at a time. Scan page n is the n-th image of that list, counted from 0.
- The `sample` command stops at "volume … is not in the library" (it wants the stored text for its "page opens" line). The draw below was made with the function the command uses, `drawSamples("edda-lelewel", { seed: 20261223, count: 10 })` of `tools/lib/passages-build.ts`.

## `edda-lelewel-1807`

Printed pages: image 3 has the back of the title page and page [3]; from image 4 the left-hand page is 2 × image − 4 and the right-hand page one more (image 4: 4 and 5; image 29: 54 and 55). Images 30–37 are roman: image 30 has [I] and II, image 36 XIII and [XIV], image 37 XV and [XVI]. Images 0, 1, 38, 39 are the binding and endpapers.

| Part | Printed pages | Images | Kind |
| --- | --- | --- | --- |
| Title page | – | 2 | other |
| "Wstęp", "Rzut oka na narody Scythyiskié" (the titles are those of the list of contents; the pages carry no heading) | 3–16 | 3–10 | notes |
| "Edda" (what it is, who wrote it, "Jak ią opiszémy?") | 17–19 | 10–11 | notes |
| "Stara Edda": Woluspa, Haw-amaal, Czarodzieystwo Odyna | 20–25 | 12–14 | text |
| "Nowa Edda", "Część Piérwszá": Powieść 1–33 | 26–52 | 15–28 | text |
| "Nowa Edda", "Część Drugá" (with "Różné przeźwiska") | 52–55 | 28–29 | text |
| "Nazwiska podług abecadła w Nowéy Eddzie będące" | I–XIII | 30–36 | notes |
| "Porządek rzeczy" | [XIV]–XV | 36–37 | notes |
| "Omyłki" | [XVI] | 37 | notes |

Looked at: the top of every opening, images 3–38 (the page numbers and running heads "EDDA", "STARA / EDDA", "NOWA / EDDA": every printed number was read, in order, with none missing: 4–55 without the unnumbered 17, 20 and 26, and II–XIII, XV); whole openings 2, 3, 10, 11, 12, 14, 15, 21, 27, 28, 29, 30, 36, 37; the whole scan as small images.

The list of contents ("Porządek rzeczy", images 36–37) gives "Haw-amaal" page 20; the heading stands at the foot of page 21.

## `edda-lelewel-1828`

Printed pages: image 2 has the half title [1], image 3 the censor's permission [2] and the title page [3], image 4 the back of the title page [4] and page [5], image 5 pages 6 and 7, image 6 pages 8 and 9. Images 7 and 8 show a folding plate (a table of the kin of the gods, "do strony 11") with page 10 on the left of image 7 and page 11 on the right of image 8. From image 9 the left-hand page is 2 × image − 6 and the right-hand page one more (image 9: 12 and 13; image 115: 224 and 225); image 116 has page 226 and the endpaper. Images 0, 1, 117, 118 are the binding and endpapers.

| Part | Printed pages | Images | Kind |
| --- | --- | --- | --- |
| Half title, censor's permission, title page | [1]–[3] | 2–3 | other |
| "Mówię o sobie i o niniéjszéj robocie mojéj" (preface) | 5–6 | 4–5 | notes |
| "Edda stara" (introduction) | 7–11 | 5–8 | notes |
| Folding plate "do strony 11" | – | 7–8 | other |
| I. Wölu-spa (running head "Woluspa I.") | 11–19 | 8–12 | text |
| II. Wafthrudnismal | 20–25 | 13–15 | text |
| III. Grimnis mal | 25–32 | 15–19 | text |
| IV. Alwis mal: only a notice, "Może być iż to Alwis mal w ciągu druku zaginąwszy, na końcu dzieła umieszczone będzie" | 33 | 19 | notes |
| V. För Skirnis, "(przekład wierszem Kazimierza Brodzińskiego.)" | 33–39 | 19–22 | text |
| VI. Thryms quida, "(przekład wierszem Kazimierza Brodzińskiego.)" | 40–45 | 23–25 | text |
| VII. Hymis-quida | 45–49 | 25–27 | text |
| VIII. Vegtams-quitha | 49–51 | 27–28 | text |
| IX. Harbarz lioth | 52–56 | 29–31 | text |
| X. Loka-senna | 56–64 | 31–35 | text |
| XI. Hyndlu-lioth | 64–71 | 35–38 | text |
| XII. Sinfiötla lok | 72–73 | 39 | text |
| XIII. Quitha Sigurdar Fafnisbana in önnur, fyrri partr (fra Sigurdi ok Regin) | 73–78 | 39–42 | text |
| XIV. Quida Sigurdar, sidari partr (Fra dauda Fafnis edr Fafnis mal) | 78–84 | 42–45 | text |
| XV. Fiöl-swinns-mal | 84–89 | 45–47 | text |
| XVI. Hawamal, "(Wyjątki z tego.)" | 89–96 | 47–51 | text |
| XVII. Quida Brynhildar Budla-dottor, czyli Sigurdrifo-mal | 96–101 | 51–53 | text |
| XVIII. Grou-galdr | 101–102 | 53–54 | text |
| "Nowa Edda" (introduction) | 103–104 | 54–55 | notes |
| "Dämesagów część pierwsza. Gylfe-ginning": Dämesaga 1–49 | 104–132 | 55–69 | text |
| "Dämesagów część druga. Braga-rädr": Dämesaga 50–62 | 132–140 | 69–73 | text |
| "Powstanie, rozwijanie się i zgaśnienie bałwochwalstwa dawnych Skandinawow oraz dzieła o niém mówiące" (essay, sections 1–31) | 141–209 | 73–107 | notes |
| "Dodatek do staréj Eddy. Alwis-mal" (poem IV) | 210–214 | 108–110 | text |
| "Spisanie abecadłowe nazwisk i znamienitszych rzeczy w wiadomości o bałwochwalstwie Skandin." | 215 | 110 | notes |
| "Spisanie abecadłowe imion i nazwisk mythologicznych" | 216–222 | 111–114 | notes |
| "Porządek rzeczy" | 223–225 | 114–115 | notes |
| "Poprawki" | 226 | 116 | notes |

The titles of the poems in the index are the running heads with the numeral of the heading ("III. Grimnis mal"), because the running head was read on every right-hand page of the poem. The translator is recorded per part as the book names him: Kazimierz Brodziński for V and VI, Joachim Lelewel (title page) for the rest.

Looked at: the running-head band of every opening, images 2–116 (page numbers 6–226 read in order with none missing; the running head of each right-hand page names the poem and its number, or "Gylfe gynning", "Braga redr", the century of the essay, "Dodatek"); whole openings 3, 4, 5, 7, 8, 13, 15, 17, 19, 23, 25, 27, 29, 31, 35, 39, 40, 42, 44, 45, 47, 51, 53, 54, 55, 69, 72, 73, 108, 110, 111, and the three pages of the list of contents (images 114, 115); the whole scan as small images. Every part of kind `text` begins on an opening that was looked at whole, and its heading was read there. The end of a part is the page on which the next heading stands (or the page before, where the next heading opens a page). Not looked at whole: the opening of page 226 (its heading "POPRAWKI" was read in the running-head band).

## Samples

`drawSamples("edda-lelewel", { seed: 20261223, count: 10 })`; each scan page was fetched at a width of 1,200 to 1,400 pixels and looked at. "Right" means: the opening shows that printed page, and the page belongs to the part the index names.

| Address | Volume | Scan page | Printed (on the image) | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| ed-1807 p. 24 | edda-lelewel-1807 | 14 | 24 and 25 | right | head "STARA / EDDA"; sayings of the Haw-amaal, then "Czarodzieystwo Odyna" on page 24 |
| ed-1828 p. 75 | edda-lelewel-1828 | 40 | 74 and 75 | right | head "Quida Sigurdar. XIII." on page 75; stanzas 6–11 (Lok, Hreidmar) |
| ed-1807 p. 52 | edda-lelewel-1807 | 28 | 52 and 53 | right | page 52: the end of the first part ("Koniec") and the heading "Część Drugá"; the index names both parts |
| ed-1828 p. 29 | edda-lelewel-1828 | 17 | 28 and 29 | right | head "Grimnis mal III."; stanzas 26–32 |
| ed-1807 p. 38 | edda-lelewel-1807 | 21 | 38 and 39 | right | head "NOWA / EDDA"; "Powieść 18" on page 38 |
| ed-1828 p. 11 | edda-lelewel-1828 | 8 | plate and 11 | right | head "Woluspa I."; the introduction ends and "I. Wölu-spa" opens on page 11 |
| ed-1807 p. 50 | edda-lelewel-1807 | 27 | 50 and 51 | right | "Powieść 32" on page 50, "Powieść 33" on page 51 |
| ed-1828 p. 139 | edda-lelewel-1828 | 72 | 138 and 139 | right | head "Braga redr."; "Dämesaga 60", "61", "62" on page 139 |
| ed-1807 p. 20 | edda-lelewel-1807 | 12 | [20] and 21 | right | page 20 opens "STARA EDDA." and prints no number; it faces page 21 |
| ed-1828 p. 82 | edda-lelewel-1828 | 44 | 82 and 83 | right | head "Quida Sigurdar. XIV." on page 83; stanzas 30–37 on page 82 |

10 of 10 right.

Also tried: `resolve edda-lelewel "ed-1828 p. 45"` gives scan page 25 twice (VI ends and VII begins on page 45); `resolve edda-lelewel "ed-1828 p. 150"` is "not found", because page 150 is in the essay, a part of kind `notes`.

## Notes for the writers

- **1807 is an abridgement of Mallet, not a translation of the Edda.** Page 19: "Malleta więc skrócénié iest naszym przedmiotém"; page 54: "To wiémy z Malleta". The Old Edda takes six pages (20–25): a summary with sample strophes of the Woluspa, sayings of the Haw-amaal and a few lines of "Czarodzieystwo Odyna". The New Edda is retold in 33 short tales, and of its second part only a summary is given ("Drugiéy części Edy Mallet całkiém niechciał nám wyłożyć", page 19).
- **1828 calls itself a new work.** The preface (page 5): the first edition came out "przed laty dwódziestą, gdym był uniwersytetu wileńskiego uczniem", made "trzymając się jedynie pierwszego wydania dzieła Malleta"; now "wydanie to, całkiem nowém nazwać się może dziełem". It names what was used: Mallet's third edition (Geneva 1787), "Edda rhythmica seu antiquior, vulgo Saemundina dicta" (Copenhagen 1787, 1818), Gräter's "Nordische Blumen" (Leipzig 1789) and Majer's "Mythologische Dichtungen und Lieder der Skandinavier" (Leipzig 1818); "miałem tedy text oryginalny i dosłowne tłómaczenie łacińskie". Page 6: the prose is his own word-for-word rendering; "Jeden tylko Hawamal wzięty jest z francuzkiego (prócz dwu ułamków które mi Gräter dostarczył)"; the New Edda is from Mallet, completed from Majer.
- **Two poems of 1828 are not Lelewel's translation**: V (För Skirnis) and VI (Thryms quida) are verse translations by Kazimierz Brodziński, as their headings say. A quotation from pages 33–45 has to name him.
- The Hawamal of 1828 is a set of excerpts ("Wyjątki z tego"; "nie mam całego Hawamala", page 89). The Alwis mal is not at its place (page 33) but at the end (pages 210–214).
- The index of names of 1828 (pages 216–222) does not cite pages: it cites the Old Edda by the number of the poem and of the stanza, the New Edda by "N." and the number of the tale, the essay by "B." and the number of its section (note at its head, page 216). A citation by poem and stanza would be possible for 1828 alone; the scheme keeps the page, which serves both editions.
- The New Edda of 1828 is still an abridgement ("nową Snorrona skrócił", title page), in 62 numbered tales.
- Lelewel's long essay on the history of the Scandinavian religion and of the books about it (1828, pages 141–209) and his introductions are his own writing, not text of the Edda: the index marks them as notes.
- `SOURCES.md` says that for this book "both editions rest on the catalogue record". The title pages have now been read (above) and agree with the catalogue on place, publisher and year.
